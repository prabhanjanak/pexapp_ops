// ==================== BACKEND 5-YEAR ROLLING HISTORICAL DATA UPLOAD (SUPER ADMIN) ====================
const B6Y_METRICS = [
  { group: 'vol', key: 'op', label: 'Paying OP (OPD)', dec: false, aliases: ['op', 'op volume', 'opd', 'paying op', 'paying op (opd)'] },
  { group: 'vol', key: 'newOp', label: 'New OP', dec: false, aliases: ['newop', 'new op', 'new opd'] },
  { group: 'vol', key: 'ip', label: 'Paying IP Surgeries', dec: false, aliases: ['ip', 'ip surgeries', 'ip (surgeries)', 'surgeries', 'paying ip', 'paying ip surgeries'] },
  { group: 'vol', key: 'gov', label: 'Non-Paying Surgeries (GoV)', dec: false, aliases: ['gov', 'gift of vision', 'gift of vision (gov)', 'gov surgeries', 'non-paying surgeries', 'non paying surgeries', 'non-paying surgeries (gov)'] },
  { group: 'vol', key: 'camps', label: 'Camps', dec: false, aliases: ['camps', 'camp', 'total camps', 'camps organised', 'camps organized'] },
  { group: 'vol', key: 'campProd', label: 'Camp Productivity (Surg/Camp)', dec: false, aliases: ['campprod', 'camp productivity', 'camp productivity (surg/camp)', 'productivity', 'prod/camp'] },
  { group: 'fin', key: 'opRev', label: 'OP Revenue (Actual Rs.)', dec: true, aliases: ['oprev', 'op rev', 'op rev (l)', 'op revenue', 'op revenue (rs. lakhs)', 'op revenue (actual rs.)', 'op revenue (actual ₹)'] },
  { group: 'fin', key: 'opReal', label: 'OP Realisation (Rs.)', dec: false, aliases: ['opreal', 'op real', 'op realisation', 'op realisation (rs.)'] },
  { group: 'fin', key: 'ipRev', label: 'IP Revenue (Actual Rs.)', dec: true, aliases: ['iprev', 'ip rev', 'ip rev (l)', 'ip revenue', 'ip revenue (rs. lakhs)', 'ip revenue (actual rs.)', 'ip revenue (actual ₹)'] },
  { group: 'fin', key: 'ipReal', label: 'IP Realisation (Rs.)', dec: false, aliases: ['ipreal', 'ip real', 'ip realisation', 'ip realisation (rs.)'] },
  { group: 'fin', key: 'pharm', label: 'Pharmacy Contrib (Actual Rs.)', dec: true, aliases: ['pharm', 'pharmacy', 'pharmacy (l)', 'pharmacy contrib', 'pharmacy contrib (rs. lakhs)', 'pharmacy contrib (actual rs.)', 'pharmacy contrib (actual ₹)'] },
  { group: 'fin', key: 'opt', label: 'Optical Contrib (Actual Rs.)', dec: true, aliases: ['opt', 'optical', 'optical (l)', 'optical contrib', 'optical contrib (rs. lakhs)', 'optical contrib (actual rs.)', 'optical contrib (actual ₹)'] },
  { group: 'fin', key: 'dbcs', label: 'DBCS Collection (Actual Rs.)', dec: true, aliases: ['dbcs', 'dbcs collection', 'dbcs collection (actual rs.)', 'dbcs collection (actual ₹)', 'dbcs (l)', 'dbcs collection (rs. lakhs)'] }
];

function isB6YMoneyInputMetric(key) {
  return KPI_MONEY_INPUT_KEYS.includes(key);
}

function getB6YActiveDataMode() {
  const topMode = document.getElementById('b6y-data-mode')?.value;
  const gridMode = document.getElementById('b6y-grid-mode')?.value;
  return (topMode === 'BUDGET' || gridMode === 'BUDGET') ? 'BUDGET' : 'ACTUAL';
}

function syncB6YDataModeSelectors(modeVal) {
  const cleanMode = modeVal === 'BUDGET' ? 'BUDGET' : 'ACTUAL';
  ['b6y-data-mode', 'b6y-grid-mode'].forEach(selId => {
    const el = document.getElementById(selId);
    if (el && el.value !== cleanMode) el.value = cleanMode;
  });
  renderBackend6YearGrid();
}

let pending6YearRows = [];

function getB6YMonthTargetIdx(monthVal) {
  const fy = typeof getFYFromMonth === 'function' ? getFYFromMonth(monthVal, '') : YEARS[YEARS.length - 1];
  const idx = YEARS.indexOf(fy);
  return idx !== -1 ? idx : (YEARS.length - 1);
}

function buildAllFyMonthOptionsHTML() {
  return [...YEARS].reverse().map(fy => {
    const items = getMonthsForFY(fy).map(m => `<option value="${m.value}">${m.value} (${fy})</option>`).join('');
    return `<optgroup label="${formatFYLabel(fy)}">${items}</optgroup>`;
  }).join('');
}

function initBackend6YearSection() {
  if (!canUserAccessAudit(state.currentUser)) return;
  ensureRealtimeMonthOption();
  const uSel = document.getElementById('b6y-unit');
  if (uSel) {
    const prev = uSel.value || state.unitCode;
    uSel.innerHTML = state.units.map(u => `<option value="${u.code}">${u.name} (${u.code})</option>`).join('') +
      `<option value="${ALUMNI_POOL_CODE}">${ALUMNI_POOL_LABEL} (ALUMNI)</option>`;
    if (prev === ALUMNI_POOL_CODE || state.units.some(u => u.code === prev)) uSel.value = prev;
  }
  const activeMonth = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const allFyOptsHtml = buildAllFyMonthOptionsHTML();
  ['b6y-month', 'b6y-upload-month'].forEach(selId => {
    const mSel = document.getElementById(selId);
    if (mSel) {
      mSel.innerHTML = allFyOptsHtml;
      if ([...mSel.options].some(o => o.value === activeMonth)) {
        mSel.value = activeMonth;
      }
    }
  });
  renderBackendCorrectionQueue();
  updateB6YFlagBadge();
  renderBackend6YearGrid();
  const cloudInp = document.getElementById('b6y-cloud-url');
  if (cloudInp && state.config && document.activeElement !== cloudInp) {
    cloudInp.value = state.config.linkedSheetUrl || '';
  }
  const autoTog = document.getElementById('b6y-autosync-toggle');
  if (autoTog && state.config) {
    autoTog.checked = !!state.config.linkedSheetAutoSync;
  }
  const mirrorTog = document.getElementById('b6y-live-mirror-toggle');
  if (mirrorTog && state.config) {
    mirrorTog.checked = state.config.linkedSheetMirror !== false;
  }
  if (typeof updateLiveSyncUiStatus === 'function') updateLiveSyncUiStatus();
}

function clearAllReportsStartFresh() {
  if (!canUserAccessAudit(state.currentUser)) return;
  if (!confirm('Clear all current & sample report numbers across all 14 units and months? Only actually uploaded/entered numbers will show afterward.')) return;
  const prevReportsSnap = cloneAuditSnapshot(state.reports || {});
  state.reports = {};
  pending6YearRows = [];
  clear6YearPreview();
  saveState();
  logAuditEvent({
    action: 'ALL_REPORTS_CLEARED_FRESH',
    category: 'DATA_REPORT',
    details: `${state.currentUser.fname} ${state.currentUser.lname} cleared all report series for a clean real-data start.`,
    target: 'All Units & Months',
    severity: 'WARNING',
    undoData: { type: 'reports_multi_restore', prevReportsMap: prevReportsSnap, replaceAll: true }
  });
  renderBackend6YearGrid();
  updateB6YFlagBadge();
  renderSubmissionReminderBanner();
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'entry') renderEntry();
  if (state.tab === 'discussions') renderDiscussionsSpace();
  showToast('All sample & existing report data cleared — ready for clean upload!');
}

function syncB6YMonthSelectors(monthVal) {
  ['b6y-month', 'b6y-upload-month'].forEach(selId => {
    const el = document.getElementById(selId);
    if (el && el.value !== monthVal) el.value = monthVal;
  });
  renderBackend6YearGrid();
}

function normalizeBulkMonthKey(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';
  const monMap = {
    jan:'Jan', january:'Jan', feb:'Feb', february:'Feb', mar:'Mar', march:'Mar',
    apr:'Apr', april:'Apr', may:'May', jun:'Jun', june:'Jun',
    jul:'Jul', july:'Jul', aug:'Aug', august:'Aug', sep:'Sep', sept:'Sep', september:'Sep',
    oct:'Oct', october:'Oct', nov:'Nov', november:'Nov', dec:'Dec', december:'Dec'
  };
  const numVal = Number(s);
  if (!isNaN(numVal) && numVal > 30000 && numVal < 60000) {
    const dt = new Date(Math.round((numVal - 25569) * 86400 * 1000));
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${names[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
  }
  let m = s.match(/^([a-zA-Z]+)[\s\-'/]+(\d{2,4})$/);
  if (m && monMap[m[1].toLowerCase()]) {
    const yr = m[2].length === 2 ? ('20' + m[2]) : m[2];
    return `${monMap[m[1].toLowerCase()]} ${yr}`;
  }
  m = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (m) {
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mi = parseInt(m[2], 10) - 1;
    if (mi >= 0 && mi < 12) return `${names[mi]} ${m[1]}`;
  }
  m = s.match(/^(\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mi = parseInt(m[1], 10) - 1;
    const yr = m[2].length === 2 ? ('20' + m[2]) : m[2];
    if (mi >= 0 && mi < 12) return `${names[mi]} ${yr}`;
  }
  return s;
}

function resolveB6YUnitCode(raw) {
  const clean = String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!clean) return null;
  if (/^(TOTAL|GRAND\s+TOTAL|SUB\s*TOTAL|SUBTOTAL|NETWORK\s+TOTAL|ALL\s+UNITS|AVERAGE|AVG|SUMMARY|BENCHMARK|TARGET|NOTES?|REMARKS?|INSTRUCTIONS?|LEGEND|FORMULA|HEADER|SL\.?\s*NO\.?|SR\.?\s*NO\.?)\b/i.test(clean)) {
    return null;
  }
  if (/\b(GRAND\s+TOTAL|SUB\s*TOTAL|SUBTOTAL|NETWORK\s+TOTAL|ALL\s+UNITS\s+TOTAL|EXCLUDING|INSTRUCTIONS|TERMS\s+AND)\b/i.test(clean)) {
    return null;
  }
  const byCode = state.units.find(u => u.code.toUpperCase() === clean);
  if (byCode) return byCode.code;
  if (clean === 'NETWORK_ALUMNI' || clean === 'ALUMNI' || clean === 'ALUMNI SURGERIES' || clean.includes('ALUMNI SURGERIES')) {
    return ALUMNI_POOL_CODE;
  }
  const norm = clean.replace(/^(?:RJ)?SEH[-\s:]*/, '').trim();
  const byNorm = state.units.find(u => u.code.toUpperCase() === norm || u.city.toUpperCase() === norm || u.name.toUpperCase() === clean);
  if (byNorm) return byNorm.code;
  if (clean.includes('COIMBATORE CITY') || clean.includes('CITY HOSPITAL')) {
    const cch = state.units.find(u => u.code === 'CCH');
    if (cch) return cch.code;
  }
  if (clean.includes('BENGALURU') || clean.includes('BANGALORE')) {
    const blr = state.units.find(u => u.city.toUpperCase().includes('BANGAL') || u.city.toUpperCase().includes('BENGAL') || u.name.toUpperCase().includes('BANGAL'));
    if (blr) return blr.code;
  }
  const byExactNameOrCity = state.units.find(u => u.name.toUpperCase() === clean || u.city.toUpperCase() === clean);
  if (byExactNameOrCity) return byExactNameOrCity.code;
  const wordCount = clean.split(/\s+/).length;
  const byFuzzy = state.units.find(u => {
    const uCode = u.code.toUpperCase();
    const uName = u.name.toUpperCase();
    const uCity = u.city.toUpperCase();
    if (clean.includes(uName) || (uCity.length >= 4 && clean.includes(uCity))) return true;
    // Never match ambiguous short codes (e.g. 'AND') inside multi-word sentences unless formatted as SEH-AND / (AND)
    if (uCode === 'AND' && wordCount > 1) {
      return new RegExp(`(?:SEH[-\\s]+${uCode}\\b|\\(${uCode}\\))`, 'i').test(clean);
    }
    if (wordCount <= 3) {
      return new RegExp(`\\b${uCode}\\b`, 'i').test(clean);
    }
    return false;
  });
  return byFuzzy ? byFuzzy.code : null;
}

function resolveB6YMetric(raw) {
  const clean = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const exact = B6Y_METRICS.find(m => m.key.toLowerCase() === clean || m.aliases.includes(clean));
  if (exact) return exact;
  const stripped = clean.replace(/\s*\b(budget|target|actuals?)\b\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return B6Y_METRICS.find(m => m.key.toLowerCase() === stripped || m.aliases.includes(stripped)) || null;
}

async function downloadSimpleMonthlyExcel() {
  await ensureVendorLib('xlsx');
  if (!canUserAccessAudit(state.currentUser)) return;
  const monthVal = document.getElementById('b6y-upload-month')?.value || state.month;
  const isBudget = getB6YActiveDataMode() === 'BUDGET';
  const yi = getB6YMonthTargetIdx(monthVal);
  const headers = ['UnitCode', 'Hospital Unit', ...(isBudget ? ['Dataset'] : []), ...B6Y_METRICS.map(m => m.label)];
  const aoa = [headers];
  state.units.forEach(u => {
    const r = getSingleMonthReport(u.code, monthVal);
    const srcGrp = isBudget ? (r.budget || buildEmptyKpiGroup()) : r;
    const vals = B6Y_METRICS.map(m => {
      const v = srcGrp[m.group] && srcGrp[m.group][m.key] ? srcGrp[m.group][m.key][yi] : null;
      if (v === null || v === undefined) return '';
      return isB6YMoneyInputMetric(m.key) ? Math.round(Number(v) * 100000) : Number(v);
    });
    aoa.push(isBudget ? [u.code, u.name, 'Budget', ...vals] : [u.code, u.name, ...vals]);
  });

  const prefix = isBudget ? 'Sankara_Budget_Monthly_Upload_' : 'Sankara_Monthly_Upload_';
  const sheetName = isBudget ? 'Budget_Monthly_Upload' : 'Monthly_Upload';
  if (typeof XLSX !== 'undefined') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `${prefix}${monthVal.replace(/\s+/g, '_')}.xlsx`);
    showToast(`Downloaded 14-row ${isBudget ? 'Budget ' : ''}Monthly Excel sheet for ${monthVal}!`);
  } else {
    const csvStr = aoa.map(rw => rw.map(c => typeof c === 'string' && c.includes(',') ? `"${c}"` : c).join(',')).join('\n');
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${prefix}${monthVal.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(`Downloaded 14-row ${isBudget ? 'Budget ' : ''}Monthly CSV sheet for ${monthVal}.`);
  }
}

async function download6YearTemplateCSV() {
  await ensureVendorLib('xlsx');
  if (!canUserAccessAudit(state.currentUser)) return;
  const monthVal = document.getElementById('b6y-upload-month')?.value || document.getElementById('b6y-month')?.value || state.month;
  const isBudget = getB6YActiveDataMode() === 'BUDGET';
  const dsLabel = isBudget ? 'Budget' : 'Actual';
  const yi = getB6YMonthTargetIdx(monthVal);

  const monthlyHeaders = ['UnitCode', 'Hospital Unit', 'Dataset', ...B6Y_METRICS.map(m => m.label)];
  const monthlyAoa = [monthlyHeaders];
  const fullHeaders = ['UnitCode', 'Month', 'Dataset', 'Metric', ...YEARS];
  const fullAoa = [fullHeaders];

  const yrCount = YEARS.length;
  state.units.forEach(u => {
    const r = getSingleMonthReport(u.code, monthVal);
    const srcGrp = isBudget ? (r.budget || buildEmptyKpiGroup()) : r;
    monthlyAoa.push([u.code, u.name, dsLabel, ...B6Y_METRICS.map(m => {
      const v = srcGrp[m.group] && srcGrp[m.group][m.key] ? srcGrp[m.group][m.key][yi] : null;
      if (v === null || v === undefined) return '';
      return isB6YMoneyInputMetric(m.key) ? Math.round(Number(v) * 100000) : Number(v);
    })]);
    B6Y_METRICS.forEach(m => {
      const arr = (srcGrp[m.group] && srcGrp[m.group][m.key]) || YEARS.map(() => null);
      fullAoa.push([u.code, monthVal, dsLabel, m.label, ...arr.slice(0, yrCount).map(v => v == null ? '' : (isB6YMoneyInputMetric(m.key) ? Math.round(Number(v) * 100000) : v))]);
    });
  });

  const prefix = isBudget ? 'Sankara_Budget_' : 'Sankara_';
  if (typeof XLSX !== 'undefined') {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(fullAoa), isBudget ? `Budget_${yrCount}Year` : `${yrCount}Year_Full_Baseline`);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(monthlyAoa), isBudget ? 'Budget_Quick_14Rows' : 'Monthly_Quick_14Rows');
    XLSX.writeFile(wb, `${prefix}${yrCount}Year_Baseline_${monthVal.replace(/\s+/g, '_')}.xlsx`);
    showToast(`Downloaded full ${yrCount}-Year ${isBudget ? 'Budget ' : ''}Excel workbook (${state.units.length} units).`);
  } else {
    const csvStr = fullAoa.map(rw => rw.map(c => typeof c === 'string' && c.includes(',') ? `"${c}"` : c).join(',')).join('\n');
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${prefix}${yrCount}Year_Backend_Template_${monthVal.replace(/\s+/g,'_')}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(`Downloaded ${yrCount}-Year ${isBudget ? 'Budget ' : ''}CSV template for ${state.units.length} units.`);
  }
}

/** Convert internal report value (Lakhs for money metrics) into whole Excel cell number or blank string. */
function formatMasterExcelCellVal(metricKey, val) {
  if (val === null || val === undefined) return '';
  const num = Number(val);
  if (isNaN(num)) return '';
  return isB6YMoneyInputMetric(metricKey) ? Math.round(num * 100000) : Math.round(num);
}

/** Build a SheetJS worksheet with tidy column widths from a 2D array. */
function createStyledMasterSheet(aoa, colWidths) {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  if (Array.isArray(colWidths) && colWidths.length > 0) {
    ws['!cols'] = colWidths.map(w => ({ wch: w }));
  }
  return ws;
}

/**
 * Build ONE unified Master Workbook containing ALL Actuals AND Budgets across
 * all hospital units, 12 calendar months, and 5 rolling financial years.
 */
function buildMasterExcelWorkbook(activeFyOverride) {
  const activeFy = (activeFyOverride && activeFyOverride !== 'ALL')
    ? activeFyOverride
    : ((document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL')
      ? document.getElementById('fy-select').value
      : YEARS[YEARS.length - 1]);
  const fyMonths = getMonthsForFY(activeFy).map(m => m.value);
  const yrCount = YEARS.length;
  const activeYi = YEARS.indexOf(activeFy) !== -1 ? YEARS.indexOf(activeFy) : (yrCount - 1);

  const masterAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Dataset', 'Metric', ...YEARS]];
  const wideHeaders = ['UnitCode', 'Hospital Unit', 'Month', 'Dataset', ...B6Y_METRICS.map(m => m.label)];
  const actualWideAoa = [wideHeaders];
  const budgetWideAoa = [wideHeaders];
  const summaryAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Metric', `${activeFy} Budget`, `${activeFy} Actual`, '% Achieved']];

  const exportUnits = [...state.units, { code: ALUMNI_POOL_CODE, name: ALUMNI_POOL_LABEL }];
  exportUnits.forEach(u => {
    const isAlumni = u.code === ALUMNI_POOL_CODE;
    const metricsForUnit = isAlumni ? B6Y_METRICS.filter(m => m.key === 'gov') : B6Y_METRICS;
    fyMonths.forEach(mVal => {
      const r = getSingleMonthReport(u.code, mVal);
      const actGrp = r || buildEmptyKpiGroup();
      const budGrp = r.budget || buildEmptyKpiGroup();

      [
        { dsLabel: 'Actual', grp: actGrp, wideTarget: actualWideAoa },
        { dsLabel: 'Budget', grp: budGrp, wideTarget: budgetWideAoa }
      ].forEach(({ dsLabel, grp, wideTarget }) => {
        wideTarget.push([
          u.code,
          u.name,
          mVal,
          dsLabel,
          ...B6Y_METRICS.map(m => {
            if (isAlumni && m.key !== 'gov') return '';
            const v = grp[m.group] && grp[m.group][m.key] ? grp[m.group][m.key][activeYi] : null;
            return formatMasterExcelCellVal(m.key, v);
          })
        ]);
        metricsForUnit.forEach(m => {
          const arr = (grp[m.group] && grp[m.group][m.key]) || YEARS.map(() => null);
          masterAoa.push([
            u.code,
            u.name,
            mVal,
            dsLabel,
            m.label,
            ...arr.slice(0, yrCount).map(v => formatMasterExcelCellVal(m.key, v))
          ]);
        });
      });

      metricsForUnit.forEach(m => {
        const budRaw = budGrp[m.group] && budGrp[m.group][m.key] ? budGrp[m.group][m.key][activeYi] : null;
        const actRaw = actGrp[m.group] && actGrp[m.group][m.key] ? actGrp[m.group][m.key][activeYi] : null;
        const pctVal = computePercentAchievedVal(actRaw, budRaw);
        summaryAoa.push([
          u.code,
          u.name,
          mVal,
          m.label,
          formatMasterExcelCellVal(m.key, budRaw),
          formatMasterExcelCellVal(m.key, actRaw),
          pctVal != null ? `${pctVal.toFixed(1)}%` : ''
        ]);
      });
    });
  });

  const wb = XLSX.utils.book_new();
  const baseCols = [10, 22, 12, 10, 30, ...YEARS.map(() => 15)];
  const wideCols = [10, 22, 12, 10, ...B6Y_METRICS.map(() => 18)];
  const sumCols = [10, 22, 12, 30, 18, 18, 13];

  XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(masterAoa, baseCols), 'Master_All_Data');
  XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(actualWideAoa, wideCols), `Actuals_12M_${activeFy}`);
  XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(budgetWideAoa, wideCols), `Budget_12M_${activeFy}`);
  XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(summaryAoa, sumCols), 'Summary_Bud_vs_Act');

  const readmeAoa = [
    ['SANKARA EYE HOSPITALS — MASTER BACKUP & SYNC FILE (ACTUALS + BUDGETS)'],
    ['Active Financial Year', activeFy],
    ['Units Included', state.units.length],
    ['Months Included', '12 Calendar Months (Apr - Mar)'],
    ['Rolling History', YEARS.join(', ')],
    [''],
    ['SHEET GUIDE', 'PURPOSE & SAFE EDITING RULES'],
    ['Master_All_Data', 'Authoritative 1-sheet database containing BOTH Actuals & Budgets for ALL units, 12 months, 13 KPIs, and all 5 rolling FYs. Re-uploading restores the complete quantitative dataset.'],
    [`Actuals_12M_${activeFy}`, `Horizontal 12-month grid of ${activeFy} Actuals (1 row per Unit x Month). Ideal for monthly review & editing.`],
    [`Budget_12M_${activeFy}`, `Horizontal 12-month grid of ${activeFy} Budgets (1 row per Unit x Month). Leave cells blank until budgeted — never enters dummy numbers.`],
    ['Summary_Bud_vs_Act', `Read-only executive variance comparison (${activeFy} Budget vs Actual & % Achieved). Automatically skipped during re-upload.`],
    ['README', 'Documentation sheet. Automatically skipped during re-upload.'],
    [''],
    ['UNITS & CONVENTIONS', ''],
    ['Revenue / Contribution / DBCS Columns', 'Stored in Actual Rupees (Rs.) so numbers stay exact across Excel & app scaling (Crores / Lakhs / K / Actual ₹).'],
    ['Volumes & Realisations', 'Whole counts for OP/IP/GoV/Camps/Productivity; Rs./Pt and Rs./Case for OP Real & IP Real.']
  ];
  XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(readmeAoa, [36, 95]), 'README');

  return { wb, activeFy, masterAoa, actualWideAoa, budgetWideAoa, summaryAoa };
}

const SINGLE_SHEET_INPUT_KEYS = ['op', 'newOp', 'ip', 'gov', 'camps', 'opRev', 'ipRev', 'pharm', 'opt', 'dbcs'];

function populateQualExportPeriods() {
  const fySel = document.getElementById('qexp-fy');
  const pSel = document.getElementById('qexp-period');
  if (!fySel || !pSel) return;
  const fy = fySel.value || YEARS[YEARS.length - 1];
  const opts = getPeriodOptionsForFY(fy);
  pSel.innerHTML = opts.map(o => `<option value="${escSlideHtml(o.value)}">${escSlideHtml(o.label)}</option>`).join('');
}

function onQualExportModeChange() {
  const mode = document.getElementById('qexp-period-mode')?.value || 'SINGLE';
  document.getElementById('qexp-single-wrap')?.classList.toggle('hidden', mode !== 'SINGLE');
  document.getElementById('qexp-range-wrap')?.classList.toggle('hidden', mode !== 'RANGE');
  document.getElementById('qexp-period-wrap')?.classList.toggle('hidden', mode !== 'PERIOD');
  updateQualExportPreview();
}

function openQualitativeExportModal() {
  if (!canUserExportQualitative(state.currentUser)) {
    showToast('Permission Denied: Contact Super Admin to enable Qualitative & Action Plans export.');
    return;
  }
  const uSel = document.getElementById('qexp-unit');
  const visibleUnits = getVisibleUnitsForUser(state.currentUser);
  if (uSel) {
    uSel.innerHTML = (visibleUnits.length > 1 ? `<option value="ALL">All Accessible Units (${visibleUnits.length})</option>` : '') +
      visibleUnits.map(u => `<option value="${escSlideHtml(u.code)}">${escSlideHtml(u.name)} (${escSlideHtml(u.code)})</option>`).join('');
    if (visibleUnits.length === 1) uSel.value = visibleUnits[0].code;
  }
  const allMonthsHtml = buildAllFyMonthOptionsHTML();
  const activeMon = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  ['qexp-single-month', 'qexp-from-month', 'qexp-to-month'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = allMonthsHtml;
      if ([...el.options].some(o => o.value === activeMon)) el.value = activeMon;
    }
  });
  const fySel = document.getElementById('qexp-fy');
  if (fySel) {
    fySel.innerHTML = YEARS.map(fy => `<option value="${escSlideHtml(fy)}">${escSlideHtml(formatFYLabel(fy))}</option>`).join('');
    const ctxFy = getActiveYearContext().activeFy;
    if (YEARS.includes(ctxFy)) fySel.value = ctxFy;
  }
  populateQualExportPeriods();
  onQualExportModeChange();
  openModal('qual-export-modal');
}

function resolveQualExportFilterFromModal() {
  const mode = document.getElementById('qexp-period-mode')?.value || 'ALL';
  const unitFilter = document.getElementById('qexp-unit')?.value || 'ALL';
  const incWell = document.getElementById('qexp-inc-well') ? document.getElementById('qexp-inc-well').checked : true;
  const incWrong = document.getElementById('qexp-inc-wrong') ? document.getElementById('qexp-inc-wrong').checked : true;
  const incActions = document.getElementById('qexp-inc-actions') ? document.getElementById('qexp-inc-actions').checked : true;
  const singleMonth = document.getElementById('qexp-single-month')?.value || state.month;
  const fromMonth = document.getElementById('qexp-from-month')?.value || '';
  const toMonth = document.getElementById('qexp-to-month')?.value || '';
  const periodVal = document.getElementById('qexp-period')?.value || '';
  const fyVal = document.getElementById('qexp-fy')?.value || YEARS[YEARS.length - 1];
  return { mode, unitFilter, singleMonth, fromMonth, toMonth, periodVal, fyVal, incWell, incWrong, incActions };
}

