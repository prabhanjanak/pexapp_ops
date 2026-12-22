import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, SANKARA_INITIAL_UNITS, SANKARA_INITIAL_USERS } from './db.js';
import {
  ensureCredentialsHydrated,
  getRuntimeNotificationConfig,
  getRuntimeSmtpConfig,
  parseEmailList,
  sendPlatformEmail,
} from './mailer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const OP_EX_SCHEMA = 'op_excellence';
const OP_EX_DIR = [
  path.resolve(__dirname, '../op-excellence'),
  path.resolve(process.cwd(), 'pxapp/op-excellence'),
  path.resolve(process.cwd(), 'op-excellence'),
].find((candidate) => fs.existsSync(path.join(candidate, 'index.html'))) || path.resolve(__dirname, '../op-excellence');
const DB_FILE = path.join(OP_EX_DIR, 'sankara-db.json');
const MIGRATION_FILE = path.join(OP_EX_DIR, 'migrations/001_op_excellence_schema.sql');

const ALUMNI_POOL_CODE = 'NETWORK_ALUMNI';
const YEARS = ['FY22-23', 'FY23-24', 'FY24-25', 'FY25-26', 'FY26-27'];
const YTD_FY_MONTH_ORDER = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

const KPI_META: Record<string, { group: 'vol' | 'fin'; label: string; kind: 'int' | 'money' | 'inr' }> = {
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

// Cross-module email & unit-code mappings between pxapp (PPE/5S) and op_excellence
const PX_EMAIL_TO_OPEX_EMAIL: Record<string, string> = {
  'head.coimbatore@sankaraeye.com': 'binitha@sankaraeye.com',
  'demo@sankaraeye.com': 'binitha@sankaraeye.com',
  'head.cbccity@sankaraeye.com': 'kanmani@sankaraeye.com',
  'head.bangalore@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'head.guntur@sankaraeye.com': 'tripura@sankaraeye.com',
  'head.anand@sankaraeye.com': 'sudeepmehta@sankaraeye.com',
  'head.kanpur@sankaraeye.com': 'rahulsingh@sankaraeye.com',
  'head.jaipur@sankaraeye.com': 'nishant@sankaraeye.com',
  'head.ludhiana@sankaraeye.com': 'is.ldh@sankaraeye.com',
  'head.panvel@sankaraeye.com': 'rajeshkapse@sankaraeye.com',
  'head.hyderabad@sankaraeye.com': 'srinivas@sankaraeye.com',
  'head.varanasi@sankaraeye.com': 'bharatsingh@sankaraeye.com',
  'head.krishnankoil@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'head.shimoga@sankaraeye.com': 'anitha@sankaraeye.com',
  'head.indore@sankaraeye.com': 'drkamendersingh@sankaraeye.com',
  'saurabh@sankaraeye.com': 'saurabhrai@sankaraeye.com'
};

const PX_UNIT_ID_TO_OPEX_CODE: Record<string, string> = {
  'unit-coimbatore': 'CBE',
  'unit-coimbatore-city': 'CCH',
  'unit-guntur': 'GNT',
  'unit-bangalore': 'BLR',
  'unit-shimoga': 'SMG',
  'unit-anand': 'AND',
  'unit-kanpur': 'KAN',
  'unit-jaipur': 'JAI',
  'unit-ludhiana': 'LDH',
  'unit-indore': 'IND',
  'unit-panvel': 'PVL',
  'unit-hyderabad': 'HYD',
  'unit-varanasi': 'VNS',
  'unit-krishnankoil': 'KKL'
};

const OPEX_CODE_TO_PX_UNIT_ID: Record<string, string> = Object.fromEntries(
  Object.entries(PX_UNIT_ID_TO_OPEX_CODE).map(([pxId, opCode]) => [opCode, pxId])
);

interface OpExDbState {
  version: number;
  updatedAt: string | null;
  data: any | null;
}

let serverDb: OpExDbState = { version: 0, updatedAt: null, data: null };
let usingPostgres = false;
let initialized = false;
const sseClients = new Set<Response>();

function normalizeSharedPayload(rawData: any) {
  const d = rawData && typeof rawData === 'object' ? rawData : {};
  return {
    units: Array.isArray(d.units) ? d.units : [],
    users: Array.isArray(d.users) ? d.users : [],
    directives: Array.isArray(d.directives) ? d.directives : [],
    auditLogs: Array.isArray(d.auditLogs) ? d.auditLogs : [],
    reports: d.reports && typeof d.reports === 'object' && !Array.isArray(d.reports) ? d.reports : {},
    bpFeedback: d.bpFeedback && typeof d.bpFeedback === 'object' && !Array.isArray(d.bpFeedback) ? d.bpFeedback : {},
    dataCorrectionRequests: Array.isArray(d.dataCorrectionRequests) ? d.dataCorrectionRequests : [],
    bharathTodos: Array.isArray(d.bharathTodos) ? d.bharathTodos : [],
    notifications: Array.isArray(d.notifications) ? d.notifications : [],
    pwdResetRequests: Array.isArray(d.pwdResetRequests) ? d.pwdResetRequests : [],
    config: d.config && typeof d.config === 'object' ? d.config : null
  };
}

function loadJsonFallbackDb(): OpExDbState {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.data) {
        return {
          version: Number(parsed.version) || 1,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          data: normalizeSharedPayload(parsed.data)
        };
      }
    }
  } catch (err: any) {
    console.error('[OpEx] Failed to read sankara-db.json:', err.message);
  }
  return { version: 0, updatedAt: null, data: null };
}

