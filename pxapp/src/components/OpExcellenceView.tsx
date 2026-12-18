import React, { useEffect } from 'react';
import { User } from '../types';
import { ArrowLeft, LogOut, BarChart3 } from 'lucide-react';

interface OpExcellenceViewProps {
  currentUser: User;
  onBack: () => void;
  onLogout: () => void;
}

export const OpExcellenceView: React.FC<OpExcellenceViewProps> = ({
  currentUser,
  onBack,
  onLogout
}) => {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('sankara_auth_token') || `sankara_token_${currentUser.id}_${Date.now()}`
      : '';

  const iframeSrc = `/op-excellence/?embedded=1&px_token=${encodeURIComponent(token)}`;

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data && event.data.type === 'SANKARA_OP_EX_LOGOUT') {
        onLogout();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onLogout]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Compact Parent Workspace Switcher Strip */}
      <div className="h-11 bg-[#0B192C] text-white px-3 sm:px-6 flex items-center justify-between gap-3 border-b border-slate-800 shrink-0 z-50">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-[#0F4C5C] border border-slate-700 hover:border-teal-500 text-xs font-bold text-white transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F58220]" />
            <span>Switch Module Portal</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 truncate">
            <BarChart3 className="w-4 h-4 text-[#F58220] shrink-0" />
            <span className="font-extrabold text-white truncate">
              Sankara Operational Excellence Platform
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-[11px] text-teal-300 font-semibold truncate">
              Monthly Governance, Forecasting &amp; 6-Slide Review
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:flex items-center gap-2 px-2.5 py-0.5 rounded-lg bg-slate-800/80 border border-slate-700 text-[11px]">
            <span className="font-bold text-white">{currentUser.name}</span>
            <span className="text-[#F58220] font-bold">• {currentUser.role}</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 border border-slate-700 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Full-Height Embedded Sankara Operational Excellence Application */}
      <iframe
        src={iframeSrc}
        title="Sankara Operational Excellence Platform"
        className="w-full flex-1 border-0 bg-[#F8FAFC]"
      />
    </div>
  );
};
