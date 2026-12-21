// ==================== 9. RENDER 6-SLIDE REVIEW ====================
let volChartInst = null, finChartInst = null;
let selectedVolMetric = 'ALL';
let selectedFinMetric = 'ALL';

function setVolMetricFocus(key) {
  selectedVolMetric = (selectedVolMetric === key && key !== 'ALL' && key !== 'BUDGET_VS_ACTUAL') ? 'ALL' : key;
  updateReviewVolSection();
}

function setFinMetricFocus(key) {
  selectedFinMetric = (selectedFinMetric === key && key !== 'ALL' && key !== 'BUDGET_VS_ACTUAL') ? 'ALL' : key;
  updateReviewFinSection();
}

function computeSeriesInsights(arr, fmtFn, yearIdx) {
  const maxIdx = Math.min(arr.length - 1, yearIdx != null ? yearIdx : (YEARS.length - 1));
  const start = arr[0] != null ? Number(arr[0]) : 0;
  const prev = (maxIdx > 0 && arr[maxIdx - 1] != null) ? Number(arr[maxIdx - 1]) : null;
  const endRaw = arr[maxIdx];
  if (endRaw == null) {
    return { fiveYrPct: 'Pending', cagr: '-', diffStr: 'Pending', endStr: '-' };
  }
  const end = Number(endRaw) || 0;
  const fiveYrPct = start > 0 ? (((end - start) / start) * 100).toFixed(1) + '%' : '0.0%';
  const cagr = (start > 0 && maxIdx > 0) ? ((Math.pow(end / start, 1 / maxIdx) - 1) * 100).toFixed(1) + '%' : '0.0%';
  const yoyDiff = prev != null ? (end - prev) : 0;
  const diffStr = prev != null ? ((yoyDiff >= 0 ? '+' : '') + fmtFn(yoyDiff)) : '-';
  return { fiveYrPct, cagr, diffStr, endStr: fmtFn(end) };
}