function buildFilteredQualitativeWorkbookData(opts = {}) {
  const mode = opts.mode || 'ALL';
  const unitFilter = opts.unitFilter || 'ALL';
  const incWell = opts.incWell !== false;
  const incWrong = opts.incWrong !== false;
  const incActions = opts.incActions !== false;

  const visibleUnits = getVisibleUnitsForUser(state.currentUser);
  const allowedUnitCodes = new Set(visibleUnits.map(u => u.code));
  if (unitFilter && unitFilter !== 'ALL') {
    allowedUnitCodes.clear();
    if (visibleUnits.some(u => u.code === unitFilter)) allowedUnitCodes.add(unitFilter);
  }

  let allowedMonthSet = null;
  let fromSeq = null;
  let toSeq = null;
  let fileTag = 'ALL_FY';

  if (mode === 'SINGLE' && opts.singleMonth) {
    allowedMonthSet = new Set([opts.singleMonth]);
    fileTag = opts.singleMonth.replace(/\s+/g, '_');
  } else if (mode === 'RANGE' && opts.fromMonth && opts.toMonth) {
    const s1 = parseMonthKeyToSeq(opts.fromMonth);
    const s2 = parseMonthKeyToSeq(opts.toMonth);
    if (s1 != null && s2 != null) {
      fromSeq = Math.min(s1, s2);
      toSeq = Math.max(s1, s2);
      fileTag = `${opts.fromMonth.replace(/\s+/g, '_')}_to_${opts.toMonth.replace(/\s+/g, '_')}`;
    }
  } else if (mode === 'PERIOD' && opts.periodVal) {
    const rollup = parsePeriodRollup(opts.periodVal);
    if (rollup && Array.isArray(rollup.monthKeys)) {
      allowedMonthSet = new Set(rollup.monthKeys);
      fileTag = opts.periodVal.replace(/[^A-Za-z0-9_-]+/g, '_');
    } else if (opts.fyVal) {
      allowedMonthSet = new Set(getMonthsForFY(opts.fyVal).map(m => m.value));
      fileTag = opts.fyVal;
    }
  } else if (opts.fyVal && opts.fyVal !== 'ALL_FY' && mode !== 'ALL') {
    allowedMonthSet = new Set(getMonthsForFY(opts.fyVal).map(m => m.value));
    fileTag = opts.fyVal;
  }

  const wellAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Point #', 'What Went Well (Highlight)', 'Shared to Network Best Practices']];
  const wrongAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Point #', 'What Went Wrong / Setback & Root Cause', 'SARIMAX Tag', 'Severity']];
  const actionAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Plan Type', 'Action ID', 'Origin Month', 'Mitigation Action Item', 'Owner', 'Target Date', 'Expected Impact', 'Status', 'Delayed', 'Remarks']];

  const unitLookup = new Map((state.units || []).map(u => [u.code, u]));
  const orderedUnitCodes = (state.units || []).map(u => u.code);

  const keys = Object.keys(state.reports || {}).filter(rk => {
    const idx = rk.indexOf('|');
    if (idx === -1) return false;
    const uCode = rk.slice(0, idx);
    const mKey = rk.slice(idx + 1);
    if (!allowedUnitCodes.has(uCode)) return false;
    if (allowedMonthSet && !allowedMonthSet.has(mKey)) return false;
    if (fromSeq != null && toSeq != null) {
      const mSeq = parseMonthKeyToSeq(mKey);
      if (mSeq == null || mSeq < fromSeq || mSeq > toSeq) return false;
    }
    return true;
  });

  keys.sort((a, b) => {
    const pA = a.indexOf('|'), pB = b.indexOf('|');
    const uA = a.slice(0, pA), mA = a.slice(pA + 1);
    const uB = b.slice(0, pB), mB = b.slice(pB + 1);
    const iA = orderedUnitCodes.indexOf(uA);
    const iB = orderedUnitCodes.indexOf(uB);
    const ordA = iA === -1 ? 999 : iA;
    const ordB = iB === -1 ? 999 : iB;
    if (ordA !== ordB) return ordA - ordB;
    return (parseMonthKeyToSeq(mA) || 0) - (parseMonthKeyToSeq(mB) || 0);
  });

  keys.forEach(rk => {
    const pipeIdx = rk.indexOf('|');
    const uCode = rk.slice(0, pipeIdx);
    const mKey = rk.slice(pipeIdx + 1);
    const rep = state.reports[rk];
    if (!rep) return;
    const uObj = unitLookup.get(uCode);
    const uName = uObj ? uObj.name : uCode;

    if (incWell) {
      (rep.well || []).forEach((txt, i) => {
        if (!String(txt || '').trim()) return;
        const isShared = !!(rep.wellShared && rep.wellShared[i] === true);
        wellAoa.push([uCode, uName, mKey, i + 1, String(txt).trim(), isShared ? 'Yes' : 'No']);
      });
    }

    if (incWrong) {
      const wMeta = rep.wrongMeta || {};
      (rep.wrong || []).forEach((txt, i) => {
        if (!String(txt || '').trim()) return;
        wrongAoa.push([uCode, uName, mKey, i + 1, String(txt).trim(), wMeta.category || 'AUTO', wMeta.severity || 'MEDIUM']);
      });
    }

    if (incActions) {
      (rep.prevActions || []).forEach(a => {
        if (!a || !String(a.item || '').trim()) return;
        const st = typeof normalizeUnifiedActionStatus === 'function' ? normalizeUnifiedActionStatus(a.status) : (a.status || 'Not Started');
        actionAoa.push([uCode, uName, mKey, 'Previous Month (Slide 1)', a.id || '', a.originMonth || '', a.item, a.owner || '', a.due || '', a.impact || '', st, a.isDelayed ? 'Yes' : 'No', a.remarks || '']);
      });

      (rep.nextActions || []).forEach(a => {
        if (!a || !String(a.item || '').trim()) return;
        const st = typeof normalizeUnifiedActionStatus === 'function' ? normalizeUnifiedActionStatus(a.status) : (a.status || 'Not Started');
        actionAoa.push([uCode, uName, mKey, 'Next Month (Slide 6)', a.id || '', a.originMonth || mKey, a.item, a.owner || '', a.due || '', a.impact || '', st, a.isDelayed ? 'Yes' : 'No', a.remarks || '']);
      });
    }
  });

  return { wellAoa, wrongAoa, actionAoa, fileTag, unitTag: unitFilter === 'ALL' ? 'All_Units' : unitFilter };
}

function updateQualExportPreview() {
  const el = document.getElementById('qexp-preview-count');
  if (!el) return;
  const opts = resolveQualExportFilterFromModal();
  const { wellAoa, wrongAoa, actionAoa } = buildFilteredQualitativeWorkbookData(opts);
  const wCnt = opts.incWell ? (wellAoa.length - 1) : 0;
  const wrCnt = opts.incWrong ? (wrongAoa.length - 1) : 0;
  const aCnt = opts.incActions ? (actionAoa.length - 1) : 0;
  el.textContent = `Ready to export: ${wCnt} What Went Well • ${wrCnt} Setbacks • ${aCnt} Action Plans`;
}

function runFilteredQualitativeExport() {
  const opts = resolveQualExportFilterFromModal();
  exportQualitativeAndActionPlansExcel(opts);
  closeModal('qual-export-modal');
}

async function exportQualitativeAndActionPlansExcel(optsOverride) {
  await ensureVendorLib('xlsx');
  if (!canUserExportQualitative(state.currentUser)) {
    showToast('Permission Denied: Contact Super Admin to enable Qualitative & Action Plans export.');
    return;
  }
  const activeFy = (document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL')
    ? document.getElementById('fy-select').value
    : 'ALL_FY';
  const opts = optsOverride || { mode: activeFy === 'ALL_FY' ? 'ALL' : 'PERIOD', fyVal: activeFy, unitFilter: 'ALL', incWell: true, incWrong: true, incActions: true };
  const { wellAoa, wrongAoa, actionAoa, fileTag, unitTag } = buildFilteredQualitativeWorkbookData(opts);

  if (typeof XLSX !== 'undefined') {
    const wb = XLSX.utils.book_new();
    if (opts.incWell !== false) XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(wellAoa, [10, 24, 12, 9, 65, 22]), 'What_Went_Well');
    if (opts.incWrong !== false) XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(wrongAoa, [10, 24, 12, 9, 65, 18, 12]), 'What_Went_Wrong');
    if (opts.incActions !== false) XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(actionAoa, [10, 24, 12, 22, 18, 14, 48, 18, 14, 20, 18, 10, 35]), 'Action_Plans');
    if (wb.SheetNames.length === 0) {
      showToast('Select at least one section (What Went Well, What Went Wrong, or Action Plans).');
      return;
    }
    XLSX.writeFile(wb, `Sankara_Qualitative_ActionPlans_${unitTag}_${fileTag}.xlsx`);
    showToast(`Exported ${wellAoa.length - 1} Highlights, ${wrongAoa.length - 1} Setbacks & ${actionAoa.length - 1} Action Plans.`);
  } else {
    const combinedAoa = [];
    if (opts.incWell !== false) combinedAoa.push(['=== WHAT WENT WELL ==='], ...wellAoa, []);
    if (opts.incWrong !== false) combinedAoa.push(['=== WHAT WENT WRONG / SETBACKS ==='], ...wrongAoa, []);
    if (opts.incActions !== false) combinedAoa.push(['=== ACTION PLANS ==='], ...actionAoa);
    const csv = combinedAoa.map(row => row.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `Sankara_Qualitative_ActionPlans_${unitTag}_${fileTag}.csv`;
    a.click();
    showToast('Exported Qualitative & Action Plans CSV.');
  }

  if (typeof logAuditEvent === 'function') {
    logAuditEvent({
      action: 'QUALITATIVE_EXPORTED',
      category: 'DATA_REPORT',
      details: `Exported Qualitative & Action Plans (${unitTag} • ${fileTag}): ${wellAoa.length - 1} highlights, ${wrongAoa.length - 1} setbacks, ${actionAoa.length - 1} action plans.`,
      target: `Qualitative Backup (${unitTag} • ${fileTag})`,
      severity: 'INFO'
    });
  }
}

async function downloadSingleSheetTemplateExcel() {
  await ensureVendorLib('xlsx');
  if (!canUserAccessAudit(state.currentUser)) return;
  const activeFy = (document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL')
    ? document.getElementById('fy-select').value
    : YEARS[YEARS.length - 1];
  const fyMonths = getMonthsForFY(activeFy).map(m => m.value);
  const activeYi = YEARS.indexOf(activeFy) !== -1 ? YEARS.indexOf(activeFy) : (YEARS.length - 1);
  const singleMetrics = B6Y_METRICS.filter(m => SINGLE_SHEET_INPUT_KEYS.includes(m.key));

  const aoa = [['UnitCode', 'Hospital Unit', 'Month', 'Dataset', ...singleMetrics.map(m => isB6YMoneyInputMetric(m.key) ? `${m.label} (Actual Rs.)` : m.label)]];
  const exportUnits = [...state.units, { code: ALUMNI_POOL_CODE, name: ALUMNI_POOL_LABEL }];
  exportUnits.forEach(u => {
    const isAlumni = u.code === ALUMNI_POOL_CODE;
    fyMonths.forEach(mVal => {
      const r = getSingleMonthReport(u.code, mVal);
      [
        { dsLabel: 'Actual', grp: r || buildEmptyKpiGroup() },
        { dsLabel: 'Budget', grp: r.budget || buildEmptyKpiGroup() }
      ].forEach(({ dsLabel, grp }) => {
        aoa.push([
          u.code,
          u.name,
          mVal,
          dsLabel,
          ...singleMetrics.map(m => {
            if (isAlumni && m.key !== 'gov') return '';
            const v = grp[m.group] && grp[m.group][m.key] ? grp[m.group][m.key][activeYi] : null;
            return formatMasterExcelCellVal(m.key, v);
          })
        ]);
      });
    });
  });

  if (typeof XLSX !== 'undefined') {
    const wb = XLSX.utils.book_new();
    const cols = [12, 24, 12, 10, ...singleMetrics.map(() => 20)];
    XLSX.utils.book_append_sheet(wb, createStyledMasterSheet(aoa, cols), 'Single_Master_Input');
    XLSX.writeFile(wb, `Sankara_Single_Sheet_${activeFy}.xlsx`);
    showToast(`Downloaded Single-Sheet Sync File (${exportUnits.length} units × 12 months × Actual/Budget).`);
  } else {
    const csv = aoa.map(row => row.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `Sankara_Single_Sheet_${activeFy}.csv`;
    a.click();
    showToast(`Downloaded Single-Sheet CSV (${activeFy}).`);
  }
}

async function downloadAllMonthsMasterExcel() {
  await ensureVendorLib('xlsx');
  if (!canUserAccessAudit(state.currentUser)) return;
  const activeFy = (document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL')
    ? document.getElementById('fy-select').value
    : YEARS[YEARS.length - 1];

  if (typeof XLSX !== 'undefined') {
    const { wb, activeFy: fy } = buildMasterExcelWorkbook(activeFy);
    XLSX.writeFile(wb, `Sankara_Master_Actuals_Budget_${fy}.xlsx`);
    showToast(`Downloaded Safe Master Excel (Actuals + Budget • ${state.units.length} units × 12 months × ${YEARS.length} FYs).`);
  } else {
    const fyMonths = getMonthsForFY(activeFy).map(m => m.value);
    const csvAoa = [['UnitCode', 'Hospital Unit', 'Month', 'Dataset', 'Metric', ...YEARS]];
    state.units.forEach(u => {
      fyMonths.forEach(mVal => {
        const r = getSingleMonthReport(u.code, mVal);
        [
          { dsLabel: 'Actual', grp: r || buildEmptyKpiGroup() },
          { dsLabel: 'Budget', grp: r.budget || buildEmptyKpiGroup() }
        ].forEach(({ dsLabel, grp }) => {
          B6Y_METRICS.forEach(m => {
            const arr = (grp[m.group] && grp[m.group][m.key]) || YEARS.map(() => null);
            csvAoa.push([u.code, u.name, mVal, dsLabel, m.label, ...arr.slice(0, YEARS.length).map(v => formatMasterExcelCellVal(m.key, v))]);
          });
        });
      });
    });
    const csvStr = csvAoa.map(rw => rw.map(c => typeof c === 'string' && c.includes(',') ? `"${c}"` : c).join(',')).join('\n');
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Sankara_Master_Actuals_Budget_${activeFy}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(`Downloaded Safe Master CSV (Actuals + Budget • ${state.units.length} units × 12 months).`);
  }
}

function handle6YearDrop(e) {
  e.preventDefault();
  document.getElementById('b6y-dropzone')?.classList.remove('border-indigo-500', 'bg-indigo-50/70');
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) process6YearFile(file);
}

function handle6YearFileUpload(e) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const file = e.target.files && e.target.files[0];
  if (file) process6YearFile(file);
  e.target.value = '';
}

function isBlankPlaceholderCell(raw) {
  const s = String(raw == null ? '' : raw).trim().toLowerCase();
  return s === '' || s === '-' || s === '–' || s === '—' || s === 'na' || s === 'n/a' || s === 'nil' || s === 'none' || s === 'not started' || s === 'pending';
}

function inferMonthFromSheetName(sheetName, fallbackMonth) {
  const clean = String(sheetName || '').trim();
  if (!clean) return fallbackMonth;
  const normFull = normalizeBulkMonthKey(clean);
  if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}$/.test(normFull)) return normFull;
  const monMap = {
    jan:'Jan', january:'Jan', feb:'Feb', february:'Feb', mar:'Mar', march:'Mar',
    apr:'Apr', april:'Apr', may:'May', jun:'Jun', june:'Jun',
    jul:'Jul', july:'Jul', aug:'Aug', august:'Aug', sep:'Sep', sept:'Sep', september:'Sep',
    oct:'Oct', october:'Oct', nov:'Nov', november:'Nov', dec:'Dec', december:'Dec'
  };
  const tokens = clean.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  for (const t of tokens) {
    if (monMap[t]) {
      const mShort = monMap[t];
      const baseFy = typeof getFYFromMonth === 'function' ? getFYFromMonth(fallbackMonth, '') : 'FY26-27';
      const yrMatch = String(baseFy).match(/FY(\d{2})-(\d{2})/i);
      const startYr = yrMatch ? 2000 + parseInt(yrMatch[1], 10) : 2026;
      const calYr = ['Jan', 'Feb', 'Mar'].includes(mShort) ? startYr + 1 : startYr;
      return `${mShort} ${calYr}`;
    }
  }
  return fallbackMonth;
}

function mergeParsedSeriesList(items) {
  const byBucket = new Map();
  items.forEach(item => {
    const dsType = item.isBudget ? 'BUDGET' : 'ACTUAL';
    const bucketKey = `${item.unitCode}|${getCalendarMonthSiblings(item.month)[0]}|${dsType}|${item.metricKey}`;
    const existing = byBucket.get(bucketKey);
    const itemPresent = Array.isArray(item.presentIndices) ? item.presentIndices : [];
    if (!existing) {
      byBucket.set(bucketKey, {
        ...item,
        values: [...item.values],
        presentIndices: [...new Set(itemPresent)]
      });
    } else {
      const presSet = new Set([...(existing.presentIndices || []), ...itemPresent]);
      item.values.forEach((v, idx) => {
        if (v !== null && v !== undefined) {
          existing.values[idx] = v;
        } else if (itemPresent.includes(idx) && existing.values[idx] === undefined) {
          existing.values[idx] = null;
        }
      });
      existing.presentIndices = Array.from(presSet).sort((a, b) => a - b);
    }
  });
  return Array.from(byBucket.values());
}

