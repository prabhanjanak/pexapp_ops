export type AppModuleId = 'fives' | 'bottleneck' | 'op_excellence';

export const APP_MODULE_OPTIONS: Array<{
  id: AppModuleId;
  shortLabel: string;
  label: string;
  description: string;
}> = [
  {
    id: 'fives',
    shortLabel: '5S Audit',
    label: '5S : Rapid Transformation Initiative',
    description: 'Kaizen audits, red-tagging & NC closures'
  },
  {
    id: 'bottleneck',
    shortLabel: 'Patient Experience',
    label: 'Project Patient Experience (Bottlenecks)',
    description: 'Unit bottlenecks, photo evidence & MHQ routing'
  },
  {
    id: 'op_excellence',
    shortLabel: 'Op. Excellence',
    label: 'Sankara Operational Excellence Platform',
    description: 'Monthly KPI governance, 5-year trends & directives'
  }
];

const ALL_MODULES: AppModuleId[] = ['fives', 'bottleneck', 'op_excellence'];

export function parseAppAccessModules(appAccess?: string | null): AppModuleId[] {
  const raw = String(appAccess || '').trim().toLowerCase();
  if (raw === 'none') {
    return [];
  }
  if (!raw || raw === 'both' || raw === 'all') {
    return [...ALL_MODULES];
  }
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter((p): p is AppModuleId => p === 'fives' || p === 'bottleneck' || p === 'op_excellence');

  return ALL_MODULES.filter((m) => parts.includes(m));
}

export function serializeAppAccessModules(modules: AppModuleId[]): string {
  const unique = ALL_MODULES.filter((m) => modules.includes(m));
  if (unique.length === 0) {
    return 'none';
  }
  if (unique.length === ALL_MODULES.length) {
    return 'both';
  }
  return unique.join(',');
}

export function isSuperAdminUserLike(user?: { role?: string; name?: string; email?: string } | null): boolean {
  if (!user) return false;
  const emailLower = (user.email || '').toLowerCase();
  const nameLower = (user.name || '').toLowerCase();
  return (
    user.role === 'Super Admin' ||
    user.role === 'IT Admin' ||
    emailLower.includes('prabhanjan') ||
    nameLower.includes('prabhanjan')
  );
}

export function hasModuleAccess(
  user: { role?: string; name?: string; email?: string; appAccess?: string | null } | null | undefined,
  moduleId: AppModuleId
): boolean {
  if (!user) return false;
  if (isSuperAdminUserLike(user)) return true;
  const raw = String(user.appAccess || '').trim().toLowerCase();
  if (raw === 'none') return false;
  if (!raw) {
    const roleLower = (user.role || '').toLowerCase();
    const is5SDefault =
      roleLower.includes('auditor') ||
      roleLower.includes('zonal') ||
      roleLower.includes('incharge') ||
      roleLower.includes('department');
    return is5SDefault ? moduleId === 'fives' : true;
  }
  return parseAppAccessModules(raw).includes(moduleId);
}
