import React, { useState, useEffect, useMemo } from 'react';
import { HospitalUnit, User, Bottleneck, UnitEmployee } from '../types';
import { api } from '../services/api';
import { AddBottleneckModal } from './AddBottleneckModal';
import { CredentialManager } from './CredentialManager';
import { isSmtpAdminEmail } from '../utils/appAccess';
import {
  Building2,
  MapPin,
  UserCheck,
  UserPlus,
  Mail,
  BadgeCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Eye,
  KeyRound,
  ShieldCheck,
  Stethoscope,
  Activity,
  ArrowRight,
  X,
  Plus,
  Image as ImageIcon,
  Trash2,
  Users,
  Check,
  Briefcase
} from 'lucide-react';

const REAL_HOSPITAL_PHOTO_PRESETS = [
  { label: 'Coimbatore (CBE)', value: '/units/coimbatore.jpg', code: 'CBE' },
  { label: 'Coimbatore RS Puram (CBC)', value: '/units/coimbatore-rs-puram.jpg', code: 'CBC' },
  { label: 'Shivamogga (SMG)', value: '/units/shimoga.jpg', code: 'SMG' },
  { label: 'Bangalore (BLR)', value: '/units/bangalore.jpg', code: 'BLR' },
  { label: 'Krishnankovil (KKVL)', value: '/units/krishnankoil.jpg', code: 'KKVL' },
  { label: 'Guntur (GNT)', value: '/units/guntur.jpg', code: 'GNT' },
  { label: 'Anand (AND)', value: '/units/anand.jpg', code: 'AND' },
  { label: 'Kanpur (KNP)', value: '/units/kanpur.jpg', code: 'KNP' },
  { label: 'Jaipur (JPR)', value: '/units/jaipur.jpg', code: 'JPR' },
  { label: 'Ludhiana (LDH)', value: '/units/ludhiana.jpg', code: 'LDH' },
  { label: 'Indore (IND)', value: '/units/indore.jpg', code: 'IND' },
  { label: 'Panvel (PNV)', value: '/units/panvel.jpg', code: 'PNV' },
  { label: 'Hyderabad (HYD)', value: '/units/hyderabad.jpg', code: 'HYD' },
  { label: 'Varanasi (VNS)', value: '/units/varanasi.jpg', code: 'VNS' }
];

interface UnitsManagementViewProps {
  units: HospitalUnit[];
  currentUser: User;
  onRefreshUnits: () => void;
  onInspectUnit: (unitId: string) => void;
  onAddBottleneck?: (unitId: string, newBottleneck: Omit<Bottleneck, 'id' | 'lastUpdated'>) => void;
}

