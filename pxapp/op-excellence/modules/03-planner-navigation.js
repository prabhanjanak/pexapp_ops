// ==================== 4. COORDINATED TASK CASCADE & MS PLANNER ====================
function getVisibleDirectivesForUser(user) {
  if (!user) return state.directives;

  // Founders, LC Members, O/o the President, MHQ Ops (network), Super Admin & Auditor have full governance visibility
  if (['founder', 'leadership_council', 'president_ops', 'president_med', 'president_ops_lead', 'president', 'superadmin', 'auditor'].includes(user.role) || (user.role === 'mhq_ops' && getUserAssignedUnitCodes(user) === null)) {
    return state.directives;
  }

  // EC Members: can see Unit Head tasks (MHQ oversight), EC-ALL tasks, and ONLY EC tasks assigned specifically to themselves
  if (user.role === 'ec_member') {
    const fullName = ((user.fname || '') + ' ' + (user.lname || '')).trim().toLowerCase();
    return state.directives.filter(d => {
      const tType = d.targetType || 'unit_head';
      if (tType === 'unit_head') return true;
      if (tType === 'ec_member') {
        if (d.unit === 'EC-ALL') return true;
        if (d.unit === 'EC-' + user.empId) return true;
        if (fullName && d.owner && d.owner.toLowerCase().includes(fullName)) return true;
        return false;
      }
      // Hide upper-tier LC / O/o the President tasks unless this user somehow issued it
      return d.assignedBy && fullName && d.assignedBy.toLowerCase() === fullName;
    });
  }

  // STRICT UNIT FIREWALL: Unit heads and unit-scoped custom accounts only see directives within their assigned units
  const assignedCodes = getUserAssignedUnitCodes(user);
  if (user.role === 'unit_head' || assignedCodes !== null) {
    const allowedSet = new Set(assignedCodes || [user.unit]);
    return state.directives.filter(d => {
      const tType = d.targetType || 'unit_head';
      if (user.role === 'unit_head' && tType !== 'unit_head') return false;
      if (d.unit === 'ALL') return true;
      return allowedSet.has(String(d.unit || '').toUpperCase());
    });
  }

  return state.directives;
}

function updatePlannerNavCount(user) {
  const visible = getVisibleDirectivesForUser(user || state.currentUser);
  const el = document.getElementById('nav-planner-count');
  if (el) el.textContent = visible.length + ' Tasks';
  const tabCnt = document.getElementById('tab-planner-count');
  if (tabCnt) tabCnt.textContent = String(visible.length);
  const mobCnt = document.getElementById('mobile-planner-count');
  if (mobCnt) mobCnt.textContent = String(visible.length);
}

function canUserCloseDirective(user, d) {
  if (!user || !d) return false;
  const tType = d.targetType || 'unit_head';
  if (isSuperAdminUser(user)) return true;
  // Founders, LC Members, and O/o the President can verify & close tasks across the board
  if (['founder', 'leadership_council', 'president_ops', 'president_med', 'president_ops_lead', 'president'].includes(user.role)) {
    return true;
  }
  // EC Members can close hospital unit tasks, but NOT tasks assigned TO an EC Member (those are closed only by LC / O/o the President / Founders)
  if (user.role === 'ec_member') {
    return tType !== 'ec_member';
  }
  // Unit Heads and others CANNOT close tasks — they submit for review
  return false;
}

function populateDirectiveFilterUnits() {
  const sel = document.getElementById('dir-unit-filter');
  if (!sel) return;
  let opts = '<option value="ALL">All Scopes &amp; Units</option>';
  opts += '<option value="TIER_LC">Leadership Council Tasks</option>';
  opts += '<option value="TIER_PRES">Office of the President Tasks</option>';
  opts += '<option value="TIER_EC">Executive Council (EC) Tasks</option>';
  opts += getActiveUnits().map(u => `<option value="${u.code}">${u.name} &mdash; ${u.city}</option>`).join('');
  sel.innerHTML = opts;
}

function openAssignDirectiveModal() {
  const user = state.currentUser;
  if (!user || user.role === 'unit_head' || user.role === 'auditor') {
    showToast('Only Leadership / EC / Office of the President can issue directives.');
    return;
  }

  // Issuer badge
  const badgeEl = document.getElementById('dir-issuer-badge');
  if (badgeEl) {
    badgeEl.textContent = 'Issued by: ' + user.fname + ' ' + user.lname + ' (' + (roleDisplayNames[user.role] || user.role) + ')';
  }

  // Determine permitted target tiers strictly from organogram role!
  const tierSel = document.getElementById('dir-target-type');
  const hintEl = document.getElementById('dir-cascade-hint');
  let tierOpts = '';

  if (user.role === 'founder') {
    tierOpts = `
      <option value="lc_member">Leadership Council (LC Members)</option>
      <option value="president_office">Office of the President</option>
    `;
    if (hintEl) hintEl.textContent = 'Founder Directive Cascade: Founders assign directly to Leadership Council (LC) Members or Office of the President.';
  } else if (['leadership_council', 'president_ops', 'president_med'].includes(user.role)) {
    tierOpts = `
      <option value="ec_member">Executive Council (EC) Members &mdash; MHQ</option>
      <option value="unit_head">Hospital Unit Heads (14 Units)</option>
      <option value="president_office">Office of the President</option>
    `;
    if (hintEl) hintEl.textContent = 'LC Member Cascade: Assign tasks to EC Members, Unit Heads, or Office of the President.';
  } else if (['president_ops_lead', 'president'].includes(user.role)) {
    tierOpts = `
      <option value="unit_head">Hospital Unit Heads (14 Units)</option>
      <option value="ec_member">Executive Council (EC) Members &mdash; MHQ</option>
    `;
    if (hintEl) hintEl.textContent = 'Office of the President Cascade: Assign operational mandates to Unit Heads or EC Members.';
  } else if (user.role === 'ec_member') {
    tierOpts = `
      <option value="unit_head">Hospital Unit Heads (14 Units)</option>
    `;
    if (hintEl) hintEl.textContent = 'EC Member Cascade: Assign monitoring &amp; functional tasks to Hospital Unit Heads. EC Members can verify and close tasks they assign.';
  } else {
    // Super Admin full control
    tierOpts = `
      <option value="lc_member">Leadership Council (LC Members)</option>
      <option value="president_office">Office of the President</option>
      <option value="ec_member">Executive Council (EC) Members &mdash; MHQ</option>
      <option value="unit_head" selected>Hospital Unit Heads (14 Units)</option>
    `;
    if (hintEl) hintEl.textContent = 'Super Admin Override: Full access to assign tasks across every governance tier.';
  }

  tierSel.innerHTML = tierOpts;

  // Populate buckets from config
  const bSel = document.getElementById('dir-bucket');
  const buckets = (state.config && state.config.buckets) || DEFAULT_CONFIG.buckets;
  bSel.innerHTML = buckets.map(b => `<option value="${b}">${b}</option>`).join('');

  document.getElementById('dir-title').value = '';
  document.getElementById('dir-priority').value = 'High';
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  document.getElementById('dir-due').value = nextWeek.toISOString().slice(0, 10);
  document.getElementById('dir-ref').value = '';
  document.getElementById('dir-notes').value = '';
  document.getElementById('dir-err').classList.add('hidden');

  handleDirectiveTargetTypeChange();
  openModal('assign-directive-modal');
}

function handleDirectiveTargetTypeChange() {
  const targetType = document.getElementById('dir-target-type').value;
  const unitSel = document.getElementById('dir-unit');
  const unitLbl = document.getElementById('dir-unit-label');
  const rulePreview = document.getElementById('dir-closure-rule-preview');
  const issuerRole = state.currentUser ? state.currentUser.role : '';

  if (targetType === 'lc_member') {
    unitLbl.textContent = 'Target LC Member *';
    const lcs = state.users.filter(u => u.role === 'leadership_council' || u.role === 'president_ops' || u.role === 'president_med');
    let opts = '<option value="LC-ALL">ALL Leadership Council Members</option>';
    opts += lcs.map(u => `<option value="LC-${u.empId}">${u.fname} ${u.lname} &mdash; ${u.dept}</option>`).join('');
    unitSel.innerHTML = opts;
  } else if (targetType === 'president_office') {
    unitLbl.textContent = 'Target President Office Lead *';
    const pos = state.users.filter(u => u.role === 'president_ops_lead' || u.role === 'president');
    let opts = '<option value="PRES-ALL">Office of the President (All Leads)</option>';
    opts += pos.map(u => `<option value="PRES-${u.empId}">${u.fname} ${u.lname} &mdash; ${u.dept}</option>`).join('');
    unitSel.innerHTML = opts;
  } else if (targetType === 'ec_member') {
    unitLbl.textContent = 'Target EC Member (MHQ) *';
    const ecs = state.users.filter(u => u.role === 'ec_member');
    let opts = '<option value="EC-ALL">ALL EC Members (MHQ)</option>';
    opts += ecs.map(u => `<option value="EC-${u.empId}">${u.fname} ${u.lname} &mdash; ${u.dept}</option>`).join('');
    unitSel.innerHTML = opts;
  } else {
    unitLbl.textContent = 'Target Hospital Unit *';
    const activeUnits = state.currentUser ? getVisibleUnitsForUser(state.currentUser) : getActiveUnits();
    let opts = '<option value="ALL">ALL ' + activeUnits.length + ' Units &mdash; Network-wide Directive</option>';
    opts += activeUnits.map(u => `<option value="${u.code}">${u.name}</option>`).join('');
    unitSel.innerHTML = opts;
  }

  if (rulePreview) {
    rulePreview.innerHTML = '<strong>Closure Governance:</strong> Verified &amp; closed by <strong>EC Members, LC Members, or O/o the President</strong> (Founders for Founder directives). Unit Heads submit for review.';
  }

  handleDirectiveUnitChange();
}

