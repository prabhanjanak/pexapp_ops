import React from 'react';
import { User } from '../types';
import {
  LogOut,
  RefreshCw,
  ArrowLeft,
  Menu
} from 'lucide-react';

interface HeaderProps {
  currentUser: User;
  onLogout: () => void;
  onOpenProfile?: () => void;
  onRefreshData: () => void;
  onGlobalBack?: () => void;
  onToggleSidebar?: () => void;
  canGoBack?: boolean;
  backLabel?: string;
  pageTitle?: string;
  assessedCount: number;
  totalUnits: number;
  orgAvgPercent: number;
  isLoading: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onLogout,
  onRefreshData,
  onGlobalBack,
  onToggleSidebar,
  canGoBack = false,
  backLabel = 'Switch Module',
  pageTitle,
  assessedCount,
  totalUnits,
  orgAvgPercent,
  isLoading
}) => {
  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'Super Admin':
      case 'Chief Technology Officer':
      case 'IT Admin':
        return 'bg-[#0B192C] text-white';
      case 'Founder':
        return 'bg-amber-900 text-amber-50';
      case 'President':
      case 'President Operations':
      case 'President Med. Adm & Qlty':
        return 'bg-[#0F4C5C] text-white';
      case 'LC Member':
        return 'bg-indigo-700 text-white';
      case 'EC Member':
        return 'bg-teal-700 text-white';
      case 'Super Admin (View Only)':
        return 'bg-slate-100 text-slate-800 border border-slate-300';
      case 'Operations Team':
        return 'bg-teal-50 text-[#0F4C5C] border border-teal-200';
      case 'Unit Head':
      default:
        return 'bg-orange-50 text-[#D96B0C] border border-orange-200';
    }
  };

  return (
    <header className="bg-white/95 backdrop-blur-sm text-slate-800 px-3 sm:px-5 lg:px-6 py-2.5 border-b border-slate-200 sticky top-0 z-40 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {/* Left: Hamburger Toggle + Official Sankara Logo + Module Subtitle */}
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
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider shrink-0 ${getRoleBadge(currentUser.role)}`}>
                {currentUser.role}
              </span>
            </div>
            <div className="text-[10.5px] text-teal-700 font-semibold truncate">
              {pageTitle || (currentUser.role === 'Unit Head' && currentUser.unitName
                ? `${currentUser.unitName} • Patient Experience`
                : 'Project Patient Experience (PPE) • Operations Directorate')}
            </div>
          </div>
        </div>

        {/* Right: Pill Controls matching Module 3 Header */}
        <div className="flex items-center flex-wrap gap-2">
          {currentUser.role !== 'Unit Head' && (
            <div className="hidden md:flex items-center bg-teal-50/70 border border-teal-200/80 rounded-xl px-2.5 py-1.5 shadow-2xs gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">Units</span>
                <span className="text-xs font-extrabold text-teal-950">{assessedCount}/{totalUnits}</span>
              </div>
              <div className="w-px h-3.5 bg-teal-200" />
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">Resolution</span>
                <span className="text-xs font-black text-[#EA580C]">{orgAvgPercent}%</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onRefreshData}
            title="Sync live network records"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-bold text-slate-800 transition shadow-2xs cursor-pointer ${
              isLoading ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#F58220]' : 'text-teal-700'}`} />
            <span className="hidden sm:inline">Sync Data</span>
          </button>

          {/* Quick mobile icons (desktop controls live cleanly in left sidebar) */}
          {canGoBack && onGlobalBack && (
            <button
              type="button"
              onClick={onGlobalBack}
              title={backLabel}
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