function yoyBadge(curr, prev) {
  if (curr == null || prev == null || !prev) return '<span class="text-slate-400">&mdash;</span>';
  const pct = ((Number(curr) - Number(prev)) / Math.abs(Number(prev)) * 100);
  const tier = computeYoyStatusTier(pct);
  const cls = tier === 'On Track' ? 'text-emerald-700 bg-emerald-50' : tier === 'Watchlist' ? 'text-amber-700 bg-amber-50' : 'text-rose-700 bg-rose-50';
  return `<span class="${cls} px-1.5 py-0.5 rounded font-extrabold text-[11px]">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
}

let selectedReviewKpi = null;
let selectedKpiUhKey = null;
let revDrill5YrChartInst = null;
let revDrillMomChartInst = null;
let uhDrill5YrChartInst = null;
let uhDrillMomChartInst = null;

function isUnitHeadRoleUser(user) {
  return !!(user && user.role === 'unit_head');
}

function selectReviewKpiDetail(kpiKey) {
  selectedReviewKpi = (!kpiKey || selectedReviewKpi === kpiKey) ? null : kpiKey;
  const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
  const r = getReport(u.code, state.month);
  const ctx = getActiveYearContext();
  renderReviewKpiCardsAndPanel(u, r, ctx);
  if (selectedReviewKpi) {
    const panel = document.getElementById('rev-kpi-analytics-panel');
    if (panel && typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function selectKpiUhDetail(kpiKey) {
  selectedKpiUhKey = (!kpiKey || selectedKpiUhKey === kpiKey) ? null : kpiKey;
  renderKpiDashboard();
  if (selectedKpiUhKey) {
    const panel = document.getElementById('kpi-uh-analytics-panel');
    if (panel && typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function destroyReviewDrillCharts() {
  if (revDrill5YrChartInst) { try { revDrill5YrChartInst.destroy(); } catch (e) {} revDrill5YrChartInst = null; }
  if (revDrillMomChartInst) { try { revDrillMomChartInst.destroy(); } catch (e) {} revDrillMomChartInst = null; }
}

function destroyUhDrillCharts() {
  if (uhDrill5YrChartInst) { try { uhDrill5YrChartInst.destroy(); } catch (e) {} uhDrill5YrChartInst = null; }
  if (uhDrillMomChartInst) { try { uhDrillMomChartInst.destroy(); } catch (e) {} uhDrillMomChartInst = null; }
}

function openKpiFromReview(kpiKey) {
  selectedKpiDashboardMetric = kpiKey;
  if (state.currentUser && isMultiOrAllUnitUser(state.currentUser)) {
    state.kpiUnitScope = state.unitCode;
  }
  switchTab('kpi');
}

function renderReviewKpiCardsAndPanel(u, r, ctx) {
  const cardsEl = document.getElementById('rev-kpi-cards');
  const panelEl = document.getElementById('rev-kpi-analytics-panel');
  if (!cardsEl || !u || !r) return;
  if (isUnitHeadRoleUser(state.currentUser) || !isMultiOrAllUnitUser(state.currentUser)) {
    cardsEl.classList.add('hidden');
    cardsEl.innerHTML = '';
    if (panelEl) {
      panelEl._revSig = '';
      destroyReviewDrillCharts();
      panelEl.classList.add('hidden');
      panelEl.innerHTML = '';
    }
    return;
  }
  cardsEl.classList.remove('hidden');
  renderUnitKpiCardsBlock(u, r, ctx, {
    cardsEl,
    panelEl,
    activeKey: selectedReviewKpi,
    clickFnName: 'selectReviewKpiDetail',
    chart5Id: 'revDrill5YrChart',
    chartMomId: 'revDrillMomChart',
    isUhTab: false
  });
}

function renderUnitHeadAllKpiCardsSection(u, ctx) {
  const cardsEl = document.getElementById('kpi-uh-cards');
  const panelEl = document.getElementById('kpi-uh-analytics-panel');
  if (!cardsEl) return;
  const allowUhCards = !!(isUnitHeadRoleUser(state.currentUser) || !isMultiOrAllUnitUser(state.currentUser));
  if (!allowUhCards || !u) {
    cardsEl.classList.add('hidden');
    cardsEl.innerHTML = '';
    if (panelEl) {
      panelEl._revSig = '';
      destroyUhDrillCharts();
      panelEl.classList.add('hidden');
      panelEl.innerHTML = '';
    }
    return;
  }
  const r = getReport(u.code, state.month);
  cardsEl.classList.remove('hidden');
  renderUnitKpiCardsBlock(u, r, ctx, {
    cardsEl,
    panelEl,
    activeKey: selectedKpiUhKey,
    clickFnName: 'selectKpiUhDetail',
    chart5Id: 'kpiUhDrill5YrChart',
    chartMomId: 'kpiUhDrillMomChart',
    isUhTab: true
  });
}

function renderUnitKpiCardsBlock(u, r, ctx, opts) {
  const yi = ctx.yearIdx;
  const bVol = r.budget?.vol || {}, bFin = r.budget?.fin || {};
  const valOrNull = (arr) => (arr && arr[yi] != null && !isNaN(Number(arr[yi]))) ? Number(arr[yi]) : null;
  const op = valOrNull(r.vol?.op), newOp = valOrNull(r.vol?.newOp), ip = valOrNull(r.vol?.ip), gov = valOrNull(r.vol?.gov), camps = valOrNull(r.vol?.camps);
  const opRev = valOrNull(r.fin?.opRev), ipRev = valOrNull(r.fin?.ipRev), pharm = valOrNull(r.fin?.pharm), opt = valOrNull(r.fin?.opt), dbcs = valOrNull(r.fin?.dbcs);
  const budOp = valOrNull(bVol.op), budNew = valOrNull(bVol.newOp), budIp = valOrNull(bVol.ip), budGov = valOrNull(bVol.gov);
  const budOpRev = valOrNull(bFin.opRev), budIpRev = valOrNull(bFin.ipRev), budPharm = valOrNull(bFin.pharm), budOpt = valOrNull(bFin.opt), budDbcs = valOrNull(bFin.dbcs);

  opts.cardsEl.innerHTML = build9KpiCardsHtml({
    op: op || 0, newOp: newOp || 0, ip: ip || 0, gov: gov || 0, camps: camps || 0,
    opRev: opRev || 0, ipRev: ipRev || 0, pharm: pharm || 0, opt: opt || 0, dbcs: dbcs || 0,
    budOp: budOp || 0, budNew: budNew || 0, budIp: budIp || 0, budGov: budGov || 0,
    budOpRev: budOpRev || 0, budIpRev: budIpRev || 0, budPharm: budPharm || 0, budOpt: budOpt || 0, budDbcs: budDbcs || 0,
    hasBudOp: budOp !== null, hasBudNew: budNew !== null, hasBudIp: budIp !== null, hasBudGov: budGov !== null,
    hasBudOpRev: budOpRev !== null, hasBudIpRev: budIpRev !== null, hasBudPharm: budPharm !== null, hasBudOpt: budOpt !== null, hasBudDbcs: budDbcs !== null
  }, opts.activeKey, opts.clickFnName, u.name);

  renderReviewKpiAnalyticsPanel(u, ctx, opts);
}

function renderReviewKpiAnalyticsPanel(u, ctx, opts) {
  const cfg = opts || {
    panelEl: document.getElementById('rev-kpi-analytics-panel'),
    activeKey: selectedReviewKpi,
    clickFnName: 'selectReviewKpiDetail',
    chart5Id: 'revDrill5YrChart',
    chartMomId: 'revDrillMomChart',
    isUhTab: false
  };
  const panel = cfg.panelEl || document.getElementById('rev-kpi-analytics-panel');
  if (!panel) return;
  const destroyFn = cfg.isUhTab ? destroyUhDrillCharts : destroyReviewDrillCharts;
  const hasInst = () => cfg.isUhTab ? (uhDrill5YrChartInst && uhDrillMomChartInst) : (revDrill5YrChartInst && revDrillMomChartInst);
  if (!cfg.activeKey) {
    panel._revSig = '';
    destroyFn();
    panel.classList.add('hidden');
    panel.innerHTML = '';
    return;
  }

  const metric = KPI_DASHBOARD_METRICS.find(m => m.key === cfg.activeKey) || KPI_DASHBOARD_METRICS[0];
  const yi = ctx.yearIdx;
  const prevYi = yi > 0 ? yi - 1 : -1;
  const activeFy = ctx.activeFy;
  const prevFy = prevYi >= 0 ? YEARS[prevYi] : null;
  const visYears = ctx.visibleYears;
  const rep = getReport(u.code, state.month);

  const unitYrActuals = visYears.map((_, yIdx) => getKpiRawMetricFromReport(rep, metric.key, yIdx, false));
  const unitYrBudgets = visYears.map((_, yIdx) => getKpiRawMetricFromReport(rep, metric.key, yIdx, true));
  const unitCurActual = unitYrActuals[yi];
  const unitPyActual = prevYi >= 0 ? unitYrActuals[prevYi] : null;
  const unitCurBudget = unitYrBudgets[yi];
  const showGraphsCheck = canUserViewGraphs(state.currentUser);
  const revSig = JSON.stringify({
    unit: u.code,
    month: state.month,
    fy: activeFy,
    key: metric.key,
    scale: getMoneyUnitBadgeLabel(),
    showGraphs: showGraphsCheck,
    yrs: unitYrActuals,
    buds: unitYrBudgets
  });
  if (!panel.classList.contains('hidden') && panel._revSig === revSig && (!showGraphsCheck || hasInst())) {
    return;
  }
  panel._revSig = revSig;
  const unitAchPct = computePercentAchievedVal(unitCurActual, unitCurBudget);
  const unitAchTier = computeRatioStatusTier(unitAchPct);
  const unitAchBadge = renderPctAchievedBadge(unitCurActual, unitCurBudget, true);

  const firstIdx = unitYrActuals.findIndex(v => v !== null && Number(v) > 0);
  const firstVal = firstIdx >= 0 ? unitYrActuals[firstIdx] : null;
  const spanYrs = firstIdx >= 0 ? (yi - firstIdx) : 0;
  const multiYrGrowth = (unitCurActual !== null && firstVal !== null && firstVal > 0 && spanYrs > 0)
    ? ((Number(unitCurActual) - Number(firstVal)) / Number(firstVal)) * 100
    : null;
  const cagrPct = (multiYrGrowth !== null && spanYrs > 0 && unitCurActual > 0 && firstVal > 0)
    ? (Math.pow(Number(unitCurActual) / Number(firstVal), 1 / spanYrs) - 1) * 100
    : null;

  const rollup = parsePeriodRollup(state.month);
  const fyAllMonths = getMonthsForFY(activeFy);
  const fyMonthValues = fyAllMonths.map(x => x.value);
  const selMonIdx = fyMonthValues.indexOf(state.month);
  const seriesMonthKeys = rollup
    ? rollup.monthKeys
    : (selMonIdx >= 0 ? fyMonthValues.slice(0, selMonIdx + 1) : fyMonthValues);
  const momLabels = seriesMonthKeys.map(mk => String(mk).split(/\s+/)[0]);
  const momActuals = seriesMonthKeys.map(mk => getKpiRawMetricFromReport(getSingleMonthReport(u.code, mk), metric.key, yi, false));
  const momBudgets = seriesMonthKeys.map(mk => getKpiRawMetricFromReport(getSingleMonthReport(u.code, mk), metric.key, yi, true));
  const momPy = prevYi >= 0 ? seriesMonthKeys.map(mk => getKpiRawMetricFromReport(getSingleMonthReport(u.code, mk), metric.key, prevYi, false)) : seriesMonthKeys.map(() => null);

  const inPeriodSet = new Set(seriesMonthKeys);
  const monthRowsData = fyMonthValues.map(mk => {
    const mRep = getSingleMonthReport(u.code, mk);
    const yrVals = visYears.map((_, yIdx) => getKpiRawMetricFromReport(mRep, metric.key, yIdx, false));
    const actVal = yrVals[yi];
    const pyVal = prevYi >= 0 ? yrVals[prevYi] : null;
    const budVal = getKpiRawMetricFromReport(mRep, metric.key, yi, true);
    const achPct = computePercentAchievedVal(actVal, budVal);
    const monSt = (actVal !== null && budVal > 0) ? computeRatioStatusTier(achPct) : (actVal !== null ? 'On Track' : 'Pending');
    return {
      monthKey: mk,
      shortName: String(mk).split(/\s+/)[0],
      isInPeriod: inPeriodSet.has(mk),
      yrVals,
      actVal,
      pyVal,
      budVal,
      achPct,
      monSt
    };
  });

  const footerYrTotals = visYears.map((_, yIdx) => sumUnitsMetricExact([u], state.month, metric.key, yIdx, false, false));
  const footerBudTotal = sumUnitsMetricExact([u], state.month, metric.key, yi, true, false);
  const footerActTotal = footerYrTotals[yi];
  const footerPyTotal = prevYi >= 0 ? footerYrTotals[prevYi] : null;

  const fmtCell = val => (val === null || val === undefined)
    ? '<span class="text-slate-300">&mdash;</span>'
    : formatKpiDashVal(metric.kind, val);
  const achTierCls = unitAchTier === 'On Track' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : unitAchTier === 'Watchlist' ? 'bg-amber-50 text-amber-700 border-amber-200'
    : unitAchTier === 'Critical' ? 'bg-rose-50 text-rose-700 border-rose-200'
    : 'bg-slate-50 text-slate-600 border-slate-200';
  const showGraphs = canUserViewGraphs(state.currentUser);
  const canOpenKpiTab = !cfg.isUhTab && canUserAccessTab(state.currentUser, 'kpi');

  const chartsHtml = showGraphs
    ? `<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">All-Years Unit Trend (${escSlideHtml(visYears[0])} &ndash; ${escSlideHtml(activeFy)})</h4>
              <p class="text-[11px] text-slate-500">${escSlideHtml(u.name)} same-period comparison across rolling FYs: Budget vs Actual</p>
            </div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
          </div>
          <div class="h-60 relative"><canvas id="${cfg.chart5Id}"></canvas></div>
        </div>
        <div class="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Month-on-Month (${escSlideHtml(activeFy)}): PY vs Budget vs Actual</h4>
              <p class="text-[11px] text-slate-500">${seriesMonthKeys.length} month${seriesMonthKeys.length === 1 ? '' : 's'} in selected Period filter</p>
            </div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">${seriesMonthKeys.length} mo</span>
          </div>
          <div class="h-60 relative"><canvas id="${cfg.chartMomId}"></canvas></div>
        </div>
      </div>`
    : '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-500"><i class="fa-solid fa-eye-slash mr-1.5 text-slate-400"></i>Visual charts are disabled for your user profile (month-by-month table active below).</div>';

  panel.classList.remove('hidden');
  panel.innerHTML = `
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-50 text-[#0F4C5C] border border-teal-200">Unit KPI All-Year Analytics</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-200">${escSlideHtml(u.name)}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${escSlideHtml(formatPeriodDisplayLabel(state.month))}</span>
        </div>
        <h3 class="text-base sm:text-lg font-extrabold text-slate-900 mt-1">${escSlideHtml(metric.fullLabel)} &mdash; ${escSlideHtml(u.city)} (${escSlideHtml(visYears[0])} to ${escSlideHtml(activeFy)})</h3>
        <p class="text-[11px] text-slate-500">Same-period performance across ${visYears.length} financial years, Month-on-Month trend &amp; 12-month history &bull; Scale: ${escSlideHtml(getMoneyUnitBadgeLabel())}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        ${canOpenKpiTab ? `<button type="button" onclick="openKpiFromReview('${metric.key}')" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white hover:bg-[#0b3a46] transition"><i class="fa-solid fa-chart-line mr-1"></i> Full MoM Trend Page</button>` : ''}
        <button type="button" onclick="${cfg.clickFnName}(null)" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
          <i class="fa-solid fa-xmark mr-1"></i> Close
        </button>
      </div>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
      <div class="bg-orange-50/50 border border-orange-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-orange-800">${escSlideHtml(activeFy)} Budget</div>
        <div class="text-base font-black text-slate-900 tabular-nums mt-0.5">${fmtCell(unitCurBudget)}</div>
        <div class="text-[10px] text-slate-500 mt-0.5">Target for ${escSlideHtml(formatPeriodDisplayLabel(state.month))}</div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${escSlideHtml(activeFy)} Actual</div>
        <div class="text-base font-black text-slate-900 tabular-nums mt-0.5">${fmtCell(unitCurActual)}</div>
        <div class="text-[10px] text-slate-500 mt-0.5">${escSlideHtml(u.code)} &bull; ${escSlideHtml(formatPeriodDisplayLabel(state.month))}</div>
      </div>
      <div class="border rounded-xl p-3 ${achTierCls}">
        <div class="text-[10px] font-bold uppercase">% Achieved vs Bud</div>
        <div class="mt-1">${unitAchBadge}</div>
        <div class="text-[10px] mt-1 font-semibold">${unitAchTier || 'Awaiting Budget'}</div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${prevFy ? `${escSlideHtml(prevFy)} PY` : 'Prior Year'}</div>
        <div class="text-base font-black text-slate-800 tabular-nums mt-0.5">${fmtCell(unitPyActual)}</div>
        <div class="mt-0.5">${renderKpiYoyInline(unitCurActual, unitPyActual)} <span class="text-[10px] text-slate-500 ml-1">YoY</span></div>
      </div>
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="text-[10px] font-bold uppercase text-slate-500">${firstIdx >= 0 ? `${escSlideHtml(visYears[firstIdx])} &rarr; ${escSlideHtml(activeFy)}` : 'Multi-Year Growth'}</div>
        <div class="text-base font-black ${getYoyTierTextClass(multiYrGrowth)} tabular-nums mt-0.5">
          ${multiYrGrowth === null ? '&mdash;' : `${multiYrGrowth >= 0 ? '+' : ''}${multiYrGrowth.toFixed(1)}%`}
        </div>
        <div class="text-[10px] text-slate-500 mt-0.5">${cagrPct === null ? 'Cumulative growth' : `CAGR: ${cagrPct >= 0 ? '+' : ''}${cagrPct.toFixed(1)}% / yr`}</div>
      </div>
    </div>

    ${chartsHtml}

    <div class="border border-slate-200 rounded-xl overflow-hidden bg-white">
      <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span class="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Month-by-Month All-Years Breakdown &mdash; ${escSlideHtml(metric.fullLabel)} (${escSlideHtml(u.name)})</span>
        <span class="text-[11px] text-slate-500">Budget placed left of Actual &bull; Highlighted rows fall within selected Period filter</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left whitespace-nowrap">
          <thead class="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th class="px-3 py-2.5 sticky left-0 bg-slate-50 z-10">Month</th>
              ${visYears.slice(0, -1).map(y => `<th class="px-3 py-2.5 text-right">${escSlideHtml(formatFYLabel(y))}</th>`).join('')}
              <th class="px-3 py-2.5 text-right text-orange-800 bg-orange-50/60">${escSlideHtml(formatFYLabel(activeFy))} Budget</th>
              <th class="px-3 py-2.5 text-right text-[#0F4C5C] bg-teal-50/70">${escSlideHtml(formatFYLabel(activeFy))} Actual</th>
              <th class="px-3 py-2.5 text-center">% Ach.</th>
              <th class="px-3 py-2.5 text-right">YoY %</th>
              <th class="px-3 py-2.5 text-center">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${monthRowsData.map(row => {
              const stCls = row.monSt === 'On Track' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : row.monSt === 'Watchlist' ? 'bg-amber-50 text-amber-700 border-amber-200'
                : row.monSt === 'Pending' ? 'bg-slate-100 text-slate-600 border-slate-200'
                : 'bg-rose-50 text-rose-700 border-rose-200';
              return `
              <tr class="${row.isInPeriod ? 'bg-teal-50/20' : 'opacity-80'} hover:bg-teal-50/40 transition">
                <td class="px-3 py-2 sticky left-0 bg-white z-10 border-r border-slate-100 font-bold text-slate-900">
                  <span>${escSlideHtml(row.shortName)}</span>
                  ${row.isInPeriod ? '<span class="ml-1.5 text-[9px] font-black text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded">IN PERIOD</span>' : ''}
                </td>
                ${row.yrVals.slice(0, -1).map(v => `<td class="px-3 py-2 text-right tabular-nums text-slate-600">${fmtCell(v)}</td>`).join('')}
                <td class="px-3 py-2 text-right tabular-nums font-semibold text-orange-800 bg-orange-50/30">${fmtCell(row.budVal)}</td>
                <td class="px-3 py-2 text-right tabular-nums font-black text-slate-900 bg-teal-50/30">${fmtCell(row.actVal)}</td>
                <td class="px-3 py-2 text-center">${row.achPct !== null ? renderPctAchievedBadge(row.actVal, row.budVal, true) : '<span class="text-slate-300">&mdash;</span>'}</td>
                <td class="px-3 py-2 text-right tabular-nums">${renderKpiYoyInline(row.actVal, row.pyVal)}</td>
                <td class="px-3 py-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${stCls}">${escSlideHtml(row.monSt)}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
          <tfoot class="bg-slate-900 text-white font-bold">
            <tr>
              <td class="px-3 py-2.5 sticky left-0 bg-slate-900 z-10 text-[11px] uppercase tracking-wide">${escSlideHtml(formatPeriodDisplayLabel(state.month))} Total</td>
              ${footerYrTotals.slice(0, -1).map(v => `<td class="px-3 py-2.5 text-right tabular-nums text-slate-200">${v === null ? '&mdash;' : formatKpiDashPlain(metric.kind, v)}</td>`).join('')}
              <td class="px-3 py-2.5 text-right tabular-nums text-orange-300">${footerBudTotal === null ? '&mdash;' : formatKpiDashPlain(metric.kind, footerBudTotal)}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-teal-300 font-black">${footerActTotal === null ? '&mdash;' : formatKpiDashPlain(metric.kind, footerActTotal)}</td>
              <td class="px-3 py-2.5 text-center">${footerBudTotal && footerActTotal !== null ? renderPctAchievedBadge(footerActTotal, footerBudTotal, true) : '<span class="text-slate-400">&mdash;</span>'}</td>
              <td class="px-3 py-2.5 text-right tabular-nums">${renderKpiYoyInline(footerActTotal, footerPyTotal)}</td>
              <td class="px-3 py-2.5 text-center text-[10px] text-slate-300">${escSlideHtml(u.code)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  `;

  destroyFn();
  if (showGraphs) {
    const inst5 = createNetworkDrillChart(
      cfg.chart5Id,
      visYears.map(fy => formatFYLabel(fy)),
      [
        { label: `Budget (${u.code})`, data: unitYrBudgets, backgroundColor: '#F58220', borderRadius: 6, barPercentage: 0.65 },
        { label: `Actual (${u.code})`, data: unitYrActuals, backgroundColor: visYears.map((_, yIdx) => yIdx === yi ? '#0F4C5C' : '#64748B'), borderRadius: 6, barPercentage: 0.65 }
      ],
      metric.kind
    );
    const instMom = createNetworkDrillChart(
      cfg.chartMomId,
      momLabels,
      [
        ...(prevFy ? [{ type: 'line', label: `PY (${formatFYLabel(prevFy)})`, data: momPy, borderColor: '#94A3B8', backgroundColor: 'rgba(148,163,184,0.12)', borderWidth: 2, tension: 0.3, pointRadius: 2.5, fill: false }] : []),
        { type: 'bar', label: `Budget (${formatFYLabel(activeFy)})`, data: momBudgets, backgroundColor: 'rgba(245,130,32,0.85)', borderColor: '#D97706', borderRadius: 5, barPercentage: 0.72 },
        { type: 'bar', label: `Actual (${formatFYLabel(activeFy)})`, data: momActuals, backgroundColor: 'rgba(15,76,92,0.88)', borderColor: '#0F4C5C', borderRadius: 5, barPercentage: 0.72 }
      ],
      metric.kind
    );
    if (cfg.isUhTab) {
      uhDrill5YrChartInst = inst5;
      uhDrillMomChartInst = instMom;
    } else {
      revDrill5YrChartInst = inst5;
      revDrillMomChartInst = instMom;
    }
  }
}

function renderReview() {
  const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
  const r = getReport(u.code, state.month);
  const ctx = getActiveYearContext();
  const yi = ctx.yearIdx;
  const visYears = ctx.visibleYears;

  document.getElementById('rev-unit-title').textContent = u.name;
  document.getElementById('rev-unit-sub').textContent = `${u.city} • Unit Head: ${u.head} • Period: ${state.month} (${ctx.activeFy})`;
  const sb = document.getElementById('rev-status-badge');
  const revStatus = computeStatusAtFyIdx(r, yi, 'BOTH');
  sb.textContent = revStatus;
  sb.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ' + (revStatus === 'On Track' ? 'badge-on' : revStatus === 'Watchlist' ? 'badge-risk' : revStatus === 'Pending' ? 'bg-slate-200 text-slate-700' : 'badge-crit');
  document.getElementById('rev-submit-badge').textContent = (r.submitted || r.vol.op[yi] != null) ? 'Submitted: ' + r.submittedDate : 'Pending Entry';

  const flagBtn = document.getElementById('btn-flag-data');
  if (flagBtn) flagBtn.classList.toggle('hidden', !canUserFlagData(state.currentUser));
  if (typeof renderReviewFlagsBanner === 'function') renderReviewFlagsBanner(u.code, state.month);
  if (typeof renderReviewKpiCardsAndPanel === 'function') renderReviewKpiCardsAndPanel(u, r, ctx);

  // Slide 1: Connected Rolling Action Plan Closure Review
  const s1TargetMonth = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const prevActList = getEffectivePrevActions(u.code, state.month);
  const s1Pill = document.getElementById('s1-accountability-pill');
  if (s1Pill) {
    const openCnt = prevActList.filter(a => a.status !== 'Closed').length;
    const overdue2Cnt = prevActList.filter(a => a.isOverdue2Plus).length;
    if (prevActList.length === 0) {
      s1Pill.textContent = 'Accountability Gate';
      s1Pill.className = 'text-[11px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-3 py-1 rounded-full';
    } else if (overdue2Cnt > 0) {
      s1Pill.textContent = `${openCnt} Open • ${overdue2Cnt} Pending >2 Mos`;
      s1Pill.className = 'text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full';
    } else if (openCnt > 0) {
      s1Pill.textContent = `${openCnt} Open / ${prevActList.length} Total`;
      s1Pill.className = 'text-[11px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full';
    } else {
      s1Pill.textContent = `All ${prevActList.length} Closed`;
      s1Pill.className = 'text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full';
    }
  }
  const canTrackS1 = canUserTrackActionPlan(state.currentUser, u.code);
  const canCloseS1 = canUserCloseActionPlan(state.currentUser);
  document.getElementById('s1-prev-actions').innerHTML = prevActList.length > 0
    ? prevActList.map((a, idx) => {
        const stNorm = normalizeUnifiedActionStatus(a.status);
        const stCls = stNorm === 'Closed' ? 'badge-on' : stNorm === 'Submitted for Review' ? 'bg-purple-100 text-purple-800 border border-purple-200' : stNorm === 'In Progress' ? 'badge-risk' : 'bg-slate-100 text-slate-600 border border-slate-200';
        const stLabel = stNorm + (stNorm === 'In Progress' && a.isDelayed ? ' (Delayed)' : '');
        const pendingSubHtml = formatLowTonePendingSubHTML({ ...a, status: stNorm });
        const safeIdAttr = escSlideHtml(String(a.id || '')).replace(/'/g, '&#39;');
        const safeUnitAttr = escSlideHtml(u.code).replace(/'/g, '&#39;');
        const safeMonthAttr = escSlideHtml(s1TargetMonth).replace(/'/g, '&#39;');
        const statusCell = canTrackS1
          ? `<div class="flex items-center gap-1.5">
              <select id="s1-st-${idx}" onchange="onSlide1PrevStatusChange('${safeUnitAttr}','${safeMonthAttr}',${idx},'${safeIdAttr}')" class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800">
                ${buildActionStatusOptionsHTML(stNorm, canCloseS1)}
              </select>
              <span id="s1-chk-wrap-${idx}" class="inline-flex items-center">${buildActionReviewCheckHTML(stNorm, canCloseS1, `quickVerifyCloseSlide1Row('${safeUnitAttr}','${safeMonthAttr}',${idx},'${safeIdAttr}')`, 'w-4 h-4')}</span>
            </div>`
          : `<div class="inline-flex items-center gap-1.5">
              <span class="${stCls} text-[10px] font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap">${escSlideHtml(stLabel)}</span>
              ${buildActionReviewCheckHTML(stNorm, false, '', 'w-4 h-4')}
            </div>`;
        const remarksCell = canTrackS1
          ? `<div class="flex items-center gap-1.5">
              <input id="s1-rm-${idx}" type="text" value="${escSlideHtml(a.remarks || '')}" placeholder="Enter status / delay remarks..." class="flex-1 min-w-[140px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] text-slate-700">
              <button type="button" onclick="saveSlide1ActionRow('${safeUnitAttr}','${safeMonthAttr}',${idx},'${safeIdAttr}')" class="bg-[#0F4C5C] hover:bg-[#0B3B48] text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition shrink-0">Save</button>
            </div>`
          : `<span class="text-slate-600">${escSlideHtml(a.remarks || '') || '&mdash;'}</span>`;
        return `<tr>
          <td class="p-3 font-bold text-slate-400 align-top">${idx + 1}</td>
          <td class="p-3 align-top">
            <div class="font-bold text-slate-800 leading-snug">${escSlideHtml(a.item)}</div>
            ${pendingSubHtml}
          </td>
          <td class="p-3 text-slate-600 align-top">${escSlideHtml(a.owner)}</td>
          <td class="p-3 text-slate-600 whitespace-nowrap align-top">${escSlideHtml(a.due)}</td>
          <td class="p-3 align-top">${statusCell}</td>
          <td class="p-3 align-top">${remarksCell}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="6" class="p-4 text-center text-slate-400 text-xs">No prior-month or carried-over action plans pending for this period.</td></tr>';

  const s2Head = document.getElementById('s2-heading');
  if (s2Head) s2Head.textContent = `Volume KPIs \u2014 Same-Period Trend (${visYears[0]} to ${ctx.activeFy})`;
  const s3Head = document.getElementById('s3-heading');
  if (s3Head) s3Head.textContent = `Financial & Realisation Performance (${visYears[0]} to ${ctx.activeFy})`;

  function getSplineOpts(showLegend) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 280 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: !!showLegend,
          position: 'bottom',
          labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'circle', font: { size: 10, weight: '600' } }
        }
      },
      scales: {
        x: { grid: { color: '#F1F5F9' }, ticks: { color: '#64748B', font: { size: 10, weight: '600' } } },
        y: { beginAtZero: false, grid: { color: '#F1F5F9' }, ticks: { color: '#64748B', font: { size: 10, weight: '600' } } }
      }
    };
  }

  /**
   * Build grouped bar Chart.js datasets, options, and insight metadata
   * comparing Current FY Budget vs Actual across KPI items.
   */
  function buildReviewBudgetActualChart(items, fyLabel, fmtRawFn) {
    const labels = items.map(it => it.short);
    const budPlot = items.map(it => it.budPlot);
    const actPlot = items.map(it => it.actPlot);
    const budgetedItems = items.filter(it => it.budRaw != null && Number(it.budRaw) > 0);
    const totalBudRaw = budgetedItems.reduce((s, it) => s + Number(it.budRaw || 0), 0);
    const totalActForBudgeted = budgetedItems.reduce((s, it) => s + Number(it.actRaw || 0), 0);

    const datasets = [
      {
        label: `Budget (${fyLabel})`,
        data: budPlot,
        backgroundColor: 'rgba(245, 130, 32, 0.86)',
        borderColor: '#D97706',
        borderWidth: 1.5,
        borderRadius: 6,
        barPercentage: 0.78,
        categoryPercentage: 0.72
      },
      {
        label: `Actual (${fyLabel})`,
        data: actPlot,
        backgroundColor: 'rgba(13, 148, 136, 0.88)',
        borderColor: '#0F766E',
        borderWidth: 1.5,
        borderRadius: 6,
        barPercentage: 0.78,
        categoryPercentage: 0.72
      }
    ];

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 280 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'rectRounded', font: { size: 10, weight: '600' } }
        },
        tooltip: {
          callbacks: {
            label(ctxTooltip) {
              const item = items[ctxTooltip.dataIndex];
              if (!item) return `${ctxTooltip.dataset.label}: —`;
              const rawVal = ctxTooltip.datasetIndex === 0 ? item.budRaw : item.actRaw;
              const formatted = rawVal != null ? fmtRawFn(item, rawVal) : 'Not Entered';
              return `${ctxTooltip.dataset.label}: ${formatted}`;
            },
            afterBody(tooltipItems) {
              if (!tooltipItems || !tooltipItems.length) return '';
              const item = items[tooltipItems[0].dataIndex];
              if (!item) return '';
              const pct = computePercentAchievedVal(item.actRaw, item.budRaw);
              return pct != null ? `% Achieved: ${pct.toFixed(1)}%` : '% Achieved: Pending Budget';
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#475569', font: { size: 10, weight: '700' } } },
        y: { beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { color: '#64748B', font: { size: 10, weight: '600' } } }
      }
    };

    return { labels, datasets, options, budgetedItems, totalBudRaw, totalActForBudgeted };
  }

  /** Create, recreate on chart type change, or update a Review Chart.js instance only if data changed. */
  function renderReviewChart(prevInst, canvasEl, chartType, labels, datasets, chartOpts) {
    const revSig = JSON.stringify({
      type: chartType,
      labels,
      series: (datasets || []).map(d => ({ l: d.label, d: d.data, bg: d.backgroundColor, bc: d.borderColor }))
    });
    const canReuse = prevInst && prevInst.canvas === canvasEl && prevInst.config?.type === chartType;
    if (canReuse) {
      if (prevInst._sankaraSig === revSig) return prevInst;
      prevInst.data.labels = labels;
      prevInst.data.datasets = datasets;
      prevInst.options = chartOpts;
      prevInst._sankaraSig = revSig;
      prevInst.update();
      return prevInst;
    }
    if (prevInst) prevInst.destroy();
    const inst = new Chart(canvasEl, { type: chartType, data: { labels, datasets }, options: chartOpts });
    inst._sankaraSig = revSig;
    return inst;
  }

  window.updateReviewVolSection = function() {
    const uCur = state.units.find(x => x.code === state.unitCode) || state.units[0];
    const rCur = getReport(uCur.code, state.month);
    const volRows = [
      { key: 'op', short: 'Paying OP', label: 'Paying OP (OPD)', color: '#0D9488', fill: 'rgba(13,148,136,0.14)', arr: rCur.vol.op.slice(0, yi + 1), bud: rCur.budget?.vol?.op?.[yi] ?? null },
      { key: 'newOp', short: 'New OP', label: 'New OP', color: '#2563EB', fill: 'rgba(37,99,235,0.11)', arr: rCur.vol.newOp.slice(0, yi + 1), bud: rCur.budget?.vol?.newOp?.[yi] ?? null },
      { key: 'ip', short: 'Paying IP', label: 'Paying IP Surgeries', color: '#F58220', fill: 'rgba(245,130,32,0.13)', arr: rCur.vol.ip.slice(0, yi + 1), bud: rCur.budget?.vol?.ip?.[yi] ?? null },
      { key: 'gov', short: 'Non-Paying', label: 'Non-Paying Surgeries (GoV)', color: '#7C3AED', fill: 'rgba(124,58,237,0.12)', arr: rCur.vol.gov.slice(0, yi + 1), bud: rCur.budget?.vol?.gov?.[yi] ?? null },
      { key: 'camps', short: 'Camps', label: 'Camps', color: '#059669', fill: 'rgba(5,150,105,0.12)', arr: (rCur.vol.camps || YEARS.map(() => null)).slice(0, yi + 1), bud: rCur.budget?.vol?.camps?.[yi] ?? null },
      { key: 'campProd', short: 'Productivity', label: 'Camp Productivity (Surg/Camp)', isDec: false, isFormula: true, color: '#0B192C', fill: 'rgba(11,25,44,0.10)', arr: (rCur.vol.campProd || YEARS.map(() => null)).slice(0, yi + 1).map(v => v == null ? null : Math.round(Number(v))), bud: rCur.budget?.vol?.campProd?.[yi] ?? null }
    ];

    const vThead = document.getElementById('s2-vol-thead');
    if (vThead) {
      vThead.innerHTML = `<tr class="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider whitespace-nowrap">
        <th class="p-2.5">Volume KPI</th>
        ${visYears.slice(0, -1).map(y => `<th class="p-2.5 text-right">${y}</th>`).join('')}
        <th class="p-2.5 text-right bg-orange-50/70 text-amber-800 font-bold">Budget</th>
        <th class="p-2.5 text-right bg-orange-50 text-orange-700 font-extrabold">${visYears[visYears.length - 1]} (Act)</th>
        <th class="p-2.5 text-right">% Ach.</th>
        <th class="p-2.5 text-right">YoY %</th>
      </tr>`;
    }

    const volPillsEl = document.getElementById('vol-focus-pills');
    if (volPillsEl) {
      const pillItems = [
        { key: 'ALL', txt: 'All Metrics' },
        { key: 'BUDGET_VS_ACTUAL', txt: 'Budget vs Actual', color: '#F58220' },
        ...volRows.map(v => ({ key: v.key, txt: v.short, color: v.color }))
      ];
      volPillsEl.innerHTML = pillItems.map(p => {
        const act = selectedVolMetric === p.key;
        const dot = p.color ? `<span class="w-1.5 h-1.5 rounded-full inline-block mr-1" style="background:${p.color}"></span>` : '';
        return `<button type="button" onclick="setVolMetricFocus('${p.key}')" class="px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${act ? 'bg-sank-navy text-white border-sank-navy shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}">${dot}${p.txt}</button>`;
      }).join('');
    }

    const fmtVolCell = (row, v) => v == null ? '<span class="text-slate-400">&mdash;</span>' : Math.round(Number(v)).toLocaleString();
    document.getElementById('s2-vol-table').innerHTML = volRows.map(row => {
      const isSel = selectedVolMetric === row.key;
      const curVal = row.arr[row.arr.length - 1];
      const prevVal = row.arr.length > 1 ? row.arr[row.arr.length - 2] : null;
      const formulaBadge = row.isFormula
        ? ' <span class="text-[9px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded ml-1" title="Formula: Non-Paying Surgeries (GoV) ÷ Camps">Non-Paying &divide; Camps</span>'
        : '';
      return `<tr onclick="setVolMetricFocus('${row.key}')" title="Click to isolate ${row.label} trend graph" class="cursor-pointer transition ${isSel ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-300' : 'hover:bg-slate-50'}">
        <td class="p-2.5 font-extrabold text-slate-900 flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${row.color}"></span>
          <span>${row.label}${formulaBadge}</span>
        </td>
        ${row.arr.slice(0, -1).map(v => `<td class="p-2.5 text-right text-slate-600">${fmtVolCell(row, v)}</td>`).join('')}
        <td class="p-2.5 text-right bg-orange-50/40 text-amber-900 font-semibold">${fmtVolCell(row, row.bud)}</td>
        <td class="p-2.5 text-right bg-orange-50 font-black text-orange-700">${fmtVolCell(row, curVal)}</td>
        <td class="p-2.5 text-right">${renderPctAchievedBadge(curVal, row.bud)}</td>
        <td class="p-2.5 text-right">${yoyBadge(curVal, prevVal)}</td>
      </tr>`;
    }).join('');

    const volStrip = document.getElementById('vol-insight-strip');
    let nextDatasets, showLegend, chartType = 'line', chartLabels = visYears, chartOpts;
    const activeVol = volRows.find(v => v.key === selectedVolMetric);
    if (activeVol) {
      const fmtIns = activeVol.key === 'campProd' ? (v => Math.round(Number(v)).toLocaleString() + ' /camp') : (activeVol.isDec ? (v => Number(v).toFixed(1) + ' /camp') : (v => Math.round(v).toLocaleString()));
      const ins = computeSeriesInsights(activeVol.arr, fmtIns, activeVol.arr.length - 1);
      if (volStrip) volStrip.innerHTML = `<span class="font-extrabold" style="color:${activeVol.color}">${activeVol.label}</span><span>Growth: <strong class="text-slate-900">${ins.fiveYrPct}</strong> &bull; CAGR: <strong>${ins.cagr}</strong> &bull; YoY: <strong class="text-orange-700">${ins.diffStr}</strong></span>`;
      showLegend = false;
      nextDatasets = [{
        label: activeVol.label,
        data: activeVol.arr,
        borderColor: activeVol.color,
        backgroundColor: activeVol.fill,
        fill: true,
        spanGaps: false,
        tension: 0.42,
        cubicInterpolationMode: 'monotone',
        borderWidth: 2.8,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: activeVol.color,
        pointBorderWidth: 2.2
      }];
      chartOpts = getSplineOpts(showLegend);
    } else if (selectedVolMetric === 'BUDGET_VS_ACTUAL') {
      const compItems = volRows.map(v => {
        const actVal = v.arr[v.arr.length - 1];
        return {
          key: v.key,
          short: v.short,
          isDec: v.isDec,
          budRaw: v.bud,
          actRaw: actVal,
          budPlot: v.bud != null ? Number(v.bud) : null,
          actPlot: actVal != null ? Number(actVal) : null
        };
      });
      const cmp = buildReviewBudgetActualChart(
        compItems,
        ctx.activeFy,
        (item, rawV) => item.isDec ? Number(rawV).toFixed(1) : Math.round(Number(rawV)).toLocaleString()
      );
      if (volStrip) {
        const highlights = cmp.budgetedItems.slice(0, 3).map(it => {
          const pct = computePercentAchievedVal(it.actRaw, it.budRaw);
          return `${it.short}: <strong>${pct != null ? pct.toFixed(1) + '%' : '&mdash;'}</strong>`;
        }).join(' &bull; ');
        const msg = cmp.budgetedItems.length > 0
          ? `${cmp.budgetedItems.length}/${compItems.length} KPIs budgeted${highlights ? ' &bull; ' + highlights : ''}`
          : `No Budget entered for ${ctx.activeFy} &bull; Showing Actuals (enter/upload Budget to compare)`;
        volStrip.innerHTML = `<span class="font-extrabold text-amber-800">Budget vs Actual (${ctx.activeFy})</span><span class="text-slate-600">${msg}</span>`;
      }
      chartType = 'bar';
      chartLabels = cmp.labels;
      nextDatasets = cmp.datasets;
      chartOpts = cmp.options;
    } else {
      const lastOp = rCur.vol.op[yi], lastIp = rCur.vol.ip[yi];
      const lastProd = rCur.vol.campProd ? rCur.vol.campProd[yi] : null;
      const ipShare = (lastOp && lastIp != null) ? Math.round((lastIp / Math.max(1, lastOp)) * 100) + '%' : 'Pending';
      const prodTxt = lastProd != null ? `${Math.round(Number(lastProd)).toLocaleString()} surg/camp` : 'Pending';
      if (volStrip) volStrip.innerHTML = `<span class="font-extrabold text-slate-800">Volume Overview (${ctx.activeFy})</span><span>Paying OP &rarr; IP: <strong class="text-orange-700">${ipShare}</strong> &bull; Camp Prod: <strong class="text-teal-800">${prodTxt}</strong></span>`;
      showLegend = true;
      nextDatasets = volRows.filter(v => !['camps', 'campProd'].includes(v.key)).map(v => ({
        label: v.short,
        data: v.arr,
        borderColor: v.color,
        backgroundColor: v.fill,
        fill: true,
        tension: 0.42,
        cubicInterpolationMode: 'monotone',
        borderWidth: 2.3,
        pointRadius: 3.2,
        pointHoverRadius: 5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: v.color,
        pointBorderWidth: 2
      }));
      chartOpts = getSplineOpts(showLegend);
    }

    const showRevGraphs = canUserViewGraphs(state.currentUser);
    const volTableCol = document.getElementById('vol-table-col');
    const volChartCol = document.getElementById('vol-chart-col');
    if (volChartCol) volChartCol.classList.toggle('hidden', !showRevGraphs);
    if (volTableCol) volTableCol.className = (showRevGraphs ? 'lg:col-span-6' : 'lg:col-span-12') + ' overflow-x-auto';
    const volCanvas = document.getElementById('volChart');
    if (showRevGraphs) {
      volChartInst = renderReviewChart(volChartInst, volCanvas, chartType, chartLabels, nextDatasets, chartOpts);
    } else if (volChartInst) {
      try { volChartInst.destroy(); } catch (e) {}
      volChartInst = null;
    }
  };

  window.updateReviewFinSection = function() {
    const uCur = state.units.find(x => x.code === state.unitCode) || state.units[0];
    const rCur = getReport(uCur.code, state.month);
    const mBadge = getMoneyUnitBadgeLabel();
    const finRows = [
      { key: 'opRev', isMoney: true, short: 'OP Rev', label: `OP Revenue (${mBadge})`, color: '#F58220', fill: 'rgba(245,130,32,0.13)', rawLakhs: rCur.fin.opRev.slice(0, yi + 1), arr: rCur.fin.opRev.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)), bud: rCur.budget?.fin?.opRev?.[yi] ?? null },
      { key: 'opReal', isMoney: false, short: 'OP Real', label: 'OP Realisation (₹/Pt)', color: '#7C3AED', fill: 'rgba(124,58,237,0.12)', rawLakhs: rCur.fin.opReal.slice(0, yi + 1), arr: rCur.fin.opReal.slice(0, yi + 1), bud: rCur.budget?.fin?.opReal?.[yi] ?? null },
      { key: 'ipRev', isMoney: true, short: 'IP Rev', label: `IP Revenue (${mBadge})`, color: '#0D9488', fill: 'rgba(13,148,136,0.14)', rawLakhs: rCur.fin.ipRev.slice(0, yi + 1), arr: rCur.fin.ipRev.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)), bud: rCur.budget?.fin?.ipRev?.[yi] ?? null },
      { key: 'ipReal', isMoney: false, short: 'IP Real', label: 'IP Realisation (₹/Case)', color: '#0B192C', fill: 'rgba(11,25,44,0.11)', rawLakhs: rCur.fin.ipReal.slice(0, yi + 1), arr: rCur.fin.ipReal.slice(0, yi + 1), bud: rCur.budget?.fin?.ipReal?.[yi] ?? null },
      { key: 'pharm', isMoney: true, short: 'Pharmacy', label: `Pharmacy Contrib (${mBadge})`, color: '#059669', fill: 'rgba(5,150,105,0.12)', rawLakhs: rCur.fin.pharm.slice(0, yi + 1), arr: rCur.fin.pharm.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)), bud: rCur.budget?.fin?.pharm?.[yi] ?? null },
      { key: 'opt', isMoney: true, short: 'Optical', label: `Optical Contrib (${mBadge})`, color: '#2563EB', fill: 'rgba(37,99,235,0.12)', rawLakhs: rCur.fin.opt.slice(0, yi + 1), arr: rCur.fin.opt.slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)), bud: rCur.budget?.fin?.opt?.[yi] ?? null },
      { key: 'dbcs', isMoney: true, short: 'DBCS', label: `DBCS Collection (${mBadge})`, color: '#DB2777', fill: 'rgba(219,39,119,0.12)', rawLakhs: (rCur.fin.dbcs || YEARS.map(() => null)).slice(0, yi + 1), arr: (rCur.fin.dbcs || YEARS.map(() => null)).slice(0, yi + 1).map(v => convertLakhsToDisplayNumber(v)), bud: rCur.budget?.fin?.dbcs?.[yi] ?? null }
    ];

    const fThead = document.getElementById('s3-fin-thead');
    if (fThead) {
      fThead.innerHTML = `<tr class="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider whitespace-nowrap">
        <th class="p-2.5">Financial Metric</th>
        ${visYears.slice(0, -1).map(y => `<th class="p-2.5 text-right">${y}</th>`).join('')}
        <th class="p-2.5 text-right bg-orange-50/70 text-amber-800 font-bold">Budget</th>
        <th class="p-2.5 text-right bg-orange-50 text-orange-700 font-extrabold">${visYears[visYears.length - 1]} (Act)</th>
        <th class="p-2.5 text-right">% Ach.</th>
        <th class="p-2.5 text-right">YoY %</th>
      </tr>`;
    }

    const finPillsEl = document.getElementById('fin-focus-pills');
    if (finPillsEl) {
      const fPills = [
        { key: 'ALL', txt: `Revenues (${mBadge})` },
        { key: 'BUDGET_VS_ACTUAL', txt: 'Budget vs Actual', color: '#F58220' },
        ...finRows.map(f => ({ key: f.key, txt: f.short, color: f.color }))
      ];
      finPillsEl.innerHTML = fPills.map(p => {
        const act = selectedFinMetric === p.key;
        const dot = p.color ? `<span class="w-1.5 h-1.5 rounded-full inline-block mr-1" style="background:${p.color}"></span>` : '';
        return `<button type="button" onclick="setFinMetricFocus('${p.key}')" class="px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${act ? 'bg-sank-navy text-white border-sank-navy shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}">${dot}${p.txt}</button>`;
      }).join('');
    }

    const fmtFinCell = (row, rawV) => {
      if (rawV == null) return '<span class="text-slate-400">&mdash;</span>';
      return row.isMoney ? formatMoneyValue(rawV, true) : ('₹' + Math.round(Number(rawV)).toLocaleString('en-IN'));
    };
    document.getElementById('s3-fin-table').innerHTML = finRows.map(row => {
      const isSel = selectedFinMetric === row.key;
      const curVal = row.rawLakhs[row.rawLakhs.length - 1];
      const prevVal = row.rawLakhs.length > 1 ? row.rawLakhs[row.rawLakhs.length - 2] : null;
      return `<tr onclick="setFinMetricFocus('${row.key}')" title="Click to isolate ${row.label} trend graph" class="cursor-pointer transition ${isSel ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-300' : 'hover:bg-slate-50'}">
        <td class="p-2.5 font-extrabold text-slate-900 flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${row.color}"></span>
          <span>${row.label}</span>
        </td>
        ${row.rawLakhs.slice(0, -1).map(v => `<td class="p-2.5 text-right text-slate-600">${fmtFinCell(row, v)}</td>`).join('')}
        <td class="p-2.5 text-right bg-orange-50/40 text-amber-900 font-semibold">${fmtFinCell(row, row.bud)}</td>
        <td class="p-2.5 text-right bg-orange-50 font-black text-orange-700">${fmtFinCell(row, curVal)}</td>
        <td class="p-2.5 text-right">${renderPctAchievedBadge(curVal, row.bud)}</td>
        <td class="p-2.5 text-right">${yoyBadge(curVal, prevVal)}</td>
      </tr>`;
    }).join('');

    const finStrip = document.getElementById('fin-insight-strip');
    let nextDatasets, showLegend, chartType = 'line', chartLabels = visYears, chartOpts;
    const activeFin = finRows.find(f => f.key === selectedFinMetric);
    if (activeFin) {
      const ins = computeSeriesInsights(
        activeFin.rawLakhs,
        v => activeFin.isMoney ? formatMoneyValue(v, true) : ('₹' + Math.round(Number(v)).toLocaleString('en-IN')),
        activeFin.rawLakhs.length - 1
      );
      if (finStrip) finStrip.innerHTML = `<span class="font-extrabold" style="color:${activeFin.color}">${activeFin.label}</span><span>Growth: <strong class="text-slate-900">${ins.fiveYrPct}</strong> &bull; CAGR: <strong>${ins.cagr}</strong> &bull; YoY: <strong class="text-orange-700">${ins.diffStr}</strong></span>`;
      showLegend = false;
      nextDatasets = [{
        label: activeFin.label,
        data: activeFin.arr,
        borderColor: activeFin.color,
        backgroundColor: activeFin.fill,
        fill: true,
        tension: 0.42,
        cubicInterpolationMode: 'monotone',
        borderWidth: 2.8,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: activeFin.color,
        pointBorderWidth: 2.2
      }];
      chartOpts = getSplineOpts(showLegend);
    } else if (selectedFinMetric === 'BUDGET_VS_ACTUAL') {
      const revItems = finRows.filter(f => f.isMoney).map(f => {
        const actRaw = f.rawLakhs[f.rawLakhs.length - 1];
        return {
          key: f.key,
          short: f.short,
          isMoney: true,
          budRaw: f.bud,
          actRaw,
          budPlot: f.bud != null ? convertLakhsToDisplayNumber(f.bud) : null,
          actPlot: actRaw != null ? convertLakhsToDisplayNumber(actRaw) : null
        };
      });
      const cmp = buildReviewBudgetActualChart(
        revItems,
        ctx.activeFy,
        (item, rawV) => formatMoneyValue(rawV, true)
      );
      if (finStrip) {
        const totPct = cmp.totalBudRaw > 0 ? computePercentAchievedVal(cmp.totalActForBudgeted, cmp.totalBudRaw) : null;
        const realParts = finRows.filter(f => !f.isMoney).map(f => {
          const actR = f.rawLakhs[f.rawLakhs.length - 1];
          const p = computePercentAchievedVal(actR, f.bud);
          return p != null ? `${f.short}: <strong>${p.toFixed(1)}%</strong>` : null;
        }).filter(Boolean);
        let summaryTxt;
        if (cmp.budgetedItems.length > 0) {
          summaryTxt = `Budget: <strong class="text-amber-800">${formatMoneyValue(cmp.totalBudRaw, true)}</strong> &bull; Actual: <strong class="text-teal-800">${formatMoneyValue(cmp.totalActForBudgeted, true)}</strong> &bull; % Ach.: <strong class="text-slate-900">${totPct != null ? totPct.toFixed(1) + '%' : '&mdash;'}</strong>`
            + (realParts.length ? ` &bull; ${realParts.join(' &bull; ')}` : '');
        } else {
          summaryTxt = `No Budget entered for ${ctx.activeFy} &bull; Showing Actuals (${mBadge})`
            + (realParts.length ? ` &bull; ${realParts.join(' &bull; ')}` : '');
        }
        finStrip.innerHTML = `<span class="font-extrabold text-amber-800">Budget vs Actual (${ctx.activeFy} &bull; ${mBadge})</span><span>${summaryTxt}</span>`;
      }
      chartType = 'bar';
      chartLabels = cmp.labels;
      nextDatasets = cmp.datasets;
      chartOpts = cmp.options;
    } else {
      const opRevY = rCur.fin.opRev[yi], ipRevY = rCur.fin.ipRev[yi], phY = rCur.fin.pharm[yi], opTY = rCur.fin.opt[yi], dbcsY = rCur.fin.dbcs ? rCur.fin.dbcs[yi] : null;
      const hasRev = opRevY != null || ipRevY != null || dbcsY != null;
      const totRevL = hasRev ? formatMoneyValue(Number(opRevY || 0) + Number(ipRevY || 0) + Number(phY || 0) + Number(opTY || 0) + Number(dbcsY || 0), true) : 'Pending Entry';
      if (finStrip) finStrip.innerHTML = `<span class="font-extrabold text-slate-800">Revenue Streams (${ctx.activeFy} &bull; ${mBadge})</span><span>Total: <strong class="text-orange-700">${totRevL}</strong> &bull; Click Realisation rows to isolate</span>`;
      showLegend = true;
      const revSubset = finRows.filter(f => ['ipRev', 'opRev', 'pharm', 'opt', 'dbcs'].includes(f.key));
      nextDatasets = revSubset.map(f => ({
        label: `${f.short} (${mBadge})`,
        data: f.arr,
        borderColor: f.color,
        backgroundColor: f.fill,
        fill: true,
        tension: 0.42,
        cubicInterpolationMode: 'monotone',
        borderWidth: 2.3,
        pointRadius: 3.2,
        pointHoverRadius: 5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: f.color,
        pointBorderWidth: 2
      }));
      chartOpts = getSplineOpts(showLegend);
    }

    const showRevGraphs = canUserViewGraphs(state.currentUser);
    const finTableCol = document.getElementById('fin-table-col');
    const finChartCol = document.getElementById('fin-chart-col');
    if (finChartCol) finChartCol.classList.toggle('hidden', !showRevGraphs);
    if (finTableCol) finTableCol.className = (showRevGraphs ? 'lg:col-span-6' : 'lg:col-span-12') + ' overflow-x-auto';
    const finCanvas = document.getElementById('finChart');
    if (showRevGraphs) {
      finChartInst = renderReviewChart(finChartInst, finCanvas, chartType, chartLabels, nextDatasets, chartOpts);
    } else if (finChartInst) {
      try { finChartInst.destroy(); } catch (e) {}
      finChartInst = null;
    }
  };

  window.updateReviewVolSection();
  window.updateReviewFinSection();

  // Slide 4 & 5
  const slide4MonthKey = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const srcWellReport = getSingleMonthReport(state.unitCode, slide4MonthKey);
  if (!srcWellReport.wellShared) srcWellReport.wellShared = {};
  const canShareSlide4 = canToggleBestPracticeShare(state.currentUser, state.unitCode);
  // Slide 4 and Monthly Data Submission share one common Share to Network button helper
  document.getElementById('s4-well-list').innerHTML = (r.well && r.well.length > 0)
    ? r.well.map((w, idx) => {
        const isShared = srcWellReport.wellShared[idx] === true;
        const shareBtn = buildShareToNetworkButtonHTML(state.unitCode, idx, slide4MonthKey, isShared, canShareSlide4, 'toggleShareBestPractice');

        return `
          <li class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl">
            <span class="text-xs text-slate-800 font-medium leading-relaxed flex-1">${escSlideHtml(w)}</span>
            <div class="shrink-0 flex items-center gap-1.5">${shareBtn}</div>
          </li>`;
      }).join('')
    : '<li class="text-xs text-slate-400 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">No highlights submitted yet for this period.</li>';

  document.getElementById('s5-wrong-list').innerHTML = (r.wrong && r.wrong.length > 0)
    ? r.wrong.map(w => `<li class="flex items-start gap-2.5 bg-rose-50/60 border border-rose-100 p-3 rounded-xl"><i class="fa-solid fa-triangle-exclamation text-rose-600 mt-0.5 shrink-0"></i><span>${w}</span></li>`).join('')
    : '<li class="text-xs text-slate-400 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">No setbacks submitted yet for this period.</li>';

  // Slide 6
  const canTrackS6 = canUserTrackActionPlan(state.currentUser, u.code);
  const canCloseS6 = canUserCloseActionPlan(state.currentUser);
  const safeU6 = escSlideHtml(u.code).replace(/'/g, '&#39;');
  const s6MonthKey = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const safeM6 = escSlideHtml(s6MonthKey).replace(/'/g, '&#39;');
  document.getElementById('s6-next-actions').innerHTML = (r.nextActions && r.nextActions.length > 0)
    ? r.nextActions.map((a, idx) => {
        const stNorm = normalizeUnifiedActionStatus(a.status || 'Not Started');
        const stCls = stNorm === 'Closed' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : stNorm === 'Submitted for Review' ? 'bg-purple-100 text-purple-800 border-purple-200' : stNorm === 'In Progress' ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-slate-100 text-slate-700 border-slate-200';
        const safeId6 = escSlideHtml(String(a.id || '')).replace(/'/g, '&#39;');
        const statusCell6 = canTrackS6
          ? `<select id="s6-st-${idx}" onchange="onSlide6NextStatusChange('${safeU6}','${safeM6}',${idx},'${safeId6}',this)" class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800">${buildActionStatusOptionsHTML(stNorm, canCloseS6)}</select>`
          : `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${stCls} whitespace-nowrap">${escSlideHtml(stNorm)}</span>`;
        return `<tr>
          <td class="p-3 font-bold text-slate-400">${idx + 1}</td>
          <td class="p-3 font-bold text-slate-900">${escSlideHtml(a.item)}</td>
          <td class="p-3 text-slate-600">${escSlideHtml(a.owner)}</td>
          <td class="p-3 text-slate-600 whitespace-nowrap">${escSlideHtml(a.due)}</td>
          <td class="p-3"><span class="bg-orange-50 text-orange-700 border border-orange-200 px-2.5 py-0.5 rounded-full font-bold text-[11px]">${escSlideHtml(a.impact)}</span></td>
          <td class="p-3">${statusCell6}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="6" class="p-4 text-center text-slate-400 text-xs">No next-month mitigation plan submitted yet.</td></tr>';
}

function onSlide6NextStatusChange(unitCode, targetMonth, idx, actionId, selEl) {
  if (!selEl || !canUserTrackActionPlan(state.currentUser, unitCode)) return;
  const canClose = canUserCloseActionPlan(state.currentUser);
  let nextSt = normalizeUnifiedActionStatus(selEl.value || 'Not Started');
  if (nextSt === 'Closed' && !canClose) {
    nextSt = 'Submitted for Review';
    selEl.value = nextSt;
    showToast('Closure Restricted: Unit Heads can submit for review, not close.');
  }
  const rep = getSingleMonthReport(unitCode, targetMonth);
  const list = Array.isArray(rep.nextActions) ? rep.nextActions : [];
  const item = list[idx] || (actionId ? list.find(x => x && x.id === actionId) : null);
  if (item) {
    item.status = nextSt;
    if (nextSt === 'Closed') item.isDelayed = false;
    rep.userEdited = true;
    ensureActionPlanIds(unitCode, targetMonth, rep);
    if (typeof draftNextActions !== 'undefined' && Array.isArray(draftNextActions) && state.unitCode === unitCode && draftNextActions[idx]) {
      draftNextActions[idx].status = nextSt;
    }
    syncActionPlansToDirectives(unitCode, targetMonth, true);
    saveState(true);
    if (typeof renderPlannerBoard === 'function' && state.tab === 'planner') renderPlannerBoard();
    if (typeof showToast === 'function') showToast(`Next Month Action status saved: ${nextSt}`);
  }
}

// ==================== 10. MONTHLY DATA ENTRY ====================
let draftNextActions = [];

function getEditableEntryMonthKey(periodStr) {
  const rollup = parsePeriodRollup(periodStr);
  if (!rollup) return periodStr;
  const completedList = getMonthsForFY(rollup.fy).filter(x => !x.isFuture);
  const lastInRollup = rollup.monthKeys.slice().reverse().find(mk => completedList.some(x => x.value === mk));
  return lastInRollup || rollup.monthKeys[0] || 'Nov 2026';
}

/** Strict Super Admin lock on all numeric KPI Actuals data entry. */
function canUserEditNumericData(user) {
  return isSuperAdminUser(user);
}

/** Qualitative monthly submission (What Went Well/Wrong & Monthly Action Plans): Unit Heads + Super Admin. */
function canUserEditEntry(user) {
  if (!user) return false;
  return isSuperAdminUser(user) || user.role === 'unit_head';
}

/** Strict Super Admin lock on Budget target numbers. */
function canUserEditBudget(user) {
  return isSuperAdminUser(user);
}

function canUserFlagData(user) {
  if (!user) return false;
  return ['ec_member', 'leadership_council', 'president_ops', 'president_med', 'president_ops_lead', 'president', 'founder', 'superadmin'].includes(user.role);
}

/** Snap any editable numeric KPI box to a whole integer on blur/change. */
function snapWholeNumberInput(el, onAfterFn) {
  if (!el || el.readOnly) return;
  const raw = String(el.value || '').trim();
  if (raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) {
      const rounded = Math.round(n);
      if (String(rounded) !== raw) el.value = String(rounded);
    }
  }
  if (typeof onAfterFn === 'function') onAfterFn();
}

function autoCalcEntryRealisations() {
  const readInp = (id) => {
    const el = document.getElementById(id);
    if (!el || String(el.value == null ? '' : el.value).trim() === '') return null;
    const n = Number(el.value);
    return Number.isFinite(n) ? Math.round(n) : null;
  };
  const setHint = (hintId, inrVal) => {
    const hEl = document.getElementById(hintId);
    if (!hEl) return;
    if (inrVal == null) { hEl.textContent = ''; return; }
    const lVal = inrVal / 100000;
    hEl.textContent = `= ${formatMoneyValue(lVal, true, 'LAKHS')} • ${formatMoneyValue(lVal, true, 'CR')}`;
  };
  const setAchPill = (key, actVal, budVal) => {
    const el = document.getElementById('in-ach-' + key);
    if (el) el.innerHTML = renderPctAchievedBadge(actVal, budVal, true);
  };

  // Actuals + derived ratios
  const opV = readInp('in-op'), newOpV = readInp('in-newop'), ipV = readInp('in-ip'), govV = readInp('in-gov'), campsV = readInp('in-camps');
  const opRevRs = readInp('in-oprev'), ipRevRs = readInp('in-iprev'), phRs = readInp('in-pharm'), optRs = readInp('in-opt'), dbcsRs = readInp('in-dbcs');

  setHint('in-oprev-hint', opRevRs);
  setHint('in-iprev-hint', ipRevRs);
  setHint('in-pharm-hint', phRs);
  setHint('in-opt-hint', optRs);
  setHint('in-dbcs-hint', dbcsRs);

  const opRealVal = (opRevRs != null && opV != null && opV > 0) ? Math.round(opRevRs / opV) : null;
  const ipRealVal = (ipRevRs != null && ipV != null && ipV > 0) ? Math.round(ipRevRs / ipV) : null;
  const campProdVal = computeCampProductivityVal(govV, campsV);
  const opRealEl = document.getElementById('in-opreal');
  if (opRealEl) opRealEl.value = opRealVal == null ? '' : opRealVal;
  const ipRealEl = document.getElementById('in-ipreal');
  if (ipRealEl) ipRealEl.value = ipRealVal == null ? '' : ipRealVal;
  const campProdEl = document.getElementById('in-campprod');
  if (campProdEl) campProdEl.value = campProdVal == null ? '' : campProdVal;

  // Budget Targets + derived ratios
  const bOpV = readInp('in-b-op'), bNewOpV = readInp('in-b-newop'), bIpV = readInp('in-b-ip'), bGovV = readInp('in-b-gov'), bCampsV = readInp('in-b-camps');
  const bOpRevRs = readInp('in-b-oprev'), bIpRevRs = readInp('in-b-iprev'), bPhRs = readInp('in-b-pharm'), bOptRs = readInp('in-b-opt'), bDbcsRs = readInp('in-b-dbcs');

  setHint('in-b-oprev-hint', bOpRevRs);
  setHint('in-b-iprev-hint', bIpRevRs);
  setHint('in-b-pharm-hint', bPhRs);
  setHint('in-b-opt-hint', bOptRs);
  setHint('in-b-dbcs-hint', bDbcsRs);

  const bOpRealVal = (bOpRevRs != null && bOpV != null && bOpV > 0) ? Math.round(bOpRevRs / bOpV) : null;
  const bIpRealVal = (bIpRevRs != null && bIpV != null && bIpV > 0) ? Math.round(bIpRevRs / bIpV) : null;
  const bCampProdVal = computeCampProductivityVal(bGovV, bCampsV);
  const bOpRealEl = document.getElementById('in-b-opreal');
  if (bOpRealEl) bOpRealEl.value = bOpRealVal == null ? '' : bOpRealVal;
  const bIpRealEl = document.getElementById('in-b-ipreal');
  if (bIpRealEl) bIpRealEl.value = bIpRealVal == null ? '' : bIpRealVal;
  const bCampProdEl = document.getElementById('in-b-campprod');
  if (bCampProdEl) bCampProdEl.value = bCampProdVal == null ? '' : bCampProdVal;

  // Live % Achieved Badges
  setAchPill('op', opV, bOpV);
  setAchPill('newOp', newOpV, bNewOpV);
  setAchPill('ip', ipV, bIpV);
  setAchPill('gov', govV, bGovV);
  setAchPill('camps', campsV, bCampsV);
  setAchPill('campProd', campProdVal, bCampProdVal);
  setAchPill('opRev', opRevRs, bOpRevRs);
  setAchPill('opReal', opRealVal, bOpRealVal);
  setAchPill('ipRev', ipRevRs, bIpRevRs);
  setAchPill('ipReal', ipRealVal, bIpRealVal);
  setAchPill('pharm', phRs, bPhRs);
  setAchPill('opt', optRs, bOptRs);
  setAchPill('dbcs', dbcsRs, bDbcsRs);
}

function renderEntry() {
  const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
  const entryMonth = getEditableEntryMonthKey(state.month);
  const ctx = getActiveYearContext();
  const yi = YEARS.indexOf(getFYFromMonth(entryMonth, ''));
  const targetIdx = yi !== -1 ? yi : ctx.yearIdx;
  const r = getSingleMonthReport(u.code, entryMonth);
  alignReportToYears(r);

  document.getElementById('ent-unit-name').textContent = `${u.name} (${entryMonth})`;
  const hdEl = document.getElementById('ent-actuals-heading');
  if (hdEl) hdEl.textContent = `1. ${YEARS[targetIdx]} Actuals (${entryMonth}) ${r.submitted ? '— Submitted' : '— Pending Entry'}`;
  const budHdEl = document.getElementById('ent-budget-heading');
  if (budHdEl) budHdEl.textContent = `1B. ${YEARS[targetIdx]} Budget Targets (${entryMonth}) & Live % Achieved`;

  const valOrBlank = (arr) => {
    const v = arr && arr[targetIdx];
    return (v === null || v === undefined || isNaN(Number(v))) ? '' : Math.round(Number(v));
  };
  const lakhsToInrBlank = (arr) => {
    const v = arr && arr[targetIdx];
    return (v === null || v === undefined) ? '' : Math.round(Number(v) * 100000);
  };
  document.getElementById('in-op').value = valOrBlank(r.vol.op);
  document.getElementById('in-newop').value = valOrBlank(r.vol.newOp);
  document.getElementById('in-ip').value = valOrBlank(r.vol.ip);
  document.getElementById('in-gov').value = valOrBlank(r.vol.gov);
  document.getElementById('in-camps').value = valOrBlank(r.vol.camps);
  document.getElementById('in-oprev').value = lakhsToInrBlank(r.fin.opRev);
  document.getElementById('in-iprev').value = lakhsToInrBlank(r.fin.ipRev);
  document.getElementById('in-pharm').value = lakhsToInrBlank(r.fin.pharm);
  document.getElementById('in-opt').value = lakhsToInrBlank(r.fin.opt);
  const dbcsEl = document.getElementById('in-dbcs');
  if (dbcsEl) dbcsEl.value = lakhsToInrBlank(r.fin.dbcs);

  // Budget Targets
  const bVol = r.budget?.vol || {};
  const bFin = r.budget?.fin || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('in-b-op', valOrBlank(bVol.op));
  setVal('in-b-newop', valOrBlank(bVol.newOp));
  setVal('in-b-ip', valOrBlank(bVol.ip));
  setVal('in-b-gov', valOrBlank(bVol.gov));
  setVal('in-b-camps', valOrBlank(bVol.camps));
  setVal('in-b-oprev', lakhsToInrBlank(bFin.opRev));
  setVal('in-b-iprev', lakhsToInrBlank(bFin.ipRev));
  setVal('in-b-pharm', lakhsToInrBlank(bFin.pharm));
  setVal('in-b-opt', lakhsToInrBlank(bFin.opt));
  setVal('in-b-dbcs', lakhsToInrBlank(bFin.dbcs));
  autoCalcEntryRealisations();

  document.getElementById('in-well').value = (r.well || []).join('\n');
  document.getElementById('in-wrong').value = (r.wrong || []).join('\n');
  const wCatEl = document.getElementById('in-wrong-category');
  const wSevEl = document.getElementById('in-wrong-severity');
  if (wCatEl) wCatEl.value = (r.wrongMeta && r.wrongMeta.category) ? r.wrongMeta.category : 'AUTO';
  if (wSevEl) wSevEl.value = (r.wrongMeta && r.wrongMeta.severity) ? r.wrongMeta.severity : 'MEDIUM';

  const allowQualEdit = canUserEditEntry(state.currentUser);
  const allowNumericEdit = canUserEditNumericData(state.currentUser);
  const allowBudgetEdit = canUserEditBudget(state.currentUser);
  const draftBtn = document.getElementById('ent-save-draft-btn');
  const subBtn = document.getElementById('ent-submit-btn');
  const addActBtn = document.getElementById('ent-add-action-btn');
  if (draftBtn) draftBtn.classList.toggle('hidden', !allowQualEdit);
  if (subBtn) subBtn.classList.toggle('hidden', !allowQualEdit);
  if (addActBtn) addActBtn.classList.toggle('hidden', !allowQualEdit);
  const entFlagBtn = document.getElementById('ent-flag-btn');
  if (entFlagBtn) entFlagBtn.classList.toggle('hidden', !canUserFlagData(state.currentUser));

  ['in-op','in-newop','in-ip','in-gov','in-camps','in-campprod','in-oprev','in-opreal','in-iprev','in-ipreal','in-pharm','in-opt','in-dbcs'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.disabled = !allowNumericEdit;
      if (!id.endsWith('real') && !id.endsWith('prod')) {
        el.title = allowNumericEdit ? 'Editable by Super Admin' : 'Read-only KPI Actual (Managed exclusively by Super Admin)';
      }
    }
  });
  ['in-well','in-wrong','in-wrong-category','in-wrong-severity'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !allowQualEdit;
  });
  ['in-b-op','in-b-newop','in-b-ip','in-b-gov','in-b-camps','in-b-campprod','in-b-oprev','in-b-opreal','in-b-iprev','in-b-ipreal','in-b-pharm','in-b-opt','in-b-dbcs'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.disabled = !allowBudgetEdit;
      if (!id.endsWith('real') && !id.endsWith('prod')) {
        el.title = allowBudgetEdit ? 'Editable by Super Admin' : 'Read-only Budget Target (Managed exclusively by Super Admin)';
      }
    }
  });
  const actPermPill = document.getElementById('ent-actuals-perm-pill');
  if (actPermPill) {
    actPermPill.textContent = allowNumericEdit ? 'Editable (Super Admin)' : 'Read-Only Data (Managed by Super Admin)';
  }
  const budPermPill = document.getElementById('ent-budget-perm-pill');
  if (budPermPill) {
    budPermPill.textContent = allowBudgetEdit ? 'Editable (Super Admin)' : 'Read-Only Target (Managed by Super Admin)';
  }

  const canCloseEntryPrev = canUserCloseActionPlan(state.currentUser);
  const rollingEntryPrev = getEffectivePrevActions(state.unitCode, entryMonth);
  window._activeEntryPrevActions = rollingEntryPrev;
  const entPrevEl = document.getElementById('ent-prev-actions');
  if (entPrevEl) {
    entPrevEl.innerHTML = rollingEntryPrev.length > 0
      ? rollingEntryPrev.map((a, idx) => {
          const stNorm = normalizeUnifiedActionStatus(a.status);
          const pendingSubHtml = formatLowTonePendingSubHTML({ ...a, status: stNorm });
          return `
            <div class="grid grid-cols-1 md:grid-cols-12 gap-2 bg-slate-50 border-slate-200 border p-3 rounded-xl items-center">
              <div class="md:col-span-5 text-xs font-bold text-slate-800">
                <div>${idx + 1}. ${escSlideHtml(a.item)}</div>
                ${pendingSubHtml}
              </div>
              <div class="md:col-span-3 flex items-center gap-2">
                <select id="prev-st-${idx}" ${allowQualEdit?'':'disabled'} onchange="onEntryPrevStatusChange(${idx})" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs font-bold">
                  ${buildActionStatusOptionsHTML(stNorm, canCloseEntryPrev)}
                </select>
                <span id="prev-chk-wrap-${idx}" class="inline-flex items-center shrink-0">${buildActionReviewCheckHTML(stNorm, canCloseEntryPrev, `quickVerifyCloseEntryRow(${idx})`)}</span>
              </div>
              <div class="md:col-span-4"><input id="prev-rm-${idx}" ${allowQualEdit?'':'disabled'} value="${escSlideHtml(a.remarks||'')}" placeholder="Verification / delay remarks" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"></div>
            </div>`;
        }).join('')
      : '<div class="text-xs text-slate-400 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">No prior-month or carried-over action plans pending for this month.</div>';
  }

  renderEntryWellShareToggles();
  draftNextActions = JSON.parse(JSON.stringify(r.nextActions || []));
  renderNextActionInputs();
  entryDirty = false;
  if (typeof updateEntryAutoSaveBadge === 'function') {
    updateEntryAutoSaveBadge(allowQualEdit ? 'Auto-save active' : 'View-only mode', false);
  }
  if (!window._entryDirtyHooked) {
    window._entryDirtyHooked = true;
    const entrySec = document.getElementById('sec-entry');
    if (entrySec && entrySec.addEventListener) {
      entrySec.addEventListener('input', () => {
        entryDirty = true;
        if (typeof scheduleEntryAutoSave === 'function') scheduleEntryAutoSave();
      });
      entrySec.addEventListener('change', (ev) => {
        const id = ev?.target?.id || '';
        if (!id.startsWith('prev-st-') && !(ev?.target?.dataset?.autoStatus === '1')) {
          entryDirty = true;
          if (typeof scheduleEntryAutoSave === 'function') scheduleEntryAutoSave();
        }
      });
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('beforeunload', () => { if (typeof flushEntryAutoSave === 'function') flushEntryAutoSave(); });
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && typeof flushEntryAutoSave === 'function') flushEntryAutoSave();
      });
    }
  }
}

function buildShareToNetworkButtonHTML(unitCode, idx, monthKey, isShared, canShare, handlerFn) {
  if (!canShare) {
    return isShared
      ? '<span class="text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">&#10003; Shared to Network</span>'
      : '';
  }
  const fn = handlerFn || 'toggleShareBestPractice';
  const safeU = escSlideHtml(String(unitCode || '')).replace(/'/g, '&#39;');
  const safeM = escSlideHtml(String(monthKey || '')).replace(/'/g, '&#39;');
  return `<button type="button" onclick="${fn}('${safeU}', ${idx}, '${safeM}')" class="text-[10px] font-bold px-2.5 py-1 rounded-lg transition shrink-0 ${isShared ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}">${isShared ? '&#10003; Shared to Network' : 'Share to Network'}</button>`;
}

function renderEntryWellShareToggles() {
  const wrap = document.getElementById('ent-well-share-list');
  const wellEl = document.getElementById('in-well');
  if (!wrap || !wellEl) return;
  const entryMonth = getEditableEntryMonthKey(state.month);
  const r = getSingleMonthReport(state.unitCode, entryMonth);
  const lines = wellEl.value.split('\n').map(s => s.trim()).filter(Boolean);
  const canShare = canToggleBestPracticeShare(state.currentUser, state.unitCode);
  if (lines.length === 0 || !canShare) {
    wrap.innerHTML = '';
    return;
  }
  // Map previously shared items by normalized text so edits don't lose shared state
  const oldSharedByText = new Set();
  (r.well || []).forEach((w, i) => {
    if (r.wellShared && r.wellShared[i] === true) oldSharedByText.add(normalizeActionItemText(w));
  });
  wrap.innerHTML = lines.map((line, idx) => {
    const isShared = oldSharedByText.has(normalizeActionItemText(line)) || !!(r.wellShared && r.wellShared[idx] === true && (!r.well || !r.well[idx]));
    return `<div class="flex items-center justify-between gap-2 bg-emerald-50/50 border border-emerald-100 px-2.5 py-1.5 rounded-lg">
      <span class="text-[11px] text-slate-700 font-medium truncate">${idx + 1}. ${escSlideHtml(line)}</span>
      ${buildShareToNetworkButtonHTML(state.unitCode, idx, entryMonth, isShared, canShare, 'toggleEntryWellShare')}
    </div>`;
  }).join('');
}

function toggleEntryWellShare(unitCode, idx, monthOverride) {
  const entryMonth = monthOverride || getEditableEntryMonthKey(state.month);
  const wellEl = document.getElementById('in-well');
  const r = getSingleMonthReport(unitCode, entryMonth);
  if (wellEl) {
    const newLines = wellEl.value.split('\n').map(s => s.trim()).filter(Boolean);
    const oldSharedByText = new Set();
    (r.well || []).forEach((w, i) => {
      if (r.wellShared && r.wellShared[i] === true) oldSharedByText.add(normalizeActionItemText(w));
    });
    const nextShared = {};
    newLines.forEach((ln, i) => {
      if (oldSharedByText.has(normalizeActionItemText(ln))) nextShared[i] = true;
    });
    r.well = newLines;
    r.wellShared = nextShared;
  }
  toggleShareBestPractice(unitCode, idx, entryMonth);
  renderEntryWellShareToggles();
}

let entryDirty = false;

function onEntryNextStatusChange(idx, newVal, selEl) {
  if (!draftNextActions || !draftNextActions[idx]) return;
  const canClose = canUserCloseActionPlan(state.currentUser);
  let nextSt = normalizeUnifiedActionStatus(newVal || 'Not Started');
  if (nextSt === 'Closed' && !canClose && normalizeUnifiedActionStatus(draftNextActions[idx].status) !== 'Closed') {
    nextSt = 'Submitted for Review';
    if (selEl) selEl.value = nextSt;
    showToast('Closure Restricted: Unit Heads can submit for review, not close.');
  }
  draftNextActions[idx].status = nextSt;
  if (nextSt === 'Closed') draftNextActions[idx].isDelayed = false;

  // Auto-save immediately if this action item has text
  if (canUserEditEntry(state.currentUser) && (draftNextActions[idx].item || '').trim()) {
    const entryMonth = getEditableEntryMonthKey(state.month);
    const r = getSingleMonthReport(state.unitCode, entryMonth);
    r.nextActions = draftNextActions.filter(a => (a.item || '').trim()).map(a => ({
      ...a,
      status: normalizeUnifiedActionStatus(a.status || 'Not Started'),
      originMonth: a.originMonth || entryMonth
    }));
    ensureActionPlanIds(state.unitCode, entryMonth, r);
    r.userEdited = true;
    syncActionPlansToDirectives(state.unitCode, entryMonth, true);
    saveState(true);
    if (typeof showToast === 'function') showToast(`Action status saved: ${nextSt}`);
  } else {
    entryDirty = true;
  }
}

function handleNextActionKeydown(e, idx) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (e.target && typeof e.target.onchange === 'function') e.target.onchange();
  if (!draftNextActions) return;
  if (idx + 1 < draftNextActions.length) {
    const nextEl = document.getElementById('ent-na-item-' + (idx + 1));
    if (nextEl) { nextEl.focus(); nextEl.select?.(); }
  } else if (canUserEditEntry(state.currentUser)) {
    const curItem = (draftNextActions[idx] && draftNextActions[idx].item) || '';
    if (curItem.trim()) {
      addNextActionRow(true);
    }
  }
}

function renderNextActionInputs() {
  const container = document.getElementById('ent-next-actions');
  if (!container) return;
  const allowQualEdit = canUserEditEntry(state.currentUser);
  const canClose = canUserCloseActionPlan(state.currentUser);
  if (!draftNextActions || draftNextActions.length === 0) {
    container.innerHTML = `<div class="text-xs text-slate-400 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">${allowQualEdit ? 'No next-month action items added yet. Click &ldquo;+ Add Action Row&rdquo; below to add one.' : 'No next-month action items added for this period.'}</div>`;
    return;
  }
  const roAttr = allowQualEdit ? '' : 'disabled';
  const headerBar = `
    <div class="hidden md:grid md:grid-cols-12 gap-2 px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-extrabold text-slate-600 uppercase tracking-wider items-center">
      <div class="md:col-span-3">Mitigation Action Item</div>
      <div class="md:col-span-2">Owner</div>
      <div class="md:col-span-2">Target Date</div>
      <div class="md:col-span-2">Expected KPI Impact</div>
      <div class="md:col-span-2">Status</div>
      <div class="md:col-span-1 text-center">${allowQualEdit ? 'Remove' : 'Lock'}</div>
    </div>`;
  const rowsHtml = draftNextActions.map((a, idx) => {
    const curStatus = typeof normalizeUnifiedActionStatus === 'function'
      ? normalizeUnifiedActionStatus(a.status || 'Not Started')
      : (a.status || 'Not Started');
    const stOpts = buildActionStatusOptionsHTML(curStatus, canClose);
    return `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-2 bg-slate-50 border border-slate-200 p-3 rounded-xl items-center">
      <div class="md:col-span-3">
        <label class="block md:hidden text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Mitigation Action Item</label>
        <input id="ent-na-item-${idx}" ${roAttr} value="${(a.item || '').replace(/"/g,'&quot;')}" onchange="draftNextActions[${idx}].item=this.value;entryDirty=true;" onkeydown="handleNextActionKeydown(event, ${idx})" placeholder="Mitigation Action" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs font-bold disabled:bg-slate-100 disabled:text-slate-600">
      </div>
      <div class="md:col-span-2">
        <label class="block md:hidden text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Owner</label>
        <input ${roAttr} value="${(a.owner || '').replace(/"/g,'&quot;')}" onchange="draftNextActions[${idx}].owner=this.value;entryDirty=true;" onkeydown="handleNextActionKeydown(event, ${idx})" placeholder="Responsible Owner" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs disabled:bg-slate-100 disabled:text-slate-600">
      </div>
      <div class="md:col-span-2">
        <label class="block md:hidden text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Target Date</label>
        <input ${roAttr} value="${(a.due || '').replace(/"/g,'&quot;')}" onchange="draftNextActions[${idx}].due=this.value;entryDirty=true;" onkeydown="handleNextActionKeydown(event, ${idx})" placeholder="Target Date" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs disabled:bg-slate-100 disabled:text-slate-600">
      </div>
      <div class="md:col-span-2">
        <label class="block md:hidden text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Expected KPI Impact</label>
        <input id="ent-na-impact-${idx}" ${roAttr} value="${(a.impact || '').replace(/"/g,'&quot;')}" onchange="draftNextActions[${idx}].impact=this.value;entryDirty=true;" onkeydown="handleNextActionKeydown(event, ${idx})" placeholder="Expected Impact" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs disabled:bg-slate-100 disabled:text-slate-600">
      </div>
      <div class="md:col-span-2">
        <label class="block md:hidden text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Status</label>
        <select ${roAttr} data-auto-status="1" onchange="onEntryNextStatusChange(${idx}, this.value, this)" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-800 disabled:bg-slate-100 disabled:text-slate-600">${stOpts}</select>
      </div>
      <div class="md:col-span-1 flex items-center justify-end md:justify-center">
        ${allowQualEdit
          ? `<button type="button" title="Remove Action Row" onclick="removeNextActionRow(${idx})" class="text-slate-400 hover:text-rose-600 text-xs font-bold px-2 py-1.5 rounded-lg hover:bg-rose-50 transition-colors inline-flex items-center gap-1"><i class="fa-solid fa-trash"></i><span class="md:hidden">Remove</span></button>`
          : '<span class="text-[10px] text-slate-400 font-bold">Locked</span>'}
      </div>
    </div>`;
  }).join('');
  container.innerHTML = headerBar + rowsHtml;
}

function addNextActionRow(focusNew = false) {
  if (!canUserEditEntry(state.currentUser)) {
    showToast('Access Restricted: Only Unit Heads and Super Admin can update Monthly Action Plans.');
    return;
  }
  draftNextActions.push({ item: '', owner: '', due: '', impact: '', status: 'Not Started' });
  entryDirty = true;
  renderNextActionInputs();
  if (focusNew) {
    const newEl = document.getElementById('ent-na-item-' + (draftNextActions.length - 1));
    if (newEl) newEl.focus();
  }
}

/** Remove an action plan row only after explicit user confirmation. */
function removeNextActionRow(idx) {
  if (!canUserEditEntry(state.currentUser)) return;
  if (!draftNextActions || idx < 0 || idx >= draftNextActions.length) return;
  const row = draftNextActions[idx];
  const itemLabel = (row && row.item && row.item.trim())
    ? `"${row.item.trim()}"`
    : `Row #${idx + 1}`;
  if (!confirm(`Are you sure you want to delete action item ${itemLabel}?`)) return;
  draftNextActions.splice(idx, 1);
  entryDirty = true;
  renderNextActionInputs();
  if (typeof scheduleEntryAutoSave === 'function') scheduleEntryAutoSave();
}

let _entryAutoSaveTimer = null;

function updateEntryAutoSaveBadge(label, isSaving) {
  const el = document.getElementById('entry-autosave-status');
  if (!el) return;
  el.className = 'hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-xl border ' +
    (isSaving
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200');
  el.innerHTML = isSaving
    ? `<i class="fa-solid fa-spinner spin text-amber-600"></i><span>${escSlideHtml(label)}</span>`
    : `<i class="fa-solid fa-cloud-arrow-up text-emerald-600"></i><span>${escSlideHtml(label)}</span>`;
}

function applyEntryFormToReport(submitFinal) {
  const entryMonth = getEditableEntryMonthKey(state.month);
  const yi = YEARS.indexOf(getFYFromMonth(entryMonth, ''));
  const targetIdx = yi !== -1 ? yi : getActiveYearContext().yearIdx;
  const entryRk = `${state.unitCode}|${entryMonth}`;
  const r = getSingleMonthReport(state.unitCode, entryMonth);

  if (canUserEditNumericData(state.currentUser)) {
    const readNumOrNull = (id, prevVal) => {
      const raw = document.getElementById(id)?.value;
      if (raw === '' || raw == null) return prevVal;
      const n = Number(raw);
      return isNaN(n) ? prevVal : Math.round(n);
    };
    const readInrToLakhsOrNull = (id, prevVal) => {
      const raw = document.getElementById(id)?.value;
      if (raw === '' || raw == null) return prevVal;
      const n = Number(raw);
      return isNaN(n) ? prevVal : (Math.round(n) / 100000);
    };
    r.vol.op[targetIdx] = readNumOrNull('in-op', r.vol.op[targetIdx]);
    r.vol.newOp[targetIdx] = readNumOrNull('in-newop', r.vol.newOp[targetIdx]);
    r.vol.ip[targetIdx] = readNumOrNull('in-ip', r.vol.ip[targetIdx]);
    r.vol.gov[targetIdx] = readNumOrNull('in-gov', r.vol.gov[targetIdx]);
    if (!Array.isArray(r.vol.camps)) r.vol.camps = YEARS.map(() => null);
    if (!Array.isArray(r.vol.campProd)) r.vol.campProd = YEARS.map(() => null);
    r.vol.camps[targetIdx] = readNumOrNull('in-camps', r.vol.camps[targetIdx]);
    r.vol.campProd[targetIdx] = computeCampProductivityVal(r.vol.gov[targetIdx], r.vol.camps[targetIdx]);
    r.fin.opRev[targetIdx] = readInrToLakhsOrNull('in-oprev', r.fin.opRev[targetIdx]);
    r.fin.ipRev[targetIdx] = readInrToLakhsOrNull('in-iprev', r.fin.ipRev[targetIdx]);
    r.fin.opReal[targetIdx] = computeRealisationVal(r.fin.opRev[targetIdx], r.vol.op[targetIdx]);
    r.fin.ipReal[targetIdx] = computeRealisationVal(r.fin.ipRev[targetIdx], r.vol.ip[targetIdx]);
    r.fin.pharm[targetIdx] = readInrToLakhsOrNull('in-pharm', r.fin.pharm[targetIdx]);
    r.fin.opt[targetIdx] = readInrToLakhsOrNull('in-opt', r.fin.opt[targetIdx]);
    if (!Array.isArray(r.fin.dbcs)) r.fin.dbcs = YEARS.map(() => null);
    r.fin.dbcs[targetIdx] = readInrToLakhsOrNull('in-dbcs', r.fin.dbcs[targetIdx]);
  }

  if (canUserEditBudget(state.currentUser)) {
    alignReportToYears(r);
    const readBudgetClearable = (id, scaleDiv) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const raw = String(el.value || '').trim();
      if (raw === '') return null;
      const n = Number(raw);
      if (isNaN(n)) return null;
      const whole = Math.round(n);
      return scaleDiv ? (whole / scaleDiv) : whole;
    };
    r.budget.vol.op[targetIdx] = readBudgetClearable('in-b-op', 0);
    r.budget.vol.newOp[targetIdx] = readBudgetClearable('in-b-newop', 0);
    r.budget.vol.ip[targetIdx] = readBudgetClearable('in-b-ip', 0);
    r.budget.vol.gov[targetIdx] = readBudgetClearable('in-b-gov', 0);
    r.budget.vol.camps[targetIdx] = readBudgetClearable('in-b-camps', 0);
    r.budget.fin.opRev[targetIdx] = readBudgetClearable('in-b-oprev', 100000);
    r.budget.fin.ipRev[targetIdx] = readBudgetClearable('in-b-iprev', 100000);
    r.budget.fin.pharm[targetIdx] = readBudgetClearable('in-b-pharm', 100000);
    r.budget.fin.opt[targetIdx] = readBudgetClearable('in-b-opt', 100000);
    r.budget.fin.dbcs[targetIdx] = readBudgetClearable('in-b-dbcs', 100000);
    recalcGroupDerivedMetrics(r.budget);
  }

  const prevWell = Array.isArray(r.well) ? r.well : [];
  const prevWellShared = r.wellShared || {};
  const sharedWellTexts = new Set();
  prevWell.forEach((w, i) => {
    if (prevWellShared[i] === true) sharedWellTexts.add(normalizeActionItemText(w));
  });
  const inWellEl = document.getElementById('in-well');
  if (inWellEl) r.well = inWellEl.value.split('\n').map(s => s.trim()).filter(Boolean);
  const nextWellShared = {};
  (r.well || []).forEach((w, i) => {
    if (sharedWellTexts.has(normalizeActionItemText(w))) nextWellShared[i] = true;
  });
  r.wellShared = nextWellShared;
  const inWrongEl = document.getElementById('in-wrong');
  if (inWrongEl) r.wrong = inWrongEl.value.split('\n').map(s => s.trim()).filter(Boolean);
  const wCatEl = document.getElementById('in-wrong-category');
  const wSevEl = document.getElementById('in-wrong-severity');
  r.wrongMeta = {
    category: wCatEl ? wCatEl.value : 'AUTO',
    severity: wSevEl ? wSevEl.value : 'MEDIUM',
    updatedAt: new Date().toISOString()
  };
  const canCloseEntry = canUserCloseActionPlan(state.currentUser);
  const entryPrevSource = Array.isArray(window._activeEntryPrevActions) && window._activeEntryPrevActions.length > 0
    ? window._activeEntryPrevActions
    : (r.prevActions || []);
  r.prevActions = entryPrevSource.map((a, idx) => {
    const stEl = document.getElementById('prev-st-' + idx);
    const rmEl = document.getElementById('prev-rm-' + idx);
    const rawVal = stEl ? stEl.value : a.status;
    let nextSt = normalizeUnifiedActionStatus(rawVal);
    if (nextSt === 'Closed' && !canCloseEntry && normalizeUnifiedActionStatus(a.status) !== 'Closed') {
      nextSt = 'Submitted for Review';
    }
    const nextDelayed = nextSt === 'Closed'
      ? false
      : (String(rawVal || '').trim() === 'Delayed' || (nextSt === 'In Progress' && !!a.isDelayed));
    return {
      id: a.id || `ACT-${state.unitCode}-${idx}`,
      item: a.item,
      owner: a.owner || 'Unit Head',
      due: a.due || '',
      originMonth: a.originMonth || '',
      status: nextSt,
      isDelayed: nextDelayed,
      remarks: rmEl ? rmEl.value.trim() : (a.remarks || '')
    };
  });
  r.nextActions = (draftNextActions || []).filter(a => (a.item || '').trim()).map(a => {
    let st = typeof normalizeUnifiedActionStatus === 'function' ? normalizeUnifiedActionStatus(a.status || 'Not Started') : (a.status || 'Not Started');
    if (st === 'Closed' && !canCloseEntry) st = 'Submitted for Review';
    return {
      ...a,
      status: st,
      originMonth: a.originMonth || entryMonth
    };
  });
  entryDirty = false;
  ensureActionPlanIds(state.unitCode, entryMonth, r);
  r.userEdited = true;

  if (submitFinal) {
    r.submitted = true;
    r.submittedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  r.status = hasAnyMetricAtIdx(r, targetIdx) ? computeStatusAtFyIdx(r, targetIdx, 'BOTH') : 'Pending';

  if (typeof syncCalendarMonthReport === 'function') syncCalendarMonthReport(state.unitCode, entryMonth, r.submittedDate);
  if (typeof syncDiscussionMetricsFromReport === 'function') syncDiscussionMetricsFromReport(state.unitCode, entryMonth);
  syncActionPlansToDirectives(state.unitCode, entryMonth, true);
  saveState(true);
  if (typeof renderSubmissionReminderBanner === 'function') renderSubmissionReminderBanner();
  if (typeof updateB6YFlagBadge === 'function') updateB6YFlagBadge();

  return { entryMonth, targetIdx, entryRk, r };
}

function autoSaveEntryDraft() {
  if (!canUserEditEntry(state.currentUser) || !state.unitCode || !state.month) return;
  applyEntryFormToReport(false);
  const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  updateEntryAutoSaveBadge(`Auto-saved • ${stamp}`, false);
}

function scheduleEntryAutoSave() {
  if (!canUserEditEntry(state.currentUser)) return;
  updateEntryAutoSaveBadge('Saving draft...', true);
  if (_entryAutoSaveTimer) clearTimeout(_entryAutoSaveTimer);
  _entryAutoSaveTimer = setTimeout(() => {
    _entryAutoSaveTimer = null;
    autoSaveEntryDraft();
  }, 600);
}

function flushEntryAutoSave() {
  if (_entryAutoSaveTimer) {
    clearTimeout(_entryAutoSaveTimer);
    _entryAutoSaveTimer = null;
  }
  if (typeof entryDirty !== 'undefined' && entryDirty && canUserEditEntry(state.currentUser)) {
    autoSaveEntryDraft();
  }
}

function saveEntry(submitFinal) {
  if (!canUserEditEntry(state.currentUser)) {
    showToast('View-only role: Only Unit Heads (qualitative/actions) and Super Admin (all data) can save changes.');
    return;
  }
  if (_entryAutoSaveTimer) {
    clearTimeout(_entryAutoSaveTimer);
    _entryAutoSaveTimer = null;
  }
  const entryMonth0 = getEditableEntryMonthKey(state.month);
  const prevReportMap = captureReportsSnapshotMap([`${state.unitCode}|${entryMonth0}`]);
  const { entryMonth, targetIdx, r } = applyEntryFormToReport(submitFinal);
  const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  updateEntryAutoSaveBadge(`Saved • ${stamp}`, false);

  logAuditEvent({
    action: submitFinal ? 'REPORT_SUBMITTED' : 'REPORT_DRAFT_SAVED',
    category: 'DATA_REPORT',
    details: submitFinal
      ? `Submitted final monthly governance report for ${state.unitCode} (${entryMonth}).`
      : `Saved draft monthly report for ${state.unitCode} (${entryMonth}).`,
    target: state.unitCode + ' (' + entryMonth + ')',
    severity: submitFinal ? 'SUCCESS' : 'INFO',
    diff: `OP: ${r.vol.op[targetIdx] ?? '-'} | IP: ${r.vol.ip[targetIdx] ?? '-'} | GoV: ${r.vol.gov[targetIdx] ?? '-'} | Status: ${r.status}`,
    undoData: { type: 'reports_multi_restore', prevReportsMap: prevReportMap }
  });

  if (submitFinal) {
    const unitObj = (state.units || []).find(x => x.code === state.unitCode);
    dispatchOpExSmtpNotification('MONTHLY_ENTRY_SUBMITTED', {
      unitCode: state.unitCode,
      unitName: unitObj ? unitObj.name : state.unitCode,
      month: entryMonth,
      actorName: state.currentUser ? `${state.currentUser.fname || ''} ${state.currentUser.lname || ''}`.trim() : 'Unit Head',
      message: `OP: ${r.vol.op[targetIdx] ?? '-'} | IP: ${r.vol.ip[targetIdx] ?? '-'} | GoV: ${r.vol.gov[targetIdx] ?? '-'} | Status: ${r.status}`,
    });
  }
  showToast(submitFinal ? `Final Monthly Report for ${entryMonth} submitted!` : `Draft saved for ${entryMonth}.`);
  switchTab('review');
}

// ==================== 11. SUPER ADMIN: ADD UNIT 15+ ====================
function isUnitActive(u) {
  return !u || u.status !== 'Inactive';
}

function getActiveUnits() {
  return (state.units || []).filter(isUnitActive);
}

const PREFERRED_UNIT_SEQUENCE = ['AND','BLR','CCH','CBE','GNT','HYD','IND','JAI','KAN','KKL','LDH','SMG','SMGCC','VNS','PVL'];

function sortUnitsBySerialOrder(list) {
  if (!Array.isArray(list)) return;
  const fallbackRank = (u, idx) => {
    const pIdx = PREFERRED_UNIT_SEQUENCE.indexOf(String(u.code || '').toUpperCase());
    return pIdx !== -1 ? (pIdx + 1) : (100 + idx);
  };
  list.sort((a, b) => {
    const sa = (a && Number.isFinite(Number(a.sortOrder)) && Number(a.sortOrder) > 0) ? Number(a.sortOrder) : fallbackRank(a, list.indexOf(a));
    const sb = (b && Number.isFinite(Number(b.sortOrder)) && Number(b.sortOrder) > 0) ? Number(b.sortOrder) : fallbackRank(b, list.indexOf(b));
    if (sa !== sb) return sa - sb;
    return fallbackRank(a, list.indexOf(a)) - fallbackRank(b, list.indexOf(b));
  });
  list.forEach((u, idx) => { if (u) u.sortOrder = idx + 1; });
}

function normalizeUnitsListStatus(list) {
  if (!Array.isArray(list)) return;
  list.forEach(u => {
    if (u) u.status = u.status === 'Inactive' ? 'Inactive' : 'Active';
  });
  sortUnitsBySerialOrder(list);
}

function syncNewUnitAutoName() {
  const nameEl = document.getElementById('nu-name');
  if (!nameEl || (nameEl.dataset && nameEl.dataset.manual === '1' && nameEl.value.trim())) return;
  const prefix = (document.getElementById('nu-type')?.value || 'SEH').trim().toUpperCase();
  const city = (document.getElementById('nu-city')?.value || '').trim().toUpperCase();
  nameEl.value = city ? `${prefix}-${city}` : '';
}

function populateUnitHeadSelect(selectId, matchedUserId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const users = (state.users || []).filter(Boolean);
  const opts = [
    '<option value="__NEW__">+ Add New Employee as Unit Head</option>',
    ...users.map(usr => {
      const full = `${usr.fname || ''} ${usr.lname || ''}`.trim();
      const emp = usr.empId || usr.id || '';
      const unitInfo = usr.unit && usr.unit !== 'ALL' ? usr.unit : (roleDisplayNames[usr.role] || usr.role);
      return `<option value="${escSlideHtml(usr.id)}">${escSlideHtml(full)} (${escSlideHtml(emp)} &bull; ${escSlideHtml(unitInfo)})</option>`;
    })
  ];
  sel.innerHTML = opts.join('');
  sel.value = (matchedUserId && users.some(u => u.id === matchedUserId)) ? matchedUserId : '__NEW__';
}

function onUnitHeadSelectChange(prefix) {
  const sel = document.getElementById(`${prefix}-head-select`);
  const nameEl = document.getElementById(`${prefix}-head`);
  const empEl = document.getElementById(`${prefix}-head-empid`);
  const emailEl = document.getElementById(`${prefix}-head-email`);
  if (!sel || !nameEl || !empEl || !emailEl) return;
  const val = sel.value;
  if (!val || val === '__NEW__') {
    if (prefix === 'nu') {
      nameEl.value = '';
      empEl.value = '';
      emailEl.value = '';
    }
    return;
  }
  const usr = (state.users || []).find(u => u.id === val);
  if (usr) {
    nameEl.value = `${usr.fname || ''} ${usr.lname || ''}`.trim();
    empEl.value = usr.empId || usr.id || '';
    emailEl.value = usr.email || '';
  }
}

function openAddUnitModal() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can add hospital units.');
    return;
  }
  const ids = ['nu-code', 'nu-name', 'nu-city', 'nu-state', 'nu-head', 'nu-head-empid', 'nu-head-email', 'nu-sort'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; if (el.dataset) delete el.dataset.manual; }
  });
  const err = document.getElementById('nu-err');
  if (err) err.classList.add('hidden');
  populateUnitHeadSelect('nu-head-select', '__NEW__');
  openModal('add-unit-modal');
}