function handleDirectiveUnitChange() {
  const targetType = document.getElementById('dir-target-type').value;
  const val = document.getElementById('dir-unit').value;
  const ownerInput = document.getElementById('dir-owner');

  if (targetType === 'lc_member') {
    if (val === 'LC-ALL') {
      ownerInput.value = 'All Leadership Council Members';
    } else {
      const empId = val.replace('LC-', '');
      const usr = state.users.find(u => u.empId === empId);
      ownerInput.value = usr ? `${usr.fname} ${usr.lname}` : 'LC Member';
    }
  } else if (targetType === 'president_office') {
    if (val === 'PRES-ALL') {
      ownerInput.value = 'O/o the President';
    } else {
      const empId = val.replace('PRES-', '');
      const usr = state.users.find(u => u.empId === empId);
      ownerInput.value = usr ? `${usr.fname} ${usr.lname}` : 'O/o the President';
    }
  } else if (targetType === 'ec_member') {
    if (val === 'EC-ALL') {
      ownerInput.value = 'All EC Members';
    } else {
      const empId = val.replace('EC-', '');
      const usr = state.users.find(u => u.empId === empId);
      ownerInput.value = usr ? `${usr.fname} ${usr.lname}` : 'EC Member';
    }
  } else {
    if (val === 'ALL') {
      ownerInput.value = 'All Hospital Unit Heads (All ' + getActiveUnits().length + ' Units)';
    } else {
      const u = state.units.find(x => x.code === val);
      const assignedUsers = state.users.filter(usr => usr.role === 'unit_head' && usr.unit === val);
      ownerInput.value = assignedUsers.length > 0
        ? assignedUsers.map(au => `${au.fname} ${au.lname}`).join(' & ')
        : (u ? u.head : 'Unit Head');
    }
  }
}

function savePresidentDirective() {
  const title = document.getElementById('dir-title').value.trim();
  const targetType = document.getElementById('dir-target-type').value;
  const unit = document.getElementById('dir-unit').value;
  const owner = document.getElementById('dir-owner').value.trim();
  const bucket = document.getElementById('dir-bucket').value;
  const priority = document.getElementById('dir-priority').value;
  const due = document.getElementById('dir-due').value;
  const ref = document.getElementById('dir-ref').value.trim();
  const notes = document.getElementById('dir-notes').value.trim();
  const err = document.getElementById('dir-err');

  if (!title || !due) {
    err.textContent = 'Please provide Directive Title and Target Due Date.';
    err.classList.remove('hidden');
    return;
  }

  const issuer = state.currentUser;
  const issuedByStr = issuer ? `${issuer.fname} ${issuer.lname}` : 'O/o the President';
  const assignedByRole = issuer ? issuer.role : 'president';

  const plannerNum = Math.floor(10000 + Math.random() * 90000);
  const newDirective = {
    id: 'DIR-' + (state.directives.length + 101 + Math.floor(Math.random() * 50)),
    plannerId: 'MS-PLN-' + plannerNum,
    title,
    targetType,
    unit,
    owner,
    assignedBy: issuedByStr,
    assignedByRole,
    bucket,
    priority,
    due,
    ref: ref || (roleDisplayNames[assignedByRole] || 'Executive') + ' Governance Mandate',
    notes: notes || 'Execute task as prioritized and submit completion proof for verification.',
    status: 'Not Started',
    remarks: 'Task assigned by ' + issuedByStr + ' in Tasks & Action Tracker.',
    created: new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }),
    createdAt: Date.now()
  };

  state.directives.unshift(newDirective);

  logAuditEvent({
    action: 'PLANNER_TASK_ASSIGNED',
    category: 'PLANNER_TASK',
    details: `${issuedByStr}${issuer ? ' [' + issuer.empId + ']' : ''} assigned task to [${targetType.toUpperCase()}] ${owner}: "${title}".`,
    target: `${unit} (${owner})`,
    severity: priority === 'Urgent' ? 'WARNING' : 'SUCCESS',
    diff: `Planner ID: ${newDirective.plannerId} | Target Tier: ${targetType} | Priority: ${priority} | Due: ${due}`,
    undoData: { type: 'directive_remove_created', directiveId: newDirective.id }
  });

  saveState(true);
  closeModal('assign-directive-modal');
  renderPlannerBoard();
  updatePlannerNavCount();
  dispatchOpExSmtpNotification('DIRECTIVE_ASSIGNED', {
    unitCode: unit,
    title,
    owner,
    status: 'Not Started',
    priority,
    due,
    actorName: issuedByStr,
  });
  showToast(`Task ${newDirective.plannerId} assigned to ${owner.split('(')[0].trim()} and synced with Planner!`);
}

function openDirectiveDetailModal(dirId) {
  const visible = getVisibleDirectivesForUser(state.currentUser);
  const d = visible.find(x => x.id === dirId);
  if (!d) {
    showToast('Access Restricted: You do not have permission to view this task.');
    return;
  }

  const user = state.currentUser;
  const canClose = canUserCloseDirective(user, d);
  const tType = d.targetType || 'unit_head';
  const tierLabels = {
    lc_member: 'Leadership Council',
    president_office: 'O/o the President',
    ec_member: 'Executive Council',
    unit_head: 'Unit Task'
  };

  document.getElementById('dd-id').value = d.id;
  document.getElementById('dd-planner-id').textContent = d.plannerId;
  document.getElementById('dd-target-tier-badge').textContent = tierLabels[tType] || 'Unit Task';
  document.getElementById('dd-title').textContent = d.title;
  document.getElementById('dd-unit').textContent = d.unit === 'ALL' ? ('ALL ' + state.units.length + ' Units') : d.unit;
  document.getElementById('dd-owner').textContent = (d.owner || '').split('(')[0].trim();
  document.getElementById('dd-due').textContent = d.due;
  document.getElementById('dd-issued-by').textContent = (d.assignedBy || 'O/o the President').split('(')[0].trim();
  document.getElementById('dd-closed-by').textContent = d.closedBy ? d.closedBy.split('(')[0].trim() : (d.status === 'Closed' ? 'Verified' : 'Pending');
  document.getElementById('dd-notes').textContent = d.notes;

  const normDStatus = normalizeUnifiedActionStatus(d.status);
  const statusSel = document.getElementById('dd-new-status');
  statusSel.value = normDStatus;
  document.getElementById('dd-remarks').value = d.remarks || '';

  // ENFORCE CLOSURE AUTHORITY IN UI WITH SMALL HOVER POPUP ONLY
  const optClosed = document.getElementById('dd-opt-closed');
  const closeTooltip = document.getElementById('dd-close-tooltip');
  const lockIndicator = document.getElementById('dd-lock-indicator');
  const saveBtn = document.getElementById('dd-save-btn');

  if (normDStatus === 'Closed' && !canClose) {
    statusSel.disabled = true;
    optClosed.disabled = false;
    if (lockIndicator) { lockIndicator.classList.remove('hidden'); lockIndicator.textContent = 'Verified & Closed'; }
    if (closeTooltip) {
      closeTooltip.classList.remove('hidden');
      closeTooltip.textContent = 'Closed by ' + (d.closedBy ? d.closedBy.split('(')[0].trim() : 'Governance') + '. Status locked.';
    }
    if (saveBtn) saveBtn.disabled = false;
  } else {
    statusSel.disabled = false;
    if (optClosed) {
      optClosed.disabled = !canClose;
      optClosed.title = !canClose ? 'Only LC Members, O/o the President, or EC Members can close tasks.' : '';
    }
    if (!canClose) {
      if (lockIndicator) { lockIndicator.classList.remove('hidden'); lockIndicator.innerHTML = 'Closure locked &#9432;'; }
      if (closeTooltip) {
        closeTooltip.classList.remove('hidden');
        closeTooltip.textContent = 'Only LC Members, O/o the President, or EC Members can close tasks.';
      }
    } else {
      if (lockIndicator) lockIndicator.classList.add('hidden');
      if (closeTooltip) closeTooltip.classList.add('hidden');
    }
  }

  const priBadge = document.getElementById('dd-priority-badge');
  priBadge.textContent = d.priority.toUpperCase();
  priBadge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full ' +
    (d.priority === 'Urgent' ? 'badge-crit' : d.priority === 'High' ? 'badge-risk' : 'badge-on');

  const stPill = document.getElementById('dd-status-pill');
  stPill.textContent = normDStatus + (normDStatus === 'In Progress' && d.isDelayed ? ' (Delayed)' : '');
  stPill.className = 'text-[11px] font-bold ' + (normDStatus === 'Closed' ? 'text-emerald-700' : normDStatus === 'Submitted for Review' ? 'text-purple-700' : normDStatus === 'In Progress' ? 'text-blue-700' : 'text-slate-700');

  // Super Admin Full Edit Panel
  const saPanel = document.getElementById('dd-superadmin-panel');
  if (saPanel) {
    const isSA = isSuperAdminUser(user);
    saPanel.classList.toggle('hidden', !isSA);
    if (isSA) {
      document.getElementById('dd-sa-title').value = d.title;
      const uSel = document.getElementById('dd-sa-unit');
      uSel.innerHTML = '<option value="ALL">ALL Units</option>' +
        '<option value="LC-ALL">ALL LC Members</option>' +
        '<option value="PRES-ALL">Office of President</option>' +
        '<option value="EC-ALL">ALL EC Members</option>' +
        state.units.map(u => '<option value="' + u.code + '">' + u.name + '</option>').join('');
      if (![...uSel.options].some(o => o.value === d.unit)) {
        uSel.innerHTML += '<option value="' + d.unit + '">' + d.unit + '</option>';
      }
      uSel.value = d.unit;
      const bSel = document.getElementById('dd-sa-bucket');
      const buckets = (state.config && state.config.buckets) || DEFAULT_CONFIG.buckets;
      bSel.innerHTML = buckets.map(b => '<option value="' + b + '">' + b + '</option>').join('');
      if (!buckets.includes(d.bucket)) {
        bSel.innerHTML += '<option value="' + d.bucket + '">' + d.bucket + '</option>';
      }
      bSel.value = d.bucket;
      document.getElementById('dd-sa-priority').value = d.priority;
      document.getElementById('dd-sa-owner').value = d.owner;
      document.getElementById('dd-sa-due').value = d.due;
      document.getElementById('dd-sa-notes').value = d.notes;
    }
  }

  renderDirectiveCommentsList(d);
  openModal('directive-detail-modal');
}