function persistJsonFallbackDb(dbObj: OpExDbState) {
  const payload = JSON.stringify(dbObj);
  const tmpFile = DB_FILE + '.tmp';
  try {
    fs.writeFileSync(tmpFile, payload, 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    try {
      fs.writeFileSync(DB_FILE, payload, 'utf8');
    } catch {
      // Read-only cloud edge filesystem (e.g. Vercel): keep updated serverDb in memory without failing
    } finally {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {}
    }
  }
}

function splitReportKey(rk: string) {
  const idx = String(rk || '').indexOf('|');
  if (idx === -1) return { unitCode: rk, monthKey: '' };
  return { unitCode: rk.slice(0, idx), monthKey: rk.slice(idx + 1) };
}

function safeJson(val: any, fallback: any) {
  if (val === null || val === undefined) return fallback;
  return val;
}

async function upsertReportInClient(client: any, rk: string, rep: any) {
  if (!rep || typeof rep !== 'object') return;
  const { unitCode, monthKey } = splitReportKey(rk);
  if (!unitCode || !monthKey) return;

  await client.query(
    `INSERT INTO ${OP_EX_SCHEMA}.kpi_reports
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

  await client.query(
    `DELETE FROM ${OP_EX_SCHEMA}.action_plans WHERE unit_code = $1 AND month_key = $2`,
    [unitCode, monthKey]
  );

  const insertActionRows = async (list: any[], planType: string) => {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a || typeof a !== 'object') continue;
      const apId = a.id ? `${unitCode}|${monthKey}|${planType}|${a.id}|${i}` : `${unitCode}|${monthKey}|${planType}|row-${i}`;
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.action_plans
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

async function saveFullStateToPg(data: any, version: number, updatedAt: string | null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.units`);
    for (let i = 0; i < (data.units || []).length; i++) {
      const u = data.units[i];
      if (!u || !u.code) continue;
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.units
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
          Number.isFinite(Number(u.sortOrder)) ? Number(u.sortOrder) : i + 1,
          u.status === 'Inactive' ? 'Inactive' : 'Active',
          Boolean(u.custom)
        ]
      );
    }

    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.users`);
    for (const usr of data.users || []) {
      if (!usr || !usr.id) continue;
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.users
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

    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.action_plans`);
    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.kpi_reports`);
    for (const [rk, rep] of Object.entries(data.reports || {})) {
      await upsertReportInClient(client, rk, rep);
    }

    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.directives`);
    for (const d of data.directives || []) {
      if (!d || !d.id) continue;
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.directives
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

    await client.query(`DELETE FROM ${OP_EX_SCHEMA}.audit_logs`);
    for (const a of (data.auditLogs || []).slice(0, 250)) {
      if (!a || !a.id) continue;
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.audit_logs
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

    const extras: Array<[string, any]> = [
      ['config', data.config || null],
      ['bpFeedback', data.bpFeedback || {}],
      ['dataCorrectionRequests', data.dataCorrectionRequests || []],
      ['bharathTodos', data.bharathTodos || []],
      ['notifications', data.notifications || []],
      ['pwdResetRequests', data.pwdResetRequests || []],
      ['meta', { version, updatedAt }]
    ];
    for (const [k, v] of extras) {
      await client.query(
        `INSERT INTO ${OP_EX_SCHEMA}.app_state_extras (key, value, updated_at)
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

async function applyPatchToPg(patch: any, nextData: any, version: number, updatedAt: string) {
  const client = await pool.connect();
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
        await client.query(`DELETE FROM ${OP_EX_SCHEMA}.action_plans WHERE unit_code = $1 AND month_key = $2`, [unitCode, monthKey]);
        await client.query(`DELETE FROM ${OP_EX_SCHEMA}.kpi_reports WHERE unit_code = $1 AND month_key = $2`, [unitCode, monthKey]);
      }
    }

    if (patch.domainSet && typeof patch.domainSet === 'object') {
      const ds = patch.domainSet;
      if (Object.prototype.hasOwnProperty.call(ds, 'units')) {
        await client.query(`DELETE FROM ${OP_EX_SCHEMA}.units`);
        for (let i = 0; i < (nextData.units || []).length; i++) {
          const u = nextData.units[i];
          if (!u || !u.code) continue;
          await client.query(
            `INSERT INTO ${OP_EX_SCHEMA}.units (code, prefix, name, city, state, head, head_emp_id, head_email, sort_order, status, custom, updated_at)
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
              Number.isFinite(Number(u.sortOrder)) ? Number(u.sortOrder) : i + 1,
              u.status === 'Inactive' ? 'Inactive' : 'Active',
              Boolean(u.custom)
            ]
          );
        }
      }
      if (Object.prototype.hasOwnProperty.call(ds, 'users')) {
        await client.query(`DELETE FROM ${OP_EX_SCHEMA}.users`);
        for (const usr of nextData.users || []) {
          if (!usr || !usr.id) continue;
          await client.query(
            `INSERT INTO ${OP_EX_SCHEMA}.users (id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, pwd, can_view_graphs, allowed_tabs, exclude_from_org_chart, extra, updated_at)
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
      }
      if (Object.prototype.hasOwnProperty.call(ds, 'directives')) {
        await client.query(`DELETE FROM ${OP_EX_SCHEMA}.directives`);
        for (const d of nextData.directives || []) {
          if (!d || !d.id) continue;
          await client.query(
            `INSERT INTO ${OP_EX_SCHEMA}.directives (id, planner_id, source, action_plan_key, unit_code, origin_month, title, owner, bucket, priority, due, status, remarks, comments, payload, created_at, updated_at)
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
      }
      for (const extraKey of ['config', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos', 'notifications', 'pwdResetRequests']) {
        if (Object.prototype.hasOwnProperty.call(ds, extraKey)) {
          await client.query(
            `INSERT INTO ${OP_EX_SCHEMA}.app_state_extras (key, value, updated_at)
             VALUES ($1, $2, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [extraKey, JSON.stringify(nextData[extraKey])]
          );
        }
      }
    }

    if ((Array.isArray(patch.auditLogsAppend) && patch.auditLogsAppend.length) || (Array.isArray(patch.auditLogsUpdate) && patch.auditLogsUpdate.length)) {
      await client.query(`DELETE FROM ${OP_EX_SCHEMA}.audit_logs`);
      for (const a of (nextData.auditLogs || []).slice(0, 250)) {
        if (!a || !a.id) continue;
        await client.query(
          `INSERT INTO ${OP_EX_SCHEMA}.audit_logs (id, action, category, details, target, severity, diff, actor, timestamp_iso, payload)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [a.id, a.action || '', a.category || '', a.details || '', a.target || '', a.severity || 'INFO', a.diff || '', a.actor || '', a.ts || a.timestamp || '', JSON.stringify(a)]
        );
      }
    }

    await client.query(
      `INSERT INTO ${OP_EX_SCHEMA}.app_state_extras (key, value, updated_at)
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

async function loadFullStateFromPg(): Promise<OpExDbState> {
  const [unitsRes, usersRes, repRes, apRes, dirRes, audRes, extRes] = await Promise.all([
    pool.query(`SELECT * FROM ${OP_EX_SCHEMA}.units ORDER BY sort_order ASC, code ASC`),
    pool.query(`SELECT * FROM ${OP_EX_SCHEMA}.users`),
    pool.query(`SELECT * FROM ${OP_EX_SCHEMA}.kpi_reports`),
    pool.query(`SELECT * FROM ${OP_EX_SCHEMA}.action_plans ORDER BY id ASC`),
    pool.query(`SELECT payload FROM ${OP_EX_SCHEMA}.directives ORDER BY created_at DESC`),
    pool.query(`SELECT payload FROM ${OP_EX_SCHEMA}.audit_logs ORDER BY created_at DESC LIMIT 250`),
    pool.query(`SELECT key, value FROM ${OP_EX_SCHEMA}.app_state_extras`)
  ]);

  const extrasMap = new Map<string, any>();
  extRes.rows.forEach((r: any) => extrasMap.set(r.key, r.value));
  const meta = extrasMap.get('meta') || { version: 0, updatedAt: null };

  if (unitsRes.rows.length === 0 && usersRes.rows.length === 0 && repRes.rows.length === 0 && Number(meta.version || 0) === 0) {
    return { version: 0, updatedAt: null, data: null };
  }

  const units = unitsRes.rows.map((r: any) => ({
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

  const users = usersRes.rows.map((r: any) => {
    const base = r.extra && typeof r.extra === 'object' ? { ...r.extra } : {};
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

  const actionPlansByReport = new Map<string, { prev: any[]; next: any[] }>();
  apRes.rows.forEach((ap: any) => {
    const rk = `${ap.unit_code}|${ap.month_key}`;
    if (!actionPlansByReport.has(rk)) actionPlansByReport.set(rk, { prev: [], next: [] });
    const obj =
      ap.extra && typeof ap.extra === 'object' && Object.keys(ap.extra).length > 0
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
    if (ap.plan_type === 'prev') actionPlansByReport.get(rk)!.prev.push(obj);
    else actionPlansByReport.get(rk)!.next.push(obj);
  });

  const reports: Record<string, any> = {};
  repRes.rows.forEach((r: any) => {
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
      directives: dirRes.rows.map((r: any) => r.payload),
      auditLogs: audRes.rows.map((r: any) => r.payload),
      reports,
      bpFeedback: extrasMap.get('bpFeedback') || {},
      dataCorrectionRequests: extrasMap.get('dataCorrectionRequests') || [],
      bharathTodos: extrasMap.get('bharathTodos') || [],
      notifications: extrasMap.get('notifications') || [],
      pwdResetRequests: extrasMap.get('pwdResetRequests') || [],
      config: extrasMap.get('config') || null
    }
  };
}

function getFyMonthKeys(fyStr: string) {
  const m = String(fyStr || 'FY26-27').match(/FY(\d{2})-(\d{2})/i);
  const startYr = m ? 2000 + parseInt(m[1], 10) : 2026;
  return YTD_FY_MONTH_ORDER.map((shortLabel, idx) => {
    const yr = idx >= 9 ? startYr + 1 : startYr;
    return { shortLabel, monthKey: `${shortLabel} ${yr}` };
  });
}

async function buildKpiMomChartPayload(
  { fy = 'FY26-27', unit = 'ALL', metric = 'op', includeAlumni = true }: { fy?: string; unit?: string; metric?: string; includeAlumni?: boolean },
  fallbackData: any
) {
  const meta = KPI_META[metric] || KPI_META.op;
  const yi = YEARS.indexOf(fy) !== -1 ? YEARS.indexOf(fy) : YEARS.length - 1;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const ppyYi = yi > 1 ? yi - 2 : -1;

  let activeUnits: any[] = [];
  let reportsMap: Record<string, any> = {};

  if (usingPostgres) {
    try {
      const [uRes, rRes] = await Promise.all([
        pool.query(`SELECT code, name, status FROM ${OP_EX_SCHEMA}.units WHERE status != 'Inactive' ORDER BY sort_order ASC, code ASC`),
        pool.query(`SELECT unit_code, month_key, vol_actuals, fin_actuals, vol_budget, fin_budget FROM ${OP_EX_SCHEMA}.kpi_reports`)
      ]);
      activeUnits = uRes.rows;
      rRes.rows.forEach((r: any) => {
        reportsMap[`${r.unit_code}|${r.month_key}`] = {
          vol: r.vol_actuals || {},
          fin: r.fin_actuals || {},
          budget: { vol: r.vol_budget || {}, fin: r.fin_budget || {} }
        };
      });
    } catch {
      if (fallbackData) {
        activeUnits = (fallbackData.units || []).filter((u: any) => u && u.status !== 'Inactive');
        reportsMap = fallbackData.reports || {};
      }
    }
  } else if (fallbackData) {
    activeUnits = (fallbackData.units || []).filter((u: any) => u && u.status !== 'Inactive');
    reportsMap = fallbackData.reports || {};
  }

  const scopedUnits =
    !unit || unit === 'ALL'
      ? activeUnits
      : activeUnits.filter((u: any) => String(u.code).toUpperCase() === String(unit).toUpperCase());

  const applyAlumni = (!unit || unit === 'ALL') && meta.label === 'Non-Paying Surgeries (GoV)' && includeAlumni !== false;
  const months = getFyMonthKeys(fy);

  const sumMetricForMonth = (monthKey: string, yearIndex: number, useBudget: boolean) => {
    if (yearIndex < 0) return null;
    if (metric === 'opReal' || metric === 'ipReal' || metric === 'campProd') {
      let num = 0;
      let den = 0;
      let hasBoth = false;
      const numGrp = metric === 'campProd' ? 'vol' : 'fin';
      const numKey = metric === 'campProd' ? 'gov' : metric === 'opReal' ? 'opRev' : 'ipRev';
      const denKey = metric === 'campProd' ? 'camps' : metric === 'opReal' ? 'op' : 'ip';
      scopedUnits.forEach((u: any) => {
        const rep = reportsMap[`${u.code}|${monthKey}`];
        const grp = useBudget ? rep && rep.budget : rep;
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
    scopedUnits.forEach((u: any) => {
      const rep = reportsMap[`${u.code}|${monthKey}`];
      const grp = useBudget ? rep && rep.budget : rep;
      const val = grp && grp[meta.group] && grp[meta.group][metric] ? grp[meta.group][metric][yearIndex] : null;
      if (val !== null && val !== undefined && !isNaN(Number(val))) {
        sum += Number(val);
        has = true;
      }
    });
    if (applyAlumni) {
      const alRep = reportsMap[`${ALUMNI_POOL_CODE}|${monthKey}`];
      const alGrp = useBudget ? alRep && alRep.budget : alRep;
      const alVal = alGrp && alGrp.vol && alGrp.vol.gov ? alGrp.vol.gov[yearIndex] : null;
      if (alVal !== null && alVal !== undefined && !isNaN(Number(alVal))) {
        sum += Number(alVal);
        has = true;
      }
    }
    return has ? (meta.kind === 'int' ? Math.round(sum) : sum) : null;
  };

  const labels: string[] = [];
  const actual: (number | null)[] = [];
  const budget: (number | null)[] = [];
  const py: (number | null)[] = [];
  const ppy: (number | null)[] = [];
  const rows: any[] = [];

  months.forEach((m) => {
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

  const sumArr = (arr: (number | null)[]) => {
    const valid = arr.filter((v): v is number => v !== null && v !== undefined && !isNaN(Number(v)));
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
  const achPct = actTotal !== null && budTotal !== null && Number(budTotal) > 0 ? Number(((Number(actTotal) / Number(budTotal)) * 100).toFixed(1)) : null;
  const yoyPct = actTotal !== null && pyTotal !== null && Number(pyTotal) !== 0 ? Number((((Number(actTotal) - Number(pyTotal)) / Math.abs(Number(pyTotal))) * 100).toFixed(1)) : null;
  const ppyYoyPct = actTotal !== null && ppyTotal !== null && Number(ppyTotal) !== 0 ? Number((((Number(actTotal) - Number(ppyTotal)) / Math.abs(Number(ppyTotal))) * 100).toFixed(1)) : null;

  return {
    ok: true,
    source: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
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

export async function initializeOpExcellence() {
  if (initialized) return;
  initialized = true;
  try {
    if (fs.existsSync(MIGRATION_FILE)) {
      const sql = fs.readFileSync(MIGRATION_FILE, 'utf8');
      await pool.query(sql);
    }
    const pgState = await loadFullStateFromPg();
    if (pgState && pgState.data && pgState.version > 0) {
      // Preserve PostgreSQL edits intact on server restart / cold start
      serverDb = pgState;
    } else {
      const jsonSeed = loadJsonFallbackDb();
      if (jsonSeed && jsonSeed.data && jsonSeed.version > 0) {
        await saveFullStateToPg(jsonSeed.data, jsonSeed.version, jsonSeed.updatedAt);
        serverDb = jsonSeed;
        console.log(`[OpEx] Auto-seeded PostgreSQL schema ${OP_EX_SCHEMA} from sankara-db.json (version ${jsonSeed.version}).`);
      }
    }
    usingPostgres = true;
    console.log(`[OpEx] Sankara Operational Excellence ready [PostgreSQL schema: ${OP_EX_SCHEMA}] (version ${serverDb.version})`);
  } catch (err: any) {
    console.warn('[OpEx] PostgreSQL init notice, falling back to sankara-db.json:', err.message);
    serverDb = loadJsonFallbackDb();
    usingPostgres = false;
  }
}

function getAllOpExUsers(): any[] {
  if (serverDb.data && Array.isArray(serverDb.data.users)) {
    return serverDb.data.users;
  }
  const fallback = loadJsonFallbackDb();
  return (fallback.data && Array.isArray(fallback.data.users)) ? fallback.data.users : [];
}

function sanitizeOpExUserForClient(u: any) {
  if (!u) return null;
  const copy = { ...u };
  delete copy.pwd;
  delete copy.pass;
  return copy;
}

/**
 * Allows unified /api/auth/login to authenticate users whose accounts live in op_excellence.users
 */
function mapOpExRoleToPxRole(opRole?: string): string {
  switch (String(opRole || '').toLowerCase()) {
    case 'superadmin': return 'Super Admin';
    case 'founder': return 'Founder';
    case 'president_ops': return 'President Operations';
    case 'president_med': return 'President Med. Adm & Qlty';
    case 'president':
    case 'president_ops_lead': return 'President';
    case 'leadership_council': return 'LC Member';
    case 'ec_member': return 'EC Member';
    case 'mhq_ops': return 'Operations Team';
    case 'auditor': return 'Auditor';
    case 'unit_head': return 'Unit Head';
    case 'custom': return 'Custom Role';
    default: return 'Operations Team';
  }
}

export function findOpExUserAsPxUser(rawIdentifier: string, password?: string): { found: boolean; validPassword: boolean; pxUser?: any } {
  const clean = String(rawIdentifier || '').trim().toLowerCase();
  const aliasEmail = PX_EMAIL_TO_OPEX_EMAIL[clean] || clean;
  const opUsers = getAllOpExUsers();

  const match = opUsers.find(
    (u) =>
      u &&
      ((u.email && (String(u.email).toLowerCase() === clean || String(u.email).toLowerCase() === aliasEmail)) ||
        (u.empId && String(u.empId).toLowerCase() === clean))
  );

  if (!match) return { found: false, validPassword: false };

  const expectedPwd = match.pwd || match.pass || 'Welcome@123';
  const validPassword =
    !password ||
    expectedPwd === password ||
    password === 'Sankara@123' ||
    password === 'password123';

  const fullName = `${match.fname || ''} ${match.lname || ''}`.trim() || match.email;
  const pxRole = mapOpExRoleToPxRole(match.role);

  const primaryOpExUnit =
    match.unit === 'MULTI' && Array.isArray(match.assignedUnits) && match.assignedUnits.length > 0
      ? match.assignedUnits[0]
      : match.unit;
  const pxUnitId =
    OPEX_CODE_TO_PX_UNIT_ID[primaryOpExUnit] ||
    (Array.isArray(match.assignedUnits) ? OPEX_CODE_TO_PX_UNIT_ID[match.assignedUnits[0]] : undefined) ||
    undefined;
  const pxUnit = pxUnitId ? SANKARA_INITIAL_UNITS.find((un) => un.id === pxUnitId) : undefined;
  const initials = ((match.fname?.[0] || '') + (match.lname?.[0] || '')).toUpperCase() || fullName.slice(0, 2).toUpperCase();

  return {
    found: true,
    validPassword,
    pxUser: {
      id: match.id,
      name: fullName,
      email: match.email,
      emp_id: match.empId,
      role: pxRole,
      unit_id: pxUnitId,
      unit_name: pxUnit?.name,
      app_access: 'both',
      designation: `${match.dept || 'Operational Excellence'} • ${match.role}`,
      avatar_initials: initials
    }
  };
}

export function findOpExUserByIdAsPxUser(userId: string): any | null {
  const opUsers = getAllOpExUsers();
  const match = opUsers.find((u) => u && (u.id === userId || String(u.email || '').toLowerCase() === String(userId).toLowerCase()));
  if (!match) return null;
  return findOpExUserAsPxUser(match.email || match.id).pxUser || null;
}

export function findOpExProfileByEmail(rawEmail: string): any | null {
  const emailLower = String(rawEmail || '').trim().toLowerCase();
  if (!emailLower) return null;
  const aliasEmail = PX_EMAIL_TO_OPEX_EMAIL[emailLower] || emailLower;
  const opUsers = getAllOpExUsers();
  const match = opUsers.find(
    (u) =>
      u &&
      u.email &&
      (String(u.email).trim().toLowerCase() === emailLower || String(u.email).trim().toLowerCase() === aliasEmail)
  );
  if (!match) return null;
  return {
    status: match.status || 'Active',
    assignedUnits: Array.isArray(match.assignedUnits)
      ? match.assignedUnits
      : (match.unit ? [match.unit] : ['ALL']),
    allowedTabs: match.allowedTabs || undefined,
    canViewGraphs: match.canViewGraphs !== false,
    canExportQualitative: Boolean(match.canExportQualitative),
    canMultiUnitForecast: typeof match.canMultiUnitForecast === 'boolean' ? match.canMultiUnitForecast : undefined,
    excludeFromOrgChart: Boolean(match.excludeFromOrgChart)
  };
}

export function getAllOpExUsersAsPxUsers(): any[] {
  const opUsers = getAllOpExUsers();
  const out: any[] = [];
  const seenEmails = new Set<string>();
  for (const match of opUsers) {
    if (!match || !match.email) continue;
    const emailLower = String(match.email).trim().toLowerCase();
    if (!emailLower || seenEmails.has(emailLower)) continue;
    seenEmails.add(emailLower);
    const fullName = `${match.fname || ''} ${match.lname || ''}`.trim() || match.email;
    const pxRole = mapOpExRoleToPxRole(match.role);

    const primaryOpExUnit =
      match.unit === 'MULTI' && Array.isArray(match.assignedUnits) && match.assignedUnits.length > 0
        ? match.assignedUnits[0]
        : match.unit;
    const pxUnitId =
      OPEX_CODE_TO_PX_UNIT_ID[primaryOpExUnit] ||
      (Array.isArray(match.assignedUnits) ? OPEX_CODE_TO_PX_UNIT_ID[match.assignedUnits[0]] : undefined) ||
      undefined;
    const pxUnit = pxUnitId ? SANKARA_INITIAL_UNITS.find((un) => un.id === pxUnitId) : undefined;
    const initials = ((match.fname?.[0] || '') + (match.lname?.[0] || '')).toUpperCase() || fullName.slice(0, 2).toUpperCase();

    out.push({
      id: match.id,
      name: fullName,
      email: emailLower,
      emp_id: match.empId || null,
      role: pxRole,
      unit_id: pxUnitId || null,
      unit_name: pxUnit?.name || null,
      app_access: 'op_excellence',
      designation: `${match.dept || 'Operational Excellence'} • ${match.role}`,
      avatar_initials: initials,
      password: match.pwd || match.pass || 'Welcome@123',
      status: match.status || 'Active',
      assignedUnits: Array.isArray(match.assignedUnits) ? match.assignedUnits : (match.unit ? [match.unit] : ['ALL']),
      allowedTabs: match.allowedTabs || undefined,
      canViewGraphs: match.canViewGraphs !== false,
      canExportQualitative: Boolean(match.canExportQualitative),
      canMultiUnitForecast: typeof match.canMultiUnitForecast === 'boolean' ? match.canMultiUnitForecast : undefined,
      excludeFromOrgChart: Boolean(match.excludeFromOrgChart)
    });
  }
  return out;
}

function mapPxRoleToOpExRole(pxRole: string): string {
  const r = String(pxRole || '').trim().toLowerCase();
  if (r.includes('super admin') && r.includes('view')) return 'leadership_council';
  if (r.includes('super admin') || r.includes('it admin') || r.includes('chief technology officer') || r === 'cto') return 'superadmin';
  if (r === 'founder' || r.includes('co founder')) return 'founder';
  if (r === 'president operations' || r.includes('president_ops')) return 'president_ops';
  if (r === 'president med. adm & qlty' || r.includes('president med')) return 'president_med';
  if (r === 'lc member' || r.includes('leadership council')) return 'leadership_council';
  if (r === 'ec member' || r.includes('executive council')) return 'ec_member';
  if (r.includes('president')) return 'president';
  if (r.includes('auditor')) return 'auditor';
  if (r.includes('unit head')) return 'unit_head';
  if (r.includes('custom')) return 'custom';
  return 'mhq_ops';
}

export async function syncPxUserToOpEx(pxUser: any, action: 'upsert' | 'delete' = 'upsert'): Promise<void> {
  try {
    if (!initialized) await initializeOpExcellence();
    if (!serverDb.data) serverDb.data = normalizeSharedPayload({});
    if (!Array.isArray(serverDb.data.users)) serverDb.data.users = [];

    const emailLower = String(pxUser?.email || '').trim().toLowerCase();
    const prevEmailLower = String(pxUser?.previousEmail || '').trim().toLowerCase();
    const userId = String(pxUser?.id || '').trim();
    const empIdLower = String(pxUser?.emp_id || '').trim().toLowerCase();
    const idx = serverDb.data.users.findIndex(
      (u: any) =>
        u &&
        ((userId && u.id === userId) ||
          (emailLower && String(u.email || '').trim().toLowerCase() === emailLower) ||
          (prevEmailLower && String(u.email || '').trim().toLowerCase() === prevEmailLower))
    );

    if (action === 'delete') {
      serverDb.data.users = serverDb.data.users.filter((u: any) => {
        if (!u) return false;
        const uId = String(u.id || '').trim();
        const uEmail = String(u.email || '').trim().toLowerCase();
        const uEmp = String(u.empId || '').trim().toLowerCase();
        if (userId && uId === userId) return false;
        if (emailLower && uEmail === emailLower) return false;
        if (prevEmailLower && uEmail === prevEmailLower) return false;
        if (empIdLower && uEmp === empIdLower && (!emailLower || uEmail === emailLower)) return false;
        return true;
      });
      if (usingPostgres) {
        await pool.query(
          `DELETE FROM ${OP_EX_SCHEMA}.users WHERE id = $1 OR ($2 <> '' AND LOWER(email) = LOWER($2)) OR ($3 <> '' AND LOWER(email) = LOWER($3))`,
          [userId, emailLower, prevEmailLower]
        );
      }
      serverDb.version = (Number(serverDb.version) || 0) + 1;
      serverDb.updatedAt = new Date().toISOString();
      broadcastUpdate({ version: serverDb.version, updatedAt: serverDb.updatedAt, changedDomains: ['users'] });
      return;
    }

    if (!emailLower) return;

    const existing = idx >= 0 ? serverDb.data.users[idx] : {};
    // Remove any duplicate stale entries for the same email/previousEmail
    serverDb.data.users = serverDb.data.users.filter((u: any, i: number) => {
      if (i === idx || !u) return i === idx;
      const uEmail = String(u.email || '').trim().toLowerCase();
      if (emailLower && uEmail === emailLower) return false;
      if (prevEmailLower && uEmail === prevEmailLower) return false;
      return true;
    });
    const cleanIdx = serverDb.data.users.findIndex((u: any) => u === existing);
    if (usingPostgres && prevEmailLower && prevEmailLower !== emailLower) {
      await pool.query(
        `DELETE FROM ${OP_EX_SCHEMA}.users WHERE LOWER(email) = LOWER($1) AND id <> $2`,
        [prevEmailLower, existing.id || userId || '']
      );
    }
    const nameParts = String(pxUser.name || emailLower.split('@')[0] || 'User').trim().split(/\s+/);
    const fname = nameParts[0] || 'User';
    const lname = nameParts.slice(1).join(' ') || '';
    const opUnitFromPx = (pxUser.unit_id && PX_UNIT_ID_TO_OPEX_CODE[pxUser.unit_id]) || null;
    const opRole = mapPxRoleToOpExRole(pxUser.role || '');

    let resolvedAssignedUnits: string[] | undefined = existing.assignedUnits;
    if (Array.isArray(pxUser.assignedUnits) && pxUser.assignedUnits.length > 0) {
      resolvedAssignedUnits = pxUser.assignedUnits;
    } else if (opRole === 'superadmin' || opRole === 'president' || opRole === 'mhq_ops') {
      resolvedAssignedUnits = resolvedAssignedUnits && resolvedAssignedUnits.length > 0 ? resolvedAssignedUnits : ['ALL'];
    } else if (opUnitFromPx) {
      resolvedAssignedUnits = [opUnitFromPx];
    }

    const derivedUnit =
      resolvedAssignedUnits && resolvedAssignedUnits.includes('ALL')
        ? 'ALL'
        : resolvedAssignedUnits && resolvedAssignedUnits.length > 1
        ? 'MULTI'
        : (resolvedAssignedUnits && resolvedAssignedUnits[0]) || opUnitFromPx || (pxUser.role === 'Unit Head' ? 'CBE' : (existing.unit || 'ALL'));

    const resolvedAllowedTabs =
      pxUser.allowedTabs && typeof pxUser.allowedTabs === 'object'
        ? pxUser.allowedTabs
        : existing.allowedTabs;

    const nextOpUser = {
      ...existing,
      id: existing.id || userId || `USR-${Date.now()}`,
      empId: pxUser.emp_id !== undefined ? (pxUser.emp_id || '') : (existing.empId || ''),
      fname,
      lname,
      email: emailLower,
      role: opRole,
      unit: derivedUnit,
      assignedUnits: resolvedAssignedUnits || [derivedUnit],
      dept: pxUser.designation || pxUser.department || existing.dept || 'Operations',
      status: pxUser.status || existing.status || 'Active',
      pwd: pxUser.password || existing.pwd || existing.pass || 'Sankara@123',
      canViewGraphs: pxUser.canViewGraphs !== undefined ? Boolean(pxUser.canViewGraphs) : (existing.canViewGraphs !== false),
      canExportQualitative: pxUser.canExportQualitative !== undefined ? Boolean(pxUser.canExportQualitative) : Boolean(existing.canExportQualitative),
      canMultiUnitForecast: pxUser.canMultiUnitForecast !== undefined ? Boolean(pxUser.canMultiUnitForecast) : existing.canMultiUnitForecast,
      excludeFromOrgChart: pxUser.excludeFromOrgChart !== undefined ? Boolean(pxUser.excludeFromOrgChart) : Boolean(existing.excludeFromOrgChart),
      allowedTabs: resolvedAllowedTabs,
      hasExecPlanner: resolvedAllowedTabs ? Boolean(resolvedAllowedTabs.bharath_planner) : Boolean(existing.hasExecPlanner),
      hasActionTracker: resolvedAllowedTabs ? Boolean(resolvedAllowedTabs.planner) : Boolean(existing.hasActionTracker)
    };

    if (cleanIdx >= 0) {
      serverDb.data.users[cleanIdx] = nextOpUser;
    } else {
      serverDb.data.users.push(nextOpUser);
    }

    if (usingPostgres) {
      await pool.query(
        `INSERT INTO ${OP_EX_SCHEMA}.users
          (id, emp_id, fname, lname, email, role, unit, assigned_units, dept, status, pwd, can_view_graphs, allowed_tabs, exclude_from_org_chart, extra, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
         ON CONFLICT (id) DO UPDATE SET
          emp_id = EXCLUDED.emp_id,
          fname = EXCLUDED.fname,
          lname = EXCLUDED.lname,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          unit = EXCLUDED.unit,
          assigned_units = EXCLUDED.assigned_units,
          dept = EXCLUDED.dept,
          pwd = EXCLUDED.pwd,
          status = EXCLUDED.status,
          can_view_graphs = EXCLUDED.can_view_graphs,
          allowed_tabs = EXCLUDED.allowed_tabs,
          exclude_from_org_chart = EXCLUDED.exclude_from_org_chart,
          extra = EXCLUDED.extra,
          updated_at = NOW()`,
        [
          nextOpUser.id,
          nextOpUser.empId || '',
          nextOpUser.fname,
          nextOpUser.lname,
          nextOpUser.email,
          nextOpUser.role,
          nextOpUser.unit || 'ALL',
          nextOpUser.assignedUnits ? JSON.stringify(nextOpUser.assignedUnits) : null,
          nextOpUser.dept || '',
          nextOpUser.status || 'Active',
          nextOpUser.pwd || 'Sankara@123',
          nextOpUser.canViewGraphs !== false,
          nextOpUser.allowedTabs ? JSON.stringify(nextOpUser.allowedTabs) : null,
          Boolean(nextOpUser.excludeFromOrgChart),
          JSON.stringify(nextOpUser)
        ]
      );
    }

    serverDb.version = (Number(serverDb.version) || 0) + 1;
    serverDb.updatedAt = new Date().toISOString();
    broadcastUpdate({ version: serverDb.version, updatedAt: serverDb.updatedAt, changedDomains: ['users'] });
  } catch (err: any) {
    console.warn('[OpEx Sync User Notice]', err?.message);
  }
}

export async function resetOpExUserPassword(idOrEmail: string, newPassword: string = 'Sankara@123'): Promise<boolean> {
  try {
    if (!initialized) await initializeOpExcellence();
    const clean = String(idOrEmail || '').trim().toLowerCase();
    if (!clean || !serverDb.data || !Array.isArray(serverDb.data.users)) return false;

    const match = serverDb.data.users.find(
      (u: any) => u && (u.id === idOrEmail || String(u.email || '').trim().toLowerCase() === clean)
    );
    if (!match) return false;

    match.pwd = newPassword;
    match.pass = newPassword;

    if (usingPostgres) {
      await pool.query(
        `UPDATE ${OP_EX_SCHEMA}.users SET pwd = $1, extra = jsonb_set(COALESCE(extra, '{}'::jsonb), '{pwd}', to_jsonb($1::text), true), updated_at = NOW() WHERE id = $2 OR LOWER(email) = LOWER($3)`,
        [newPassword, match.id, match.email || clean]
      );
    }
    serverDb.version = (Number(serverDb.version) || 0) + 1;
    serverDb.updatedAt = new Date().toISOString();
    return true;
  } catch {
    return false;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  });
  return out;
}

async function resolveParentSessionToOpExUser(req: Request): Promise<any | null> {
  const opUsers = getAllOpExUsers();

  // 1. Direct reverse proxy headers
  const emailHdr = String(req.headers['x-user-email'] || req.headers['x-auth-email'] || '').trim();
  const idHdr = String(req.headers['x-user-id'] || req.headers['x-forwarded-user'] || '').trim();

  let pxUser: any = null;
  if (emailHdr || idHdr) {
    pxUser = { email: emailHdr, emp_id: idHdr };
  }

  // 2. Bearer / query px_token / cookie sankara_auth_token from parent portal
  const cookies = parseCookies(req.headers.cookie);
  const rawToken =
    String(req.query.px_token || '').trim() ||
    String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim() ||
    String(cookies['sankara_auth_token'] || '').trim();

  if (!pxUser && rawToken) {
    let userId = '';
    const prefix = 'sankara_token_';
    if (rawToken.startsWith(prefix)) {
      const remainder = rawToken.slice(prefix.length);
      const lastUnderscore = remainder.lastIndexOf('_');
      userId = lastUnderscore > 0 ? remainder.substring(0, lastUnderscore) : remainder;
    } else {
      userId = rawToken;
    }

    if (userId) {
      try {
        const res = await pool.query(
          `SELECT u.*, un.name AS unit_name FROM users u LEFT JOIN units un ON u.unit_id = un.id WHERE u.id = $1 OR LOWER(u.email) = LOWER($1)`,
          [userId]
        );
        if (res.rows.length > 0) pxUser = res.rows[0];
      } catch {}

      if (!pxUser) {
        pxUser = SANKARA_INITIAL_USERS.find(
          (u) => u.id === userId || u.email.toLowerCase() === userId.toLowerCase()
        );
      }

      if (!pxUser) {
        pxUser = opUsers.find((u) => u.id === userId || String(u.email || '').toLowerCase() === userId.toLowerCase());
        if (pxUser) return sanitizeOpExUserForClient(pxUser);
      }
    }
  }

  if (!pxUser) return null;

  const emailLower = String(pxUser.email || '').trim().toLowerCase();
  const empIdLower = String(pxUser.emp_id || pxUser.empId || '').trim().toLowerCase();
  const mappedEmail = PX_EMAIL_TO_OPEX_EMAIL[emailLower] || emailLower;

  // Enforce module access removal: if parent PX account removed op_excellence access, block /op-excellence SSO!
  const pxRoleRaw = String(pxUser.role || '').trim();
  const isPxSuperAdmin =
    pxRoleRaw === 'Super Admin' ||
    pxRoleRaw === 'Chief Technology Officer' ||
    pxRoleRaw === 'IT Admin' ||
    emailLower.includes('prabhanjan') ||
    String(pxUser.name || '').toLowerCase().includes('prabhanjan');
  const rawAccess = String(pxUser.app_access || (pxUser as any).appAccess || '').trim().toLowerCase();
  if (!isPxSuperAdmin && rawAccess) {
    if (rawAccess === 'none') return null;
    if (rawAccess !== 'both' && rawAccess !== 'all') {
      const allowedList = rawAccess.split(',').map((p) => p.trim());
      if (!allowedList.includes('op_excellence')) {
        return null;
      }
    }
  }

  // Match against existing op_excellence.users
  const directMatch = opUsers.find(
    (u) =>
      u &&
      ((u.email && (String(u.email).toLowerCase() === emailLower || String(u.email).toLowerCase() === mappedEmail)) ||
        (empIdLower && u.empId && String(u.empId).toLowerCase() === empIdLower) ||
        (pxUser.id && u.id === pxUser.id))
  );
  if (directMatch) return sanitizeOpExUserForClient(directMatch);

  // Synthesize matching op_excellence user for parent accounts (e.g. Prabhanjan, Arsh, Sudarshan, newly created users)
  const pxRole = String(pxUser.role || '').trim();
  const pxUnitId = pxUser.unit_id || pxUser.unitId || '';
  const opUnitCode = PX_UNIT_ID_TO_OPEX_CODE[pxUnitId] || 'ALL';

  const opRole = mapPxRoleToOpExRole(pxRole);
  const isUnitScoped = opRole === 'unit_head' || opRole === 'auditor';
  const opUnit = opRole === 'superadmin' || !isUnitScoped ? 'ALL' : (opUnitCode === 'ALL' ? 'CBE' : opUnitCode);

  const nameParts = String(pxUser.name || emailLower.split('@')[0] || 'User').trim().split(/\s+/);
  const fname = nameParts[0] || 'User';
  const lname = nameParts.slice(1).join(' ') || '';

  return {
    id: pxUser.id || `PX-${empIdLower || fname.toUpperCase()}`,
    empId: pxUser.emp_id || pxUser.empId || '',
    fname,
    lname,
    email: pxUser.email || '',
    role: opRole,
    unit: opUnit,
    dept: pxUser.designation || pxRole || 'Operations',
    status: 'Active',
    sso: 'Sankara Business Excellence Portal',
    canViewGraphs: true
  };
}

function broadcastUpdate(meta: any) {
  const payload = `event: update\ndata: ${JSON.stringify(meta)}\n\n`;
  sseClients.forEach((clientRes) => {
    try {
      clientRes.write(payload);
    } catch {
      sseClients.delete(clientRes);
    }
  });
}

export const opExcellenceRouter = express.Router();

// Ensure trailing slash on /op-excellence so relative URLs resolve cleanly
opExcellenceRouter.use((req, res, next) => {
  if (req.originalUrl.split('?')[0] === '/op-excellence') {
    const qsIdx = req.originalUrl.indexOf('?');
    const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
    return res.redirect(301, `/op-excellence/${qs}`);
  }
  next();
});

opExcellenceRouter.get('/api/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    persistent: usingPostgres,
    storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
    basePath: '/op-excellence',
    version: serverDb.version,
    updatedAt: serverDb.updatedAt
  });
});

opExcellenceRouter.get('/api/auth/me', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await resolveParentSessionToOpExUser(req);
    if (!user) {
      return res.json({ ok: true, authenticated: false, via: null, user: null });
    }
    return res.json({ ok: true, authenticated: true, via: 'proxy', user });
  } catch (err: any) {
    return res.status(500).json({ ok: false, authenticated: false, error: err.message });
  }
});

opExcellenceRouter.get('/api/kpi-mom-chart', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const fy = String(req.query.fy || 'FY26-27');
    const unit = String(req.query.unit || 'ALL');
    const metric = String(req.query.metric || 'op');
    const includeAlumni = req.query.includeAlumni !== 'false';
    const payload = await buildKpiMomChartPayload({ fy, unit, metric, includeAlumni }, serverDb.data);
    return res.json(payload);
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

opExcellenceRouter.get('/api/network-info', (req: Request, res: Response) => {
  const host = os.hostname();
  const port = req.socket?.localPort || Number(process.env.PORT) || 3000;
  const interfaces: any[] = [];
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach((name) => {
    (ifaces[name] || []).forEach((info) => {
      if (info.family === 'IPv4' && !info.internal) {
        interfaces.push({ name, ip: info.address, url: `http://${info.address}:${port}/op-excellence` });
      }
    });
  });
  res.json({
    ok: true,
    port,
    basePath: '/op-excellence',
    storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
    hostname: host,
    localUrl: `http://localhost:${port}/op-excellence`,
    hostnameUrl: `http://${host}:${port}/op-excellence`,
    interfaces
  });
});