function findBulkHeaderRowIndex(cleanRows) {
  const maxScan = Math.min(cleanRows.length, 10);
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < maxScan; i++) {
    const row = cleanRows[i];
    const lower = row.map(c => c.toLowerCase());
    const metricMatches = row.filter(c => !!resolveB6YMetric(c)).length;
    const hasUnitHdr = lower.some(c => c === 'unit' || c === 'unitcode' || c === 'unit code' || c === 'hospital unit' || c === 'center');
    const hasMetricCol = lower.some(c => /^(metric|kpi|parameter)$/i.test(c.trim()));
    const fyMatches = row.filter(c => /fy\s?\d{2}-\d{2}/i.test(c)).length;
    const score = (hasUnitHdr ? 3 : 0) + (hasMetricCol ? 3 : 0) + (metricMatches * 2) + (fyMatches * 2);
    if (score >= 3 && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function parseBulkRowsToArray(rows, overrideTargetMonth, sheetNameHint) {
  const defaultTarget = document.getElementById('b6y-upload-month')?.value || state.month;
  const targetMonth = overrideTargetMonth || defaultTarget;
  const cleanRows = (rows || []).map(r => (r || []).map(c => String(c == null ? '' : c).trim())).filter(r => r.some(Boolean));
  if (cleanRows.length === 0) return { parsed: [], modeLabel: '', monthsTouched: [] };

  const hdrRowIdx = findBulkHeaderRowIndex(cleanRows);
  const hasHeader = hdrRowIdx !== -1;
  const headerCols = hasHeader ? cleanRows[hdrRowIdx] : null;
  const headerMetricMatches = headerCols ? headerCols.filter(c => !!resolveB6YMetric(c)).length : 0;
  const dataRows = hasHeader ? cleanRows.slice(hdrRowIdx + 1) : cleanRows;
  const sheetNameStr = String(sheetNameHint || '');
  const sheetDefaultBudget = /budget|target/i.test(sheetNameStr)
    ? true
    : (/actual/i.test(sheetNameStr) ? false : getB6YActiveDataMode() === 'BUDGET');
  const datasetColIdx = headerCols ? headerCols.findIndex(h => /^(dataset|data\s*type|type|record\s*type)$/i.test(String(h || '').trim())) : -1;

  const parsed = [];
  const touchedMonths = new Set();
  let modeLabel = '';

  const sampleRow = dataRows[0] || [];
  const metricProbeIdx = (datasetColIdx === 2 && sampleRow.length >= 5) ? 3 : 2;
  const sampleMetricMatch = sampleRow.length >= 4 ? resolveB6YMetric(sampleRow[metricProbeIdx]) : null;
  const hasMetricColHeader = headerCols && headerCols.some(h => /^(metric|kpi|parameter)$/i.test(h.trim()));
  const looksLikeMonthlyWide = !sampleMetricMatch && !hasMetricColHeader && (
    (headerCols && headerMetricMatches >= 2 && !headerCols.some(h => /fy\s?\d{2}-\d{2}/i.test(h))) ||
    (headerCols && headerCols.length >= 11 && !headerCols.some(h => /fy\s?\d{2}-\d{2}/i.test(h))) ||
    (sampleRow.length >= 11 && isNaN(Number(sampleRow[1])) && !isNaN(Number(String(sampleRow[2]).replace(/[₹,\s]/g,'')))) ||
    (sampleRow.length >= 11 && !isNaN(Number(String(sampleRow[1]).replace(/[₹,\s]/g,''))))
  );

  if (looksLikeMonthlyWide) {
    const valStartCol = (sampleRow.length >= 12 || (headerCols && /hospital|name|city|month|period|dataset/i.test(headerCols[1] || ''))) ? (datasetColIdx !== -1 && datasetColIdx <= 2 ? 3 : 2) : 1;
    const monthColIdx = headerCols ? headerCols.findIndex(h => /^(month|period|review month)$/i.test(String(h || '').trim())) : -1;
    const unitColIdx = headerCols ? headerCols.findIndex(h => /^(unitcode|unit code|unit|hospital unit|center)$/i.test(String(h || '').trim())) : -1;
    const headerColMap = new Map();
    if (headerCols) {
      headerCols.forEach((h, cIdx) => {
        if (cIdx === unitColIdx || cIdx === monthColIdx || cIdx === datasetColIdx) return;
        if (unitColIdx === -1 && cIdx === 0) return;
        const matched = resolveB6YMetric(h);
        if (matched && !headerColMap.has(matched.key)) headerColMap.set(matched.key, cIdx);
      });
    }
    dataRows.forEach(cols => {
      const unitCode = unitColIdx !== -1
        ? resolveB6YUnitCode(cols[unitColIdx])
        : (resolveB6YUnitCode(cols[0]) || resolveB6YUnitCode(cols[1]));
      if (!unitCode) return;
      const rowMonth = (monthColIdx !== -1 ? normalizeBulkMonthKey(cols[monthColIdx]) : '') || normalizeBulkMonthKey(targetMonth) || targetMonth;
      const rowDsRaw = datasetColIdx !== -1 ? String(cols[datasetColIdx] || '').trim().toLowerCase() : '';
      const rowIsBudget = rowDsRaw ? /budget|target/i.test(rowDsRaw) : sheetDefaultBudget;
      touchedMonths.add(rowMonth);
      const targetYi = getB6YMonthTargetIdx(rowMonth);
      B6Y_METRICS.forEach((m, mi) => {
        const colIdx = headerColMap.size > 0 ? headerColMap.get(m.key) : (valStartCol + mi);
        if (colIdx === undefined || colIdx >= cols.length) return;
        const hdrLbl = headerCols ? String(headerCols[colIdx] || '') : '';
        const hdrCleanDs = hdrLbl.replace(/\(\s*actual\s*(?:rs\.?|₹|inr)?\s*\)/gi, '');
        const isBudgetFlag = /\bbudget\b|\btarget\b/i.test(hdrCleanDs)
          ? true
          : (/\bactuals?\b/i.test(hdrCleanDs) ? false : rowIsBudget);
        const rawVal = cols[colIdx];
        const baseArr = YEARS.map(() => null);
        if (isBlankPlaceholderCell(rawVal)) {
          parsed.push({
            unitCode,
            month: rowMonth,
            isBudget: isBudgetFlag,
            metricKey: m.key,
            metricGroup: m.group,
            metricLabel: m.label,
            values: baseArr,
            presentIndices: [targetYi]
          });
          return;
        }
        const parsedNum = Number(String(rawVal).replace(/[₹,\s]/g, ''));
        if (isNaN(parsedNum)) return;
        let storeVal = Math.round(parsedNum);
        if (isB6YMoneyInputMetric(m.key)) {
          const hdrExplicitLakhs = /lakh|\(l\)|₹l/i.test(hdrLbl);
          const hdrExplicitActual = /actual|rs\.|₹/i.test(hdrLbl) && !hdrExplicitLakhs;
          if (!hdrExplicitLakhs && (hdrExplicitActual || Math.abs(parsedNum) >= 5000)) {
            storeVal = Math.round(parsedNum) / 100000;
          } else {
            storeVal = Math.round(parsedNum * 100000) / 100000;
          }
        }
        baseArr[targetYi] = storeVal;
        parsed.push({
          unitCode,
          month: rowMonth,
          isBudget: isBudgetFlag,
          metricKey: m.key,
          metricGroup: m.group,
          metricLabel: m.label,
          values: baseArr,
          presentIndices: [targetYi]
        });
      });
    });
    modeLabel = touchedMonths.size === 1
      ? `Monthly Quick Sheet (${Array.from(touchedMonths)[0]})`
      : `Monthly All-Months Sheet (${touchedMonths.size} Months)`;
  } else {
    const fyColIndices = [];
    if (headerCols) {
      headerCols.forEach((h, cIdx) => {
        const mFy = String(h || '').match(/FY\s?(\d{2}-\d{2})/i);
        if (mFy) {
          const fyIdx = YEARS.indexOf('FY' + mFy[1]);
          if (fyIdx !== -1) fyColIndices.push({ cIdx, fyIdx });
        }
      });
    }
    const unitColIdx = headerCols ? headerCols.findIndex(h => /^(unitcode|unit code|unit)$/i.test(String(h || '').trim())) : 0;
    const monthColIdx = headerCols ? headerCols.findIndex(h => /^(month|period|review month)$/i.test(String(h || '').trim())) : 1;
    const metricColIdx = headerCols ? headerCols.findIndex(h => /^(metric|kpi|parameter)$/i.test(String(h || '').trim())) : (datasetColIdx === 2 ? 3 : 2);
    const uIdx = unitColIdx !== -1 ? unitColIdx : 0;
    const mColIdx = monthColIdx !== -1 ? monthColIdx : 1;
    const kIdx = metricColIdx !== -1 ? metricColIdx : (datasetColIdx === 2 ? 3 : 2);

    dataRows.forEach(cols => {
      if (cols.length < 4) return;
      const unitCode = resolveB6YUnitCode(cols[uIdx]);
      const monthVal = normalizeBulkMonthKey(cols[mColIdx]) || targetMonth;
      const metricMeta = resolveB6YMetric(cols[kIdx]);
      if (!unitCode || !metricMeta) return;
      touchedMonths.add(monthVal);
      const rawMetricLbl = String(cols[kIdx] || '');
      const rowDsRaw = datasetColIdx !== -1 ? String(cols[datasetColIdx] || '').trim().toLowerCase() : '';
      const rowIsBudget = /\bbudget\b|\btarget\b/i.test(rawMetricLbl)
        ? true
        : (rowDsRaw ? /budget|target/i.test(rowDsRaw) : sheetDefaultBudget);
      const lblExplicitLakhs = /lakh|\(l\)|₹l/i.test(rawMetricLbl);
      const lblExplicitActual = /actual|rs\.|₹/i.test(rawMetricLbl) && !lblExplicitLakhs;
      const baseArr = YEARS.map(() => null);
      const presentIndices = [];

      const parseCellVal = (v) => {
        if (isBlankPlaceholderCell(v)) return undefined;
        const n = Number(String(v).replace(/[₹,\s]/g, ''));
        if (isNaN(n)) return NaN;
        if (isB6YMoneyInputMetric(metricMeta.key)) {
          if (!lblExplicitLakhs && (lblExplicitActual || Math.abs(n) >= 5000)) {
            return Math.round(n) / 100000;
          }
          return Math.round(n * 100000) / 100000;
        }
        return Math.round(n);
      };

      if (fyColIndices.length > 0) {
        for (const { cIdx, fyIdx } of fyColIndices) {
          if (cIdx >= cols.length) continue;
          const pv = parseCellVal(cols[cIdx]);
          if (isNaN(pv) && pv !== undefined) continue;
          baseArr[fyIdx] = pv === undefined ? null : pv;
          presentIndices.push(fyIdx);
        }
      } else {
        const valStart = kIdx + 1;
        for (let offset = 0; offset < YEARS.length && (valStart + offset) < cols.length; offset++) {
          const pv = parseCellVal(cols[valStart + offset]);
          if (isNaN(pv) && pv !== undefined) continue;
          baseArr[offset] = pv === undefined ? null : pv;
          presentIndices.push(offset);
        }
      }

      if (presentIndices.length > 0) {
        parsed.push({
          unitCode,
          month: monthVal,
          isBudget: rowIsBudget,
          metricKey: metricMeta.key,
          metricGroup: metricMeta.group,
          metricLabel: metricMeta.label,
          values: baseArr,
          presentIndices
        });
      }
    });
    modeLabel = touchedMonths.size > 1
      ? `All-Months ${YEARS.length}-Year Workbook (${touchedMonths.size} Months)`
      : `${YEARS.length}-Year Baseline Sheet`;
  }

  return { parsed, modeLabel, monthsTouched: Array.from(touchedMonths) };
}

function parseWorkbookBuffer(arrayBuffer, sourceLabel, opts = {}) {
  if (typeof XLSX === 'undefined') {
    if (!opts.quiet) alert('Excel parser is loading or blocked offline. Save as CSV or copy-paste rows.');
    return [];
  }
  const defaultTarget = document.getElementById('b6y-upload-month')?.value || state.month;
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const allParsed = [];
  const sheetsMatched = [];
  const sheetMetaList = (wb.Workbook && Array.isArray(wb.Workbook.Sheets)) ? wb.Workbook.Sheets : [];

  const hasMasterSheet = (wb.SheetNames || []).some(n => /^master_all_data$/i.test(String(n || '').trim()));
  const hasSingleMasterSheet = (wb.SheetNames || []).some(n => /^single_master_input$/i.test(String(n || '').trim()));
  (wb.SheetNames || []).forEach((sheetName, sIdx) => {
    // Skip hidden tabs, documentation/summary tabs, and legacy duplicate sheets when Master_All_Data or Single_Master_Input is present
    const meta = sheetMetaList[sIdx];
    if (meta && meta.Hidden && meta.Hidden !== 0) return;
    const cleanSheet = String(sheetName || '').trim();
    if (/^(readme|instructions?|notes?|help|guide|index|legend|pivot|charts?)$/i.test(cleanSheet) || /^(summary|bud_?vs_?act)/i.test(cleanSheet)) return;
    if (hasSingleMasterSheet && !hasMasterSheet && !/^single_master_input$/i.test(cleanSheet)) return;
    if (hasMasterSheet && /^(all_12_months_5year|monthly_all_12_)/i.test(cleanSheet)) return;
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (!rows || rows.length < 2) return;
    const sheetTargetMonth = inferMonthFromSheetName(sheetName, defaultTarget);
    const res = parseBulkRowsToArray(rows, sheetTargetMonth, sheetName);
    if (res.parsed.length > 0) {
      allParsed.push(...res.parsed);
      sheetsMatched.push(sheetName);
    }
  });

  const merged = mergeParsedSeriesList(allParsed);
  if (merged.length === 0) {
    if (!opts.quiet && !opts.returnMergedOnly) {
      alert('No valid rows detected in ' + (sourceLabel || 'workbook') + '. Try downloading the Monthly or All-Months Master Excel first.');
    }
    return [];
  }

  if (opts.returnMergedOnly) return merged;

  const uniqueMonths = new Set(merged.map(x => x.month));
  const modeLabel = sheetsMatched.length > 1
    ? `${sheetsMatched.length} Sheets (${uniqueMonths.size} Month${uniqueMonths.size===1?'':'s'})`
    : (uniqueMonths.size > 1 ? `All-Months Sheet (${uniqueMonths.size} Months)` : `Single Sheet (${Array.from(uniqueMonths)[0]})`);

  if (opts.autoCommit) {
    commitParsedSeries(merged, opts.stampPrefix || 'Live Sync', {
      quiet: !!opts.quiet,
      clearPreview: true,
      replaceAllReports: !!opts.replaceAllReports
    });
  } else {
    pending6YearRows = merged;
    render6YearPreview(modeLabel, sourceLabel);
  }
  return merged;
}

function process6YearFile(file) {
  if (!canUserAccessAudit(state.currentUser) || !file) return;
  const lower = file.name.toLowerCase();
  const reader = new FileReader();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    reader.onload = async function(evt) {
      try {
        await ensureVendorLib('xlsx');
        parseWorkbookBuffer(evt.target.result, file.name, { autoCommit: false });
      } catch (err) {
        alert('Could not read Excel file: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  } else {
    reader.onload = function(evt) {
      const text = evt.target.result;
      if (lower.endsWith('.json')) {
        try {
          const jsonData = JSON.parse(text);
          if (Array.isArray(jsonData)) {
            pending6YearRows = jsonData.filter(x => x.unitCode && x.metricKey && Array.isArray(x.values) && x.values.length >= YEARS.length);
            render6YearPreview('JSON Data', file.name);
          } else {
            alert(`JSON upload must be an array of { unitCode, month, metricKey, values: [${YEARS.length} numbers] }.`);
          }
        } catch (err) {
          alert('Invalid JSON file: ' + err.message);
        }
      } else {
        parseAnyBulkData(text, file.name);
      }
    };
    reader.readAsText(file);
  }
}

let b6yPasteTimer = null;
function autoParse6YearPaste(val) {
  if (b6yPasteTimer) clearTimeout(b6yPasteTimer);
  if (!val || !val.trim()) return;
  b6yPasteTimer = setTimeout(() => parseAnyBulkData(val, 'Pasted Excel Rows', true), 250);
}

function parseDelimitedRows(rawText) {
  const txt = String(rawText || '').replace(/^\uFEFF/, '');
  if (!txt.trim()) return [];
  const firstNonEmpty = txt.split(/\r?\n/).find(l => l.trim().length > 0) || '';
  // Prefer tab delimiter when TSV paste is detected (e.g. copy-paste straight from Excel)
  if (firstNonEmpty.includes('\t')) {
    return txt.split(/\r?\n/).map(l => l.trimEnd()).filter(Boolean).map(line =>
      line.split('\t').map(c => c.replace(/^"(.*)"$/, '$1').replace(/""/g, '"').trim())
    );
  }
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (inQuotes) {
      if (ch === '"') {
        if (txt[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
  }
  return rows;
}

function parseAnyBulkData(rawText, sourceLabel, silentOnEmpty, opts = {}) {
  if (!canUserAccessAudit(state.currentUser)) return [];
  const rows = parseDelimitedRows(rawText);
  if (rows.length === 0) {
    if (!silentOnEmpty) showToast('Please paste rows or drop an Excel/CSV file.');
    return [];
  }
  return parseAnyBulkRows(rows, sourceLabel, silentOnEmpty, opts);
}

function parseAnyBulkRows(rows, sourceLabel, silentOnEmpty, opts = {}) {
  const res = parseBulkRowsToArray(rows);
  const merged = mergeParsedSeriesList(res.parsed);
  if (merged.length === 0) {
    if (!silentOnEmpty && !opts.quiet && !opts.returnMergedOnly) {
      alert('No valid rows detected in ' + (sourceLabel || 'input') + '. Try downloading the Monthly or All-Months Master Excel first.');
    }
    return [];
  }
  if (opts.returnMergedOnly) return merged;
  if (opts.autoCommit) {
    commitParsedSeries(merged, opts.stampPrefix || 'Live Sync', {
      quiet: !!opts.quiet,
      clearPreview: true,
      replaceAllReports: !!opts.replaceAllReports
    });
  } else {
    pending6YearRows = merged;
    render6YearPreview(res.modeLabel, sourceLabel);
  }
  return merged;
}

function parse6YearText(rawText, sourceLabel) {
  parseAnyBulkData(rawText, sourceLabel, false);
}

function render6YearPreview(modeLabel, sourceLabel) {
  const wrap = document.getElementById('b6y-preview-wrap');
  const sumEl = document.getElementById('b6y-preview-summary');
  const tbody = document.getElementById('b6y-preview-tbody');
  const thead = document.getElementById('b6y-preview-thead');
  if (!wrap || !tbody) return;

  const lastIdx = YEARS.length - 1;
  if (thead) {
    thead.innerHTML = `<tr class="bg-slate-100 text-slate-600 uppercase text-[10px]">
      <th class="p-2">Unit</th>
      <th class="p-2">Month</th>
      <th class="p-2">Type</th>
      <th class="p-2">Metric</th>
      ${YEARS.map((fy, i) => `<th class="p-2 text-right ${i === lastIdx ? 'text-orange-700' : ''}">${fy}${i === lastIdx ? ' (Current)' : ''}</th>`).join('')}
    </tr>`;
  }

  const activePreviewRows = pending6YearRows.filter(r => r.values.some(v => v !== null && v !== undefined));
  const uniqueUnits = new Set(activePreviewRows.map(r => r.unitCode));
  const uniqueMonths = new Set(activePreviewRows.map(r => r.month));
  const clearedCount = pending6YearRows.length - activePreviewRows.length;
  const modeTag = modeLabel ? `${modeLabel} detected — ` : '';
  sumEl.textContent = `${modeTag}Ready to save ${activePreviewRows.length} non-blank series across ${uniqueUnits.size} unit(s) & ${uniqueMonths.size} month(s)${clearedCount > 0 ? ` (${clearedCount} blank cells cleared)` : ''}${sourceLabel ? ' (' + sourceLabel + ')' : ''}.`;
  tbody.innerHTML = activePreviewRows.slice(0, 100).map(r => `
    <tr>
      <td class="p-2 font-black text-slate-900">${r.unitCode}</td>
      <td class="p-2 text-slate-600">${r.month}</td>
      <td class="p-2"><span class="${r.isBudget ? 'bg-orange-100 text-orange-800' : 'bg-teal-100 text-teal-800'} text-[10px] font-extrabold px-1.5 py-0.5 rounded">${r.isBudget ? 'Budget' : 'Actual'}</span></td>
      <td class="p-2 font-bold text-indigo-700">${r.metricLabel}</td>
      ${r.values.slice(0, YEARS.length).map((v, i) => `<td class="p-2 text-right font-mono ${i===lastIdx?'bg-orange-50 font-black text-orange-700':'text-slate-500'}">${v == null ? '—' : (isB6YMoneyInputMetric(r.metricKey) ? formatMoneyValue(v, true) : Math.round(Number(v)).toLocaleString())}</td>`).join('')}
    </tr>
  `).join('');
  wrap.classList.remove('hidden');
}

function clear6YearPreview() {
  pending6YearRows = [];
  document.getElementById('b6y-preview-wrap')?.classList.add('hidden');
  const pa = document.getElementById('b6y-paste-input');
  if (pa) pa.value = '';
}

function commitParsedSeries(seriesList, stampPrefix = 'Bulk Upload', opts = {}) {
  if (!canUserAccessAudit(state.currentUser) || !seriesList || seriesList.length === 0) return 0;
  const fullReportsBefore = opts.replaceAllReports ? cloneAuditSnapshot(state.reports || {}) : null;
  const touchedBeforeKeys = opts.replaceAllReports
    ? []
    : Array.from(new Set(seriesList.filter(s => s && s.unitCode && s.month).map(s => `${s.unitCode}|${s.month}`)));
  const partialReportsBefore = opts.replaceAllReports ? null : captureReportsSnapshotMap(touchedBeforeKeys);
  // Preserve qualitative highlights, setbacks, sharing flags, council notes & rolling action plans across Exact Mirror numeric refreshes
  const savedQualitativeByKey = new Map();
  if (opts.replaceAllReports) {
    Object.keys(state.reports || {}).forEach(k => {
      const oldR = state.reports[k];
      if (!oldR) return;
      const hasQual = (oldR.well && oldR.well.length > 0) ||
        (oldR.wrong && oldR.wrong.length > 0) ||
        (oldR.prevActions && oldR.prevActions.length > 0) ||
        (oldR.nextActions && oldR.nextActions.length > 0) ||
        (oldR.councilComments && oldR.councilComments.length > 0) ||
        (oldR.wellShared && Object.keys(oldR.wellShared).length > 0) ||
        YEARS.some((_, idx) => hasAnyBudgetAtIdx(oldR, idx));
      if (hasQual) {
        savedQualitativeByKey.set(k, {
          well: Array.isArray(oldR.well) ? [...oldR.well] : [],
          wrong: Array.isArray(oldR.wrong) ? [...oldR.wrong] : [],
          wellShared: oldR.wellShared ? { ...oldR.wellShared } : {},
          prevActions: Array.isArray(oldR.prevActions) ? JSON.parse(JSON.stringify(oldR.prevActions)) : [],
          nextActions: Array.isArray(oldR.nextActions) ? JSON.parse(JSON.stringify(oldR.nextActions)) : [],
          councilComments: Array.isArray(oldR.councilComments) ? JSON.parse(JSON.stringify(oldR.councilComments)) : [],
          budget: oldR.budget ? JSON.parse(JSON.stringify(oldR.budget)) : null,
          submitted: !!oldR.submitted,
          submittedDate: oldR.submittedDate || ''
        });
      }
    });
    state.reports = {};
  }
  const affectedUnits = new Set();
  const touchedReportKeys = new Map();
  const touchedMonths = new Set();
  const stampDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const stampLabel = `${stampPrefix} (${stampDate})`;

  seriesList.forEach(item => {
    const r = getSingleMonthReport(item.unitCode, item.month);
    alignReportToYears(r);
    const targetGrp = item.isBudget ? r.budget : r;
    if (!targetGrp[item.metricGroup]) targetGrp[item.metricGroup] = {};
    const cur = Array.isArray(targetGrp[item.metricGroup][item.metricKey]) ? [...targetGrp[item.metricGroup][item.metricKey]] : YEARS.map(() => null);
    const presentSet = Array.isArray(item.presentIndices) && item.presentIndices.length > 0 ? new Set(item.presentIndices) : null;
    item.values.forEach((v, vi) => {
      if ((presentSet && presentSet.has(vi)) || (v !== null && v !== undefined)) {
        cur[vi] = v === undefined ? null : v;
      }
    });
    targetGrp[item.metricGroup][item.metricKey] = cur;
    r.userEdited = true;
    affectedUnits.add(item.unitCode);
    touchedMonths.add(item.month);
    touchedReportKeys.set(item.unitCode + '|' + item.month, { unitCode: item.unitCode, month: item.month });
  });

  // Restore qualitative, budget & action plan fields cleanly after spreadsheet numbers rebuild
  savedQualitativeByKey.forEach((qual, k) => {
    const parts = k.split('|');
    if (parts.length !== 2) return;
    const [uCode, mKey] = parts;
    const targetRep = state.reports[k] || getSingleMonthReport(uCode, mKey);
    targetRep.well = qual.well;
    targetRep.wrong = qual.wrong;
    targetRep.wellShared = qual.wellShared;
    targetRep.prevActions = qual.prevActions;
    targetRep.nextActions = qual.nextActions;
    targetRep.councilComments = qual.councilComments;
    if (qual.budget && !seriesList.some(s => s.isBudget && s.unitCode === uCode && s.month === mKey)) {
      targetRep.budget = JSON.parse(JSON.stringify(qual.budget));
    }
    targetRep.userEdited = true;
    if (!touchedReportKeys.has(k)) {
      if (qual.submitted) targetRep.submitted = true;
      if (qual.submittedDate) targetRep.submittedDate = qual.submittedDate;
    }
    state.reports[k] = targetRep;
  });

  let nonBlankCount = 0;
  touchedReportKeys.forEach(({ unitCode, month }) => {
    const k = unitCode + '|' + month;
    const r = getSingleMonthReport(unitCode, month);
    const yi = getB6YMonthTargetIdx(month);
    recalculateReportRealisations(r);
    const hasAtYi = hasAnyMetricAtIdx(r, yi);
    const hasQual = savedQualitativeByKey.has(k);
    const hasAnyYear = YEARS.some((_, idx) => hasAnyMetricAtIdx(r, idx) || hasAnyBudgetAtIdx(r, idx)) || hasQual;
    r.submitted = hasAtYi || !!(hasQual && savedQualitativeByKey.get(k).submitted);
    r.submittedDate = hasAtYi ? stampLabel : ((hasQual && savedQualitativeByKey.get(k).submittedDate) || 'Pending Entry');
    r.status = hasAtYi ? computeStatusAtFyIdx(r, yi) : (r.status || 'Pending');
    if (!hasAnyYear) {
      delete state.reports[k];
    } else {
      nonBlankCount++;
    }
    syncCalendarMonthReport(unitCode, month, stampLabel);
    if (typeof syncDiscussionMetricsFromReport === 'function') syncDiscussionMetricsFromReport(unitCode, month);
  });

  const beforeSnap = opts.replaceAllReports ? fullReportsBefore : partialReportsBefore;
  const stripVolatileReportMeta = (r) => {
    if (!r || typeof r !== 'object') return null;
    return { vol: r.vol || {}, fin: r.fin || {}, budget: r.budget || {} };
  };
  const hasActualDbChange = (() => {
    const keysToCheck = opts.replaceAllReports
      ? Array.from(new Set([...Object.keys(beforeSnap || {}), ...Object.keys(state.reports || {})]))
      : Array.from(touchedReportKeys.keys());
    return keysToCheck.some(k => {
      const prevR = beforeSnap ? beforeSnap[k] : null;
      const nextR = state.reports ? state.reports[k] : null;
      return JSON.stringify(stripVolatileReportMeta(prevR)) !== JSON.stringify(stripVolatileReportMeta(nextR));
    });
  })();

  saveState(true);
  const updatedCount = seriesList.filter(item => item.values.some(v => v !== null && v !== undefined)).length;
  if (!opts.silent && hasActualDbChange) {
    logAuditEvent({
      action: (stampPrefix.includes('Live Sync') || stampPrefix.includes('Live URL')) ? 'LIVE_SHEET_AUTO_SYNCED' : 'BACKEND_6Y_DATA_UPLOADED',
      category: 'DATA_REPORT',
      details: `${stampPrefix}: synced ${updatedCount} non-blank series across ${affectedUnits.size} unit(s) (${Array.from(touchedMonths).join(', ')})${opts.replaceAllReports ? ' [Exact Mirror]' : ''}.`,
      target: Array.from(affectedUnits).join(', '),
      severity: 'WARNING',
      diff: `Series Updated: ${updatedCount} | Months: ${Array.from(touchedMonths).join(', ')} | Mirror: ${!!opts.replaceAllReports}`,
      undoData: opts.replaceAllReports
        ? { type: 'reports_multi_restore', prevReportsMap: fullReportsBefore, replaceAll: true }
        : { type: 'reports_multi_restore', prevReportsMap: partialReportsBefore }
    });
  }

  if (opts.clearPreview !== false) clear6YearPreview();
  if (touchedMonths.size === 1) {
    const uploadedMonth = Array.from(touchedMonths)[0];
    syncB6YMonthSelectors(uploadedMonth);
    if (uploadedMonth !== state.month) changeMonth(uploadedMonth);
  }
  renderBackend6YearGrid();
  updateB6YFlagBadge();
  renderSubmissionReminderBanner();
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'entry') renderEntry();
  if (state.tab === 'discussions') renderDiscussionsSpace();
  if (!opts.quiet) {
    showToast(`${stampPrefix}: Synced ${updatedCount} metric series across ${affectedUnits.size} unit(s)!`);
  }
  return updatedCount;
}

function commit6YearUpload() {
  commitParsedSeries(pending6YearRows, 'Bulk Upload', { clearPreview: true, quiet: false });
}

// Live Spreadsheet Link & Auto-Sync State
let linkedLocalFileHandle = null;
let linkedLocalLastMod = 0;
let linkedCloudLastSig = '';
let isLiveSyncRunning = false;
let liveSheetAutoSyncTimer = null;

function isLinkedSheetLocked() {
  return !!(state.config && state.config.linkedSheetLocked);
}

function isCurrentUserSuperAdmin() {
  return isSuperAdminUser(state.currentUser);
}

function computeContentSig(data) {
  let bytes;
  if (typeof data === 'string') {
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) {
      h ^= data.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `str:${data.length}:${h >>> 0}`;
  }
  bytes = new Uint8Array(data || 0);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return `bin:${bytes.length}:${h >>> 0}`;
}

function updateLiveSyncUiStatus(statusText, isErr = false) {
  const pill = document.getElementById('b6y-live-sync-pill');
  const lockBadge = document.getElementById('b6y-lock-badge');
  const lockBtn = document.getElementById('b6y-lock-sheet-btn');
  const lbl = document.getElementById('b6y-local-file-lbl');
  const stEl = document.getElementById('b6y-live-sync-status');
  const cloudInp = document.getElementById('b6y-cloud-url');
  const saveUrlBtn = document.getElementById('b6y-save-url-btn');
  const linkFileBtn = document.getElementById('b6y-link-file-btn');
  const autoTog = document.getElementById('b6y-autosync-toggle');
  const mirrorTog = document.getElementById('b6y-live-mirror-toggle');

  const hasLocal = !!linkedLocalFileHandle;
  const hasUrl = !!(state.config && state.config.linkedSheetUrl);
  const locked = isLinkedSheetLocked();
  const isSuperAdmin = isCurrentUserSuperAdmin();

  if (lbl) lbl.textContent = hasLocal ? linkedLocalFileHandle.name : 'No file linked';
  if (pill) {
    if (isErr) {
      pill.textContent = 'Sync Warning';
      pill.className = 'text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800';
    } else if (hasLocal || hasUrl) {
      pill.textContent = (state.config && state.config.linkedSheetAutoSync) ? 'Live Auto-Sync On' : 'Linked';
      pill.className = 'text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
    } else {
      pill.textContent = 'Not Linked';
      pill.className = 'text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600';
    }
  }

  if (lockBadge) {
    lockBadge.classList.toggle('hidden', !locked);
    lockBadge.classList.toggle('inline-flex', locked);
    if (locked && state.config && state.config.linkedSheetLockedBy) {
      lockBadge.title = `Locked by ${state.config.linkedSheetLockedBy} (${state.config.linkedSheetLockedAt || ''})`;
    }
  }

  if (lockBtn) {
    lockBtn.classList.toggle('hidden', !isSuperAdmin);
    lockBtn.classList.toggle('inline-flex', isSuperAdmin);
    if (locked) {
      lockBtn.className = 'inline-flex items-center gap-1.5 border border-amber-500 bg-amber-600 hover:bg-amber-700 text-white rounded-xl px-3 py-1.5 text-xs font-extrabold transition shadow-xs';
      lockBtn.innerHTML = '<i class="fa-solid fa-lock"></i><span>Unlock Sheet Link</span>';
    } else {
      lockBtn.className = 'inline-flex items-center gap-1.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl px-3 py-1.5 text-xs font-extrabold transition';
      lockBtn.innerHTML = '<i class="fa-solid fa-lock-open"></i><span>Lock Sheet Link</span>';
    }
  }

  if (cloudInp) {
    if (state.config && document.activeElement !== cloudInp) {
      cloudInp.value = state.config.linkedSheetUrl || '';
    }
    cloudInp.readOnly = locked;
  }
  if (saveUrlBtn) saveUrlBtn.disabled = locked;
  if (linkFileBtn) linkFileBtn.disabled = locked;
  if (autoTog) {
    if (state.config) autoTog.checked = !!state.config.linkedSheetAutoSync;
    autoTog.disabled = locked;
    autoTog.parentElement?.classList.toggle('opacity-60', locked);
    autoTog.parentElement?.classList.toggle('cursor-not-allowed', locked);
  }
  if (mirrorTog) {
    if (state.config) mirrorTog.checked = state.config.linkedSheetMirror !== false;
    mirrorTog.disabled = locked;
    mirrorTog.parentElement?.classList.toggle('opacity-60', locked);
    mirrorTog.parentElement?.classList.toggle('cursor-not-allowed', locked);
  }

  if (stEl) {
    const lockNote = locked
      ? `Locked by ${state.config.linkedSheetLockedBy || 'Super Admin'} — link & toggles protected against edits.`
      : '';
    const lastTs = state.config && state.config.linkedSheetLastSyncAt ? `Last Sync: ${state.config.linkedSheetLastSyncAt}` : '';
    const msg = statusText || [lastTs, lockNote].filter(Boolean).join(' • ') || 'Tip: Link a local / OneDrive Excel workbook or Google Sheet URL to sync updates without re-uploading.';
    stEl.textContent = msg;
    stEl.className = `text-[11px] font-semibold mt-3 ${isErr ? 'text-rose-700' : (locked ? 'text-amber-800' : 'text-slate-600')}`;
  }
}

function toggleLinkedSheetLock() {
  if (!isCurrentUserSuperAdmin()) {
    showToast('Only Super Admin can lock or unlock the linked spreadsheet.');
    return;
  }
  if (!state.config) state.config = {};
  const currentlyLocked = !!state.config.linkedSheetLocked;
  if (currentlyLocked) {
    if (!confirm('Unlock the linked spreadsheet? This allows editing or replacing the sheet URL and sync toggles.')) return;
    state.config.linkedSheetLocked = false;
    logAuditEvent({
      action: 'LINKED_SHEET_UNLOCKED',
      category: 'DATA_REPORT',
      details: 'Super Admin unlocked the Live Spreadsheet Link controls.',
      target: state.config.linkedSheetUrl || 'Live Spreadsheet Link',
      severity: 'WARNING'
    });
  } else {
    state.config.linkedSheetLocked = true;
    state.config.linkedSheetLockedBy = 'Super Admin';
    state.config.linkedSheetLockedAt = formatRealtimeDateTime(new Date());
    logAuditEvent({
      action: 'LINKED_SHEET_LOCKED',
      category: 'DATA_REPORT',
      details: 'Super Admin locked the Live Spreadsheet URL and sync settings against accidental changes.',
      target: state.config.linkedSheetUrl || 'Live Spreadsheet Link',
      severity: 'INFO'
    });
  }
  saveState();
  updateLiveSyncUiStatus();
  showToast(state.config.linkedSheetLocked ? 'Linked spreadsheet controls locked by Super Admin.' : 'Linked spreadsheet controls unlocked.');
}

function toSyncableSheetUrl(rawUrl) {
  const u = String(rawUrl || '').trim();
  if (!u) return '';
  const pubMatch = u.match(/docs\.google\.com\/spreadsheets\/d\/e\/([a-zA-Z0-9_-]+)/i);
  if (pubMatch) {
    const gidMatch = u.match(/[#&?]gid=(\d+)/i);
    const gidParam = gidMatch ? `&gid=${gidMatch[1]}&single=true` : '';
    return `https://docs.google.com/spreadsheets/d/e/${pubMatch[1]}/pub?output=csv${gidParam}`;
  }
  const gMatch = u.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i);
  if (gMatch) {
    const gidMatch = u.match(/[#&?]gid=(\d+)/i);
    // When targeting a specific non-first tab (gid > 0), fetch that single CSV tab; otherwise fetch full multi-tab .xlsx workbook
    if (gidMatch && gidMatch[1] !== '0') {
      return `https://docs.google.com/spreadsheets/d/${gMatch[1]}/export?format=csv&gid=${gidMatch[1]}`;
    }
    return `https://docs.google.com/spreadsheets/d/${gMatch[1]}/export?format=xlsx`;
    return `https://docs.google.com/spreadsheets/d/${gMatch[1]}/export?format=csv${gidMatch ? `&gid=${gidMatch[1]}` : ''}`;
  }
  return u;
}

function toggleLiveSheetMirrorMode(enabled) {
  if (isLinkedSheetLocked()) {
    const tog = document.getElementById('b6y-live-mirror-toggle');
    if (tog && state.config) tog.checked = state.config.linkedSheetMirror !== false;
    showToast('Linked sheet is locked by Super Admin. Unlock first to change Exact Mirror.');
    return;
  }
  if (!state.config) state.config = {};
  const hasLinkedSource = !!(linkedLocalFileHandle || state.config.linkedSheetUrl);
  if (hasLinkedSource && !confirm(enabled
    ? 'Enable Exact Mirror mode? Future syncs will clear cached values not present in the linked spreadsheet.'
    : 'Disable Exact Mirror mode? Future syncs will keep existing cached values and merge sheet updates.')) {
    const tog = document.getElementById('b6y-live-mirror-toggle');
    if (tog) tog.checked = state.config.linkedSheetMirror !== false;
    return;
  }
  state.config.linkedSheetMirror = !!enabled;
  linkedCloudLastSig = '';
  saveState();
  updateLiveSyncUiStatus(enabled
    ? 'Exact Mirror enabled — next sync will replace stale/unlisted cache so only sheet data displays.'
    : 'Exact Mirror disabled — sync will merge sheet cells with existing browser cache.');
}

async function linkLocalSpreadsheetFile() {
  if (!canUserAccessAudit(state.currentUser)) return;
  if (isLinkedSheetLocked()) {
    showToast('Linked sheet is locked by Super Admin. Unlock first to link a different file.');
    return;
  }
  if (linkedLocalFileHandle && !confirm(`Replace currently linked file "${linkedLocalFileHandle.name}" with a different Excel/CSV file?`)) {
    return;
  }
  if (typeof window.showOpenFilePicker !== 'function') {
    updateLiveSyncUiStatus('Direct file linking requires Edge / Chrome on localhost or HTTPS. Use Google Sheet URL or Drag & Drop.', true);
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{
        description: 'Excel & CSV Spreadsheets',
        accept: {
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
          'application/vnd.ms-excel': ['.xls'],
          'text/csv': ['.csv']
        }
      }]
    });
    linkedLocalFileHandle = handle;
    linkedLocalLastMod = 0;
    await syncLinkedSpreadsheetNow(true, false);
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      updateLiveSyncUiStatus('Could not link file: ' + err.message, true);
    }
  }
}

async function saveAndSyncCloudSheetUrl() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const cloudInp = document.getElementById('b6y-cloud-url');
  const prevUrl = (state.config && state.config.linkedSheetUrl) || '';
  if (isLinkedSheetLocked()) {
    if (cloudInp) cloudInp.value = prevUrl;
    showToast('Linked sheet URL is locked by Super Admin. Unlock first to change or remove it.');
    return;
  }
  const raw = (cloudInp?.value || '').trim();
  if (prevUrl && !raw) {
    if (!confirm('Remove the currently linked Google Sheet URL?')) {
      if (cloudInp) cloudInp.value = prevUrl;
      return;
    }
  } else if (prevUrl && raw && prevUrl !== raw) {
    if (!confirm('Replace the existing linked Google Sheet URL with this new link?')) {
      if (cloudInp) cloudInp.value = prevUrl;
      return;
    }
  }
  if (!state.config) state.config = {};
  state.config.linkedSheetUrl = raw;
  linkedCloudLastSig = '';
  state.config.linkedCloudLastSig = '';
  saveState(true);
  if (!raw) {
    updateLiveSyncUiStatus('Cloud URL cleared.');
    return;
  }
  await syncLinkedSpreadsheetNow(true, false);
}

async function syncLinkedSpreadsheetNow(isManual = true, onlyIfModified = false) {
  if (!canUserAccessAudit(state.currentUser)) return;
  if (isLiveSyncRunning) return;
  isLiveSyncRunning = true;
  let syncedAny = 0;
  let checkedCloudWithoutChange = false;
  const collected = [];
  let syncSourceLabel = 'Live Sync';
  const useExactMirror = !(state.config && state.config.linkedSheetMirror === false);
  try {
    if (linkedLocalFileHandle) {
      const file = await linkedLocalFileHandle.getFile();
      if (/\.xlsx?$/i.test(file.name)) await ensureVendorLib('xlsx');
      if (!onlyIfModified || file.lastModified !== linkedLocalLastMod) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
          const buf = await file.arrayBuffer();
          const res = parseWorkbookBuffer(buf, file.name, { returnMergedOnly: true, quiet: !isManual });
          collected.push(...res);
          syncSourceLabel = 'Live Excel Sync';
        } else {
          const txt = await file.text();
          const res = parseAnyBulkData(txt, file.name, true, { returnMergedOnly: true, quiet: !isManual });
          collected.push(...res);
          syncSourceLabel = 'Live CSV Sync';
        }
        linkedLocalLastMod = file.lastModified;
      }
    }

    const rawUrl = state.config && state.config.linkedSheetUrl;
    if (rawUrl && (!onlyIfModified || !linkedLocalFileHandle)) {
      await ensureVendorLib('xlsx');
      const fetchUrl = toSyncableSheetUrl(rawUrl);
      let resp;
      if (isHttpServerRuntime()) {
        resp = await fetch('/api/fetch-sheet?url=' + encodeURIComponent(fetchUrl), { cache: 'no-store' });
        if (resp.status === 404) {
          resp = await fetch(fetchUrl, { cache: 'no-store' });
        }
      } else {
        resp = await fetch(fetchUrl, { cache: 'no-store' });
      }
      if (!resp.ok) {
        let errDetail = `HTTP ${resp.status} while fetching spreadsheet`;
        try {
          const j = await resp.clone().json();
          if (j && j.error) errDetail = j.error;
        } catch (e) {}
        throw new Error(errDetail);
      }
      const cType = (resp.headers.get('content-type') || '').toLowerCase();
      if (/spreadsheetml|ms-excel|octet-stream/i.test(cType) || /\.xlsx?($|\?)/i.test(fetchUrl)) {
        const buf = await resp.arrayBuffer();
      const sig = computeContentSig(buf);
      const prevSig = (state.config && state.config.linkedCloudLastSig) || linkedCloudLastSig;
      if (onlyIfModified && prevSig && sig === prevSig) {
        checkedCloudWithoutChange = true;
      } else {
        const res = parseWorkbookBuffer(buf, 'Linked Cloud Workbook', { returnMergedOnly: true, quiet: !isManual });
        collected.push(...res);
        syncSourceLabel = 'Live URL Sync';
        linkedCloudLastSig = sig;
        if (state.config) state.config.linkedCloudLastSig = sig;
      }
    } else {
      const txt = await resp.text();
      if (/<!doctype html|<html/i.test(txt.slice(0, 200))) {
        throw new Error('Sheet URL returned an HTML login page. Share the Google Sheet as "Anyone with link can view" or Publish to web (CSV).');
      }
      const sig = computeContentSig(txt);
      const prevSig = (state.config && state.config.linkedCloudLastSig) || linkedCloudLastSig;
      if (onlyIfModified && prevSig && sig === prevSig) {
        checkedCloudWithoutChange = true;
      } else {
        const res = parseAnyBulkData(txt, 'Linked Cloud Sheet', true, { returnMergedOnly: true, quiet: !isManual });
        collected.push(...res);
        syncSourceLabel = 'Live URL Sync';
        linkedCloudLastSig = sig;
        if (state.config) state.config.linkedCloudLastSig = sig;
      }
    }
    }

    if (!linkedLocalFileHandle && !rawUrl) {
      if (isManual) updateLiveSyncUiStatus('Please link a local Excel file or paste a Google Sheet CSV URL first.', true);
      return;
    }

    if (checkedCloudWithoutChange && collected.length === 0) {
      const nowStamp = formatRealtimeDateTime(new Date());
      updateLiveSyncUiStatus(`Checked linked sheet at ${nowStamp} — no changes.`);
      return;
    }

    const finalMerged = mergeParsedSeriesList(collected);
    if (finalMerged.length > 0) {
      syncedAny = commitParsedSeries(finalMerged, syncSourceLabel, {
        quiet: !isManual,
        clearPreview: true,
        replaceAllReports: useExactMirror
      });
    }

    const nowStamp = formatRealtimeDateTime(new Date());
    if (finalMerged.length > 0) {
      if (!state.config) state.config = {};
      state.config.linkedSheetLastSyncAt = nowStamp;
      saveState();
    }
    if (finalMerged.length > 0 || isManual) {
      const mirrorNote = (useExactMirror && finalMerged.length > 0) ? ' (Exact Mirror: cleared stale cache)' : '';
      updateLiveSyncUiStatus(`Synced ${syncedAny} non-blank metric series cleanly at ${nowStamp}${mirrorNote}.`);
    } else {
      updateLiveSyncUiStatus(`Checked linked sheet at ${nowStamp} — up to date.`);
    }
  } catch (err) {
    updateLiveSyncUiStatus('Sync notice: ' + err.message, true);
  } finally {
    isLiveSyncRunning = false;
  }
}

function toggleLiveSheetAutoSync(enabled, isBootInit = false) {
  if (!isBootInit && isLinkedSheetLocked()) {
    const autoTog = document.getElementById('b6y-autosync-toggle');
    if (autoTog && state.config) autoTog.checked = !!state.config.linkedSheetAutoSync;
    showToast('Linked sheet is locked by Super Admin. Unlock first to change Auto-Sync.');
    return;
  }
  if (!state.config) state.config = {};
  state.config.linkedSheetAutoSync = !!enabled;
  if (!isBootInit) saveState();
  if (liveSheetAutoSyncTimer) {
    clearInterval(liveSheetAutoSyncTimer);
    liveSheetAutoSyncTimer = null;
  }
  if (enabled) {
    syncLinkedSpreadsheetNow(!isBootInit, isBootInit);
    liveSheetAutoSyncTimer = setInterval(() => {
      if (state.currentUser && canUserAccessAudit(state.currentUser)) {
        syncLinkedSpreadsheetNow(false, true);
      }
    }, 20000);
  }
  updateLiveSyncUiStatus();
}

function autoCalcB6YRealisations(yi) {
  const readB6Y = (key) => {
    const el = document.getElementById(`b6y-cell-${key}-${yi}`);
    if (!el || String(el.value == null ? '' : el.value).trim() === '') return null;
    const n = Number(el.value);
    return isNaN(n) ? null : Math.round(n);
  };
  const opRealEl = document.getElementById(`b6y-cell-opReal-${yi}`);
  if (opRealEl) {
    const revInr = readB6Y('opRev');
    const cnt = readB6Y('op');
    opRealEl.value = (revInr != null && cnt != null && cnt > 0) ? Math.round(revInr / cnt) : '';
  }
  const ipRealEl = document.getElementById(`b6y-cell-ipReal-${yi}`);
  if (ipRealEl) {
    const revInr = readB6Y('ipRev');
    const cnt = readB6Y('ip');
    ipRealEl.value = (revInr != null && cnt != null && cnt > 0) ? Math.round(revInr / cnt) : '';
  }
  const campProdEl = document.getElementById(`b6y-cell-campProd-${yi}`);
  if (campProdEl) {
    const prod = computeCampProductivityVal(readB6Y('gov'), readB6Y('camps'));
    campProdEl.value = prod == null ? '' : prod;
  }
}

function renderBackend6YearGrid() {
  const unitCode = document.getElementById('b6y-unit')?.value || state.unitCode;
  const monthVal = document.getElementById('b6y-month')?.value || state.month;
  const isBudgetMode = getB6YActiveDataMode() === 'BUDGET';
  const targetYi = getB6YMonthTargetIdx(monthVal);
  const unlockHistory = !!document.getElementById('b6y-unlock-history')?.checked;
  const tbody = document.getElementById('b6y-grid-tbody');
  const thead = document.getElementById('b6y-grid-thead');
  if (!tbody) return;

  if (thead) {
    const lastIdx = YEARS.length - 1;
    thead.innerHTML = `<tr class="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider">
      <th class="p-2.5">${isBudgetMode ? 'Budget Target (Volume &amp; Financial)' : 'Metric (Volume &amp; Financial)'}</th>
      ${YEARS.map((fy, yi) => `<th class="p-2.5 text-right ${yi === targetYi ? 'text-orange-700 bg-orange-50' : ''}">${fy}${yi === lastIdx ? (isBudgetMode ? ' (Target)' : ' (Current)') : ''}</th>`).join('')}
    </tr>`;
  }

  const r = getSingleMonthReport(unitCode, monthVal);
  recalculateReportRealisations(r);
  const grpSrc = isBudgetMode ? (r.budget || buildEmptyKpiGroup()) : r;
  const isAlumniPool = unitCode === ALUMNI_POOL_CODE;
  const metricsToRender = isAlumniPool ? B6Y_METRICS.filter(m => m.key === 'gov') : B6Y_METRICS;
  tbody.innerHTML = metricsToRender.map(m => {
    const isFormulaRow = m.key === 'opReal' || m.key === 'ipReal' || m.key === 'campProd';
    const isDriverRow = ['op', 'opRev', 'ip', 'ipRev', 'gov', 'camps'].includes(m.key);
    const isMoneyInr = isB6YMoneyInputMetric(m.key);
    const arr = (grpSrc[m.group] && grpSrc[m.group][m.key]) || YEARS.map(() => null);
    const stepAttr = 'step="1"';
    return `
      <tr>
        <td class="p-2.5 font-extrabold ${isFormulaRow ? 'text-teal-800' : 'text-slate-900'}">${m.label}${isFormulaRow ? ' <span class="text-[9.5px] font-semibold text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded">Auto</span>' : (isMoneyInr ? ' <span class="text-[9.5px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Actual ₹</span>' : '')}${isBudgetMode ? ' <span class="text-[9.5px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">Budget</span>' : ''}</td>
        ${YEARS.map((_, yi) => {
          const isHistLocked = yi !== targetYi && !unlockHistory;
          const isReadOnly = isFormulaRow || isHistLocked;
          const cellCls = isFormulaRow
            ? 'bg-teal-50/70 border-teal-200 text-teal-900 cursor-not-allowed'
            : (yi === targetYi
              ? 'bg-orange-50 border-orange-400 text-orange-900 focus:ring-2 focus:ring-orange-300'
              : (isHistLocked ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed' : 'bg-white border-slate-300 text-slate-800'));
          const cellVal = (arr[yi] === null || arr[yi] === undefined) ? '' : (isMoneyInr ? Math.round(Number(arr[yi]) * 100000) : Math.round(Number(arr[yi])));
          const roTitle = isFormulaRow
            ? (m.key === 'campProd' ? 'Auto-calculated from Non-Paying Surgeries (GoV) ÷ Camps' : 'Auto-calculated from Revenue (₹) ÷ Count')
            : `Locked in Normal Monthly Mode — tick Unlock Past ${YEARS.length - 1} Years to edit history`;
          return `
            <td class="p-1.5">
              <input type="number" ${stepAttr} id="b6y-cell-${m.key}-${yi}" value="${cellVal}" placeholder="—" ${isDriverRow ? `oninput="autoCalcB6YRealisations(${yi})" onblur="snapWholeNumberInput(this, () => autoCalcB6YRealisations(${yi}))"` : `onblur="snapWholeNumberInput(this)"`} ${isReadOnly ? `readonly tabindex="-1" title="${roTitle}"` : ''} class="w-full text-right border rounded-lg px-2 py-1.5 text-xs font-bold ${cellCls}">
            </td>
          `;
        }).join('')}
      </tr>
    `;
  }).join('');
  if (isAlumniPool) {
    tbody.innerHTML += `<tr><td colspan="${YEARS.length + 1}" class="p-3 text-[11px] font-semibold text-teal-800 bg-teal-50/70 border-t border-teal-200"><i class="fa-solid fa-circle-info mr-1.5 text-teal-600"></i>Alumni Surgeries belong to the <strong>All Hospitals</strong> consolidated view only and are excluded from individual units and Camp Productivity (Prod/Camp).</td></tr>`;
  }
}

function saveBackend6YearGrid() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const unitCode = document.getElementById('b6y-unit')?.value || state.unitCode;
  const monthVal = document.getElementById('b6y-month')?.value || state.month;
  const isBudgetMode = getB6YActiveDataMode() === 'BUDGET';
  const targetYi = getB6YMonthTargetIdx(monthVal);
  const prevYi = Math.max(0, targetYi - 1);
  const b6yRk = `${unitCode}|${monthVal}`;
  const prevRepMap = captureReportsSnapshotMap([b6yRk]);
  const r = getSingleMonthReport(unitCode, monthVal);
  alignReportToYears(r);
  const targetGrp = isBudgetMode ? r.budget : r;

  B6Y_METRICS.forEach(m => {
    const isMoneyInr = isB6YMoneyInputMetric(m.key);
    const vals = YEARS.map((_, yi) => {
      const el = document.getElementById(`b6y-cell-${m.key}-${yi}`);
      if (!el) return (targetGrp[m.group][m.key] ? targetGrp[m.group][m.key][yi] : null);
      const raw = String(el.value || '').trim();
      if (raw === '') return null;
      const num = Number(raw);
      if (isNaN(num)) return null;
      const whole = Math.round(num);
      return isMoneyInr ? (whole / 100000) : whole;
    });
    targetGrp[m.group][m.key] = vals;
  });
  recalculateReportRealisations(r);

  if (!isBudgetMode) {
    const hasCurrentActuals = B6Y_METRICS.some(m => r[m.group][m.key][targetYi] !== null);
    r.userEdited = true;
    if (hasCurrentActuals) {
      r.submitted = true;
      r.submittedDate = 'Backend Corrected (' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ')';
    }
    r.status = hasCurrentActuals ? computeStatusAtFyIdx(r, targetYi, 'BOTH') : 'Pending Entry';
  } else {
    r.userEdited = true;
  }

  syncCalendarMonthReport(unitCode, monthVal, r.submittedDate);
  if (typeof syncDiscussionMetricsFromReport === 'function') syncDiscussionMetricsFromReport(unitCode, monthVal);
  saveState();
  logAuditEvent({
    action: isBudgetMode ? 'BACKEND_6Y_BUDGET_UPDATED' : 'BACKEND_6Y_UNIT_UPDATED',
    category: 'DATA_REPORT',
    details: `Updated ${isBudgetMode ? 'Budget targets' : 'data'} for ${unitCode} (${monthVal}) via Direct Backend Editor.`,
    target: `${unitCode} (${monthVal})`,
    severity: 'WARNING',
    diff: `${isBudgetMode ? '[BUDGET] ' : ''}OP: ${targetGrp.vol.op.map(v => v == null ? '—' : v).join(' -> ')} | IP: ${targetGrp.vol.ip.map(v => v == null ? '—' : v).join(' -> ')}`,
    undoData: { type: 'reports_multi_restore', prevReportsMap: prevRepMap }
  });

  renderSubmissionReminderBanner();
  updateB6YFlagBadge();
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'discussions') renderDiscussionsSpace();
  showToast(`Saved data for ${unitCode} (${monthVal}) across all dashboards & PPTX!`);
}

