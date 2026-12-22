import React, { useState, useEffect } from 'react';
import { User, HospitalUnit, UserRole, isExecutiveLeadershipRole } from '../types';
import { api } from '../services/api';
import {
  APP_MODULE_OPTIONS,
  AppModuleId,
  parseAppAccessModules,
  serializeAppAccessModules
} from '../utils/appAccess';
import {
  Users,
  UserPlus,
  Search,
  KeyRound,
  Edit2,
  Trash2,
  ArrowLeft,
  ShieldCheck,
  Building2,
  CheckCircle2,
  AlertTriangle,
  X,
  Lock,
  Sparkles,
  RefreshCw,
  Activity,
  Layers,
  RotateCcw,
  UserCheck,
  UserX,
  SlidersHorizontal
} from 'lucide-react';

interface StaffDirectoryViewProps {
  currentUser: User;
  units: HospitalUnit[];
  onBackToPortal: () => void;
  backLabel?: string;
  onRefreshData?: () => void;
}

const OPEX_UNIT_CODES: Array<{ code: string; label: string; pxId: string }> = [
  { code: 'CBE', label: 'Coimbatore (CBE)', pxId: 'unit-coimbatore' },
  { code: 'CCH', label: 'RS Puram City (CCH)', pxId: 'unit-coimbatore-city' },
  { code: 'GNT', label: 'Guntur (GNT)', pxId: 'unit-guntur' },
  { code: 'BLR', label: 'Bangalore (BLR)', pxId: 'unit-bangalore' },
  { code: 'SMG', label: 'Shivamogga (SMG)', pxId: 'unit-shimoga' },
  { code: 'AND', label: 'Anand (AND)', pxId: 'unit-anand' },
  { code: 'KAN', label: 'Kanpur (KAN)', pxId: 'unit-kanpur' },
  { code: 'JAI', label: 'Jaipur (JAI)', pxId: 'unit-jaipur' },
  { code: 'LDH', label: 'Ludhiana (LDH)', pxId: 'unit-ludhiana' },
  { code: 'IND', label: 'Indore (IND)', pxId: 'unit-indore' },
  { code: 'PVL', label: 'Panvel (PVL)', pxId: 'unit-panvel' },
  { code: 'HYD', label: 'Hyderabad (HYD)', pxId: 'unit-hyderabad' },
  { code: 'VNS', label: 'Varanasi (VNS)', pxId: 'unit-varanasi' },
  { code: 'KKL', label: 'Krishnankoil (KKL)', pxId: 'unit-krishnankoil' }
];

const OPEX_SCREEN_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'network', label: 'Network Matrix' },
  { key: 'kpi', label: 'All-KPI Dashboard' },
  { key: 'forecast', label: 'Performance Forecast' },
  { key: 'focus', label: 'Focus Areas' },
  { key: 'review', label: '6-Slide Unit Review' },
  { key: 'entry', label: 'Monthly Data Entry' },
  { key: 'planner', label: 'Tasks & Action Tracker' },
  { key: 'discussions', label: 'Data Discussions' },
  { key: 'practices', label: 'Best Practice Exchange' },
  { key: 'org', label: 'Organization & Governance' },
  { key: 'bharath_planner', label: 'Executive To-Do Planner' }
];

function buildEmptyAllowedTabs(): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  OPEX_SCREEN_OPTIONS.forEach((opt) => {
    out[opt.key] = false;
  });
  return out;
}

function buildDefaultAllowedTabs(role: UserRole): Record<string, boolean> {
  const isNetwork =
    role === 'Super Admin' ||
    role === 'Chief Technology Officer' ||
    role === 'IT Admin' ||
    isExecutiveLeadershipRole(role) ||
    role === 'Operations Team' ||
    role === 'Super Admin (View Only)';

  const out: Record<string, boolean> = {};
  OPEX_SCREEN_OPTIONS.forEach((opt) => {
    if (role === 'Super Admin' || role === 'Chief Technology Officer' || role === 'IT Admin') {
      out[opt.key] = true;
    } else if (isNetwork) {
      out[opt.key] = opt.key !== 'bharath_planner';
    } else {
      out[opt.key] = ['review', 'entry', 'planner', 'discussions', 'practices', 'kpi'].includes(opt.key);
    }
  });
  return out;
}