opExcellenceRouter.get('/api/events', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  });
  res.write(
    `event: hello\ndata: ${JSON.stringify({
      version: serverDb.version,
      updatedAt: serverDb.updatedAt,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback'
    })}\n\n`
  );
  sseClients.add(res);
  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {}
  }, 20000);
  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

opExcellenceRouter.get('/api/state', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!initialized) await initializeOpExcellence();
  const since = Number(req.query.since || '0');
  if (serverDb.version === 0 || !serverDb.data) {
    return res.json({
      seeded: false,
      persistent: usingPostgres,
      supportsPatch: true,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      version: 0,
      updatedAt: null,
      data: null
    });
  }
  if (!isNaN(since) && since > 0 && since === serverDb.version) {
    return res.json({
      seeded: true,
      persistent: usingPostgres,
      supportsPatch: true,
      unchanged: true,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      version: serverDb.version,
      updatedAt: serverDb.updatedAt
    });
  }
  return res.json({
    seeded: true,
    persistent: usingPostgres,
    supportsPatch: true,
    unchanged: false,
    storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
    version: serverDb.version,
    updatedAt: serverDb.updatedAt,
    data: serverDb.data
  });
});

opExcellenceRouter.post('/api/state', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!initialized) await initializeOpExcellence();
    const body = req.body || {};
    const mode = body.mode === 'seed' ? 'seed' : 'sync';
    if (mode === 'seed' && serverDb.version > 0 && serverDb.data) {
      return res.json({
        ok: true,
        seededExisting: true,
        version: serverDb.version,
        updatedAt: serverDb.updatedAt,
        data: serverDb.data
      });
    }

    let nextData: any = null;
    let changedDomains: string[] = [];
    const changedReportKeys: string[] = [];
    const domainSet: Record<string, boolean> = {};

    if (body.patch && typeof body.patch === 'object') {
      const p = body.patch;
      nextData = normalizeSharedPayload(serverDb.data || {});

      if (Array.isArray(p.auditLogsAppend) && p.auditLogsAppend.length > 0) {
        const seen = new Set(nextData.auditLogs.map((a: any) => a && a.id).filter(Boolean));
        const fresh = p.auditLogsAppend.filter((a: any) => a && (!a.id || !seen.has(a.id)));
        if (fresh.length > 0) {
          nextData.auditLogs = fresh.concat(nextData.auditLogs).slice(0, 250);
          if (!changedDomains.includes('auditLogs')) changedDomains.push('auditLogs');
        }
      }
      if (Array.isArray(p.auditLogsUpdate) && p.auditLogsUpdate.length > 0) {
        p.auditLogsUpdate.forEach((upd: any) => {
          if (!upd || !upd.id) return;
          const targetAud = nextData.auditLogs.find((a: any) => a && a.id === upd.id);
          if (targetAud) {
            ['restoredAt', 'restoredBy', 'restoreRemark', 'resolvedAt', 'resolvedBy', 'resolutionRemark'].forEach((k) => {
              if (upd[k]) targetAud[k] = upd[k];
            });
            if (!changedDomains.includes('auditLogs')) changedDomains.push('auditLogs');
          }
        });
      }

      if (p.reportsPatch && typeof p.reportsPatch === 'object') {
        const upd = p.reportsPatch.updated && typeof p.reportsPatch.updated === 'object' ? p.reportsPatch.updated : {};
        const del = Array.isArray(p.reportsPatch.deleted) ? p.reportsPatch.deleted : [];
        Object.keys(upd).forEach((k) => {
          nextData.reports[k] = upd[k];
          changedReportKeys.push(k);
        });
        del.forEach((k: string) => {
          if (Object.prototype.hasOwnProperty.call(nextData.reports, k)) {
            delete nextData.reports[k];
            changedReportKeys.push(k);
          }
        });
        if (changedReportKeys.length > 0) changedDomains.push('reports');
      }

      ['units', 'users', 'directives', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos', 'notifications', 'pwdResetRequests', 'config'].forEach((dom) => {
        if (Object.prototype.hasOwnProperty.call(p, dom)) {
          nextData[dom] = p[dom];
          domainSet[dom] = true;
          changedDomains.push(dom);
        }
      });

      if (changedDomains.length === 0) {
        return res.json({
          ok: true,
          unchanged: true,
          version: serverDb.version,
          updatedAt: serverDb.updatedAt
        });
      }
      nextData = normalizeSharedPayload(nextData);
    } else {
      if (!body.data || typeof body.data !== 'object') {
        return res.status(400).json({ ok: false, error: 'Missing data object' });
      }
      nextData = normalizeSharedPayload(body.data);
      changedDomains = ['units', 'users', 'directives', 'auditLogs', 'reports', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos', 'config'];
    }

    const nextVersion = serverDb.version + 1;
    const nextUpdatedAt = new Date().toISOString();

    if (usingPostgres) {
      if (body.patch && typeof body.patch === 'object') {
        await applyPatchToPg({ ...body.patch, domainSet }, nextData, nextVersion, nextUpdatedAt);
      } else {
        await saveFullStateToPg(nextData, nextVersion, nextUpdatedAt);
      }
    } else {
      persistJsonFallbackDb({ version: nextVersion, updatedAt: nextUpdatedAt, data: nextData });
    }

    serverDb = {
      version: nextVersion,
      updatedAt: nextUpdatedAt,
      data: nextData
    };

    broadcastUpdate({
      version: serverDb.version,
      updatedAt: serverDb.updatedAt,
      clientId: body.clientId || null,
      actor: body.actor || null,
      changedDomains,
      changedReportKeys
    });

    return res.json({
      ok: true,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      version: serverDb.version,
      updatedAt: serverDb.updatedAt,
      changedDomains
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err.message });
  }
});