// ==================== 15. REAL-TIME CLOCK, 7-SLIDE PREVIEW & LANDSCAPE PRINT ====================
function formatRealtimeDateTime(dt) {
  const d = dt || new Date();
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dayStr = String(d.getDate()).padStart(2, '0');
  const yr = d.getFullYear();
  let hrs = d.getHours();
  const ampm = hrs >= 12 ? 'PM' : 'AM';
  hrs = hrs % 12 || 12;
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  return `${days[d.getDay()]}, ${dayStr} ${months[d.getMonth()]} ${yr} • ${String(hrs).padStart(2,'0')}:${mins}:${secs} ${ampm}`;
}

function getRealtimeMonthInfo(dt) {
  const d = dt || new Date();
  const shortMonths = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const fullMonths = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const m = d.getMonth();
  const yr = d.getFullYear();
  const fyStart = m >= 3 ? yr : yr - 1;
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0');
  const fyLabel = `FY${String(fyStart % 100).padStart(2, '0')}-${fyEndShort}`;
  return {
    value: `${shortMonths[m]} ${yr}`,
    label: `${fullMonths[m]} ${yr} (${fyLabel})`
  };
}

function getDueReviewMonthKey(dt) {
  const d = dt || new Date();
  const shortMonths = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const m = d.getMonth();
  const yr = d.getFullYear();
  const daysInMonth = new Date(yr, m + 1, 0).getDate();
  const triggerDay = Math.min(30, daysInMonth);
  if (d.getDate() >= triggerDay) {
    return `${shortMonths[m]} ${yr}`;
  }
  const prevD = new Date(yr, m - 1, 1);
  return `${shortMonths[prevD.getMonth()]} ${prevD.getFullYear()}`;
}

