import React from 'react';
import { ShieldAlert, ArrowRight, ArrowLeft, LogOut, Lock } from 'lucide-react';
import { User } from '../types';

interface ApplicationLockedScreenProps {
  attemptedApp: '5s' | 'bottleneck' | 'op_excellence';
  allowedApp: '5s' | 'bottleneck' | 'op_excellence';
  currentUser: User;
  onNavigateToAllowed: () => void;
  onBackToPortal: () => void;
  onLogout: () => void;
}

export const ApplicationLockedScreen: React.FC<ApplicationLockedScreenProps> = ({
  attemptedApp,
  allowedApp,
  currentUser,
  onNavigateToAllowed,
  onBackToPortal,
  onLogout
}) => {
  const getAppTitle = (app: '5s' | 'bottleneck' | 'op_excellence') => {
    if (app === '5s') return 'Sankara 5S Audit & NC Portal';
    if (app === 'op_excellence') return 'Sankara Operational Excellence Portal';
    return 'Bottleneck & Patient Experience Portal';
  };

  const attemptedAppName = getAppTitle(attemptedApp);
  const allowedAppName = getAppTitle(allowedApp);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Unified Sankara Top Accent Bar & Header */}
      <div>
        <div className="sankara-brand-bar" />
        <header className="w-full px-4 sm:px-8 py-3.5 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <img
              src="/sankara_eye_icon.png"
              alt="Sankara Eye Foundation"
              className="h-9 w-9 object-contain rounded-lg bg-[#0B192C]/5 p-1"
            />
            <div>
              <span className="font-black text-slate-900 text-sm tracking-tight block leading-none">
                Sankara Eye Foundation
              </span>
              <span className="text-[10px] font-bold text-[#0F4C5C] uppercase tracking-wider mt-0.5 block">
                Access Control &bull; Module Security
              </span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </header>
      </div>

      {/* Main Centered Card */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden">
          <div className="bg-gradient-to-br from-[#0B192C] via-[#0F4C5C] to-[#0B192C] px-7 py-6 text-white relative">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6 text-[#F58220]" />
              </div>
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-300/30 text-rose-100 text-[10px] font-black uppercase tracking-wider mb-1">
                  Restricted Module
                </span>
                <h1 className="text-xl font-black tracking-tight text-white">
                  Access Restricted
                </h1>
              </div>
            </div>
          </div>

          <div className="p-7 space-y-5">
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#EA580C] shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                Signed in as <strong className="text-slate-900">{currentUser.name}</strong> ({currentUser.role}).
                Your account does not have permission to open <strong className="text-slate-900">{attemptedAppName}</strong>.
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                onClick={onNavigateToAllowed}
                className="w-full px-5 py-3.5 rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#0B192C] hover:brightness-110 text-white text-sm font-black shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                Open {allowedAppName}
                <ArrowRight className="w-4 h-4 text-[#F58220]" />
              </button>

              <button
                onClick={onBackToPortal}
                className="w-full px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Module Portal
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-4 text-center text-[11px] font-semibold text-slate-400">
        Sankara Eye Foundation &bull; National Operations Command &bull; Role-Based Security
      </footer>
    </div>
  );
};
