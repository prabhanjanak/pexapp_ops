import React, { useEffect } from 'react';
import { User } from '../types';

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
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('sankara_auth_token') || `sankara_token_${currentUser.id}_${Date.now()}`
      : '';

  const iframeSrc = `/op-excellence/?embedded=1&px_token=${encodeURIComponent(token)}`;

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'SANKARA_OP_EX_LOGOUT') {
        onLogout();
      } else if (event.data?.type === 'SANKARA_OP_EX_SWITCH_MODULE') {
        onBack();
      } else if (event.data?.type === 'SANKARA_OP_EX_OPEN_USERS') {
        onOpenUsers?.();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onBack, onLogout, onOpenUsers]);

  return (
    <div className="h-screen w-screen bg-[#F8FAFC] overflow-hidden">
      <iframe
        src={iframeSrc}
        title="Sankara Operational Excellence Platform"
        className="h-full w-full border-0 bg-[#F8FAFC] block"
      />
    </div>
  );
};
