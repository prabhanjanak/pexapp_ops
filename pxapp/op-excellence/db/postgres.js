const fs = require('fs');
const path = require('path');

let PoolClass = null;
try {
  ({ Pool: PoolClass } = require('pg'));
} catch (e) {
  PoolClass = null;
}

const SCHEMA = 'op_excellence';
const ALUMNI_POOL_CODE = 'NETWORK_ALUMNI';
const YEARS = ['FY22-23', 'FY23-24', 'FY24-25', 'FY25-26', 'FY26-27'];
const YTD_FY_MONTH_ORDER = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

const KPI_META = {
  op: { group: 'vol', label: 'Paying OP (OPD)', kind: 'int' },
  newOp: { group: 'vol', label: 'New OP', kind: 'int' },
  ip: { group: 'vol', label: 'Paying IP Surgeries', kind: 'int' },
  gov: { group: 'vol', label: 'Non-Paying Surgeries (GoV)', kind: 'int' },
  camps: { group: 'vol', label: 'Eye Camps', kind: 'int' },
  campProd: { group: 'vol', label: 'Camp Productivity', kind: 'int' },
  opRev: { group: 'fin', label: 'OP Revenue', kind: 'money' },
  opReal: { group: 'fin', label: 'OP Realisation', kind: 'inr' },
  ipRev: { group: 'fin', label: 'IP Revenue', kind: 'money' },
  ipReal: { group: 'fin', label: 'IP Realisation', kind: 'inr' },
  pharm: { group: 'fin', label: 'Pharmacy Contribution', kind: 'money' },
  opt: { group: 'fin', label: 'Optical Contribution', kind: 'money' },
  dbcs: { group: 'fin', label: 'DBCS Collection', kind: 'money' }
};

let pool = null;

function isPostgresEnabled() {
  return Boolean(process.env.DATABASE_URL && PoolClass);
}

function getPool() {
  if (!isPostgresEnabled()) return null;
  if (!pool) {
    pool = new PoolClass({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined
    });
  }
  return pool;
}

async function ensureSchema() {
  const p = getPool();
  if (!p) return false;
  const sqlPath = path.join(__dirname, '..', 'migrations', '001_op_excellence_schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  await p.query(sql);
  return true;
}

function splitReportKey(rk) {
  const idx = String(rk || '').indexOf('|');
  if (idx === -1) return { unitCode: rk, monthKey: '' };
  return { unitCode: rk.slice(0, idx), monthKey: rk.slice(idx + 1) };
}

function safeJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  return val;
}

