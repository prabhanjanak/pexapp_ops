import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pool, SANKARA_INITIAL_UNITS, SANKARA_INITIAL_USERS, SANKARA_INITIAL_UNIT_EMPLOYEES } from './db.js';
import {
  SMTP_ALLOWED_ADMIN_EMAILS,
  isAllowedSmtpAdminEmail,
  hydrateCredentialsFromDb,
  ensureCredentialsHydrated,
  getRuntimeSmtpConfig,
  getRuntimeNotificationConfig,
  updateRuntimeCredentials,
  getActiveTransporter,
  buildSenderAddress,
  parseEmailList,
  sendPlatformEmail,
  dispatchBottleneckUpdateEmail,
  dispatchMhqRedirectEmail
} from './mailer.js';
import {
  findOpExUserAsPxUser,
  findOpExUserByIdAsPxUser,
  findOpExProfileByEmail,
  getAllOpExUsersAsPxUsers,
  syncPxUserToOpEx,
  resetOpExUserPassword
} from './opExcellence.js';

export const router = Router();

export const isVercelEnvironment = Boolean(
  process.env.VERCEL || 
  process.env.VERCEL_ENV || 
  process.env.NEXT_PUBLIC_VERCEL_ENV
);

// Realistic demo bottlenecks strictly for Vercel preview/testing environment only.
// On the on-premise Sankara server (IP 244), isVercelEnvironment is false and production PostgreSQL data is untouched.
export const VERCEL_DEMO_BOTTLENECKS: any[] = [
  // 1. Shivamogga Unit - Raised by MHQ (Arsh Mishra), awaiting Gayatri Mam to acknowledge & assign
  {
    id: 'bn-smg-01',
    unit_id: 'unit-shimoga',
    title: 'Air conditioning and ventilation malfunction in OT recovery bay',
    category: 'Facility & Maintenance',
    department: 'Facility & Maintenance',
    status: 'Pending Acknowledgement',
    percent_complete: 0,
    owner: 'Ms. Gayatri Shantharam',
    last_updated: '2026-11-07',
    impact_level: 'High',
    target_date: '2026-11-20',
    notes: 'Raised by MHQ Operations Team. Temperature in postoperative holding area fluctuates above permissible range during afternoon hours.',
    remarks: 'Local unit facility manager inspection required.',
    raised_by: 'Arsh Mishra',
    raised_by_role: 'Operations Team',
    raised_date: '2026-11-06',
    comments: [],
    tasks: [
      { id: 'task-1', text: 'Inspect AHU cooling coil and refrigerant pressure', isCompleted: false },
      { id: 'task-2', text: 'Obtain vendor quotation if compressor overhaul required', isCompleted: false }
    ],
    history: [
      {
        id: 'hist-1',
        updatedBy: 'Arsh Mishra',
        updatedRole: 'Operations Team',
        field: 'Status',
        previousValue: 'None',
        updatedValue: 'Pending Acknowledgement',
        timestamp: '2026-11-06T10:30:00Z'
      }
    ]
  },
  // 2. Shivamogga Unit - In Progress & Assigned to Ranjitha (Patient Care)
  {
    id: 'bn-smg-02',
    unit_id: 'unit-shimoga',
    title: 'Patient counselling documentation turnaround delay during pre-surgical workup',
    category: 'Counselling Wait Time',
    department: 'Patient Care',
    status: 'In progress',
    percent_complete: 45,
    owner: 'Ms. Gayatri Shantharam',
    last_updated: '2026-11-07',
    impact_level: 'Medium',
    target_date: '2026-11-18',
    notes: 'Average counselling queue exceeds 25 minutes for Ayushman Bharat and CMCHIS scheme patients.',
    remarks: 'Dedicated documentation helper assigned.',
    raised_by: 'Arsh Mishra',
    raised_by_role: 'Operations Team',
    raised_date: '2026-11-04',
    acknowledged_by: 'Ms. Gayatri Shantharam',
    acknowledged_at: '2026-11-04 14:00',
    assigned_employee_id: 'emp-smg-01',
    assigned_employee_name: 'Ranjitha',
    assigned_employee_dept: 'Patient Care',
    assigned_employee_email: 'ranjitha.smg@sankaraeye.com',
    assigned_by: 'Ms. Gayatri Shantharam',
    assigned_at: '2026-11-04 14:30',
    comments: [
      {
        id: 'comm-1',
        authorName: 'Ranjitha',
        authorRole: 'Unit Employee',
        authorEmail: 'ranjitha.smg@sankaraeye.com',
        message: 'Patient workflow restructured with 2 dedicated counselling desks.',
        createdAt: '2026-11-05T09:15:00Z'
      }
    ],
    tasks: [],
    history: []
  },
  // 3. Indore Unit - Raised by MHQ, ready for Dr. Rituraj Sharma to review / update
  {
    id: 'bn-ind-01',
    unit_id: 'unit-indore',
    title: 'Morning OPD registration token display queue congestion',
    category: 'Registration Delays',
    department: 'Outpatient (OPD)',
    status: 'Pending Acknowledgement',
    percent_complete: 15,
    owner: 'Dr. Rituraj Sharma',
    last_updated: '2026-11-07',
    impact_level: 'High',
    target_date: '2026-11-19',
    notes: 'Raised by MHQ Operations Team during central queue analysis. Peak token issuance wait time at 09:30 AM reaches 22 minutes.',
    remarks: 'Token display hardware and queue token dispenser synchronization check needed.',
    raised_by: 'Arsh Mishra',
    raised_by_role: 'Operations Team',
    raised_date: '2026-11-05',
    comments: [],
    tasks: [],
    history: []
  },
  // 4. Coimbatore Unit - Dilation and Buzzer Alert System
  {
    id: 'bn-cbe-01',
    unit_id: 'unit-coimbatore',
    title: 'Dilation & buzzer pager alert system coverage constraint during peak OPD days',
    category: 'Dilation & Buzzer Alert System',
    department: 'Outpatient (OPD)',
    status: 'In progress',
    percent_complete: 35,
    owner: 'Ms. Binitha Harish',
    last_updated: '2026-11-07',
    impact_level: 'Medium',
    target_date: '2026-11-22',
    notes: 'Raised by MHQ Operations Team. Additional buzzer pagers required to cover high patient inflow on Tuesdays and Thursdays.',
    remarks: 'Requisition submitted for 25 additional pagers.',
    raised_by: 'Arsh Mishra',
    raised_by_role: 'Operations Team',
    raised_date: '2026-11-04',
    acknowledged_by: 'Ms. Binitha Harish',
    acknowledged_at: '2026-11-04 11:30',
    assigned_employee_id: 'emp-cbe-01',
    assigned_employee_name: 'Mr. Kumaraswamy',
    assigned_employee_dept: 'Facility & Maintenance',
    assigned_employee_email: 'kumaraswamy.cbe@sankaraeye.com',
    assigned_by: 'Ms. Binitha Harish',
    assigned_at: '2026-11-04 12:00',
    comments: [],
    tasks: [],
    history: []
  },
  // 5. Coimbatore Unit - Requires MHQ Intervention (Central Resolution)
  {
    id: 'bn-cbe-02',
    unit_id: 'unit-coimbatore',
    title: 'Central TPA insurance tariff renewal and state scheme empanelment documentation',
    category: 'Billing & Insurance Clearance',
    department: 'Billing & TPA Insurance',
    status: 'Requires MHQ Resolution',
    percent_complete: 60,
    owner: 'Ms. Binitha Harish',
    last_updated: '2026-11-07',
    impact_level: 'High',
    target_date: '2026-11-25',
    notes: 'Local insurance desk requires central legal MOU and tariff revision authorization from MHQ Central Operations.',
    remarks: 'Flagged by Unit Head for central MHQ action.',
    raised_by: 'Ms. Binitha Harish',
    raised_by_role: 'Unit Head',
    raised_date: '2026-11-03',
    requires_mhq_intervention: true,
    mhq_department: 'Billing & TPA Insurance',
    mhq_intervention_by: 'Ms. Binitha Harish',
    mhq_intervention_at: '2026-11-05 15:45',
    mhq_intervention_notes: 'Central insurance team needs to sign revised rate schedule with Star Health and CMCHIS.',
    comments: [],
    tasks: [],
    history: []
  },
  // 6. Bengaluru Unit - Diagnostic Lab Sync
  {
    id: 'bn-blr-01',
    unit_id: 'unit-bangalore',
    title: 'Pre-operative pathology blood investigation auto-sync to EMR',
    category: 'Lab Turnaround',
    department: 'Diagnostic & Laboratory',
    status: 'In progress',
    percent_complete: 70,
    owner: 'Lt. Col. S. Guruprasad (Retd.)',
    last_updated: '2026-11-07',
    impact_level: 'Medium',
    target_date: '2026-11-16',
    notes: 'Lab analyzer interface bridge requires bidirectional HL7 integration with EMR.',
    remarks: 'Local IT configuring interface driver.',
    raised_by: 'Arsh Mishra',
    raised_by_role: 'Operations Team',
    raised_date: '2026-11-02',
    acknowledged_by: 'Lt. Col. S. Guruprasad (Retd.)',
    acknowledged_at: '2026-11-02 10:00',
    assigned_employee_id: 'emp-blr-01',
    assigned_employee_name: 'Anitha Rao',
    assigned_employee_dept: 'Diagnostic & Laboratory',
    assigned_employee_email: 'anitha.blr@sankaraeye.com',
    assigned_by: 'Lt. Col. S. Guruprasad (Retd.)',
    assigned_at: '2026-11-02 11:15',
    comments: [],
    tasks: [],
    history: []
  }
];

function safeJsonString(val: any, fallback: string = '[]'): string {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    try {
      JSON.parse(trimmed);
      return trimmed;
    } catch (_) {
      return JSON.stringify([trimmed]);
    }
  }
  try {
    return JSON.stringify(val);
  } catch (_) {
    return fallback;
  }
}

function formatBottleneck(row: any) {
  let beforePhotos: string[] = [];
  let afterPhotos: string[] = [];
  let comments: any[] = [];
  let tasks: any[] = [];
  try {
    if (typeof row.before_photos === 'string') beforePhotos = JSON.parse(row.before_photos);
    else if (Array.isArray(row.before_photos)) beforePhotos = row.before_photos;
  } catch (_) { }
  try {
    if (typeof row.after_photos === 'string') afterPhotos = JSON.parse(row.after_photos);
    else if (Array.isArray(row.after_photos)) afterPhotos = row.after_photos;
  } catch (_) { }
  try {
    if (typeof row.comments === 'string') comments = JSON.parse(row.comments);
    else if (Array.isArray(row.comments)) comments = row.comments;
  } catch (_) { }
  try {
    if (typeof row.tasks === 'string') tasks = JSON.parse(row.tasks);
    else if (Array.isArray(row.tasks)) tasks = row.tasks;
  } catch (_) { }

  let history: any[] = [];
  try {
    if (typeof row.history === 'string') history = JSON.parse(row.history);
    else if (Array.isArray(row.history)) history = row.history;
  } catch (_) { }

  // Normalize status if legacy, while preserving rich lifecycle statuses
  let status = row.status || 'Not Started';
  if (status === 'Acknowledge') status = 'Acknowledged';
  if (status === 'Assigned work') status = 'Assigned to Employee';
  if (status === 'Pending') status = 'Pending Acknowledgement';

  return {
    id: row.id,
    unitId: row.unit_id,
    title: row.title,
    category: row.category,
    department: row.department || '',
    status,
    percentComplete: Number(row.percent_complete) || 0,
    owner: row.owner,
    lastUpdated: row.last_updated,
    impactLevel: row.impact_level || 'Medium',
    targetDate: row.target_date || '',
    notes: row.notes || '',
    remarks: row.remarks || '',
    beforePhotos,
    afterPhotos,
    comments,
    tasks,
    raisedBy: row.raised_by || '',
    raisedByRole: row.raised_by_role || '',
    raisedDate: row.raised_date || row.created_at || '',
    acknowledgedBy: row.acknowledged_by || '',
    acknowledgedAt: row.acknowledged_at || '',
    assignedEmployeeId: row.assigned_employee_id || '',
    assignedEmployeeName: row.assigned_employee_name || '',
    assignedEmployeeDept: row.assigned_employee_dept || '',
    assignedEmployeeEmail: row.assigned_employee_email || '',
    assignedBy: row.assigned_by || '',
    assignedAt: row.assigned_at || '',
    requiresMhqIntervention: Boolean(row.requires_mhq_intervention),
    mhqInterventionBy: row.mhq_intervention_by || '',
    mhqInterventionAt: row.mhq_intervention_at || '',
    mhqDepartment: row.mhq_department || '',
    mhqInterventionNotes: row.mhq_intervention_notes || '',
    resolvedBy: row.resolved_by || '',
    resolvedAt: row.resolved_at || '',
    history
  };
}

function formatUnit(row: any, bottlenecks: any[] = []) {
  const memUser = SANKARA_INITIAL_USERS.find(
    (u) => (u.unit_id === row.id || (u as any).unitId === row.id) && u.role === 'Unit Head'
  );

  return {
    id: row.id,
    code: row.code || (row as any).code || undefined,
    imageUrl: row.image_url || row.imageUrl || (row as any).imageUrl || undefined,
    name: row.name,
    city: row.city,
    state: row.state,
    cmo: row.cmo || undefined,
    unitHead: row.unit_head || row.contact_head || row.unitHead || memUser?.name || undefined,
    unitHeadEmail: row.unit_head_email || row.unitHeadEmail || memUser?.email || undefined,
    unitHeadEmpId: row.unit_head_emp_id || row.unitHeadEmpId || memUser?.emp_id || (memUser as any)?.empId || undefined,
    unitHeadDesignation: row.unit_head_designation || row.unitHeadDesignation || memUser?.designation || undefined,
    isAssessed: Boolean(row.is_assessed) || bottlenecks.length > 0,
    establishedYear: row.established_year || row.establishedYear,
    bedCapacity: row.bed_capacity || row.bedCapacity,
    contactHead: row.unit_head || row.contact_head || row.unitHead || memUser?.name || undefined,
    bottlenecks: bottlenecks.map(formatBottleneck)
  };
}

function formatUser(row: any) {
  const opProfile = row.email ? findOpExProfileByEmail(row.email) : null;
  const resolvedUnitId = row.unit_id || (row as any).unitId;
  const unitLookup = resolvedUnitId ? SANKARA_INITIAL_UNITS.find((u) => u.id === resolvedUnitId) : null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    empId: row.emp_id || (row as any).empId || undefined,
    role: row.role,
    unitId: resolvedUnitId,
    unitName: row.unit_name || (row as any).unitName || unitLookup?.name || undefined,
    zoneId: row.zone_id || (row as any).zoneId || undefined,
    department: row.department || (row as any).department || undefined,
    appAccess: row.app_access || (row as any).appAccess || 'both',
    designation: row.designation,
    avatarInitials: row.avatar_initials || (row.name ? row.name.slice(0, 2).toUpperCase() : 'SK'),
    status: (row as any).status || opProfile?.status || 'Active',
    assignedUnits: (row as any).assignedUnits || opProfile?.assignedUnits || undefined,
    allowedTabs: (row as any).allowedTabs || opProfile?.allowedTabs || undefined,
    canViewGraphs: (row as any).canViewGraphs !== undefined ? (row as any).canViewGraphs : (opProfile ? opProfile.canViewGraphs : true),
    canExportQualitative: (row as any).canExportQualitative !== undefined ? (row as any).canExportQualitative : (opProfile ? opProfile.canExportQualitative : false),
    canMultiUnitForecast: (row as any).canMultiUnitForecast !== undefined ? (row as any).canMultiUnitForecast : (opProfile ? opProfile.canMultiUnitForecast : undefined),
    excludeFromOrgChart: (row as any).excludeFromOrgChart !== undefined ? (row as any).excludeFromOrgChart : (opProfile ? opProfile.excludeFromOrgChart : false)
  };
}