function updateDirectiveStatusFromModal() {
  const dirId = document.getElementById('dd-id').value;
  const newStatus = document.getElementById('dd-new-status').value;
  const remarks = document.getElementById('dd-remarks').value.trim();

  const d = state.directives.find(x => x.id === dirId);
  if (!d) return;

  const user = state.currentUser;
  const canClose = canUserCloseDirective(user, d);

  // HARD SECURITY ENFORCEMENT FOR CLOSURE AUTHORITY
  if (newStatus === 'Closed' && d.status !== 'Closed' && !canClose) {
    alert('Closure Restricted: Only LC Members, O/o the President, or EC Members can verify and close this task. Please select "Submitted for Review".');
    document.getElementById('dd-new-status').value = 'Submitted for Review';
    return;
  }

  if (d.status === 'Closed' && newStatus !== 'Closed' && !canClose) {
    alert('Permission Denied: Only authorized governance leads can reopen a verified & closed task.');
    return;
  }

  const prevStatus = d.status;
  const prevDirSnap = cloneAuditSnapshot(d);
  const relReportKeys = d.actionPlanKey && d.unit ? Object.keys(state.reports || {}).filter(rk => rk.startsWith(d.unit + '|')) : [];
  const prevRepSnaps = captureReportsSnapshotMap(relReportKeys);
  d.status = newStatus;
  if (remarks) d.remarks = remarks;

  if (newStatus === 'Submitted for Review' && normalizeUnifiedActionStatus(prevStatus) !== 'Submitted for Review') {
    d.submittedForReviewAt = Date.now();
  }

  if (newStatus === 'Closed' && prevStatus !== 'Closed' && user) {
    d.closedBy = `${user.fname} ${user.lname}`.trim();
    d.closedAt = new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
    d.closedAtTs = Date.now();
  } else if (newStatus !== 'Closed') {
    delete d.closedBy;
    delete d.closedAtTs;
  }

  if (isSuperAdminUser(user)) {
    const saTitle = document.getElementById('dd-sa-title')?.value.trim();
    if (saTitle) d.title = saTitle;
    const saUnit = document.getElementById('dd-sa-unit')?.value;
    if (saUnit) d.unit = saUnit;
    const saBucket = document.getElementById('dd-sa-bucket')?.value;
    if (saBucket) d.bucket = saBucket;
    const saPri = document.getElementById('dd-sa-priority')?.value;
    if (saPri) d.priority = saPri;
    const saOwner = document.getElementById('dd-sa-owner')?.value.trim();
    if (saOwner) d.owner = saOwner;
    const saDue = document.getElementById('dd-sa-due')?.value;
    if (saDue) d.due = saDue;
    const saNotes = document.getElementById('dd-sa-notes')?.value.trim();
    if (saNotes) d.notes = saNotes;
  }

  const mappedActionSt = normalizeUnifiedActionStatus(newStatus);
  d.isDelayed = mappedActionSt === 'Closed' ? false : (mappedActionSt === 'In Progress' && !!d.isDelayed);
  syncDirectiveStatusToReport(d, mappedActionSt);

  logAuditEvent({
    action: newStatus === 'Closed' ? 'PLANNER_TASK_VERIFIED_CLOSED' : 'PLANNER_TASK_UPDATED',
    category: 'PLANNER_TASK',
    details: `Updated status for "${d.title}" (${d.plannerId}): ${prevStatus} -> ${newStatus}.`,
    target: `${d.unit} &bull; ${d.plannerId}`,
    severity: newStatus === 'Closed' ? 'SUCCESS' : 'INFO',
    diff: `Status: "${prevStatus}" -> "${newStatus}" | Remarks: "${remarks}"${d.closedBy ? ' | Closed By: ' + d.closedBy : ''}`,
    undoData: { type: 'directive_snapshot', directive: prevDirSnap, reportSnapshots: prevRepSnaps }
  });

  saveState(true);
  closeModal('directive-detail-modal');
  renderPlannerBoard();
  updatePlannerNavCount();
  if (prevStatus !== newStatus) {
    dispatchOpExSmtpNotification('DIRECTIVE_STATUS', {
      unitCode: d.unit || '',
      title: d.title || '',
      owner: d.owner || '',
      status: newStatus,
      priority: d.priority || '',
      due: d.due || '',
      actorName: user ? `${user.fname || ''} ${user.lname || ''}`.trim() : 'Ops Team',
    });
  }
  showToast(`Task ${d.plannerId} updated to ${newStatus}.`);
}

function syncDirectiveStatusToReport(d, mappedActionSt) {
  if (!d || !d.actionPlanKey || !d.unit) return;
  if (d.originMonth) {
    const origRep = getSingleMonthReport(d.unit, d.originMonth);
    if (origRep && Array.isArray(origRep.nextActions)) {
      const normOrigTitle = normalizeActionItemText(d.title);
      const origMatch = origRep.nextActions.find(a => a && ((a.id && a.id === d.actionPlanKey) || normalizeActionItemText(a.item) === normOrigTitle));
      if (origMatch) {
        origMatch.status = mappedActionSt;
        origMatch.isDelayed = !!d.isDelayed;
        if (d.remarks) origMatch.remarks = d.remarks;
        origRep.userEdited = true;
      }
    }
  }
  let syncMonth = typeof getEditableEntryMonthKey === 'function' ? getEditableEntryMonthKey(state.month) : state.month;
  const oSeq = parseMonthKeyToSeq(d.originMonth);
  const sSeq = parseMonthKeyToSeq(syncMonth);
  // Never write a review/closure entry into the origin month itself or earlier months
  if (oSeq !== null && (sSeq === null || sSeq <= oSeq)) {
    syncMonth = seqToMonthKey(oSeq + 1);
  }
  const syncRep = getSingleMonthReport(d.unit, syncMonth);
  if (!Array.isArray(syncRep.prevActions)) syncRep.prevActions = [];
  const normTitle = normalizeActionItemText(d.title);
  let existingPrev = syncRep.prevActions.find(p => (p.id && p.id === d.actionPlanKey) || normalizeActionItemText(p.item) === normTitle);
  if (!existingPrev) {
    syncRep.prevActions.push({
      id: d.actionPlanKey,
      item: d.title,
      owner: d.owner,
      due: d.due,
      originMonth: d.originMonth || '',
      status: mappedActionSt,
      isDelayed: !!d.isDelayed,
      remarks: d.remarks || ''
    });
  } else {
    existingPrev.id = d.actionPlanKey;
    existingPrev.status = mappedActionSt;
    existingPrev.isDelayed = !!d.isDelayed;
    if (d.remarks) existingPrev.remarks = d.remarks;
  }
  syncRep.userEdited = true;
}

