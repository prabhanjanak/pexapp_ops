import { HospitalUnit, User } from '../types';
import { api } from '../services/api';

export interface UnitAssigneeOption {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  source: 'unit_head' | 'user' | 'employee';
}

const UNIT_ID_TO_OPEX_CODE: Record<string, string> = {
  'unit-anand': 'AND',
  'unit-bangalore': 'BLR',
  'unit-coimbatore-city': 'CCH',
  'unit-coimbatore': 'CBE',
  'unit-guntur': 'GNT',
  'unit-hyderabad': 'HYD',
  'unit-indore': 'IND',
  'unit-jaipur': 'JAI',
  'unit-kanpur': 'KAN',
  'unit-krishnankoil': 'KKL',
  'unit-ludhiana': 'LDH',
  'unit-shimoga': 'SMG',
  'unit-varanasi': 'VNS',
  'unit-panvel': 'PVL',
};

/**
 * Loads all active assignable staff & Unit Heads for a given hospital unit,
 * combining Unit Employee Master records, active Users scoped to that unit,
 * and parsed Unit Head leadership metadata.
 */
export async function loadUnitAssignees(
  unitId?: string,
  unitMeta?: Partial<HospitalUnit> | null
): Promise<UnitAssigneeOption[]> {
  if (!unitId) return [];

  const [employeesRes, usersRes] = await Promise.all([
    api.getUnitEmployees(unitId, true).catch(() => []),
    api.getUsers().catch(() => []),
  ]);

  const byKey = new Map<string, UnitAssigneeOption>();
  const opCode = (unitMeta?.code || UNIT_ID_TO_OPEX_CODE[unitId] || '').toUpperCase();
  const unitNameLower = String(unitMeta?.name || '').trim().toLowerCase();

  const upsert = (item: UnitAssigneeOption) => {
    const cleanName = item.name.trim();
    if (!cleanName) return;
    const key = item.email
      ? item.email.trim().toLowerCase()
      : `name:${cleanName.toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...item, name: cleanName });
    } else if (existing.source !== 'unit_head' && item.source === 'unit_head') {
      byKey.set(key, {
        ...existing,
        ...item,
        name: cleanName,
        email: item.email || existing.email,
        designation: item.designation || existing.designation,
        department: item.department || existing.department,
      });
    }
  };

  // 1. Active unit-scoped users from User Directory (includes Unit Heads like Gayatri Shantharam & Anitha S)
  const usersList: User[] = Array.isArray(usersRes) ? usersRes : [];
  for (const u of usersList) {
    if (!u || u.status === 'Inactive' || u.status === 'Suspended') continue;
    const roleLower = String(u.role || '').toLowerCase();
    const matchesUnit =
      u.unitId === unitId ||
      (unitNameLower && String(u.unitName || '').trim().toLowerCase() === unitNameLower) ||
      (opCode && Array.isArray(u.assignedUnits) && !u.assignedUnits.includes('ALL') && u.assignedUnits.includes(opCode));

    if (!matchesUnit) continue;

    const isUh = roleLower.includes('unit head');
    upsert({
      id: u.id,
      name: u.name,
      email: u.email || '',
      department: u.department || (isUh ? 'Hospital Leadership' : 'Hospital Operations'),
      designation: u.designation || u.role || 'Staff',
      source: isUh ? 'unit_head' : 'user',
    });
  }

  // 2. Active records from Unit Employee Master
  for (const emp of Array.isArray(employeesRes) ? employeesRes : []) {
    if (!emp || emp.status !== 'Active') continue;
    const isUh = String(emp.designation || '').toLowerCase().includes('unit head');
    upsert({
      id: emp.id,
      name: emp.name,
      email: emp.email || '',
      department: emp.department || 'Operations',
      designation: emp.designation || emp.department || 'Unit Staff',
      source: isUh ? 'unit_head' : 'employee',
    });
  }

  // 3. Fallback: parse slash-separated Unit Head names from HospitalUnit metadata if not already listed
  const headStr = String(unitMeta?.unitHead || unitMeta?.contactHead || '').trim();
  if (headStr) {
    for (const part of headStr.split('/')) {
      const clean = part.trim();
      if (!clean) continue;
      const alreadyExists = Array.from(byKey.values()).some(
        (x) => x.name.toLowerCase() === clean.toLowerCase()
      );
      if (!alreadyExists) {
        upsert({
          id: `uh-${unitId}-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: clean,
          email: unitMeta?.unitHeadEmail || '',
          department: 'Hospital Leadership',
          designation: 'Unit Head',
          source: 'unit_head',
        });
      }
    }
  }

  const order: Record<UnitAssigneeOption['source'], number> = {
    unit_head: 0,
    user: 1,
    employee: 2,
  };

  return Array.from(byKey.values()).sort((a, b) => {
    const diff = order[a.source] - order[b.source];
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}