function upsertUnitHeadUserForUnit(unitCode, headName, headEmail, headEmpId, selectedUserId) {
  const cleanName = String(headName || '').trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const fname = parts[0] || 'Unit';
  const lname = parts.slice(1).join(' ') || 'Head';
  const cleanEmail = String(headEmail || '').trim().toLowerCase();
  const cleanEmpId = String(headEmpId || '').trim();

  let targetUser = null;
  if (selectedUserId && selectedUserId !== '__NEW__') {
    targetUser = (state.users || []).find(u => u.id === selectedUserId);
  }
  if (!targetUser && cleanEmpId) {
    targetUser = (state.users || []).find(u => String(u.empId || u.id).toUpperCase() === cleanEmpId.toUpperCase());
  }
  if (!targetUser && cleanEmail) {
    targetUser = (state.users || []).find(u => String(u.email || '').toLowerCase() === cleanEmail);
  }

  if (targetUser) {
    targetUser.fname = fname;
    targetUser.lname = lname;
    if (cleanEmail) targetUser.email = cleanEmail;
    if (cleanEmpId) targetUser.empId = cleanEmpId;
    if (targetUser.role === 'unit_head' || !targetUser.unit || targetUser.unit === 'ALL') {
      const existing = getUserAssignedUnitCodes(targetUser);
      const nextAssigned = existing === null
        ? [unitCode]
        : Array.from(new Set([...existing, unitCode]));
      targetUser.assignedUnits = nextAssigned;
      if (!targetUser.unit || targetUser.unit === 'ALL') targetUser.unit = unitCode;
    }
    targetUser.excludeFromOrgChart = false;
    return targetUser;
  }

  const newUid = cleanEmpId || ('UH-' + unitCode + '-' + Date.now().toString().slice(-4));
  const newUser = {
    id: newUid,
    empId: cleanEmpId || newUid,
    fname,
    lname,
    email: cleanEmail,
    role: 'unit_head',
    unit: unitCode,
    assignedUnits: [unitCode],
    dept: `${unitCode} Unit Operations`,
    pass: 'sankara123',
    canViewGraphs: true,
    excludeFromOrgChart: false
  };
  if (!Array.isArray(state.users)) state.users = [];
  state.users.push(newUser);
  return newUser;
}

