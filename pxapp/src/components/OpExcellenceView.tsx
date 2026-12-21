import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { OPEX_IFRAME_BASE, OpExBridgeEventType } from './opexcellence/opExConfig';

interface OpExcellenceViewProps {
  currentUser: User;
  onBack: () => void;
  onLogout: () => void;
  onOpenUsers?: () => void;
}

export const OpExcellenceView: React.FC<OpExcellenceViewProps> = ({
  currentUser,
  onBack,
  onLogout,
  onOpenUsers
}) => {
  const [isWorkspaceReady, setIsWorkspaceReady] = useState(false);

  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('sankara_auth_token') || `sankara_token_${currentUser.id}_${Date.now()}`
      : '';

  const iframeSrc = `${OPEX_IFRAME_BASE}?embedded=1&px_token=${encodeURIComponent(token)}`;

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msgType = event.data?.type as OpExBridgeEventType | undefined;
      if (msgType === 'SANKARA_OP_EX_READY') {
        setIsWorkspaceReady(true);
      } else if (msgType === 'SANKARA_OP_EX_LOGOUT') {
        onLogout();
      } else if (msgType === 'SANKARA_OP_EX_SWITCH_MODULE') {
        onBack();
      } else if (msgType === 'SANKARA_OP_EX_OPEN_USERS') {
        onOpenUsers?.();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onBack, onLogout, onOpenUsers]);

  return (
    <div className="relative h-screen w-screen bg-[#F8FAFC] overflow-hidden">
      {!isWorkspaceReady && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#F8FAFC] text-center px-4 pointer-events-none">
          <img
            src="/sankara_eye_icon.png"
            alt="Sankara Eye Foundation"
            className="w-12 h-12 object-contain animate-pulse mb-3"
          />
          <div className="text-sm font-extrabold text-slate-800">
            Loading Sankara Operational Excellence Platform...
          </div>
          <div className="text-xs text-slate-500 font-medium mt-1">
            Initializing modular analytics &amp; governance workspace
          </div>
        </div>
      )}

      <iframe
        src={iframeSrc}
        title="Sankara Operational Excellence Platform"
        onLoad={() => setIsWorkspaceReady(true)}
        className="h-full w-full border-0 bg-[#F8FAFC] block"
      />
    </div>
  );
};
