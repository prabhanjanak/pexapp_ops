import React, { useState } from 'react';
import { Bottleneck, HospitalUnit, User } from '../types';
import { api } from '../services/api';
import { X, Mail, Send, CheckCircle2, AlertTriangle, Building2, Zap } from 'lucide-react';

interface MhqRedirectModalProps {
  isOpen: boolean;
  onClose: () => void;
  unit: HospitalUnit;
  bottleneck: Bottleneck;
  currentUser: User;
  onRedirected?: (updatedBottleneck: Bottleneck) => void;
}

export const MhqRedirectModal: React.FC<MhqRedirectModalProps> = ({
  isOpen,
  onClose,
  unit,
  bottleneck,
  currentUser,
  onRedirected
}) => {
  const [mhqEmail, setMhqEmail] = useState('');
  const [mhqPersonName, setMhqPersonName] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const unitHeadName = unit.contactHead || unit.unitHead || 'Unit Head';
  const actorName = currentUser.name || 'Operations Team';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = mhqEmail.trim();
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setError('Please enter a valid MHQ recipient email address.');
      return;
    }

    setSending(true);
    setError(null);
    setSentMessage(null);

    try {
      const result = await api.redirectBottleneckToMhq(bottleneck.id, {
        unitId: unit.id,
        unitName: unit.name,
        unitHeadName,
        mhqEmail: cleanedEmail,
        mhqPersonName: mhqPersonName.trim() || undefined,
        actorName,
        actorRole: currentUser.role,
        note: extraNote.trim() || undefined,
        bottleneck
      });

      const updated: Bottleneck = {
        ...bottleneck,
        ...(result?.bottleneck || {}),
        requiresMhqIntervention: true,
        status:
          bottleneck.status === 'Completed' || bottleneck.status === 'Resolved by MHQ'
            ? bottleneck.status
            : 'Requires MHQ Intervention',
        remarks:
          (bottleneck.remarks ? `${bottleneck.remarks} | ` : '') +
          `Redirected to MHQ (${cleanedEmail}) by ${actorName}`,
        lastUpdated: new Date().toISOString().split('T')[0]
      };

      onRedirected?.(updated);
      setSentMessage(
        `Redirect email dispatched to ${cleanedEmail}${result?.simulated ? ' (logged/queued — check SMTP settings if test environment)' : ''}.`
      );
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err: any) {
      setError(err?.message || 'Failed to send MHQ redirect email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#0F4C5C] to-purple-800 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Zap className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-black">Redirect Bottleneck to MHQ Person</h3>
              <p className="text-xs text-slate-200">{unit.name} ({unit.code})</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500">
              <Building2 className="w-3.5 h-3.5 text-orange-600" />
              <span>Bottleneck Under Escalation</span>
            </div>
            <div className="text-sm font-black text-slate-900">{bottleneck.title}</div>
            <div className="text-xs text-slate-500">
              Unit Head: <strong className="text-slate-700">{unitHeadName}</strong>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              MHQ Person Email Address <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="e.g. mhq.lead@sankaraeye.com"
                value={mhqEmail}
                onChange={(e) => setMhqEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              MHQ Recipient Name (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Mr. Sankaran / Biomedical Lead"
              value={mhqPersonName}
              onChange={(e) => setMhqPersonName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Additional Context for MHQ (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Specific assistance needed or timeline..."
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3 text-[11px] text-purple-950 leading-relaxed">
            <span className="font-black uppercase tracking-wider text-purple-700 block mb-1">
              Email Message Preview
            </span>
            &ldquo;<strong>{actorName}</strong> from Operations has redirected a bottleneck from{' '}
            <strong>{unit.name}</strong>. The Unit Head is seeking assistance from MHQ to clear this
            bottleneck. Kindly coordinate with the Unit Head (<strong>{unitHeadName}</strong>) and solve this.&rdquo;
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {sentMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{sentMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white text-xs font-black shadow-md cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending Email...' : 'Send MHQ Redirect Mail'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
