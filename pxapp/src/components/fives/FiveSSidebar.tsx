import React from 'react';
import { FiveSUser } from './types';
import {
  LayoutDashboard,
  BarChart2,
  Users,
  ArrowLeft,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  X
} from 'lucide-react';

interface FiveSSidebarProps {
  currentUser: FiveSUser;
  activeScreen: 'dashboard' | 'reports' | 'team';
  onScreenChange: (screen: 'dashboard' | 'reports' | 'team') => void;
  onOpenDirectory: () => void;
  onBackToPortal?: () => void;
  onLogout: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  openNcsCount?: number;
}

export const FiveSSidebar: React.FC<FiveSSidebarProps> = ({
  currentUser,
  activeScreen,
  onScreenChange,
  onOpenDirectory,
  onBackToPortal,
  onLogout,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  openNcsCount = 0
}) => {
  const navItems: Array<{
    id: 'dashboard' | 'reports' | 'team' | 'directory';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    count?: number;
  }> = [
    {
      id: 'dashboard',
      label: '5S Dashboard',
      icon: LayoutDashboard,
      iconColor: 'text-[#0F4C5C]',
      count: openNcsCount > 0 ? openNcsCount : undefined
    }
  ];

  if (currentUser.role !== 'auditor') {
    navItems.push({
      id: 'reports',
      label: 'Reports & Analytics',
      icon: BarChart2,
      iconColor: 'text-indigo-600'
    });
  }

  // Unit Heads see "Your Team" (department-wise visualization without emails); ONLY Super Admin accesses 5S Email Directory
  if (currentUser.role === 'unithead') {
    navItems.push({
      id: 'team',
      label: 'Your Team',
      icon: Users,
      iconColor: 'text-teal-600'
    });
  } else if (currentUser.role === 'superadmin') {
    navItems.push({
      id: 'directory',
      label: '5S Email Directory',
      icon: Users,
      iconColor: 'text-amber-600'
    });
  }

  const handleItemClick = (id: 'dashboard' | 'reports' | 'team' | 'directory') => {
    if (id === 'directory') {
      onOpenDirectory();
    } else {
      onScreenChange(id);
    }
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs z-50 lg:hidden"
        />
      )}

      <aside
        className={`bg-white lg:border-r border-slate-200 lg:shrink-0 lg:sticky lg:top-[61px] lg:h-[calc(100vh-61px)] p-3.5 lg:py-4 flex flex-col justify-between gap-3 overflow-y-auto transition-all duration-200
          ${isCollapsed ? 'lg:w-[4.5rem] lg:px-2' : 'lg:w-[16.5rem] lg:px-3.5'}
          fixed top-0 left-0 bottom-0 w-72 max-w-[86vw] z-60 lg:static lg:z-30 shadow-2xl lg:shadow-none
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-[105%] lg:translate-x-0'}
        `}
      >
        {/* Top Section: Workspace Menu */}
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
              const isActive = item.id !== 'directory' && activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item.id)}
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
                    <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded-full shrink-0">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Scope Card, Switch Module & Dark Navy User / Sign Out */}
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          {!isCollapsed ? (
            <div className="space-y-2">
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-700">
                  <span className="pulse-dot shrink-0" />
                  <span className="truncate">{currentUser.unit}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold gap-2">
                  <span>{openNcsCount} Open NCs</span>
                  <span className="text-teal-700 font-bold truncate">{currentUser.designation}</span>
                </div>
              </div>

              {onBackToPortal && (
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
              )}

              <div className="bg-[#0B192C] text-white rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-xs">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-orange-300 font-semibold truncate">
                    {currentUser.roleLabel} &bull; {currentUser.unit}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign Out & End Session"
                  className="bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white w-8 h-8 rounded-lg flex items-center justify-center transition shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Expand Menu"
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                >
                  <span className="pulse-dot" />
                </button>
              )}
              {onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  title="Switch Module"
                  aria-label="Switch Module"
                  className="w-9 h-9 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 flex items-center justify-center transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out & End Session"
                className="w-9 h-9 rounded-xl bg-[#0B192C] hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
