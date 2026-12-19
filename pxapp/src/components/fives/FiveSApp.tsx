import React, { useState, useEffect } from 'react';
import { FiveSUser, FiveSUnitConfig, FiveSAudit, FiveSNonConformity, FiveSRole } from './types';
import { FIVE_S_UNITS, FIVE_S_DEFAULT_USERS, INITIAL_AUDITS, INITIAL_NON_CONFORMITIES } from './seedData';
import { FiveSLogin } from './FiveSLogin';
import { FiveSHeader } from './FiveSHeader';
import { FiveSSidebar } from './FiveSSidebar';
import { AuditorDashboard } from './AuditorDashboard';
import { DepartmentDashboard } from './DepartmentDashboard';
import { ZonalDashboard } from './ZonalDashboard';
import { UnitHeadDashboard } from './UnitHeadDashboard';
import { SuperAdminDashboard } from './SuperAdminDashboard';
import { PresidentDashboard } from './PresidentDashboard';
import { FiveSReportsView } from './FiveSReportsView';
import { Send5SAuditEmailModal } from './Send5SAuditEmailModal';
import { FiveSDirectoryManagementModal } from './FiveSDirectoryManagementModal';
import { User } from '../../types';

interface FiveSAppProps {
  currentUser?: User | null;
  onBackToPortal?: () => void;
  onLogout?: () => void;
}

const UNIT_MAP: Record<string, string> = {
  'unit-coimbatore': 'CBE',
  'unit-coimbatore-city': 'CCH',
  'unit-bangalore': 'BLR',
  'unit-guntur': 'Guntur',
  'unit-shimoga': 'SMG',
  'unit-anand': 'Anand',
  'unit-ludhiana': 'Ludhiana',
  'unit-panvel': 'Panvel',
  'unit-kanpur': 'Kanpur',
  'unit-jaipur': 'Jaipur',
  'unit-indore': 'Indore',
  'unit-hyderabad': 'Hyderabad',
  'unit-varanasi': 'Varanasi',
  'unit-krishnankoil': 'Krishnankoil'
};

function resolveFiveSUnitCode(unitId?: string, unitName?: string): string {
  if (!unitId && !unitName) return 'CBE';
  const id = (unitId || '').toLowerCase().trim();
  if (UNIT_MAP[id]) return UNIT_MAP[id];

  const name = (unitName || '').toLowerCase().trim();
  if (id.includes('city') || id.includes('rs-puram') || name.includes('city') || name.includes('rs puram')) return 'CCH';
  if (id.includes('coimbatore') || name.includes('coimbatore')) return 'CBE';
  if (id.includes('bangalore') || name.includes('bangalore') || name.includes('bengaluru')) return 'BLR';
  if (id.includes('guntur') || name.includes('guntur')) return 'Guntur';
  if (id.includes('shimoga') || name.includes('shimoga') || name.includes('shivamogga')) return 'SMG';
  if (id.includes('anand') || name.includes('anand')) return 'Anand';
  if (id.includes('kanpur') || name.includes('kanpur')) return 'Kanpur';
  if (id.includes('jaipur') || name.includes('jaipur')) return 'Jaipur';
  if (id.includes('ludhiana') || name.includes('ludhiana')) return 'Ludhiana';
  if (id.includes('indore') || name.includes('indore')) return 'Indore';
  if (id.includes('panvel') || name.includes('panvel') || name.includes('mumbai')) return 'Panvel';
  if (id.includes('hyderabad') || name.includes('hyderabad')) return 'Hyderabad';
  if (id.includes('varanasi') || name.includes('varanasi')) return 'Varanasi';
  if (id.includes('krishnankoil') || name.includes('krishnankoil')) return 'Krishnankoil';

  const match = FIVE_S_UNITS.find(
    (u) =>
      u.code.toLowerCase() === id ||
      u.name.toLowerCase().includes(id) ||
      (name && u.name.toLowerCase().includes(name))
  );
  return match ? match.code : 'CBE';
}