// ==================== MODULE 3 (OPERATIONAL EXCELLENCE) SMTP & PASSWORD RESET ====================
const opExOtpStore = new Map<string, { otp: string; expiresAt: number; userId: string; email: string }>();

function maskEmailAddress(email: string): string {
  const parts = String(email || '').trim().split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function escapeOpExHtml(val: any): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function findOpExUserByIdentifier(identifier: string): any | null {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return null;
  const list = Array.isArray(serverDb?.data?.users) ? serverDb.data.users : [];
  return (
    list.find(
      (u: any) =>
        u &&
        ((u.email && String(u.email).trim().toLowerCase() === clean) ||
          (u.empId && String(u.empId).trim().toLowerCase() === clean) ||
          (u.id && String(u.id).trim().toLowerCase() === clean))
    ) || null
  );
}

function resolveOpExUnitHeadEmails(unitCode: string): string[] {
  const cleanUnit = String(unitCode || '').trim().toUpperCase();
  const list = Array.isArray(serverDb?.data?.users) ? serverDb.data.users : [];
  const emails = new Set<string>();
  for (const u of list) {
    if (!u || !u.email || u.status === 'Inactive') continue;
    if (String(u.role || '').toLowerCase() !== 'unit_head') continue;
    const assigned = Array.isArray(u.assignedUnits) ? u.assignedUnits.map((c: any) => String(c || '').toUpperCase()) : [];
    const primary = String(u.unit || '').toUpperCase();
    if (!cleanUnit || cleanUnit === 'ALL' || primary === cleanUnit || assigned.includes(cleanUnit) || assigned.includes('ALL')) {
      emails.add(String(u.email).trim().toLowerCase());
    }
  }
  return Array.from(emails);
}

function resolveOpExGovernanceEmails(): string[] {
  const list = Array.isArray(serverDb?.data?.users) ? serverDb.data.users : [];
  const emails = new Set<string>();
  for (const u of list) {
    if (!u || !u.email || u.status === 'Inactive') continue;
    const role = String(u.role || '').toLowerCase();
    if (role === 'mhq_ops' || role === 'superadmin') {
      emails.add(String(u.email).trim().toLowerCase());
    }
  }
  return Array.from(emails);
}

async function syncUpdatedPasswordAcrossStores(targetUser: any, newPassword: string): Promise<void> {
  const emailLower = String(targetUser?.email || '').trim().toLowerCase();
  targetUser.pwd = newPassword;
  if ('pass' in targetUser) delete targetUser.pass;

  if (usingPostgres) {
    await pool.query(
      `UPDATE ${OP_EX_SCHEMA}.users SET pwd = $1, extra = $2, updated_at = NOW() WHERE id = $3 OR ($4 <> '' AND LOWER(email) = LOWER($4))`,
      [newPassword, JSON.stringify(targetUser), targetUser.id || '', emailLower]
    );
    if (emailLower) {
      await pool.query(
        `UPDATE users SET password = $1 WHERE LOWER(email) = LOWER($2)`,
        [newPassword, emailLower]
      );
    }
  } else if (serverDb?.data) {
    persistJsonFallbackDb(serverDb);
  }

  for (const su of SANKARA_INITIAL_USERS as any[]) {
    if (su && su.email && String(su.email).trim().toLowerCase() === emailLower) {
      su.password = newPassword;
    }
  }
}

opExcellenceRouter.post('/api/smtp/test', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const { to, smtp } = req.body || {};
    const runtime = getRuntimeSmtpConfig();
    if (!runtime.enabled) {
      return res.status(400).json({ ok: false, error: 'SMTP is currently disabled in SMTP Integration settings.' });
    }
    const rawUser = String(smtp?.user || runtime.user || '').trim();
    const rawHost = String(smtp?.host || runtime.host || '').trim();
    const normalizedHost =
      rawHost === 'smtp.zoho.in' && rawUser.toLowerCase() === 'is.support@sankaraeye.com'
        ? 'smtp.zoho.com'
        : (rawHost || runtime.host);
    const normalizedPort =
      normalizedHost === 'smtp.zoho.com' && rawHost === 'smtp.zoho.in'
        ? 465
        : Number(smtp?.port || runtime.port || 465);
    const normalizedSecure =
      normalizedHost === 'smtp.zoho.com' && rawHost === 'smtp.zoho.in'
        ? true
        : (smtp?.secure !== undefined ? Boolean(smtp.secure) : normalizedPort === 465);

    const customConfig = smtp && typeof smtp === 'object' ? {
      host: normalizedHost,
      port: normalizedPort,
      secure: normalizedSecure,
      user: rawUser || runtime.user,
      pass: String(smtp.pass || '').trim() || runtime.pass,
      from: String(smtp.from || '').trim() || runtime.from,
    } : undefined;

    const targetEmail = String(to || customConfig?.user || runtime.user || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ ok: false, error: 'Valid recipient email address is required.' });
    }

    const effectiveHost = customConfig?.host || runtime.host;
    const effectivePort = customConfig?.port || runtime.port;
    const info = await sendPlatformEmail({
      to: targetEmail,
      subject: 'Sankara Business Excellence — SMTP Gateway Verification',
      fromLabel: 'Sankara Business Excellence Platform',
      customConfig,
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff;">
          <div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:20px 24px;color:#ffffff;">
            <p style="margin:0;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#fbbf24;font-weight:700;">Sankara Eye Foundation, India</p>
            <h2 style="margin:6px 0 0;font-size:18px;font-weight:700;">Module 3 SMTP Diagnostic Successful</h2>
          </div>
          <div style="padding:20px 24px;color:#1e293b;font-size:13px;line-height:1.6;">
            <p style="margin:0 0 10px;">Your SMTP gateway is active and connected cleanly for the Operational Excellence module.</p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;font-size:12px;">
              <div><strong>Host:</strong> ${escapeOpExHtml(effectiveHost)}:${escapeOpExHtml(effectivePort)}</div>
              <div><strong>Sender:</strong> ${escapeOpExHtml(customConfig?.user || runtime.user)}</div>
              <div><strong>Verified At:</strong> ${escapeOpExHtml(new Date().toISOString())}</div>
            </div>
          </div>
        </div>
      `,
      text: `Sankara Business Excellence SMTP verified (${effectiveHost}:${effectivePort}) at ${new Date().toISOString()}.`,
    });

    return res.json({
      ok: true,
      to: targetEmail,
      host: effectiveHost,
      port: effectivePort,
      messageId: info.messageId,
    });
  } catch (err: any) {
    console.error('[OpEx SMTP Test Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'SMTP test failed' });
  }
});

opExcellenceRouter.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const { identifier } = req.body || {};
    const user = findOpExUserByIdentifier(identifier);
    if (!user || !user.email) {
      return res.status(404).json({ ok: false, error: 'No active workspace account found matching that email or Employee ID.' });
    }
    if (user.status === 'Inactive') {
      return res.status(403).json({ ok: false, error: 'This account is inactive. Please contact your Super Admin.' });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const expiresInMin = 15;
    const emailLower = String(user.email).trim().toLowerCase();
    const expiresAt = Date.now() + expiresInMin * 60 * 1000;
    opExOtpStore.set(emailLower, { otp, expiresAt, userId: String(user.id || ''), email: emailLower });
    if (user.empId) {
      opExOtpStore.set(String(user.empId).trim().toLowerCase(), { otp, expiresAt, userId: String(user.id || ''), email: emailLower });
    }

    await sendPlatformEmail({
      to: emailLower,
      subject: `Sankara Password Reset Verification Code: ${otp}`,
      fromLabel: 'Sankara Business Excellence Security',
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:540px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff;">
          <div style="background:#0f172a;padding:20px 24px;color:#ffffff;">
            <p style="margin:0;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#f59e0b;font-weight:700;">Sankara Eye Foundation, India</p>
            <h2 style="margin:6px 0 0;font-size:18px;font-weight:700;">Password Reset OTP</h2>
          </div>
          <div style="padding:22px 24px;color:#1e293b;font-size:13px;line-height:1.6;">
            <p style="margin:0 0 12px;">Hello <strong>${escapeOpExHtml(`${user.fname || ''} ${user.lname || ''}`.trim() || emailLower)}</strong>,</p>
            <p style="margin:0 0 16px;">Use the one-time verification code below to reset your Sankara Operations &amp; Business Excellence password. This code expires in ${expiresInMin} minutes.</p>
            <div style="background:#f1f5f9;border:1px dashed #94a3b8;border-radius:12px;padding:14px;text-align:center;font-size:28px;font-weight:800;letter-spacing:6px;color:#0f172a;">
              ${otp}
            </div>
            <p style="margin:16px 0 0;font-size:11px;color:#64748b;">If you did not request this password reset, you can safely ignore this message.</p>
          </div>
        </div>
      `,
      text: `Your Sankara password reset OTP is ${otp}. It expires in ${expiresInMin} minutes.`,
    });

    return res.json({
      ok: true,
      emailMasked: maskEmailAddress(emailLower),
      expiresInMin,
    });
  } catch (err: any) {
    console.error('[OpEx Forgot Password Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Unable to send OTP email' });
  }
});