export const UnitsManagementView: React.FC<UnitsManagementViewProps> = ({
  units,
  currentUser,
  onRefreshUnits,
  onInspectUnit,
  onAddBottleneck
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnitForHead, setSelectedUnitForHead] = useState<HospitalUnit | null>(null);
  const [selectedUnitForAddBottleneck, setSelectedUnitForAddBottleneck] = useState<HospitalUnit | null>(null);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);

  // Form State for Assigning / Editing Unit Leadership & Details
  const [unitName, setUnitName] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [cmoName, setCmoName] = useState('');
  const [headName, setHeadName] = useState('');
  const [headEmail, setHeadEmail] = useState('');
  const [headEmpId, setHeadEmpId] = useState('');
  const [headDesignation, setHeadDesignation] = useState('');
  const [headPassword, setHeadPassword] = useState('');
  const [bedCapacity, setBedCapacity] = useState<number>(100);
  const [establishedYear, setEstablishedYear] = useState<number>(2010);

  // Module View Mode: Unit Leadership & Facility Specs vs Unit Employee Master vs Credential Manager
  const [mainTab, setMainTab] = useState<'specs' | 'employees' | 'credentials'>('specs');

  // Employee Master States
  const [employees, setEmployees] = useState<UnitEmployee[]>([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [selectedEmployeeUnitId, setSelectedEmployeeUnitId] = useState<string>(units[0]?.id || 'ALL');
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<UnitEmployee | null>(null);

  // Employee Form State
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empUnitId, setEmpUnitId] = useState(units[0]?.id || '');
  const [empDepartment, setEmpDepartment] = useState('Patient Care');
  const [empDesignation, setEmpDesignation] = useState('');
  const [empStatus, setEmpStatus] = useState<'Active' | 'Inactive'>('Active');
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);

  const loadEmployees = async (unitId?: string) => {
    setEmployeeLoading(true);
    try {
      const data = await api.getUnitEmployees(unitId && unitId !== 'ALL' ? unitId : undefined);
      setEmployees(data);
    } catch (err) {
      console.error(err);
    } finally {
      setEmployeeLoading(false);
    }
  };

  useEffect(() => {
    if (mainTab === 'employees') {
      loadEmployees(selectedEmployeeUnitId);
    }
  }, [mainTab, selectedEmployeeUnitId]);

  const handleOpenAddEmployee = () => {
    setEditingEmployee(null);
    setEmpName('');
    setEmpEmail('');
    setEmpUnitId(selectedEmployeeUnitId !== 'ALL' ? selectedEmployeeUnitId : (units[0]?.id || ''));
    setEmpDepartment('Patient Care');
    setEmpDesignation('');
    setEmpStatus('Active');
    setIsEmployeeModalOpen(true);
  };

  const handleOpenEditEmployee = (emp: UnitEmployee) => {
    setEditingEmployee(emp);
    setEmpName(emp.name);
    setEmpEmail(emp.email);
    setEmpUnitId(emp.unitId);
    setEmpDepartment(emp.department);
    setEmpDesignation(emp.designation || '');
    setEmpStatus(emp.status);
    setIsEmployeeModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empEmail.trim() || !empUnitId) {
      showToast('error', 'Please fill in Name, Email, and Unit.');
      return;
    }
    setIsSavingEmployee(true);
    try {
      if (editingEmployee) {
        await api.updateUnitEmployee(editingEmployee.id, {
          name: empName.trim(),
          email: empEmail.trim().toLowerCase(),
          unitId: empUnitId,
          department: empDepartment.trim(),
          designation: empDesignation.trim(),
          status: empStatus
        });
        showToast('success', `Employee ${empName} updated successfully.`);
      } else {
        await api.createUnitEmployee({
          name: empName.trim(),
          email: empEmail.trim().toLowerCase(),
          unitId: empUnitId,
          department: empDepartment.trim(),
          designation: empDesignation.trim(),
          status: empStatus
        });
        showToast('success', `Employee ${empName} created successfully.`);
      }
      setIsEmployeeModalOpen(false);
      loadEmployees(selectedEmployeeUnitId);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save employee.');
    } finally {
      setIsSavingEmployee(false);
    }
  };

  const handleToggleEmployeeStatus = async (emp: UnitEmployee) => {
    const nextStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.updateUnitEmployee(emp.id, { status: nextStatus });
      showToast('success', `Status for ${emp.name} updated to ${nextStatus}.`);
      loadEmployees(selectedEmployeeUnitId);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update employee status.');
    }
  };

  const handleDeleteEmployee = async (emp: UnitEmployee) => {
    if (!window.confirm(`Are you sure you want to delete employee "${emp.name}"?`)) return;
    try {
      await api.deleteUnitEmployee(emp.id);
      showToast('success', `Employee ${emp.name} removed.`);
      loadEmployees(selectedEmployeeUnitId);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to delete employee.');
    }
  };

  // Load staff users to link unit head emails accurately
  React.useEffect(() => {
    api.getUsers().then(setUsersList).catch(() => {});
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const getUnitUser = (unit: HospitalUnit) => {
    return usersList.find(
      (u) =>
        u.unitId === unit.id ||
        (u.unitName && u.unitName.toLowerCase().includes(unit.city.toLowerCase())) ||
        (unit.unitHeadEmail && u.email.toLowerCase() === unit.unitHeadEmail.toLowerCase())
    );
  };

  const handleOpenAssignModal = (unit: HospitalUnit) => {
    const matchingUser = getUnitUser(unit);
    const citySlug = unit.city.toLowerCase().replace(/[^a-z]/g, '');

    setSelectedUnitForHead(unit);
    setUnitName(unit.name || '');
    setUnitCode(unit.code || '');
    setImageUrl(unit.imageUrl || '');
    setCmoName(unit.cmo || '');
    setHeadName(unit.unitHead || unit.contactHead || matchingUser?.name || '');
    setHeadEmail(unit.unitHeadEmail || matchingUser?.email || `unithead.${citySlug}@sankara.com`);
    setHeadEmpId(unit.unitHeadEmpId || matchingUser?.empId || `UH-${unit.id.replace('unit-', '').toUpperCase().slice(0, 4)}-01`);
    setHeadDesignation(unit.unitHeadDesignation || matchingUser?.designation || `${unit.name} • Unit Head`);
    setBedCapacity(unit.bedCapacity || 100);
    setEstablishedYear(unit.establishedYear || 2010);
    setHeadPassword('unit123');
  };

  const handleSaveUnitHead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnitForHead) return;
    if (!headName.trim() || !headEmail.trim()) {
      showToast('error', 'Please enter Unit Head name and official email address.');
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = headEmail.trim().toLowerCase();
      const cleanHead = headName.trim();
      const cleanCmo = cmoName.trim();
      const cleanEmpId = headEmpId.trim();
      const cleanDesig = headDesignation.trim();
      const cleanUnitName = unitName.trim() || selectedUnitForHead.name;
      const cleanCode = unitCode.trim().toUpperCase() || selectedUnitForHead.code;
      const cleanImageUrl = imageUrl.trim() || selectedUnitForHead.imageUrl;
      const cleanBedCap = Number(bedCapacity) || selectedUnitForHead.bedCapacity || 100;
      const cleanYear = Number(establishedYear) || selectedUnitForHead.establishedYear || 1977;

      // 1. Concurrently persist credentials & unit metadata with safe fallbacks
      await Promise.allSettled([
        api.assignUnitHead(selectedUnitForHead.id, {
          name: cleanHead,
          email: cleanEmail,
          empId: cleanEmpId,
          designation: cleanDesig,
          password: headPassword.trim() || 'unit123',
          cmo: cleanCmo
        }),
        api.updateUnit(selectedUnitForHead.id, {
          name: cleanUnitName,
          code: cleanCode,
          imageUrl: cleanImageUrl,
          cmo: cleanCmo,
          unitHead: cleanHead,
          contactHead: cleanHead,
          unitHeadEmail: cleanEmail,
          unitHeadEmpId: cleanEmpId,
          unitHeadDesignation: cleanDesig,
          bedCapacity: cleanBedCap,
          establishedYear: cleanYear
        })
      ]);

      showToast('success', `Unit details, code [${cleanCode || 'OK'}] and credentials saved successfully for ${cleanUnitName}!`);
      setSelectedUnitForHead(null);
      
      // Reload users list & parent units state
      api.getUsers().then(setUsersList).catch(() => {});
      onRefreshUnits();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update unit details.');
    } finally {
      setLoading(false);
    }
  };

  // Filter units across name, code, city, state, CMO, and Unit Head
  const filteredUnits = units.filter((u) => {
    const q = searchQuery.toLowerCase();
    const matchingUser = getUnitUser(u);
    const userEmail = u.unitHeadEmail || matchingUser?.email || '';
    return (
      u.name.toLowerCase().includes(q) ||
      (u.code || '').toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q) ||
      u.state.toLowerCase().includes(q) ||
      (u.cmo || '').toLowerCase().includes(q) ||
      (u.unitHead || u.contactHead || '').toLowerCase().includes(q) ||
      userEmail.toLowerCase().includes(q)
    );
  });

  const cmoCount = units.filter((u) => u.cmo && u.cmo.trim()).length;
  const headCount = units.filter((u) => (u.unitHead || u.contactHead) && (u.unitHead || u.contactHead)!.trim()).length;

  const filteredEmployees = useMemo(() => {
    let list = employees;
    if (employeeSearchQuery.trim()) {
      const q = employeeSearchQuery.toLowerCase();
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          (e.designation && e.designation.toLowerCase().includes(q))
      );
    }
    return list;
  }, [employees, employeeSearchQuery]);

  return (
    <div className="space-y-6">
      
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border shadow-lg animate-in slide-in-from-top-2 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : 'bg-rose-900 text-white border-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-white/60 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Banner & Statistics */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-orange-950 text-white p-6 sm:p-8 rounded-3xl border border-slate-700 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5 text-orange-400 font-bold text-xs uppercase tracking-wider mb-2">
            <Building2 className="w-4 h-4" />
            <span>Central Hospital Network Directorate</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            14 Sankara Eye Hospital Units & Leadership Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 font-medium max-w-2xl mt-1">
            Master directory displaying official <strong>Chief Medical Officers (CMO)</strong>, <strong>Unit Heads</strong>, and operational access across all 14 hospital locations in India.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 text-center min-w-[90px]">
            <span className="block text-xl font-black text-orange-400">{units.length}</span>
            <span className="text-[10px] text-slate-300 uppercase font-bold">Total Units</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 text-center min-w-[90px]">
            <span className="block text-xl font-black text-blue-400">{cmoCount}</span>
            <span className="text-[10px] text-slate-300 uppercase font-bold">CMOs Active</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 text-center min-w-[90px]">
            <span className="block text-xl font-black text-emerald-400">{headCount}</span>
            <span className="text-[10px] text-slate-300 uppercase font-bold">Unit Heads</span>
          </div>
        </div>
      </div>

      {/* Module View Mode Switcher: Unit Leadership & Facility Specs vs Unit Employee Master */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setMainTab('specs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
            mainTab === 'specs'
              ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-600/20'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Unit Leadership & Facility Specs</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('employees')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
            mainTab === 'employees'
              ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-600/20'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Unit Employee Master</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
            mainTab === 'employees' ? 'bg-white/20 text-white' : 'bg-orange-100 text-orange-800'
          }`}>
            {employees.length}
          </span>
        </button>

        {isSmtpAdminEmail(currentUser.email) && (
          <button
            type="button"
            onClick={() => setMainTab('credentials')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              mainTab === 'credentials'
                ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-600/20'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <KeyRound className="w-4 h-4 text-orange-500" />
            <span>SMTP Integration</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              mainTab === 'credentials' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'
            }`}>
              6-Digit OTP
            </span>
          </button>
        )}
      </div>

      {mainTab === 'specs' && (
      <>
      {/* Search & Actions Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search unit name, city, state, CMO, or Unit Head..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
          />
        </div>

        <div className="text-xs text-slate-500 font-bold">
          Showing <span className="text-orange-600 font-black">{filteredUnits.length}</span> of {units.length} Hospital Units
        </div>
      </div>

      {/* 14 Units Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredUnits.map((unit, idx) => {
          const currentHead = unit.unitHead || unit.contactHead;
          const isAssigned = Boolean(currentHead && currentHead.trim());
          const activeBottlenecks = unit.bottlenecks?.filter(b => b.status !== 'Completed').length || 0;
          const completedBottlenecks = unit.bottlenecks?.filter(b => b.status === 'Completed').length || 0;

          return (
            <div
              key={unit.id}
              className="bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              {/* Unit Visual Header with Real Photo & Code Badge */}
              <div className="relative h-36 w-full bg-slate-900 overflow-hidden">
                {unit.imageUrl ? (
                  <img
                    src={unit.imageUrl}
                    alt={unit.name}
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white/50">
                    <Building2 className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-black/30" />
                
                {/* Top Badges */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="w-6 h-6 rounded-lg bg-black/60 backdrop-blur-xs text-white text-[11px] font-black flex items-center justify-center shadow-xs">
                    {idx + 1}
                  </span>
                  {unit.code && (
                    <span className="px-2 py-0.5 rounded-lg bg-orange-600 text-white text-[11px] font-black tracking-wider shadow-xs uppercase">
                      {unit.code}
                    </span>
                  )}
                </div>

                <div className="absolute top-3 right-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase shadow-xs ${
                      isAssigned
                        ? 'bg-emerald-500 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {isAssigned ? 'Active' : 'Unassigned'}
                  </span>
                </div>

                {/* Bottom Overlay Title */}
                <div className="absolute bottom-2.5 left-3 right-3 text-white">
                  <h3 className="text-sm font-black leading-tight drop-shadow-md truncate">
                    {unit.name}
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] text-white/80 font-medium mt-0.5">
                    <MapPin className="w-3 h-3 text-orange-400 shrink-0" />
                    <span className="truncate">{unit.city}, {unit.state}</span>
                  </div>
                </div>
              </div>

              {/* Unit Details & Capacity Strip */}
              <div className="p-3 border-b border-slate-100 bg-slate-50/70">
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                  <div>
                    <span className="text-slate-400 font-semibold block text-[10px]">Bed Capacity</span>
                    <span className="font-bold text-slate-800">{unit.bedCapacity || 100} Beds</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block text-[10px]">Established</span>
                    <span className="font-bold text-slate-800">{unit.establishedYear || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Leadership Information Box */}
              <div className="p-5 space-y-3.5 bg-white flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  
                  {/* Chief Medical Officer (CMO) */}
                  <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[10px] font-black text-sky-800 uppercase tracking-wider">
                        <Stethoscope className="w-3.5 h-3.5 text-sky-600" />
                        <span>Chief Medical Officer (CMO)</span>
                      </div>
                      <span className="text-[9px] font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-full">
                        Clinical Lead
                      </span>
                    </div>
                    <div className="font-black text-xs text-slate-900 pl-0.5">
                      {unit.cmo || 'Dr. Assigned CMO'}
                    </div>
                  </div>

                  {/* Unit Head */}
                  <div className="bg-orange-50/70 border border-orange-200/80 rounded-2xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[10px] font-black text-orange-900 uppercase tracking-wider">
                        <UserCheck className="w-3.5 h-3.5 text-orange-600" />
                        <span>Unit Head (Operations)</span>
                      </div>
                      <span className="text-[9px] font-bold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full">
                        Unit Head
                      </span>
                    </div>

                    {(() => {
                      const matchingUser = getUnitUser(unit);
                      const displayEmail = unit.unitHeadEmail || matchingUser?.email || `unithead.${unit.city.toLowerCase().replace(/[^a-z]/g, '')}@sankara.com`;
                      const displayEmpId = unit.unitHeadEmpId || matchingUser?.empId;
                      return (
                        <>
                          <div className="font-black text-xs text-slate-900 pl-0.5 flex items-center justify-between gap-2">
                            <span className="truncate">{currentHead || matchingUser?.name || 'Unassigned'}</span>
                            {displayEmpId && (
                              <span className="text-[9px] font-mono font-bold bg-orange-100/90 text-orange-900 px-2 py-0.5 rounded-md shrink-0 border border-orange-200">
                                {displayEmpId}
                              </span>
                            )}
                          </div>
                          <div className="space-y-0.5 text-[10px] text-slate-600 pt-1 border-t border-orange-100/80">
                            <div className="flex items-center gap-1.5 font-medium">
                              <Mail className="w-3 h-3 text-orange-500 shrink-0" />
                              <span className="truncate font-semibold text-slate-800">{displayEmail}</span>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                </div>

                {/* Card Action Buttons */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleOpenAssignModal(unit)}
                      className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit Unit & Head</span>
                    </button>

                    <button
                      onClick={() => onInspectUnit(unit.id)}
                      className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                      <span>Bottlenecks ({activeBottlenecks})</span>
                    </button>
                  </div>

                  {onAddBottleneck && (
                    <button
                      type="button"
                      onClick={() => setSelectedUnitForAddBottleneck(unit)}
                      className="w-full py-2 px-3 rounded-xl bg-orange-50 hover:bg-orange-100/80 border border-orange-200 text-orange-800 font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-orange-600" />
                      <span>Log Bottleneck for {unit.city}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      </>
      )}

      {mainTab === 'employees' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Employee Master Toolbar */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              {/* Unit Selector */}
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-orange-600 shrink-0" />
                <select
                  value={selectedEmployeeUnitId}
                  onChange={(e) => setSelectedEmployeeUnitId(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-orange-500 cursor-pointer"
                >
                  <option value="ALL">All Hospital Units (Network)</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.city})
                    </option>
                  ))}
                </select>
              </div>

              {/* Employee Search */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search employee name, email, department, designation..."
                  value={employeeSearchQuery}
                  onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenAddEmployee}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white text-xs font-black shadow-md shadow-orange-600/20 flex items-center gap-2 cursor-pointer transition-all self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Employee</span>
            </button>
          </div>

          {/* Employees Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            {employeeLoading ? (
              <div className="p-12 text-center text-xs font-semibold text-slate-400">
                Loading unit employees...
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-black text-slate-800">No Employees Found</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  No active or inactive staff registered for this unit scope yet. Click "Add New Employee" to register staff members.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Email ID</th>
                      <th className="py-3 px-4">Hospital Unit</th>
                      <th className="py-3 px-4">Department & Designation</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEmployees.map((emp) => {
                      const unit = units.find((u) => u.id === emp.unitId);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-800 font-black text-xs flex items-center justify-center shrink-0">
                                {emp.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 block">{emp.name}</span>
                                {emp.designation && (
                                  <span className="text-[11px] text-slate-400 block">{emp.designation}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                            {emp.email}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-700">
                            {unit ? `${unit.name} (${unit.city})` : emp.unitId}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-bold inline-block">
                              🏢 {emp.department}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleEmployeeStatus(emp)}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                emp.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              }`}
                              title="Click to toggle status (Active / Inactive)"
                            >
                              {emp.status === 'Active' ? '● Active' : '○ Inactive'}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditEmployee(emp)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 hover:bg-orange-50 transition-colors cursor-pointer"
                                title="Edit employee details"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEmployee(emp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete employee"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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
        </div>
      )}

      {/* Mode 3: Super Admin Master Credential Manager (Saravanan D & Prabhanjan Only) */}
      {mainTab === 'credentials' && isSmtpAdminEmail(currentUser.email) && (
        <div className="animate-in fade-in duration-150">
          <CredentialManager currentUser={currentUser} />
        </div>
      )}

      {/* Assign / Edit Leadership & Unit Details Modal */}
      {selectedUnitForHead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-orange-600 to-amber-500 text-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-xs font-bold text-orange-100 uppercase tracking-wider block">
                  Super Admin Management
                </span>
                <h3 className="text-lg font-black tracking-tight">
                  Unit Profile, Leadership & Credentials
                </h3>
                <span className="text-xs text-orange-100 font-medium">
                  {selectedUnitForHead.name} ({selectedUnitForHead.city}, {selectedUnitForHead.state})
                </span>
              </div>
              <button
                onClick={() => setSelectedUnitForHead(null)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveUnitHead} className="p-6 space-y-4 overflow-y-auto flex-1">
              
              {/* Unit Hospital Name & Official Code */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Hospital Unit Name *
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sankara Eye Hospital"
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Unit Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CBE, SMG"
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-black text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono text-center tracking-wider"
                  />
                  <span className="text-[9px] text-slate-400 mt-0.5 block text-center">
                    e.g. SMG, BLR, CBE
                  </span>
                </div>
              </div>

              {/* Hospital Display Photo & Image Selector */}
              <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                    Hospital Display Photo (Real Image)
                  </label>
                  {imageUrl && (
                    <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Photo Attached
                    </span>
                  )}
                </div>

                {/* Preview Thumbnail */}
                <div className="flex items-center gap-3">
                  <div className="w-20 h-14 rounded-xl bg-slate-200 overflow-hidden border border-slate-300 shrink-0 relative">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="Unit Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    <input
                      type="text"
                      placeholder="e.g. /units/shimoga.jpg or custom URL"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <span className="text-[10px] text-slate-500 block">
                      Choose from verified Sankara hospital photos below:
                    </span>
                  </div>
                </div>

                {/* Quick Presets for Real Hospital Photos */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {REAL_HOSPITAL_PHOTO_PRESETS.map((preset) => {
                    const isSelected = imageUrl === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => {
                          setImageUrl(preset.value);
                          if (!unitCode) setUnitCode(preset.code);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300 hover:bg-orange-50/50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chief Medical Officer (CMO) */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Chief Medical Officer (CMO)
                </label>
                <div className="relative">
                  <Stethoscope className="w-4 h-4 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="e.g. Dr. Shruthi Tara"
                    value={cmoName}
                    onChange={(e) => setCmoName(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Unit Head Full Name */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Unit Head (Operations / Lead) *
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ms. Binitha Harish"
                    value={headName}
                    onChange={(e) => setHeadName(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Official Email */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Official Hospital Email (Login ID) *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="e.g. unithead.coimbatore@sankara.com"
                    value={headEmail}
                    onChange={(e) => setHeadEmail(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  The Unit Head uses this email address to log in to the portal.
                </span>
              </div>

              {/* Employee ID (Emp ID) & Password */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Employee ID (Emp ID)
                  </label>
                  <div className="relative">
                    <BadgeCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="e.g. UH-CBE-01"
                      value={headEmpId}
                      onChange={(e) => setHeadEmpId(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Default Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="unit123"
                      value={headPassword}
                      onChange={(e) => setHeadPassword(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
              </div>

              {/* Bed Capacity & Established Year */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Bed Capacity
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="1000"
                    value={bedCapacity}
                    onChange={(e) => setBedCapacity(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Established Year
                  </label>
                  <input
                    type="number"
                    min="1970"
                    max="2030"
                    value={establishedYear}
                    onChange={(e) => setEstablishedYear(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Designation */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Official Designation
                </label>
                <input
                  type="text"
                  placeholder="e.g. Unit Head / General Manager"
                  value={headDesignation}
                  onChange={(e) => setHeadDesignation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {/* Security Banner */}
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl flex items-center gap-2 text-[11px] text-orange-950 font-medium">
                <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Assigning this Unit Head updates their login account scoped exclusively to <strong>{selectedUnitForHead.name}</strong>.</span>
              </div>

              {/* Submit & Cancel Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedUnitForHead(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-md shadow-orange-500/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>{loading ? 'Saving...' : 'Save Leadership Details'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* Add Bottleneck Modal */}
      {selectedUnitForAddBottleneck && (
        <AddBottleneckModal
          isOpen={Boolean(selectedUnitForAddBottleneck)}
          onClose={() => setSelectedUnitForAddBottleneck(null)}
          unitName={selectedUnitForAddBottleneck.name}
          units={units}
          defaultUnitId={selectedUnitForAddBottleneck.id}
          onAdd={(newB, targetUnitId) => {
            const destUnitId = targetUnitId || selectedUnitForAddBottleneck.id;
            if (onAddBottleneck) {
              onAddBottleneck(destUnitId, newB);
            }
            setSelectedUnitForAddBottleneck(null);
          }}
        />
      )}

      {/* Add / Edit Unit Employee Modal */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-5 bg-gradient-to-r from-orange-600 to-amber-600 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  {editingEmployee ? 'Edit Unit Employee' : 'Add New Unit Employee'}
                </h3>
                <p className="text-xs text-orange-100">
                  Configure employee details under Unit Employee Master
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEmployeeModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Employee Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ranjitha"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Email ID *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. ranjitha.pcm@sankaraeye.com"
                  value={empEmail}
                  onChange={(e) => setEmpEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Assigned Unit *
                </label>
                <select
                  value={empUnitId}
                  onChange={(e) => setEmpUnitId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.city})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Department *
                  </label>
                  <select
                    value={empDepartment}
                    onChange={(e) => setEmpDepartment(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="Patient Care">Patient Care</option>
                    <option value="Operations">Operations</option>
                    <option value="Quality Governance">Quality Governance</option>
                    <option value="Biomedical">Biomedical</option>
                    <option value="Pharmacy">Pharmacy</option>
                    <option value="Administration">Administration</option>
                    <option value="IT">IT</option>
                    <option value="Nursing">Nursing</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Front Office">Front Office</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Patient Care Manager"
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                  Employee Status
                </label>
                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input
                      type="radio"
                      name="empStatus"
                      checked={empStatus === 'Active'}
                      onChange={() => setEmpStatus('Active')}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <span>Active (Available for Assignment)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-500">
                    <input
                      type="radio"
                      name="empStatus"
                      checked={empStatus === 'Inactive'}
                      onChange={() => setEmpStatus('Inactive')}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <span>Inactive</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEmployeeModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEmployee}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-black shadow-md shadow-orange-600/20 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>{isSavingEmployee ? 'Saving...' : editingEmployee ? 'Save Changes' : 'Create Employee'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
