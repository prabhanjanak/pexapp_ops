export type OpExBridgeEventType =
  | 'SANKARA_OP_EX_READY'
  | 'SANKARA_OP_EX_LOGOUT'
  | 'SANKARA_OP_EX_SWITCH_MODULE'
  | 'SANKARA_OP_EX_OPEN_USERS';

export interface OpExModulePart {
  id: string;
  label: string;
  category: 'core' | 'analytics' | 'governance' | 'admin';
}

export const OPEX_CANONICAL_ROUTE = '/kpidashboard';
export const OPEX_IFRAME_BASE = '/op-excellence/';

/**
 * Logical domain modules loaded inside Module 3 (mirrors the split TSX structure
 * of the 5S and Patient Experience modules while eliminating the 22K-line monolith).
 */
export const OPEX_CLIENT_MODULES: OpExModulePart[] = [
  { id: '01-state-sync', label: 'Core State & Live PostgreSQL Sync', category: 'core' },
  { id: '02-auth-notifications', label: 'Active Directory, SMTP & Notifications', category: 'core' },
  { id: '03-planner-navigation', label: 'Tasks & Action Tracker Navigation', category: 'governance' },
  { id: '04-users-audit', label: 'IAM & Audit Trails', category: 'admin' },
  { id: '05-dashboards-forecast', label: 'Network Matrix, All-KPI MoM & Forecast', category: 'analytics' },
  { id: '06-review-entry-units', label: '6-Slide Unit Review & Monthly Entry', category: 'analytics' },
  { id: '07-export-bestpractices-admin', label: 'PPTX Export, Best Practices & Admin Studio', category: 'admin' },
  { id: '08-historical-exec-planner', label: '5-Year Excel Engine & Executive Planner', category: 'governance' }
];
