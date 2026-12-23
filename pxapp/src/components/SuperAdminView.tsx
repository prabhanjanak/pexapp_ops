import React, { useState, useEffect, useMemo } from 'react';
import { HospitalUnit, SuperAdminTab, User, Bottleneck, BottleneckStatus, DbHealthStatus, UserRole, AuditLog, isExecutiveLeadershipRole } from '../types';
import { DashboardOverview } from './DashboardOverview';
import { UnitsManagementView } from './UnitsManagementView';
import { UnitHeadView } from './UnitHeadView';
import { EvidenceApprovalGrid } from './EvidenceApprovalGrid';
import { CategoryDeptManager } from './CategoryDeptManager';
import { BottleneckCommentModal } from './BottleneckCommentModal';
import { AddBottleneckModal } from './AddBottleneckModal';
import { BottleneckTaskChecklist } from './BottleneckTaskChecklist';
import { CredentialManager } from './CredentialManager';
import { MhqRedirectModal } from './MhqRedirectModal';
import { isSmtpAdminEmail } from '../utils/appAccess';
import { api } from '../services/api';
import { calculateUnitStats, getStatusBadgeStyle, getImpactBadgeStyle, normalizeStatus } from '../utils/calc';
import {
  TrendingUp,
  Sliders,
  Layers,
  UserCheck,
  ShieldCheck,
  Plus,
  RotateCcw,
  Sparkles,
  Database,
  Search,
  UserPlus,
  Building2,
  Mail,
  Shield,
  Activity,
  CheckCircle2,
  AlertCircle,
  Camera,
  Edit2,
  Trash2,
  KeyRound,
  Lock,
  Eye,
  Check,
  X,
  ArrowLeft,
  ArrowUpRight,
  MessageSquare,
  Tag,
  History,
  RefreshCw,
  Clock,
  Zap
} from 'lucide-react';