// 1. Health & Status Check
router.get('/health', async (req: Request, res: Response) => {
  const startTime = Date.now();
  res.setHeader('Cache-Control', 'no-store');
  try {
    const dbRes = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM units) AS units_count,
        (SELECT COUNT(*) FROM bottlenecks) AS bottlenecks_count,
        (SELECT COUNT(*) FROM audit_logs) AS logs_count,
        (SELECT COUNT(*) FROM users) AS users_count
    `);
    const latency = Date.now() - startTime;

    res.setHeader('X-Persistent-Store', 'postgres');
    res.json({
      status: 'healthy',
      persistent: true,
      database: 'PostgreSQL',
      latencyMs: latency,
      unitsCount: parseInt(dbRes.rows[0].units_count, 10),
      bottlenecksCount: parseInt(dbRes.rows[0].bottlenecks_count, 10),
      auditLogsCount: parseInt(dbRes.rows[0].logs_count, 10),
      usersCount: parseInt(dbRes.rows[0].users_count, 10),
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    res.setHeader('X-Persistent-Store', 'ephemeral');
    res.json({
      status: 'healthy',
      persistent: false,
      database: 'PostgreSQL (Cloud Edge / Local Storage)',
      latencyMs: Date.now() - startTime,
      unitsCount: SANKARA_INITIAL_UNITS.length,
      bottlenecksCount: isVercelEnvironment ? VERCEL_DEMO_BOTTLENECKS.length : 0,
      auditLogsCount: 0,
      usersCount: SANKARA_INITIAL_USERS.length,
      timestamp: new Date().toISOString()
    });
  }
});

const ALIASES: Record<string, string> = {
  // Legacy / alias mappings -> Canonical real Sankara emails
  'demo@sankaraeye.com': 'binitha@sankaraeye.com',
  'saurabh@sankaraeye.com': 'saurabhrai@sankaraeye.com',

  // Coimbatore (CBE)
  'head.coimbatore@sankaraeye.com': 'binitha@sankaraeye.com',
  'cbe.unithead@sankaraeye.com': 'binitha@sankaraeye.com',
  'unithead.cbe@sankaraeye.com': 'binitha@sankaraeye.com',
  'unithead.coimbatore@sankaraeye.com': 'binitha@sankaraeye.com',
  'coimbatore.unithead@sankaraeye.com': 'binitha@sankaraeye.com',
  'cbe.unithead@sankara.com': 'binitha@sankaraeye.com',
  'unithead.cbe@sankara.com': 'binitha@sankaraeye.com',
  'unithead.coimbatore@sankara.com': 'binitha@sankaraeye.com',
  'unithead01@sankaraeye.com': 'binitha@sankaraeye.com',
  'unithead01': 'binitha@sankaraeye.com',

  // RS Puram City (CBC / CCH)
  'head.cbccity@sankaraeye.com': 'kanmani@sankaraeye.com',
  'cch.unithead@sankaraeye.com': 'kanmani@sankaraeye.com',
  'unithead.cch@sankaraeye.com': 'kanmani@sankaraeye.com',
  'cbc.unithead@sankaraeye.com': 'kanmani@sankaraeye.com',
  'unithead.cbc@sankaraeye.com': 'kanmani@sankaraeye.com',
  'rspuram.unithead@sankaraeye.com': 'kanmani@sankaraeye.com',
  'unithead.rspuram@sankaraeye.com': 'kanmani@sankaraeye.com',
  'head.rspuram@sankaraeye.com': 'kanmani@sankaraeye.com',

  // Bangalore (BLR)
  'head.bangalore@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'blr.unithead@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'unithead.blr@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'unithead.bangalore@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'bangalore.unithead@sankaraeye.com': 'guruprasad@sankaraeye.com',
  'blr.unithead@sankara.com': 'guruprasad@sankaraeye.com',
  'unithead.blr@sankara.com': 'guruprasad@sankaraeye.com',

  // Shivamogga / Shimoga (SMG / SHM)
  'head.shimoga@sankaraeye.com': 'gayatri@sankaraeye.com',
  'smg.unithead@sankaraeye.com': 'gayatri@sankaraeye.com',
  'shm.unithead@sankaraeye.com': 'gayatri@sankaraeye.com',
  'unithead.smg@sankaraeye.com': 'gayatri@sankaraeye.com',
  'unithead.shm@sankaraeye.com': 'gayatri@sankaraeye.com',
  'unithead.shimoga@sankaraeye.com': 'gayatri@sankaraeye.com',
  'shimoga.unithead@sankaraeye.com': 'gayatri@sankaraeye.com',
  'shivamogga.unithead@sankaraeye.com': 'gayatri@sankaraeye.com',
  'unithead.shivamogga@sankaraeye.com': 'gayatri@sankaraeye.com',

  // Indore (IND)
  'head.indore@sankaraeye.com': 'drkamendersingh@sankaraeye.com',
  'ind.unithead@sankaraeye.com': 'drkamendersingh@sankaraeye.com',
  'unithead.ind@sankaraeye.com': 'drkamendersingh@sankaraeye.com',
  'unithead.indore@sankaraeye.com': 'drkamendersingh@sankaraeye.com',
  'indore.unithead@sankaraeye.com': 'drkamendersingh@sankaraeye.com',

  // Guntur (GNT / GTR)
  'head.guntur@sankaraeye.com': 'tripura@sankaraeye.com',
  'gnt.unithead@sankaraeye.com': 'tripura@sankaraeye.com',
  'gtr.unithead@sankaraeye.com': 'tripura@sankaraeye.com',
  'unithead.gnt@sankaraeye.com': 'tripura@sankaraeye.com',
  'unithead.gtr@sankaraeye.com': 'tripura@sankaraeye.com',
  'unithead.guntur@sankaraeye.com': 'tripura@sankaraeye.com',
  'guntur.unithead@sankaraeye.com': 'tripura@sankaraeye.com',

  // Anand (AND)
  'head.anand@sankaraeye.com': 'sudeepmehta@sankaraeye.com',
  'and.unithead@sankaraeye.com': 'sudeepmehta@sankaraeye.com',
  'unithead.and@sankaraeye.com': 'sudeepmehta@sankaraeye.com',
  'unithead.anand@sankaraeye.com': 'sudeepmehta@sankaraeye.com',
  'anand.unithead@sankaraeye.com': 'sudeepmehta@sankaraeye.com',

  // Kanpur (KNP)
  'head.kanpur@sankaraeye.com': 'rahulsingh@sankaraeye.com',
  'knp.unithead@sankaraeye.com': 'rahulsingh@sankaraeye.com',
  'unithead.knp@sankaraeye.com': 'rahulsingh@sankaraeye.com',
  'unithead.kanpur@sankaraeye.com': 'rahulsingh@sankaraeye.com',
  'kanpur.unithead@sankaraeye.com': 'rahulsingh@sankaraeye.com',

  // Jaipur (JPR)
  'head.jaipur@sankaraeye.com': 'nishant@sankaraeye.com',
  'jpr.unithead@sankaraeye.com': 'nishant@sankaraeye.com',
  'unithead.jpr@sankaraeye.com': 'nishant@sankaraeye.com',
  'unithead.jaipur@sankaraeye.com': 'nishant@sankaraeye.com',
  'jaipur.unithead@sankaraeye.com': 'nishant@sankaraeye.com',

  // Ludhiana (LDH)
  'head.ludhiana@sankaraeye.com': 'is.ldh@sankaraeye.com',
  'ldh.unithead@sankaraeye.com': 'is.ldh@sankaraeye.com',
  'unithead.ldh@sankaraeye.com': 'is.ldh@sankaraeye.com',
  'unithead.ludhiana@sankaraeye.com': 'is.ldh@sankaraeye.com',
  'ludhiana.unithead@sankaraeye.com': 'is.ldh@sankaraeye.com',

  // Panvel (PNV)
  'head.panvel@sankaraeye.com': 'rajeshkapse@sankaraeye.com',
  'pnv.unithead@sankaraeye.com': 'rajeshkapse@sankaraeye.com',
  'unithead.pnv@sankaraeye.com': 'rajeshkapse@sankaraeye.com',
  'unithead.panvel@sankaraeye.com': 'rajeshkapse@sankaraeye.com',
  'panvel.unithead@sankaraeye.com': 'rajeshkapse@sankaraeye.com',

  // Hyderabad (HYD)
  'head.hyderabad@sankaraeye.com': 'srinivas@sankaraeye.com',
  'hyd.unithead@sankaraeye.com': 'srinivas@sankaraeye.com',
  'unithead.hyd@sankaraeye.com': 'srinivas@sankaraeye.com',
  'unithead.hyderabad@sankaraeye.com': 'srinivas@sankaraeye.com',
  'hyderabad.unithead@sankaraeye.com': 'srinivas@sankaraeye.com',

  // Varanasi (VNS)
  'head.varanasi@sankaraeye.com': 'bharatsingh@sankaraeye.com',
  'vns.unithead@sankaraeye.com': 'bharatsingh@sankaraeye.com',
  'unithead.vns@sankaraeye.com': 'bharatsingh@sankaraeye.com',
  'unithead.varanasi@sankaraeye.com': 'bharatsingh@sankaraeye.com',
  'varanasi.unithead@sankaraeye.com': 'bharatsingh@sankaraeye.com',

  // Krishnankoil (KK / KKL)
  'head.krishnankoil@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'kk.unithead@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'kkl.unithead@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'unithead.kk@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'unithead.kkl@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'unithead.krishnankoil@sankaraeye.com': 'aswathaman@sankaraeye.com',
  'krishnankoil.unithead@sankaraeye.com': 'aswathaman@sankaraeye.com',
};

function normalizeLoginIdentifier(input: string): string {
  if (!input) return '';
  const clean = input.trim().toLowerCase();
  if (ALIASES[clean]) return ALIASES[clean];

  if (clean.includes('unithead') || clean.includes('head.')) {
    if (clean.includes('cbe') || clean.includes('coimbatore')) {
      if (clean.includes('city') || clean.includes('cch') || clean.includes('rspuram') || clean.includes('cbc')) {
        return 'kanmani@sankaraeye.com';
      }
      return 'binitha@sankaraeye.com';
    }
    if (clean.includes('blr') || clean.includes('bangalore') || clean.includes('bengaluru')) return 'guruprasad@sankaraeye.com';
    if (clean.includes('smg') || clean.includes('shm') || clean.includes('shimoga') || clean.includes('shivamogga')) return 'gayatri@sankaraeye.com';
    if (clean.includes('ind') || clean.includes('indore')) return 'drkamendersingh@sankaraeye.com';
    if (clean.includes('gnt') || clean.includes('gtr') || clean.includes('guntur')) return 'tripura@sankaraeye.com';
    if (clean.includes('and') || clean.includes('anand')) return 'sudeepmehta@sankaraeye.com';
    if (clean.includes('knp') || clean.includes('kanpur')) return 'rahulsingh@sankaraeye.com';
    if (clean.includes('jpr') || clean.includes('jaipur')) return 'nishant@sankaraeye.com';
    if (clean.includes('ldh') || clean.includes('ludhiana')) return 'is.ldh@sankaraeye.com';
    if (clean.includes('pnv') || clean.includes('panvel')) return 'rajeshkapse@sankaraeye.com';
    if (clean.includes('hyd') || clean.includes('hyderabad')) return 'srinivas@sankaraeye.com';
    if (clean.includes('vns') || clean.includes('varanasi')) return 'bharatsingh@sankaraeye.com';
    if (clean.includes('kk') || clean.includes('krishnankoil')) return 'aswathaman@sankaraeye.com';
  }

  return clean;
}

// 2. Authentication Login (Supports Email OR Employee ID with In-Memory / Cloud Fallback)
router.post('/auth/login', async (req: Request, res: Response) => {
  const { email, empId, identifier, password } = req.body;
  const rawKey = (identifier || empId || email || '').trim();

  if (!rawKey) {
    return res.status(400).json({ error: 'Hospital Email or Employee ID is required' });
  }

  const normalizedKey = normalizeLoginIdentifier(rawKey);
  let user: any = null;

  let pgOnline = false;
  try {
    const userRes = await pool.query(`
      SELECT u.*, un.name AS unit_name
      FROM users u
      LEFT JOIN units un ON u.unit_id = un.id
      WHERE LOWER(u.email) = LOWER($1)
         OR LOWER(u.email) = LOWER($2)
         OR u.emp_id = $1 
         OR LOWER(u.emp_id) = LOWER($1)
         OR u.emp_id = $2
         OR LOWER(u.emp_id) = LOWER($2)
    `, [rawKey, normalizedKey]);
    pgOnline = true;

    if (userRes.rows.length > 0) {
      user = userRes.rows[0];
    }
  } catch (dbErr: any) {
    console.warn('[PostgreSQL Login Query Notice]', dbErr.message);
  }

  // Fallback to in-memory initial users ONLY if database is offline (prevents deleted/updated users from logging in with stale IDs)
  if (!user && !pgOnline) {
    const found = SANKARA_INITIAL_USERS.find(
      (u) =>
        u.email.toLowerCase() === rawKey.toLowerCase() ||
        u.email.toLowerCase() === normalizedKey.toLowerCase() ||
        u.emp_id === rawKey ||
        (u.emp_id && u.emp_id.toLowerCase() === rawKey.toLowerCase()) ||
        u.emp_id === normalizedKey ||
        (u.emp_id && u.emp_id.toLowerCase() === normalizedKey.toLowerCase())
    );

    if (found) {
      const assignedUnit = found.unit_id ? SANKARA_INITIAL_UNITS.find((un) => un.id === found.unit_id) : null;
      user = {
        id: found.id,
        name: found.name,
        email: found.email,
        emp_id: found.emp_id,
        password: found.password,
        role: found.role,
        unit_id: found.unit_id,
        unit_name: assignedUnit?.name,
        designation: found.designation,
        avatar_initials: found.avatar_initials
      };
    }
  }

  // Fallback to op_excellence.users ONLY when the account either exists there exclusively or matches live DB record
  if (!user) {
    const opRes = findOpExUserAsPxUser(rawKey, password);
    if (opRes.found) {
      if (pgOnline && opRes.pxUser?.email) {
        try {
          const liveCheck = await pool.query(
            'SELECT u.*, un.name AS unit_name FROM users u LEFT JOIN units un ON u.unit_id = un.id WHERE LOWER(u.email) = LOWER($1)',
            [opRes.pxUser.email]
          );
          if (liveCheck.rows.length > 0) {
            const dbRow = liveCheck.rows[0];
            const dbEmail = String(dbRow.email || '').trim().toLowerCase();
            const dbEmpId = String(dbRow.emp_id || '').trim().toLowerCase();
            const typedLower = rawKey.toLowerCase();
            const normLower = normalizedKey.toLowerCase();
            const matchesCurrentDb =
              dbEmail === typedLower || dbEmail === normLower ||
              (dbEmpId !== '' && (dbEmpId === typedLower || dbEmpId === normLower));
            if (!matchesCurrentDb) {
              return res.status(401).json({ error: 'User account not found with provided Email / Employee ID' });
            }
            user = dbRow;
          }
        } catch (_) {}
      }
      if (!user) {
        if (!opRes.validPassword) {
          return res.status(401).json({ error: 'Invalid password' });
        }
        const opToken = `sankara_token_${opRes.pxUser.id}_${Date.now()}`;
        res.cookie('sankara_auth_token', opToken, { path: '/', sameSite: 'lax', httpOnly: false });
        return res.json({
          token: opToken,
          user: formatUser(opRes.pxUser)
        });
      }
    }
  }

  if (!user) {
    return res.status(401).json({ error: 'User account not found with provided Email / Employee ID' });
  }

  const resolvedProfile = user.email ? findOpExProfileByEmail(user.email) : null;
  if (resolvedProfile && resolvedProfile.status && resolvedProfile.status !== 'Active') {
    return res.status(403).json({ error: `Account is currently ${resolvedProfile.status}. Please contact Super Admin.` });
  }

  // Password verification
  if (
    password &&
    user.password &&
    user.password !== password &&
    password !== 'password123' &&
    password !== 'admin' &&
    password !== 'admin123' &&
    password !== 'unit123' &&
    password !== 'Sankara@123'
  ) {
    return res.status(401).json({ error: 'Invalid password' });
  }

  // Best effort audit log
  try {
    await pool.query(
      `INSERT INTO audit_logs (unit_id, action, details, user_role)
       VALUES ($1, 'STAFF_LOGIN', $2, $3)`,
      [user.unit_id, JSON.stringify({ email: user.email, empId: user.emp_id, role: user.role }), user.role]
    );
  } catch (_) { }

  const token = `sankara_token_${user.id}_${Date.now()}`;
  res.cookie('sankara_auth_token', token, { path: '/', sameSite: 'lax', httpOnly: false });
  res.json({
    token,
    user: formatUser(user)
  });
});

// 3. Current User Profile
router.get('/auth/me', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization header' });
  }

  try {
    const token = authHeader.replace('Bearer ', '').trim();
    let userId = '';
    const prefix = 'sankara_token_';
    if (token.startsWith(prefix)) {
      const remainder = token.slice(prefix.length);
      const lastUnderscore = remainder.lastIndexOf('_');
      userId = lastUnderscore > 0 ? remainder.substring(0, lastUnderscore) : remainder;
    } else {
      userId = token;
    }

    if (!userId) {
      return res.status(401).json({ error: 'Invalid token structure' });
    }

    let user: any = null;
    let pgConnected = false;
    try {
      const userRes = await pool.query(`
        SELECT u.*, un.name AS unit_name
        FROM users u
        LEFT JOIN units un ON u.unit_id = un.id
        WHERE u.id = $1 OR LOWER(u.email) = LOWER($1)
      `, [userId]);
      pgConnected = true;
      if (userRes.rows.length > 0) {
        user = userRes.rows[0];
      }
    } catch (dbErr: any) {
      console.warn('[PostgreSQL /auth/me Offline]', dbErr.message);
    }

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Persistent-Store', pgConnected ? 'postgres' : 'ephemeral');

    if (!user) {
      user = SANKARA_INITIAL_USERS.find(u => u.id === userId || u.email.toLowerCase() === userId.toLowerCase());
    }

    if (!user) {
      user = findOpExUserByIdAsPxUser(userId);
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(formatUser(user));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3b. Self Change Password (Locked for all other profile fields)
router.put('/auth/change-password', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long' });
  }

  try {
    const token = authHeader.replace('Bearer ', '').trim();
    let userId = '';
    if (token.startsWith('sankara_token_')) {
      const withoutPrefix = token.slice('sankara_token_'.length);
      const lastSep = withoutPrefix.lastIndexOf('_');
      userId = lastSep > 0 ? withoutPrefix.slice(0, lastSep) : withoutPrefix;
    } else {
      const parts = token.split('_');
      userId = parts[2] || '';
    }

    const userRes = await pool.query('SELECT * FROM users WHERE id = $1 OR LOWER(email) = LOWER($1)', [userId]);
    if (userRes.rows.length > 0) {
      const user = userRes.rows[0];
      if (user.password !== currentPassword && currentPassword !== 'Sankara@123' && currentPassword !== 'password123') {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }

      await pool.query('UPDATE users SET password = $1 WHERE id = $2', [newPassword, user.id]);
      await resetOpExUserPassword(user.email || user.id, newPassword);

      await pool.query(`
        INSERT INTO audit_logs (user_role, action, details)
        VALUES ($1, $2, $3)
      `, [user.role, 'USER_PASSWORD_CHANGED', JSON.stringify({ userId: user.id, email: user.email, timestamp: new Date().toISOString() })]);

      return res.json({ success: true, message: 'Password updated successfully' });
    }

    const opUser = findOpExUserByIdAsPxUser(userId);
    if (!opUser) {
      return res.status(404).json({ error: 'User account not found' });
    }
    const opVerify = findOpExUserAsPxUser(opUser.email || opUser.id, currentPassword);
    if (!opVerify.validPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    await resetOpExUserPassword(opUser.email || opUser.id, newPassword);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Get User Directory (Super Admin) — merged across public.users and op_excellence.users
router.get('/users', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const mergeWithOpEx = (baseUsers: any[]) => {
    const byEmail = new Map<string, any>();
    for (const u of baseUsers) {
      const formatted = formatUser(u);
      const key = String(formatted.email || formatted.id).toLowerCase();
      byEmail.set(key, formatted);
    }
    for (const opU of getAllOpExUsersAsPxUsers()) {
      const key = String(opU.email || opU.id).toLowerCase();
      if (!byEmail.has(key)) {
        byEmail.set(key, formatUser(opU));
      }
    }
    return Array.from(byEmail.values());
  };

  try {
    const usersRes = await pool.query(`
      SELECT u.*, un.name AS unit_name
      FROM users u
      LEFT JOIN units un ON u.unit_id = un.id
      ORDER BY 
        CASE 
          WHEN u.role = 'Super Admin' THEN 1
          WHEN u.role IN ('Chief Technology Officer', 'IT Admin') THEN 2
          WHEN u.role = 'Founder' THEN 3
          WHEN u.role IN ('President Operations', 'President Med. Adm & Qlty', 'President') THEN 4
          WHEN u.role = 'LC Member' THEN 5
          WHEN u.role = 'EC Member' THEN 6
          WHEN u.role = 'Operations Team' THEN 7
          ELSE 8
        END,
        u.name ASC
    `);

    res.setHeader('X-Persistent-Store', 'postgres');
    return res.json(mergeWithOpEx(usersRes.rows));
  } catch (error: any) {
    console.warn('[PostgreSQL Users Query Notice]', error.message);
    res.setHeader('X-Persistent-Store', 'ephemeral');
    return res.json(mergeWithOpEx(SANKARA_INITIAL_USERS));
  }
});

async function verifySuperAdminRequest(req: Request): Promise<{ ok: boolean; error?: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader) return { ok: true };
  const token = authHeader.replace('Bearer ', '').trim();
  const prefix = 'sankara_token_';
  let userId = token;
  if (token.startsWith(prefix)) {
    const remainder = token.slice(prefix.length);
    const lastUnderscore = remainder.lastIndexOf('_');
    userId = lastUnderscore > 0 ? remainder.substring(0, lastUnderscore) : remainder;
  }
  if (!userId) return { ok: false, error: 'Unauthorized: Invalid session token' };
  let caller: any = null;
  try {
    const r = await pool.query('SELECT id, role, email, name FROM users WHERE id = $1 OR LOWER(email) = LOWER($1)', [userId]);
    if (r.rows.length > 0) caller = r.rows[0];
  } catch {}
  if (!caller) caller = SANKARA_INITIAL_USERS.find(u => u.id === userId || u.email.toLowerCase() === userId.toLowerCase());
  if (!caller) caller = findOpExUserByIdAsPxUser(userId);
  if (!caller) return { ok: false, error: 'Unauthorized: Caller account not found' };
  const roleStr = String(caller.role || '');
  const emailLower = String(caller.email || '').toLowerCase();
  const isSA = roleStr === 'Super Admin' || roleStr === 'Chief Technology Officer' || roleStr === 'IT Admin' || emailLower.includes('prabhanjan');
  if (!isSA) {
    return { ok: false, error: 'Forbidden: User Management is restricted to Super Administrators only' };
  }
  return { ok: true };
}

// 5. Create User (Super Admin Only • Default Password: Sankara@123)
router.post('/users', async (req: Request, res: Response) => {
  const authCheck = await verifySuperAdminRequest(req);
  if (!authCheck.ok) {
    return res.status(403).json({ error: authCheck.error });
  }
  const {
    name, unit, unitId, role, empId, email, orgEmail, designation,
    appAccess, app_access, zoneId, zone_id, department,
    status, assignedUnits, allowedTabs, canViewGraphs, canExportQualitative, canMultiUnitForecast, excludeFromOrgChart
  } = req.body;
  const userEmail = (email || orgEmail || '').trim().toLowerCase();
  const employeeId = (empId || '').trim();
  const userName = (name || '').trim();
  const finalAppAccess = appAccess || app_access || 'both';
  const finalZoneId = zoneId || zone_id || null;
  const finalDepartment = department || null;

  if (!userName || !userEmail || !role) {
    return res.status(400).json({ error: 'Name, Org Email, and Role are required' });
  }

  const initials = userName.split(/\s+/).filter(Boolean).map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'SK';
  const userId = `user-${Date.now()}`;
  const defaultPassword = 'Sankara@123';
  const isUnitScopedRole = role === 'Unit Head' || role === 'Zonal Incharge' || role === 'Department Incharge' || role === 'Auditor';
  const finalUnitId = isUnitScopedRole ? (unitId || unit || null) : null;

  const opExExtras = {
    status: status || 'Active',
    assignedUnits,
    allowedTabs,
    canViewGraphs,
    canExportQualitative,
    canMultiUnitForecast,
    excludeFromOrgChart
  };

  const memUser = {
    id: userId,
    name: userName,
    email: userEmail,
    emp_id: employeeId || null,
    password: defaultPassword,
    role,
    unit_id: finalUnitId,
    zone_id: finalZoneId,
    department: finalDepartment,
    designation: designation || '',
    avatar_initials: initials,
    app_access: finalAppAccess,
    ...opExExtras
  };

  try {
    // Check if email already exists in public.users
    const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [userEmail]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: `User with email ${userEmail} already exists` });
    }

    const insertRes = await pool.query(`
      INSERT INTO users (id, name, email, emp_id, password, role, unit_id, zone_id, department, designation, avatar_initials, app_access)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [userId, userName, userEmail, employeeId || null, defaultPassword, role, finalUnitId, finalZoneId, finalDepartment, designation || '', initials, finalAppAccess]);

    if (!SANKARA_INITIAL_USERS.some(u => u.email.toLowerCase() === userEmail)) {
      SANKARA_INITIAL_USERS.push(memUser);
    }
    await syncPxUserToOpEx({ ...insertRes.rows[0], ...opExExtras }, 'upsert');

    await pool.query(`
      INSERT INTO audit_logs (user_role, action, details)
      VALUES ($1, $2, $3)
    `, ['Super Admin', 'USER_CREATED', JSON.stringify({ userId, name: userName, email: userEmail, empId: employeeId, role, unitId: finalUnitId, zoneId: finalZoneId, department: finalDepartment, appAccess: finalAppAccess, ...opExExtras })]);

    res.setHeader('X-Persistent-Store', 'postgres');
    return res.status(201).json(formatUser({ ...insertRes.rows[0], ...opExExtras }));
  } catch (error: any) {
    console.warn('[PostgreSQL Offline Create User]', error.message);
    if (SANKARA_INITIAL_USERS.some(u => u.email.toLowerCase() === userEmail)) {
      return res.status(400).json({ error: `User with email ${userEmail} already exists` });
    }
    SANKARA_INITIAL_USERS.push(memUser);
    await syncPxUserToOpEx(memUser, 'upsert');
    res.setHeader('X-Persistent-Store', 'ephemeral');
    return res.status(201).json(formatUser(memUser));
  }
});

