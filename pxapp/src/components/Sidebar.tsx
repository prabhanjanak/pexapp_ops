import React, { useState } from 'react';
import { User, UnitHeadTab, OpsTeamTab, SuperAdminTab, HospitalUnit } from '../types';
import {
  LayoutDashboard,
  Layers,
  CheckCircle2,
  TrendingUp,
  UserCheck,
  Building2,
  Camera,
  Tag,
  Users,
  Database,
  History,
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  LogOut,
  User as UserIcon
} from 'lucide-react';

interface SidebarProps {
  currentUser: User;
  activeTab: string;
  onTabChange: (tab: any) => void;
  onBackToPortal: () => void;
  units: HospitalUnit[];
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onLogout?: () => void;
  onOpenProfile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  activeTab,
  onTabChange,
  onBackToPortal,
  units,
  isCollapsed = false,
  onToggleCollapse,
  onLogout,
  onOpenProfile
}) => {
  // Compute badge counts
  let activeCount = 0;
  let completedCount = 0;

  if (currentUser.role === 'Unit Head') {
    const unit = units.find(u => u.id === currentUser.unitId);
    const list = Array.isArray(unit?.bottlenecks) ? unit!.bottlenecks : [];
    activeCount = list.filter(b => b.status !== 'Completed').length;
    completedCount = list.filter(b => b.status === 'Completed').length;
  } else {
    for (const u of units) {
      const list = Array.isArray(u?.bottlenecks) ? u.bottlenecks : [];
      activeCount += list.filter(b => b.status !== 'Completed').length;
      completedCount += list.filter(b => b.status === 'Completed').length;
    }
  }

  // Navigation Items per Role
  const getNavItems = () => {
    if (currentUser.role === 'Unit Head') {
      return [
        { id: 'dashboard', label: 'Dashboard & Stats', icon: LayoutDashboard },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, count: activeCount, countColor: 'bg-amber-500 text-slate-950' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, count: completedCount, countColor: 'bg-emerald-500 text-white' },
        { id: 'analytics', label: 'Unit Trends', icon: TrendingUp },
        { id: 'profile', label: 'Unit Profile', icon: UserCheck }
      ];
    }

    const isPresident = currentUser.role === 'President' || 
      (currentUser.name || '').toLowerCase().includes('president') || 
      (currentUser.email || '').toLowerCase().includes('president');

    if (isPresident) {
      return [
        { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, count: activeCount, countColor: 'bg-amber-500 text-slate-950' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, count: completedCount, countColor: 'bg-emerald-500 text-white' },
        { id: 'evidence', label: 'Photo Approvals', icon: Camera },
        { id: 'categories', label: 'Categories & Depts', icon: Tag }
      ];
    }

    if (currentUser.role === 'Super Admin' || currentUser.role === 'IT Admin') {
      return [
        { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard },
        { id: 'units', label: 'Unit Scopes & Settings', icon: Building2 },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, count: activeCount, countColor: 'bg-amber-500 text-slate-950' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, count: completedCount, countColor: 'bg-emerald-500 text-white' },
        { id: 'evidence', label: 'Photo Approvals', icon: Camera },
        { id: 'categories', label: 'Categories & Depts', icon: Tag },
        { id: 'activity', label: 'Audit Logs', icon: History },
        { id: 'database', label: 'Database Health', icon: Database }
      ];
    }

    if (currentUser.role === 'Operations Team' || currentUser.role === 'Super Admin (View Only)') {
      return [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
        { id: 'units', label: 'Unit Scopes & Directory', icon: Building2 },
        { id: 'bottlenecks', label: 'Network Bottlenecks', icon: Activity, count: activeCount, countColor: 'bg-amber-500 text-slate-950' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, count: completedCount, countColor: 'bg-emerald-500 text-white' },
        { id: 'evidence', label: 'Evidence Approvals', icon: Camera },
        { id: 'categories', label: 'Categories & Depts', icon: Tag },
        { id: 'activity', label: 'Audit Logs', icon: History }
      ];
    }

    // Default Super Admin / All Access
    return [
      { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard },
      { id: 'units', label: 'Unit Scopes & Settings', icon: Building2 },
      { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, count: activeCount, countColor: 'bg-amber-500 text-slate-950' },
      { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, count: completedCount, countColor: 'bg-emerald-500 text-white' },
      { id: 'evidence', label: 'Photo Approvals', icon: Camera },
      { id: 'categories', label: 'Categories & Depts', icon: Tag },
      { id: 'activity', label: 'Audit Logs', icon: History },
      { id: 'database', label: 'Database Health', icon: Database }
    ];
  };

  const navItems = getNavItems();

  return (
    <aside
      className={`bg-[#0B192C] text-white border-r border-slate-800 flex flex-col justify-between shrink-0 transition-all duration-300 z-30 sticky top-0 h-screen overflow-hidden ${
        isCollapsed ? 'w-20' : 'w-64 sm:w-72'
      }`}
    >
      {/* Top Brand & Portal Switcher & Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          {!isCollapsed && (
            <div className="flex items-center space-x-3 overflow-hidden">
              <img
                src="/sankara_eye_icon.png"
                alt="Sankara"
                className="w-8 h-8 object-contain rounded-lg shrink-0 bg-white p-0.5"
              />
              <div className="truncate">
                <h2 className="text-sm font-black text-white leading-tight truncate">
                  Patient Experience
                </h2>
                <p className="text-[10px] font-bold text-[#F58220] uppercase tracking-wider truncate">
                  {currentUser.role}
                </p>
              </div>
            </div>
          )}

          {isCollapsed && (
            <img
              src="/sankara_eye_icon.png"
              alt="Sankara"
              className="w-8 h-8 object-contain rounded-lg mx-auto bg-white p-0.5"
            />
          )}

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-[#0F4C5C] text-slate-400 hover:text-white transition-colors cursor-pointer"
              title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Quick Portal Switcher Button */}
        <div className="p-3">
          <button
            onClick={onBackToPortal}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-[#0F4C5C] border border-slate-700/80 hover:border-teal-500 text-xs font-bold text-slate-200 hover:text-white transition-all cursor-pointer ${
              isCollapsed ? 'justify-center px-2' : ''
            }`}
            title="Switch Module Portal"
          >
            <ArrowLeft className="w-4 h-4 text-[#F58220] shrink-0" />
            {!isCollapsed && <span>Switch Module Portal</span>}
          </button>
        </div>

        {/* User Scope Banner (Unit Head) */}
        {currentUser.role === 'Unit Head' && currentUser.unitName && !isCollapsed && (
          <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-500/30 text-[11px] text-orange-300">
            <p className="font-bold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span className="truncate">{currentUser.unitName}</span>
            </p>
          </div>
        )}

        {/* Navigation List */}
        <nav className="px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0F4C5C] text-white border-l-4 border-[#F58220] shadow-md shadow-teal-950/30'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                } ${isCollapsed ? 'justify-center px-2' : ''}`}
                title={item.label}
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>

                {!isCollapsed && item.count !== undefined && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${item.countColor || 'bg-slate-700 text-slate-300'}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Left Bottom Panel Bar: Employee Details & Sign Out Button */}
      {!isCollapsed ? (
        <div className="p-3 border-t border-slate-800 bg-slate-950/80 space-y-2.5 shrink-0">
          {/* Employee Info Card */}
          <div
            onClick={onOpenProfile}
            className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-orange-500/40 hover:bg-slate-800/90 transition-all cursor-pointer group"
            title="Click to view employee profile & change password"
          >
            {/* Avatar with gradient & online dot */}
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-amber-500 to-amber-400 text-white font-black text-sm flex items-center justify-center shadow-md shadow-orange-600/20 group-hover:scale-105 transition-transform">
                {currentUser.avatarInitials || (currentUser.name ? currentUser.name.slice(0, 2).toUpperCase() : 'SK')}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-slate-900 rounded-full" />
            </div>

            {/* Details */}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-white truncate group-hover:text-orange-400 transition-colors">
                {currentUser.name}
              </p>
              
              <p className="text-[10px] font-bold text-orange-400/90 truncate">
                {currentUser.empId ? `EMP ID: ${currentUser.empId}` : currentUser.designation || currentUser.role}
              </p>

              <p className="text-[9px] text-slate-400 truncate">
                {currentUser.role === 'Unit Head' && currentUser.unitName ? currentUser.unitName : currentUser.email}
              </p>
            </div>
          </div>

          {/* Sign Out Action Button */}
          {onLogout && (
            <button
              type="button"
              id="sidebar-signout-btn"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 hover:border-rose-600 text-xs font-bold transition-all duration-200 cursor-pointer shadow-xs group"
              title="Sign Out of Portal"
            >
              <LogOut className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>Sign Out</span>
            </button>
          )}

          {/* Subtext Footer */}
          <div className="px-1 flex items-center justify-between text-[9px] text-slate-500">
            <span>Sankara Eye Foundation</span>
            <span>v2.0</span>
          </div>
        </div>
      ) : (
        /* Collapsed Bottom Bar */
        <div className="p-2 border-t border-slate-800 bg-slate-950/80 flex flex-col items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            className="relative group cursor-pointer p-1"
            title={`${currentUser.name} (${currentUser.empId ? `EMP: ${currentUser.empId} • ` : ''}${currentUser.role})`}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-600 via-amber-500 to-amber-400 text-white font-black text-xs flex items-center justify-center shadow-md">
              {currentUser.avatarInitials || (currentUser.name ? currentUser.name.slice(0, 2).toUpperCase() : 'SK')}
            </div>
            <span className="absolute bottom-1 right-1 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-900 rounded-full" />
          </button>

          {onLogout && (
            <button
              type="button"
              id="sidebar-collapsed-signout-btn"
              onClick={onLogout}
              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white transition-all cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

    </aside>
  );
};
