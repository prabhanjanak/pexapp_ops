import React, { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  ShieldAlert,
  Server,
  Mail,
  Zap,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Send,
  Clock,
  Sparkles,
  Power,
  KeyRound
} from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';
import { isSmtpAdminEmail } from '../utils/appAccess';

interface CredentialManagerProps {
  currentUser: User;
}

export const CredentialManager: React.FC<CredentialManagerProps> = ({ currentUser }) => {
  const userEmailClean = (currentUser.email || '').trim().toLowerCase();
  const isAuthorizedAdmin = isSmtpAdminEmail(userEmailClean);

  // Per-login 6-Digit Email OTP State (never persisted across opens — requires fresh OTP every time)
  const [challengeToken, setChallengeToken] = useState<string>('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSentMsg, setOtpSentMsg] = useState<string | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [smtpToken, setSmtpToken] = useState<string>('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // SMTP Credentials & Master Enable/Disable State
  const [smtpEnabled, setSmtpEnabled] = useState(true);
  const [smtpHost, setSmtpHost] = useState('smtp.zoho.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState('is.support@sankaraeye.com');
  const [smtpPass, setSmtpPass] = useState('3fKebcsUWLWr');
  const [smtpFrom, setSmtpFrom] = useState('"Sankara Operations Desk" <is.support@sankaraeye.com>');
  const [showSmtpPass, setShowSmtpPass] = useState(false);

  // Module Notification Routing & Editable CC State
  const [bottleneckEnabled, setBottleneckEnabled] = useState(true);
  const [bottleneckCc, setBottleneckCc] = useState('arsh.mishra@sankaraeye.com, prabhanjan@sankaraeye.com');
  const [fivesCc, setFivesCc] = useState('');
  const [opExEnabled, setOpExEnabled] = useState(true);
  const [opExCc, setOpExCc] = useState('');

  // System Environment Specs
  const [systemSpecs, setSystemSpecs] = useState<any>(null);

  // Testing & Saving State
  const [testEmail, setTestEmail] = useState(currentUser.email || 'is.support@sankaraeye.com');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; messageId?: string } | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);

  // Clear legacy session passcode tokens so OTP is strictly enforced every time this view opens
  useEffect(() => {
    try {
      sessionStorage.removeItem('sankara_admin_cred_token');
      sessionStorage.removeItem('sankara_admin_cred_pass');
    } catch (_) {}
    return () => {
      setSmtpToken('');
      setIsUnlocked(false);
      setChallengeToken('');
      setOtpInput('');
    };
  }, []);

  const hydrateFromResponse = (data: { smtp?: any; notifications?: any; system?: any }) => {
    if (data.smtp) {
      setSmtpEnabled(data.smtp.enabled !== false);
      setSmtpHost(data.smtp.host || 'smtp.zoho.com');
      setSmtpPort(String(data.smtp.port || '465'));
      setSmtpSecure(data.smtp.secure !== false);
      setSmtpUser(data.smtp.user || 'is.support@sankaraeye.com');
      setSmtpPass(data.smtp.pass || '3fKebcsUWLWr');
      setSmtpFrom(data.smtp.from || '"Sankara Operations Desk" <is.support@sankaraeye.com>');
    }
    if (data.notifications) {
      setBottleneckEnabled(data.notifications.bottleneckEnabled !== false);
      setBottleneckCc(data.notifications.bottleneckCc ?? 'arsh.mishra@sankaraeye.com, prabhanjan@sankaraeye.com');
      setFivesCc(data.notifications.fivesCc ?? '');
      setOpExEnabled(data.notifications.opExEnabled !== false);
      setOpExCc(data.notifications.opExCc ?? '');
    }
    if (data.system) {
      setSystemSpecs(data.system);
    }
  };

  const handleSendOtp = async () => {
    if (!isAuthorizedAdmin) return;
    setIsSendingOtp(true);
    setUnlockError(null);
    setOtpSentMsg(null);
    try {
      const res = await api.sendSmtpOtp(userEmailClean);
      setChallengeToken(res.challengeToken);
      setOtpSentMsg(res.message || `6-digit OTP emailed via Zoho SMTP to ${userEmailClean}. Valid for ${res.expiresInMin} minutes.`);
    } catch (err: any) {
      setUnlockError(err?.message || 'Unable to dispatch 6-digit OTP email. Please try again.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setUnlockError('Please enter the valid 6-digit OTP sent to your email.');
      return;
    }
    if (!challengeToken) {
      setUnlockError('Please request a 6-digit OTP first.');
      return;
    }

    setIsVerifyingOtp(true);
    setUnlockError(null);
    try {
      const res = await api.verifySmtpOtp(userEmailClean, cleanOtp, challengeToken);
      if (res.success && res.smtpToken) {
        setSmtpToken(res.smtpToken);
        setIsUnlocked(true);
        setOtpInput('');
        setChallengeToken('');
        setOtpSentMsg(null);
        hydrateFromResponse(res);
      }
    } catch (err: any) {
      setUnlockError(err?.message || 'Incorrect or expired 6-digit OTP.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleLockSession = () => {
    setIsUnlocked(false);
    setSmtpToken('');
    setChallengeToken('');
    setOtpInput('');
    setOtpSentMsg(null);
    setTestResult(null);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);
  };

  const handleTestSmtp = async () => {
    if (!smtpEnabled) {
      setTestResult({
        success: false,
        message: '✗ SMTP is currently disabled. Turn ON the "Enable SMTP" toggle first.'
      });
      return;
    }
    if (!testEmail.trim() || !testEmail.includes('@')) {
      alert('Please enter a valid recipient email address for the test ping');
      return;
    }

    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await api.testAdminSmtp(smtpToken, testEmail.trim(), {
        enabled: smtpEnabled,
        host: smtpHost.trim(),
        port: parseInt(smtpPort, 10) || 465,
        secure: smtpSecure,
        user: smtpUser.trim(),
        pass: smtpPass.trim(),
        from: smtpFrom.trim()
      });
      setTestResult({
        success: true,
        message: `✓ SMTP Verification Email sent cleanly to ${res.recipient}!`,
        messageId: res.messageId
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `✗ SMTP Failed: ${err.message || 'Check host, port, and app password'}`
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleInjectCredentials = async () => {
    if (!smtpHost.trim() || !smtpUser.trim() || !smtpPass.trim()) {
      setSaveErrorMsg('SMTP host, username, and password are required.');
      return;
    }

    setIsSaving(true);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);
    try {
      const res = await api.saveCredentials(
        smtpToken,
        {
          enabled: smtpEnabled,
          host: smtpHost.trim(),
          port: parseInt(smtpPort, 10) || 465,
          secure: smtpSecure,
          user: smtpUser.trim(),
          pass: smtpPass.trim(),
          from: smtpFrom.trim() || `"Sankara Operations Desk" <${smtpUser.trim()}>`
        },
        currentUser.email || 'prabhanjan@sankaraeye.com',
        {
          bottleneckEnabled,
          bottleneckCc: bottleneckCc.trim(),
          fivesCc: fivesCc.trim(),
          opExEnabled,
          opExCc: opExCc.trim()
        }
      );

      setSaveSuccessMsg(res.message);
      setTimeout(() => setSaveSuccessMsg(null), 8000);
    } catch (err: any) {
      setSaveErrorMsg(err.message || 'Failed to save SMTP configuration');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isAuthorizedAdmin) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-8 sm:p-10 shadow-sm max-w-2xl mx-auto my-8">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Access Denied &bull; SMTP Integration</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            SMTP Integration &amp; Mail Gateway controls are strictly restricted to <strong className="text-slate-900">Saravanan D (saravanan@sankaraeye.com)</strong> and <strong className="text-slate-900">Prabhanjan (prabhanjan@sankaraeye.com)</strong>.
          </p>
        </div>
      </div>
    );
  }

  // If Locked: Require fresh 6-digit SMTP Email OTP every time
  if (!isUnlocked) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm max-w-xl mx-auto my-6">
        <div className="text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0B192C] to-[#0F4C5C] text-white flex items-center justify-center mx-auto shadow-lg relative">
            <Mail className="w-7 h-7 text-[#F58220]" />
            <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-orange-600 text-white flex items-center justify-center border-2 border-white shadow-xs">
              <Lock className="w-3 h-3" />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-50 text-[#D96B0C] border border-orange-200">
              Restricted Access &bull; OTP Verified Every Login
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              SMTP Integration Verification
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              A fresh 6-digit one-time passcode is emailed to your authorized account every time SMTP Integration is opened.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Authorized Recipient
              </p>
              <p className="text-xs sm:text-sm font-mono font-bold text-slate-900 truncate">
                {userEmailClean}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase shrink-0">
              Allowlisted
            </span>
          </div>

          {unlockError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 text-left">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{unlockError}</span>
            </div>
          )}

          {otpSentMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2.5 text-left">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{otpSentMsg}</span>
            </div>
          )}

          {!challengeToken ? (
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={isSendingOtp}
              className="w-full py-3.5 bg-gradient-to-r from-[#0B192C] to-[#0F4C5C] hover:from-[#0F4C5C] hover:to-[#0B192C] text-white text-xs sm:text-sm font-black rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSendingOtp ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#F58220]" />
                  <span>Sending 6-Digit OTP via SMTP...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-[#F58220]" />
                  <span>Send 6-Digit OTP to My Email</span>
                </>
              )}
            </button>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP from inbox"
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-center text-base font-mono font-black tracking-[0.4em] text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-xs placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  autoFocus
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={isVerifyingOtp || otpInput.length !== 6}
                  className="flex-1 py-3 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-black rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingOtp ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying OTP...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify &amp; Open SMTP Integration</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-2xl transition cursor-pointer disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}

          <div className="pt-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Authorized Solely for Saravanan D &amp; Prabhanjan &bull; Zero Passwordless Bypass</span>
          </div>
        </div>
      </div>
    );
  }

  // If Unlocked via 6-digit OTP: Render Master SMTP Integration Panel with Enable/Disable Toggle
  return (
    <div className="space-y-6">
      {/* Top Unlocked Status & Lock Action */}
      <div className="bg-gradient-to-r from-[#0B192C] via-[#0F223D] to-[#0F4C5C] text-white rounded-3xl p-5 sm:p-6 shadow-md border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                SMTP Integration &amp; Mail Gateway
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                OTP Verified ({userEmailClean})
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Central outbound Zoho SMTP gateway &amp; per-module routing controls
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLockSession}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Lock className="w-3.5 h-3.5 text-amber-400" />
          <span>Lock Session</span>
        </button>
      </div>

      {/* Master Global SMTP Enable / Disable Switch */}
      <div className={`rounded-3xl border p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors ${
        smtpEnabled
          ? 'bg-emerald-50/70 border-emerald-200'
          : 'bg-rose-50/80 border-rose-200'
      }`}>
        <div className="flex items-start gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
            smtpEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}>
            <Power className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                Global SMTP Service Status
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                smtpEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
              }`}>
                {smtpEnabled ? 'ENABLED' : 'DISABLED'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {smtpEnabled
                ? 'Outbound SMTP emails are active across 5S Audits, Bottleneck Updates, and Operational Excellence. Click "Save & Apply" after toggling.'
                : 'Outbound module emails are paused across all 3 modules. (Admin 6-digit login OTP remains active so you cannot be locked out.)'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={smtpEnabled}
          onClick={() => setSmtpEnabled((prev) => !prev)}
          className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer shadow-inner ${
            smtpEnabled ? 'bg-emerald-600' : 'bg-slate-400'
          }`}
          title={smtpEnabled ? 'Click to disable SMTP' : 'Click to enable SMTP'}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
              smtpEnabled ? 'translate-x-8' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Success Banner */}
      {saveSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
          <button onClick={() => setSaveSuccessMsg(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Error Banner */}
      {saveErrorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{saveErrorMsg}</span>
          </div>
          <button onClick={() => setSaveErrorMsg(null)} className="text-rose-700 hover:text-rose-950 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: SMTP Server Configuration */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Outgoing SMTP Mail Server Configuration
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Used for automated 5S audit reports, bottleneck alerts, and OpEx communications
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full">
                Zoho Mail / Custom SMTP
              </span>
            </div>

            <div className="space-y-4">
              {/* Host & Port */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    SMTP Server Host
                  </label>
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.zoho.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                    Port
                  </label>
                  <input
                    type="text"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="465"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Encryption Toggle */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Connection Security &amp; Encryption
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSmtpSecure(true);
                      if (smtpPort === '587') setSmtpPort('465');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      smtpSecure
                        ? 'bg-orange-50 border-orange-300 text-orange-900 shadow-2xs font-black'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${smtpSecure ? 'bg-orange-600' : 'bg-slate-300'}`} />
                    <span>SSL Encrypted (Port 465)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSmtpSecure(false);
                      if (smtpPort === '465') setSmtpPort('587');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      !smtpSecure
                        ? 'bg-orange-50 border-orange-300 text-orange-900 shadow-2xs font-black'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${!smtpSecure ? 'bg-orange-600' : 'bg-slate-300'}`} />
                    <span>TLS / STARTTLS (Port 587)</span>
                  </button>
                </div>
              </div>

              {/* User Account / Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                  SMTP Username / Authorized Email ID
                </label>
                <input
                  type="email"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="is.support@sankaraeye.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              {/* Application Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Application Password / Token
                  </label>
                  <span className="text-[11px] text-slate-400">Zoho App-Specific Password</span>
                </div>
                <div className="relative">
                  <input
                    type={showSmtpPass ? 'text' : 'password'}
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder="Enter Application Password..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3.5 pr-10 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSmtpPass(!showSmtpPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title={showSmtpPass ? 'Hide password' : 'Show password'}
                  >
                    {showSmtpPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Sender Display Header */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                  Default Sender Display Header
                </label>
                <input
                  type="text"
                  value={smtpFrom}
                  onChange={(e) => setSmtpFrom(e.target.value)}
                  placeholder='"Sankara Operations Desk" <is.support@sankaraeye.com>'
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>
            </div>

            {/* Editable CC & Automated Notification Settings across All 3 Modules */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Module Mail Routing &amp; Editable CC Recipients
                </h4>
                <p className="text-[11px] text-slate-500">
                  Applies live to Module 1 (5S), Module 2 (Bottleneck Tracker), and Module 3 (Op. Excellence)
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800">
                      Module 2 (Bottlenecks) — Default CC on Unit Head Updates
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bottleneckEnabled}
                        onChange={(e) => setBottleneckEnabled(e.target.checked)}
                        className="w-4 h-4 rounded accent-orange-600"
                      />
                      <span>Auto-Mail Enabled</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={bottleneckCc}
                    onChange={(e) => setBottleneckCc(e.target.value)}
                    placeholder="arsh.mishra@sankaraeye.com, prabhanjan@sankaraeye.com"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                  <label className="block text-xs font-bold text-slate-800">
                    Module 1 (5S Audits) — Additional Default CC (Optional)
                  </label>
                  <input
                    type="text"
                    value={fivesCc}
                    onChange={(e) => setFivesCc(e.target.value)}
                    placeholder="Optional comma-separated CC emails for all 5S audit reports"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800">
                      Module 3 (Operational Excellence) — Default CC Recipients (Optional)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opExEnabled}
                        onChange={(e) => setOpExEnabled(e.target.checked)}
                        className="w-4 h-4 rounded accent-orange-600"
                      />
                      <span>Auto-Mail Enabled</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={opExCc}
                    onChange={(e) => setOpExCc(e.target.value)}
                    placeholder="Optional comma-separated CC emails for directives, broadcasts & data flags"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>
              </div>
            </div>

            {/* Save & Apply Button */}
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-[11px] text-slate-500">
                Updates runtime SMTP state, PostgreSQL credentials, and notification routing.
              </div>
              <button
                type="button"
                onClick={handleInjectCredentials}
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 hover:from-orange-700 hover:to-amber-700 text-white text-xs font-black rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving &amp; Applying...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>Save &amp; Apply SMTP Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Live SMTP Testing & Server Specs */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Live SMTP Health Test
                </h3>
                <p className="text-[11px] text-slate-500">
                  Send a real-time verification ping to verify credentials
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Recipient Test Email
                </label>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="prabhanjan@sankaraeye.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <button
                type="button"
                onClick={handleTestSmtp}
                disabled={isTesting}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isTesting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-orange-400" />
                    <span>Verifying with Mail Server...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                    <span>Test SMTP Connection</span>
                  </>
                )}
              </button>

              {testResult && (
                <div className={`p-3 rounded-xl border text-xs font-semibold space-y-1 ${
                  testResult.success ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  <div>{testResult.message}</div>
                  {testResult.messageId && (
                    <div className="text-[10px] font-mono opacity-80">
                      Message ID: {testResult.messageId}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-50 rounded-3xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200/80">
              <Server className="w-4 h-4 text-slate-600" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Production Server Environment
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Node Environment:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {systemSpecs?.nodeEnv || 'production'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">PostgreSQL Host:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {systemSpecs?.pgHost || 'localhost'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Database Name:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {systemSpecs?.pgDatabase || 'sankara_px'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Database Port:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {systemSpecs?.pgPort || '5432'}
                </span>
              </div>
              {systemSpecs?.uptime !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Server Uptime:</span>
                  <span className="font-bold text-emerald-700 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {Math.round(systemSpecs.uptime / 60)} mins
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