interface SuperAdminViewProps {
  units: HospitalUnit[];
  activeTab: SuperAdminTab;
  currentUser: User;
  dbHealth: DbHealthStatus | null;
  selectedUnitId: string;
  onSelectUnit: (unitId: string) => void;
  onUpdateBottleneck: (unitId: string, bottleneckId: string, updates: Partial<Bottleneck>) => void;
  onAddBottleneck: (unitId: string, newBottleneck: Omit<Bottleneck, 'id' | 'lastUpdated'>) => void;
  onDeleteBottleneck: (unitId: string, bottleneckId: string) => void;
  onInitializeUnitAssessment: (unitId: string) => void;
  onResetData: () => void;
  onSeedAllUnits: () => void;
  onOpenAuditLogs: () => void;
  onRefreshUnits?: () => void;
}

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({
  units,
  activeTab,
  currentUser,
  dbHealth,
  selectedUnitId,
  onSelectUnit,
  onUpdateBottleneck,
  onAddBottleneck,
  onDeleteBottleneck,
  onInitializeUnitAssessment,
  onResetData,
  onSeedAllUnits,
  onOpenAuditLogs,
  onRefreshUnits
}) => {
  const isPresident = isExecutiveLeadershipRole(currentUser.role) || 
    (currentUser.name || '').toLowerCase().includes('president') || 
    (currentUser.email || '').toLowerCase().includes('president');
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isAddBottleneckModalOpen, setIsAddBottleneckModalOpen] = useState(false);

  const showNotify = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Active / Completed Bottleneck state
  const [viewScope, setViewScope] = useState<'active' | 'not_started' | 'in_progress' | 'requires_mhq' | 'resolved_mhq' | 'completed' | 'all'>(
    activeTab === 'completed' ? 'completed' : 'active'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'targetDate' | 'impact'>('newest');
  const [activeCommentBottleneck, setActiveCommentBottleneck] = useState<{ unitId: string; bottleneck: Bottleneck } | null>(null);
  const [mhqRedirectTarget, setMhqRedirectTarget] = useState<{ unit: HospitalUnit; bottleneck: Bottleneck } | null>(null);

  // Real-time Audit Logs state
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const fetchAuditLogs = () => {
    setLogsLoading(true);
    api.getAuditLogs()
      .then(setLogs)
      .catch((err) => console.error('Failed to load audit logs:', err))
      .finally(() => setLogsLoading(false));
  };

  useEffect(() => {
    if (activeTab === 'activity') {
      fetchAuditLogs();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'completed') {
      setViewScope('completed');
    } else if (activeTab === 'bottlenecks') {
      setViewScope('active');
    }
  }, [activeTab]);

  // Compute counts for Active, Not Started, In Progress, Requires MHQ, Resolved by MHQ, Completed, All across units
  const { totalCount, activeCount, notStartedCount, inProgressCount, requiresMhqCount, resolvedMhqCount, completedCount } = useMemo(() => {
    let total = 0;
    let active = 0;
    let notStarted = 0;
    let inProgress = 0;
    let requiresMhq = 0;
    let resolvedMhq = 0;
    let completed = 0;
    for (const u of units) {
      if (selectedUnitFilter !== 'ALL' && u.id !== selectedUnitFilter) continue;
      for (const b of (Array.isArray(u?.bottlenecks) ? u.bottlenecks : [])) {
        total++;
        if (b.status === 'Resolved by MHQ') {
          resolvedMhq++;
        } else if (b.requiresMhqIntervention || b.status === 'Requires MHQ Intervention') {
          requiresMhq++;
        }
        const norm = normalizeStatus(b.status, b.percentComplete);
        if (norm === 'Completed') {
          completed++;
        } else {
          active++;
          if (norm === 'In progress') {
            inProgress++;
          } else {
            notStarted++;
          }
        }
      }
    }
    return {
      totalCount: total,
      activeCount: active,
      notStartedCount: notStarted,
      inProgressCount: inProgress,
      requiresMhqCount: requiresMhq,
      resolvedMhqCount: resolvedMhq,
      completedCount: completed
    };
  }, [units, selectedUnitFilter]);

  // Flattened Bottlenecks for Network Active or Completed Tab
  const allBottlenecks = useMemo(() => {
    const list: { unit: HospitalUnit; bottleneck: Bottleneck }[] = [];
    for (const u of units) {
      for (const b of (Array.isArray(u?.bottlenecks) ? u.bottlenecks : [])) {
        const norm = normalizeStatus(b.status, b.percentComplete);
        if (viewScope === 'active' && norm === 'Completed') continue;
        if (viewScope === 'not_started' && norm !== 'Not Started' && norm !== 'Pending') continue;
        if (viewScope === 'in_progress' && norm !== 'In progress') continue;
        if (viewScope === 'requires_mhq' && !b.requiresMhqIntervention && b.status !== 'Requires MHQ Intervention') continue;
        if (viewScope === 'resolved_mhq' && b.status !== 'Resolved by MHQ') continue;
        if (viewScope === 'completed' && norm !== 'Completed') continue;
        if (selectedUnitFilter !== 'ALL' && u.id !== selectedUnitFilter) continue;

        const q = (searchQuery || '').toLowerCase();
        if (
          q &&
          !(b.title || '').toLowerCase().includes(q) &&
          !(b.category || '').toLowerCase().includes(q) &&
          !(u.name || '').toLowerCase().includes(q) &&
          !(b.owner || '').toLowerCase().includes(q) &&
          !(b.department && b.department.toLowerCase().includes(q))
        ) {
          continue;
        }

        list.push({ unit: u, bottleneck: b });
      }
    }

    return list.sort((a, b) => {
      if (sortBy === 'newest') return (b.bottleneck.id || '').localeCompare(a.bottleneck.id || '');
      if (sortBy === 'targetDate') return (a.bottleneck.targetDate || '9999').localeCompare(b.bottleneck.targetDate || '9999');
      const imp: Record<string, number> = { High: 3, Medium: 2, Low: 1 };
      return (imp[b.bottleneck.impactLevel || 'Medium'] || 2) - (imp[a.bottleneck.impactLevel || 'Medium'] || 2);
    });
  }, [units, viewScope, selectedUnitFilter, searchQuery, sortBy]);

  const handleStatusChange = (unitId: string, bottleneck: Bottleneck, targetStatus: BottleneckStatus) => {
    let newPercent = 0;
    if (targetStatus === 'Completed') newPercent = 100;
    else if (targetStatus === 'In progress') {
      newPercent = bottleneck.percentComplete > 0 && bottleneck.percentComplete < 100 ? bottleneck.percentComplete : 50;
    } else {
      newPercent = 0;
    }

    onUpdateBottleneck?.(unitId, bottleneck.id, {
      status: targetStatus,
      percentComplete: newPercent,
      lastUpdated: new Date().toISOString().split('T')[0]
    });
  };

  const handlePercentChange = (unitId: string, bottleneck: Bottleneck, percent: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    let targetStatus: BottleneckStatus = 'In progress';
    if (clamped >= 100) targetStatus = 'Completed';
    else if (clamped <= 0) targetStatus = 'Not Started';

    onUpdateBottleneck?.(unitId, bottleneck.id, {
      status: targetStatus,
      percentComplete: clamped,
      lastUpdated: new Date().toISOString().split('T')[0]
    });
  };

  // Inspection Drilldown view
  if (inspectedUnitId) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <button
            onClick={() => setInspectedUnitId(null)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 font-bold text-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-orange-600" />
            <span>← Back to Super Admin Overview</span>
          </button>

          <span className="text-xs font-semibold text-slate-500">
            Unit Master Management Mode • Super Admin
          </span>
        </div>

        <UnitHeadView
          units={units}
          selectedUnitId={inspectedUnitId}
          currentUser={currentUser}
          activeTab="bottlenecks"
          onUpdateBottleneck={onUpdateBottleneck}
          onAddBottleneck={onAddBottleneck}
          onDeleteBottleneck={onDeleteBottleneck}
          allowUnitSwitch={true}
          viewOnly={false}
          onBackToDashboard={() => setInspectedUnitId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border shadow-lg animate-in slide-in-from-top-2 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : 'bg-rose-900 text-white border-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-white/60 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. EXECUTIVE DASHBOARD OVERVIEW */}
      {activeTab === 'dashboard' && (
        <DashboardOverview
          units={units}
          currentUser={currentUser}
          onSelectUnit={(id) => setInspectedUnitId(id)}
          onAddBottleneck={onAddBottleneck}
          onUpdateBottleneck={onUpdateBottleneck}
        />
      )}

      {/* 1b. 14 UNITS & UNIT HEADS DIRECTORY */}
      {activeTab === 'units' && !isPresident && (
        <UnitsManagementView
          units={units}
          currentUser={currentUser}
          onRefreshUnits={onRefreshUnits || (() => {})}
          onInspectUnit={(id) => setInspectedUnitId(id)}
          onAddBottleneck={onAddBottleneck}
        />
      )}

      {/* 2. ACTIVE BOTTLENECKS OR COMPLETED ARCHIVE */}
      {(activeTab === 'bottlenecks' || activeTab === 'completed') && (
        <div className="space-y-4 animate-in fade-in duration-200">
          
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-800">
                    Master Operational Registry
                  </span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs font-bold text-slate-500">14 Hospital Units</span>
                </div>
                <h2 className="text-2xl font-black text-slate-900">
                  {viewScope === 'completed' ? 'Completed Bottlenecks Archive' : viewScope === 'all' ? 'All Operational Bottlenecks' : 'Network Active Bottlenecks'}
                </h2>
              </div>

              {/* View Scope Toggle */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewScope('active')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'active'
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span>⚡ All Active</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'active' ? 'bg-orange-700/50 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {activeCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('not_started')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'not_started'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span>⏳ Not Started</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'not_started' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {notStartedCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('in_progress')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'in_progress'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span>🔄 In Progress</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'in_progress' ? 'bg-amber-700/50 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {inProgressCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('completed')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'completed'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span>✅ Completed</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'completed' ? 'bg-emerald-700/50 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {completedCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('requires_mhq')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'requires_mhq'
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Requires MHQ</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'requires_mhq' ? 'bg-purple-900 text-white' : 'bg-purple-200 text-purple-900'
                  }`}>
                    {requiresMhqCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('resolved_mhq')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'resolved_mhq'
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200'
                  }`}
                >
                  <span>🏥 Resolved by MHQ</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'resolved_mhq' ? 'bg-teal-900 text-white' : 'bg-teal-200 text-teal-900'
                  }`}>
                    {resolvedMhqCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewScope === 'all'
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span>📋 All Items</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    viewScope === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {totalCount}
                  </span>
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search title, category, owner..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <select
                  value={selectedUnitFilter}
                  onChange={(e) => setSelectedUnitFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-orange-500"
                >
                  <option value="ALL">All Hospital Units (14)</option>
                  {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-orange-500"
                >
                  <option value="newest">Sort: Newest First</option>
                  <option value="targetDate">Sort: Target Date</option>
                  <option value="impact">Sort: Impact Level</option>
                </select>
              </div>

              {onAddBottleneck && (
                <button
                  type="button"
                  id="admin-add-bottleneck-btn"
                  onClick={() => setIsAddBottleneckModalOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-600/20 hover:scale-[1.02] transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Bottleneck</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottlenecks List */}
          {allBottlenecks.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-base font-black text-slate-900">
                {viewScope === 'completed' ? 'No Completed Bottlenecks in Archive' : 'No Bottlenecks Matching Filter'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {viewScope === 'active' ? 'All bottlenecks in this view are completed or no bottlenecks recorded yet.' : 'Try changing your search filter or view scope.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {allBottlenecks.map(({ unit, bottleneck }) => {
                const badge = getStatusBadgeStyle(bottleneck.status);
                const impactBadge = getImpactBadgeStyle(bottleneck.impactLevel);
                const commentsCount = (bottleneck.comments || []).length;
                const norm = normalizeStatus(bottleneck.status, bottleneck.percentComplete);

                return (
                  <div
                    key={bottleneck.id}
                    className="bg-white border border-slate-200 hover:border-orange-200 rounded-2xl p-5 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-900 text-white">
                          {unit.name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-50 text-orange-800 border border-orange-200">
                          {bottleneck.category}
                        </span>
                        {bottleneck.department && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                            🏢 {bottleneck.department}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${impactBadge}`}>
                          {bottleneck.impactLevel || 'Medium'} Impact
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badge.badge}`}>
                          {badge.label}
                        </span>
                        {(bottleneck.requiresMhqIntervention || bottleneck.status === 'Requires MHQ Intervention') && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-300 flex items-center gap-1 animate-pulse">
                            <Zap className="w-3 h-3 text-purple-600" />
                            <span>Requires MHQ Intervention</span>
                          </span>
                        )}
                        {bottleneck.targetDate && (
                          <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            🎯 Deadline: {bottleneck.targetDate}
                          </span>
                        )}
                        {norm === 'Completed' && (
                          <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            ✓ RESOLVED
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-black text-slate-900">{bottleneck.title}</h4>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                          {bottleneck.raisedBy && (
                            <span>
                              Raised by: <strong className="text-slate-700">{bottleneck.raisedBy}</strong>
                              {bottleneck.raisedByRole ? ` (${bottleneck.raisedByRole})` : ''}
                              {bottleneck.raisedDate ? ` on ${bottleneck.raisedDate}` : ''}
                            </span>
                          )}
                          <span>•</span>
                          <span>Unit Head: <strong className="text-slate-700">{unit.contactHead || 'Medical Director'}</strong></span>
                          <span>•</span>
                          <span>Last updated: <strong className="text-slate-700">{bottleneck.lastUpdated || 'Today'}</strong></span>
                        </div>
                      </div>

                      {bottleneck.notes && (
                        <p className="text-xs text-slate-600 font-normal bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          {bottleneck.notes}
                        </p>
                      )}

                      {/* Acknowledgement and Assignment Indicators */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {bottleneck.acknowledgedBy ? (
                          <div className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              Acknowledged by <strong>{bottleneck.acknowledgedBy}</strong>
                              {bottleneck.acknowledgedAt ? ` on ${new Date(bottleneck.acknowledgedAt).toLocaleDateString()}` : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Pending Unit Head Acknowledgement</span>
                          </div>
                        )}

                        {bottleneck.assignedEmployeeName ? (
                          <div className="text-[11px] font-semibold text-indigo-900 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>
                              Assigned to: <strong>{bottleneck.assignedEmployeeName}</strong>
                              {bottleneck.assignedEmployeeDept ? ` (${bottleneck.assignedEmployeeDept})` : ''}
                              {bottleneck.assignedEmployeeEmail ? ` • ${bottleneck.assignedEmployeeEmail}` : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 flex items-center gap-1.5">
                            <span>Owner: <strong>{bottleneck.owner || 'Unit Team'}</strong> (No Employee Assigned)</span>
                          </div>
                        )}
                      </div>

                      {/* Action Checklist Tasks */}
                      <div className="pt-1">
                        <BottleneckTaskChecklist
                          bottleneck={bottleneck}
                          unitId={unit.id}
                          currentUser={currentUser}
                          onUpdateBottleneck={onUpdateBottleneck}
                          defaultExpanded={(bottleneck.tasks || []).length > 0}
                        />
                      </div>

                      <div className="flex items-center gap-3 pt-1 flex-wrap">
                        <button
                          onClick={() => setActiveCommentBottleneck({ unitId: unit.id, bottleneck })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 text-xs font-bold text-slate-700 hover:text-orange-700 transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-orange-500" />
                          <span>Management Directives</span>
                          {commentsCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-orange-600 text-white text-[10px] font-black">
                              {commentsCount}
                            </span>
                          )}
                        </button>

                        <button
                          onClick={() => setInspectedUnitId(unit.id)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                        >
                          <span>Inspect Unit Workspace</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>

                        {!isPresident && (
                          <button
                            type="button"
                            onClick={() => setMhqRedirectTarget({ unit, bottleneck })}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-xs font-bold text-purple-800 transition-colors cursor-pointer"
                            title="Redirect this bottleneck to an MHQ person via email"
                          >
                            <Mail className="w-3.5 h-3.5 text-purple-600" />
                            <span>Redirect to MHQ Person</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Interactive Status & Progress Controls */}
                    <div className="min-w-[240px] space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={bottleneck.status === 'Resolved by MHQ' ? 'Resolved by MHQ' : bottleneck.status === 'Requires MHQ Intervention' ? 'Requires MHQ Intervention' : norm}
                          onChange={(e) => {
                            const val = e.target.value as BottleneckStatus;
                            if (val === 'Resolved by MHQ') {
                              onUpdateBottleneck?.(unit.id, bottleneck.id, {
                                status: 'Resolved by MHQ',
                                percentComplete: 100,
                                resolvedBy: currentUser.name,
                                resolvedAt: new Date().toISOString(),
                                requiresMhqIntervention: false,
                                lastUpdated: new Date().toISOString().split('T')[0]
                              });
                            } else if (val === 'Requires MHQ Intervention') {
                              onUpdateBottleneck?.(unit.id, bottleneck.id, {
                                status: 'Requires MHQ Intervention',
                                requiresMhqIntervention: true,
                                lastUpdated: new Date().toISOString().split('T')[0]
                              });
                            } else {
                              handleStatusChange(unit.id, bottleneck, val);
                            }
                          }}
                          className={`text-xs font-black px-2.5 py-1 rounded-lg border focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer ${
                            norm === 'Completed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : norm === 'In progress'
                              ? 'bg-blue-50 text-blue-800 border-blue-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}
                        >
                          <option value="Pending">Pending (0%)</option>
                          <option value="In progress">In progress</option>
                          <option value="Requires MHQ Intervention">Requires MHQ Intervention</option>
                          <option value="Resolved by MHQ">Resolved by MHQ (100%)</option>
                          <option value="Completed">Completed (100%)</option>
                        </select>

                        <span className="text-xs font-black text-slate-700">
                          {bottleneck.percentComplete}%
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${bottleneck.percentComplete}%` }}
                          className={`h-full transition-all duration-300 ${
                            norm === 'Completed'
                              ? 'bg-emerald-500'
                              : norm === 'In progress'
                              ? 'bg-blue-500'
                              : 'bg-amber-500'
                          }`}
                        />
                      </div>

                      {/* Quick Percentage Adjusters */}
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        {[0, 25, 50, 75, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => handlePercentChange(unit.id, bottleneck, pct)}
                            className={`px-1.5 py-0.5 text-[10px] font-black rounded transition-all cursor-pointer ${
                              bottleneck.percentComplete === pct
                                ? 'bg-orange-600 text-white shadow-xs'
                                : 'bg-white text-slate-600 hover:bg-orange-100 hover:text-orange-900 border border-slate-200'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium pt-1 border-t border-slate-200/50">
                        <span>Owner: {bottleneck.owner || 'Unit Team'}</span>
                        <span>{bottleneck.lastUpdated ? `Updated: ${bottleneck.lastUpdated}` : ''}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* 3. EVIDENCE APPROVALS TAB */}
      {activeTab === 'evidence' && (
        <EvidenceApprovalGrid
          units={units}
          onUpdateBottleneck={onUpdateBottleneck}
          currentUserRole={currentUser.role}
        />
      )}

      {/* 4. CATEGORIES & DEPARTMENTS MANAGEMENT TAB */}
      {activeTab === 'categories' && (
        <CategoryDeptManager
          currentUser={currentUser}
          units={units}
          onToast={(msg, type) => showNotify(type === 'error' ? 'error' : 'success', msg)}
        />
      )}

      {/* 5. MASTER DATABASE CONTROLS TAB */}
      {activeTab === 'database' && !isPresident && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <Database className="w-5 h-5 text-orange-600" />
            <h3 className="text-xl font-black text-slate-900">Master Database Controls & PostgreSQL Health</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">PostgreSQL Status</span>
              <p className="text-lg font-black text-emerald-600 mt-0.5">{dbHealth?.status === 'healthy' ? 'Connected & Synced' : 'Syncing'}</p>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">DB Latency</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">{dbHealth?.latencyMs || 2}ms</p>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Total Logged Units</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">{units.length}</p>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Registered Users</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">{dbHealth?.usersCount || 21}</p>
            </div>
          </div>

          {/* Danger Zone & Seeding */}
          <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <button
              onClick={onSeedAllUnits}
              className="px-4 py-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold border border-orange-200 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Populate All 14 Hospital Units with Baseline Data</span>
            </button>

            {currentUser?.email?.toLowerCase().includes('prabhanjan') || currentUser?.name?.toLowerCase().includes('prabhanjan') ? (
              <button
                onClick={onResetData}
                className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Full Database Reset to Initial State (Super Admin Prabhanjan Only)</span>
              </button>
            ) : (
              <div
                title="Only Super Administrator Prabhanjan has the exclusive authority to reset the database."
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-bold border border-slate-200 flex items-center gap-2 cursor-not-allowed select-none"
              >
                <Lock className="w-4 h-4 text-slate-400" />
                <span>Database Reset Restricted (Super Admin Prabhanjan Only)</span>
              </div>
            )}
          </div>

          {/* Master Production Credential Manager (Saravanan D & Prabhanjan Only) */}
          {isSmtpAdminEmail(currentUser.email) && (
            <div className="pt-6 border-t border-slate-100">
              <CredentialManager currentUser={currentUser} />
            </div>
          )}
        </div>
      )}

      {/* 6. AUDIT LOGS TAB */}
      {activeTab === 'activity' && !isPresident && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-orange-600" />
              <div>
                <h3 className="text-lg font-black text-slate-900">Hospital Operational Audit Log</h3>
                <p className="text-xs text-slate-500 font-medium">Real-time governance trail across all 14 hospital units</p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchAuditLogs}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Log</span>
            </button>
          </div>

          {logsLoading ? (
            <p className="text-xs text-slate-400 py-12 text-center">Loading audit records...</p>
          ) : logs.length === 0 ? (
            <p className="text-xs text-slate-400 py-12 text-center font-bold">No audit records logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs max-h-[700px] overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{l.action}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {l.userRole || 'System'}
                      </span>
                      {l.unitId && (
                        <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 text-[10px] font-bold">
                          {l.unitId}
                        </span>
                      )}
                    </div>
                    {l.details && (
                      <p className="text-slate-600 font-mono text-[11px] bg-slate-50 p-2 rounded-xl border border-slate-100 max-w-2xl break-all">
                        {typeof l.details === 'string' ? l.details : JSON.stringify(l.details)}
                      </p>
                    )}
                  </div>
                  <span className="text-slate-400 shrink-0 text-[11px] font-medium">
                    {new Date(l.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Comments Modal */}
      {activeCommentBottleneck && (
        <BottleneckCommentModal
          isOpen={Boolean(activeCommentBottleneck)}
          onClose={() => setActiveCommentBottleneck(null)}
          bottleneck={activeCommentBottleneck.bottleneck}
          currentUser={currentUser}
          onCommentAdded={(updated) => {
            onUpdateBottleneck(activeCommentBottleneck.unitId, updated.id, updated);
            setActiveCommentBottleneck({ unitId: activeCommentBottleneck.unitId, bottleneck: updated });
          }}
        />
      )}

      {/* Add Bottleneck Modal */}
      {isAddBottleneckModalOpen && (
        <AddBottleneckModal
          isOpen={isAddBottleneckModalOpen}
          onClose={() => setIsAddBottleneckModalOpen(false)}
          units={units}
          defaultUnitId={selectedUnitFilter !== 'ALL' ? selectedUnitFilter : (selectedUnitId || units[0]?.id)}
          onAdd={(newB, targetUnitId) => {
            const destUnit = targetUnitId || (selectedUnitFilter !== 'ALL' ? selectedUnitFilter : (selectedUnitId || units[0]?.id));
            if (destUnit && onAddBottleneck) {
              onAddBottleneck(destUnit, newB);
            }
            setIsAddBottleneckModalOpen(false);
          }}
        />
      )}

      {/* MHQ Person Email Redirect Modal */}
      {mhqRedirectTarget && (
        <MhqRedirectModal
          isOpen={Boolean(mhqRedirectTarget)}
          onClose={() => setMhqRedirectTarget(null)}
          unit={mhqRedirectTarget.unit}
          bottleneck={mhqRedirectTarget.bottleneck}
          currentUser={currentUser}
          onRedirected={(updated) => {
            onUpdateBottleneck(mhqRedirectTarget.unit.id, updated.id, updated);
          }}
        />
      )}

    </div>
  );
};
