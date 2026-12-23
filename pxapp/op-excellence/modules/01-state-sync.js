// ==================== 1. DATA & STATE ====================
function getCurrentIndianFYStartYear(dt = new Date()) {
  return dt.getMonth() >= 3 ? dt.getFullYear() : dt.getFullYear() - 1;
}
function formatFyCode(startYr) {
  return 'FY' + String(startYr).slice(-2) + '-' + String(startYr + 1).slice(-2);
}
function getRollingYears(dt = new Date()) {
  const endStartYr = Math.max(2026, getCurrentIndianFYStartYear(dt));
  return [4, 3, 2, 1, 0].map(offset => formatFyCode(endStartYr - offset));
}
const YEARS = getRollingYears(new Date()); // 5 rolling FYs: FY22-23..FY26-27 now; auto-rolls to FY23-24..FY27-28 from Apr 2027

const roleDisplayNames = {
  custom: 'Custom Access',
  founder: 'Founder & Co-Founder',
  president: 'O/o the President',
  president_ops: 'President Operations',
  president_med: 'President Med. Adm & Qlty',
  president_ops_lead: 'O/o the President',
  ec_member: 'Executive Committee Member',
  leadership_council: 'Leadership Council Member',
  mhq_ops: 'MHQ Operations Team',
  unit_head: 'Hospital Unit Head',
  superadmin: 'Super Admin',
  auditor: 'Internal Auditor & NABH'
};

const DEFAULT_CONFIG = {
  lightLogo: 'sankara_logo_official.png',
  darkLogo: 'sankara_logo_white_text.png',
  appTitle: 'OPERATIONAL EXCELLENCE & STRATEGIC GOVERNANCE',
  appSubtitle: 'Office of the President',
  loginBadge: '',
  loginHeadline: 'Operational excellence across Sankara.',
  loginCardTitle: 'Sankara Operational Excellence Platform',
  loginCardSubtitle: 'Sankara Eye Foundation, India',
  adDomain: 'sankaraeye.com',
  superAdminEmail: 'is.support@sankaraeye.com',
  superAdminCcEmail: 'saurabhrai@sankaraeye.com',
  notificationPolicy: {
    enabled: true,
    allowPresident: true,
    allowLeadership: false,
    allowSelective: true
  },
  smtp: {
    host: 'smtp.zoho.com',
    port: 465,
    secure: true,
    user: 'is.support@sankaraeye.com',
    pass: '',
    from: 'Sankara IT Support <is.support@sankaraeye.com>'
  },
  footerText: '© Sankara Eye Foundation, India • Sri Kanchi Kamakoti Medical Trust',
  linkedSheetMirror: true,
  linkedSheetLocked: false,
  months: [
    { value: 'Dec 2026', label: 'December 2026 (FY26-27)' },
    { value: 'Nov 2026', label: 'November 2026 (FY26-27)' },
    { value: 'Oct 2026', label: 'October 2026 (FY26-27)' },
    { value: 'Sep 2026', label: 'September 2026 (FY26-27)' },
    { value: 'Aug 2026', label: 'August 2026 (FY26-27)' }
  ],
  buckets: [
    'Clinical Excellence & OT',
    'Community Outreach & GoV',
    'Financial & Revenue',
    'NABH Quality & Infrastructure'
  ]
};

const DEFAULT_UNITS = [
  { code:'AND', prefix:'SEH', name:'SEH-ANAND', city:'Anand', state:'Gujarat', head:'Sudeep Mehta', custom:false },
  { code:'BLR', prefix:'SEH', name:'SEH-BANGALORE', city:'Bangalore', state:'Karnataka', head:'Guruprasad S', custom:false },
  { code:'CCH', prefix:'SEH', name:'SEH-CITY HOSPITAL', city:'Coimbatore City', state:'Tamil Nadu', head:'Kanmani S', custom:false },
  { code:'CBE', prefix:'SEH', name:'SEH-COIMBATORE', city:'Coimbatore', state:'Tamil Nadu', head:'Binitha Harish & Shanthi M', custom:false },
  { code:'GNT', prefix:'SEH', name:'SEH-GUNTUR', city:'Guntur', state:'Andhra Pradesh', head:'Tripura Ch & Madhavi Machavarapu', custom:false },
  { code:'HYD', prefix:'SEH', name:'SEH-HYDERABAD', city:'Hyderabad', state:'Telangana', head:'Srinivasa Rao Pokala', custom:false },
  { code:'IND', prefix:'SEH', name:'SEH-INDORE', city:'Indore', state:'Madhya Pradesh', head:'Dr. Kamender Kumar Singh', custom:false },
  { code:'JAI', prefix:'SEH', name:'SEH-JAIPUR', city:'Jaipur', state:'Rajasthan', head:'Dr. Nishant Jain', custom:false },
  { code:'KAN', prefix:'SEH', name:'SEH-KANPUR', city:'Kanpur', state:'Uttar Pradesh', head:'Dr Rahul K Singh', custom:false },
  { code:'KKL', prefix:'SEH', name:'SEH-KRISHNANKOIL', city:'Krishnankoil', state:'Tamil Nadu', head:'Aswathaman', custom:false },
  { code:'LDH', prefix:'SEH', name:'SEH-LUDHIANA', city:'Ludhiana', state:'Punjab', head:'Jaspreet Singh', custom:false },
  { code:'SMG', prefix:'SEH', name:'SEH-SHIMOGA', city:'Shimoga', state:'Karnataka', head:'Gayatri Shantharam & Anitha S', custom:false },
  { code:'VNS', prefix:'SEH', name:'SEH-VARANASI', city:'Varanasi', state:'Uttar Pradesh', head:'Dr. Bharat Singh', custom:false },
  { code:'PVL', prefix:'RJSEH', name:'RJSEH-PANVEL', city:'Panvel', state:'Maharashtra', head:'Dr. Rajesh Kapse', custom:false }
];