function saveNewUnit() {
  const code = document.getElementById('nu-code').value.trim().toUpperCase();
  const prefix = document.getElementById('nu-type').value;
  const customName = (document.getElementById('nu-name')?.value || '').trim().toUpperCase();
  const city = document.getElementById('nu-city').value.trim();
  const st = document.getElementById('nu-state').value.trim();
  const selectedUserId = document.getElementById('nu-head-select')?.value || '__NEW__';
  const head = document.getElementById('nu-head').value.trim();
  const headEmpId = (document.getElementById('nu-head-empid')?.value || '').trim();
  const headEmail = (document.getElementById('nu-head-email')?.value || '').trim();
  const err = document.getElementById('nu-err');

  if (!code || code.length < 2 || !city || !st) {
    err.textContent = 'Please enter Unit Code (2-6 chars), City, and State.';
    err.classList.remove('hidden');
    return;
  }
  if (!head || !headEmpId || !headEmail) {
    err.textContent = 'Please select an existing member or enter Unit Head Name, Employee ID, and Email ID.';
    err.classList.remove('hidden');
    return;
  }
  if (state.units.some(u => u.code === code)) {
    err.textContent = 'Unit Code "' + code + '" already exists in the network.';
    err.classList.remove('hidden');
    return;
  }

  const linkedUser = upsertUnitHeadUserForUnit(code, head, headEmail, headEmpId, selectedUserId);
  const reqSort = parseInt(document.getElementById('nu-sort')?.value || '', 10);
  const prefIdx = PREFERRED_UNIT_SEQUENCE.indexOf(code);
  const newUnit = {
    code,
    prefix,
    name: customName || (prefix + '-' + city.toUpperCase()),
    city,
    state: st,
    head: `${linkedUser.fname} ${linkedUser.lname}`.trim(),
    headEmpId: linkedUser.empId || headEmpId,
    headEmail: linkedUser.email || headEmail,
    sortOrder: (!isNaN(reqSort) && reqSort > 0) ? reqSort : (prefIdx !== -1 ? prefIdx + 1 : state.units.length + 1),
    status: 'Active',
    custom: true
  };
  if (!isNaN(reqSort) && reqSort > 0) {
    const pos = Math.max(0, Math.min(state.units.length, reqSort - 1));
    state.units.splice(pos, 0, newUnit);
    state.units.forEach((u, idx) => { u.sortOrder = idx + 1; });
  } else {
    state.units.push(newUnit);
    sortUnitsBySerialOrder(state.units);
  }
  state.reports[code + '|Oct 2026'] = buildEmptyReport(newUnit);

  logAuditEvent({
    action: 'UNIT_ADDED',
    category: 'UNIT_MGMT',
    details: `Dynamically added new hospital unit ${newUnit.name} with Unit Head ${newUnit.head} (${newUnit.headEmpId}).`,
    target: newUnit.name,
    severity: 'SUCCESS',
    diff: `Code: ${newUnit.code} | City: ${newUnit.city} | State: ${newUnit.state} | Head: ${newUnit.head} | Email: ${newUnit.headEmail}`,
    undoData: { type: 'unit_remove_created', unitCode: newUnit.code }
  });

  saveState(true);
  populateUnitDropdowns();
  populateDirectiveFilterUnits();
  populateQuickLoginPills();
  closeModal('add-unit-modal');
  showToast('Added Unit #' + state.units.length + ': ' + newUnit.name + ' (' + newUnit.state + ')');
  if (state.tab === 'admin') renderAdminTable();
  if (state.tab === 'users') renderUsersTable();
  if (state.tab === 'network') renderNetwork();
  if (typeof renderOrgChart === 'function') renderOrgChart();
}

