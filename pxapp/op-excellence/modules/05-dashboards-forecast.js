// ==================== 8. RENDER NETWORK OVERVIEW ====================
function populateUnitDropdowns() {
  const navSel = document.getElementById('nav-unit-select');
  const prevNav = navSel ? navSel.value || state.unitCode : state.unitCode;
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const allowedUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : activeUnits;
  const hasAllAccess = !state.currentUser || getUserAssignedUnitCodes(state.currentUser) === null;
  const showAllOpt = hasAllAccess || allowedUnits.length > 1;
  const allLabel = hasAllAccess
    ? `All Hospitals (${allowedUnits.length} Units)`
    : `Assigned Units (${allowedUnits.length} Units)`;
  const allOpt = showAllOpt
    ? `<option value="ALL" class="text-slate-900">${allLabel}</option>`
    : '';
  const opts = allOpt + allowedUnits.map(u => `<option value="${u.code}" class="text-slate-900">${u.name}</option>`).join('');
  if (navSel) {
    navSel.innerHTML = opts;
    if (prevNav === 'ALL' && showAllOpt) navSel.value = 'ALL';
    else if (allowedUnits.some(u => u.code === prevNav)) navSel.value = prevNav;
    else if (allowedUnits.length > 0) navSel.value = allowedUnits[0].code;
  }
  document.getElementById('tab-unit-cnt').textContent = allowedUnits.length;
  document.getElementById('admin-next-num').textContent = state.units.length + 1;
}


function populateQuickLoginPills() {
  const wrap = document.getElementById('quick-login-pills');
  if (!wrap) return;

  const priorityUsers = [
    { empId: '000001', roleLabel: 'Founder', col: 'hover:border-amber-400 bg-amber-50/70' },
    { empId: '000002', roleLabel: 'Co Founder', col: 'hover:border-amber-400 bg-amber-50/70' },
    { empId: '000066', roleLabel: 'LC • Pres. Med', col: 'hover:border-indigo-400 bg-indigo-50/70' },
    { empId: '000193', roleLabel: 'LC • Pres. Ops', col: 'hover:border-indigo-400 bg-indigo-50/70' },
    { empId: '000508', roleLabel: 'LC • CPO', col: 'hover:border-indigo-400 bg-indigo-50/70' },
    { empId: '004955', roleLabel: 'LC • Finance', col: 'hover:border-indigo-400 bg-indigo-50/70' },
    { empId: '010672', roleLabel: 'O/o the President', col: 'hover:border-blue-400 bg-blue-50/70' },
    { empId: '007961', roleLabel: 'EC • CORP', col: 'hover:border-teal-400 bg-teal-50/70' },
    { empId: '004328', roleLabel: 'EC • Business', col: 'hover:border-teal-400 bg-teal-50/70' },
    { empId: '005781', roleLabel: 'EC • Marketing', col: 'hover:border-teal-400 bg-teal-50/70' },
    { empId: '000854', roleLabel: 'Unit Head CBE', col: 'hover:border-orange-400 bg-orange-50/70' },
    { empId: '000999', roleLabel: 'Super Admin', col: 'hover:border-emerald-400 bg-emerald-50/70' }
  ];

  const pills = [];
  priorityUsers.forEach(pu => {
    const u = state.users.find(usr => usr.empId === pu.empId);
    if (u) {
      pills.push({
        id: u.id,
        roleLabel: pu.roleLabel,
        name: u.fname + ' ' + (u.lname ? u.lname[0] + '.' : ''),
        col: pu.col
      });
    }
  });

  wrap.innerHTML = pills.map(k => `
    <button onclick="quickLoginUser('${k.id}')" class="text-left border border-slate-200 ${k.col} p-2 rounded-xl transition shadow-xs hover:shadow-sm">
      <div class="text-[10px] font-black text-slate-800 leading-tight">${k.roleLabel}</div>
      <div class="text-[9px] text-slate-600 truncate mt-0.5 font-bold">${k.name}</div>
    </button>`).join('');
}

let networkStatusFilter = '';
let networkCompareMode = 'BUDGET';
let selectedNetworkKpi = null;
let networkIncludeAlumni = true;

function toggleNetworkAlumniInclude() {
  networkIncludeAlumni = !networkIncludeAlumni;
  renderNetwork();
}
let netDrill5YrChartInst = null;
let netDrillMomChartInst = null;

function setNetworkCompareMode(mode) {
  networkCompareMode = mode === 'PY' ? 'PY' : mode === 'BOTH' ? 'BOTH' : 'BUDGET';
  renderNetwork();
}

function toggleNetworkStatusFilter(st) {
  networkStatusFilter = (networkStatusFilter === st) ? '' : st;
  renderNetwork();
}

function build9KpiCardsHtml(t, activeKey, clickHandlerName, scopeFallbackLabel) {
  const renderSubLines = (lines) => {
    const valid = (lines || []).filter(Boolean);
    if (!valid.length) return `<div class="truncate">${escSlideHtml(scopeFallbackLabel)}</div>`;
    return `<div class="space-y-0.5 mt-1">${valid.map(l => `<div class="truncate">${l}</div>`).join('')}</div>`;
  };
  const fmtAchLine = (actV, budV, hasBud) => {
    if (!hasBud || budV <= 0) return '';
    const pct = computePercentAchievedVal(actV, budV);
    if (pct == null) return '';
    const cr = getCriteriaRules();
    const tierCls = pct > cr.budgetOnTrackMin ? 'text-emerald-700' : pct >= cr.budgetWatchlistMin ? 'text-amber-700' : 'text-rose-700';
    return `<span class="font-bold ${tierCls}">Ach: ${pct.toFixed(1)}%</span>`;
  };
  const fmtIntBudAchLines = (actV, budV, hasBud, emptyNote) => {
    if (hasBud && budV > 0) {
      return renderSubLines([
        `Bud: ${Math.round(budV).toLocaleString()}`,
        fmtAchLine(actV, budV, hasBud)
      ]);
    }
    return renderSubLines([escSlideHtml(emptyNote)]);
  };
  const fmtMoneyBudAchLines = (act, bud, hasBud, emptyNote) => {
    if (hasBud && bud > 0) {
      return renderSubLines([
        `Bud: ${formatMoneyValue(bud, true)}`,
        fmtAchLine(act, bud, hasBud)
      ]);
    }
    return renderSubLines([escSlideHtml(emptyNote)]);
  };
  const fmtRevCardLines = (realPrefix, volCount, revAct, revBud, hasBud, emptyNote) => {
    const lines = [];
    if (volCount > 0 && revAct > 0) {
      lines.push(`${realPrefix}: ₹${Math.round((revAct * 100000) / volCount).toLocaleString('en-IN')}`);
    }
    if (hasBud && revBud > 0) {
      lines.push(`Bud: ${formatMoneyValue(revBud, true)}`);
      const achLine = fmtAchLine(revAct, revBud, hasBud);
      if (achLine) lines.push(achLine);
    }
    return renderSubLines(lines.length ? lines : [escSlideHtml(emptyNote)]);
  };

  const opCardSub = fmtIntBudAchLines(t.op, t.budOp, t.hasBudOp, scopeFallbackLabel);
  const ipCardSub = fmtIntBudAchLines(t.ip, t.budIp, t.hasBudIp, scopeFallbackLabel);
  const govForProd = (t.hospitalGov != null) ? t.hospitalGov : t.gov;
  const avgCampProd = t.camps > 0 ? Math.round(govForProd / t.camps).toLocaleString() : null;
  const govLines = [];
  if (t.alumniIncluded && t.alumniGov != null && t.alumniGov > 0) {
    const hospPart = (t.hospitalGov != null ? Math.round(t.hospitalGov) : Math.round(Math.max(0, t.gov - t.alumniGov))).toLocaleString();
    govLines.push(`<span class="text-teal-700 font-bold">GoV: ${hospPart} + Alumni: ${Math.round(t.alumniGov).toLocaleString()}</span>`);
  }
  if (t.camps > 0) {
    govLines.push(`${Math.round(t.camps).toLocaleString()} Camps &bull; Prod: ${avgCampProd}/camp`);
  }
  if (t.hasBudGov && t.budGov > 0) {
    const gAch = fmtAchLine(t.gov, t.budGov, t.hasBudGov);
    govLines.push(`Bud: ${Math.round(t.budGov).toLocaleString()}${gAch ? ' &bull; ' + gAch : ''}`);
  } else if (t.camps <= 0) {
    govLines.push(t.gov > 0 ? 'Free / GoV Surgeries' : 'Awaiting entry');
  }
  const govSub = renderSubLines(govLines);
  const avgOpReal = fmtRevCardLines('OP Real', t.op, t.opRev, t.budOpRev, t.hasBudOpRev, scopeFallbackLabel);
  const avgIpReal = fmtRevCardLines('IP Real', t.ip, t.ipRev, t.budIpRev, t.hasBudIpRev, scopeFallbackLabel);
  const newOpLines = [
    (t.op > 0 && t.newOp > 0) ? `${((t.newOp / t.op) * 100).toFixed(1)}% of OP` : escSlideHtml(scopeFallbackLabel)
  ];
  if (t.hasBudNew && t.budNew > 0) {
    newOpLines.push(`Bud: ${Math.round(t.budNew).toLocaleString()}`);
    const nAch = fmtAchLine(t.newOp, t.budNew, t.hasBudNew);
    if (nAch) newOpLines.push(nAch);
  }
  const newOpCardSub = renderSubLines(newOpLines);

  const cards = [
    { key: 'op', lbl: 'Paying OP', val: t.op > 0 ? Math.round(t.op).toLocaleString() : 'Pending', sub: opCardSub, ico: 'fa-users', col: 'text-blue-600', cls: 'net-kpi-vol' },
    { key: 'newOp', lbl: 'New OP', val: t.newOp > 0 ? Math.round(t.newOp).toLocaleString() : 'Pending', sub: newOpCardSub, ico: 'fa-user-plus', col: 'text-sky-600', cls: 'net-kpi-vol' },
    { key: 'ip', lbl: 'Paying IP', val: t.ip > 0 ? Math.round(t.ip).toLocaleString() : 'Pending', sub: ipCardSub, ico: 'fa-eye', col: 'text-orange-600', cls: 'net-kpi-vol' },
    { key: 'gov', lbl: 'Non-Paying Surgeries (GoV)', val: t.gov > 0 ? Math.round(t.gov).toLocaleString() : 'Pending', sub: govSub, ico: 'fa-hand-holding-heart', col: 'text-emerald-600', cls: 'net-kpi-gov' },
    { key: 'opRev', lbl: 'OP Revenue', val: t.opRev > 0 ? formatMoneyValue(t.opRev, true) : 'Pending', sub: avgOpReal, ico: 'fa-indian-rupee-sign', col: 'text-purple-600', cls: 'net-kpi-rev' },
    { key: 'ipRev', lbl: 'IP Revenue', val: t.ipRev > 0 ? formatMoneyValue(t.ipRev, true) : 'Pending', sub: avgIpReal, ico: 'fa-indian-rupee-sign', col: 'text-indigo-600', cls: 'net-kpi-rev' },
    { key: 'pharm', lbl: 'Pharm. Contribution (\u20B9)', val: t.pharm > 0 ? formatMoneyValue(t.pharm, true) : 'Pending', sub: fmtMoneyBudAchLines(t.pharm, t.budPharm, t.hasBudPharm, 'Pharmacy Contribution'), ico: 'fa-pills', col: 'text-teal-600', cls: 'net-kpi-rev' },
    { key: 'opt', lbl: 'Optical Contribution (\u20B9)', val: t.opt > 0 ? formatMoneyValue(t.opt, true) : 'Pending', sub: fmtMoneyBudAchLines(t.opt, t.budOpt, t.hasBudOpt, 'Optical Contribution'), ico: 'fa-glasses', col: 'text-cyan-600', cls: 'net-kpi-rev' },
    { key: 'dbcs', lbl: 'DBCS Collection', val: t.dbcs > 0 ? formatMoneyValue(t.dbcs, true) : 'Pending', sub: fmtMoneyBudAchLines(t.dbcs, t.budDbcs, t.hasBudDbcs, 'DBCS Collection'), ico: 'fa-indian-rupee-sign', col: 'text-amber-600', cls: 'net-kpi-rev' }
  ];

  return cards.map(c => {
    const valStr = String(c.val || '');
    const valSize = valStr.length >= 14 ? 'text-base sm:text-lg' : valStr.length >= 11 ? 'text-lg xl:text-[18px]' : 'text-xl';
    const isSel = activeKey === c.key;
    const alumniBtnHtml = (c.key === 'gov' && t.alumniToggleAvailable)
      ? `<button type="button" onclick="event.stopPropagation(); toggleNetworkAlumniInclude();" title="${t.alumniIncluded ? 'Hide Alumni Surgeries from NPS GoV' : 'Include Alumni Surgeries in NPS GoV'}" class="px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold border transition shrink-0 ${t.alumniIncluded ? 'bg-teal-600 text-white border-teal-600 hover:bg-teal-700' : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'}"><i class="fa-solid fa-people-group mr-1"></i>Alumni: ${t.alumniIncluded ? 'ON' : 'OFF'}</button>`
      : '';
    return `
    <div role="button" tabindex="0" data-kpi-key="${c.key}" onclick="${clickHandlerName}('${c.key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${clickHandlerName}('${c.key}');}" aria-pressed="${isSel}" class="slide-card p-3.5 sm:p-4 min-w-0 w-full text-left flex flex-col justify-between cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C] ${c.cls} ${isSel ? 'ring-2 ring-[#0F4C5C] bg-teal-50/40 shadow-md' : ''}">
      <div>
        <div class="flex items-start justify-between gap-2 text-xs text-slate-500 font-bold mb-1"><span>${c.lbl}</span><i class="fa-solid ${c.ico} ${c.col} shrink-0 mt-0.5"></i></div>
        <div class="${valSize} font-black text-slate-900 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis" title="${escSlideHtml(valStr)}">${c.val}</div>
        <div class="text-[11px] text-slate-500 font-medium mt-0.5 leading-snug">${c.sub}</div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1.5 text-[10px] font-bold ${isSel ? 'text-[#0F4C5C]' : 'text-slate-400'}">
        <span class="truncate">${isSel ? 'Viewing All-Year Analytics' : 'Click for All-Year Details'}</span>
        ${alumniBtnHtml || `<i class="fa-solid ${isSel ? 'fa-chevron-up' : 'fa-chart-column'}"></i>`}
      </div>
    </div>`;
  }).join('');
}