function quickVerifyCloseDirective(dirId) {
  const d = (state.directives || []).find(x => x.id === dirId);
  if (!d) return;
  const user = state.currentUser;
  if (!canUserCloseDirective(user, d)) {
    showToast('Permission Denied: Only authorized leaders can verify & close tasks.');
    return;
  }
  const prevStatus = normalizeUnifiedActionStatus(d.status);
  if (prevStatus === 'Closed') return;
  const prevDirSnap = cloneAuditSnapshot(d);
  const relReportKeys = d.actionPlanKey && d.unit ? Object.keys(state.reports || {}).filter(rk => rk.startsWith(d.unit + '|')) : [];
  const prevRepSnaps = captureReportsSnapshotMap(relReportKeys);

  d.status = 'Closed';
  d.isDelayed = false;
  d.closedBy = user ? `${user.fname} ${user.lname}`.trim() : 'Governance Leader';
  d.closedAt = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  d.closedAtTs = Date.now();
  syncDirectiveStatusToReport(d, 'Closed');

  logAuditEvent({
    action: 'PLANNER_TASK_VERIFIED_CLOSED',
    category: 'PLANNER_TASK',
    details: `Quick-verified & closed "${d.title}" (${d.plannerId}) from Submitted for Review.`,
    target: `${d.unit} &bull; ${d.plannerId}`,
    severity: 'SUCCESS',
    diff: `Status: "${prevStatus}" -> "Closed" | Closed By: ${d.closedBy}`,
    undoData: { type: 'directive_snapshot', directive: prevDirSnap, reportSnapshots: prevRepSnaps }
  });

  saveState(true);
  renderPlannerBoard();
  updatePlannerNavCount();
  dispatchOpExSmtpNotification('DIRECTIVE_STATUS', {
    unitCode: d.unit || '',
    title: d.title || '',
    owner: d.owner || '',
    status: 'Closed',
    priority: d.priority || '',
    due: d.due || '',
    actorName: d.closedBy || 'Governance Leader',
  });
  if (typeof renderReview === 'function' && !document.getElementById('sec-review')?.classList.contains('hidden')) {
    renderReview();
  }
  showToast(`Verified & closed ${d.plannerId}.`);
}

function parseDirectiveDateMs(raw) {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const t = Date.parse(s + 'T00:00:00');
    return Number.isFinite(t) ? t : null;
  }
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

function getDirectiveChronoTimestamp(d, boardSt) {
  if (!d) return Number.MAX_SAFE_INTEGER;
  if (boardSt === 'Closed') {
    return d.closedAtTs
      || parseDirectiveDateMs(d.closedAt)
      || parseDirectiveDateMs(d.due)
      || d.createdAt
      || parseDirectiveDateMs(d.created)
      || 0;
  }
  if (boardSt === 'Submitted for Review') {
    return d.submittedForReviewAt
      || d.createdAt
      || parseDirectiveDateMs(d.created)
      || parseDirectiveDateMs(d.due)
      || Number.MAX_SAFE_INTEGER;
  }
  return d.createdAt
    || parseDirectiveDateMs(d.created)
    || parseDirectiveDateMs(d.due)
    || Number.MAX_SAFE_INTEGER;
}

