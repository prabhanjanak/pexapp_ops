import React from 'react';
import { FiveSUser, FiveSRole } from './types';
import {
  LogOut,
  ArrowLeft,
  ShieldCheck,
  Menu
} from 'lucide-react';

interface FiveSHeaderProps {
  currentUser: FiveSUser;
  activeScreen: 'dashboard' | 'reports';
  onScreenChange: (screen: 'dashboard' | 'reports') => void;
  onLogout: () => void;
  onBackToPortal?: () => void;
  onRoleSwitch?: (role: FiveSRole) => void;
  onOpenDirectory?: () => void;
  onToggleSidebar?: () => void;
}

export const FiveSHeader: React.FC<FiveSHeaderProps> = ({
  currentUser,
  onLogout,
  onBackToPortal,
  onToggleSidebar
}) => {
  const roleBadgeStyles: Record<FiveSRole, { bg: string; text: string; border: string }> = {
    auditor: { bg: 'bg-orange-50', text: 'text-[#D96B0C]', border: 'border-orange-200' },
    incharge: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
    zonal: { bg: 'bg-teal-50', text: 'text-[#0F4C5C]', border: 'border-teal-200' },
    unithead: { bg: 'bg-orange-100', text: 'text-orange-900', border: 'border-orange-300' },
    superadmin: { bg: 'bg-[#0B192C]', text: 'text-white', border: 'border-[#0B192C]' },
    president: { bg: 'bg-[#0F4C5C]', text: 'text-white', border: 'border-[#0F4C5C]' }
  };

  const badgeStyle = roleBadgeStyles[currentUser.role] || roleBadgeStyles.auditor;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 text-slate-800 px-3 sm:px-5 lg:px-6 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {/* Left: Hamburger + Official Sankara Logo + Subtitle matching Module 3 */}
        <div className="flex items-center space-x-3 min-w-0">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title="Open / Collapse Workspace Menu"
              aria-label="Toggle Workspace Menu"
              className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <img
            src="/sankara_logo_official.png"
            alt="Sankara Eye Foundation, India"
            className="h-9 sm:h-10 w-auto object-contain shrink-0"
          />

          <div className="hidden sm:block border-l border-slate-200 pl-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-800 truncate">
                Sankara Eye Foundation, India
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border shrink-0 ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
                {currentUser.roleLabel}
              </span>
            </div>
            <div className="text-[10.5px] text-teal-700 font-semibold truncate">
              5S Digital Audit &amp; Kaizen Standards
              {currentUser.unit ? ` • ${currentUser.unit}` : ''}
              {currentUser.zone ? ` / ${currentUser.zone}` : ''}
            </div>
          </div>
        </div>

        {/* Right: Unit Scope Pill + Mobile Quick Controls */}
        <div className="flex items-center flex-wrap gap-2">
          <div className="hidden md:flex items-center bg-teal-50/70 border border-teal-200/80 rounded-xl px-2.5 py-1.5 shadow-2xs gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">Scope</span>
            <span className="text-xs font-bold text-teal-950 max-w-[200px] truncate">
              {currentUser.unit}
              {currentUser.department ? ` • ${currentUser.department}` : ''}
            </span>
          </div>

          <div className="hidden lg:flex items-center bg-orange-50 border border-orange-200/90 rounded-xl px-2.5 py-1.5 shadow-2xs">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D96B0C]">
              Kaizen Operational Excellence
            </span>
          </div>

          {/* Mobile quick icons (desktop controls live cleanly in left sidebar) */}
          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              title="Switch Module"
              className="lg:hidden w-8 h-8 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 flex items-center justify-center transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Sign Out & End Session"
            className="lg:hidden w-8 h-8 rounded-xl bg-[#0B192C] hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