const DEFAULT_USERS = [
  // Institutional Founders
  { id:'USR-000001', fname:'Dr. R V', lname:'Ramani', email:'drrvr@sankaraeye.com', empId:'000001', role:'founder', unit:'ALL', dept:'Founder', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-000002', fname:'Dr. Radha', lname:'Ramani', email:'drrr@sankaraeye.com', empId:'000002', role:'founder', unit:'ALL', dept:'Co Founder', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },

  // Presidents & LC Members (Leadership Council)
  { id:'USR-000066', fname:'Dr. Kaushik', lname:'Murali', email:'kaushik@sankaraeye.com', empId:'000066', role:'president_med', unit:'ALL', dept:'President – Medical Administration, Quality', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-000193', fname:'Mr. Bharath', lname:'Balasubramaniam', email:'bharath@sankaraeye.com', empId:'000193', role:'president_ops', unit:'ALL', dept:'President – Operations & Administration', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-000508', fname:'Ms. Srini', lname:'Karthikeyan', email:'srini@sankaraeye.com', empId:'000508', role:'leadership_council', unit:'ALL', dept:'Chief People Officer', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-004955', fname:'Mr. Sankaran G.', lname:'Sreenivasan', email:'sankaran@sankaraeye.com', empId:'004955', role:'leadership_council', unit:'ALL', dept:'Chief Financial Services', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },

  // Office of the President (MHQ Operations)
  { id:'USR-010672', fname:'Mr. Saurabh Kumar', lname:'Rai', email:'saurabhrai@sankaraeye.com', empId:'010672', role:'president', unit:'ALL', dept:'Operations — O/o the President', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },

  // Executive Council (EC) Members (Keeps tabs on all units from MHQ)
  { id:'USR-007961', fname:'Senthilraja', lname:'R', email:'senthilraja@sankaraeye.com', empId:'007961', role:'ec_member', unit:'ALL', dept:'Head - CORP', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-004328', fname:'C', lname:'Gnanasekaran', email:'gnanasekaran@sankaraeye.com', empId:'004328', role:'ec_member', unit:'ALL', dept:'Head - Business Services', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-005781', fname:'Narendra B', lname:'Marathe', email:'narendramarathe@sankaraeye.com', empId:'005781', role:'ec_member', unit:'ALL', dept:'Head - Marketing', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },

  // Office of the President / MHQ Operations
  { id:'USR-010911', fname:'Mr. Sudarshan', lname:'Bhat', email:'sudarshan@sankaraeye.com', empId:'010911', role:'mhq_ops', unit:'ALL', dept:'Operations — MHQ', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-010171', fname:'Mr. Arsh', lname:'Mishra', email:'arsh.mishra@sankaraeye.com', empId:'010171', role:'mhq_ops', unit:'ALL', dept:'Operations — MHQ', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'USR-010170', fname:'Mr. Kishore', lname:'Thota', email:'kishorethota@sankaraeye.com', empId:'010170', role:'mhq_ops', unit:'ALL', dept:'Operations — MHQ', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },

  // System Administration & Compliance
  { id:'USR-010177', fname:'Prabhanjan', lname:'', email:'prabhanjan@sankaraeye.com', empId:'010177', role:'superadmin', unit:'ALL', dept:'Systems & Business Excellence', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026', isRoot:true },
  { id:'USR-000999', fname:'Saravanan', lname:'D', email:'saravanan@sankaraeye.com', empId:'010178', role:'superadmin', unit:'ALL', dept:'Chief Technology Officer', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026', isRoot:true },
  { id:'USR-000777', fname:'Internal', lname:'Auditor', email:'compliance@sankaraeye.com', empId:'000777', role:'auditor', unit:'ALL', dept:'Internal Audit & NABH Compliance', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'18 Jan 2026' },

  // Official Verified Hospital Unit Heads (Unit-Level Leaders across 14 units)
  { id:'UH-007593', fname:'Sudeep', lname:'Mehta', email:'sudeepmehta@sankaraeye.com', empId:'007593', role:'unit_head', unit:'AND', dept:'SEH-ANAND', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-008035', fname:'Guruprasad', lname:'S', email:'guruprasad@sankaraeye.com', empId:'008035', role:'unit_head', unit:'BLR', dept:'SEH-BANGALORE', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000854', fname:'Binitha', lname:'Harish', email:'binitha@sankaraeye.com', empId:'000854', role:'unit_head', unit:'CBE', dept:'SEH-COIMBATORE', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000008', fname:'Shanthi', lname:'M', email:'shanthi@sankaraeye.com', empId:'000008', role:'unit_head', unit:'CBE', dept:'SEH-COIMBATORE', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000031', fname:'Kanmani', lname:'S', email:'kanmani@sankaraeye.com', empId:'000031', role:'unit_head', unit:'CCH', dept:'SEH-CITY HOSPITAL', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000717', fname:'Tripura', lname:'Ch', email:'tripura@sankaraeye.com', empId:'000717', role:'unit_head', unit:'GNT', dept:'SEH-GUNTUR', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000716', fname:'Madhavi', lname:'Machavarapu', email:'madhavi@sankaraeye.com', empId:'000716', role:'unit_head', unit:'GNT', dept:'SEH-GUNTUR', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-010140', fname:'Srinivasa Rao', lname:'Pokala', email:'srinivas@sankaraeye.com', empId:'010140', role:'unit_head', unit:'HYD', dept:'SEH-HYDERABAD', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-009788', fname:'Dr. Kamender Kumar', lname:'Singh', email:'drkamendersingh@sankaraeye.com', empId:'009788', role:'unit_head', unit:'IND', dept:'SEH-INDORE', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-005695', fname:'Dr. Nishant', lname:'Jain', email:'Nishant@sankaraeye.com', empId:'005695', role:'unit_head', unit:'JAI', dept:'SEH-JAIPUR', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-008749', fname:'Dr Rahul K', lname:'Singh', email:'rahulsingh@sankaraeye.com', empId:'008749', role:'unit_head', unit:'KAN', dept:'SEH-KANPUR', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-007760', fname:'Aswathaman', lname:'', email:'aswathaman@sankaraeye.com', empId:'007760', role:'unit_head', unit:'KKL', dept:'SEH-KRISHNANKOIL', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000947', fname:'Jaspreet', lname:'Singh', email:'is.ldh@sankaraeye.com', empId:'000947', role:'unit_head', unit:'LDH', dept:'SEH-LUDHIANA', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-004974', fname:'Dr. Rajesh', lname:'Kapse', email:'rajeshkapse@sankaraeye.com', empId:'004974', role:'unit_head', unit:'PVL', dept:'RJSEH-PANVEL', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000352', fname:'Gayatri', lname:'Shantharam', email:'gayatri@sankaraeye.com', empId:'000352', role:'unit_head', unit:'SMG', dept:'SEH-SHIMOGA', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-000470', fname:'Anitha', lname:'S', email:'anitha@sankaraeye.com', empId:'000470', role:'unit_head', unit:'SMG', dept:'SEH-SHIMOGA', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' },
  { id:'UH-009131', fname:'Dr. Bharat', lname:'Singh', email:'bharatsingh@sankaraeye.com', empId:'009131', role:'unit_head', unit:'VNS', dept:'SEH-VARANASI', status:'Active', sso:'Microsoft Entra ID', has2FA:true, pwd:'Welcome@123', created:'01 Jan 2026' }
];

const DEFAULT_DIRECTIVES = [
  {
    id: 'DIR-101',
    plannerId: 'MS-PLN-88421',
    title: 'Deploy Mobile Sankara Mitra Vans in 35km Feeder Towns',
    unit: 'JAI',
    owner: 'Dr. Nishant Jain',
    bucket: 'Community Outreach & GoV',
    priority: 'Urgent',
    due: '2026-11-20',
    ref: 'October 2026 Review - Slide 5 Setback: Walk-in deficit 9% due to highway detour',
    notes: 'Office of the President Directive: Mobilize 2 mobile vision screening vans across Dausa and Chomu corridors to restore monthly GoV conversion above 1,100 eyes.',
    assignedBy: 'Mr. Saurabh Kumar Rai',
    assignedByRole: 'president',
    targetType: 'unit_head',
    status: 'In Progress',
    remarks: 'Van 1 route finalized. 4 camps scheduled for 16-18 Nov.',
    created: '10 Nov 2026'
  },
  {
    id: 'DIR-102',
    plannerId: 'MS-PLN-88422',
    title: 'Launch Evening Specialty OPD Clinics (4 PM - 7 PM)',
    unit: 'CBE',
    owner: 'Binitha Harish',
    bucket: 'Clinical Excellence & OT',
    priority: 'High',
    due: '2026-11-25',
    ref: 'October 2026 Review - Slide 5: Evening slot utilization at 62%',
    notes: 'President Guidance: Deploy 2 consultant ophthalmologists on rotation for evening Retina and Glaucoma clinics to expand working professional OPD capture.',
    assignedBy: 'Mr. Bharath Balasubramaniam',
    assignedByRole: 'leadership_council',
    targetType: 'unit_head',
    status: 'In Progress',
    remarks: 'Duty roster approved. Pharmacy and Opticals agreed to extend till 7:30 PM.',
    created: '11 Nov 2026'
  },
  {
    id: 'DIR-103',
    plannerId: 'TSK-88423',
    title: 'Daily Non-Paying Surgeries (GoV) Settlement Desk Audit',
    unit: 'PVL',
    owner: 'Dr. Rajesh Kapse',
    bucket: 'Financial & Revenue',
    priority: 'Urgent',
    due: '2026-11-18',
    ref: 'October 2026 Review - Slide 3: Non-Paying Surgeries (GoV) claim turnaround delay',
    notes: 'Mandatory daily 5:00 PM clearance by Nodal Officer to eliminate Non-Paying Surgeries (GoV) portal pre-authorization turnaround backlog.',
    assignedBy: 'Senthilraja R',
    assignedByRole: 'ec_member',
    targetType: 'unit_head',
    status: 'Submitted for Review',
    remarks: 'Pre-auth turnaround reduced from 48 hrs to 14 hrs. Zero backlog reported on 12 Nov.',
    created: '08 Nov 2026'
  },
  {
    id: 'DIR-104',
    plannerId: 'MS-PLN-88424',
    title: 'Bi-Annual NABH Sterilization & Infection Protocol Re-Audit',
    unit: 'ALL',
    owner: 'All Hospital Unit Heads',
    bucket: 'NABH Quality & Infrastructure',
    priority: 'High',
    due: '2026-11-15',
    ref: 'President Directive: Centralized quality benchmark across all 14 hospital units',
    notes: 'Complete microbiological air sampling and autoclave spore testing across all OT suites. Submit signed checklist to MHQ Quality lead.',
    assignedBy: 'Dr. Kaushik Murali',
    assignedByRole: 'leadership_council',
    targetType: 'unit_head',
    closedBy: 'Dr. Kaushik Murali',
    status: 'Closed',
    remarks: 'All 14 units submitted 100% compliant OT sterilization reports on 12 Nov.',
    created: '02 Nov 2026'
  }
];

const DEFAULT_AUDIT_LOGS = [
  { id:'AUD-9482', time:'13 Nov 2026, 12:15:30 PM', action:'PLANNER_TASK_ASSIGNED', category:'PLANNER_TASK', actor:'Bharath Balasubramaniam (bharath@sankaraeye.com)', target:'SEH-JAIPUR (Dr. Nishant Jain)', details:'Office of the President assigned executive directive via Microsoft Planner: Deploy Mobile Sankara Mitra Vans.', ip:'192.168.1.100', token:'sso_tok_9482a', sev:'SUCCESS', diff:'Planner ID: MS-PLN-88421 | Bucket: Community Outreach & GoV | Priority: Urgent | Due: 2026-11-20' },
  { id:'AUD-9481', time:'13 Nov 2026, 09:15:20 AM', action:'ACTIVE_DIRECTORY_SYNC', category:'AUTH_SSO', actor:'Admin IT (admin.it@sankaraeye.com)', target:'Azure AD (sankaraeye.com)', details:'Active Directory delta synchronization executed successfully. 9 identities verified.', ip:'10.0.4.12', token:'sso_tok_9481a', sev:'SUCCESS', diff:'Tenant: sankaraeye.com | Protocol: Microsoft Graph API v1.0 | Status: Healthy' },
  { id:'AUD-9480', time:'12 Nov 2026, 04:45:10 PM', action:'REPORT_SUBMITTED', category:'DATA_REPORT', actor:'Binitha Harish (binitha@sankaraeye.com)', target:'SEH-COIMBATORE (Oct 2026)', details:'Finalized and submitted monthly performance report for President review.', ip:'192.168.1.104', token:'sso_tok_8821c', sev:'INFO', diff:'Status updated: PENDING -> SUBMITTED | OP: 13,340 | IP: 2,392' },
  { id:'AUD-9479', time:'11 Nov 2026, 02:18:44 PM', action:'USER_UPDATED', category:'USER_MGMT', actor:'Admin IT (admin.it@sankaraeye.com)', target:'Dr. Nishant Jain (Nishant@sankaraeye.com)', details:'Updated user profile and verified Active Directory 2FA policy for Unit Head account.', ip:'10.0.4.12', token:'sso_tok_7749b', sev:'INFO', diff:'has2FA: false -> true; SSO: Microsoft Entra ID' },
  { id:'AUD-9478', time:'08 Nov 2026, 11:05:32 AM', action:'USER_CREATED', category:'USER_MGMT', actor:'Admin IT (admin.it@sankaraeye.com)', target:'Dr. Rajesh Kapse (rajeshkapse@sankaraeye.com)', details:'Created new user profile linked to Active Directory and assigned to RJSEH-PANVEL.', ip:'10.0.4.12', token:'sso_tok_6612d', sev:'SUCCESS', diff:'Created User [USR-114] with Role: unit_head, Unit: PVL, SSO: Microsoft Entra ID' }
];

function genSeries(base, growthArr) {
  let arr = [Math.round(base)];
  for (let i = 0; i < YEARS.length - 1; i++) arr.push(Math.round(arr[i] * (growthArr[i] || 1.05)));
  return arr;
}
function genDecSeries(base, growthArr) {
  let arr = [Number(base.toFixed(1))];
  for (let i = 0; i < YEARS.length - 1; i++) arr.push(Number((arr[i] * (growthArr[i] || 1.05)).toFixed(1)));
  return arr;
}

function computeRealisationVal(revLakhs, count) {
  if (revLakhs === null || revLakhs === undefined || count === null || count === undefined) return null;
  const r = Number(revLakhs);
  const c = Number(count);
  if (!Number.isFinite(r) || !Number.isFinite(c) || c <= 0) return null;
  return Math.round((r * 100000) / c);
}

function computeCampProductivityVal(govCount, campsCount) {
  if (govCount === null || govCount === undefined || campsCount === null || campsCount === undefined) return null;
  const g = Number(govCount);
  const c = Number(campsCount);
  if (!Number.isFinite(g) || !Number.isFinite(c) || c <= 0) return null;
  return Math.round(g / c);
}

const KPI_VOL_KEYS = ['op', 'newOp', 'ip', 'gov', 'camps', 'campProd'];
const KPI_FIN_KEYS = ['opRev', 'opReal', 'ipRev', 'ipReal', 'pharm', 'opt', 'dbcs'];
const KPI_MONEY_INPUT_KEYS = ['opRev', 'ipRev', 'pharm', 'opt', 'dbcs'];

function computePercentAchievedVal(actualVal, budgetVal) {
  if (actualVal === null || actualVal === undefined || budgetVal === null || budgetVal === undefined) return null;
  const a = Number(actualVal);
  const b = Number(budgetVal);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  return (a / b) * 100;
}

function renderPctAchievedBadge(actualVal, budgetVal, compact) {
  const pct = computePercentAchievedVal(actualVal, budgetVal);
  if (pct === null) return '<span class="text-slate-400 text-[10px]">&mdash;</span>';
  const r = typeof getCriteriaRules === 'function' ? getCriteriaRules() : { budgetOnTrackMin: 90, budgetWatchlistMin: 70 };
  const cls = pct > r.budgetOnTrackMin ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/70' : pct >= r.budgetWatchlistMin ? 'text-amber-700 bg-amber-50 border border-amber-200/70' : 'text-rose-700 bg-rose-50 border border-rose-200/70';
  const pad = compact ? 'px-1 py-0.5 text-[9.5px]' : 'px-1.5 py-0.5 text-[10px]';
  return `<span class="${cls} ${pad} rounded font-extrabold whitespace-nowrap">${pct.toFixed(1)}%</span>`;
}

function buildEmptyKpiGroup() {
  const emptyArr = () => YEARS.map(() => null);
  return {
    vol: { op: emptyArr(), newOp: emptyArr(), ip: emptyArr(), gov: emptyArr(), camps: emptyArr(), campProd: emptyArr() },
    fin: { opRev: emptyArr(), opReal: emptyArr(), ipRev: emptyArr(), ipReal: emptyArr(), pharm: emptyArr(), opt: emptyArr(), dbcs: emptyArr() }
  };
}

function alignGroupToYears(grp, srcYears, remap) {
  const emptyArr = () => YEARS.map(() => null);
  if (!grp.vol) grp.vol = {};
  if (!grp.fin) grp.fin = {};
  KPI_VOL_KEYS.forEach(k => { grp.vol[k] = remap ? remap(grp.vol[k]) : (Array.isArray(grp.vol[k]) && grp.vol[k].length === YEARS.length ? grp.vol[k] : remap ? remap(grp.vol[k]) : emptyArr()); });
  KPI_FIN_KEYS.forEach(k => { grp.fin[k] = remap ? remap(grp.fin[k]) : (Array.isArray(grp.fin[k]) && grp.fin[k].length === YEARS.length ? grp.fin[k] : emptyArr()); });
}

/** Round all KPI counts, realisations, and money values (to whole Actual Rupees) inside a group. */
function normalizeKpiGroupWholeNumbers(grp) {
  if (!grp) return grp;
  if (grp.vol) {
    KPI_VOL_KEYS.forEach(k => {
      if (!Array.isArray(grp.vol[k])) return;
      grp.vol[k] = grp.vol[k].map(v => (v === null || v === undefined || v === '' || isNaN(Number(v))) ? null : Math.round(Number(v)));
    });
  }
  if (grp.fin) {
    ['opReal', 'ipReal'].forEach(k => {
      if (!Array.isArray(grp.fin[k])) return;
      grp.fin[k] = grp.fin[k].map(v => (v === null || v === undefined || v === '' || isNaN(Number(v))) ? null : Math.round(Number(v)));
    });
    KPI_MONEY_INPUT_KEYS.forEach(k => {
      if (!Array.isArray(grp.fin[k])) return;
      grp.fin[k] = grp.fin[k].map(v => (v === null || v === undefined || v === '' || isNaN(Number(v))) ? null : (Math.round(Number(v) * 100000) / 100000));
    });
  }
  return grp;
}

function alignReportToYears(r) {
  if (!r || !r.vol || !r.fin) return r;
  const emptyArr = () => YEARS.map(() => null);
  const sampleArr = r.vol.op || r.fin.opRev || [];
  const srcYears = (Array.isArray(r.years) && r.years.length > 0)
    ? r.years
    : (sampleArr.length === 6 ? ['FY21-22', 'FY22-23', 'FY23-24', 'FY24-25', 'FY25-26', 'FY26-27'] : [...YEARS]);
  const sameShape = srcYears.length === YEARS.length && srcYears.every((y, i) => y === YEARS[i]);
  const remap = (arr) => YEARS.map(fy => {
    const idx = srcYears.indexOf(fy);
    return (idx !== -1 && Array.isArray(arr) && idx < arr.length) ? arr[idx] : null;
  });
  if (!sameShape) {
    alignGroupToYears(r, srcYears, remap);
    if (r.budget) alignGroupToYears(r.budget, srcYears, remap);
    r.years = [...YEARS];
  } else {
    if (!Array.isArray(r.years)) r.years = [...YEARS];
    if (!Array.isArray(r.fin.dbcs) || r.fin.dbcs.length !== YEARS.length) r.fin.dbcs = emptyArr();
  }
  if (!r.budget || !r.budget.vol || !r.budget.fin) {
    r.budget = buildEmptyKpiGroup();
  } else {
    KPI_VOL_KEYS.forEach(k => { if (!Array.isArray(r.budget.vol[k]) || r.budget.vol[k].length !== YEARS.length) r.budget.vol[k] = emptyArr(); });
    KPI_FIN_KEYS.forEach(k => { if (!Array.isArray(r.budget.fin[k]) || r.budget.fin[k].length !== YEARS.length) r.budget.fin[k] = emptyArr(); });
  }
  normalizeKpiGroupWholeNumbers(r);
  normalizeKpiGroupWholeNumbers(r.budget);
  return r;
}

function recalcGroupDerivedMetrics(grp) {
  if (!grp || !grp.vol || !grp.fin) return grp;
  normalizeKpiGroupWholeNumbers(grp);
  const idxRange = Array.from({ length: YEARS.length }, (_, i) => i);
  grp.vol.campProd = idxRange.map(i => computeCampProductivityVal(grp.vol.gov[i], grp.vol.camps[i]));
  grp.fin.opReal = idxRange.map(i => computeRealisationVal(grp.fin.opRev[i], grp.vol.op[i]));
  grp.fin.ipReal = idxRange.map(i => computeRealisationVal(grp.fin.ipRev[i], grp.vol.ip[i]));
  return grp;
}

function recalculateReportRealisations(r) {
  if (!r || !r.vol || !r.fin) return r;
  alignReportToYears(r);
  const n = YEARS.length;
  const idxRange = Array.from({ length: n }, (_, i) => i);
  if (!Array.isArray(r.vol.camps) || r.vol.camps.length !== n) {
    r.vol.camps = idxRange.map(i => (r.vol.gov && r.vol.gov[i] != null) ? Math.max(1, Math.round(Number(r.vol.gov[i]) / 52)) : null);
  }
  recalcGroupDerivedMetrics(r);
  if (r.budget) recalcGroupDerivedMetrics(r.budget);
  return r;
}

function buildEmptyReport(unit) {
  const emptyGrp = buildEmptyKpiGroup();
  return {
    years: [...YEARS],
    submitted: false,
    submittedDate: 'Pending Entry',
    status: 'Pending',
    userEdited: false,
    vol: emptyGrp.vol,
    fin: emptyGrp.fin,
    budget: buildEmptyKpiGroup(),
    prevActions: [],
    well: [],
    wrong: [],
    nextActions: []
  };
}

function hasAnyMetricAtIdx(r, fyIdx) {
  if (!r) return false;
  const volHas = r.vol && ['op','newOp','ip','gov','camps'].some(k => r.vol[k] && r.vol[k][fyIdx] != null);
  const finHas = r.fin && KPI_MONEY_INPUT_KEYS.some(k => r.fin[k] && r.fin[k][fyIdx] != null);
  return !!(volHas || finHas);
}

function hasAnyBudgetAtIdx(r, fyIdx) {
  if (!r || !r.budget) return false;
  const volHas = r.budget.vol && ['op','newOp','ip','gov','camps'].some(k => r.budget.vol[k] && r.budget.vol[k][fyIdx] != null);
  const finHas = r.budget.fin && KPI_MONEY_INPUT_KEYS.some(k => r.budget.fin[k] && r.budget.fin[k][fyIdx] != null);
  return !!(volHas || finHas);
}

function buildBaselineReport(unit, idx) {
  const isCrit = unit.code === 'JAI' || unit.code === 'KAN';
  const isRisk = unit.code === 'IND' || unit.code === 'VNS';
  const scale = [1.0, 1.35, 0.72, 1.45, 1.15, 0.92, 0.85, 0.78, 0.74, 0.88, 0.95, 0.82, 0.76, 1.05][idx % 14];
  const g = isCrit
    ? [1.05, 1.06, 1.04, 1.03, 0.91]
    : isRisk
      ? [1.07, 1.08, 1.06, 1.05, 0.98]
      : [1.08, 1.09, 1.07, 1.08, 1.09];
  const govArr = genSeries(980 * scale, g);
  const campGrowth = [1.03, 1.04, 1.04, 1.03, isCrit ? 0.94 : 1.05];
  const campsArr = genSeries(Math.max(8, Math.round(18 * scale)), campGrowth);

  const baseRep = {
    submitted: unit.code !== 'KAN',
    submittedDate: unit.code === 'KAN' ? 'Pending' : '02 Nov 2026',
    status: isCrit ? 'Critical' : isRisk ? 'Watchlist' : 'On Track',
    vol: {
      op: genSeries(9200 * scale, g),
      newOp: genSeries(3100 * scale, g),
      ip: genSeries(1650 * scale, g),
      gov: govArr,
      camps: campsArr,
      campProd: [0,0,0,0,0,0]
    },
    fin: {
      opRev: genDecSeries(46.0 * scale, g),
      opReal: [0,0,0,0,0,0],
      ipRev: genDecSeries(138.0 * scale, g),
      ipReal: [0,0,0,0,0,0],
      pharm: genDecSeries(24.5 * scale, g),
      opt: genDecSeries(19.2 * scale, g),
      dbcs: YEARS.map(() => null)
    },
    budget: buildEmptyKpiGroup(),
    prevActions: [
      { item: 'Increase rural outreach camps in 30km radius for Non-Paying Surgeries (GoV) mobilization', owner: 'Community Outreach Lead', due: '20 Oct 2026', status: isCrit ? 'Delayed' : 'Closed', remarks: isCrit ? '2 camps postponed due to local festival' : '18 camps completed; +11% Non-Paying GoV conversion' },
      { item: 'Reduce OPD-to-Surgery conversion wait time below 45 mins', owner: 'OT & OPD Coordinator', due: '25 Oct 2026', status: isRisk ? 'In Progress' : 'Closed', remarks: 'Counselling desk workflow streamlined' },
      { item: 'Optical conversion drive for presbyopia & post-op spectacle dispensing', owner: 'Optical Manager', due: '28 Oct 2026', status: 'Closed', remarks: 'Optical capture improved from 58% to 66%' }
    ],
    well: isCrit
      ? ['Zero surgical complications & 100% NABH infection control compliance maintained.', 'Pharmacy generic availability remained above 97% throughout the month.']
      : [`Achieved highest same-month Paying OP & Paying IP Surgeries in the 5-year cycle (${YEARS[0]} to ${YEARS[YEARS.length - 1]}).`, 'Non-Paying Surgeries (GoV) & camp productivity exceeded target by 8.4% via Sankara Mitra referrals.', 'Optical & Pharmacy contribution margins expanded YoY on improved counselling conversion.'],
    wrong: isCrit
      ? ['Paying OP walk-ins dropped 9% YoY due to highway diversion near hospital entrance.', '2 senior cataract surgeons on planned leave reduced OT slot utilization to 74%.', 'Non-Paying Surgeries (GoV) pre-auth turnaround delayed by 48 hrs on portal.']
      : ['Evening OPD slot utilization (4 PM - 6 PM) remained at 62% vs 80% benchmark.', 'Minor delay in Non-Paying Surgeries (GoV) batch settlement in last week.'],
    nextActions: [
      { item: isCrit ? 'Deploy mobile Sankara Mitra van at 4 feeder towns + restore full OT schedule' : 'Launch evening specialty Retina & Glaucoma clinic (4 PM - 7 PM)', owner: 'Unit Head & MS', due: '18 Nov 2026', impact: '+12% Paying OP & +180 Paying IP' },
      { item: 'Daily Non-Paying Surgeries (GoV) pre-auth desk audit at 5 PM to eliminate pending approvals', owner: 'Outreach Nodal Officer', due: '10 Nov 2026', impact: 'Zero pending approvals' },
      { item: 'Target 70% optical capture rate on all paying & subsidized OPD refractions', owner: 'Optical Lead', due: '25 Nov 2026', impact: '+₹3.2L Optical Contrib' }
    ]
  };
  return recalculateReportRealisations(baseRep);
}

function getDefaultPreviousMonthKey(refDate) {
  const d = refDate instanceof Date ? refDate : new Date();
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return `${shortMonths[prev.getMonth()]} ${prev.getFullYear()}`;
}

let state = {
  currentUser: null,
  sessionToken: null,
  ssoProvider: 'Microsoft Entra ID (Azure AD)',
  clientIp: '192.168.1.100',
  unitCode: 'CBE',
  month: getDefaultPreviousMonthKey(),
  tab: 'review',
  units: [],
  users: [],
  directives: [],
  auditLogs: [],
  reports: {},
  bpFeedback: {},
  dataCorrectionRequests: [],
  bharathTodos: [],
  notifications: [],
  pwdResetRequests: [],
  moneyUnit: (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('sankara_money_unit_v9')) || (typeof localStorage !== 'undefined' && localStorage.getItem('sankara_money_unit_v9')) || 'LAKHS',
  config: null
};

function getMoneyUnitBadgeLabel(unitOverride) {
  const u = unitOverride || (state && state.moneyUnit) || 'LAKHS';
  if (u === 'CR') return '₹Cr';
  if (u === 'K') return '₹K';
  if (u === 'ACTUAL') return '₹';
  return '₹L';
}

function convertLakhsToDisplayNumber(lakhsVal, unitOverride) {
  if (lakhsVal === null || lakhsVal === undefined || isNaN(Number(lakhsVal))) return null;
  const v = Number(lakhsVal);
  const u = unitOverride || (state && state.moneyUnit) || 'LAKHS';
  if (u === 'CR') return Number((v / 100).toFixed(2));
  if (u === 'K') return Math.round(v * 100);
  if (u === 'ACTUAL') return Math.round(v * 100000);
  return Number(v.toFixed(1));
}

function formatMoneyValue(lakhsVal, includeSymbol = true, unitOverride) {
  if (lakhsVal === null || lakhsVal === undefined || isNaN(Number(lakhsVal))) return '—';
  const v = Number(lakhsVal);
  const u = unitOverride || (state && state.moneyUnit) || 'LAKHS';
  const sign = v < 0 ? '-' : '';
  const sym = includeSymbol ? '₹' : '';
  const absV = Math.abs(v);
  if (u === 'CR') {
    return `${sign}${sym}${(absV / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
  }
  if (u === 'K') {
    return `${sign}${sym}${Math.round(absV * 100).toLocaleString('en-IN')}K`;
  }
  if (u === 'ACTUAL') {
    return `${sign}${sym}${Math.round(absV * 100000).toLocaleString('en-IN')}`;
  }
  return `${sign}${sym}${absV.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}L`;
}

function updateMoneyUnitButtons() {
  const cur = (state && state.moneyUnit) || 'LAKHS';
  ['CR', 'LAKHS', 'K', 'ACTUAL'].forEach(u => {
    const btn = document.getElementById('money-btn-' + u);
    if (!btn) return;
    btn.className = u === cur
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-[#0F4C5C] text-white shadow-2xs transition'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-white transition';
  });
}

function setMoneyUnit(unit) {
  state.moneyUnit = ['CR', 'LAKHS', 'K', 'ACTUAL'].includes(unit) ? unit : 'LAKHS';
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('sankara_money_unit_v9', state.moneyUnit);
    if (typeof localStorage !== 'undefined') localStorage.setItem('sankara_money_unit_v9', state.moneyUnit);
  } catch (e) {}
  updateMoneyUnitButtons();
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
      if (state.tab === 'forecast' && typeof renderForecastDashboard === 'function') renderForecastDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'entry') autoCalcEntryRealisations();
  if (state.tab === 'discussions') renderDiscussionsSpace();
  if (document.getElementById('pptx-preview-modal')?.classList.contains('show') && typeof renderSlidesPreviewModalContent === 'function') {
    renderSlidesPreviewModalContent();
  }
}

function getSafeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (e) {
    return null;
  }
}

function safeStorageGet(store, key) {
  try { return store ? store.getItem(key) : null; } catch (e) { return null; }
}
function safeStorageSet(store, key, val) {
  try {
    if (!store) return false;
    store.setItem(key, val);
    return true;
  } catch (e) {
    return false;
  }
}
function safeStorageJson(store, key, fallback) {
  try {
    const raw = safeStorageGet(store, key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function buildCompactAuditLogsForStorage(logs) {
  return (Array.isArray(logs) ? logs : []).slice(0, 80).map((entry, idx) => {
    if (!entry || typeof entry !== 'object') return entry;
    const copy = { ...entry };
    if (copy.undoData && (idx >= 3 || JSON.stringify(copy.undoData).length > 8192)) {
      delete copy.undoData;
    }
    return copy;
  });
}

function loadState() {
  const STORAGE_KEY_VER = 'sankara_v9_task_governance';
  const ls = typeof localStorage !== 'undefined' ? localStorage : null;
  const isMigrated = safeStorageGet(ls, STORAGE_KEY_VER);

  if (!isMigrated) {
    // Preserve custom user-added units or users from v7 if any exist, while replacing placeholders
    const prevUnits = safeStorageJson(ls, 'sankara_units_v8', null) || safeStorageJson(ls, 'sankara_units_v7', []);
    const customUnits = (Array.isArray(prevUnits) ? prevUnits : []).filter(u => u && u.custom);
    state.units = JSON.parse(JSON.stringify(DEFAULT_UNITS)).concat(customUnits);

    const prevUsers = safeStorageJson(ls, 'sankara_users_v8', null) || safeStorageJson(ls, 'sankara_users_v7', []);
    const placeholderIds = new Set(['USR-000010','USR-000020','USR-000050','USR-010','USR-020','USR-050']);
    const officialEmpIds = new Set(DEFAULT_USERS.map(u => u.empId));
    const userAddedAccounts = (Array.isArray(prevUsers) ? prevUsers : []).filter(u => u && !placeholderIds.has(u.id) && !officialEmpIds.has(u.empId));
    state.users = JSON.parse(JSON.stringify(DEFAULT_USERS)).concat(userAddedAccounts);

    const prevDirs = safeStorageJson(ls, 'sankara_directives_v8', null) || safeStorageJson(ls, 'sankara_directives_v7', []);
    const customDirs = (Array.isArray(prevDirs) ? prevDirs : []).filter(d => d && !['DIR-101','DIR-102','DIR-103','DIR-104'].includes(d.id)).map(d => ({ targetType:'unit_head', assignedByRole:'president_ops_lead', ...d }));
    state.directives = customDirs.concat(JSON.parse(JSON.stringify(DEFAULT_DIRECTIVES)));
    const prevAuds = safeStorageJson(ls, 'sankara_audits_v8', null) || safeStorageJson(ls, 'sankara_audits_v7', null);
    state.auditLogs = Array.isArray(prevAuds) ? prevAuds : JSON.parse(JSON.stringify(DEFAULT_AUDIT_LOGS));

    const preSavedBharathTodos = safeStorageJson(ls, 'sankara_bharath_todos_v9', null);
    state.bharathTodos = Array.isArray(preSavedBharathTodos) ? preSavedBharathTodos : getDefaultBharathTodos();
    state.notifications = safeStorageJson(ls, 'sankara_notifications_v9', []);
    state.pwdResetRequests = safeStorageJson(ls, 'sankara_pwd_resets_v9', []);

    safeStorageSet(ls, STORAGE_KEY_VER, 'true');
    saveState(false, false);
  } else {
    state.units = safeStorageJson(ls, 'sankara_units_v9', null) || JSON.parse(JSON.stringify(DEFAULT_UNITS));
    state.users = safeStorageJson(ls, 'sankara_users_v9', null) || JSON.parse(JSON.stringify(DEFAULT_USERS));
    state.directives = safeStorageJson(ls, 'sankara_directives_v9', null) || JSON.parse(JSON.stringify(DEFAULT_DIRECTIVES));
    state.auditLogs = safeStorageJson(ls, 'sankara_audits_v9', null) || JSON.parse(JSON.stringify(DEFAULT_AUDIT_LOGS));
    const savedBharathTodos = safeStorageJson(ls, 'sankara_bharath_todos_v9', null);
    state.bharathTodos = Array.isArray(savedBharathTodos) ? savedBharathTodos : getDefaultBharathTodos();
    state.notifications = safeStorageJson(ls, 'sankara_notifications_v9', []);
    state.pwdResetRequests = safeStorageJson(ls, 'sankara_pwd_resets_v9', []);
  }
  normalizeUnitsListStatus(state.units);

  const savedConfig = safeStorageJson(ls, 'sankara_config_v9', null) || safeStorageJson(ls, 'sankara_config_v8', null) || safeStorageJson(ls, 'sankara_config_v7', null);
  state.config = savedConfig ? { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), ...savedConfig } : JSON.parse(JSON.stringify(DEFAULT_CONFIG));

  const savedReports = safeStorageJson(ls, 'sankara_reports_v9', null) || safeStorageJson(ls, 'sankara_reports_v8', null) || safeStorageJson(ls, 'sankara_reports_v7', null);
  if (savedReports && typeof savedReports === 'object') {
    state.reports = savedReports;
  } else {
    state.reports = {};
    safeStorageSet(ls, 'sankara_reports_v9', '{}');
  }

  state.bpFeedback = safeStorageJson(ls, 'sankara_bp_feedback_v9', {});
  state.dataCorrectionRequests = safeStorageJson(ls, 'sankara_data_flags_v9', []);
  if (!Array.isArray(state.dataCorrectionRequests)) state.dataCorrectionRequests = [];
  if (!Array.isArray(state.bharathTodos)) state.bharathTodos = getDefaultBharathTodos();
  if (!Array.isArray(state.notifications)) state.notifications = [];
  if (!Array.isArray(state.pwdResetRequests)) state.pwdResetRequests = [];
  state.dataCorrectionRequests.forEach(f => {
    if (!f) return;
    f.status = typeof normalizeTicketStatus === 'function' ? normalizeTicketStatus(f.status) : f.status;
  });

  // Clean legacy GoV + CM Scheme & Active Directory / Task Tracker subtitle text + clear any unedited synthetic future months (>= Nov 2026)
  const cleanLegacyText = (s) => typeof s === 'string'
    ? s.replace(/GoV\s*(&|&amp;|\+)\s*CM\s*Schemes?/gi, 'Non-Paying Surgeries (GoV)').replace(/CM\s*Schemes?/gi, 'Non-Paying Surgeries (GoV)').replace(/Gift\s+of\s+Vision\s*\(GoV\)|Gift\s+of\s+Vision/gi, 'Non-Paying Surgeries (GoV)')
    : s;
  if (state.config && state.config.appSubtitle) {
    state.config.appSubtitle = state.config.appSubtitle
      .replace(/\s*•\s*Active Directory\s*•\s*(MS Planner|Task Tracker)/gi, '')
      .trim() || 'Office of the President';
  }
  if (state.config && (!state.config.loginCardTitle || state.config.loginCardTitle === 'Operational Excellence Platform')) {
    state.config.loginCardTitle = 'Sankara Operational Excellence Platform';
  }
  if (state.config && state.config.loginBadge === 'Performance Governance Platform — Sankara Eye Hospitals') {
    state.config.loginBadge = '';
  }
  if (state.config && (!state.config.loginHeadline || state.config.loginHeadline.includes('preventable and curable blindness') || state.config.loginHeadline === 'Clinical and operational excellence across every unit.' || state.config.loginHeadline === 'Operational excellence across every unit.')) {
    state.config.loginHeadline = DEFAULT_CONFIG.loginHeadline;
  }
  if (state.config && (!state.config.loginCardSubtitle || state.config.loginCardSubtitle === 'Sankara Eye Hospitals' || state.config.loginCardSubtitle === 'Sankara Eye Hospital')) {
    state.config.loginCardSubtitle = DEFAULT_CONFIG.loginCardSubtitle;
  }
  if (state.config && (!state.config.footerText || !state.config.footerText.startsWith('©') || state.config.footerText.includes('Sankara Eye Hospitals'))) {
    state.config.footerText = DEFAULT_CONFIG.footerText;
  }
  (state.directives || []).forEach(d => {
    d.title = cleanLegacyText(d.title);
    d.ref = cleanLegacyText(d.ref);
    d.notes = cleanLegacyText(d.notes);
  });
  let reportsCleaned = false;
  Object.keys(state.reports || {}).forEach(k => {
    const r = state.reports[k];
    if (!r || !r.userEdited) {
      delete state.reports[k];
      reportsCleaned = true;
      return;
    }
    const mKey = k.split('|')[1];
    const rSeq = parseMonthKeyToSeq(mKey);
    if (Array.isArray(r.prevActions) && rSeq !== null) {
      const filteredPrev = r.prevActions.filter(a => {
        const oSeq = a && parseMonthKeyToSeq(a.originMonth);
        return oSeq === null || oSeq < rSeq;
      });
      if (filteredPrev.length !== r.prevActions.length) {
        r.prevActions = filteredPrev;
        reportsCleaned = true;
      }
    }
    (r.prevActions || []).forEach(a => { a.item = cleanLegacyText(a.item); a.remarks = cleanLegacyText(a.remarks); });
    (r.nextActions || []).forEach(a => { a.item = cleanLegacyText(a.item); });
    if (Array.isArray(r.well)) r.well = r.well.map(cleanLegacyText);
    if (Array.isArray(r.wrong)) r.wrong = r.wrong.map(cleanLegacyText);
    recalculateReportRealisations(r);
  });
  Object.keys(state.reports || {}).forEach(k => {
    const r = state.reports[k];
    if (r && r.userEdited) {
      const [uCode, mKey] = k.split('|');
      if (uCode && mKey) syncCalendarMonthReport(uCode, mKey, r.submittedDate);
    }
  });
  if (reportsCleaned) safeStorageSet(typeof localStorage !== 'undefined' ? localStorage : null, 'sankara_reports_v9', JSON.stringify(state.reports));
}

function persistStateToLocalStorage() {
  const ls = typeof localStorage !== 'undefined' ? localStorage : null;
  if (!ls) return;
  safeStorageSet(ls, 'sankara_units_v9', JSON.stringify(state.units || []));
  safeStorageSet(ls, 'sankara_users_v9', JSON.stringify(state.users || []));
  safeStorageSet(ls, 'sankara_directives_v9', JSON.stringify(state.directives || []));
  safeStorageSet(ls, 'sankara_bp_feedback_v9', JSON.stringify(state.bpFeedback || {}));
  safeStorageSet(ls, 'sankara_data_flags_v9', JSON.stringify(state.dataCorrectionRequests || []));
  safeStorageSet(ls, 'sankara_bharath_todos_v9', JSON.stringify(state.bharathTodos || []));
  safeStorageSet(ls, 'sankara_notifications_v9', JSON.stringify(state.notifications || []));
  safeStorageSet(ls, 'sankara_pwd_resets_v9', JSON.stringify(state.pwdResetRequests || []));
  if (state.config) safeStorageSet(ls, 'sankara_config_v9', JSON.stringify(state.config));
  safeStorageSet(ls, 'sankara_audits_v9', JSON.stringify(buildCompactAuditLogsForStorage(state.auditLogs)));
  if (!safeStorageSet(ls, 'sankara_reports_v9', JSON.stringify(state.reports || {}))) {
    // Fallback on quota-constrained iOS browsers: persist user-edited reports only, keep full dataset in memory
    try {
      const compactReports = {};
      Object.keys(state.reports || {}).forEach(k => {
        if (state.reports[k] && state.reports[k].userEdited) compactReports[k] = state.reports[k];
      });
      safeStorageSet(ls, 'sankara_reports_v9', JSON.stringify(compactReports));
    } catch (e) {}
  }
}

function saveState(immediate = false, markLocalEdit = true) {
  persistStateToLocalStorage();
  if (!isApplyingServerUpdate && markLocalEdit) {
    try {
      const ls = getSafeStorage();
      if (ls) {
        safeStorageSet(ls, 'sankara_opex_has_local_edits_v1', '1');
        safeStorageSet(ls, 'sankara_opex_pending_sync_v1', String(Date.now()));
      }
    } catch (e) {}
  }
  if (serverSyncReady && !isApplyingServerUpdate) {
    if (immediate) {
      if (serverPushDebounce) {
        clearTimeout(serverPushDebounce);
        serverPushDebounce = null;
      }
      if (typeof pushStateToServer === 'function') pushStateToServer('sync');
    } else if (typeof queuePushStateToServer === 'function') {
      queuePushStateToServer();
    }
  }
}

const SYNC_CLIENT_ID = 'cli_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
let serverSyncReady = false;
let serverSupportsPatch = false;
let serverDbVersion = 0;
let isApplyingServerUpdate = false;
let staticDbFallbackMode = false;
let serverPushInFlight = Promise.resolve();
let serverPushDebounce = null;
let serverEventSource = null;
let serverPollTimer = null;
let lastSyncToastAt = 0;

function isHttpServerRuntime() {
  return typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol || '') && typeof fetch === 'function';
}

function buildSharedStatePayload() {
  return {
    units: state.units || [],
    users: state.users || [],
    directives: state.directives || [],
    auditLogs: state.auditLogs || [],
    reports: state.reports || {},
    bpFeedback: state.bpFeedback || {},
    dataCorrectionRequests: state.dataCorrectionRequests || [],
    bharathTodos: state.bharathTodos || [],
    notifications: state.notifications || [],
    pwdResetRequests: state.pwdResetRequests || [],
    config: state.config || null
  };
}

function hasCustomConfigEdits() {
  const cfg = state.config;
  if (!cfg || typeof cfg !== 'object') return false;
  if (cfg.linkedSheetUrl) return true;
  if (cfg.criteriaRules && typeof cfg.criteriaRules === 'object') {
    const r = cfg.criteriaRules;
    if (
      Number(r.budgetOnTrackMin) !== DEFAULT_CRITERIA_RULES.budgetOnTrackMin ||
      Number(r.budgetWatchlistMin) !== DEFAULT_CRITERIA_RULES.budgetWatchlistMin ||
      Number(r.yoyOnTrackMin) !== DEFAULT_CRITERIA_RULES.yoyOnTrackMin ||
      Number(r.yoyWatchlistMin) !== DEFAULT_CRITERIA_RULES.yoyWatchlistMin
    ) {
      return true;
    }
  }
  if (cfg.appTitle !== DEFAULT_CONFIG.appTitle || cfg.appSubtitle !== DEFAULT_CONFIG.appSubtitle) return true;
  if (JSON.stringify(cfg.months || []) !== JSON.stringify(DEFAULT_CONFIG.months || [])) return true;
  if (JSON.stringify(cfg.buckets || []) !== JSON.stringify(DEFAULT_CONFIG.buckets || [])) return true;
  if (JSON.stringify(cfg.notificationPolicy || null) !== JSON.stringify(DEFAULT_CONFIG.notificationPolicy || null)) return true;
  if (JSON.stringify(cfg.smtp || null) !== JSON.stringify(DEFAULT_CONFIG.smtp || null)) return true;
  return false;
}

function hasMeaningfulLocalData() {
  try {
    const ls = getSafeStorage();
    if (ls && ls.getItem('sankara_opex_has_local_edits_v1') === '1') return true;
  } catch (e) {}
  const repCount = Object.keys(state.reports || {}).length;
  const flagCount = (state.dataCorrectionRequests || []).length;
  const bpCount = Object.keys(state.bpFeedback || {}).length;
  const customUnits = (state.units || []).some(u => u.custom) || (state.units || []).length !== DEFAULT_UNITS.length;
  const customDirs = (state.directives || []).length !== DEFAULT_DIRECTIVES.length;
  const customTodos = (state.bharathTodos || []).length > 0;
  return repCount > 0 || flagCount > 0 || bpCount > 0 || customUnits || customDirs || customTodos || hasCustomConfigEdits();
}

let lastSyncedDomainJson = null;
let lastSyncedReportJson = new Map();
let lastSyncedAuditIds = new Set();
let lastSyncedAuditOutcomeJson = new Map();

function getAuditOutcomeSig(a) {
  if (!a) return '';
  return JSON.stringify({
    restoredAt: a.restoredAt || '',
    restoredBy: a.restoredBy || '',
    restoreRemark: a.restoreRemark || '',
    resolvedAt: a.resolvedAt || '',
    resolvedBy: a.resolvedBy || '',
    resolutionRemark: a.resolutionRemark || ''
  });
}

function captureSyncBaselines() {
  lastSyncedDomainJson = {
    units: JSON.stringify(state.units || []),
    users: JSON.stringify(state.users || []),
    directives: JSON.stringify(state.directives || []),
    bpFeedback: JSON.stringify(state.bpFeedback || {}),
    dataCorrectionRequests: JSON.stringify(state.dataCorrectionRequests || []),
    bharathTodos: JSON.stringify(state.bharathTodos || []),
    notifications: JSON.stringify(state.notifications || []),
    pwdResetRequests: JSON.stringify(state.pwdResetRequests || []),
    config: JSON.stringify(state.config || null)
  };
  const nextRepMap = new Map();
  const reps = state.reports || {};
  Object.keys(reps).forEach(k => {
    nextRepMap.set(k, JSON.stringify(reps[k]));
  });
  lastSyncedReportJson = nextRepMap;
  const nextAudIds = new Set();
  const nextAudOutcomes = new Map();
  (state.auditLogs || []).forEach(a => {
    if (!a || !a.id) return;
    nextAudIds.add(a.id);
    nextAudOutcomes.set(a.id, getAuditOutcomeSig(a));
  });
  lastSyncedAuditIds = nextAudIds;
  lastSyncedAuditOutcomeJson = nextAudOutcomes;
}

function buildServerDeltaPatch() {
  if (!lastSyncedDomainJson) {
    return { patch: null, useFullData: true };
  }
  const patch = {};
  const scalarDomains = [
    ['units', state.units || []],
    ['users', state.users || []],
    ['directives', state.directives || []],
    ['bpFeedback', state.bpFeedback || {}],
    ['dataCorrectionRequests', state.dataCorrectionRequests || []],
    ['bharathTodos', state.bharathTodos || []],
    ['notifications', state.notifications || []],
    ['pwdResetRequests', state.pwdResetRequests || []],
    ['config', state.config || null]
  ];
  scalarDomains.forEach(([dom, val]) => {
    const serialized = JSON.stringify(val);
    if (serialized !== lastSyncedDomainJson[dom]) {
      patch[dom] = val;
    }
  });

  const reps = state.reports || {};
  const updated = {};
  const deleted = [];
  let hasReportDelta = false;
  Object.keys(reps).forEach(k => {
    const serialized = JSON.stringify(reps[k]);
    if (lastSyncedReportJson.get(k) !== serialized) {
      updated[k] = reps[k];
      hasReportDelta = true;
    }
  });
  lastSyncedReportJson.forEach((_, k) => {
    if (!Object.prototype.hasOwnProperty.call(reps, k)) {
      deleted.push(k);
      hasReportDelta = true;
    }
  });
  if (hasReportDelta) {
    patch.reportsPatch = { updated, deleted };
  }

  const freshAudits = (state.auditLogs || []).filter(a => a && a.id && !lastSyncedAuditIds.has(a.id));
  if (freshAudits.length > 0) {
    patch.auditLogsAppend = freshAudits;
  }
  const updatedAudits = (state.auditLogs || []).filter(a =>
    a && a.id && lastSyncedAuditIds.has(a.id) && lastSyncedAuditOutcomeJson.get(a.id) !== getAuditOutcomeSig(a)
  ).map(a => ({
    id: a.id,
    restoredAt: a.restoredAt || '',
    restoredBy: a.restoredBy || '',
    restoreRemark: a.restoreRemark || '',
    resolvedAt: a.resolvedAt || '',
    resolvedBy: a.resolvedBy || '',
    resolutionRemark: a.resolutionRemark || ''
  }));
  if (updatedAudits.length > 0) {
    patch.auditLogsUpdate = updatedAudits;
  }

  return { patch, useFullData: false };
}

function refreshLiveViewsAfterServerSync(changedDomains, changedReportKeys) {
  const doms = changedDomains instanceof Set ? changedDomains : new Set(['units', 'users', 'directives', 'auditLogs', 'reports', 'bpFeedback', 'dataCorrectionRequests', 'config']);
  const repKeys = changedReportKeys instanceof Set ? changedReportKeys : new Set();

  if (doms.has('config') && typeof applyPlatformConfig === 'function') applyPlatformConfig();
  if (doms.has('units') && typeof populateUnitDropdowns === 'function') populateUnitDropdowns();
  if (doms.has('units') && typeof populateDirectiveFilterUnits === 'function') populateDirectiveFilterUnits();
  if ((doms.has('users') || doms.has('units')) && typeof populateQuickLoginPills === 'function') populateQuickLoginPills();
  if (!state.currentUser) return;

  if ((doms.has('directives') || doms.has('units') || doms.has('config')) && typeof updatePlannerNavCount === 'function') {
    updatePlannerNavCount(state.currentUser);
  }
  if ((doms.has('reports') || doms.has('units')) && typeof renderSubmissionReminderBanner === 'function') {
    renderSubmissionReminderBanner();
  }
  if ((doms.has('dataCorrectionRequests') || doms.has('reports') || doms.has('units')) && typeof updateB6YFlagBadge === 'function') {
    updateB6YFlagBadge();
  }

  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const isEditingIn = (secId) => {
    const sec = typeof document !== 'undefined' ? document.getElementById(secId) : null;
    return !!(sec && activeEl && sec.contains(activeEl) && /^(INPUT|TEXTAREA|SELECT)$/i.test(activeEl.tagName || ''));
  };

  if (state.tab === 'network' && (doms.has('reports') || doms.has('units') || doms.has('config')) && typeof renderNetwork === 'function') {
    renderNetwork();
  }
  if (state.tab === 'kpi' && (doms.has('reports') || doms.has('units') || doms.has('config')) && typeof renderKpiDashboard === 'function') {
    renderKpiDashboard();
  }
  if ((doms.has('reports') || doms.has('units') || doms.has('config')) && typeof updateFocusAreasGapBadge === 'function') {
    updateFocusAreasGapBadge();
    if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  }
  if (state.tab === 'review') {
    const touchesViewedUnit = doms.has('units') || doms.has('config') || repKeys.size === 0 && doms.has('reports') || [...repKeys].some(k => k.startsWith(state.unitCode + '|'));
    if (touchesViewedUnit && typeof renderReview === 'function') {
      renderReview();
    } else if (doms.has('dataCorrectionRequests') && typeof renderReviewFlagsBanner === 'function') {
      renderReviewFlagsBanner(state.unitCode, state.month);
    }
  }
  if (state.tab === 'planner' && (doms.has('directives') || doms.has('units') || doms.has('config')) && typeof renderPlannerBoard === 'function') {
    renderPlannerBoard();
  }
  if ((doms.has('bharathTodos') || doms.has('units')) && typeof updateBharathPlannerNavCount === 'function') {
    updateBharathPlannerNavCount(state.currentUser);
    if (state.tab === 'bharath_planner' && typeof renderBharathPlanner === 'function') renderBharathPlanner();
  }
  if ((doms.has('notifications') || doms.has('config') || doms.has('users')) && typeof updateNotificationBellBadge === 'function') {
    updateNotificationBellBadge();
  }
  if (state.tab === 'superadmin' && doms.has('pwdResetRequests') && typeof renderPwdResetQueue === 'function') {
    renderPwdResetQueue();
  }
  if (state.tab === 'discussions' && (doms.has('dataCorrectionRequests') || doms.has('reports') || doms.has('units')) && !isEditingIn('sec-discussions') && typeof renderDiscussionsSpace === 'function') {
    renderDiscussionsSpace();
  }
  if (state.tab === 'users' && (doms.has('users') || doms.has('units')) && typeof renderUsersTable === 'function') {
    renderUsersTable();
  }
  if (state.tab === 'audit' && doms.has('auditLogs') && typeof renderAuditTable === 'function') {
    renderAuditTable();
  }
  if (state.tab === 'practices' && (doms.has('bpFeedback') || doms.has('reports') || doms.has('units')) && typeof renderBestPractices === 'function') {
    renderBestPractices();
  }
  if (state.tab === 'org' && (doms.has('users') || doms.has('units')) && typeof renderOrgChart === 'function') {
    renderOrgChart();
  }
  if (state.tab === 'admin' && !isEditingIn('sec-admin') && (doms.has('units') || doms.has('users') || doms.has('config'))) {
    if (typeof renderAdminTable === 'function') renderAdminTable();
    if (typeof renderSuperAdminStudio === 'function') renderSuperAdminStudio();
  }
  if (state.tab === 'backend6y' && !isEditingIn('sec-backend6y') && (doms.has('reports') || doms.has('dataCorrectionRequests') || doms.has('config') || doms.has('configSyncMeta') || doms.has('units')) && typeof renderBackend6YearGrid === 'function') {
    if (doms.has('reports') || doms.has('dataCorrectionRequests') || doms.has('config') || doms.has('units')) renderBackend6YearGrid();
    if (typeof updateLiveSyncUiStatus === 'function') updateLiveSyncUiStatus();
  }
  if (state.tab === 'entry' && !isEditingIn('sec-entry') && (doms.has('reports') || doms.has('units')) && typeof renderEntry === 'function') {
    const touchesEntryUnit = doms.has('units') || [...repKeys].some(k => k.startsWith(state.unitCode + '|'));
    if (touchesEntryUnit) renderEntry();
  }
}

function applySharedServerData(payloadData) {
  if (!payloadData || typeof payloadData !== 'object') return new Set();
  const changedDomains = new Set();
  const changedReportKeys = new Set();
  isApplyingServerUpdate = true;
  try {
    if (Array.isArray(payloadData.units) && payloadData.units.length > 0) {
      if (JSON.stringify(state.units || []) !== JSON.stringify(payloadData.units)) changedDomains.add('units');
      state.units = payloadData.units;
      normalizeUnitsListStatus(state.units);
    }
    if (Array.isArray(payloadData.users) && payloadData.users.length > 0) {
      if (JSON.stringify(state.users || []) !== JSON.stringify(payloadData.users)) changedDomains.add('users');
      state.users = payloadData.users;
    }
    if (Array.isArray(payloadData.directives)) {
      if (JSON.stringify(state.directives || []) !== JSON.stringify(payloadData.directives)) changedDomains.add('directives');
      state.directives = payloadData.directives;
    }
    if (Array.isArray(payloadData.auditLogs)) {
      if (JSON.stringify(state.auditLogs || []) !== JSON.stringify(payloadData.auditLogs)) changedDomains.add('auditLogs');
      state.auditLogs = payloadData.auditLogs;
    }
    if (payloadData.reports && typeof payloadData.reports === 'object' && !Array.isArray(payloadData.reports)) {
      const prevReps = state.reports || {};
      const nextReps = payloadData.reports;
      const allKeys = new Set([...Object.keys(prevReps), ...Object.keys(nextReps)]);
      allKeys.forEach(k => {
        if (JSON.stringify(prevReps[k] || null) !== JSON.stringify(nextReps[k] || null)) {
          changedReportKeys.add(k);
          changedDomains.add('reports');
        }
      });
      state.reports = nextReps;
      Object.keys(state.reports).forEach(k => {
        const rep = state.reports[k];
        const rSeq = parseMonthKeyToSeq(k.split('|')[1]);
        if (rep && Array.isArray(rep.prevActions) && rSeq !== null) {
          rep.prevActions = rep.prevActions.filter(a => {
            const oSeq = a && parseMonthKeyToSeq(a.originMonth);
            return oSeq === null || oSeq < rSeq;
          });
        }
        recalculateReportRealisations(rep);
      });
    }
    if (payloadData.bpFeedback && typeof payloadData.bpFeedback === 'object') {
      if (JSON.stringify(state.bpFeedback || {}) !== JSON.stringify(payloadData.bpFeedback)) changedDomains.add('bpFeedback');
      state.bpFeedback = payloadData.bpFeedback;
    }
    if (Array.isArray(payloadData.dataCorrectionRequests)) {
      if (JSON.stringify(state.dataCorrectionRequests || []) !== JSON.stringify(payloadData.dataCorrectionRequests)) changedDomains.add('dataCorrectionRequests');
      state.dataCorrectionRequests = payloadData.dataCorrectionRequests;
      state.dataCorrectionRequests.forEach(f => {
        if (!f) return;
        f.status = typeof normalizeTicketStatus === 'function' ? normalizeTicketStatus(f.status) : f.status;
      });
    }
    if (Array.isArray(payloadData.bharathTodos)) {
      if (JSON.stringify(state.bharathTodos || []) !== JSON.stringify(payloadData.bharathTodos)) changedDomains.add('bharathTodos');
      state.bharathTodos = payloadData.bharathTodos;
    }
    if (Array.isArray(payloadData.notifications)) {
      if (JSON.stringify(state.notifications || []) !== JSON.stringify(payloadData.notifications)) changedDomains.add('notifications');
      state.notifications = payloadData.notifications;
    }
    if (Array.isArray(payloadData.pwdResetRequests)) {
      if (JSON.stringify(state.pwdResetRequests || []) !== JSON.stringify(payloadData.pwdResetRequests)) changedDomains.add('pwdResetRequests');
      state.pwdResetRequests = payloadData.pwdResetRequests;
    }
    if (payloadData.config && typeof payloadData.config === 'object') {
      const mergedCfg = { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), ...payloadData.config };
      const stripSyncMeta = (c) => {
        if (!c || typeof c !== 'object') return null;
        const copy = { ...c };
        delete copy.linkedSheetLastSyncAt;
        delete copy.linkedSheetLastSig;
        return copy;
      };
      if (JSON.stringify(stripSyncMeta(state.config)) !== JSON.stringify(stripSyncMeta(mergedCfg))) {
        changedDomains.add('config');
      } else if (JSON.stringify(state.config || null) !== JSON.stringify(mergedCfg)) {
        changedDomains.add('configSyncMeta');
      }
      state.config = mergedCfg;
    }
    if (state.currentUser) {
      const refreshedUser = state.users.find(u =>
        (state.currentUser.id && u.id === state.currentUser.id) ||
        (state.currentUser.email && u.email && u.email.toLowerCase() === state.currentUser.email.toLowerCase())
      );
      if (refreshedUser && refreshedUser.status === 'Active') {
        state.currentUser = refreshedUser;
      } else if (refreshedUser && refreshedUser.status !== 'Active') {
        setTimeout(() => logout(true), 0);
      }
    }
    persistStateToLocalStorage();
    captureSyncBaselines();
    refreshLiveViewsAfterServerSync(changedDomains, changedReportKeys);
    if (changedDomains.has('users') && state.currentUser && typeof syncLivePermissionsAfterIamChange === 'function') {
      syncLivePermissionsAfterIamChange();
    }
  } finally {
    isApplyingServerUpdate = false;
  }
  return changedDomains;
}

function pushStateToServer(mode = 'sync') {
  if (!isHttpServerRuntime() || staticDbFallbackMode) return Promise.resolve();
  const actor = state.currentUser ? `${state.currentUser.fname} ${state.currentUser.lname} (${state.currentUser.role})` : 'System';
  serverPushInFlight = serverPushInFlight.then(async () => {
    try {
      let reqBody;
      if (mode === 'seed') {
        reqBody = { mode: 'seed', clientId: SYNC_CLIENT_ID, actor, data: buildSharedStatePayload() };
      } else {
        const { patch, useFullData } = buildServerDeltaPatch();
        if (!useFullData && (!patch || Object.keys(patch).length === 0)) {
          return;
        }
        if (useFullData || !serverSupportsPatch) {
          reqBody = { mode: 'sync', clientId: SYNC_CLIENT_ID, actor, data: buildSharedStatePayload() };
        } else {
          reqBody = { mode: 'sync', clientId: SYNC_CLIENT_ID, actor, patch };
        }
      }
      const sentDomainSnap = {
        units: JSON.stringify(state.units || []),
        users: JSON.stringify(state.users || []),
        directives: JSON.stringify(state.directives || []),
        bpFeedback: JSON.stringify(state.bpFeedback || {}),
        dataCorrectionRequests: JSON.stringify(state.dataCorrectionRequests || []),
        bharathTodos: JSON.stringify(state.bharathTodos || []),
        config: JSON.stringify(state.config || null)
      };
      const payloadStr = JSON.stringify(reqBody);
      const resp = await fetch(getAppApiUrl('api/state'), {
        method: 'POST',
        credentials: 'include',
        keepalive: payloadStr.length < 60000,
        headers: { 'Content-Type': 'application/json' },
        body: payloadStr
      });
      if (!resp.ok) return;
      try {
        const ls = getSafeStorage();
        if (ls) ls.removeItem('sankara_opex_pending_sync_v1');
      } catch (e) {}
      if (reqBody && reqBody.mode === 'sync') {
        lastSyncedDomainJson = sentDomainSnap;
        const nextRepMap = new Map();
        const reps = state.reports || {};
        Object.keys(reps).forEach(k => nextRepMap.set(k, JSON.stringify(reps[k])));
        lastSyncedReportJson = nextRepMap;
      } else {
        captureSyncBaselines();
      }
      const json = await parseApiJsonResponse(resp);
      if (json && json.seededExisting && json.data) {
        serverDbVersion = Number(json.version) || serverDbVersion;
        let stillHasPending = false;
        try {
          const ls = getSafeStorage();
          stillHasPending = Boolean(ls && ls.getItem('sankara_opex_pending_sync_v1'));
        } catch (e) {}
        if (!stillHasPending) {
          applySharedServerData(json.data);
        }
      } else if (json && json.version) {
        serverDbVersion = Math.max(serverDbVersion, Number(json.version));
      }
    } catch (e) {}
  });
  return serverPushInFlight;
}

function queuePushStateToServer() {
  if (!isHttpServerRuntime() || staticDbFallbackMode) return;
  if (serverPushDebounce) clearTimeout(serverPushDebounce);
  serverPushDebounce = setTimeout(() => {
    serverPushDebounce = null;
    pushStateToServer('sync');
  }, 120);
}

function flushServerPushOnUnload() {
  if (!serverSyncReady || staticDbFallbackMode || !isHttpServerRuntime() || !serverPushDebounce) return;
  clearTimeout(serverPushDebounce);
  serverPushDebounce = null;
  try {
    const actor = state.currentUser ? `${state.currentUser.fname} ${state.currentUser.lname} (${state.currentUser.role})` : 'System';
    const { patch, useFullData } = buildServerDeltaPatch();
    if (!useFullData && (!patch || Object.keys(patch).length === 0)) return;
    const reqBody = (useFullData || !serverSupportsPatch)
      ? { mode: 'sync', clientId: SYNC_CLIENT_ID, actor, data: buildSharedStatePayload() }
      : { mode: 'sync', clientId: SYNC_CLIENT_ID, actor, patch };
    fetch(getAppApiUrl('api/state'), {
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody)
    });
  } catch (e) {}
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', flushServerPushOnUnload);
  window.addEventListener('beforeunload', flushServerPushOnUnload);
}

async function loadStaticDbFallback() {
  staticDbFallbackMode = true;
  if (serverPollTimer) { clearInterval(serverPollTimer); serverPollTimer = null; }
  if (serverEventSource) { try { serverEventSource.close(); } catch (e) {} serverEventSource = null; }
  try {
    const resp = await fetch('./sankara-db.json', { cache: 'no-store' });
    if (!resp.ok) return;
    const json = await parseApiJsonResponse(resp);
    if (!json || typeof json !== 'object' || !json.data) return;
    const dbVer = Number(json.version) || 1;
    serverDbVersion = dbVer;
    let storedVer = 0;
    try { storedVer = Number(localStorage.getItem('sankara_static_db_ver') || 0); } catch (e) {}
    if (!storedVer || dbVer > storedVer || !hasMeaningfulLocalData()) {
      applySharedServerData(json.data);
      try { localStorage.setItem('sankara_static_db_ver', String(dbVer)); } catch (e) {}
    }
  } catch (e) {}
}

function getAppApiUrl(relPath) {
  const cleanRel = String(relPath || '').replace(/^\/+/, '');
  if (typeof window === 'undefined' || !window.location) return '/' + cleanRel;
  let baseDir = window.location.pathname || '/';
  if (/\.html?$/i.test(baseDir)) {
    baseDir = baseDir.slice(0, baseDir.lastIndexOf('/') + 1);
  } else if (!baseDir.endsWith('/')) {
    baseDir += '/';
  }
  return baseDir + cleanRel;
}

async function fetchKpiMomChartFromServer({ fy, unit, metric, includeAlumni = true } = {}) {
  if (!isHttpServerRuntime() || staticDbFallbackMode) return null;
  const qs = new URLSearchParams({
    fy: fy || 'FY26-27',
    unit: unit || 'ALL',
    metric: metric || 'op',
    includeAlumni: String(includeAlumni !== false)
  });
  const resp = await fetch(getAppApiUrl('api/kpi-mom-chart?' + qs.toString()), {
    cache: 'no-store',
    credentials: 'include'
  });
  return resp.ok ? resp.json() : null;
}

async function pullStateFromServer(isInitial = false) {
  if (!isHttpServerRuntime() || staticDbFallbackMode) return;
  try {
    const sinceParam = isInitial ? 0 : serverDbVersion;
    const resp = await fetch(getAppApiUrl(`api/state?since=${sinceParam}`), { cache: 'no-store', credentials: 'include' });
    if (!resp.ok) {
      if (isInitial) await loadStaticDbFallback();
      return;
    }
    const ct = (resp.headers && resp.headers.get && resp.headers.get('content-type')) || '';
    if (ct && !ct.toLowerCase().includes('json')) {
      if (isInitial) await loadStaticDbFallback();
      return;
    }
    const json = await parseApiJsonResponse(resp);
    if (!json || typeof json !== 'object') {
      if (isInitial) await loadStaticDbFallback();
      return;
    }
    if (json.supportsPatch) serverSupportsPatch = true;
    if (!json.seeded) {
      if (isInitial && hasMeaningfulLocalData()) {
        await pushStateToServer('seed');
      } else if (isInitial) {
        captureSyncBaselines();
      }
      return;
    }
    const srvVer = Number(json.version) || 0;
    const isPersistentBackend = json.persistent === true || json.storage === 'postgresql:op_excellence';
    let hasLocalEdits = false;
    let hasPendingSync = false;
    try {
      const ls = getSafeStorage();
      hasLocalEdits = Boolean(ls && ls.getItem('sankara_opex_has_local_edits_v1') === '1');
      hasPendingSync = Boolean(ls && ls.getItem('sankara_opex_pending_sync_v1'));
    } catch (e) {}

    if (isPersistentBackend) {
      if (hasPendingSync && isInitial) {
        // Flush any unconfirmed local edit (e.g. Criteria Rules saved right before refresh) instead of wiping it
        serverDbVersion = srvVer;
        lastSyncedDomainJson = null;
        if (typeof pushStateToServer === 'function') await pushStateToServer('sync');
        return;
      }
      try {
        const ls = getSafeStorage();
        if (ls && !hasPendingSync) ls.removeItem('sankara_opex_has_local_edits_v1');
      } catch (e) {}
    } else if ((hasLocalEdits || hasPendingSync) && hasMeaningfulLocalData()) {
      // Ephemeral json-fallback backend without PostgreSQL: preserve local edits on refresh & sync server memory
      serverDbVersion = srvVer;
      if (isInitial) {
        lastSyncedDomainJson = null;
        if (typeof pushStateToServer === 'function') await pushStateToServer('sync');
      }
      return;
    }

    if (!json.unchanged && json.data && (isInitial || srvVer !== serverDbVersion)) {
      serverDbVersion = srvVer;
      const changedDomains = applySharedServerData(json.data);
      const hasContentChange = ['units', 'users', 'directives', 'reports', 'bpFeedback', 'dataCorrectionRequests', 'config'].some(d => changedDomains.has(d));
      if (!isInitial && hasContentChange && state.currentUser && typeof showToast === 'function' && (Date.now() - lastSyncToastAt > 5000)) {
        lastSyncToastAt = Date.now();
        showToast('Live update synced from server.');
      }
    }
  } catch (e) {
    if (isInitial) await loadStaticDbFallback();
  }
}

function startRealtimeServerStream() {
  if (!isHttpServerRuntime() || staticDbFallbackMode) return;
  if (typeof EventSource !== 'undefined' && !serverEventSource) {
    try {
      serverEventSource = new EventSource(getAppApiUrl('api/events'), { withCredentials: true });
      serverEventSource.addEventListener('hello', (evt) => {
        try {
          const info = JSON.parse(evt.data || '{}');
          if (info.version && Number(info.version) > serverDbVersion) pullStateFromServer(false);
        } catch (e) {}
      });
      serverEventSource.addEventListener('update', (evt) => {
        try {
          const info = JSON.parse(evt.data || '{}');
          if (info.clientId !== SYNC_CLIENT_ID && Number(info.version) > serverDbVersion) {
            pullStateFromServer(false);
          }
        } catch (e) {}
      });
    } catch (e) {}
  }
  if (!serverPollTimer) {
    serverPollTimer = setInterval(() => {
      pullStateFromServer(false);
    }, 10000);
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pullStateFromServer(false);
    });
  }
}

async function initServerSync() {
  if (!isHttpServerRuntime()) return;
  await pullStateFromServer(true);
  serverSyncReady = true;
  if (!staticDbFallbackMode) {
    startRealtimeServerStream();
    try {
      const qsParams = new URLSearchParams(window.location.search || '');
      const pxToken = qsParams.get('px_token') || (typeof localStorage !== 'undefined' ? localStorage.getItem('sankara_auth_token') : '') || '';
      const isEmbedded = qsParams.get('embedded') === '1';
      const authUrl = getAppApiUrl('api/auth/me') + (pxToken ? ('?px_token=' + encodeURIComponent(pxToken)) : '');
      const headers = pxToken ? { Authorization: 'Bearer ' + pxToken } : undefined;
      const authResp = await fetch(authUrl, { cache: 'no-store', credentials: 'include', headers });
      if (authResp.ok) {
        const authJson = await authResp.json();
        if (authJson && authJson.authenticated && authJson.user) {
          const freshEmail = String(authJson.user.email || '').trim().toLowerCase();
          const matched = (state.users || []).find(u =>
            u && (u.id === authJson.user.id || (freshEmail && String(u.email || '').trim().toLowerCase() === freshEmail))
          );
          let ovMatch = null;
          if (typeof localStorage !== 'undefined') {
            try {
              const ovRaw = localStorage.getItem('sankara_users_overrides_v2');
              if (ovRaw) {
                const ovList = JSON.parse(ovRaw);
                if (Array.isArray(ovList)) {
                  const foundOv = ovList.find(o => o && (o.id === authJson.user.id || (freshEmail && String(o.email || '').trim().toLowerCase() === freshEmail)));
                  if (foundOv && typeof mapPxUserOverrideToOpEx === 'function') {
                    ovMatch = mapPxUserOverrideToOpEx(foundOv);
                  }
                }
              }
            } catch (_) {}
          }
          const targetUser = {
            ...(matched || {}),
            ...authJson.user,
            ...(ovMatch || {})
          };
          if (targetUser.status && targetUser.status !== 'Active') {
            if (typeof clearActiveSession === 'function') clearActiveSession();
            return;
          }
          const needsEnter = !state.currentUser || (isEmbedded && String(state.currentUser.email || '').toLowerCase() !== String(targetUser.email || '').toLowerCase());
          if (needsEnter && typeof enterAppWithUser === 'function') {
            enterAppWithUser(targetUser);
          } else if (state.currentUser && String(state.currentUser.email || '').toLowerCase() === String(targetUser.email || '').toLowerCase()) {
            state.currentUser = targetUser;
            if (typeof syncLivePermissionsAfterIamChange === 'function') syncLivePermissionsAfterIamChange();
          }
        }
      }
    } catch (e) {}
  }
  const loaderEl = document.getElementById('embedded-boot-loader');
  if (loaderEl) loaderEl.remove();
  document.documentElement.classList.remove('is-embedded-portal');
}

function isHistoricalSeededMonth(monthKey) {
  const mMap = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  const parts = String(monthKey || '').trim().split(/\s+/);
  const mIdx = mMap[parts[0]];
  const yr = parseInt(parts[1], 10);
  if (mIdx === undefined || isNaN(yr)) return true;
  // Historical baseline stops after Oct 2026; Nov 2026 onwards starts empty for real Unit Head / EC / Admin entry
  return yr < 2026 || (yr === 2026 && mIdx <= 9);
}

function getActiveYearContext() {
  const fySelVal = document.getElementById('fy-select')?.value;
  const rollup = typeof parsePeriodRollup === 'function' ? parsePeriodRollup(state.month) : null;
  const activeFy = (fySelVal && fySelVal !== 'ALL')
    ? fySelVal
    : (rollup ? rollup.fy : (typeof getFYFromMonth === 'function' ? getFYFromMonth(state.month, '') : 'FY26-27'));
  const idx = YEARS.indexOf(activeFy);
  const yearIdx = idx !== -1 ? idx : (YEARS.length - 1);
  return {
    activeFy,
    yearIdx,
    visibleYears: YEARS.slice(0, yearIdx + 1)
  };
}

const YTD_FY_MONTH_ORDER = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

const FY_PERIOD_DEFS = [
  { code: 'Q1', label: 'Q1 (Apr - Jun)', months: ['Apr', 'May', 'Jun'] },
  { code: 'Q2', label: 'Q2 (Jul - Sep)', months: ['Jul', 'Aug', 'Sep'] },
  { code: 'H1', label: 'H1 (Apr - Sep)', months: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'] },
  { code: 'Q3', label: 'Q3 (Oct - Dec)', months: ['Oct', 'Nov', 'Dec'] },
  { code: 'Q4', label: 'Q4 (Jan - Mar)', months: ['Jan', 'Feb', 'Mar'] },
  { code: 'H2', label: 'H2 (Oct - Mar)', months: ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'] },
  { code: 'ALL', label: 'All Months (Full FY)', months: [...YTD_FY_MONTH_ORDER] }
];

function getDefaultYtdCutoffMonth(fyStr) {
  const list = typeof getMonthsForFY === 'function' ? getMonthsForFY(fyStr) : [];
  const nonFuture = list.filter(x => !x.isFuture);
  const pick = nonFuture.length > 0 ? nonFuture[nonFuture.length - 1] : list[list.length - 1];
  return pick ? String(pick.value).split(/\s+/)[0] : 'Mar';
}

function getPeriodOptionsForFY(fyStr) {
  const fy = fyStr && fyStr !== 'ALL' ? fyStr : 'FY26-27';
  const ytdCut = getDefaultYtdCutoffMonth(fy);
  const ytdOpt = {
    value: `YTD:${ytdCut} ${fy}`,
    label: `YTD \u2014 Apr - ${ytdCut} (${fy})`,
    code: 'YTD',
    fy
  };
  return [ytdOpt].concat(FY_PERIOD_DEFS.map(p => ({
    value: `${p.code} ${fy}`,
    label: `${p.code === 'ALL' ? 'All Months' : p.code} \u2014 ${p.label.replace(p.code + ' ', '').replace(/[()]/g, '')} (${fy})`,
    code: p.code,
    fy
  })));
}

function parsePeriodRollup(periodStr) {
  const raw = String(periodStr || '').trim();
  const ytdMatch = raw.match(/^YTD(?::([A-Za-z]{3}))?\s*(?:\([^)]+\))?\s*(FY\d{2}-\d{2})?$/i);
  if (ytdMatch) {
    const fy = (ytdMatch[2] || (document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL' ? document.getElementById('fy-select').value : 'FY26-27')).toUpperCase();
    const fyMatch = fy.match(/FY(\d{2})-(\d{2})/);
    const startYear = fyMatch ? 2000 + parseInt(fyMatch[1], 10) : 2026;
    const rawCut = ytdMatch[1] || getDefaultYtdCutoffMonth(fy);
    const cutoffMon = YTD_FY_MONTH_ORDER.find(mon => mon.toLowerCase() === rawCut.toLowerCase()) || getDefaultYtdCutoffMonth(fy);
    const cutIdx = YTD_FY_MONTH_ORDER.indexOf(cutoffMon);
    const months = YTD_FY_MONTH_ORDER.slice(0, cutIdx !== -1 ? cutIdx + 1 : YTD_FY_MONTH_ORDER.length);
    const monthKeys = months.map(mon => `${mon} ${['Jan', 'Feb', 'Mar'].includes(mon) ? startYear + 1 : startYear}`);
    return {
      code: 'YTD',
      cutoffMon,
      def: { code: 'YTD', label: `YTD (Apr - ${cutoffMon})`, months },
      fy,
      monthKeys
    };
  }
  const m = raw.match(/^(Q1|Q2|H1|Q3|Q4|H2|ALL)\s*(?:\([^)]+\))?\s*(FY\d{2}-\d{2})?$/i);
  if (!m) return null;
  const code = m[1].toUpperCase();
  const def = FY_PERIOD_DEFS.find(p => p.code === code);
  if (!def) return null;
  const fy = (m[2] || (document.getElementById('fy-select')?.value && document.getElementById('fy-select').value !== 'ALL' ? document.getElementById('fy-select').value : 'FY26-27')).toUpperCase();
  const fyMatch = fy.match(/FY(\d{2})-(\d{2})/);
  const startYear = fyMatch ? 2000 + parseInt(fyMatch[1], 10) : 2026;
  const monthKeys = def.months.map(mon => {
    const isJanToMar = ['Jan', 'Feb', 'Mar'].includes(mon);
    return `${mon} ${isJanToMar ? startYear + 1 : startYear}`;
  });
  return { code, def, fy, monthKeys };
}

function formatPeriodDisplayLabel(periodStr) {
  const rollup = parsePeriodRollup(periodStr);
  if (rollup && rollup.code === 'YTD') {
    return rollup.cutoffMon === 'Apr'
      ? `YTD (Apr) ${rollup.fy}`
      : `YTD (Apr\u2013${rollup.cutoffMon}) ${rollup.fy}`;
  }
  return String(periodStr || '');
}

function getCalendarMonthSiblings(monthStr) {
  const mShort = String(monthStr || '').trim().split(/\s+/)[0] || 'Oct';
  const isJanToMar = ['Jan', 'Feb', 'Mar'].includes(mShort);
  return YEARS.map(fy => {
    const m = fy.match(/FY(\d{2})-(\d{2})/i);
    const startYr = m ? 2000 + parseInt(m[1], 10) : 2022;
    return `${mShort} ${isJanToMar ? startYr + 1 : startYr}`;
  });
}

// Core 9 decision KPIs used to determine overall unit health (On Track / Watchlist / Critical)
const CORE_STATUS_KPI_DEFS = [
  { group: 'vol', key: 'op' },
  { group: 'vol', key: 'newOp' },
  { group: 'vol', key: 'ip' },
  { group: 'vol', key: 'gov' },
  { group: 'fin', key: 'opRev' },
  { group: 'fin', key: 'ipRev' },
  { group: 'fin', key: 'pharm' },
  { group: 'fin', key: 'opt' },
  { group: 'fin', key: 'dbcs' }
];

const DEFAULT_CRITERIA_RULES = {
  budgetOnTrackMin: 90,
  budgetWatchlistMin: 70,
  yoyOnTrackMin: 0,
  yoyWatchlistMin: -5
};

function getCriteriaRules() {
  const custom = (state.config && state.config.criteriaRules) ? state.config.criteriaRules : {};
  const bOn = Number(custom.budgetOnTrackMin);
  const bWatch = Number(custom.budgetWatchlistMin);
  const yOn = Number(custom.yoyOnTrackMin);
  const yWatch = Number(custom.yoyWatchlistMin);
  return {
    budgetOnTrackMin: Number.isFinite(bOn) ? bOn : DEFAULT_CRITERIA_RULES.budgetOnTrackMin,
    budgetWatchlistMin: Number.isFinite(bWatch) ? bWatch : DEFAULT_CRITERIA_RULES.budgetWatchlistMin,
    yoyOnTrackMin: Number.isFinite(yOn) ? yOn : DEFAULT_CRITERIA_RULES.yoyOnTrackMin,
    yoyWatchlistMin: Number.isFinite(yWatch) ? yWatch : DEFAULT_CRITERIA_RULES.yoyWatchlistMin
  };
}

/** Classify a single ratio % using Super Admin configurable rules (default >90% On Track, 70-90% Watchlist, <70% Critical). */
function computeRatioStatusTier(ratioPct) {
  if (ratioPct === null || ratioPct === undefined || isNaN(Number(ratioPct))) return 'Pending';
  const r = getCriteriaRules();
  const p = Number(ratioPct);
  if (p > r.budgetOnTrackMin) return 'On Track';
  if (p >= r.budgetWatchlistMin) return 'Watchlist';
  return 'Critical';
}

/** Classify a YoY growth % using Super Admin configurable rules (default >0% On Track, 0% down to -5% Watchlist, <-5% Critical). */
function computeYoyStatusTier(yoyPct) {
  if (yoyPct === null || yoyPct === undefined || isNaN(Number(yoyPct))) return 'Pending';
  const r = getCriteriaRules();
  const g = Number(yoyPct);
  if (g > r.yoyOnTrackMin) return 'On Track';
  if (g >= r.yoyWatchlistMin) return 'Watchlist';
  return 'Critical';
}

function getYoyTierTextClass(yoyPct, darkBg = false) {
  const tier = computeYoyStatusTier(yoyPct);
  if (tier === 'On Track') return darkBg ? 'text-emerald-300' : 'text-emerald-700';
  if (tier === 'Watchlist') return darkBg ? 'text-amber-300' : 'text-amber-700';
  if (tier === 'Critical') return darkBg ? 'text-rose-300' : 'text-rose-700';
  return 'text-slate-400';
}

/**
 * Derive overall status from the 9 Core KPIs:
 * - If most evaluated parameters (> 50%) are On Track (> 90%) and capped average >= 82%, mark On Track (never Watchlist/Critical).
 * - Mark Critical if overall capped average < 70%, or >= half of parameters are < 70%, or >= 1/3 are < 70% with avg < 76%.
 * - Otherwise mark Watchlist.
 */
function classifyKpiCountsStatus(on, risk, crit, total, avgCap) {
  if (!total || total <= 0) return 'NoRef';
  const r = getCriteriaRules();
  if (avgCap < r.budgetWatchlistMin || crit >= 3 || crit >= total / 2 || (crit >= 2 && avgCap < Math.max(r.budgetWatchlistMin, r.budgetOnTrackMin - 2))) return 'Critical';
  if (crit >= 1 || on <= total / 2 || avgCap < r.budgetOnTrackMin) return 'Watchlist';
  return 'On Track';
}

function applyCriteriaRuleLabelsToDom() {
  const r = getCriteriaRules();
  const pill = document.getElementById('focus-criteria-rule-pill');
  if (pill) {
    pill.innerHTML = `Budget Ach.: <strong class="text-emerald-700">&gt;${r.budgetOnTrackMin}% On Track</strong> &bull; <strong class="text-amber-700">${r.budgetWatchlistMin}&ndash;${r.budgetOnTrackMin}% Watchlist</strong> &bull; <strong class="text-rose-700">&lt;${r.budgetWatchlistMin}% Critical</strong> <span class="text-slate-300 mx-1">|</span> YoY Growth: <strong class="text-emerald-700">&gt;${r.yoyOnTrackMin}%</strong> &bull; <strong class="text-amber-700">${r.yoyOnTrackMin}% to ${r.yoyWatchlistMin}%</strong> &bull; <strong class="text-rose-700">&lt;${r.yoyWatchlistMin}%</strong>`;
  }
  const fcPill = document.getElementById('fc-criteria-rule-pill');
  if (fcPill) {
    fcPill.innerHTML = `Budget Ach.: <strong class="text-emerald-700">&gt;${r.budgetOnTrackMin}% On Track</strong> &bull; <strong class="text-amber-700">${r.budgetWatchlistMin}&ndash;${r.budgetOnTrackMin}% Watchlist</strong> &bull; <strong class="text-rose-700">&lt;${r.budgetWatchlistMin}% Critical</strong> <span class="text-slate-300 mx-1">|</span> YoY: <strong class="text-emerald-700">&gt;${r.yoyOnTrackMin}% On Track</strong> &bull; <strong class="text-amber-700">${r.yoyOnTrackMin}% to ${r.yoyWatchlistMin}% Watchlist</strong> &bull; <strong class="text-rose-700">&lt;${r.yoyWatchlistMin}% Critical</strong>`;
  }
  const threshAll = document.getElementById('focus-thresh-all');
  if (threshAll) {
    threshAll.innerHTML = `Watchlist &amp; Critical (&le;${r.budgetOnTrackMin}%)`;
  }
  const threshPri = document.getElementById('focus-thresh-priority');
  if (threshPri) {
    threshPri.innerHTML = `Critical Only (&lt;${r.budgetWatchlistMin}%)`;
  }
}

/**
 * Compute vs-Budget, vs-PY, and combined unit status across the 9 core KPIs.
 */
function computeReportStatusBreakdown(r, fyIdx) {
  const emptyRes = { overall: 'Pending', budget: 'NoRef', py: 'NoRef', budgetCounts: { on: 0, risk: 0, crit: 0, total: 0, avgPct: 0 }, pyCounts: { on: 0, risk: 0, crit: 0, total: 0, avgPct: 0 }, hasAct: false };
  if (!r || !r.vol || !r.fin) return emptyRes;
  const hasAct = typeof hasAnyMetricAtIdx === 'function' ? hasAnyMetricAtIdx(r, fyIdx) : (r.vol.op && r.vol.op[fyIdx] != null);
  if (!hasAct) return emptyRes;

  const evalAgainst = (useBudget) => {
    let on = 0, risk = 0, crit = 0, total = 0, sumCap = 0;
    CORE_STATUS_KPI_DEFS.forEach(({ group, key }) => {
      const act = r[group] && r[group][key] ? r[group][key][fyIdx] : null;
      const ref = useBudget
        ? (r.budget && r.budget[group] && r.budget[group][key] ? r.budget[group][key][fyIdx] : null)
        : (fyIdx > 0 && r[group] && r[group][key] ? r[group][key][fyIdx - 1] : null);
      if (act != null && ref != null && Number(ref) > 0) {
        total++;
        const ratio = (Number(act) / Number(ref)) * 100;
        const yoyPct = ((Number(act) - Number(ref)) / Math.abs(Number(ref))) * 100;
        sumCap += Math.min(ratio, 120);
        const tier = useBudget ? computeRatioStatusTier(ratio) : computeYoyStatusTier(yoyPct);
        if (tier === 'Critical') crit++;
        else if (tier === 'Watchlist') risk++;
        else on++;
      }
    });
    const avgPct = total > 0 ? Math.round(sumCap / total) : 0;
    const status = classifyKpiCountsStatus(on, risk, crit, total, total > 0 ? (sumCap / total) : 0);
    return { status, sumCap, counts: { on, risk, crit, total, avgPct } };
  };

  const budEval = evalAgainst(true);
  const pyEval = evalAgainst(false);
  const activeStatuses = [budEval.status, pyEval.status].filter(s => s && s !== 'NoRef');
  let overall = 'On Track';
  if (activeStatuses.includes('Critical')) overall = 'Critical';
  else if (activeStatuses.includes('Watchlist')) overall = 'Watchlist';
  else if (activeStatuses.length === 0) overall = 'On Track';

  return {
    overall,
    budget: budEval.status,
    py: pyEval.status,
    budgetCounts: budEval.counts,
    pyCounts: pyEval.counts,
    hasAct: true
  };
}

function computeStatusAtFyIdx(r, fyIdx, basisMode) {
  const bd = computeReportStatusBreakdown(r, fyIdx);
  if (!bd.hasAct) return 'Pending';
  if (basisMode === 'BUDGET') return bd.budget !== 'NoRef' ? bd.budget : bd.overall;
  if (basisMode === 'PY') return bd.py !== 'NoRef' ? bd.py : bd.overall;
  return bd.overall;
}

function syncCalendarMonthReport(unitCode, sourceMonth, stampLabel) {
  const src = state.reports[unitCode + '|' + sourceMonth];
  if (!src || !src.vol || !src.fin) return;
  recalculateReportRealisations(src);
  const idxUnit = Math.max(0, state.units.findIndex(u => u.code === unitCode));
  const unitObj = state.units[idxUnit] || state.units[0];
  const siblings = getCalendarMonthSiblings(sourceMonth);
  const emptyArr = () => YEARS.map(() => null);
  siblings.forEach((sibMonth, fyIdx) => {
    if (sibMonth === sourceMonth) return;
    const sibKey = unitCode + '|' + sibMonth;
    const hasAtIdx = hasAnyMetricAtIdx(src, fyIdx);
    const hasBudAtIdx = hasAnyBudgetAtIdx(src, fyIdx);
    const shouldMaterialize = !!state.reports[sibKey] || (src.userEdited && (hasAtIdx || hasBudAtIdx));
    if (!shouldMaterialize) return;
    if (!state.reports[sibKey]) {
      state.reports[sibKey] = buildEmptyReport(unitObj);
    }
    const sib = state.reports[sibKey];
    sib.years = [...YEARS];
    alignReportToYears(sib);
    KPI_VOL_KEYS.forEach(k => { sib.vol[k] = [...(src.vol[k] || emptyArr())]; });
    KPI_FIN_KEYS.forEach(k => { sib.fin[k] = [...(src.fin[k] || emptyArr())]; });
    if (src.budget) {
      KPI_VOL_KEYS.forEach(k => { sib.budget.vol[k] = [...(src.budget.vol[k] || emptyArr())]; });
      KPI_FIN_KEYS.forEach(k => { sib.budget.fin[k] = [...(src.budget.fin[k] || emptyArr())]; });
    }
    if (src.userEdited) sib.userEdited = true;
    if (hasAtIdx) {
      sib.submitted = true;
      sib.submittedDate = stampLabel || src.submittedDate || sibMonth;
      sib.status = computeStatusAtFyIdx(sib, fyIdx);
    } else {
      sib.submitted = false;
      sib.submittedDate = 'Pending Entry';
      sib.status = 'Pending';
    }
  });
}

function parseMonthKeyToSeq(monthStr) {
  const mMap = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  const parts = String(monthStr || '').trim().split(/\s+/);
  if (parts.length < 2) return null;
  const mIdx = mMap[parts[0]];
  const yr = parseInt(parts[1], 10);
  if (mIdx === undefined || isNaN(yr)) return null;
  return yr * 12 + mIdx;
}

function seqToMonthKey(seq) {
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const yr = Math.floor(seq / 12);
  const mIdx = ((seq % 12) + 12) % 12;
  return `${names[mIdx]} ${yr}`;
}

function normalizeActionItemText(txt) {
  return String(txt || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeUnifiedActionStatus(raw) {
  const s = String(raw || '').trim();
  if (s === 'Closed') return 'Closed';
  if (s === 'Submitted for Review') return 'Submitted for Review';
  if (s === 'In Progress' || s === 'Delayed') return 'In Progress';
  if (s === 'Not Started' || s === 'Pending' || !s) return 'Not Started';
  return 'In Progress';
}

function isActionItemDelayed(a, statusNormalized) {
  const st = statusNormalized || normalizeUnifiedActionStatus(a && a.status);
  if (!a || st === 'Closed') return false;
  if (String(a.status || '').trim() === 'Delayed' || a.isDelayed) return true;
  if ((a.monthsOpen || 1) >= 2) return true;
  if (a.due && /^\d{4}-\d{2}-\d{2}$/.test(a.due)) {
    return a.due < new Date().toISOString().slice(0, 10);
  }
  return false;
}

function buildActionStatusOptionsHTML(curStatus, canClose) {
  const st = normalizeUnifiedActionStatus(curStatus);
  return `
    <option value="Not Started" ${st === 'Not Started' ? 'selected' : ''}>Not Started</option>
    <option value="In Progress" ${st === 'In Progress' ? 'selected' : ''}>In Progress</option>
    <option value="Submitted for Review" ${st === 'Submitted for Review' ? 'selected' : ''}>Submitted for Review</option>
    ${(canClose || st === 'Closed') ? `<option value="Closed" ${st === 'Closed' ? 'selected' : ''} ${!canClose ? 'disabled' : ''}>Closed</option>` : ''}
  `;
}

function buildActionReviewCheckHTML(stNorm, canClose, onVerifyClickJs, sizeCls) {
  const st = normalizeUnifiedActionStatus(stNorm);
  const sz = sizeCls || 'w-5 h-5';
  if (st === 'Closed') {
    return `<span class="${sz} rounded-full bg-emerald-100 text-emerald-700 border border-emerald-300 inline-flex items-center justify-center shrink-0" title="Verified &amp; Closed"><i class="fa-solid fa-check text-[9px]"></i></span>`;
  }
  if (st !== 'Submitted for Review') return '';
  if (canClose && onVerifyClickJs) {
    return `<button type="button" onclick="${onVerifyClickJs}" title="Verify &amp; Close Task" aria-label="Verify and close action item" class="${sz} rounded-full border-2 border-purple-500 bg-purple-50 hover:border-emerald-600 hover:bg-emerald-50 inline-flex items-center justify-center shrink-0 transition cursor-pointer group/chk"><i class="fa-solid fa-check text-[9px] text-purple-600 group-hover/chk:text-emerald-600 transition"></i></button>`;
  }
  return `<span class="${sz} rounded-full bg-purple-100 text-purple-700 border border-purple-300 inline-flex items-center justify-center shrink-0" title="Submitted for Review — ready for leader verification"><i class="fa-solid fa-check text-[9px]"></i></span>`;
}

function formatLowTonePendingSubHTML(a) {
  const st = normalizeUnifiedActionStatus(a && a.status);
  const parts = [];
  if (a && a.originMonth) parts.push(`From ${escSlideHtml(a.originMonth)}`);
  if (st !== 'Closed' && a && a.monthsOpen) {
    const mWord = a.monthsOpen === 1 ? 'month' : 'months';
    parts.push(`Pending ${a.monthsOpen} ${mWord}`);
  }
  if (a && a.isDelayed && st === 'In Progress') {
    parts.push('Delayed');
  }
  if (parts.length === 0) return '';
  const toneCls = (st !== 'Closed' && a.monthsOpen > 2)
    ? 'text-amber-700/80'
    : 'text-slate-400';
  return `<div class="text-[10.5px] font-medium ${toneCls} mt-0.5">${parts.join(' &bull; ')}</div>`;
}

function ensureActionPlanIds(unitCode, monthStr, reportObj) {
  if (!reportObj || !Array.isArray(reportObj.nextActions)) return;
  const seq = parseMonthKeyToSeq(monthStr) || 0;
  reportObj.nextActions.forEach((a, idx) => {
    if (!a) return;
    if (!a.id) a.id = `ACT-${unitCode}-${seq}-${idx}-${Date.now().toString(36).slice(-3)}`;
    if (!a.originMonth) a.originMonth = monthStr;
    if (String(a.status || '').trim() === 'Delayed') a.isDelayed = true;
    a.status = normalizeUnifiedActionStatus(a.status);
    if (a.status === 'Closed') a.isDelayed = false;
    if (a.remarks === undefined) a.remarks = '';
  });
}

function canUserCloseActionPlan(user) {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  return ['ec_member', 'president', 'president_ops_lead', 'leadership_council', 'president_ops', 'president_med', 'founder'].includes(user.role);
}

function canUserTrackActionPlan(user, unitCode) {
  if (!user) return false;
  if (canUserCloseActionPlan(user)) return true;
  return user.role === 'unit_head' && canUserAccessUnitCode(user, unitCode);
}

function getEffectivePrevActions(unitCode, monthStr, opts) {
  if (!unitCode || !monthStr) return [];
  const preferReportStatus = !!(opts && opts.preferReportStatus);
  const targetMonth = parsePeriodRollup(monthStr)
    ? (typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(monthStr) : monthStr)
    : monthStr;
  const targetSeq = parseMonthKeyToSeq(targetMonth);
  const unitReports = [];

  Object.keys(state.reports || {}).forEach(k => {
    if (!k.startsWith(unitCode + '|')) return;
    const mKey = k.slice(unitCode.length + 1);
    const seq = parseMonthKeyToSeq(mKey);
    if (seq === null) return;
    unitReports.push({ month: mKey, seq, rep: state.reports[k] });
  });
  unitReports.sort((a, b) => a.seq - b.seq);

  const trackedList = [];
  const seenKeys = new Set();

  if (targetSeq !== null) {
    // 1. Walk all earlier reports' Slide 6 action plans and trace status/remarks chronologically up to targetSeq
    unitReports.filter(e => e.seq < targetSeq).forEach(origin => {
      const nextList = Array.isArray(origin.rep && origin.rep.nextActions) ? origin.rep.nextActions : [];
      nextList.forEach((na, idx) => {
        if (!na || !String(na.item || '').trim()) return;
        const normTxt = normalizeActionItemText(na.item);
        const actionId = na.id || `ACT-${unitCode}-${origin.seq}-${idx}`;
        const dedupKey = na.id ? `ID:${na.id}` : `TXT:${normTxt}`;
        if (seenKeys.has(dedupKey)) return;

        let curStatus = normalizeUnifiedActionStatus(na.status);
        let isDelayedFlag = String(na.status || '').trim() === 'Delayed' || !!na.isDelayed;
        let curRemarks = na.remarks || '';
        let closedAtSeq = curStatus === 'Closed' ? origin.seq : null;
        let lastUpdatedMonth = origin.month;

        // Replay status updates saved in subsequent months (origin.seq < s <= targetSeq)
        unitReports.filter(e => e.seq > origin.seq && e.seq <= targetSeq).forEach(sub => {
          const prevArr = Array.isArray(sub.rep && sub.rep.prevActions) ? sub.rep.prevActions : [];
          const match = prevArr.find(p => (p.id && p.id === actionId) || normalizeActionItemText(p.item) === normTxt);
          if (match) {
            if (match.status) {
              if (String(match.status).trim() === 'Delayed') isDelayedFlag = true;
              else if (match.isDelayed !== undefined) isDelayedFlag = !!match.isDelayed;
              curStatus = normalizeUnifiedActionStatus(match.status);
            }
            if (match.remarks !== undefined && String(match.remarks).trim() !== '') curRemarks = match.remarks;
            else if (sub.seq === targetSeq && match.remarks !== undefined) curRemarks = match.remarks;
            lastUpdatedMonth = sub.month;
            if (curStatus === 'Closed') { closedAtSeq = sub.seq; isDelayedFlag = false; }
            else closedAtSeq = null;
          }
        });

        // Also reflect live status/remarks 1:1 if updated in Tasks & Action Tracker (state.directives)
        const linkedDir = (state.directives || []).find(d => d.actionPlanKey && d.actionPlanKey === actionId);
        if (!preferReportStatus && linkedDir) {
          const dirSt = normalizeUnifiedActionStatus(linkedDir.status);
          curStatus = dirSt;
          if (dirSt === 'Closed') isDelayedFlag = false;
          else if (linkedDir.isDelayed && dirSt === 'In Progress') isDelayedFlag = true;
          closedAtSeq = dirSt === 'Closed' ? (closedAtSeq ?? targetSeq) : null;
          if (linkedDir.remarks && (!curRemarks || curStatus === 'Closed' || curStatus === 'Submitted for Review')) {
            curRemarks = linkedDir.remarks;
          }
        }
        if (curStatus === 'Closed') isDelayedFlag = false;

        const originSeq = parseMonthKeyToSeq(na.originMonth) ?? origin.seq;
        const originMonth = na.originMonth || origin.month;
        const monthsOpen = Math.max(1, targetSeq - originSeq);

        const wasClosedBeforeTarget = closedAtSeq != null && closedAtSeq < targetSeq;
        if (wasClosedBeforeTarget && originSeq < targetSeq - 1) return;

        seenKeys.add(`ID:${actionId}`);
        seenKeys.add(`TXT:${normTxt}`);
        trackedList.push({
          id: actionId,
          item: na.item,
          owner: na.owner || 'Unit Head',
          due: na.due || '',
          impact: na.impact || '',
          status: curStatus,
          isDelayed: isDelayedFlag || isActionItemDelayed({ status: curStatus, due: na.due, monthsOpen }, curStatus),
          remarks: curRemarks,
          originMonth,
          originSeq,
          monthsOpen,
          isOverdue2Plus: curStatus !== 'Closed' && monthsOpen > 2,
          lastUpdatedMonth,
          sourceType: 'rolling'
        });
      });
    });

    // 1b. Also recover & carry forward any Unit Action Plans tracked in earlier prevActions or UNIT_ACTION_PLAN directives
    const extraSeeds = [];
    unitReports.filter(e => e.seq < targetSeq).forEach(sub => {
      (sub.rep && Array.isArray(sub.rep.prevActions) ? sub.rep.prevActions : []).forEach((p, idx) => {
        if (!p || !String(p.item || '').trim()) return;
        extraSeeds.push({
          id: p.id || `LEG-${unitCode}-${sub.seq}-${idx}`,
          item: p.item,
          owner: p.owner || 'Unit Head',
          due: p.due || '',
          impact: p.impact || '',
          originMonth: p.originMonth || sub.month,
          originSeq: parseMonthKeyToSeq(p.originMonth) ?? sub.seq,
          status: p.status || 'Pending',
          remarks: p.remarks || ''
        });
      });
    });
    (state.directives || []).forEach(d => {
      if (!d || d.source !== 'UNIT_ACTION_PLAN' || d.unit !== unitCode) return;
      const oSeq = parseMonthKeyToSeq(d.originMonth);
      if (oSeq === null || oSeq >= targetSeq) return;
      extraSeeds.push({
        id: d.actionPlanKey || d.id,
        item: d.title,
        owner: d.owner || 'Unit Head',
        due: d.due || '',
        impact: '',
        originMonth: d.originMonth,
        originSeq: oSeq,
        status: d.status === 'Closed' ? 'Closed' : (d.status === 'Not Started' ? 'Pending' : 'In Progress'),
        remarks: d.remarks || ''
      });
    });
    extraSeeds.forEach(seed => {
      const normTxt = normalizeActionItemText(seed.item);
      if (seenKeys.has(`ID:${seed.id}`) || seenKeys.has(`TXT:${normTxt}`)) return;
      let curStatus = normalizeUnifiedActionStatus(seed.status);
      let isDelayedFlag = String(seed.status || '').trim() === 'Delayed' || !!seed.isDelayed;
      let curRemarks = seed.remarks || '';
      let closedAtSeq = curStatus === 'Closed' ? seed.originSeq : null;
      let lastUpdatedMonth = seed.originMonth;

      unitReports.filter(e => e.seq > seed.originSeq && e.seq <= targetSeq).forEach(sub => {
        const prevArr = Array.isArray(sub.rep && sub.rep.prevActions) ? sub.rep.prevActions : [];
        const match = prevArr.find(p => (p.id && p.id === seed.id) || normalizeActionItemText(p.item) === normTxt);
        if (match) {
          if (match.status) {
            if (String(match.status).trim() === 'Delayed') isDelayedFlag = true;
            else if (match.isDelayed !== undefined) isDelayedFlag = !!match.isDelayed;
            curStatus = normalizeUnifiedActionStatus(match.status);
          }
          if (match.remarks !== undefined && String(match.remarks).trim() !== '') curRemarks = match.remarks;
          else if (sub.seq === targetSeq && match.remarks !== undefined) curRemarks = match.remarks;
          lastUpdatedMonth = sub.month;
          if (curStatus === 'Closed') { closedAtSeq = sub.seq; isDelayedFlag = false; }
          else closedAtSeq = null;
        }
      });

      const linkedDir = (state.directives || []).find(d => (d.actionPlanKey && d.actionPlanKey === seed.id) || (d.source === 'UNIT_ACTION_PLAN' && d.unit === unitCode && normalizeActionItemText(d.title) === normTxt));
      if (!preferReportStatus && linkedDir) {
        const dirSt = normalizeUnifiedActionStatus(linkedDir.status);
        curStatus = dirSt;
        if (dirSt === 'Closed') isDelayedFlag = false;
        else if (linkedDir.isDelayed && dirSt === 'In Progress') isDelayedFlag = true;
        closedAtSeq = dirSt === 'Closed' ? (closedAtSeq ?? targetSeq) : null;
        if (linkedDir.remarks && (!curRemarks || curStatus === 'Closed' || curStatus === 'Submitted for Review')) {
          curRemarks = linkedDir.remarks;
        }
      }
      if (curStatus === 'Closed') isDelayedFlag = false;

      const monthsOpen = Math.max(1, targetSeq - seed.originSeq);
      const wasClosedBeforeTarget = closedAtSeq != null && closedAtSeq < targetSeq;
      if (wasClosedBeforeTarget && seed.originSeq < targetSeq - 1) return;

      seenKeys.add(`ID:${seed.id}`);
      seenKeys.add(`TXT:${normTxt}`);
      trackedList.push({
        id: seed.id,
        item: seed.item,
        owner: seed.owner,
        due: seed.due,
        impact: seed.impact,
        status: curStatus,
        isDelayed: isDelayedFlag || isActionItemDelayed({ status: curStatus, due: seed.due, monthsOpen }, curStatus),
        remarks: curRemarks,
        originMonth: seed.originMonth,
        originSeq: seed.originSeq,
        monthsOpen,
        isOverdue2Plus: curStatus !== 'Closed' && monthsOpen > 2,
        lastUpdatedMonth,
        sourceType: 'rolling'
      });
    });
  }

  // 2. Include any manual/legacy prevActions stored directly on targetMonth report that were not matched above
  const targetRep = state.reports[unitCode + '|' + targetMonth];
  const directPrev = (targetRep && Array.isArray(targetRep.prevActions)) ? targetRep.prevActions : [];
  directPrev.forEach((p, idx) => {
    if (!p || !String(p.item || '').trim()) return;
    const oSeq = parseMonthKeyToSeq(p.originMonth);
    // An action plan committed in month M must NEVER appear in M or earlier months (< M)
    if (oSeq !== null && targetSeq !== null && oSeq >= targetSeq) return;
    const normTxt = normalizeActionItemText(p.item);
    const dedupKey = (p.id && seenKeys.has(`ID:${p.id}`)) || seenKeys.has(`TXT:${normTxt}`);
    if (dedupKey) return;
    const monthsOpen = (targetSeq != null && oSeq != null) ? Math.max(1, targetSeq - oSeq) : (Number(p.monthsOpen) || 1);
    const st = normalizeUnifiedActionStatus(p.status);
    trackedList.push({
      id: p.id || `LEG-${unitCode}-${targetSeq || 0}-${idx}`,
      item: p.item,
      owner: p.owner || 'Unit Head',
      due: p.due || '',
      impact: p.impact || '',
      status: st,
      isDelayed: String(p.status || '').trim() === 'Delayed' || !!p.isDelayed || isActionItemDelayed({ status: st, due: p.due, monthsOpen }, st),
      remarks: p.remarks || '',
      originMonth: p.originMonth || '',
      monthsOpen,
      isOverdue2Plus: st !== 'Closed' && monthsOpen > 2,
      sourceType: 'direct'
    });
  });

  // Sort: overdue > 2 months first, then In Progress, Submitted for Review, Not Started, Closed
  const orderWeight = (a) => {
    if (a.status === 'Closed') return 4;
    if (a.isOverdue2Plus) return 0;
    if (a.status === 'Submitted for Review') return 1;
    if (a.status === 'In Progress') return 2;
    return 3;
  };
  trackedList.sort((a, b) => orderWeight(a) - orderWeight(b) || b.monthsOpen - a.monthsOpen);
  return trackedList;
}

function syncActionPlansToDirectives(unitCode, monthStr, preferReport) {
  if (!unitCode || !monthStr) return;
  const r = getSingleMonthReport(unitCode, monthStr);
  ensureActionPlanIds(unitCode, monthStr, r);
  const rolling = getEffectivePrevActions(unitCode, monthStr, { preferReportStatus: !!preferReport });
  const combined = [...rolling, ...(r.nextActions || []).map(na => ({
    id: na.id,
    item: na.item,
    owner: na.owner || 'Unit Head',
    due: na.due || '',
    impact: na.impact || '',
    status: normalizeUnifiedActionStatus(na.status),
    isDelayed: String(na.status || '').trim() === 'Delayed' || !!na.isDelayed,
    remarks: na.remarks || '',
    originMonth: na.originMonth || monthStr,
    monthsOpen: 1,
    isOverdue2Plus: false
  }))];

  const uObj = state.units.find(u => u.code === unitCode);
  const unitName = uObj ? uObj.name : unitCode;
  let changed = false;

  combined.forEach((act, idx) => {
    if (!act || !act.id || !String(act.item || '').trim()) return;
    const mappedStatus = normalizeUnifiedActionStatus(act.status);
    const delayed = !!act.isDelayed || isActionItemDelayed(act, mappedStatus);
    const dueIso = (/^\d{4}-\d{2}-\d{2}$/.test(act.due)) ? act.due : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const normTitle = normalizeActionItemText(act.item);
    const actOrigin = act.originMonth || monthStr;
    let d = (state.directives || []).find(x => x.actionPlanKey === act.id)
      || (state.directives || []).find(x => x.source === 'UNIT_ACTION_PLAN' && x.unit === unitCode && normalizeActionItemText(x.title) === normTitle && (x.originMonth || '') === actOrigin);
    if (d && d.actionPlanKey !== act.id) { d.actionPlanKey = act.id; changed = true; }
    if (!d) {
      const nextNum = 200 + (state.directives || []).length + idx;
      d = {
        id: 'DIR-AP-' + Date.now().toString(36).slice(-4) + '-' + idx,
        plannerId: 'AP-' + unitCode + '-' + nextNum,
        source: 'UNIT_ACTION_PLAN',
        actionPlanKey: act.id,
        originMonth: actOrigin,
        monthsOpen: act.monthsOpen || 1,
        isDelayed: delayed,
        title: act.item,
        unit: unitCode,
        owner: act.owner || (uObj ? uObj.head : 'Unit Head'),
        bucket: 'Clinical Excellence & OT',
        priority: act.isOverdue2Plus ? 'Urgent' : 'High',
        due: dueIso,
        ref: `Slide 6 Action Plan (${actOrigin}) • ${unitName}${act.impact ? ' • Impact: ' + act.impact : ''}`,
        notes: `Unit Action Plan committed in ${actOrigin}${act.isOverdue2Plus ? ` — Pending ${act.monthsOpen} months` : ''}.`,
        assignedBy: `${unitName} (Unit Action Plan)`,
        assignedByRole: 'unit_head',
        targetType: 'unit_head',
        status: mappedStatus,
        remarks: act.remarks || '',
        created: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        createdAt: Date.now(),
        ...(mappedStatus === 'Submitted for Review' ? { submittedForReviewAt: Date.now() } : {})
      };
      if (!Array.isArray(state.directives)) state.directives = [];
      state.directives.unshift(d);
      changed = true;
    } else {
      if (d.title !== act.item) { d.title = act.item; changed = true; }
      if (act.owner && d.owner !== act.owner) { d.owner = act.owner; changed = true; }
      if (act.originMonth && d.originMonth !== act.originMonth) { d.originMonth = act.originMonth; changed = true; }
      if (act.monthsOpen && d.monthsOpen !== act.monthsOpen) { d.monthsOpen = act.monthsOpen; changed = true; }
      if (d.isDelayed !== delayed) { d.isDelayed = delayed; changed = true; }
      if (act.isOverdue2Plus && d.priority !== 'Urgent') {
        d.priority = 'Urgent';
        d.notes = `Unit Action Plan committed in ${actOrigin} — Pending ${act.monthsOpen} months.`;
        changed = true;
      }
      if (d.status !== mappedStatus) {
        d.status = mappedStatus;
        if (mappedStatus === 'Submitted for Review') d.submittedForReviewAt = Date.now();
        if (mappedStatus === 'Closed') {
          if (!d.closedAtTs) d.closedAtTs = Date.now();
          if (!d.closedAt) d.closedAt = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
          if (!d.closedBy && state.currentUser) d.closedBy = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
        } else {
          delete d.closedBy;
          delete d.closedAtTs;
        }
        changed = true;
      }
      if (act.remarks && d.remarks !== act.remarks) { d.remarks = act.remarks; changed = true; }
    }
  });

  if (dedupeUnitActionDirectives(unitCode)) changed = true;

  if (changed && typeof updatePlannerNavCount === 'function' && state.currentUser) {
    updatePlannerNavCount(state.currentUser);
  }
}

function dedupeUnitActionDirectives(scopeUnitCode) {
  if (!Array.isArray(state.directives) || state.directives.length === 0) return false;
  const statusRank = { 'Closed': 4, 'Submitted for Review': 3, 'In Progress': 2, 'Not Started': 1 };
  const keptByKey = new Map();
  const keptList = [];
  let removed = false;
  state.directives.forEach(d => {
    if (!d || d.source !== 'UNIT_ACTION_PLAN' || (scopeUnitCode && d.unit !== scopeUnitCode)) {
      keptList.push(d);
      return;
    }
    const key = `${d.unit || ''}|${d.originMonth || ''}|${normalizeActionItemText(d.title || '')}`;
    const existing = keptByKey.get(key);
    if (!existing) {
      keptByKey.set(key, d);
      keptList.push(d);
    } else {
      removed = true;
      const exRank = statusRank[normalizeUnifiedActionStatus(existing.status)] || 0;
      const curRank = statusRank[normalizeUnifiedActionStatus(d.status)] || 0;
      const winner = (curRank > exRank || (curRank === exRank && (d.createdAt || 0) > (existing.createdAt || 0))) ? d : existing;
      const loser = winner === d ? existing : d;
      if (!winner.remarks && loser.remarks) winner.remarks = loser.remarks;
      if (Array.isArray(loser.comments) && loser.comments.length) {
        winner.comments = [...(winner.comments || []), ...loser.comments];
      }
      if (winner !== existing) {
        const pos = keptList.indexOf(existing);
        if (pos !== -1) keptList[pos] = winner;
        keptByKey.set(key, winner);
      }
    }
  });
  if (removed) state.directives = keptList;
  return removed;
}

function saveSlide1ActionRow(unitCode, targetMonth, rowIdx, actionId) {
  if (!canUserTrackActionPlan(state.currentUser, unitCode)) {
    showToast('Permission Denied: Only this Unit Head, EC Members, OTP, LC Members, Founders, or Super Admin can update action tracking.');
    return;
  }
  const stEl = document.getElementById('s1-st-' + rowIdx);
  const rmEl = document.getElementById('s1-rm-' + rowIdx);
  const newStatus = normalizeUnifiedActionStatus(stEl ? stEl.value : 'Not Started');
  const newRemarks = rmEl ? rmEl.value.trim() : '';

  if (newStatus === 'Closed' && !canUserCloseActionPlan(state.currentUser)) {
    showToast('Closure Restricted: Only EC Members, O/o the President (OTP), LC Members, Founders, or Super Admin can mark Closed.');
    if (stEl) stEl.value = 'In Progress';
    return;
  }

  const effective = getEffectivePrevActions(unitCode, targetMonth);
  const targetItem = effective.find(a => a.id === actionId) || effective[rowIdx];
  if (!targetItem) return;

  const r = getSingleMonthReport(unitCode, targetMonth);
  const rk = `${unitCode}|${targetMonth}`;
  const prevRepSnap = captureReportsSnapshotMap([rk]);
  const prevDirForItem = (state.directives || []).find(d => d.actionPlanKey && d.actionPlanKey === targetItem.id);
  const prevDirSnap = prevDirForItem ? cloneAuditSnapshot(prevDirForItem) : null;
  if (!Array.isArray(r.prevActions)) r.prevActions = [];
  const normTxt = normalizeActionItemText(targetItem.item);
  let existing = r.prevActions.find(p => (p.id && p.id === targetItem.id) || normalizeActionItemText(p.item) === normTxt);
  if (!existing) {
    existing = {
      id: targetItem.id,
      item: targetItem.item,
      owner: targetItem.owner,
      due: targetItem.due,
      originMonth: targetItem.originMonth || '',
      status: newStatus,
      remarks: newRemarks
    };
    r.prevActions.push(existing);
  } else {
    existing.id = targetItem.id;
    existing.status = newStatus;
    existing.remarks = newRemarks;
  }
  r.userEdited = true;

  syncActionPlansToDirectives(unitCode, targetMonth, true);
  saveState(true);
  logAuditEvent({
    action: newStatus === 'Closed' ? 'ACTION_PLAN_CLOSED' : 'ACTION_PLAN_UPDATED',
    category: 'DATA_REPORT',
    details: `Slide 1 Action Plan "${targetItem.item}" (${targetMonth}) marked ${newStatus}${newRemarks ? ' — ' + newRemarks : ''}.`,
    target: `${unitCode} (${targetMonth})`,
    severity: newStatus === 'Closed' ? 'SUCCESS' : 'INFO',
    undoData: {
      type: 'action_plan_snapshot',
      reportSnapshots: prevRepSnap,
      directiveId: prevDirForItem ? prevDirForItem.id : null,
      prevDirective: prevDirSnap
    }
  });

  renderReview();
  showToast(`Action item saved as "${newStatus}".`);
}

function onEntryPrevStatusChange(idx) {
  const sel = document.getElementById('prev-st-' + idx);
  const wrap = document.getElementById('prev-chk-wrap-' + idx);
  if (!sel || !wrap) return;
  const canClose = canUserCloseActionPlan(state.currentUser);
  if (sel.value === 'Closed' && !canClose) {
    sel.value = 'Submitted for Review';
    showToast('Only authorized leaders can close tasks. Set to Submitted for Review.');
  }
  const entryMonth = getEditableEntryMonthKey(state.month);
  const list = Array.isArray(window._activeEntryPrevActions) ? window._activeEntryPrevActions : getEffectivePrevActions(state.unitCode, entryMonth);
  const targetItem = list[idx];
  if (targetItem && canUserEditEntry(state.currentUser)) {
    const nextSt = normalizeUnifiedActionStatus(sel.value);
    targetItem.status = nextSt;
    if (nextSt === 'Closed') targetItem.isDelayed = false;
    const rmEl = document.getElementById('prev-rm-' + idx);
    const remarksVal = rmEl ? rmEl.value.trim() : (targetItem.remarks || '');
    const rep = getSingleMonthReport(state.unitCode, entryMonth);
    rep.prevActions = list.map(a => ({
      id: a.id || '',
      item: a.item,
      owner: a.owner || '',
      due: a.due || '',
      originMonth: a.originMonth || '',
      status: normalizeUnifiedActionStatus(a.status),
      isDelayed: normalizeUnifiedActionStatus(a.status) === 'Closed' ? false : !!a.isDelayed,
      remarks: a === targetItem ? remarksVal : (a.remarks || '')
    }));
    const originMonthKey = targetItem.originMonth && targetItem.originMonth !== entryMonth ? targetItem.originMonth : null;
    if (originMonthKey) {
      const originRep = getSingleMonthReport(state.unitCode, originMonthKey);
      if (Array.isArray(originRep.nextActions)) {
        const matchOrig = originRep.nextActions.find(x => x && ((targetItem.id && x.id === targetItem.id) || normalizeActionItemText(x.item) === normalizeActionItemText(targetItem.item)));
        if (matchOrig) {
          matchOrig.status = nextSt;
          if (nextSt === 'Closed') matchOrig.isDelayed = false;
          matchOrig.remarks = remarksVal;
        }
      }
    }
    syncActionPlansToDirectives(state.unitCode, entryMonth, true);
    saveState(true);
    if (typeof showToast === 'function') showToast(`Status saved: ${nextSt}`);
  }
  wrap.innerHTML = buildActionReviewCheckHTML(sel.value, canClose, `quickVerifyCloseEntryRow(${idx})`);
}

function quickVerifyCloseEntryRow(idx) {
  if (!canUserCloseActionPlan(state.currentUser)) {
    showToast('Closure Restricted: Only authorized leaders can verify & close tasks.');
    return;
  }
  const entryMonth = getEditableEntryMonthKey(state.month);
  const list = Array.isArray(window._activeEntryPrevActions) ? window._activeEntryPrevActions : getEffectivePrevActions(state.unitCode, entryMonth);
  const targetItem = list[idx];
  if (!targetItem) return;

  const sel = document.getElementById('prev-st-' + idx);
  const rmEl = document.getElementById('prev-rm-' + idx);
  const wrap = document.getElementById('prev-chk-wrap-' + idx);
  const newRemarks = rmEl ? rmEl.value.trim() : (targetItem.remarks || '');
  const entryRk = `${state.unitCode}|${entryMonth}`;
  const prevRepSnap = captureReportsSnapshotMap([entryRk]);
  const linkedDirBefore = (state.directives || []).find(d => d.actionPlanKey && d.actionPlanKey === targetItem.id);
  const prevDirSnap = linkedDirBefore ? cloneAuditSnapshot(linkedDirBefore) : null;

  if (sel) sel.value = 'Closed';
  if (wrap) wrap.innerHTML = buildActionReviewCheckHTML('Closed', true, '');
  targetItem.status = 'Closed';
  targetItem.isDelayed = false;
  targetItem.remarks = newRemarks;

  const r = getSingleMonthReport(state.unitCode, entryMonth);
  if (!Array.isArray(r.prevActions)) r.prevActions = [];
  const normTxt = normalizeActionItemText(targetItem.item);
  let existing = r.prevActions.find(p => (p.id && p.id === targetItem.id) || normalizeActionItemText(p.item) === normTxt);
  if (!existing) {
    r.prevActions.push({
      id: targetItem.id || `ACT-${state.unitCode}-${idx}`,
      item: targetItem.item,
      owner: targetItem.owner || 'Unit Head',
      due: targetItem.due || '',
      originMonth: targetItem.originMonth || '',
      status: 'Closed',
      isDelayed: false,
      remarks: newRemarks
    });
  } else {
    existing.id = targetItem.id || existing.id;
    existing.status = 'Closed';
    existing.isDelayed = false;
    existing.remarks = newRemarks;
  }
  r.userEdited = true;

  const linkedDir = (state.directives || []).find(d => d.actionPlanKey && d.actionPlanKey === targetItem.id);
  if (linkedDir) {
    linkedDir.status = 'Closed';
    linkedDir.isDelayed = false;
    linkedDir.closedBy = state.currentUser ? `${state.currentUser.fname} ${state.currentUser.lname}`.trim() : 'Governance Leader';
    linkedDir.closedAt = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    linkedDir.closedAtTs = Date.now();
    if (newRemarks) linkedDir.remarks = newRemarks;
  }

  syncActionPlansToDirectives(state.unitCode, entryMonth, true);
  saveState(true);
  renderPlannerBoard();
  updatePlannerNavCount();
  logAuditEvent({
    action: 'ACTION_PLAN_CLOSED',
    category: 'DATA_REPORT',
    details: `Monthly Submission Action Plan "${targetItem.item}" (${entryMonth}) verified & closed.`,
    target: `${state.unitCode} (${entryMonth})`,
    severity: 'SUCCESS',
    undoData: {
      type: 'action_plan_snapshot',
      reportSnapshots: prevRepSnap,
      directiveId: linkedDirBefore ? linkedDirBefore.id : null,
      prevDirective: prevDirSnap
    }
  });
  showToast('Action item verified & closed.');
}

function onSlide1PrevStatusChange(unitCode, targetMonth, idx, actionId) {
  const sel = document.getElementById('s1-st-' + idx);
  const wrap = document.getElementById('s1-chk-wrap-' + idx);
  if (!sel || !wrap) return;
  const canClose = canUserCloseActionPlan(state.currentUser);
  if (sel.value === 'Closed' && !canClose) {
    sel.value = 'Submitted for Review';
    showToast('Closure Restricted: Unit Heads can submit for review, not close.');
  }
  const safeU = escSlideHtml(String(unitCode || '')).replace(/'/g, '&#39;');
  const safeM = escSlideHtml(String(targetMonth || '')).replace(/'/g, '&#39;');
  const safeId = escSlideHtml(String(actionId || '')).replace(/'/g, '&#39;');
  wrap.innerHTML = buildActionReviewCheckHTML(sel.value, canClose, `quickVerifyCloseSlide1Row('${safeU}','${safeM}',${idx},'${safeId}')`, 'w-4 h-4');
  if (canUserTrackActionPlan(state.currentUser, unitCode)) {
    saveSlide1ActionRow(unitCode, targetMonth, idx, actionId);
  }
}

function quickVerifyCloseSlide1Row(unitCode, targetMonth, idx, actionId) {
  if (!canUserCloseActionPlan(state.currentUser)) {
    showToast('Closure Restricted: Only authorized leaders can verify & close tasks.');
    return;
  }
  const sel = document.getElementById('s1-st-' + idx);
  if (sel) sel.value = 'Closed';
  saveSlide1ActionRow(unitCode, targetMonth, idx, actionId);
}

const ALUMNI_POOL_CODE = 'NETWORK_ALUMNI';
const ALUMNI_POOL_LABEL = 'Alumni Surgeries (All-Hospitals Pool)';

function shouldIncludeAlumniInScope(unitsList) {
  if (state.currentUser && getUserAssignedUnitCodes(state.currentUser) !== null) return false;
  const activeCount = getActiveUnits().length;
  return activeCount > 0 && Array.isArray(unitsList) && unitsList.length >= activeCount;
}

function getAlumniGovAtPeriod(periodOrMonthKey, fyIdx, useBudget) {
  if (fyIdx == null || fyIdx < 0) return null;
  const rollup = typeof parsePeriodRollup === 'function' ? parsePeriodRollup(periodOrMonthKey) : null;
  const monthKeys = rollup ? rollup.monthKeys : [periodOrMonthKey];
  let sum = 0;
  let has = false;
  monthKeys.forEach(mk => {
    const rep = state.reports[ALUMNI_POOL_CODE + '|' + mk];
    if (!rep) return;
    const grp = useBudget ? rep.budget : rep;
    const v = grp && grp.vol && grp.vol.gov ? grp.vol.gov[fyIdx] : null;
    if (v !== null && v !== undefined && !isNaN(Number(v))) {
      sum += Math.round(Number(v));
      has = true;
    }
  });
  return has ? sum : null;
}

function getSingleMonthReport(code, month) {
  const key = code + '|' + month;
  if (!state.reports[key]) {
    const idx = code === ALUMNI_POOL_CODE ? -1 : state.units.findIndex(u => u.code === code);
    const u = code === ALUMNI_POOL_CODE
      ? { code: ALUMNI_POOL_CODE, name: ALUMNI_POOL_LABEL, city: 'Network Pool', state: 'All India', head: 'Super Admin' }
      : (state.units[Math.max(0, idx)] || state.units[0]);
    const base = buildEmptyReport(u);
    const emptyArr = () => YEARS.map(() => null);

    const siblings = getCalendarMonthSiblings(month);
    const editedSib = siblings.map(sm => state.reports[code + '|' + sm]).find(rep => rep && rep.userEdited);

    if (editedSib && editedSib.vol && editedSib.fin) {
      recalculateReportRealisations(editedSib);
      KPI_VOL_KEYS.forEach(k => { base.vol[k] = [...(editedSib.vol[k] || emptyArr())]; });
      KPI_FIN_KEYS.forEach(k => { base.fin[k] = [...(editedSib.fin[k] || emptyArr())]; });
      if (editedSib.budget) {
        KPI_VOL_KEYS.forEach(k => { base.budget.vol[k] = [...(editedSib.budget.vol[k] || emptyArr())]; });
        KPI_FIN_KEYS.forEach(k => { base.budget.fin[k] = [...(editedSib.budget.fin[k] || emptyArr())]; });
      }
      base.userEdited = true;
    }

    const monthFyIdx = getB6YMonthTargetIdx(month);
    if (hasAnyMetricAtIdx(base, monthFyIdx)) {
      base.submitted = true;
      base.submittedDate = (editedSib && editedSib.submittedDate) || month;
      base.status = computeStatusAtFyIdx(base, monthFyIdx);
    } else {
      base.submitted = false;
      base.submittedDate = 'Pending Entry';
      base.status = 'Pending';
    }

    recalculateReportRealisations(base);
    state.reports[key] = base;
  }
  return recalculateReportRealisations(state.reports[key]);
}

function getReport(code, month) {
  const rollup = parsePeriodRollup(month);
  if (!rollup) return getSingleMonthReport(code, month);

  const ctx = getActiveYearContext();
  const yi = ctx.yearIdx;
  const subReports = rollup.monthKeys.map(mk => getSingleMonthReport(code, mk));
  const populatedLast = subReports.slice().reverse().find(rep => rep.submitted || (rep.vol.op && rep.vol.op[yi] != null)) || subReports[0];
  const filledCount = subReports.filter(rep => rep.submitted || (rep.vol.op && rep.vol.op[yi] != null)).length;
  const yrRange = YEARS.map((_, i) => i);

  const sumArr = (getter, dec) => yrRange.map(yrI => {
    const vals = subReports.map(rep => getter(rep)[yrI]).filter(v => v !== null && v !== undefined && !isNaN(Number(v)));
    if (vals.length === 0) return null;
    const tot = vals.reduce((acc, v) => acc + Number(v), 0);
    return dec ? (Math.round(tot * 100000) / 100000) : Math.round(tot);
  });
  const avgArr = (getter) => yrRange.map(yrI => {
    const vals = subReports.map(rep => getter(rep)[yrI]).filter(v => v !== null && v !== undefined && !isNaN(Number(v)));
    if (vals.length === 0) return null;
    const tot = vals.reduce((acc, v) => acc + Number(v), 0);
    return Math.round(tot / vals.length);
  });

  const opAgg = sumArr(rep => rep.vol.op, false);
  const ipAgg = sumArr(rep => rep.vol.ip, false);
  const govAgg = sumArr(rep => rep.vol.gov, false);
  const campsAgg = sumArr(rep => rep.vol.camps, false);
  const opRevAgg = sumArr(rep => rep.fin.opRev, true);
  const ipRevAgg = sumArr(rep => rep.fin.ipRev, true);

  const budOpAgg = sumArr(rep => rep.budget?.vol?.op || [], false);
  const budIpAgg = sumArr(rep => rep.budget?.vol?.ip || [], false);
  const budGovAgg = sumArr(rep => rep.budget?.vol?.gov || [], false);
  const budCampsAgg = sumArr(rep => rep.budget?.vol?.camps || [], false);
  const budOpRevAgg = sumArr(rep => rep.budget?.fin?.opRev || [], true);
  const budIpRevAgg = sumArr(rep => rep.budget?.fin?.ipRev || [], true);

  const aggReportObj = {
    isRollup: true,
    years: [...YEARS],
    submitted: filledCount > 0 && filledCount === subReports.length,
    submittedDate: filledCount > 0 ? `${rollup.code === 'ALL' ? 'Full FY' : rollup.code} (${filledCount}/${subReports.length} Mos)` : `${rollup.code} Pending Entry`,
    status: 'Pending',
    vol: {
      op: opAgg,
      newOp: sumArr(rep => rep.vol.newOp, false),
      ip: ipAgg,
      gov: govAgg,
      camps: campsAgg,
      campProd: yrRange.map(i => computeCampProductivityVal(govAgg[i], campsAgg[i]))
    },
    fin: {
      opRev: opRevAgg,
      opReal: yrRange.map(i => computeRealisationVal(opRevAgg[i], opAgg[i])),
      ipRev: ipRevAgg,
      ipReal: yrRange.map(i => computeRealisationVal(ipRevAgg[i], ipAgg[i])),
      pharm: sumArr(rep => rep.fin.pharm, true),
      opt: sumArr(rep => rep.fin.opt, true),
      dbcs: sumArr(rep => rep.fin.dbcs, true)
    },
    budget: {
      vol: {
        op: budOpAgg,
        newOp: sumArr(rep => rep.budget?.vol?.newOp || [], false),
        ip: budIpAgg,
        gov: budGovAgg,
        camps: budCampsAgg,
        campProd: yrRange.map(i => computeCampProductivityVal(budGovAgg[i], budCampsAgg[i]))
      },
      fin: {
        opRev: budOpRevAgg,
        opReal: yrRange.map(i => computeRealisationVal(budOpRevAgg[i], budOpAgg[i])),
        ipRev: budIpRevAgg,
        ipReal: yrRange.map(i => computeRealisationVal(budIpRevAgg[i], budIpAgg[i])),
        pharm: sumArr(rep => rep.budget?.fin?.pharm || [], true),
        opt: sumArr(rep => rep.budget?.fin?.opt || [], true),
        dbcs: sumArr(rep => rep.budget?.fin?.dbcs || [], true)
      }
    },
    prevActions: populatedLast ? populatedLast.prevActions : [],
    well: populatedLast ? populatedLast.well : [],
    wrong: populatedLast ? populatedLast.wrong : [],
    nextActions: populatedLast ? populatedLast.nextActions : [],
    councilComments: populatedLast ? (populatedLast.councilComments || []) : []
  };
  aggReportObj.status = computeStatusAtFyIdx(aggReportObj, yi);
  return aggReportObj;
}