function toggleUnitStatus(code) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can change hospital unit status.');
    return;
  }
  const targetUnit = state.units.find(u => u.code === code);
  if (!targetUnit) return;

  const currentlyActive = isUnitActive(targetUnit);
  if (currentlyActive) {
    if (getActiveUnits().length <= 1) {
      alert('At least 1 active unit must remain in the network.');
      return;
    }
    if (!confirm(`Mark ${targetUnit.name} (${targetUnit.code}) as Inactive?\n\nIts historical data and users remain preserved safely, and it will stay hidden from active matrices until reactivated.`)) {
      return;
    }
    targetUnit.status = 'Inactive';
    if (state.unitCode === code) {
      const nextActive = getActiveUnits()[0];
      if (nextActive) state.unitCode = nextActive.code;
    }
  } else {
    targetUnit.status = 'Active';
  }

  const prevStatus = currentlyActive ? 'Active' : 'Inactive';
  const isNowActive = targetUnit.status === 'Active';
  logAuditEvent({
    action: isNowActive ? 'UNIT_REACTIVATED' : 'UNIT_DEACTIVATED',
    category: 'UNIT_MGMT',
    details: `${isNowActive ? 'Activated' : 'Marked Inactive'} hospital unit ${targetUnit.name} (${code}).`,
    target: `${code} • ${targetUnit.name}`,
    severity: isNowActive ? 'SUCCESS' : 'WARNING',
    diff: `Status: ${isNowActive ? 'Inactive -> Active' : 'Active -> Inactive'}`,
    undoData: { type: 'unit_status_restore', unitCode: code, prevStatus }
  });

  saveState(true);
  populateUnitDropdowns();
  populateDirectiveFilterUnits();
  renderAdminTable();
  if (typeof renderOrgChart === 'function') renderOrgChart();
  if (typeof renderSubmissionReminderBanner === 'function') renderSubmissionReminderBanner();
  if (state.tab === 'network') renderNetwork();
  showToast(`Unit ${targetUnit.name} marked ${targetUnit.status}.`);
}