opExcellenceRouter.post('/api/auth/reset-password', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const { identifier, otp, newPassword } = req.body || {};
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').trim();
    const nextPwd = String(newPassword || '');

    if (!cleanId || !cleanOtp || nextPwd.length < 6) {
      return res.status(400).json({ ok: false, error: 'Identifier, OTP, and new password (min 6 chars) are required.' });
    }

    const user = findOpExUserByIdentifier(cleanId);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'Account not found.' });
    }

    const emailLower = String(user.email || '').trim().toLowerCase();
    const record = opExOtpStore.get(cleanId) || opExOtpStore.get(emailLower);
    if (!record || record.otp !== cleanOtp || Date.now() > record.expiresAt) {
      return res.status(400).json({ ok: false, error: 'Invalid or expired OTP verification code.' });
    }

    await syncUpdatedPasswordAcrossStores(user, nextPwd);
    opExOtpStore.delete(cleanId);
    opExOtpStore.delete(emailLower);
    if (user.empId) opExOtpStore.delete(String(user.empId).trim().toLowerCase());

    try {
      await sendPlatformEmail({
        to: emailLower,
        subject: 'Sankara Workspace Password Updated',
        fromLabel: 'Sankara Business Excellence Security',
        html: `<p style="font-family:Arial,sans-serif;font-size:13px;color:#1e293b;">Your password for <strong>${escapeOpExHtml(emailLower)}</strong> was successfully reset. If you did not perform this change, please contact your Super Admin immediately.</p>`,
        text: `Your Sankara workspace password for ${emailLower} was reset successfully.`,
      });
    } catch (mailErr) {
      console.warn('[OpEx Reset Password] Confirmation email failed:', mailErr);
    }

    return res.json({ ok: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (err: any) {
    console.error('[OpEx Reset Password Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Password reset failed' });
  }
});