function mapPortalUserToFiveSUser(portalUser: User | null | undefined): FiveSUser | null {
  if (!portalUser) return null;
  const portalRole = (portalUser.role || '').toLowerCase();
  const allNetworkUnitCodes = FIVE_S_UNITS.map((u) => u.code);

  if (portalRole.includes('president')) {
    const base = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'president') || FIVE_S_DEFAULT_USERS[5];
    return { ...base, name: portalUser.name || base.name, email: portalUser.email || base.email, allowedUnits: allNetworkUnitCodes };
  }
  if (portalRole.includes('admin')) {
    const base = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'superadmin') || FIVE_S_DEFAULT_USERS[4];
    return { ...base, name: portalUser.name || base.name, email: portalUser.email || base.email, allowedUnits: allNetworkUnitCodes };
  }
  if (portalRole.includes('unit head')) {
    const matched = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'unithead') || FIVE_S_DEFAULT_USERS[3];
    const unitCode = resolveFiveSUnitCode(portalUser.unitId, portalUser.unitName);
    return {
      ...matched,
      name: portalUser.name || matched.name,
      email: portalUser.email || matched.email,
      unit: unitCode,
      allowedUnits: [unitCode]
    };
  }
  if (portalRole.includes('zonal')) {
    const base = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'zonal') || FIVE_S_DEFAULT_USERS[2];
    const unitCode = resolveFiveSUnitCode(portalUser.unitId, portalUser.unitName);
    return {
      ...base,
      name: portalUser.name || base.name,
      email: portalUser.email || base.email,
      unit: unitCode,
      allowedUnits: [unitCode],
      zone: portalUser.zoneId || base.zone || 'Zone 1'
    };
  }
  if (portalRole.includes('department') || portalRole.includes('incharge')) {
    const base = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'incharge') || FIVE_S_DEFAULT_USERS[1];
    const unitCode = resolveFiveSUnitCode(portalUser.unitId, portalUser.unitName);
    return {
      ...base,
      name: portalUser.name || base.name,
      email: portalUser.email || base.email,
      unit: unitCode,
      allowedUnits: [unitCode],
      zone: portalUser.zoneId || base.zone || 'Zone 1',
      department: portalUser.department || base.department || 'Doctor consultation rooms'
    };
  }
  if (portalRole.includes('auditor')) {
    const base = FIVE_S_DEFAULT_USERS.find((u) => u.role === 'auditor') || FIVE_S_DEFAULT_USERS[0];
    const unitCode = resolveFiveSUnitCode(portalUser.unitId, portalUser.unitName);
    return {
      ...base,
      name: portalUser.name || base.name,
      email: portalUser.email || base.email,
      unit: unitCode,
      allowedUnits: allNetworkUnitCodes // Internal Auditor can inspect and audit all 14 hospital units
    };
  }
  if (portalRole.includes('operations')) {
    return {
      id: 'usr-ops-lead',
      name: portalUser.name || 'Operations Lead',
      email: portalUser.email || 'operations@sankaraeye.com',
      username: 'operations',
      role: 'superadmin',
      roleLabel: 'Operations Team Lead',
      unit: 'All 14 Units',
      designation: 'Operations & Quality Directorate',
      avatarInitials: 'OP',
      allowedUnits: allNetworkUnitCodes
    };
  }
  return FIVE_S_DEFAULT_USERS[0];
}

