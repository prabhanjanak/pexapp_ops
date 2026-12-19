import React, { useState, useEffect } from 'react';
import { User, HospitalUnit, UserRole, AppAccessType } from '../types';
import { api } from '../services/api';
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
  Mail,
  UserCheck,
  Sparkles,
  RefreshCw,
  Activity,
  Layers,
  Database,
  RotateCcw
} from 'lucide-react';

interface StaffDirectoryViewProps {
  currentUser: User;
  units: HospitalUnit[];
  onBackToPortal: () => void;
  onRefreshData?: () => void;
}

export const StaffDirectoryView: React.FC<StaffDirectoryViewProps> = ({
  currentUser,
  units,
  onBackToPortal,
  onRefreshData
}) => {
  const isSuperAdmin =
    currentUser.role === 'Super Admin' ||
    currentUser.role === 'IT Admin' ||
    (currentUser.email || '').toLowerCase().includes('prabhanjan') ||
    (currentUser.name || '').toLowerCase().includes('prabhanjan');

  const [usersList, setUsersList] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('ALL');
  const [selectedAccessFilter, setSelectedAccessFilter] = useState<string>('ALL');

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<User | null>(null);
  const [resetPwdTargetUser, setResetPwdTargetUser] = useState<User | null>(null);
  const [resetPwdCustomValue, setResetPwdCustomValue] = useState('Sankara@123');
  const [isResettingPwd, setIsResettingPwd] = useState(false);
  const [showResetDbModal, setShowResetDbModal] = useState(false);
  const [isResettingDb, setIsResettingDb] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Unit Head');
  const [formUnitId, setFormUnitId] = useState(units[0]?.id || 'unit-coimbatore');
  const [formZoneId, setFormZoneId] = useState('Zone 1');
  const [formDepartment, setFormDepartment] = useState('Doctor consultation rooms');
  const [formAppAccess, setFormAppAccess] = useState<AppAccessType>('both');

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsersList(data);
    } catch (err: any) {
      console.error('Failed to load users:', err);
      showToast('Failed to load staff list from database', 'error');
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
    setFormUnitId(units[0]?.id || 'unit-coimbatore');
    setFormZoneId('Zone 1');
    setFormDepartment('Doctor consultation rooms');
    setFormAppAccess('both');
    setEditingUser(null);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = formEmail.trim().toLowerCase();
    const cleanName = formName.trim();
    const cleanEmpId = formEmpId.trim();

    if (!cleanEmail || !cleanName) {
      showToast('Name and Email ID are mandatory.', 'error');
      return;
    }

    const isUnitScoped = formRole === 'Unit Head' || formRole === 'Zonal Incharge' || formRole === 'Department Incharge' || formRole === 'Auditor';
    const assignedUnit = isUnitScoped ? units.find(u => u.id === formUnitId) : undefined;
    const isZoneScoped = formRole === 'Zonal Incharge' || formRole === 'Department Incharge';
    const isDeptScoped = formRole === 'Department Incharge';

    try {
      const newUser = await api.createUser({
        name: cleanName,
        email: cleanEmail,
        empId: cleanEmpId || undefined,
        role: formRole,
        unitId: isUnitScoped ? formUnitId : null,
        unitName: assignedUnit ? assignedUnit.name : undefined,
        zoneId: isZoneScoped ? formZoneId : null,
        department: isDeptScoped ? formDepartment : null,
        appAccess: formAppAccess,
        designation: formRole === 'Unit Head'
          ? `${assignedUnit?.name || 'Unit'} Head`
          : formRole === 'Zonal Incharge'
          ? `Zonal In-Charge • ${formZoneId}`
          : formRole === 'Department Incharge'
          ? `Department In-Charge • ${formDepartment}`
          : formRole === 'Auditor'
          ? 'Internal 5S Auditor'
          : formRole === 'President'
          ? 'President of Hospital Operations'
          : formRole
      });

      setUsersList(prev => {
        const filtered = prev.filter(u => u.id !== newUser.id && (u.email || '').toLowerCase() !== cleanEmail);
        return [newUser, ...filtered];
      });

      setShowAddModal(false);
      resetForm();
      showToast(`Staff account created for ${newUser.name}! Default password is Sankara@123.`);
      await loadUsers();
      onRefreshData?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to create staff account', 'error');
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const cleanEmail = formEmail.trim().toLowerCase();
    const cleanName = formName.trim();
    const cleanEmpId = formEmpId.trim();
    const isUnitScoped = formRole === 'Unit Head' || formRole === 'Zonal Incharge' || formRole === 'Department Incharge' || formRole === 'Auditor';
    const assignedUnit = isUnitScoped ? units.find(u => u.id === formUnitId) : undefined;
    const isZoneScoped = formRole === 'Zonal Incharge' || formRole === 'Department Incharge';
    const isDeptScoped = formRole === 'Department Incharge';

    try {
      const updated = await api.updateUser(editingUser.id, {
        name: cleanName,
        email: cleanEmail,
        empId: cleanEmpId,
        role: formRole,
        unitId: isUnitScoped ? formUnitId : null,
        unitName: assignedUnit ? assignedUnit.name : undefined,
        zoneId: isZoneScoped ? formZoneId : null,
        department: isDeptScoped ? formDepartment : null,
        appAccess: formAppAccess,
        designation: formRole === 'Unit Head'
          ? `${assignedUnit?.name || 'Unit'} Head`
          : formRole === 'Zonal Incharge'
          ? `Zonal In-Charge • ${formZoneId}`
          : formRole === 'Department Incharge'
          ? `Department In-Charge • ${formDepartment}`
          : formRole === 'Auditor'
          ? 'Internal 5S Auditor'
          : formRole === 'President'
          ? 'President of Hospital Operations'
          : formRole
      });

      setUsersList(prev => prev.map(u => (u.id === updated.id || u.id === editingUser.id || (u.email && updated.email && u.email.toLowerCase() === updated.email.toLowerCase()) ? updated : u)));

      // If updating currently logged in user, immediately update stored session
      if (currentUser && (currentUser.id === updated.id || currentUser.id === editingUser.id || (currentUser.email && updated.email && currentUser.email.toLowerCase() === updated.email.toLowerCase()))) {
        try {
          const merged = { ...currentUser, ...updated };
          localStorage.setItem('sankara_auth_user', JSON.stringify(merged));
        } catch (_) {}
      }

      setEditingUser(null);
      setShowAddModal(false);
      resetForm();
      showToast(`Account details updated for ${updated.name}!`);
      await loadUsers();
      onRefreshData?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to update staff account', 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTargetUser) return;
    try {
      await api.deleteUser(deleteTargetUser.id, deleteTargetUser.email);
      setUsersList(prev => prev.filter(u => u.id !== deleteTargetUser.id && (u.email || '').toLowerCase() !== (deleteTargetUser.email || '').toLowerCase()));
      showToast(`Staff account for ${deleteTargetUser.name} deleted successfully.`);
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
      // Clean local cache keys
      localStorage.removeItem('sankara_local_units_overrides_v1');
      localStorage.removeItem('sankara_px_local_overrides');
      localStorage.removeItem('sankara_offline_bottlenecks');
      localStorage.removeItem('sankara_local_users_overrides_v1');
      setShowResetDbModal(false);
      showToast('Database reset to clean state! Stale bottlenecks wiped successfully.');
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
    setFormName(u.name);
    setFormEmail(u.email);
    setFormEmpId(u.empId || '');
    setFormRole(u.role as UserRole);
    setFormUnitId(u.unitId || units[0]?.id || '');
    setFormZoneId(u.zoneId || 'Zone 1');
    setFormDepartment(u.department || 'Doctor consultation rooms');
    setFormAppAccess(u.appAccess || 'both');
    setShowAddModal(true);
  };

  // Filtered users list
  const filteredUsers = usersList.filter(u => {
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
    const matchesAccess =
      selectedAccessFilter === 'ALL' ||
      (selectedAccessFilter === 'both'
        ? (!u.appAccess || u.appAccess === 'both' || u.appAccess === 'all')
        : u.appAccess === selectedAccessFilter);

    return matchesSearch && matchesRole && matchesUnit && matchesAccess;
  });

  // Role Counts
  const totalUsers = usersList.length;
  const unitHeadsCount = usersList.filter(u => u.role === 'Unit Head').length;
  const opsTeamCount = usersList.filter(u => u.role === 'Operations Team').length;
  const superAdminCount = usersList.filter(u => u.role === 'Super Admin' || u.role === 'IT Admin').length;
  const zonalCount = usersList.filter(u => u.role === 'Zonal Incharge').length;
  const deptCount = usersList.filter(u => u.role === 'Department Incharge').length;
  const auditorCount = usersList.filter(u => u.role === 'Auditor').length;

  // Security Check: Only Super Admin can view Staff Directory
  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            The Hospital Staff Directory & User Access Control is restricted to authorized <strong className="text-slate-800">Super Administrators</strong> only.
          </p>
          <button
            onClick={onBackToPortal}
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Return to Portal Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex flex-col justify-between selection:bg-orange-500 selection:text-white">
      
      {/* Top Global Navigation Bar */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
          
          <div className="flex items-center space-x-3.5">
            <button
              onClick={onBackToPortal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Portal Hub</span>
            </button>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                  Hospital Staff Directory & Access Control
                </h1>
                <p className="text-[10px] text-slate-500 font-semibold">
                  Centralized User Administration • 14 Units Network
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 border border-purple-200">
              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
              Super Admin Console
            </span>

            {isSuperAdmin && (
              <button
                onClick={() => setShowResetDbModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                title="Wipe database and restore clean baseline"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                <span className="hidden sm:inline">Reset Database</span>
              </button>
            )}

            <button
              onClick={() => { resetForm(); setShowAddModal(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white text-xs font-black shadow-md shadow-orange-500/20 cursor-pointer transition-all hover:scale-[1.01]"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff Account</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex-1 w-full space-y-6">
        
        {/* Toast Notification Banner */}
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
            <button onClick={() => setToast(null)} className="p-1 hover:bg-black/5 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Metrics Cards Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Staff Accounts</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{totalUsers}</p>
            <span className="text-[10px] text-slate-500 font-medium">Across all operations</span>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unit Heads</span>
            <p className="text-2xl font-black text-orange-600 mt-1">{unitHeadsCount}</p>
            <span className="text-[10px] text-slate-500 font-medium">Assigned to hospital units</span>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Operations Directorate</span>
            <p className="text-2xl font-black text-blue-600 mt-1">{opsTeamCount}</p>
            <span className="text-[10px] text-slate-500 font-medium">Central network management</span>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Super Administrators</span>
            <p className="text-2xl font-black text-purple-600 mt-1">{superAdminCount}</p>
            <span className="text-[10px] text-slate-500 font-medium">Full master data CRUD</span>
          </div>
        </div>

        {/* Directory Controls Card: Search & Role Filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            
            {/* Live Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, email, employee ID, or unit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Unit Filter */}
            <select
              value={selectedUnitFilter}
              onChange={(e) => setSelectedUnitFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
            >
              <option value="ALL">All Units</option>
              <option value="NETWORK">Network / MHQ (All 14 Units)</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.city || u.name}</option>
              ))}
            </select>

            {/* App Access Filter */}
            <select
              value={selectedAccessFilter}
              onChange={(e) => setSelectedAccessFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
            >
              <option value="ALL">All Modules</option>
              <option value="both">All 3 Modules</option>
              <option value="bottleneck">Patient Experience</option>
              <option value="fives">5S Audit</option>
              <option value="op_excellence">Op. Excellence</option>
            </select>

            {/* Reload Data Button */}
            <button
              onClick={loadUsers}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition-colors"
              title="Refresh Directory"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-orange-600' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

          </div>

          {/* Role Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Filter Role:</span>
            {['ALL', 'Super Admin', 'IT Admin', 'President', 'Operations Team', 'Unit Head', 'Zonal Incharge', 'Department Incharge', 'Auditor'].map((role) => (
              <button
                key={role}
                onClick={() => setSelectedRoleFilter(role)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedRoleFilter === role
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/60'
                }`}
              >
                {role === 'ALL' ? 'All Roles' : role}
              </button>
            ))}
          </div>

        </div>

        {/* Staff Table Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Staff Members ({filteredUsers.length})
            </h3>
            <span className="text-xs text-slate-400">
              Default Password for all accounts: <strong className="text-slate-700">Sankara@123</strong>
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
              Loading verified staff directory records...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-bold">No staff accounts match your search filter</p>
              <p className="text-slate-400 mt-0.5">Try searching with a different keyword or reset filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-5">Staff Member</th>
                    <th className="py-3 px-4">EMP ID</th>
                    <th className="py-3 px-4">Role Permission</th>
                    <th className="py-3 px-4">Assigned Unit Scope</th>
                    <th className="py-3 px-4">Application Access</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filteredUsers.map((u) => {
                    const isProtected =
                      u.email === 'prabhanjan@sankaraeye.com' ||
                      u.email === 'admin@sankara.org' ||
                      u.email === currentUser.email;

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        
                        {/* Member Details */}
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-800 to-slate-900 text-white font-black flex items-center justify-center text-xs shadow-2xs shrink-0">
                              {u.avatarInitials}
                            </div>
                            <div>
                              <p className="font-black text-slate-900 text-xs sm:text-sm">{u.name}</p>
                              <p className="text-[11px] text-slate-400 font-normal">{u.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* EMP ID */}
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                            {u.empId || '—'}
                          </span>
                        </td>

                        {/* Role Badge */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                              u.role === 'Super Admin'
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : u.role === 'Operations Team'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : u.role === 'Unit Head'
                                ? 'bg-orange-50 text-orange-800 border-orange-200'
                                : u.role === 'Zonal Incharge'
                                ? 'bg-cyan-50 text-cyan-800 border-cyan-200'
                                : u.role === 'Department Incharge'
                                ? 'bg-violet-50 text-violet-800 border-violet-200'
                                : u.role === 'Auditor'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-800 border-slate-200'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>

                        {/* Assigned Unit */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-700 font-bold flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{u.unitName || (u.unitId ? units.find(x => x.id === u.unitId)?.name : 'All 14 Units Network')}</span>
                            </span>
                            {(u.zoneId || u.department) && (
                              <span className="text-[10px] text-slate-500 font-semibold pl-5">
                                {[u.zoneId, u.department].filter(Boolean).join(' • ')}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Application Access */}
                        <td className="py-3.5 px-4">
                          {(!u.appAccess || u.appAccess === 'both' || u.appAccess === 'all') && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-indigo-500" />
                              All 3 Apps
                            </span>
                          )}
                          {u.appAccess === 'bottleneck' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                              <Activity className="w-3 h-3 text-amber-600" />
                              Bottleneck Only
                            </span>
                          )}
                          {u.appAccess === 'fives' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                              <Layers className="w-3 h-3 text-emerald-600" />
                              5S Only
                            </span>
                          )}
                          {u.appAccess === 'op_excellence' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-50 text-teal-800 border border-teal-200 inline-flex items-center gap-1">
                              <Activity className="w-3 h-3 text-teal-600" />
                              Op. Excellence Only
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleResetPassword(u)}
                              title="Reset Password to Sankara@123"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => startEditUser(u)}
                              title="Edit Staff Member"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-700 hover:bg-orange-50 border border-transparent hover:border-orange-200 transition-colors cursor-pointer"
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
            <img src="/sankara-emblem.png" alt="Sankara Emblem" className="w-4 h-4 object-contain" />
            <span className="font-bold text-slate-800">Sankara Eye Foundation, India</span>
            <span>•</span>
            <span>Sri Kanchi Kamakoti Medical Trust</span>
          </div>
          <span className="font-medium text-slate-600">Staff Access & Role Management Directory © 2026</span>
        </div>
      </footer>

      {/* Create / Edit Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {editingUser ? 'Edit Staff Account' : 'Add New Staff Account'}
                </h3>
              </div>
              <button
                onClick={() => { setShowAddModal(false); resetForm(); }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={editingUser ? handleUpdateUser : handleCreateUser} className="space-y-3.5 text-xs">
              
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Kumar"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-orange-500 outline-none"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-orange-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Employee ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. EMP-01045"
                  value={formEmpId}
                  onChange={(e) => setFormEmpId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-orange-500 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Access Role Permission *</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-orange-500 outline-none cursor-pointer"
                >
                  <option value="Unit Head">Unit Head (Scoped to Assigned Unit)</option>
                  <option value="Zonal Incharge">Zonal Incharge (Zone Audit Governance)</option>
                  <option value="Department Incharge">Department Incharge (Before & After CAPA)</option>
                  <option value="Auditor">Auditor (Internal 5S Auditing)</option>
                  <option value="Operations Team">Operations Team (14 Units Access)</option>
                  <option value="Super Admin">Super Admin (All Access + Master Data CRUD)</option>
                  <option value="IT Admin">IT Admin (System &amp; Directory Control)</option>
                  <option value="President">President of Hospital Operations</option>
                </select>
              </div>

              {(formRole === 'Unit Head' || formRole === 'Zonal Incharge' || formRole === 'Department Incharge' || formRole === 'Auditor') && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Hospital Unit *</label>
                  <select
                    value={formUnitId}
                    onChange={(e) => setFormUnitId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-orange-500 outline-none cursor-pointer"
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
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Zone Scope *</label>
                  <select
                    value={formZoneId}
                    onChange={(e) => setFormZoneId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-orange-500 outline-none cursor-pointer"
                  >
                    <option value="Zone 1">Zone 1 (Doctor Consultation Rooms)</option>
                    <option value="Zone 2">Zone 2 (Diagnostics, Lab, Pharmacy & Store)</option>
                    <option value="Zone 3">Zone 3 (Inpatient, Pre-Op, Post-Op & Wards)</option>
                    <option value="Zone 4">Zone 4 (Operation Theatres & CSSD)</option>
                    <option value="Zone 5">Zone 5 (Reception, Billing, Waiting & Optical)</option>
                    <option value="Zone 6">Zone 6 (Administration, HR, Accounts & Cafeteria)</option>
                  </select>
                </div>
              )}

              {formRole === 'Department Incharge' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Department Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Doctor consultation rooms / Optical store / Pharmacy"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-orange-500 outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Department name links this in-charge account directly to their 5S audit checklist & CAPA.
                  </p>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Application Access (Workspace License) *</label>
                <select
                  value={formAppAccess}
                  onChange={(e) => setFormAppAccess(e.target.value as AppAccessType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-orange-500 outline-none cursor-pointer"
                >
                  <option value="both">All 3 Applications (5S, Bottlenecks &amp; Operational Excellence)</option>
                  <option value="bottleneck">Project Patient Experience (Bottleneck Management Only)</option>
                  <option value="fives">5S : Rapid Transformation Initiative Only</option>
                  <option value="op_excellence">Sankara Operational Excellence Platform Only</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  If single application is chosen, the other workspace will display the Access Restricted lock interface.
                </p>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] font-medium">
                Default password for new staff is set to <strong className="font-bold text-slate-900">Sankara@123</strong>. They can change their password at any time via profile settings.
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-black shadow-md shadow-orange-500/20 transition-all cursor-pointer"
                >
                  {editingUser ? 'Save Changes' : 'Create Staff Member'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* Reset / Update User Password Confirmation Modal */}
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 outline-none"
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
                Are you sure you want to permanently delete <strong className="text-slate-800">{deleteTargetUser.name}</strong> ({deleteTargetUser.email})?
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
                This operation will completely wipe all logged bottlenecks, comments, and test audit history across the database.
              </p>
              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-left text-[11px] text-slate-600 space-y-1.5 mt-3">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Restores all 14 units with authentic codes & images</span>
                </div>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Clears all test bottlenecks (clean slate)</span>
                </div>
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Re-seeds canonical baseline accounts (Prabhanjan, Saurabh, etc.)</span>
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