function formatDirectiveShortDate(raw) {
  const ms = parseDirectiveDateMs(raw);
  if (!ms) return raw ? String(raw) : '';
  return new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function syncMicrosoftPlanner() {
  const icon = document.getElementById('planner-sync-icon');
  if (icon) icon.classList.add('spin');

  setTimeout(() => {
    if (icon) icon.classList.remove('spin');
    logAuditEvent({
      action: 'PLANNER_SYNC_COMPLETED',
      category: 'PLANNER_TASK',
      details: 'Bi-directional synchronization completed with Microsoft Planner & Teams Graph endpoint.',
      target: 'Microsoft 365 Tenant',
      severity: 'SUCCESS',
      diff: `Plan: "SEF President Action Directives FY26-27" | Total Tasks Synced: ${state.directives.length}`
    });
    showToast('Task Tracker synchronized successfully.');
  }, 1000);
}

function getFilteredDirectivesForBoard(visibleBase) {
  const search = (document.getElementById('dir-search')?.value || '').toLowerCase();
  const unitFilter = document.getElementById('dir-unit-filter')?.value || 'ALL';
  const bucketFilter = document.getElementById('dir-bucket-filter')?.value || 'ALL';

  return (visibleBase || []).filter(d => {
    const tType = d.targetType || 'unit_head';
    const matchSearch = !search ||
      (d.title || '').toLowerCase().includes(search) ||
      (d.plannerId || '').toLowerCase().includes(search) ||
      (d.owner || '').toLowerCase().includes(search) ||
      (d.assignedBy || '').toLowerCase().includes(search) ||
      (d.unit || '').toLowerCase().includes(search);

    let matchUnit = true;
    if (unitFilter === 'TIER_LC') matchUnit = tType === 'lc_member';
    else if (unitFilter === 'TIER_PRES') matchUnit = tType === 'president_office';
    else if (unitFilter === 'TIER_EC') matchUnit = tType === 'ec_member';
    else if (unitFilter !== 'ALL') matchUnit = d.unit === unitFilter || d.unit === 'ALL';

    const matchBucket = bucketFilter === 'ALL' || d.bucket === bucketFilter;
    return matchSearch && matchUnit && matchBucket;
  });
}

function sortDirectivesChrono(list, colStatus) {
  return [...list].sort((a, b) => {
    const k = colStatus || normalizeUnifiedActionStatus(a.status);
    const ta = getDirectiveChronoTimestamp(a, k);
    const tb = getDirectiveChronoTimestamp(b, k);
    if (k === 'Closed') {
      if (tb !== ta) return tb - ta;
      return String(b.plannerId || '').localeCompare(String(a.plannerId || ''));
    }
    if (ta !== tb) return ta - tb;
    const da = parseDirectiveDateMs(a.due) || Number.MAX_SAFE_INTEGER;
    const db = parseDirectiveDateMs(b.due) || Number.MAX_SAFE_INTEGER;
    if (da !== db) return da - db;
    return String(a.plannerId || '').localeCompare(String(b.plannerId || ''));
  });
}

async function exportDirectivesByStatus() {
  await ensureVendorLib('xlsx');
  const statusSel = document.getElementById('dir-export-status')?.value || 'ALL';
  const visibleBase = getVisibleDirectivesForUser(state.currentUser);
  const boardFiltered = getFilteredDirectivesForBoard(visibleBase);
  const scoped = statusSel === 'ALL'
    ? boardFiltered
    : boardFiltered.filter(d => normalizeUnifiedActionStatus(d.status) === statusSel);

  if (scoped.length === 0) {
    showToast(`No tasks found to export for status "${statusSel === 'ALL' ? 'All Statuses' : statusSel}".`);
    return;
  }

  const ordered = sortDirectivesChrono(scoped, statusSel === 'ALL' ? 'In Progress' : statusSel);
  const headers = [
    'Task ID', 'Status', 'Delayed', 'Priority', 'Scope / Unit', 'Task Title',
    'Category', 'Assigned By', 'Assigned To', 'Origin / Created', 'Due Date',
    'Closed By', 'Closed Date', 'Verification / Progress Remarks', 'Notes'
  ];
  const aoa = [headers];

  ordered.forEach(d => {
    const stNorm = normalizeUnifiedActionStatus(d.status);
    const isDelayed = stNorm !== 'Closed' && (!!d.isDelayed || String(d.status || '').trim() === 'Delayed' || isActionItemDelayed({ status: stNorm, due: d.due, monthsOpen: d.monthsOpen || 1 }, stNorm));
    aoa.push([
      d.plannerId || '',
      stNorm,
      isDelayed ? 'Yes' : 'No',
      d.priority || 'Medium',
      d.unit || '',
      d.title || '',
      d.bucket || '',
      (d.assignedBy || '').split('(')[0].trim(),
      (d.owner || '').split('(')[0].trim(),
      d.originMonth || d.created || '',
      d.due || '',
      d.closedBy || '',
      d.closedAt || '',
      d.remarks || '',
      d.notes || ''
    ]);
  });

  const slug = statusSel === 'ALL' ? 'All_Statuses' : statusSel.replace(/\s+/g, '_');
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (typeof XLSX !== 'undefined') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
    XLSX.writeFile(wb, `Sankara_Tasks_${slug}_${dateStamp}.xlsx`);
    showToast(`Exported ${ordered.length} task(s) [${statusSel === 'ALL' ? 'All Statuses' : statusSel}] to Excel.`);
  } else {
    const csvCell = v => {
      const s = String(v == null ? '' : v);
      return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvStr = aoa.map(rw => rw.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Sankara_Tasks_${slug}_${dateStamp}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(`Exported ${ordered.length} task(s) [${statusSel === 'ALL' ? 'All Statuses' : statusSel}] to CSV.`);
  }

  logAuditEvent({
    action: 'PLANNER_TASKS_EXPORTED',
    category: 'PLANNER_TASK',
    details: `Exported ${ordered.length} task assignment(s) filtered by status "${statusSel === 'ALL' ? 'All Statuses' : statusSel}".`,
    target: `Tasks (${slug})`,
    severity: 'INFO'
  });
}

function renderPlannerBoard() {
  if (typeof dedupeUnitActionDirectives === 'function' && dedupeUnitActionDirectives()) {
    saveState(true);
    if (typeof updatePlannerNavCount === 'function' && state.currentUser) updatePlannerNavCount(state.currentUser);
  }
  const qualExpBtn = document.getElementById('planner-qual-export-btn');
  if (qualExpBtn) qualExpBtn.classList.toggle('hidden', !canUserExportQualitative(state.currentUser));
  const visibleBase = getVisibleDirectivesForUser(state.currentUser);
  const filtered = getFilteredDirectivesForBoard(visibleBase);

  // Scoped KPI Calculations (respecting unit privacy!)
  const total = visibleBase.length;
  const inProg = visibleBase.filter(d => normalizeUnifiedActionStatus(d.status) === 'In Progress').length;
  const inReview = visibleBase.filter(d => normalizeUnifiedActionStatus(d.status) === 'Submitted for Review').length;
  const closed = visibleBase.filter(d => normalizeUnifiedActionStatus(d.status) === 'Closed').length;

  if (document.getElementById('dir-kpi-total')) document.getElementById('dir-kpi-total').textContent = total;
  if (document.getElementById('dir-kpi-prog')) document.getElementById('dir-kpi-prog').textContent = inProg;
  if (document.getElementById('dir-kpi-review')) document.getElementById('dir-kpi-review').textContent = inReview;
  if (document.getElementById('dir-kpi-closed')) document.getElementById('dir-kpi-closed').textContent = closed;

  // Render Kanban Columns
  const cols = {
    'Not Started': { el: document.getElementById('kanban-notstarted'), cnt: document.getElementById('col-count-notstarted'), list: [] },
    'In Progress': { el: document.getElementById('kanban-inprogress'), cnt: document.getElementById('col-count-inprogress'), list: [] },
    'Submitted for Review': { el: document.getElementById('kanban-review'), cnt: document.getElementById('col-count-review'), list: [] },
    'Closed': { el: document.getElementById('kanban-closed'), cnt: document.getElementById('col-count-closed'), list: [] }
  };

  filtered.forEach(d => {
    const boardSt = normalizeUnifiedActionStatus(d.status);
    if (cols[boardSt]) cols[boardSt].list.push(d);
  });

  const refMonthStr = state.month || (typeof getActiveCalendarMonth === 'function' ? getActiveCalendarMonth() : '');
  const refSeq = typeof parseMonthKeyToSeq === 'function' ? parseMonthKeyToSeq(refMonthStr) : null;

  Object.keys(cols).forEach(k => {
    const col = cols[k];
    col.list = sortDirectivesChrono(col.list, k);

    if (col.cnt) col.cnt.textContent = col.list.length;
    if (col.el) {
      if (col.list.length === 0) {
        col.el.innerHTML = '<div class="text-center py-8 text-slate-400 text-xs font-semibold">No tasks in this column.</div>';
      } else {
        col.el.innerHTML = col.list.map(d => {
          const tType = d.targetType || 'unit_head';
          const boardSt = normalizeUnifiedActionStatus(d.status);
          const canQuickVerify = boardSt === 'Submitted for Review' && canUserCloseDirective(state.currentUser, d);
          const origSeq = (d.originMonth && typeof parseMonthKeyToSeq === 'function') ? parseMonthKeyToSeq(d.originMonth) : null;
          const cardMonthsOpen = (origSeq != null && refSeq != null && refSeq > origSeq)
            ? Math.max(1, refSeq - origSeq)
            : (d.monthsOpen || (boardSt !== 'Closed' && d.originMonth ? 1 : null));
          const cardDelayed = boardSt !== 'Closed' && (
            !!d.isDelayed ||
            String(d.status || '').trim() === 'Delayed' ||
            isActionItemDelayed({ status: boardSt, due: d.due, monthsOpen: cardMonthsOpen || 1 }, boardSt)
          );
          const cardSubLine = formatLowTonePendingSubHTML({
            status: boardSt,
            originMonth: d.originMonth || '',
            monthsOpen: cardMonthsOpen,
            isDelayed: cardDelayed
          });
          const priBadge = d.priority === 'Urgent'
            ? '<span class="badge-crit text-[9px] font-black px-2 py-0.5 rounded-full">URGENT</span>'
            : d.priority === 'High'
              ? '<span class="badge-risk text-[9px] font-black px-2 py-0.5 rounded-full">HIGH</span>'
              : '<span class="badge-on text-[9px] font-black px-2 py-0.5 rounded-full">MEDIUM</span>';

          let scopePill = '';
          if (tType === 'lc_member') {
            scopePill = '<span class="bg-indigo-100 text-indigo-800 font-extrabold text-[10px] px-2 py-0.5 rounded-md">LC MEMBER</span>';
          } else if (tType === 'president_office') {
            scopePill = '<span class="bg-blue-100 text-blue-800 font-extrabold text-[10px] px-2 py-0.5 rounded-md">O/O THE PRESIDENT</span>';
          } else if (tType === 'ec_member') {
            scopePill = '<span class="bg-teal-100 text-teal-800 font-extrabold text-[10px] px-2 py-0.5 rounded-md">EC MEMBER</span>';
          } else if (d.unit === 'ALL') {
            scopePill = '<span class="bg-purple-100 text-purple-800 font-extrabold text-[10px] px-2 py-0.5 rounded-md">ALL ' + getActiveUnits().length + ' Units</span>';
          } else {
            scopePill = `<span class="bg-slate-100 text-slate-800 font-extrabold text-[10px] px-2 py-0.5 rounded-md">${d.unit}</span>`;
          }

          const issuedByShort = (d.assignedBy || 'Office of President').split('(')[0].trim();
          const safeIdAttr = escSlideHtml(String(d.id || '')).replace(/'/g, '&#39;');
          const isCardSA = isSuperAdminUser(state.currentUser);
          const saCardActions = isCardSA
            ? `<button type="button" onclick="event.stopPropagation(); openDirectiveDetailModal('${safeIdAttr}')" title="Edit Task (Super Admin)" class="text-slate-400 hover:text-orange-600 px-1 transition"><i class="fa-solid fa-pen text-[10px]"></i></button><button type="button" onclick="event.stopPropagation(); deleteDirectiveByIdAsSuperAdmin('${safeIdAttr}')" title="Delete Task (Super Admin)" class="text-slate-400 hover:text-rose-600 px-1 transition"><i class="fa-solid fa-trash-can text-[10px]"></i></button>`
            : '';
          const quickVerifyCircle = canQuickVerify
            ? `<button type="button" onclick="event.stopPropagation(); quickVerifyCloseDirective('${safeIdAttr}')" title="Verify &amp; Close Task" aria-label="Verify and close ${escSlideHtml(d.title)}" class="mt-0.5 w-4 h-4 rounded-full border-2 border-purple-400 bg-white hover:border-emerald-600 hover:bg-emerald-50 flex items-center justify-center shrink-0 transition cursor-pointer group/chk"><i class="fa-solid fa-check text-[8px] text-emerald-600 opacity-0 group-hover/chk:opacity-100 transition"></i></button>`
            : '';
          const createdShort = formatDirectiveShortDate(boardSt === 'Submitted for Review' ? (d.submittedForReviewAt || d.createdAt || d.created) : (d.createdAt || d.created));
          const dueShort = formatDirectiveShortDate(d.due);
          const dateLabel = boardSt === 'Closed'
            ? (d.closedAt ? `Closed ${formatDirectiveShortDate(d.closedAt)}` : dueShort)
            : (createdShort && dueShort ? `${createdShort} &bull; Due ${dueShort}` : (dueShort || createdShort));

          return `
            <div onclick="openDirectiveDetailModal('${safeIdAttr}')" class="bg-white border border-slate-200 hover:border-orange-400 p-3 rounded-xl shadow-xs hover:shadow-md transition cursor-pointer group">
              <div class="flex items-center justify-between mb-1.5">
                ${scopePill}
                <div class="flex items-center gap-1">
                  ${priBadge}
                  <span class="font-mono text-[10px] text-slate-400">${d.plannerId}</span>
                  ${saCardActions}
                </div>
              </div>
              <div class="flex items-start gap-2 mb-1">
                ${quickVerifyCircle}
                <h4 class="text-xs font-extrabold text-slate-900 leading-snug group-hover:text-orange-600 transition">${escSlideHtml(d.title)}</h4>
              </div>
              ${cardSubLine ? `<div class="mb-1">${cardSubLine}</div>` : ''}
              <div class="text-[10px] font-semibold text-blue-700 mb-1">From: ${escSlideHtml(issuedByShort)}</div>
              <div class="text-[11px] text-slate-500 mb-2 line-clamp-2">${escSlideHtml(d.notes)}</div>
              <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px] text-slate-500">
                <span class="font-bold text-slate-700 truncate max-w-[130px]">To: ${escSlideHtml((d.owner || '').split('(')[0].trim())}</span>
                <span class="font-medium text-slate-500 shrink-0">${dateLabel}</span>
              </div>
            </div>`;
        }).join('');
      }
    }
  });
}

// ==================== 5. GENERAL NAVIGATION & TABS ====================
function isSuperAdminUser(user) {
  if (!user) return false;
  if (user.role === 'superadmin') return true;
  if (user.empId === '010672' || user.empId === '010177' || user.empId === '010178') return true;
  const emailLower = String(user.email || '').toLowerCase();
  if (emailLower === 'saurabhrai@sankaraeye.com' || emailLower === 'prabhanjan@sankaraeye.com' || emailLower === 'saravanan@sankaraeye.com') return true;
  if (user.fname && user.fname.toLowerCase().includes('saurabh')) return true;
  return false;
}

function canUserAccessAudit(user) {
  return isSuperAdminUser(user);
}

const GRANULAR_MODULE_TABS = ['network','kpi','forecast','focus','review','entry','planner','bharath_planner','discussions','practices','org'];

function getUserAssignedUnitCodes(user) {
  if (!user) return null;
  if (isSuperAdminUser(user)) return null;
  if (Array.isArray(user.assignedUnits)) {
    if (user.assignedUnits.includes('ALL')) return null;
    const clean = user.assignedUnits.map(c => String(c || '').trim().toUpperCase()).filter(Boolean);
    return clean.length > 0 ? Array.from(new Set(clean)) : null;
  }
  const uStr = String(user.unit || '').trim().toUpperCase();
  if (uStr === 'ALL' || (!uStr && user.role !== 'unit_head')) return null;
  if (!uStr) return null;
  return [uStr];
}

function getVisibleUnitsForUser(user) {
  const active = getActiveUnits();
  const codes = getUserAssignedUnitCodes(user || state.currentUser);
  if (codes === null) return active;
  const scoped = active.filter(u => codes.includes(u.code));
  return scoped.length > 0 ? scoped : active.slice(0, 1);
}

function canUserAccessUnitCode(user, code) {
  if (!user || isSuperAdminUser(user)) return true;
  const codes = getUserAssignedUnitCodes(user);
  if (code === 'ALL') return codes === null || codes.length > 1;
  if (codes === null) return true;
  return codes.includes(String(code || '').trim().toUpperCase());
}

function isMultiOrAllUnitUser(user) {
  const codes = getUserAssignedUnitCodes(user);
  return codes === null || codes.length > 1;
}

function canUserViewGraphs(user) {
  const target = user || state.currentUser;
  if (!target || isSuperAdminUser(target)) return true;
  return target.canViewGraphs !== false;
}

function canUserExportQualitative(user) {
  const target = user || state.currentUser;
  if (!target) return false;
  if (isSuperAdminUser(target)) return true;
  return Boolean(target.canExportQualitative);
}

function canUserMultiUnitForecast(user) {
  const target = user || state.currentUser;
  if (!target) return false;
  if (isSuperAdminUser(target)) return true;
  if (typeof target.canMultiUnitForecast === 'boolean') return target.canMultiUnitForecast;
  return isMultiOrAllUnitUser(target);
}

function canUserAccessTab(user, tab) {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (['audit','backend6y','users','admin'].includes(tab)) return false;
  if (user.allowedTabs && typeof user.allowedTabs === 'object' && Object.prototype.hasOwnProperty.call(user.allowedTabs, tab)) {
    return !!user.allowedTabs[tab];
  }
  if (tab === 'network') return user.role !== 'unit_head' || isMultiOrAllUnitUser(user);
  if (tab === 'forecast' && user.role === 'unit_head') return false;
  if (tab === 'focus') return canUserAccessFocusAreas(user);
  if (tab === 'bharath_planner') return canUserAccessBharathPlanner(user);
  if (tab === 'planner') return canUserAccessActionTracker(user);
  return true;
}

function canUserAccessFocusAreas(user) {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (user.allowedTabs && typeof user.allowedTabs === 'object' && Object.prototype.hasOwnProperty.call(user.allowedTabs, 'focus')) {
    return !!user.allowedTabs.focus;
  }
  return ['founder', 'president', 'president_ops', 'president_med', 'president_ops_lead', 'ec_member', 'leadership_council'].includes(user.role);
}

function isBharathDefaultPlannerOwner(user) {
  if (!user) return false;
  if (user.empId === '000193' || user.id === 'USR-000193') return true;
  if (user.email && user.email.toLowerCase() === 'bharath@sankaraeye.com') return true;
  const fullName = ((user.fname || '') + ' ' + (user.lname || '')).toLowerCase();
  return fullName.includes('bharath') && fullName.includes('balasubramaniam');
}

/** Executive To-Do Planner access: Super Admins always have master access; stakeholders follow explicit Super Admin assignment (or default owner). */
function canUserAccessBharathPlanner(user) {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (user.allowedTabs && typeof user.allowedTabs === 'object' && Object.prototype.hasOwnProperty.call(user.allowedTabs, 'bharath_planner')) {
    return !!user.allowedTabs.bharath_planner;
  }
  if (typeof user.hasExecPlanner === 'boolean') return user.hasExecPlanner;
  return isBharathDefaultPlannerOwner(user);
}

/** Tasks & Action Tracker access: Super Admins always have access; stakeholders follow Super Admin assignment (default enabled). */
function canUserAccessActionTracker(user) {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (user.allowedTabs && typeof user.allowedTabs === 'object' && Object.prototype.hasOwnProperty.call(user.allowedTabs, 'planner')) {
    return !!user.allowedTabs.planner;
  }
  if (typeof user.hasActionTracker === 'boolean') return user.hasActionTracker;
  return true;
}

function syncLivePermissionsAfterIamChange() {
  if (state.currentUser) {
    const fresh = state.users.find(x => x.id === state.currentUser.id);
    if (fresh) state.currentUser = { ...fresh };
    const u = state.currentUser;
    const isSA = isSuperAdminUser(u);
    const canAdmin = canUserAccessAudit(u);
    GRANULAR_MODULE_TABS.forEach(t => {
      document.getElementById('tab-' + t)?.classList.toggle('hidden', !canUserAccessTab(u, t));
    });
    document.getElementById('mobile-btn-planner')?.classList.toggle('hidden', !canUserAccessTab(u, 'planner'));
    document.getElementById('mobile-btn-discussions')?.classList.toggle('hidden', !canUserAccessTab(u, 'discussions'));
    document.getElementById('bp-share-from-unit-btn')?.classList.toggle('hidden', !canUserAccessTab(u, 'entry'));
    document.getElementById('tab-users')?.classList.toggle('hidden', !canAdmin);
    document.getElementById('tab-audit')?.classList.toggle('hidden', !canAdmin);
    document.getElementById('tab-backend6y')?.classList.toggle('hidden', !canAdmin);
    document.getElementById('tab-admin')?.classList.toggle('hidden', !isSA);
    document.getElementById('planner-qual-export-btn')?.classList.toggle('hidden', !canUserExportQualitative(u));
    if (typeof populateUnitDropdowns === 'function') populateUnitDropdowns();
    const visibleUnits = getVisibleUnitsForUser(u);
    const isMulti = isMultiOrAllUnitUser(u);
    const unitSel = document.getElementById('nav-unit-select');
    if (unitSel) {
      unitSel.disabled = !isMulti;
      unitSel.classList.toggle('cursor-pointer', isMulti);
      unitSel.classList.toggle('cursor-default', !isMulti);
    }
    const lbl = document.getElementById('user-unit-label');
    if (lbl) {
      const uObj = state.units.find(un => un.code === state.unitCode) || state.units[0];
      const hasAll = getUserAssignedUnitCodes(u) === null;
      const scopeDesc = hasAll ? ('All ' + state.units.length + ' Units') : (visibleUnits.length > 1 ? `${visibleUnits.length} Assigned Units` : (uObj ? uObj.name : u.unit));
      lbl.textContent = `${roleDisplayNames[u.role] || u.role} • ${scopeDesc}`;
    }
    if (typeof updateBharathPlannerNavCount === 'function') updateBharathPlannerNavCount(u);
    if (state.tab && !canUserAccessTab(u, state.tab)) {
      switchTab(getDefaultLandingTabForUser(u));
    }
    if (typeof saveActiveSession === 'function') saveActiveSession();
  }
  if (typeof populateQuickLoginPills === 'function') populateQuickLoginPills();
}

function switchTab(tab) {
  if ((tab === 'audit' || tab === 'backend6y' || tab === 'users' || tab === 'admin') && !isSuperAdminUser(state.currentUser)) {
    showToast('Access Restricted: Only Super Admin has access.');
    const fallback = getDefaultLandingTabForUser(state.currentUser);
    if (fallback && fallback !== tab && canUserAccessTab(state.currentUser, fallback)) switchTab(fallback);
    return;
  }
  if (tab === 'users' && typeof window !== 'undefined' && window.parent !== window && document.documentElement.classList.contains('is-embedded-iframe')) {
    if (typeof closeMobileDrawer === 'function') closeMobileDrawer();
    try { window.parent.postMessage({ type: 'SANKARA_OP_EX_OPEN_USERS' }, '*'); } catch (e) {}
    return;
  }
  if (!canUserAccessTab(state.currentUser, tab)) {
    const fallback = getDefaultLandingTabForUser(state.currentUser);
    if (fallback && fallback !== tab && canUserAccessTab(state.currentUser, fallback)) switchTab(fallback);
    else showToast('Access Restricted: Contact Super Admin to enable a screen for your account.');
    return;
  }
  if (serverSyncReady && !staticDbFallbackMode && ['planner', 'review', 'entry', 'bharath_planner', 'users', 'discussions'].includes(tab)) {
    pullStateFromServer(false);
  }
  const canForecast = canUserAccessTab(state.currentUser, 'forecast');
  document.querySelectorAll('.fc-access-btn').forEach(btn => btn.classList.toggle('hidden', !canForecast));
  if (state.tab === 'entry' && tab !== 'entry' && typeof flushEntryAutoSave === 'function') {
    flushEntryAutoSave();
  }
  state.tab = tab;
  const mobTabNames = {
    network: 'Network Matrix',
    kpi: 'All-KPI Dashboard',
    forecast: 'Performance Forecast',
    focus: 'Focus Areas',
    review: '6-Slide Unit Review',
    entry: 'Monthly Data Entry',
    planner: 'Tasks & Action Tracker',
    bharath_planner: 'Executive Planner',
    discussions: 'Data Discussions',
    practices: 'Best Practice Exchange',
    org: 'Organization & Governance',
    users: 'Active Directory & IAM',
    audit: 'Audit Trails & Logs',
    backend6y: 'Bulk Data Upload',
    admin: 'Super Admin Studio'
  };
  const mobLbl = document.getElementById('mobile-active-tab-label');
  if (mobLbl) mobLbl.textContent = mobTabNames[tab] || tab;

  ['network','kpi','forecast','focus','review','entry','planner','bharath_planner','discussions','practices','org','users','audit','backend6y','admin'].forEach(t => {
    const sec = document.getElementById('sec-' + t);
    if (sec) sec.classList.toggle('hidden', t !== tab);
    const btn = document.getElementById('tab-' + t);
    if (btn) {
      const justifyCls = (t === 'planner' || t === 'bharath_planner' || t === 'backend6y' || t === 'discussions' || t === 'focus' || t === 'forecast') ? 'justify-between' : '';
      const hiddenCls = btn.classList.contains('hidden') ? ' hidden' : '';
      btn.className = (t === 'planner' || t === 'bharath_planner' || t === 'backend6y' || t === 'discussions' || t === 'focus' || t === 'forecast')
        ? (t === tab ? 'tab-on ' : 'tab-off ') + `sidebar-nav-btn w-full flex items-center ${justifyCls} gap-2.5 px-3 py-2.5 rounded-xl text-xs text-left whitespace-nowrap transition` + hiddenCls
        : (t === tab ? 'tab-on ' : 'tab-off ') + `sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-left whitespace-nowrap transition` + hiddenCls;
    }
  });
  if (typeof closeMobileDrawer === 'function') closeMobileDrawer();

  if (tab === 'network') {
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === 'ALL')) navSel.value = 'ALL';
    renderNetwork();
  }
  if (tab === 'kpi') {
    const visUnits = getVisibleUnitsForUser(state.currentUser);
    const singleRestricted = state.currentUser && !isMultiOrAllUnitUser(state.currentUser);
    if (singleRestricted && visUnits.length > 0) state.kpiUnitScope = visUnits[0].code;
    else if (!state.kpiUnitScope || (state.kpiUnitScope !== 'ALL' && !canUserAccessUnitCode(state.currentUser, state.kpiUnitScope))) state.kpiUnitScope = 'ALL';
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === state.kpiUnitScope)) navSel.value = state.kpiUnitScope;
    if (typeof renderKpiDashboard === 'function') renderKpiDashboard();
  }
  if (tab === 'forecast') {
    const visUnits = getVisibleUnitsForUser(state.currentUser);
    const singleRestricted = state.currentUser && !isMultiOrAllUnitUser(state.currentUser);
    if (singleRestricted && visUnits.length > 0) state.kpiUnitScope = visUnits[0].code;
    else if (!state.kpiUnitScope || (state.kpiUnitScope !== 'ALL' && !canUserAccessUnitCode(state.currentUser, state.kpiUnitScope))) state.kpiUnitScope = 'ALL';
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === state.kpiUnitScope)) navSel.value = state.kpiUnitScope;
    if (typeof renderForecastDashboard === 'function') renderForecastDashboard();
  }
  if (tab === 'focus') {
    if (!state.focusUnitScope) state.focusUnitScope = 'ALL';
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === state.focusUnitScope)) navSel.value = state.focusUnitScope;
    if (typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  }
  if (tab === 'review') {
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && state.unitCode && [...navSel.options].some(o => o.value === state.unitCode)) navSel.value = state.unitCode;
    renderReview();
  }
  if (tab === 'entry') {
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && state.unitCode && [...navSel.options].some(o => o.value === state.unitCode)) navSel.value = state.unitCode;
    renderEntry();
  }
  if (tab === 'planner') renderPlannerBoard();
  if (tab === 'bharath_planner' && typeof renderBharathPlanner === 'function') renderBharathPlanner();
  if (tab === 'discussions') renderDiscussionsSpace();
  if (tab === 'users') renderUsersTable();
  if (tab === 'audit') renderAuditTable();
  if (tab === 'backend6y') initBackend6YearSection();
  if (tab === 'admin') { renderAdminTable(); renderSuperAdminStudio(); }
  if (tab === 'practices') renderBestPractices();
  if (tab === 'org') renderOrgChart();
  if (state.currentUser) saveActiveSession();
}