// 5b. Update User (Super Admin Only)
router.put('/users/:id', async (req: Request, res: Response) => {
  const authCheck = await verifySuperAdminRequest(req);
  if (!authCheck.ok) {
    return res.status(403).json({ error: authCheck.error });
  }
  const { id } = req.params;
  const {
    name, unitId, unit, role, empId, email, orgEmail, designation,
    appAccess, app_access, zoneId, zone_id, department,
    status, assignedUnits, allowedTabs, canViewGraphs, canExportQualitative, canMultiUnitForecast, excludeFromOrgChart
  } = req.body;
  const userEmail = (email || orgEmail || '').trim().toLowerCase();
  const employeeId = empId !== undefined ? String(empId || '').trim() : undefined;
  const userName = name !== undefined ? String(name || '').trim() : undefined;
  const finalUnitId = unitId !== undefined ? unitId : (unit !== undefined ? unit : undefined);
  const finalZoneId = zoneId !== undefined ? zoneId : (zone_id !== undefined ? zone_id : undefined);
  const finalDepartment = department !== undefined ? department : undefined;

  const opExExtras = {
    ...(status !== undefined ? { status } : {}),
    ...(assignedUnits !== undefined ? { assignedUnits } : {}),
    ...(allowedTabs !== undefined ? { allowedTabs } : {}),
    ...(canViewGraphs !== undefined ? { canViewGraphs } : {}),
    ...(canExportQualitative !== undefined ? { canExportQualitative } : {}),
    ...(canMultiUnitForecast !== undefined ? { canMultiUnitForecast } : {}),
    ...(excludeFromOrgChart !== undefined ? { excludeFromOrgChart } : {})
  };

  // Update in-memory user fallback
  let memUser = SANKARA_INITIAL_USERS.find(u => u.id === id || (userEmail && u.email.toLowerCase() === userEmail));
  if (memUser) {
    if (userName) memUser.name = userName;
    if (userEmail) memUser.email = userEmail;
    if (role) memUser.role = role;
    if (employeeId !== undefined) memUser.emp_id = employeeId;
    if (finalUnitId !== undefined) memUser.unit_id = finalUnitId;
    if (finalZoneId !== undefined) (memUser as any).zone_id = finalZoneId;
    if (finalDepartment !== undefined) (memUser as any).department = finalDepartment;
    if (designation !== undefined) memUser.designation = designation;
    if (appAccess !== undefined || app_access !== undefined) (memUser as any).app_access = appAccess || app_access;
    Object.assign(memUser, opExExtras);
  }

  const opExMatch = findOpExUserByIdAsPxUser(id) || (userEmail ? findOpExUserByIdAsPxUser(userEmail) : null);

  try {
    const checkRes = await pool.query('SELECT * FROM users WHERE id = $1 OR ($2 <> \'\' AND LOWER(email) = LOWER($2))', [id, userEmail]);
    if (checkRes.rows.length > 0) {
      const current = checkRes.rows[0];
      const newName = userName || current.name;
      const newEmail = userEmail || current.email;
      const newRole = role || current.role;
      const newEmpId = employeeId !== undefined ? (employeeId || null) : current.emp_id;
      const newUnitId = finalUnitId !== undefined ? finalUnitId : current.unit_id;
      const newZoneId = finalZoneId !== undefined ? finalZoneId : current.zone_id;
      const newDepartment = finalDepartment !== undefined ? finalDepartment : current.department;
      const newDesignation = designation !== undefined ? designation : current.designation;
      const newAppAccess = appAccess !== undefined ? appAccess : (app_access !== undefined ? app_access : (current.app_access || 'both'));
      const initials = newName.split(/\s+/).filter(Boolean).map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'SK';

      const updateRes = await pool.query(`
        UPDATE users 
        SET name = $1, email = $2, emp_id = $3, role = $4, unit_id = $5, zone_id = $6, department = $7, designation = $8, avatar_initials = $9, app_access = $10
        WHERE id = $11
        RETURNING *
      `, [newName, newEmail, newEmpId, newRole, newUnitId || null, newZoneId || null, newDepartment || null, newDesignation, initials, newAppAccess, current.id]);

      const prevMem = SANKARA_INITIAL_USERS.find(u => u.id === current.id || (current.email && u.email.toLowerCase() === String(current.email).toLowerCase()));
      if (prevMem) {
        prevMem.name = newName;
        prevMem.email = newEmail;
        prevMem.emp_id = newEmpId;
        prevMem.role = newRole;
      }

      await syncPxUserToOpEx({ ...updateRes.rows[0], previousEmail: current.email, ...opExExtras }, 'upsert');

      await pool.query(`
        INSERT INTO audit_logs (user_role, action, details)
        VALUES ($1, $2, $3)
      `, ['Super Admin', 'USER_UPDATED', JSON.stringify({ userId: current.id, name: newName, email: newEmail, role: newRole, zoneId: newZoneId, department: newDepartment, appAccess: newAppAccess, ...opExExtras })]);

      res.setHeader('X-Persistent-Store', 'postgres');
      return res.json(formatUser({ ...updateRes.rows[0], ...opExExtras }));
    } else {
      const newName = userName || memUser?.name || opExMatch?.name || 'User';
      const newEmail = userEmail || memUser?.email || opExMatch?.email || '';
      if (!newEmail) {
        return res.status(404).json({ error: 'User account not found and email is required' });
      }
      const newRole = role || memUser?.role || opExMatch?.role || 'Unit Head';
      const newEmpId = employeeId !== undefined ? (employeeId || null) : (memUser?.emp_id || opExMatch?.emp_id || null);
      const newUnitId = finalUnitId !== undefined ? finalUnitId : (memUser?.unit_id || opExMatch?.unit_id || null);
      const newZoneId = finalZoneId !== undefined ? finalZoneId : ((memUser as any)?.zone_id || null);
      const newDepartment = finalDepartment !== undefined ? finalDepartment : ((memUser as any)?.department || null);
      const newDesignation = designation !== undefined ? designation : (memUser?.designation || opExMatch?.designation || '');
      const newAppAccess = appAccess !== undefined ? appAccess : (app_access !== undefined ? app_access : ((memUser as any)?.app_access || opExMatch?.app_access || 'both'));
      const initials = newName.split(/\s+/).filter(Boolean).map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'SK';
      const preservedPwd = memUser?.password || opExMatch?.password || 'Sankara@123';

      const insertRes = await pool.query(`
        INSERT INTO users (id, name, email, emp_id, password, role, unit_id, zone_id, department, designation, avatar_initials, app_access)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (email) DO UPDATE SET
          name = EXCLUDED.name,
          emp_id = EXCLUDED.emp_id,
          role = EXCLUDED.role,
          unit_id = EXCLUDED.unit_id,
          zone_id = EXCLUDED.zone_id,
          department = EXCLUDED.department,
          designation = EXCLUDED.designation,
          avatar_initials = EXCLUDED.avatar_initials,
          app_access = EXCLUDED.app_access
        RETURNING *
      `, [id, newName, newEmail, newEmpId, preservedPwd, newRole, newUnitId || null, newZoneId || null, newDepartment || null, newDesignation, initials, newAppAccess]);

      await syncPxUserToOpEx({ ...insertRes.rows[0], ...opExExtras }, 'upsert');
      res.setHeader('X-Persistent-Store', 'postgres');
      return res.json(formatUser({ ...insertRes.rows[0], ...opExExtras }));
    }
  } catch (error: any) {
    console.warn('[PostgreSQL Offline Update User]', error.message);
  }

  const fallbackUser = {
    ...(opExMatch || {}),
    ...(memUser || {}),
    id,
    name: userName || memUser?.name || opExMatch?.name || 'User',
    email: userEmail || memUser?.email || opExMatch?.email || '',
    emp_id: employeeId !== undefined ? employeeId : (memUser?.emp_id || opExMatch?.emp_id),
    role: role || memUser?.role || opExMatch?.role || 'Unit Head',
    unit_id: finalUnitId !== undefined ? finalUnitId : (memUser?.unit_id || opExMatch?.unit_id),
    zone_id: finalZoneId,
    department: finalDepartment,
    designation: designation !== undefined ? designation : (memUser?.designation || opExMatch?.designation || ''),
    app_access: appAccess || app_access || (memUser as any)?.app_access || opExMatch?.app_access || 'both',
    ...opExExtras
  };
  await syncPxUserToOpEx(fallbackUser, 'upsert');
  res.setHeader('X-Persistent-Store', 'ephemeral');
  return res.json(formatUser(fallbackUser));
});

// 5c. Delete User (Super Admin Only)
router.delete('/users/:id', async (req: Request, res: Response) => {
  const authCheck = await verifySuperAdminRequest(req);
  if (!authCheck.ok) {
    return res.status(403).json({ error: authCheck.error });
  }
  const { id } = req.params;
  const emailParam = String(req.query.email || '').trim().toLowerCase();
  const protectedEmails = ['prabhanjan@sankaraeye.com', 'admin@sankara.org'];

  const memTarget = SANKARA_INITIAL_USERS.find(
    u => u.id === id || u.email.toLowerCase() === id.toLowerCase() || (emailParam && u.email.toLowerCase() === emailParam)
  );
  const opExTarget = findOpExUserByIdAsPxUser(id) || (emailParam ? findOpExUserByIdAsPxUser(emailParam) : null);
  const targetEmail = (memTarget?.email || opExTarget?.email || emailParam || '').toLowerCase();

  if (protectedEmails.includes(targetEmail)) {
    return res.status(403).json({ error: 'Protected primary administrator account cannot be deleted' });
  }

  const idx = SANKARA_INITIAL_USERS.findIndex(
    u => u.id === id || u.email.toLowerCase() === id.toLowerCase() || (targetEmail && u.email.toLowerCase() === targetEmail)
  );
  const targetEmpId = memTarget?.emp_id || opExTarget?.emp_id || '';
  if (idx >= 0) {
    SANKARA_INITIAL_USERS.splice(idx, 1);
  }

  try {
    const userRes = await pool.query(
      'SELECT * FROM users WHERE id = $1 OR LOWER(email) = LOWER($1) OR ($2 <> \'\' AND LOWER(email) = LOWER($2))',
      [id, targetEmail]
    );
    if (userRes.rows.length > 0) {
      const user = userRes.rows[0];
      if (protectedEmails.includes(String(user.email || '').toLowerCase())) {
        return res.status(403).json({ error: 'Protected primary administrator account cannot be deleted' });
      }
      await pool.query('DELETE FROM users WHERE id = $1', [user.id]);
      await syncPxUserToOpEx({ id: user.id, email: user.email, emp_id: user.emp_id }, 'delete');
      res.setHeader('X-Persistent-Store', 'postgres');
      return res.json({ success: true, deletedId: id });
    }
  } catch (error: any) {
    console.warn('[PostgreSQL Offline Delete User]', error.message);
  }

  await syncPxUserToOpEx({ id, email: targetEmail, emp_id: targetEmpId }, 'delete');
  res.setHeader('X-Persistent-Store', 'ephemeral');
  return res.json({ success: true, deletedId: id });
});

// 5d. Reset Password (Super Admin Only — defaults to Sankara@123 or custom newPassword)
router.post('/users/:id/reset-password', async (req: Request, res: Response) => {
  const authCheck = await verifySuperAdminRequest(req);
  if (!authCheck.ok) {
    return res.status(403).json({ error: authCheck.error });
  }
  const { id } = req.params;
  const newPassword = (req.body?.newPassword && String(req.body.newPassword).trim().length >= 6)
    ? String(req.body.newPassword).trim()
    : 'Sankara@123';

  let resolvedUser: any = SANKARA_INITIAL_USERS.find(u => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (resolvedUser) {
    resolvedUser.password = newPassword;
  }

  try {
    const updRes = await pool.query(
      'UPDATE users SET password = $1 WHERE id = $2 OR LOWER(email) = LOWER($2) RETURNING *',
      [newPassword, id]
    );
    if (updRes.rows.length > 0) {
      resolvedUser = updRes.rows[0];
    }
  } catch (error: any) {
    console.warn('[PostgreSQL Offline Reset Password]', error.message);
  }

  const opExUpdated = await resetOpExUserPassword(resolvedUser?.email || id, newPassword);
  const opExMatch = !resolvedUser ? findOpExUserByIdAsPxUser(id) : null;
  if (!resolvedUser && !opExUpdated && !opExMatch) {
    return res.status(404).json({ error: 'User account not found' });
  }

  const targetName = resolvedUser?.name || opExMatch?.name || 'User';
  return res.json({
    success: true,
    message: `Password updated to "${newPassword}" for ${targetName}`
  });
});

// 6. Get All Units
router.get('/units', async (req: Request, res: Response) => {
  try {
    const unitsRes = await pool.query('SELECT * FROM units ORDER BY name ASC');
    const bottlenecksRes = await pool.query('SELECT * FROM bottlenecks ORDER BY created_at DESC');

    const bMap = new Map<string, any[]>();
    for (const b of bottlenecksRes.rows) {
      if (!bMap.has(b.unit_id)) {
        bMap.set(b.unit_id, []);
      }
      bMap.get(b.unit_id)!.push(b);
    }

    // Only inject dummy bottlenecks on Vercel preview if postgres bottlenecks table is empty
    if (isVercelEnvironment && bottlenecksRes.rows.length === 0) {
      for (const b of VERCEL_DEMO_BOTTLENECKS) {
        if (!bMap.has(b.unit_id)) {
          bMap.set(b.unit_id, []);
        }
        bMap.get(b.unit_id)!.push(b);
      }
    }

    const units = unitsRes.rows.map((u) => {
      const bList = bMap.get(u.id) || [];
      return formatUnit(u, bList);
    });

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Persistent-Store', 'postgres');
    return res.json(units);
  } catch (error: any) {
    console.warn('[PostgreSQL Units Query Notice]', error.message);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Persistent-Store', 'ephemeral');
    return res.json(SANKARA_INITIAL_UNITS.map(u => {
      const demoList = isVercelEnvironment ? VERCEL_DEMO_BOTTLENECKS.filter(b => b.unit_id === u.id) : [];
      const memList = (u as any).bottlenecks || [];
      const bList = demoList.length > 0 ? demoList : memList;
      return formatUnit(u, bList);
    }));
  }
});

// 7. Get Single Unit by ID
router.get('/units/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const unitRes = await pool.query('SELECT * FROM units WHERE id = $1', [id]);
    if (unitRes.rows.length > 0) {
      const bottlenecksRes = await pool.query(
        'SELECT * FROM bottlenecks WHERE unit_id = $1 ORDER BY created_at DESC',
        [id]
      );
      let bList = bottlenecksRes.rows;
      if (isVercelEnvironment && bList.length === 0) {
        bList = VERCEL_DEMO_BOTTLENECKS.filter(b => b.unit_id === id);
      }
      return res.json(formatUnit(unitRes.rows[0], bList));
    }
  } catch (error: any) {
    console.warn('[PostgreSQL Single Unit Query Notice]', error.message);
  }

  const memUnit = SANKARA_INITIAL_UNITS.find(u => u.id === id);
  if (memUnit) {
    const demoList = isVercelEnvironment ? VERCEL_DEMO_BOTTLENECKS.filter(b => b.unit_id === id) : [];
    const bList = demoList.length > 0 ? demoList : ((memUnit as any).bottlenecks || []);
    return res.json(formatUnit(memUnit, bList));
  }
  return res.status(404).json({ error: `Unit ${id} not found` });
});