function refreshAfterUnitOrderChange(auditMsg, prevUnitsSnap) {
  saveState(true);
  renderAdminTable();
  populateUnitDropdowns();
  populateDirectiveFilterUnits();
  populateQuickLoginPills();
  if (typeof renderOrgChart === 'function') renderOrgChart();
  if (typeof renderNetwork === 'function' && state.tab === 'network') renderNetwork();
  if (typeof renderFocusAreasDashboard === 'function' && state.tab === 'focus') renderFocusAreasDashboard();
  if (auditMsg) {
    logAuditEvent({
      action: 'UNIT_ORDER_UPDATED',
      category: 'UNIT_MANAGEMENT',
      details: auditMsg,
      target: 'Hospital Unit Serial Order',
      severity: 'INFO',
      undoData: prevUnitsSnap ? { type: 'users_bulk_restore', prevUnits: prevUnitsSnap, prevUsers: cloneAuditSnapshot(state.users) } : undefined
    });
  }
}

function setUnitSerialNumber(unitCode, rawPos) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can reorder units.');
    return;
  }
  const curIdx = state.units.findIndex(u => u.code === unitCode);
  if (curIdx === -1) return;
  const targetPos = Math.max(1, Math.min(state.units.length, parseInt(rawPos, 10) || (curIdx + 1))) - 1;
  if (targetPos === curIdx) {
    renderAdminTable();
    return;
  }
  const prevUnitsSnap = cloneAuditSnapshot(state.units);
  const [moved] = state.units.splice(curIdx, 1);
  state.units.splice(targetPos, 0, moved);
  state.units.forEach((u, i) => { u.sortOrder = i + 1; });
  refreshAfterUnitOrderChange(`Super Admin moved ${unitCode} to Serial #${targetPos + 1}.`, prevUnitsSnap);
  showToast(`${unitCode} moved to Serial #${targetPos + 1}`);
}

