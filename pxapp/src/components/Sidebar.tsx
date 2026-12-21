import React from 'react';
import { User, HospitalUnit, isExecutiveLeadershipRole } from '../types';
import {
  LayoutDashboard,
  CheckCircle2,
  TrendingUp,
  UserCheck,
  Building2,
  Camera,
  Tag,
  Database,
  History,
  Activity,
  ArrowLeft,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  X
} from 'lucide-react';

interface SidebarProps {
  currentUser: User;
  activeTab: string;
  onTabChange: (tab: any) => void;
  onBackToPortal: () => void;
  units: HospitalUnit[];
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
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
  isMobileOpen = false,
  onCloseMobile,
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

  // Navigation Items per Role with Module 3 colored icon styling
  const getNavItems = () => {
    if (currentUser.role === 'Unit Head') {
      return [
        { id: 'dashboard', label: 'Dashboard & Stats', icon: LayoutDashboard, iconColor: 'text-[#0F4C5C]' },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, iconColor: 'text-amber-600', count: activeCount, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, iconColor: 'text-emerald-600', count: completedCount, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        { id: 'analytics', label: 'Unit Trends', icon: TrendingUp, iconColor: 'text-indigo-600' },
        { id: 'profile', label: 'Unit Profile', icon: UserCheck, iconColor: 'text-teal-600' }
      ];
    }

    const isPresident = isExecutiveLeadershipRole(currentUser.role) ||
      (currentUser.name || '').toLowerCase().includes('president') ||
      (currentUser.email || '').toLowerCase().includes('president');

    if (isPresident) {
      return [
        { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard, iconColor: 'text-[#0F4C5C]' },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, iconColor: 'text-amber-600', count: activeCount, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, iconColor: 'text-emerald-600', count: completedCount, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        { id: 'evidence', label: 'Photo Approvals', icon: Camera, iconColor: 'text-violet-600' },
        { id: 'categories', label: 'Categories & Depts', icon: Tag, iconColor: 'text-teal-600' }
      ];
    }

    if (currentUser.role === 'Super Admin' || currentUser.role === 'Chief Technology Officer' || currentUser.role === 'IT Admin') {
      return [
        { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard, iconColor: 'text-[#0F4C5C]' },
        { id: 'units', label: 'Unit Scopes & Settings', icon: Building2, iconColor: 'text-teal-600' },
        { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, iconColor: 'text-amber-600', count: activeCount, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, iconColor: 'text-emerald-600', count: completedCount, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        { id: 'evidence', label: 'Photo Approvals', icon: Camera, iconColor: 'text-violet-600' },
        { id: 'categories', label: 'Categories & Depts', icon: Tag, iconColor: 'text-blue-600' },
        { id: 'activity', label: 'Audit Logs', icon: History, iconColor: 'text-slate-600' },
        { id: 'database', label: 'Database Health', icon: Database, iconColor: 'text-orange-600' }
      ];
    }

    if (currentUser.role === 'Operations Team' || currentUser.role === 'Super Admin (View Only)') {
      return [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, iconColor: 'text-[#0F4C5C]' },
        { id: 'units', label: 'Unit Scopes & Directory', icon: Building2, iconColor: 'text-teal-600' },
        { id: 'bottlenecks', label: 'Network Bottlenecks', icon: Activity, iconColor: 'text-amber-600', count: activeCount, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
        { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, iconColor: 'text-emerald-600', count: completedCount, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        { id: 'evidence', label: 'Evidence Approvals', icon: Camera, iconColor: 'text-violet-600' },
        { id: 'categories', label: 'Categories & Depts', icon: Tag, iconColor: 'text-blue-600' },
        { id: 'activity', label: 'Audit Logs', icon: History, iconColor: 'text-slate-600' }
      ];
    }

    return [
      { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard, iconColor: 'text-[#0F4C5C]' },
      { id: 'units', label: 'Unit Scopes & Settings', icon: Building2, iconColor: 'text-teal-600' },
      { id: 'bottlenecks', label: 'Active Bottlenecks', icon: Activity, iconColor: 'text-amber-600', count: activeCount, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
      { id: 'completed', label: 'Completed Archive', icon: CheckCircle2, iconColor: 'text-emerald-600', count: completedCount, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { id: 'evidence', label: 'Photo Approvals', icon: Camera, iconColor: 'text-violet-600' },
      { id: 'categories', label: 'Categories & Depts', icon: Tag, iconColor: 'text-blue-600' },
      { id: 'activity', label: 'Audit Logs', icon: History, iconColor: 'text-slate-600' },
      { id: 'database', label: 'Database Health', icon: Database, iconColor: 'text-orange-600' }
    ];
  };

  const navItems = getNavItems();

  const handleNavClick = (id: string) => {
    onTabChange(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Slide-Over Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs z-50 lg:hidden"
        />
      )}

      {/* White Workspace Sidebar matching Module 3 */}
      <aside
        className={`bg-white lg:border-r border-slate-200 lg:shrink-0 lg:sticky lg:top-[61px] lg:h-[calc(100vh-61px)] p-3.5 lg:py-4 flex flex-col justify-between gap-3 overflow-y-auto transition-all duration-200
          ${isCollapsed ? 'lg:w-[4.5rem] lg:px-2' : 'lg:w-[16.5rem] lg:px-3.5'}
          fixed top-0 left-0 bottom-0 w-72 max-w-[86vw] z-60 lg:static lg:z-30 shadow-2xl lg:shadow-none
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-[105%] lg:translate-x-0'}
        `}
      >
        {/* Top Section: Workspace Menu Header & Links */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100">
            {!isCollapsed && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Workspace Menu
              </span>
            )}
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                className={`hidden lg:flex w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 items-center justify-center transition cursor-pointer ${
                  isCollapsed ? 'mx-auto' : ''
                }`}
              >
                {isCollapsed ? <ChevronsRight className="w-3.5 h-3.5" /> : <ChevronsLeft className="w-3.5 h-3.5" />}
              </button>
            )}
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                title="Close Menu"
                className="lg:hidden w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={item.label}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs text-left whitespace-nowrap transition cursor-pointer ${
                    isActive ? 'tab-on' : 'tab-off'
                  } ${isCollapsed ? 'lg:justify-center lg:px-2' : ''}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#EA580C]' : item.iconColor
                      }`}
                    />
                    <span className={`truncate ${isCollapsed ? 'lg:hidden' : ''}`}>
                      {item.label}
                    </span>
                  </span>

                  {!isCollapsed && item.count !== undefined && (
                    <span
                      className={`text-[10px] font-extrabold border px-1.5 py-0.5 rounded-full shrink-0 ${
                        item.badgeClass || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Live Status, Switch Module & Dark Navy User / Sign Out Card */}
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          {!isCollapsed ? (
            <div className="space-y-2">
              {/* Live Session Scope Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-700">
                  <span className="pulse-dot shrink-0" />
                  <span className="truncate">
                    {currentUser.role === 'Unit Head' && currentUser.unitName
                      ? currentUser.unitName
                      : 'Sankara Network Live'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold gap-2">
                  <span>{activeCount} Active Bottlenecks</span>
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="text-sky-700 hover:underline font-bold cursor-pointer"
                  >
                    Profile
                  </button>
                </div>
              </div>

              {/* Switch Module Button — directly above Sign Out card */}
              <button
                type="button"
                onClick={() => {
                  if (onCloseMobile) onCloseMobile();
                  onBackToPortal();
                }}
                title="Switch Module Portal"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 hover:border-[#0F4C5C] text-xs font-extrabold transition shadow-2xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#F58220]" />
                <span>Switch Module</span>
              </button>

              {/* Dark Navy User Profile & Sign Out Card matching Module 3 */}
              <div className="bg-[#0B192C] text-white rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-xs">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="min-w-0 text-left flex-1 cursor-pointer group"
                  title="View profile & change password"
                >
                  <div className="text-xs font-extrabold text-white truncate group-hover:text-orange-200 transition-colors">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-orange-300 font-semibold truncate">
                    {currentUser.role}
                    {currentUser.unitName ? ` • ${currentUser.unitName.replace('Sankara Eye Hospital ', '')}` : ' • All 14 Units'}
                  </div>
                </button>
                {onLogout && (
                  <button
                    type="button"
                    id="sidebar-signout-btn"
                    onClick={onLogout}
                    title="Sign Out & End Session"
                    className="bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white w-8 h-8 rounded-lg flex items-center justify-center transition shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Expand Session & Profile"
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                >
                  <span className="pulse-dot" />
                </button>
              )}
              <button
                type="button"
                onClick={onBackToPortal}
                title="Switch Module"
                aria-label="Switch Module"
                className="w-9 h-9 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 flex items-center justify-center transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              {onLogout && (
                <button
                  type="button"
                  id="sidebar-collapsed-signout-btn"
                  onClick={onLogout}
                  title="Sign Out & End Session"
                  className="w-9 h-9 rounded-xl bg-[#0B192C] hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