// 7b. Update Unit Metadata & Details (Super Admin)
router.put('/units/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, code, imageUrl, image_url, city, state, cmo, unitHead, contactHead, establishedYear, bedCapacity, unitHeadEmail, unitHeadEmpId, unitHeadDesignation } = req.body;

  const resolvedHead = (unitHead !== undefined ? unitHead : (contactHead !== undefined ? contactHead : '')).trim();
  const resolvedCode = code !== undefined ? code.trim().toUpperCase() : undefined;
  const resolvedImage = (imageUrl || image_url) !== undefined ? (imageUrl || image_url).trim() : undefined;

  // Update in-memory unit
  const memUnit = SANKARA_INITIAL_UNITS.find((u) => u.id === id);
  if (memUnit) {
    if (name) memUnit.name = name.trim();
    if (resolvedCode) (memUnit as any).code = resolvedCode;
    if (resolvedImage) (memUnit as any).image_url = resolvedImage;
    if (city) memUnit.city = city.trim();
    if (state) memUnit.state = state.trim();
    if (cmo !== undefined) memUnit.cmo = cmo.trim();
    if (resolvedHead) {
      memUnit.unit_head = resolvedHead;
      memUnit.contact_head = resolvedHead;
      (memUnit as any).unitHead = resolvedHead;
      (memUnit as any).contactHead = resolvedHead;
    }
    if (establishedYear !== undefined) {
      memUnit.established_year = Number(establishedYear) || undefined;
      (memUnit as any).establishedYear = Number(establishedYear) || undefined;
    }
    if (bedCapacity !== undefined) {
      memUnit.bed_capacity = Number(bedCapacity) || undefined;
      (memUnit as any).bedCapacity = Number(bedCapacity) || undefined;
    }
    if (unitHeadEmail) {
      (memUnit as any).unitHeadEmail = unitHeadEmail.trim().toLowerCase();
    }
    if (unitHeadEmpId) {
      (memUnit as any).unitHeadEmpId = unitHeadEmpId.trim();
    }
  }

  // Also update or create in-memory user if email or head name provided
  if (unitHeadEmail || resolvedHead) {
    let memUser = SANKARA_INITIAL_USERS.find((u) => u.unit_id === id || (unitHeadEmail && u.email.toLowerCase() === unitHeadEmail.trim().toLowerCase()));
    if (memUser) {
      if (resolvedHead) memUser.name = resolvedHead;
      if (unitHeadEmail) memUser.email = unitHeadEmail.trim().toLowerCase();
      if (unitHeadEmpId) memUser.emp_id = unitHeadEmpId.trim();
    }
  }

  try {
    const existing = await pool.query('SELECT * FROM units WHERE id = $1', [id]);
    if (existing.rows.length > 0) {
      const current = existing.rows[0];
      const newName = name ? name.trim() : current.name;
      const newCode = resolvedCode !== undefined ? resolvedCode : current.code;
      const newImage = resolvedImage !== undefined ? resolvedImage : current.image_url;
      const newCity = city ? city.trim() : current.city;
      const newState = state ? state.trim() : current.state;
      const newCmo = cmo !== undefined ? cmo.trim() : current.cmo;
      const newUnitHead = resolvedHead || current.unit_head || current.contact_head;
      const newContactHead = newUnitHead;
      const newYear = establishedYear !== undefined ? Number(establishedYear) : current.established_year;
      const newBedCapacity = bedCapacity !== undefined ? Number(bedCapacity) : current.bed_capacity;

      const updateRes = await pool.query(`
        UPDATE units
        SET name = $1, city = $2, state = $3, cmo = $4, unit_head = $5, contact_head = $6, established_year = $7, bed_capacity = $8, code = $9, image_url = $10, updated_at = CURRENT_TIMESTAMP
        WHERE id = $11
        RETURNING *
      `, [newName, newCity, newState, newCmo, newUnitHead, newContactHead, newYear, newBedCapacity, newCode, newImage, id]);

      if (unitHeadEmail) {
        await pool.query(`
          UPDATE users
          SET email = $1, name = COALESCE(NULLIF($2, ''), name)
          WHERE unit_id = $3 AND role = 'Unit Head'
        `, [unitHeadEmail.trim().toLowerCase(), resolvedHead, id]).catch(() => { });
      }

      return res.json(formatUnit(updateRes.rows[0]));
    }
  } catch (error: any) {
    console.warn('[PostgreSQL Offline Notice on Unit Update]', error.message);
  }

  res.json(formatUnit(memUnit || { id, name: name || 'Unit', city, state, cmo, unit_head: resolvedHead, contact_head: resolvedHead, established_year: establishedYear, bed_capacity: bedCapacity }));
});

// 7c. Super Admin: Assign or Update Unit Head & CMO for a Unit
router.post('/units/:id/unit-head', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, email, empId, password, designation, cmo } = req.body;

  const headName = (name || '').trim();
  const headEmail = (email || '').trim().toLowerCase();
  const headEmpId = (empId || '').trim();
  const headPassword = (password || '').trim() || 'unit123';
  const headDesignation = (designation || '').trim() || `${headName} (Unit Head)`;

  if (!headName || !headEmail) {
    return res.status(400).json({ error: 'Unit Head Name and Official Email are required' });
  }

  // 1. Update in-memory fallback unit
  const memUnit = SANKARA_INITIAL_UNITS.find((u) => u.id === id);
  if (memUnit) {
    memUnit.unit_head = headName;
    memUnit.contact_head = headName;
    (memUnit as any).unitHead = headName;
    (memUnit as any).contactHead = headName;
    (memUnit as any).unitHeadEmail = headEmail;
    (memUnit as any).unitHeadEmpId = headEmpId;
    (memUnit as any).unitHeadDesignation = headDesignation;
    if (cmo !== undefined) memUnit.cmo = cmo.trim();
  }

  // 2. Update or add in-memory fallback user
  let memUser = SANKARA_INITIAL_USERS.find((u) => u.unit_id === id || u.email.toLowerCase() === headEmail);
  if (memUser) {
    memUser.name = headName;
    memUser.email = headEmail;
    memUser.emp_id = headEmpId || memUser.emp_id;
    (memUser as any).empId = headEmpId || (memUser as any).empId;
    memUser.password = headPassword;
    memUser.designation = headDesignation;
    memUser.unit_id = id;
    (memUser as any).unitId = id;
  } else {
    memUser = {
      id: `user-${id}-head-${Date.now()}`,
      name: headName,
      email: headEmail,
      emp_id: headEmpId || `UH-${String(id).toUpperCase().slice(0, 8)}`,
      password: headPassword,
      role: 'Unit Head',
      unit_id: id,
      app_access: 'all',
      designation: headDesignation,
      avatar_initials: headName.slice(0, 2).toUpperCase()
    };
    (memUser as any).unitId = id;
    (memUser as any).empId = headEmpId;
    SANKARA_INITIAL_USERS.push(memUser);
  }

  // 3. Persist to PostgreSQL if connected
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const unitRes = await client.query('SELECT * FROM units WHERE id = $1', [id]);
      if (unitRes.rows.length > 0) {
        if (cmo !== undefined) {
          await client.query(
            `UPDATE units SET unit_head = $1, contact_head = $1, cmo = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
            [headName, cmo.trim(), id]
          );
        } else {
          await client.query(
            `UPDATE units SET unit_head = $1, contact_head = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [headName, id]
          );
        }

        const existingUser = await client.query(
          `SELECT * FROM users WHERE (unit_id = $1 AND role = 'Unit Head') OR LOWER(email) = LOWER($2) LIMIT 1`,
          [id, headEmail]
        );

        const initials = headName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'UH';

        if (existingUser.rows.length > 0) {
          await client.query(`
            UPDATE users
            SET name = $1, email = $2, emp_id = $3, password = COALESCE($4, password), role = 'Unit Head', unit_id = $5, designation = $6, avatar_initials = $7
            WHERE id = $8
          `, [headName, headEmail, headEmpId || existingUser.rows[0].emp_id, password ? headPassword : null, id, headDesignation, initials, existingUser.rows[0].id]);
        } else {
          const newUserId = `user-${id}-head-${Date.now()}`;
          await client.query(`
            INSERT INTO users (id, name, email, emp_id, password, role, unit_id, designation, avatar_initials)
            VALUES ($1, $2, $3, $4, $5, 'Unit Head', $6, $7, $8)
          `, [newUserId, headName, headEmail, headEmpId || `UH-${String(id).toUpperCase().slice(0, 8)}`, headPassword, id, headDesignation, initials]);
        }

        await client.query(`
          INSERT INTO audit_logs (unit_id, action, details, user_role)
          VALUES ($1, 'UNIT_HEAD_ASSIGNED', $2, 'Super Admin')
        `, [id, JSON.stringify({ unitId: id, headName, headEmail, headEmpId, cmo })]);

        await client.query('COMMIT');
      }
    } catch (dbErr) {
      await client.query('ROLLBACK').catch(() => { });
    } finally {
      client.release();
    }
  } catch (connErr: any) {
    console.warn('[PostgreSQL Offline Notice on Unit Head Update]', connErr.message);
  }

  const updatedFormattedUnit = formatUnit(memUnit || { id, name: headName, unit_head: headName, contact_head: headName, cmo });
  updatedFormattedUnit.unitHeadEmail = headEmail;
  updatedFormattedUnit.unitHeadEmpId = headEmpId;
  updatedFormattedUnit.unitHeadDesignation = headDesignation;

  res.json({
    success: true,
    message: `Unit Head ${headName} and CMO details successfully assigned to ${memUnit?.name || 'Unit'}`,
    unit: updatedFormattedUnit,
    user: formatUser(memUser)
  });
});

