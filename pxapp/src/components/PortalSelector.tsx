import React from 'react';
import { User } from '../types';
import { hasModuleAccess, isSuperAdminUserLike, isSmtpAdminEmail } from '../utils/appAccess';
import {
  Activity,
  ArrowRight,
  Layers,
  TrendingUp,
  LogOut,
  Users,
  Lock,
  Mail
} from 'lucide-react';

interface PortalSelectorProps {
  currentUser: User;
  onSelectPortal: (portal: '5s' | 'bottleneck' | 'op_excellence' | 'staff' | 'smtp') => void;
  onLogout: () => void;
  onOpenProfile: () => void;
}

export const PortalSelector: React.FC<PortalSelectorProps> = ({
  currentUser,
  onSelectPortal,
  onLogout,
  onOpenProfile
}) => {
  const isSuperAdmin = isSuperAdminUserLike(currentUser);
  const canAccessSmtp = isSmtpAdminEmail(currentUser.email);
  const canAccess5S = hasModuleAccess(currentUser, 'fives');
  const canAccessBottleneck = hasModuleAccess(currentUser, 'bottleneck');
  const canAccessOpExcellence = hasModuleAccess(currentUser, 'op_excellence');

  return (
    <div
      className="min-h-screen text-slate-900 flex flex-col justify-between selection:bg-orange-500 selection:text-white relative font-sans"
      style={{
        background:
          'radial-gradient(at 10% 10%, rgba(224, 242, 254, 0.65) 0px, transparent 55%), radial-gradient(at 90% 15%, rgba(204, 251, 241, 0.45) 0px, transparent 50%), radial-gradient(at 50% 95%, rgba(254, 243, 199, 0.35) 0px, transparent 55%), linear-gradient(155deg, #F8FAFC 0%, #F1F7FA 52%, #FAFDFB 100%)'
      }}
    >
      {/* Top Sankara Brand Accent Ribbon */}
      <div className="sankara-brand-bar h-1 w-full sticky top-0 z-30" />

      {/* Top Header Bar */}
      <header className="sticky top-1 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3 shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5 min-w-0">
            <img
              src="/sankara_eye_icon.png"
              alt="Sankara Eye Foundation, India"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
            <div className="border-l border-slate-200 pl-3.5 min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                Sankara Business Excellence Platform
              </h1>
              <p className="text-[11px] text-teal-700 font-semibold truncate">
                Sankara Eye Foundation, India &bull; Sri Kanchi Kamakoti Medical Trust
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0">
            {isSuperAdmin && (
              <button
                onClick={() => onSelectPortal('staff')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#0F4C5C] text-xs font-bold transition-all cursor-pointer shadow-2xs"
              >
                <Users className="w-3.5 h-3.5 text-[#0F4C5C]" />
                <span className="hidden sm:inline">User Management</span>
              </button>
            )}

            <button
              onClick={onOpenProfile}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-teal-300 text-xs font-semibold text-slate-800 transition-all cursor-pointer shadow-2xs group"
            >
              <div className="w-6 h-6 rounded-lg bg-[#0F4C5C] text-white font-black flex items-center justify-center text-[11px] shadow-2xs">
                {currentUser.avatarInitials || (currentUser.name || 'U').slice(0, 2).toUpperCase()}
              </div>
              <div className="text-left hidden sm:block">
                <p className="leading-none text-[12px] font-extrabold text-slate-900 group-hover:text-[#0F4C5C] transition-colors">
                  {currentUser.name}
                </p>
                <p className="text-[10px] text-[#D96B0C] font-bold">{currentUser.role}</p>
              </div>
            </button>

            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B192C] hover:bg-rose-600 text-white text-xs font-bold transition-all cursor-pointer shadow-2xs"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero & 3 Module Cards */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 flex-1 flex flex-col justify-center w-full">
        {/* Hero Title Section */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-2.5">
            Select Your <span className="text-[#F58220]">Workspace</span>
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm md:text-base leading-relaxed max-w-2xl mx-auto font-medium">
            Welcome, <span className="text-[#0F4C5C] font-extrabold">{currentUser.name}</span>. Choose one of the integrated operational governance applications below.
          </p>
        </div>

        {/* 3 Unified Module Cards (Hidden immediately if access removed by Super Admin) */}
        {!canAccess5S && !canAccessBottleneck && !canAccessOpExcellence ? (
          <div className="max-w-xl mx-auto w-full bg-white/95 rounded-3xl border border-rose-200 p-8 text-center shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">No Active Module Access</h3>
            <p className="text-xs sm:text-sm text-slate-600">
              All application module permissions for your account have been removed. Please contact a <strong className="text-slate-800">Super Administrator</strong> to restore access.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto w-full">
          {/* Module 1: 5S : Rapid Transformation Initiative */}
          {canAccess5S && (
          <button
            type="button"
            onClick={() => onSelectPortal('5s')}
            className="group text-left relative bg-white/95 backdrop-blur-sm rounded-3xl border p-6 sm:p-7 transition-all duration-300 shadow-[0_6px_24px_-6px_rgba(11,25,44,0.08)] hover:-translate-y-1 hover:shadow-[0_22px_40px_-12px_rgba(217,107,12,0.22)] cursor-pointer flex flex-col justify-between overflow-hidden border-slate-200/90 hover:border-[#F58220]"
          >
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 ${
                canAccess5S
                  ? 'bg-gradient-to-r from-[#F58220] via-amber-500 to-orange-400'
                  : 'bg-gradient-to-r from-rose-400 to-rose-600'
              }`}
            />

            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-300 ${
                    canAccess5S
                      ? 'bg-gradient-to-br from-[#F58220] to-[#D96B0C]'
                      : 'bg-gradient-to-br from-rose-500 to-rose-700'
                  }`}
                >
                  {canAccess5S ? <Layers className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Module 01
                  </span>
                  {canAccess5S ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-orange-50 text-[#D96B0C] border border-orange-200/90 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F58220] animate-pulse" />
                      5S Audits
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-rose-600" />
                      Restricted
                    </span>
                  )}
                </div>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 group-hover:text-[#D96B0C] transition-colors mb-2.5 leading-snug">
                5S : Rapid Transformation Initiative
              </h3>

              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-7 font-medium">
                Workplace organization &amp; Kaizen audit protocols across units: <span className="font-bold text-slate-800">Sort, Set in Order, Shine, Standardize, Sustain</span>.
              </p>
            </div>

            <div
              className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-extrabold text-xs sm:text-sm transition-all duration-300 ${
                canAccess5S
                  ? 'bg-orange-50/80 text-[#D96B0C] border border-orange-200/80 group-hover:bg-gradient-to-r group-hover:from-[#F58220] group-hover:to-[#D96B0C] group-hover:text-white group-hover:border-transparent'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 group-hover:bg-rose-600 group-hover:text-white'
              }`}
            >
              <span>{canAccess5S ? 'Open 5S Workspace' : 'Locked • View Access Details'}</span>
              <span className="w-7 h-7 rounded-xl bg-white/80 group-hover:bg-white/20 flex items-center justify-center transition-colors">
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </button>
          )}

          {/* Module 2: Project Patient Experience (Bottlenecks) */}
          {canAccessBottleneck && (
          <button
            type="button"
            onClick={() => onSelectPortal('bottleneck')}
            className="group text-left relative bg-white/95 backdrop-blur-sm rounded-3xl border p-6 sm:p-7 transition-all duration-300 shadow-[0_6px_24px_-6px_rgba(11,25,44,0.08)] hover:-translate-y-1 hover:shadow-[0_22px_40px_-12px_rgba(15,76,92,0.24)] cursor-pointer flex flex-col justify-between overflow-hidden border-slate-200/90 hover:border-[#0F4C5C]"
          >
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 ${
                canAccessBottleneck
                  ? 'sankara-brand-bar'
                  : 'bg-gradient-to-r from-rose-400 to-rose-600'
              }`}
            />

            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-300 ${
                    canAccessBottleneck
                      ? 'bg-gradient-to-br from-[#0F4C5C] to-[#0B192C]'
                      : 'bg-gradient-to-br from-rose-500 to-rose-700'
                  }`}
                >
                  {canAccessBottleneck ? <Activity className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Module 02
                  </span>
                  {canAccessBottleneck ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-teal-50 text-[#0F4C5C] border border-teal-200/90 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Bottlenecks
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-rose-600" />
                      Restricted
                    </span>
                  )}
                </div>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 group-hover:text-[#0F4C5C] transition-colors mb-2.5 leading-snug">
                Project Patient Experience
              </h3>

              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-7 font-medium">
                Live operational bottleneck platform tracking outpatient flow, surgical turnaround, before/after evidence photos, and directives.
              </p>
            </div>

            <div
              className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-extrabold text-xs sm:text-sm transition-all duration-300 ${
                canAccessBottleneck
                  ? 'bg-teal-50/80 text-[#0F4C5C] border border-teal-200/80 group-hover:bg-gradient-to-r group-hover:from-[#0F4C5C] group-hover:to-[#0B192C] group-hover:text-white group-hover:border-transparent'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 group-hover:bg-rose-600 group-hover:text-white'
              }`}
            >
              <span>{canAccessBottleneck ? 'Launch Patient Experience' : 'Locked • View Access Details'}</span>
              <span className="w-7 h-7 rounded-xl bg-white/80 group-hover:bg-white/20 flex items-center justify-center transition-colors">
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </button>
          )}

          {/* Module 3: Sankara Operational Excellence Platform */}
          {canAccessOpExcellence && (
          <button
            type="button"
            onClick={() => onSelectPortal('op_excellence')}
            className="group text-left relative bg-white/95 backdrop-blur-sm rounded-3xl border p-6 sm:p-7 transition-all duration-300 shadow-[0_6px_24px_-6px_rgba(11,25,44,0.08)] hover:-translate-y-1 hover:shadow-[0_22px_40px_-12px_rgba(11,25,44,0.24)] cursor-pointer flex flex-col justify-between overflow-hidden md:col-span-2 lg:col-span-1 border-slate-200/90 hover:border-[#0B192C]"
          >
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 ${
                canAccessOpExcellence
                  ? 'bg-gradient-to-r from-[#0B192C] via-[#0F4C5C] to-[#F58220]'
                  : 'bg-gradient-to-r from-rose-400 to-rose-600'
              }`}
            />

            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-300 ${
                    canAccessOpExcellence
                      ? 'bg-gradient-to-br from-[#0B192C] to-[#0F4C5C]'
                      : 'bg-gradient-to-br from-rose-500 to-rose-700'
                  }`}
                >
                  {canAccessOpExcellence ? <TrendingUp className="w-6 h-6 text-[#F58220]" /> : <Lock className="w-6 h-6" />}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Module 03
                  </span>
                  {canAccessOpExcellence ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-slate-100 text-[#0B192C] border border-slate-300/90 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0F4C5C] animate-pulse" />
                      KPI &amp; Review
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-rose-600" />
                      Restricted
                    </span>
                  )}
                </div>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 group-hover:text-[#0B192C] transition-colors mb-2.5 leading-snug">
                Sankara Operational Excellence
              </h3>

              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-7 font-medium">
                Executive monthly performance governance, 5-year KPI trend &amp; forecast analytics, 6-slide review decks, and coordinated task tracking.
              </p>
            </div>

            <div
              className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between font-extrabold text-xs sm:text-sm transition-all duration-300 ${
                canAccessOpExcellence
                  ? 'bg-slate-100/90 text-[#0B192C] border border-slate-200/90 group-hover:bg-gradient-to-r group-hover:from-[#0B192C] group-hover:to-[#0F4C5C] group-hover:text-white group-hover:border-transparent'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 group-hover:bg-rose-600 group-hover:text-white'
              }`}
            >
              <span>{canAccessOpExcellence ? 'Launch Operational Excellence' : 'Locked • View Access Details'}</span>
              <span className="w-7 h-7 rounded-xl bg-white/90 group-hover:bg-white/20 flex items-center justify-center transition-colors">
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </button>
          )}
        </div>
        )}

        {/* Super Admin Exclusive: Hospital Staff Directory & User Access Control */}
        {isSuperAdmin && (
          <div
            onClick={() => onSelectPortal('staff')}
            className="mt-6 sm:mt-8 max-w-6xl mx-auto w-full group relative bg-white hover:bg-slate-50/80 border border-slate-200 hover:border-[#0F4C5C] rounded-2xl p-5 sm:p-6 transition-all duration-300 shadow-sm hover:shadow-lg cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden"
          >
            <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-gradient-to-b from-[#0B192C] to-[#0F4C5C]" />

            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-[#0B192C] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Users className="w-5 h-5 text-[#F58220]" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-[#0F4C5C] transition-colors">
                    Unified User &amp; Access Management
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-teal-50 text-[#0F4C5C] border border-teal-200">
                    Super Admin
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  Merged user governance across 5S, Patient Experience, and Operational Excellence &mdash; roles, multi-unit scopes, screen permissions, and passwords.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[#0F4C5C] font-extrabold text-xs sm:text-sm shrink-0 self-end sm:self-auto group-hover:translate-x-1 transition-transform">
              <span>Open User Management</span>
              <ArrowRight className="w-4 h-4 text-[#F58220]" />
            </div>
          </div>
        )}

        {/* Strictly Restricted: Separate SMTP Integration Tab Below User Management (Saravanan D & Prabhanjan Only) */}
        {canAccessSmtp && (
          <div
            onClick={() => onSelectPortal('smtp')}
            className="mt-4 max-w-6xl mx-auto w-full group relative bg-white hover:bg-orange-50/40 border border-slate-200 hover:border-[#F58220] rounded-2xl p-5 sm:p-6 transition-all duration-300 shadow-sm hover:shadow-lg cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden"
          >
            <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-gradient-to-b from-[#F58220] to-[#D96B0C]" />

            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F58220] to-[#D96B0C] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-[#D96B0C] transition-colors">
                    SMTP Integration
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-orange-50 text-[#D96B0C] border border-orange-200">
                    CTO &amp; Prabhanjan Only • 6-Digit OTP
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  Enable or disable outbound SMTP across all modules, manage Zoho credentials &amp; CC lists &mdash; verified by a 6-digit email OTP every session.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[#D96B0C] font-extrabold text-xs sm:text-sm shrink-0 self-end sm:self-auto group-hover:translate-x-1 transition-transform">
              <span>Open SMTP Integration</span>
              <ArrowRight className="w-4 h-4 text-[#0F4C5C]" />
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-20 bg-white/85 backdrop-blur-md border-t border-slate-200/80 py-3 px-4 sm:px-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src="/sankara_eye_icon.png" alt="Sankara" className="w-4 h-4 object-contain" />
            <span className="font-bold text-slate-800">Sankara Eye Foundation, India</span>
            <span>&bull;</span>
            <span>Sri Kanchi Kamakoti Medical Trust</span>
          </div>
          <span className="font-medium text-slate-600">Sankara Business Excellence Platform &copy; 2026</span>
        </div>
      </footer>
    </div>
  );
};