function ensureRealtimeMonthOption() {
  if (!state.config) return;
  if (!Array.isArray(state.config.months)) state.config.months = [];
  const now = new Date();
  // Walk chronologically from Oct 2026 up to current real-time month so closed & active months auto-register
  const cursor = new Date(2026, 9, 1);
  const endMarker = new Date(now.getFullYear(), now.getMonth(), 1);
  const autoMonths = [];
  while (cursor <= endMarker) {
    autoMonths.push(getRealtimeMonthInfo(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  // Insert oldest->newest via unshift so newest real-time month stays at the top without duplicates
  autoMonths.forEach(item => {
    if (!state.config.months.some(x => x.value === item.value)) {
      state.config.months.unshift(item);
    }
  });
}

function jumpToDueMonthEntry(monthVal, targetTab) {
  if (!state.currentUser) return;
  const fy = typeof getFYFromMonth === 'function' ? getFYFromMonth(monthVal, '') : 'FY26-27';
  const fyEl = document.getElementById('fy-select');
  const ptEl = document.getElementById('period-type-select');
  if (fyEl && [...fyEl.options].some(o => o.value === fy)) fyEl.value = fy;
  if (ptEl) ptEl.value = 'MONTHLY';
  const mEl = document.getElementById('month-select');
  if (mEl) mEl.innerHTML = getSubPeriodOptionsHTML('MONTHLY', fy);
  changeMonth(monthVal);
  if (state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, state.unitCode)) {
    const vis = getVisibleUnitsForUser(state.currentUser);
    if (vis[0]) state.unitCode = vis[0].code;
  }
  switchTab(targetTab || 'entry');
}

function renderSubmissionReminderBanner() {
  const banner = document.getElementById('submission-reminder-banner');
  if (!banner) return;
  if (!state.currentUser) {
    banner.classList.add('hidden');
    return;
  }
  const now = new Date();
  const dueMonth = getDueReviewMonthKey(now);
  const isClosedDay = now.getDate() >= Math.min(30, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  const dueShort = dueMonth.split(' ')[0];
  const triggerText = isClosedDay
    ? `Month-end trigger active (30th ${dueShort}+)`
    : `${dueMonth} closed on month-end`;

  const user = state.currentUser;
  if (user.role === 'unit_head') {
    const unitObj = state.units.find(u => u.code === user.unit) || state.units[0];
    const r = getSingleMonthReport(unitObj.code, dueMonth);
    if (r.submitted) {
      banner.classList.add('hidden');
      return;
    }
    banner.className = 'rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs no-print';
    banner.innerHTML = `
      <div class="flex items-start sm:items-center gap-3">
        <span class="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center shrink-0"><i class="fa-solid fa-bell"></i></span>
        <div>
          <div class="text-xs font-extrabold text-amber-950">Pending Monthly Submission Reminder &bull; ${escSlideHtml(dueMonth)}</div>
          <div class="text-[11px] text-amber-800 font-medium">${escSlideHtml(triggerText)}: Actuals for <strong>${escSlideHtml(unitObj.name)}</strong> are blank and awaiting your Monthly Data Entry.</div>
        </div>
      </div>
      <button type="button" onclick="jumpToDueMonthEntry('${escSlideHtml(dueMonth)}','entry')" class="bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl transition shadow-2xs shrink-0">Enter ${escSlideHtml(dueMonth)} Data</button>
    `;
    banner.classList.remove('hidden');
    return;
  }

  const activeRemUnits = getActiveUnits();
  const pendingUnits = activeRemUnits.filter(u => !getSingleMonthReport(u.code, dueMonth).submitted);
  if (pendingUnits.length === 0) {
    banner.classList.add('hidden');
    return;
  }
  const sampleNames = pendingUnits.slice(0, 4).map(u => u.code).join(', ') + (pendingUnits.length > 4 ? ` +${pendingUnits.length - 4} more` : '');
  const canBackend = canUserAccessAudit(user);
  const canEdit = canUserEditEntry(user);
  banner.className = 'rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs no-print';
  banner.innerHTML = `
    <div class="flex items-start sm:items-center gap-3">
      <span class="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center shrink-0"><i class="fa-solid fa-bell"></i></span>
      <div>
        <div class="text-xs font-extrabold text-amber-950">Month-End Closing Reminder &bull; ${escSlideHtml(dueMonth)} (${pendingUnits.length}/${activeRemUnits.length} Units Pending Entry)</div>
        <div class="text-[11px] text-amber-800 font-medium">${escSlideHtml(triggerText)}: No fake values are auto-filled. Pending actuals entry from Unit Heads / Admin (${escSlideHtml(sampleNames)}).</div>
      </div>
    </div>
    <div class="flex items-center gap-2 shrink-0">
      ${canEdit ? `<button type="button" onclick="jumpToDueMonthEntry('${escSlideHtml(dueMonth)}','entry')" class="bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl transition">Monthly Entry</button>` : ''}
      ${canBackend ? `<button type="button" onclick="jumpToDueMonthEntry('${escSlideHtml(dueMonth)}','backend6y')" class="bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl transition">Backend Upload</button>` : ''}
    </div>
  `;
  banner.classList.remove('hidden');
}

const DATA_FLAG_METRIC_LABELS = {
  op: 'Paying OP (OPD)',
  newOp: 'New OP',
  ip: 'Paying IP Surgeries',
  gov: 'Non-Paying Surgeries (GoV)',
  camps: 'Camps',
  campProd: 'Camp Productivity (Surg/Camp)',
  opRev: 'OP Revenue',
  opReal: 'OP Realisation (₹)',
  ipRev: 'IP Revenue',
  ipReal: 'IP Realisation (₹)',
  pharm: 'Pharmacy Contrib',
  opt: 'Optical Contrib',
  dbcs: 'DBCS Collection',
  GENERAL: 'General / Qualitative Remarks'
};

let flagModalAllowAll = false;
function openDataFlagModal(defaultMetric, fromDiscussion) {
  if (!state.currentUser) return;
  if (!fromDiscussion && !canUserFlagData(state.currentUser)) {
    showToast('Only EC Members, Leadership, Founders & Admins can flag data for backend correction.');
    return;
  }
  flagModalAllowAll = !!fromDiscussion;
  const discUnit = (state.tab === 'discussions') ? document.getElementById('disc-unit-filter')?.value : null;
  const resolvedCode = (state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, state.unitCode))
    ? ((getVisibleUnitsForUser(state.currentUser)[0] || {}).code || state.currentUser.unit)
    : ((discUnit && discUnit !== 'ALL' && canUserAccessUnitCode(state.currentUser, discUnit)) ? discUnit : state.unitCode);
  const u = state.units.find(x => x.code === resolvedCode) || state.units[0];
  const targetMonth = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const ctxLbl = document.getElementById('dflag-context-lbl');
  if (ctxLbl) {
    ctxLbl.textContent = `Unit: ${u.name} • Period: ${targetMonth} — Visible in Data Discussions & Super Admin Backend.`;
  }
  const sel = document.getElementById('dflag-metric');
  if (sel && defaultMetric && [...sel.options].some(o => o.value === defaultMetric)) {
    sel.value = defaultMetric;
  }
  const sug = document.getElementById('dflag-suggested');
  const com = document.getElementById('dflag-comment');
  if (sug) sug.value = '';
  if (com) com.value = '';
  openModal('data-flag-modal');
}

function submitDataCorrectionFlag() {
  if (!state.currentUser || (!flagModalAllowAll && !canUserFlagData(state.currentUser))) return;
  const metricKey = document.getElementById('dflag-metric')?.value || 'GENERAL';
  const suggestedVal = (document.getElementById('dflag-suggested')?.value || '').trim();
  const comment = (document.getElementById('dflag-comment')?.value || '').trim();
  if (!comment) {
    alert('Please explain why the reported value appears misleading or needs correction.');
    return;
  }

  const discUnit = (state.tab === 'discussions') ? document.getElementById('disc-unit-filter')?.value : null;
  const resolvedCode = (state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, state.unitCode))
    ? ((getVisibleUnitsForUser(state.currentUser)[0] || {}).code || state.currentUser.unit)
    : ((discUnit && discUnit !== 'ALL' && canUserAccessUnitCode(state.currentUser, discUnit)) ? discUnit : state.unitCode);
  const u = state.units.find(x => x.code === resolvedCode) || state.units[0];
  const targetMonth = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const r = getSingleMonthReport(u.code, targetMonth);
  const yi = getB6YMonthTargetIdx(targetMonth);
  let currentValStr = 'Qualitative / Overall';
  if (metricKey !== 'GENERAL') {
    const grp = ['op','newOp','ip','gov','camps','campProd'].includes(metricKey) ? 'vol' : 'fin';
    const rawV = r[grp] && r[grp][metricKey] ? r[grp][metricKey][yi] : null;
    if (rawV === null || rawV === undefined) {
      currentValStr = 'Pending / Blank';
    } else if (KPI_MONEY_INPUT_KEYS.includes(metricKey)) {
      currentValStr = formatMoneyValue(rawV, true);
    } else if (metricKey === 'opReal' || metricKey === 'ipReal') {
      currentValStr = '₹' + Number(rawV).toLocaleString('en-IN');
    } else if (metricKey === 'campProd') {
      currentValStr = Math.round(Number(rawV)).toLocaleString('en-IN') + ' /camp';
    } else {
      currentValStr = String(rawV);
    }
  }

  if (!Array.isArray(state.dataCorrectionRequests)) state.dataCorrectionRequests = [];
  const flagObj = {
    id: 'FLG-' + Date.now().toString().slice(-5),
    unitCode: u.code,
    unitName: u.name,
    month: targetMonth,
    metricKey,
    metricLabel: DATA_FLAG_METRIC_LABELS[metricKey] || metricKey,
    currentVal: currentValStr,
    suggestedVal,
    comment,
    flaggedBy: `${state.currentUser.fname} ${state.currentUser.lname}`.trim(),
    flaggedByEmail: state.currentUser.email,
    flaggedRoleCode: state.currentUser.role,
    flaggedRole: roleDisplayNames[state.currentUser.role] || state.currentUser.role,
    createdAt: formatRealtimeDateTime(new Date()),
    status: 'Open',
    resolvedBy: '',
    resolvedAt: '',
    resolutionNote: '',
    comments: []
  };
  state.dataCorrectionRequests.unshift(flagObj);
  saveState(true);

  logAuditEvent({
    action: 'EC_DATA_FLAG_SUBMITTED',
    category: 'DATA_REPORT',
    details: `${flagObj.flaggedBy} (${flagObj.flaggedRole}) flagged ${u.name} (${targetMonth}) • ${flagObj.metricLabel}: ${comment}`,
    target: `${u.code} (${targetMonth})`,
    severity: 'WARNING',
    diff: `Current: ${currentValStr}${suggestedVal ? ' | Suggested: ' + suggestedVal : ''}`,
    undoData: { type: 'discussion_remove_created', flagId: flagObj.id }
  });

  closeModal('data-flag-modal');
  updateB6YFlagBadge();
  if (state.tab === 'review') renderReviewFlagsBanner(u.code, state.month);
  if (state.tab === 'discussions') renderDiscussionsSpace();
  dispatchOpExSmtpNotification('DATA_FLAG_RAISED', {
    unitCode: u.code,
    unitName: u.name,
    month: targetMonth,
    metricLabel: flagObj.metricLabel,
    currentVal: currentValStr,
    suggestedVal,
    message: comment,
    actorName: flagObj.flaggedBy,
  });
  showToast('Added to Data Discussions & notifications!');
}

function normalizeTicketStatus(st) {
  if (st === 'Resolved' || st === 'Closed') return 'Closed';
  if (st === 'Pending' || st === 'Not Okay') return 'Pending';
  if (st === 'Marked for Review' || st === 'Submitted for Review') return 'Marked for Review';
  return 'Open';
}

function isPendingFlagStatus(st) {
  return normalizeTicketStatus(st) === 'Pending';
}

function isReviewFlagStatus(st) {
  return normalizeTicketStatus(st) === 'Marked for Review';
}

function isClosedFlagStatus(st) {
  return normalizeTicketStatus(st) === 'Closed';
}

function isActionableFlagStatus(st) {
  return !isClosedFlagStatus(st);
}

function formatMetricReportValue(metricKey, rawV) {
  if (rawV === null || rawV === undefined) return 'Pending / Blank';
  if (KPI_MONEY_INPUT_KEYS.includes(metricKey)) return formatMoneyValue(rawV, true);
  if (metricKey === 'opReal' || metricKey === 'ipReal') return '₹' + Math.round(Number(rawV)).toLocaleString('en-IN');
  if (metricKey === 'campProd') return Math.round(Number(rawV)).toLocaleString('en-IN') + ' /camp';
  return Number(rawV).toLocaleString('en-IN');
}

function getLiveFlagCurrentVal(f) {
  if (!f || f.metricKey === 'GENERAL') return f ? f.currentVal : 'Qualitative / Overall';
  const r = getSingleMonthReport(f.unitCode, f.month);
  const yi = getB6YMonthTargetIdx(f.month);
  const grp = ['op', 'newOp', 'ip', 'gov', 'camps', 'campProd'].includes(f.metricKey) ? 'vol' : 'fin';
  const rawV = r[grp] && r[grp][f.metricKey] ? r[grp][f.metricKey][yi] : null;
  return formatMetricReportValue(f.metricKey, rawV);
}

function syncDiscussionMetricsFromReport(unitCode, monthStr) {
  (state.dataCorrectionRequests || []).forEach(f => {
    if (f.unitCode === unitCode && (!monthStr || f.month === monthStr) && f.metricKey !== 'GENERAL') {
      f.currentVal = getLiveFlagCurrentVal(f);
    }
  });
}

function renderReviewFlagsBanner(unitCode, periodStr) {
  const banner = document.getElementById('rev-flags-banner');
  if (!banner) return;
  const openFlags = (state.dataCorrectionRequests || []).filter(f =>
    isActionableFlagStatus(f.status) && f.unitCode === unitCode && (!periodStr || f.month === periodStr || periodStr.includes(f.month.split(' ')[1]))
  );
  if (openFlags.length === 0) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }
  banner.innerHTML = `
    <div class="rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1 flex-1 min-w-0">
        <div class="text-xs font-extrabold text-rose-900 flex items-center gap-2">
          <i class="fa-solid fa-triangle-exclamation text-rose-600"></i>
          <span>${openFlags.length} Active Data Discussion(s) Raised for ${escSlideHtml(unitCode)}</span>
        </div>
        ${openFlags.slice(0, 3).map(f => {
          const repCnt = (f.comments || []).length;
          const isUnitHeadStarter = f.flaggedRole === 'Hospital Unit Head' || f.flaggedRoleCode === 'unit_head';
          const roleSuffix = (!isUnitHeadStarter && f.flaggedRole) ? ` (${escSlideHtml(f.flaggedRole)})` : '';
          const statusTag = isPendingFlagStatus(f.status)
            ? `<span class="inline-block bg-amber-500 text-white text-[9.5px] font-black px-1.5 py-0.5 rounded mr-1">Pending</span>`
            : (isReviewFlagStatus(f.status)
              ? `<span class="inline-block bg-purple-600 text-white text-[9.5px] font-black px-1.5 py-0.5 rounded mr-1">Marked for Review</span>`
              : `<span class="inline-block bg-rose-600 text-white text-[9.5px] font-black px-1.5 py-0.5 rounded mr-1">Open</span>`);
          return `
            <button type="button" onclick="openDiscussionThread('${escSlideHtml(f.id)}','${escSlideHtml(unitCode)}')" class="block w-full text-left text-[11px] text-rose-800 hover:text-rose-950 hover:underline transition">
              ${statusTag}<strong>[${escSlideHtml(f.month)} • ${escSlideHtml(f.metricLabel)}]</strong> ${escSlideHtml(f.comment)}
              <span class="text-rose-600 font-semibold">&mdash; Flagged by ${escSlideHtml(f.flaggedBy)}${roleSuffix}${repCnt ? ` &bull; ${repCnt} repl${repCnt===1?'y':'ies'}` : ''}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" onclick="openDiscussionThread('${escSlideHtml(openFlags[0].id)}','${escSlideHtml(unitCode)}')" class="bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl transition shadow-2xs">Open in Data Discussions (${openFlags.length})</button>
      </div>
    </div>
  `;
  banner.classList.remove('hidden');
}

function updateB6YFlagBadge() {
  const user = state.currentUser;
  const scopedFlags = (state.dataCorrectionRequests || []).filter(f =>
    !(user && user.role === 'unit_head' && user.unit && user.unit !== 'ALL') || f.unitCode === user.unit
  );
  const scopedOpenCount = scopedFlags.filter(f => isActionableFlagStatus(f.status)).length;

  const navBadge = document.getElementById('tab-b6y-flag-count');
  if (navBadge) {
    navBadge.classList.add('hidden');
  }
  const discBadge = document.getElementById('tab-disc-open-count');
  if (discBadge) {
    discBadge.textContent = String(scopedOpenCount);
    discBadge.classList.toggle('hidden', scopedOpenCount === 0);
  }
  const mobDiscBadge = document.getElementById('mobile-disc-count');
  if (mobDiscBadge) {
    mobDiscBadge.textContent = String(scopedOpenCount);
    mobDiscBadge.classList.toggle('hidden', scopedOpenCount === 0);
  }
}

function canUserMarkDiscussionForReview(user, f) {
  if (!user || !f) return false;
  if (canUserResolveDiscussion(user)) return true;
  return user.role === 'unit_head' && canUserAccessUnitCode(user, f.unitCode);
}

function canUserResolveDiscussion(user) {
  if (!user) return false;
  return [
    'ec_member',
    'leadership_council',
    'president',
    'president_ops',
    'president_med',
    'president_ops_lead',
    'founder',
    'superadmin'
  ].includes(user.role);
}

let editingFlagMainKey = null;
let editingFlagReplyKey = null;

function canUserEditCommentItem(authorEmail, authorName) {
  const u = state.currentUser;
  if (!u) return false;
  if (canUserAccessAudit(u)) return true;
  const fullName = `${u.fname} ${u.lname}`.trim();
  return (authorEmail && u.email && authorEmail.toLowerCase() === u.email.toLowerCase()) || (authorName && authorName === fullName);
}

function startEditFlagMain(flagId, scope) {
  editingFlagMainKey = `${scope}|${flagId}`;
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  setTimeout(() => {
    const inp = document.getElementById(`edit-main-inp-${scope}-${flagId}`);
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }, 20);
}

function cancelEditFlagMain() {
  editingFlagMainKey = null;
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
}

function saveEditFlagMain(flagId, scope) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  const inp = document.getElementById(`edit-main-inp-${scope}-${flagId}`);
  const sugInp = document.getElementById(`edit-main-sug-${scope}-${flagId}`);
  const txt = (inp ? inp.value : '').trim();
  if (!f || !txt) return;
  if (!canUserEditCommentItem(f.flaggedByEmail, f.flaggedBy)) return;
  const prevComment = f.comment;
  const prevSuggestedVal = f.suggestedVal;
  const prevEdited = !!f.commentEdited;
  const prevEditedAt = f.commentEditedAt || '';
  f.comment = txt;
  if (isSuperAdminUser(state.currentUser) && sugInp) {
    f.suggestedVal = sugInp.value.trim();
  }
  f.commentEdited = true;
  f.commentEditedAt = formatRealtimeDateTime(new Date());
  editingFlagMainKey = null;
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_EDITED',
    category: 'DATA_REPORT',
    details: `${state.currentUser.fname} ${state.currentUser.lname} edited discussion ${f.id} (${f.unitCode} • ${f.month}).`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    diff: txt,
    undoData: { type: 'discussion_edit_restore', flagId: f.id, prevComment, prevSuggestedVal, prevEdited, prevEditedAt }
  });
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Discussion updated and marked as Edited.');
}

function startEditFlagReply(flagId, replyId, scope) {
  editingFlagReplyKey = `${scope}|${flagId}|${replyId}`;
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  setTimeout(() => {
    const inp = document.getElementById(`edit-rep-inp-${scope}-${flagId}-${replyId}`);
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }, 20);
}

function cancelEditFlagReply() {
  editingFlagReplyKey = null;
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
}

function deleteFlagReply(flagId, replyId, scope) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can delete discussion replies.');
    return;
  }
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  const idx = f && Array.isArray(f.comments) ? f.comments.findIndex(r => r.id === replyId) : -1;
  const c = idx !== -1 ? f.comments[idx] : null;
  if (!f || !c || !confirm('Delete this reply from "' + c.author + '"?')) return;
  const deletedReplySnap = cloneAuditSnapshot(c);
  f.comments = f.comments.filter(r => r.id !== replyId);
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_REPLY_DELETED',
    category: 'DATA_REPORT',
    details: `Super Admin deleted reply ${c.id} in thread ${f.id} (${f.unitCode} • ${f.month}).`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'WARNING',
    diff: c.text,
    undoData: { type: 'discussion_reply_restore', flagId: f.id, reply: deletedReplySnap, idx }
  });
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Reply deleted by Super Admin.');
}

function deleteCorrectionFlag(flagId) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can delete discussions.');
    return;
  }
  const idx = (state.dataCorrectionRequests || []).findIndex(x => x.id === flagId);
  const f = idx !== -1 ? state.dataCorrectionRequests[idx] : null;
  if (!f || !confirm('Permanently delete discussion thread "' + f.comment + '" (' + (f.unitName || f.unitCode) + ' • ' + f.month + ')?')) return;
  const deletedFlagSnap = cloneAuditSnapshot(f);
  state.dataCorrectionRequests = (state.dataCorrectionRequests || []).filter(x => x.id !== flagId);
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_DELETED_BY_SUPERADMIN',
    category: 'DATA_REPORT',
    details: `Super Admin deleted discussion thread ${f.id} (${f.unitCode} • ${f.month} • ${f.metricLabel}): ${f.comment}`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'WARNING',
    diff: f.comment,
    undoData: { type: 'discussion_restore', flag: deletedFlagSnap, idx }
  });
  updateB6YFlagBadge();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Discussion thread deleted by Super Admin.');
}

function saveEditFlagReply(flagId, replyId, scope) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  const c = f && Array.isArray(f.comments) ? f.comments.find(r => r.id === replyId) : null;
  const inp = document.getElementById(`edit-rep-inp-${scope}-${flagId}-${replyId}`);
  const txt = (inp ? inp.value : '').trim();
  if (!f || !c || !txt) return;
  if (!canUserEditCommentItem(c.authorEmail, c.author)) return;
  const prevText = c.text;
  const prevEdited = !!c.edited;
  const prevEditedAt = c.editedAt || '';
  c.text = txt;
  c.edited = true;
  c.editedAt = formatRealtimeDateTime(new Date());
  editingFlagReplyKey = null;
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_REPLY_EDITED',
    category: 'DATA_REPORT',
    details: `${state.currentUser.fname} ${state.currentUser.lname} edited reply ${c.id} in thread ${f.id}.`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    diff: txt,
    undoData: { type: 'discussion_reply_edit_restore', flagId: f.id, replyId: c.id, prevText, prevEdited, prevEditedAt }
  });
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Reply updated and marked as Edited.');
}

function renderFlagCommentsHTML(f, scopePrefix = 'disc') {
  const replies = f.comments || [];
  if (replies.length === 0) return '';
  return `
    <div class="mt-2.5 pl-3 border-l-2 border-slate-200 space-y-1.5">
      ${replies.map(c => {
        const isUnitHeadReply = c.roleCode === 'unit_head' || c.roleName === 'Hospital Unit Head';
        const isBackend = ['superadmin', 'president', 'president_ops_lead'].includes(c.roleCode);
        const tagCls = isBackend ? 'bg-teal-100 text-teal-800' : 'bg-indigo-100 text-indigo-800';
        const roleBadge = (!isUnitHeadReply && c.roleName)
          ? `<span class="${tagCls} text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md">${escSlideHtml(c.roleName)}</span>`
          : '';
        const canEditRep = canUserEditCommentItem(c.authorEmail, c.author);
        const isEditingThis = editingFlagReplyKey === `${scopePrefix}|${f.id}|${c.id}`;
        const editedMark = c.edited
          ? `<span class="text-[9.5px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded ml-1" title="Edited on ${escSlideHtml(c.editedAt || '')}">Edited</span>`
          : '';
        return `
          <div class="bg-white/95 border border-slate-200/80 rounded-xl px-3 py-2 text-[11px]">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
              <div class="flex items-center gap-1.5">
                <strong class="text-slate-900">${escSlideHtml(c.author)}</strong>
                ${roleBadge}
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[9.5px] text-slate-400 font-medium">${escSlideHtml(c.createdAt)}</span>
                ${editedMark}
                ${canEditRep && !isEditingThis ? `<button type="button" onclick="startEditFlagReply('${escSlideHtml(f.id)}','${escSlideHtml(c.id)}','${scopePrefix}')" class="text-[10px] font-bold text-teal-700 hover:text-teal-900 hover:underline">Edit</button>` : ''}
                ${isSuperAdminUser(state.currentUser) && !isEditingThis ? `<button type="button" onclick="deleteFlagReply('${escSlideHtml(f.id)}','${escSlideHtml(c.id)}','${scopePrefix}')" class="text-[10px] font-bold text-rose-600 hover:text-rose-800 hover:underline">Delete</button>` : ''}
              </div>
            </div>
            ${isEditingThis ? `
              <div class="flex items-center gap-1.5 mt-1">
                <input id="edit-rep-inp-${scopePrefix}-${escSlideHtml(f.id)}-${escSlideHtml(c.id)}" type="text" value="${escSlideHtml(c.text)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveEditFlagReply('${escSlideHtml(f.id)}','${escSlideHtml(c.id)}','${scopePrefix}');}if(event.key==='Escape'){cancelEditFlagReply();}" class="flex-1 bg-slate-50 border border-teal-400 rounded-lg px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-200">
                <button type="button" onclick="saveEditFlagReply('${escSlideHtml(f.id)}','${escSlideHtml(c.id)}','${scopePrefix}')" class="bg-[#0F4C5C] text-white text-[10.5px] font-extrabold px-2.5 py-1 rounded-lg">Save</button>
                <button type="button" onclick="cancelEditFlagReply()" class="bg-slate-100 text-slate-600 text-[10.5px] font-bold px-2.5 py-1 rounded-lg">Cancel</button>
              </div>
            ` : `
              <p class="text-slate-700 font-medium">${escSlideHtml(c.text)}</p>
            `}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function addDataFlagReply(flagId, inputId) {
  if (!state.currentUser) return;
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  if (state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, f.unitCode)) {
    showToast('Access Restricted: You can only reply on discussions for your assigned unit.');
    return;
  }
  const inp = document.getElementById(inputId);
  const txt = (inp ? inp.value : '').trim();
  if (!txt) return;

  if (!Array.isArray(f.comments)) f.comments = [];
  const replyObj = {
    id: 'REP-' + Date.now().toString().slice(-5),
    author: `${state.currentUser.fname} ${state.currentUser.lname}`.trim(),
    authorEmail: state.currentUser.email,
    roleCode: state.currentUser.role,
    roleName: roleDisplayNames[state.currentUser.role] || state.currentUser.role,
    createdAt: formatRealtimeDateTime(new Date()),
    text: txt,
    edited: false,
    editedAt: ''
  };
  f.comments.push(replyObj);
  saveState(true);

  logAuditEvent({
    action: 'DATA_DISCUSSION_REPLY',
    category: 'DATA_REPORT',
    details: `${replyObj.author} (${replyObj.roleName}) replied on ${f.unitCode} (${f.month} • ${f.metricLabel}): ${txt}`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    diff: `Thread ${f.id}`
  });

  if (inp) inp.value = '';
  updateB6YFlagBadge();
  renderBackendCorrectionQueue();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Reply posted to discussion!');
}

function renderBackendCorrectionQueue() {
  updateB6YFlagBadge();
}

let discStatusFilter = 'ALL';
function setDiscussionStatusFilter(status) {
  discStatusFilter = status;
  [
    { k: 'ALL', dom: 'ALL', active: 'bg-sank-navy text-white', idle: 'bg-slate-100 text-slate-700 hover:bg-slate-200' },
    { k: 'Open', dom: 'Open', active: 'bg-rose-600 text-white', idle: 'bg-slate-100 text-slate-700 hover:bg-slate-200' },
    { k: 'Pending', dom: 'Pending', active: 'bg-amber-500 text-white border border-amber-600', idle: 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100' },
    { k: 'Marked for Review', dom: 'review', active: 'bg-purple-600 text-white border border-purple-700', idle: 'bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100' },
    { k: 'Closed', dom: 'Closed', active: 'bg-emerald-600 text-white', idle: 'bg-slate-100 text-slate-700 hover:bg-slate-200' }
  ].forEach(cfg => {
    const b = document.getElementById('disc-flt-' + cfg.dom);
    if (b) {
      b.className = `px-3 py-1.5 rounded-xl text-xs transition ${cfg.k === status ? 'font-extrabold shadow-xs ' + cfg.active : 'font-bold ' + cfg.idle}`;
    }
  });
  renderDiscussionsSpace();
}

function openDiscussionThread(flagId, unitCode) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  const targetUnit = unitCode || (f && f.unitCode) || 'ALL';
  const unitSel = document.getElementById('disc-unit-filter');
  const searchEl = document.getElementById('disc-search');
  if (searchEl) searchEl.value = '';
  discStatusFilter = 'ALL';
  switchTab('discussions');
  if (unitSel && !unitSel.disabled) {
    unitSel.value = [...unitSel.options].some(o => o.value === targetUnit) ? targetUnit : 'ALL';
  }
  setDiscussionStatusFilter('ALL');
  if (flagId) {
    setTimeout(() => {
      const card = document.getElementById('disc-card-' + flagId);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('ring-2', 'ring-orange-500');
        setTimeout(() => card.classList.remove('ring-2', 'ring-orange-500'), 2500);
      }
    }, 60);
  }
}

function jumpToReviewFromFlag(flagId) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  if (state.currentUser && state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, f.unitCode)) {
    showToast('Access Restricted: You can only view your assigned hospital unit.');
    return;
  }
  state.unitCode = f.unitCode;
  const uSel = document.getElementById('nav-unit-select');
  if (uSel && [...uSel.options].some(o => o.value === f.unitCode)) uSel.value = f.unitCode;
  if (f.month && f.month !== state.month) changeMonth(f.month);
  switchTab('review');
  const volKeys = ['op', 'newOp', 'ip', 'gov', 'camps', 'campProd'];
  const finKeys = ['opRev', 'opReal', 'ipRev', 'ipReal', 'pharm', 'opt', 'dbcs'];
  setTimeout(() => {
    if (volKeys.includes(f.metricKey)) {
      if (typeof setVolMetricFocus === 'function') setVolMetricFocus(f.metricKey);
      document.getElementById('s2-vol-table')?.closest('.slide-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (finKeys.includes(f.metricKey)) {
      if (typeof setFinMetricFocus === 'function') setFinMetricFocus(f.metricKey);
      document.getElementById('s3-fin-table')?.closest('.slide-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      document.getElementById('rev-flags-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 60);
  showToast(`Opened ${f.unitName} (${f.month}) • ${f.metricLabel} in 6-Slide Review.`);
}

function jumpToEntryFromFlag(flagId) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f || !canUserEditNumericData(state.currentUser)) return;
  if (state.currentUser && state.currentUser.role === 'unit_head' && !canUserAccessUnitCode(state.currentUser, f.unitCode)) {
    showToast('Access Restricted: You can only edit your assigned hospital unit.');
    return;
  }
  state.unitCode = f.unitCode;
  const uSel = document.getElementById('nav-unit-select');
  if (uSel && [...uSel.options].some(o => o.value === f.unitCode)) uSel.value = f.unitCode;
  if (f.month) changeMonth(f.month);
  switchTab('entry');
  const inpMap = {
    op: 'in-op',
    newOp: 'in-newop',
    ip: 'in-ip',
    gov: 'in-gov',
    camps: 'in-camps',
    campProd: 'in-campprod',
    opRev: 'in-oprev',
    opReal: 'in-opreal',
    ipRev: 'in-iprev',
    ipReal: 'in-ipreal',
    pharm: 'in-pharm',
    opt: 'in-opt',
    dbcs: 'in-dbcs'
  };
  const inpId = inpMap[f.metricKey];
  if (inpId) {
    setTimeout(() => {
      const el = document.getElementById(inpId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (!el.readOnly) el.focus();
        el.classList.add('ring-2', 'ring-orange-500');
        setTimeout(() => el.classList.remove('ring-2', 'ring-orange-500'), 2500);
      }
    }, 60);
  }
  showToast(`Loaded ${f.unitCode} (${f.month}) in Monthly Data Entry.`);
}

function markFlagPending(flagId) {
  if (!canUserResolveDiscussion(state.currentUser)) {
    showToast('Only EC Members, Presidents, LC Members, Founders & OTP can mark tickets Pending.');
    return;
  }
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  const prevFlagSnap = cloneAuditSnapshot({ status: f.status, pendingBy: f.pendingBy, pendingAt: f.pendingAt, reviewMarkedBy: f.reviewMarkedBy, reviewMarkedAt: f.reviewMarkedAt, resolvedBy: f.resolvedBy, resolvedAt: f.resolvedAt });
  f.status = 'Pending';
  f.pendingBy = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  f.pendingAt = formatRealtimeDateTime(new Date());
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_MARKED_PENDING',
    category: 'DATA_REPORT',
    details: `${f.pendingBy} (${roleDisplayNames[state.currentUser.role] || state.currentUser.role}) marked ticket ${f.id} (${f.unitCode} • ${f.month} • ${f.metricLabel}) as Pending.`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'WARNING',
    diff: f.comment,
    undoData: { type: 'discussion_status_restore', flagId: f.id, prevMeta: prevFlagSnap }
  });
  updateB6YFlagBadge();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast(`Marked ticket ${f.id} (${f.unitCode}) as Pending.`);
}

function markFlagForReview(flagId) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  if (!canUserMarkDiscussionForReview(state.currentUser, f)) {
    showToast('Access Restricted: Only the unit\'s Hospital Unit Head or leadership can mark this discussion for review.');
    return;
  }
  const prevFlagSnap = cloneAuditSnapshot({ status: f.status, pendingBy: f.pendingBy, pendingAt: f.pendingAt, reviewMarkedBy: f.reviewMarkedBy, reviewMarkedAt: f.reviewMarkedAt, resolvedBy: f.resolvedBy, resolvedAt: f.resolvedAt });
  f.status = 'Marked for Review';
  f.reviewMarkedBy = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  f.reviewMarkedAt = formatRealtimeDateTime(new Date());
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_MARKED_FOR_REVIEW',
    category: 'DATA_REPORT',
    details: `${f.reviewMarkedBy} (${roleDisplayNames[state.currentUser.role] || state.currentUser.role}) marked thread ${f.id} (${f.unitCode} • ${f.month} • ${f.metricLabel}) for review.`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    diff: f.comment,
    undoData: { type: 'discussion_status_restore', flagId: f.id, prevMeta: prevFlagSnap }
  });
  updateB6YFlagBadge();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast(`Marked ${f.id} (${f.unitCode}) for review.`);
}

function renderDiscussionsSpace() {
  const listEl = document.getElementById('disc-threads-list');
  if (!listEl) return;
  updateB6YFlagBadge();

  const user = state.currentUser;
  const isUnitHead = user && user.role === 'unit_head' && user.unit && user.unit !== 'ALL';
  const unitSel = document.getElementById('disc-unit-filter');
  if (unitSel) {
    const prevU = unitSel.value || (isUnitHead ? user.unit : 'ALL');
    const activeDiscUnits = getActiveUnits();
    const unitOpts = isUnitHead
      ? state.units.filter(u => u.code === user.unit).map(u => `<option value="${u.code}">${u.name}</option>`).join('')
      : `<option value="ALL">All Units (${activeDiscUnits.length})</option>` + activeDiscUnits.map(u => `<option value="${u.code}">${u.name}</option>`).join('');
    unitSel.innerHTML = unitOpts;
    unitSel.value = (isUnitHead || [...unitSel.options].some(o => o.value === prevU)) ? (isUnitHead ? user.unit : prevU) : 'ALL';
    unitSel.disabled = !!isUnitHead;
  }

  const allScoped = (state.dataCorrectionRequests || []).filter(f => !isUnitHead || f.unitCode === user.unit);
  const cntAll = document.getElementById('disc-cnt-all');
  const cntOpen = document.getElementById('disc-cnt-open');
  const cntPending = document.getElementById('disc-cnt-pending');
  const cntReview = document.getElementById('disc-cnt-review');
  const cntClosed = document.getElementById('disc-cnt-closed');
  if (cntAll) cntAll.textContent = String(allScoped.length);
  if (cntOpen) cntOpen.textContent = String(allScoped.filter(f => normalizeTicketStatus(f.status) === 'Open').length);
  if (cntPending) cntPending.textContent = String(allScoped.filter(f => isPendingFlagStatus(f.status)).length);
  if (cntReview) cntReview.textContent = String(allScoped.filter(f => isReviewFlagStatus(f.status)).length);
  if (cntClosed) cntClosed.textContent = String(allScoped.filter(f => isClosedFlagStatus(f.status)).length);

  const unitFilter = unitSel ? unitSel.value : 'ALL';
  const q = (document.getElementById('disc-search')?.value || '').trim().toLowerCase();
  const filtered = allScoped.filter(f => {
    const normSt = normalizeTicketStatus(f.status);
    const mStatus = discStatusFilter === 'ALL' || normSt === discStatusFilter;
    const mUnit = unitFilter === 'ALL' || f.unitCode === unitFilter;
    const replyTxt = (f.comments || []).map(c => `${c.author} ${c.text}`).join(' ').toLowerCase();
    const mSearch = !q || f.unitName.toLowerCase().includes(q) || f.metricLabel.toLowerCase().includes(q) || f.comment.toLowerCase().includes(q) || f.flaggedBy.toLowerCase().includes(q) || replyTxt.includes(q);
    return mStatus && mUnit && mSearch;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="slide-card p-10 text-center space-y-2">
        <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto text-lg"><i class="fa-regular fa-comments"></i></div>
        <div class="text-sm font-extrabold text-slate-700">No data or formula discussions match your filter</div>
        <p class="text-xs text-slate-500">Click <strong>New Discussion / Flag</strong> above to ask about a formula, flag a KPI discrepancy, or leave a verification note.</p>
      </div>
    `;
    return;
  }

  const canBackend = canUserAccessAudit(user);
  const canEditEntry = canUserEditNumericData(user);
  const canClose = canUserResolveDiscussion(user);
  const sorted = [
    ...filtered.filter(f => normalizeTicketStatus(f.status) === 'Open'),
    ...filtered.filter(f => normalizeTicketStatus(f.status) === 'Pending'),
    ...filtered.filter(f => normalizeTicketStatus(f.status) === 'Marked for Review'),
    ...filtered.filter(f => normalizeTicketStatus(f.status) === 'Closed')
  ];

  listEl.innerHTML = sorted.map(f => {
    const normSt = normalizeTicketStatus(f.status);
    const isClosed = normSt === 'Closed';
    const isPending = normSt === 'Pending';
    const isReview = normSt === 'Marked for Review';
    const isActionable = !isClosed;
    const canMarkReview = canUserMarkDiscussionForReview(user, f);
    const statusLabel = normSt;
    const statusCls = isPending
      ? 'bg-amber-500 text-white'
      : (isReview ? 'bg-purple-600 text-white' : (isClosed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'));
    const borderCls = isPending
      ? 'border-l-4 border-l-amber-500 bg-amber-50/15'
      : (isReview ? 'border-l-4 border-l-purple-500 bg-purple-50/15' : (isClosed ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-rose-500'));
    const isUnitHeadStarter = f.flaggedRole === 'Hospital Unit Head' || f.flaggedRoleCode === 'unit_head';
    const starterRoleText = (!isUnitHeadStarter && f.flaggedRole) ? ` (${escSlideHtml(f.flaggedRole)})` : '';
    const canEditMain = canUserEditCommentItem(f.flaggedByEmail, f.flaggedBy);
    const isEditingMain = editingFlagMainKey === `disc|${f.id}`;
    const mainEditedBadge = f.commentEdited ? `<span class="text-[9.5px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded ml-1">Edited</span>` : '';
    const liveCurrentVal = getLiveFlagCurrentVal(f);
    const canEditThisUnitEntry = canEditEntry && canUserAccessTab(user, 'entry') && (!isUnitHead || canUserAccessUnitCode(user, f.unitCode)) && f.metricKey !== 'GENERAL';
    const canOpenReview = canUserAccessTab(user, 'review');
    const metricClickFn = canBackend && f.metricKey !== 'GENERAL'
      ? `switchTab('backend6y');setTimeout(()=>jumpToFixCorrectionFlag('${escSlideHtml(f.id)}'),50);`
      : (canEditThisUnitEntry ? `jumpToEntryFromFlag('${escSlideHtml(f.id)}')` : (canOpenReview ? `jumpToReviewFromFlag('${escSlideHtml(f.id)}')` : ''));

    return `
      <div id="disc-card-${escSlideHtml(f.id)}" class="slide-card ${borderCls} p-5 space-y-3 transition-shadow">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[10px] font-black px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${statusCls}">${statusLabel}</span>
              <button type="button" onclick="jumpToReviewFromFlag('${escSlideHtml(f.id)}')" title="Open ${escSlideHtml(f.unitName)} (${escSlideHtml(f.month)}) in 6-Slide Review" class="text-sm font-black text-slate-900 hover:text-teal-800 hover:underline transition text-left">${escSlideHtml(f.unitName)}</button>
              <button type="button" onclick="jumpToReviewFromFlag('${escSlideHtml(f.id)}')" title="Open period in 6-Slide Review" class="text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-lg transition">${escSlideHtml(f.month)}</button>
              <button type="button" onclick="${metricClickFn}" title="Navigate directly to ${escSlideHtml(f.metricLabel)} to inspect or update" class="text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 rounded-lg transition">${escSlideHtml(f.metricLabel)} &rarr;</button>
              <span class="text-[11px] text-slate-500">Current: <strong class="text-slate-800">${escSlideHtml(liveCurrentVal)}</strong>${f.suggestedVal ? ` &bull; Suggested: <strong class="text-emerald-700">${escSlideHtml(f.suggestedVal)}</strong>` : ''}</span>
            </div>
            ${isEditingMain ? `
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <input id="edit-main-inp-disc-${escSlideHtml(f.id)}" type="text" value="${escSlideHtml(f.comment)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveEditFlagMain('${escSlideHtml(f.id)}','disc');}if(event.key==='Escape'){cancelEditFlagMain();}" class="flex-1 min-w-[200px] bg-slate-50 border border-teal-400 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-200">
                ${isSuperAdminUser(user) ? `<input id="edit-main-sug-disc-${escSlideHtml(f.id)}" type="text" value="${escSlideHtml(f.suggestedVal || '')}" placeholder="Suggested val (optional)" onkeydown="if(event.key==='Enter'){event.preventDefault();saveEditFlagMain('${escSlideHtml(f.id)}','disc');}" class="w-40 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-200">` : ''}
                <button type="button" onclick="saveEditFlagMain('${escSlideHtml(f.id)}','disc')" class="bg-[#0F4C5C] text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl">Save</button>
                <button type="button" onclick="cancelEditFlagMain()" class="bg-slate-100 text-slate-600 text-xs font-bold px-3 py-1.5 rounded-xl">Cancel</button>
              </div>
            ` : `
              <p class="text-xs sm:text-sm font-bold text-slate-800">"${escSlideHtml(f.comment)}"${mainEditedBadge}${canEditMain ? ` <button type="button" onclick="startEditFlagMain('${escSlideHtml(f.id)}','disc')" class="text-[11px] font-bold text-teal-700 hover:underline ml-2">Edit</button>` : ''}</p>
            `}
            <div class="text-[10.5px] text-slate-500 font-medium">
              Raised by <strong>${escSlideHtml(f.flaggedBy)}</strong>${starterRoleText} &bull; ${escSlideHtml(f.createdAt)}
              ${isPending && f.pendingBy ? ` &bull; <span class="text-amber-700 font-bold">Marked Pending by ${escSlideHtml(f.pendingBy)} (${escSlideHtml(f.pendingAt)})</span>` : ''}
              ${isReview && f.reviewMarkedBy ? ` &bull; <span class="text-purple-700 font-bold">Marked for Review by ${escSlideHtml(f.reviewMarkedBy)} (${escSlideHtml(f.reviewMarkedAt)})</span>` : ''}
              ${isClosed && f.resolvedBy ? ` &bull; <span class="text-emerald-700 font-bold">Closed by ${escSlideHtml(f.resolvedBy)} (${escSlideHtml(f.resolvedAt)})</span>` : ''}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            ${canOpenReview ? `<button type="button" onclick="jumpToReviewFromFlag('${escSlideHtml(f.id)}')" class="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition">Open in Review</button>` : ''}
            ${canMarkReview && isActionable && !isReview ? `
              <button type="button" onclick="markFlagForReview('${escSlideHtml(f.id)}')" class="bg-purple-50 hover:bg-purple-100 border border-purple-300 text-purple-800 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">&#10003; Mark for Review</button>
            ` : ''}
            ${canEditThisUnitEntry && isActionable ? `
              <button type="button" onclick="jumpToEntryFromFlag('${escSlideHtml(f.id)}')" class="bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition">Edit Entry</button>
            ` : ''}
            ${canBackend && f.metricKey !== 'GENERAL' && isActionable ? `
              <button type="button" onclick="switchTab('backend6y');setTimeout(()=>jumpToFixCorrectionFlag('${escSlideHtml(f.id)}'),50);" class="bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition">Open in Backend</button>
              ${f.suggestedVal ? `<button type="button" onclick="applyCorrectionSuggestedVal('${escSlideHtml(f.id)}')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">Apply &amp; Close</button>` : ''}
            ` : ''}
            ${canClose ? `
              ${!isPending ? `<button type="button" onclick="markFlagPending('${escSlideHtml(f.id)}')" class="bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">Mark Pending</button>` : ''}
              ${isActionable ? `<button type="button" onclick="resolveCorrectionFlag('${escSlideHtml(f.id)}')" class="bg-sank-navy hover:bg-slate-800 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition">Close Task</button>` : `<button type="button" onclick="reopenCorrectionFlag('${escSlideHtml(f.id)}')" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition">Reopen</button>`}
            ` : ''}
            ${isSuperAdminUser(user) ? `
              <button type="button" onclick="startEditFlagMain('${escSlideHtml(f.id)}','disc')" title="Edit Discussion (Super Admin)" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition"><i class="fa-solid fa-pen mr-1"></i>Edit</button>
              <button type="button" onclick="deleteCorrectionFlag('${escSlideHtml(f.id)}')" title="Delete Discussion (Super Admin)" class="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition"><i class="fa-solid fa-trash-can mr-1"></i>Delete</button>
            ` : ''}
          </div>
        </div>

        ${renderFlagCommentsHTML(f, 'disc')}

        <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
          <input id="disc-reply-inp-${escSlideHtml(f.id)}" type="text" onkeydown="if(event.key==='Enter'){event.preventDefault();addDataFlagReply('${escSlideHtml(f.id)}','disc-reply-inp-${escSlideHtml(f.id)}');}" placeholder="Add a reply, formula clarification, or update to this thread..." class="flex-1 bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-300">
          <button type="button" onclick="addDataFlagReply('${escSlideHtml(f.id)}','disc-reply-inp-${escSlideHtml(f.id)}')" class="bg-[#0F4C5C] hover:bg-[#0B3B48] text-white text-xs font-extrabold px-4 py-2 rounded-xl transition shrink-0">Post Reply</button>
        </div>
      </div>
    `;
  }).join('');
}

function reopenCorrectionFlag(flagId) {
  if (!canUserResolveDiscussion(state.currentUser)) {
    showToast('Only EC Members, Presidents, LC Members, Founders & OTP can reopen discussions.');
    return;
  }
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  const prevFlagSnap = cloneAuditSnapshot({ status: f.status, pendingBy: f.pendingBy, pendingAt: f.pendingAt, reviewMarkedBy: f.reviewMarkedBy, reviewMarkedAt: f.reviewMarkedAt, resolvedBy: f.resolvedBy, resolvedAt: f.resolvedAt });
  f.status = 'Open';
  saveState(true);
  logAuditEvent({
    action: 'DATA_DISCUSSION_REOPENED',
    category: 'DATA_REPORT',
    details: `${state.currentUser.fname} ${state.currentUser.lname} reopened discussion ${f.id} (${f.unitCode} • ${f.month}).`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    undoData: { type: 'discussion_status_restore', flagId: f.id, prevMeta: prevFlagSnap }
  });
  updateB6YFlagBadge();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  showToast('Discussion reopened.');
}

function jumpToFixCorrectionFlag(flagId) {
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  const uSel = document.getElementById('b6y-unit');
  const mSel = document.getElementById('b6y-month');
  const uMSel = document.getElementById('b6y-upload-month');
  if (uSel && [...uSel.options].some(o => o.value === f.unitCode)) uSel.value = f.unitCode;
  if (mSel && [...mSel.options].some(o => o.value === f.month)) mSel.value = f.month;
  if (uMSel && [...uMSel.options].some(o => o.value === f.month)) uMSel.value = f.month;
  renderBackend6YearGrid();
  const yi = getB6YMonthTargetIdx(f.month);
  const inp = document.getElementById(`b6y-cell-${f.metricKey}-${yi}`);
  if (inp) {
    inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
    inp.focus();
    inp.classList.add('ring-2', 'ring-orange-500');
    setTimeout(() => inp.classList.remove('ring-2', 'ring-orange-500'), 2500);
  }
  showToast(`Loaded ${f.unitCode} (${f.month}) in Backend Direct Editor!`);
}

function applyCorrectionSuggestedVal(flagId) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f || f.metricKey === 'GENERAL' || !f.suggestedVal) return;
  const parsedNum = Number(String(f.suggestedVal).replace(/[₹,\s]/g, ''));
  if (isNaN(parsedNum)) {
    alert('Suggested value "' + f.suggestedVal + '" is not a pure number. Click "Open in Backend" to update manually.');
    return;
  }
  const storeVal = (isB6YMoneyInputMetric(f.metricKey) && Math.abs(parsedNum) >= 5000)
    ? (parsedNum / 100000)
    : parsedNum;
  const prevFlagSnap = cloneAuditSnapshot({ status: f.status, pendingBy: f.pendingBy, pendingAt: f.pendingAt, reviewMarkedBy: f.reviewMarkedBy, reviewMarkedAt: f.reviewMarkedAt, resolvedBy: f.resolvedBy, resolvedAt: f.resolvedAt });
  const prevRepMap = captureReportsSnapshotMap([`${f.unitCode}|${f.month}`]);
  const r = getSingleMonthReport(f.unitCode, f.month);
  const yi = getB6YMonthTargetIdx(f.month);
  const grp = ['op','newOp','ip','gov','camps','campProd'].includes(f.metricKey) ? 'vol' : 'fin';
  if (r[grp] && Array.isArray(r[grp][f.metricKey])) {
    r[grp][f.metricKey][yi] = storeVal;
    r.userEdited = true;
    r.submitted = true;
    r.submittedDate = 'Backend Corrected (' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ')';
  }
  recalculateReportRealisations(r);
  syncCalendarMonthReport(f.unitCode, f.month, r.submittedDate);
  syncDiscussionMetricsFromReport(f.unitCode, f.month);
  f.status = 'Closed';
  f.resolvedBy = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  f.resolvedAt = formatRealtimeDateTime(new Date());
  saveState();
  logAuditEvent({
    action: 'BACKEND_CORRECTION_APPLIED',
    category: 'DATA_REPORT',
    details: `${f.resolvedBy} applied correction for ${f.unitCode} (${f.month}) • ${f.metricLabel}: ${f.currentVal} -> ${parsedNum}`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'WARNING',
    diff: `Flag ${f.id} Closed`,
    undoData: { type: 'discussion_status_restore', flagId: f.id, prevMeta: prevFlagSnap, prevReportsMap: prevRepMap }
  });
  renderBackend6YearGrid();
  updateB6YFlagBadge();
  renderSubmissionReminderBanner();
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'discussions') renderDiscussionsSpace();
  showToast(`Applied corrected ${f.metricLabel} and closed task ${f.id}!`);
}

function resolveCorrectionFlag(flagId) {
  if (!canUserResolveDiscussion(state.currentUser)) {
    showToast('Only EC Members, Presidents, LC Members, Founders & OTP can close this task.');
    return;
  }
  const f = (state.dataCorrectionRequests || []).find(x => x.id === flagId);
  if (!f) return;
  const prevFlagSnap = cloneAuditSnapshot({ status: f.status, pendingBy: f.pendingBy, pendingAt: f.pendingAt, reviewMarkedBy: f.reviewMarkedBy, reviewMarkedAt: f.reviewMarkedAt, resolvedBy: f.resolvedBy, resolvedAt: f.resolvedAt });
  syncDiscussionMetricsFromReport(f.unitCode, f.month);
  f.status = 'Closed';
  f.resolvedBy = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  f.resolvedAt = formatRealtimeDateTime(new Date());
  saveState(true);
  logAuditEvent({
    action: 'EC_DATA_FLAG_CLOSED',
    category: 'DATA_REPORT',
    details: `${f.resolvedBy} (${roleDisplayNames[state.currentUser.role] || state.currentUser.role}) closed discussion ${f.id} (${f.unitCode} • ${f.month} • ${f.metricLabel}).`,
    target: `${f.unitCode} (${f.month})`,
    severity: 'INFO',
    diff: f.comment,
    undoData: { type: 'discussion_status_restore', flagId: f.id, prevMeta: prevFlagSnap }
  });
  updateB6YFlagBadge();
  renderDiscussionsSpace();
  if (state.tab === 'review') renderReviewFlagsBanner(state.unitCode, state.month);
  dispatchOpExSmtpNotification('DATA_FLAG_RESOLVED', {
    unitCode: f.unitCode,
    unitName: f.unitName || f.unitCode,
    month: f.month,
    metricLabel: f.metricLabel || f.metricKey || 'Metric',
    flaggedByEmail: f.flaggedByEmail || '',
    message: f.resolutionNote || f.comment || 'Data discussion verified and closed.',
    actorName: f.resolvedBy,
  });
  showToast(`Closed discussion ${f.id}.`);
}

function closeMobileDrawer() {
  const sb = document.getElementById('app-sidebar');
  const bd = document.getElementById('mobile-sidebar-backdrop');
  if (sb) sb.classList.remove('mobile-drawer-open');
  if (bd) bd.classList.add('hidden');
}

function toggleSidebar() {
  const sb = document.getElementById('app-sidebar');
  if (!sb) return;
  const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
  if (isCompactViewport) {
    const bd = document.getElementById('mobile-sidebar-backdrop');
    const isOpen = sb.classList.toggle('mobile-drawer-open');
    if (bd) bd.classList.toggle('hidden', !isOpen);
    return;
  }
  closeMobileDrawer();
  const collapsed = sb.classList.toggle('sidebar-collapsed');
  const ico = document.getElementById('sidebar-collapse-icon');
  if (ico) {
    ico.className = collapsed ? 'fa-solid fa-angles-right text-xs' : 'fa-solid fa-angles-left text-xs';
  }
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) closeMobileDrawer();
  });
}