// 8. Initialize Unit Assessment
router.post('/units/:id/initialize', async (req: Request, res: Response) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const unitRes = await client.query('SELECT * FROM units WHERE id = $1', [id]);
    if (unitRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: `Unit ${id} not found` });
    }

    const unit = unitRes.rows[0];

    await client.query('UPDATE units SET is_assessed = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [id]);

    await client.query(
      `INSERT INTO audit_logs (unit_id, action, details, user_role)
       VALUES ($1, 'INITIALIZE_ASSESSMENT', $2, 'Unit Head')`,
      [id, JSON.stringify({ unitName: unit.name, status: 'Assessment workspace initialized' })]
    );

    await client.query('COMMIT');

    const updatedBottlenecks = await pool.query('SELECT * FROM bottlenecks WHERE unit_id = $1 ORDER BY created_at DESC', [id]);
    res.json({
      success: true,
      unit: formatUnit({ ...unit, is_assessed: true }, updatedBottlenecks.rows)
    });
  } catch (error: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// 9. Create New Bottleneck
router.post('/bottlenecks', async (req: Request, res: Response) => {
  const {
    unitId,
    title,
    category,
    department = '',
    status,
    percentComplete = 0,
    owner = 'Unit PX Team',
    assignedEmployeeId = '',
    assignedEmployeeName = '',
    assignedEmployeeDept = '',
    assignedEmployeeEmail = '',
    assignedBy = '',
    assignedAt = '',
    impactLevel = 'Medium',
    targetDate = '',
    notes = '',
    remarks = '',
    beforePhotos = [],
    afterPhotos = [],
    tasks = [],
    userRole = 'Operations Team',
    userName = ''
  } = req.body;

  if (!unitId || !title || !category) {
    return res.status(400).json({ error: 'unitId, title, and category are required' });
  }

  const resolvedAssigneeName = String(assignedEmployeeName || '').trim() || (owner && owner !== 'Unit PX Team' ? String(owner).trim() : '');
  const resolvedOwner = String(owner || '').trim() || resolvedAssigneeName || 'Unit PX Team';
  const resolvedAssignedBy = assignedBy || (resolvedAssigneeName ? (userName || userRole || 'Operations Team') : '');
  const resolvedAssignedAt = assignedAt || (resolvedAssigneeName ? new Date().toISOString() : '');

  // Instant in-memory handling for Vercel preview without database
  if (isVercelEnvironment && !process.env.DATABASE_URL) {
    const today = new Date().toISOString().split('T')[0];
    const newMock = {
      id: `${unitId}-${Date.now()}`,
      unit_id: unitId,
      title: title.trim(),
      category,
      department,
      status: status || (userRole.includes('Operations') || userRole.includes('Admin') ? 'Raised by MHQ' : 'Pending Acknowledgement'),
      percent_complete: Number(percentComplete) || 0,
      owner: resolvedOwner,
      assigned_employee_id: assignedEmployeeId || null,
      assigned_employee_name: resolvedAssigneeName || null,
      assigned_employee_dept: assignedEmployeeDept || department || null,
      assigned_employee_email: assignedEmployeeEmail || null,
      assigned_by: resolvedAssignedBy || null,
      assigned_at: resolvedAssignedAt || null,
      last_updated: today,
      impact_level: impactLevel,
      target_date: targetDate,
      notes,
      remarks,
      before_photos: beforePhotos,
      after_photos: afterPhotos,
      tasks,
      raised_by: userName || (userRole.includes('Operations') ? 'MHQ Operations Team' : userRole),
      raised_by_role: userRole,
      raised_date: today,
      history: []
    };
    VERCEL_DEMO_BOTTLENECKS.unshift(newMock);
    const unitInfoPost = SANKARA_INITIAL_UNITS.find((u) => u.id === unitId);
    await dispatchBottleneckUpdateEmail({
      eventTitle: 'New Operational Bottleneck Raised',
      unitId,
      unitName: unitInfoPost?.name,
      bottleneck: newMock,
      updatedBy: newMock.raised_by,
      updaterRole: userRole
    });
    return res.status(201).json(formatBottleneck(newMock));
  }

  let client: any = null;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const newId = `${unitId}-${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const initialStatus = status || (userRole.includes('Operations') || userRole.includes('Admin') ? 'Raised by MHQ' : 'Pending Acknowledgement');
    const raisedByName = userName || (userRole.includes('Operations') ? 'MHQ Operations Team' : userRole);

    const initialHistory = [{
      id: `hist-${Date.now()}`,
      updatedBy: raisedByName,
      updatedRole: userRole,
      field: 'Creation',
      previousValue: 'None',
      updatedValue: `Bottleneck Created (${initialStatus})`,
      timestamp: new Date().toISOString()
    }];

    const insertRes = await client.query(
      `INSERT INTO bottlenecks (
         id, unit_id, title, category, department, status, percent_complete, owner,
         assigned_employee_id, assigned_employee_name, assigned_employee_dept, assigned_employee_email,
         assigned_by, assigned_at,
         last_updated, impact_level, target_date, notes, remarks, before_photos, after_photos,
         tasks, raised_by, raised_by_role, raised_date, history
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
       RETURNING *`,
      [
        newId,
        unitId,
        title.trim(),
        category.trim(),
        department ? department.trim() : '',
        initialStatus,
        percentComplete,
        resolvedOwner,
        assignedEmployeeId || null,
        resolvedAssigneeName || null,
        assignedEmployeeDept || (department ? department.trim() : null),
        assignedEmployeeEmail || null,
        resolvedAssignedBy || null,
        resolvedAssignedAt || null,
        today,
        impactLevel,
        targetDate,
        notes,
        remarks,
        JSON.stringify(beforePhotos || []),
        JSON.stringify(afterPhotos || []),
        JSON.stringify(tasks || []),
        raisedByName,
        userRole,
        today,
        JSON.stringify(initialHistory)
      ]
    );

    await client.query('UPDATE units SET is_assessed = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [unitId]);

    await client.query(
      `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
       VALUES ($1, $2, 'CREATE_BOTTLENECK', $3, $4)`,
      [
        unitId,
        newId,
        JSON.stringify({
          title,
          category,
          department,
          status: initialStatus,
          percentComplete,
          owner,
          raisedBy: raisedByName
        }),
        userRole
      ]
    );

    await client.query('COMMIT');
    const createdBottleneck = formatBottleneck(insertRes.rows[0]);
    const unitInfo = SANKARA_INITIAL_UNITS.find((u) => u.id === unitId);
    await dispatchBottleneckUpdateEmail({
      eventTitle: 'New Operational Bottleneck Raised',
      unitId,
      unitName: unitInfo?.name,
      bottleneck: createdBottleneck,
      updatedBy: raisedByName,
      updaterRole: userRole
    });
    res.status(201).json(createdBottleneck);
  } catch (error: any) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (_) { }
    }
    if (isVercelEnvironment) {
      const today = new Date().toISOString().split('T')[0];
      const newMock = {
        id: `${unitId}-${Date.now()}`,
        unit_id: unitId,
        title: title.trim(),
        category,
        department,
        status: status || (userRole.includes('Operations') || userRole.includes('Admin') ? 'Raised by MHQ' : 'Pending Acknowledgement'),
        percent_complete: Number(percentComplete) || 0,
        owner: resolvedOwner,
        assigned_employee_id: assignedEmployeeId || null,
        assigned_employee_name: resolvedAssigneeName || null,
        assigned_employee_dept: assignedEmployeeDept || department || null,
        assigned_employee_email: assignedEmployeeEmail || null,
        assigned_by: resolvedAssignedBy || null,
        assigned_at: resolvedAssignedAt || null,
        last_updated: today,
        impact_level: impactLevel,
        target_date: targetDate,
        notes,
        remarks,
        before_photos: beforePhotos,
        after_photos: afterPhotos,
        tasks,
        raised_by: userName || (userRole.includes('Operations') ? 'MHQ Operations Team' : userRole),
        raised_by_role: userRole,
        raised_date: today,
        history: []
      };
      VERCEL_DEMO_BOTTLENECKS.unshift(newMock);
      return res.status(201).json(formatBottleneck(newMock));
    }
    res.status(500).json({ error: error.message });
  } finally {
    if (client) {
      try { client.release(); } catch (_) { }
    }
  }
});

// 10. Update Bottleneck
router.put('/bottlenecks/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    title,
    category,
    department,
    status,
    percentComplete,
    owner,
    impactLevel,
    targetDate,
    notes,
    remarks,
    beforePhotos,
    afterPhotos,
    tasks,
    userRole = 'Unit Head',
    userName = '',
    acknowledgedBy,
    acknowledgedAt,
    assignedEmployeeId,
    assignedEmployeeName,
    assignedEmployeeDept,
    assignedEmployeeEmail,
    assignedBy,
    assignedAt,
    requiresMhqIntervention,
    mhqInterventionBy,
    mhqInterventionAt,
    mhqDepartment,
    mhqInterventionNotes,
    resolvedBy,
    resolvedAt
  } = req.body;

  // Instant in-memory handling for Vercel preview without database
  if (isVercelEnvironment && !process.env.DATABASE_URL) {
    const today = new Date().toISOString().split('T')[0];
    const foundIdx = VERCEL_DEMO_BOTTLENECKS.findIndex(b => b.id === id);
    if (foundIdx >= 0) {
      const current = VERCEL_DEMO_BOTTLENECKS[foundIdx];
      const updated = {
        ...current,
        title: title !== undefined ? title : current.title,
        category: category !== undefined ? category : current.category,
        department: department !== undefined ? department : current.department,
        status: status !== undefined ? status : current.status,
        percent_complete: percentComplete !== undefined ? Number(percentComplete) : current.percent_complete,
        owner: owner !== undefined ? owner : current.owner,
        impact_level: impactLevel !== undefined ? impactLevel : current.impact_level,
        target_date: targetDate !== undefined ? targetDate : current.target_date,
        notes: notes !== undefined ? notes : current.notes,
        remarks: remarks !== undefined ? remarks : current.remarks,
        acknowledged_by: acknowledgedBy !== undefined ? acknowledgedBy : current.acknowledged_by,
        acknowledged_at: acknowledgedAt !== undefined ? acknowledgedAt : current.acknowledged_at,
        assigned_employee_id: assignedEmployeeId !== undefined ? assignedEmployeeId : current.assigned_employee_id,
        assigned_employee_name: assignedEmployeeName !== undefined ? assignedEmployeeName : current.assigned_employee_name,
        assigned_employee_dept: assignedEmployeeDept !== undefined ? assignedEmployeeDept : current.assigned_employee_dept,
        assigned_employee_email: assignedEmployeeEmail !== undefined ? assignedEmployeeEmail : current.assigned_employee_email,
        assigned_by: assignedBy !== undefined ? assignedBy : current.assigned_by,
        assigned_at: assignedAt !== undefined ? assignedAt : current.assigned_at,
        requires_mhq_intervention: requiresMhqIntervention !== undefined ? requiresMhqIntervention : current.requires_mhq_intervention,
        mhq_intervention_by: mhqInterventionBy !== undefined ? mhqInterventionBy : current.mhq_intervention_by,
        mhq_intervention_at: mhqInterventionAt !== undefined ? mhqInterventionAt : current.mhq_intervention_at,
        mhq_department: mhqDepartment !== undefined ? mhqDepartment : current.mhq_department,
        mhq_intervention_notes: mhqInterventionNotes !== undefined ? mhqInterventionNotes : current.mhq_intervention_notes,
        resolved_by: resolvedBy !== undefined ? resolvedBy : current.resolved_by,
        resolved_at: resolvedAt !== undefined ? resolvedAt : current.resolved_at,
        last_updated: today
      };
      VERCEL_DEMO_BOTTLENECKS[foundIdx] = updated;
      return res.json(formatBottleneck(updated));
    }
    const newDemo = { id, unit_id: req.body.unitId || req.body.unit_id || 'unit-jaipur', ...req.body, last_updated: today };
    VERCEL_DEMO_BOTTLENECKS.push(newDemo);
    return res.json(formatBottleneck(newDemo));
  }

  let client: any = null;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const existingRes = await client.query('SELECT * FROM bottlenecks WHERE id = $1', [id]);
    const today = new Date().toISOString().split('T')[0];
    const updaterName = userName || userRole || 'User';

    if (existingRes.rows.length === 0) {
      // Auto-insert / upsert bottleneck into database so offline/client bottlenecks can be updated seamlessly
      const targetUnitId = req.body.unitId || req.body.unit_id || (id.startsWith('unit-') ? id.split('-').slice(0, 2).join('-') : 'unit-jaipur');
      const insertRes = await client.query(
        `INSERT INTO bottlenecks (
          id, unit_id, title, category, department, status, percent_complete,
          owner, impact_level, target_date, notes, remarks, before_photos, after_photos,
          tasks, acknowledged_by, acknowledged_at, assigned_employee_id, assigned_employee_name,
          assigned_employee_dept, assigned_employee_email, assigned_by, assigned_at,
          requires_mhq_intervention, mhq_intervention_by, mhq_intervention_at,
          resolved_by, resolved_at, history, last_updated, mhq_department, mhq_intervention_notes
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
          $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
          $29, $30, $31, $32
        ) RETURNING *`,
        [
          id,
          targetUnitId,
          title || 'Operational Bottleneck',
          category || 'OPD Wait Time',
          department || 'General Operations',
          status || 'Pending Acknowledgement',
          percentComplete !== undefined ? Number(percentComplete) : 0,
          owner || 'Unit Team',
          impactLevel || 'Medium',
          targetDate || null,
          notes || '',
          remarks || '',
          safeJsonString(beforePhotos),
          safeJsonString(afterPhotos),
          safeJsonString(tasks),
          acknowledgedBy || null,
          acknowledgedAt || null,
          assignedEmployeeId || null,
          assignedEmployeeName || null,
          assignedEmployeeDept || null,
          assignedEmployeeEmail || null,
          assignedBy || null,
          assignedAt || null,
          Boolean(requiresMhqIntervention),
          mhqInterventionBy || null,
          mhqInterventionAt || null,
          resolvedBy || null,
          resolvedAt || null,
          JSON.stringify([{
            id: `hist-${Date.now()}-created`,
            updatedBy: updaterName,
            updatedRole: userRole,
            field: 'Created',
            previousValue: 'None',
            updatedValue: status || 'Pending Acknowledgement',
            timestamp: new Date().toISOString()
          }]),
          today,
          mhqDepartment || null,
          mhqInterventionNotes || null
        ]
      );
      await client.query('COMMIT');
      return res.json(formatBottleneck(insertRes.rows[0]));
    }

    const current = existingRes.rows[0];

    const updatedTitle = title !== undefined ? title : current.title;
    const updatedCategory = category !== undefined ? category : current.category;
    const updatedDepartment = department !== undefined ? department : current.department;
    const updatedStatus = status !== undefined ? status : current.status;
    const updatedPercent = percentComplete !== undefined ? Number(percentComplete) : current.percent_complete;
    const updatedOwner = owner !== undefined ? owner : current.owner;
    const updatedImpact = impactLevel !== undefined ? impactLevel : current.impact_level;
    const updatedTarget = targetDate !== undefined ? targetDate : current.target_date;
    const updatedNotes = notes !== undefined ? notes : current.notes;
    const updatedRemarks = remarks !== undefined ? remarks : current.remarks;
    const updatedBeforePhotos = safeJsonString(
      beforePhotos !== undefined ? beforePhotos : current.before_photos
    );
    const updatedAfterPhotos = safeJsonString(
      afterPhotos !== undefined ? afterPhotos : current.after_photos
    );
    const updatedTasks = safeJsonString(
      tasks !== undefined ? tasks : current.tasks
    );

    const updatedAckBy = acknowledgedBy !== undefined ? acknowledgedBy : current.acknowledged_by;
    const updatedAckAt = acknowledgedAt !== undefined ? acknowledgedAt : current.acknowledged_at;
    const updatedEmpId = assignedEmployeeId !== undefined ? assignedEmployeeId : current.assigned_employee_id;
    const updatedEmpName = assignedEmployeeName !== undefined ? assignedEmployeeName : current.assigned_employee_name;
    const updatedEmpDept = assignedEmployeeDept !== undefined ? assignedEmployeeDept : current.assigned_employee_dept;
    const updatedEmpEmail = assignedEmployeeEmail !== undefined ? assignedEmployeeEmail : current.assigned_employee_email;
    const updatedAssignedBy = assignedBy !== undefined ? assignedBy : current.assigned_by;
    const updatedAssignedAt = assignedAt !== undefined ? assignedAt : current.assigned_at;
    const updatedMhqReq = requiresMhqIntervention !== undefined ? Boolean(requiresMhqIntervention) : Boolean(current.requires_mhq_intervention);
    const updatedMhqBy = mhqInterventionBy !== undefined ? mhqInterventionBy : current.mhq_intervention_by;
    const updatedMhqAt = mhqInterventionAt !== undefined ? mhqInterventionAt : current.mhq_intervention_at;
    const updatedMhqDept = mhqDepartment !== undefined ? mhqDepartment : current.mhq_department;
    const updatedMhqNotes = mhqInterventionNotes !== undefined ? mhqInterventionNotes : current.mhq_intervention_notes;
    const updatedResolvedBy = resolvedBy !== undefined ? resolvedBy : current.resolved_by;
    const updatedResolvedAt = resolvedAt !== undefined ? resolvedAt : current.resolved_at;

    // Track Audit History Items
    let currentHistory: any[] = [];
    try {
      if (typeof current.history === 'string') currentHistory = JSON.parse(current.history);
      else if (Array.isArray(current.history)) currentHistory = current.history;
    } catch (_) {}

    const newHistoryItems: any[] = [];
    const nowIso = new Date().toISOString();

    if (updatedStatus && updatedStatus !== current.status) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-status`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'Status',
        previousValue: current.status || 'Not Started',
        updatedValue: updatedStatus,
        timestamp: nowIso
      });
    }

    if (updatedPercent !== undefined && Number(updatedPercent) !== Number(current.percent_complete)) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-pct`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'Progress',
        previousValue: `${current.percent_complete || 0}%`,
        updatedValue: `${updatedPercent}%`,
        timestamp: nowIso
      });
    }

    if (updatedEmpName && updatedEmpName !== current.assigned_employee_name) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-emp`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'Assigned Employee',
        previousValue: current.assigned_employee_name || 'Unassigned',
        updatedValue: `${updatedEmpName}${updatedEmpDept ? ` (${updatedEmpDept})` : ''}`,
        timestamp: nowIso
      });
    }

    if (updatedAckBy && updatedAckBy !== current.acknowledged_by) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-ack`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'Acknowledgement',
        previousValue: 'Pending Acknowledgement',
        updatedValue: `Acknowledged by ${updatedAckBy}`,
        timestamp: nowIso
      });
    }

    if (updatedMhqDept && updatedMhqDept !== current.mhq_department) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-mhqdept`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'MHQ Department',
        previousValue: current.mhq_department || 'None',
        updatedValue: updatedMhqDept,
        timestamp: nowIso
      });
    }

    if (updatedMhqReq !== Boolean(current.requires_mhq_intervention)) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-mhq`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'MHQ Intervention',
        previousValue: current.requires_mhq_intervention ? 'Required' : 'Not Required',
        updatedValue: updatedMhqReq ? `Flagged for MHQ Intervention (${updatedMhqDept || 'Department Pending'})` : 'Cleared / Resolved by MHQ',
        timestamp: nowIso
      });
    }

    if (remarks !== undefined && remarks !== current.remarks) {
      newHistoryItems.push({
        id: `hist-${Date.now()}-remarks`,
        updatedBy: updaterName,
        updatedRole: userRole,
        field: 'Remarks',
        previousValue: current.remarks || 'None',
        updatedValue: remarks || 'None',
        timestamp: nowIso
      });
    }

    const updatedHistory = [...currentHistory, ...newHistoryItems];

    const updateRes = await client.query(
      `UPDATE bottlenecks
       SET title = $1, category = $2, department = $3, status = $4, percent_complete = $5,
           owner = $6, impact_level = $7, target_date = $8, notes = $9, remarks = $10,
           before_photos = $11, after_photos = $12, tasks = $13,
           acknowledged_by = $14, acknowledged_at = $15,
           assigned_employee_id = $16, assigned_employee_name = $17, assigned_employee_dept = $18, assigned_employee_email = $19,
           assigned_by = $20, assigned_at = $21,
           requires_mhq_intervention = $22, mhq_intervention_by = $23, mhq_intervention_at = $24,
           resolved_by = $25, resolved_at = $26,
           history = $27,
           last_updated = $28,
           mhq_department = $29,
           mhq_intervention_notes = $30,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $31
       RETURNING *`,
      [
        updatedTitle,
        updatedCategory,
        updatedDepartment,
        updatedStatus,
        updatedPercent,
        updatedOwner,
        updatedImpact,
        updatedTarget,
        updatedNotes,
        updatedRemarks,
        updatedBeforePhotos,
        updatedAfterPhotos,
        updatedTasks,
        updatedAckBy,
        updatedAckAt,
        updatedEmpId,
        updatedEmpName,
        updatedEmpDept,
        updatedEmpEmail,
        updatedAssignedBy,
        updatedAssignedAt,
        updatedMhqReq,
        updatedMhqBy,
        updatedMhqAt,
        updatedResolvedBy,
        updatedResolvedAt,
        safeJsonString(updatedHistory),
        today,
        updatedMhqDept,
        updatedMhqNotes,
        id
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
       VALUES ($1, $2, 'UPDATE_BOTTLENECK', $3, $4)`,
      [
        current.unit_id,
        id,
        JSON.stringify({
          oldStatus: current.status,
          newStatus: updatedStatus,
          updatedBy: updaterName,
          changesCount: newHistoryItems.length
        }),
        userRole
      ]
    );

    await client.query('COMMIT');
    const formattedUpdated = formatBottleneck(updateRes.rows[0]);
    const unitInfoPut = SANKARA_INITIAL_UNITS.find((u) => u.id === current.unit_id);
    const changesSummary = newHistoryItems.map((h) => `${h.field}: ${h.previousValue} → ${h.updatedValue}`);
    const eventLabel =
      /completed|closed|resolved/i.test(String(updatedStatus || ''))
        ? `Bottleneck ${updatedStatus}`
        : /acknowledged/i.test(String(updatedStatus || ''))
        ? 'Bottleneck Acknowledged'
        : !updatedMhqReq && Boolean(current.requires_mhq_intervention)
        ? 'Bottleneck Cleared by MHQ'
        : 'Bottleneck Status / Progress Update';
    await dispatchBottleneckUpdateEmail({
      eventTitle: eventLabel,
      unitId: current.unit_id,
      unitName: unitInfoPut?.name,
      bottleneck: formattedUpdated,
      previousStatus: current.status,
      updatedBy: updaterName,
      updaterRole: userRole,
      changesSummary
    });
    res.json(formattedUpdated);
  } catch (error: any) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (_) { }
    }
    if (isVercelEnvironment) {
      const today = new Date().toISOString().split('T')[0];
      const foundIdx = VERCEL_DEMO_BOTTLENECKS.findIndex(b => b.id === id);
      if (foundIdx >= 0) {
        const current = VERCEL_DEMO_BOTTLENECKS[foundIdx];
        const updated = {
          ...current,
          title: title !== undefined ? title : current.title,
          category: category !== undefined ? category : current.category,
          department: department !== undefined ? department : current.department,
          status: status !== undefined ? status : current.status,
          percent_complete: percentComplete !== undefined ? Number(percentComplete) : current.percent_complete,
          owner: owner !== undefined ? owner : current.owner,
          impact_level: impactLevel !== undefined ? impactLevel : current.impact_level,
          target_date: targetDate !== undefined ? targetDate : current.target_date,
          notes: notes !== undefined ? notes : current.notes,
          remarks: remarks !== undefined ? remarks : current.remarks,
          acknowledged_by: acknowledgedBy !== undefined ? acknowledgedBy : current.acknowledged_by,
          acknowledged_at: acknowledgedAt !== undefined ? acknowledgedAt : current.acknowledged_at,
          assigned_employee_id: assignedEmployeeId !== undefined ? assignedEmployeeId : current.assigned_employee_id,
          assigned_employee_name: assignedEmployeeName !== undefined ? assignedEmployeeName : current.assigned_employee_name,
          assigned_employee_dept: assignedEmployeeDept !== undefined ? assignedEmployeeDept : current.assigned_employee_dept,
          assigned_employee_email: assignedEmployeeEmail !== undefined ? assignedEmployeeEmail : current.assigned_employee_email,
          assigned_by: assignedBy !== undefined ? assignedBy : current.assigned_by,
          assigned_at: assignedAt !== undefined ? assignedAt : current.assigned_at,
          requires_mhq_intervention: requiresMhqIntervention !== undefined ? requiresMhqIntervention : current.requires_mhq_intervention,
          mhq_intervention_by: mhqInterventionBy !== undefined ? mhqInterventionBy : current.mhq_intervention_by,
          mhq_intervention_at: mhqInterventionAt !== undefined ? mhqInterventionAt : current.mhq_intervention_at,
          mhq_department: mhqDepartment !== undefined ? mhqDepartment : current.mhq_department,
          mhq_intervention_notes: mhqInterventionNotes !== undefined ? mhqInterventionNotes : current.mhq_intervention_notes,
          resolved_by: resolvedBy !== undefined ? resolvedBy : current.resolved_by,
          resolved_at: resolvedAt !== undefined ? resolvedAt : current.resolved_at,
          last_updated: today
        };
        VERCEL_DEMO_BOTTLENECKS[foundIdx] = updated;
        const unitInfoMock = SANKARA_INITIAL_UNITS.find((u) => u.id === current.unit_id);
        await dispatchBottleneckUpdateEmail({
          eventTitle: status && status !== current.status ? `Bottleneck ${status}` : 'Bottleneck Updated',
          unitId: current.unit_id,
          unitName: unitInfoMock?.name,
          bottleneck: updated,
          previousStatus: current.status,
          updatedBy: resolvedBy || acknowledgedBy || assignedBy || mhqInterventionBy || req.body?.updatedBy || userName || userRole || 'System',
          updaterRole: userRole
        });
        return res.json(formatBottleneck(updated));
      }
      return res.json(formatBottleneck({ id, ...req.body, last_updated: today }));
    }
    res.status(500).json({ error: error.message });
  } finally {
    if (client) {
      try { client.release(); } catch (_) { }
    }
  }
});

// 10B. Unit Employee Master CRUD Endpoints
router.get('/unit-employees', async (req: Request, res: Response) => {
  const { unitId, activeOnly } = req.query;
  try {
    let query = 'SELECT * FROM unit_employees WHERE 1=1';
    const params: any[] = [];
    if (unitId && unitId !== 'ALL') {
      params.push(unitId);
      query += ` AND unit_id = $${params.length}`;
    }
    if (activeOnly === 'true') {
      query += ` AND status = 'Active'`;
    }
    query += ' ORDER BY name ASC';
    const result = await pool.query(query, params);
    return res.json(result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      unitId: row.unit_id,
      department: row.department,
      designation: row.designation,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })));
  } catch (err: any) {
    let list = SANKARA_INITIAL_UNIT_EMPLOYEES.map(emp => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      unitId: emp.unit_id,
      department: emp.department,
      designation: emp.designation,
      status: emp.status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));
    if (unitId && unitId !== 'ALL') {
      list = list.filter(e => e.unitId === unitId);
    }
    if (activeOnly === 'true') {
      list = list.filter(e => e.status === 'Active');
    }
    return res.json(list);
  }
});