async function upsertReportInClient(client, rk, rep) {
  if (!rep || typeof rep !== 'object') return;
  const { unitCode, monthKey } = splitReportKey(rk);
  if (!unitCode || !monthKey) return;

  await client.query(
    `INSERT INTO ${SCHEMA}.kpi_reports
      (unit_code, month_key, fy_labels, vol_actuals, fin_actuals, vol_budget, fin_budget, well, well_shared, wrong, wrong_meta, status, submitted, submitted_date, user_edited, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
     ON CONFLICT (unit_code, month_key) DO UPDATE SET
      fy_labels = EXCLUDED.fy_labels,
      vol_actuals = EXCLUDED.vol_actuals,
      fin_actuals = EXCLUDED.fin_actuals,
      vol_budget = EXCLUDED.vol_budget,
      fin_budget = EXCLUDED.fin_budget,
      well = EXCLUDED.well,
      well_shared = EXCLUDED.well_shared,
      wrong = EXCLUDED.wrong,
      wrong_meta = EXCLUDED.wrong_meta,
      status = EXCLUDED.status,
      submitted = EXCLUDED.submitted,
      submitted_date = EXCLUDED.submitted_date,
      user_edited = EXCLUDED.user_edited,
      updated_at = NOW()`,
    [
      unitCode,
      monthKey,
      JSON.stringify(rep.years || YEARS),
      JSON.stringify(rep.vol || {}),
      JSON.stringify(rep.fin || {}),
      JSON.stringify((rep.budget && rep.budget.vol) || {}),
      JSON.stringify((rep.budget && rep.budget.fin) || {}),
      JSON.stringify(rep.well || []),
      JSON.stringify(rep.wellShared || {}),
      JSON.stringify(rep.wrong || []),
      JSON.stringify(rep.wrongMeta || {}),
      String(rep.status || 'Pending'),
      Boolean(rep.submitted),
      String(rep.submittedDate || 'Pending Entry'),
      Boolean(rep.userEdited)
    ]
  );

  // Sync action_plans rows for this unit_code + month_key
  await client.query(
    `DELETE FROM ${SCHEMA}.action_plans WHERE unit_code = $1 AND month_key = $2`,
    [unitCode, monthKey]
  );

  const insertActionRows = async (list, planType) => {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a || typeof a !== 'object') continue;
      const apId = a.id ? `${unitCode}|${monthKey}|${planType}|${a.id}|${i}` : `${unitCode}|${monthKey}|${planType}|row-${i}`;
      await client.query(
        `INSERT INTO ${SCHEMA}.action_plans
          (id, unit_code, month_key, origin_month, plan_type, item, owner, due, impact, status, is_delayed, remarks, months_open, extra, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
         ON CONFLICT (id) DO UPDATE SET
          origin_month = EXCLUDED.origin_month,
          item = EXCLUDED.item,
          owner = EXCLUDED.owner,
          due = EXCLUDED.due,
          impact = EXCLUDED.impact,
          status = EXCLUDED.status,
          is_delayed = EXCLUDED.is_delayed,
          remarks = EXCLUDED.remarks,
          months_open = EXCLUDED.months_open,
          extra = EXCLUDED.extra,
          updated_at = NOW()`,
        [
          apId,
          unitCode,
          monthKey,
          String(a.originMonth || ''),
          planType,
          String(a.item || ''),
          String(a.owner || ''),
          String(a.due || ''),
          String(a.impact || ''),
          String(a.status || 'Not Started'),
          Boolean(a.isDelayed),
          String(a.remarks || ''),
          Number(a.monthsOpen || 1),
          JSON.stringify(a)
        ]
      );
    }
  };

  await insertActionRows(rep.prevActions, 'prev');
  await insertActionRows(rep.nextActions, 'next');
}

