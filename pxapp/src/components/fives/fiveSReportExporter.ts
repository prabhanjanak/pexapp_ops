import { FiveSCheckpoint, FiveSNonConformity, FiveSTimeframe, FiveSUnitConfig } from './types';
import { formatFiveSTimeframeLabel } from './fiveSTimeframe';

export interface FiveSReportExportPayload {
  reportTitle: string;
  unitLabel: string;
  unitCode: string;
  zoneLabel: string;
  departmentLabel: string;
  timeframe: FiveSTimeframe;
  generatedBy: string;
  overallCompliance: number;
  totalAudits: number;
  elements: Array<{ label: string; short: string; score: number; max: number }>;
  trend?: Array<{ label: string; val: number }>;
  unitRankings?: Array<{
    code: string;
    overall: number;
    s1: number;
    s2: number;
    s3: number;
    s4: number;
    s5: number;
    openNcs: number;
  }>;
  checkpoints?: Array<FiveSCheckpoint & { scoreObtained: number }>;
  ncs: FiveSNonConformity[];
  units?: FiveSUnitConfig[];
}

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildRadarSvg(elements: FiveSReportExportPayload['elements']): string {
  const cx = 135;
  const cy = 125;
  const maxR = 82;
  const count = elements.length || 5;
  const step = (2 * Math.PI) / count;
  const start = -Math.PI / 2;
  const pt = (i: number, r: number) => [
    (cx + r * Math.cos(start + i * step)).toFixed(1),
    (cy + r * Math.sin(start + i * step)).toFixed(1)
  ];

  const rings = [0.25, 0.5, 0.75, 1.0].map((k) => {
    const pts = elements.map((_, i) => pt(i, maxR * k).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#cbd5e1" stroke-width="1" />`;
  });

  const axes = elements.map((el, i) => {
    const [x, y] = pt(i, maxR);
    const [lx, ly] = pt(i, maxR + 18);
    const pct = Math.round((el.score / (el.max || 1)) * 100);
    return `
      <line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#cbd5e1" stroke-width="1" />
      <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#0f172a">${esc(el.short)} (${pct}%)</text>
    `;
  });

  const dataPts = elements
    .map((el, i) => pt(i, maxR * Math.min(1, el.score / (el.max || 1))).join(','))
    .join(' ');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="270" height="245" viewBox="0 0 270 245">
      ${rings.join('')}
      ${axes.join('')}
      <polygon points="${dataPts}" fill="rgba(217, 107, 12, 0.22)" stroke="#d96b0c" stroke-width="2" />
    </svg>
  `;
}

function buildPillarBarSvg(elements: FiveSReportExportPayload['elements']): string {
  const rowH = 34;
  const h = elements.length * rowH + 20;
  const rows = elements
    .map((el, i) => {
      const pct = Math.round((el.score / (el.max || 1)) * 100);
      const y = i * rowH + 12;
      const barW = Math.max(8, Math.round((pct / 100) * 185));
      const fill = pct >= 80 ? '#059669' : pct >= 70 ? '#0f766e' : pct >= 60 ? '#d97706' : '#dc2626';
      return `
        <text x="2" y="${y + 12}" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#0f172a">${esc(el.short)}</text>
        <rect x="34" y="${y + 2}" width="185" height="14" rx="4" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.6" />
        <rect x="34" y="${y + 2}" width="${barW}" height="14" rx="4" fill="${fill}" />
        <text x="226" y="${y + 12}" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#0f172a">${pct}% (${el.score}/${el.max})</text>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="310" height="${h}" viewBox="0 0 310 ${h}">${rows}</svg>`;
}

function buildTrendBarSvg(trend: Array<{ label: string; val: number }>): string {
  if (!trend || trend.length === 0) return '';
  const w = 520;
  const h = 140;
  const colW = Math.floor((w - 40) / trend.length);
  const bars = trend
    .map((t, i) => {
      const barH = Math.max(8, Math.round((t.val / 100) * 85));
      const x = 22 + i * colW + Math.max(4, Math.floor((colW - 22) / 2));
      const y = 105 - barH;
      const fill = i === trend.length - 1 ? '#d96b0c' : '#0f4c5c';
      return `
        <text x="${x + 11}" y="${y - 5}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" font-weight="bold" fill="#0f172a">${t.val}%</text>
        <rect x="${x}" y="${y}" width="22" height="${barH}" rx="3" fill="${fill}" />
        <text x="${x + 11}" y="122" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#334155">${esc(t.label)}</text>
      `;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><line x1="16" y1="106" x2="${w - 16}" y2="106" stroke="#94a3b8" stroke-width="1" />${bars}</svg>`;
}

export function buildFiveSA4ReportHtml(payload: FiveSReportExportPayload): string {
  const periodStr = formatFiveSTimeframeLabel(payload.timeframe);
  const closedNcs = payload.ncs.filter((n) => n.status === 'Closed').length;
  const openNcs = payload.ncs.length - closedNcs;
  const dateGenerated = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const rankingRows = (payload.unitRankings || [])
    .map((u, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-weight:bold;">${esc(u.code)}</td>
        <td style="text-align:center;font-weight:bold;">${u.overall}%</td>
        <td style="text-align:center;">${u.s1}%</td>
        <td style="text-align:center;">${u.s2}%</td>
        <td style="text-align:center;">${u.s3}%</td>
        <td style="text-align:center;">${u.s4}%</td>
        <td style="text-align:center;">${u.s5}%</td>
        <td style="text-align:center;">${u.openNcs}</td>
      </tr>
    `)
    .join('');

  const ncRows = payload.ncs.slice(0, 40)
    .map((n) => `
      <tr>
        <td style="font-weight:bold;">${esc(n.id)}</td>
        <td style="font-weight:bold;">${esc(n.unit)}</td>
        <td>${esc(n.zone)}</td>
        <td>${esc(n.department)}</td>
        <td>${esc(n.checkpointText)}</td>
        <td style="text-align:center;font-weight:bold;">${esc(n.status)}</td>
        <td>${esc(n.correctiveAction || n.auditorComment || '—')}</td>
      </tr>
    `)
    .join('');

  const cpRows = (payload.checkpoints || [])
    .map((c) => `
      <tr>
        <td style="text-align:center;">${c.slNo}</td>
        <td>${esc(c.section)}</td>
        <td>${esc(c.area)}</td>
        <td>${esc(c.point)}</td>
        <td style="text-align:center;font-weight:bold;">${c.scoreObtained.toFixed(1)} / 3.0</td>
      </tr>
    `)
    .join('');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(payload.reportTitle)} — ${esc(payload.unitCode)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 15mm 14mm 15mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, Georgia, serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-size: 10.5pt;
      line-height: 1.4;
    }
    .sheet {
      width: 180mm;
      max-width: 100%;
      margin: 0 auto;
    }
    .header-box {
      border-bottom: 2.5px solid #0f4c5c;
      padding-bottom: 8px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .org-title {
      font-size: 15pt;
      font-weight: bold;
      color: #0b192c;
      margin: 0;
    }
    .org-sub {
      font-size: 9.5pt;
      color: #475569;
      margin: 2px 0 0 0;
    }
    .doc-badge {
      text-align: right;
      font-size: 9pt;
      color: #334155;
    }
    .title-bar {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #d96b0c;
      padding: 8px 12px;
      margin-bottom: 12px;
    }
    .title-bar h2 {
      margin: 0 0 4px 0;
      font-size: 12.5pt;
      color: #0b192c;
    }
    .meta-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 9.5pt;
    }
    .meta-grid td {
      border: 1px solid #cbd5e1;
      padding: 5px 8px;
    }
    .kpi-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    .kpi-table td {
      width: 25%;
      border: 1px solid #cbd5e1;
      padding: 8px;
      text-align: center;
      background: #f8fafc;
    }
    .kpi-val {
      font-size: 15pt;
      font-weight: bold;
      color: #0f4c5c;
    }
    .kpi-lbl {
      font-size: 8.5pt;
      text-transform: uppercase;
      color: #475569;
    }
    h3 {
      font-size: 11pt;
      font-weight: bold;
      color: #0f4c5c;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
      margin: 14px 0 8px 0;
      page-break-after: avoid;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 9.5pt;
    }
    table.data-table th {
      background: #0b192c;
      color: #ffffff;
      padding: 5px 7px;
      border: 1px solid #0b192c;
      text-align: left;
      font-size: 9pt;
    }
    table.data-table td {
      padding: 4.5px 7px;
      border: 1px solid #cbd5e1;
      vertical-align: top;
    }
    table.data-table tr:nth-child(even) td {
      background: #f8fafc;
    }
    .visual-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    .visual-grid td {
      width: 50%;
      border: 1px solid #cbd5e1;
      padding: 8px;
      vertical-align: middle;
      text-align: center;
    }
    .sign-grid {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      font-size: 9.5pt;
    }
    .sign-grid td {
      width: 33.3%;
      border: 1px solid #cbd5e1;
      padding: 24px 8px 8px 8px;
      text-align: center;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header-box">
      <div>
        <div class="org-title">SANKARA EYE FOUNDATION, INDIA</div>
        <div class="org-sub">Sri Kanchi Kamakoti Medical Trust • 5S Digital Audit &amp; Kaizen Directorate</div>
      </div>
      <div class="doc-badge">
        <strong>A4 Executive Audit Report</strong><br />
        Generated: ${esc(dateGenerated)}<br />
        Prepared By: ${esc(payload.generatedBy)}
      </div>
    </div>

    <div class="title-bar">
      <h2>${esc(payload.reportTitle)}</h2>
      <div style="font-size:9.5pt;color:#334155;">
        Formal 5S Operational Compliance Summary, Visual Benchmarks &amp; Non-Conformity Register
      </div>
    </div>

    <table class="meta-grid">
      <tr>
        <td><strong>Hospital Unit:</strong> ${esc(payload.unitCode)} (${esc(payload.unitLabel)})</td>
        <td><strong>Time Period:</strong> ${esc(periodStr)}</td>
      </tr>
      <tr>
        <td><strong>Zone Scope:</strong> ${esc(payload.zoneLabel)}</td>
        <td><strong>Department Scope:</strong> ${esc(payload.departmentLabel)}</td>
      </tr>
    </table>

    <table class="kpi-table">
      <tr>
        <td><div class="kpi-val">${payload.overallCompliance}%</div><div class="kpi-lbl">Overall 5S Compliance</div></td>
        <td><div class="kpi-val">${payload.ncs.length}</div><div class="kpi-lbl">Total NCs Logged</div></td>
        <td><div class="kpi-val">${closedNcs}</div><div class="kpi-lbl">Cleared / Closed NCs</div></td>
        <td><div class="kpi-val">${openNcs}</div><div class="kpi-lbl">Pending Open NCs</div></td>
      </tr>
    </table>

    <h3>1. 5S Pillar Visual Analysis (Radar &amp; Pillar Distribution)</h3>
    <table class="visual-grid">
      <tr>
        <td>
          <div style="font-size:9pt;font-weight:bold;margin-bottom:4px;">5S Pentagon Competency Profile</div>
          ${buildRadarSvg(payload.elements)}
        </td>
        <td>
          <div style="font-size:9pt;font-weight:bold;margin-bottom:4px;">5S Pillar Attainment (% &amp; Raw Score)</div>
          ${buildPillarBarSvg(payload.elements)}
        </td>
      </tr>
    </table>

    ${payload.trend && payload.trend.length > 0 ? `
      <h3>2. Compliance Trend Visualization</h3>
      <div style="border:1px solid #cbd5e1;padding:8px;text-align:center;margin-bottom:12px;">
        ${buildTrendBarSvg(payload.trend)}
      </div>
    ` : ''}

    <h3>3. 5S Element Score Breakdown</h3>
    <table class="data-table">
      <thead>
        <tr>
          <th>5S Pillar</th>
          <th style="text-align:center;">Score Obtained</th>
          <th style="text-align:center;">Maximum Score</th>
          <th style="text-align:center;">Compliance %</th>
        </tr>
      </thead>
      <tbody>
        ${payload.elements.map((e) => `
          <tr>
            <td style="font-weight:bold;">${esc(e.label)}</td>
            <td style="text-align:center;">${e.score}</td>
            <td style="text-align:center;">${e.max}</td>
            <td style="text-align:center;font-weight:bold;">${Math.round((e.score / (e.max || 1)) * 100)}%</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    ${rankingRows ? `
      <h3>4. Hospital Unit 5S Ranking Matrix (Unit Codes)</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th style="text-align:center;">Rank</th>
            <th>Unit Code</th>
            <th style="text-align:center;">Overall %</th>
            <th style="text-align:center;">1S</th>
            <th style="text-align:center;">2S</th>
            <th style="text-align:center;">3S</th>
            <th style="text-align:center;">4S</th>
            <th style="text-align:center;">5S</th>
            <th style="text-align:center;">Pending NCs</th>
          </tr>
        </thead>
        <tbody>${rankingRows}</tbody>
      </table>
    ` : ''}

    ${cpRows ? `
      <h3>5. Checkpoint Score Summary (Q1–Q36)</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>Pillar</th>
            <th>Area</th>
            <th>Checkpoint Standard</th>
            <th style="text-align:center;">Score</th>
          </tr>
        </thead>
        <tbody>${cpRows}</tbody>
      </table>
    ` : ''}

    <h3>Non-Conformity (NC) &amp; Corrective Action Log (${payload.ncs.length} Records)</h3>
    <table class="data-table">
      <thead>
        <tr>
          <th>NC ID</th>
          <th>Unit Code</th>
          <th>Zone</th>
          <th>Department</th>
          <th>Observation / Checkpoint</th>
          <th style="text-align:center;">Status</th>
          <th>Corrective Action / Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${ncRows || '<tr><td colspan="7" style="text-align:center;color:#64748b;">No Non-Conformities recorded for selected scope.</td></tr>'}
      </tbody>
    </table>

    <table class="sign-grid">
      <tr>
        <td><strong>Prepared By (5S / Quality Team)</strong><br /><span style="font-size:8.5pt;color:#475569;">${esc(payload.generatedBy)}</span></td>
        <td><strong>Unit Head Verification</strong><br /><span style="font-size:8.5pt;color:#475569;">Unit Code: ${esc(payload.unitCode)}</span></td>
        <td><strong>President / Central Operations Approval</strong><br /><span style="font-size:8.5pt;color:#475569;">Sankara Eye Foundation, India</span></td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export function exportFiveSWordReport(payload: FiveSReportExportPayload): void {
  const html = buildFiveSA4ReportHtml(payload);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `5S_Report_${payload.unitCode}_${payload.timeframe.subPeriod.replace(/\s+/g, '_')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFiveSPdfReport(payload: FiveSReportExportPayload): void {
  const html = buildFiveSA4ReportHtml(payload);
  const printWin = window.open('', '_blank', 'width=960,height=1100');
  if (!printWin) {
    alert('Please allow pop-ups in your browser to open the A4 PDF report preview.');
    return;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  setTimeout(() => {
    try {
      printWin.focus();
      printWin.print();
    } catch (_) {}
  }, 350);
}

export function exportFiveSDetailedCsv(payload: FiveSReportExportPayload): void {
  const periodStr = formatFiveSTimeframeLabel(payload.timeframe);
  const closedNcs = payload.ncs.filter((n) => n.status === 'Closed').length;
  const openNcs = payload.ncs.length - closedNcs;
  const rows: (string | number)[][] = [
    ['SANKARA EYE FOUNDATION INDIA - 5S AUDIT DETAILED REPORT'],
    ['Report Title', payload.reportTitle],
    ['Unit Code', payload.unitCode],
    ['Hospital Unit', payload.unitLabel],
    ['Zone Scope', payload.zoneLabel],
    ['Department Scope', payload.departmentLabel],
    ['Timeframe', periodStr],
    ['Overall Compliance %', `${payload.overallCompliance}%`],
    ['Total NCs', payload.ncs.length, 'Cleared NCs', closedNcs, 'Pending NCs', openNcs],
    [],
    ['5S PILLAR BREAKDOWN'],
    ['5S Pillar', 'Score Obtained', 'Max Score', 'Compliance %'],
    ...payload.elements.map((e) => [e.label, e.score, e.max, `${Math.round((e.score / (e.max || 1)) * 100)}%`])
  ];

  if (payload.unitRankings && payload.unitRankings.length > 0) {
    rows.push([], ['UNIT 5S RANKING MATRIX (CANONICAL CODES)']);
    rows.push(['Rank', 'Unit Code', 'Overall %', '1S %', '2S %', '3S %', '4S %', '5S %', 'Open NCs']);
    payload.unitRankings.forEach((u, idx) => {
      rows.push([idx + 1, u.code, `${u.overall}%`, `${u.s1}%`, `${u.s2}%`, `${u.s3}%`, `${u.s4}%`, `${u.s5}%`, u.openNcs]);
    });
  }

  if (payload.checkpoints && payload.checkpoints.length > 0) {
    rows.push([], ['QUESTION-WISE CHECKPOINT SCORES (Q1-Q36)']);
    rows.push(['#', 'Pillar', 'Area', 'Checkpoint Standard', 'Evidence Standard', 'Score (Out of 3)']);
    payload.checkpoints.forEach((c) => {
      rows.push([c.slNo, c.section, c.area, c.point, c.evidence, c.scoreObtained.toFixed(1)]);
    });
  }

  rows.push([], ['NON-CONFORMITY (NC) & CORRECTIVE ACTION DETAILS']);
  rows.push(['NC ID', 'Unit Code', 'Zone', 'Department', 'Checkpoint', 'Score', 'Status', 'Corrective Action', 'Days to Close', 'Raised Date']);
  payload.ncs.forEach((n) => {
    rows.push([
      n.id,
      n.unit,
      n.zone,
      n.department,
      n.checkpointText,
      n.score,
      n.status,
      n.correctiveAction || n.auditorComment || '',
      n.daysToClose || 'Pending',
      n.raisedDate
    ]);
  });

  const csvContent =
    '\ufeff' +
    rows
      .map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `5S_Detailed_Report_${payload.unitCode}_${payload.timeframe.subPeriod.replace(/\s+/g, '_')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