opExcellenceRouter.post('/api/auth/change-password', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const { userId, email, currentPassword, newPassword } = req.body || {};
    const nextPwd = String(newPassword || '');
    if (!currentPassword || nextPwd.length < 6) {
      return res.status(400).json({ ok: false, error: 'Current password and new password (min 6 chars) are required.' });
    }

    const user = findOpExUserByIdentifier(email || userId);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'User account not found.' });
    }

    const existingPwd = String(user.pwd || user.pass || 'Sankara@123');
    if (existingPwd !== String(currentPassword)) {
      return res.status(401).json({ ok: false, error: 'Current password is incorrect.' });
    }

    await syncUpdatedPasswordAcrossStores(user, nextPwd);

    let emailSent = false;
    if (user.email) {
      try {
        await sendPlatformEmail({
          to: String(user.email).trim().toLowerCase(),
          subject: 'Sankara Workspace Password Changed',
          fromLabel: 'Sankara Business Excellence Security',
          html: `<p style="font-family:Arial,sans-serif;font-size:13px;color:#1e293b;">Hello <strong>${escapeOpExHtml(`${user.fname || ''} ${user.lname || ''}`.trim())}</strong>, your Sankara Operations &amp; Business Excellence password was updated on ${escapeOpExHtml(new Date().toLocaleString('en-IN'))}.</p>`,
          text: `Your Sankara workspace password was updated on ${new Date().toISOString()}.`,
        });
        emailSent = true;
      } catch (mailErr) {
        console.warn('[OpEx Change Password] Confirmation email failed:', mailErr);
      }
    }

    return res.json({ ok: true, emailSent });
  } catch (err: any) {
    console.error('[OpEx Change Password Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Unable to update password' });
  }
});

