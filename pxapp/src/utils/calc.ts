import { HospitalUnit, Bottleneck, UnitStats, OrgStats, BottleneckStatus, STATUS_PERCENT_MAP } from '../types';

export function normalizeStatus(status: string, percentComplete?: number): BottleneckStatus {
  if (percentComplete !== undefined && percentComplete >= 100) return 'Completed';
  if (!status) return 'Not Started';
  const s = status.trim().toLowerCase();
  if (s.includes('complete') || s.includes('resolved') || s.includes('closed') || s.includes('done')) {
    return 'Completed';
  }
  if (s.includes('progress') || s.includes('assigned') || s.includes('verifying') || s.includes('working') || s.includes('intervention')) {
    return 'In progress';
  }
  return 'Not Started';
}

export function calculateUnitStats(bottlenecks: Bottleneck[]): UnitStats {
  if (!Array.isArray(bottlenecks) || bottlenecks.length === 0) {
    return {
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0,
      acknowledge: 0,
      acknowledged: 0,
      assignedWork: 0,
      verifying: 0,
      notStarted: 0,
      avgPercent: 0
    };
  }

  let notStarted = 0;
  let inProgress = 0;
  let completed = 0;
  let totalPercentSum = 0;

  for (const b of bottlenecks) {
    if (!b) continue;
    const normStatus = normalizeStatus(b.status, b.percentComplete);
    if (normStatus === 'Not Started') notStarted++;
    else if (normStatus === 'In progress') inProgress++;
    else if (normStatus === 'Completed') completed++;

    const percent = b.percentComplete !== undefined && b.percentComplete >= 0 
      ? b.percentComplete 
      : (STATUS_PERCENT_MAP[normStatus] ?? 0);

    totalPercentSum += Math.min(100, Math.max(0, percent));
  }

  const avgPercent = Math.round(totalPercentSum / bottlenecks.length);

  return {
    total: bottlenecks.length,
    pending: notStarted,
    inProgress,
    completed,
    acknowledge: notStarted,
    acknowledged: notStarted,
    assignedWork: inProgress,
    verifying: 0,
    notStarted,
    avgPercent
  };
}

export function calculateOrgStats(units: HospitalUnit[]): OrgStats {
  let assessedUnits = 0;
  let totalBottlenecks = 0;
  let pending = 0;
  let inProgress = 0;
  let completed = 0;
  let unitAvgSum = 0;

  for (const unit of units) {
    const unitBottlenecks = Array.isArray(unit?.bottlenecks) ? unit.bottlenecks : [];
    const isUnitAssessed = unit.isAssessed || unitBottlenecks.length > 0;
    if (isUnitAssessed && unitBottlenecks.length > 0) {
      assessedUnits++;
      const stats = calculateUnitStats(unitBottlenecks);
      totalBottlenecks += stats.total;
      pending += stats.pending;
      inProgress += stats.inProgress;
      completed += stats.completed;
      unitAvgSum += stats.avgPercent;
    }
  }

  const pendingUnits = units.length - assessedUnits;
  const orgAvgPercent = assessedUnits > 0 ? Math.round(unitAvgSum / assessedUnits) : 0;

  return {
    totalUnits: units.length,
    assessedUnits,
    pendingUnits,
    totalBottlenecks,
    pending,
    inProgress,
    completed,
    acknowledge: pending,
    acknowledged: pending,
    assignedWork: inProgress,
    verifying: 0,
    notStarted: pending,
    orgAvgPercent
  };
}

export function getStatusBadgeStyle(status: string) {
  const raw = (status || '').trim();
  if (raw === 'Requires MHQ Intervention') {
    return {
      badge: 'bg-purple-100 text-purple-950 border-purple-400 font-black shadow-xs',
      dot: 'bg-purple-600 animate-pulse',
      bar: 'bg-purple-600',
      label: 'Requires MHQ Intervention'
    };
  }
  if (raw === 'Resolved by MHQ') {
    return {
      badge: 'bg-teal-50 text-teal-900 border-teal-300 font-black',
      dot: 'bg-teal-600',
      bar: 'bg-teal-600',
      label: 'Resolved by MHQ'
    };
  }
  if (raw === 'Resolved by Unit') {
    return {
      badge: 'bg-emerald-50 text-emerald-900 border-emerald-300 font-black',
      dot: 'bg-emerald-600',
      bar: 'bg-emerald-600',
      label: 'Resolved by Unit'
    };
  }
  if (raw === 'Acknowledged') {
    return {
      badge: 'bg-blue-50 text-blue-900 border-blue-300 font-extrabold',
      dot: 'bg-blue-600',
      bar: 'bg-blue-600',
      label: 'Acknowledged'
    };
  }
  if (raw === 'Assigned to Employee') {
    return {
      badge: 'bg-indigo-50 text-indigo-900 border-indigo-300 font-extrabold',
      dot: 'bg-indigo-600',
      bar: 'bg-indigo-600',
      label: 'Assigned to Employee'
    };
  }
  if (raw === 'Raised by MHQ' || raw === 'Pending Acknowledgement') {
    return {
      badge: 'bg-amber-100 text-amber-950 border-amber-400 font-black',
      dot: 'bg-amber-600 animate-pulse',
      bar: 'bg-amber-500',
      label: raw
    };
  }

  const norm = normalizeStatus(status);
  switch (norm) {
    case 'Completed':
      return {
        badge: 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100/90',
        dot: 'bg-emerald-500',
        bar: 'bg-gradient-to-r from-emerald-500 to-teal-500',
        label: 'Completed'
      };
    case 'In progress':
      return {
        badge: 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100/90',
        dot: 'bg-amber-500',
        bar: 'bg-gradient-to-r from-orange-500 via-amber-500 to-amber-400',
        label: 'In Progress'
      };
    case 'Not Started':
    default:
      return {
        badge: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200/90',
        dot: 'bg-slate-500',
        bar: 'bg-gradient-to-r from-slate-400 to-slate-500',
        label: 'Not Started'
      };
  }
}

export function getImpactBadgeStyle(impact: string = 'Medium') {
  switch (impact) {
    case 'High':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Medium':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Low':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