function updateLiveClockDisplays() {
  const formatted = formatRealtimeDateTime(new Date());
  const navClock = document.getElementById('nav-live-clock-text');
  if (navClock) navClock.textContent = formatted;
  const sessEl = document.getElementById('sidebar-session-timer');
  if (sessEl) {
    const startTs = state.loginTimestamp || Date.now();
    const diffSec = Math.max(0, Math.floor((Date.now() - startTs) / 1000));
    const hrs = Math.floor(diffSec / 3600);
    const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const secs = String(diffSec % 60).padStart(2, '0');
    sessEl.textContent = hrs > 0 ? `Session: ${String(hrs).padStart(2,'0')}:${mins}:${secs}` : `Session: ${mins}:${secs}`;
  }
  const revClock = document.getElementById('rev-live-datetime');
  if (revClock) revClock.textContent = `Live: ${formatted}`;
  const prevStamp = document.getElementById('prev-live-stamp');
  if (prevStamp && document.getElementById('pptx-preview-modal')?.classList.contains('show')) {
    prevStamp.textContent = `Live Review Timestamp: ${formatted} • Verify all 7 slides before saving or printing`;
  }
}

let liveClockTimer = null;
function startLiveClock() {
  ensureRealtimeMonthOption();
  applyPlatformConfig();
  updateLiveClockDisplays();
  if (state.currentUser) renderSubmissionReminderBanner();
  if (liveClockTimer) clearInterval(liveClockTimer);
  liveClockTimer = setInterval(updateLiveClockDisplays, 1000);
}

function escSlideHtml(v) {
  return String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function build6YearChartSvg(labels, seriesList, heightPx = 215) {
  const allVals = seriesList.flatMap(s => s.values.filter(v => v !== null && v !== undefined && !isNaN(Number(v))).map(Number));
  const rawMax = allVals.length ? Math.max(10, ...allVals) : 100;
  const rawMin = allVals.length ? Math.min(0, ...allVals) : 0;
  const span = Math.max(1, rawMax - rawMin);
  const W = 380, H = heightPx, padL = rawMax >= 100000 ? 44 : 38, padR = 14, padT = 16, padB = 46;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const fmtAxisVal = (v) => {
    if (Math.abs(v) >= 10000000) return (v / 10000000).toFixed(1) + 'Cr';
    if (Math.abs(v) >= 100000) return (v / 100000).toFixed(1) + 'L';
    if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + 'k';
    return Math.abs(v) < 10 && rawMax < 10 ? Number(v).toFixed(2) : String(Math.round(v));
  };
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(frac => {
    const y = padT + plotH * (1 - frac);
    const val = rawMin + span * frac;
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
            <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#64748B" font-weight="600">${fmtAxisVal(val)}</text>`;
  }).join('');
  const xCoords = labels.map((_, idx) => padL + (plotW * idx) / Math.max(1, labels.length - 1));
  const xAxisLbls = labels.map((lbl, idx) => `<text x="${xCoords[idx].toFixed(1)}" y="${H - 28}" text-anchor="middle" font-size="8.5" fill="#475569" font-weight="700">${escSlideHtml(lbl)}</text>`).join('');
  const linesHtml = seriesList.map(s => {
    const validPts = [];
    const dots = [];
    s.values.forEach((val, idx) => {
      if (val === null || val === undefined || isNaN(Number(val))) return;
      const y = padT + plotH * (1 - (Number(val) - rawMin) / span);
      const x = xCoords[idx];
      validPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#FFFFFF" stroke="${s.color}" stroke-width="2"/>`);
    });
    const poly = validPts.length ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${validPts.join(' ')}"/>` : '';
    return poly + dots.join('');
  }).join('');
  const legendStep = W / Math.max(1, seriesList.length);
  const legendHtml = seriesList.map((s, idx) => {
    const lx = 14 + idx * legendStep;
    return `<rect x="${lx.toFixed(1)}" y="${H - 13}" width="10" height="4" rx="2" fill="${s.color}"/>
            <text x="${(lx + 14).toFixed(1)}" y="${H - 8}" font-size="8.5" fill="#334155" font-weight="700">${escSlideHtml(s.name)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block bg-white rounded-xl border border-slate-200">
    ${gridLines}
    ${xAxisLbls}
    ${linesHtml}
    ${legendHtml}
  </svg>`;
}

function build7SlideDeckHTML(u, r, monthStr, isPrintMode, opts = {}) {
  const includeEmptyPrev = opts.includeEmptyPrev !== false;
  const cardCls = isPrintMode ? 'print-slide-page' : 'preview-slide-card';
  const darkLogoSrc = (state.config && state.config.darkLogo) || 'sankara_logo_white_text.png';
  const lightLogoSrc = (state.config && state.config.lightLogo) || 'sankara_logo_official.png';
  const liveStamp = formatRealtimeDateTime(new Date());
  const ctx = getActiveYearContext();
  const visYears = ctx.visibleYears;
  const yi = ctx.yearIdx;
  const prevYi = Math.max(0, yi - 1);
  const yearRangeSub = `${visYears[0].replace('FY','FY20')} to ${ctx.activeFy.replace('FY','FY20')}`;
  const fmtCell = (v, dec) => (v === null || v === undefined || isNaN(Number(v))) ? '—' : (dec ? Number(v).toFixed(1) : Number(v).toLocaleString());

  const chunkDeck = (arr, size) => {
    if (!arr || arr.length === 0) return [];
    const out = [];
    for (let idx = 0; idx < arr.length; idx += size) out.push(arr.slice(idx, idx + size));
    return out;
  };
  const prevActionsHtmlDeck = getEffectivePrevActions(u.code, monthStr);
  const prevChunks = prevActionsHtmlDeck.length > 0 ? chunkDeck(prevActionsHtmlDeck, 6) : (includeEmptyPrev ? [[]] : []);
  const wellItemsAll = (r.well && r.well.length) ? r.well : [`Operational highlights pending entry for ${monthStr}.`];
  const wellChunks = chunkDeck(wellItemsAll, 4);
  const wrongItemsAll = (r.wrong && r.wrong.length) ? r.wrong : [`Setbacks & root causes pending entry for ${monthStr}.`];
  const wrongChunks = chunkDeck(wrongItemsAll, 4);
  const nextAll = Array.isArray(r.nextActions) ? r.nextActions : [];
  const nextChunks = nextAll.length > 0 ? chunkDeck(nextAll, 6) : [[]];
  const totalSlidesCount = 1 + prevChunks.length + 2 + wellChunks.length + wrongChunks.length + nextChunks.length;
  let slideCounter = 1;

  function slideFrame(anchorNum, slideNum, title, subtitle, bodyHtml) {
    return `
      <div id="preview-slide-${anchorNum}" class="${cardCls} bg-slate-50">
        <!-- Header Bar -->
        <div class="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between shrink-0 relative">
          <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-orange-500"></div>
          <div class="pl-2 min-w-0">
            <h4 class="text-xs sm:text-base font-black text-sank-navy leading-tight">${escSlideHtml(title)}</h4>
            <p class="text-[10px] sm:text-[11px] text-slate-500 font-medium truncate">${escSlideHtml(subtitle)}</p>
          </div>
          <img src="${escSlideHtml(lightLogoSrc)}" alt="Sankara Eye Foundation" class="h-7 sm:h-9 w-auto object-contain shrink-0 ml-2">
        </div>
        <!-- Slide Body -->
        <div class="flex-1 p-4 sm:p-6 overflow-hidden flex flex-col justify-between bg-slate-50">
          ${bodyHtml}
        </div>
        <!-- Slide Footer -->
        <div class="bg-sank-navy text-slate-300 px-4 sm:px-6 py-2 flex items-center justify-between text-[9px] sm:text-[10px] font-semibold shrink-0 gap-2">
          <span class="truncate">Sankara Eye Foundation, India &nbsp;|&nbsp; ${escSlideHtml(u.name)} &nbsp;|&nbsp; ${escSlideHtml(monthStr)} &nbsp;|&nbsp; Generated: ${escSlideHtml(liveStamp)}</span>
          <span class="text-orange-400 font-extrabold shrink-0">Slide ${slideNum} of ${totalSlidesCount}</span>
        </div>
      </div>`;
  }

  // SLIDE 1: COVER
  const slide1Cover = `
    <div id="preview-slide-1" class="${cardCls} bg-sank-navy text-white">
      <div class="absolute left-0 top-0 bottom-0 w-2.5 bg-orange-500"></div>
      <div class="flex-1 px-6 sm:px-10 py-6 sm:py-8 flex flex-col justify-between">
        <div class="flex items-start justify-between gap-2">
          <img src="${escSlideHtml(darkLogoSrc)}" alt="Sankara Eye Foundation" class="h-10 sm:h-16 w-auto object-contain">
          <span class="text-[10px] sm:text-[11px] font-bold bg-slate-800/80 border border-slate-700 text-orange-300 px-3 py-1 rounded-full shrink-0">Page 1 of ${totalSlidesCount} &bull; Cover</span>
        </div>
        <div class="my-auto py-4">
          <div class="text-[10px] sm:text-xs font-extrabold text-orange-400 uppercase tracking-[0.22em] mb-2">President Monthly Operational Review</div>
          <h2 class="text-2xl sm:text-4xl font-black text-white tracking-tight">${escSlideHtml(u.name)}</h2>
          <p class="text-xs sm:text-base text-slate-300 mt-2 font-medium">${escSlideHtml(u.city)}, ${escSlideHtml(u.state)} &nbsp;&bull;&nbsp; Review Period: <strong class="text-white">${escSlideHtml(monthStr)}</strong></p>
        </div>
        <div class="bg-[#132642] border border-[#1E3A5F] rounded-2xl px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-2">
          <div class="text-[11px] sm:text-sm font-bold text-white">
            Unit Head: <span class="text-orange-300">${escSlideHtml(u.head)}</span>
            &nbsp;&nbsp;|&nbsp;&nbsp; Status: <span class="text-emerald-300">${escSlideHtml(r.status)}</span>
            &nbsp;&nbsp;|&nbsp;&nbsp; Submitted: <span class="text-slate-200">${escSlideHtml(r.submittedDate || 'Pending Entry')}</span>
          </div>
          <div class="text-[10px] sm:text-[11px] font-semibold text-orange-300">
            <i class="fa-regular fa-clock mr-1"></i>Generated Live: ${escSlideHtml(liveStamp)}
          </div>
        </div>
      </div>
    </div>`;

  // PREVIOUS MONTH ACTION PLAN (PAGINATED)
  const slide2Prev = prevChunks.map((chunk, cIdx) => {
    slideCounter++;
    const partTag = prevChunks.length > 1 ? ` (${cIdx + 1}/${prevChunks.length})` : '';
    const rowsHtml = chunk.length > 0
      ? chunk.map((a, i) => {
          const stNorm = normalizeUnifiedActionStatus(a.status);
          const stCls = stNorm === 'Closed' ? 'bg-emerald-100 text-emerald-800' : stNorm === 'Submitted for Review' ? 'bg-purple-100 text-purple-800' : stNorm === 'In Progress' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700';
          const stLabel = stNorm + (stNorm === 'In Progress' && a.isDelayed ? ' (Delayed)' : '');
          const pendingSubHtml = formatLowTonePendingSubHTML({ ...a, status: stNorm });
          return `<tr class="border-b border-slate-200 bg-white">
            <td class="px-3 py-2 font-bold text-slate-400">${cIdx * 6 + i + 1}</td>
            <td class="px-3 py-2 font-bold text-slate-900"><div>${escSlideHtml(a.item)}</div>${pendingSubHtml}</td>
            <td class="px-3 py-2 text-slate-600">${escSlideHtml(a.owner)}</td>
            <td class="px-3 py-2 text-slate-600 whitespace-nowrap">${escSlideHtml(a.due)}</td>
            <td class="px-3 py-2"><span class="${stCls} text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap">${escSlideHtml(stLabel)}</span></td>
            <td class="px-3 py-2 text-slate-600">${escSlideHtml(a.remarks || '—')}</td>
          </tr>`;
        }).join('')
      : '<tr class="bg-white"><td colspan="6" class="px-3 py-4 text-center text-slate-400 text-xs">No prior-month or carried-over action plans pending.</td></tr>';
    return slideFrame(cIdx === 0 ? 2 : `2-${cIdx + 1}`, slideCounter, `Slide 1: Previous Month Action Plan — Closure Review${partTag}`, 'Rolling Accountability Loop: Last month action items reviewed first', `
      <div class="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
        <table class="w-full text-left border-collapse text-[11px]">
          <thead class="bg-sank-navy text-white text-[10px] uppercase tracking-wider">
            <tr><th class="px-3 py-2">#</th><th class="px-3 py-2">Action Item</th><th class="px-3 py-2">Owner</th><th class="px-3 py-2">Target</th><th class="px-3 py-2">Status</th><th class="px-3 py-2">Verification Remarks</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`);
  }).join('');

  // SLIDE 3: VOLUME KPIs + SVG CHART
  const volDefs = [
    ['Paying OP (OPD)', r.vol.op, r.budget?.vol?.op?.[yi] ?? null, false],
    ['New OP', r.vol.newOp, r.budget?.vol?.newOp?.[yi] ?? null, false],
    ['Paying IP Surgeries', r.vol.ip, r.budget?.vol?.ip?.[yi] ?? null, false],
    ['Non-Paying Surgeries (GoV)', r.vol.gov, r.budget?.vol?.gov?.[yi] ?? null, false],
    ['Camps', r.vol.camps || YEARS.map(() => null), r.budget?.vol?.camps?.[yi] ?? null, false],
    ['Camp Prod (Surg/Camp)', (r.vol.campProd || YEARS.map(() => null)).map(v => v == null ? null : Math.round(Number(v))), r.budget?.vol?.campProd?.[yi] ?? null, false]
  ];
  const s3TableRows = volDefs.map(([lbl, arr, budV, isDec]) => {
    const hasYoy = yi > 0 && arr[yi] != null && arr[prevYi] != null;
    const yoyNum = hasYoy ? (((arr[yi] - arr[prevYi]) / Math.max(1, arr[prevYi])) * 100) : null;
    const yoy = hasYoy ? ((yoyNum >= 0 ? '+' : '') + yoyNum.toFixed(1) + '%') : '—';
    const prevSliced = arr.slice(0, yi);
    return `<tr class="border-b border-slate-200 bg-white">
      <td class="px-2 py-1.5 font-extrabold text-slate-900 whitespace-nowrap">${escSlideHtml(lbl)}</td>
      ${prevSliced.map(v => `<td class="px-2 py-1.5 text-right text-slate-600">${fmtCell(v, isDec)}</td>`).join('')}
      <td class="px-2 py-1.5 text-right bg-orange-50/40 text-amber-900 font-semibold">${fmtCell(budV, isDec)}</td>
      <td class="px-2 py-1.5 text-right bg-orange-50 font-black text-orange-700">${fmtCell(arr[yi], isDec)}</td>
      <td class="px-2 py-1.5 text-right">${renderPctAchievedBadge(arr[yi], budV, true)}</td>
      <td class="px-2 py-1.5 text-right font-extrabold ${hasYoy ? getYoyTierTextClass(yoyNum) : 'text-slate-400'}">${yoy}</td>
    </tr>`;
  }).join('');
  const volSvg = build6YearChartSvg(visYears, [
    { name: 'Paying OP', color: '#1E40AF', values: r.vol.op.slice(0, yi + 1) },
    { name: 'New OP', color: '#059669', values: r.vol.newOp.slice(0, yi + 1) },
    { name: 'Paying IP', color: '#F58220', values: r.vol.ip.slice(0, yi + 1) },
    { name: 'Non-Paying', color: '#7C3AED', values: r.vol.gov.slice(0, yi + 1) }
  ]);
  slideCounter++;
  const volGridCls = isPrintMode ? 'grid grid-cols-12 gap-4 items-center my-auto' : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-center my-auto';
  const volTblColCls = isPrintMode ? 'col-span-7' : 'lg:col-span-7';
  const volChartColCls = isPrintMode ? 'col-span-5' : 'lg:col-span-5';
  const slide3Vol = slideFrame(3, slideCounter, `Slide 2: Volume KPIs — ${visYears.length}-Year Same-Month Trend`, `${yearRangeSub} Comparison (with Budget & % Achieved)`, `
    <div class="${volGridCls}">
      <div class="${volTblColCls} bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
        <table class="w-full text-left border-collapse text-[10px]">
          <thead class="bg-sank-navy text-white text-[9px] uppercase">
            <tr><th class="px-2 py-2">KPI</th>${visYears.slice(0, -1).map(y=>`<th class="px-2 py-2 text-right">${y}</th>`).join('')}<th class="px-2 py-2 text-right">Budget</th><th class="px-2 py-2 text-right">${visYears[yi]} (Act)</th><th class="px-2 py-2 text-right">% Ach.</th><th class="px-2 py-2 text-right">YoY %</th></tr>
          </thead>
          <tbody>${s3TableRows}</tbody>
        </table>
      </div>
      <div class="${volChartColCls}">${volSvg}</div>
    </div>`);

  // SLIDE 4: FINANCIALS + SVG CHART
  const mBadgeSlide = getMoneyUnitBadgeLabel();
  const finDefs = [
    [`OP Rev (${mBadgeSlide})`, r.fin.opRev, r.budget?.fin?.opRev?.[yi] ?? null, true],
    ['OP Real (₹)', r.fin.opReal, r.budget?.fin?.opReal?.[yi] ?? null, false],
    [`IP Rev (${mBadgeSlide})`, r.fin.ipRev, r.budget?.fin?.ipRev?.[yi] ?? null, true],
    ['IP Real (₹)', r.fin.ipReal, r.budget?.fin?.ipReal?.[yi] ?? null, false],
    [`Pharm (${mBadgeSlide})`, r.fin.pharm, r.budget?.fin?.pharm?.[yi] ?? null, true],
    [`Optical (${mBadgeSlide})`, r.fin.opt, r.budget?.fin?.opt?.[yi] ?? null, true],
    [`DBCS (${mBadgeSlide})`, r.fin.dbcs || YEARS.map(() => null), r.budget?.fin?.dbcs?.[yi] ?? null, true]
  ];
  const s4TableRows = finDefs.map(([lbl, arr, budV, isMoney]) => {
    const hasYoy = yi > 0 && arr[yi] != null && arr[prevYi] != null;
    const yoyNum = hasYoy ? (((arr[yi] - arr[prevYi]) / Math.max(1, arr[prevYi])) * 100) : null;
    const yoy = hasYoy ? ((yoyNum >= 0 ? '+' : '') + yoyNum.toFixed(1) + '%') : '—';
    const prevSliced = arr.slice(0, yi);
    return `<tr class="border-b border-slate-200 bg-white">
      <td class="px-2 py-1.5 font-extrabold text-slate-900 whitespace-nowrap">${escSlideHtml(lbl)}</td>
      ${prevSliced.map(v => `<td class="px-2 py-1.5 text-right text-slate-600">${isMoney ? formatMoneyValue(v, false) : fmtCell(v, false)}</td>`).join('')}
      <td class="px-2 py-1.5 text-right bg-orange-50/40 text-amber-900 font-semibold">${isMoney ? formatMoneyValue(budV, false) : fmtCell(budV, false)}</td>
      <td class="px-2 py-1.5 text-right bg-orange-50 font-black text-orange-700">${isMoney ? formatMoneyValue(arr[yi], false) : fmtCell(arr[yi], false)}</td>
      <td class="px-2 py-1.5 text-right">${renderPctAchievedBadge(arr[yi], budV, true)}</td>
      <td class="px-2 py-1.5 text-right font-extrabold ${hasYoy ? getYoyTierTextClass(yoyNum) : 'text-slate-400'}">${yoy}</td>
    </tr>`;
  }).join('');
  const finSvg = build6YearChartSvg(visYears, [
    { name: 'IP Rev', color: '#0B192C', values: r.fin.ipRev.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)) },
    { name: 'OP Rev', color: '#F58220', values: r.fin.opRev.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)) },
    { name: 'Pharm', color: '#059669', values: r.fin.pharm.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)) },
    { name: 'Optical', color: '#2563EB', values: r.fin.opt.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)) },
    { name: 'DBCS', color: '#DB2777', values: (r.fin.dbcs || YEARS.map(() => null)).slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)) }
  ]);
  slideCounter++;
  const slide4Fin = slideFrame(4, slideCounter, `Slide 3: Financial & Realisation Performance (${yearRangeSub}) • ${mBadgeSlide}`, 'OP/IP Revenue, OP/IP Realisation, Pharmacy, Optical, DBCS & Budget % Ach.', `
    <div class="${volGridCls}">
      <div class="${volTblColCls} bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
        <table class="w-full text-left border-collapse text-[9.5px]">
          <thead class="bg-sank-navy text-white text-[9px] uppercase">
            <tr><th class="px-2 py-2">Metric</th>${visYears.slice(0, -1).map(y=>`<th class="px-2 py-2 text-right">${y}</th>`).join('')}<th class="px-2 py-2 text-right">Budget</th><th class="px-2 py-2 text-right">${visYears[yi]} (Act)</th><th class="px-2 py-2 text-right">% Ach.</th><th class="px-2 py-2 text-right">YoY %</th></tr>
          </thead>
          <tbody>${s4TableRows}</tbody>
        </table>
      </div>
      <div class="${volChartColCls}">${finSvg}</div>
    </div>`);

  // WHAT WENT WELL (PAGINATED)
  const slide5Well = wellChunks.map((chunk, cIdx) => {
    slideCounter++;
    const partTag = wellChunks.length > 1 ? ` (${cIdx + 1}/${wellChunks.length})` : '';
    const wellCards = chunk.map(txt => `
      <div class="bg-white border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-3 shadow-xs">
        <span class="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-black shrink-0"><i class="fa-solid fa-check"></i></span>
        <span class="text-xs sm:text-sm font-bold text-emerald-950">${escSlideHtml(txt)}</span>
      </div>`).join('');
    return slideFrame(cIdx === 0 ? 5 : `5-${cIdx + 1}`, slideCounter, `Slide 4: What Went Well — Operational Highlights${partTag}`, `${u.name} • ${monthStr}`, `
      <div class="space-y-3 my-auto">${wellCards}</div>`);
  }).join('');

  // SETBACKS (PAGINATED)
  const slide6Wrong = wrongChunks.map((chunk, cIdx) => {
    slideCounter++;
    const partTag = wrongChunks.length > 1 ? ` (${cIdx + 1}/${wrongChunks.length})` : '';
    const wrongCards = chunk.map(txt => `
      <div class="bg-white border border-rose-200 rounded-xl px-4 py-3 flex items-center gap-3 shadow-xs">
        <span class="w-6 h-6 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-xs font-black shrink-0">!</span>
        <span class="text-xs sm:text-sm font-bold text-rose-950">${escSlideHtml(txt)}</span>
      </div>`).join('');
    return slideFrame(cIdx === 0 ? 6 : `6-${cIdx + 1}`, slideCounter, `Slide 5: What Went Wrong / Setbacks & Root Causes${partTag}`, `${u.name} • ${monthStr}`, `
      <div class="space-y-3 my-auto">${wrongCards}</div>`);
  }).join('');

  // NEXT MONTH PLAN (PAGINATED)
  const slide7Next = nextChunks.map((chunk, cIdx) => {
    slideCounter++;
    const partTag = nextChunks.length > 1 ? ` (${cIdx + 1}/${nextChunks.length})` : '';
    const nextRowsHtml = chunk.length > 0
      ? chunk.map((a, i) => `
        <tr class="border-b border-slate-200 bg-white">
          <td class="px-3 py-2 font-bold text-slate-400">${cIdx * 6 + i + 1}</td>
          <td class="px-3 py-2 font-bold text-slate-900">${escSlideHtml(a.item)}</td>
          <td class="px-3 py-2 text-slate-600">${escSlideHtml(a.owner)}</td>
          <td class="px-3 py-2 text-slate-600 whitespace-nowrap">${escSlideHtml(a.due)}</td>
          <td class="px-3 py-2 font-extrabold text-orange-600">${escSlideHtml(a.impact)}</td>
          <td class="px-3 py-2 font-bold text-slate-700 whitespace-nowrap">${escSlideHtml(normalizeUnifiedActionStatus(a.status || 'Not Started'))}</td>
        </tr>`).join('')
      : '<tr class="bg-white"><td colspan="6" class="px-3 py-4 text-center text-slate-400 text-xs">No next-month mitigation plan submitted yet.</td></tr>';
    return slideFrame(cIdx === 0 ? 7 : `7-${cIdx + 1}`, slideCounter, `Slide 6: Next Month Action Plan (Becomes Slide 1 Next Cycle)${partTag}`, 'Mitigation commitments & ownership for next monthly review', `
      <div class="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
        <table class="w-full text-left border-collapse text-[11px]">
          <thead class="bg-sank-navy text-white text-[10px] uppercase tracking-wider">
            <tr><th class="px-3 py-2">#</th><th class="px-3 py-2">Mitigation Action Item</th><th class="px-3 py-2">Owner</th><th class="px-3 py-2">Target Date</th><th class="px-3 py-2">Expected Impact</th><th class="px-3 py-2">Status</th></tr>
          </thead>
          <tbody>${nextRowsHtml}</tbody>
        </table>
      </div>`);
  }).join('');

  return slide1Cover + slide2Prev + slide3Vol + slide4Fin + slide5Well + slide6Wrong + slide7Next;
}