function moveUnitSerialOrder(unitCode, delta) {
  const curIdx = state.units.findIndex(u => u.code === unitCode);
  if (curIdx === -1) return;
  setUnitSerialNumber(unitCode, curIdx + 1 + delta);
}

function renderAdminTable() {
  sortUnitsBySerialOrder(state.units);
  const totalU = state.units.length;
  document.getElementById('admin-unit-table').innerHTML = state.units.map((u, idx) => {
    const active = isUnitActive(u);
    const statusPill = active
      ? '<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold">Active</span>'
      : '<span class="bg-slate-200 text-slate-600 border border-slate-300 px-2 py-0.5 rounded-full text-[10px] font-extrabold">Inactive</span>';
    const toggleBtn = active
      ? `<button type="button" onclick="toggleUnitStatus('${u.code}')" class="text-amber-700 hover:text-amber-800 hover:underline font-bold">Make Inactive</button>`
      : `<button type="button" onclick="toggleUnitStatus('${u.code}')" class="text-emerald-700 hover:text-emerald-800 hover:underline font-extrabold">Activate</button>`;
    return `
    <tr class="${active ? '' : 'bg-slate-50/80 opacity-75'}">
      <td class="p-3 whitespace-nowrap">
        <div class="inline-flex items-center gap-1">
          <input type="number" min="1" max="${totalU}" value="${idx + 1}" onchange="setUnitSerialNumber('${u.code}', this.value)" title="Set Serial Number (1-${totalU})" class="w-12 text-center bg-slate-50 border border-slate-300 rounded-lg py-1 px-1 text-xs font-extrabold text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400">
          <div class="flex flex-col leading-none">
            <button type="button" onclick="moveUnitSerialOrder('${u.code}', -1)" ${idx === 0 ? 'disabled' : ''} title="Move Up" class="text-[10px] px-1 text-slate-400 hover:text-orange-600 disabled:opacity-30"><i class="fa-solid fa-caret-up"></i></button>
            <button type="button" onclick="moveUnitSerialOrder('${u.code}', 1)" ${idx === totalU - 1 ? 'disabled' : ''} title="Move Down" class="text-[10px] px-1 text-slate-400 hover:text-orange-600 disabled:opacity-30"><i class="fa-solid fa-caret-down"></i></button>
          </div>
        </div>
      </td>
      <td class="p-3 font-mono font-extrabold ${active ? 'text-orange-600' : 'text-slate-400'}">${escSlideHtml(u.code)}</td>
      <td class="p-3 font-extrabold text-slate-900">${escSlideHtml(u.name)}</td>
      <td class="p-3">${escSlideHtml(u.city)}</td>
      <td class="p-3 text-slate-600">${escSlideHtml(u.head)}</td>
      <td class="p-3">${u.custom ? '<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] font-bold">Added Unit</span>' : '<span class="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-[10px] font-bold">Core 14</span>'}</td>
      <td class="p-3">${statusPill}</td>
      <td class="p-3 text-right whitespace-nowrap">
        <button type="button" onclick="openEditUnitModal('${u.code}')" class="text-orange-600 hover:text-orange-700 hover:underline font-bold mr-3">Edit Unit</button>
        <button type="button" onclick="openUnitFromNetwork('${u.code}')" class="text-blue-600 hover:underline font-bold mr-3">View Deck</button>
        ${toggleBtn}
      </td>
    </tr>`;
  }).join('');
}