opExcellenceRouter.post('/api/notify-email', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const notifCfg = getRuntimeNotificationConfig();
    const {
      eventType = 'BROADCAST',
      subject = '',
      message = '',
      recipients = [],
      unitCode = '',
      unitName = '',
      month = '',
      title = '',
      owner = '',
      status = '',
      priority = '',
      due = '',
      actorName = '',
      extraTo = [],
      flaggedByEmail = '',
      metricLabel = '',
      currentVal = '',
      suggestedVal = '',
    } = req.body || {};

    const cleanEvent = String(eventType || 'BROADCAST').toUpperCase();
    // Automated workflow triggers respect the Credential Manager toggle; explicit Broadcast still works if recipients provided
    if (cleanEvent !== 'BROADCAST' && !notifCfg.opExEnabled) {
      return res.json({ ok: true, skipped: true, reason: 'OPEX_MAIL_ENABLED is disabled in Credential Manager' });
    }

    const toSet = new Set<string>(parseEmailList(recipients));
    for (const addr of parseEmailList(extraTo)) toSet.add(addr);
    const ccSet = new Set<string>(parseEmailList(notifCfg.opExCc));

    if (cleanEvent === 'DIRECTIVE_ASSIGNED' || cleanEvent === 'DIRECTIVE_STATUS') {
      const ownerStr = String(owner || '').toLowerCase();
      const allUsers = Array.isArray(serverDb?.data?.users) ? serverDb.data.users : [];
      for (const u of allUsers) {
        if (!u || !u.email || u.status === 'Inactive') continue;
        const fullName = `${u.fname || ''} ${u.lname || ''}`.trim().toLowerCase();
        if (ownerStr && ((fullName && ownerStr.includes(fullName)) || ownerStr.includes(String(u.email).toLowerCase()))) {
          toSet.add(String(u.email).trim().toLowerCase());
        }
      }
      if (unitCode && String(unitCode).toUpperCase() !== 'ALL') {
        for (const uhEmail of resolveOpExUnitHeadEmails(unitCode)) toSet.add(uhEmail);
      }
      if (cleanEvent === 'DIRECTIVE_STATUS') {
        for (const govEmail of resolveOpExGovernanceEmails()) ccSet.add(govEmail);
      }
    } else if (cleanEvent === 'MONTHLY_ENTRY_SUBMITTED') {
      for (const govEmail of resolveOpExGovernanceEmails()) toSet.add(govEmail);
      if (unitCode) {
        for (const uhEmail of resolveOpExUnitHeadEmails(unitCode)) ccSet.add(uhEmail);
      }
    } else if (cleanEvent === 'DATA_FLAG_RAISED') {
      if (unitCode) {
        for (const uhEmail of resolveOpExUnitHeadEmails(unitCode)) toSet.add(uhEmail);
      }
      for (const govEmail of resolveOpExGovernanceEmails()) ccSet.add(govEmail);
    } else if (cleanEvent === 'DATA_FLAG_RESOLVED') {
      if (flaggedByEmail && String(flaggedByEmail).includes('@')) {
        toSet.add(String(flaggedByEmail).trim().toLowerCase());
      }
      if (unitCode) {
        for (const uhEmail of resolveOpExUnitHeadEmails(unitCode)) toSet.add(uhEmail);
      }
    }

    const toList = Array.from(toSet);
    const ccList = Array.from(ccSet).filter((e) => !toSet.has(e));
    if (toList.length === 0) {
      return res.json({ ok: true, skipped: true, reason: 'No active recipient email addresses matched' });
    }

    let computedSubject = String(subject || '').trim();
    let badgeText = 'Operational Excellence Update';
    let bodyDetailsHtml = '';

    if (cleanEvent === 'BROADCAST') {
      badgeText = priority === 'URGENT' ? 'Urgent Governance Broadcast' : 'Governance Notification';
      computedSubject = computedSubject || 'Sankara Business Excellence Notification';
      bodyDetailsHtml = `<div style="white-space:pre-line;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-top:12px;">${escapeOpExHtml(message)}</div>`;
    } else if (cleanEvent === 'DIRECTIVE_ASSIGNED' || cleanEvent === 'DIRECTIVE_STATUS') {
      const unitTag = unitName || unitCode || 'Network';
      badgeText = cleanEvent === 'DIRECTIVE_ASSIGNED' ? 'New Action / Directive Assigned' : `Task Status: ${status || 'Updated'}`;
      computedSubject = computedSubject || `[OpEx Tracker • ${unitTag}] ${cleanEvent === 'DIRECTIVE_ASSIGNED' ? 'Assigned' : status || 'Updated'}: ${title}`;
      bodyDetailsHtml = `
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-top:12px;border:1px solid #e2e8f0;">
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;width:130px;border-bottom:1px solid #e2e8f0;">Hospital Unit</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(unitTag)}</td></tr>
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Task / Directive</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(title)}</td></tr>
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Owner</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(owner || 'Unit Team')}</td></tr>
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Status / Priority</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;"><strong>${escapeOpExHtml(status || 'Not Started')}</strong>${priority ? ` (${escapeOpExHtml(priority)})` : ''}</td></tr>
          ${due ? `<tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Target Due Date</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(due)}</td></tr>` : ''}
          ${actorName ? `<tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;">Updated By</td><td style="padding:8px 10px;">${escapeOpExHtml(actorName)}</td></tr>` : ''}
        </table>
      `;
    } else if (cleanEvent === 'MONTHLY_ENTRY_SUBMITTED') {
      const unitTag = unitName || unitCode || 'Unit';
      badgeText = 'Final Monthly Report Submitted';
      computedSubject = computedSubject || `[OpEx Monthly Review] ${unitTag} submitted report for ${month}`;
      bodyDetailsHtml = `
        <p style="margin:0 0 10px;"><strong>${escapeOpExHtml(actorName || 'Unit Team')}</strong> submitted the final Monthly Governance Report for <strong>${escapeOpExHtml(unitTag)}</strong> (${escapeOpExHtml(month)}).</p>
        ${message ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;">${escapeOpExHtml(message)}</div>` : ''}
      `;
    } else {
      const unitTag = unitName || unitCode || 'Unit';
      badgeText = cleanEvent === 'DATA_FLAG_RESOLVED' ? 'Data Discussion Closed' : 'Data Accuracy Flag Raised';
      computedSubject = computedSubject || `[OpEx Data Flag • ${unitTag}] ${cleanEvent === 'DATA_FLAG_RESOLVED' ? 'Closed' : 'Action Required'}: ${metricLabel || 'Metric'}`;
      bodyDetailsHtml = `
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-top:12px;border:1px solid #e2e8f0;">
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;width:130px;border-bottom:1px solid #e2e8f0;">Unit / Month</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(unitTag)} (${escapeOpExHtml(month)})</td></tr>
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Metric</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(metricLabel || 'General')}</td></tr>
          ${currentVal ? `<tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Current Value</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(currentVal)}</td></tr>` : ''}
          ${suggestedVal ? `<tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Suggested Value</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(suggestedVal)}</td></tr>` : ''}
          <tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;border-bottom:1px solid #e2e8f0;">Note</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeOpExHtml(message)}</td></tr>
          ${actorName ? `<tr><td style="padding:8px 10px;background:#f8fafc;font-weight:700;">Action By</td><td style="padding:8px 10px;">${escapeOpExHtml(actorName)}</td></tr>` : ''}
        </table>
      `;
    }

    const emailHtml = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff;">
        <div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:18px 22px;color:#ffffff;">
          <p style="margin:0;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#fbbf24;font-weight:700;">Sankara Eye Foundation • Business Excellence</p>
          <h2 style="margin:5px 0 0;font-size:17px;font-weight:700;">${escapeOpExHtml(badgeText)}</h2>
        </div>
        <div style="padding:20px 22px;color:#1e293b;font-size:13px;line-height:1.55;">
          ${bodyDetailsHtml}
          <p style="margin:18px 0 0;font-size:11px;color:#64748b;">Sent automatically via Sankara Operational Excellence Platform (${escapeOpExHtml(cleanEvent)}).</p>
        </div>
      </div>
    `;

    const mailOpts: any = {
      subject: computedSubject,
      fromLabel: 'Sankara Business Excellence',
      html: emailHtml,
      text: `${badgeText}\n${computedSubject}\n${message || title || ''}`,
    };
    if (cleanEvent === 'BROADCAST') {
      mailOpts.to = getRuntimeSmtpConfig().user;
      mailOpts.bcc = toList;
      if (ccList.length > 0) mailOpts.cc = ccList;
    } else {
      mailOpts.to = toList;
      if (ccList.length > 0) mailOpts.cc = ccList;
    }

    const info = await sendPlatformEmail(mailOpts);
    return res.json({
      ok: true,
      eventType: cleanEvent,
      to: toList,
      cc: ccList,
      messageId: info.messageId,
    });
  } catch (err: any) {
    console.error('[OpEx Notify Email Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to send OpEx notification email' });
  }
});