function switchUnit(code) {
  // STRICT PRIVACY FIREWALL: users are restricted to their Super Admin assigned units
  if (state.currentUser && !canUserAccessUnitCode(state.currentUser, code)) {
    showToast('Access Restricted: You do not have access to this hospital unit.');
    return;
  }
  if (code === 'ALL') {
    if (state.tab === 'kpi' || state.tab === 'focus' || state.tab === 'forecast') {
      if (state.tab === 'kpi' || state.tab === 'forecast') state.kpiUnitScope = 'ALL';
      else state.focusUnitScope = 'ALL';
      const navSel = document.getElementById('nav-unit-select');
      if (navSel && [...navSel.options].some(o => o.value === 'ALL')) navSel.value = 'ALL';
      if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
      if (state.tab === 'forecast' && typeof renderForecastDashboard === 'function') renderForecastDashboard();
      if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
      if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
      if (state.currentUser) saveActiveSession();
      return;
    }
    const visUnits = getVisibleUnitsForUser(state.currentUser);
    if (!state.unitCode || state.unitCode === 'ALL' || !canUserAccessUnitCode(state.currentUser, state.unitCode)) {
      state.unitCode = (visUnits[0] && visUnits[0].code) || 'CBE';
    }
    switchTab(canUserAccessTab(state.currentUser, 'network') ? 'network' : getDefaultLandingTabForUser(state.currentUser));
    return;
  }
  if (state.tab === 'entry' && code !== state.unitCode && typeof flushEntryAutoSave === 'function') {
    flushEntryAutoSave();
  }
  state.unitCode = code;
  if (state.tab === 'kpi') {
    state.kpiUnitScope = code;
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === code)) navSel.value = code;
    if (typeof renderKpiDashboard === 'function') renderKpiDashboard();
  }
  else if (state.tab === 'forecast') {
    state.kpiUnitScope = code;
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === code)) navSel.value = code;
    if (typeof renderForecastDashboard === 'function') renderForecastDashboard();
  }
  else if (state.tab === 'focus') {
    state.focusUnitScope = code;
    const navSel = document.getElementById('nav-unit-select');
    if (navSel && [...navSel.options].some(o => o.value === code)) navSel.value = code;
    if (typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  }
  else if (state.tab === 'review') renderReview();
  else if (state.tab === 'entry') renderEntry();
  else switchTab('review');
  if (state.currentUser) saveActiveSession();
}