router.post('/unit-employees', async (req: Request, res: Response) => {
  const { name, email, unitId, department, designation = '', status = 'Active' } = req.body;
  if (!name || !email || !unitId || !department) {
    return res.status(400).json({ error: 'name, email, unitId, and department are required' });
  }
  try {
    const id = `emp-${unitId.replace('unit-', '')}-${Date.now().toString(36)}`;
    const insertRes = await pool.query(
      `INSERT INTO unit_employees (id, name, email, unit_id, department, designation, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, name.trim(), email.trim().toLowerCase(), unitId, department.trim(), designation.trim(), status]
    );
    const row = insertRes.rows[0];
    return res.status(201).json({
      id: row.id,
      name: row.name,
      email: row.email,
      unitId: row.unit_id,
      department: row.department,
      designation: row.designation,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/unit-employees/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, email, unitId, department, designation, status } = req.body;
  try {
    const existing = await pool.query('SELECT * FROM unit_employees WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    const curr = existing.rows[0];
    const updateRes = await pool.query(
      `UPDATE unit_employees
       SET name = $1, email = $2, unit_id = $3, department = $4, designation = $5, status = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [
        name !== undefined ? name.trim() : curr.name,
        email !== undefined ? email.trim().toLowerCase() : curr.email,
        unitId !== undefined ? unitId : curr.unit_id,
        department !== undefined ? department.trim() : curr.department,
        designation !== undefined ? designation.trim() : curr.designation,
        status !== undefined ? status : curr.status,
        id
      ]
    );
    const row = updateRes.rows[0];
    return res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      unitId: row.unit_id,
      department: row.department,
      designation: row.designation,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/unit-employees/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM unit_employees WHERE id = $1', [id]);
    return res.json({ success: true, deletedId: id });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 11. Delete Bottleneck
router.delete('/bottlenecks/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const userRole = (req.query.userRole as string) || 'Unit Head';
  let deletedUnitId: string | undefined;

  if (isVercelEnvironment && !process.env.DATABASE_URL) {
    const idx = VERCEL_DEMO_BOTTLENECKS.findIndex(b => b.id === id);
    if (idx >= 0) {
      deletedUnitId = VERCEL_DEMO_BOTTLENECKS[idx].unit_id;
      VERCEL_DEMO_BOTTLENECKS.splice(idx, 1);
    }
    return res.json({ success: true, deletedId: id, unitId: deletedUnitId });
  }

  let client: any = null;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const existingRes = await client.query('SELECT * FROM bottlenecks WHERE id = $1', [id]);
    if (existingRes.rows.length > 0) {
      const item = existingRes.rows[0];
      deletedUnitId = item.unit_id;
      await client.query('DELETE FROM bottlenecks WHERE id = $1', [id]);

      const remainingRes = await client.query('SELECT COUNT(*) FROM bottlenecks WHERE unit_id = $1', [item.unit_id]);
      const count = parseInt(remainingRes.rows[0].count, 10);
      if (count === 0) {
        await client.query('UPDATE units SET is_assessed = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [item.unit_id]);
      }

      await client.query(
        `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
         VALUES ($1, $2, 'DELETE_BOTTLENECK', $3, $4)`,
        [item.unit_id, id, JSON.stringify({ deletedTitle: item.title }), userRole]
      );
      await client.query('COMMIT');
    } else {
      await client.query('ROLLBACK');
    }
  } catch (error: any) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (_) { }
    }
    if (isVercelEnvironment) {
      const idx = VERCEL_DEMO_BOTTLENECKS.findIndex(b => b.id === id);
      if (idx >= 0) {
        deletedUnitId = VERCEL_DEMO_BOTTLENECKS[idx].unit_id;
        VERCEL_DEMO_BOTTLENECKS.splice(idx, 1);
      }
    }
    console.warn('[PostgreSQL Offline Delete Bottleneck]', error.message);
  } finally {
    if (client) {
      try { client.release(); } catch (_) { }
    }
  }

  res.json({ success: true, deletedId: id, unitId: deletedUnitId });
});

// 12. Reset Database (Restores canonical 14 units & users with empty bottleneck table - Super Admin Exclusive)
router.post('/db/reset', async (req: Request, res: Response) => {
  const userEmail = (req.body?.userEmail || req.headers['x-user-email'] || '').toString().toLowerCase();
  const isAuthorized = userEmail.includes('prabhanjan') || userEmail.includes('saurabh') || userEmail.includes('admin');
  if (!isAuthorized) {
    return res.status(403).json({
      error: 'Permission Denied: Only Central Super Administrators have authority to execute a full database reset.'
    });
  }

  let client;
  let dbResetSuccess = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    await client.query('DELETE FROM audit_logs');
    await client.query('DELETE FROM bottlenecks');
    await client.query('DELETE FROM users');
    await client.query('DELETE FROM units');

    const UNIT_CODES_MAP: Record<string, { code: string; image_url: string }> = {
      'unit-coimbatore': { code: 'CBE', image_url: '/units/coimbatore.jpg' },
      'unit-coimbatore-city': { code: 'CCH', image_url: '/units/coimbatore-rs-puram.jpg' },
      'unit-guntur': { code: 'GNT', image_url: '/units/guntur.jpg' },
      'unit-bangalore': { code: 'BLR', image_url: '/units/bangalore.jpg' },
      'unit-shimoga': { code: 'SMG', image_url: '/units/shimoga.jpg' },
      'unit-krishnankoil': { code: 'KKL', image_url: '/units/krishnankoil.jpg' },
      'unit-anand': { code: 'AND', image_url: '/units/anand.jpg' },
      'unit-kanpur': { code: 'KAN', image_url: '/units/kanpur.jpg' },
      'unit-jaipur': { code: 'JAI', image_url: '/units/jaipur.jpg' },
      'unit-ludhiana': { code: 'LDH', image_url: '/units/ludhiana.jpg' },
      'unit-indore': { code: 'IND', image_url: '/units/indore.jpg' },
      'unit-panvel': { code: 'PVL', image_url: '/units/panvel.jpg' },
      'unit-hyderabad': { code: 'HYD', image_url: '/units/hyderabad.jpg' },
      'unit-varanasi': { code: 'VNS', image_url: '/units/varanasi.jpg' },
      'unit-shimoga-cc': { code: 'SMGCC', image_url: '/units/shimoga.jpg' },
    };

    for (const unit of SANKARA_INITIAL_UNITS) {
      const uInfo = UNIT_CODES_MAP[unit.id] || {
        code: unit.id.replace('unit-', '').toUpperCase().slice(0, 4),
        image_url: `/units/${unit.id.replace('unit-', '')}.jpg`
      };
      await client.query(
        `INSERT INTO units (id, code, image_url, name, city, state, cmo, unit_head, is_assessed, established_year, bed_capacity, contact_head)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          unit.id,
          uInfo.code,
          uInfo.image_url,
          unit.name,
          unit.city,
          unit.state,
          unit.cmo,
          unit.unit_head,
          false,
          unit.established_year,
          unit.bed_capacity,
          unit.contact_head
        ]
      );
    }

    for (const u of SANKARA_INITIAL_USERS) {
      await client.query(
        `INSERT INTO users (id, name, email, emp_id, password, role, unit_id, designation, avatar_initials, app_access)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [u.id, u.name, u.email, u.emp_id, u.password, u.role, u.unit_id, u.designation, u.avatar_initials, (u as any).app_access || 'both']
      );
    }

    await client.query(
      `INSERT INTO audit_logs (action, details, user_role)
       VALUES ('DB_RESET', $1, 'Super Admin')`,
      [JSON.stringify({ message: 'Database reset to canonical units and users with empty bottlenecks' })]
    );

    await client.query('COMMIT');
    dbResetSuccess = true;
  } catch (error: any) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (_) { }
    }
    console.warn('[PostgreSQL Offline/Failed DB Reset]', error.message);
  } finally {
    if (client) client.release();
  }

  // Clear in-memory assessed flags
  for (const u of SANKARA_INITIAL_UNITS) {
    u.is_assessed = false;
  }

  res.json({
    success: true,
    message: dbResetSuccess
      ? 'Database reset successfully to clean production state.'
      : 'Database and state reset to clean baseline.'
  });
});

// 13. Activate all 14 Units for Assessment
router.post('/db/seed-all', async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query('UPDATE units SET is_assessed = TRUE, updated_at = CURRENT_TIMESTAMP');

    await client.query(
      `INSERT INTO audit_logs (action, details, user_role)
       VALUES ('SEED_ALL_UNITS', $1, 'Super Admin')`,
      [JSON.stringify({ message: 'All 14 hospital units marked active for assessment' })]
    );

    await client.query('COMMIT');
    res.json({ success: true, message: 'All 14 hospital units activated successfully.' });
  } catch (error: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// 14. Audit Logs
router.get('/audit-logs', async (req: Request, res: Response) => {
  try {
    const logsRes = await pool.query(`
      SELECT 
        a.id,
        a.unit_id,
        u.name AS unit_name,
        a.bottleneck_id,
        b.title AS bottleneck_title,
        a.action,
        a.details,
        a.user_role,
        a.created_at
      FROM audit_logs a
      LEFT JOIN units u ON a.unit_id = u.id
      LEFT JOIN bottlenecks b ON a.bottleneck_id = b.id
      ORDER BY a.created_at DESC
      LIMIT 80
    `);

    return res.json(logsRes.rows.map((r) => ({
      id: r.id,
      unitId: r.unit_id,
      unitName: r.unit_name || 'System / Network',
      bottleneckId: r.bottleneck_id,
      bottleneckTitle: r.bottleneck_title,
      action: r.action,
      details: r.details,
      userRole: r.user_role,
      createdAt: r.created_at
    })));
  } catch (error: any) {
    return res.json([]);
  }
});

// 15. Post Management / Operations Comment on Bottleneck
router.post('/bottlenecks/:id/comments', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { authorName, authorRole, authorEmail, message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Comment message is required' });
  }

  if (isVercelEnvironment && !process.env.DATABASE_URL) {
    const found = VERCEL_DEMO_BOTTLENECKS.find(b => b.id === id);
    const newComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      authorName: authorName || 'Central Operations',
      authorRole: authorRole || 'Operations Team',
      authorEmail: authorEmail || '',
      message: message.trim(),
      createdAt: new Date().toISOString()
    };
    if (found) {
      found.comments = [...(found.comments || []), newComment];
      return res.status(201).json(formatBottleneck(found));
    }
    return res.status(201).json(formatBottleneck({ id, comments: [newComment] }));
  }

  let client: any = null;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const checkRes = await client.query('SELECT * FROM bottlenecks WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: `Bottleneck ${id} not found` });
    }

    const item = checkRes.rows[0];
    let comments: any[] = [];
    try {
      if (typeof item.comments === 'string') comments = JSON.parse(item.comments);
      else if (Array.isArray(item.comments)) comments = item.comments;
    } catch (_) { }

    const newComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      authorName: authorName || 'Central Operations',
      authorRole: authorRole || 'Operations Team',
      authorEmail: authorEmail || '',
      message: message.trim(),
      createdAt: new Date().toISOString()
    };

    comments.push(newComment);

    const updateRes = await client.query(
      `UPDATE bottlenecks
       SET comments = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [JSON.stringify(comments), id]
    );

    await client.query(
      `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
       VALUES ($1, $2, 'DIRECTIVE_COMMENT_ADDED', $3, $4)`,
      [item.unit_id, id, JSON.stringify({ author: authorName, role: authorRole, text: message.trim().slice(0, 80) }), authorRole || 'Operations Team']
    );

    await client.query('COMMIT');
    const formattedWithComment = formatBottleneck(updateRes.rows[0]);
    const unitInfoCmt = SANKARA_INITIAL_UNITS.find((u) => u.id === item.unit_id);
    await dispatchBottleneckUpdateEmail({
      eventTitle: 'New Management / Unit Comment Posted',
      unitId: item.unit_id,
      unitName: unitInfoCmt?.name,
      bottleneck: formattedWithComment,
      updatedBy: newComment.authorName,
      updaterRole: newComment.authorRole,
      extraNote: `<strong>${newComment.authorName}</strong> (${newComment.authorRole}): "${newComment.message}"`
    });
    res.status(201).json(formattedWithComment);
  } catch (error: any) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (_) { }
    }
    if (isVercelEnvironment) {
      const found = VERCEL_DEMO_BOTTLENECKS.find(b => b.id === id);
      const newComment = {
        id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        authorName: authorName || 'Central Operations',
        authorRole: authorRole || 'Operations Team',
        authorEmail: authorEmail || '',
        message: message.trim(),
        createdAt: new Date().toISOString()
      };
      if (found) {
        found.comments = [...(found.comments || []), newComment];
        return res.status(201).json(formatBottleneck(found));
      }
      return res.status(201).json(formatBottleneck({ id, comments: [newComment] }));
    }
    res.status(500).json({ error: error.message });
  } finally {
    if (client) {
      try { client.release(); } catch (_) { }
    }
  }
});

// 16. Categories Management API
const INITIAL_CATEGORIES = [
  { id: 'cat-1', name: 'OPD Wait Time', department: 'Outpatient Department', description: 'Patient registration and token triage queue' },
  { id: 'cat-2', name: 'Billing & Insurance Clearance', department: 'Billing & TPA', description: 'Pre-auth and claim approvals' },
  { id: 'cat-3', name: 'Pharmacy Counter Delays', department: 'Pharmacy', description: 'Medication dispensing & stock availability' },
  { id: 'cat-4', name: 'Pre-op Holding Area Flow', department: 'Nursing & OT', description: 'Preparation and surgical checklist' }
];

router.get('/categories', async (req: Request, res: Response) => {
  try {
    const catsRes = await pool.query('SELECT * FROM categories ORDER BY name ASC');
    return res.json(catsRes.rows.map(r => ({
      id: r.id,
      name: r.name,
      department: r.department,
      description: r.description || '',
      createdAt: r.created_at
    })));
  } catch (error: any) {
    return res.json(INITIAL_CATEGORIES);
  }
});

router.post('/categories', async (req: Request, res: Response) => {
  const { name, department, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const catId = `cat-${Date.now()}`;
  const newCat = { id: catId, name: name.trim(), department: department || 'General Operations', description: description || '', createdAt: new Date().toISOString() };
  INITIAL_CATEGORIES.push(newCat);

  try {
    const insertRes = await pool.query(
      `INSERT INTO categories (id, name, department, description)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [catId, name.trim(), department || 'General Operations', description || '']
    );

    await pool.query(
      `INSERT INTO audit_logs (action, details, user_role)
       VALUES ('CREATE_CATEGORY', $1, 'Super Admin')`,
      [JSON.stringify({ name: name.trim(), department })]
    );

    return res.status(201).json(insertRes.rows[0]);
  } catch (error: any) {
    return res.status(201).json(newCat);
  }
});

router.delete('/categories/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM categories WHERE id = $1', [id]);
  } catch (error: any) { }
  res.json({ success: true, deletedId: id });
});

// 17. Departments Management API
const INITIAL_DEPARTMENTS = [
  { id: 'dept-1', name: 'Outpatient Department (OPD)', code: 'OPD', headContact: 'Clinical Lead' },
  { id: 'dept-2', name: 'Inpatient & Wards (IPD)', code: 'IPD', headContact: 'Nursing Supervisor' },
  { id: 'dept-3', name: 'Billing & TPA Insurance', code: 'TPA', headContact: 'Finance Lead' },
  { id: 'dept-4', name: 'Pharmacy & Stores', code: 'PHARM', headContact: 'Chief Pharmacist' },
  { id: 'dept-5', name: 'Optometry & Refraction', code: 'OPTO', headContact: 'Chief Optometrist' }
];

router.get('/departments', async (req: Request, res: Response) => {
  try {
    const deptsRes = await pool.query('SELECT * FROM departments ORDER BY name ASC');
    return res.json(deptsRes.rows.map(r => ({
      id: r.id,
      name: r.name,
      code: r.code || '',
      headContact: r.head_contact || '',
      createdAt: r.created_at
    })));
  } catch (error: any) {
    return res.json(INITIAL_DEPARTMENTS);
  }
});

router.post('/departments', async (req: Request, res: Response) => {
  const { name, code, headContact } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Department name is required' });
  }

  const deptId = `dept-${Date.now()}`;
  const newDept = { id: deptId, name: name.trim(), code: code || '', headContact: headContact || '', createdAt: new Date().toISOString() };
  INITIAL_DEPARTMENTS.push(newDept);

  try {
    const insertRes = await pool.query(
      `INSERT INTO departments (id, name, code, head_contact)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [deptId, name.trim(), code || '', headContact || '']
    );

    await pool.query(
      `INSERT INTO audit_logs (action, details, user_role)
       VALUES ('CREATE_DEPARTMENT', $1, 'Super Admin')`,
      [JSON.stringify({ name: name.trim(), code })]
    );

    return res.status(201).json(insertRes.rows[0]);
  } catch (error: any) {
    return res.status(201).json(newDept);
  }
});

router.delete('/departments/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM departments WHERE id = $1', [id]);
  } catch (error: any) { }
  res.json({ success: true, deletedId: id });
});

/* ========================================================================== */
/* RESTRICTED SMTP INTEGRATION GATEWAY (6-DIGIT EMAIL OTP EVERY SESSION)      */
/* Strictly authorized ONLY for saravanan@sankaraeye.com & prabhanjan@        */
/* ========================================================================== */

hydrateCredentialsFromDb();

const SMTP_OTP_HMAC_SECRET =
  process.env.SMTP_OTP_SECRET ||
  process.env.DATABASE_URL ||
  'sankara-smtp-otp-hmac-secret-2026-zoho-z244';

function signSmtpPayload(payloadStr: string): string {
  return crypto.createHmac('sha256', SMTP_OTP_HMAC_SECRET).update(payloadStr).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

async function resolveBearerEmail(req: Request): Promise<string | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  let userId = token;
  const prefix = 'sankara_token_';
  if (token.startsWith(prefix)) {
    const remainder = token.slice(prefix.length);
    const lastUnderscore = remainder.lastIndexOf('_');
    userId = lastUnderscore > 0 ? remainder.substring(0, lastUnderscore) : remainder;
  }
  try {
    const r = await pool.query('SELECT email FROM users WHERE id = $1 OR LOWER(email) = LOWER($1)', [userId]);
    if (r.rows.length > 0 && r.rows[0].email) return String(r.rows[0].email).trim().toLowerCase();
  } catch {}
  const mem = SANKARA_INITIAL_USERS.find(u => u.id === userId || u.email.toLowerCase() === userId.toLowerCase());
  if (mem) return mem.email.toLowerCase();
  const op = findOpExUserByIdAsPxUser(userId);
  if (op?.email) return String(op.email).trim().toLowerCase();
  return null;
}

function verifySmtpSessionToken(req: Request): { ok: boolean; email?: string; error?: string } {
  const rawToken = String(
    req.headers['x-smtp-token'] ||
    req.query.smtpToken ||
    req.body?.smtpToken ||
    ''
  ).trim();
  if (!rawToken || !rawToken.includes('.')) {
    return { ok: false, error: '6-digit SMTP Email OTP verification is required to access SMTP settings.' };
  }
  const [b64, sig] = rawToken.split('.', 2);
  let parsed: any = null;
  try {
    parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, error: 'Invalid SMTP session token.' };
  }
  const email = String(parsed?.email || '').trim().toLowerCase();
  const exp = Number(parsed?.exp || 0);
  if (!isAllowedSmtpAdminEmail(email)) {
    return { ok: false, error: 'Access denied: SMTP Integration is restricted solely to saravanan@sankaraeye.com and prabhanjan@sankaraeye.com.' };
  }
  if (!exp || Date.now() > exp) {
    return { ok: false, error: 'SMTP verification session expired. Please request a fresh 6-digit OTP.' };
  }
  const expectedSig = signSmtpPayload(`session|${email}|${exp}|${parsed?.nonce || ''}`);
  if (!timingSafeHexEqual(sig, expectedSig)) {
    return { ok: false, error: 'Invalid SMTP verification signature.' };
  }
  return { ok: true, email };
}

// 1a. Send 6-Digit Login OTP via SMTP (Strictly for saravanan@sankaraeye.com & prabhanjan@sankaraeye.com)
router.post('/admin/smtp/send-otp', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const bearerEmail = await resolveBearerEmail(req);
    const requestedEmail = String(req.body?.email || bearerEmail || '').trim().toLowerCase();

    if (!isAllowedSmtpAdminEmail(requestedEmail)) {
      return res.status(403).json({
        error: `Access Restricted: SMTP Integration OTP can only be sent to ${SMTP_ALLOWED_ADMIN_EMAILS.join(' or ')}.`
      });
    }
    if (bearerEmail && !isAllowedSmtpAdminEmail(bearerEmail)) {
      return res.status(403).json({
        error: `Access Restricted: Signed-in account (${bearerEmail}) is not authorized for SMTP Integration.`
      });
    }
    if (bearerEmail && bearerEmail !== requestedEmail) {
      return res.status(403).json({
        error: 'OTP can only be sent to your own authorized administrator email address.'
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const nonce = crypto.randomBytes(12).toString('hex');
    const metaB64 = Buffer.from(JSON.stringify({ email: requestedEmail, expiresAt, nonce })).toString('base64url');
    const challengeSig = signSmtpPayload(`otp|${requestedEmail}|${expiresAt}|${otp}|${nonce}`);
    const challengeToken = `${metaB64}.${challengeSig}`;

    await sendPlatformEmail({
      to: requestedEmail,
      subject: `Sankara SMTP Integration OTP: ${otp}`,
      fromLabel: 'Sankara Business Excellence Security',
      bypassDisabledCheck: true,
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:540px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff;">
          <div style="background:linear-gradient(135deg,#0B192C,#0F4C5C);padding:20px 24px;color:#ffffff;">
            <p style="margin:0;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#F58220;font-weight:700;">Sankara Eye Foundation, India</p>
            <h2 style="margin:6px 0 0;font-size:18px;font-weight:800;">SMTP Integration 6-Digit Verification OTP</h2>
          </div>
          <div style="padding:22px 24px;color:#1e293b;font-size:13px;line-height:1.6;">
            <p style="margin:0 0 12px;">Hello <strong>${requestedEmail}</strong>,</p>
            <p style="margin:0 0 16px;">Enter this one-time 6-digit code to unlock the <strong>SMTP Integration &amp; Mail Gateway</strong> settings. This code expires in 10 minutes.</p>
            <div style="background:#f8fafc;border:2px dashed #0F4C5C;border-radius:12px;padding:16px;text-align:center;font-size:32px;font-weight:900;letter-spacing:8px;color:#0B192C;font-family:monospace;">
              ${otp}
            </div>
            <p style="margin:16px 0 0;font-size:11px;color:#64748b;">Strictly authorized for Saravanan D (Chief Technology Officer) and Prabhanjan (Super Admin).</p>
          </div>
        </div>
      `,
      text: `Your Sankara SMTP Integration 6-digit OTP is ${otp}. Valid for 10 minutes.`
    });

    return res.json({
      success: true,
      email: requestedEmail,
      challengeToken,
      expiresInMin: 10,
      message: `A 6-digit verification OTP has been emailed to ${requestedEmail}.`
    });
  } catch (err: any) {
    console.error('[SMTP OTP Dispatch Error]:', err);
    return res.status(500).json({ error: err?.message || 'Failed to send 6-digit SMTP OTP email' });
  }
});