async function saveFullStateToPg(data, version, updatedAt) {
  const p = getPool();
  if (!p) return null;
  const client = await p.connect();
  try {
    await client.query('BEGIN');

    // Units
    await client.query(`DELETE FROM ${SCHEMA}.units`);
    for (let i = 0; i < (data.units || []).length; i++) {
      const u = data.units[i];
      if (!u || !u.code) continue;
      await client.query(
        `INSERT INTO ${SCHEMA}.units
          (code, prefix, name, city, state, head, head_emp_id, head_email, sort_order, status, custom, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())`,
        [
          u.code,
          u.prefix || 'SEH',
          u.name || u.code,
          u.city || '',
          u.state || '',
          u.head || '',
          u.headEmpId || '',
          u.headEmail || '',
          Number.isFinite(Number(u.sortOrder)) ? Number(u.sortOrder) : (i + 1),
          u.status === 'Inactive' ? 'Inactive' : 'Active',
          Boolean(u.custom)
        ]
      );
    }

    // Users
    await client.query(`DELETE FROM ${SCHEMA}.users`);
    for (const usr of (data.users || [])) {
      if (!usr || !usr.id) continue;
      await client.query(
        `INSERT INTO ${SCHEMA}.users
          (id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, pwd, can_view_graphs, allowed_tabs, exclude_from_org_chart, extra, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())`,
        [
          usr.id,
          usr.empId || '',
          usr.fname || '',
          usr.lname || '',
          usr.email || '',
          usr.role || 'unit_head',
          usr.unit || 'ALL',
          usr.assignedUnits ? JSON.stringify(usr.assignedUnits) : null,
          usr.dept || '',
          usr.status || 'Active',
          usr.pwd || usr.pass || 'Welcome@123',
          usr.canViewGraphs !== false,
          usr.allowedTabs ? JSON.stringify(usr.allowedTabs) : null,
          Boolean(usr.excludeFromOrgChart),
          JSON.stringify(usr)
        ]
      );
    }

    // Reports & Action Plans
    await client.query(`DELETE FROM ${SCHEMA}.action_plans`);
    await client.query(`DELETE FROM ${SCHEMA}.kpi_reports`);
    const repEntries = Object.entries(data.reports || {});
    for (const [rk, rep] of repEntries) {
      await upsertReportInClient(client, rk, rep);
    }

    // Directives
    await client.query(`DELETE FROM ${SCHEMA}.directives`);
    for (const d of (data.directives || [])) {
      if (!d || !d.id) continue;
      await client.query(
        `INSERT INTO ${SCHEMA}.directives
          (id, planner_id, source, action_plan_key, unit_code, origin_month, title, owner, bucket, priority, due, status, remarks, comments, payload, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())`,
        [
          d.id,
          d.plannerId || '',
          d.source || '',
          d.actionPlanKey || '',
          d.unit || '',
          d.originMonth || '',
          d.title || '',
          d.owner || '',
          d.bucket || '',
          d.priority || 'Medium',
          d.due || '',
          d.status || 'Not Started',
          d.remarks || '',
          JSON.stringify(d.comments || []),
          JSON.stringify(d),
          Number(d.createdAt || 0)
        ]
      );
    }

    // Audit Logs
    await client.query(`DELETE FROM ${SCHEMA}.audit_logs`);
    for (const a of (data.auditLogs || []).slice(0, 250)) {
      if (!a || !a.id) continue;
      await client.query(
        `INSERT INTO ${SCHEMA}.audit_logs
          (id, action, category, details, target, severity, diff, actor, timestamp_iso, payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          a.id,
          a.action || '',
          a.category || '',
          a.details || '',
          a.target || '',
          a.severity || 'INFO',
          a.diff || '',
          a.actor || '',
          a.ts || a.timestamp || '',
          JSON.stringify(a)
        ]
      );
    }

    // Extras & Metadata
    const extras = [
      ['config', data.config || null],
      ['bpFeedback', data.bpFeedback || {}],
      ['dataCorrectionRequests', data.dataCorrectionRequests || []],
      ['bharathTodos', data.bharathTodos || []],
      ['meta', { version, updatedAt }]
    ];
    for (const [k, v] of extras) {
      await client.query(
        `INSERT INTO ${SCHEMA}.app_state_extras (key, value, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [k, JSON.stringify(v)]
      );
    }

    await client.query('COMMIT');
    return { version, updatedAt };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function applyPatchToPg(patch, nextData, version, updatedAt) {
  const p = getPool();
  if (!p) return null;
  // For simplicity and transactional consistency, update targeted domains/reports in PG
  const client = await p.connect();
  try {
    await client.query('BEGIN');

    if (patch.reportsPatch && typeof patch.reportsPatch === 'object') {
      const upd = patch.reportsPatch.updated || {};
      const del = Array.isArray(patch.reportsPatch.deleted) ? patch.reportsPatch.deleted : [];
      for (const rk of Object.keys(upd)) {
        await upsertReportInClient(client, rk, upd[rk]);
      }
      for (const rk of del) {
        const { unitCode, monthKey } = splitReportKey(rk);
        await client.query(`DELETE FROM ${SCHEMA}.action_plans WHERE unit_code = $1 AND month_key = $2`, [unitCode, monthKey]);
        await client.query(`DELETE FROM ${SCHEMA}.kpi_reports WHERE unit_code = $1 AND month_key = $2`, [unitCode, monthKey]);
      }
    }

    if (patch.domainSet && typeof patch.domainSet === 'object') {
      const ds = patch.domainSet;
      if (Object.prototype.hasOwnProperty.call(ds, 'units')) {
        await client.query(`DELETE FROM ${SCHEMA}.units`);
        for (let i = 0; i < (nextData.units || []).length; i++) {
          const u = nextData.units[i];
          if (!u || !u.code) continue;
          await client.query(
            `INSERT INTO ${SCHEMA}.units (code, prefix, name, city, state, head, head_emp_id, head_email, sort_order, status, custom, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())`,
            [u.code, u.prefix || 'SEH', u.name || u.code, u.city || '', u.state || '', u.head || '', u.headEmpId || '', u.headEmail || '', Number.isFinite(Number(u.sortOrder)) ? Number(u.sortOrder) : (i + 1), u.status === 'Inactive' ? 'Inactive' : 'Active', Boolean(u.custom)]
          );
        }
      }
      if (Object.prototype.hasOwnProperty.call(ds, 'users')) {
        await client.query(`DELETE FROM ${SCHEMA}.users`);
        for (const usr of (nextData.users || [])) {
          if (!usr || !usr.id) continue;
          await client.query(
            `INSERT INTO ${SCHEMA}.users (id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, pwd, can_view_graphs, allowed_tabs, exclude_from_org_chart, extra, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())`,
            [usr.id, usr.empId || '', usr.fname || '', usr.lname || '', usr.email || '', usr.role || 'unit_head', usr.unit || 'ALL', usr.assignedUnits ? JSON.stringify(usr.assignedUnits) : null, usr.dept || '', usr.status || 'Active', usr.pwd || usr.pass || 'Welcome@123', usr.canViewGraphs !== false, usr.allowedTabs ? JSON.stringify(usr.allowedTabs) : null, Boolean(usr.excludeFromOrgChart), JSON.stringify(usr)]
          );
        }
      }
      if (Object.prototype.hasOwnProperty.call(ds, 'directives')) {
        await client.query(`DELETE FROM ${SCHEMA}.directives`);
        for (const d of (nextData.directives || [])) {
          if (!d || !d.id) continue;
          await client.query(
            `INSERT INTO ${SCHEMA}.directives (id, planner_id, source, action_plan_key, unit_code, origin_month, title, owner, bucket, priority, due, status, remarks, comments, payload, created_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())`,
            [d.id, d.plannerId || '', d.source || '', d.actionPlanKey || '', d.unit || '', d.originMonth || '', d.title || '', d.owner || '', d.bucket || '', d.priority || 'Medium', d.due || '', d.status || 'Not Started', d.remarks || '', JSON.stringify(d.comments || []), JSON.stringify(d), Number(d.createdAt || 0)]
          );
        }
      }
      for (const extraKey of ['config', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos']) {
        if (Object.prototype.hasOwnProperty.call(ds, extraKey)) {
          await client.query(
            `INSERT INTO ${SCHEMA}.app_state_extras (key, value, updated_at)
             VALUES ($1, $2, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [extraKey, JSON.stringify(nextData[extraKey])]
          );
        }
      }
    }

    if ((Array.isArray(patch.auditLogsAppend) && patch.auditLogsAppend.length) || (Array.isArray(patch.auditLogsUpdate) && patch.auditLogsUpdate.length)) {
      await client.query(`DELETE FROM ${SCHEMA}.audit_logs`);
      for (const a of (nextData.auditLogs || []).slice(0, 250)) {
        if (!a || !a.id) continue;
        await client.query(
          `INSERT INTO ${SCHEMA}.audit_logs (id, action, category, details, target, severity, diff, actor, timestamp_iso, payload)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [a.id, a.action || '', a.category || '', a.details || '', a.target || '', a.severity || 'INFO', a.diff || '', a.actor || '', a.ts || a.timestamp || '', JSON.stringify(a)]
        );
      }
    }

    await client.query(
      `INSERT INTO ${SCHEMA}.app_state_extras (key, value, updated_at)
       VALUES ('meta', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify({ version, updatedAt })]
    );

    await client.query('COMMIT');
    return { version, updatedAt };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function loadFullStateFromPg() {
  const p = getPool();
  if (!p) return null;

  const [unitsRes, usersRes, repRes, apRes, dirRes, audRes, extRes] = await Promise.all([
    p.query(`SELECT * FROM ${SCHEMA}.units ORDER BY sort_order ASC, code ASC`),
    p.query(`SELECT * FROM ${SCHEMA}.users`),
    p.query(`SELECT * FROM ${SCHEMA}.kpi_reports`),
    p.query(`SELECT * FROM ${SCHEMA}.action_plans ORDER BY id ASC`),
    p.query(`SELECT payload FROM ${SCHEMA}.directives ORDER BY created_at DESC`),
    p.query(`SELECT payload FROM ${SCHEMA}.audit_logs ORDER BY created_at DESC LIMIT 250`),
    p.query(`SELECT key, value FROM ${SCHEMA}.app_state_extras`)
  ]);

  const extrasMap = new Map();
  extRes.rows.forEach(r => extrasMap.set(r.key, r.value));
  const meta = extrasMap.get('meta') || { version: 0, updatedAt: null };

  if (unitsRes.rows.length === 0 && usersRes.rows.length === 0 && repRes.rows.length === 0 && Number(meta.version || 0) === 0) {
    return { version: 0, updatedAt: null, data: null };
  }

  const units = unitsRes.rows.map(r => ({
    code: r.code,
    prefix: r.prefix,
    name: r.name,
    city: r.city,
    state: r.state,
    head: r.head,
    ...(r.head_emp_id ? { headEmpId: r.head_emp_id } : {}),
    ...(r.head_email ? { headEmail: r.head_email } : {}),
    sortOrder: r.sort_order,
    status: r.status,
    custom: r.custom
  }));

  const users = usersRes.rows.map(r => {
    const base = (r.extra && typeof r.extra === 'object') ? { ...r.extra } : {};
    return {
      ...base,
      id: r.id,
      empId: r.emp_id,
      fname: r.fname,
      lname: r.lname,
      email: r.email,
      role: r.role,
      unit: r.unit,
      ...(r.assigned_units ? { assignedUnits: r.assigned_units } : {}),
      dept: r.dept,
      status: r.status,
      pwd: r.pwd,
      canViewGraphs: r.can_view_graphs,
      ...(r.allowed_tabs ? { allowedTabs: r.allowed_tabs } : {}),
      excludeFromOrgChart: r.exclude_from_org_chart
    };
  });

  const actionPlansByReport = new Map();
  apRes.rows.forEach(ap => {
    const rk = `${ap.unit_code}|${ap.month_key}`;
    if (!actionPlansByReport.has(rk)) actionPlansByReport.set(rk, { prev: [], next: [] });
    const obj = (ap.extra && typeof ap.extra === 'object' && Object.keys(ap.extra).length > 0)
      ? { ...ap.extra }
      : {
          id: ap.id,
          item: ap.item,
          owner: ap.owner,
          due: ap.due,
          impact: ap.impact,
          status: ap.status,
          isDelayed: ap.is_delayed,
          remarks: ap.remarks,
          originMonth: ap.origin_month,
          monthsOpen: ap.months_open
        };
    if (ap.plan_type === 'prev') actionPlansByReport.get(rk).prev.push(obj);
    else actionPlansByReport.get(rk).next.push(obj);
  });

  const reports = {};
  repRes.rows.forEach(r => {
    const rk = `${r.unit_code}|${r.month_key}`;
    const aps = actionPlansByReport.get(rk) || { prev: [], next: [] };
    reports[rk] = {
      years: safeJson(r.fy_labels, YEARS),
      vol: safeJson(r.vol_actuals, {}),
      fin: safeJson(r.fin_actuals, {}),
      budget: {
        vol: safeJson(r.vol_budget, {}),
        fin: safeJson(r.fin_budget, {})
      },
      well: safeJson(r.well, []),
      wellShared: safeJson(r.well_shared, {}),
      wrong: safeJson(r.wrong, []),
      wrongMeta: safeJson(r.wrong_meta, {}),
      prevActions: aps.prev,
      nextActions: aps.next,
      status: r.status,
      submitted: r.submitted,
      submittedDate: r.submitted_date,
      userEdited: r.user_edited
    };
  });

  return {
    version: Number(meta.version || 1),
    updatedAt: meta.updatedAt || new Date().toISOString(),
    data: {
      units,
      users,
      directives: dirRes.rows.map(r => r.payload),
      auditLogs: audRes.rows.map(r => r.payload),
      reports,
      bpFeedback: extrasMap.get('bpFeedback') || {},
      dataCorrectionRequests: extrasMap.get('dataCorrectionRequests') || [],
      bharathTodos: extrasMap.get('bharathTodos') || [],
      config: extrasMap.get('config') || null
    }
  };
}

async function findUserByProxyHeader(email, empId) {
  const p = getPool();
  if (!p) return null;
  if (email) {
    const r = await p.query(`SELECT extra, id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, can_view_graphs, allowed_tabs FROM ${SCHEMA}.users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email]);
    if (r.rows[0]) {
      const row = r.rows[0];
      return { ...(row.extra || {}), id: row.id, empId: row.emp_id, fname: row.fname, lname: row.lname, email: row.email, role: row.role, unit: row.unit, assignedUnits: row.assigned_units || undefined, dept: row.dept, status: row.status, canViewGraphs: row.can_view_graphs, allowedTabs: row.allowed_tabs || undefined };
    }
  }
  if (empId) {
    const r = await p.query(`SELECT extra, id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, can_view_graphs, allowed_tabs FROM ${SCHEMA}.users WHERE LOWER(emp_id) = LOWER($1) OR LOWER(id) = LOWER($1) LIMIT 1`, [empId]);
    if (r.rows[0]) {
      const row = r.rows[0];
      return { ...(row.extra || {}), id: row.id, empId: row.emp_id, fname: row.fname, lname: row.lname, email: row.email, role: row.role, unit: row.unit, assignedUnits: row.assigned_units || undefined, dept: row.dept, status: row.status, canViewGraphs: row.can_view_graphs, allowedTabs: row.allowed_tabs || undefined };
    }
  }
  return null;
}

function getFyMonthKeys(fyStr) {
  const m = String(fyStr || 'FY26-27').match(/FY(\d{2})-(\d{2})/i);
  const startYr = m ? 2000 + parseInt(m[1], 10) : 2026;
  return YTD_FY_MONTH_ORDER.map((shortLabel, idx) => {
    const yr = idx >= 9 ? startYr + 1 : startYr;
    return { shortLabel, monthKey: `${shortLabel} ${yr}` };
  });
}

async function buildKpiMomChartPayload({ fy = 'FY26-27', unit = 'ALL', metric = 'op', includeAlumni = true }, fallbackData) {
  const meta = KPI_META[metric] || KPI_META.op;
  const yi = YEARS.indexOf(fy) !== -1 ? YEARS.indexOf(fy) : YEARS.length - 1;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const ppyYi = yi > 1 ? yi - 2 : -1;

  let activeUnits = [];
  let reportsMap = {};

  const p = getPool();
  if (p) {
    const [uRes, rRes] = await Promise.all([
      p.query(`SELECT code, name, status FROM ${SCHEMA}.units WHERE status != 'Inactive' ORDER BY sort_order ASC, code ASC`),
      p.query(`SELECT unit_code, month_key, vol_actuals, fin_actuals, vol_budget, fin_budget FROM ${SCHEMA}.kpi_reports`)
    ]);
    activeUnits = uRes.rows;
    rRes.rows.forEach(r => {
      reportsMap[`${r.unit_code}|${r.month_key}`] = {
        vol: r.vol_actuals || {},
        fin: r.fin_actuals || {},
        budget: { vol: r.vol_budget || {}, fin: r.fin_budget || {} }
      };
    });
  } else if (fallbackData) {
    activeUnits = (fallbackData.units || []).filter(u => u && u.status !== 'Inactive');
    reportsMap = fallbackData.reports || {};
  }

  const scopedUnits = (!unit || unit === 'ALL')
    ? activeUnits
    : activeUnits.filter(u => String(u.code).toUpperCase() === String(unit).toUpperCase());

  const applyAlumni = (!unit || unit === 'ALL') && meta.label === 'Non-Paying Surgeries (GoV)' && includeAlumni !== false;
  const months = getFyMonthKeys(fy);

  const sumMetricForMonth = (monthKey, yearIndex, useBudget) => {
    if (yearIndex < 0) return null;
    if (metric === 'opReal' || metric === 'ipReal' || metric === 'campProd') {
      let num = 0;
      let den = 0;
      let hasBoth = false;
      const numGrp = metric === 'campProd' ? 'vol' : 'fin';
      const numKey = metric === 'campProd' ? 'gov' : (metric === 'opReal' ? 'opRev' : 'ipRev');
      const denKey = metric === 'campProd' ? 'camps' : (metric === 'opReal' ? 'op' : 'ip');
      scopedUnits.forEach(u => {
        const rep = reportsMap[`${u.code}|${monthKey}`];
        const grp = useBudget ? (rep && rep.budget) : rep;
        const nv = grp && grp[numGrp] && grp[numGrp][numKey] ? grp[numGrp][numKey][yearIndex] : null;
        const dv = grp && grp.vol && grp.vol[denKey] ? grp.vol[denKey][yearIndex] : null;
        if (nv != null && dv != null && Number(dv) > 0) {
          num += Number(nv);
          den += Number(dv);
          hasBoth = true;
        }
      });
      if (!hasBoth || den <= 0) return null;
      return metric === 'campProd' ? Math.round(num / den) : Math.round((num * 100000) / den);
    }

    let sum = 0;
    let has = false;
    scopedUnits.forEach(u => {
      const rep = reportsMap[`${u.code}|${monthKey}`];
      const grp = useBudget ? (rep && rep.budget) : rep;
      const val = grp && grp[meta.group] && grp[meta.group][metric] ? grp[meta.group][metric][yearIndex] : null;
      if (val !== null && val !== undefined && !isNaN(Number(val))) {
        sum += Number(val);
        has = true;
      }
    });
    if (applyAlumni) {
      const alRep = reportsMap[`${ALUMNI_POOL_CODE}|${monthKey}`];
      const alGrp = useBudget ? (alRep && alRep.budget) : alRep;
      const alVal = alGrp && alGrp.vol && alGrp.vol.gov ? alGrp.vol.gov[yearIndex] : null;
      if (alVal !== null && alVal !== undefined && !isNaN(Number(alVal))) {
        sum += Number(alVal);
        has = true;
      }
    }
    return has ? (meta.kind === 'int' ? Math.round(sum) : sum) : null;
  };

  const labels = [];
  const actual = [];
  const budget = [];
  const py = [];
  const ppy = [];
  const rows = [];

  months.forEach(m => {
    labels.push(m.shortLabel);
    const aV = sumMetricForMonth(m.monthKey, yi, false);
    const bV = sumMetricForMonth(m.monthKey, yi, true);
    const pyV = sumMetricForMonth(m.monthKey, prevYi, false);
    const ppyV = sumMetricForMonth(m.monthKey, ppyYi, false);
    actual.push(aV);
    budget.push(bV);
    py.push(pyV);
    ppy.push(ppyV);
    rows.push({ shortLabel: m.shortLabel, monthKey: m.monthKey, actual: aV, budget: bV, py: pyV, ppy: ppyV });
  });

  const sumArr = arr => {
    const valid = arr.filter(v => v !== null && v !== undefined && !isNaN(Number(v)));
    if (!valid.length) return null;
    if (meta.kind === 'inr' || metric === 'campProd') {
      return Math.round(valid.reduce((s, v) => s + Number(v), 0) / valid.length);
    }
    return valid.reduce((s, v) => s + Number(v), 0);
  };

  const actTotal = sumArr(actual);
  const budTotal = sumArr(budget);
  const pyTotal = sumArr(py);
  const ppyTotal = sumArr(ppy);
  const achPct = (actTotal !== null && budTotal !== null && Number(budTotal) > 0) ? Number(((Number(actTotal) / Number(budTotal)) * 100).toFixed(1)) : null;
  const yoyPct = (actTotal !== null && pyTotal !== null && Number(pyTotal) !== 0) ? Number((((Number(actTotal) - Number(pyTotal)) / Math.abs(Number(pyTotal))) * 100).toFixed(1)) : null;
  const ppyYoyPct = (actTotal !== null && ppyTotal !== null && Number(ppyTotal) !== 0) ? Number((((Number(actTotal) - Number(ppyTotal)) / Math.abs(Number(ppyTotal))) * 100).toFixed(1)) : null;

  return {
    ok: true,
    source: p ? 'postgresql:op_excellence' : 'json-fallback',
    fy,
    unitScope: unit || 'ALL',
    metricKey: metric,
    metricLabel: meta.label,
    kind: meta.kind,
    labels,
    datasets: { ppy, py, budget, actual },
    summary: {
      budTotal,
      actTotal,
      pyTotal,
      ppyTotal,
      achPct,
      yoyPct,
      ppyYoyPct,
      alumniIncluded: applyAlumni
    },
    rows
  };
}

module.exports = {
  SCHEMA,
  isPostgresEnabled,
  getPool,
  ensureSchema,
  loadFullStateFromPg,
  saveFullStateToPg,
  applyPatchToPg,
  findUserByProxyHeader,
  buildKpiMomChartPayload
};