function renderSlidesPreviewModalContent() {
  const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
  const r = getReport(u.code, state.month);
  const badge = document.getElementById('prev-unit-badge');
  if (badge) badge.textContent = `${u.name} (${state.month})`;
  const prevMonthSel = document.getElementById('preview-month-select');
  const cfg = state.config || DEFAULT_CONFIG;
  if (prevMonthSel && cfg.months) {
    const activeFy = document.getElementById('fy-select')?.value || 'FY26-27';
    prevMonthSel.innerHTML = buildPeriodDropdownHTML(cfg.months, activeFy);
    prevMonthSel.value = state.month;
  }
  const container = document.getElementById('slides-preview-container');
  if (container) container.innerHTML = build7SlideDeckHTML(u, r, state.month, false);
  updateLiveClockDisplays();
}

function openSlidesPreviewModal() {
  ensureRealtimeMonthOption();
  renderSlidesPreviewModalContent();
  openModal('pptx-preview-modal');
}

function changePreviewMonth(m) {
  changeMonth(m);
}

function scrollToPreviewSlide(num) {
  const target = document.getElementById('preview-slide-' + num);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function executeDeckPrint() {
  const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
  const r = getReport(u.code, state.month);
  const prevList = getEffectivePrevActions(u.code, state.month);
  let includeEmptyPrev = true;
  if (prevList.length === 0 && typeof confirm === 'function') {
    includeEmptyPrev = confirm('Previous Month Action Plan — Closure Review has no data for this period. Click OK to include an empty slide, or Cancel to skip it when printing.');
  }
  const printRoot = document.getElementById('print-deck-root');
  if (!printRoot) { window.print(); return; }
  printRoot.innerHTML = build7SlideDeckHTML(u, r, state.month, true, { includeEmptyPrev });
  document.body.classList.add('printing-slides-deck');

  const cleanup = () => {
    document.body.classList.remove('printing-slides-deck');
    printRoot.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 1500);
  }, 120);
}

function printPreviewDeck() {
  executeDeckPrint();
}

function printCurrentUnitDeck() {
  executeDeckPrint();
}

// ==================== BHARATH BALASUBRAMANIAM EXECUTIVE PLANNER & DAILY REMINDERS ====================
let bharathPlannerView = 'board'; // 'board' | 'timeline' | 'calendar' | 'weekly' | 'daily'
let bharathPlannerBoardGroup = 'status'; // 'status' | 'bucket'
let bharathPlannerStatusFilter = 'ALL'; // 'ALL' | 'OVERDUE' | 'TODAY' | 'Not Started' | 'In Progress' | 'Waiting / Blocked' | 'Completed'
let bharathPlannerSearch = '';
let bharathPlannerFocusDate = '';
let bharathPlannerCalMonth = '';
let bharathDigestChannel = 'whatsapp';
let bharathModalSubtasks = [];
let bharathPlannerTargetUserId = '';

function getBharathTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysToIso(isoStr, days) {
  const parts = String(isoStr || getBharathTodayIso()).split('-').map(Number);
  const dt = new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
  dt.setDate(dt.getDate() + Number(days || 0));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function formatBharathShortDate(isoStr) {
  if (!isoStr) return 'No Date';
  const [y, m, d] = String(isoStr).split('-').map(Number);
  if (!y || !m || !d) return isoStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function getDefaultBharathTodos() {
  const today = getBharathTodayIso();
  return [
    {
      id: 'BT-101',
      ownerId: 'USR-000193',
      title: 'Review Critical & Watchlist Hospital Units (<90% Budget / PY)',
      bucket: "Today's Focus",
      status: 'In Progress',
      priority: 'Urgent',
      startDate: addDaysToIso(today, -1),
      dueDate: today,
      reminderTime: '09:30',
      repeat: 'Daily',
      unitCode: 'ALL',
      channel: 'All',
      notes: 'Focus on Optical & Non-Paying (GoV) gaps across Watchlist and Critical units before Leadership review.',
      subtasks: [
        { id: 'BST-1', title: 'Check Coimbatore & Bangalore Optical realisation drop', done: true, dueDate: today },
        { id: 'BST-2', title: 'Follow up on DBCS Collection actuals entry across all units', done: false, dueDate: today },
        { id: 'BST-3', title: 'Assign mitigation owners on Focus Areas tab', done: false, dueDate: addDaysToIso(today, 1) }
      ]
    },
    {
      id: 'BT-102',
      ownerId: 'USR-000193',
      title: 'Weekly Executive Sync with Unit Heads — Pending Action Closures',
      bucket: 'Hospital Reviews',
      status: 'Not Started',
      priority: 'High',
      startDate: today,
      dueDate: addDaysToIso(today, 3),
      reminderTime: '11:00',
      repeat: 'Weekly',
      unitCode: 'CBE',
      channel: 'WhatsApp',
      notes: 'Verify Slide 1 carryover closure remarks from Anand, Indore, and Kanpur.',
      subtasks: [
        { id: 'BST-4', title: 'Confirm Slide 5 What Went Wrong root causes updated', done: false, dueDate: addDaysToIso(today, 2) },
        { id: 'BST-5', title: 'Share pre-read summary on WhatsApp / Email', done: false, dueDate: addDaysToIso(today, 3) }
      ]
    },
    {
      id: 'BT-103',
      ownerId: 'USR-000193',
      title: 'Prepare Quarterly Leadership Council Deck & FY26-27 Capex Notes',
      bucket: 'Leadership & Strategy',
      status: 'In Progress',
      priority: 'Medium',
      startDate: addDaysToIso(today, -2),
      dueDate: addDaysToIso(today, 5),
      reminderTime: '16:00',
      repeat: 'None',
      unitCode: 'ALL',
      channel: 'Email',
      notes: 'Consolidate 5-year rolling trends from Network Matrix KPI deep analytics.',
      subtasks: [
        { id: 'BST-6', title: 'Export Volume & Revenue KPI comparisons (Budget vs Actual)', done: true, dueDate: today },
        { id: 'BST-7', title: 'Draft executive notes for Dr. Ramani & EC members', done: false, dueDate: addDaysToIso(today, 5) }
      ]
    }
  ];
}

function getBharathTodoList() {
  if (!Array.isArray(state.bharathTodos)) state.bharathTodos = getDefaultBharathTodos();
  return state.bharathTodos;
}

function getActiveExecPlannerOwnerId() {
  const cur = state.currentUser;
  if (!cur) return '';
  if (!isSuperAdminUser(cur)) return cur.id;
  const eligible = (state.users || []).filter(u => u && u.status === 'Active' && canUserAccessBharathPlanner(u));
  if (bharathPlannerTargetUserId && eligible.some(u => u.id === bharathPlannerTargetUserId)) {
    return bharathPlannerTargetUserId;
  }
  const defOwner = eligible.find(u => isBharathDefaultPlannerOwner(u));
  return defOwner ? defOwner.id : cur.id;
}

function setExecPlannerTargetUser(userId) {
  if (!isSuperAdminUser(state.currentUser)) return;
  bharathPlannerTargetUserId = userId || '';
  updateBharathPlannerNavCount();
  renderBharathPlanner();
}

function getScopedBharathTodos(explicitOwnerId) {
  const targetOwnerId = explicitOwnerId || getActiveExecPlannerOwnerId();
  const list = getBharathTodoList();
  if (!targetOwnerId) return list;
  return list.filter(t => (t && (t.ownerId || 'USR-000193')) === targetOwnerId);
}

function classifyBharathTaskTiming(t, refDate) {
  const today = refDate || getBharathTodayIso();
  if (!t || t.status === 'Completed') return 'COMPLETED';
  if (t.dueDate && t.dueDate < today) return 'OVERDUE';
  if (t.dueDate === today || (t.startDate && t.dueDate && t.startDate <= today && t.dueDate >= today)) return 'TODAY';
  return 'UPCOMING';
}

function updateBharathPlannerNavCount(user) {
  const badge = document.getElementById('tab-bharath-due-count');
  if (!badge) return;
  const targetUser = user || state.currentUser;
  if (!canUserAccessBharathPlanner(targetUser)) {
    badge.classList.add('hidden');
    return;
  }
  const today = getBharathTodayIso();
  const ownerId = isSuperAdminUser(targetUser) ? getActiveExecPlannerOwnerId() : (targetUser && targetUser.id);
  const todos = getScopedBharathTodos(ownerId);
  const urgentCnt = todos.filter(t => {
    if (!t || t.status === 'Completed') return false;
    return (t.dueDate && t.dueDate <= today) || t.repeat === 'Daily';
  }).length;
  badge.textContent = String(urgentCnt);
  badge.classList.toggle('hidden', urgentCnt === 0);
}

function setBharathPlannerView(v) {
  bharathPlannerView = v || 'board';
  renderBharathPlanner();
}

function setBharathPlannerStatusFilter(st) {
  bharathPlannerStatusFilter = (bharathPlannerStatusFilter === st && st !== 'ALL') ? 'ALL' : st;
  renderBharathPlanner();
}

function stepBharathFocusDate(deltaDays) {
  const cur = bharathPlannerFocusDate || getBharathTodayIso();
  if (deltaDays === 0) {
    const today = getBharathTodayIso();
    bharathPlannerFocusDate = today;
    bharathPlannerCalMonth = today.slice(0, 7);
  } else {
    const next = addDaysToIso(cur, deltaDays);
    bharathPlannerFocusDate = next;
    bharathPlannerCalMonth = next.slice(0, 7);
  }
  renderBharathPlanner();
}

function stepBharathCalMonth(deltaMonths) {
  const cur = bharathPlannerCalMonth || getBharathTodayIso().slice(0, 7);
  const [y, m] = cur.split('-').map(Number);
  const dt = new Date(y, (m - 1) + deltaMonths, 1);
  bharathPlannerCalMonth = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  renderBharathPlanner();
}

function selectBharathCalendarDate(isoDate) {
  bharathPlannerFocusDate = isoDate;
  bharathPlannerCalMonth = isoDate.slice(0, 7);
  renderBharathPlanner();
}

function toggleBharathSubtaskInline(taskId, subId) {
  const t = getBharathTodoList().find(x => x.id === taskId);
  if (!t || !Array.isArray(t.subtasks)) return;
  const sub = t.subtasks.find(s => s.id === subId);
  if (!sub) return;
  sub.done = !sub.done;
  if (t.subtasks.length > 0 && t.subtasks.every(s => s.done)) {
    t.status = 'Completed';
  } else if (t.status === 'Not Started' && t.subtasks.some(s => s.done)) {
    t.status = 'In Progress';
  } else if (t.status === 'Completed' && !sub.done) {
    t.status = 'In Progress';
  }
  saveState(true);
  updateBharathPlannerNavCount();
  renderBharathPlanner();
}

function updateBharathTaskStatusQuick(taskId, newStatus) {
  const t = getBharathTodoList().find(x => x.id === taskId);
  if (!t) return;
  t.status = newStatus;
  if (newStatus === 'Completed' && Array.isArray(t.subtasks)) {
    t.subtasks.forEach(s => { s.done = true; });
  }
  saveState(true);
  updateBharathPlannerNavCount();
  renderBharathPlanner();
  if (typeof showToast === 'function') showToast(`Task updated to "${newStatus}"`);
}

function deleteBharathTask(taskId) {
  const list = getBharathTodoList();
  const idx = list.findIndex(x => x.id === taskId);
  if (idx === -1) return;
  const title = list[idx].title || 'this task';
  if (typeof confirm === 'function' && !confirm(`Are you sure you want to delete "${title}"?`)) return;
  list.splice(idx, 1);
  saveState(true);
  updateBharathPlannerNavCount();
  renderBharathPlanner();
  if (typeof showToast === 'function') showToast('Task deleted from planner.');
}

function populateBharathUnitDropdown(selectedVal) {
  const sel = document.getElementById('btask-unit');
  if (!sel) return;
  const opts = ['<option value="ALL">All Units (Network-wide)</option>']
    .concat(getActiveUnits().map(u => `<option value="${escSlideHtml(u.code)}">${escSlideHtml(u.name)} (${escSlideHtml(u.code)})</option>`));
  sel.innerHTML = opts.join('');
  sel.value = selectedVal || 'ALL';
}

function renderBharathModalSubtaskRows() {
  const wrap = document.getElementById('btask-subtasks-list');
  if (!wrap) return;
  if (!bharathModalSubtasks.length) {
    wrap.innerHTML = '<div class="text-[11px] text-slate-400 italic">No subtasks added yet. Click "+ Add Subtask" to break this into actionable steps.</div>';
    return;
  }
  wrap.innerHTML = bharathModalSubtasks.map((s, idx) => `
    <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-2">
      <input type="checkbox" ${s.done ? 'checked' : ''} onchange="bharathModalSubtasks[${idx}].done=this.checked" class="rounded text-teal-600">
      <input type="text" value="${escSlideHtml(s.title)}" oninput="bharathModalSubtasks[${idx}].title=this.value" placeholder="Subtask step..." class="flex-1 min-w-[160px] text-xs font-semibold text-slate-800 border-0 focus:outline-none">
      <input type="date" value="${escSlideHtml(s.dueDate || '')}" oninput="bharathModalSubtasks[${idx}].dueDate=this.value" class="text-[11px] font-bold text-slate-600 border border-slate-200 rounded-lg px-2 py-1">
      <button type="button" onclick="removeBharathModalSubtaskRow(${idx})" title="Remove Subtask" class="text-rose-500 hover:text-rose-700 px-1.5 py-1 text-xs"><i class="fa-solid fa-trash-can"></i></button>
    </div>
  `).join('');
}

function addBharathModalSubtaskRow() {
  const dueDef = document.getElementById('btask-due')?.value || getBharathTodayIso();
  bharathModalSubtasks.push({ id: 'BST-' + Date.now() + '-' + Math.floor(Math.random() * 99), title: '', done: false, dueDate: dueDef });
  renderBharathModalSubtaskRows();
}

function removeBharathModalSubtaskRow(idx) {
  if (typeof confirm === 'function' && bharathModalSubtasks[idx]?.title && !confirm('Delete this subtask?')) return;
  bharathModalSubtasks.splice(idx, 1);
  renderBharathModalSubtaskRows();
}

function openBharathTaskModal(taskId, presetDateIso) {
  if (!canUserAccessBharathPlanner(state.currentUser)) return;
  const today = presetDateIso || getBharathTodayIso();
  const existing = taskId ? getBharathTodoList().find(x => x.id === taskId) : null;
  document.getElementById('btask-modal-title').textContent = existing ? 'Edit To-Do & Subtasks' : 'New To-Do / Executive Action';
  document.getElementById('btask-id').value = existing ? existing.id : '';
  document.getElementById('btask-title').value = existing ? (existing.title || '') : '';
  document.getElementById('btask-bucket').value = existing ? (existing.bucket || "Today's Focus") : "Today's Focus";
  document.getElementById('btask-status').value = existing ? (existing.status || 'Not Started') : 'Not Started';
  document.getElementById('btask-priority').value = existing ? (existing.priority || 'Medium') : 'High';
  document.getElementById('btask-start').value = existing ? (existing.startDate || today) : today;
  document.getElementById('btask-due').value = existing ? (existing.dueDate || today) : today;
  document.getElementById('btask-time').value = existing ? (existing.reminderTime || '09:30') : '09:30';
  document.getElementById('btask-repeat').value = existing ? (existing.repeat || 'None') : 'None';
  document.getElementById('btask-channel').value = existing ? (existing.channel || 'All') : 'All';
  document.getElementById('btask-notes').value = existing ? (existing.notes || '') : '';
  populateBharathUnitDropdown(existing ? (existing.unitCode || 'ALL') : 'ALL');
  bharathModalSubtasks = existing && Array.isArray(existing.subtasks)
    ? existing.subtasks.map(s => ({ ...s }))
    : [];
  renderBharathModalSubtaskRows();
  openModal('bharath-task-modal');
}

function saveBharathTaskForm(evt) {
  evt.preventDefault();
  const id = (document.getElementById('btask-id').value || '').trim();
  const title = (document.getElementById('btask-title').value || '').trim();
  if (!title) return;
  const startDate = document.getElementById('btask-start').value || getBharathTodayIso();
  const dueDate = document.getElementById('btask-due').value || startDate;
  const cleanSubtasks = bharathModalSubtasks
    .map(s => ({ ...s, title: String(s.title || '').trim() }))
    .filter(s => s.title.length > 0);
  const list = getBharathTodoList();
  const idx = id ? list.findIndex(x => x.id === id) : -1;
  const ownerId = (idx >= 0 && list[idx].ownerId) ? list[idx].ownerId : (getActiveExecPlannerOwnerId() || 'USR-000193');
  const item = {
    id: id || ('BT-' + Date.now()),
    ownerId,
    title,
    bucket: document.getElementById('btask-bucket').value || "Today's Focus",
    status: document.getElementById('btask-status').value || 'Not Started',
    priority: document.getElementById('btask-priority').value || 'Medium',
    startDate: startDate <= dueDate ? startDate : dueDate,
    dueDate,
    reminderTime: document.getElementById('btask-time').value || '09:30',
    repeat: document.getElementById('btask-repeat').value || 'None',
    unitCode: document.getElementById('btask-unit').value || 'ALL',
    channel: document.getElementById('btask-channel').value || 'All',
    notes: (document.getElementById('btask-notes').value || '').trim(),
    subtasks: cleanSubtasks
  };
  if (idx >= 0) list[idx] = item;
  else list.unshift(item);
  saveState(true);
  updateBharathPlannerNavCount();
  closeModal('bharath-task-modal');
  renderBharathPlanner();
  if (typeof showToast === 'function') showToast(idx >= 0 ? 'Task updated.' : 'Added to Executive Planner.');
}

function buildBharathDailyDigestPayload(channel) {
  const ch = channel || bharathDigestChannel || 'whatsapp';
  const today = getBharathTodayIso();
  const todayNice = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const todos = getScopedBharathTodos();
  const overdue = todos.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate < today);
  const dueToday = todos.filter(t => t.status !== 'Completed' && (t.dueDate === today || t.repeat === 'Daily'));
  const inProgOther = todos.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate > today && t.repeat !== 'Daily');
  const b = (txt) => ch === 'whatsapp' ? `*${txt}*` : ch === 'telegram' ? `**${txt}**` : txt.toUpperCase();
  const fmtTaskLine = (t, idx) => {
    const openSubs = (t.subtasks || []).filter(s => !s.done);
    const subTag = (t.subtasks && t.subtasks.length)
      ? ` [${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} subtasks]`
      : '';
    const unitTag = t.unitCode && t.unitCode !== 'ALL' ? ` (${t.unitCode})` : '';
    let line = `${idx + 1}. ${t.title}${unitTag} — Status: ${t.status} | Priority: ${t.priority} | Due: ${formatBharathShortDate(t.dueDate)} @ ${t.reminderTime || '09:30'}${subTag}`;
    if (openSubs.length > 0) {
      line += '\n' + openSubs.map(s => `   - [ ] ${s.title}`).join('\n');
    }
    return line;
  };
  const lines = [
    b(`Sankara Operational Excellence — Daily Action Plan & Reminders`),
    `Date: ${todayNice}`,
    ''
  ];
  lines.push(b(`OVERDUE PENDING (${overdue.length}):`));
  lines.push(overdue.length ? overdue.map(fmtTaskLine).join('\n') : 'None');
  lines.push('');
  lines.push(b(`TODAY'S ACTION PLAN & DAILY TO-DO (${dueToday.length}):`));
  lines.push(dueToday.length ? dueToday.map(fmtTaskLine).join('\n') : 'All tasks for today cleared!');
  lines.push('');
  lines.push(b(`UPCOMING / IN-PROGRESS TRACKER (${inProgOther.length}):`));
  lines.push(inProgOther.length ? inProgOther.slice(0, 8).map(fmtTaskLine).join('\n') : 'No upcoming open tasks.');
  return {
    channel: ch,
    subject: `Sankara Operational Excellence — Daily Action Plan & Pending Reminders (${todayNice})`,
    text: lines.join('\n'),
    counts: { overdue: overdue.length, dueToday: dueToday.length, upcoming: inProgOther.length }
  };
}

function switchBharathDigestChannel(ch) {
  bharathDigestChannel = ch || 'whatsapp';
  const payload = buildBharathDailyDigestPayload(bharathDigestChannel);
  const ta = document.getElementById('bdigest-preview-text');
  if (ta) ta.value = payload.text;
  const tabs = [
    ['whatsapp', 'bg-emerald-600 text-white'],
    ['telegram', 'bg-sky-600 text-white'],
    ['email', 'bg-[#0F4C5C] text-white']
  ];
  tabs.forEach(([k, actCls]) => {
    const btn = document.getElementById('bdigest-tab-' + k);
    if (btn) btn.className = 'px-3 py-1.5 rounded-lg transition ' + (k === bharathDigestChannel ? actCls : 'text-slate-700 hover:bg-white');
  });
  const lnk = document.getElementById('bdigest-direct-send-link');
  if (lnk) {
    if (bharathDigestChannel === 'whatsapp') {
      lnk.href = `https://wa.me/?text=${encodeURIComponent(payload.text)}`;
      lnk.className = 'px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition inline-flex items-center gap-1.5';
      lnk.innerHTML = '<i class="fa-brands fa-whatsapp"></i><span>Open WhatsApp</span>';
    } else if (bharathDigestChannel === 'telegram') {
      lnk.href = `https://t.me/share/url?url=${encodeURIComponent('https://sankaraeye.com')}&text=${encodeURIComponent(payload.text)}`;
      lnk.className = 'px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition inline-flex items-center gap-1.5';
      lnk.innerHTML = '<i class="fa-brands fa-telegram"></i><span>Open Telegram</span>';
    } else {
      lnk.href = `mailto:bharath@sankaraeye.com?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.text)}`;
      lnk.className = 'px-4 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3a46] text-white text-xs font-extrabold transition inline-flex items-center gap-1.5';
      lnk.innerHTML = '<i class="fa-solid fa-envelope"></i><span>Open Email Draft</span>';
    }
  }
}