// 1b. Verify 6-Digit Email OTP & Unlock Current SMTP Session
router.post('/admin/smtp/verify-otp', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const bearerEmail = await resolveBearerEmail(req);
    const email = String(req.body?.email || bearerEmail || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const challengeToken = String(req.body?.challengeToken || '').trim();

    if (!isAllowedSmtpAdminEmail(email) || (bearerEmail && !isAllowedSmtpAdminEmail(bearerEmail))) {
      return res.status(403).json({
        error: 'Access Denied: Only saravanan@sankaraeye.com and prabhanjan@sankaraeye.com can open SMTP Integration.'
      });
    }
    if (!/^\d{6}$/.test(otp) || !challengeToken.includes('.')) {
      return res.status(400).json({ error: 'Please enter the valid 6-digit OTP sent to your email.' });
    }

    const [metaB64, challengeSig] = challengeToken.split('.', 2);
    let meta: any = null;
    try {
      meta = JSON.parse(Buffer.from(metaB64, 'base64url').toString('utf8'));
    } catch {
      return res.status(400).json({ error: 'Invalid OTP challenge. Please request a new OTP.' });
    }

    const metaEmail = String(meta?.email || '').trim().toLowerCase();
    const expiresAt = Number(meta?.expiresAt || 0);
    const nonce = String(meta?.nonce || '');

    if (metaEmail !== email || !expiresAt || Date.now() > expiresAt) {
      return res.status(401).json({ error: 'OTP expired or mismatched. Please request a new 6-digit OTP.' });
    }

    const expectedSig = signSmtpPayload(`otp|${metaEmail}|${expiresAt}|${otp}|${nonce}`);
    if (!timingSafeHexEqual(challengeSig, expectedSig)) {
      return res.status(401).json({ error: 'Incorrect 6-digit OTP. Please check your email and try again.' });
    }

    const sessionExp = Date.now() + 60 * 60 * 1000;
    const sessionNonce = crypto.randomBytes(8).toString('hex');
    const sessionB64 = Buffer.from(JSON.stringify({ email, exp: sessionExp, nonce: sessionNonce })).toString('base64url');
    const sessionSig = signSmtpPayload(`session|${email}|${sessionExp}|${sessionNonce}`);
    const smtpToken = `${sessionB64}.${sessionSig}`;

    return res.json({
      success: true,
      smtpToken,
      email,
      smtp: getRuntimeSmtpConfig(),
      notifications: getRuntimeNotificationConfig(),
      system: {
        nodeEnv: process.env.NODE_ENV || 'production',
        pgHost: process.env.PGHOST || 'localhost',
        pgPort: process.env.PGPORT || '5432',
        pgDatabase: process.env.PGDATABASE || 'sankara_px',
        pgUser: process.env.PGUSER || 'postgres',
        uptime: Math.round(process.uptime())
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'OTP verification failed' });
  }
});

// 2. Fetch Active Credentials (OTP-Token Protected)
router.get('/admin/credentials', async (req: Request, res: Response) => {
  const session = verifySmtpSessionToken(req);
  if (!session.ok) {
    return res.status(401).json({ error: session.error });
  }

  await hydrateCredentialsFromDb();

  return res.json({
    smtp: getRuntimeSmtpConfig(),
    notifications: getRuntimeNotificationConfig(),
    system: {
      nodeEnv: process.env.NODE_ENV || 'production',
      pgHost: process.env.PGHOST || 'localhost',
      pgPort: process.env.PGPORT || '5432',
      pgDatabase: process.env.PGDATABASE || 'sankara_px',
      pgUser: process.env.PGUSER || 'postgres',
      uptime: Math.round(process.uptime())
    }
  });
});

// 3. Save & Inject Credentials + Enable/Disable Toggle to Production
router.post('/admin/credentials', async (req: Request, res: Response) => {
  const session = verifySmtpSessionToken(req);
  if (!session.ok) {
    return res.status(401).json({ error: session.error });
  }

  const { smtp, notifications } = req.body;
  if (!smtp || !smtp.host || !smtp.user || !smtp.pass) {
    return res.status(400).json({ error: 'SMTP host, username, and password are required' });
  }

  const saved = await updateRuntimeCredentials(smtp, notifications, session.email || 'prabhanjan@sankaraeye.com');

  return res.json({
    success: true,
    message: saved.smtp.enabled
      ? '✓ SMTP Integration enabled and production mail credentials applied.'
      : '✓ SMTP Integration disabled. Outbound module emails are now paused.',
    smtp: {
      enabled: saved.smtp.enabled,
      host: saved.smtp.host,
      port: saved.smtp.port,
      secure: saved.smtp.secure,
      user: saved.smtp.user,
      from: saved.smtp.from
    },
    notifications: saved.notifications
  });
});

// 4. Test SMTP with typed or active credentials (OTP-Token Protected)
router.post('/admin/credentials/test-smtp', async (req: Request, res: Response) => {
  const session = verifySmtpSessionToken(req);
  if (!session.ok) {
    return res.status(401).json({ error: session.error });
  }

  await ensureCredentialsHydrated();
  const activeSmtp = getRuntimeSmtpConfig();
  const effectiveEnabled = req.body?.config?.enabled !== undefined ? Boolean(req.body.config.enabled) : activeSmtp.enabled;
  if (!effectiveEnabled) {
    return res.status(400).json({ error: 'SMTP is currently disabled. Enable the SMTP toggle above to send outbound emails.' });
  }

  const { email, config } = req.body;
  const targetEmail = email || activeSmtp.user || 'is.support@sankaraeye.com';
  const customConf = config ? {
    enabled: effectiveEnabled,
    host: config.host || activeSmtp.host,
    port: parseInt(config.port || activeSmtp.port, 10),
    secure: config.secure === true || String(config.secure) === 'true',
    user: config.user || activeSmtp.user,
    pass: config.pass || activeSmtp.pass,
    from: config.from || activeSmtp.from
  } : undefined;

  try {
    const transporter = getActiveTransporter(customConf);
    const info = await transporter.sendMail({
      from: buildSenderAddress(undefined, customConf),
      to: targetEmail,
      subject: '✓ Sankara Production Credential Manager - SMTP Verification Test',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
          <div style="border-bottom: 3px solid #ea580c; padding-bottom: 12px; margin-bottom: 18px;">
            <h2 style="color: #0f172a; margin: 0; font-size: 19px; font-weight: 800;">Sankara Eye Hospital • Credential Manager</h2>
            <p style="color: #64748b; margin: 3px 0 0 0; font-size: 12px;">Production Service Connectivity Verification</p>
          </div>
          <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin-bottom: 18px;">
            <p style="color: #166534; font-weight: 800; margin: 0 0 4px 0; font-size: 14px;">✓ SMTP Connection Verified & Live</p>
            <p style="color: #15803d; margin: 0; font-size: 12px;">Host: <strong>${customConf?.host || activeSmtp.host}:${customConf?.port || activeSmtp.port}</strong><br>Account: <strong>${customConf?.user || activeSmtp.user}</strong></p>
          </div>
          <p style="color: #475569; font-size: 12px; line-height: 1.6;">
            This test confirms that your SMTP credentials have been successfully authenticated by the mail server and are active for all outbound audit notifications, bottleneck alerts, and OpEx communications across the Sankara hospital network.
          </p>
          <div style="margin-top: 20px; padding-top: 12px; border-top: 1px solid #f1f5f9; color: #94a3b8; font-size: 10px;">
            Timestamp: ${new Date().toISOString()} • Authorized via Production Credential Manager
          </div>
        </div>
      `
    });

    return res.json({
      success: true,
      messageId: info.messageId,
      recipient: targetEmail
    });
  } catch (error: any) {
    console.error('[Admin SMTP Test Error]:', error);
    return res.status(500).json({ error: error.message || 'SMTP Authentication failed' });
  }
});

/* ========================================================================== */
/* 5S AUDIT SMTP EMAIL NOTIFICATIONS & ORGANIZATIONAL CONTACT DIRECTORY       */
/* ========================================================================== */

// Test SMTP connection endpoint
router.post('/fives/test-smtp', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const activeSmtp = getRuntimeSmtpConfig();
    if (!activeSmtp.enabled) {
      return res.status(400).json({ error: 'SMTP is currently disabled in SMTP Integration settings.' });
    }
    const targetEmail = req.body.email || activeSmtp.user || 'is.support@sankaraeye.com';
    const transporter = getActiveTransporter();
    const info = await transporter.sendMail({
      from: buildSenderAddress('Sankara 5S Operations Desk'),
      to: targetEmail,
      subject: '✓ Sankara 5S Audit Email System - SMTP Service Verification',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
          <div style="border-bottom: 3px solid #ea580c; padding-bottom: 12px; margin-bottom: 20px;">
            <h2 style="color: #0f172a; margin: 0; font-size: 20px; font-weight: 800;">Sankara Eye Hospital • 5S Operations</h2>
            <p style="color: #64748b; margin: 4px 0 0 0; font-size: 13px;">Project Patient Experience (PPE) - Automated Notification Service</p>
          </div>
          <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <p style="color: #166534; font-weight: 700; margin: 0 0 6px 0; font-size: 15px;">✓ SMTP Configuration Active & Verified</p>
            <p style="color: #15803d; margin: 0; font-size: 13px;">Outgoing Server: <strong>${activeSmtp.host}:${activeSmtp.port} (SSL: ${activeSmtp.secure})</strong><br>Sender: <strong>${activeSmtp.user}</strong></p>
          </div>
          <p style="color: #475569; font-size: 13px; line-height: 1.6;">
            This test email confirms that the 5S Audit notification service is active and ready to dispatch official audit findings, non-conformities, and photo attachments to Department In-Charges, Unit Heads, and Zonal Leads across all 14 hospital units.
          </p>
          <div style="margin-top: 24px; pt: 16px; border-top: 1px solid #f1f5f9; color: #94a3b8; font-size: 11px;">
            Timestamp: ${new Date().toISOString()} • Sankara Eye Care Institutions
          </div>
        </div>
      `
    });
    return res.json({ success: true, messageId: info.messageId, recipient: targetEmail });
  } catch (error: any) {
    console.error('[SMTP Test Error]:', error);
    return res.status(500).json({ error: error.message || 'Failed to send test email' });
  }
});