function renderNetwork() {
  const ctx = getActiveYearContext();
  const i = ctx.yearIdx;
  const prevYi = i > 0 ? i - 1 : -1;
  const mBadge = getMoneyUnitBadgeLabel();

  const netCmpBothBtn = document.getElementById('net-cmp-both-btn');
  const netCmpBudBtn = document.getElementById('net-cmp-budget-btn');
  const netCmpPyBtn = document.getElementById('net-cmp-py-btn');
  if (netCmpBothBtn) netCmpBothBtn.className = 'px-2 py-0.5 rounded-md transition ' + (networkCompareMode === 'BOTH' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');
  if (netCmpBudBtn) netCmpBudBtn.className = 'px-2 py-0.5 rounded-md transition ' + (networkCompareMode === 'BUDGET' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');
  if (netCmpPyBtn) netCmpPyBtn.className = 'px-2 py-0.5 rounded-md transition ' + (networkCompareMode === 'PY' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');

  const theadRow = document.getElementById('net-thead-row');
  if (theadRow) {
    theadRow.innerHTML = `
      <th class="p-3 rounded-tl-lg sticky left-0 z-20 bg-slate-100 border-r border-slate-200">Unit</th>
      <th class="p-3 text-right whitespace-nowrap">Paying OP</th>
      <th class="p-3 text-right whitespace-nowrap">New OP</th>
      <th class="p-3 text-right whitespace-nowrap">Paying IP</th>
      <th class="p-3 text-right whitespace-nowrap">Non-Paying (GoV)</th>
      <th class="p-3 text-right whitespace-nowrap">Camps</th>
      <th class="p-3 text-right whitespace-nowrap">Prod/Camp</th>
      <th class="p-3 text-right whitespace-nowrap">OP Rev (${escSlideHtml(mBadge)})</th>
      <th class="p-3 text-right whitespace-nowrap">IP Rev (${escSlideHtml(mBadge)})</th>
      <th class="p-3 text-right whitespace-nowrap">Pharm (${escSlideHtml(mBadge)})</th>
      <th class="p-3 text-right whitespace-nowrap">Optical (${escSlideHtml(mBadge)})</th>
      <th class="p-3 text-right whitespace-nowrap">DBCS (${escSlideHtml(mBadge)})</th>
      <th class="p-3 text-center whitespace-nowrap">Status</th>
      <th class="p-3 text-right rounded-tr-lg whitespace-nowrap">Updated</th>
    `;
  }
  let totOP = 0, totNew = 0, totIP = 0, totGov = 0, totCamps = 0, totOpRev = 0, totIpRev = 0, totPharm = 0, totOpt = 0, totDbcs = 0, subCnt = 0;
  let totBudOP = 0, totBudNew = 0, totBudIP = 0, totBudGov = 0, totBudOpRev = 0, totBudIpRev = 0, totBudPharm = 0, totBudOpt = 0, totBudDbcs = 0;
  let hasBudOP = false, hasBudNew = false, hasBudIP = false, hasBudGov = false, hasBudOpRev = false, hasBudIpRev = false, hasBudPharm = false, hasBudOpt = false, hasBudDbcs = false;
  let onCnt = 0, riskCnt = 0, critCnt = 0;
  const fmtInt = v => (v == null || isNaN(Number(v))) ? '<span class="text-slate-400">&mdash;</span>' : Math.round(Number(v)).toLocaleString();
  const fmtIntPlain = v => (v == null || isNaN(Number(v))) ? '-' : Math.round(Number(v)).toLocaleString();
  const fmtRev = v => (v == null || isNaN(Number(v))) ? '<span class="text-slate-400">&mdash;</span>' : formatMoneyValue(v, true);
  const fmtRevPlain = v => (v == null || isNaN(Number(v))) ? '-' : formatMoneyValue(v, true);
  const netCellWithCmp = (fmtActHtml, fmtPlainFn, actVal, budVal, pyVal) => {
    const budSub = `<div class="mt-0.5 flex items-center justify-end gap-1 text-[9.5px] text-slate-500 whitespace-nowrap"><span>Bud: ${fmtPlainFn(budVal)}</span>${renderPctAchievedBadge(actVal, budVal, true)}</div>`;
    const pySub = prevYi >= 0 ? `<div class="mt-0.5 flex items-center justify-end gap-1 text-[9.5px] text-slate-500 whitespace-nowrap"><span>PY: ${fmtPlainFn(pyVal)}</span>${renderKpiYoyInline(actVal, pyVal)}</div>` : '';
    const subHtml = networkCompareMode === 'BOTH'
      ? (budSub + pySub)
      : (networkCompareMode === 'PY' ? pySub : budSub);
    return `${fmtActHtml}${subHtml}`;
  };

  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const rowItems = activeUnits.map(u => {
    const r = getReport(u.code, state.month);
    const opV = r.vol.op[i], newV = r.vol.newOp[i], ipV = r.vol.ip[i], govV = r.vol.gov[i];
    const campV = r.vol.camps ? r.vol.camps[i] : null;
    const prodV = r.vol.campProd ? r.vol.campProd[i] : computeCampProductivityVal(govV, campV);
    const opR = r.fin.opRev[i], ipR = r.fin.ipRev[i], phR = r.fin.pharm[i], opT = r.fin.opt[i];
    const dbcsR = r.fin.dbcs ? r.fin.dbcs[i] : null;
    const bVol = r.budget?.vol || {}, bFin = r.budget?.fin || {};
    const bOp = bVol.op?.[i], bNew = bVol.newOp?.[i], bIp = bVol.ip?.[i], bGov = bVol.gov?.[i], bCamp = bVol.camps?.[i];
    const bProd = bVol.campProd?.[i] ?? computeCampProductivityVal(bGov, bCamp);
    const bOpR = bFin.opRev?.[i], bIpR = bFin.ipRev?.[i], bPh = bFin.pharm?.[i], bOpt = bFin.opt?.[i], bDbcs = bFin.dbcs?.[i];
    const pyOp = prevYi >= 0 ? r.vol.op?.[prevYi] : null;
    const pyNew = prevYi >= 0 ? r.vol.newOp?.[prevYi] : null;
    const pyIp = prevYi >= 0 ? r.vol.ip?.[prevYi] : null;
    const pyGov = prevYi >= 0 ? r.vol.gov?.[prevYi] : null;
    const pyCamp = prevYi >= 0 ? r.vol.camps?.[prevYi] : null;
    const pyProd = prevYi >= 0 ? (r.vol.campProd?.[prevYi] ?? computeCampProductivityVal(pyGov, pyCamp)) : null;
    const pyOpR = prevYi >= 0 ? r.fin.opRev?.[prevYi] : null;
    const pyIpR = prevYi >= 0 ? r.fin.ipRev?.[prevYi] : null;
    const pyPh = prevYi >= 0 ? r.fin.pharm?.[prevYi] : null;
    const pyOpt = prevYi >= 0 ? r.fin.opt?.[prevYi] : null;
    const pyDbcs = prevYi >= 0 ? r.fin.dbcs?.[prevYi] : null;

    totOP += Number(opV || 0);
    totNew += Number(newV || 0);
    totIP += Number(ipV || 0);
    totGov += Number(govV || 0);
    totCamps += Number(campV || 0);
    totOpRev += Number(opR || 0);
    totIpRev += Number(ipR || 0);
    totPharm += Number(phR || 0);
    totOpt += Number(opT || 0);
    totDbcs += Number(dbcsR || 0);
    if (bOp != null) { totBudOP += Number(bOp); hasBudOP = true; }
    if (bNew != null) { totBudNew += Number(bNew); hasBudNew = true; }
    if (bIp != null) { totBudIP += Number(bIp); hasBudIP = true; }
    if (bGov != null) { totBudGov += Number(bGov); hasBudGov = true; }
    if (bOpR != null) { totBudOpRev += Number(bOpR); hasBudOpRev = true; }
    if (bIpR != null) { totBudIpRev += Number(bIpR); hasBudIpRev = true; }
    if (bPh != null) { totBudPharm += Number(bPh); hasBudPharm = true; }
    if (bOpt != null) { totBudOpt += Number(bOpt); hasBudOpt = true; }
    if (bDbcs != null) { totBudDbcs += Number(bDbcs); hasBudDbcs = true; }
    const hasAnyMetric = [opV, newV, ipV, govV, campV, opR, ipR, phR, opT, dbcsR].some(v => v != null && !isNaN(Number(v)));
    if (r.submitted || hasAnyMetric) subCnt++;

    const stBD = computeReportStatusBreakdown(r, i);
    const stLabel = hasAnyMetric ? computeStatusAtFyIdx(r, i, networkCompareMode) : 'Pending';
    if (stLabel === 'On Track') onCnt++;
    else if (stLabel === 'Watchlist') riskCnt++;
    else if (stLabel === 'Critical') critCnt++;

    const crRules = getCriteriaRules();
    const statusTooltip = networkCompareMode === 'PY' && stBD.pyCounts.total > 0
      ? `9 Core KPIs vs PY: ${stBD.pyCounts.on}/${stBD.pyCounts.total} On Track (>${crRules.yoyOnTrackMin}%), ${stBD.pyCounts.risk} Watchlist, ${stBD.pyCounts.crit} Critical (Avg ${stBD.pyCounts.avgPct}%)`
      : networkCompareMode === 'BOTH' && (stBD.budgetCounts.total > 0 || stBD.pyCounts.total > 0)
        ? `9 Core KPIs (Budget & PY): Bud ${stBD.budgetCounts.on}/${stBD.budgetCounts.total} On Track (Avg ${stBD.budgetCounts.avgPct}%) • PY ${stBD.pyCounts.on}/${stBD.pyCounts.total} On Track (Avg ${stBD.pyCounts.avgPct}%)`
        : stBD.budgetCounts.total > 0
          ? `9 Core KPIs vs Budget: ${stBD.budgetCounts.on}/${stBD.budgetCounts.total} On Track (>${crRules.budgetOnTrackMin}%), ${stBD.budgetCounts.risk} Watchlist, ${stBD.budgetCounts.crit} Critical (Overall Avg ${stBD.budgetCounts.avgPct}%)`
          : 'Based on 9 Core KPIs';
    const badge = stLabel === 'On Track' || stLabel === 'Entered' ? 'badge-on' : stLabel === 'Watchlist' ? 'badge-risk' : stLabel === 'Pending' ? 'bg-slate-100 text-slate-600 border border-slate-200' : 'badge-crit';
    const rawSubTitle = String(r.submittedDate || 'Entered');
    const dateMatch = rawSubTitle.match(/\b(\d{1,2}\s+[A-Za-z]{3})\s+\d{4}\b/);
    const mosMatch = rawSubTitle.match(/\((\d+\/\d+\s+Mos)\)/i);
    const shortSubText = dateMatch ? dateMatch[1] : (mosMatch ? mosMatch[1] : (rawSubTitle.length <= 10 ? rawSubTitle : 'Synced'));
    const subBadge = (r.submitted || hasAnyMetric)
      ? `<span title="${escSlideHtml(rawSubTitle)}" class="inline-flex items-center gap-1 text-slate-500 text-[11px] font-medium whitespace-nowrap"><i class="fa-solid fa-check text-emerald-500/80 text-[10px]"></i>${escSlideHtml(shortSubText)}</span>`
      : '<span class="text-slate-400 text-[11px] font-medium whitespace-nowrap">&mdash;</span>';

    const html = `<tr onclick="openUnitFromNetwork('${u.code}')" class="cursor-pointer transition hover:bg-teal-50/35">
      <td class="p-3 font-extrabold text-slate-900 sticky left-0 z-10 bg-white border-r border-slate-100 whitespace-nowrap">${u.name}</td>
      <td class="p-3 text-right font-bold whitespace-nowrap">${netCellWithCmp(fmtInt(opV), fmtIntPlain, opV, bOp, pyOp)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtInt(newV), fmtIntPlain, newV, bNew, pyNew)}</td>
      <td class="p-3 text-right font-bold whitespace-nowrap">${netCellWithCmp(fmtInt(ipV), fmtIntPlain, ipV, bIp, pyIp)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtInt(govV), fmtIntPlain, govV, bGov, pyGov)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtInt(campV), fmtIntPlain, campV, bCamp, pyCamp)}</td>
      <td class="p-3 text-right font-semibold text-teal-800 whitespace-nowrap">${netCellWithCmp(fmtInt(prodV), fmtIntPlain, prodV, bProd, pyProd)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtRev(opR), fmtRevPlain, opR, bOpR, pyOpR)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtRev(ipR), fmtRevPlain, ipR, bIpR, pyIpR)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtRev(phR), fmtRevPlain, phR, bPh, pyPh)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtRev(opT), fmtRevPlain, opT, bOpt, pyOpt)}</td>
      <td class="p-3 text-right whitespace-nowrap">${netCellWithCmp(fmtRev(dbcsR), fmtRevPlain, dbcsR, bDbcs, pyDbcs)}</td>
      <td class="p-3 text-center whitespace-nowrap"><span title="${escSlideHtml(statusTooltip)}" class="${badge} text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">${stLabel}</span></td>
      <td class="p-3 text-right whitespace-nowrap">${subBadge}</td>
    </tr>`;
    return { stLabel, html };
  });

  const cntOnEl = document.getElementById('net-cnt-on');
  const cntRiskEl = document.getElementById('net-cnt-risk');
  const cntCritEl = document.getElementById('net-cnt-crit');
  if (cntOnEl) cntOnEl.textContent = String(onCnt);
  if (cntRiskEl) cntRiskEl.textContent = String(riskCnt);
  if (cntCritEl) cntCritEl.textContent = String(critCnt);

  [
    { id: 'net-pill-on', status: 'On Track', ring: 'ring-emerald-600' },
    { id: 'net-pill-risk', status: 'Watchlist', ring: 'ring-amber-500' },
    { id: 'net-pill-crit', status: 'Critical', ring: 'ring-rose-600' }
  ].forEach(cfg => {
    const pillEl = document.getElementById(cfg.id);
    if (!pillEl) return;
    const isAct = networkStatusFilter === cfg.status;
    pillEl.classList.toggle('ring-2', isAct);
    pillEl.classList.toggle('ring-offset-1', isAct);
    pillEl.classList.toggle(cfg.ring, isAct);
    pillEl.classList.toggle('opacity-55', !!networkStatusFilter && !isAct);
  });

  const includeAlumniNet = shouldIncludeAlumniInScope(activeUnits);
  const alumniGovAct = includeAlumniNet ? getAlumniGovAtPeriod(state.month, i, false) : null;
  const alumniGovBud = includeAlumniNet ? getAlumniGovAtPeriod(state.month, i, true) : null;
  const alumniGovPy = (includeAlumniNet && prevYi >= 0) ? getAlumniGovAtPeriod(state.month, prevYi, false) : null;
  const hasAlumniAvailable = includeAlumniNet && (alumniGovAct != null || alumniGovBud != null || alumniGovPy != null);
  const applyAlumniNet = hasAlumniAvailable && networkIncludeAlumni;

  const totHospitalGov = totGov;
  if (applyAlumniNet && alumniGovAct != null) totGov += alumniGovAct;
  if (applyAlumniNet && alumniGovBud != null) { totBudGov += alumniGovBud; hasBudGov = true; }

  const alumniRowHtml = (applyAlumniNet && !networkStatusFilter) ? `
    <tr class="bg-teal-50/40 border-t-2 border-teal-200/80">
      <td class="p-3 font-extrabold text-teal-900 sticky left-0 z-10 bg-teal-50/90 border-r border-teal-200/70 whitespace-nowrap">
        <span>Alumni Surgeries</span>
        <span class="ml-1.5 text-[9.5px] font-bold bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded-full">All-Hospitals Pool</span>
      </td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right font-extrabold text-teal-900 whitespace-nowrap">${netCellWithCmp(fmtInt(alumniGovAct), fmtIntPlain, alumniGovAct, alumniGovBud, alumniGovPy)}</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400 text-[10px] font-semibold">Excl. from Prod</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-right text-slate-400">&mdash;</td>
      <td class="p-3 text-center"><span class="bg-teal-100 text-teal-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">Network Pool</span></td>
      <td class="p-3 text-right text-teal-700 text-[11px] font-semibold">All Units</td>
    </tr>` : '';

  const filteredRows = networkStatusFilter ? rowItems.filter(x => x.stLabel === networkStatusFilter) : rowItems;
  const rows = filteredRows.length > 0
    ? (filteredRows.map(x => x.html).join('') + alumniRowHtml)
    : `<tr><td colspan="14" class="p-6 text-center text-xs text-slate-500">No active units are currently marked as <strong>${escSlideHtml(networkStatusFilter)}</strong> for ${escSlideHtml(state.month)}. <button type="button" onclick="toggleNetworkStatusFilter('')" class="text-teal-700 font-bold hover:underline ml-1">Show all ${activeUnits.length} units</button></td></tr>`;
  document.getElementById('net-table-body').innerHTML = rows;

  const rawPeriodDisp = formatPeriodDisplayLabel(state.month);
  const periodDisp = (rawPeriodDisp.includes(ctx.activeFy) || rawPeriodDisp.includes(formatFYLabel(ctx.activeFy)))
    ? rawPeriodDisp
    : `${rawPeriodDisp} (${ctx.activeFy})`;
  const subCntEl = document.getElementById('net-sub-cnt');
  const repPillEl = document.getElementById('net-reporting-pill');
  if (subCntEl) subCntEl.textContent = subCnt + ' / ' + activeUnits.length;
  if (repPillEl) {
    const allEntered = activeUnits.length > 0 && subCnt === activeUnits.length;
    repPillEl.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ' +
      (allEntered ? 'bg-teal-50 text-teal-800 border-teal-200' : 'bg-amber-50 text-amber-800 border-amber-200');
    const iconEl = repPillEl.querySelector('i');
    if (iconEl) iconEl.className = 'fa-solid fa-file-circle-check ' + (allEntered ? 'text-teal-600' : 'text-amber-600');
    repPillEl.title = 'Monthly Reporting: ' + subCnt + ' / ' + activeUnits.length + ' Units Entered (' + periodDisp + ')';
  }

  document.getElementById('net-kpi-cards').innerHTML = build9KpiCardsHtml({
    op: totOP, newOp: totNew, ip: totIP, gov: totGov, hospitalGov: totHospitalGov, alumniGov: applyAlumniNet ? alumniGovAct : null, alumniToggleAvailable: hasAlumniAvailable, alumniIncluded: applyAlumniNet, camps: totCamps,
    opRev: totOpRev, ipRev: totIpRev, pharm: totPharm, opt: totOpt, dbcs: totDbcs,
    budOp: totBudOP, budNew: totBudNew, budIp: totBudIP, budGov: totBudGov,
    budOpRev: totBudOpRev, budIpRev: totBudIpRev, budPharm: totBudPharm, budOpt: totBudOpt, budDbcs: totBudDbcs,
    hasBudOp: hasBudOP, hasBudNew: hasBudNew, hasBudIp: hasBudIP, hasBudGov: hasBudGov,
    hasBudOpRev: hasBudOpRev, hasBudIpRev: hasBudIpRev, hasBudPharm: hasBudPharm, hasBudOpt: hasBudOpt, hasBudDbcs: hasBudDbcs
  }, selectedNetworkKpi, 'selectNetworkKpiDetail', `All ${activeUnits.length} Units`);

  renderNetworkKpiAnalyticsPanel();
}

function selectNetworkKpiDetail(kpiKey) {
  selectedNetworkKpi = (!kpiKey || selectedNetworkKpi === kpiKey) ? null : kpiKey;
  renderNetwork();
  if (selectedNetworkKpi) {
    const panel = document.getElementById('net-kpi-analytics-panel');
    if (panel && typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function destroyNetworkDrillCharts() {
  if (netDrill5YrChartInst) { try { netDrill5YrChartInst.destroy(); } catch (e) {} netDrill5YrChartInst = null; }
  if (netDrillMomChartInst) { try { netDrillMomChartInst.destroy(); } catch (e) {} netDrillMomChartInst = null; }
}

function createNetworkDrillChart(canvasId, labels, datasets, kind) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;
  return new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10, padding: 10, font: { size: 11, weight: 'bold' } } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y == null ? '\u2014' : formatKpiDashPlain(kind, ctx.parsed.y)}`
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10, weight: 'bold' } } },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(148,163,184,0.18)' },
          ticks: { font: { size: 10 }, callback: v => formatKpiDashPlain(kind, v) }
        }
      }
    }
  });
}

function sumUnitsMetricExact(unitsList, periodOrMonthKey, kpiKey, fyIdx, useBudget, isSingleMonth) {
  let sum = 0;
  let has = false;
  (unitsList || []).forEach(u => {
    const rep = isSingleMonth ? getSingleMonthReport(u.code, periodOrMonthKey) : getReport(u.code, periodOrMonthKey);
    const val = getKpiRawMetricFromReport(rep, kpiKey, fyIdx, useBudget);
    if (val !== null && val !== undefined && !isNaN(Number(val))) {
      sum += Number(val);
      has = true;
    }
  });
  return has ? sum : null;
}

function getUnitNetworkStatusLabel(rep, fyIdx) {
  if (!rep) return 'Pending';
  const hasAny = [
    rep.vol?.op?.[fyIdx], rep.vol?.newOp?.[fyIdx], rep.vol?.ip?.[fyIdx], rep.vol?.gov?.[fyIdx], rep.vol?.camps?.[fyIdx],
    rep.fin?.opRev?.[fyIdx], rep.fin?.ipRev?.[fyIdx], rep.fin?.pharm?.[fyIdx], rep.fin?.opt?.[fyIdx], rep.fin?.dbcs?.[fyIdx]
  ].some(v => v != null && !isNaN(Number(v)));
  return hasAny ? computeStatusAtFyIdx(rep, fyIdx, networkCompareMode || 'BUDGET') : 'Pending';
}

function renderNetworkKpiAnalyticsPanel() {
  const panel = document.getElementById('net-kpi-analytics-panel');
  if (!panel) return;
  destroyNetworkDrillCharts();
  if (!selectedNetworkKpi) {
    panel.classList.add('hidden');
    panel.innerHTML = '';
    return;
  }

  const metric = KPI_DASHBOARD_METRICS.find(m => m.key === selectedNetworkKpi) || KPI_DASHBOARD_METRICS[0];
  const ctx = getActiveYearContext();
  const yi = ctx.yearIdx;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const activeFy = ctx.activeFy;
  const prevFy = prevYi >= 0 ? YEARS[prevYi] : null;
  const visYears = ctx.visibleYears;
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();

  // Respect active Network Status Filter when displaying unit-level drilldown rows
  const allUnitRows = activeUnits.map(u => {
    const rep = getReport(u.code, state.month);
    const yrVals = visYears.map((_, yIdx) => getKpiRawMetricFromReport(rep, metric.key, yIdx, false));
    const actVal = yrVals[yi];
    const pyVal = prevYi >= 0 ? yrVals[prevYi] : null;
    const budVal = getKpiRawMetricFromReport(rep, metric.key, yi, true);
    const firstNonNullIdx = yrVals.findIndex(v => v !== null && Number(v) > 0);
    const firstVal = firstNonNullIdx >= 0 ? yrVals[firstNonNullIdx] : null;
    const growthPct = (actVal !== null && firstVal !== null && firstVal > 0 && firstNonNullIdx < yi)
      ? ((Number(actVal) - Number(firstVal)) / Number(firstVal)) * 100
      : null;
    const achPct = computePercentAchievedVal(actVal, budVal);
    const unitSt = getUnitNetworkStatusLabel(rep, yi);
    return { u, rep, yrVals, actVal, pyVal, budVal, achPct, growthPct, unitSt };
  });
  const unitRowsData = networkStatusFilter
    ? allUnitRows.filter(row => row.unitSt === networkStatusFilter)
    : allUnitRows;
  const filteredUnits = unitRowsData.map(row => row.u);

  // Consolidated all-years totals (always over full active network for 5-yr charts, and filteredUnits for table footer)
  const includeAlumniDrill = (metric.key === 'gov' && shouldIncludeAlumniInScope(activeUnits) && networkIncludeAlumni);
  const alumniYrActuals = includeAlumniDrill ? visYears.map((_, yIdx) => getAlumniGovAtPeriod(state.month, yIdx, false)) : visYears.map(() => null);
  const alumniYrBudgets = includeAlumniDrill ? visYears.map((_, yIdx) => getAlumniGovAtPeriod(state.month, yIdx, true)) : visYears.map(() => null);
  const alumniCurAct = alumniYrActuals[yi];
  const alumniCurBud = alumniYrBudgets[yi];
  const alumniPyAct = prevYi >= 0 ? alumniYrActuals[prevYi] : null;
  const alumniFirstIdx = alumniYrActuals.findIndex(v => v !== null && Number(v) > 0);
  const alumniFirstVal = alumniFirstIdx >= 0 ? alumniYrActuals[alumniFirstIdx] : null;
  const alumniGrowth = (alumniCurAct !== null && alumniFirstVal !== null && alumniFirstVal > 0 && alumniFirstIdx < yi)
    ? ((Number(alumniCurAct) - Number(alumniFirstVal)) / Number(alumniFirstVal)) * 100
    : null;
  const hasAlumniBreakup = includeAlumniDrill && (alumniYrActuals.some(v => v !== null) || alumniYrBudgets.some(v => v !== null));

  const hospCurActual = sumUnitsMetricExact(activeUnits, state.month, metric.key, yi, false, false);
  const hospCurBudget = sumUnitsMetricExact(activeUnits, state.month, metric.key, yi, true, false);

  const addAlumniToVal = (hospVal, alVal) => (alVal === null || alVal === undefined) ? hospVal : ((hospVal || 0) + Number(alVal));
  const netYrActuals = visYears.map((_, yIdx) => addAlumniToVal(sumUnitsMetricExact(activeUnits, state.month, metric.key, yIdx, false, false), alumniYrActuals[yIdx]));
  const netYrBudgets = visYears.map((_, yIdx) => addAlumniToVal(sumUnitsMetricExact(activeUnits, state.month, metric.key, yIdx, true, false), alumniYrBudgets[yIdx]));
  const netCurActual = netYrActuals[yi];
  const netCurBudget = netYrBudgets[yi];
  const netPyActual = prevYi >= 0 ? netYrActuals[prevYi] : null;
  const netAchPct = computePercentAchievedVal(netCurActual, netCurBudget);
  const netAchTier = netAchPct !== null ? computeRatioStatusTier(netAchPct) : null;
  const netAchBadge = netAchPct !== null ? renderPctAchievedBadge(netCurActual, netCurBudget, false) : '<span class="text-xs text-slate-400 font-semibold">No Budget</span>';

  const firstNetIdx = netYrActuals.findIndex(v => v !== null && Number(v) > 0);
  const firstNetVal = firstNetIdx >= 0 ? netYrActuals[firstNetIdx] : null;
  const spanYrs = firstNetIdx >= 0 ? (yi - firstNetIdx) : 0;
  const multiYrGrowth = (netCurActual !== null && firstNetVal !== null && firstNetVal > 0 && spanYrs > 0)
    ? ((Number(netCurActual) - Number(firstNetVal)) / Number(firstNetVal)) * 100
    : null;
  const cagrPct = (multiYrGrowth !== null && spanYrs > 0 && netCurActual > 0 && firstNetVal > 0)
    ? (Math.pow(Number(netCurActual) / Number(firstNetVal), 1 / spanYrs) - 1) * 100
    : null;
  const enteredUnitCnt = activeUnits.filter(u => getKpiRawMetricFromReport(getReport(u.code, state.month), metric.key, yi, false) !== null).length;
  const budgetedUnitCnt = activeUnits.filter(u => getKpiRawMetricFromReport(getReport(u.code, state.month), metric.key, yi, true) !== null).length;

  // Month-on-Month series within active FY & PERIOD filter
  const rollup = parsePeriodRollup(state.month);
  const fyAllMonths = getMonthsForFY(activeFy);
  const fyMonthValues = fyAllMonths.map(x => x.value);
  const selMonIdx = fyMonthValues.indexOf(state.month);
  const seriesMonthKeys = rollup
    ? rollup.monthKeys
    : (selMonIdx >= 0 ? fyMonthValues.slice(0, selMonIdx + 1) : fyMonthValues);
  const momLabels = seriesMonthKeys.map(mk => String(mk).split(/\s+/)[0]);
  const momActuals = seriesMonthKeys.map(mk => addAlumniToVal(sumUnitsMetricExact(activeUnits, mk, metric.key, yi, false, true), includeAlumniDrill ? getAlumniGovAtPeriod(mk, yi, false) : null));
  const momBudgets = seriesMonthKeys.map(mk => addAlumniToVal(sumUnitsMetricExact(activeUnits, mk, metric.key, yi, true, true), includeAlumniDrill ? getAlumniGovAtPeriod(mk, yi, true) : null));
  const momPy = prevYi >= 0 ? seriesMonthKeys.map(mk => addAlumniToVal(sumUnitsMetricExact(activeUnits, mk, metric.key, prevYi, false, true), includeAlumniDrill ? getAlumniGovAtPeriod(mk, prevYi, false) : null)) : seriesMonthKeys.map(() => null);

  // Table header & unit rows + consolidated footer
  const scopeUnitsForFooter = filteredUnits;
  const includeAlumniFooter = hasAlumniBreakup && !networkStatusFilter;
  const footerYrTotals = visYears.map((_, yIdx) => addAlumniToVal(sumUnitsMetricExact(scopeUnitsForFooter, state.month, metric.key, yIdx, false, false), includeAlumniFooter ? alumniYrActuals[yIdx] : null));
  const footerBudTotal = addAlumniToVal(sumUnitsMetricExact(scopeUnitsForFooter, state.month, metric.key, yi, true, false), includeAlumniFooter ? alumniCurBud : null);
  const footerActTotal = footerYrTotals[yi];
  const footerPyTotal = prevYi >= 0 ? footerYrTotals[prevYi] : null;
  const footerFirstIdx = footerYrTotals.findIndex(v => v !== null && Number(v) > 0);
  const footerFirstVal = footerFirstIdx >= 0 ? footerYrTotals[footerFirstIdx] : null;
  const footerGrowth = (footerActTotal !== null && footerFirstVal !== null && footerFirstVal > 0 && footerFirstIdx < yi)
    ? ((Number(footerActTotal) - Number(footerFirstVal)) / Number(footerFirstVal)) * 100
    : null;

  const fmtCell = val => (val === null || val === undefined)
    ? '<span class="text-slate-300">&mdash;</span>'
    : formatKpiDashVal(metric.kind, val);

  const achTierCls = netAchTier === 'On Track' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : netAchTier === 'Watchlist' ? 'bg-amber-50 text-amber-700 border-amber-200'
    : netAchTier === 'Critical' ? 'bg-rose-50 text-rose-700 border-rose-200'
    : 'bg-slate-50 text-slate-600 border-slate-200';

  panel.classList.remove('hidden');
  panel.innerHTML = `
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-50 text-[#0F4C5C] border border-teal-200">KPI All-Year Deep Analytics</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
          ${networkStatusFilter ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${achTierCls} border">Filtered: ${escSlideHtml(networkStatusFilter)} (${filteredUnits.length} units)</span>` : ''}
        </div>
        <h3 class="text-base sm:text-lg font-extrabold text-slate-900 mt-1">${escSlideHtml(metric.fullLabel)} &mdash; Consolidated &amp; Unit-wise Performance (${escSlideHtml(visYears[0])} to ${escSlideHtml(activeFy)})</h3>
        <p class="text-[11px] text-slate-500">Same-period comparison across all ${visYears.length} financial years plus Month-on-Month trend &bull; Scale: ${escSlideHtml(getMoneyUnitBadgeLabel())}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" onclick="openKpiFromNetwork('${metric.key}')" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white hover:bg-[#0b3a46] transition">
          <i class="fa-solid fa-chart-line mr-1"></i> Full MoM Trend Page
        </button>
        <button type="button" onclick="selectNetworkKpiDetail(null)" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
          <i class="fa-solid fa-xmark mr-1"></i> Close
        </button>
      </div>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      <div class="bg-orange-50/50 border border-orange-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-orange-800">${escSlideHtml(activeFy)} Budget</div>
        <div class="text-base font-black text-slate-900 tabular-nums mt-0.5">${fmtCell(netCurBudget)}</div>
        <div class="text-[10px] text-slate-500 mt-0.5">${budgetedUnitCnt}/${activeUnits.length} units budgeted</div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${escSlideHtml(activeFy)} Actual</div>
        <div class="text-base font-black text-slate-900 tabular-nums mt-0.5">${fmtCell(netCurActual)}</div>
        <div class="text-[10px] text-slate-500 mt-0.5">${enteredUnitCnt}/${activeUnits.length} units entered</div>
      </div>
      <div class="border rounded-xl p-3 ${achTierCls}">
        <div class="text-[10px] font-bold uppercase">% Achieved vs Bud</div>
        <div class="mt-1">${netAchBadge}</div>
        <div class="text-[10px] mt-1 font-semibold">${netAchTier || 'Awaiting Budget'}</div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${prevFy ? `${escSlideHtml(prevFy)} PY` : 'Prior Year'}</div>
        <div class="text-base font-black text-slate-800 tabular-nums mt-0.5">${fmtCell(netPyActual)}</div>
        <div class="mt-0.5">${renderKpiYoyInline(netCurActual, netPyActual)} <span class="text-[10px] text-slate-500 ml-1">YoY</span></div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${firstNetIdx >= 0 ? `${escSlideHtml(visYears[firstNetIdx])} &rarr; ${escSlideHtml(activeFy)}` : 'Multi-Year Growth'}</div>
        <div class="text-base font-black ${getYoyTierTextClass(multiYrGrowth)} tabular-nums mt-0.5">
          ${multiYrGrowth === null ? '&mdash;' : `${multiYrGrowth >= 0 ? '+' : ''}${multiYrGrowth.toFixed(1)}%`}
        </div>
        <div class="text-[10px] text-slate-500 mt-0.5">${cagrPct === null ? 'Cumulative growth' : `CAGR: ${cagrPct >= 0 ? '+' : ''}${cagrPct.toFixed(1)}% / yr`}</div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">Top Unit (${escSlideHtml(activeFy)})</div>
        ${(() => {
          const best = unitRowsData.filter(x => x.actVal !== null).sort((a, b) => Number(b.actVal) - Number(a.actVal))[0];
          if (!best) return '<div class="text-sm font-bold text-slate-400 mt-1">&mdash;</div><div class="text-[10px] text-slate-400">No entries</div>';
          return `<div class="text-sm font-black text-[#0F4C5C] truncate mt-0.5" title="${escSlideHtml(best.u.name)}">${escSlideHtml(best.u.code)} (${escSlideHtml(best.u.city)})</div><div class="text-[11px] font-bold text-slate-700 tabular-nums mt-0.5">${fmtCell(best.actVal)}</div>`;
        })()}
      </div>
    </div>

    ${hasAlumniBreakup ? `
    <div class="bg-teal-50/60 border border-teal-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div class="flex items-start gap-2.5">
        <span class="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0 text-xs"><i class="fa-solid fa-people-group"></i></span>
        <div>
          <div class="text-xs font-black text-teal-950">Alumni Surgeries Breakup &mdash; All Hospitals Consolidated Pool (${escSlideHtml(activeFy)})</div>
          <div class="text-[11px] text-teal-800/80">Belongs to All Hospitals consolidated view only (excluded from individual units &amp; Camp Productivity).</div>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2 sm:gap-3 text-xs shrink-0">
        <div class="bg-white border border-slate-200 rounded-lg px-3 py-1.5">
          <div class="text-[9.5px] font-bold uppercase text-slate-400">Units Subtotal (${activeUnits.length})</div>
          <div class="font-extrabold text-slate-900 tabular-nums">Act: ${fmtCell(hospCurActual)}</div>
          <div class="text-[10px] text-slate-500 font-bold tabular-nums">Bud: ${fmtCell(hospCurBudget)} ${hospCurBudget > 0 && hospCurActual !== null ? `&bull; <span class="${((hospCurActual / hospCurBudget) * 100) > getCriteriaRules().budgetOnTrackMin ? 'text-emerald-700' : ((hospCurActual / hospCurBudget) * 100) >= getCriteriaRules().budgetWatchlistMin ? 'text-amber-700' : 'text-rose-700'}">${((hospCurActual / hospCurBudget) * 100).toFixed(1)}%</span>` : ''}</div>
        </div>
        <div class="bg-white border border-teal-300 rounded-lg px-3 py-1.5">
          <div class="text-[9.5px] font-bold uppercase text-teal-700">Alumni Surgeries</div>
          <div class="font-black text-teal-900 tabular-nums">Act: ${fmtCell(alumniCurAct)}</div>
          <div class="text-[10px] text-orange-700 font-bold tabular-nums">Bud: ${fmtCell(alumniCurBud)} ${alumniCurBud > 0 && alumniCurAct !== null ? `&bull; ${((alumniCurAct / alumniCurBud) * 100).toFixed(1)}%` : ''}</div>
        </div>
        <div class="bg-[#0F4C5C] text-white rounded-lg px-3 py-1.5">
          <div class="text-[9.5px] font-bold uppercase text-teal-200">All-Hospitals Total</div>
          <div class="font-black tabular-nums">Act: ${fmtCell(netCurActual)}</div>
          <div class="text-[10px] text-orange-300 font-bold tabular-nums">Bud: ${fmtCell(netCurBudget)} ${netCurBudget > 0 && netCurActual !== null ? `&bull; <span class="${((netCurActual / netCurBudget) * 100) > getCriteriaRules().budgetOnTrackMin ? 'text-emerald-300' : ((netCurActual / netCurBudget) * 100) >= getCriteriaRules().budgetWatchlistMin ? 'text-amber-300' : 'text-rose-300'}">${((netCurActual / netCurBudget) * 100).toFixed(1)}%</span>` : ''}</div>
        </div>
      </div>
    </div>` : ''}

    ${canUserViewGraphs(state.currentUser) ? `
    <div id="net-drill-charts-grid" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5">
        <div class="flex items-center justify-between gap-2 mb-2">
          <div>
            <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">All-Years Consolidated Trend (${escSlideHtml(visYears[0])} &ndash; ${escSlideHtml(activeFy)})</h4>
            <p class="text-[11px] text-slate-500">Same-period network total across rolling FYs: Budget vs Actual</p>
          </div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
        </div>
        <div class="h-60 relative"><canvas id="netDrill5YrChart"></canvas></div>
      </div>
      <div class="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5">
        <div class="flex items-center justify-between gap-2 mb-2">
          <div>
            <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Month-on-Month (${escSlideHtml(activeFy)}): PY vs Budget vs Actual</h4>
            <p class="text-[11px] text-slate-500">${seriesMonthKeys.length} month${seriesMonthKeys.length === 1 ? '' : 's'} in selected Period filter</p>
          </div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">${seriesMonthKeys.length} mo</span>
        </div>
        <div class="h-60 relative"><canvas id="netDrillMomChart"></canvas></div>
      </div>
    </div>` : '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-500"><i class="fa-solid fa-eye-slash mr-1.5 text-slate-400"></i>Visual charts are disabled for your user profile (tabular summary active).</div>'}

    <div class="border border-slate-200 rounded-xl overflow-hidden bg-white">
      <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Unit-wise All-Years Breakdown &mdash; ${escSlideHtml(metric.fullLabel)}</span>
        <span class="text-[11px] text-slate-500">Click any unit row to open its 6-Slide Review &bull; ${unitRowsData.length} of ${activeUnits.length} active units shown</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left whitespace-nowrap">
          <thead class="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th class="px-3 py-2.5 sticky left-0 bg-slate-50 z-10">Hospital Unit</th>
              ${visYears.slice(0, -1).map(fy => `<th class="px-3 py-2.5 text-right">${escSlideHtml(formatFYLabel(fy))}</th>`).join('')}
              <th class="px-3 py-2.5 text-right bg-orange-50/70 text-orange-800">Bud (${escSlideHtml(formatFYLabel(activeFy))})</th>
              <th class="px-3 py-2.5 text-right text-[#0F4C5C] bg-teal-50/60">${escSlideHtml(formatFYLabel(activeFy))} Act.</th>
              <th class="px-3 py-2.5 text-center">% Ach.</th>
              <th class="px-3 py-2.5 text-right">YoY %</th>
              <th class="px-3 py-2.5 text-right">Multi-Yr Growth</th>
              <th class="px-3 py-2.5 text-center">Unit Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${unitRowsData.length === 0 ? `<tr><td colspan="${visYears.length + 6}" class="px-4 py-6 text-center text-slate-400 font-semibold">No units match the active status filter.</td></tr>` : unitRowsData.map(row => {
              const gCls = row.growthPct === null ? 'text-slate-400' : `${getYoyTierTextClass(row.growthPct)} font-bold`;
              const gTxt = row.growthPct === null ? '&mdash;' : `${row.growthPct >= 0 ? '+' : ''}${row.growthPct.toFixed(1)}%`;
              const stCls = row.unitSt === 'On Track' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : row.unitSt === 'Watchlist' ? 'bg-amber-50 text-amber-700 border-amber-200'
                : row.unitSt === 'Pending' ? 'bg-slate-100 text-slate-600 border-slate-200'
                : 'bg-rose-50 text-rose-700 border-rose-200';
              return `
              <tr onclick="openUnitFromNetwork('${row.u.code}')" class="hover:bg-teal-50/40 cursor-pointer transition">
                <td class="px-3 py-2 sticky left-0 bg-white z-10 border-r border-slate-100">
                  <div class="font-bold text-slate-900">${escSlideHtml(row.u.name)}</div>
                  <div class="text-[10px] text-slate-400">${escSlideHtml(row.u.city)} &bull; ${escSlideHtml(row.u.code)}</div>
                </td>
                ${row.yrVals.slice(0, -1).map(v => `<td class="px-3 py-2 text-right tabular-nums text-slate-600">${fmtCell(v)}</td>`).join('')}
                <td class="px-3 py-2 text-right tabular-nums font-semibold text-orange-800 bg-orange-50/30">${fmtCell(row.budVal)}</td>
                <td class="px-3 py-2 text-right tabular-nums font-black text-slate-900 bg-teal-50/30">${fmtCell(row.yrVals[yi])}</td>
                <td class="px-3 py-2 text-center">${row.achPct !== null ? renderPctAchievedBadge(row.actVal, row.budVal, true) : '<span class="text-slate-300">&mdash;</span>'}</td>
                <td class="px-3 py-2 text-right tabular-nums">${renderKpiYoyInline(row.actVal, row.pyVal)}</td>
                <td class="px-3 py-2 text-right tabular-nums ${gCls}">${gTxt}</td>
                <td class="px-3 py-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${stCls}">${escSlideHtml(row.unitSt)}</span></td>
              </tr>`;
            }).join('')}
            ${includeAlumniFooter ? `
              <tr class="bg-teal-50/50 border-t-2 border-teal-200">
                <td class="px-3 py-2 sticky left-0 bg-teal-50/95 z-10 border-r border-teal-200">
                  <div class="font-extrabold text-teal-950">Alumni Surgeries</div>
                  <div class="text-[10px] text-teal-700 font-semibold">All-Hospitals Pool (Network)</div>
                </td>
                ${alumniYrActuals.slice(0, -1).map(v => `<td class="px-3 py-2 text-right tabular-nums text-teal-900">${fmtCell(v)}</td>`).join('')}
                <td class="px-3 py-2 text-right tabular-nums font-bold text-orange-800 bg-orange-50/40">${fmtCell(alumniCurBud)}</td>
                <td class="px-3 py-2 text-right tabular-nums font-black text-teal-950 bg-teal-100/50">${fmtCell(alumniCurAct)}</td>
                <td class="px-3 py-2 text-center">${alumniCurBud && alumniCurAct !== null ? renderPctAchievedBadge(alumniCurAct, alumniCurBud, true) : '<span class="text-slate-300">&mdash;</span>'}</td>
                <td class="px-3 py-2 text-right tabular-nums">${renderKpiYoyInline(alumniCurAct, alumniPyAct)}</td>
                <td class="px-3 py-2 text-right tabular-nums ${alumniGrowth === null ? 'text-slate-400' : `${getYoyTierTextClass(alumniGrowth)} font-bold`}">${alumniGrowth === null ? '&mdash;' : `${alumniGrowth >= 0 ? '+' : ''}${alumniGrowth.toFixed(1)}%`}</td>
                <td class="px-3 py-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-teal-100 text-teal-800 border-teal-200">Network Pool</span></td>
              </tr>` : ''}
          </tbody>
          <tfoot class="bg-slate-900 text-white font-bold">
            <tr>
              <td class="px-3 py-2.5 sticky left-0 bg-slate-900 z-10 text-[11px] uppercase tracking-wide">${networkStatusFilter ? `${escSlideHtml(networkStatusFilter)} Total (${scopeUnitsForFooter.length})` : (includeAlumniFooter ? `Consolidated Total (${scopeUnitsForFooter.length} Units + Alumni)` : `Consolidated Total (${scopeUnitsForFooter.length})`)}</td>
              ${footerYrTotals.slice(0, -1).map(v => `<td class="px-3 py-2.5 text-right tabular-nums text-slate-200">${v === null ? '&mdash;' : formatKpiDashPlain(metric.kind, v)}</td>`).join('')}
              <td class="px-3 py-2.5 text-right tabular-nums text-orange-300">${footerBudTotal === null ? '&mdash;' : formatKpiDashPlain(metric.kind, footerBudTotal)}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-teal-300 font-black">${footerYrTotals[yi] === null ? '&mdash;' : formatKpiDashPlain(metric.kind, footerYrTotals[yi])}</td>
              <td class="px-3 py-2.5 text-center">${footerBudTotal && footerActTotal !== null ? renderPctAchievedBadge(footerActTotal, footerBudTotal, true) : '<span class="text-slate-400">&mdash;</span>'}</td>
              <td class="px-3 py-2.5 text-right tabular-nums">${renderKpiYoyInline(footerActTotal, footerPyTotal)}</td>
              <td class="px-3 py-2.5 text-right tabular-nums ${footerGrowth === null ? 'text-slate-400' : footerGrowth >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${footerGrowth === null ? '&mdash;' : `${footerGrowth >= 0 ? '+' : ''}${footerGrowth.toFixed(1)}%`}</td>
              <td class="px-3 py-2.5 text-center text-[10px] text-slate-300">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  `;

  if (canUserViewGraphs(state.currentUser)) {
    // Render Charts using shared helper (Budget placed consistently on the LEFT of Actual for every FY with budget data)
    netDrill5YrChartInst = createNetworkDrillChart(
      'netDrill5YrChart',
      visYears.map(fy => formatFYLabel(fy)),
      [
        { label: 'Budget (Network)', data: netYrBudgets, backgroundColor: '#F58220', borderRadius: 6, barPercentage: 0.65 },
        { label: 'Actual (Network)', data: netYrActuals, backgroundColor: visYears.map((_, yIdx) => yIdx === yi ? '#0F4C5C' : '#64748B'), borderRadius: 6, barPercentage: 0.65 }
      ],
      metric.kind
    );

    netDrillMomChartInst = createNetworkDrillChart(
      'netDrillMomChart',
      momLabels,
      [
        ...(prevFy ? [{ type: 'line', label: `PY (${formatFYLabel(prevFy)})`, data: momPy, borderColor: '#94A3B8', backgroundColor: 'rgba(148,163,184,0.12)', borderWidth: 2, tension: 0.3, pointRadius: 2.5, fill: false }] : []),
        { type: 'bar', label: `Budget (${formatFYLabel(activeFy)})`, data: momBudgets, backgroundColor: 'rgba(245,130,32,0.85)', borderColor: '#D97706', borderRadius: 5, barPercentage: 0.72 },
        { type: 'bar', label: `Actual (${formatFYLabel(activeFy)})`, data: momActuals, backgroundColor: 'rgba(15,76,92,0.88)', borderColor: '#0F4C5C', borderRadius: 5, barPercentage: 0.72 }
      ],
      metric.kind
    );
  }
}

function openKpiFromNetwork(kpiKey) {
  selectedKpiDashboardMetric = kpiKey;
  switchTab('kpi');
}

function openUnitFromNetwork(code) {
  state.unitCode = code;
  document.getElementById('nav-unit-select').value = code;
  switchTab('review');
}

// ==================== 8B. ALL-KPI MONTH-ON-MONTH & UNIT DASHBOARD ====================
let kpiMomChartInst = null;
let kpiUnitBarChartInst = null;
let selectedKpiDashboardMetric = 'ipRev';
let kpiMomShowYoy = false;
let kpiMomShowProjection = false;
let kpiUnitCompareMode = 'BUDGET';
let kpiUnitStatusFilter = '';

const KPI_DASHBOARD_METRICS = [
  { key: 'op', label: 'Paying OP', fullLabel: 'Paying OP (OPD)', kind: 'vol', cat: 'Volume' },
  { key: 'newOp', label: 'New OP', fullLabel: 'New OP', kind: 'vol', cat: 'Volume' },
  { key: 'ip', label: 'Paying IP', fullLabel: 'Paying IP Surgeries', kind: 'vol', cat: 'Volume' },
  { key: 'gov', label: 'Non-Paying (GoV)', fullLabel: 'Non-Paying Surgeries (GoV)', kind: 'vol', cat: 'Outreach' },
  { key: 'camps', label: 'Eye Camps', fullLabel: 'Eye Screening Camps', kind: 'vol', cat: 'Outreach' },
  { key: 'campProd', label: 'Prod / Camp', fullLabel: 'Camp Productivity (GoV/Camp)', kind: 'ratio', cat: 'Outreach' },
  { key: 'opRev', label: 'OP Revenue', fullLabel: 'OP Revenue', kind: 'money', cat: 'Financial' },
  { key: 'opReal', label: 'OP Realisation', fullLabel: 'OP Realisation (\u20b9/OP)', kind: 'rs', cat: 'Financial' },
  { key: 'ipRev', label: 'IP Revenue', fullLabel: 'IP Revenue', kind: 'money', cat: 'Financial' },
  { key: 'ipReal', label: 'IP Realisation', fullLabel: 'IP Realisation (\u20b9/IP)', kind: 'rs', cat: 'Financial' },
  { key: 'pharm', label: 'Pharmacy', fullLabel: 'Pharmacy Revenue', kind: 'money', cat: 'Financial' },
  { key: 'opt', label: 'Optical', fullLabel: 'Optical Revenue', kind: 'money', cat: 'Financial' },
  { key: 'dbcs', label: 'DBCS Collection', fullLabel: 'DBCS Collection', kind: 'money', cat: 'Financial' }
];

function toggleKpiMomShowYoy() {
  kpiMomShowYoy = !kpiMomShowYoy;
  renderKpiDashboard();
}

function toggleKpiMomProjection() {
  kpiMomShowProjection = !kpiMomShowProjection;
  renderKpiDashboard();
}

function setKpiUnitCompareMode(mode) {
  kpiUnitCompareMode = mode === 'PY' ? 'PY' : mode === 'BOTH' ? 'BOTH' : 'BUDGET';
  renderKpiDashboard();
}

function setKpiUnitStatusFilter(st) {
  kpiUnitStatusFilter = (kpiUnitStatusFilter === st) ? '' : st;
  renderKpiDashboard();
}

function buildKpiSelectorPillsHtml(activeKey, isCompact) {
  const padCls = isCompact ? 'px-2.5 py-1 text-[10.5px]' : 'px-3 py-1.5 text-[11px]';
  return '<span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">KPI</span>' +
    KPI_DASHBOARD_METRICS.map(m => {
      const isOn = m.key === activeKey;
      const cls = isOn
        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
        : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:border-teal-300';
      return `<button type="button" onclick="setKpiDashboardMetric('${m.key}')" class="${cls} border ${padCls} rounded-full font-bold transition whitespace-nowrap">${escSlideHtml(m.label)}</button>`;
    }).join('');
}

function setKpiDashboardMetric(key) {
  if (!KPI_DASHBOARD_METRICS.some(m => m.key === key)) return;
  if (selectedKpiDashboardMetric === key) return;
  selectedKpiDashboardMetric = key;
  renderKpiDashboard();
}

function formatKpiDashVal(kind, val, compact) {
  if (val === null || val === undefined || isNaN(Number(val))) return '<span class="text-slate-400">&mdash;</span>';
  const n = Number(val);
  if (kind === 'money') return formatMoneyValue(n, true);
  if (kind === 'rs') return '\u20b9' + Math.round(n).toLocaleString('en-IN');
  return Math.round(n).toLocaleString('en-IN');
}

function formatKpiDashPlain(kind, val) {
  if (val === null || val === undefined || isNaN(Number(val))) return '-';
  const n = Number(val);
  if (kind === 'money') return formatMoneyValue(n, true);
  if (kind === 'rs') return '\u20b9' + Math.round(n).toLocaleString('en-IN');
  return Math.round(n).toLocaleString('en-IN');
}

function getKpiRawMetricFromReport(r, key, yi, useBudget) {
  if (!r || yi < 0) return null;
  const src = useBudget ? r.budget : r;
  if (!src) return null;
  if (key === 'op') return src.vol?.op?.[yi] ?? null;
  if (key === 'newOp') return src.vol?.newOp?.[yi] ?? null;
  if (key === 'ip') return src.vol?.ip?.[yi] ?? null;
  if (key === 'gov') return src.vol?.gov?.[yi] ?? null;
  if (key === 'camps') return src.vol?.camps?.[yi] ?? null;
  if (key === 'campProd') return computeCampProductivityVal(src.vol?.gov?.[yi], src.vol?.camps?.[yi]);
  if (key === 'opRev') return src.fin?.opRev?.[yi] ?? null;
  if (key === 'opReal') return computeRealisationVal(src.fin?.opRev?.[yi], src.vol?.op?.[yi]);
  if (key === 'ipRev') return src.fin?.ipRev?.[yi] ?? null;
  if (key === 'ipReal') return computeRealisationVal(src.fin?.ipRev?.[yi], src.vol?.ip?.[yi]);
  if (key === 'pharm') return src.fin?.pharm?.[yi] ?? null;
  if (key === 'opt') return src.fin?.opt?.[yi] ?? null;
  if (key === 'dbcs') return src.fin?.dbcs?.[yi] ?? null;
  return null;
}

function aggregateUnitsMonthKpis(unitsList, monthKey, yi, useBudget, opts) {
  const sums = { op: 0, newOp: 0, ip: 0, gov: 0, camps: 0, opRev: 0, ipRev: 0, pharm: 0, opt: 0, dbcs: 0 };
  const has = { op: false, newOp: false, ip: false, gov: false, camps: false, opRev: false, ipRev: false, pharm: false, opt: false, dbcs: false };
  (unitsList || []).forEach(u => {
    const rep = getSingleMonthReport(u.code, monthKey);
    const r = useBudget ? (rep.budget || null) : rep;
    if (!r) return;
    const vals = {
      op: r.vol?.op?.[yi],
      newOp: r.vol?.newOp?.[yi],
      ip: r.vol?.ip?.[yi],
      gov: r.vol?.gov?.[yi],
      camps: r.vol?.camps?.[yi],
      opRev: r.fin?.opRev?.[yi],
      ipRev: r.fin?.ipRev?.[yi],
      pharm: r.fin?.pharm?.[yi],
      opt: r.fin?.opt?.[yi],
      dbcs: r.fin?.dbcs?.[yi]
    };
    Object.keys(vals).forEach(k => {
      if (vals[k] !== null && vals[k] !== undefined && !isNaN(Number(vals[k]))) {
        sums[k] += Number(vals[k]);
        has[k] = true;
      }
    });
  });

  // Keep Camp Productivity strictly Hospital GoV ÷ Camps (exclude Alumni Surgeries)
  const hasHospitalGov = has.gov;
  const hospitalGovSum = sums.gov;
  const includeAlumni = (opts && opts.includeAlumni !== undefined) ? !!opts.includeAlumni : shouldIncludeAlumniInScope(unitsList);
  const alumniGovVal = includeAlumni ? getAlumniGovAtPeriod(monthKey, yi, useBudget) : null;
  if (alumniGovVal !== null) {
    sums.gov += alumniGovVal;
    has.gov = true;
  }

  return {
    op: has.op ? Math.round(sums.op) : null,
    newOp: has.newOp ? Math.round(sums.newOp) : null,
    ip: has.ip ? Math.round(sums.ip) : null,
    gov: has.gov ? Math.round(sums.gov) : null,
    hospitalGov: hasHospitalGov ? Math.round(hospitalGovSum) : null,
    alumniGov: alumniGovVal,
    camps: has.camps ? Math.round(sums.camps) : null,
    campProd: (hasHospitalGov && has.camps && sums.camps > 0) ? computeCampProductivityVal(hospitalGovSum, sums.camps) : null,
    opRev: has.opRev ? sums.opRev : null,
    opReal: (has.opRev && has.op && sums.op > 0) ? computeRealisationVal(sums.opRev, sums.op) : null,
    ipRev: has.ipRev ? sums.ipRev : null,
    ipReal: (has.ipRev && has.ip && sums.ip > 0) ? computeRealisationVal(sums.ipRev, sums.ip) : null,
    pharm: has.pharm ? sums.pharm : null,
    opt: has.opt ? sums.opt : null,
    dbcs: has.dbcs ? sums.dbcs : null
  };
}

function summarizeMonthSeries(rowsByMonth, key) {
  const numRows = rowsByMonth.filter(x => x && x[key] !== null && x[key] !== undefined && !isNaN(Number(x[key])));
  if (numRows.length === 0) return null;
  if (key === 'campProd') {
    const g = rowsByMonth.reduce((s, r) => s + (r && (r.hospitalGov != null ? r.hospitalGov : r.gov) != null ? Number(r.hospitalGov != null ? r.hospitalGov : r.gov) : 0), 0);
    const c = rowsByMonth.reduce((s, r) => s + (r && r.camps != null ? Number(r.camps) : 0), 0);
    return c > 0 ? computeCampProductivityVal(g, c) : null;
  }
  if (key === 'opReal') {
    const rev = rowsByMonth.reduce((s, r) => s + (r && r.opRev != null ? Number(r.opRev) : 0), 0);
    const cnt = rowsByMonth.reduce((s, r) => s + (r && r.op != null ? Number(r.op) : 0), 0);
    return cnt > 0 ? computeRealisationVal(rev, cnt) : null;
  }
  if (key === 'ipReal') {
    const rev = rowsByMonth.reduce((s, r) => s + (r && r.ipRev != null ? Number(r.ipRev) : 0), 0);
    const cnt = rowsByMonth.reduce((s, r) => s + (r && r.ip != null ? Number(r.ip) : 0), 0);
    return cnt > 0 ? computeRealisationVal(rev, cnt) : null;
  }
  const tot = numRows.reduce((s, r) => s + Number(r[key]), 0);
  return KPI_MONEY_INPUT_KEYS.includes(key) ? tot : Math.round(tot);
}

function renderKpiYoyInline(cur, prev) {
  if (cur === null || cur === undefined || prev === null || prev === undefined || Number(prev) === 0) {
    return '<span class="text-slate-400 text-[10px]">&mdash;</span>';
  }
  const pct = ((Number(cur) - Number(prev)) / Math.abs(Number(prev))) * 100;
  const tier = computeYoyStatusTier(pct);
  const cls = tier === 'On Track' ? 'text-emerald-700 bg-emerald-50' : tier === 'Watchlist' ? 'text-amber-700 bg-amber-50' : 'text-rose-700 bg-rose-50';
  return `<span class="${cls} px-1.5 py-0.5 rounded font-extrabold text-[10px] whitespace-nowrap">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
}

function renderKpiDashboard() {
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const isRestrictedUh = !!(state.currentUser && !isMultiOrAllUnitUser(state.currentUser));
  const scopeCode = isRestrictedUh ? (activeUnits[0] ? activeUnits[0].code : state.currentUser.unit) : (state.kpiUnitScope || 'ALL');
  const selectedUnitObj = scopeCode !== 'ALL' ? (activeUnits.find(u => u.code === scopeCode) || activeUnits[0]) : null;
  const scopedUnits = selectedUnitObj ? [selectedUnitObj] : activeUnits;
  const scopeTitle = selectedUnitObj ? `${selectedUnitObj.name} (${selectedUnitObj.city})` : `Consolidated (${activeUnits.length} Active Units)`;
  const showGraphs = canUserViewGraphs(state.currentUser);
  document.getElementById('kpi-mom-chart-card')?.classList.toggle('hidden', !showGraphs);
  document.getElementById('kpi-unit-chart-card')?.classList.toggle('hidden', !showGraphs);

  const ctx = getActiveYearContext();
  const yi = ctx.yearIdx;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const ppyYi = yi > 1 ? yi - 2 : -1;
  const activeFy = ctx.activeFy;
  const prevFy = prevYi >= 0 ? YEARS[prevYi] : null;
  const ppyFy = ppyYi >= 0 ? YEARS[ppyYi] : null;
  const rollup = parsePeriodRollup(state.month);
  const fyAllMonths = getMonthsForFY(activeFy);

  if (typeof renderUnitHeadAllKpiCardsSection === 'function') {
    const uhUnitObj = selectedUnitObj || activeUnits.find(u => u.code === state.unitCode) || activeUnits[0];
    renderUnitHeadAllKpiCardsSection(uhUnitObj, ctx);
  }

  // Month sequence shown across the Month-on-Month chart & table strictly follows the selected PERIOD filter:
  // - Quarterly (Q1..Q4), Half-Yearly (H1/H2), YTD, or ALL -> exact rollup months
  // - Monthly -> Apr through selected month within the active FY
  const fyMonthValues = fyAllMonths.map(x => x.value);
  const selMonIdx = fyMonthValues.indexOf(state.month);
  const seriesMonthKeys = (kpiMomShowProjection && (!rollup || rollup.code === 'YTD' || rollup.code === 'ALL'))
    ? fyMonthValues
    : (rollup ? rollup.monthKeys : (selMonIdx >= 0 ? fyMonthValues.slice(0, selMonIdx + 1) : fyMonthValues));
  const summaryMonthKeys = rollup ? rollup.monthKeys : seriesMonthKeys;
  const summaryColTitle = rollup
    ? (rollup.code === 'YTD' ? `YTD (Apr\u2013${rollup.cutoffMon})` : rollup.code === 'ALL' ? 'Full FY' : `${rollup.code} Total`)
    : 'FY YTD';

  // Header & scope badges
  const subEl = document.getElementById('kpi-mom-subtitle');
  if (subEl) subEl.textContent = `${scopeTitle} \u2022 ${formatFYLabel(activeFy)} \u2022 ${formatPeriodDisplayLabel(state.month)}`;
  const badgesEl = document.getElementById('kpi-scope-badges');
  if (badgesEl) {
    badgesEl.innerHTML = `
      <span class="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full">${escSlideHtml(formatFYLabel(activeFy))}</span>
      <span class="bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-1 rounded-full">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
      <span class="bg-orange-50 text-orange-800 border border-orange-200 px-2.5 py-1 rounded-full">${escSlideHtml(selectedUnitObj ? selectedUnitObj.code : `All ${activeUnits.length} Units`)}</span>`;
  }
  const tableHeadingEl = document.getElementById('kpi-table-heading');
  if (tableHeadingEl) tableHeadingEl.textContent = `Month-wise KPI Breakdown \u2014 ${scopeTitle}`;
  const tableNoteEl = document.getElementById('kpi-table-unit-note');
  if (tableNoteEl) tableNoteEl.textContent = `Money Scale: ${getMoneyUnitBadgeLabel()} \u2022 ${prevFy ? `${formatFYLabel(prevFy)} vs ${formatFYLabel(activeFy)}` : formatFYLabel(activeFy)}`;

  // KPI selector pills
  const activeMetric = KPI_DASHBOARD_METRICS.find(m => m.key === selectedKpiDashboardMetric) || KPI_DASHBOARD_METRICS[0];
  const pillsEl = document.getElementById('kpi-line-pills');
  if (pillsEl) pillsEl.innerHTML = buildKpiSelectorPillsHtml(activeMetric.key, false);
  const unitPillsEl = document.getElementById('kpi-unit-line-pills');
  if (unitPillsEl) unitPillsEl.innerHTML = buildKpiSelectorPillsHtml(activeMetric.key, true);

  // Compute month-by-month actual, budget & prior-year snapshots
  const monthCols = seriesMonthKeys.map(mk => {
    const act = aggregateUnitsMonthKpis(scopedUnits, mk, yi, false);
    const bud = aggregateUnitsMonthKpis(scopedUnits, mk, yi, true);
    const py = prevYi >= 0 ? aggregateUnitsMonthKpis(scopedUnits, mk, prevYi, false) : null;
    const ppy = ppyYi >= 0 ? aggregateUnitsMonthKpis(scopedUnits, mk, ppyYi, false) : null;
    return {
      monthKey: mk,
      shortLabel: String(mk).split(/\s+/)[0],
      isInPeriod: summaryMonthKeys.includes(mk),
      act,
      bud,
      py,
      ppy
    };
  });

  // Summary rollup (in MONTHLY mode, match Budget & PY on months where Actual has entries for apples-to-apples YTD comparison)
  const summaryActualCols = monthCols.filter(c => summaryMonthKeys.includes(c.monthKey));
  const appleToAppleCols = (!rollup)
    ? summaryActualCols.filter(c => c.act[activeMetric.key] !== null)
    : summaryActualCols;
  const summaryLabelFinal = (!rollup && appleToAppleCols.length > 0 && appleToAppleCols.length < 12)
    ? `YTD (Apr\u2013${appleToAppleCols[appleToAppleCols.length - 1].shortLabel})`
    : summaryColTitle;

  const selActSeries = monthCols.map(c => c.act[activeMetric.key]);
  const selBudSeries = monthCols.map(c => c.bud[activeMetric.key]);
  const selPySeries = monthCols.map(c => c.py ? c.py[activeMetric.key] : null);
  const selPpySeries = monthCols.map(c => c.ppy ? c.ppy[activeMetric.key] : null);
  const selActTotal = summarizeMonthSeries(summaryActualCols.map(c => c.act), activeMetric.key);
  const selMatchingCols = (!rollup && appleToAppleCols.length > 0) ? appleToAppleCols : summaryActualCols;
  const selBudTotal = summarizeMonthSeries(selMatchingCols.map(c => c.bud), activeMetric.key);
  const selPyTotal = prevYi >= 0 ? summarizeMonthSeries(selMatchingCols.map(c => c.py), activeMetric.key) : null;
  const selPpyTotal = ppyYi >= 0 ? summarizeMonthSeries(selMatchingCols.map(c => c.ppy), activeMetric.key) : null;

  const allowForecastAccess = canUserAccessTab(state.currentUser, 'forecast');
  if (!allowForecastAccess) kpiMomShowProjection = false;
  const openFcBtn = document.getElementById('kpi-open-forecast-btn');
  if (openFcBtn) openFcBtn.classList.toggle('hidden', !allowForecastAccess);
  document.querySelectorAll('.fc-access-btn').forEach(el => el.classList.toggle('hidden', !allowForecastAccess));

  const projBtn = document.getElementById('kpi-proj-toggle-btn');
  if (projBtn) {
    projBtn.className = (allowForecastAccess ? 'inline-flex ' : 'hidden ') + 'items-center gap-1 border px-2.5 py-1 rounded-full text-[11px] font-extrabold transition ' +
      (kpiMomShowProjection ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs' : 'bg-white hover:bg-indigo-50 text-indigo-800 border-indigo-200');
    projBtn.innerHTML = kpiMomShowProjection
      ? '<i class="fa-solid fa-chart-line"></i> <span>Projection: ON</span>'
      : '<i class="fa-solid fa-chart-line text-indigo-600"></i> <span>Show Projection</span>';
  }

  let selProjSeries = null;
  let fyProjectedFullTotal = null;
  let fyBudgetFullTotal = null;
  if (kpiMomShowProjection && typeof computeAllKpiProjections === 'function') {
    const { forecasts } = computeAllKpiProjections(scopedUnits, 'SARIMAX', 'LATEST');
    const fcObj = forecasts && forecasts[activeMetric.key];
    if (fcObj) {
      const stepByMon = new Map();
      [...(fcObj.THIS_FY || []), ...(fcObj.FY || [])].forEach(s => {
        if (s && s.shortMon && s.targetFy) stepByMon.set(`${s.shortMon}|${s.targetFy}`, s);
      });
      let lastActIdx = -1;
      selActSeries.forEach((v, idx) => { if (v !== null && v !== undefined) lastActIdx = idx; });
      selProjSeries = monthCols.map((c, idx) => {
        if (idx === lastActIdx) return selActSeries[idx];
        if (idx > lastActIdx) {
          const st = stepByMon.get(`${c.shortLabel}|${activeFy}`);
          return st ? Number(st.base) : null;
        }
        return null;
      });
      fyProjectedFullTotal = summarizeForecastHorizon(fcObj.THIS_FY || [], activeMetric.key, 'BASE', fcObj.closedThisFyRows || []);
      const fyBudRows = monthCols.map(c => c.bud).filter(b => b && b[activeMetric.key] !== null);
      if (fyBudRows.length) fyBudgetFullTotal = summarizeMonthSeries(fyBudRows, activeMetric.key);
    }
  }

  const chartTitleEl = document.getElementById('kpi-chart-title');
  const alumniYtdSum = (activeMetric.key === 'gov' && shouldIncludeAlumniInScope(scopedUnits))
    ? summaryActualCols.reduce((s, c) => s + (c.act && c.act.alumniGov != null ? Number(c.act.alumniGov) : 0), 0)
    : 0;
  if (chartTitleEl) {
    chartTitleEl.innerHTML = escSlideHtml(`${activeMetric.fullLabel} \u2014 ${scopeTitle}`) +
      (alumniYtdSum > 0 ? ` <span class="ml-1.5 inline-flex items-center text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-full">Includes Alumni Pool: +${Math.round(alumniYtdSum).toLocaleString()}</span>` : '');
  }
  const chartLegendEl = document.getElementById('kpi-chart-legend');
  if (chartLegendEl) {
    const parts = [];
    if (ppyFy) parts.push(`<span class="inline-flex items-center gap-1.5 mr-3"><span class="w-3 h-1 rounded-full bg-indigo-500 inline-block"></span>PPY (${escSlideHtml(formatFYLabel(ppyFy))})</span>`);
    if (prevFy) parts.push(`<span class="inline-flex items-center gap-1.5 mr-3"><span class="w-3 h-1 rounded-full bg-slate-400 inline-block"></span>PY (${escSlideHtml(formatFYLabel(prevFy))})</span>`);
    parts.push(`<span class="inline-flex items-center gap-1.5 mr-3"><span class="w-3 h-1 rounded-full bg-[#F58220] inline-block"></span>Budget (${escSlideHtml(formatFYLabel(activeFy))})</span>`);
    parts.push(`<span class="inline-flex items-center gap-1.5 mr-3"><span class="w-3 h-1 rounded-full bg-teal-600 inline-block"></span>Actual (${escSlideHtml(formatFYLabel(activeFy))})</span>`);
    if (kpiMomShowProjection && selProjSeries) parts.push(`<span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 border-b-2 border-dashed border-purple-600 inline-block"></span>Projected (${escSlideHtml(formatFYLabel(activeFy))})</span>`);
    chartLegendEl.innerHTML = parts.join('');
  }
  const chartStatsEl = document.getElementById('kpi-chart-stats');
  if (chartStatsEl) {
    chartStatsEl.innerHTML = `
      <span class="bg-white border border-orange-200 text-slate-700 px-2.5 py-1 rounded-lg">Budget: <strong class="text-orange-700">${formatKpiDashVal(activeMetric.kind, selBudTotal)}</strong></span>
      <span class="bg-white border border-slate-200 text-slate-700 px-2.5 py-1 rounded-lg">${escSlideHtml(summaryLabelFinal)} Actual: <strong class="text-teal-700">${formatKpiDashVal(activeMetric.kind, selActTotal)}</strong></span>
      <span class="bg-white border border-slate-200 text-slate-700 px-2 py-1 rounded-lg inline-flex items-center gap-1">% Ach.: ${renderPctAchievedBadge(selActTotal, selBudTotal)}</span>
      ${prevFy ? `<span class="bg-white border border-slate-200 text-slate-600 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5"><span>PY: <strong>${formatKpiDashVal(activeMetric.kind, selPyTotal)}</strong></span>${renderKpiYoyInline(selActTotal, selPyTotal)}</span>` : ''}
      ${ppyFy ? `<span class="bg-white border border-indigo-200 text-slate-600 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5" title="2-Year Growth vs ${escSlideHtml(formatFYLabel(ppyFy))}"><span>PPY: <strong class="text-indigo-700">${formatKpiDashVal(activeMetric.kind, selPpyTotal)}</strong></span>${renderKpiYoyInline(selActTotal, selPpyTotal)}</span>` : ''}
      ${(kpiMomShowProjection && fyProjectedFullTotal != null) ? `<span class="bg-purple-50 border border-purple-200 text-purple-900 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5" title="4-5 Year SARIMAX Full-Year Outlook (YTD Actual + Remaining Months Projected)"><span>${escSlideHtml(formatFYLabel(activeFy))} Projected: <strong>${formatKpiDashVal(activeMetric.kind, fyProjectedFullTotal)}</strong></span>${fyBudgetFullTotal ? renderPctAchievedBadge(fyProjectedFullTotal, fyBudgetFullTotal) : ''}</span>` : ''}`;
  }

  // Render Chart 1: Smooth Month-on-Month Spline Area Chart (PY, Budget, Actual) — skip redraw if unchanged
  const momCanvas = document.getElementById('kpiMomChart');
  if (showGraphs && momCanvas && typeof Chart !== 'undefined') {
    const c2d = momCanvas.getContext('2d');
    const grad = c2d && c2d.createLinearGradient ? c2d.createLinearGradient(0, 0, 0, 280) : null;
    if (grad) {
      grad.addColorStop(0, 'rgba(13, 148, 136, 0.20)');
      grad.addColorStop(1, 'rgba(13, 148, 136, 0.01)');
    }
    const datasets = [];
    if (ppyFy) {
      datasets.push({
        label: `PPY (${formatFYLabel(ppyFy)})`,
        data: selPpySeries,
        borderColor: '#6366F1',
        backgroundColor: 'transparent',
        borderWidth: 1.8,
        borderDash: [4, 3],
        pointRadius: 2.5,
        pointHoverRadius: 4.5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#6366F1',
        pointBorderWidth: 1.6,
        tension: 0.35,
        spanGaps: false
      });
    }
    if (prevFy) {
      datasets.push({
        label: `PY (${formatFYLabel(prevFy)})`,
        data: selPySeries,
        borderColor: '#94A3B8',
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#94A3B8',
        pointBorderWidth: 1.8,
        tension: 0.35,
        spanGaps: false
      });
    }
    datasets.push({
      label: `Budget (${formatFYLabel(activeFy)})`,
      data: selBudSeries,
      borderColor: '#F58220',
      backgroundColor: 'transparent',
      borderWidth: 2.3,
      pointRadius: 3,
      pointHoverRadius: 5,
      pointBackgroundColor: '#FFFFFF',
      pointBorderColor: '#F58220',
      pointBorderWidth: 2,
      tension: 0.35,
      spanGaps: false
    });
    datasets.push({
      label: `Actual (${formatFYLabel(activeFy)})`,
      data: selActSeries,
      borderColor: '#0D9488',
      backgroundColor: grad || 'rgba(13, 148, 136, 0.14)',
      fill: true,
      borderWidth: 2.8,
      pointRadius: 3.5,
      pointHoverRadius: 6,
      pointBackgroundColor: '#0D9488',
      pointBorderColor: '#FFFFFF',
      pointBorderWidth: 1.8,
      tension: 0.35,
      spanGaps: false
    });
    if (kpiMomShowProjection && selProjSeries) {
      datasets.push({
        label: `Projected (${formatFYLabel(activeFy)})`,
        data: selProjSeries,
        borderColor: '#9333EA',
        backgroundColor: 'rgba(147, 51, 234, 0.08)',
        borderWidth: 2.6,
        borderDash: [6, 4],
        pointRadius: 3.5,
        pointHoverRadius: 5.5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#9333EA',
        pointBorderWidth: 2,
        tension: 0.35,
        spanGaps: false
      });
    }
    const momLabels = monthCols.map(c => c.shortLabel);
    const momSig = JSON.stringify({
      key: activeMetric.key,
      kind: activeMetric.kind,
      scale: getMoneyUnitBadgeLabel(),
      labels: momLabels,
      series: datasets.map(d => ({ l: d.label, d: d.data }))
    });
    if (!(kpiMomChartInst && kpiMomChartInst.canvas === momCanvas && kpiMomChartInst._sankaraSig === momSig)) {
      if (kpiMomChartInst) { kpiMomChartInst.destroy(); kpiMomChartInst = null; }
      kpiMomChartInst = new Chart(c2d, {
        type: 'line',
        data: {
          labels: momLabels,
          datasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: true, position: 'top', labels: { boxWidth: 18, font: { size: 11, weight: 'bold' } } },
            tooltip: {
              callbacks: {
                label: (ctxItem) => {
                  const v = ctxItem.parsed ? ctxItem.parsed.y : null;
                  return `${ctxItem.dataset.label}: ${formatKpiDashPlain(activeMetric.kind, v)}`;
                },
                afterBody: (items) => {
                  const idx = items && items[0] ? items[0].dataIndex : -1;
                  if (idx < 0 || !monthCols[idx]) return [];
                  const col = monthCols[idx];
                  const pct = computePercentAchievedVal(col.act[activeMetric.key], col.bud[activeMetric.key]);
                  return pct === null ? [] : [`% Achieved (vs Budget): ${pct.toFixed(1)}%`];
                }
              }
            }
          },
          scales: {
            x: { grid: { color: 'rgba(226, 232, 240, 0.65)' }, ticks: { font: { size: 11, weight: '600' }, color: '#475569' } },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(226, 232, 240, 0.65)' },
              ticks: {
                font: { size: 11 },
                color: '#475569',
                callback: (v) => formatKpiDashPlain(activeMetric.kind, v)
              }
            }
          }
        }
      });
      kpiMomChartInst._sankaraSig = momSig;
    }
  } else if (kpiMomChartInst) {
    kpiMomChartInst.destroy();
    kpiMomChartInst = null;
  }

  const yoyBtn = document.getElementById('kpi-mom-toggle-yoy');
  if (yoyBtn) {
    yoyBtn.textContent = kpiMomShowYoy ? 'Hide YoY %' : 'Show YoY %';
    yoyBtn.className = 'text-[11px] font-bold border px-2.5 py-1 rounded-full transition ' +
      (kpiMomShowYoy ? 'bg-slate-800 text-white border-slate-800' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200');
  }

  // Render Table 1: Month-wise KPI Matrix (PY | Budget | Actual | % Ach. [+ optional YoY])
  const momThead = document.getElementById('kpi-mom-thead');
  const momTbody = document.getElementById('kpi-mom-tbody');
  if (momThead && momTbody) {
    const showYoyCol = !!(prevFy && kpiMomShowYoy);
    const colsPerGroup = (prevFy ? 1 : 0) + 3 + (showYoyCol ? 1 : 0); // [PY], Budget, Actual, % Ach., [YoY]
    const groupRow1 = `
      <tr class="text-[10.5px] uppercase tracking-wider">
        <th rowspan="2" class="sticky left-0 z-20 bg-[#0B192C] text-white p-3 min-w-[175px] border-r border-slate-700 align-middle">KPI / Line Item</th>
        ${monthCols.map(c => `<th colspan="${colsPerGroup}" class="px-2 py-2 text-center font-extrabold text-white ${c.isInPeriod ? 'bg-[#0F4C5C]' : 'bg-slate-700'} border-r border-slate-600/60 whitespace-nowrap">${escSlideHtml(c.shortLabel)}</th>`).join('')}
        <th colspan="${colsPerGroup}" class="px-2.5 py-2 text-center font-extrabold text-white bg-sank-dark border-l-2 border-orange-300 whitespace-nowrap">${escSlideHtml(summaryLabelFinal)}</th>
      </tr>`;
    const subColHtml =
      (prevFy ? '<th class="px-2 py-1.5 text-right bg-slate-100 text-slate-500 font-bold text-[10px]">PY</th>' : '') +
      '<th class="px-2 py-1.5 text-right bg-orange-50/70 text-orange-800 font-bold text-[10px]">Budget</th>' +
      '<th class="px-2 py-1.5 text-right bg-teal-50/70 text-teal-900 font-extrabold text-[10px]">Actual</th>' +
      `<th class="px-2 py-1.5 text-right bg-slate-100 text-slate-700 font-extrabold text-[10px] ${showYoyCol ? '' : 'border-r border-slate-200'}">% Ach.</th>` +
      (showYoyCol ? '<th class="px-2 py-1.5 text-right bg-slate-100 text-slate-500 font-bold text-[10px] border-r border-slate-200">YoY</th>' : '');
    const groupRow2 = `<tr>${monthCols.map(() => subColHtml).join('')}${subColHtml}</tr>`;
    momThead.innerHTML = groupRow1 + groupRow2;

    momTbody.innerHTML = KPI_DASHBOARD_METRICS.map(m => {
      const isActiveRow = m.key === activeMetric.key;
      const rowBg = isActiveRow ? 'bg-teal-50/60' : 'bg-white hover:bg-slate-50/90';
      const stickyBg = isActiveRow ? 'bg-teal-50 border-l-4 border-l-teal-600' : 'bg-white group-hover:bg-slate-50';
      const monthCells = monthCols.map(c => {
        const aVal = c.act[m.key];
        const bVal = c.bud[m.key];
        const pVal = c.py ? c.py[m.key] : null;
        return (prevFy ? `<td class="px-2 py-2 text-right text-slate-500 whitespace-nowrap">${formatKpiDashVal(m.kind, pVal)}</td>` : '') +
          `<td class="px-2 py-2 text-right text-orange-900/90 bg-orange-50/25 font-semibold whitespace-nowrap">${formatKpiDashVal(m.kind, bVal)}</td>` +
          `<td class="px-2 py-2 text-right font-extrabold text-teal-900 bg-teal-50/35 whitespace-nowrap">${formatKpiDashVal(m.kind, aVal)}</td>` +
          `<td class="px-1.5 py-2 text-right ${showYoyCol ? '' : 'border-r border-slate-200/80'} whitespace-nowrap">${renderPctAchievedBadge(aVal, bVal)}</td>` +
          (showYoyCol ? `<td class="px-1.5 py-2 text-right border-r border-slate-200/80 whitespace-nowrap">${renderKpiYoyInline(aVal, pVal)}</td>` : '');
      }).join('');

      const mActRows = summaryActualCols.map(c => c.act);
      const mPopCols = (!rollup) ? summaryActualCols.filter(c => c.act[m.key] !== null) : summaryActualCols;
      const mMatchCols = (!rollup && mPopCols.length > 0) ? mPopCols : summaryActualCols;
      const sumAct = summarizeMonthSeries(mActRows, m.key);
      const sumBud = summarizeMonthSeries(mMatchCols.map(c => c.bud), m.key);
      const sumPy = prevFy ? summarizeMonthSeries(mMatchCols.map(c => c.py), m.key) : null;
      const sumCells =
        (prevFy ? `<td class="px-2 py-2 text-right text-slate-600 font-semibold bg-orange-50/25 border-l-2 border-orange-200 whitespace-nowrap">${formatKpiDashVal(m.kind, sumPy)}</td>` : '') +
        `<td class="px-2 py-2 text-right text-orange-900 font-bold bg-orange-50/45 ${prevFy ? '' : 'border-l-2 border-orange-200'} whitespace-nowrap">${formatKpiDashVal(m.kind, sumBud)}</td>` +
        `<td class="px-2 py-2 text-right font-black text-slate-900 bg-orange-50/70 whitespace-nowrap">${formatKpiDashVal(m.kind, sumAct)}</td>` +
        `<td class="px-2 py-2 text-right bg-orange-50/35 whitespace-nowrap">${renderPctAchievedBadge(sumAct, sumBud)}</td>` +
        (showYoyCol ? `<td class="px-2 py-2 text-right bg-orange-50/25 whitespace-nowrap">${renderKpiYoyInline(sumAct, sumPy)}</td>` : '');

      return `
        <tr class="group transition ${rowBg}">
          <td onclick="setKpiDashboardMetric('${m.key}')" title="Click KPI name to display in graph above" class="sticky left-0 z-10 p-2.5 border-r border-slate-200 whitespace-nowrap cursor-pointer ${stickyBg}">
            <div class="font-extrabold text-slate-800">${escSlideHtml(m.label)}</div>
            <div class="text-[10px] text-slate-400 font-semibold">${escSlideHtml(m.cat)}</div>
          </td>
          ${monthCells}
          ${sumCells}
        </tr>`;
    }).join('');
  }

  // Panel 3: All-Unit Comparison (Network Roles Only) vs Unit Decision Studio (Unit Heads & Single-Unit Users)
  const showSingleOrUhStudio = !!(isRestrictedUh || isUnitHeadRoleUser(state.currentUser));
  if (typeof renderUnitDecisionStudio === 'function') {
    const studioUnitObj = selectedUnitObj || activeUnits.find(u => u.code === state.unitCode) || activeUnits[0];
    renderUnitDecisionStudio(showSingleOrUhStudio ? studioUnitObj : null, ctx, activeMetric, showGraphs);
  }
  const unitPanelEl = document.getElementById('kpi-unit-panel');
  if (unitPanelEl) unitPanelEl.classList.toggle('hidden', isRestrictedUh);
  if (isRestrictedUh) {
    if (kpiUnitBarChartInst) { kpiUnitBarChartInst.destroy(); kpiUnitBarChartInst = null; }
    return;
  }

  const cmpBothBtn = document.getElementById('kpi-cmp-both-btn');
  const cmpBudBtn = document.getElementById('kpi-cmp-budget-btn');
  const cmpPyBtn = document.getElementById('kpi-cmp-py-btn');
  if (cmpBothBtn) {
    cmpBothBtn.className = 'px-2.5 py-1 rounded-lg transition ' + (kpiUnitCompareMode === 'BOTH' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');
  }
  if (cmpBudBtn && cmpPyBtn) {
    cmpBudBtn.className = 'px-2.5 py-1 rounded-lg transition ' + (kpiUnitCompareMode === 'BUDGET' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');
    cmpPyBtn.className = 'px-2.5 py-1 rounded-lg transition ' + (kpiUnitCompareMode === 'PY' ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900');
  }

  const resetBtn = document.getElementById('kpi-reset-consolidated-btn');
  if (resetBtn) resetBtn.classList.toggle('hidden', !selectedUnitObj);
  const unitHeadingEl = document.getElementById('kpi-unit-heading');
  if (unitHeadingEl) unitHeadingEl.textContent = `All-Unit KPI Comparison \u2014 ${formatPeriodDisplayLabel(state.month)}`;
  const unitBarTitleEl = document.getElementById('kpi-unit-bar-title');
  if (unitBarTitleEl) unitBarTitleEl.textContent = `${activeMetric.fullLabel} by Hospital Unit (${formatPeriodDisplayLabel(state.month)})`;

  // Gather per-unit report metrics (Actual, Budget, PY) for selected period/month
  const unitRows = activeUnits.map(u => {
    const r = getReport(u.code, state.month);
    const metrics = {};
    const budMetrics = {};
    const pyMetrics = {};
    KPI_DASHBOARD_METRICS.forEach(m => {
      metrics[m.key] = getKpiRawMetricFromReport(r, m.key, yi, false);
      budMetrics[m.key] = getKpiRawMetricFromReport(r, m.key, yi, true);
      pyMetrics[m.key] = prevYi >= 0 ? getKpiRawMetricFromReport(r, m.key, prevYi, false) : null;
    });
    const stLabel = computeStatusAtFyIdx(r, yi, kpiUnitCompareMode);
    return { unit: u, report: r, metrics, budMetrics, pyMetrics, stLabel };
  });

  // Status filter counts & pills (controls BOTH the Bar Chart and the All-Unit Matrix Table)
  const onCnt = unitRows.filter(x => x.stLabel === 'On Track').length;
  const riskCnt = unitRows.filter(x => x.stLabel === 'Watchlist').length;
  const critCnt = unitRows.filter(x => x.stLabel === 'Critical').length;
  const statusPillsEl = document.getElementById('kpi-unit-status-pills');
  if (statusPillsEl) {
    const pillsCfg = [
      { key: '', label: `All Units (${unitRows.length})`, onCls: 'bg-slate-900 text-white border-slate-900', offCls: 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100' },
      { key: 'On Track', label: `On Track (${onCnt})`, onCls: 'bg-emerald-600 text-white border-emerald-600', offCls: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' },
      { key: 'Watchlist', label: `Watchlist (${riskCnt})`, onCls: 'bg-amber-500 text-white border-amber-500', offCls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
      { key: 'Critical', label: `Critical (${critCnt})`, onCls: 'bg-rose-600 text-white border-rose-600', offCls: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' }
    ];
    statusPillsEl.innerHTML = pillsCfg.map(p => {
      const isAct = kpiUnitStatusFilter === p.key;
      return `<button type="button" onclick="setKpiUnitStatusFilter('${p.key}')" class="px-2.5 py-1 rounded-full border text-[11px] font-extrabold transition ${isAct ? p.onCls + ' shadow-2xs' : p.offCls}">${p.label}</button>`;
    }).join('');
  }

  const filteredUnitRows = kpiUnitStatusFilter ? unitRows.filter(x => x.stLabel === kpiUnitStatusFilter) : unitRows;
  const unitBarSubEl = document.getElementById('kpi-unit-bar-subtitle');
  if (unitBarSubEl) {
    const cmpText = kpiUnitCompareMode === 'BOTH'
      ? ((prevFy ? `Grey: PY (${formatFYLabel(prevFy)}) • ` : '') + `Orange: Budget (${formatFYLabel(activeFy)}) • Teal: Actual (${formatFYLabel(activeFy)})`)
      : (kpiUnitCompareMode === 'PY' && prevFy)
        ? `Grey: PY (${formatFYLabel(prevFy)}) • Teal: Actual (${formatFYLabel(activeFy)})`
        : `Orange: Budget (${formatFYLabel(activeFy)}) • Teal: Actual (${formatFYLabel(activeFy)})`;
    const filterTag = kpiUnitStatusFilter ? ` • Status: ${kpiUnitStatusFilter} (${filteredUnitRows.length})` : '';
    unitBarSubEl.textContent = cmpText + filterTag;
  }

  // Sort filtered units descending by selected KPI Actual (fallback to Budget/PY) for Bar Chart
  const chartUnits = filteredUnitRows.slice().sort((a, b) => (
    Number(b.metrics[activeMetric.key] ?? b.budMetrics[activeMetric.key] ?? b.pyMetrics[activeMetric.key] ?? 0) -
    Number(a.metrics[activeMetric.key] ?? a.budMetrics[activeMetric.key] ?? a.pyMetrics[activeMetric.key] ?? 0)
  ));
  const barCanvas = document.getElementById('kpiUnitBarChart');
  if (showGraphs && barCanvas && typeof Chart !== 'undefined') {
    const barDatasets = [];
    if ((kpiUnitCompareMode === 'PY' || kpiUnitCompareMode === 'BOTH') && prevFy) {
      barDatasets.push({
        label: `PY (${formatFYLabel(prevFy)})`,
        data: chartUnits.map(x => x.pyMetrics[activeMetric.key] ?? 0),
        backgroundColor: '#CBD5E1',
        borderRadius: 4,
        maxBarThickness: 18
      });
    }
    if (kpiUnitCompareMode === 'BUDGET' || kpiUnitCompareMode === 'BOTH' || !prevFy) {
      barDatasets.push({
        label: `Budget (${formatFYLabel(activeFy)})`,
        data: chartUnits.map(x => x.budMetrics[activeMetric.key] ?? 0),
        backgroundColor: '#F58220',
        borderRadius: 4,
        maxBarThickness: 18
      });
    }
    barDatasets.push({
      label: `Actual (${formatFYLabel(activeFy)})`,
      data: chartUnits.map(x => x.metrics[activeMetric.key] ?? 0),
      backgroundColor: chartUnits.map(x => (selectedUnitObj && x.unit.code === selectedUnitObj.code) ? '#0B192C' : '#0F766E'),
      borderRadius: 4,
      maxBarThickness: 18
    });
    const unitLabels = chartUnits.map(x => x.unit.code);
    const unitBarSig = JSON.stringify({
      key: activeMetric.key,
      kind: activeMetric.kind,
      mode: kpiUnitCompareMode,
      scale: getMoneyUnitBadgeLabel(),
      focus: selectedUnitObj ? selectedUnitObj.code : 'ALL',
      labels: unitLabels,
      series: barDatasets.map(d => ({ l: d.label, d: d.data }))
    });
    if (!(kpiUnitBarChartInst && kpiUnitBarChartInst.canvas === barCanvas && kpiUnitBarChartInst._sankaraSig === unitBarSig)) {
      if (kpiUnitBarChartInst) { kpiUnitBarChartInst.destroy(); kpiUnitBarChartInst = null; }
      kpiUnitBarChartInst = new Chart(barCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: unitLabels,
          datasets: barDatasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: true, position: 'top', labels: { boxWidth: 14, font: { size: 11, weight: 'bold' } } },
            tooltip: {
              callbacks: {
                title: (items) => {
                  const idx = items && items[0] ? items[0].dataIndex : -1;
                  return idx >= 0 && chartUnits[idx] ? `${chartUnits[idx].unit.name} (${chartUnits[idx].unit.city})` : '';
                },
                label: (ctxItem) => `${ctxItem.dataset.label}: ${formatKpiDashPlain(activeMetric.kind, ctxItem.parsed ? ctxItem.parsed.y : null)}`,
                afterBody: (items) => {
                  const idx = items && items[0] ? items[0].dataIndex : -1;
                  if (idx < 0 || !chartUnits[idx]) return [];
                  const uRow = chartUnits[idx];
                  const out = [];
                  if (kpiUnitCompareMode === 'BUDGET' || kpiUnitCompareMode === 'BOTH' || !prevFy) {
                    const pct = computePercentAchievedVal(uRow.metrics[activeMetric.key], uRow.budMetrics[activeMetric.key]);
                    if (pct !== null) out.push(`% Achieved (vs Budget): ${pct.toFixed(1)}%`);
                  }
                  if ((kpiUnitCompareMode === 'PY' || kpiUnitCompareMode === 'BOTH') && prevFy) {
                    const actV = uRow.metrics[activeMetric.key];
                    const pyV = uRow.pyMetrics[activeMetric.key];
                    if (actV != null && pyV != null && Number(pyV) !== 0) {
                      const yoy = ((Number(actV) - Number(pyV)) / Math.abs(Number(pyV))) * 100;
                      out.push(`YoY Change (vs PY): ${yoy >= 0 ? '+' : ''}${yoy.toFixed(1)}%`);
                    }
                  }
                  return out;
                }
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 11, weight: '700' }, color: '#334155' } },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(226, 232, 240, 0.65)' },
              ticks: { font: { size: 11 }, color: '#475569', callback: (v) => formatKpiDashPlain(activeMetric.kind, v) }
            }
          }
        }
      });
      kpiUnitBarChartInst._sankaraSig = unitBarSig;
    }
  } else if (kpiUnitBarChartInst) {
    kpiUnitBarChartInst.destroy();
    kpiUnitBarChartInst = null;
  }

  // Render Table 2: Filtered Units x All 13 KPIs (with Budget & % Ach. or PY YoY)
  const unitThead = document.getElementById('kpi-unit-thead');
  const unitTbody = document.getElementById('kpi-unit-tbody');
  const unitTfoot = document.getElementById('kpi-unit-tfoot');
  if (unitThead && unitTbody && unitTfoot) {
    unitThead.innerHTML = `
      <tr class="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider whitespace-nowrap">
        <th class="sticky left-0 z-20 bg-slate-100 p-3 border-r border-slate-200">Hospital Unit</th>
        ${KPI_DASHBOARD_METRICS.map(m => {
          const activeHdr = m.key === activeMetric.key ? 'bg-teal-100/80 text-teal-950 font-black' : '';
          return `<th class="p-2.5 text-right ${activeHdr}">${escSlideHtml(m.label)}</th>`;
        }).join('')}
        <th class="p-2.5 text-center">Status</th>
      </tr>`;

    unitTbody.innerHTML = filteredUnitRows.length > 0
      ? filteredUnitRows.map(row => {
          const u = row.unit;
          const isFocused = selectedUnitObj && selectedUnitObj.code === u.code;
          const stCls = row.stLabel === 'On Track' ? 'badge-on' : row.stLabel === 'Watchlist' ? 'badge-risk' : row.stLabel === 'Pending' ? 'bg-slate-100 text-slate-600 border border-slate-200' : 'badge-crit';
          return `
            <tr onclick="switchUnit('${escSlideHtml(u.code)}')" class="cursor-pointer transition ${isFocused ? 'bg-orange-50/70' : 'hover:bg-teal-50/35'}">
              <td class="sticky left-0 z-10 p-2.5 border-r border-slate-200 whitespace-nowrap ${isFocused ? 'bg-orange-50 border-l-4 border-l-orange-500' : 'bg-white'}">
                <div class="font-extrabold text-slate-900">${escSlideHtml(u.name)}</div>
                <div class="text-[10px] text-slate-400 font-semibold">${escSlideHtml(u.city)} &bull; ${escSlideHtml(u.code)}</div>
              </td>
              ${KPI_DASHBOARD_METRICS.map(m => {
                const val = row.metrics[m.key];
                const bVal = row.budMetrics[m.key];
                const pyVal = row.pyMetrics[m.key];
                const cellBg = m.key === activeMetric.key ? 'bg-teal-50/40' : '';
                const budSub = `<div class="mt-0.5 flex items-center justify-end gap-1 text-[9.5px] text-slate-500"><span>Bud: ${formatKpiDashPlain(m.kind, bVal)}</span>${renderPctAchievedBadge(val, bVal, true)}</div>`;
                const pySub = prevFy ? `<div class="mt-0.5 flex items-center justify-end gap-1 text-[9.5px] text-slate-500"><span>PY: ${formatKpiDashPlain(m.kind, pyVal)}</span>${renderKpiYoyInline(val, pyVal)}</div>` : '';
                const subHtml = kpiUnitCompareMode === 'BOTH'
                  ? (budSub + pySub)
                  : (kpiUnitCompareMode === 'BUDGET' ? budSub : pySub);
                return `<td class="p-2.5 text-right whitespace-nowrap ${cellBg}">
                  <div class="font-bold text-slate-900">${formatKpiDashVal(m.kind, val)}</div>
                  ${subHtml}
                </td>`;
              }).join('')}
              <td class="p-2.5 text-center whitespace-nowrap"><span class="${stCls} px-2 py-0.5 rounded-full text-[10px] font-bold">${escSlideHtml(row.stLabel)}</span></td>
            </tr>`;
        }).join('')
      : `<tr><td colspan="${KPI_DASHBOARD_METRICS.length + 2}" class="p-6 text-center text-xs text-slate-500">No active units are marked as <strong>${escSlideHtml(kpiUnitStatusFilter)}</strong> for ${escSlideHtml(formatPeriodDisplayLabel(state.month))}. <button type="button" onclick="setKpiUnitStatusFilter('')" class="text-teal-700 font-bold hover:underline ml-1">Show all ${unitRows.length} units</button></td></tr>`;

    // Network Consolidated Footer Row (reflects filtered subset when filter is active)
    const netAct = summarizeAllUnitRows(filteredUnitRows.map(r => r.metrics));
    const netBud = summarizeAllUnitRows(filteredUnitRows.map(r => r.budMetrics));
    const netPy = prevFy ? summarizeAllUnitRows(filteredUnitRows.map(r => r.pyMetrics)) : null;
    const footerScopeLabel = kpiUnitStatusFilter
      ? `${kpiUnitStatusFilter} (${filteredUnitRows.length} of ${unitRows.length} Units)`
      : `Consolidated (${unitRows.length} Units)`;
    unitTfoot.innerHTML = `
      <tr class="bg-slate-900 text-white font-bold text-xs">
        <td class="sticky left-0 z-10 bg-slate-900 p-3 border-r border-slate-700 whitespace-nowrap">${escSlideHtml(footerScopeLabel)}</td>
        ${KPI_DASHBOARD_METRICS.map(m => {
          const val = netAct[m.key];
          const bVal = netBud[m.key];
          const pyVal = netPy ? netPy[m.key] : null;
          let footSubHtml = '';
          if (kpiUnitCompareMode === 'BUDGET' || kpiUnitCompareMode === 'BOTH') {
            const achPct = computePercentAchievedVal(val, bVal);
            const cr = getCriteriaRules();
            const achCls = achPct == null ? 'text-slate-400' : achPct > cr.budgetOnTrackMin ? 'text-emerald-300' : achPct >= cr.budgetWatchlistMin ? 'text-amber-300' : 'text-rose-300';
            footSubHtml += `<div class="text-[10px] text-slate-300">Bud: ${formatKpiDashPlain(m.kind, bVal)}</div>` +
              (achPct != null ? `<div class="text-[10px] font-extrabold ${achCls}">${achPct.toFixed(1)}% Ach.</div>` : '');
          }
          if ((kpiUnitCompareMode === 'PY' || kpiUnitCompareMode === 'BOTH') && prevFy && val != null && pyVal != null && Number(pyVal) !== 0) {
            const pct = ((Number(val) - Number(pyVal)) / Math.abs(Number(pyVal))) * 100;
            footSubHtml += `<div class="text-[10px] font-bold ${getYoyTierTextClass(pct, true)}">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% YoY</div>`;
          }
          return `<td class="p-2.5 text-right whitespace-nowrap">
            <div class="font-black text-white">${formatKpiDashPlain(m.kind, val)}</div>
            ${footSubHtml}
          </td>`;
        }).join('')}
        <td class="p-2.5 text-center text-[10px] text-teal-300 uppercase tracking-wider">${kpiUnitStatusFilter ? 'Filtered Total' : 'Network Total'}</td>
      </tr>`;
  }
}

function summarizeAllUnitRows(metricObjs) {
  const out = {};
  KPI_DASHBOARD_METRICS.forEach(m => {
    out[m.key] = summarizeMonthSeries(metricObjs, m.key);
  });
  return out;
}

let uhDecisionCmpMode = 'BUDGET';
let uhHealthBarChartInst = null;
let uhCumulChartInst = null;
let uhRevMixChartInst = null;

function setUhDecisionCmpMode(mode) {
  uhDecisionCmpMode = mode === 'PY' ? 'PY' : 'BUDGET';
  renderKpiDashboard();
}

function destroyUhDecisionCharts() {
  if (uhHealthBarChartInst) { try { uhHealthBarChartInst.destroy(); } catch (e) {} uhHealthBarChartInst = null; }
  if (uhCumulChartInst) { try { uhCumulChartInst.destroy(); } catch (e) {} uhCumulChartInst = null; }
  if (uhRevMixChartInst) { try { uhRevMixChartInst.destroy(); } catch (e) {} uhRevMixChartInst = null; }
}

/** Render Unit Decision Studio (Scorecard Bars, Patient Funnel, Cumulative Run-Rate, Revenue Mix, 12-Month Heatmap) inside #sec-kpi. */
function renderUnitDecisionStudio(u, ctx, activeMetric, showGraphs) {
  const studioEl = document.getElementById('kpi-decision-studio');
  if (!studioEl) return;
  if (!u || !ctx) {
    studioEl._studioSig = '';
    destroyUhDecisionCharts();
    studioEl.classList.add('hidden');
    studioEl.innerHTML = '';
    return;
  }

  const yi = ctx.yearIdx;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const activeFy = ctx.activeFy;
  const prevFy = prevYi >= 0 ? YEARS[prevYi] : null;
  const rep = getReport(u.code, state.month);
  const fyAllMonths = getMonthsForFY(activeFy).map(x => x.value);
  const isPyMode = uhDecisionCmpMode === 'PY' && prevYi >= 0;

  const studioSig = JSON.stringify({
    unit: u.code,
    month: state.month,
    fy: activeFy,
    key: activeMetric.key,
    mode: uhDecisionCmpMode,
    scale: getMoneyUnitBadgeLabel(),
    showGraphs: !!showGraphs,
    updated: state.reports ? (rep.submittedDate || '') : ''
  });
  if (!studioEl.classList.contains('hidden') && studioEl._studioSig === studioSig &&
      (!showGraphs || (uhHealthBarChartInst && uhCumulChartInst && uhRevMixChartInst))) {
    return;
  }
  studioEl._studioSig = studioSig;

  // 1. 9-Core KPI Health Bars data
  const core9Keys = ['op', 'newOp', 'ip', 'gov', 'opRev', 'ipRev', 'pharm', 'opt', 'dbcs'];
  const core9Items = KPI_DASHBOARD_METRICS.filter(m => core9Keys.includes(m.key)).map(m => {
    const act = getKpiRawMetricFromReport(rep, m.key, yi, false);
    const bud = getKpiRawMetricFromReport(rep, m.key, yi, true);
    const py = prevYi >= 0 ? getKpiRawMetricFromReport(rep, m.key, prevYi, false) : null;
    const refVal = isPyMode ? py : bud;
    const pct = (act != null && refVal != null && Number(refVal) > 0) ? (Number(act) / Number(refVal)) * 100 : null;
    const yoyPct = (act != null && py != null && Number(py) > 0) ? ((Number(act) - Number(py)) / Math.abs(Number(py))) * 100 : null;
    const tier = isPyMode
      ? (yoyPct != null ? computeYoyStatusTier(yoyPct) : 'NoRef')
      : (pct != null ? computeRatioStatusTier(pct) : 'NoRef');
    return { m, act, bud, py, refVal, pct, tier, yoyPct };
  });
  const hOn = core9Items.filter(x => x.tier === 'On Track').length;
  const hRisk = core9Items.filter(x => x.tier === 'Watchlist').length;
  const hCrit = core9Items.filter(x => x.tier === 'Critical').length;

  // 2. Clinical Funnel & Realisation Quality
  const getV = (k, useBud, yIdxOverride) => getKpiRawMetricFromReport(rep, k, yIdxOverride != null ? yIdxOverride : yi, useBud);
  const fOp = getV('op', false), fBudOp = getV('op', true);
  const fNew = getV('newOp', false), fBudNew = getV('newOp', true);
  const fIp = getV('ip', false), fBudIp = getV('ip', true);
  const fCamps = getV('camps', false), fBudCamps = getV('camps', true);
  const fGov = getV('gov', false), fBudGov = getV('gov', true);
  const fProd = getV('campProd', false), fBudProd = getV('campProd', true);
  const fOpReal = getV('opReal', false), fBudOpReal = getV('opReal', true), fPyOpReal = prevYi >= 0 ? getV('opReal', false, prevYi) : null;
  const fIpReal = getV('ipReal', false), fBudIpReal = getV('ipReal', true), fPyIpReal = prevYi >= 0 ? getV('ipReal', false, prevYi) : null;

  const newOpShare = (fOp > 0 && fNew != null) ? (fNew / fOp) * 100 : null;
  const budNewShare = (fBudOp > 0 && fBudNew != null) ? (fBudNew / fBudOp) * 100 : null;
  const ipConvPct = (fOp > 0 && fIp != null) ? (fIp / fOp) * 100 : null;
  const budIpConvPct = (fBudOp > 0 && fBudIp != null) ? (fBudIp / fBudOp) * 100 : null;

  const fmtRatioDiffBadge = (actPct, budPct) => {
    if (actPct == null) return '<span class="text-slate-400">&mdash;</span>';
    const diff = budPct != null ? actPct - budPct : null;
    const cls = diff == null ? 'bg-slate-100 text-slate-700' : diff >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800';
    return `<span class="${cls} px-1.5 py-0.5 rounded font-bold text-[10px]">${actPct.toFixed(1)}%${budPct != null ? ` vs ${budPct.toFixed(1)}% Bud` : ''}</span>`;
  };

  // 3. Cumulative FY Trajectory & Required Run-Rate (for activeMetric over 12 months)
  const monReports = fyAllMonths.map(mk => getSingleMonthReport(u.code, mk));
  const monRawAct = monReports.map(mr => getKpiRawMetricFromReport(mr, activeMetric.key, yi, false));
  const monRawBud = monReports.map(mr => getKpiRawMetricFromReport(mr, activeMetric.key, yi, true));
  const monRawPy = monReports.map(mr => prevYi >= 0 ? getKpiRawMetricFromReport(mr, activeMetric.key, prevYi, false) : null);

  const isRatioMetric = ['campProd', 'opReal', 'ipReal'].includes(activeMetric.key);
  let lastEnteredIdx = -1;
  monRawAct.forEach((v, idx) => { if (v != null) lastEnteredIdx = idx; });

  const cumLabels = fyAllMonths.map(mk => String(mk).split(/\s+/)[0]);
  const buildCumulativeSeries = (srcType) => {
    let runNum = 0, runDen = 0, hasAny = false;
    return fyAllMonths.map((_, idx) => {
      if (srcType === 'act' && idx > lastEnteredIdx) return null;
      const mr = monReports[idx];
      const yIdxUse = srcType === 'py' ? prevYi : yi;
      const isB = srcType === 'bud';
      if (yIdxUse < 0) return null;
      if (isRatioMetric) {
        const numKey = activeMetric.key === 'campProd' ? 'gov' : activeMetric.key === 'opReal' ? 'opRev' : 'ipRev';
        const denKey = activeMetric.key === 'campProd' ? 'camps' : activeMetric.key === 'opReal' ? 'op' : 'ip';
        const nv = getKpiRawMetricFromReport(mr, numKey, yIdxUse, isB);
        const dv = getKpiRawMetricFromReport(mr, denKey, yIdxUse, isB);
        if (nv != null && dv != null && Number(dv) > 0) {
          runNum += Number(nv);
          runDen += Number(dv);
          hasAny = true;
        }
        if (!hasAny || runDen <= 0) return null;
        return activeMetric.key === 'campProd' ? computeCampProductivityVal(runNum, runDen) : computeRealisationVal(runNum, runDen);
      }
      const val = getKpiRawMetricFromReport(mr, activeMetric.key, yIdxUse, isB);
      if (val != null && !isNaN(Number(val))) {
        runNum += Number(val);
        hasAny = true;
      }
      return hasAny ? runNum : null;
    });
  };
  const cumActSeries = buildCumulativeSeries('act');
  const cumBudSeries = buildCumulativeSeries('bud');
  const cumPySeries = prevYi >= 0 ? buildCumulativeSeries('py') : fyAllMonths.map(() => null);

  const enteredMosCnt = Math.max(0, lastEnteredIdx + 1);
  const remainingMosCnt = Math.max(0, fyAllMonths.length - enteredMosCnt);
  const fullFyBudTotal = isRatioMetric ? cumBudSeries[11] : monRawBud.reduce((s, v) => s + (v != null ? Number(v) : 0), 0);
  const hasFullFyBud = isRatioMetric ? fullFyBudTotal != null : monRawBud.some(v => v != null && Number(v) > 0);
  const ytdCumAct = lastEnteredIdx >= 0 ? cumActSeries[lastEnteredIdx] : null;
  const avgMonthlyAct = (!isRatioMetric && enteredMosCnt > 0 && ytdCumAct != null) ? (ytdCumAct / enteredMosCnt) : ytdCumAct;
  const remainingGap = (!isRatioMetric && hasFullFyBud && ytdCumAct != null) ? Math.max(0, fullFyBudTotal - ytdCumAct) : null;
  const reqMonthlyRate = (!isRatioMetric && remainingGap != null && remainingMosCnt > 0) ? (remainingGap / remainingMosCnt) : null;
  const reqLiftPct = (reqMonthlyRate != null && avgMonthlyAct > 0) ? ((reqMonthlyRate - avgMonthlyAct) / avgMonthlyAct) * 100 : null;

  // 4. Revenue Mix & Department Variance (Selected Period)
  const revDefs = [
    { key: 'opRev', label: 'OP Revenue', color: '#8B5CF6' },
    { key: 'ipRev', label: 'IP Revenue', color: '#4F46E5' },
    { key: 'pharm', label: 'Pharmacy', color: '#0D9488' },
    { key: 'opt', label: 'Optical', color: '#0891B2' },
    { key: 'dbcs', label: 'DBCS Collection', color: '#D97706' }
  ];
  const revRows = revDefs.map(rd => {
    const act = getKpiRawMetricFromReport(rep, rd.key, yi, false);
    const bud = getKpiRawMetricFromReport(rep, rd.key, yi, true);
    const variance = (act != null && bud != null) ? Number(act) - Number(bud) : null;
    const ach = computePercentAchievedVal(act, bud);
    return { ...rd, act: act != null ? Number(act) : 0, hasAct: act != null, bud: bud != null ? Number(bud) : 0, hasBud: bud != null, variance, ach };
  });
  const totalRevAct = revRows.reduce((s, x) => s + (x.hasAct ? x.act : 0), 0);
  const totalRevBud = revRows.reduce((s, x) => s + (x.hasBud ? x.bud : 0), 0);
  const totalRevVar = (revRows.some(x => x.hasAct) && revRows.some(x => x.hasBud)) ? (totalRevAct - totalRevBud) : null;

  // 5. 12-Month Heatmap Cell Helper
  const fmtHeatmapCell = (actV, budV, pyV) => {
    const ref = isPyMode ? pyV : budV;
    if (actV == null || ref == null || Number(ref) <= 0) {
      return '<td class="px-1.5 py-1.5 text-center text-[10px] text-slate-300 border-r border-slate-100">&mdash;</td>';
    }
    const ratio = (Number(actV) / Number(ref)) * 100;
    const yoyDelta = ratio - 100;
    const tier = isPyMode ? computeYoyStatusTier(yoyDelta) : computeRatioStatusTier(ratio);
    const cellCls = tier === 'On Track' ? 'bg-emerald-50 text-emerald-800'
      : tier === 'Watchlist' ? 'bg-amber-50 text-amber-800'
      : 'bg-rose-50 text-rose-800';
    const txt = isPyMode
      ? `${ratio - 100 >= 0 ? '+' : ''}${(ratio - 100).toFixed(0)}%`
      : `${ratio.toFixed(0)}%`;
    return `<td class="px-1.5 py-1.5 text-center text-[10px] font-extrabold tabular-nums border-r border-slate-100 ${cellCls}" title="${escSlideHtml(isPyMode ? `Actual vs PY: ${ratio.toFixed(1)}%` : `% Achieved: ${ratio.toFixed(1)}%`)}">${txt}</td>`;
  };

  studioEl.classList.remove('hidden');
  studioEl.innerHTML = `
    <div class="slide-card p-4 sm:p-5 border-t-4 border-t-orange-500 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-50 text-orange-800 border border-orange-200">Unit Decision Studio</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#0F4C5C] border border-teal-200">${escSlideHtml(u.name)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
          </div>
          <h3 class="text-base sm:text-lg font-extrabold text-slate-900 mt-1">Actionable Performance &amp; Decision Intelligence</h3>
          <p class="text-[11px] text-slate-500">Pinpoints KPI gaps, patient-to-surgery conversion, full-FY run-rate required, and department revenue mix</p>
        </div>
        <div class="inline-flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5 text-[11px] font-bold">
          <button type="button" onclick="setUhDecisionCmpMode('BUDGET')" class="px-2.5 py-1 rounded-lg transition ${!isPyMode ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900'}">vs Budget (% Ach.)</button>
          <button type="button" onclick="setUhDecisionCmpMode('PY')" class="px-2.5 py-1 rounded-lg transition ${isPyMode ? 'bg-[#0F4C5C] text-white' : 'text-slate-600 hover:text-slate-900'}">vs PY (YoY %)</button>
        </div>
      </div>

      <!-- 2x2 Visual Decision Grid -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <!-- Card 1: 9-Core KPI Health Bars -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-xs font-extrabold uppercase tracking-wide text-slate-800">1. 9-Core KPI Health Scorecard</h4>
              <p class="text-[11px] text-slate-500">${isPyMode ? `Actual % of Prior Year (${formatFYLabel(prevFy)})` : `% Achieved vs ${formatFYLabel(activeFy)} Budget`} &bull; Thresholds: &gt;${getCriteriaRules().budgetOnTrackMin}% / ${getCriteriaRules().budgetWatchlistMin}&ndash;${getCriteriaRules().budgetOnTrackMin}% / &lt;${getCriteriaRules().budgetWatchlistMin}%</p>
            </div>
            <div class="flex items-center gap-1 text-[10px] font-extrabold">
              <span class="badge-on px-2 py-0.5 rounded-full">${hOn} On Track</span>
              <span class="badge-risk px-2 py-0.5 rounded-full">${hRisk} Watch</span>
              <span class="badge-crit px-2 py-0.5 rounded-full">${hCrit} Crit</span>
            </div>
          </div>
          ${showGraphs
            ? '<div class="h-64 relative"><canvas id="uhHealthBarChart"></canvas></div>'
            : `<div class="space-y-1.5 text-xs">${core9Items.map(it => `<div class="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-slate-200"><span class="font-bold text-slate-700">${escSlideHtml(it.m.label)}</span><span class="font-black">${it.pct != null ? it.pct.toFixed(1) + '%' : '&mdash;'} (${escSlideHtml(it.tier)})</span></div>`).join('')}</div>`
          }
        </div>

        <!-- Card 2: Clinical Funnel & Realisation Quality -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div>
            <h4 class="text-xs font-extrabold uppercase tracking-wide text-slate-800">2. Patient Conversion Funnel &amp; Realisation Quality</h4>
            <p class="text-[11px] text-slate-500">Separates patient footfall, OPD-to-IP surgical conversion, and per-case realisation</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div class="text-[10px] font-black uppercase tracking-wider text-[#0F4C5C]">Paying Patient Funnel</div>
              <div>
                <div class="flex justify-between text-[11px] font-bold"><span>Paying OP</span><span>${formatKpiDashPlain('vol', fOp)} <span class="text-slate-400 font-normal">/ ${formatKpiDashPlain('vol', fBudOp)}</span></span></div>
                <div class="w-full h-2 bg-slate-100 rounded-full mt-1 overflow-hidden"><div class="h-full bg-[#0F4C5C] rounded-full" style="width:${Math.min(100, Math.max(4, computePercentAchievedVal(fOp, fBudOp) || 0))}%"></div></div>
              </div>
              <div>
                <div class="flex justify-between text-[11px] font-bold"><span>New OP Share</span>${fmtRatioDiffBadge(newOpShare, budNewShare)}</div>
                <div class="w-full h-2 bg-slate-100 rounded-full mt-1 overflow-hidden"><div class="h-full bg-sky-500 rounded-full" style="width:${Math.min(100, Math.max(4, newOpShare || 0))}%"></div></div>
              </div>
              <div>
                <div class="flex justify-between text-[11px] font-bold"><span>OP &rarr; IP Conversion</span>${fmtRatioDiffBadge(ipConvPct, budIpConvPct)}</div>
                <div class="w-full h-2 bg-slate-100 rounded-full mt-1 overflow-hidden"><div class="h-full bg-orange-500 rounded-full" style="width:${Math.min(100, Math.max(4, (ipConvPct || 0) * 4))}%"></div></div>
              </div>
            </div>

            <div class="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div class="text-[10px] font-black uppercase tracking-wider text-emerald-700">Outreach &amp; Realisation Check</div>
              <div class="flex items-center justify-between text-[11px] pb-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-600">Camps &rarr; GoV Yield</span>
                <span class="font-extrabold text-slate-900">${fProd != null ? Math.round(fProd) + '/camp' : '&mdash;'} <span class="text-slate-400 font-normal">${fBudProd != null ? `(Bud ${Math.round(fBudProd)})` : ''}</span></span>
              </div>
              <div class="flex items-center justify-between text-[11px] pb-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-600">OP Realisation</span>
                <span class="font-extrabold text-slate-900">${formatKpiDashPlain('rs', fOpReal)} <span class="text-slate-400 font-normal">${fBudOpReal != null ? `/ ${formatKpiDashPlain('rs', fBudOpReal)}` : (fPyOpReal != null ? `/ PY ${formatKpiDashPlain('rs', fPyOpReal)}` : '')}</span></span>
              </div>
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-slate-600">IP Realisation</span>
                <span class="font-extrabold text-slate-900">${formatKpiDashPlain('rs', fIpReal)} <span class="text-slate-400 font-normal">${fBudIpReal != null ? `/ ${formatKpiDashPlain('rs', fBudIpReal)}` : (fPyIpReal != null ? `/ PY ${formatKpiDashPlain('rs', fPyIpReal)}` : '')}</span></span>
              </div>
              <div class="text-[10px] text-slate-500 bg-slate-50 px-2 py-1 rounded-lg">
                ${fCamps != null ? `${Math.round(fCamps)} Camps (${fBudCamps != null ? Math.round(fBudCamps) + ' Bud' : 'No Bud'}) &bull; ${Math.round(fGov || 0).toLocaleString()} GoV` : 'Outreach data pending'}
              </div>
            </div>
          </div>
        </div>

        <!-- Card 3: Cumulative FY Trajectory & Required Run-Rate -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-xs font-extrabold uppercase tracking-wide text-slate-800">3. Cumulative FY Pace &amp; Required Run-Rate</h4>
              <p class="text-[11px] text-slate-500">${escSlideHtml(activeMetric.fullLabel)} (${escSlideHtml(formatFYLabel(activeFy))}) &bull; Switch KPI above to inspect any line</p>
            </div>
          </div>
          ${!isRatioMetric ? `
          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div class="bg-white border border-slate-200 rounded-xl px-2.5 py-2">
              <div class="text-[9.5px] font-bold uppercase text-slate-400">YTD Avg / Mo</div>
              <div class="font-black text-slate-900 mt-0.5">${formatKpiDashPlain(activeMetric.kind, avgMonthlyAct)}</div>
            </div>
            <div class="bg-white border border-orange-200 rounded-xl px-2.5 py-2">
              <div class="text-[9.5px] font-bold uppercase text-orange-700">Remaining Gap</div>
              <div class="font-black text-slate-900 mt-0.5">${remainingGap != null ? formatKpiDashPlain(activeMetric.kind, remainingGap) : '&mdash;'}</div>
            </div>
            <div class="bg-white border border-teal-200 rounded-xl px-2.5 py-2">
              <div class="text-[9.5px] font-bold uppercase text-[#0F4C5C]">Need / Mo (${remainingMosCnt}m)</div>
              <div class="font-black ${reqLiftPct != null && reqLiftPct > 15 ? 'text-rose-700' : 'text-[#0F4C5C]'} mt-0.5">${reqMonthlyRate != null ? formatKpiDashPlain(activeMetric.kind, reqMonthlyRate) : (remainingMosCnt === 0 ? 'FY Complete' : '&mdash;')}</div>
            </div>
          </div>` : ''}
          ${showGraphs ? '<div class="h-52 relative"><canvas id="uhCumulChart"></canvas></div>' : ''}
        </div>

        <!-- Card 4: Revenue Mix Doughnut & Department Budget Variance -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-xs font-extrabold uppercase tracking-wide text-slate-800">4. Revenue Mix &amp; Department Variance</h4>
              <p class="text-[11px] text-slate-500">Share of unit revenue and surplus/shortfall vs Budget (${escSlideHtml(formatPeriodDisplayLabel(state.month))})</p>
            </div>
            ${totalRevVar != null ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${totalRevVar >= 0 ? 'badge-on' : 'badge-crit'}">Net Var: ${totalRevVar >= 0 ? '+' : '-'}${formatMoneyValue(Math.abs(totalRevVar), true)}</span>` : ''}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            ${showGraphs ? '<div class="sm:col-span-5 h-48 relative"><canvas id="uhRevMixChart"></canvas></div>' : ''}
            <div class="${showGraphs ? 'sm:col-span-7' : 'sm:col-span-12'} space-y-1.5 text-[11px]">
              ${revRows.map(rr => {
                const sharePct = totalRevAct > 0 ? (rr.act / totalRevAct) * 100 : 0;
                const varTxt = rr.variance == null ? '&mdash;' : `${rr.variance >= 0 ? '+' : '-'}${formatMoneyValue(Math.abs(rr.variance), true)}`;
                const varCls = rr.variance == null ? 'text-slate-400' : rr.variance >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold';
                return `<div class="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${rr.color}"></span>
                    <span class="font-bold text-slate-800 truncate">${escSlideHtml(rr.label)}</span>
                    <span class="text-[10px] text-slate-400">(${sharePct.toFixed(0)}%)</span>
                  </div>
                  <div class="flex items-center gap-2 shrink-0 tabular-nums">
                    <span class="${varCls}">${varTxt}</span>
                    ${renderPctAchievedBadge(rr.hasAct ? rr.act : null, rr.hasBud ? rr.bud : null, true)}
                  </div>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Full-Width Card 5: 12-Month All-KPI Performance Heatmap -->
      <div class="border border-slate-200 rounded-2xl overflow-hidden bg-white">
        <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 class="text-xs font-extrabold uppercase tracking-wide text-slate-800">5. 12-Month KPI Performance Heatmap (${escSlideHtml(formatFYLabel(activeFy))})</h4>
            <p class="text-[11px] text-slate-500">Showing ${isPyMode ? 'YoY % vs Prior Year' : '% Achieved vs Budget'} across Apr&ndash;Mar &bull; Click any KPI row to focus charts above</p>
          </div>
          <div class="flex items-center gap-2 text-[10px] font-bold">
            ${isPyMode ? `
              <span class="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">&gt;${getCriteriaRules().yoyOnTrackMin}% On Track</span>
              <span class="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">${getCriteriaRules().yoyOnTrackMin}% to ${getCriteriaRules().yoyWatchlistMin}% Watchlist</span>
              <span class="bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">&lt;${getCriteriaRules().yoyWatchlistMin}% Critical</span>
            ` : `
              <span class="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">&gt;${getCriteriaRules().budgetOnTrackMin}% On Track</span>
              <span class="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">${getCriteriaRules().budgetWatchlistMin}&ndash;${getCriteriaRules().budgetOnTrackMin}% Watchlist</span>
              <span class="bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">&lt;${getCriteriaRules().budgetWatchlistMin}% Critical</span>
            `}
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr class="bg-slate-100 text-slate-600 text-[10px] uppercase tracking-wider border-b border-slate-200">
                <th class="px-3 py-2 sticky left-0 bg-slate-100 z-10 border-r border-slate-200">KPI</th>
                ${fyAllMonths.map(mk => `<th class="px-1.5 py-2 text-center border-r border-slate-200">${escSlideHtml(String(mk).split(/\s+/)[0])}</th>`).join('')}
                <th class="px-2.5 py-2 text-center bg-slate-200/70 text-slate-800">Selected</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${KPI_DASHBOARD_METRICS.map(m => {
                const isSel = m.key === activeMetric.key;
                const selAct = getKpiRawMetricFromReport(rep, m.key, yi, false);
                const selBud = getKpiRawMetricFromReport(rep, m.key, yi, true);
                const selPy = prevYi >= 0 ? getKpiRawMetricFromReport(rep, m.key, prevYi, false) : null;
                return `<tr class="${isSel ? 'bg-teal-50/40' : 'hover:bg-slate-50'}">
                  <td onclick="setKpiDashboardMetric('${m.key}')" class="px-3 py-1.5 sticky left-0 z-10 cursor-pointer border-r border-slate-200 text-[11px] font-bold ${isSel ? 'bg-teal-50 text-[#0F4C5C]' : 'bg-white text-slate-800'} hover:underline">${escSlideHtml(m.label)}</td>
                  ${fyAllMonths.map((_, idx) => fmtHeatmapCell(
                    getKpiRawMetricFromReport(monReports[idx], m.key, yi, false),
                    getKpiRawMetricFromReport(monReports[idx], m.key, yi, true),
                    prevYi >= 0 ? getKpiRawMetricFromReport(monReports[idx], m.key, prevYi, false) : null
                  )).join('')}
                  ${fmtHeatmapCell(selAct, selBud, selPy)}
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  destroyUhDecisionCharts();
  if (!showGraphs || typeof Chart === 'undefined') return;

  // Chart A: 9-Core KPI Health Bars
  const cHealth = document.getElementById('uhHealthBarChart');
  if (cHealth) {
    uhHealthBarChartInst = new Chart(cHealth.getContext('2d'), {
      type: 'bar',
      data: {
        labels: core9Items.map(x => x.m.label),
        datasets: [{
          label: isPyMode ? '% of Prior Year' : '% Achieved vs Budget',
          data: core9Items.map(x => x.pct != null ? Number(x.pct.toFixed(1)) : 0),
          backgroundColor: core9Items.map(x => x.tier === 'On Track' ? '#10B981' : x.tier === 'Watchlist' ? '#F59E0B' : x.tier === 'Critical' ? '#F43F5E' : '#CBD5E1'),
          borderRadius: 5,
          barThickness: 16
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctxItem) => {
                const it = core9Items[ctxItem.dataIndex];
                if (!it || it.pct == null) return `${it ? it.m.label : ''}: No reference data`;
                return `${it.pct.toFixed(1)}% (${it.tier}) | Act: ${formatKpiDashPlain(it.m.kind, it.act)} vs Ref: ${formatKpiDashPlain(it.m.kind, it.refVal)}`;
              }
            }
          }
        },
        scales: {
          x: { beginAtZero: true, suggestedMax: 120, ticks: { font: { size: 10 }, callback: v => v + '%' }, grid: { color: 'rgba(148,163,184,0.18)' } },
          y: { ticks: { font: { size: 10, weight: 'bold' } }, grid: { display: false } }
        }
      }
    });
  }

  // Chart B: Cumulative Trajectory
  const cCum = document.getElementById('uhCumulChart');
  if (cCum) {
    const cumDs = [];
    if (prevFy) {
      cumDs.push({ label: `Cumul. PY (${formatFYLabel(prevFy)})`, data: cumPySeries, borderColor: '#94A3B8', borderDash: [4, 4], borderWidth: 2, pointRadius: 2, tension: 0.25, fill: false });
    }
    cumDs.push({ label: `Cumul. Budget (${formatFYLabel(activeFy)})`, data: cumBudSeries, borderColor: '#F58220', borderWidth: 2.2, pointRadius: 2.5, tension: 0.25, fill: false });
    cumDs.push({ label: `Cumul. Actual (${formatFYLabel(activeFy)})`, data: cumActSeries, borderColor: '#0F4C5C', backgroundColor: 'rgba(15,76,92,0.14)', borderWidth: 2.8, pointRadius: 3, tension: 0.25, fill: true });
    uhCumulChartInst = new Chart(cCum.getContext('2d'), {
      type: 'line',
      data: { labels: cumLabels, datasets: cumDs },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10, weight: 'bold' } } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${formatKpiDashPlain(activeMetric.kind, c.parsed.y)}` } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          y: { beginAtZero: !isRatioMetric, ticks: { font: { size: 10 }, callback: v => formatKpiDashPlain(activeMetric.kind, v) }, grid: { color: 'rgba(148,163,184,0.18)' } }
        }
      }
    });
  }

  // Chart C: Revenue Mix Doughnut
  const cMix = document.getElementById('uhRevMixChart');
  if (cMix) {
    uhRevMixChartInst = new Chart(cMix.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: revRows.map(x => x.label),
        datasets: [{
          data: revRows.map(x => Number(x.act.toFixed(2))),
          backgroundColor: revRows.map(x => x.color),
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: c => {
                const v = c.parsed || 0;
                const pct = totalRevAct > 0 ? ((v / totalRevAct) * 100).toFixed(1) : '0.0';
                return `${c.label}: ${formatMoneyValue(v, true)} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }
}

// ==================== 8C. STRATEGIC FOCUS AREAS (LEADERSHIP COUNCILS & SUPER ADMIN) ====================
let focusBasisMode = 'BOTH';       // 'BOTH' | 'BUDGET' | 'PY'
let focusThresholdMode = 'ALL_GAPS'; // 'ALL_GAPS' (<=95%) | 'PRIORITY' (<80%)
let focusKpiFilter = 'ALL';        // 'ALL' or KPI_DASHBOARD_METRICS key
let focusStatusFilter = '';        // '' | 'Critical' | 'Watchlist' | 'On Track'

const FOCUS_KPI_BUTTON_DEFS = [
  { key: 'op', label: 'Paying OP' },
  { key: 'newOp', label: 'New OP' },
  { key: 'ip', label: 'Paying IP' },
  { key: 'gov', label: 'Non-Paying Surgeries (GoV)' },
  { key: 'camps', label: 'Eye Camps' },
  { key: 'campProd', label: 'Prod / Camp' },
  { key: 'opRev', label: 'OP Revenue' },
  { key: 'opReal', label: 'OP Realisation' },
  { key: 'ipRev', label: 'IP Revenue' },
  { key: 'ipReal', label: 'IP Realisation' },
  { key: 'pharm', label: 'Pharm. Contribution (\u20b9)' },
  { key: 'opt', label: 'Optical Contribution (\u20b9)' },
  { key: 'dbcs', label: 'DBCS Collection' }
];

function setFocusAreaUnit(code) {
  state.focusUnitScope = (!code || code === 'ALL') ? 'ALL' : code;
  if (code && code !== 'ALL') state.unitCode = code;
  const navSel = document.getElementById('nav-unit-select');
  if (navSel && [...navSel.options].some(o => o.value === state.focusUnitScope)) {
    navSel.value = state.focusUnitScope;
  }
  renderFocusAreasDashboard();
  if (state.currentUser) saveActiveSession();
}

function setFocusAreaBasis(mode) {
  focusBasisMode = ['BOTH', 'BUDGET', 'PY'].includes(mode) ? mode : 'BOTH';
  renderFocusAreasDashboard();
}

function setFocusAreaThreshold(mode) {
  focusThresholdMode = mode === 'PRIORITY' ? 'PRIORITY' : 'ALL_GAPS';
  renderFocusAreasDashboard();
}

function setFocusAreaKpiFilter(key) {
  focusKpiFilter = (key && key !== 'ALL' && focusKpiFilter !== key) ? key : 'ALL';
  renderFocusAreasDashboard();
}

function setFocusAreaStatusFilter(st) {
  focusStatusFilter = (focusStatusFilter === st) ? '' : st;
  renderFocusAreasDashboard();
}

/** Pre-fill the Assign Directive modal from a specific unit & KPI focus card. */
function openFocusDirectiveForGap(unitCode, metricLabel, summaryText) {
  if (typeof openAssignDirectiveModal !== 'function') return;
  openAssignDirectiveModal();
  const tierSel = document.getElementById('dir-target-type');
  if (tierSel && [...tierSel.options].some(o => o.value === 'unit_head')) {
    tierSel.value = 'unit_head';
    handleDirectiveTargetTypeChange();
  }
  const unitSel = document.getElementById('dir-unit');
  if (unitSel && [...unitSel.options].some(o => o.value === unitCode)) {
    unitSel.value = unitCode;
    handleDirectiveUnitChange();
  }
  const titleEl = document.getElementById('dir-title');
  if (titleEl) titleEl.value = `Focus Action: ${metricLabel} (${formatPeriodDisplayLabel(state.month)})`;
  const notesEl = document.getElementById('dir-notes');
  if (notesEl) notesEl.value = summaryText || '';
}

function focusBadgeClsForStatus(st) {
  return st === 'On Track'
    ? 'badge-on'
    : st === 'Watchlist'
      ? 'badge-risk'
      : (st === 'Pending' || st === 'NoRef' || st === 'Not Set' || st === 'No PY')
        ? 'bg-slate-100 text-slate-600 border border-slate-200'
        : 'badge-crit';
}

/**
 * Evaluate a single unit's Budget & PY performance strictly via the >90% / 70-90% / <70% rule.
 * An On Track unit (>90% across all evaluated parameters) never surfaces false variance concerns.
 */
function evaluateUnitFocusAreas(unit, ctx, basisMode, threshMode, kpiKeyFilter) {
  const yi = ctx.yearIdx;
  const prevYi = yi - 1;
  const r = getReport(unit.code, state.month);
  const statusBD = computeReportStatusBreakdown(r, yi);

  const focusItems = [];
  const healthyItems = [];
  const pendingItems = [];
  const allItemMap = {};
  let budGapCount = 0;
  let pyGapCount = 0;

  KPI_DASHBOARD_METRICS.forEach(m => {
    const act = getKpiRawMetricFromReport(r, m.key, yi, false);
    const bud = getKpiRawMetricFromReport(r, m.key, yi, true);
    const py = prevYi >= 0 ? getKpiRawMetricFromReport(r, m.key, prevYi, false) : null;
    const achPct = computePercentAchievedVal(act, bud);
    const pyRatioPct = (act != null && py != null && Number(py) > 0)
      ? (Number(act) / Number(py)) * 100
      : null;
    const yoyPct = (act != null && py != null && Number(py) !== 0)
      ? ((Number(act) - Number(py)) / Math.abs(Number(py))) * 100
      : null;

    const budTier = computeRatioStatusTier(achPct);
    const pyTier = computeYoyStatusTier(yoyPct);
    const budShortfall = (act != null && bud != null && Number(bud) > Number(act)) ? (Number(bud) - Number(act)) : 0;
    const pyShortfall = (act != null && py != null && Number(py) > Number(act)) ? (Number(py) - Number(act)) : 0;

    const isBudLag = threshMode === 'PRIORITY' ? (budTier === 'Critical') : (budTier === 'Watchlist' || budTier === 'Critical');
    const isPyLag = threshMode === 'PRIORITY' ? (pyTier === 'Critical') : (pyTier === 'Watchlist' || pyTier === 'Critical');

    if (isBudLag) budGapCount++;
    if (isPyLag) pyGapCount++;

    const considerBud = basisMode === 'BOTH' || basisMode === 'BUDGET';
    const considerPy = basisMode === 'BOTH' || basisMode === 'PY';
    const matchesBasis = (considerBud && isBudLag) || (considerPy && isPyLag);
    const hasRelevantBenchmark = (considerBud && achPct !== null) || (considerPy && pyRatioPct !== null);

    const severity = (considerBud && isBudLag ? (100 - achPct) : 0) + (considerPy && isPyLag ? (100 - pyRatioPct) : 0);
    const item = {
      metric: m,
      act,
      bud,
      py,
      achPct,
      pyRatioPct,
      yoyPct,
      budTier,
      pyTier,
      budShortfall,
      pyShortfall,
      isBudLag,
      isPyLag,
      severity
    };
    allItemMap[m.key] = item;

    if (matchesBasis) focusItems.push(item);
    else if (hasRelevantBenchmark) healthyItems.push(item);
    else pendingItems.push(item);
  });

  focusItems.sort((a, b) => b.severity - a.severity);

  // If a specific KPI pill is active, compute unit status & sorting cleanly from that parameter
  const focusedItem = (kpiKeyFilter && kpiKeyFilter !== 'ALL') ? (allItemMap[kpiKeyFilter] || null) : null;
  let stLabel = computeStatusAtFyIdx(r, yi, basisMode);
  if (focusedItem) {
    const tList = [];
    if ((basisMode === 'BOTH' || basisMode === 'BUDGET') && focusedItem.budTier !== 'Pending') tList.push(focusedItem.budTier);
    if ((basisMode === 'BOTH' || basisMode === 'PY') && focusedItem.pyTier !== 'Pending') tList.push(focusedItem.pyTier);
    if (tList.includes('Critical')) stLabel = 'Critical';
    else if (tList.includes('Watchlist')) stLabel = 'Watchlist';
    else if (tList.includes('On Track')) stLabel = 'On Track';
    else stLabel = focusedItem.act != null ? 'On Track' : 'Pending';
  }

  const scopedFocusItems = focusedItem
    ? focusItems.filter(it => it.metric.key === focusedItem.metric.key)
    : focusItems;
  const maxSeverity = scopedFocusItems.reduce((mx, it) => Math.max(mx, it.severity), 0);
  const totalSeverity = scopedFocusItems.reduce((sum, it) => sum + it.severity, 0);
  return {
    unit,
    stLabel,
    statusBD,
    focusItems: scopedFocusItems,
    allFocusItems: focusItems,
    focusedItem,
    healthyItems,
    pendingItems,
    budGapCount: focusedItem ? (focusedItem.isBudLag ? 1 : 0) : budGapCount,
    pyGapCount: focusedItem ? (focusedItem.isPyLag ? 1 : 0) : pyGapCount,
    maxSeverity,
    totalSeverity
  };
}

/** Refresh sidebar badge count showing how many units currently have Focus Areas (Watchlist/Critical). */
function updateFocusAreasGapBadge() {
  const badge = document.getElementById('tab-focus-gap-count');
  if (!badge) return;
  if (!canUserAccessFocusAreas(state.currentUser)) {
    badge.classList.add('hidden');
    return;
  }
  const ctx = getActiveYearContext();
  const visUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const unitsWithGaps = visUnits.filter(u => {
    const res = evaluateUnitFocusAreas(u, ctx, focusBasisMode, focusThresholdMode, 'ALL');
    return res.stLabel === 'Critical' || res.stLabel === 'Watchlist';
  }).length;
  badge.textContent = String(unitsWithGaps);
  badge.classList.toggle('hidden', unitsWithGaps === 0);
}


/* ================= PERFORMANCE FORECAST & PROJECTION VS ACTUAL ENGINE ================= */
const FC_STORAGE_KEY = 'sankara_forecast_snapshots_v1';
let fcActiveHorizon = 'MONTH';
let fcSelectedKpi = 'ip';
let fcChartInstance = null;

function setForecastHorizon(h) {
  fcActiveHorizon = h;
  ['MONTH', 'QUARTER', 'HY', 'THIS_FY', 'FY', 'NEXT2_FY'].forEach(code => {
    const btn = document.getElementById('fc-hor-' + code);
    if (!btn) return;
    btn.className = (code === h)
      ? 'px-2.5 py-1 rounded-lg bg-indigo-600 text-white transition'
      : 'px-2.5 py-1 rounded-lg text-slate-600 hover:text-slate-900 transition';
  });
  renderForecastDashboard();
}

function selectForecastKpi(key) {
  fcSelectedKpi = key;
  renderForecastDashboard();
}

function openForecastForSection(unitCodeOverride, kpiKeyOverride) {
  if (kpiKeyOverride && KPI_DASHBOARD_METRICS.some(m => m.key === kpiKeyOverride)) {
    fcSelectedKpi = kpiKeyOverride;
  }
  if (unitCodeOverride && (!state.currentUser || unitCodeOverride === 'ALL' || canUserAccessUnitCode(state.currentUser, unitCodeOverride))) {
    state.kpiUnitScope = unitCodeOverride;
    if (unitCodeOverride !== 'ALL') state.unitCode = unitCodeOverride;
  }
  switchTab('forecast');
}

function getForecastSnapshots() {
  try {
    return JSON.parse(localStorage.getItem(FC_STORAGE_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

function saveForecastSnapshotsList(list) {
  try {
    localStorage.setItem(FC_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {}
}

function roundForecastWhole(key, val) {
  const n = Number(val);
  if (isNaN(n) || !isFinite(n)) return 0;
  if (KPI_MONEY_INPUT_KEYS.includes(key)) {
    // Fin series are stored in Lakhs; round to nearest whole Rupee
    return Math.max(0, Math.round(n * 100000) / 100000);
  }
  return Math.max(0, Math.round(n));
}

function classifySetbackReport(rep) {
  if (!rep) return { category: 'NONE', sevWeight: 0, isOneOff: false, isRecurring: false };
  const sevMap = { LOW: 0.05, MEDIUM: 0.10, HIGH: 0.18 };
  const rawMetaCat = rep.wrongMeta && rep.wrongMeta.category ? rep.wrongMeta.category : 'AUTO';
  const sevWeight = rep.wrongMeta && rep.wrongMeta.severity ? (sevMap[rep.wrongMeta.severity] || 0.10) : 0.10;
  const text = Array.isArray(rep.wrong) ? rep.wrong.join(' ').toLowerCase() : '';
  let cat = rawMetaCat;
  if (cat === 'AUTO') {
    if (!text.trim()) cat = 'NONE';
    else if (/monsoon|rain|flood|cyclone|heat|summer|winter|fog|storm|weather/.test(text)) cat = 'WEATHER';
    else if (/diwali|pongal|festiv|navratri|dussehra|holi|eid|onam|puja|wedding|marriage|muhurat|auspicious|shradh/.test(text)) cat = 'FESTIVE_WEDDING';
    else if (/renovation|equipment|machine|breakdown|power|ot closed|ot shut|audit/.test(text)) cat = 'ONEOFF_OT';
    else if (/camp cancel|transport|bus|election|curfew|strike/.test(text)) cat = 'ONEOFF_CAMP';
    else if (/doctor|surgeon|leave|resign|shortage|vacancy|absent/.test(text)) cat = 'STAFFING';
    else cat = 'NONE';
  }
  return {
    category: cat,
    sevWeight: cat === 'NONE' ? 0 : sevWeight,
    isOneOff: cat === 'ONEOFF_OT' || cat === 'ONEOFF_CAMP',
    isRecurring: cat === 'WEATHER' || cat === 'FESTIVE_WEDDING'
  };
}

function buildChronologicalKpiHistory(scopedUnits, includeAlumni) {
  const FY_MONS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  const timeline = [];
  const aggOpts = (includeAlumni === undefined) ? undefined : { includeAlumni: !!includeAlumni };
  YEARS.forEach((fy, yi) => {
    const fyMons = getMonthsForFY(fy);
    fyMons.forEach((mObj, mIdx) => {
      const vals = aggregateUnitsMonthKpis(scopedUnits, mObj.value, yi, false, aggOpts);
      const budVals = aggregateUnitsMonthKpis(scopedUnits, mObj.value, yi, true, aggOpts);
      const hasAny = KPI_DASHBOARD_METRICS.some(k => vals[k.key] !== null && vals[k.key] > 0);
      // Aggregate setback signals from scoped units for this closed month
      let oneOffWeightSum = 0, oneOffCnt = 0, recWeightSum = 0, recCnt = 0, staffWeightSum = 0, staffCnt = 0;
      (scopedUnits || []).forEach(u => {
        const rep = getSingleMonthReport(u.code, mObj.value);
        const cls = classifySetbackReport(rep);
        if (cls.isOneOff) { oneOffWeightSum += cls.sevWeight; oneOffCnt++; }
        else if (cls.isRecurring) { recWeightSum += cls.sevWeight; recCnt++; }
        else if (cls.category === 'STAFFING') { staffWeightSum += cls.sevWeight; staffCnt++; }
      });
      const uLen = Math.max(1, (scopedUnits || []).length);
      timeline.push({
        fy,
        yi,
        monthIndex: mIdx,
        shortMon: FY_MONS[mIdx],
        monthKey: mObj.value,
        hasData: hasAny,
        vals,
        budVals,
        setback: {
          oneOffFactor: Math.min(0.25, oneOffWeightSum / uLen),
          recurringFactor: Math.min(0.20, recWeightSum / uLen),
          staffingFactor: Math.min(0.20, staffWeightSum / uLen),
          hasOneOff: oneOffCnt > 0,
          hasRecurring: recCnt > 0,
          hasStaffing: staffCnt > 0
        }
      });
    });
  });
  return timeline;
}

function getNextFyLabel(fyStr, addYears) {
  if (!addYears) return fyStr;
  const m = String(fyStr).match(/(\d{2})-(\d{2})/);
  if (!m) return fyStr;
  const y1 = String((Number(m[1]) + addYears) % 100).padStart(2, '0');
  const y2 = String((Number(m[2]) + addYears) % 100).padStart(2, '0');
  return `FY${y1}-${y2}`;
}

function computeAllKpiProjections(scopedUnits, modelType = 'ETS', cutoffMonthKey = 'LATEST', opts = {}) {
  const FY_MONS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  const fullTimeline = buildChronologicalKpiHistory(scopedUnits, opts ? opts.includeAlumni : undefined);
  const allClosedRows = fullTimeline.filter(r => r.hasData);

  let validRows = allClosedRows;
  if (cutoffMonthKey && cutoffMonthKey !== 'LATEST') {
    const cutIdx = allClosedRows.findIndex(r => r.monthKey === cutoffMonthKey);
    if (cutIdx >= 0) validRows = allClosedRows.slice(0, cutIdx + 1);
  }
  const lastClosed = validRows.length > 0 ? validRows[validRows.length - 1] : fullTimeline[0];
  const oneOffCount = validRows.filter(r => r.setback && r.setback.hasOneOff).length;
  const recurringCount = validRows.filter(r => r.setback && r.setback.hasRecurring).length;
  const staffingCount = validRows.filter(r => r.setback && r.setback.hasStaffing).length;

  const directKeys = ['op', 'newOp', 'ip', 'gov', 'camps', 'opRev', 'ipRev', 'pharm', 'opt', 'dbcs'];
  const forecasts = {};

  directKeys.forEach(key => {
    const rawPts = validRows.filter(r => r.vals[key] !== null && r.vals[key] > 0);
    // For SARIMAX, de-bias historical one-off shocks so temporary OT/camp outages do not pull down future budgets
    const pts = rawPts.map(p => {
      const rawV = Number(p.vals[key]);
      const adjV = (modelType === 'SARIMAX' && p.setback && p.setback.oneOffFactor > 0)
        ? rawV / Math.max(0.75, 1 - p.setback.oneOffFactor)
        : rawV;
      return { ...p, trainVal: adjV };
    });

    // 12-month seasonal indices
    const mSums = new Array(12).fill(0);
    const mCnts = new Array(12).fill(0);
    const mRecFactors = new Array(12).fill(0);
    pts.forEach(p => {
      mSums[p.monthIndex] += p.trainVal;
      mCnts[p.monthIndex] += 1;
      if (p.setback && p.setback.recurringFactor > 0) {
        mRecFactors[p.monthIndex] = Math.max(mRecFactors[p.monthIndex], p.setback.recurringFactor);
      }
    });
    const mAvgs = mSums.map((s, i) => (mCnts[i] > 0 ? s / mCnts[i] : 0));
    const validAvgs = mAvgs.filter(v => v > 0);
    const grandAvg = validAvgs.length ? validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length : 1;
    const seasonal = mAvgs.map(a => (a > 0 ? a / grandAvg : 1));

    // Recent YoY growth calculation
    const recent = pts.slice(-6);
    const desRecent = recent.map(p => p.trainVal / (seasonal[p.monthIndex] || 1));
    const baseLevel = desRecent.length ? desRecent.reduce((a, b) => a + b, 0) / desRecent.length : 0;

    let growth = 0;
    if (pts.length >= 18) {
      const prevSlice = pts.slice(-18, -12);
      const curSum = recent.reduce((s, p) => s + p.trainVal, 0);
      const prevSum = prevSlice.reduce((s, p) => s + p.trainVal, 0);
      if (prevSum > 0) {
        growth = Math.max(-0.25, Math.min(0.35, (curSum - prevSum) / prevSum));
      }
    }

    // ETS Damped Trend (Holt-Winters: alpha=0.35, beta=0.12, gamma=0.30, phi=0.88)
    let etsLevel = pts.length ? pts[0].trainVal / (seasonal[pts[0].monthIndex] || 1) : 0;
    let etsTrend = (baseLevel * growth) / 12;
    const etsSeason = [...seasonal];
    const alpha = 0.35, beta = 0.12, gamma = 0.30, phi = 0.88;
    pts.forEach(p => {
      const sPrev = etsSeason[p.monthIndex] || 1;
      const prevLevel = etsLevel;
      etsLevel = alpha * (p.trainVal / sPrev) + (1 - alpha) * (etsLevel + phi * etsTrend);
      etsTrend = beta * (etsLevel - prevLevel) + (1 - beta) * (phi * etsTrend);
      etsSeason[p.monthIndex] = gamma * (p.trainVal / Math.max(1, etsLevel)) + (1 - gamma) * sPrev;
    });

    // SARIMA(1,0,1)(1,1,0)_12 seasonal difference + AR(1) momentum
    const sarimaDiffs = [];
    for (let idx = 12; idx < pts.length; idx++) {
      sarimaDiffs.push(pts[idx].trainVal - pts[idx - 12].trainVal);
    }
    const meanSarimaDiff = sarimaDiffs.length ? sarimaDiffs.reduce((a, b) => a + b, 0) / sarimaDiffs.length : (baseLevel * growth);
    let phiAr = 0.35;
    if (sarimaDiffs.length >= 3) {
      let num = 0, den = 0;
      for (let j = 1; j < sarimaDiffs.length; j++) {
        num += (sarimaDiffs[j] - meanSarimaDiff) * (sarimaDiffs[j - 1] - meanSarimaDiff);
        den += Math.pow(sarimaDiffs[j - 1] - meanSarimaDiff, 2);
      }
      if (den > 0) phiAr = Math.max(-0.35, Math.min(0.65, num / den));
    }

    const meanD = baseLevel || 1;
    const variance = desRecent.length
      ? desRecent.reduce((s, v) => s + Math.pow((v - meanD) / meanD, 2), 0) / desRecent.length
      : 0.08;
    const stdPct = Math.min(0.25, Math.max(0.05, Math.sqrt(variance)));

    const latestStaffingDrag = (modelType === 'SARIMAX' && lastClosed?.setback?.staffingFactor > 0)
      ? lastClosed.setback.staffingFactor
      : 0;

    // Pre-compute rolling predictions up to 36 months so multi-year SARIMA recursion works cleanly
    const sarimaPredSeries = [];
    const buildStep = (offset) => {
      const mIdx = (lastClosed.monthIndex + offset) % 12;
      const yearJump = Math.floor((lastClosed.monthIndex + offset) / 12);
      const targetFy = getNextFyLabel(lastClosed.fy, yearJump);
      let rawPred = 0;

      if (modelType === 'ETS') {
        let dampSum = 0;
        for (let h = 1; h <= offset; h++) dampSum += Math.pow(phi, h);
        rawPred = Math.max(0, (etsLevel + dampSum * etsTrend) * (etsSeason[mIdx] || seasonal[mIdx] || 1));
      } else {
        // SARIMA / SARIMAX seasonal lag-12 + damped AR(1) diff
        const lag12Idx = pts.length - 12 + (offset - 1);
        const yLag12 = lag12Idx >= 0 && lag12Idx < pts.length
          ? pts[lag12Idx].trainVal
          : (sarimaPredSeries[offset - 13] != null ? sarimaPredSeries[offset - 13] : (baseLevel * (seasonal[mIdx] || 1)));
        const lastDiff = sarimaDiffs.length ? sarimaDiffs[sarimaDiffs.length - 1] : 0;
        const dampedDiff = meanSarimaDiff + Math.pow(phiAr, offset) * (lastDiff - meanSarimaDiff);
        rawPred = Math.max(0, yLag12 + dampedDiff * 0.7);
        if (modelType === 'SARIMAX') {
          // Near-term staffing drag tapers over 3 months; recurring calendar seasonality reflected via historical X_t
          const staffAdj = offset <= 3 ? (1 - latestStaffingDrag * (0.6 - (offset - 1) * 0.2)) : 1;
          const recAdjust = mRecFactors[mIdx] > 0 ? (1 - mRecFactors[mIdx] * 0.15) : 1;
          rawPred = Math.max(0, rawPred * staffAdj * recAdjust);
        }
      }

      sarimaPredSeries[offset - 1] = rawPred;
      const base = roundForecastWhole(key, rawPred);
      const horizonSpread = stdPct * Math.min(1.45, 1 + (offset - 1) * 0.02);
      return {
        monthIndex: mIdx,
        shortMon: FY_MONS[mIdx],
        targetFy,
        monthKey: `${FY_MONS[mIdx]} ${targetFy}`,
        base,
        low: roundForecastWhole(key, rawPred * (1 - horizonSpread)),
        high: roundForecastWhole(key, rawPred * (1 + horizonSpread))
      };
    };

    const all36 = Array.from({ length: 36 }, (_, idx) => buildStep(idx + 1));
    const remInCurrFy = Math.max(0, 11 - lastClosed.monthIndex);
    const fyStartOffset = remInCurrFy === 0 ? 1 : remInCurrFy + 1;

    // Closed YTD rows within lastClosed.fy (used for THIS_FY full-year outlook)
    const closedThisFyRows = validRows.filter(r => r.fy === lastClosed.fy);

    forecasts[key] = {
      key,
      growthPct: growth * 100,
      stdPct: stdPct * 100,
      historyPts: rawPts.slice(-24),
      closedThisFyRows,
      MONTH: all36.slice(0, 1),
      QUARTER: all36.slice(0, 3),
      HY: all36.slice(0, 6),
      THIS_FY: remInCurrFy > 0 ? all36.slice(0, remInCurrFy) : [],
      FY: all36.slice(fyStartOffset - 1, fyStartOffset + 11),
      NEXT2_FY: all36.slice(fyStartOffset + 11, fyStartOffset + 23)
    };
  });

  ['MONTH', 'QUARTER', 'HY', 'THIS_FY', 'FY', 'NEXT2_FY'].forEach(hor => {
    const len = forecasts.op[hor].length;
    forecasts.campProd = forecasts.campProd || { key: 'campProd', growthPct: 0, stdPct: 8, historyPts: [], closedThisFyRows: [] };
    forecasts.opReal = forecasts.opReal || { key: 'opReal', growthPct: 0, stdPct: 6, historyPts: [], closedThisFyRows: [] };
    forecasts.ipReal = forecasts.ipReal || { key: 'ipReal', growthPct: 0, stdPct: 6, historyPts: [], closedThisFyRows: [] };

    forecasts.campProd[hor] = Array.from({ length: len }, (_, i) => {
      const g = forecasts.gov[hor][i], c = forecasts.camps[hor][i];
      return {
        ...g,
        base: c.base > 0 ? Math.round(computeCampProductivityVal(g.base, c.base)) : 0,
        low: c.base > 0 ? Math.round(computeCampProductivityVal(g.low, c.base)) : 0,
        high: c.base > 0 ? Math.round(computeCampProductivityVal(g.high, c.base)) : 0
      };
    });
    forecasts.opReal[hor] = Array.from({ length: len }, (_, i) => {
      const r = forecasts.opRev[hor][i], v = forecasts.op[hor][i];
      return {
        ...r,
        base: v.base > 0 ? Math.round(computeRealisationVal(r.base, v.base)) : 0,
        low: v.base > 0 ? Math.round(computeRealisationVal(r.low, v.base)) : 0,
        high: v.base > 0 ? Math.round(computeRealisationVal(r.high, v.base)) : 0
      };
    });
    forecasts.ipReal[hor] = Array.from({ length: len }, (_, i) => {
      const r = forecasts.ipRev[hor][i], v = forecasts.ip[hor][i];
      return {
        ...r,
        base: v.base > 0 ? Math.round(computeRealisationVal(r.base, v.base)) : 0,
        low: v.base > 0 ? Math.round(computeRealisationVal(r.low, v.base)) : 0,
        high: v.base > 0 ? Math.round(computeRealisationVal(r.high, v.base)) : 0
      };
    });
  });

  ['campProd', 'opReal', 'ipReal'].forEach(k => {
    forecasts[k].historyPts = validRows.filter(r => r.vals[k] !== null).slice(-24);
    forecasts[k].closedThisFyRows = validRows.filter(r => r.fy === lastClosed.fy && r.vals[k] !== null);
  });

  return {
    forecasts,
    lastClosed,
    allClosedRows,
    trainedCount: validRows.length,
    totalTimelineCount: fullTimeline.length,
    setbackStats: { oneOffCount, recurringCount, staffingCount }
  };
}

function summarizeForecastHorizon(steps, key, scenarioKey, closedRowsForThisFy = null) {
  const field = scenarioKey === 'CONSERVATIVE' ? 'low' : scenarioKey === 'STRETCH' ? 'high' : 'base';
  const ytdVals = Array.isArray(closedRowsForThisFy)
    ? closedRowsForThisFy.map(r => r.vals[key]).filter(v => v != null && !isNaN(Number(v))).map(Number)
    : [];
  const projVals = Array.isArray(steps) ? steps.map(x => Number(x[field] || 0)) : [];
  const allVals = [...ytdVals, ...projVals];
  if (!allVals.length) return 0;
  if (key === 'campProd' || key === 'opReal' || key === 'ipReal') {
    return Math.round(allVals.reduce((s, v) => s + v, 0) / allVals.length);
  }
  const sum = allVals.reduce((s, v) => s + v, 0);
  return roundForecastWhole(key, sum);
}

function getForecastHorizonLabel(hor, lastClosed) {
  if (hor === 'MONTH') return 'Next Month (1M)';
  if (hor === 'QUARTER') return 'Next Quarter (3M)';
  if (hor === 'HY') return 'Next Half-Year (6M)';
  if (hor === 'THIS_FY') return `This FY (${lastClosed ? lastClosed.fy : 'Current'})`;
  if (hor === 'NEXT2_FY') return `Next-to-Next FY (${lastClosed ? getNextFyLabel(lastClosed.fy, 2) : 'FY+2'})`;
  return `Next FY (${lastClosed ? getNextFyLabel(lastClosed.fy, 1) : '12M'})`;
}

let fcIncludeAlumni = true;
let fcSelectedUnitCodes = null;

function toggleForecastAlumniInclude() {
  fcIncludeAlumni = !fcIncludeAlumni;
  renderForecastDashboard();
}

function toggleFcMultiUnitPopover(forceState) {
  const pop = document.getElementById('fc-multi-unit-popover');
  if (!pop) return;
  const shouldOpen = forceState === undefined ? pop.classList.contains('hidden') : !!forceState;
  if (shouldOpen) {
    const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
    const listEl = document.getElementById('fc-multi-unit-list');
    const selectedSet = Array.isArray(fcSelectedUnitCodes) && fcSelectedUnitCodes.length > 0
      ? new Set(fcSelectedUnitCodes)
      : (state.kpiUnitScope && state.kpiUnitScope !== 'ALL' ? new Set([state.kpiUnitScope]) : new Set(activeUnits.map(u => u.code)));
    if (listEl) {
      listEl.innerHTML = activeUnits.map(u => `
        <label class="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 cursor-pointer">
          <input type="checkbox" class="fc-mu-chk rounded text-indigo-600" value="${escSlideHtml(u.code)}" ${selectedSet.has(u.code) ? 'checked' : ''}>
          <span class="font-bold text-slate-800">${escSlideHtml(u.code)}</span>
          <span class="text-slate-500 truncate">${escSlideHtml(u.city)}</span>
        </label>`).join('');
    }
  }
  pop.classList.toggle('hidden', !shouldOpen);
}

function selectAllFcMultiUnits(checked) {
  document.querySelectorAll('.fc-mu-chk').forEach(el => { el.checked = !!checked; });
}

function applyFcMultiUnitSelection() {
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const picked = [...document.querySelectorAll('.fc-mu-chk:checked')].map(el => el.value);
  if (picked.length === 0 || picked.length >= activeUnits.length) {
    fcSelectedUnitCodes = null;
    state.kpiUnitScope = 'ALL';
  } else if (picked.length === 1) {
    fcSelectedUnitCodes = picked;
    state.kpiUnitScope = picked[0];
  } else {
    fcSelectedUnitCodes = picked;
    state.kpiUnitScope = 'ALL';
  }
  toggleFcMultiUnitPopover(false);
  renderForecastDashboard();
}

function renderForecastDashboard() {
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const isRestrictedUh = !!(state.currentUser && !isMultiOrAllUnitUser(state.currentUser));
  const allowMultiFc = canUserMultiUnitForecast(state.currentUser) && !isRestrictedUh && activeUnits.length > 1;
  document.getElementById('fc-multi-unit-wrap')?.classList.toggle('hidden', !allowMultiFc);

  let scopedUnits = activeUnits;
  let scopeTitle = `Consolidated (${activeUnits.length} Active Units)`;
  if (isRestrictedUh) {
    const u0 = activeUnits[0];
    scopedUnits = u0 ? [u0] : [];
    scopeTitle = u0 ? `${u0.name} (${u0.city})` : (state.currentUser.unit || '');
  } else if (allowMultiFc && Array.isArray(fcSelectedUnitCodes) && fcSelectedUnitCodes.length > 0 && fcSelectedUnitCodes.length < activeUnits.length) {
    const picked = activeUnits.filter(u => fcSelectedUnitCodes.includes(u.code));
    if (picked.length === 1) {
      scopedUnits = picked;
      scopeTitle = `${picked[0].name} (${picked[0].city})`;
    } else if (picked.length > 1) {
      scopedUnits = picked;
      scopeTitle = `Selected ${picked.length} Units (${picked.map(u => u.code).join(', ')})`;
    }
  } else {
    const scopeCode = state.kpiUnitScope || 'ALL';
    const selectedUnitObj = scopeCode !== 'ALL' ? (activeUnits.find(u => u.code === scopeCode) || activeUnits[0]) : null;
    if (selectedUnitObj) {
      scopedUnits = [selectedUnitObj];
      scopeTitle = `${selectedUnitObj.name} (${selectedUnitObj.city})`;
    }
  }

  const muLbl = document.getElementById('fc-multi-unit-lbl');
  if (muLbl) {
    muLbl.textContent = scopedUnits.length >= activeUnits.length
      ? `Units: All (${activeUnits.length})`
      : `Units: ${scopedUnits.map(u => u.code).join(', ')}`;
  }

  const allUnitsSelected = scopedUnits.length >= getActiveUnits().length && (!state.currentUser || getUserAssignedUnitCodes(state.currentUser) === null);
  const showAlumniBtn = allUnitsSelected && fcSelectedKpi === 'gov';
  const alBtn = document.getElementById('fc-alumni-toggle-btn');
  if (alBtn) {
    alBtn.classList.toggle('hidden', !showAlumniBtn);
    alBtn.className = (showAlumniBtn ? 'inline-flex ' : 'hidden ') + 'px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold transition items-center gap-1.5 ' +
      (fcIncludeAlumni ? 'bg-teal-600 text-white border-teal-600 hover:bg-teal-700' : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200');
    alBtn.innerHTML = `<i class="fa-solid fa-people-group"></i><span>Alumni Surgeries: ${fcIncludeAlumni ? 'Included' : 'Excluded'}</span>`;
  }

  const scenario = document.getElementById('fc-scenario-select')?.value || 'BASE';
  const modelType = document.getElementById('fc-model-select')?.value || 'ETS';
  const baseSel = document.getElementById('fc-base-month');
  const cutoffKey = baseSel ? (baseSel.value || 'LATEST') : 'LATEST';
  const showGraphs = canUserViewGraphs(state.currentUser);
  document.getElementById('fc-chart-card')?.classList.toggle('hidden', !showGraphs);

  const { forecasts, lastClosed, allClosedRows, trainedCount, totalTimelineCount, setbackStats } = computeAllKpiProjections(scopedUnits, modelType, cutoffKey, { includeAlumni: allUnitsSelected && fcIncludeAlumni });
  if (baseSel && allClosedRows.length) {
    const prevCutoff = baseSel.value || 'LATEST';
    baseSel.innerHTML = `<option value="LATEST">Baseline: Latest Closed (${escSlideHtml(allClosedRows[allClosedRows.length - 1].monthKey)})</option>` +
      allClosedRows.slice().reverse().map(r => `<option value="${escSlideHtml(r.monthKey)}">Cutoff: ${escSlideHtml(r.monthKey)}</option>`).join('');
    if ([...baseSel.options].some(o => o.value === prevCutoff)) baseSel.value = prevCutoff;
  }

  const horLabel = getForecastHorizonLabel(fcActiveHorizon, lastClosed);
  const modelNames = {
    ETS: 'ETS Damped Trend (Holt-Winters)',
    SARIMA: 'SARIMA (Seasonal ARIMA)',
    SARIMAX: 'SARIMAX (Setback + Weather/Festive)'
  };
  const trainedBadge = document.getElementById('fc-trained-badge');
  if (trainedBadge) trainedBadge.textContent = `Trained on ${trainedCount}/${totalTimelineCount} Closed Months (${YEARS[0]} \u2192 ${lastClosed ? lastClosed.fy : YEARS[YEARS.length - 1]})`;

  const noteEl = document.getElementById('fc-model-note');
  if (noteEl) {
    if (modelType === 'ETS') {
      noteEl.textContent = 'ETS Damped Trend (Holt-Winters): Triple exponential smoothing (\u03B1=0.35, \u03B2=0.12, \u03B3=0.30) with trend damping (\u03C6=0.88) to prevent runaway compounding across 12\u201324 month horizons.';
    } else if (modelType === 'SARIMA') {
      noteEl.textContent = 'SARIMA (1,0,1)(1,1,0)\u2081\u2082: Fits 12-month seasonal differences and autoregressive lag momentum across the Apr\u2013Mar hospital cycle for multi-year stability.';
    } else {
      noteEl.textContent = `SARIMAX Exogenous Engine: De-biases ${setbackStats.oneOffCount} one-off disruption month(s) and adjusts for ${setbackStats.recurringCount} recurring weather/festive/wedding month(s) + ${setbackStats.staffingCount} staffing setback(s) from Unit Head logs.`;
    }
  }

  const subEl = document.getElementById('fc-subtitle');
  if (subEl) subEl.textContent = `${scopeTitle} \u2022 Model: ${modelNames[modelType] || modelType} \u2022 Baseline: ${allClosedRows[0]?.monthKey || 'Apr 2022'} to ${lastClosed ? lastClosed.monthKey : 'Latest'} \u2022 Horizon: ${horLabel}`;

  const pillsEl = document.getElementById('fc-kpi-pills');
  if (pillsEl) {
    pillsEl.innerHTML = KPI_DASHBOARD_METRICS.map(m => {
      const on = m.key === fcSelectedKpi;
      const cls = on ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50';
      return `<button type="button" onclick="selectForecastKpi('${m.key}')" class="${cls} border px-2.5 py-1 rounded-full text-[11px] font-bold transition">${escSlideHtml(m.label)}</button>`;
    }).join('');
  }

  const activeMetric = KPI_DASHBOARD_METRICS.find(m => m.key === fcSelectedKpi) || KPI_DASHBOARD_METRICS[0];
  const fcObj = forecasts[activeMetric.key];
  const hist = fcObj.historyPts || [];
  const projSteps = fcObj[fcActiveHorizon] || [];
  const closedThisFy = fcActiveHorizon === 'THIS_FY' ? fcObj.closedThisFyRows : null;

  const titleEl = document.getElementById('fc-chart-title');
  if (titleEl) titleEl.textContent = `${activeMetric.fullLabel} \u2014 ${horLabel} [${modelType}] (${scopeTitle})`;

  const legendEl = document.getElementById('fc-chart-legend');
  if (legendEl) legendEl.innerHTML = 'Teal Solid: Historical Actuals &bull; <strong class="text-orange-600">Orange: Budget</strong> &bull; Indigo Dashed: Projected &bull; Shaded: &plusmn;1&sigma; Confidence Band';

  const getStepBudgetVal = (step) => {
    const fyIdx = YEARS.indexOf(step.targetFy);
    if (fyIdx < 0) return null;
    const fyMons = getMonthsForFY(step.targetFy);
    const mObj = fyMons[step.monthIndex];
    if (!mObj) return null;
    const bAgg = aggregateUnitsMonthKpis(scopedUnits, mObj.value, fyIdx, true, { includeAlumni: allUnitsSelected && fcIncludeAlumni });
    const bv = bAgg ? bAgg[activeMetric.key] : null;
    return (bv != null && !isNaN(Number(bv)) && Number(bv) > 0) ? roundForecastWhole(activeMetric.key, bv) : null;
  };
  const stepBudgetsForHor = (fcActiveHorizon === 'THIS_FY' && Array.isArray(closedThisFy)
    ? closedThisFy.map(h => h.budVals ? h.budVals[activeMetric.key] : null)
    : []
  ).concat(projSteps.map(getStepBudgetVal)).filter(v => v != null && Number(v) > 0);
  const horBudgetTotal = stepBudgetsForHor.length > 0
    ? (['campProd', 'opReal', 'ipReal'].includes(activeMetric.key)
        ? Math.round(stepBudgetsForHor.reduce((s, v) => s + Number(v), 0) / stepBudgetsForHor.length)
        : roundForecastWhole(activeMetric.key, stepBudgetsForHor.reduce((s, v) => s + Number(v), 0)))
    : null;

  const projTotal = summarizeForecastHorizon(projSteps, activeMetric.key, scenario, closedThisFy);
  const statsEl = document.getElementById('fc-chart-stats');
  if (statsEl) {
    statsEl.innerHTML = `
      ${horBudgetTotal != null ? `<span class="bg-orange-50 text-orange-800 border border-orange-200 px-2.5 py-1 rounded-full">${horLabel} Budget: ${formatKpiDashPlain(activeMetric.kind, horBudgetTotal)}</span>` : ''}
      <span class="bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-full">${horLabel} Projected: ${formatKpiDashPlain(activeMetric.kind, projTotal)}</span>
      <span class="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full">Trend Slope: ${fcObj.growthPct >= 0 ? '+' : ''}${Math.round(fcObj.growthPct)}% / yr</span>`;
  }

  const canvas = document.getElementById('fcProjectionChart');
  if (canvas && typeof Chart !== 'undefined' && showGraphs) {
    if (fcChartInstance) fcChartInstance.destroy();
    const chartProjSteps = fcActiveHorizon === 'NEXT2_FY' ? [...(fcObj.FY || []), ...projSteps] : projSteps;
    const labels = [...hist.map(h => h.monthKey), ...chartProjSteps.map(p => p.monthKey)];
    const histSeries = [...hist.map(h => roundForecastWhole(activeMetric.key, h.vals[activeMetric.key])), ...new Array(chartProjSteps.length).fill(null)];
    const budgetSeries = [
      ...hist.map(h => (h.budVals && h.budVals[activeMetric.key] != null && Number(h.budVals[activeMetric.key]) > 0) ? roundForecastWhole(activeMetric.key, h.budVals[activeMetric.key]) : null),
      ...chartProjSteps.map(getStepBudgetVal)
    ];
    const bridgeVal = hist.length ? roundForecastWhole(activeMetric.key, hist[hist.length - 1].vals[activeMetric.key]) : null;
    const field = scenario === 'CONSERVATIVE' ? 'low' : scenario === 'STRETCH' ? 'high' : 'base';
    const projSeries = [...new Array(Math.max(0, hist.length - 1)).fill(null), ...(hist.length ? [bridgeVal] : []), ...chartProjSteps.map(p => Number(p[field]))];
    const highSeries = [...new Array(Math.max(0, hist.length - 1)).fill(null), ...(hist.length ? [bridgeVal] : []), ...chartProjSteps.map(p => Number(p.high))];
    const lowSeries = [...new Array(Math.max(0, hist.length - 1)).fill(null), ...(hist.length ? [bridgeVal] : []), ...chartProjSteps.map(p => Number(p.low))];

    fcChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Budget', data: budgetSeries, borderColor: '#F58220', backgroundColor: 'rgba(245,130,32,0.08)', borderWidth: 2.5, tension: 0.25, pointRadius: 3, spanGaps: false },
          { label: 'Historical Actual', data: histSeries, borderColor: '#0D9488', backgroundColor: 'rgba(13,148,136,0.12)', borderWidth: 2.5, tension: 0.3, fill: true },
          { label: `${modelType} Projected (${scenario})`, data: projSeries, borderColor: '#4F46E5', borderDash: [6, 4], borderWidth: 2.5, tension: 0.3, pointRadius: 4 },
          { label: 'Upper Band (+1\u03C3)', data: highSeries, borderColor: 'rgba(99,102,241,0.25)', borderWidth: 1, pointRadius: 0, fill: false },
          { label: 'Lower Band (-1\u03C3)', data: lowSeries, borderColor: 'rgba(99,102,241,0.25)', backgroundColor: 'rgba(99,102,241,0.08)', borderWidth: 1, pointRadius: 0, fill: '-1' }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y == null ? '\u2014' : formatKpiDashPlain(activeMetric.kind, c.parsed.y)}` } }
        },
        scales: {
          y: { ticks: { callback: v => formatKpiDashPlain(activeMetric.kind, v) } }
        }
      }
    });
  }

  const sampleSteps = forecasts.op[fcActiveHorizon] || [];
  const thead = document.getElementById('fc-matrix-thead');
  const tbody = document.getElementById('fc-matrix-tbody');
  if (thead && tbody) {
    thead.innerHTML = `<tr class="bg-slate-900 text-white text-[11px] uppercase">
      <th class="p-2.5">Parameter (13 KPIs)</th>
      ${fcActiveHorizon === 'THIS_FY' ? `<th class="p-2.5 text-right bg-teal-900 whitespace-nowrap">YTD Closed (${forecasts.op.closedThisFyRows.length}m)</th>` : ''}
      ${sampleSteps.map(s => `<th class="p-2.5 text-right whitespace-nowrap">${escSlideHtml(s.monthKey)}</th>`).join('')}
      <th class="p-2.5 text-right bg-indigo-900 whitespace-nowrap">${horLabel} Total/Avg</th>
      <th class="p-2.5 text-right whitespace-nowrap">Conservative (&minus;1&sigma;)</th>
      <th class="p-2.5 text-right whitespace-nowrap">Stretch (+1&sigma;)</th>
    </tr>`;

    tbody.innerHTML = KPI_DASHBOARD_METRICS.map(m => {
      const f = forecasts[m.key];
      const steps = f[fcActiveHorizon] || [];
      const ytdRows = fcActiveHorizon === 'THIS_FY' ? f.closedThisFyRows : null;
      const ytdTot = fcActiveHorizon === 'THIS_FY' ? summarizeForecastHorizon([], m.key, 'BASE', ytdRows) : null;
      const mainTot = summarizeForecastHorizon(steps, m.key, scenario, ytdRows);
      const lowTot = summarizeForecastHorizon(steps, m.key, 'CONSERVATIVE', ytdRows);
      const highTot = summarizeForecastHorizon(steps, m.key, 'STRETCH', ytdRows);
      const field = scenario === 'CONSERVATIVE' ? 'low' : scenario === 'STRETCH' ? 'high' : 'base';
      const isSel = m.key === fcSelectedKpi;

      return `<tr onclick="selectForecastKpi('${m.key}')" class="cursor-pointer transition ${isSel ? 'bg-indigo-50/80 font-bold' : 'hover:bg-slate-50'}">
        <td class="p-2.5 font-bold text-slate-800 whitespace-nowrap">${escSlideHtml(m.fullLabel)}</td>
        ${fcActiveHorizon === 'THIS_FY' ? `<td class="p-2.5 text-right tabular-nums text-teal-800 bg-teal-50/40 font-bold">${formatKpiDashPlain(m.kind, ytdTot)}</td>` : ''}
        ${steps.map(s => `<td class="p-2.5 text-right tabular-nums text-slate-700">${formatKpiDashPlain(m.kind, s[field])}</td>`).join('')}
        <td class="p-2.5 text-right tabular-nums font-extrabold text-indigo-800 bg-indigo-50/50">${formatKpiDashPlain(m.kind, mainTot)}</td>
        <td class="p-2.5 text-right tabular-nums text-slate-500">${formatKpiDashPlain(m.kind, lowTot)}</td>
        <td class="p-2.5 text-right tabular-nums text-slate-500">${formatKpiDashPlain(m.kind, highTot)}</td>
      </tr>`;
    }).join('');
  }

  populateForecastSnapshotDropdown();
  renderForecastComparisonTable();
}

function saveForecastSnapshot() {
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const isRestrictedUh = !!(state.currentUser && !isMultiOrAllUnitUser(state.currentUser));
  const scopeCode = isRestrictedUh ? (activeUnits[0] ? activeUnits[0].code : state.currentUser.unit) : (state.kpiUnitScope || 'ALL');
  const selectedUnitObj = scopeCode !== 'ALL' ? (activeUnits.find(u => u.code === scopeCode) || activeUnits[0]) : null;
  const scopedUnits = selectedUnitObj ? [selectedUnitObj] : activeUnits;
  const scenario = document.getElementById('fc-scenario-select')?.value || 'BASE';
  const modelType = document.getElementById('fc-model-select')?.value || 'ETS';
  const cutoffKey = document.getElementById('fc-base-month')?.value || 'LATEST';

  const { forecasts, lastClosed } = computeAllKpiProjections(scopedUnits, modelType, cutoffKey);
  const kpiSummaries = {};
  KPI_DASHBOARD_METRICS.forEach(m => {
    const f = forecasts[m.key];
    const steps = f[fcActiveHorizon] || [];
    const ytdRows = fcActiveHorizon === 'THIS_FY' ? f.closedThisFyRows : null;
    kpiSummaries[m.key] = {
      projected: summarizeForecastHorizon(steps, m.key, scenario, ytdRows),
      low: summarizeForecastHorizon(steps, m.key, 'CONSERVATIVE', ytdRows),
      high: summarizeForecastHorizon(steps, m.key, 'STRETCH', ytdRows),
      monthKeys: (fcActiveHorizon === 'THIS_FY' && Array.isArray(ytdRows) ? ytdRows.map(r => r.monthKey) : []).concat(steps.map(s => s.monthKey)),
      targetFy: steps[0] ? steps[0].targetFy : (lastClosed ? lastClosed.fy : '')
    };
  });

  const snap = {
    id: 'FC-' + Date.now(),
    createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    unitCode: scopeCode,
    unitLabel: selectedUnitObj ? selectedUnitObj.name : 'All Hospitals Consolidated',
    horizon: fcActiveHorizon,
    modelType,
    scenario,
    baselineThrough: lastClosed ? lastClosed.monthKey : '',
    kpiSummaries
  };

  const list = getForecastSnapshots();
  list.unshift(snap);
  saveForecastSnapshotsList(list);
  populateForecastSnapshotDropdown(snap.id);
  renderForecastComparisonTable();
  if (typeof showToast === 'function') showToast(`Forecast snapshot [${modelType}] locked & saved for Projected vs. Actual tracking.`);
}

function populateForecastSnapshotDropdown(selectId) {
  const sel = document.getElementById('fc-snapshot-select');
  if (!sel) return;
  const list = getForecastSnapshots();
  if (!list.length) {
    sel.innerHTML = '<option value="">No saved snapshots yet — click "Lock & Save Snapshot"</option>';
    return;
  }
  const prevVal = selectId || sel.value;
  sel.innerHTML = list.map(s => `<option value="${s.id}">${s.createdAt} • ${escSlideHtml(s.unitLabel)} • ${s.modelType || 'ETS'} • ${s.horizon} (${s.scenario})</option>`).join('');
  if (prevVal && list.some(s => s.id === prevVal)) sel.value = prevVal;
}

function deleteSelectedForecastSnapshot() {
  const sel = document.getElementById('fc-snapshot-select');
  if (!sel || !sel.value) return;
  const list = getForecastSnapshots().filter(s => s.id !== sel.value);
  saveForecastSnapshotsList(list);
  populateForecastSnapshotDropdown();
  renderForecastComparisonTable();
}

function renderForecastComparisonTable() {
  const sel = document.getElementById('fc-snapshot-select');
  const thead = document.getElementById('fc-cmp-thead');
  const tbody = document.getElementById('fc-cmp-tbody');
  if (!thead || !tbody) return;

  const list = getForecastSnapshots();
  const snap = list.find(s => s.id === (sel ? sel.value : '')) || list[0];
  if (!snap) {
    thead.innerHTML = '';
    tbody.innerHTML = '<tr><td class="p-6 text-center text-slate-400 font-semibold">Lock a projection snapshot above to compare projected numbers against actual outcomes once months close.</td></tr>';
    return;
  }

  const allUnits = getActiveUnits();
  const scopedUnits = snap.unitCode === 'ALL' ? allUnits : allUnits.filter(u => u.code === snap.unitCode);

  thead.innerHTML = `<tr class="bg-slate-800 text-white text-[11px] uppercase">
    <th class="p-2.5">Parameter</th>
    <th class="p-2.5">Target Period(s)</th>
    <th class="p-2.5 text-right">Locked Projection</th>
    <th class="p-2.5 text-right">Actual Outcome</th>
    <th class="p-2.5 text-right">Variance (#)</th>
    <th class="p-2.5 text-right">Variance (%)</th>
    <th class="p-2.5 text-center">Forecast Accuracy</th>
  </tr>`;

  tbody.innerHTML = KPI_DASHBOARD_METRICS.map(m => {
    const entry = snap.kpiSummaries[m.key];
    if (!entry) return '';
    const mKeys = entry.monthKeys || [];
    const actualRows = mKeys.map(mk => {
      const fyMatch = String(mk).match(/(FY\d{2}-\d{2})/);
      const yi = fyMatch ? YEARS.indexOf(fyMatch[1]) : -1;
      const monOnly = String(mk).split(/\s+/)[0];
      return yi >= 0 ? aggregateUnitsMonthKpis(scopedUnits, monOnly, yi, false) : null;
    }).filter(Boolean);

    const actualVal = summarizeMonthSeries(actualRows, m.key);
    const projVal = Number(entry.projected || 0);
    const hasAct = actualVal !== null && actualVal !== undefined && !isNaN(Number(actualVal));
    const diff = hasAct ? (Number(actualVal) - projVal) : null;
    const varPct = (hasAct && projVal !== 0) ? ((diff / Math.abs(projVal)) * 100) : null;
    const accPct = varPct !== null ? Math.max(0, 100 - Math.abs(varPct)) : null;

    const accBadge = accPct === null
      ? '<span class="text-slate-400 font-semibold">Awaiting Actuals</span>'
      : accPct >= 95
        ? `<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-extrabold">${accPct.toFixed(1)}% (High)</span>`
        : accPct >= 88
          ? `<span class="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-extrabold">${accPct.toFixed(1)}% (Moderate)</span>`
          : `<span class="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full font-extrabold">${accPct.toFixed(1)}% (Drift)</span>`;

    return `<tr class="hover:bg-slate-50">
      <td class="p-2.5 font-bold text-slate-800">${escSlideHtml(m.fullLabel)}</td>
      <td class="p-2.5 text-slate-500 text-[11px]">${escSlideHtml(mKeys.join(', '))}</td>
      <td class="p-2.5 text-right tabular-nums font-bold text-indigo-800">${formatKpiDashPlain(m.kind, projVal)}</td>
      <td class="p-2.5 text-right tabular-nums font-extrabold text-slate-900">${hasAct ? formatKpiDashPlain(m.kind, actualVal) : '&mdash;'}</td>
      <td class="p-2.5 text-right tabular-nums ${diff === null ? 'text-slate-400' : diff >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}">${diff === null ? '&mdash;' : (diff >= 0 ? '+' : '') + formatKpiDashPlain(m.kind, diff)}</td>
      <td class="p-2.5 text-right tabular-nums font-bold ${varPct === null ? 'text-slate-400' : varPct >= 0 ? 'text-emerald-700' : 'text-rose-700'}">${varPct === null ? '&mdash;' : `${varPct >= 0 ? '+' : ''}${varPct.toFixed(1)}%`}</td>
      <td class="p-2.5 text-center">${accBadge}</td>
    </tr>`;
  }).join('');
}

async function exportForecastExcel() {
  await ensureVendorLib('xlsx');
  if (typeof XLSX === 'undefined') return;
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
  const isRestrictedUh = !!(state.currentUser && !isMultiOrAllUnitUser(state.currentUser));
  const scopeCode = isRestrictedUh ? (activeUnits[0] ? activeUnits[0].code : state.currentUser.unit) : (state.kpiUnitScope || 'ALL');
  const selectedUnitObj = scopeCode !== 'ALL' ? (activeUnits.find(u => u.code === scopeCode) || activeUnits[0]) : null;
  const scopedUnits = selectedUnitObj ? [selectedUnitObj] : activeUnits;
  const modelType = document.getElementById('fc-model-select')?.value || 'ETS';
  const cutoffKey = document.getElementById('fc-base-month')?.value || 'LATEST';
  const scenario = document.getElementById('fc-scenario-select')?.value || 'BASE';
  const { forecasts } = computeAllKpiProjections(scopedUnits, modelType, cutoffKey);
  const toExcelWhole = (m, val) => KPI_MONEY_INPUT_KEYS.includes(m.key) ? Math.round(Number(val) * 100000) : Math.round(Number(val));
  const rows = KPI_DASHBOARD_METRICS.map(m => {
    const f = forecasts[m.key];
    const steps = f[fcActiveHorizon] || [];
    const ytdRows = fcActiveHorizon === 'THIS_FY' ? f.closedThisFyRows : null;
    const row = { Parameter: m.fullLabel, Model: modelType };
    steps.forEach(s => { row[s.monthKey] = toExcelWhole(m, s.base); });
    row['Projected_Total_Or_Avg'] = toExcelWhole(m, summarizeForecastHorizon(steps, m.key, scenario, ytdRows));
    row['Conservative_Low'] = toExcelWhole(m, summarizeForecastHorizon(steps, m.key, 'CONSERVATIVE', ytdRows));
    row['Stretch_High'] = toExcelWhole(m, summarizeForecastHorizon(steps, m.key, 'STRETCH', ytdRows));
    return row;
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Forecast_' + fcActiveHorizon);
  XLSX.writeFile(wb, `Sankara_KPI_Forecast_${modelType}_${fcActiveHorizon}.xlsx`);
}

function renderFocusAreasDashboard() {
  if (!canUserAccessFocusAreas(state.currentUser)) return;
  const ctx = getActiveYearContext();
  const activeFy = ctx.activeFy;
  const prevFy = ctx.yearIdx > 0 ? YEARS[ctx.yearIdx - 1] : null;
  const periodDisp = formatPeriodDisplayLabel(state.month);
  const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();

  // Sync unit selector dropdown inside Focus page
  const unitSel = document.getElementById('focus-unit-select');
  const curScope = (state.focusUnitScope && activeUnits.some(u => u.code === state.focusUnitScope)) ? state.focusUnitScope : 'ALL';
  if (unitSel) {
    const hasAll = !state.currentUser || getUserAssignedUnitCodes(state.currentUser) === null;
    const allTxt = hasAll ? `All Hospitals Consolidated (${activeUnits.length} Units)` : `Assigned Units Consolidated (${activeUnits.length} Units)`;
    unitSel.innerHTML = (activeUnits.length > 1 ? `<option value="ALL">${allTxt}</option>` : '') +
      activeUnits.map(u => `<option value="${escSlideHtml(u.code)}">${escSlideHtml(u.name)} — ${escSlideHtml(u.city)}</option>`).join('');
    unitSel.value = activeUnits.length === 1 ? activeUnits[0].code : curScope;
  }

  // Update calming pill button states
  [
    { id: 'focus-basis-both', active: focusBasisMode === 'BOTH' },
    { id: 'focus-basis-budget', active: focusBasisMode === 'BUDGET' },
    { id: 'focus-basis-py', active: focusBasisMode === 'PY' }
  ].forEach(cfg => {
    const el = document.getElementById(cfg.id);
    if (el) el.className = 'px-2.5 py-1 rounded-lg transition ' + (cfg.active ? 'bg-[#0F4C5C] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900');
  });
  const thAllBtn = document.getElementById('focus-thresh-all');
  const thPriBtn = document.getElementById('focus-thresh-priority');
  if (thAllBtn && thPriBtn) {
    thAllBtn.className = 'px-2.5 py-1 rounded-lg transition ' + (focusThresholdMode === 'ALL_GAPS' ? 'bg-teal-50 text-teal-900 border border-teal-200/80' : 'text-slate-600 hover:text-slate-900');
    thPriBtn.className = 'px-2.5 py-1 rounded-lg transition ' + (focusThresholdMode === 'PRIORITY' ? 'bg-rose-50 text-rose-900 border border-rose-200/80' : 'text-slate-600 hover:text-slate-900');
  }

  // Render clickable KPI selector buttons
  const kpiPillsEl = document.getElementById('focus-kpi-pills');
  if (kpiPillsEl) {
    const btnCls = (on) => (on
      ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-2xs'
      : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:border-teal-300');
    kpiPillsEl.innerHTML = `<span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">KPI Focus</span>` +
      `<button type="button" onclick="setFocusAreaKpiFilter('ALL')" class="${btnCls(focusKpiFilter === 'ALL')} border px-2.5 py-1 rounded-full text-[11px] font-bold transition whitespace-nowrap">All KPIs</button>` +
      FOCUS_KPI_BUTTON_DEFS.map(d => `<button type="button" onclick="setFocusAreaKpiFilter('${d.key}')" class="${btnCls(focusKpiFilter === d.key)} border px-2.5 py-1 rounded-full text-[11px] font-bold transition whitespace-nowrap">${escSlideHtml(d.label)}</button>`).join('');
  }

  const periodBadge = document.getElementById('focus-period-badge');
  if (periodBadge) periodBadge.textContent = `${periodDisp} • ${formatFYLabel(activeFy)}${prevFy ? ' vs ' + formatFYLabel(prevFy) : ''} • Scale: ${getMoneyUnitBadgeLabel()}`;

  const evalList = activeUnits.map(u => evaluateUnitFocusAreas(u, ctx, focusBasisMode, focusThresholdMode, focusKpiFilter));
  updateFocusAreasGapBadge();

  const activeKpiDef = FOCUS_KPI_BUTTON_DEFS.find(d => d.key === focusKpiFilter) || null;
  const selectedEval = curScope !== 'ALL' ? evalList.find(x => x.unit.code === curScope) : null;

  // Render Status Filter Pills (hidden in single-unit drilldown since only 1 unit is shown)
  const statusBarEl = document.getElementById('focus-status-bar');
  const statusPillsEl = document.getElementById('focus-status-pills');
  if (statusBarEl) statusBarEl.classList.toggle('hidden', !!selectedEval);
  if (statusPillsEl && !selectedEval) {
    const critU = evalList.filter(x => x.stLabel === 'Critical').length;
    const riskU = evalList.filter(x => x.stLabel === 'Watchlist').length;
    const onU = evalList.filter(x => x.stLabel === 'On Track').length;
    const pills = [
      { key: '', label: `All Units (${evalList.length})`, on: 'bg-slate-900 text-white border-slate-900', off: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100' },
      { key: 'Critical', label: `Critical (${critU})`, on: 'bg-rose-600 text-white border-rose-600', off: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' },
      { key: 'Watchlist', label: `Watchlist (${riskU})`, on: 'bg-amber-500 text-white border-amber-500', off: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
      { key: 'On Track', label: `On Track (${onU})`, on: 'bg-emerald-600 text-white border-emerald-600', off: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' }
    ];
    statusPillsEl.innerHTML = pills.map(p => {
      const act = focusStatusFilter === p.key;
      return `<button type="button" onclick="setFocusAreaStatusFilter('${p.key}')" class="px-2.5 py-1 rounded-full border text-[11px] font-extrabold transition ${act ? p.on + ' shadow-2xs' : p.off}">${p.label}</button>`;
    }).join('');
  }

  const filteredEvalList = (!selectedEval && focusStatusFilter)
    ? evalList.filter(x => x.stLabel === focusStatusFilter)
    : evalList;
  const scopedEvals = selectedEval ? [selectedEval] : filteredEvalList;

  const totalFocusParams = scopedEvals.reduce((s, e) => s + e.focusItems.length, 0);
  const totalBudGaps = scopedEvals.reduce((s, e) => s + e.budGapCount, 0);
  const totalPyGaps = scopedEvals.reduce((s, e) => s + e.pyGapCount, 0);
  const critUnitsCount = scopedEvals.filter(e => e.stLabel === 'Critical').length;
  const watchUnitsCount = scopedEvals.filter(e => e.stLabel === 'Watchlist').length;
  const onTrackUnitsCount = scopedEvals.filter(e => e.stLabel === 'On Track').length;

  const topGapItem = scopedEvals.flatMap(e => e.focusItems.map(it => ({ unit: e.unit, it }))).sort((a, b) => b.it.severity - a.it.severity)[0] || null;

  // Render Calm 3-Card Summary Strip
  const summaryEl = document.getElementById('focus-summary-cards');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="rounded-2xl border border-rose-200/70 bg-[#FDF7F7] p-4 space-y-1">
        <div class="flex items-center justify-between text-[11px] font-bold text-rose-800/90">
          <span>${activeKpiDef ? `${escSlideHtml(activeKpiDef.label)} Gaps` : 'Parameters Needing Focus'}</span>
          <span class="w-2 h-2 rounded-full bg-rose-400"></span>
        </div>
        <div class="text-2xl font-black text-slate-800">${totalFocusParams}</div>
        <div class="text-[11px] text-slate-600">${selectedEval ? `${escSlideHtml(selectedEval.unit.name)} • Status: ${escSlideHtml(selectedEval.stLabel)}` : `${critUnitsCount} Critical • ${watchUnitsCount} Watchlist • ${onTrackUnitsCount} On Track (&gt;${getCriteriaRules().budgetOnTrackMin}% all KPIs)`}</div>
      </div>
      <div class="rounded-2xl border border-amber-200/70 bg-[#FDF9F3] p-4 space-y-1">
        <div class="flex items-center justify-between text-[11px] font-bold text-amber-800/90">
          <span>vs Budget Gaps (${focusThresholdMode === 'PRIORITY' ? `&lt;${getCriteriaRules().budgetWatchlistMin}%` : `&le;${getCriteriaRules().budgetOnTrackMin}%`})</span>
          <span class="w-2 h-2 rounded-full bg-amber-400"></span>
        </div>
        <div class="text-2xl font-black text-slate-800">${totalBudGaps}</div>
        <div class="text-[11px] text-slate-600">${focusThresholdMode === 'PRIORITY' ? `Critical (&lt;${getCriteriaRules().budgetWatchlistMin}% Budget Achievement)` : `Watchlist (${getCriteriaRules().budgetWatchlistMin}–${getCriteriaRules().budgetOnTrackMin}%) + Critical (&lt;${getCriteriaRules().budgetWatchlistMin}%)`}</div>
      </div>
      <div class="rounded-2xl border border-teal-200/70 bg-[#F4F9F8] p-4 space-y-1">
        <div class="flex items-center justify-between text-[11px] font-bold text-teal-800/90">
          <span>vs PY Gaps (${prevFy ? formatFYLabel(prevFy) : 'PY'})</span>
          <span class="w-2 h-2 rounded-full bg-teal-500"></span>
        </div>
        <div class="text-2xl font-black text-slate-800">${totalPyGaps}</div>
        <div class="text-[11px] text-slate-600 truncate">${topGapItem ? `Highest gap: ${escSlideHtml(topGapItem.unit.code)} — ${escSlideHtml(topGapItem.it.metric.label)}` : 'Zero gaps above threshold in active view'}</div>
      </div>
    `;
  }

  const wrap = document.getElementById('focus-content-wrap');
  if (!wrap) return;

  const fmtGapDiff = (m, rawDiff) => (!rawDiff || rawDiff <= 0) ? '0' : formatKpiDashPlain(m.kind, rawDiff);

  if (!selectedEval) {
    // Mode A: Calm All-Units Ranked Priority Cards (Critical first, then Watchlist, then On Track)
    const statusOrder = { Critical: 0, Watchlist: 1, Entered: 2, Pending: 3, 'On Track': 4 };
    const ordered = filteredEvalList.slice().sort((a, b) =>
      ((statusOrder[a.stLabel] ?? 2) - (statusOrder[b.stLabel] ?? 2)) ||
      (b.focusItems.length - a.focusItems.length) ||
      (b.totalSeverity - a.totalSeverity)
    );
    if (ordered.length === 0) {
      wrap.innerHTML = `<div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">No hospital units are marked as <strong>${escSlideHtml(focusStatusFilter)}</strong> for ${escSlideHtml(periodDisp)}. <button type="button" onclick="setFocusAreaStatusFilter('')" class="text-teal-700 font-bold hover:underline ml-1">Show all ${evalList.length} units</button></div>`;
      return;
    }
    wrap.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        ${ordered.map(e => {
          const u = e.unit;
          const hasFocus = e.focusItems.length > 0;
          const budItems = e.focusItems.filter(it => it.isBudLag).slice(0, 3);
          const pyItems = e.focusItems.filter(it => it.isPyLag).slice(0, 3);
          const stCls = focusBadgeClsForStatus(e.stLabel);
          const budSubSt = e.focusedItem ? e.focusedItem.budTier : (e.statusBD.budget === 'NoRef' ? 'Not Set' : e.statusBD.budget);
          const pySubSt = e.focusedItem ? e.focusedItem.pyTier : (e.statusBD.py === 'NoRef' ? 'No PY' : e.statusBD.py);
          const cardTint = e.stLabel === 'On Track'
            ? 'border-emerald-200/80 bg-[#F5FAF7] hover:border-emerald-300'
            : e.stLabel === 'Critical'
              ? 'border-rose-200/80 bg-white hover:border-rose-300'
              : 'border-amber-200/80 bg-white hover:border-amber-300';
          const summaryNote = e.focusItems.slice(0, 3).map(it => {
            const pts = [];
            if (it.isBudLag) pts.push(`${it.achPct.toFixed(1)}% Bud`);
            if (it.isPyLag) pts.push(`${it.pyRatioPct.toFixed(1)}% of PY`);
            return `${it.metric.label} (${pts.join(', ')})`;
          }).join('; ');

          const kpiFocusSpotlight = e.focusedItem ? `
            <div class="rounded-xl bg-slate-50/90 border border-slate-200/90 p-3 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-extrabold text-slate-800">${escSlideHtml(e.focusedItem.metric.fullLabel)}</span>
                <strong class="text-slate-900 font-mono">${formatKpiDashPlain(e.focusedItem.metric.kind, e.focusedItem.act)}</strong>
              </div>
              <div class="grid grid-cols-2 gap-2 text-[10.5px]">
                <div class="rounded-lg bg-white border border-slate-200/70 p-2">
                  <div class="text-slate-400 font-bold uppercase text-[9.5px]">vs Budget</div>
                  <div class="font-bold text-slate-800 mt-0.5">${formatKpiDashPlain(e.focusedItem.metric.kind, e.focusedItem.bud)}</div>
                  <div class="mt-0.5">${renderPctAchievedBadge(e.focusedItem.act, e.focusedItem.bud, true)}</div>
                </div>
                <div class="rounded-lg bg-white border border-slate-200/70 p-2">
                  <div class="text-slate-400 font-bold uppercase text-[9.5px]">vs PY (${prevFy ? formatFYLabel(prevFy) : 'PY'})</div>
                  <div class="font-bold text-slate-800 mt-0.5">${formatKpiDashPlain(e.focusedItem.metric.kind, e.focusedItem.py)}</div>
                  <div class="mt-0.5 flex items-center gap-1">${e.focusedItem.pyRatioPct != null ? `<span class="font-mono font-bold text-slate-700">${e.focusedItem.pyRatioPct.toFixed(1)}%</span>` : ''}${renderKpiYoyInline(e.focusedItem.act, e.focusedItem.py)}</div>
                </div>
              </div>
            </div>` : '';

          return `
            <div onclick="setFocusAreaUnit('${escSlideHtml(u.code)}')" class="cursor-pointer rounded-2xl border ${cardTint} p-4 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3">
              <div class="space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="text-sm font-black text-slate-800">${escSlideHtml(u.name)}</div>
                    <div class="text-[11px] text-slate-500 font-medium">${escSlideHtml(u.city)} &bull; ${escSlideHtml(u.code)}</div>
                  </div>
                  <span class="${stCls} text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">${escSlideHtml(e.stLabel)}</span>
                </div>

                <!-- Explicit Dual Rating: vs Budget Status & vs PY Status -->
                <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span class="${focusBadgeClsForStatus(budSubSt)} px-2 py-0.5 rounded-lg">Bud: ${escSlideHtml(budSubSt)}</span>
                  <span class="${focusBadgeClsForStatus(pySubSt)} px-2 py-0.5 rounded-lg">PY: ${escSlideHtml(pySubSt)}</span>
                </div>

                ${kpiFocusSpotlight ? kpiFocusSpotlight : (hasFocus ? `
                  ${(focusBasisMode !== 'PY') ? `
                    <div class="rounded-xl bg-[#FCF9F4] border border-amber-100 p-2.5 space-y-1">
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">vs Budget Focus (${e.budGapCount})</div>
                      ${budItems.length > 0 ? budItems.map(it => `
                        <div class="flex items-center justify-between gap-2 text-[11px]">
                          <span class="font-bold text-slate-700 truncate">${escSlideHtml(it.metric.label)}</span>
                          <span class="shrink-0 font-mono text-slate-600">${formatKpiDashPlain(it.metric.kind, it.act)} / ${formatKpiDashPlain(it.metric.kind, it.bud)} <strong class="${it.budTier === 'Critical' ? 'text-rose-700' : 'text-amber-700'} ml-1">${it.achPct.toFixed(1)}%</strong></span>
                        </div>`).join('') : '<div class="text-[11px] text-emerald-700 font-semibold">All budgeted KPIs &gt; 90%</div>'}
                    </div>` : ''}
                  ${(focusBasisMode !== 'BUDGET') ? `
                    <div class="rounded-xl bg-[#F5F9FA] border border-sky-100 p-2.5 space-y-1">
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">vs PY Focus (${e.pyGapCount})</div>
                      ${pyItems.length > 0 ? pyItems.map(it => `
                        <div class="flex items-center justify-between gap-2 text-[11px]">
                          <span class="font-bold text-slate-700 truncate">${escSlideHtml(it.metric.label)}</span>
                          <span class="shrink-0 font-mono text-slate-600">${formatKpiDashPlain(it.metric.kind, it.act)} vs ${formatKpiDashPlain(it.metric.kind, it.py)} <strong class="${it.pyTier === 'Critical' ? 'text-rose-700' : 'text-amber-700'} ml-1">${it.pyRatioPct.toFixed(1)}% PY</strong></span>
                        </div>`).join('') : '<div class="text-[11px] text-emerald-700 font-semibold">All PY KPIs &gt; 90%</div>'}
                    </div>` : ''}
                ` : `
                  <div class="rounded-xl bg-white/80 border border-emerald-200/70 p-3 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                    <i class="fa-solid fa-circle-check text-emerald-600"></i>
                    <span>All evaluated KPIs are &gt;${getCriteriaRules().budgetOnTrackMin}% (On Track) for ${escSlideHtml(periodDisp)}.</span>
                  </div>
                `)}
              </div>

              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span class="text-[11px] font-extrabold text-teal-800">Inspect Unit Focus &rarr;</span>
                ${hasFocus ? `<button type="button" onclick="event.stopPropagation(); openFocusDirectiveForGap('${escSlideHtml(u.code)}','${escSlideHtml(u.name + (activeKpiDef ? ' — ' + activeKpiDef.label : ' Focus Gaps'))}','${escSlideHtml(summaryNote)}')" class="text-[10.5px] font-bold bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-800 border border-slate-200 px-2.5 py-1 rounded-lg transition"><i class="fa-solid fa-list-check mr-1"></i>Assign Task</button>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>`;
    return;
  }

  // Mode B: Soothing Deep Unit Focus View (Selected Hospital Unit)
  const u = selectedEval.unit;
  const stCls = focusBadgeClsForStatus(selectedEval.stLabel);
  const budUnitSt = selectedEval.statusBD.budget === 'NoRef' ? 'Not Set' : selectedEval.statusBD.budget;
  const pyUnitSt = selectedEval.statusBD.py === 'NoRef' ? 'No PY' : selectedEval.statusBD.py;

  const renderFocusCardsGroup = (title, accentCls, items) => {
    if (items.length === 0) return '';
    return `
      <div class="space-y-2.5">
        <div class="flex items-center gap-2">
          <span class="w-1.5 h-4 rounded-full ${accentCls}"></span>
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-700">${title} (${items.length})</h4>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          ${items.map(it => {
            const m = it.metric;
            const isCrit = it.budTier === 'Critical' || it.pyTier === 'Critical';
            const reasonBadge = (it.isBudLag && it.isPyLag)
              ? `<span class="text-[10px] font-extrabold ${isCrit ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200'} border px-2 py-0.5 rounded-full">Dual Focus (Budget &amp; PY)</span>`
              : (it.isBudLag
                ? `<span class="text-[10px] font-extrabold ${it.budTier === 'Critical' ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200'} border px-2 py-0.5 rounded-full">vs Budget: ${it.budTier}</span>`
                : (it.isPyLag
                  ? `<span class="text-[10px] font-extrabold ${it.pyTier === 'Critical' ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200'} border px-2 py-0.5 rounded-full">vs PY: ${it.pyTier}</span>`
                  : `<span class="text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">On Track (&gt;${getCriteriaRules().budgetOnTrackMin}%)</span>`));
            const taskSummary = [
              `Unit: ${u.name} (${periodDisp})`,
              `Actual: ${formatKpiDashPlain(m.kind, it.act)}`,
              it.bud != null ? `Budget: ${formatKpiDashPlain(m.kind, it.bud)} (${it.achPct != null ? it.achPct.toFixed(1) + '% Ach.' : '-'})` : null,
              it.py != null ? `PY: ${formatKpiDashPlain(m.kind, it.py)} (${it.pyRatioPct != null ? it.pyRatioPct.toFixed(1) + '% of PY' : '-'})` : null
            ].filter(Boolean).join(' • ');

            return `
              <div class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="text-sm font-black text-slate-800">${escSlideHtml(m.fullLabel)}</div>
                    <div class="text-[10.5px] text-slate-500 font-semibold">${escSlideHtml(m.cat)} KPI &bull; Actual: <strong class="text-slate-900">${formatKpiDashPlain(m.kind, it.act)}</strong></div>
                  </div>
                  ${reasonBadge}
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div class="rounded-xl p-3 border ${it.budTier === 'Critical' ? 'bg-rose-50/50 border-rose-200/80' : it.budTier === 'Watchlist' ? 'bg-[#FDF9F3] border-amber-200/80' : 'bg-slate-50/70 border-slate-200/70'}">
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      <span>vs Budget</span>
                      ${renderPctAchievedBadge(it.act, it.bud, true)}
                    </div>
                    <div class="text-xs font-bold text-slate-800">Target: ${formatKpiDashPlain(m.kind, it.bud)}</div>
                    <div class="text-[11px] mt-0.5 ${it.isBudLag ? 'text-slate-800 font-bold' : 'text-slate-500'}">
                      ${it.bud == null ? 'Budget not entered yet' : (it.budShortfall > 0 ? `Gap to 100%: +${fmtGapDiff(m, it.budShortfall)}` : 'Meeting 100% Budget')}
                    </div>
                  </div>

                  <div class="rounded-xl p-3 border ${it.pyTier === 'Critical' ? 'bg-rose-50/50 border-rose-200/80' : it.pyTier === 'Watchlist' ? 'bg-[#FDF9F3] border-amber-200/80' : 'bg-slate-50/70 border-slate-200/70'}">
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      <span>vs PY (${prevFy ? formatFYLabel(prevFy) : 'PY'})</span>
                      ${renderKpiYoyInline(it.act, it.py)}
                    </div>
                    <div class="text-xs font-bold text-slate-800">PY: ${formatKpiDashPlain(m.kind, it.py)} ${it.pyRatioPct != null ? `<span class="text-[10.5px] font-mono text-slate-500">(${it.pyRatioPct.toFixed(1)}%)</span>` : ''}</div>
                    <div class="text-[11px] mt-0.5 ${it.isPyLag ? 'text-slate-800 font-bold' : 'text-slate-500'}">
                      ${it.py == null ? 'No PY baseline available' : (it.pyShortfall > 0 ? `Gap to PY: +${fmtGapDiff(m, it.pyShortfall)}` : 'At or above PY')}
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-end gap-2 pt-1">
                  <button type="button" onclick="openFocusDirectiveForGap('${escSlideHtml(u.code)}','${escSlideHtml(m.label)}','${escSlideHtml(taskSummary)}')" class="text-[11px] font-bold bg-[#0F4C5C] hover:bg-[#0B3B48] text-white px-3 py-1.5 rounded-xl transition inline-flex items-center gap-1.5">
                    <i class="fa-solid fa-plus text-[10px]"></i> Create Focus Action
                  </button>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  };

  // If a specific KPI filter pill is selected in Single-Unit view, display that KPI directly
  const unitDisplayItems = selectedEval.focusedItem
    ? [selectedEval.focusedItem]
    : selectedEval.focusItems;
  const opFocusItems = unitDisplayItems.filter(it => it.metric.cat !== 'Financial');
  const finFocusItems = unitDisplayItems.filter(it => it.metric.cat === 'Financial');

  wrap.innerHTML = `
    <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
      <div class="flex items-center gap-3">
        <button type="button" onclick="setFocusAreaUnit('ALL')" class="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl transition">&larr; All Units</button>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-base font-black text-slate-900">${escSlideHtml(u.name)}</h3>
            <span class="${stCls} text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">${escSlideHtml(selectedEval.stLabel)}</span>
            <span class="${focusBadgeClsForStatus(budUnitSt)} text-[10px] font-bold px-2 py-0.5 rounded-lg">Bud: ${escSlideHtml(budUnitSt)}</span>
            <span class="${focusBadgeClsForStatus(pyUnitSt)} text-[10px] font-bold px-2 py-0.5 rounded-lg">PY: ${escSlideHtml(pyUnitSt)}</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5">${escSlideHtml(u.city)} &bull; Unit Head: ${escSlideHtml(u.head || 'N/A')} &bull; ${selectedEval.allFocusItems.length} KPI(s) &le; 90% threshold</p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" onclick="state.unitCode='${escSlideHtml(u.code)}'; switchTab('review')" class="text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 px-3 py-1.5 rounded-xl transition">Open 6-Slide Review &rarr;</button>
      </div>
    </div>

    ${unitDisplayItems.length > 0 ? `
      <div class="space-y-5">
        ${renderFocusCardsGroup('Operational & Outreach Focus Areas', 'bg-amber-500', opFocusItems)}
        ${renderFocusCardsGroup('Financial & Revenue Focus Areas', 'bg-teal-600', finFocusItems)}
      </div>
    ` : `
      <div class="rounded-2xl border border-emerald-200 bg-[#F4FAF6] p-6 text-center space-y-1.5">
        <div class="text-emerald-700 text-lg"><i class="fa-solid fa-circle-check"></i></div>
        <div class="text-sm font-black text-emerald-950">All evaluated KPIs for ${escSlideHtml(u.name)} are On Track (&gt;${getCriteriaRules().budgetOnTrackMin}%)</div>
        <p class="text-xs text-emerald-800/80">No parameters fall under Watchlist (${getCriteriaRules().budgetWatchlistMin}–${getCriteriaRules().budgetOnTrackMin}%) or Critical (&lt;${getCriteriaRules().budgetWatchlistMin}%) for ${focusBasisMode === 'BUDGET' ? 'vs Budget' : focusBasisMode === 'PY' ? 'vs PY' : 'vs Budget & PY'}.</p>
      </div>
    `}

    ${selectedEval.healthyItems.length > 0 ? `
      <div class="rounded-2xl border border-emerald-200/70 bg-[#F5FAF7] p-4 space-y-2">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">On Track Parameters (&gt;${getCriteriaRules().budgetOnTrackMin}% Benchmark) &mdash; ${selectedEval.healthyItems.length}</div>
        <div class="flex flex-wrap gap-2">
          ${selectedEval.healthyItems.map(it => {
            const tags = [];
            if (it.achPct != null) tags.push(`${it.achPct.toFixed(1)}% Bud`);
            if (it.pyRatioPct != null) tags.push(`${it.pyRatioPct.toFixed(1)}% PY`);
            return `<button type="button" onclick="setFocusAreaKpiFilter('${it.metric.key}')" class="inline-flex items-center gap-1.5 bg-white hover:bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-[11px] font-bold px-2.5 py-1 rounded-xl transition"><i class="fa-solid fa-check text-emerald-600 text-[10px]"></i>${escSlideHtml(it.metric.label)} <span class="text-emerald-700 font-mono text-[10px]">(${tags.join(' • ')})</span></button>`;
          }).join('')}
        </div>
      </div>
    ` : ''}

    ${selectedEval.pendingItems.length > 0 ? `
      <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Unbenchmarked / Pending Data (${selectedEval.pendingItems.length})</div>
        <div class="flex flex-wrap gap-1.5">
          ${selectedEval.pendingItems.map(it => `<span class="bg-white border border-slate-200 text-slate-600 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-lg">${escSlideHtml(it.metric.label)}</span>`).join('')}
        </div>
      </div>
    ` : ''}
  `;
}
