import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  HospitalUnit,
  Bottleneck,
  DbHealthStatus,
  UnitHeadTab,
  OpsTeamTab,
  SuperAdminTab,
  PortalView,
  isExecutiveLeadershipRole
} from './types';
import { calculateOrgStats } from './utils/calc';
import { INITIAL_UNITS } from './data/seedData';
import { api } from './services/api';
import { LoginPage } from './components/LoginPage';
import { PortalSelector } from './components/PortalSelector';
import { FiveSInProgressView } from './components/FiveSInProgressView';
import { StaffDirectoryView } from './components/StaffDirectoryView';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { UnitHeadView } from './components/UnitHeadView';
import { OperationsTeamView } from './components/OperationsTeamView';
import { SuperAdminView } from './components/SuperAdminView';
import { AuditLogModal } from './components/AuditLogModal';
import { UserProfileModal } from './components/UserProfileModal';
import { ApplicationLockedScreen } from './components/ApplicationLockedScreen';
import { OpExcellenceView } from './components/OpExcellenceView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CredentialManager } from './components/CredentialManager';
import {
  hasModuleAccess,
  isSmtpAdminEmail,
  getPortalViewFromPathname,
  PORTAL_ROUTE_MAP,
  PORTAL_PAGE_TITLES
} from './utils/appAccess';
import { CheckCircle2, AlertTriangle, RefreshCw, X, ArrowLeft, LogOut, Mail } from 'lucide-react';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export default function App() {
  // Authentication state from localStorage if available
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const savedUser = localStorage.getItem('sankara_auth_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch (_) {
      return null;
    }
  });

  // Dual-Portal Selection State synced with browser URL (/ , /5s , /bottleneck , /kpidashboard , /users)
  const [portalView, setPortalView] = useState<PortalView>(() => {
    if (typeof window !== 'undefined') {
      return getPortalViewFromPathname(window.location.pathname);
    }
    return 'portal';
  });
  const [staffReturnTo, setStaffReturnTo] = useState<'portal' | 'op_excellence'>('portal');

  const navigateToPortal = useCallback((nextView: PortalView, options?: { replace?: boolean }) => {
    setPortalView(nextView);
    if (typeof window !== 'undefined') {
      const targetPath = PORTAL_ROUTE_MAP[nextView] || '/';
      const currentClean = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentClean !== targetPath) {
        try {
          if (options?.replace) {
            window.history.replaceState({ portalView: nextView }, '', targetPath);
          } else {
            window.history.pushState({ portalView: nextView }, '', targetPath);
          }
        } catch (_) {}
      }
      document.title = PORTAL_PAGE_TITLES[nextView] || PORTAL_PAGE_TITLES.portal;
    }
  }, []);

  // Keep browser Back/Forward buttons and canonical URL paths in sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialFromPath = getPortalViewFromPathname(window.location.pathname);
    const canonicalPath = PORTAL_ROUTE_MAP[initialFromPath];
    const currentClean = window.location.pathname.replace(/\/+$/, '') || '/';
    if (currentUser && currentClean !== canonicalPath) {
      try {
        window.history.replaceState({ portalView: initialFromPath }, '', canonicalPath);
      } catch (_) {}
    }
    if (currentUser) {
      document.title = PORTAL_PAGE_TITLES[portalView] || PORTAL_PAGE_TITLES.portal;
    } else {
      document.title = PORTAL_PAGE_TITLES.portal;
    }
  }, [currentUser, portalView]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const nextView = getPortalViewFromPathname(window.location.pathname);
      setPortalView(nextView);
      document.title = PORTAL_PAGE_TITLES[nextView] || PORTAL_PAGE_TITLES.portal;
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sidebar Collapse & Mobile Drawer state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Left Sidebar Tab selections per role
  const [activeUnitTab, setActiveUnitTab] = useState<UnitHeadTab>('dashboard');
  const [activeOpsTab, setActiveOpsTab] = useState<OpsTeamTab>('dashboard');
  const [activeAdminTab, setActiveAdminTab] = useState<SuperAdminTab>('dashboard');

  // Selected unit (for Unit Head it's their assigned unit; for Super Admin it can be toggled)
  const [selectedUnitId, setSelectedUnitId] = useState<string>('unit-panvel');
  const [units, setUnits] = useState<HospitalUnit[]>(INITIAL_UNITS);
  const [dbHealth, setDbHealth] = useState<DbHealthStatus | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Update selected unit when current user changes (for Unit Head)
  useEffect(() => {
    if (currentUser?.role === 'Unit Head' && currentUser.unitId) {
      setSelectedUnitId(currentUser.unitId);
    }
  }, [currentUser]);

  // Toast notifications helper
  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Load data from PostgreSQL
  const loadData = useCallback(async (silent: boolean = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [unitsData, healthData] = await Promise.all([
        api.getUnits(),
        api.getHealth()
      ]);
      setUnits(unitsData);
      setDbHealth(healthData);
    } catch (err: any) {
      console.warn('Backend load warning:', err.message);
      setDbHealth({
        status: 'error',
        database: 'PostgreSQL Syncing',
        error: err.message
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Validate and sync latest user profile & role from database
    const token = localStorage.getItem('sankara_auth_token');
    if (token) {
      api.getCurrentUser()
        .then((freshUser) => {
          if (freshUser && freshUser.id) {
            setCurrentUser(freshUser);
            try { localStorage.setItem('sankara_auth_user', JSON.stringify(freshUser)); } catch (_) {}
          }
        })
        .catch((err) => {
          console.warn('Session verification notice:', err);
          if (err.message && (err.message.includes('401') || err.message.includes('404') || err.message.includes('User not found'))) {
            handleLogout();
          }
        });
    }

    const interval = setInterval(() => {
      api.getHealth().then(setDbHealth).catch(() => {});
    }, 15000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Logout handler
  const handleLogout = () => {
    api.logout();
    localStorage.removeItem('sankara_auth_token');
    localStorage.removeItem('sankara_auth_user');
    localStorage.removeItem('sankara_5s_auth_user');
    localStorage.removeItem('sankara_5s_token');
    localStorage.removeItem('sankara_5s_user');
    sessionStorage.clear();
    if (typeof document !== 'undefined') {
      document.cookie = 'sankara_auth_token=; path=/; max-age=0';
    }
    setCurrentUser(null);
    navigateToPortal('portal', { replace: true });
    addToast('Logged out successfully', 'info');
  };

  // Login handler
  const handleLoginSuccess = (user: User) => {
    localStorage.removeItem('sankara_5s_auth_user');
    localStorage.removeItem('sankara_5s_token');
    localStorage.removeItem('sankara_5s_user');
    sessionStorage.removeItem('sankara_active_session_v9');
    setCurrentUser(user);
    if (user.unitId) {
      setSelectedUnitId(user.unitId);
    }
    const requestedFromUrl =
      typeof window !== 'undefined' ? getPortalViewFromPathname(window.location.pathname) : 'portal';
    const roleLower = (user.role || '').toLowerCase();
    const isAuditor = roleLower.includes('auditor');
    if (requestedFromUrl !== 'portal') {
      navigateToPortal(requestedFromUrl, { replace: true });
    } else if (user.appAccess === 'fives' || isAuditor) {
      navigateToPortal('5s', { replace: true });
    } else if (user.appAccess === 'bottleneck') {
      navigateToPortal('bottleneck', { replace: true });
    } else if (user.appAccess === 'op_excellence') {
      navigateToPortal('op_excellence', { replace: true });
    } else {
      navigateToPortal('portal', { replace: true });
    }
    addToast(`Welcome back, ${user.name}! Logged in as ${user.role}.`, 'success');
  };

  // Org Stats
  const orgStats = calculateOrgStats(units);

  // 1. Update Bottleneck
  const handleUpdateBottleneck = async (
    unitId: string,
    bottleneckId: string,
    updates: Partial<Bottleneck>
  ) => {
    // Optimistic update
    setUnits((prevUnits) =>
      prevUnits.map((unit) => {
        if (unit.id !== unitId) return unit;
        return {
          ...unit,
          isAssessed: true,
          bottlenecks: unit.bottlenecks.map((b) => (b.id === bottleneckId ? { ...b, ...updates } : b))
        };
      })
    );

    try {
      const serverUpdated = await api.updateBottleneck(bottleneckId, {
        ...updates,
        userRole: currentUser?.role || 'Unit Head',
        userName: currentUser?.name || ''
      });

      // Merge confirmed server response into application state
      if (serverUpdated && serverUpdated.id) {
        setUnits((prevUnits) =>
          prevUnits.map((unit) => {
            if (unit.id !== unitId) return unit;
            return {
              ...unit,
              bottlenecks: unit.bottlenecks.map((b) => (b.id === bottleneckId ? { ...b, ...serverUpdated } : b))
            };
          })
        );
      }

      if (updates.percentComplete === 100 || updates.status === 'Completed' || updates.status === 'Resolved by Unit' || updates.status === 'Resolved by MHQ') {
        addToast('Bottleneck marked as resolved and verified in audit log!', 'success');
      } else if (updates.status === 'Acknowledged') {
        addToast('Bottleneck acknowledged successfully by Unit Head!', 'success');
      } else if (updates.status === 'Assigned to Employee') {
        addToast(`Assigned to ${updates.assignedEmployeeName || 'unit employee'} successfully!`, 'success');
      } else if (updates.requiresMhqIntervention) {
        addToast('Bottleneck flagged for MHQ Operations intervention!', 'info');
      } else {
        addToast('Bottleneck changes saved and reflected immediately!', 'success');
      }
    } catch (err: any) {
      console.error('Failed to sync bottleneck update:', err);
      addToast(`Update failed: ${err.message}`, 'error');
    }
  };

  // 2. Add Bottleneck
  const handleAddBottleneck = async (
    unitId: string,
    newBottleneck: Omit<Bottleneck, 'id' | 'lastUpdated'>
  ) => {
    const tempId = `${unitId}-${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];

    const tempItem: Bottleneck = {
      ...newBottleneck,
      id: tempId,
      lastUpdated: today,
      raisedBy: currentUser?.name || 'MHQ Operations',
      raisedByRole: currentUser?.role || 'Operations Team',
      raisedDate: today,
      status: newBottleneck.status || (currentUser?.role.includes('Operations') || currentUser?.role.includes('Admin') ? 'Raised by MHQ' : 'Pending Acknowledgement')
    };

    setUnits((prevUnits) =>
      prevUnits.map((unit) => {
        if (unit.id !== unitId) return unit;
        return {
          ...unit,
          isAssessed: true,
          bottlenecks: [tempItem, ...unit.bottlenecks]
        };
      })
    );

    try {
      const created = await api.createBottleneck({
        unitId,
        title: newBottleneck.title,
        category: newBottleneck.category,
        department: newBottleneck.department,
        status: tempItem.status,
        percentComplete: newBottleneck.percentComplete,
        owner: newBottleneck.owner,
        assignedEmployeeId: newBottleneck.assignedEmployeeId,
        assignedEmployeeName: newBottleneck.assignedEmployeeName,
        assignedEmployeeDept: newBottleneck.assignedEmployeeDept,
        assignedEmployeeEmail: newBottleneck.assignedEmployeeEmail,
        assignedBy: newBottleneck.assignedBy || currentUser?.name || 'MHQ Operations',
        assignedAt: newBottleneck.assignedAt || new Date().toISOString(),
        impactLevel: newBottleneck.impactLevel,
        targetDate: newBottleneck.targetDate,
        notes: newBottleneck.notes,
        remarks: newBottleneck.remarks,
        beforePhotos: newBottleneck.beforePhotos,
        afterPhotos: newBottleneck.afterPhotos,
        tasks: newBottleneck.tasks,
        userRole: currentUser?.role || 'Operations Team',
        userName: currentUser?.name || 'MHQ Operations'
      });

      setUnits((prevUnits) =>
        prevUnits.map((unit) => {
          if (unit.id !== unitId) return unit;
          return {
            ...unit,
            bottlenecks: unit.bottlenecks.map((b) => (b.id === tempId ? created : b))
          };
        })
      );

      addToast('Bottleneck created and logged in registry!', 'success');
    } catch (err: any) {
      console.error('Failed to create bottleneck:', err);
      addToast(`Creation failed: ${err.message}`, 'error');
    }
  };

  // 3. Delete Bottleneck
  const handleDeleteBottleneck = async (unitId: string, bottleneckId: string) => {
    if (!window.confirm('Are you sure you want to delete this bottleneck from the registry?')) {
      return;
    }

    setUnits((prevUnits) =>
      prevUnits.map((unit) => {
        if (unit.id !== unitId) return unit;
        const remaining = unit.bottlenecks.filter((b) => b.id !== bottleneckId);
        return {
          ...unit,
          isAssessed: remaining.length > 0,
          bottlenecks: remaining
        };
      })
    );

    try {
      await api.deleteBottleneck(bottleneckId, currentUser?.role || 'Unit Head');
      addToast('Bottleneck removed from registry', 'info');
    } catch (err: any) {
      console.error('Failed to delete bottleneck:', err);
      addToast(`Delete failed: ${err.message}`, 'error');
      loadData(true);
    }
  };

  // 4. Initialize Unit Assessment
  const handleInitializeUnitAssessment = async (unitId: string) => {
    try {
      const res = await api.initializeUnitAssessment(unitId);
      if (res.success && res.unit) {
        setUnits((prev) => prev.map((u) => (u.id === unitId ? res.unit : u)));
        addToast(`Baseline assessment initialized for ${res.unit.name}!`, 'success');
      }
    } catch (err: any) {
      console.error('Failed to initialize assessment:', err);
      addToast(`Init failed: ${err.message}`, 'error');
    }
  };

  // 5. Reset Database (Exclusive Authorization: Super Admin Prabhanjan)
  const handleResetData = async () => {
    const isPrabhanjan =
      currentUser?.email?.toLowerCase().includes('prabhanjan') ||
      currentUser?.name?.toLowerCase().includes('prabhanjan');

    if (!isPrabhanjan) {
      addToast('Permission Denied: Only Super Administrator Prabhanjan has the exclusive authority to reset the database.', 'error');
      return;
    }

    if (
      window.confirm(
        '⚠️ CRITICAL WARNING: FULL DATABASE RESET!\n\nThis will restore all 14 hospital units and canonical users to initial baseline and delete all logged bottlenecks.\n\nOnly Super Administrator Prabhanjan has permission to execute this operation.\n\nDo you want to proceed?'
      )
    ) {
      setIsLoading(true);
      try {
        await api.resetDatabase(currentUser?.email);
        await loadData();
        addToast('Database reset to initial state successfully.', 'info');
      } catch (err: any) {
        addToast(`Reset failed: ${err.message}`, 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  // 6. Seed All 14 Units (Super Admin)
  const handleSeedAllUnits = async () => {
    if (window.confirm('Populate realistic operational bottlenecks across all 14 units?')) {
      setIsLoading(true);
      try {
        const res = await api.seedAllUnits();
        await loadData();
        addToast(res.message || 'All 14 units updated with baseline data!', 'success');
      } catch (err: any) {
        addToast(`Seeding failed: ${err.message}`, 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Re-sync current user permissions whenever returning to Portal or window regains focus
  useEffect(() => {
    const syncFreshUser = () => {
      const token = localStorage.getItem('sankara_auth_token');
      if (!token || !currentUser) return;
      api.getCurrentUser()
        .then((freshUser) => {
          if (freshUser && freshUser.id) {
            setCurrentUser(freshUser);
            try { localStorage.setItem('sankara_auth_user', JSON.stringify(freshUser)); } catch (_) {}
          }
        })
        .catch(() => {});
    };
    if (portalView === 'portal') syncFreshUser();
    window.addEventListener('focus', syncFreshUser);
    return () => window.removeEventListener('focus', syncFreshUser);
  }, [portalView, currentUser?.id]);

  // Step 1: Render Login Page if not authenticated
  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Step 2: Render Dual-Portal Selection Screen
  if (portalView === 'portal') {
    return (
      <>
        <PortalSelector
          currentUser={currentUser}
          onSelectPortal={(portal) => {
            if (portal === 'staff') setStaffReturnTo('portal');
            navigateToPortal(portal);
          }}
          onLogout={handleLogout}
          onOpenProfile={() => setIsProfileModalOpen(true)}
        />
        <UserProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          currentUser={currentUser}
        />
      </>
    );
  }

  // Step 2b: Portal Access Permissions Verification
  const canAccessBottleneck = hasModuleAccess(currentUser, 'bottleneck');
  const canAccess5S = hasModuleAccess(currentUser, 'fives');
  const canAccessOpExcellence = hasModuleAccess(currentUser, 'op_excellence');

  const getAllowedFallbackApp = (): '5s' | 'bottleneck' | 'op_excellence' => {
    if (canAccessOpExcellence) return 'op_excellence';
    if (canAccessBottleneck) return 'bottleneck';
    return '5s';
  };

  // Step 3: Render 5S Kaizen Audit In-Progress View (Guarded)
  if (portalView === '5s') {
    if (!canAccess5S) {
      const allowed = getAllowedFallbackApp();
      return (
        <ApplicationLockedScreen
          attemptedApp="5s"
          allowedApp={allowed}
          currentUser={currentUser}
          onNavigateToAllowed={() => navigateToPortal(allowed)}
          onBackToPortal={() => navigateToPortal('portal')}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <FiveSInProgressView
        currentUser={currentUser}
        onBack={() => navigateToPortal('portal')}
        onLogout={handleLogout}
      />
    );
  }

  // Step 3c: Render Module 3 — Sankara Operational Excellence Platform (Guarded)
  if (portalView === 'op_excellence') {
    if (!canAccessOpExcellence) {
      const allowed = getAllowedFallbackApp();
      return (
        <ApplicationLockedScreen
          attemptedApp="op_excellence"
          allowedApp={allowed}
          currentUser={currentUser}
          onNavigateToAllowed={() => navigateToPortal(allowed)}
          onBackToPortal={() => navigateToPortal('portal')}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <ErrorBoundary fallbackTitle="Sankara Operational Excellence Workspace Notice">
        <OpExcellenceView
          currentUser={currentUser}
          onBack={() => navigateToPortal('portal')}
          onLogout={handleLogout}
          onOpenUsers={() => {
            setStaffReturnTo('op_excellence');
            navigateToPortal('staff');
          }}
        />
      </ErrorBoundary>
    );
  }

  // Step 3b: Render Unified Staff & Access Management (Strictly Super Admin / IT Admin Controlled)
  if (portalView === 'staff') {
    const canManageStaff =
      currentUser.role === 'Super Admin' ||
      currentUser.role === 'Chief Technology Officer' ||
      currentUser.role === 'IT Admin' ||
      (currentUser.email || '').toLowerCase().includes('prabhanjan') ||
      (currentUser.name || '').toLowerCase().includes('prabhanjan');
    if (!canManageStaff) {
      return (
        <ApplicationLockedScreen
          attemptedApp={getAllowedFallbackApp()}
          allowedApp={getAllowedFallbackApp()}
          currentUser={currentUser}
          onNavigateToAllowed={() => navigateToPortal(getAllowedFallbackApp())}
          onBackToPortal={() => navigateToPortal('portal')}
          onLogout={handleLogout}
        />
      );
    }
    return (
      <StaffDirectoryView
        currentUser={currentUser}
        units={units}
        onBackToPortal={() => navigateToPortal(staffReturnTo)}
        backLabel={staffReturnTo === 'op_excellence' ? 'Back to Operational Excellence' : 'Back to Module Portal'}
        onRefreshData={() => {
          loadData(true);
          api.getCurrentUser().then((fresh) => {
            if (fresh && fresh.id) {
              setCurrentUser(fresh);
              try { localStorage.setItem('sankara_auth_user', JSON.stringify(fresh)); } catch (_) {}
            }
          }).catch(() => {});
        }}
      />
    );
  }

  // Step 3d: Render Dedicated SMTP Integration Workspace (Strictly Saravanan D & Prabhanjan Only + 6-Digit OTP)
  if (portalView === 'smtp') {
    if (!isSmtpAdminEmail(currentUser.email)) {
      return (
        <ApplicationLockedScreen
          attemptedApp={getAllowedFallbackApp()}
          allowedApp={getAllowedFallbackApp()}
          currentUser={currentUser}
          onNavigateToAllowed={() => navigateToPortal(getAllowedFallbackApp())}
          onBackToPortal={() => navigateToPortal('portal')}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased flex flex-col">
        <div className="sankara-brand-bar h-1 w-full sticky top-0 z-30" />
        <header className="sticky top-1 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-3 shadow-2xs">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigateToPortal('portal')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white border border-teal-200 text-xs font-extrabold transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Switch Module</span>
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-4 h-4 text-[#F58220] shrink-0" />
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    SMTP Integration &amp; Mail Gateway
                  </h1>
                  <p className="text-[10.5px] text-slate-500 font-semibold truncate">
                    Strictly restricted to Saravanan D &amp; Prabhanjan &bull; 6-Digit Email OTP
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B192C] hover:bg-rose-600 text-white text-xs font-bold transition cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6">
          <CredentialManager currentUser={currentUser} />
        </main>
      </div>
    );
  }

  // Step 4: Render Full Bottleneck (PPE) Workspace with Left Sidebar Pane (Guarded)
  if (!canAccessBottleneck) {
    const allowed = getAllowedFallbackApp();
    return (
      <ApplicationLockedScreen
        attemptedApp="bottleneck"
        allowedApp={allowed}
        currentUser={currentUser}
        onNavigateToAllowed={() => navigateToPortal(allowed)}
        onBackToPortal={() => navigateToPortal('portal')}
        onLogout={handleLogout}
      />
    );
  }

  const isPresident = isExecutiveLeadershipRole(currentUser.role) || 
    (currentUser.name || '').toLowerCase().includes('president') || 
    (currentUser.email || '').toLowerCase().includes('president');
  const isSuperAdminOrPresident = currentUser.role === 'Super Admin' || currentUser.role === 'Chief Technology Officer' || currentUser.role === 'IT Admin' || isPresident;

  const effectiveAdminTab = isPresident && (activeAdminTab === 'units' || activeAdminTab === 'activity' || activeAdminTab === 'database')
    ? 'dashboard'
    : activeAdminTab;

  const currentTab = currentUser.role === 'Unit Head'
    ? activeUnitTab
    : isSuperAdminOrPresident
    ? effectiveAdminTab
    : activeOpsTab;

  const handleTabChange = (tab: any) => {
    if (currentUser.role === 'Unit Head') {
      if (tab === 'profile') setIsProfileModalOpen(true);
      else setActiveUnitTab(tab);
    } else if (isSuperAdminOrPresident) {
      if (isPresident && (tab === 'units' || tab === 'activity' || tab === 'database')) {
        setActiveAdminTab('dashboard');
      } else {
        setActiveAdminTab(tab);
      }
    } else {
      setActiveOpsTab(tab);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased flex flex-col selection:bg-orange-500 selection:text-white">
      {/* Top Organization Navbar matching Module 3 */}
      <Header
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onRefreshData={() => {
          loadData();
          addToast('Refreshed live network records', 'info');
        }}
        onGlobalBack={() => navigateToPortal('portal')}
        onToggleSidebar={() => {
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setIsMobileSidebarOpen((prev) => !prev);
          } else {
            setIsSidebarCollapsed((prev) => !prev);
          }
        }}
        canGoBack={true}
        backLabel="Switch Module"
        pageTitle={
          currentUser.role === 'Unit Head'
            ? `${currentUser.unitName || 'Hospital Unit'} • Patient Experience`
            : 'Project Patient Experience (PPE) • Operations Directorate'
        }
        assessedCount={orgStats.assessedUnits}
        totalUnits={orgStats.totalUnits}
        orgAvgPercent={orgStats.orgAvgPercent}
        isLoading={isLoading}
      />

      {/* Workspace Shell: Collapsible White Sidebar + Fluid Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        <Sidebar
          currentUser={currentUser}
          activeTab={currentTab}
          onTabChange={handleTabChange}
          onBackToPortal={() => navigateToPortal('portal')}
          units={units}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onLogout={handleLogout}
          onOpenProfile={() => setIsProfileModalOpen(true)}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
          <main className="flex-1 max-w-[1680px] w-full mx-auto px-4 sm:px-8 py-6">
          
          {/* Tier 1: Unit Head Workspace */}
          {currentUser.role === 'Unit Head' && (
            <ErrorBoundary fallbackTitle="Unit Head Workspace Display Notice">
              <UnitHeadView
                units={units}
                selectedUnitId={currentUser.unitId || selectedUnitId}
                currentUser={currentUser}
                activeTab={activeUnitTab}
                onUpdateBottleneck={handleUpdateBottleneck}
                onAddBottleneck={handleAddBottleneck}
                onDeleteBottleneck={handleDeleteBottleneck}
                onInitializeUnitAssessment={handleInitializeUnitAssessment}
                allowUnitSwitch={false}
              />
            </ErrorBoundary>
          )}

          {/* Tier 2: Operations Team / Super Admin View Only */}
          {!isSuperAdminOrPresident && currentUser.role !== 'Unit Head' && (
            <ErrorBoundary fallbackTitle="Operations Directorate Workspace Notice">
              <OperationsTeamView
                units={units}
                activeTab={activeOpsTab}
                currentUser={currentUser}
                onSelectUnitHead={setSelectedUnitId}
                onInitializeUnitAssessment={handleInitializeUnitAssessment}
                onUpdateBottleneck={handleUpdateBottleneck}
                onAddBottleneck={handleAddBottleneck}
                onDeleteBottleneck={handleDeleteBottleneck}
                onRefreshUnits={() => loadData(true)}
              />
            </ErrorBoundary>
          )}

          {/* Tier 3: Super Admin & President Workspace (All Access) */}
          {isSuperAdminOrPresident && (
            <ErrorBoundary fallbackTitle="Executive Administration Workspace Notice">
              <SuperAdminView
                units={units}
                activeTab={effectiveAdminTab}
                currentUser={currentUser}
                dbHealth={dbHealth}
                selectedUnitId={selectedUnitId}
                onSelectUnit={setSelectedUnitId}
                onUpdateBottleneck={handleUpdateBottleneck}
                onAddBottleneck={handleAddBottleneck}
                onDeleteBottleneck={handleDeleteBottleneck}
                onInitializeUnitAssessment={handleInitializeUnitAssessment}
                onResetData={handleResetData}
                onSeedAllUnits={handleSeedAllUnits}
                onOpenAuditLogs={() => setIsAuditModalOpen(true)}
                onRefreshUnits={() => loadData(true)}
              />
            </ErrorBoundary>
          )}

        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-4 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
            <div className="flex items-center gap-2">
              <img src="/sankara-emblem.png" alt="Sankara" className="w-5 h-5 object-contain" />
              <span className="font-black text-slate-800">Sankara Eye Foundation, India</span>
              <span>•</span>
              <span>Sri Kanchi Kamakoti Medical Trust</span>
            </div>
            <div className="font-semibold text-slate-600 flex items-center gap-2">
              <span>Business Excellence Application • Project Patient Experience</span>
            </div>
          </div>
        </footer>

      </div>
      </div>

      {/* User Profile & Change Password Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={currentUser}
      />

      {/* Audit Log Modal */}
      <AuditLogModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold animate-in slide-in-from-bottom-5 duration-200 ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <RefreshCw className="w-4 h-4 text-orange-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-white/60 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

    </div>
  );
}
