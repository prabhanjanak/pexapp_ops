import { FiveSAudit, FiveSNonConformity, FiveSPeriodType, FiveSTimeframe } from './types';

export const FY_MONTHS_MAP: Record<string, Array<{ label: string; value: string; short: string; year: string }>> = {
  'FY24-25': [
    { short: 'Apr', year: '2024', value: 'Apr 2024', label: 'Apr 2024' },
    { short: 'May', year: '2024', value: 'May 2024', label: 'May 2024' },
    { short: 'Jun', year: '2024', value: 'Jun 2024', label: 'Jun 2024' },
    { short: 'Jul', year: '2024', value: 'Jul 2024', label: 'Jul 2024' },
    { short: 'Aug', year: '2024', value: 'Aug 2024', label: 'Aug 2024' },
    { short: 'Sep', year: '2024', value: 'Sep 2024', label: 'Sep 2024' },
    { short: 'Oct', year: '2024', value: 'Oct 2024', label: 'Oct 2024' },
    { short: 'Nov', year: '2024', value: 'Nov 2024', label: 'Nov 2024' },
    { short: 'Dec', year: '2024', value: 'Dec 2024', label: 'Dec 2024' },
    { short: 'Jan', year: '2025', value: 'Jan 2025', label: 'Jan 2025' },
    { short: 'Feb', year: '2025', value: 'Feb 2025', label: 'Feb 2025' },
    { short: 'Mar', year: '2025', value: 'Mar 2025', label: 'Mar 2025' }
  ],
  'FY25-26': [
    { short: 'Apr', year: '2025', value: 'Apr 2025', label: 'Apr 2025' },
    { short: 'May', year: '2025', value: 'May 2025', label: 'May 2025' },
    { short: 'Jun', year: '2025', value: 'Jun 2025', label: 'Jun 2025' },
    { short: 'Jul', year: '2025', value: 'Jul 2025', label: 'Jul 2025' },
    { short: 'Aug', year: '2025', value: 'Aug 2025', label: 'Aug 2025' },
    { short: 'Sep', year: '2025', value: 'Sep 2025', label: 'Sep 2025' },
    { short: 'Oct', year: '2025', value: 'Oct 2025', label: 'Oct 2025' },
    { short: 'Nov', year: '2025', value: 'Nov 2025', label: 'Nov 2025' },
    { short: 'Dec', year: '2025', value: 'Dec 2025', label: 'Dec 2025' },
    { short: 'Jan', year: '2026', value: 'Jan 2026', label: 'Jan 2026' },
    { short: 'Feb', year: '2026', value: 'Feb 2026', label: 'Feb 2026' },
    { short: 'Mar', year: '2026', value: 'Mar 2026', label: 'Mar 2026' }
  ],
  'FY26-27': [
    { short: 'Apr', year: '2026', value: 'Apr 2026', label: 'Apr 2026' },
    { short: 'May', year: '2026', value: 'May 2026', label: 'May 2026' },
    { short: 'Jun', year: '2026', value: 'Jun 2026', label: 'Jun 2026' },
    { short: 'Jul', year: '2026', value: 'Jul 2026', label: 'Jul 2026' },
    { short: 'Aug', year: '2026', value: 'Aug 2026', label: 'Aug 2026' },
    { short: 'Sep', year: '2026', value: 'Sep 2026', label: 'Sep 2026' },
    { short: 'Oct', year: '2026', value: 'Oct 2026', label: 'Oct 2026' },
    { short: 'Nov', year: '2026', value: 'Nov 2026', label: 'Nov 2026' },
    { short: 'Dec', year: '2026', value: 'Dec 2026', label: 'Dec 2026' },
    { short: 'Jan', year: '2027', value: 'Jan 2027', label: 'Jan 2027' },
    { short: 'Feb', year: '2027', value: 'Feb 2027', label: 'Feb 2027' },
    { short: 'Mar', year: '2027', value: 'Mar 2027', label: 'Mar 2027' }
  ]
};

export const FIVE_S_FY_OPTIONS = ['FY26-27', 'FY25-26', 'FY24-25'];

export const QUARTERLY_OPTIONS = [
  { value: 'Q1', label: '1st Quarter (Apr – Jun)', months: ['Apr', 'May', 'Jun'] },
  { value: 'Q2', label: '2nd Quarter (Jul – Sep)', months: ['Jul', 'Aug', 'Sep'] },
  { value: 'Q3', label: '3rd Quarter (Oct – Dec)', months: ['Oct', 'Nov', 'Dec'] },
  { value: 'Q4', label: '4th Quarter (Jan – Mar)', months: ['Jan', 'Feb', 'Mar'] }
];

