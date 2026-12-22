// ==================== 12. PPTX EXPORT (7 BRANDED SLIDES) ====================
function loadImgBase64(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      try { resolve(c.toDataURL('image/png')); } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function exportPPTX() {
  await ensureVendorLib('pptxgen');
  if (typeof PptxGenJS === 'undefined') {
    alert('PPTX library is loading or blocked offline. Please ensure access to CDN.');
    return;
  }
  const ov = document.getElementById('pptx-overlay');
  ov.classList.add('show');

  try {
    const u = state.units.find(x => x.code === state.unitCode) || state.units[0];
    const r = getReport(u.code, state.month);
    const prevActionsPptx = getEffectivePrevActions(u.code, state.month);
    let includeEmptyPrev = true;
    if (prevActionsPptx.length === 0 && typeof confirm === 'function') {
      includeEmptyPrev = confirm('No pending Previous Month Action Plans found for this unit.\n\nClick OK to include a blank Previous Month Action Plan slide, or Cancel to skip it in the PPTX export.');
    }

    const chunkPptx = (arr, size) => {
      const out = [];
      for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
      return out;
    };
    const prevChunks = prevActionsPptx.length > 0 ? chunkPptx(prevActionsPptx, 6) : (includeEmptyPrev ? [[]] : []);
    const wellList = (r.well && r.well.length) ? r.well : [`Operational highlights pending entry for ${state.month}.`];
    const wellChunks = chunkPptx(wellList, 4);
    const wrongList = (r.wrong && r.wrong.length) ? r.wrong : [`Setbacks & root causes pending entry for ${state.month}.`];
    const wrongChunks = chunkPptx(wrongList, 4);
    const nextListPptx = (r.nextActions && r.nextActions.length) ? r.nextActions : [];
    const nextChunks = nextListPptx.length > 0 ? chunkPptx(nextListPptx, 6) : [[]];
    const totalSlides = 1 + prevChunks.length + 1 + 1 + wellChunks.length + wrongChunks.length + nextChunks.length;
    let slideNum = 1;

    const darkLogoSrc = (state.config && state.config.darkLogo) || 'sankara_logo_white_text.png';
    const lightLogoSrc = (state.config && state.config.lightLogo) || 'sankara_logo_official.png';
    const [logoDarkBg, logoLightBg] = await Promise.all([
      loadImgBase64(darkLogoSrc),
      loadImgBase64(lightLogoSrc)
    ]);

    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    pptx.title = u.name + ' - Monthly Review (' + state.month + ')';
    pptx.author = 'Sankara Eye Foundation, India';

    const NAVY = '0B192C', ORANGE = 'F58220', LIGHT = 'F8FAFC', WHITE = 'FFFFFF';
    const exportStamp = typeof formatRealtimeDateTime === 'function' ? formatRealtimeDateTime(new Date()) : new Date().toLocaleString();

    function addHeaderFooter(slide, sNum, title, subtitle) {
      slide.addShape(pptx.ShapeType.rect, { x:0, y:0, w:10, h:0.85, fill:{color:WHITE}, line:{color:'E2E8F0', width:0.75} });
      slide.addShape(pptx.ShapeType.rect, { x:0, y:0, w:0.12, h:0.85, fill:{color:ORANGE} });
      slide.addText(title, { x:0.28, y:0.12, w:7.2, h:0.35, fontSize:15, bold:true, color:NAVY });
      slide.addText(subtitle, { x:0.28, y:0.47, w:7.2, h:0.25, fontSize:9.5, color:'64748B' });
      if (logoLightBg) slide.addImage({ data: logoLightBg, x:8.22, y:0.17, w:1.60, h:0.50 });
      slide.addShape(pptx.ShapeType.rect, { x:0, y:5.25, w:10, h:0.375, fill:{color:NAVY} });
      slide.addText(`Sankara Eye Foundation, India  |  ${u.name}  |  ${state.month}  |  Generated: ${exportStamp}`, { x:0.3, y:5.3, w:7.9, h:0.25, fontSize:8, color:'CBD5E1' });
      slide.addText(`Slide ${sNum} of ${totalSlides}`, { x:8.5, y:5.3, w:1.2, h:0.25, fontSize:8.5, bold:true, color:ORANGE, align:'right' });
    }

    // SLIDE 1: COVER
    const sCover = pptx.addSlide();
    slideNum++;
    sCover.background = { color: NAVY };
    sCover.addShape(pptx.ShapeType.rect, { x:0, y:0, w:0.18, h:5.625, fill:{color:ORANGE} });
    if (logoDarkBg) sCover.addImage({ data: logoDarkBg, x:0.6, y:0.55, w:3.20, h:1.00 });
    sCover.addText('PRESIDENT MONTHLY OPERATIONAL REVIEW', { x:0.6, y:1.95, w:8.5, h:0.35, fontSize:12, bold:true, color:ORANGE, charSpacing:2 });
    sCover.addText(u.name, { x:0.6, y:2.35, w:8.8, h:0.7, fontSize:32, bold:true, color:WHITE });
    sCover.addText(`${u.city}, ${u.state}  •  Review Period: ${state.month}`, { x:0.6, y:3.1, w:8.5, h:0.4, fontSize:14, color:'CBD5E1' });
    sCover.addShape(pptx.ShapeType.roundRect, { x:0.6, y:3.9, w:8.8, h:0.95, fill:{color:'132642'}, line:{color:'1E3A5F', width:1} });
    sCover.addText(`Unit Head: ${u.head}   |   Status: ${r.status}   |   Submitted: ${r.submittedDate}`, { x:0.85, y:4.08, w:8.3, h:0.32, fontSize:12, bold:true, color:WHITE });
    sCover.addText(`Generated Live: ${exportStamp}`, { x:0.85, y:4.44, w:8.3, h:0.25, fontSize:9.5, color:'FDBA74' });

    // SLIDE 2+: PREVIOUS ACTION PLAN (REVIEW SLIDE 1)
    prevChunks.forEach((chunk, ci) => {
      const s1 = pptx.addSlide();
      s1.background = { color: LIGHT };
      const titleSuffix = prevChunks.length > 1 ? ` (Part ${ci + 1}/${prevChunks.length})` : '';
      addHeaderFooter(s1, slideNum++, `Slide 1: Previous Month Action Plan — Closure Review${titleSuffix}`, 'Rolling Accountability Loop: Pending / Delayed items (>2 months escalated automatically)');
      const rowOffset = ci * 6;
      const prevRows = [
        [{text:'#', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Action Item', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Owner', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Target', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Status', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Remarks', options:{bold:true, fill:NAVY, color:WHITE}}],
        ...(chunk.length > 0
          ? chunk.map((a, i) => {
              const stNorm = normalizeUnifiedActionStatus(a.status);
              const mWord = a.monthsOpen === 1 ? 'month' : 'months';
              const metaBits = [];
              if (a.originMonth) metaBits.push(`From ${a.originMonth}`);
              if (stNorm !== 'Closed' && a.monthsOpen) metaBits.push(`Pending ${a.monthsOpen} ${mWord}`);
              if (a.isDelayed && stNorm === 'In Progress') metaBits.push('Delayed');
              const stColor = stNorm === 'Closed' ? '15803D' : stNorm === 'Submitted for Review' ? '6D28D9' : stNorm === 'In Progress' ? 'B45309' : '475569';
              return [
                String(rowOffset + i + 1),
                a.item + (metaBits.length ? ` (${metaBits.join(' • ')})` : ''),
                a.owner,
                a.due,
                { text: stNorm + (a.isDelayed && stNorm === 'In Progress' ? ' (Delayed)' : ''), options: { bold:true, color: stColor } },
                a.remarks || '—'
              ];
            })
          : [['—', 'No prior-month or carried-over action plans pending.', '—', '—', '—', '—']])
      ];
      s1.addTable(prevRows, { x:0.35, y:1.1, w:9.3, colW:[0.4,3.2,1.5,1.1,1.0,2.1], fontSize:9.5, border:{pt:0.5, color:'CBD5E1'}, fill:WHITE, valign:'middle', rowH:0.55 });
    });

    // SLIDE 3: VOLUME KPIs + LINE CHART
    const ctx = getActiveYearContext();
    const visYears = ctx.visibleYears;
    const yi = ctx.yearIdx;
    const prevYi = Math.max(0, yi - 1);
    const colWArr = [1.05, ...visYears.map(() => Number((2.85 / Math.max(1, visYears.length)).toFixed(2))), 0.62, 0.54, 0.54];
    const fmtVal = (v, dec) => (v === null || v === undefined || isNaN(Number(v))) ? '—' : (dec ? Number(v).toFixed(1) : Number(v).toLocaleString());
    const fmtYoy = (arr) => {
      if (yi === 0 || arr[yi] == null || arr[prevYi] == null) return '—';
      return (((arr[yi] - arr[prevYi]) / Math.max(1, arr[prevYi])) * 100).toFixed(1) + '%';
    };
    const fmtAchPptx = (actV, budV) => {
      const pct = computePercentAchievedVal(actV, budV);
      return pct == null ? '—' : pct.toFixed(1) + '%';
    };

    const s2 = pptx.addSlide();
    s2.background = { color: LIGHT };
    addHeaderFooter(s2, slideNum++, `Slide 2: Volume KPIs — ${visYears.length}-Year Same-Month Trend`, `${visYears[0]} to ${ctx.activeFy} Comparison (with Budget & % Achieved)`);
    const volTbl = [
      ['KPI', ...visYears.slice(0, -1), 'Budget', `${visYears[yi]} Act`, '% Ach.', 'YoY %'].map(h => ({text:h, options:{bold:true, fill:NAVY, color:WHITE, align:h==='KPI'?'left':'right'}})),
      ...[
        ['Paying OP (OPD)', r.vol.op, r.budget?.vol?.op?.[yi] ?? null, false],
        ['New OP', r.vol.newOp, r.budget?.vol?.newOp?.[yi] ?? null, false],
        ['Paying IP Surgeries', r.vol.ip, r.budget?.vol?.ip?.[yi] ?? null, false],
        ['Non-Paying (GoV)', r.vol.gov, r.budget?.vol?.gov?.[yi] ?? null, false],
        ['Camps', r.vol.camps || YEARS.map(() => null), r.budget?.vol?.camps?.[yi] ?? null, false],
        ['Camp Prod (Surg/Camp)', (r.vol.campProd || YEARS.map(() => null)).map(v => v == null ? null : Math.round(Number(v))), r.budget?.vol?.campProd?.[yi] ?? null, false]
      ].map(([lbl, arr, budV, isDec]) => {
        const prevSliced = arr.slice(0, yi);
        const yoy = fmtYoy(arr);
        const ach = fmtAchPptx(arr[yi], budV);
        return [{text:lbl, options:{bold:true}}, ...prevSliced.map(v=>({text:fmtVal(v, isDec), options:{align:'right', fill:WHITE}})), {text:fmtVal(budV, isDec), options:{align:'right', fill:'FFFBF5'}}, {text:fmtVal(arr[yi], isDec), options:{align:'right', bold:true, fill:'FFF4EB'}}, {text:ach, options:{align:'right', bold:true}}, {text:yoy, options:{align:'right', bold:true}}];
      })
    ];
    s2.addTable(volTbl, { x:0.3, y:1.05, w:5.6, colW:colWArr, fontSize:7.8, border:{pt:0.5, color:'CBD5E1'}, fill:WHITE, rowH:0.39 });
    s2.addChart(pptx.ChartType.line, [
      { name:'Paying OP', labels:visYears, values:r.vol.op.slice(0, yi + 1).map(v => v == null ? 0 : Number(v)) },
      { name:'New OP', labels:visYears, values:r.vol.newOp.slice(0, yi + 1).map(v => v == null ? 0 : Number(v)) },
      { name:'Paying IP', labels:visYears, values:r.vol.ip.slice(0, yi + 1).map(v => v == null ? 0 : Number(v)) },
      { name:'Non-Paying (GoV)', labels:visYears, values:r.vol.gov.slice(0, yi + 1).map(v => v == null ? 0 : Number(v)) }
    ], { x:6.05, y:1.05, w:3.65, h:3.8, showLegend:true, legendPos:'b', chartColors:['1E40AF','059669','F58220','7C3AED'], lineSize:2 });

    // SLIDE 4: FINANCIALS + CHART
    const s3 = pptx.addSlide();
    s3.background = { color: LIGHT };
    const mBadgePptx = getMoneyUnitBadgeLabel();
    addHeaderFooter(s3, slideNum++, `Slide 3: Financial & Realisation Performance (${visYears[0]} to ${ctx.activeFy}) • ${mBadgePptx}`, 'OP/IP Revenue, OP/IP Realisation, Pharmacy, Optical, DBCS & Budget % Ach.');
    const finTbl = [
      ['Metric', ...visYears.slice(0, -1), 'Budget', `${visYears[yi]} Act`, '% Ach.', 'YoY %'].map(h => ({text:h, options:{bold:true, fill:NAVY, color:WHITE, align:h==='Metric'?'left':'right'}})),
      ...[
        [`OP Rev (${mBadgePptx})`, r.fin.opRev, r.budget?.fin?.opRev?.[yi] ?? null, true],
        ['OP Real (₹)', r.fin.opReal, r.budget?.fin?.opReal?.[yi] ?? null, false],
        [`IP Rev (${mBadgePptx})`, r.fin.ipRev, r.budget?.fin?.ipRev?.[yi] ?? null, true],
        ['IP Real (₹)', r.fin.ipReal, r.budget?.fin?.ipReal?.[yi] ?? null, false],
        [`Pharm (${mBadgePptx})`, r.fin.pharm, r.budget?.fin?.pharm?.[yi] ?? null, true],
        [`Optical (${mBadgePptx})`, r.fin.opt, r.budget?.fin?.opt?.[yi] ?? null, true],
        [`DBCS (${mBadgePptx})`, r.fin.dbcs || YEARS.map(() => null), r.budget?.fin?.dbcs?.[yi] ?? null, true]
      ].map(([lbl, arr, budV, isMoney]) => {
        const prevSliced = arr.slice(0, yi);
        const yoy = fmtYoy(arr);
        const ach = fmtAchPptx(arr[yi], budV);
        return [{text:lbl, options:{bold:true}}, ...prevSliced.map(v=>({text:isMoney ? formatMoneyValue(v, false) : fmtVal(v, false), options:{align:'right', fill:WHITE}})), {text:isMoney ? formatMoneyValue(budV, false) : fmtVal(budV, false), options:{align:'right', fill:'FFFBF5'}}, {text:isMoney ? formatMoneyValue(arr[yi], false) : fmtVal(arr[yi], false), options:{align:'right', bold:true, fill:'FFF4EB'}}, {text:ach, options:{align:'right', bold:true}}, {text:yoy, options:{align:'right', bold:true}}];
      })
    ];
    s3.addTable(finTbl, { x:0.3, y:1.05, w:5.6, colW:colWArr, fontSize:7.8, border:{pt:0.5, color:'CBD5E1'}, fill:WHITE, rowH:0.36 });
    s3.addChart(pptx.ChartType.line, [
      { name:`IP Rev (${mBadgePptx})`, labels:visYears, values:r.fin.ipRev.slice(0, yi + 1).map(v => v == null ? 0 : (convertLakhsToDisplayNumber(v) ?? 0)) },
      { name:`OP Rev (${mBadgePptx})`, labels:visYears, values:r.fin.opRev.slice(0, yi + 1).map(v => v == null ? 0 : (convertLakhsToDisplayNumber(v) ?? 0)) },
      { name:`Pharm (${mBadgePptx})`, labels:visYears, values:r.fin.pharm.slice(0, yi + 1).map(v => v == null ? 0 : (convertLakhsToDisplayNumber(v) ?? 0)) },
      { name:`Optical (${mBadgePptx})`, labels:visYears, values:r.fin.opt.slice(0, yi + 1).map(v => v == null ? 0 : (convertLakhsToDisplayNumber(v) ?? 0)) },
      { name:`DBCS (${mBadgePptx})`, labels:visYears, values:(r.fin.dbcs || YEARS.map(() => null)).slice(0, yi + 1).map(v => v == null ? 0 : (convertLakhsToDisplayNumber(v) ?? 0)) }
    ], { x:6.05, y:1.05, w:3.65, h:3.8, showLegend:true, legendPos:'b', chartColors:['0B192C','F58220','059669','2563EB','DB2777'], lineSize:2 });

    // SLIDE 5+: WHAT WENT WELL
    wellChunks.forEach((chunk, ci) => {
      const s4 = pptx.addSlide();
      s4.background = { color: LIGHT };
      const titleSuffix = wellChunks.length > 1 ? ` (Part ${ci + 1}/${wellChunks.length})` : '';
      addHeaderFooter(s4, slideNum++, `Slide 4: What Went Well — Operational Highlights${titleSuffix}`, u.name + ' • ' + state.month);
      chunk.forEach((txt, i) => {
        s4.addShape(pptx.ShapeType.roundRect, { x:0.45, y:1.15 + i*0.95, w:9.1, h:0.8, fill:{color:WHITE}, line:{color:'BBF7D0', width:1} });
        s4.addText('✓  ' + txt, { x:0.65, y:1.22 + i*0.95, w:8.7, h:0.65, fontSize:12, color:'14532D', bold:true, valign:'middle' });
      });
    });

    // SLIDE 6+: WHAT WENT WRONG / SETBACKS
    wrongChunks.forEach((chunk, ci) => {
      const s5 = pptx.addSlide();
      s5.background = { color: LIGHT };
      const titleSuffix = wrongChunks.length > 1 ? ` (Part ${ci + 1}/${wrongChunks.length})` : '';
      addHeaderFooter(s5, slideNum++, `Slide 5: What Went Wrong / Setbacks & Root Causes${titleSuffix}`, u.name + ' • ' + state.month);
      chunk.forEach((txt, i) => {
        s5.addShape(pptx.ShapeType.roundRect, { x:0.45, y:1.15 + i*0.95, w:9.1, h:0.8, fill:{color:WHITE}, line:{color:'FCA5A5', width:1} });
        s5.addText('!  ' + txt, { x:0.65, y:1.22 + i*0.95, w:8.7, h:0.65, fontSize:12, color:'7F1D1D', bold:true, valign:'middle' });
      });
    });

    // SLIDE 7+: NEXT MONTH ACTION PLAN
    nextChunks.forEach((chunk, ci) => {
      const s6 = pptx.addSlide();
      s6.background = { color: LIGHT };
      const titleSuffix = nextChunks.length > 1 ? ` (Part ${ci + 1}/${nextChunks.length})` : '';
      addHeaderFooter(s6, slideNum++, `Slide 6: Next Month Action Plan (Becomes Slide 1 Next Cycle)${titleSuffix}`, 'Mitigation commitments, ownership & live status for next monthly review');
      const rowOffset = ci * 6;
      const nextRows = [
        [{text:'#', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Mitigation Action Item', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Owner', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Target Date', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Expected Impact', options:{bold:true, fill:NAVY, color:WHITE}}, {text:'Status', options:{bold:true, fill:NAVY, color:WHITE}}],
        ...(chunk.length > 0
          ? chunk.map((a, i) => {
              const stNorm = normalizeUnifiedActionStatus(a.status || 'Not Started');
              const stColor = stNorm === 'Closed' ? '15803D' : stNorm === 'Submitted for Review' ? '6D28D9' : stNorm === 'In Progress' ? 'B45309' : '475569';
              return [String(rowOffset + i + 1), a.item, a.owner, a.due, {text:a.impact || '—', options:{bold:true, color:ORANGE}}, {text:stNorm, options:{bold:true, color:stColor}}];
            })
          : [['—', 'No next-month action plans entered.', '—', '—', '—', '—']])
      ];
      s6.addTable(nextRows, { x:0.35, y:1.1, w:9.3, colW:[0.4,3.4,1.5,1.1,1.7,1.2], fontSize:9.5, border:{pt:0.5, color:'CBD5E1'}, fill:WHITE, valign:'middle', rowH:0.55 });
    });

    await pptx.writeFile({ fileName: `${u.name}_${state.month.replace(' ','_')}_Review.pptx` });

    logAuditEvent({
      action: 'PPTX_EXPORTED',
      category: 'DATA_REPORT',
      details: `Exported ${totalSlides}-slide branded PPTX deck for ${u.name} (${state.month}).`,
      target: u.name,
      severity: 'INFO',
      diff: `${totalSlides} Slides: Cover, Prev Actions (${prevChunks.length}), Volume, Fin, Highlights (${wellChunks.length}), Setbacks (${wrongChunks.length}), Next Actions (${nextChunks.length})`
    });

    closeModal('pptx-preview-modal');
    showToast('PPTX exported successfully!');
  } catch (err) {
    console.error(err);
    alert('PPTX Export Error: ' + err.message);
  } finally {
    ov.classList.remove('show');
  }
}

// (Initialization deferred to window.initOpExcellenceApp in 08-historical-exec-planner.js)

// ==================== 7. BEST PRACTICES & LEADERSHIP COUNCIL ADVISORY ====================
function submitDirectiveComment() {
  const dirId = document.getElementById('dd-id').value;
  const inp = document.getElementById('dd-comment-input');
  const txt = (inp ? inp.value : '').trim();
  if (!txt) return;

  const d = state.directives.find(x => x.id === dirId);
  if (!d) return;

  if (!d.comments) d.comments = [];
  const author = state.currentUser ? (state.currentUser.fname + ' ' + state.currentUser.lname) : 'Council Member';
  const role = state.currentUser ? state.currentUser.role : 'leadership_council';
  const roleName = roleDisplayNames[role] || role;

  const cObj = {
    id: 'COM-' + Date.now().toString().slice(-4),
    author: author,
    role: roleName,
    text: txt,
    time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) + ', ' + new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short' })
  };

  d.comments.push(cObj);
  inp.value = '';
  saveState();
  renderDirectiveCommentsList(d);

  logAuditEvent({
    action: 'COUNCIL_COMMENT_POSTED',
    category: 'PLANNER_TASK',
    details: 'Advisory comment posted on directive ' + d.plannerId + ': "' + txt.slice(0, 50) + '..."',
    target: d.unit + ' &bull; ' + d.plannerId,
    severity: 'INFO'
  });

  showToast('Advisory comment recorded on directive.');
}

function renderDirectiveCommentsList(d) {
  const list = document.getElementById('dd-comments-list');
  if (!list) return;
  if (!d.comments || d.comments.length === 0) {
    list.innerHTML = '<div class="text-[11px] text-slate-400 font-medium py-2 text-center bg-slate-50 rounded-xl">No advisory notes posted yet. Leadership Council &amp; Executives can post notes below.</div>';
    return;
  }

  list.innerHTML = d.comments.map(c => `
    <div class="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
      <div class="flex items-center justify-between mb-1">
        <div class="flex items-center gap-1.5">
          <strong class="text-xs text-slate-900">${c.author}</strong>
        </div>
        <div class="flex items-center gap-2"><span class="text-[10px] text-slate-400">${c.time}</span>${isSuperAdminUser(state.currentUser) ? `<button onclick="deleteDirectiveComment('${d.id}','${c.id}')" class="text-[10px] text-rose-600 font-bold hover:underline">Delete</button>` : ''}</div>
      </div>
      <p class="text-xs text-slate-700 font-medium leading-relaxed">${c.text}</p>
    </div>
  `).join('');
}

function submitReviewComment() {
  const inp = document.getElementById('review-comment-input');
  const txt = (inp ? inp.value : '').trim();
  if (!txt) return;

  const r = getReport(state.unitCode, state.month);
  if (!r.councilComments) r.councilComments = [];

  const author = state.currentUser ? (state.currentUser.fname + ' ' + state.currentUser.lname) : 'Council Member';
  const role = state.currentUser ? state.currentUser.role : 'leadership_council';
  const roleName = roleDisplayNames[role] || role;

  const cObj = {
    id: 'RCOM-' + Date.now().toString().slice(-4),
    author: author,
    role: roleName,
    text: txt,
    time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) + ', ' + new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short' })
  };

  r.councilComments.push(cObj);
  inp.value = '';
  saveState();
  renderReviewCommentsList();

  logAuditEvent({
    action: 'UNIT_REVIEW_ADVISORY_NOTE',
    category: 'DATA_REPORT',
    details: 'Leadership Council advisory observation posted for ' + state.unitCode + ' (' + state.month + ').',
    target: state.unitCode + ' &bull; Review Deck',
    severity: 'INFO'
  });

  showToast('Strategic advisory note recorded for ' + state.unitCode);
}

function renderReviewCommentsList() {
  const list = document.getElementById('review-comments-list');
  if (!list) return;
  const r = getReport(state.unitCode, state.month);
  if (!r.councilComments || r.councilComments.length === 0) {
    list.innerHTML = '<div class="text-[11px] text-slate-400 font-medium py-2 text-center bg-slate-50 rounded-xl">No council advisory observations recorded for this unit review yet.</div>';
    return;
  }

  list.innerHTML = r.councilComments.map(c => `
    <div class="p-2.5 bg-indigo-50/50 border border-indigo-100 rounded-xl">
      <div class="flex items-center justify-between mb-1">
        <div class="flex items-center gap-1.5">
          <strong class="text-xs text-slate-900">${c.author}</strong>
        </div>
        <div class="flex items-center gap-2"><span class="text-[10px] text-slate-400">${c.time}</span>${isSuperAdminUser(state.currentUser) ? `<button onclick="deleteReviewComment('${c.id}')" class="text-[10px] text-rose-600 font-bold hover:underline">Delete</button>` : ''}</div>
      </div>
      <p class="text-xs text-slate-700 font-medium leading-relaxed">${c.text}</p>
    </div>
  `).join('');
}

function canToggleBestPracticeShare(user, unitCode) {
  if (!user) return false;
  if (user.role === 'unit_head' && canUserAccessUnitCode(user, unitCode)) return true;
  if (isSuperAdminUser(user)) return true;
  return false;
}

function toggleShareBestPractice(unitCode, itemIdx, monthOverride) {
  if (!canToggleBestPracticeShare(state.currentUser, unitCode)) {
    showToast('Only the unit\'s Hospital Unit Head can share highlights to the Network.');
    return;
  }
  const targetMonth = monthOverride || (typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month);
  const r = getSingleMonthReport(unitCode, targetMonth);
  if (!r.wellShared) r.wellShared = {};
  const prevShared = r.wellShared[itemIdx] === true;
  r.wellShared[itemIdx] = !prevShared;
  r.userEdited = true;

  saveState(true);
  renderReview();
  renderBestPractices();

  const isShared = r.wellShared[itemIdx] === true;
  logAuditEvent({
    action: isShared ? 'BEST_PRACTICE_SHARED' : 'BEST_PRACTICE_UNSHARED',
    category: 'DATA_REPORT',
    details: (isShared ? 'Shared operational achievement to Network Best Practice Exchange' : 'Removed from Best Practice Exchange') + ' from ' + unitCode + ' (' + targetMonth + ').',
    target: unitCode + ' &bull; Slide 4',
    severity: 'SUCCESS',
    undoData: { type: 'bp_share_restore', unitCode, month: targetMonth, itemIdx, prevShared }
  });

  showToast(isShared ? 'Shared to all units on Best Practice Exchange!' : 'Removed from Network Best Practice Exchange.');
}

function getFYFromMonth(monthVal, monthLabel) {
  if (monthLabel) {
    const match = monthLabel.match(/FY\d{2}-\d{2}/i);
    if (match) return match[0].toUpperCase();
  }
  const parts = (monthVal || '').split(' ');
  const mMap = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  const mIdx = mMap[parts[0]] ?? 9;
  const yr = parseInt(parts[1], 10) || 2026;
  const startYr = mIdx >= 3 ? yr : yr - 1;
  return 'FY' + String(startYr).slice(-2) + '-' + String(startYr + 1).slice(-2);
}

function getBpFeedback(bpKey, seedNum) {
  if (!state.bpFeedback) state.bpFeedback = {};
  if (!state.bpFeedback[bpKey]) {
    state.bpFeedback[bpKey] = {
      baseLikes: 0,
      likes: [],
      baseRatingSum: 0,
      baseRatingCount: 0,
      ratings: {},
      adoptedUnits: []
    };
  }
  return state.bpFeedback[bpKey];
}

function getBpAdoptUnitLabel() {
  return state.currentUser && state.currentUser.unit !== 'ALL'
    ? state.currentUser.unit
    : (state.currentUser ? state.currentUser.fname : 'HQ');
}

function getBpStats(bpKey, seedNum) {
  const fb = getBpFeedback(bpKey, seedNum);
  const uid = state.currentUser ? state.currentUser.id : 'GUEST';
  const myUnit = getBpAdoptUnitLabel();

  const totalLikes = Array.isArray(fb.likes) ? fb.likes.length : 0;
  const isLiked = (fb.likes || []).includes(uid);

  const userRates = Object.values(fb.ratings || {});
  const ratingSum = userRates.reduce((a, b) => a + b, 0);
  const ratingCnt = userRates.length;
  const avgRating = ratingCnt > 0 ? (ratingSum / ratingCnt) : 0;
  const myRating = (fb.ratings && fb.ratings[uid]) || 0;

  const adoptedUnits = fb.adoptedUnits || [];
  const isAdoptedByMe = adoptedUnits.includes(myUnit);

  return { totalLikes, isLiked, avgRating, ratingCnt, myRating, adoptedUnits, isAdoptedByMe };
}

function toggleLikeBestPractice(bpKey, seedNum) {
  const fb = getBpFeedback(bpKey, seedNum);
  const uid = state.currentUser ? state.currentUser.id : 'GUEST';
  const idx = fb.likes.indexOf(uid);
  let likedNow = false;
  if (idx === -1) {
    fb.likes.push(uid);
    likedNow = true;
  } else {
    fb.likes.splice(idx, 1);
  }
  saveState();
  renderBestPractices();
  if (likedNow) {
    logAuditEvent({
      action: 'BEST_PRACTICE_LIKED',
      category: 'DATA_REPORT',
      details: 'Gave thumbs up to peer best practice [' + bpKey + '].',
      target: bpKey,
      severity: 'INFO'
    });
  }
}

function getBestPracticeMonthEntries() {
  const baseMonths = (state.config && state.config.months) || DEFAULT_CONFIG.months;
  const seen = new Set();
  const list = [];
  baseMonths.forEach(mObj => {
    if (mObj && mObj.value && !seen.has(mObj.value)) {
      seen.add(mObj.value);
      list.push(mObj);
    }
  });
  Object.keys(state.reports || {}).forEach(k => {
    const mVal = k.split('|')[1];
    if (mVal && !seen.has(mVal)) {
      seen.add(mVal);
      const fy = getFYFromMonth(mVal, '');
      list.push({ value: mVal, label: `${mVal} (${fy})` });
    }
  });
  list.sort((a, b) => {
    const sa = typeof parseMonthKeyToSeq === 'function' ? (parseMonthKeyToSeq(a.value) ?? Number.MAX_SAFE_INTEGER) : 0;
    const sb = typeof parseMonthKeyToSeq === 'function' ? (parseMonthKeyToSeq(b.value) ?? Number.MAX_SAFE_INTEGER) : 0;
    return sa - sb;
  });
  return list;
}

function getBpMonthsForFyOption(selectedFy, allEntries) {
  if (selectedFy && selectedFy !== 'ALL') {
    const fyList = typeof getMonthsForFY === 'function' ? getMonthsForFY(selectedFy) : [];
    const seen = new Set(fyList.map(m => m.value));
    const extras = (allEntries || []).filter(m => getFYFromMonth(m.value, m.label) === selectedFy && !seen.has(m.value));
    return [...fyList, ...extras];
  }
  return allEntries || [];
}

function populateBestPracticeFilters(overrideMonth) {
  const monthsCfg = getBestPracticeMonthEntries();

  // Populate FY dropdown (aligned with main header YEARS list)
  const fySel = document.getElementById('bp-fy-filter');
  if (fySel) {
    const prevFy = fySel.value || 'ALL';
    const knownFys = new Set([...YEARS].reverse());
    monthsCfg.forEach(m => knownFys.add(getFYFromMonth(m.value, m.label)));
    const fys = Array.from(knownFys);
    fySel.innerHTML = '<option value="ALL">All FYs</option>' + fys.map(f => `<option value="${f}">${typeof formatFYLabel === 'function' ? formatFYLabel(f) : f}</option>`).join('');
    if ([...fySel.options].some(o => o.value === prevFy)) fySel.value = prevFy;
  }

  const activeFy = fySel ? (fySel.value || 'ALL') : 'ALL';

  // Populate Period / Month dropdown matched strictly to selected FY
  const mSel = document.getElementById('bp-month-filter');
  if (mSel) {
    const targetM = overrideMonth !== undefined ? overrideMonth : (mSel.value || 'ALL');
    const scopedMonths = getBpMonthsForFyOption(activeFy, monthsCfg);
    const fySuffix = activeFy !== 'ALL' ? ` (${typeof formatFYLabel === 'function' ? formatFYLabel(activeFy) : activeFy})` : '';
    const qHtml = FY_PERIOD_DEFS.map(p => `<option value="${p.code}">${p.label}</option>`).join('');
    const mHtml = scopedMonths.map(m => `<option value="${m.value}">${m.value}</option>`).join('');
    mSel.innerHTML = `<option value="ALL">All Months${fySuffix}</option><optgroup label="Quarter / Half-Year">${qHtml}</optgroup><optgroup label="Specific Month${fySuffix}">${mHtml}</optgroup>`;
    mSel.value = [...mSel.options].some(o => o.value === targetM) ? targetM : 'ALL';
  }

  // Populate Unit dropdown
  const unitSel = document.getElementById('bp-unit-filter');
  if (unitSel) {
    const prevU = unitSel.value || 'ALL';
    const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
    unitSel.innerHTML = '<option value="ALL">All ' + activeUnits.length + ' Units</option>' +
      activeUnits.map(u => `<option value="${u.code}">${u.name} (${u.city})</option>`).join('');
    if ([...unitSel.options].some(o => o.value === prevU)) unitSel.value = prevU;
  }
}

function onBpFyFilterChange() {
  const fySel = document.getElementById('bp-fy-filter');
  const mSel = document.getElementById('bp-month-filter');
  const newFy = fySel ? (fySel.value || 'ALL') : 'ALL';
  let nextMonth = mSel ? (mSel.value || 'ALL') : 'ALL';

  if (newFy !== 'ALL' && nextMonth !== 'ALL' && !FY_PERIOD_DEFS.some(p => p.code === nextMonth)) {
    const curMonthFy = getFYFromMonth(nextMonth, '');
    if (curMonthFy !== newFy) {
      const mShort = String(nextMonth).split(' ')[0];
      const fyMonths = typeof getMonthsForFY === 'function' ? getMonthsForFY(newFy) : [];
      const matchingMonth = fyMonths.find(x => x.value.startsWith(mShort + ' '));
      nextMonth = matchingMonth ? matchingMonth.value : 'ALL';
    }
  }
  renderBestPractices(nextMonth);
}

function onBpMonthFilterChange() {
  const fySel = document.getElementById('bp-fy-filter');
  const mSel = document.getElementById('bp-month-filter');
  const chosenM = mSel ? (mSel.value || 'ALL') : 'ALL';

  if (fySel && chosenM !== 'ALL' && !FY_PERIOD_DEFS.some(p => p.code === chosenM)) {
    const targetFy = getFYFromMonth(chosenM, '');
    if (targetFy && fySel.value !== targetFy) {
      if (![...fySel.options].some(o => o.value === targetFy)) {
        populateBestPracticeFilters();
      }
      if ([...fySel.options].some(o => o.value === targetFy)) {
        fySel.value = targetFy;
      }
    }
  }
  renderBestPractices(chosenM);
}

function renderBestPractices(preferredMonth) {
  populateBestPracticeFilters(preferredMonth);

  const search = (document.getElementById('bp-search')?.value || '').toLowerCase();
  const fyFilter = document.getElementById('bp-fy-filter')?.value || 'ALL';
  const monthFilter = document.getElementById('bp-month-filter')?.value || 'ALL';
  const unitFilter = document.getElementById('bp-unit-filter')?.value || 'ALL';
  const sortFilter = document.getElementById('bp-sort-filter')?.value || 'LIKES';

  const monthsCfg = getBestPracticeMonthEntries();

  // Aggregate shared practices across configured & reported months & units (ONLY explicitly shared items)
  const items = [];
  const activeBpUnits = getActiveUnits();
  monthsCfg.forEach((mObj, mOrder) => {
    const fy = getFYFromMonth(mObj.value, mObj.label);
    activeBpUnits.forEach((u, uIdx) => {
      const r = getReport(u.code, mObj.value);
      (r.well || []).forEach((w, idx) => {
        const isShared = !!(r.wellShared && r.wellShared[idx] === true);
        if (isShared) {
          const bpKey = 'BP-' + u.code + '-' + mObj.value.replace(/\s+/g, '_') + '-' + idx;
          const seedNum = (uIdx + 1) * 7 + (idx + 1) * 3 + mOrder;
          const stats = getBpStats(bpKey, seedNum);
          items.push({
            id: bpKey,
            seedNum,
            idx,
            unitCode: u.code,
            unitName: u.name,
            city: u.city,
            head: u.head,
            text: w,
            date: mObj.value,
            fy,
            monthOrder: mOrder,
            stats
          });
        }
      });
    });
  });

  const filtered = items.filter(it => {
    const matchSearch = !search || it.text.toLowerCase().includes(search) || it.unitName.toLowerCase().includes(search) || it.head.toLowerCase().includes(search);
    const matchFy = fyFilter === 'ALL' || it.fy === fyFilter;
    const pDef = FY_PERIOD_DEFS.find(p => p.code === monthFilter);
    const itemMonShort = String(it.date || '').split(' ')[0];
    const matchMonth = monthFilter === 'ALL' || (pDef ? pDef.months.includes(itemMonShort) : it.date === monthFilter);
    const matchUnit = unitFilter === 'ALL' || it.unitCode === unitFilter;
    return matchSearch && matchFy && matchMonth && matchUnit;
  });

  // Sort dynamically
  filtered.sort((a, b) => {
    if (sortFilter === 'LIKES') return b.stats.totalLikes - a.stats.totalLikes || a.monthOrder - b.monthOrder;
    if (sortFilter === 'ADOPTED') return b.stats.adoptedUnits.length - a.stats.adoptedUnits.length || b.stats.totalLikes - a.stats.totalLikes;
    return a.monthOrder - b.monthOrder;
  });

  const cntEl = document.getElementById('bp-count');
  if (cntEl) cntEl.textContent = filtered.length;

  const grid = document.getElementById('bp-grid');
  if (!grid) return;

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="col-span-full py-12 text-center text-slate-400 text-xs font-semibold">No shared best practices match your selected FY, Month, Unit, or keyword filter.</div>';
    return;
  }

  grid.innerHTML = filtered.map(it => {
    const s = it.stats;
    const likeBtnCls = s.isLiked
      ? 'bg-blue-600 text-white border-blue-600'
      : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200 hover:border-blue-300';

    const adoptBtn = s.isAdoptedByMe
      ? `<button type="button" onclick="adoptBestPractice('${it.id}', ${it.seedNum})" title="Click to unadopt this best practice" class="group text-[10px] font-extrabold text-white bg-emerald-600 hover:bg-rose-600 px-2.5 py-1.5 rounded-lg transition shadow-xs"><span class="group-hover:hidden">&#10003; Adopted</span><span class="hidden group-hover:inline">&times; Unadopt</span></button>`
      : `<button type="button" onclick="adoptBestPractice('${it.id}', ${it.seedNum})" class="text-[10px] font-extrabold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-lg transition">Adopt in My Unit</button>`;

    const adoptText = s.adoptedUnits.length > 0
      ? (s.adoptedUnits.length + ' Unit' + (s.adoptedUnits.length>1?'s':'') + ' Adopted (' + s.adoptedUnits.slice(0,2).join(', ') + (s.adoptedUnits.length>2?'...':'') + ')')
      : 'Ready for unit adoption';

    return `
      <div class="bg-white border border-slate-200 hover:border-emerald-400 p-4 rounded-2xl shadow-xs hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <h4 class="text-xs font-black text-slate-900 leading-snug">${escSlideHtml(it.unitName)} <span class="font-medium text-slate-500">&bull; ${escSlideHtml(it.head)}</span></h4>
            <span class="text-[10px] font-bold text-slate-400 shrink-0">${escSlideHtml(it.date)} &bull; ${escSlideHtml(it.fy)}</span>
          </div>
          <p class="text-xs text-slate-700 leading-relaxed font-normal mb-3">${escSlideHtml(it.text)}</p>
        </div>

        <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2.5">
            <button type="button" onclick="toggleLikeBestPractice('${it.id}', ${it.seedNum})" title="Give Thumbs Up" class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${likeBtnCls}">
              <span>&#128077;</span>
              <span>${s.totalLikes}</span>
            </button>
            <span class="text-[10px] text-slate-500 font-semibold">${adoptText}</span>
          </div>
          <div class="flex items-center gap-1.5">
            ${canToggleBestPracticeShare(state.currentUser, it.unitCode) ? `<button onclick="toggleShareBestPractice('${it.unitCode}', ${it.idx}, '${it.date}')" class="text-[10px] font-bold text-rose-600 hover:underline px-1.5 py-1">Unshare</button>` : ''}
            ${adoptBtn}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function adoptBestPractice(bpKey, seedNum) {
  const fb = getBpFeedback(bpKey, seedNum || 1);
  if (!Array.isArray(fb.adoptedUnits)) fb.adoptedUnits = [];
  const myUnit = getBpAdoptUnitLabel();
  const existingIdx = fb.adoptedUnits.indexOf(myUnit);

  if (existingIdx === -1) {
    fb.adoptedUnits.push(myUnit);
    saveState();
    renderBestPractices();
    logAuditEvent({
      action: 'BEST_PRACTICE_ADOPTED',
      category: 'DATA_REPORT',
      details: 'Unit [' + myUnit + '] adopted peer best practice [' + bpKey + '].',
      target: myUnit,
      severity: 'SUCCESS'
    });
    showToast('Best practice adopted for ' + myUnit + '!');
  } else {
    if (typeof confirm === 'function' && !confirm('Do you want to unadopt this best practice for ' + myUnit + '?')) {
      return;
    }
    fb.adoptedUnits.splice(existingIdx, 1);
    saveState();
    renderBestPractices();
    logAuditEvent({
      action: 'BEST_PRACTICE_UNADOPTED',
      category: 'DATA_REPORT',
      details: 'Unit [' + myUnit + '] unadopted peer best practice [' + bpKey + '].',
      target: myUnit,
      severity: 'INFO'
    });
    showToast('Best practice unadopted for ' + myUnit + '.');
  }
}


function renderOrgChart() {
  const container = document.getElementById('org-hierarchy-grid');
  if (!container) return;

  // Classify every included user strictly into their organogram tier and enforce Org Chart access permissions
  const orgUsers = (state.users || []).filter(u => {
    if (!u || u.excludeFromOrgChart) return false;
    if (u.status && u.status !== 'Active') return false;
    if (typeof canUserAccessTab === 'function' && !canUserAccessTab(u, 'org')) return false;
    return true;
  });
  const founders = orgUsers.filter(u => u.role === 'founder');
  const lcMembers = orgUsers.filter(u => u.role === 'leadership_council' || u.role === 'president_ops' || u.role === 'president_med');
  const presOffice = orgUsers.filter(u => u.role === 'president_ops_lead' || u.role === 'president');
  const ecMembers = orgUsers.filter(u => u.role === 'ec_member');
  const unitHeads = orgUsers.filter(u => u.role === 'unit_head');

  const renderCards = (list, gridColsClass, accentBorder) => {
    if (list.length === 0) return '<div class="text-xs text-slate-400 italic p-3 bg-white/70 rounded-xl border border-dashed border-slate-300">No members assigned in this tier. Use IAM User Management to add members.</div>';
    return `<div class="grid ${gridColsClass} gap-3">` + list.map(u => `
      <div class="p-3 bg-white rounded-xl border ${accentBorder} shadow-xs">
        <div class="min-w-0">
          <div class="text-xs font-black text-slate-900 truncate">${u.fname} ${u.lname}</div>
          <div class="text-[11px] text-slate-600 font-semibold truncate mt-0.5">${u.dept || roleDisplayNames[u.role] || u.role}</div>
          <div class="text-[10px] text-slate-500 font-mono truncate mt-0.5">${u.email}</div>
        </div>
      </div>
    `).join('') + `</div>`;
  };

  // Unit cards matching all unit heads per hospital (including multi-unit Unit Heads)
  const activeOrgUnits = getActiveUnits();
  const unitCardsHtml = activeOrgUnits.map(unit => {
    const heads = unitHeads.filter(u => {
      const assigned = getUserAssignedUnitCodes(u);
      return assigned !== null ? assigned.includes(unit.code) : (u.unit === unit.code);
    });
    const headListHtml = heads.length > 0
      ? heads.map(h => `
          <div class="mt-1.5 pt-1.5 border-t border-slate-100 first:mt-0 first:pt-0 first:border-t-0">
            <div class="text-xs font-extrabold text-slate-900">${escSlideHtml(h.fname)} ${escSlideHtml(h.lname)}</div>
            ${h.email ? `<div class="text-[10px] text-slate-500 font-mono truncate">${escSlideHtml(h.email)}</div>` : ''}
          </div>`).join('')
      : `<div class="mt-1.5 pt-1.5 border-t border-slate-100 first:mt-0 first:pt-0 first:border-t-0">
          <div class="text-xs font-extrabold text-slate-900">${escSlideHtml(unit.head)}</div>
          ${unit.headEmail ? `<div class="text-[10px] text-slate-500 font-mono truncate">${escSlideHtml(unit.headEmail)}</div>` : ''}
        </div>`;

    return `
      <div class="p-3 bg-white rounded-xl border border-slate-200 hover:border-orange-300 transition shadow-xs">
        <div class="flex items-center justify-between mb-1.5">
          <span class="text-[11px] font-black text-slate-900">${unit.name}</span>
          <span class="text-[10px] font-black text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">${unit.code}</span>
        </div>
        <div class="text-[10px] text-slate-500 font-semibold mb-2">${unit.city}, ${unit.state}</div>
        ${headListHtml}
      </div>
    `;
  }).join('');

  const connector = () => `
    <div class="flex flex-col items-center py-1">
      <div class="w-0.5 h-3 bg-slate-300"></div>
      <div class="px-3 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-extrabold text-slate-600 uppercase tracking-wider">
        &uarr; Reporting &amp; Escalation &nbsp;|&nbsp; Directives &amp; Review &darr;
      </div>
      <div class="w-0.5 h-3 bg-slate-300"></div>
    </div>
  `;

  const presHoverHtml = presOffice.length > 0
    ? presOffice.map(u => `
        <div class="py-1 first:pt-0 last:pb-0">
          <div class="text-xs font-extrabold text-slate-800">${u.fname} ${u.lname}</div>
          <div class="text-[10px] text-sky-700 font-semibold">${u.dept || 'Operations — O/o the President'}</div>
          <div class="text-[10px] text-slate-400 font-mono">${u.email}</div>
        </div>
      `).join('<div class="border-t border-slate-100 my-1"></div>')
    : '<div class="text-[11px] text-slate-500">O/o the President</div>';

  container.innerHTML = `
    <!-- LEVEL 1: FOUNDERS & CO FOUNDER -->
    <div class="p-4 sm:p-5 rounded-2xl border-2 border-amber-300 bg-amber-50/40">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span class="text-[10px] font-black uppercase text-amber-800 bg-amber-200/80 px-2.5 py-0.5 rounded-md">Apex &bull; Institutional Stewardship</span>
          <h4 class="text-sm sm:text-base font-black text-slate-900 mt-1">Founders &amp; Co-Founder</h4>
          <p class="text-[11px] text-slate-600">Institutional vision, board oversight, and complete platform governance visibility.</p>
        </div>
        <span class="text-xs text-amber-800 font-extrabold bg-white border border-amber-200 px-3 py-1 rounded-xl">${founders.length} Active</span>
      </div>
      ${renderCards(founders, 'grid-cols-1 md:grid-cols-2', 'border-amber-200')}
    </div>

    ${connector()}

    <!-- LEVEL 2: LEADERSHIP COUNCIL (LC MEMBERS) -->
    <div class="p-4 sm:p-5 rounded-2xl border-2 border-indigo-300 bg-indigo-50/40">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span class="text-[10px] font-black uppercase text-indigo-800 bg-indigo-200/80 px-2.5 py-0.5 rounded-md">Tier 1 Executive &bull; Regular Operations Oversight</span>
          <h4 class="text-sm sm:text-base font-black text-slate-900 mt-1">Leadership Council (LC Members)</h4>
          <p class="text-[11px] text-slate-600">Top executive leadership overseeing clinical, operational, people, and financial performance regularly across all units (View &amp; Comment).</p>
        </div>
        <span class="text-xs text-indigo-800 font-extrabold bg-white border border-indigo-200 px-3 py-1 rounded-xl">${lcMembers.length} LC Members</span>
      </div>
      ${renderCards(lcMembers, 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4', 'border-indigo-200')}
    </div>

    <!-- COMPACT SOOTHING BRIDGE: OFFICE OF THE PRESIDENT (LC <-> EC) -->
    <div class="flex flex-col items-center py-1.5 relative z-20">
      <div class="w-0.5 h-3.5 bg-sky-300/80"></div>
      <div class="group relative inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-sky-50/90 hover:bg-sky-100/90 border border-sky-200 hover:border-sky-300 shadow-xs cursor-default transition-all">
        <span class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">&uarr; Escalation</span>
        <span class="w-1 h-1 rounded-full bg-sky-300"></span>
        <span class="text-xs font-extrabold text-sky-900 tracking-tight">O/o the President</span>
        <span class="w-1 h-1 rounded-full bg-sky-300"></span>
        <span class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Coordination &darr;</span>

        <!-- Soft Hover Tooltip Showing Employee Details -->
        <div class="hidden group-hover:block absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 bg-white/95 backdrop-blur-sm border border-sky-200 rounded-2xl shadow-lg p-3 text-left z-30">
          <div class="text-[9px] font-extrabold uppercase tracking-wider text-sky-600 mb-1">Office of the President Bridge</div>
          ${presHoverHtml}
        </div>
      </div>
      <div class="w-0.5 h-3.5 bg-sky-300/80"></div>
    </div>

    <!-- LEVEL 4: EXECUTIVE COUNCIL (EC) MEMBERS AT MHQ -->
    <div class="p-4 sm:p-5 rounded-2xl border-2 border-teal-300 bg-teal-50/40">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span class="text-[10px] font-black uppercase text-teal-800 bg-teal-200/80 px-2.5 py-0.5 rounded-md">Tier 3 MHQ Oversight &bull; All-Unit Monitoring</span>
          <h4 class="text-sm sm:text-base font-black text-slate-900 mt-1">Executive Council (EC) Members &mdash; MHQ</h4>
          <p class="text-[11px] text-slate-600">Keeps continuous tabs on all hospital units from MHQ across Corporate Services, Business Services, and Marketing.</p>
        </div>
        <span class="text-xs text-teal-800 font-extrabold bg-white border border-teal-200 px-3 py-1 rounded-xl">${ecMembers.length} EC Members</span>
      </div>
      ${renderCards(ecMembers, 'grid-cols-1 md:grid-cols-3', 'border-teal-200')}
    </div>

    ${connector()}

    <!-- LEVEL 5: UNIT-LEVEL LEADERS (14 HOSPITAL UNITS / 17 UNIT HEADS) -->
    <div class="p-4 sm:p-5 rounded-2xl border-2 border-slate-300 bg-slate-50/70">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span class="text-[10px] font-black uppercase text-slate-800 bg-slate-200/90 px-2.5 py-0.5 rounded-md">Tier 4 Unit-Level Leaders &bull; Strict Unit Isolation</span>
          <h4 class="text-sm sm:text-base font-black text-slate-900 mt-1">Hospital Unit Heads (${activeOrgUnits.length} Units &bull; ${unitHeads.length} Unit Heads)</h4>
          <p class="text-[11px] text-slate-600">Hospital-level leaders accountable for unit operations, monthly reports, and directive closure. Strictly firewalled from other units&#39; tasks and setbacks.</p>
        </div>
        <span class="text-xs text-rose-800 font-extrabold bg-rose-50 border border-rose-200 px-3 py-1 rounded-xl">Unit Privacy Enforced</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        ${unitCardsHtml}
      </div>
    </div>
  `;
}

// ==================== SUPER ADMIN STUDIO: FULL PLATFORM CONTROL ====================
function applyPlatformConfig() {
  const cfg = state.config || DEFAULT_CONFIG;
  if (typeof applyCriteriaRuleLabelsToDom === 'function') applyCriteriaRuleLabelsToDom();
  if (typeof updateNotificationBellBadge === 'function') updateNotificationBellBadge();
  if (cfg.loginHeadline === 'Clinical and operational excellence across every unit.' || cfg.loginHeadline === 'Operational excellence across every unit.') {
    cfg.loginHeadline = DEFAULT_CONFIG.loginHeadline;
  }
  if (cfg.loginCardSubtitle === 'Sankara Eye Hospitals' || cfg.loginCardSubtitle === 'Sankara Eye Hospital') {
    cfg.loginCardSubtitle = DEFAULT_CONFIG.loginCardSubtitle;
  }
  if (!cfg.footerText || !cfg.footerText.startsWith('©') || cfg.footerText.includes('Sankara Eye Hospitals')) {
    cfg.footerText = DEFAULT_CONFIG.footerText;
  }

  // 1. Update Logos across Light & Dark backgrounds (preserve uploaded eye icon on landing header & login popover)
  const lightIds = ['logo-app-navbar', 'sa-preview-light-logo'];
  lightIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = cfg.lightLogo || 'sankara_logo_official.png';
  });

  const darkIds = ['logo-review-banner', 'sa-preview-dark-logo'];
  darkIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = cfg.darkLogo || 'sankara_logo_white_text.png';
  });

  // 2. Update Copy Text
  const textMap = {
    'ui-app-title': cfg.appTitle,
    'ui-app-subtitle': cfg.appSubtitle,
    'ui-login-badge': cfg.loginBadge,
    'ui-login-card-title': cfg.loginCardTitle,
    'ui-login-card-sub': cfg.loginCardSubtitle,
    'ui-login-ad-domain': cfg.adDomain,
    'ui-login-footer': cfg.footerText
  };
  Object.keys(textMap).forEach(id => {
    const el = document.getElementById(id);
    if (el && textMap[id]) el.textContent = textMap[id];
  });
  const hlEl = document.getElementById('ui-login-headline');
  if (hlEl && cfg.loginHeadline) {
    const rawHl = String(cfg.loginHeadline);
    const escHl = rawHl.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    hlEl.innerHTML = escHl.replace(/(Sankara\.?)/, '<span class="text-[#F58220]">$1</span>');
  }

  // 3. Ensure live real-time month exists and populate FY, Period Type & Sub-Period Selectors
  if (typeof updateMoneyUnitButtons === 'function') updateMoneyUnitButtons();
  if (typeof ensureRealtimeMonthOption === 'function') ensureRealtimeMonthOption();
  const fySel = document.getElementById('fy-select');
  const activeFyList = [...YEARS].reverse();
  if (fySel) {
    const rollup = typeof parsePeriodRollup === 'function' ? parsePeriodRollup(state.month) : null;
    const activeFy = rollup ? rollup.fy : (typeof getFYFromMonth === 'function' ? getFYFromMonth(state.month, '') : YEARS[YEARS.length - 1]);
    fySel.innerHTML = activeFyList.map(f => `<option value="${f}" class="text-slate-900">${formatFYLabel(f)}</option>`).join('');
    fySel.value = activeFyList.includes(activeFy) ? activeFy : YEARS[YEARS.length - 1];
  }
  const periodSel = document.getElementById('period-type-select');
  const monthSel = document.getElementById('month-select');
  if (monthSel) {
    const selectedFy = fySel ? fySel.value : 'FY26-27';
    const rollup = typeof parsePeriodRollup === 'function' ? parsePeriodRollup(state.month) : null;
    const pType = (rollup && rollup.code !== 'ALL')
      ? (rollup.code === 'YTD' ? 'YTD' : ['H1','H2'].includes(rollup.code) ? 'HALF_YEARLY' : 'QUARTERLY')
      : 'MONTHLY';
    if (periodSel) periodSel.value = pType;
    monthSel.innerHTML = getSubPeriodOptionsHTML(pType, selectedFy);
    const curVal = state.month;
    if ([...monthSel.options].some(o => o.value === curVal)) monthSel.value = curVal;
    else if (monthSel.options.length > 0) {
      state.month = monthSel.options[0].value;
      monthSel.value = state.month;
    }
  }
  const prevMonthSel = document.getElementById('preview-month-select');
  if (prevMonthSel && cfg.months && cfg.months.length > 0) {
    const selectedFy = fySel ? fySel.value : 'FY26-27';
    prevMonthSel.innerHTML = buildPeriodDropdownHTML(cfg.months, selectedFy);
    prevMonthSel.value = state.month;
  }

  // 4. Populate Planner Bucket Filters & Modals
  if (cfg.buckets && cfg.buckets.length > 0) {
    const bFilter = document.getElementById('dir-bucket-filter');
    if (bFilter) {
      const prevB = bFilter.value || 'ALL';
      bFilter.innerHTML = '<option value="ALL">All Task Categories</option>' + cfg.buckets.map(b => `<option value="${b}">${b}</option>`).join('');
      bFilter.value = prevB;
    }
    const bModal = document.getElementById('dir-bucket');
    if (bModal) {
      bModal.innerHTML = cfg.buckets.map(b => `<option value="${b}">${b}</option>`).join('');
    }
  }
}

function previewCriteriaRulesLabels() {
  const bOn = Number(document.getElementById('sa-rule-bud-on')?.value ?? 90);
  const bW = Number(document.getElementById('sa-rule-bud-watch')?.value ?? 70);
  const yOn = Number(document.getElementById('sa-rule-yoy-on')?.value ?? 0);
  const yW = Number(document.getElementById('sa-rule-yoy-watch')?.value ?? -5);
  const bPrev = document.getElementById('sa-rule-bud-preview');
  const yPrev = document.getElementById('sa-rule-yoy-preview');
  if (bPrev) bPrev.innerHTML = `&gt;${bOn}% On Track &bull; ${bW}&ndash;${bOn}% Watchlist &bull; &lt;${bW}% Critical`;
  if (yPrev) yPrev.innerHTML = `&gt; ${yOn}% On Track &bull; ${yOn}% to ${yW}% Watchlist &bull; &lt; ${yW}% Critical`;
}

function saveCriteriaRulesConfig() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can update Criteria Rules.');
    return;
  }
  const bOn = Number(document.getElementById('sa-rule-bud-on')?.value);
  const bW = Number(document.getElementById('sa-rule-bud-watch')?.value);
  const yOn = Number(document.getElementById('sa-rule-yoy-on')?.value);
  const yW = Number(document.getElementById('sa-rule-yoy-watch')?.value);
  if ([bOn, bW, yOn, yW].some(n => isNaN(n)) || bW >= bOn || yW >= yOn) {
    alert('Invalid thresholds: Watchlist minimum must be strictly less than On Track minimum.');
    return;
  }
  if (!state.config) state.config = { ...DEFAULT_CONFIG };
  state.config.criteriaRules = {
    budgetOnTrackMin: bOn,
    budgetWatchlistMin: bW,
    yoyOnTrackMin: yOn,
    yoyWatchlistMin: yW
  };
  saveState(true);
  previewCriteriaRulesLabels();
  if (typeof applyCriteriaRuleLabelsToDom === 'function') applyCriteriaRuleLabelsToDom();
  if (typeof renderNetwork === 'function' && state.tab === 'network') renderNetwork();
  if (typeof renderFocusAreasDashboard === 'function' && state.tab === 'focus') renderFocusAreasDashboard();
  if (typeof renderKpiDashboard === 'function' && state.tab === 'kpi') renderKpiDashboard();
  if (typeof renderForecastDashboard === 'function' && state.tab === 'forecast') renderForecastDashboard();
  if (typeof renderReview === 'function' && state.tab === 'review') renderReview();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  logAuditEvent({
    action: 'CRITERIA_RULES_UPDATED',
    category: 'SYSTEM_CONFIG',
    details: `Super Admin updated Criteria Rules — Budget: >${bOn}% On Track / ${bW}-${bOn}% Watchlist / <${bW}% Critical; YoY: >${yOn}% On Track / ${yOn} to ${yW}% Watchlist / <${yW}% Critical.`,
    target: 'Global Criteria Thresholds',
    severity: 'WARNING'
  });
  showToast('Criteria & Status Threshold Rules saved globally!');
}

function resetCriteriaRulesConfig() {
  if (!isSuperAdminUser(state.currentUser)) return;
  if (!state.config) state.config = { ...DEFAULT_CONFIG };
  state.config.criteriaRules = { ...DEFAULT_CRITERIA_RULES };
  saveState(true);
  renderSuperAdminStudio();
  if (typeof applyCriteriaRuleLabelsToDom === 'function') applyCriteriaRuleLabelsToDom();
  if (typeof renderNetwork === 'function' && state.tab === 'network') renderNetwork();
  if (typeof renderFocusAreasDashboard === 'function' && state.tab === 'focus') renderFocusAreasDashboard();
  if (typeof renderKpiDashboard === 'function' && state.tab === 'kpi') renderKpiDashboard();
  if (typeof renderForecastDashboard === 'function' && state.tab === 'forecast') renderForecastDashboard();
  if (typeof renderReview === 'function' && state.tab === 'review') renderReview();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  showToast('Criteria Rules reset to defaults (>90% / 70-90% / <70% & >0% / 0 to -5% / <-5%).');
}

function renderSuperAdminStudio() {
  const cfg = state.config || DEFAULT_CONFIG;
  if (document.getElementById('sa-cfg-title')) {
    document.getElementById('sa-cfg-title').value = cfg.appTitle || '';
    document.getElementById('sa-cfg-subtitle').value = cfg.appSubtitle || '';
    document.getElementById('sa-cfg-headline').value = cfg.loginHeadline || '';
    document.getElementById('sa-cfg-badge').value = cfg.loginBadge || '';
    document.getElementById('sa-cfg-card-title').value = cfg.loginCardTitle || '';
    document.getElementById('sa-cfg-card-sub').value = cfg.loginCardSubtitle || '';
    document.getElementById('sa-cfg-domain').value = cfg.adDomain || '';
    if (document.getElementById('sa-cfg-support-email')) {
      const rawSup = (cfg.superAdminEmail || '').trim();
      document.getElementById('sa-cfg-support-email').value = (!rawSup || rawSup === 'otp@sankaraeye.com') ? 'is.support@sankaraeye.com' : rawSup;
    }
    if (document.getElementById('sa-cfg-support-cc')) {
      document.getElementById('sa-cfg-support-cc').value = cfg.superAdminCcEmail !== undefined ? cfg.superAdminCcEmail : 'saurabhrai@sankaraeye.com';
    }
    const nPol = getNotificationPolicy();
    if (document.getElementById('sa-notif-enabled')) document.getElementById('sa-notif-enabled').checked = nPol.enabled;
    if (document.getElementById('sa-notif-allow-president')) document.getElementById('sa-notif-allow-president').checked = nPol.allowPresident;
    if (document.getElementById('sa-notif-allow-leadership')) document.getElementById('sa-notif-allow-leadership').checked = nPol.allowLeadership;
    if (document.getElementById('sa-notif-allow-selective')) document.getElementById('sa-notif-allow-selective').checked = nPol.allowSelective;
    if (typeof renderPwdResetQueue === 'function') renderPwdResetQueue();
    const smtpCfg = cfg.smtp || DEFAULT_CONFIG.smtp || {};
    const smtpUserVal = smtpCfg.user || 'is.support@sankaraeye.com';
    const smtpHostVal = (!smtpCfg.host || (smtpCfg.host === 'smtp.zoho.in' && smtpUserVal.toLowerCase() === 'is.support@sankaraeye.com'))
      ? 'smtp.zoho.com'
      : smtpCfg.host;
    if (document.getElementById('sa-smtp-host')) document.getElementById('sa-smtp-host').value = smtpHostVal;
    if (document.getElementById('sa-smtp-port')) document.getElementById('sa-smtp-port').value = smtpCfg.port || 465;
    if (document.getElementById('sa-smtp-secure')) document.getElementById('sa-smtp-secure').value = (smtpCfg.secure !== false) ? 'true' : 'false';
    if (document.getElementById('sa-smtp-user')) document.getElementById('sa-smtp-user').value = smtpUserVal;
    if (document.getElementById('sa-smtp-pass')) document.getElementById('sa-smtp-pass').value = smtpCfg.pass || '';
    if (document.getElementById('sa-smtp-from')) document.getElementById('sa-smtp-from').value = smtpCfg.from || 'Sankara IT Support <is.support@sankaraeye.com>';
  }

  const dPrev = document.getElementById('sa-preview-dark-logo');
  if (dPrev) dPrev.src = cfg.darkLogo || 'sankara_logo_white_text.png';
  const lPrev = document.getElementById('sa-preview-light-logo');
  if (lPrev) lPrev.src = cfg.lightLogo || 'sankara_logo_official.png';

  const dSel = document.getElementById('sa-dark-logo-select');
  if (dSel && !String(cfg.darkLogo).startsWith('data:')) dSel.value = cfg.darkLogo;
  const lSel = document.getElementById('sa-light-logo-select');
  if (lSel && !String(cfg.lightLogo).startsWith('data:')) lSel.value = cfg.lightLogo;

  const rRules = getCriteriaRules();
  const bOnEl = document.getElementById('sa-rule-bud-on');
  const bWEl = document.getElementById('sa-rule-bud-watch');
  const yOnEl = document.getElementById('sa-rule-yoy-on');
  const yWEl = document.getElementById('sa-rule-yoy-watch');
  if (bOnEl) bOnEl.value = rRules.budgetOnTrackMin;
  if (bWEl) bWEl.value = rRules.budgetWatchlistMin;
  if (yOnEl) yOnEl.value = rRules.yoyOnTrackMin;
  if (yWEl) yWEl.value = rRules.yoyWatchlistMin;
  if (typeof previewCriteriaRulesLabels === 'function') previewCriteriaRulesLabels();

  // Render Months List
  const mList = document.getElementById('sa-months-list');
  if (mList) {
    mList.innerHTML = (cfg.months || []).map((m, idx) => `
      <div class="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
        <div><strong class="text-slate-900">${m.label}</strong> <span class="text-slate-400 font-mono text-[10px]">(${m.value})</span></div>
        ${cfg.months.length > 1 ? `<button onclick="removeReviewMonth(${idx})" class="text-rose-600 font-bold hover:underline text-[11px]">Remove</button>` : ''}
      </div>
    `).join('');
  }

  // Render Buckets List
  const bList = document.getElementById('sa-buckets-list');
  if (bList) {
    bList.innerHTML = (cfg.buckets || []).map((b, idx) => `
      <div class="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
        <strong class="text-slate-900">${b}</strong>
        ${cfg.buckets.length > 1 ? `<button onclick="removePlannerBucket(${idx})" class="text-rose-600 font-bold hover:underline text-[11px]">Remove</button>` : ''}
      </div>
    `).join('');
  }
}

function previewPresetLogo(mode, val) {
  if (!state.config) state.config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  if (mode === 'dark') {
    state.config.darkLogo = val;
    const el = document.getElementById('sa-preview-dark-logo');
    if (el) el.src = val;
  } else {
    state.config.lightLogo = val;
    const el = document.getElementById('sa-preview-light-logo');
    if (el) el.src = val;
  }
}

function uploadCustomLogo(mode, e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    const dataUrl = evt.target.result;
    if (!state.config) state.config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (mode === 'dark') {
      state.config.darkLogo = dataUrl;
      const el = document.getElementById('sa-preview-dark-logo');
      if (el) el.src = dataUrl;
    } else {
      state.config.lightLogo = dataUrl;
      const el = document.getElementById('sa-preview-light-logo');
      if (el) el.src = dataUrl;
    }
    applyPlatformConfig();
    saveState(true);
    logAuditEvent({ action: 'BRAND_LOGO_UPLOADED', category: 'SYSTEM_CONFIG', details: 'Super Admin uploaded custom ' + mode + '-background logo (' + file.name + ').', target: 'Application Branding', severity: 'WARNING' });
    showToast('Custom ' + mode + '-background logo applied!');
  };
  reader.readAsDataURL(file);
}

function saveBrandingConfig() {
  if (!state.config) state.config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  state.config.appTitle = document.getElementById('sa-cfg-title').value.trim() || DEFAULT_CONFIG.appTitle;
  state.config.appSubtitle = document.getElementById('sa-cfg-subtitle').value.trim() || DEFAULT_CONFIG.appSubtitle;
  state.config.loginHeadline = document.getElementById('sa-cfg-headline').value.trim() || DEFAULT_CONFIG.loginHeadline;
  state.config.loginBadge = document.getElementById('sa-cfg-badge').value.trim() || DEFAULT_CONFIG.loginBadge;
  state.config.loginCardTitle = document.getElementById('sa-cfg-card-title').value.trim() || DEFAULT_CONFIG.loginCardTitle;
  state.config.loginCardSubtitle = document.getElementById('sa-cfg-card-sub').value.trim() || DEFAULT_CONFIG.loginCardSubtitle;
  state.config.adDomain = document.getElementById('sa-cfg-domain').value.trim() || DEFAULT_CONFIG.adDomain;
  state.config.superAdminEmail = document.getElementById('sa-cfg-support-email')?.value.trim() || DEFAULT_CONFIG.superAdminEmail;
  state.config.superAdminCcEmail = document.getElementById('sa-cfg-support-cc')?.value.trim() ?? DEFAULT_CONFIG.superAdminCcEmail;

  saveState(true);
  applyPlatformConfig();
  logAuditEvent({ action: 'PLATFORM_CONFIG_UPDATED', category: 'SYSTEM_CONFIG', details: 'Super Admin updated application logos, headings, and domain configuration.', target: 'Global Platform Settings', severity: 'WARNING' });
  showToast('Branding & Application configuration updated globally!');
}

function resetBrandingDefaults() {
  if (!confirm('Reset logos and headings to default Sankara branding?')) return;
  const prevCfg = cloneAuditSnapshot(state.config);
  state.config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  saveState(true);
  applyPlatformConfig();
  renderSuperAdminStudio();
  logAuditEvent({ action: 'BRANDING_RESET_DEFAULT', category: 'SYSTEM_CONFIG', details: 'Super Admin restored default Sankara branding and logos.', target: 'Global Platform Settings', severity: 'INFO', undoData: { type: 'config_snapshot', prevConfig: prevCfg } });
  showToast('Restored default Sankara logos & headings.');
}

function addReviewMonth() {
  const val = document.getElementById('sa-new-month-val').value.trim();
  const lbl = document.getElementById('sa-new-month-lbl').value.trim() || val;
  if (!val) return;
  if (!state.config.months.some(m => m.value === val)) {
    const prevCfg = cloneAuditSnapshot(state.config);
    state.config.months.unshift({ value: val, label: lbl });
    saveState(true);
    applyPlatformConfig();
    renderSuperAdminStudio();
    document.getElementById('sa-new-month-val').value = '';
    document.getElementById('sa-new-month-lbl').value = '';
    logAuditEvent({ action: 'REVIEW_MONTH_ADDED', category: 'SYSTEM_CONFIG', details: 'Added review cycle: ' + lbl, target: 'Review Calendar', severity: 'INFO', undoData: { type: 'config_snapshot', prevConfig: prevCfg } });
    showToast('Added review month: ' + lbl);
  }
}

function removeReviewMonth(idx) {
  if (state.config.months.length <= 1) return;
  const prevCfg = cloneAuditSnapshot(state.config);
  const rem = state.config.months.splice(idx, 1)[0];
  saveState(true);
  applyPlatformConfig();
  renderSuperAdminStudio();
  logAuditEvent({ action: 'REVIEW_MONTH_REMOVED', category: 'SYSTEM_CONFIG', details: 'Removed review cycle: ' + rem.label, target: 'Review Calendar', severity: 'WARNING', undoData: { type: 'config_snapshot', prevConfig: prevCfg } });
}

function addPlannerBucket() {
  const b = document.getElementById('sa-new-bucket').value.trim();
  if (!b) return;
  if (!state.config.buckets.includes(b)) {
    const prevCfg = cloneAuditSnapshot(state.config);
    state.config.buckets.push(b);
    saveState(true);
    applyPlatformConfig();
    renderSuperAdminStudio();
    document.getElementById('sa-new-bucket').value = '';
    logAuditEvent({ action: 'PLANNER_BUCKET_ADDED', category: 'SYSTEM_CONFIG', details: 'Added Task Category: ' + b, target: 'Task Categories', severity: 'INFO', undoData: { type: 'config_snapshot', prevConfig: prevCfg } });
    showToast('Added Planner bucket: ' + b);
  }
}

function removePlannerBucket(idx) {
  if (state.config.buckets.length <= 1) return;
  const prevCfg = cloneAuditSnapshot(state.config);
  const rem = state.config.buckets.splice(idx, 1)[0];
  saveState(true);
  applyPlatformConfig();
  renderSuperAdminStudio();
  logAuditEvent({ action: 'PLANNER_BUCKET_REMOVED', category: 'SYSTEM_CONFIG', details: 'Removed Task Category: ' + rem, target: 'Task Categories', severity: 'WARNING', undoData: { type: 'config_snapshot', prevConfig: prevCfg } });
}

function deleteDirectiveByIdAsSuperAdmin(dirId) {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can delete tasks.');
    return;
  }
  const idx = (state.directives || []).findIndex(x => x.id === dirId);
  const d = idx !== -1 ? state.directives[idx] : null;
  if (!d || !confirm('Permanently delete task "' + d.title + '" (' + (d.plannerId || d.id) + ')?')) return;
  const deletedDirSnap = cloneAuditSnapshot(d);
  const relReportKeys = d.actionPlanKey && state.reports
    ? Object.keys(state.reports).filter(rk => {
        const rep = state.reports[rk];
        return rep && ((Array.isArray(rep.nextActions) && rep.nextActions.some(a => a && a.id === d.actionPlanKey)) || (Array.isArray(rep.prevActions) && rep.prevActions.some(a => a && a.id === d.actionPlanKey)));
      })
    : [];
  const prevRepSnaps = captureReportsSnapshotMap(relReportKeys);
  state.directives = state.directives.filter(x => x.id !== dirId);
  if (d.actionPlanKey && state.reports) {
    Object.keys(state.reports).forEach(rk => {
      const rep = state.reports[rk];
      if (!rep) return;
      if (Array.isArray(rep.nextActions)) rep.nextActions = rep.nextActions.filter(a => a && a.id !== d.actionPlanKey);
      if (Array.isArray(rep.prevActions)) rep.prevActions = rep.prevActions.filter(a => a && a.id !== d.actionPlanKey);
    });
  }
  saveState(true);
  closeModal('directive-detail-modal');
  renderPlannerBoard();
  updatePlannerNavCount();
  if (state.tab === 'review' && typeof renderReview === 'function') renderReview();
  if (state.tab === 'entry' && typeof renderEntry === 'function') renderEntry();
  logAuditEvent({
    action: 'DIRECTIVE_DELETED_BY_SUPERADMIN',
    category: 'PLANNER_TASK',
    details: 'Super Admin deleted task: ' + d.title,
    target: d.plannerId || d.id,
    severity: 'WARNING',
    undoData: { type: 'directive_restore', directive: deletedDirSnap, idx, reportSnapshots: prevRepSnaps }
  });
  showToast('Task removed by Super Admin.');
}

function deleteDirectiveAsSuperAdmin() {
  const dirId = document.getElementById('dd-id')?.value;
  if (dirId) deleteDirectiveByIdAsSuperAdmin(dirId);
}

function deleteDirectiveComment(dirId, comId) {
  if (!isSuperAdminUser(state.currentUser)) return;
  const d = state.directives.find(x => x.id === dirId);
  if (!d || !d.comments) return;
  const idx = d.comments.findIndex(c => c.id === comId);
  const removedComment = idx !== -1 ? cloneAuditSnapshot(d.comments[idx]) : null;
  d.comments = d.comments.filter(c => c.id !== comId);
  saveState();
  renderDirectiveCommentsList(d);
  logAuditEvent({
    action: 'COMMENT_REMOVED_BY_SUPERADMIN',
    category: 'MODERATION',
    details: 'Removed comment ' + comId + ' on ' + d.plannerId,
    target: d.plannerId,
    severity: 'WARNING',
    undoData: removedComment ? { type: 'directive_comment_restore', dirId, comment: removedComment, idx } : null
  });
}

function deleteReviewComment(comId) {
  if (!isSuperAdminUser(state.currentUser)) return;
  const r = getReport(state.unitCode, state.month);
  if (!r || !r.councilComments) return;
  const idx = r.councilComments.findIndex(c => c.id === comId);
  const removedComment = idx !== -1 ? cloneAuditSnapshot(r.councilComments[idx]) : null;
  r.councilComments = r.councilComments.filter(c => c.id !== comId);
  saveState();
  renderReviewCommentsList();
  logAuditEvent({
    action: 'REVIEW_COMMENT_REMOVED',
    category: 'MODERATION',
    details: 'Removed review note ' + comId + ' for ' + state.unitCode,
    target: state.unitCode,
    severity: 'WARNING',
    undoData: removedComment ? { type: 'review_comment_restore', unitCode: state.unitCode, month: state.month, comment: removedComment, idx } : null
  });
}

function exportFullBackup() {
  const payload = { exportedAt: new Date().toISOString(), units: state.units, users: state.users, directives: state.directives, reports: state.reports, config: state.config, auditLogs: state.auditLogs };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Sankara_Platform_Full_Backup_' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
  logAuditEvent({ action: 'FULL_BACKUP_EXPORTED', category: 'SYSTEM_CONFIG', details: 'Super Admin exported full platform configuration & data backup.', target: 'All Modules', severity: 'INFO' });
}

function importFullBackup(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const data = JSON.parse(evt.target.result);
      if (data.units) state.units = data.units;
      if (data.users) state.users = data.users;
      if (data.directives) state.directives = data.directives;
      if (data.reports) state.reports = data.reports;
      if (data.config) state.config = { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), ...data.config };
      if (data.auditLogs) state.auditLogs = data.auditLogs;
      saveState();
      applyPlatformConfig();
      renderSuperAdminStudio();
      renderAdminTable();
      populateQuickLoginPills();
      populateUnitDropdowns();
      showToast('Full system backup restored successfully!');
    } catch (err) {
      alert('Invalid backup file: ' + err.message);
    }
  };
  reader.readAsText(file);
}