export const FiveSApp: React.FC<FiveSAppProps> = ({ currentUser: portalUser, onBackToPortal, onLogout }) => {
  // 5S Authenticated User State (portalUser strictly overrides stale local storage)
  const [fivesUser, setFivesUser] = useState<FiveSUser | null>(() => {
    if (portalUser) return mapPortalUserToFiveSUser(portalUser);
    try {
      const saved = localStorage.getItem('sankara_5s_auth_user');
      if (saved) return JSON.parse(saved);
      return null;
    } catch (_) {
      return null;
    }
  });

  // Keep 5S user synchronized whenever the authenticated portalUser changes
  useEffect(() => {
    if (portalUser) {
      setFivesUser(mapPortalUserToFiveSUser(portalUser));
    }
  }, [portalUser]);

  // Active Screen: 'dashboard' | 'reports'
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'reports'>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Master Data & Operations State
  const [isGlobalDirectoryOpen, setIsGlobalDirectoryOpen] = useState(false);
  const [pendingEmailAudit, setPendingEmailAudit] = useState<FiveSAudit | null>(null);
  const [pendingEmailNcs, setPendingEmailNcs] = useState<FiveSNonConformity[]>([]);

  const [units, setUnits] = useState<FiveSUnitConfig[]>(() => {
    try {
      const saved = localStorage.getItem('sankara_5s_units');
      return saved ? JSON.parse(saved) : FIVE_S_UNITS;
    } catch (_) {
      return FIVE_S_UNITS;
    }
  });

  const [audits, setAudits] = useState<FiveSAudit[]>(() => {
    try {
      const saved = localStorage.getItem('sankara_5s_audits');
      return saved ? JSON.parse(saved) : INITIAL_AUDITS;
    } catch (_) {
      return INITIAL_AUDITS;
    }
  });

  const [ncs, setNcs] = useState<FiveSNonConformity[]>(() => {
    try {
      const saved = localStorage.getItem('sankara_5s_ncs');
      return saved ? JSON.parse(saved) : INITIAL_NON_CONFORMITIES;
    } catch (_) {
      return INITIAL_NON_CONFORMITIES;
    }
  });

  // Sync state to local storage for persistence
  useEffect(() => {
    try {
      if (fivesUser) {
        localStorage.setItem('sankara_5s_auth_user', JSON.stringify(fivesUser));
      } else {
        localStorage.removeItem('sankara_5s_auth_user');
      }
    } catch (_) {}
  }, [fivesUser]);

  useEffect(() => {
    try {
      localStorage.setItem('sankara_5s_units', JSON.stringify(units));
    } catch (_) {}
  }, [units]);

  useEffect(() => {
    try {
      localStorage.setItem('sankara_5s_audits', JSON.stringify(audits));
    } catch (_) {}
  }, [audits]);

  useEffect(() => {
    try {
      localStorage.setItem('sankara_5s_ncs', JSON.stringify(ncs));
    } catch (_) {}
  }, [ncs]);

  // Login Handler
  const handleLogin = (user: FiveSUser) => {
    setFivesUser(user);
    setActiveScreen('dashboard');
  };

  // Logout Handler
  const handleLogout = () => {
    setFivesUser(null);
    setActiveScreen('dashboard');
    localStorage.removeItem('sankara_5s_auth_user');
    localStorage.removeItem('sankara_5s_token');
    localStorage.removeItem('sankara_5s_user');
    if (onLogout) {
      onLogout();
    }
  };

  // Switch Role (for demonstration testing)
  const handleRoleSwitch = (newRole: FiveSRole) => {
    const matched = FIVE_S_DEFAULT_USERS.find((u) => u.role === newRole);
    if (matched) {
      setFivesUser(matched);
      setActiveScreen('dashboard');
    }
  };

  // NC Updates Handler
  const handleUpdateNc = (ncId: string, updates: Partial<FiveSNonConformity>) => {
    setNcs((prev) =>
      prev.map((n) => (n.id === ncId ? { ...n, ...updates } : n))
    );
  };

  // Delete NC Handler
  const handleDeleteNc = (ncId: string) => {
    setNcs((prev) => prev.filter((n) => n.id !== ncId));
  };

  // New Audit Submitted Handler
  const handleAuditSubmitted = (newAudit: FiveSAudit, newNcs: FiveSNonConformity[]) => {
    setAudits((prev) => [newAudit, ...prev]);
    if (newNcs.length > 0) {
      setNcs((prev) => [...newNcs, ...prev]);
    }
    // Automatically prompt email dispatch if not submitted via AuditorDashboard (which handles its own local modal)
    if (fivesUser?.role !== 'auditor') {
      setPendingEmailAudit(newAudit);
      setPendingEmailNcs(newNcs);
    }
  };

  // Update Audit Handler
  const handleUpdateAudit = (auditId: string, updates: Partial<FiveSAudit>) => {
    setAudits((prev) =>
      prev.map((a) => (a.id === auditId ? { ...a, ...updates } : a))
    );
  };

  // Delete Audit Handler
  const handleDeleteAudit = (auditId: string) => {
    setAudits((prev) => prev.filter((a) => a.id !== auditId));
  };

  // Step 1: Render 5S Login Page if not signed in
  if (!fivesUser) {
    return (
      <FiveSLogin
        onLogin={handleLogin}
        onBackToPortal={onBackToPortal}
      />
    );
  }

  // Open NC count for sidebar badge
  const openNcsCount = ncs.filter((n) => n.status !== 'Closed').length;

  // Step 2: Render Authenticated Role-Based Workspace matching Module 3 Shell
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans selection:bg-orange-600 selection:text-white">
      
      {/* Top Organization Header */}
      <FiveSHeader
        currentUser={fivesUser}
        activeScreen={activeScreen}
        onScreenChange={(s) => setActiveScreen(s)}
        onLogout={handleLogout}
        onBackToPortal={onBackToPortal}
        onRoleSwitch={handleRoleSwitch}
        onOpenDirectory={() => setIsGlobalDirectoryOpen(true)}
        onToggleSidebar={() => {
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setIsMobileSidebarOpen((prev) => !prev);
          } else {
            setIsSidebarCollapsed((prev) => !prev);
          }
        }}
      />

      {/* Workspace Shell: Collapsible White Left Sidebar + Fluid Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        <FiveSSidebar
          currentUser={fivesUser}
          activeScreen={activeScreen}
          onScreenChange={(s) => setActiveScreen(s)}
          onOpenDirectory={() => setIsGlobalDirectoryOpen(true)}
          onBackToPortal={onBackToPortal}
          onLogout={handleLogout}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          openNcsCount={openNcsCount}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
          <main className="flex-1 pb-12">
        
        {/* If Reports screen is active */}
        {activeScreen === 'reports' ? (
          <FiveSReportsView
            currentUser={fivesUser}
            units={units}
            audits={audits}
            ncs={ncs}
            onBackToDashboard={() => setActiveScreen('dashboard')}
          />
        ) : (
          /* Role-Based Dashboard Auto-Routing */
          <>
            {/* Role A: Auditor */}
            {fivesUser.role === 'auditor' && (
              <AuditorDashboard
                currentUser={fivesUser}
                units={units}
                audits={audits}
                ncs={ncs}
                onUpdateNc={handleUpdateNc}
                onSaveAudit={() => {}}
                onAuditSubmitted={handleAuditSubmitted}
              />
            )}

            {/* Role B: Department In-Charge */}
            {fivesUser.role === 'incharge' && (
              <DepartmentDashboard
                currentUser={fivesUser}
                ncs={ncs}
                onUpdateNc={handleUpdateNc}
                onGoReports={() => setActiveScreen('reports')}
              />
            )}

            {/* Role C: Zonal In-Charge */}
            {fivesUser.role === 'zonal' && (
              <ZonalDashboard
                currentUser={fivesUser}
                units={units}
                audits={audits}
                ncs={ncs}
                onUpdateNc={handleUpdateNc}
                onGoReports={() => setActiveScreen('reports')}
              />
            )}

            {/* Role D: Unit Head */}
            {fivesUser.role === 'unithead' && (
              <UnitHeadDashboard
                currentUser={fivesUser}
                units={units}
                audits={audits}
                ncs={ncs}
                onGoReports={() => setActiveScreen('reports')}
                onAuditSubmitted={handleAuditSubmitted}
                onUpdateAudit={handleUpdateAudit}
                onDeleteAudit={handleDeleteAudit}
                onUpdateNc={handleUpdateNc}
                onDeleteNc={handleDeleteNc}
              />
            )}

            {/* Role E: Super Admin */}
            {fivesUser.role === 'superadmin' && (
              <SuperAdminDashboard
                currentUser={fivesUser}
                units={units}
                audits={audits}
                ncs={ncs}
                onUpdateUnits={setUnits}
                onGoReports={() => setActiveScreen('reports')}
                onAuditSubmitted={handleAuditSubmitted}
                onUpdateAudit={handleUpdateAudit}
                onDeleteAudit={handleDeleteAudit}
                onUpdateNc={handleUpdateNc}
                onDeleteNc={handleDeleteNc}
              />
            )}

            {/* Role F: President */}
            {fivesUser.role === 'president' && (
              <PresidentDashboard
                currentUser={fivesUser}
                units={units}
                audits={audits}
                ncs={ncs}
                onGoReports={() => setActiveScreen('reports')}
              />
            )}
          </>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500 shadow-2xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Sankara Eye Foundation India • 5S Digital Quality Standards & Operational Excellence
          </span>
          <span className="font-semibold text-slate-600">
            All 14 Hospital Units Network • Sri Kanchi Kamakoti Medical Trust
          </span>
        </div>
      </footer>
        </div>
      </div>

      {/* Global 5S Email Modal */}
      <Send5SAuditEmailModal
        isOpen={Boolean(pendingEmailAudit)}
        onClose={() => setPendingEmailAudit(null)}
        audit={pendingEmailAudit}
        ncs={pendingEmailNcs}
      />

      {/* Global 5S Directory Management Modal */}
      <FiveSDirectoryManagementModal
        isOpen={isGlobalDirectoryOpen}
        onClose={() => setIsGlobalDirectoryOpen(false)}
        canEdit={fivesUser?.role === 'superadmin' || fivesUser?.role === 'auditor' || fivesUser?.role === 'unithead'}
      />

    </div>
  );
};