export const HALF_YEARLY_OPTIONS = [
  { value: 'H1', label: '1st Half (Apr – Sep)', months: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'] },
  { value: 'H2', label: '2nd Half (Oct – Mar)', months: ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'] }
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getPreviousMonthContext(refDate: Date = new Date()): { fy: string; subPeriod: string; monthShort: string; year: string } {
  const prev = new Date(refDate.getFullYear(), refDate.getMonth() - 1, 1);
  const monthShort = SHORT_MONTHS[prev.getMonth()];
  const yr = prev.getFullYear();
  const startYr = prev.getMonth() >= 3 ? yr : yr - 1;
  const fyKey = `FY${String(startYr).slice(2)}-${String(startYr + 1).slice(2)}`;
  const fy = FY_MONTHS_MAP[fyKey] ? fyKey : 'FY26-27';
  return {
    fy,
    subPeriod: `${monthShort} ${yr}`,
    monthShort,
    year: String(yr)
  };
}

export function getDefaultFiveSTimeframe(): FiveSTimeframe {
  const prev = getPreviousMonthContext();
  return {
    fy: prev.fy,
    periodType: 'MONTHLY',
    subPeriod: prev.subPeriod
  };
}

export function getSubPeriodOptionsForFiveS(fy: string, periodType: FiveSPeriodType): Array<{ value: string; label: string }> {
  if (periodType === 'QUARTERLY') {
    return QUARTERLY_OPTIONS.map((q) => ({ value: q.value, label: q.label }));
  }
  if (periodType === 'HALF_YEARLY') {
    return HALF_YEARLY_OPTIONS.map((h) => ({ value: h.value, label: h.label }));
  }
  if (periodType === 'YEARLY') {
    return [{ value: 'YEAR', label: `Complete Year (${fy})` }];
  }
  const months = FY_MONTHS_MAP[fy] || FY_MONTHS_MAP['FY26-27'];
  return months.map((m) => ({ value: m.value, label: m.label }));
}

export function getTimeframeAllowedMonths(tf: FiveSTimeframe): Array<{ short: string; year: string; value: string }> {
  const months = FY_MONTHS_MAP[tf.fy] || FY_MONTHS_MAP['FY26-27'];
  if (tf.periodType === 'YEARLY') return months;
  if (tf.periodType === 'HALF_YEARLY') {
    const def = HALF_YEARLY_OPTIONS.find((h) => h.value === tf.subPeriod) || HALF_YEARLY_OPTIONS[0];
    return months.filter((m) => def.months.includes(m.short));
  }
  if (tf.periodType === 'QUARTERLY') {
    const def = QUARTERLY_OPTIONS.find((q) => q.value === tf.subPeriod) || QUARTERLY_OPTIONS[2];
    return months.filter((m) => def.months.includes(m.short));
  }
  const matched = months.find((m) => m.value === tf.subPeriod || m.short === tf.subPeriod);
  return matched ? [matched] : [months[0]];
}

export function formatFiveSTimeframeLabel(tf: FiveSTimeframe): string {
  if (tf.periodType === 'YEARLY') return `Complete Year (${tf.fy})`;
  if (tf.periodType === 'HALF_YEARLY') {
    const h = HALF_YEARLY_OPTIONS.find((x) => x.value === tf.subPeriod);
    return `${h ? h.label : tf.subPeriod} • ${tf.fy}`;
  }
  if (tf.periodType === 'QUARTERLY') {
    const q = QUARTERLY_OPTIONS.find((x) => x.value === tf.subPeriod);
    return `${q ? q.label : tf.subPeriod} • ${tf.fy}`;
  }
  return `${tf.subPeriod} (${tf.fy})`;
}

export function getFiveSTimeframeMultiplier(tf: FiveSTimeframe): number {
  const fyOffset = tf.fy === 'FY24-25' ? -0.05 : tf.fy === 'FY25-26' ? -0.02 : 0;
  if (tf.periodType === 'YEARLY') return Math.max(0.85, 0.99 + fyOffset);
  if (tf.periodType === 'HALF_YEARLY') {
    return (tf.subPeriod === 'H1' ? 0.96 : 1.0) + fyOffset;
  }
  if (tf.periodType === 'QUARTERLY') {
    const qMap: Record<string, number> = { Q1: 0.94, Q2: 0.97, Q3: 1.0, Q4: 1.01 };
    return (qMap[tf.subPeriod] || 0.98) + fyOffset;
  }
  const list = FY_MONTHS_MAP[tf.fy] || FY_MONTHS_MAP['FY26-27'];
  const idx = Math.max(0, list.findIndex((m) => m.value === tf.subPeriod || m.short === tf.subPeriod));
  return 0.91 + (idx / 12) * 0.1 + fyOffset;
}

export function auditMatchesFiveSTimeframe(audit: FiveSAudit, tf: FiveSTimeframe): boolean {
  const allowed = getTimeframeAllowedMonths(tf);
  const monShort = String(audit.month || '').trim().slice(0, 3).toLowerCase();
  const yrStr = String(audit.year || '').trim();
  return allowed.some((m) => m.short.toLowerCase() === monShort && m.year === yrStr);
}

export function ncMatchesFiveSTimeframe(nc: FiveSNonConformity, tf: FiveSTimeframe): boolean {
  const dStr = String(nc.raisedDate || '').trim();
  const dt = dStr ? new Date(dStr) : null;
  if (!dt || Number.isNaN(dt.getTime())) return true;
  const monShort = SHORT_MONTHS[dt.getMonth()].toLowerCase();
  const yrStr = String(dt.getFullYear());
  const allowed = getTimeframeAllowedMonths(tf);
  return allowed.some((m) => m.short.toLowerCase() === monShort && m.year === yrStr);
}