// ==================== SUPERADMIN UNIT & ROSTER MANAGEMENT ====================
function openEditUnitModal(unitCode) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can modify hospital unit details.');
    return;
  }
  const u = state.units.find(x => x.code === unitCode);
  if (!u) return;

  const matchedUser = (state.users || []).find(usr => {
    if (usr.role !== 'unit_head') return false;
    const assigned = getUserAssignedUnitCodes(usr);
    const hasUnit = assigned === null ? false : assigned.includes(unitCode);
    if (!hasUnit && usr.unit !== unitCode) return false;
    const full = `${usr.fname || ''} ${usr.lname || ''}`.trim().toLowerCase();
    return !u.head || full === String(u.head).trim().toLowerCase();
  }) || (state.users || []).find(usr => usr.role === 'unit_head' && (usr.unit === unitCode || (Array.isArray(usr.assignedUnits) && usr.assignedUnits.includes(unitCode))));

  document.getElementById('eu-code').value = u.code;
  document.getElementById('eu-name').value = u.name;
  const euSortEl = document.getElementById('eu-sort');
  if (euSortEl) euSortEl.value = u.sortOrder || (state.units.findIndex(x => x.code === unitCode) + 1);
  document.getElementById('eu-city').value = u.city;
  document.getElementById('eu-state').value = u.state;
  populateUnitHeadSelect('eu-head-select', matchedUser ? matchedUser.id : '__NEW__');
  document.getElementById('eu-head').value = matchedUser ? `${matchedUser.fname || ''} ${matchedUser.lname || ''}`.trim() : (u.head || '');
  document.getElementById('eu-head-empid').value = (matchedUser && (matchedUser.empId || matchedUser.id)) || u.headEmpId || '';
  document.getElementById('eu-head-email').value = (matchedUser && matchedUser.email) || u.headEmail || '';

  openModal('edit-unit-modal');
}

function saveEditUnitFromModal() {
  if (!isSuperAdminUser(state.currentUser)) return;

  const code = document.getElementById('eu-code').value;
  const name = document.getElementById('eu-name').value.trim();
  const city = document.getElementById('eu-city').value.trim();
  const st = document.getElementById('eu-state').value.trim();
  const selectedUserId = document.getElementById('eu-head-select')?.value || '__NEW__';
  const headRaw = document.getElementById('eu-head').value.trim();
  const headEmpId = (document.getElementById('eu-head-empid')?.value || '').trim();
  const headEmail = (document.getElementById('eu-head-email')?.value || '').trim();

  if (!name || !city || !st || !headRaw || !headEmpId || !headEmail) {
    alert('Please complete Unit Name, City, State, Unit Head Name, Employee ID, and Email ID.');
    return;
  }

  const u = state.units.find(x => x.code === code);
  if (!u) return;

  const prevUnitSnap = cloneAuditSnapshot(u);
  const prevHead = u.head;
  const cleanHeadName = headRaw.split('(')[0].trim();
  const linkedUser = upsertUnitHeadUserForUnit(code, cleanHeadName, headEmail, headEmpId, selectedUserId);

  u.name = name;
  u.city = city;
  u.state = st;
  u.head = `${linkedUser.fname} ${linkedUser.lname}`.trim();
  u.headEmpId = linkedUser.empId || headEmpId;
  u.headEmail = linkedUser.email || headEmail;
  const reqSortEdit = parseInt(document.getElementById('eu-sort')?.value || '', 10);
  if (!isNaN(reqSortEdit) && reqSortEdit > 0) {
    const curIdx = state.units.findIndex(x => x.code === code);
    const targetIdx = Math.max(0, Math.min(state.units.length - 1, reqSortEdit - 1));
    if (curIdx !== -1 && targetIdx !== curIdx) {
      const [moved] = state.units.splice(curIdx, 1);
      state.units.splice(targetIdx, 0, moved);
    }
    state.units.forEach((x, idx) => { x.sortOrder = idx + 1; });
  }

  logAuditEvent({
    action: 'UNIT_MODIFIED_BY_SUPERADMIN',
    category: 'UNIT_MANAGEMENT',
    details: 'Super Admin updated hospital details for ' + code + ' (' + name + '). Head: ' + prevHead + ' -> ' + u.head,
    target: code + ' &bull; ' + name,
    severity: 'WARNING',
    diff: 'Name: ' + name + ' | City: ' + city + ' | State: ' + st + ' | Head: ' + u.head + ' (' + u.headEmpId + ', ' + u.headEmail + ')',
    undoData: { type: 'unit_snapshot', unitCode: code, prevUnit: prevUnitSnap }
  });

  saveState(true);
  closeModal('edit-unit-modal');
  renderAdminTable();
  if (typeof renderUsersTable === 'function') renderUsersTable();
  renderOrgChart();
  populateUnitDropdowns();
  populateQuickLoginPills();
  showToast('Unit ' + code + ' updated successfully by Super Admin.');
}

function resetToOfficialRoster() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can reset the roster.');
    return;
  }
  if (!confirm('Reset units and unit heads to the official verified roster? Any custom additions will be retained.')) return;

  const prevUnitsSnap = cloneAuditSnapshot(state.units);
  const prevUsersSnap = cloneAuditSnapshot(state.users);

  // Merge official units without dropping custom units
  const customUnits = state.units.filter(u => u.custom);
  state.units = JSON.parse(JSON.stringify(DEFAULT_UNITS)).concat(customUnits);
  normalizeUnitsListStatus(state.units);

  // Merge official users without dropping newly created users
  const nonDefaultUsers = state.users.filter(u => !DEFAULT_USERS.some(du => du.id === u.id));
  state.users = JSON.parse(JSON.stringify(DEFAULT_USERS)).concat(nonDefaultUsers);

  saveState();
  renderAdminTable();
  renderUsersTable();
  renderOrgChart();
  populateQuickLoginPills();
  populateUnitDropdowns();

  logAuditEvent({
    action: 'ROSTER_RESET_TO_OFFICIAL',
    category: 'SYSTEM_CONFIG',
    details: 'Super Admin synced platform roster with official 17 Unit Heads and 14 baseline units.',
    target: 'SEF Enterprise Roster',
    severity: 'WARNING',
    undoData: { type: 'users_bulk_restore', prevUnits: prevUnitsSnap, prevUsers: prevUsersSnap }
  });

  showToast('Platform refreshed to official verified roster!');
}
