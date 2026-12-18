import React, { useState, useRef, useEffect } from 'react';
import { api } from '../services/api';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Info,
  Lock,
  LogIn,
  X,
  LifeBuoy,
  Loader2,
  MapPin
} from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: (user: any) => void;
}

const PRESENCE_STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Andhra Pradesh',
  'Telangana',
  'Gujarat',
  'Maharashtra',
  'Madhya Pradesh',
  'Rajasthan',
  'Uttar Pradesh',
  'Punjab'
];

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertType, setAlertType] = useState<'error' | 'warn'>('error');
  const [loading, setLoading] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [revealedHelp, setRevealedHelp] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isLoginOpen) {
      const timer = setTimeout(() => {
        emailInputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isLoginOpen]);

  const triggerShake = () => {
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
    });
    setTimeout(() => setIsShaking(false), 350);
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isLoginOpen) return;
    const target = e.target as HTMLElement;
    if (
      target.closest('#landing-login-popover') ||
      target.closest('#landing-login-toggle-btn') ||
      target.closest('[data-open-login]')
    ) {
      return;
    }
    setIsLoginOpen(false);
  };

  const handleTogglePopover = (forceOpen?: boolean) => {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !isLoginOpen;
    setIsLoginOpen(next);
    if (next) {
      setError(null);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setAlertType('warn');
      setError('Please enter your Username and Password.');
      triggerShake();
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const session = await api.login(cleanId, password);
      setIsLoginOpen(false);
      onLoginSuccess(session.user);
    } catch (err: any) {
      const msg = err?.message || 'Account not recognized. Please verify your credentials or contact Super Admin.';
      setAlertType(msg.toLowerCase().includes('password') ? 'error' : 'error');
      setError(msg);
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const targetMailLabel = identifier.trim() || 'Unidentified User';
  const mailHref = `mailto:is.support@sankaraeye.com?cc=saurabhrai@sankaraeye.com&subject=${encodeURIComponent(
    `Login / Password Assistance - ${targetMailLabel}`
  )}&body=${encodeURIComponent(
    `Dear Super Admin,\n\nPlease assist with login / password access for: ${targetMailLabel}.\n\nRegards`
  )}`;

  return (
    <div
      id="login-view"
      onClick={handleBackdropClick}
      className="min-h-screen w-full flex flex-col justify-between relative overflow-x-hidden font-sans text-slate-800 antialiased selection:bg-orange-500 selection:text-white"
      style={{
        background:
          'radial-gradient(at 10% 10%, rgba(224, 242, 254, 0.72) 0px, transparent 55%), radial-gradient(at 90% 15%, rgba(204, 251, 241, 0.55) 0px, transparent 50%), radial-gradient(at 50% 95%, rgba(254, 243, 199, 0.42) 0px, transparent 55%), linear-gradient(155deg, #F8FAFC 0%, #F1F7FA 52%, #FAFDFB 100%)'
      }}
    >
      {/* Highlighted Left Background Shade: Girl's Eyes Reflecting Sankara Eye Hospitals */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-y-0 left-0 w-full lg:w-[60%] overflow-hidden z-0"
      >
        <img
          src="/sankara_hope_eyes.jpg"
          alt=""
          className="w-full h-full object-cover object-center opacity-[0.34] brightness-[1.04] contrast-[1.05]"
          style={{
            WebkitMaskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0) 100%)',
            maskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0) 100%)'
          }}
        />
      </div>

      {/* Soft Right Background Shade: Smiling Patient After Restorative Eye Care */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute inset-y-0 right-0 w-[48%] lg:w-[44%] overflow-hidden z-0"
      >
        <img
          src="/sankara_hope_smile.jpg"
          alt=""
          className="w-full h-full object-cover object-top opacity-[0.20]"
          style={{
            WebkitMaskImage:
              'linear-gradient(270deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.52) 52%, rgba(0,0,0,0) 100%)',
            maskImage:
              'linear-gradient(270deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.52) 52%, rgba(0,0,0,0) 100%)'
          }}
        />
      </div>

      {/* Sticky Top Landing Header with Eye Symbol, Full App Name & Top-Right Login Trigger */}
      <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-md border-b border-slate-200/70 px-5 sm:px-10 py-3 flex items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            id="logo-login-header"
            src="/sankara_eye_icon.png"
            alt="Sankara Business Excellence Platform"
            className="h-9 sm:h-10 w-auto object-contain shrink-0"
          />
          <div className="border-l border-slate-200/80 pl-3.5 min-w-0">
            <div className="text-xs sm:text-sm lg:text-base font-extrabold text-slate-800 tracking-tight leading-snug">
              Sankara Business Excellence Platform
            </div>
            <div className="text-[10.5px] font-medium text-teal-700 truncate">
              Sankara Eye Foundation, India
            </div>
          </div>
        </div>

        {/* Pinned Login Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            id="landing-login-toggle-btn"
            type="button"
            onClick={() => handleTogglePopover()}
            className={`border border-teal-700/70 bg-white/95 hover:bg-teal-50 text-[#0F4C5C] font-bold text-xs sm:text-sm px-5 py-2 rounded-xl shadow-2xs transition flex items-center gap-2 cursor-pointer ${
              isLoginOpen ? 'bg-teal-50 ring-2 ring-[#0F4C5C]/25' : ''
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Login</span>
          </button>
        </div>
      </header>

      {/* PINNED NON-SCROLLING LOGIN WINDOW POPOVER (Stays fixed in viewport) */}
      <div
        id="landing-login-popover"
        className={`fixed top-[70px] right-4 left-4 sm:left-auto sm:right-10 z-50 sm:w-[400px] max-h-[calc(100dvh-84px)] overflow-y-auto bg-white rounded-2xl shadow-[0_24px_60px_rgba(11,25,44,0.16)] border border-slate-200 transition-all duration-200 ${
          isLoginOpen
            ? 'opacity-100 visible pointer-events-auto translate-y-0 scale-100'
            : 'opacity-0 invisible pointer-events-none -translate-y-2.5 scale-[0.97]'
        } ${isShaking ? 'animate-[shakeCard_0.32s_ease]' : ''}`}
      >
        {/* Sankara Brand Color Top Accent Bar */}
        <div
          id="login-brand-bar"
          className={`h-1.5 w-full ${loading ? 'animate-pulse' : ''}`}
          style={{
            background: 'linear-gradient(90deg, #F58220 0%, #0F4C5C 52%, #0B192C 100%)',
            backgroundSize: '200% 100%'
          }}
        />

        <div className="p-5">
          {/* Sankara Eye Symbol + Full Untruncated Application Name inside Popover */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3 min-w-0">
              <img
                id="logo-login-card"
                src="/sankara_eye_icon.png"
                alt="Sankara Eye Symbol"
                className="h-8 w-auto object-contain shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-xs font-extrabold text-slate-800 leading-snug">
                  Sankara Business Excellence Platform
                </h2>
                <p className="text-[10.5px] text-teal-700 font-semibold mt-0.5">
                  Sankara Eye Foundation, India
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleTogglePopover(false)}
              title="Close Login Window"
              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs transition shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-3.5 mb-3">
            <h3 className="text-lg font-extrabold text-slate-800">Log In</h3>
            <span className="text-[10.5px] font-semibold text-teal-700">Authorized Access</span>
          </div>

          {/* Clean Authenticated Credentials Form */}
          <form onSubmit={handleFormSubmit} className="space-y-3.5" autoComplete="off">
            <div>
              <label className="block text-[11px] font-bold text-[#0F4C5C] mb-1">
                Username *
              </label>
              <input
                ref={emailInputRef}
                type="text"
                id="login-identifier-input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Enter your workspace email"
                className="w-full bg-slate-50 focus:bg-white border-0 border-b-2 border-slate-300 focus:border-[#F58220] text-slate-900 placeholder:text-slate-400 text-xs font-semibold px-2.5 py-2 rounded-t-lg transition-colors duration-200 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0F4C5C] mb-1">
                Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="login-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Enter the password"
                  className="w-full bg-slate-50 focus:bg-white border-0 border-b-2 border-slate-300 focus:border-[#F58220] text-slate-900 placeholder:text-slate-400 text-xs font-semibold px-2.5 py-2 pr-8 rounded-t-lg transition-colors duration-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  title={showPassword ? 'Hide password' : 'View password'}
                  className="absolute right-2 top-2 text-slate-400 hover:text-[#0F4C5C] focus:outline-none transition cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                id="login-alert"
                className={`p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 ${
                  alertType === 'warn'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {alertType === 'warn' ? (
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                ) : error.toLowerCase().includes('password') ? (
                  <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                )}
                <span>{error}</span>
              </div>
            )}

            <button
              id="login-submit-btn"
              type="submit"
              disabled={loading}
              className={`w-full bg-[#0F4C5C] hover:bg-[#0B192C] text-white font-bold text-xs py-2.5 rounded-xl shadow-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                loading ? 'opacity-90 pointer-events-none' : ''
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Log In</span>
              )}
            </button>

            {/* Forgot Password Link Directly Below Login Button */}
            <div className="pt-1 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const next = !showForgotHelp;
                  setShowForgotHelp(next);
                  if (next) setRevealedHelp(true);
                }}
                className="text-[11px] font-semibold text-[#D96B0C] hover:text-[#0F4C5C] hover:underline transition cursor-pointer"
              >
                Forgot password?
              </button>
              <span className="text-[10px] text-slate-400 font-medium">Super Admin assistance</span>
            </div>

            {/* Super Admin Assistance Panel */}
            {showForgotHelp && (
              <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-3 text-[11px] text-slate-700 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-[#0F4C5C] flex items-center gap-1.5">
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>Password &amp; Login Assistance</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForgotHelp(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-slate-600">
                    Contact Super Admin to reset your password:
                  </span>
                  <button
                    type="button"
                    onClick={() => setRevealedHelp(true)}
                    className="text-[10.5px] font-bold text-[#0F4C5C] hover:text-[#D96B0C] hover:underline transition shrink-0 cursor-pointer"
                  >
                    Reveal Contact
                  </button>
                </div>

                {revealedHelp && (
                  <>
                    <div className="rounded-lg bg-white border border-teal-200 p-2 text-[10.5px] text-slate-700 space-y-1">
                      <div>
                        <span className="font-bold text-slate-500">To:</span>{' '}
                        <a
                          href={mailHref}
                          className="font-extrabold text-[#0F4C5C] hover:underline"
                        >
                          is.support@sankaraeye.com
                        </a>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500">CC:</span>{' '}
                        <span className="font-semibold text-slate-700">saurabhrai@sankaraeye.com</span>
                      </div>
                    </div>
                    <div className="text-[10.5px] font-bold text-teal-800 leading-snug">
                      Click the email address above to contact Super Admin for password reset.
                    </div>
                  </>
                )}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Main Crisp Executive Landing Content Over Shaded Photography */}
      <main className="relative z-10 flex-1 w-full px-4 sm:px-8 lg:px-12 py-8 sm:py-10 flex items-center justify-center">
        <div className="w-full max-w-6xl bg-white/75 backdrop-blur-sm rounded-3xl p-6 sm:p-8 lg:p-10 border border-white/90 shadow-[0_12px_40px_rgba(15,23,42,0.06)] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <div>
              <h1 className="text-2xl sm:text-4xl lg:text-[2.45rem] font-extrabold text-slate-900 tracking-tight leading-[1.15] mb-4">
                Operational excellence across <span className="text-[#F58220]">Sankara.</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium">
                The <strong className="text-slate-900 font-bold">Sankara Business Excellence Platform</strong> unifies Sankara Eye Hospitals&apos; nationwide network &mdash; connecting executive leadership, unit heads, and the Office of the President across{' '}
                <strong className="text-slate-900 font-bold">10 states</strong> with 5S Rapid Transformation, Project Patient Experience, Monthly KPI Governance, 5-Year Trend Analytics, and Coordinated Task Tracking.
              </p>
            </div>

            {/* Clean 10 States Footprint Strip (No District Names) */}
            <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESENCE_STATES.map((stateName) => (
                  <span
                    key={stateName}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 border border-slate-200/80 text-[11px] font-semibold text-slate-700 shadow-2xs"
                  >
                    <MapPin className="w-2.5 h-2.5 text-[#F58220] shrink-0" />
                    <span>{stateName}</span>
                  </span>
                ))}
              </div>

              <button
                type="button"
                data-open-login="true"
                onClick={() => handleTogglePopover(true)}
                className="inline-flex items-center gap-2 bg-[#0F4C5C] hover:bg-[#0B192C] text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In to Workspace</span>
              </button>
            </div>
          </div>

          {/* Right Animated Sankara Eye Hospitals India Map */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="w-full rounded-2xl bg-white border border-slate-200/80 shadow-md overflow-hidden p-2">
              <img
                src="/sankara-map.webp"
                alt="Sankara Eye Hospitals Network Map Across India"
                className="w-full h-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Executive Footer Strip */}
      <footer className="relative z-10 w-full px-6 sm:px-10 py-3.5 border-t border-slate-200/70 bg-white/80 backdrop-blur-xs text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-3">
        <span className="font-semibold text-slate-700">
          &copy; Sankara Eye Foundation, India &bull; Sri Kanchi Kamakoti Medical Trust
        </span>
      </footer>
    </div>
  );
};