function openBharathDigestModal(ch) {
  bharathDigestChannel = ch || bharathDigestChannel || 'whatsapp';
  switchBharathDigestChannel(bharathDigestChannel);
  openModal('bharath-digest-modal');
}

function copyBharathDigestMessage() {
  const ta = document.getElementById('bdigest-preview-text');
  if (!ta) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(ta.value).then(() => {
      if (typeof showToast === 'function') showToast('Daily reminder digest copied to clipboard.');
    }).catch(() => {
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
    });
  } else {
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    if (typeof showToast === 'function') showToast('Daily reminder digest copied.');
  }
}

function enableBharathBrowserReminders() {
  const payload = buildBharathDailyDigestPayload('email');
  const summary = `Pending Today: ${payload.counts.dueToday} | Overdue: ${payload.counts.overdue}`;
  if (typeof Notification === 'undefined') {
    if (typeof showToast === 'function') showToast(`In-App Reminder Active — ${summary}`);
    return;
  }
  if (Notification.permission === 'granted') {
    try { new Notification('Sankara Operational Excellence — Daily Reminder', { body: summary }); } catch (e) {}
    if (typeof showToast === 'function') showToast(`Notification sent: ${summary}`);
  } else if (Notification.permission !== 'denied' && Notification.requestPermission) {
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') {
        try { new Notification('Sankara Operational Excellence — Daily Reminder', { body: summary }); } catch (e) {}
      }
      if (typeof showToast === 'function') showToast(`Reminder alerts ${perm === 'granted' ? 'enabled' : 'updated in-app'}.`);
    });
  } else {
    if (typeof showToast === 'function') showToast(`In-App Reminder Banner Active — ${summary}`);
  }
}

function renderBharathTaskCardHtml(t, today) {
  const timing = classifyBharathTaskTiming(t, today);
  const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
  const doneSubs = subs.filter(s => s.done).length;
  const subPct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : (t.status === 'Completed' ? 100 : 0);
  const priCls = t.priority === 'Urgent' ? 'bg-rose-50 text-rose-700 border-rose-200'
    : t.priority === 'High' ? 'bg-amber-50 text-amber-800 border-amber-200'
    : t.priority === 'Medium' ? 'bg-sky-50 text-sky-800 border-sky-200'
    : 'bg-slate-100 text-slate-600 border-slate-200';
  const timingBadge = timing === 'OVERDUE' ? '<span class="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-black">OVERDUE</span>'
    : timing === 'TODAY' ? '<span class="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[9.5px] font-black">TODAY</span>'
    : '';
  return `
    <div class="bg-white border ${timing === 'OVERDUE' ? 'border-rose-300' : 'border-slate-200'} rounded-2xl p-3.5 shadow-2xs space-y-2.5">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5 mb-1">
            ${timingBadge}
            <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${priCls}">${escSlideHtml(t.priority)}</span>
            <span class="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-violet-50 text-violet-800 border border-violet-200">${escSlideHtml(t.bucket)}</span>
            ${t.unitCode && t.unitCode !== 'ALL' ? `<span class="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-slate-100 text-slate-700">${escSlideHtml(t.unitCode)}</span>` : ''}
          </div>
          <h5 class="text-xs font-extrabold ${t.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'} leading-snug">${escSlideHtml(t.title)}</h5>
          ${t.notes ? `<p class="text-[11px] text-slate-500 mt-1 line-clamp-2">${escSlideHtml(t.notes)}</p>` : ''}
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="openBharathTaskModal('${t.id}')" title="Edit Task & Subtasks" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 flex items-center justify-center text-[11px]"><i class="fa-solid fa-pen"></i></button>
          <button type="button" onclick="deleteBharathTask('${t.id}')" title="Delete Task" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-700 flex items-center justify-center text-[11px]"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 font-semibold">
        <span><i class="fa-regular fa-calendar mr-1 text-teal-600"></i>${formatBharathShortDate(t.startDate)} &rarr; <strong class="${timing === 'OVERDUE' ? 'text-rose-700' : 'text-slate-800'}">${formatBharathShortDate(t.dueDate)}</strong></span>
        <span><i class="fa-regular fa-bell mr-1 text-amber-600"></i>${escSlideHtml(t.reminderTime || '09:30')}${t.repeat && t.repeat !== 'None' ? ` &bull; ${escSlideHtml(t.repeat)}` : ''}</span>
      </div>

      ${subs.length > 0 ? `
        <div class="bg-slate-50 border border-slate-100 rounded-xl p-2 space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-bold text-slate-600">
            <span>Subtasks (${doneSubs}/${subs.length})</span>
            <span>${subPct}%</span>
          </div>
          <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div class="h-full ${subPct === 100 ? 'bg-emerald-500' : 'bg-[#0F4C5C]'} transition-all" style="width:${subPct}%"></div>
          </div>
          <div class="space-y-1 pt-0.5">
            ${subs.map(s => `
              <label class="flex items-center gap-2 text-[11px] cursor-pointer ${s.done ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}">
                <input type="checkbox" ${s.done ? 'checked' : ''} onchange="toggleBharathSubtaskInline('${t.id}','${s.id}')" class="rounded text-teal-600 shrink-0">
                <span class="truncate">${escSlideHtml(s.title)}</span>
              </label>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
        <select onchange="updateBharathTaskStatusQuick('${t.id}', this.value)" class="text-[10.5px] font-extrabold rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700 focus:outline-none">
          ${['Not Started', 'In Progress', 'Waiting / Blocked', 'Completed'].map(st => `<option value="${st}" ${t.status === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
        ${t.status !== 'Completed' ? `<button type="button" onclick="updateBharathTaskStatusQuick('${t.id}','Completed')" class="text-[10.5px] font-extrabold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded-lg transition"><i class="fa-solid fa-check mr-1"></i>Mark Done</button>` : '<span class="text-[10px] font-extrabold text-emerald-700"><i class="fa-solid fa-circle-check mr-1"></i>Done</span>'}
      </div>
    </div>`;
}

function renderBharathPlanner() {
  const root = document.getElementById('bharath-planner-root');
  if (!root || !canUserAccessBharathPlanner(state.currentUser)) return;
  const today = getBharathTodayIso();
  if (!bharathPlannerFocusDate) bharathPlannerFocusDate = today;
  if (!bharathPlannerCalMonth) bharathPlannerCalMonth = today.slice(0, 7);

  const allTodos = getScopedBharathTodos();
  const isSA = isSuperAdminUser(state.currentUser);
  const activeOwnerId = getActiveExecPlannerOwnerId();
  const eligibleOwners = isSA
    ? (state.users || []).filter(u => u && u.status === 'Active' && canUserAccessBharathPlanner(u))
    : [];
  const overdueList = allTodos.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate < today);
  const dueTodayList = allTodos.filter(t => t.status !== 'Completed' && (t.dueDate === today || t.repeat === 'Daily'));
  const inProgList = allTodos.filter(t => t.status === 'In Progress');
  const openCount = allTodos.filter(t => t.status !== 'Completed').length;
  const compCount = allTodos.filter(t => t.status === 'Completed').length;

  const q = String(bharathPlannerSearch || '').trim().toLowerCase();
  const filteredTodos = allTodos.filter(t => {
    if (bharathPlannerStatusFilter === 'OVERDUE') {
      if (!(t.status !== 'Completed' && t.dueDate && t.dueDate < today)) return false;
    } else if (bharathPlannerStatusFilter === 'TODAY') {
      if (!(t.status !== 'Completed' && (t.dueDate === today || t.repeat === 'Daily'))) return false;
    } else if (bharathPlannerStatusFilter !== 'ALL' && t.status !== bharathPlannerStatusFilter) {
      return false;
    }
    if (q) {
      const hay = [t.title, t.bucket, t.notes, t.unitCode, ...(t.subtasks || []).map(s => s.title)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // View body builder
  let bodyHtml = '';
  if (bharathPlannerView === 'board') {
    const cols = bharathPlannerBoardGroup === 'bucket'
      ? ["Today's Focus", 'Hospital Reviews', 'Leadership & Strategy', 'Admin & Finance', 'Personal / Follow-ups']
      : ['Not Started', 'In Progress', 'Waiting / Blocked', 'Completed'];
    bodyHtml = `
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="text-xs font-bold text-slate-600">Microsoft Planner Board (${filteredTodos.length} tasks)</span>
        <div class="inline-flex items-center bg-slate-100 rounded-xl p-0.5 text-[11px] font-bold">
          <button type="button" onclick="bharathPlannerBoardGroup='status'; renderBharathPlanner();" class="px-2.5 py-1 rounded-lg ${bharathPlannerBoardGroup === 'status' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}">Group by Status</button>
          <button type="button" onclick="bharathPlannerBoardGroup='bucket'; renderBharathPlanner();" class="px-2.5 py-1 rounded-lg ${bharathPlannerBoardGroup === 'bucket' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}">Group by Bucket</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        ${cols.map(colName => {
          const items = filteredTodos.filter(t => (bharathPlannerBoardGroup === 'bucket' ? (t.bucket || "Today's Focus") : (t.status || 'Not Started')) === colName);
          return `
            <div class="bg-slate-100/80 border border-slate-200 rounded-2xl p-3 space-y-3">
              <div class="flex items-center justify-between px-1">
                <h4 class="text-xs font-black uppercase tracking-wide text-slate-800">${escSlideHtml(colName)}</h4>
                <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">${items.length}</span>
              </div>
              <div class="space-y-3">
                ${items.length ? items.map(t => renderBharathTaskCardHtml(t, today)).join('') : '<div class="text-center py-6 text-[11px] text-slate-400 border border-dashed border-slate-300 rounded-xl">No tasks in this column</div>'}
              </div>
            </div>`;
        }).join('')}
      </div>`;
  } else if (bharathPlannerView === 'timeline') {
    const startWin = addDaysToIso(bharathPlannerFocusDate, -3);
    const daysSpan = 15;
    const dates = Array.from({ length: daysSpan }, (_, k) => addDaysToIso(startWin, k));
    bodyHtml = `
      <div class="slide-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 class="text-sm font-black text-slate-900">15-Day Executive Timeline &amp; Roadmap</h4>
            <p class="text-[11px] text-slate-500">Task spans from Start Date to Due Date with Subtask Completion %</p>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="stepBharathFocusDate(-7)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">&larr; -7d</button>
            <button type="button" onclick="stepBharathFocusDate(0)" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">Today</button>
            <button type="button" onclick="stepBharathFocusDate(7)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">+7d &rarr;</button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <div class="min-w-[820px] space-y-1.5">
            <div class="grid gap-1" style="grid-template-columns: 240px repeat(${daysSpan}, minmax(36px, 1fr));">
              <div class="text-[10px] font-black uppercase text-slate-500 px-2 py-1.5 bg-slate-100 rounded-lg">Task / Subtasks</div>
              ${dates.map(d => {
                const isToday = d === today;
                const [, mNum, dayNum] = d.split('-');
                return `<div class="text-center py-1 rounded-lg text-[10px] font-extrabold ${isToday ? 'bg-[#0F4C5C] text-white' : 'bg-slate-100 text-slate-600'}">${dayNum}/${mNum}</div>`;
              }).join('')}
            </div>
            ${filteredTodos.map(t => {
              const sD = t.startDate || t.dueDate || today;
              const eD = t.dueDate || sD;
              const sIdx = Math.max(0, dates.findIndex(d => d >= sD));
              const rawEnd = dates.findIndex(d => d >= eD);
              const eIdx = eD > dates[dates.length - 1] ? daysSpan - 1 : (rawEnd === -1 ? (eD < dates[0] ? -1 : daysSpan - 1) : rawEnd);
              const visibleInWindow = !(eD < dates[0] || sD > dates[dates.length - 1]);
              const subs = t.subtasks || [];
              const doneS = subs.filter(x => x.done).length;
              const timing = classifyBharathTaskTiming(t, today);
              const barCls = t.status === 'Completed' ? 'bg-emerald-600' : timing === 'OVERDUE' ? 'bg-rose-600' : 'bg-[#0F4C5C]';
              return `
                <div class="grid gap-1 items-center py-1 border-b border-slate-100 hover:bg-slate-50 rounded-lg" style="grid-template-columns: 240px repeat(${daysSpan}, minmax(36px, 1fr));">
                  <button type="button" onclick="openBharathTaskModal('${t.id}')" class="text-left px-2 min-w-0">
                    <div class="text-[11px] font-extrabold text-slate-900 truncate">${escSlideHtml(t.title)}</div>
                    <div class="text-[9.5px] text-slate-500">${escSlideHtml(t.status)}${subs.length ? ` &bull; ${doneS}/${subs.length} subtasks` : ''}</div>
                  </button>
                  ${dates.map((d, dIdx) => {
                    const inSpan = visibleInWindow && dIdx >= sIdx && dIdx <= eIdx;
                    const isStart = visibleInWindow && dIdx === sIdx;
                    const isEnd = visibleInWindow && dIdx === eIdx;
                    return `<div class="h-7 flex items-center ${d === today ? 'bg-teal-50/60' : ''}">
                      ${inSpan ? `<button type="button" onclick="openBharathTaskModal('${t.id}')" title="${escSlideHtml(t.title)} (${formatBharathShortDate(sD)} - ${formatBharathShortDate(eD)})" class="w-full h-5 ${barCls} ${isStart ? 'rounded-l-full' : ''} ${isEnd ? 'rounded-r-full' : ''} opacity-90 hover:opacity-100"></button>` : ''}
                    </div>`;
                  }).join('')}
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
  } else if (bharathPlannerView === 'calendar') {
    const [yr, mo] = bharathPlannerCalMonth.split('-').map(Number);
    const firstDay = new Date(yr, mo - 1, 1);
    const monthTitle = firstDay.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(yr, mo, 0).getDate();
    const cells = [];
    for (let k = 0; k < startOffset; k++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    const selDayTasks = filteredTodos.filter(t => t.dueDate === bharathPlannerFocusDate || t.startDate === bharathPlannerFocusDate || (t.repeat === 'Daily' && t.status !== 'Completed'));
    bodyHtml = `
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div class="xl:col-span-8 slide-card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-sm font-black text-slate-900">${escSlideHtml(monthTitle)}</h4>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="stepBharathCalMonth(-1)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">&larr; Prev</button>
              <button type="button" onclick="stepBharathFocusDate(0)" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">Today</button>
              <button type="button" onclick="stepBharathCalMonth(1)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">Next &rarr;</button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <div class="min-w-[560px]">
              <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-black uppercase text-slate-500 pb-1.5">
                <div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>
              </div>
              <div class="grid grid-cols-7 gap-1.5">
                ${cells.map(iso => {
                  if (!iso) return '<div class="min-h-[82px] rounded-xl bg-slate-50/50"></div>';
                  const dayTasks = filteredTodos.filter(t => t.dueDate === iso || (t.repeat === 'Daily' && iso >= (t.startDate || iso) && t.status !== 'Completed'));
                  const isSel = iso === bharathPlannerFocusDate;
                  const isToday = iso === today;
                  const dayNum = Number(iso.split('-')[2]);
                  return `
                    <button type="button" onclick="selectBharathCalendarDate('${iso}')" class="min-h-[82px] text-left p-1.5 rounded-xl border transition flex flex-col gap-1 ${isSel ? 'border-[#0F4C5C] bg-teal-50/60 ring-2 ring-[#0F4C5C]/25' : 'border-slate-200 bg-white hover:bg-slate-50'}">
                      <div class="flex items-center justify-between w-full">
                        <span class="text-[11px] font-black ${isToday ? 'bg-[#0F4C5C] text-white px-1.5 py-0.5 rounded-full' : 'text-slate-700'}">${dayNum}</span>
                        ${dayTasks.length ? `<span class="text-[9px] font-bold text-slate-400">${dayTasks.length}</span>` : ''}
                      </div>
                      <div class="space-y-0.5 w-full overflow-hidden">
                        ${dayTasks.slice(0, 2).map(dt => {
                          const cls = dt.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : (dt.dueDate < today ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900');
                          return `<div class="text-[9.5px] font-bold px-1.5 py-0.5 rounded truncate ${cls}">${escSlideHtml(dt.reminderTime || '')} ${escSlideHtml(dt.title)}</div>`;
                        }).join('')}
                        ${dayTasks.length > 2 ? `<div class="text-[9px] font-bold text-teal-700 px-1">+${dayTasks.length - 2} more</div>` : ''}
                      </div>
                    </button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
        <div class="xl:col-span-4 slide-card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <div class="text-[10px] font-black uppercase text-slate-400">Selected Day Schedule</div>
              <h4 class="text-sm font-black text-slate-900">${formatBharathShortDate(bharathPlannerFocusDate)} (${bharathPlannerFocusDate === today ? 'Today' : bharathPlannerFocusDate})</h4>
            </div>
            <button type="button" onclick="openBharathTaskModal(null, '${bharathPlannerFocusDate}')" class="px-2.5 py-1.5 rounded-xl bg-[#0F4C5C] text-white text-[11px] font-bold">+ Add</button>
          </div>
          <div class="space-y-2.5">
            ${selDayTasks.length ? selDayTasks.map(t => renderBharathTaskCardHtml(t, today)).join('') : '<div class="text-xs text-slate-400 text-center py-6">No tasks scheduled on this date.</div>'}
          </div>
        </div>
      </div>`;
  } else if (bharathPlannerView === 'weekly') {
    const fParts = bharathPlannerFocusDate.split('-').map(Number);
    const fDt = new Date(fParts[0], fParts[1] - 1, fParts[2]);
    const mondayShift = -((fDt.getDay() + 6) % 7);
    const weekStart = addDaysToIso(bharathPlannerFocusDate, mondayShift);
    const weekDays = Array.from({ length: 7 }, (_, k) => addDaysToIso(weekStart, k));
    bodyHtml = `
      <div class="slide-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 class="text-sm font-black text-slate-900">Weekly View (${formatBharathShortDate(weekDays[0])} &ndash; ${formatBharathShortDate(weekDays[6])})</h4>
            <p class="text-[11px] text-slate-500">7-day schedule of pending actions, subtasks &amp; reminders</p>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="stepBharathFocusDate(-7)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">&larr; Prev Week</button>
            <button type="button" onclick="stepBharathFocusDate(0)" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">This Week</button>
            <button type="button" onclick="stepBharathFocusDate(7)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">Next Week &rarr;</button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          ${weekDays.map(iso => {
            const [yy, mm, dd] = iso.split('-').map(Number);
            const dayName = new Date(yy, mm - 1, dd).toLocaleDateString('en-GB', { weekday: 'short' });
            const isToday = iso === today;
            const dTasks = filteredTodos.filter(t => t.dueDate === iso || (t.repeat === 'Daily' && iso >= (t.startDate || iso) && t.status !== 'Completed'));
            return `
              <div class="rounded-2xl border ${isToday ? 'border-[#0F4C5C] bg-teal-50/35' : 'border-slate-200 bg-slate-50/60'} p-2.5 space-y-2">
                <div class="flex items-center justify-between border-b border-slate-200/70 pb-1.5">
                  <span class="text-xs font-black ${isToday ? 'text-[#0F4C5C]' : 'text-slate-800'}">${dayName}, ${formatBharathShortDate(iso)}</span>
                  <button type="button" onclick="openBharathTaskModal(null, '${iso}')" title="Add task on ${iso}" class="text-[11px] font-black text-teal-700 hover:bg-teal-100 px-1.5 py-0.5 rounded">+</button>
                </div>
                <div class="space-y-2">
                  ${dTasks.length ? dTasks.map(t => `
                    <div class="bg-white border border-slate-200 rounded-xl p-2 space-y-1 shadow-2xs">
                      <div class="flex items-center justify-between gap-1 text-[9.5px] font-bold text-slate-500">
                        <span><i class="fa-regular fa-bell text-amber-600 mr-0.5"></i>${escSlideHtml(t.reminderTime || '09:30')}</span>
                        <span class="${t.status === 'Completed' ? 'text-emerald-700' : 'text-orange-700'}">${escSlideHtml(t.status)}</span>
                      </div>
                      <button type="button" onclick="openBharathTaskModal('${t.id}')" class="text-left text-[11px] font-extrabold text-slate-900 hover:text-teal-700 block w-full">${escSlideHtml(t.title)}</button>
                      ${(t.subtasks || []).slice(0, 3).map(s => `
                        <label class="flex items-center gap-1.5 text-[10px] ${s.done ? 'line-through text-slate-400' : 'text-slate-600'} cursor-pointer">
                          <input type="checkbox" ${s.done ? 'checked' : ''} onchange="toggleBharathSubtaskInline('${t.id}','${s.id}')" class="rounded text-teal-600">
                          <span class="truncate">${escSlideHtml(s.title)}</span>
                        </label>`).join('')}
                    </div>`).join('') : '<div class="text-[10.5px] text-slate-400 text-center py-4">Clear</div>'}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  } else {
    // Daily View ("Today's Action Plan & Reminder Timeline")
    const selDate = bharathPlannerFocusDate || today;
    const overdueDay = filteredTodos.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate < selDate);
    const dueDay = filteredTodos
      .filter(t => t.status !== 'Completed' && (t.dueDate === selDate || t.repeat === 'Daily' || (t.startDate && t.dueDate && t.startDate <= selDate && t.dueDate >= selDate)))
      .sort((a, b) => String(a.reminderTime || '09:30').localeCompare(String(b.reminderTime || '09:30')));
    const doneDay = filteredTodos.filter(t => t.status === 'Completed' && (t.dueDate === selDate || t.startDate === selDate));
    bodyHtml = `
      <div class="slide-card p-4 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h4 class="text-sm font-black text-slate-900">Daily Action Plan &mdash; ${formatBharathShortDate(selDate)} ${selDate === today ? '(Today)' : ''}</h4>
            <p class="text-[11px] text-slate-500">Time-ordered pending reminders, carry-over actions &amp; checklists</p>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="stepBharathFocusDate(-1)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">&larr; Prev Day</button>
            <button type="button" onclick="stepBharathFocusDate(0)" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">Today</button>
            <button type="button" onclick="stepBharathFocusDate(1)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold">Next Day &rarr;</button>
          </div>
        </div>
        ${overdueDay.length ? `
          <div class="space-y-2">
            <h5 class="text-xs font-black uppercase text-rose-700"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Overdue Pending Carry-Overs (${overdueDay.length})</h5>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${overdueDay.map(t => renderBharathTaskCardHtml(t, today)).join('')}</div>
          </div>` : ''}
        <div class="space-y-2">
          <h5 class="text-xs font-black uppercase text-[#0F4C5C]"><i class="fa-solid fa-sun mr-1 text-amber-500"></i>Scheduled Action Plan for ${formatBharathShortDate(selDate)} (${dueDay.length})</h5>
          ${dueDay.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${dueDay.map(t => renderBharathTaskCardHtml(t, today)).join('')}</div>` : '<div class="text-xs text-slate-400 p-4 border border-dashed border-slate-200 rounded-xl text-center">No pending tasks scheduled for this date.</div>'}
        </div>
        ${doneDay.length ? `
          <div class="space-y-2">
            <h5 class="text-xs font-black uppercase text-emerald-700"><i class="fa-solid fa-circle-check mr-1"></i>Completed (${doneDay.length})</h5>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${doneDay.map(t => renderBharathTaskCardHtml(t, today)).join('')}</div>
          </div>` : ''}
      </div>`;
  }

  root.innerHTML = `
    <!-- Executive Banner -->
    <div class="bg-sank-navy text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-lg">
      <div>
        <h2 class="text-xl font-black tracking-tight">Executive To-Do Planner &amp; Daily Reminders</h2>
        <p class="text-xs text-slate-300 mt-1">Planner Board &bull; Timeline Roadmap &bull; Calendar, Weekly &amp; Daily Views &bull; WhatsApp / Telegram / Email Digest</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        ${isSA && eligibleOwners.length ? `
          <div class="flex items-center gap-2 bg-slate-800/80 border border-slate-600 rounded-xl px-2.5 py-1.5">
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-300">Planner Owner</span>
            <select onchange="setExecPlannerTargetUser(this.value)" title="Switch Stakeholder Planner Workspace" class="bg-slate-900 text-white text-xs font-bold rounded-lg px-2 py-1 border border-slate-700 focus:outline-none">
              ${eligibleOwners.map(o => `<option value="${escSlideHtml(o.id)}" ${o.id === activeOwnerId ? 'selected' : ''}>${escSlideHtml(o.fname)} ${escSlideHtml(o.lname)} (${escSlideHtml(roleDisplayNames[o.role] || o.role)})</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <button type="button" onclick="openBharathDigestModal('whatsapp')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-xl transition shadow flex items-center gap-2">
          <i class="fa-solid fa-bell"></i>
          <span>Daily Reminder Digest (${overdueList.length + dueTodayList.length})</span>
        </button>
        <button type="button" onclick="openBharathTaskModal(null)" class="bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition shadow flex items-center gap-2">
          <i class="fa-solid fa-plus"></i>
          <span>New To-Do</span>
        </button>
      </div>
    </div>

    <!-- Today's Daily Action Plan & Reminder Strip -->
    ${(overdueList.length > 0 || dueTodayList.length > 0) ? `
      <div class="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-white to-teal-50/70 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200"><i class="fa-solid fa-bell mr-1"></i>Today's Reminder Alert</span>
            ${overdueList.length ? `<span class="text-xs font-extrabold text-rose-700">${overdueList.length} Overdue</span>` : ''}
            <span class="text-xs font-extrabold text-[#0F4C5C]">${dueTodayList.length} Today's Action Item(s)</span>
          </div>
          <div class="text-xs text-slate-700 font-medium">
            ${dueTodayList.concat(overdueList).slice(0, 3).map(t => `<span class="inline-block mr-3">&bull; <strong>${escSlideHtml(t.title)}</strong> (${escSlideHtml(t.reminderTime || '09:30')})</span>`).join('')}
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="openBharathDigestModal('whatsapp')" class="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition"><i class="fa-brands fa-whatsapp mr-1"></i>WhatsApp</button>
          <button type="button" onclick="openBharathDigestModal('telegram')" class="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white transition"><i class="fa-brands fa-telegram mr-1"></i>Telegram</button>
          <button type="button" onclick="openBharathDigestModal('email')" class="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3a46] text-white transition"><i class="fa-solid fa-envelope mr-1"></i>Email</button>
        </div>
      </div>
    ` : ''}

    <!-- KPI Summary Pills + View Switcher -->
    <div class="slide-card p-3.5 sm:p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
          ${[
            ['ALL', `All (${allTodos.length})`, 'bg-slate-900 text-white', 'bg-slate-100 text-slate-700 hover:bg-slate-200'],
            ['OVERDUE', `Overdue (${overdueList.length})`, 'bg-rose-600 text-white', 'bg-rose-50 text-rose-700 border border-rose-200'],
            ['TODAY', `Today's Plan (${dueTodayList.length})`, 'bg-teal-700 text-white', 'bg-teal-50 text-teal-800 border border-teal-200'],
            ['In Progress', `In Progress (${inProgList.length})`, 'bg-amber-600 text-white', 'bg-amber-50 text-amber-800 border border-amber-200'],
            ['Completed', `Completed (${compCount})`, 'bg-emerald-600 text-white', 'bg-emerald-50 text-emerald-800 border border-emerald-200']
          ].map(([k, lbl, onC, offC]) => `<button type="button" onclick="setBharathPlannerStatusFilter('${k}')" class="px-2.5 py-1.5 rounded-xl transition ${bharathPlannerStatusFilter === k ? onC : offC}">${lbl}</button>`).join('')}
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <input type="text" value="${escSlideHtml(bharathPlannerSearch)}" oninput="bharathPlannerSearch=this.value; renderBharathPlanner();" placeholder="Search tasks or subtasks..." class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium w-48 focus:outline-none focus:ring-2 focus:ring-teal-200">
          <div class="inline-flex flex-wrap items-center bg-slate-100 rounded-xl p-1 gap-0.5 text-xs font-bold">
            ${[
              ['board', 'fa-table-columns', 'Planner'],
              ['timeline', 'fa-bars-staggered', 'Timeline'],
              ['calendar', 'fa-calendar-days', 'Calendar'],
              ['weekly', 'fa-calendar-week', 'Weekly'],
              ['daily', 'fa-calendar-day', 'Daily']
            ].map(([vk, ico, vLbl]) => `<button type="button" onclick="setBharathPlannerView('${vk}')" class="px-2.5 py-1.5 rounded-lg transition flex items-center gap-1.5 ${bharathPlannerView === vk ? 'bg-[#0F4C5C] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}"><i class="fa-solid ${ico} text-[11px]"></i><span>${vLbl}</span></button>`).join('')}
          </div>
        </div>
      </div>
    </div>

    ${bodyHtml}
  `;
}

window.initOpExcellenceApp = function () {
  loadState();
  applyPlatformConfig();
  populateUnitDropdowns();
  populateDirectiveFilterUnits();
  populateQuickLoginPills();
  startLiveClock();
  restoreActiveSession();
  if (typeof initServerSync === 'function') initServerSync();
  try {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'SANKARA_OP_EX_READY' }, window.location.origin);
    }
  } catch (_) {}
};