export const StaffDirectoryView: React.FC<StaffDirectoryViewProps> = ({
  currentUser,
  units,
  onBackToPortal,
  backLabel = 'Back to Module Portal',
  onRefreshData
}) => {
  const isSuperAdmin =
    currentUser.role === 'Super Admin' ||
    currentUser.role === 'Chief Technology Officer' ||
    currentUser.role === 'IT Admin' ||
    (currentUser.email || '').toLowerCase().includes('prabhanjan') ||
    (currentUser.name || '').toLowerCase().includes('prabhanjan');

  const [usersList, setUsersList] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('ALL');
  const [selectedAccessFilter, setSelectedAccessFilter] = useState<string>('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'ALL' | 'Active' | 'INACTIVE'>('ALL');

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<User | null>(null);
  const [resetPwdTargetUser, setResetPwdTargetUser] = useState<User | null>(null);
  const [resetPwdCustomValue, setResetPwdCustomValue] = useState('Sankara@123');
  const [isResettingPwd, setIsResettingPwd] = useState(false);
  const [showResetDbModal, setShowResetDbModal] = useState(false);
  const [isResettingDb, setIsResettingDb] = useState(false);

  // Unified Form Fields (Core RBAC + Module 3 Operational Excellence Permissions)
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Unit Head');
  const [formUnitId, setFormUnitId] = useState(units[0]?.id || 'unit-coimbatore');
  const [formZoneId, setFormZoneId] = useState('Zone 1');
  const [formDepartment, setFormDepartment] = useState('Doctor consultation rooms');
  const [formSelectedModules, setFormSelectedModules] = useState<AppModuleId[]>(['fives', 'bottleneck', 'op_excellence']);
  const [formStatus, setFormStatus] = useState<'Active' | 'Inactive' | 'Suspended'>('Active');
  const [formAssignedUnits, setFormAssignedUnits] = useState<string[]>(['CBE']);
  const [formAllowedTabs, setFormAllowedTabs] = useState<Record<string, boolean>>(buildDefaultAllowedTabs('Unit Head'));
  const [formCanViewGraphs, setFormCanViewGraphs] = useState(true);
  const [formCanExportQual, setFormCanExportQual] = useState(false);
  const [formCanMultiUnitForecast, setFormCanMultiUnitForecast] = useState(false);
  const [formIncludeInOrg, setFormIncludeInOrg] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsersList(data);
    } catch (err: any) {
      console.error('Failed to load users:', err);
      showToast('Failed to load staff directory from database', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const resetForm = () => {
    setFormName('');
    setFormEmail('');
    setFormEmpId('');
    setFormRole('Unit Head');
    const firstUnit = units[0]?.id || 'unit-coimbatore';
    setFormUnitId(firstUnit);
    const codeMatch = OPEX_UNIT_CODES.find((x) => x.pxId === firstUnit)?.code || 'CBE';
    setFormAssignedUnits([codeMatch]);
    setFormZoneId('Zone 1');
    setFormDepartment('Hospital Operations');
    setFormSelectedModules(['fives', 'bottleneck', 'op_excellence']);
    setFormStatus('Active');
    setFormAllowedTabs(buildDefaultAllowedTabs('Unit Head'));
    setFormCanViewGraphs(true);
    setFormCanExportQual(false);
    setFormCanMultiUnitForecast(false);
    setFormIncludeInOrg(false);
    setEditingUser(null);
  };

  const handleRoleSelectChange = (newRole: UserRole) => {
    setFormRole(newRole);
    const isNetwork =
      newRole === 'Super Admin' ||
      newRole === 'Chief Technology Officer' ||
      newRole === 'IT Admin' ||
      isExecutiveLeadershipRole(newRole) ||
      newRole === 'Operations Team' ||
      newRole === 'Super Admin (View Only)';
    if (isNetwork) {
      setFormAssignedUnits(['ALL']);
    } else {
      const codeMatch = OPEX_UNIT_CODES.find((x) => x.pxId === formUnitId)?.code || 'CBE';
      if (formAssignedUnits.includes('ALL') || formAssignedUnits.length === 0) {
        setFormAssignedUnits([codeMatch]);
      }
    }
    if (!editingUser) {
      setFormAllowedTabs(buildDefaultAllowedTabs(newRole));
      setFormCanMultiUnitForecast(isNetwork);
      const is5SRole =
        newRole === 'Auditor' ||
        newRole === 'Zonal Incharge' ||
        newRole === 'Department Incharge';
      setFormSelectedModules(is5SRole ? ['fives'] : ['fives', 'bottleneck', 'op_excellence']);
    }
  };

  const handleUnitSelectChange = (pxUnitId: string) => {
    setFormUnitId(pxUnitId);
    const codeMatch = OPEX_UNIT_CODES.find((x) => x.pxId === pxUnitId)?.code;
    if (codeMatch && !formAssignedUnits.includes('ALL') && formAssignedUnits.length <= 1) {
      setFormAssignedUnits([codeMatch]);
    }
  };

  const toggleAllOpExUnits = (checked: boolean) => {
    if (checked) {
      setFormAssignedUnits(['ALL']);
    } else {
      const codeMatch = OPEX_UNIT_CODES.find((x) => x.pxId === formUnitId)?.code || 'CBE';
      setFormAssignedUnits([codeMatch]);
    }
  };

  const toggleSpecificOpExUnit = (code: string) => {
    if (formAssignedUnits.includes('ALL')) {
      setFormAssignedUnits([code]);
      return;
    }
    const exists = formAssignedUnits.includes(code);
    const next = exists
      ? formAssignedUnits.filter((c) => c !== code)
      : [...formAssignedUnits, code];
    setFormAssignedUnits(next.length > 0 ? next : [code]);
  };

  const buildPayload = () => {
    const cleanEmail = formEmail.trim().toLowerCase();
    const cleanName = formName.trim();
    const cleanEmpId = formEmpId.trim();
    const isUnitScoped =
      formRole === 'Unit Head' ||
      formRole === 'Zonal Incharge' ||
      formRole === 'Department Incharge' ||
      formRole === 'Auditor';
    const assignedUnit = isUnitScoped ? units.find((u) => u.id === formUnitId) : undefined;
    const isZoneScoped = formRole === 'Zonal Incharge' || formRole === 'Department Incharge';
    const cleanDept = formDepartment.trim();

    const designation =
      formRole === 'Unit Head'
        ? `${assignedUnit?.name || 'Unit'} Head`
        : formRole === 'Zonal Incharge'
        ? `Zonal In-Charge • ${formZoneId}`
        : formRole === 'Department Incharge'
        ? `Department In-Charge • ${cleanDept || 'Doctor consultation rooms'}`
        : formRole === 'Auditor'
        ? 'Internal 5S Auditor'
        : formRole === 'President Operations'
        ? 'President – Operations & Administration • LC Member'
        : formRole === 'President Med. Adm & Qlty'
        ? 'President – Medical Administration, Quality • LC Member'
        : formRole === 'President'
        ? 'Office of the President'
        : formRole === 'LC Member'
        ? 'Leadership Council Member'
        : formRole === 'EC Member'
        ? 'Executive Council Member'
        : formRole;

    return {
      name: cleanName,
      email: cleanEmail,
      empId: cleanEmpId || undefined,
      role: formRole,
      unitId: isUnitScoped ? formUnitId : null,
      unitName: assignedUnit ? assignedUnit.name : undefined,
      zoneId: isZoneScoped ? formZoneId : null,
      department: cleanDept || null,
      appAccess: serializeAppAccessModules(formSelectedModules),
      designation,
      status: formStatus,
      assignedUnits: formAssignedUnits.length > 0 ? formAssignedUnits : ['ALL'],
      allowedTabs: formAllowedTabs,
      canViewGraphs: formCanViewGraphs,
      canExportQualitative: formCanExportQual,
      canMultiUnitForecast: formCanMultiUnitForecast,
      excludeFromOrgChart: !formIncludeInOrg
    };
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = formEmail.trim().toLowerCase();
    const cleanName = formName.trim();
    if (!cleanEmail || !cleanName) {
      showToast('Full Name and Email ID are required.', 'error');
      return;
    }

    const payload = buildPayload();
    setIsSavingUser(true);
    try {
      if (editingUser) {
        const updated = await api.updateUser(editingUser.id, payload);
        setUsersList((prev) =>
          prev.map((u) =>
            u.id === updated.id ||
            u.id === editingUser.id ||
            (u.email && updated.email && u.email.toLowerCase() === updated.email.toLowerCase())
              ? updated
              : u
          )
        );

        if (
          currentUser &&
          (currentUser.id === updated.id ||
            currentUser.id === editingUser.id ||
            (currentUser.email && updated.email && currentUser.email.toLowerCase() === updated.email.toLowerCase()))
        ) {
          try {
            const merged = { ...currentUser, ...updated };
            localStorage.setItem('sankara_auth_user', JSON.stringify(merged));
          } catch (_) {}
        }

        showToast(`Saved unified profile & permissions for ${updated.name}!`);
      } else {
        const created = await api.createUser(payload);
        setUsersList((prev) => {
          const filtered = prev.filter((u) => u.id !== created.id && (u.email || '').toLowerCase() !== cleanEmail);
          return [created, ...filtered];
        });
        showToast(`Created account for ${created.name}! Default password: Sankara@123`);
      }

      setShowAddModal(false);
      resetForm();
      await loadUsers();
      onRefreshData?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to save staff account', 'error');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTargetUser) return;
    try {
      await api.deleteUser(deleteTargetUser.id, deleteTargetUser.email, deleteTargetUser.empId);
      setUsersList((prev) =>
        prev.filter(
          (u) =>
            u.id !== deleteTargetUser.id &&
            (u.email || '').toLowerCase() !== (deleteTargetUser.email || '').toLowerCase()
        )
      );
      showToast(`Deleted staff account for ${deleteTargetUser.name} across all modules.`);
      setDeleteTargetUser(null);
      onRefreshData?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete staff account', 'error');
    }
  };

  const handleResetPassword = (targetUser: User) => {
    setResetPwdTargetUser(targetUser);
    setResetPwdCustomValue('Sankara@123');
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdTargetUser) return;
    const pwd = resetPwdCustomValue.trim() || 'Sankara@123';
    if (pwd.length < 6) {
      showToast('Password must be at least 6 characters long.', 'error');
      return;
    }
    setIsResettingPwd(true);
    try {
      const res = await api.resetUserPassword(resetPwdTargetUser.id, pwd);
      showToast(res.message || `Password updated for ${resetPwdTargetUser.name}!`);
      setResetPwdTargetUser(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to reset password', 'error');
    } finally {
      setIsResettingPwd(false);
    }
  };

  const handleExecuteDbReset = async () => {
    setIsResettingDb(true);
    try {
      await api.resetDatabase(currentUser.email);
      try {
        localStorage.removeItem('sankara_local_units_overrides_v1');
        localStorage.removeItem('sankara_px_local_overrides');
        localStorage.removeItem('sankara_offline_bottlenecks');
        localStorage.removeItem('sankara_local_users_overrides_v1');
      } catch (_) {}
      setShowResetDbModal(false);
      showToast('Database reset to clean baseline! Stale records cleared.');
      await loadUsers();
      onRefreshData?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to reset database', 'error');
    } finally {
      setIsResettingDb(false);
    }
  };

  const startEditUser = (u: User) => {
    setEditingUser(u);
    setFormName(u.name || '');
    setFormEmail(u.email || '');
    setFormEmpId(u.empId || '');
    const roleVal = (u.role || 'Unit Head') as UserRole;
    setFormRole(roleVal);
    const defaultPxUnit = u.unitId || units[0]?.id || 'unit-coimbatore';
    setFormUnitId(defaultPxUnit);
    setFormZoneId(u.zoneId || 'Zone 1');
    setFormDepartment(u.department || (u as any).dept || (roleVal === 'Department Incharge' ? 'Doctor consultation rooms' : 'Hospital Operations'));
    setFormSelectedModules(parseAppAccessModules(u.appAccess));
    setFormStatus(u.status || 'Active');

    if (Array.isArray(u.assignedUnits) && u.assignedUnits.length > 0) {
      setFormAssignedUnits(u.assignedUnits);
    } else if (
      roleVal === 'Super Admin' ||
      roleVal === 'Chief Technology Officer' ||
      roleVal === 'IT Admin' ||
      isExecutiveLeadershipRole(roleVal) ||
      roleVal === 'Operations Team'
    ) {
      setFormAssignedUnits(['ALL']);
    } else {
      const codeMatch = OPEX_UNIT_CODES.find((x) => x.pxId === defaultPxUnit)?.code || 'CBE';
      setFormAssignedUnits([codeMatch]);
    }

    setFormAllowedTabs(
      u.allowedTabs && typeof u.allowedTabs === 'object'
        ? { ...buildDefaultAllowedTabs(roleVal), ...u.allowedTabs }
        : buildDefaultAllowedTabs(roleVal)
    );
    setFormCanViewGraphs(u.canViewGraphs !== false);
    setFormCanExportQual(Boolean(u.canExportQualitative));
    setFormCanMultiUnitForecast(
      typeof u.canMultiUnitForecast === 'boolean'
        ? u.canMultiUnitForecast
        : roleVal === 'Super Admin' || roleVal === 'Chief Technology Officer' || roleVal === 'IT Admin' || isExecutiveLeadershipRole(roleVal) || roleVal === 'Operations Team'
    );
    setFormIncludeInOrg(!u.excludeFromOrgChart);
    setShowAddModal(true);
  };

  // Filtered users list
  const filteredUsers = usersList.filter((u) => {
    const q = (searchQuery || '').toLowerCase();
    const matchesSearch =
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.empId && u.empId.toLowerCase().includes(q)) ||
      (u.unitName && u.unitName.toLowerCase().includes(q)) ||
      (u.zoneId && u.zoneId.toLowerCase().includes(q)) ||
      (u.department && u.department.toLowerCase().includes(q));

    const matchesRole = selectedRoleFilter === 'ALL' || u.role === selectedRoleFilter;
    const matchesUnit =
      selectedUnitFilter === 'ALL' ||
      (selectedUnitFilter === 'NETWORK' ? !u.unitId : u.unitId === selectedUnitFilter);
    const userMods = parseAppAccessModules(u.appAccess);
    const matchesAccess =
      selectedAccessFilter === 'ALL' ||
      (selectedAccessFilter === 'both'
        ? userMods.length === 3
        : userMods.includes(selectedAccessFilter as AppModuleId));

    const userStatus = u.status || 'Active';
    const matchesStatus =
      selectedStatusFilter === 'ALL' ||
      (selectedStatusFilter === 'Active' ? userStatus === 'Active' : userStatus !== 'Active');

    return matchesSearch && matchesRole && matchesUnit && matchesAccess && matchesStatus;
  });

  // Unified KPI Metrics
  const totalUsers = usersList.length;
  const activeUsersCount = usersList.filter((u) => (u.status || 'Active') === 'Active').length;
  const inactiveUsersCount = usersList.filter((u) => (u.status || 'Active') !== 'Active').length;
  const allModulesCount = usersList.filter((u) => parseAppAccessModules(u.appAccess).length === 3).length;

  // Access Guard
  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Unified User &amp; Access Management is restricted to authorized <strong className="text-slate-800">Super Administrators</strong> only.
          </p>
          <button
            onClick={onBackToPortal}
            className="w-full py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#0F4C5C] text-white font-bold text-xs transition-colors cursor-pointer"
          >
            {backLabel}
          </button>
        </div>
      </div>
    );
  }

  const showOpExSection = formSelectedModules.includes('op_excellence');

  const toggleFormModule = (moduleId: AppModuleId) => {
    setFormSelectedModules((prev) => {
      const exists = prev.includes(moduleId);
      if (exists) {
        if (prev.length === 1) return prev; // Always keep at least 1 application enabled
        return prev.filter((m) => m !== moduleId);
      }
      return [...prev, moduleId];
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex flex-col justify-between selection:bg-orange-500 selection:text-white">
      {/* Unified White Top Navbar matching Module 3 */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="sankara-brand-bar h-1 w-full" />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5 min-w-0">
            <button
              onClick={onBackToPortal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 hover:border-[#0F4C5C] text-xs font-extrabold transition-all cursor-pointer shadow-2xs shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F58220]" />
              <span>{backLabel}</span>
            </button>

            <img
              src="/sankara_logo_official.png"
              alt="Sankara Eye Foundation, India"
              className="h-9 w-auto object-contain hidden sm:block shrink-0"
            />

            <div className="border-l border-slate-200 pl-3.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">
                  Unified User &amp; Access Management
                </h1>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-50 text-[#D96B0C] border border-orange-200">
                  RBAC + All 3 Modules
                </span>
              </div>
              <p className="text-[10.5px] text-teal-700 font-semibold truncate">
                Central Staff Directory, Multi-Unit Scopes, Passwords &amp; Screen Permissions &bull; 14 Units
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => setShowResetDbModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
              title="Wipe database and restore clean baseline"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden sm:inline">Reset Database</span>
            </button>

            <button
              onClick={() => {
                resetForm();
                setShowAddModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F58220] to-[#D96B0C] hover:brightness-105 text-white text-xs font-black shadow-md shadow-orange-500/20 cursor-pointer transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff Account</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex-1 w-full space-y-6">
        {toast && (
          <div
            className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-md transition-all animate-in fade-in duration-200 ${
              toast.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button onClick={() => setToast(null)} className="p-1 hover:bg-black/5 rounded-lg cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Clickable IAM KPI Filter Cards matching Module 3 Style */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedStatusFilter('ALL');
              setSelectedAccessFilter('ALL');
            }}
            className={`p-4 bg-white rounded-2xl border text-left transition cursor-pointer shadow-2xs hover:shadow-md ${
              selectedStatusFilter === 'ALL' && selectedAccessFilter === 'ALL'
                ? 'border-[#0F4C5C] ring-1 ring-[#0F4C5C]/20'
                : 'border-slate-200 hover:border-teal-300'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Total Staff Accounts</span>
              <Users className="w-4 h-4 text-[#0F4C5C]" />
            </div>
            <p className="text-2xl font-black text-slate-900">{totalUsers}</p>
            <span className="text-[10.5px] text-slate-500 font-medium">Unified across 5S, PPE &amp; OpEx</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatusFilter('Active')}
            className={`p-4 bg-white rounded-2xl border text-left transition cursor-pointer shadow-2xs hover:shadow-md ${
              selectedStatusFilter === 'Active'
                ? 'border-emerald-500 ring-1 ring-emerald-500/20'
                : 'border-slate-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Active &amp; Verified</span>
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-600">{activeUsersCount}</p>
            <span className="text-[10.5px] text-slate-500 font-medium">Click to filter active &rarr;</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatusFilter('INACTIVE')}
            className={`p-4 bg-white rounded-2xl border text-left transition cursor-pointer shadow-2xs hover:shadow-md ${
              selectedStatusFilter === 'INACTIVE'
                ? 'border-rose-500 ring-1 ring-rose-500/20'
                : 'border-slate-200 hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Suspended / Inactive</span>
              <UserX className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl font-black text-rose-600">{inactiveUsersCount}</p>
            <span className="text-[10.5px] text-slate-500 font-medium">Click to review revoked &rarr;</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedStatusFilter('ALL');
              setSelectedAccessFilter('both');
            }}
            className={`p-4 bg-white rounded-2xl border text-left transition cursor-pointer shadow-2xs hover:shadow-md ${
              selectedAccessFilter === 'both'
                ? 'border-[#F58220] ring-1 ring-[#F58220]/20'
                : 'border-slate-200 hover:border-orange-300'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>All-3-Modules Access</span>
              <ShieldCheck className="w-4 h-4 text-[#F58220]" />
            </div>
            <p className="text-2xl font-black text-[#D96B0C]">{allModulesCount}</p>
            <span className="text-[10.5px] text-slate-500 font-medium">Full suite SSO enabled &rarr;</span>
          </button>
        </div>

        {/* Search & Multi-Facet Filter Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, email, employee ID, unit, zone, or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#F58220] focus:border-[#F58220] outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedUnitFilter}
                onChange={(e) => setSelectedUnitFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#F58220] cursor-pointer"
              >
                <option value="ALL">All Units</option>
                <option value="NETWORK">Network / MHQ (All 14 Units)</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.city || u.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedAccessFilter}
                onChange={(e) => setSelectedAccessFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#F58220] cursor-pointer"
              >
                <option value="ALL">All Licenses</option>
                <option value="both">All 3 Modules</option>
                <option value="bottleneck">Includes Patient Experience</option>
                <option value="fives">Includes 5S Audit</option>
                <option value="op_excellence">Includes Op. Excellence</option>
              </select>

              <button
                onClick={loadUsers}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition-colors"
                title="Refresh Directory"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#F58220]' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* Role Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0">
              Filter Role:
            </span>
            {[
              'ALL',
              'Founder',
              'President Operations',
              'President Med. Adm & Qlty',
              'LC Member',
              'EC Member',
              'Super Admin',
              'Chief Technology Officer',
              'IT Admin',
              'Operations Team',
              'Unit Head',
              'Zonal Incharge',
              'Department Incharge',
              'Auditor',
              'Custom Role'
            ].map((role) => (
              <button
                key={role}
                onClick={() => setSelectedRoleFilter(role)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedRoleFilter === role
                    ? 'bg-[#0B192C] text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/60'
                }`}
              >
                {role === 'ALL' ? 'All Roles' : role}
              </button>
            ))}
          </div>
        </div>

        {/* Unified Directory Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Staff &amp; Identity Directory ({filteredUsers.length})
            </h3>
            <span className="text-xs text-slate-500">
              Default New Password: <strong className="text-slate-800">Sankara@123</strong> &bull; Syncs automatically across 5S, PPE &amp; OpEx
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#F58220]" />
              Loading unified user directory...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-bold">No accounts match your active filters</p>
              <p className="text-slate-400 mt-0.5">Clear the search text or reset filters to view all staff.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-5">Staff Member</th>
                    <th className="py-3 px-4">EMP ID &amp; Status</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Assigned Unit &amp; Scope</th>
                    <th className="py-3 px-4">Module &amp; Screen Permissions</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filteredUsers.map((u) => {
                    const isProtected =
                      u.email === 'prabhanjan@sankaraeye.com' ||
                      u.email === 'admin@sankara.org' ||
                      u.email === currentUser.email;
                    const uStatus = u.status || 'Active';
                    const opExCodes = Array.isArray(u.assignedUnits) ? u.assignedUnits : [];
                    const enabledScreenCount = u.allowedTabs
                      ? Object.values(u.allowedTabs).filter(Boolean).length
                      : OPEX_SCREEN_OPTIONS.length;

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0B192C] to-[#0F4C5C] text-white font-black flex items-center justify-center text-xs shadow-2xs shrink-0">
                              {u.avatarInitials}
                            </div>
                            <div className="min-w-0">
                              <p className="font-black text-slate-900 text-xs sm:text-sm truncate">{u.name}</p>
                              <p className="text-[11px] text-slate-400 font-normal truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span className="font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                              {u.empId || '—'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                                uStatus === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {uStatus}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border whitespace-nowrap ${
                              u.role === 'Super Admin' || u.role === 'Chief Technology Officer' || u.role === 'IT Admin'
                                ? 'bg-[#0B192C] text-white border-[#0B192C]'
                                : u.role === 'Operations Team'
                                ? 'bg-teal-50 text-[#0F4C5C] border-teal-200'
                                : u.role === 'Unit Head'
                                ? 'bg-orange-50 text-[#D96B0C] border-orange-200'
                                : u.role === 'Zonal Incharge'
                                ? 'bg-cyan-50 text-cyan-800 border-cyan-200'
                                : u.role === 'Department Incharge'
                                ? 'bg-violet-50 text-violet-800 border-violet-200'
                                : u.role === 'Founder'
                                ? 'bg-amber-900 text-amber-50 border-amber-900'
                                : u.role === 'President Operations' || u.role === 'President Med. Adm & Qlty' || u.role === 'President'
                                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                : u.role === 'LC Member'
                                ? 'bg-indigo-700 text-white border-indigo-700'
                                : u.role === 'EC Member'
                                ? 'bg-teal-700 text-white border-teal-700'
                                : u.role === 'Auditor'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : u.role === 'Custom Role'
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : 'bg-slate-100 text-slate-800 border-slate-200'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-700 font-bold flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>
                                {u.unitName || (u.unitId ? units.find((x) => x.id === u.unitId)?.name : 'All 14 Units Network')}
                              </span>
                            </span>
                            {(u.zoneId || u.department) && (
                              <span className="text-[10px] text-slate-500 font-semibold pl-5">
                                {[u.zoneId, u.department].filter(Boolean).join(' • ')}
                              </span>
                            )}
                            {opExCodes.length > 0 && !opExCodes.includes('ALL') && (
                              <span className="text-[10px] text-teal-700 font-bold pl-5">
                                OpEx Units: {opExCodes.join(', ')}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            {(() => {
                              const mods = parseAppAccessModules(u.appAccess);
                              if (mods.length === 0) {
                                return (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                                    <Lock className="w-3 h-3 text-rose-600" />
                                    Access Removed
                                  </span>
                                );
                              }
                              if (mods.length === 3) {
                                return (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-indigo-500" />
                                    All 3 Modules
                                  </span>
                                );
                              }
                              return (
                                <div className="flex flex-wrap gap-1">
                                  {mods.includes('fives') && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                      <Layers className="w-3 h-3 text-emerald-600" />
                                      5S Audit
                                    </span>
                                  )}
                                  {mods.includes('bottleneck') && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                                      <Activity className="w-3 h-3 text-amber-600" />
                                      Patient Experience
                                    </span>
                                  )}
                                  {mods.includes('op_excellence') && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-50 text-[#0F4C5C] border border-teal-200 inline-flex items-center gap-1">
                                      <SlidersHorizontal className="w-3 h-3 text-[#0F4C5C]" />
                                      Op. Excellence
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {parseAppAccessModules(u.appAccess).includes('op_excellence') && (
                              <span className="text-[10px] text-slate-500 font-semibold">
                                OpEx Screens: {enabledScreenCount}/{OPEX_SCREEN_OPTIONS.length}
                                {u.canViewGraphs === false ? ' • No Charts' : ''}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleResetPassword(u)}
                              title="Reset or Set Password"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => startEditUser(u)}
                              title="Edit Profile & Permissions"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F4C5C] hover:bg-teal-50 border border-transparent hover:border-teal-200 transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            {!isProtected && (
                              <button
                                onClick={() => setDeleteTargetUser(u)}
                                title="Delete Account"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200/80 py-3.5 px-4 sm:px-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src="/sankara_eye_icon.png" alt="Sankara" className="w-4 h-4 object-contain" />
            <span className="font-bold text-slate-800">Sankara Eye Foundation, India</span>
            <span>&bull;</span>
            <span>Sri Kanchi Kamakoti Medical Trust</span>
          </div>
          <span className="font-medium text-slate-600">Unified Staff &amp; Access Governance &copy; 2026</span>
        </div>
      </footer>

      {/* Unified Create / Edit Staff & IAM Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4 text-[#F58220]" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingUser ? `Edit Staff & Access: ${editingUser.name}` : 'Create Unified Staff Account'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    Manages 5S Audit, Patient Experience (PPE), and Operational Excellence permissions together
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Section 1: Core Identity & Platform Role */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Rajesh Kumar"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-[#F58220] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email ID (Login Username) *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rajesh.kumar@sankaraeye.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-[#F58220] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Employee ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP-01045"
                    value={formEmpId}
                    onChange={(e) => setFormEmpId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-[#F58220] outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Status *</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'Active' | 'Inactive' | 'Suspended')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-[#F58220] outline-none cursor-pointer"
                  >
                    <option value="Active">Active (Sign-in Enabled)</option>
                    <option value="Suspended">Suspended (Temporarily Blocked)</option>
                    <option value="Inactive">Inactive (Revoked)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Platform Role Permission *</label>
                  <select
                    value={formRole}
                    onChange={(e) => handleRoleSelectChange(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-[#F58220] outline-none cursor-pointer"
                  >
                    <option value="Unit Head">Unit Head (Scoped to Assigned Unit)</option>
                    <option value="Founder">Founder / Co-Founder (Institutional Oversight)</option>
                    <option value="President Operations">President Operations (Operations &amp; Admin)</option>
                    <option value="President Med. Adm & Qlty">President Med. Adm &amp; Qlty (Clinical &amp; Quality)</option>
                    <option value="LC Member">LC Member (Leadership Council)</option>
                    <option value="EC Member">EC Member (Executive Council)</option>
                    <option value="President">O/o the President</option>
                    <option value="Operations Team">MHQ Operations Team (14 Units Access)</option>
                    <option value="Zonal Incharge">Zonal Incharge (Zone Audit Governance)</option>
                    <option value="Department Incharge">Department Incharge (Before &amp; After CAPA)</option>
                    <option value="Auditor">Auditor (Internal 5S Auditing)</option>
                    <option value="Super Admin">Super Admin (All Access + Master Data CRUD)</option>
                    <option value="Chief Technology Officer">Chief Technology Officer (Full Platform Control)</option>
                    <option value="IT Admin">IT Admin (System &amp; Directory Control)</option>
                    <option value="Custom Role">Custom Role (Specific Modules &amp; Units)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Department{formRole === 'Department Incharge' ? ' *' : ''}
                  </label>
                  <input
                    type="text"
                    required={formRole === 'Department Incharge'}
                    placeholder={
                      formRole === 'Department Incharge'
                        ? 'e.g. Doctor consultation rooms / Pharmacy'
                        : 'e.g. Hospital Operations'
                    }
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-[#F58220] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block font-bold text-slate-700">
                      Application Access License * <span className="font-medium text-slate-500">(Select 1, any 2, or all 3 modules)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormSelectedModules(['fives', 'bottleneck', 'op_excellence'])}
                      className="text-[11px] font-extrabold text-[#0F4C5C] hover:underline cursor-pointer"
                    >
                      Select All 3
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {APP_MODULE_OPTIONS.map((mod) => {
                      const isChecked = formSelectedModules.includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                            isChecked
                              ? 'bg-orange-50/70 border-[#F58220] text-slate-900 shadow-2xs'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleFormModule(mod.id)}
                            className="w-4 h-4 mt-0.5 rounded accent-[#F58220] shrink-0"
                          />
                          <span className="leading-tight min-w-0">
                            <strong className="block text-xs font-extrabold text-slate-900">
                              {mod.shortLabel}
                            </strong>
                            <span className="text-[10.5px] text-slate-500 font-medium block mt-0.5">
                              {mod.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {(formRole === 'Unit Head' ||
                  formRole === 'Zonal Incharge' ||
                  formRole === 'Department Incharge' ||
                  formRole === 'Auditor') && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Primary Hospital Unit *</label>
                    <select
                      value={formUnitId}
                      onChange={(e) => handleUnitSelectChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-[#F58220] outline-none cursor-pointer"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.city}, {u.state})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(formRole === 'Zonal Incharge' || formRole === 'Department Incharge') && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Assigned Zone Scope *</label>
                    <select
                      value={formZoneId}
                      onChange={(e) => setFormZoneId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-[#F58220] outline-none cursor-pointer"
                    >
                      <option value="Zone 1">Zone 1 (Doctor Consultation Rooms)</option>
                      <option value="Zone 2">Zone 2 (Diagnostics, Lab, Pharmacy &amp; Store)</option>
                      <option value="Zone 3">Zone 3 (Inpatient, Pre-Op, Post-Op &amp; Wards)</option>
                      <option value="Zone 4">Zone 4 (Operation Theatres &amp; CSSD)</option>
                      <option value="Zone 5">Zone 5 (Reception, Billing, Waiting &amp; Optical)</option>
                      <option value="Zone 6">Zone 6 (Administration, HR, Accounts &amp; Cafeteria)</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Section 2: Module 3 Operational Excellence Granular Controls */}
              {showOpExSection && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div>
                      <h4 className="text-xs font-black text-[#0F4C5C] uppercase tracking-wider">
                        Module 3: Operational Excellence Scopes &amp; Screens
                      </h4>
                      <p className="text-[10.5px] text-slate-500 font-medium">
                        Controls multi-unit access, tabs, charts, and Org Chart visibility inside Module 3
                      </p>
                    </div>
                  </div>

                  {/* Multi-Unit Scope Checkboxes */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-700 text-[11px]">
                        Assigned OpEx Units (supports single or multi-unit oversight)
                      </span>
                      <label className="inline-flex items-center gap-1.5 font-extrabold text-[#0F4C5C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formAssignedUnits.includes('ALL')}
                          onChange={(e) => toggleAllOpExUnits(e.target.checked)}
                          className="w-4 h-4 rounded accent-[#0F4C5C]"
                        />
                        <span>All 14 Units</span>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {OPEX_UNIT_CODES.map((u) => {
                        const checked = formAssignedUnits.includes('ALL') || formAssignedUnits.includes(u.code);
                        return (
                          <label
                            key={u.code}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                              checked
                                ? 'bg-teal-50/70 border-teal-300 text-teal-950'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSpecificOpExUnit(u.code)}
                              className="w-3.5 h-3.5 rounded accent-[#0F4C5C]"
                            />
                            <span className="truncate">{u.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Module 3 Screen Checkboxes */}
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-700 text-[11px]">
                        Enabled Operational Excellence Screens
                      </span>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            OPEX_SCREEN_OPTIONS.forEach((o) => {
                              next[o.key] = true;
                            });
                            setFormAllowedTabs(next);
                          }}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[#0F4C5C] hover:bg-teal-50 cursor-pointer"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormAllowedTabs(buildEmptyAllowedTabs())}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {OPEX_SCREEN_OPTIONS.map((opt) => (
                        <label
                          key={opt.key}
                          className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-teal-300 transition text-[11.5px] font-bold text-slate-800"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(formAllowedTabs[opt.key])}
                            onChange={(e) =>
                              setFormAllowedTabs((prev) => ({
                                ...prev,
                                [opt.key]: e.target.checked
                              }))
                            }
                            className="w-4 h-4 rounded accent-[#F58220]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Feature Checkboxes */}
                  <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-teal-300">
                      <input
                        type="checkbox"
                        checked={formCanViewGraphs}
                        onChange={(e) => setFormCanViewGraphs(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded accent-[#0F4C5C]"
                      />
                      <span className="leading-tight">
                        <strong className="block text-slate-800">Allow Viewing Graphs &amp; Charts</strong>
                        <span className="text-[10px] text-slate-500">Uncheck for data tables only</span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-amber-300">
                      <input
                        type="checkbox"
                        checked={formIncludeInOrg}
                        onChange={(e) => setFormIncludeInOrg(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded accent-[#F58220]"
                      />
                      <span className="leading-tight">
                        <strong className="block text-slate-800">Include in Organization Chart</strong>
                        <span className="text-[10px] text-slate-500">Display under Organization &amp; Governance</span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-purple-300">
                      <input
                        type="checkbox"
                        checked={formCanExportQual}
                        onChange={(e) => setFormCanExportQual(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded accent-purple-600"
                      />
                      <span className="leading-tight">
                        <strong className="block text-slate-800">Allow Qualitative &amp; Action Plans Export</strong>
                        <span className="text-[10px] text-slate-500">Enables What Went Well / Setbacks / Action Plan exports for assigned units</span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-indigo-300">
                      <input
                        type="checkbox"
                        checked={formCanMultiUnitForecast}
                        onChange={(e) => setFormCanMultiUnitForecast(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded accent-indigo-600"
                      />
                      <span className="leading-tight">
                        <strong className="block text-slate-800">Multi-Unit Selection in Projection Panel</strong>
                        <span className="text-[10px] text-slate-500">Allow selecting multiple units in Performance Forecast Studio</span>
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {!editingUser && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-[11px] font-medium">
                  Default password for new staff is <strong className="font-bold">Sankara@123</strong>. Users can change it anytime from their profile, or you can customize it via the Key icon.
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingUser}
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#0B192C] hover:brightness-110 text-white font-black shadow-md transition-all cursor-pointer"
                >
                  {isSavingUser ? 'Saving...' : editingUser ? 'Save Unified Changes' : 'Create Unified Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset / Update User Password Modal */}
      {resetPwdTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-black text-slate-900">Reset Staff Password</h3>
                <p className="text-xs text-slate-500 truncate">{resetPwdTargetUser.name} ({resetPwdTargetUser.email})</p>
              </div>
            </div>

            <form onSubmit={handleConfirmResetPassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">New Password (min 6 chars)</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={resetPwdCustomValue}
                  onChange={(e) => setResetPwdCustomValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-slate-900 focus:ring-2 focus:ring-[#F58220] outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Updates across Unified Portal, 5S, and Operational Excellence immediately.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isResettingPwd}
                  onClick={() => setResetPwdTargetUser(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResettingPwd}
                  className="flex-1 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0B192C] text-white font-bold shadow-md transition-colors cursor-pointer"
                >
                  {isResettingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Delete Staff Member</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-slate-800">{deleteTargetUser.name}</strong> ({deleteTargetUser.email}) across all 3 modules?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetUser(null)}
                className="flex-1 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/25 transition-colors cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Database Reset Confirmation Modal */}
      {showResetDbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-rose-200 w-full max-w-md p-6 text-center space-y-4 overflow-hidden relative">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
              <RotateCcw className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                Super Admin Master Control
              </span>
              <h3 className="text-lg font-black text-slate-900 mt-2">Database Clean Baseline Reset</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
                This operation clears logged bottlenecks, comments, and test audit history across the baseline database.
              </p>
              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-left text-[11px] text-slate-600 space-y-1.5 mt-3">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Restores all 14 units with authentic codes &amp; images</span>
                </div>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Clears test bottlenecks &amp; stale local caches</span>
                </div>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Re-seeds canonical baseline accounts</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={isResettingDb}
                onClick={() => setShowResetDbModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResettingDb}
                onClick={handleExecuteDbReset}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResettingDb ? 'animate-spin' : ''}`} />
                <span>{isResettingDb ? 'Resetting...' : 'Execute Clean Reset'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