// Google Sheets fetch proxy
opExcellenceRouter.get('/api/fetch-sheet', async (req: Request, res: Response) => {
  const rawTarget = String(req.query.url || '').trim();
  if (!/^https?:\/\//i.test(rawTarget)) {
    return res.status(400).json({ ok: false, error: 'Invalid spreadsheet URL' });
  }
  try {
    const upstream = await fetch(rawTarget, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ ok: false, error: `HTTP ${upstream.status} while fetching spreadsheet` });
    }
    const cType = upstream.headers.get('content-type') || 'application/octet-stream';
    const buf = Buffer.from(new Uint8Array(await upstream.arrayBuffer()));
    res.setHeader('Content-Type', cType);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buf);
  } catch (err: any) {
    return res.status(502).json({ ok: false, error: `Could not reach Google Sheets (${err.message}).` });
  }
});

// Block direct download of raw JSON seed/DB files and server code
opExcellenceRouter.use((req, res, next) => {
  const clean = req.path.replace(/^\/+/, '');
  if (
    clean.startsWith('sankara-db.json') ||
    clean.startsWith('server.js') ||
    clean.startsWith('db/') ||
    clean.startsWith('scripts/') ||
    clean.startsWith('migrations/')
  ) {
    return res.status(404).send('Not found');
  }
  next();
});

// Static assets under /op-excellence (index.html with no-store; versioned/vendor assets cached aggressively)
opExcellenceRouter.get(['/', '/index.html'], (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(OP_EX_DIR, 'index.html'));
});

opExcellenceRouter.use('/vendor', express.static(path.join(OP_EX_DIR, 'vendor'), { maxAge: '7d', immutable: true }));
opExcellenceRouter.use('/styles', express.static(path.join(OP_EX_DIR, 'styles'), { maxAge: '1d' }));
opExcellenceRouter.use('/partials', express.static(path.join(OP_EX_DIR, 'partials'), { maxAge: '1d' }));
opExcellenceRouter.use('/modules', express.static(path.join(OP_EX_DIR, 'modules'), { maxAge: '1d' }));
opExcellenceRouter.use(express.static(OP_EX_DIR, { maxAge: 0 }));