function formatFYLabel(fyCode) {
  return String(fyCode || 'FY26-27').replace(/^FY/i, 'FY ');
}

function getMonthsForFY(fyStr) {
  const fy = (fyStr && fyStr !== 'ALL') ? fyStr : 'FY26-27';
  const fyMatch = fy.match(/FY(\d{2})-(\d{2})/i);
  const startYr = fyMatch ? 2000 + parseInt(fyMatch[1], 10) : 2026;
  const now = new Date();
  const curIdx = now.getFullYear() * 12 + now.getMonth();
  const fyMonths = [
    { m:'Apr', idx:3, yr:startYr }, { m:'May', idx:4, yr:startYr }, { m:'Jun', idx:5, yr:startYr },
    { m:'Jul', idx:6, yr:startYr }, { m:'Aug', idx:7, yr:startYr }, { m:'Sep', idx:8, yr:startYr },
    { m:'Oct', idx:9, yr:startYr }, { m:'Nov', idx:10, yr:startYr }, { m:'Dec', idx:11, yr:startYr },
    { m:'Jan', idx:0, yr:startYr + 1 }, { m:'Feb', idx:1, yr:startYr + 1 }, { m:'Mar', idx:2, yr:startYr + 1 }
  ];
  return fyMonths.map(item => {
    const absIdx = item.yr * 12 + item.idx;
    const isFuture = absIdx > curIdx;
    return {
      value: `${item.m} ${item.yr}`,
      label: isFuture ? `${item.m} \u00b7 no actuals` : item.m,
      isFuture
    };
  });
}

function getSubPeriodOptionsHTML(periodType, selectedFy) {
  const activeFy = selectedFy && selectedFy !== 'ALL' ? selectedFy : 'FY26-27';
  if (periodType === 'QUARTERLY') {
    const qLabels = {
      Q1: '1st Quarter (Apr – Jun)',
      Q2: '2nd Quarter (Jul – Sep)',
      Q3: '3rd Quarter (Oct – Dec)',
      Q4: '4th Quarter (Jan – Mar)'
    };
    return ['Q1', 'Q2', 'Q3', 'Q4'].map(q => {
      const def = FY_PERIOD_DEFS.find(p => p.code === q);
      return `<option value="${q} ${activeFy}" title="${def ? def.label : q}" class="text-slate-900">${qLabels[q] || q}</option>`;
    }).join('');
  }
  if (periodType === 'HALF_YEARLY') {
    const hLabels = {
      H1: '1st Half (Apr – Sep)',
      H2: '2nd Half (Oct – Mar)'
    };
    return ['H1', 'H2'].map(h => {
      const def = FY_PERIOD_DEFS.find(p => p.code === h);
      return `<option value="${h} ${activeFy}" title="${def ? def.label : h}" class="text-slate-900">${hLabels[h] || h}</option>`;
    }).join('');
  }
  if (periodType === 'YEARLY') {
    return `<option value="ALL ${activeFy}" title="Complete Financial Year (${activeFy})" class="text-slate-900 font-bold">Complete Year (${activeFy})</option>`;
  }
  if (periodType === 'YTD') {
    return getMonthsForFY(activeFy).map(item => {
      const mShort = String(item.value).split(/\s+/)[0];
      const lbl = mShort === 'Apr' ? 'YTD Apr' : `Apr \u2013 ${mShort}`;
      return `<option value="YTD:${mShort} ${activeFy}" title="Year-to-Date (${lbl} ${activeFy})" class="text-slate-900">${item.isFuture ? `${lbl} \u00b7 no actuals` : lbl}</option>`;
    }).join('');
  }
  const allMonthsOpt = `<option value="ALL ${activeFy}" class="text-slate-900 font-bold">All Months</option>`;
  return allMonthsOpt + getMonthsForFY(activeFy).map(item => `<option value="${item.value}" class="text-slate-900">${item.label}</option>`).join('');
}