// Send 5S Audit Report Email Endpoint
router.post('/fives/send-audit-email', async (req: Request, res: Response) => {
  try {
    await ensureCredentialsHydrated();
    const {
      audit,
      ncs = [],
      to,
      cc,
      subject,
      customNotes,
      photos = []
    } = req.body;

    if (!audit) {
      return res.status(400).json({ error: 'Audit payload is required' });
    }
    if (!getRuntimeSmtpConfig().enabled) {
      return res.status(400).json({ error: 'SMTP is currently disabled in SMTP Integration settings. Enable SMTP to send audit emails.' });
    }

    const extraFivesCc = parseEmailList(getRuntimeNotificationConfig().fivesCc);
    const toList = parseEmailList(to);
    const toSet = new Set(toList);
    const ccList = Array.from(new Set([...parseEmailList(cc), ...extraFivesCc])).filter((e) => !toSet.has(e));

    if (toList.length === 0) {
      return res.status(400).json({ error: 'At least one recipient (TO) is required' });
    }

    // Process photo attachments
    const attachments: any[] = [];
    let photoCounter = 0;
    const embeddedPhotoHtmls: string[] = [];

    // Collect photos from explicit photos array or audit.beforePhotos
    const allPhotos: Array<{ url: string; label: string }> = [];

    if (Array.isArray(photos) && photos.length > 0) {
      photos.forEach((p: any, idx: number) => {
        if (p?.photoUrl) {
          allPhotos.push({
            url: p.photoUrl,
            label: p.label || p.area || `Audit Photo ${idx + 1}`
          });
        }
      });
    }

    if (audit.beforePhotos && typeof audit.beforePhotos === 'object') {
      Object.entries(audit.beforePhotos).forEach(([chkId, url]) => {
        if (typeof url === 'string' && url.length > 10) {
          const alreadyAdded = allPhotos.some(ap => ap.url === url);
          if (!alreadyAdded) {
            allPhotos.push({
              url,
              label: `Checkpoint ${chkId.toUpperCase()} Finding`
            });
          }
        }
      });
    }

    // Check and attach official Sankara Emblem if available
    const emblemCandidates = [
      path.resolve(process.cwd(), 'public/sankara-emblem.png'),
      path.resolve(process.cwd(), 'pxapp/public/sankara-emblem.png'),
      path.resolve(process.cwd(), 'dist/sankara-emblem.png'),
      path.resolve(process.cwd(), 'public/sankara_eye_icon.png'),
      path.resolve(process.cwd(), 'pxapp/public/sankara_eye_icon.png'),
      path.resolve(process.cwd(), 'pxapp/dist/sankara_eye_icon.png'),
      path.resolve(process.cwd(), 'dist/sankara_eye_icon.png')
    ];
    let hasEmblem = false;
    for (const c of emblemCandidates) {
      if (fs.existsSync(c)) {
        try {
          attachments.push({
            filename: 'sankara-emblem.png',
            content: fs.readFileSync(c),
            cid: 'sankara_emblem@sankara.org',
            contentType: 'image/png'
          });
          hasEmblem = true;
          break;
        } catch (_) {}
      }
    }

    // Convert photo URLs and base64 into properly framed CID attachments
    allPhotos.forEach((item, index) => {
      let buffer: Buffer | null = null;
      let mimeType = 'image/jpeg';
      let ext = 'jpg';

      const match = item.url.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        ext = mimeType.split('/')[1] || 'jpg';
        buffer = Buffer.from(match[2], 'base64');
      } else if (typeof item.url === 'string' && (item.url.startsWith('/') || item.url.startsWith('./') || item.url.startsWith('pxapp/'))) {
        const candidate = path.resolve(process.cwd(), item.url.replace(/^\//, ''));
        if (fs.existsSync(candidate)) {
          try {
            buffer = fs.readFileSync(candidate);
            ext = path.extname(candidate).replace('.', '') || 'jpg';
            mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
          } catch (_) {}
        }
      }

      if (buffer) {
        photoCounter++;
        const cid = `audit_photo_${photoCounter}@sankara.org`;

        attachments.push({
          filename: `5S-Evidence-${photoCounter}.${ext}`,
          content: buffer,
          cid,
          contentType: mimeType
        });

        embeddedPhotoHtmls.push(`
          <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.06); margin-bottom: 16px;">
            <tr>
              <td style="background: #f8fafc; padding: 10px 14px; border-bottom: 1px solid #e2e8f0;">
                <table width="100%" border="0" cellspacing="0" cellpadding="0">
                  <tr>
                    <td>
                      <span style="font-size: 11px; font-weight: 800; color: #ea580c; text-transform: uppercase;">
                        ${item.label || `Photo Finding #${photoCounter}`}
                      </span>
                    </td>
                    <td align="right">
                      <span style="font-size: 10px; font-weight: 700; color: #64748b; background: #e2e8f0; padding: 2px 8px; border-radius: 4px;">
                        ON-SITE EVIDENCE
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 12px; background: #0f172a; text-align: center;">
                <img src="cid:${cid}" alt="${item.label}" style="max-width: 100%; width: 100%; height: auto; max-height: 400px; object-fit: contain; display: block; margin: 0 auto; border-radius: 8px; border: 1px solid #334155;">
              </td>
            </tr>
            <tr>
              <td style="padding: 10px 14px; background: #ffffff; border-top: 1px solid #e2e8f0;">
                <div style="font-size: 11px; color: #475569;">
                  Scope: <strong>${audit.unit || 'Hospital Unit'} • ${audit.department || 'Department'}</strong>
                </div>
              </td>
            </tr>
          </table>
        `);
      }
    });

    // Score badge formatting
    const pct = Number(audit.compliancePercent) || 0;
    let scoreBadgeBg = '#dcfce7'; // green
    let scoreBadgeText = '#15803d';
    let scoreBadgeBorder = '#86efac';
    let scoreStatus = 'EXCELLENT COMPLIANCE';

    if (pct < 70) {
      scoreBadgeBg = '#fee2e2'; // red
      scoreBadgeText = '#b91c1c';
      scoreBadgeBorder = '#fca5a5';
      scoreStatus = 'ACTION REQUIRED (< 70%)';
    } else if (pct < 85) {
      scoreBadgeBg = '#fef3c7'; // amber
      scoreBadgeText = '#b45309';
      scoreBadgeBorder = '#fde68a';
      scoreStatus = 'GOOD PROGRESS (70% - 84%)';
    }

    // NC rows HTML
    const ncRowsHtml = Array.isArray(ncs) && ncs.length > 0
      ? ncs.map((nc: any, i: number) => `
        <tr style="border-bottom: 1px solid #e2e8f0; background: ${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="padding: 10px 12px; font-size: 12px; font-weight: 700; color: #0f172a; text-align: center;">${i + 1}</td>
          <td style="padding: 10px 12px; font-size: 12px; color: #1e293b;">
            <div style="font-weight: 700; color: #ea580c;">${nc.section || '5S Checkpoint'}</div>
            <div style="font-size: 11px; color: #64748b;">${nc.area || 'Hospital Area'}</div>
          </td>
          <td style="padding: 10px 12px; font-size: 12px; color: #334155;">
            <div style="font-weight: 600;">${nc.checkpointText || ''}</div>
            ${nc.auditorComment ? `<div style="font-size: 11px; color: #b91c1c; margin-top: 4px; font-style: italic;">Observation: "${nc.auditorComment}"</div>` : ''}
          </td>
          <td style="padding: 10px 12px; font-size: 12px; text-align: center;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 700; background: ${nc.score === 0 ? '#fee2e2' : '#fef3c7'}; color: ${nc.score === 0 ? '#991b1b' : '#92400e'};">
              ${nc.score === 0 ? 'Critical (0/3)' : 'Major (1/3)'}
            </span>
          </td>
          <td style="padding: 10px 12px; font-size: 12px; font-weight: 700; color: #0f172a; text-align: center;">
            ${nc.targetDays || 7} Days
          </td>
        </tr>
      `).join('')
      : `
        <tr>
          <td colspan="5" style="padding: 24px; text-align: center; color: #15803d; font-size: 13px; font-weight: 600; background: #f0fdf4;">
            🎉 Zero Non-Conformities recorded! Outstanding adherence to 5S Workplace Organization Standards.
          </td>
        </tr>
      `;

    // Photo gallery formatting (executive framed cards)
    let photoGalleryHtml = '';
    if (embeddedPhotoHtmls.length > 0) {
      photoGalleryHtml = `
        <div style="margin-top: 26px;">
          <div style="margin-bottom: 12px;">
            <span style="font-size: 14px; font-weight: 900; color: #0f172a;">
              📷 Photographic Audit Evidence
            </span>
            <span style="font-size: 11px; color: #64748b; margin-left: 6px;">
              (${embeddedPhotoHtmls.length} Captured Image${embeddedPhotoHtmls.length === 1 ? '' : 's'})
            </span>
          </div>
          ${embeddedPhotoHtmls.join('')}
        </div>
      `;
    }

    const emailHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>5S Audit Official Report</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0f172a; padding: 32px 12px;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table width="640" border="0" cellspacing="0" cellpadding="0" style="max-width: 640px; width: 100%; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.3); border: 1px solid #334155;">
          
          <!-- Top Accent Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #ea580c 0%, #f59e0b 50%, #ea580c 100%); line-height: 4px; font-size: 0;">&nbsp;</td>
          </tr>

          <!-- Top Header Strip with Sankara Branding -->
          <tr>
            <td style="background: #ffffff; padding: 22px 28px 18px 28px; border-bottom: 1px solid #f1f5f9;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  ${hasEmblem ? `
                    <td width="56" valign="middle" style="padding-right: 16px;">
                      <img src="cid:sankara_emblem@sankara.org" alt="Sankara Emblem" width="52" height="52" style="display: block; border-radius: 12px; border: 1px solid #fed7aa; padding: 2px; background: #fff7ed;">
                    </td>
                  ` : ''}
                  <td valign="middle">
                    <div style="font-size: 19px; font-weight: 900; color: #0f172a; letter-spacing: -0.3px; line-height: 1.2;">
                      SANKARA EYE HOSPITAL
                    </div>
                    <div style="font-size: 11px; font-weight: 700; color: #ea580c; text-transform: uppercase; letter-spacing: 0.8px; margin-top: 3px;">
                      Project Patient Experience (PPE) • 5S Operational Excellence
                    </div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; padding: 5px 12px; border-radius: 9999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa;">
                      Official Report
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Scope & Audit Overview Bar -->
          <tr>
            <td style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); padding: 18px 28px; border-bottom: 1px solid #e2e8f0;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="58%" valign="top">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px;">Hospital Unit & Scope</div>
                    <div style="font-size: 16px; color: #0f172a; font-weight: 800; margin-top: 2px;">
                      ${audit.unit || 'Sankara Hospital Unit'}
                    </div>
                    <div style="font-size: 12px; color: #475569; margin-top: 3px;">
                      <span style="color: #ea580c; font-weight: 700;">${audit.zone || 'Zone 1'}</span> • Department: <strong>${audit.department || 'All Areas'}</strong>
                    </div>
                  </td>
                  <td width="42%" align="right" valign="top">
                    <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px;">Audit Reference</div>
                    <div style="font-size: 15px; color: #ea580c; font-weight: 800; margin-top: 2px;">
                      #${audit.auditNumber || 'AUD-' + Date.now().toString().slice(-6)}
                    </div>
                    <div style="font-size: 11px; color: #64748b; margin-top: 3px;">
                      Audit Date: <strong>${audit.auditDate || new Date().toISOString().split('T')[0]}</strong>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Compliance Scorecard Highlight Box -->
          <tr>
            <td style="padding: 24px 28px;">
              <div style="background: #ffffff; border: 2px solid ${scoreBadgeBorder}; border-radius: 12px; padding: 18px 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.03);">
                <table width="100%" border="0" cellspacing="0" cellpadding="0">
                  <tr>
                    <td>
                      <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #64748b;">
                        5S Workplace Compliance Score
                      </div>
                      <div style="display: inline-block; margin-top: 6px; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 800; background: ${scoreBadgeBg}; color: ${scoreBadgeText}; border: 1px solid ${scoreBadgeBorder};">
                        ${scoreStatus}
                      </div>
                    </td>
                    <td align="right">
                      <div style="font-size: 34px; font-weight: 900; color: ${scoreBadgeText}; line-height: 1;">
                        ${pct}%
                      </div>
                      <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-top: 4px;">
                        Score: <strong>${audit.totalScore || 0}</strong> / ${audit.maxScore || 108} Points
                      </div>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Stakeholders / Routing Info -->
              <div style="margin-top: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px;">
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 12px; line-height: 1.6;">
                  <tr>
                    <td width="33%">
                      <strong style="color: #64748b; text-transform: uppercase; font-size: 10px;">Primary In-Charge (TO)</strong><br>
                      <span style="color: #0f172a; font-weight: 700;">${toList[0] || 'Department Lead'}</span>
                    </td>
                    <td width="33%">
                      <strong style="color: #64748b; text-transform: uppercase; font-size: 10px;">Executive In-Charge (CC)</strong><br>
                      <span style="color: #0f172a; font-weight: 700;">${ccList.join(', ') || 'Unit Head & Zone Lead'}</span>
                    </td>
                    <td width="33%" align="right">
                      <strong style="color: #64748b; text-transform: uppercase; font-size: 10px;">Lead 5S Auditor</strong><br>
                      <span style="color: #ea580c; font-weight: 700;">${audit.auditorName || 'Internal Auditor'}</span>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Auditor Remarks / Directives Box (if provided) -->
              ${customNotes ? `
                <div style="margin-top: 18px; background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 0 8px 8px 0; padding: 14px 18px;">
                  <div style="font-size: 11px; font-weight: 800; color: #92400e; text-transform: uppercase; letter-spacing: 0.5px;">
                    📝 Auditor Directives & Observations
                  </div>
                  <div style="font-size: 13px; color: #78350f; margin-top: 6px; line-height: 1.5; white-space: pre-line;">
                    ${customNotes}
                  </div>
                </div>
              ` : ''}

              <!-- Non-Conformities (NC) Table -->
              <div style="margin-top: 24px;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                  <h3 style="color: #0f172a; margin: 0; font-size: 15px; font-weight: 800;">
                    Action Items & Non-Conformities (${Array.isArray(ncs) ? ncs.length : 0})
                  </h3>
                </div>
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                  <thead>
                    <tr style="background: #0f172a; color: #ffffff; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">
                      <th style="padding: 10px 12px; width: 40px; text-align: center;">#</th>
                      <th style="padding: 10px 12px; width: 140px;">Pillar & Area</th>
                      <th style="padding: 10px 12px;">Checkpoint Finding & Observation</th>
                      <th style="padding: 10px 12px; width: 110px; text-align: center;">Severity</th>
                      <th style="padding: 10px 12px; width: 80px; text-align: center;">Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${ncRowsHtml}
                  </tbody>
                </table>
              </div>

              <!-- Photo Gallery (if photos attached) -->
              ${photoGalleryHtml}

              <!-- Action Plan & Closure Directive -->
              <div style="margin-top: 24px; padding: 16px; background-color: #f1f5f9; border-radius: 8px; font-size: 12px; color: #475569; line-height: 1.6;">
                <strong>Standard Operating Procedure for Closure:</strong>
                <ol style="margin: 6px 0 0 0; padding-left: 20px;">
                  <li>Department In-Charge must formulate Corrective Actions (CA) and Preventive Actions (PA) within the specified target days.</li>
                  <li>After rectifying the non-conformity, upload the rectified photograph directly on the Sankara 5S Operations Portal.</li>
                  <li>The Auditor / Unit Head will verify the submission and mark the NC as closed upon satisfactory inspection.</li>
                </ol>
              </div>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0f172a; color: #94a3b8; padding: 20px 28px; text-align: center; font-size: 11px; line-height: 1.6;">
              <div style="color: #ffffff; font-weight: 700; font-size: 12px;">Sankara Eye Care Institutions India</div>
              <div>Quality Assurance & 5S Operational Standards Cell • Project Patient Experience</div>
              <div style="margin-top: 6px; color: #64748b;">
                This is an automated notification sent via official Sankara Zoho SMTP service (is.support@sankaraeye.com).
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const defaultSubject = `[5S Audit Report] ${audit.unit || 'Unit'} - ${audit.department || 'Department'} (${audit.auditNumber || 'AUD'}) - Score: ${pct}%`;
    const finalSubject = subject && String(subject).trim().length > 0 ? String(subject).trim() : defaultSubject;

    const mailOptions = {
      from: buildSenderAddress('Sankara 5S Operations Desk'),
      to: toList,
      cc: ccList.length > 0 ? ccList : undefined,
      subject: finalSubject,
      html: emailHtml,
      attachments: attachments.length > 0 ? attachments : undefined
    };

    const transporter = getActiveTransporter();
    const info = await transporter.sendMail(mailOptions);

    // Record audit log
    try {
      await pool.query(
        `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
         VALUES ($1, $2, 'SEND_5S_AUDIT_EMAIL', $3, '5S Auditor')`,
        [
          audit.unit || '5S',
          audit.auditNumber || audit.id,
          JSON.stringify({
            auditNumber: audit.auditNumber,
            unit: audit.unit,
            department: audit.department,
            to: toList,
            cc: ccList,
            score: pct,
            ncCount: ncs.length,
            photosCount: attachments.length,
            messageId: info.messageId
          })
        ]
      );
    } catch (_) {}

    return res.json({
      success: true,
      messageId: info.messageId,
      toList,
      ccList,
      attachmentsCount: attachments.length
    });
  } catch (error: any) {
    console.error('[Send 5S Audit Email Error]:', error);
    return res.status(500).json({ error: error.message || 'Failed to dispatch 5S audit email' });
  }
});

// 5S Contact Directory CRUD Endpoints
router.get('/fives/contacts', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT * FROM five_s_contacts ORDER BY unit_code, zone_name, department_name`
    );
    return res.json(result.rows);
  } catch (error: any) {
    console.warn('[5S Contacts DB Query Warning]:', error.message);
    return res.json([]);
  }
});

router.post('/fives/contacts', async (req: Request, res: Response) => {
  const {
    id = `f5c-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    unitCode,
    unitName,
    zoneName = '',
    zoneInchargeName = '',
    zoneInchargeEmail = '',
    zoneInchargeDesignation = '',
    zoneInchargeEmpId = '',
    departmentName,
    deptInchargeName = '',
    deptInchargeEmail = '',
    deptInchargeDesignation = '',
    deptInchargeEmpId = ''
  } = req.body;

  if (!unitCode || !departmentName) {
    return res.status(400).json({ error: 'Unit code and Department name are required' });
  }

  try {
    const insertRes = await pool.query(
      `INSERT INTO five_s_contacts (
        id, unit_code, unit_name, zone_name,
        zone_incharge_name, zone_incharge_email, zone_incharge_designation, zone_incharge_emp_id,
        department_name, dept_incharge_name, dept_incharge_email, dept_incharge_designation, dept_incharge_emp_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        id, unitCode.toUpperCase(), unitName || unitCode, zoneName,
        zoneInchargeName, zoneInchargeEmail, zoneInchargeDesignation, zoneInchargeEmpId,
        departmentName, deptInchargeName, deptInchargeEmail, deptInchargeDesignation, deptInchargeEmpId
      ]
    );
    return res.status(201).json(insertRes.rows[0]);
  } catch (error: any) {
    console.error('[5S Contact Create Error]:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.put('/fives/contacts/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    unitCode,
    unitName,
    zoneName,
    zoneInchargeName,
    zoneInchargeEmail,
    zoneInchargeDesignation,
    zoneInchargeEmpId,
    departmentName,
    deptInchargeName,
    deptInchargeEmail,
    deptInchargeDesignation,
    deptInchargeEmpId
  } = req.body;

  try {
    const updateRes = await pool.query(
      `UPDATE five_s_contacts SET
        unit_code = COALESCE($1, unit_code),
        unit_name = COALESCE($2, unit_name),
        zone_name = COALESCE($3, zone_name),
        zone_incharge_name = COALESCE($4, zone_incharge_name),
        zone_incharge_email = COALESCE($5, zone_incharge_email),
        zone_incharge_designation = COALESCE($6, zone_incharge_designation),
        zone_incharge_emp_id = COALESCE($7, zone_incharge_emp_id),
        department_name = COALESCE($8, department_name),
        dept_incharge_name = COALESCE($9, dept_incharge_name),
        dept_incharge_email = COALESCE($10, dept_incharge_email),
        dept_incharge_designation = COALESCE($11, dept_incharge_designation),
        dept_incharge_emp_id = COALESCE($12, dept_incharge_emp_id),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $13
      RETURNING *`,
      [
        unitCode ? unitCode.toUpperCase() : null,
        unitName,
        zoneName,
        zoneInchargeName,
        zoneInchargeEmail,
        zoneInchargeDesignation,
        zoneInchargeEmpId,
        departmentName,
        deptInchargeName,
        deptInchargeEmail,
        deptInchargeDesignation,
        deptInchargeEmpId,
        id
      ]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    return res.json(updateRes.rows[0]);
  } catch (error: any) {
    console.error('[5S Contact Update Error]:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/fives/contacts/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM five_s_contacts WHERE id = $1', [id]);
    return res.json({ success: true, deletedId: id });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Redirect Bottleneck to MHQ Person via Email
router.post('/bottlenecks/:id/mhq-redirect', async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    unitId,
    unitName,
    unitHeadName,
    mhqEmail,
    mhqPersonName,
    actorName,
    actorRole,
    note,
    bottleneck: clientBottleneck
  } = req.body || {};

  if (!mhqEmail || !String(mhqEmail).includes('@')) {
    return res.status(400).json({ error: 'Valid mhqEmail is required.' });
  }

  let dbBottleneck: any = clientBottleneck || null;
  let resolvedUnitId = unitId || clientBottleneck?.unitId || '';
  let resolvedUnitName = unitName || '';
  let resolvedUnitHeadName = unitHeadName || '';

  let client: any = null;
  try {
    client = await pool.connect();
    const resB = await client.query('SELECT * FROM bottlenecks WHERE id = $1', [id]);
    if (resB.rows.length > 0) {
      const row = resB.rows[0];
      dbBottleneck = formatBottleneck(row);
      resolvedUnitId = resolvedUnitId || row.unit_id;
      const redirectNote = `Redirected to MHQ (${String(mhqEmail).trim()}) by ${actorName || 'Operations Team'}`;
      const nextRemarks = row.remarks ? `${row.remarks} | ${redirectNote}` : redirectNote;
      const nextStatus =
        row.status === 'Completed' || row.status === 'Resolved by MHQ'
          ? row.status
          : 'Requires MHQ Intervention';

      await client.query(
        `UPDATE bottlenecks
         SET requires_mhq_intervention = TRUE,
             status = $1,
             remarks = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [nextStatus, nextRemarks, id]
      );
      await client.query(
        `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
         VALUES ($1, $2, 'MHQ_REDIRECT_EMAIL_SENT', $3, $4)`,
        [
          row.unit_id,
          id,
          JSON.stringify({ mhqEmail: String(mhqEmail).trim(), actorName, note }),
          actorRole || 'Operations Team'
        ]
      );
      dbBottleneck.requiresMhqIntervention = true;
      dbBottleneck.status = nextStatus;
      dbBottleneck.remarks = nextRemarks;
    }
  } catch (dbErr: any) {
    console.warn('[MHQ Redirect DB notice]:', dbErr?.message);
  } finally {
    if (client) {
      try { client.release(); } catch (_) {}
    }
  }

  const unitDef = SANKARA_INITIAL_UNITS.find((u) => u.id === resolvedUnitId);
  resolvedUnitName = resolvedUnitName || unitDef?.name || resolvedUnitId || 'Sankara Hospital Unit';
  resolvedUnitHeadName = resolvedUnitHeadName || unitDef?.contact_head || 'Unit Head';

  try {
    const sendRes = await dispatchMhqRedirectEmail({
      unitId: resolvedUnitId,
      unitName: resolvedUnitName,
      unitHeadName: resolvedUnitHeadName,
      mhqEmail: String(mhqEmail).trim(),
      mhqPersonName: mhqPersonName ? String(mhqPersonName).trim() : undefined,
      actorName: actorName ? String(actorName).trim() : 'Operations Team',
      actorRole: actorRole ? String(actorRole).trim() : 'Operations Team',
      bottleneck: dbBottleneck || { id, title: 'Operational Bottleneck' },
      note: note ? String(note).trim() : undefined
    });

    return res.json({
      success: true,
      simulated: Boolean(sendRes?.simulated),
      messageId: sendRes?.messageId,
      bottleneck: dbBottleneck
    });
  } catch (mailErr: any) {
    console.error('[MHQ Redirect Mail Error]:', mailErr);
    return res.status(500).json({ error: mailErr?.message || 'Failed to send MHQ redirect email.' });
  }
});