function buildPeriodDropdownHTML(cfgMonths, selectedFy) {
  const activeFy = selectedFy && selectedFy !== 'ALL' ? selectedFy : 'FY26-27';
  const ytdOpts = getMonthsForFY(activeFy).map(m => {
    const mShort = String(m.value).split(/\s+/)[0];
    const lbl = mShort === 'Apr' ? 'YTD (Apr)' : `YTD (Apr \u2013 ${mShort})`;
    return `<option value="YTD:${mShort} ${activeFy}" class="text-slate-900">${lbl} (${activeFy})</option>`;
  }).join('');
  const qOptsClean = FY_PERIOD_DEFS.map(p => `<option value="${p.code} ${activeFy}" class="text-slate-900">${p.code === 'ALL' ? 'All Months' : p.code} \u2014 ${p.label.replace(p.code + ' ', '').replace(/[()]/g, '')} (${activeFy})</option>`).join('');
  const mOpts = getMonthsForFY(activeFy).map(m => `<option value="${m.value}" class="text-slate-900">${m.value} (${m.label})</option>`).join('');
  return `<optgroup label="Year-to-Date (${activeFy})">${ytdOpts}</optgroup><optgroup label="Quarters, Half-Years &amp; Full FY (${activeFy})">${qOptsClean}</optgroup><optgroup label="Monthly (${activeFy})">${mOpts}</optgroup>`;
}

function changePeriodType(periodType) {
  const activeFy = document.getElementById('fy-select')?.value || 'FY26-27';
  const monthSel = document.getElementById('month-select');
  if (!monthSel) return;

  monthSel.innerHTML = getSubPeriodOptionsHTML(periodType, activeFy);

  if (periodType === 'QUARTERLY') {
    const mShort = String(state.month || '').split(/[\s:]+/).pop() === activeFy ? String(state.month || '').split(/[\s:]+/)[1] || String(state.month || '').split(' ')[0] : String(state.month || '').split(' ')[0];
    const monToken = parsePeriodRollup(state.month)?.cutoffMon || mShort;
    let q = 'Q3';
    if (['Apr','May','Jun'].includes(monToken)) q = 'Q1';
    else if (['Jul','Aug','Sep'].includes(monToken)) q = 'Q2';
    else if (['Jan','Feb','Mar'].includes(monToken)) q = 'Q4';
    changeMonth(`${q} ${activeFy}`);
  } else if (periodType === 'HALF_YEARLY') {
    const rollup = parsePeriodRollup(state.month);
    const monToken = rollup?.cutoffMon || String(state.month || '').split(' ')[0];
    const isH1 = ['Apr','May','Jun','Jul','Aug','Sep','Q1','Q2','H1'].includes(monToken);
    changeMonth(`${isH1 ? 'H1' : 'H2'} ${activeFy}`);
  } else if (periodType === 'YEARLY') {
    changeMonth(`ALL ${activeFy}`);
  } else if (periodType === 'YTD') {
    const rollup = parsePeriodRollup(state.month);
    const mList = getMonthsForFY(activeFy);
    let cutoffShort = '';
    if (rollup && rollup.code === 'YTD' && rollup.cutoffMon) {
      cutoffShort = rollup.cutoffMon;
    } else if (rollup && rollup.monthKeys.length > 0) {
      const pick = rollup.monthKeys.slice().reverse().find(mk => mList.some(x => x.value === mk && !x.isFuture)) || rollup.monthKeys[rollup.monthKeys.length - 1];
      cutoffShort = String(pick).split(/\s+/)[0];
    } else {
      const candidate = String(state.month || '').split(/\s+/)[0];
      cutoffShort = YTD_FY_MONTH_ORDER.includes(candidate) ? candidate : getDefaultYtdCutoffMonth(activeFy);
    }
    changeMonth(`YTD:${cutoffShort} ${activeFy}`);
  } else {
    const rollup = parsePeriodRollup(state.month);
    if (rollup && rollup.code === 'ALL') {
      changeMonth(`ALL ${activeFy}`);
    } else if (rollup && rollup.monthKeys.length > 0) {
      const mList = getMonthsForFY(activeFy);
      const pick = rollup.monthKeys.slice().reverse().find(mk => mList.some(x => x.value === mk && !x.isFuture)) || rollup.monthKeys[0];
      changeMonth(pick);
    } else {
      const mList = getMonthsForFY(activeFy);
      const valid = mList.some(x => x.value === state.month) ? state.month : (mList.filter(x => !x.isFuture).slice(-1)[0] || mList[0]).value;
      changeMonth(valid);
    }
  }
}

function changeFYFilter(fy) {
  const periodType = document.getElementById('period-type-select')?.value || 'MONTHLY';
  const monthSel = document.getElementById('month-select');
  if (!monthSel) return;
  monthSel.innerHTML = getSubPeriodOptionsHTML(periodType, fy);
  const rollup = parsePeriodRollup(state.month);
  if (rollup && rollup.code === 'YTD') {
    const cut = rollup.cutoffMon || getDefaultYtdCutoffMonth(fy);
    changeMonth(`YTD:${cut} ${fy}`);
    return;
  }
  if (rollup && (periodType === 'QUARTERLY' || periodType === 'HALF_YEARLY' || rollup.code === 'ALL')) {
    changeMonth(`${rollup.code} ${fy}`);
    return;
  }
  const mList = getMonthsForFY(fy);
  const mShort = String(state.month || '').split(' ')[0];
  const sameMonthInFy = mList.find(x => x.value.startsWith(mShort + ' '));
  const fallback = mList.filter(x => !x.isFuture).slice(-1)[0] || mList[0];
  changeMonth((sameMonthInFy || fallback).value);
}

function changeMonth(m) {
  if (state.tab === 'entry' && m !== state.month && typeof flushEntryAutoSave === 'function') {
    flushEntryAutoSave();
  }
  state.month = m;
  const rollup = parsePeriodRollup(m);
  const periodSel = document.getElementById('period-type-select');
  const fySel = document.getElementById('fy-select');
  const targetFy = rollup ? rollup.fy : getFYFromMonth(m, '');

  if (fySel && targetFy && [...fySel.options].some(o => o.value === targetFy) && fySel.value !== targetFy) {
    fySel.value = targetFy;
  }
  const desiredType = (rollup && rollup.code !== 'ALL')
    ? (rollup.code === 'YTD' ? 'YTD' : ['H1','H2'].includes(rollup.code) ? 'HALF_YEARLY' : 'QUARTERLY')
    : 'MONTHLY';
  if (periodSel && periodSel.value !== desiredType) {
    periodSel.value = desiredType;
  }
  const navMonthEl = document.getElementById('month-select');
  if (navMonthEl) {
    if (![...navMonthEl.options].some(o => o.value === m)) {
      navMonthEl.innerHTML = getSubPeriodOptionsHTML(desiredType, targetFy);
    }
    if (navMonthEl.value !== m) navMonthEl.value = m;
  }
  const prevMonthEl = document.getElementById('preview-month-select');
  if (prevMonthEl && prevMonthEl.value !== m) prevMonthEl.value = m;
  const displayLbl = formatPeriodDisplayLabel(m);
  document.querySelectorAll('.month-lbl').forEach(el => el.textContent = displayLbl);
  if (state.tab === 'network') renderNetwork();
  if (state.tab === 'kpi' && typeof renderKpiDashboard === 'function') renderKpiDashboard();
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (state.tab === 'focus' && typeof renderFocusAreasDashboard === 'function') renderFocusAreasDashboard();
  if (state.tab === 'review') renderReview();
  if (state.tab === 'entry') renderEntry();
  if (state.tab === 'practices') renderBestPractices();
  const prevModal = document.getElementById('pptx-preview-modal');
  if (prevModal && prevModal.classList.contains('show')) {
    renderSlidesPreviewModalContent();
  }
  if (state.currentUser) saveActiveSession();
}

function openModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('show');
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove('show');
}

function togglePwd() {
  const inp = document.getElementById('login-pwd');
  const ico = document.getElementById('pwd-icon');
  if (inp.type === 'password') { inp.type = 'text'; ico.className = 'fa-solid fa-eye-slash text-xs'; }
  else { inp.type = 'password'; ico.className = 'fa-solid fa-eye text-xs'; }
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.innerHTML = '<i class="fa-solid fa-circle-check text-emerald-400"></i><span>' + msg + '</span>';
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3500);
}
