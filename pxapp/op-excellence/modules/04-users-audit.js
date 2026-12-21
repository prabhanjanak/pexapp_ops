// ==================== 6. USER MANAGEMENT MODULE (IAM) ====================
function populateUnitModalSelect(selectedUnits) {
  const wrap = document.getElementById('um-unit-checkboxes');
  const allCb = document.getElementById('um-unit-all');
  const selList = Array.isArray(selectedUnits) ? selectedUnits.map(x => String(x || '').toUpperCase()) : ['ALL'];
  const isAll = selList.includes('ALL');
  if (allCb) allCb.checked = isAll;
  if (!wrap) return;
  wrap.innerHTML = (state.units || []).map(u => {
    const chk = isAll || selList.includes(u.code.toUpperCase());
    return `
      <label class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white border ${chk && !isAll ? 'border-teal-400 bg-teal-50/40' : 'border-slate-200'} cursor-pointer text-[11px] font-bold text-slate-800 hover:border-teal-300">
        <input type="checkbox" value="${escSlideHtml(u.code)}" data-um-unit="${escSlideHtml(u.code)}" ${chk ? 'checked' : ''} onchange="onUmSpecificUnitChange()" class="w-3.5 h-3.5 text-teal-600 rounded shrink-0">
        <span class="truncate" title="${escSlideHtml(u.name)}">${escSlideHtml(u.code)} &bull; ${escSlideHtml(u.city || u.name)}</span>
      </label>`;
  }).join('');
}

function toggleUmAllUnits(checked) {
  const wrap = document.getElementById('um-unit-checkboxes');
  if (!wrap) return;
  wrap.querySelectorAll('input[data-um-unit]').forEach(cb => {
    cb.checked = !!checked;
  });
}

function onUmSpecificUnitChange() {
  const wrap = document.getElementById('um-unit-checkboxes');
  const allCb = document.getElementById('um-unit-all');
  if (!wrap || !allCb) return;
  const boxes = [...wrap.querySelectorAll('input[data-um-unit]')];
  const allChecked = boxes.length > 0 && boxes.every(b => b.checked);
  allCb.checked = allChecked;
}

function getSelectedUmUnits() {
  const allCb = document.getElementById('um-unit-all');
  if (allCb && allCb.checked) return ['ALL'];
  const wrap = document.getElementById('um-unit-checkboxes');
  if (!wrap) return ['ALL'];
  const chosen = [...wrap.querySelectorAll('input[data-um-unit]')].filter(b => b.checked).map(b => b.value.toUpperCase());
  return chosen;
}

function toggleAllUmModuleCheckboxes(checked) {
  GRANULAR_MODULE_TABS.forEach(t => {
    const el = document.getElementById('um-mod-' + t);
    if (el && !el.disabled) el.checked = !!checked;
  });
}

function handleUserModalRoleChange() {
  const role = document.getElementById('um-role').value;
  const isSA = (role === 'superadmin');
  const isNew = !document.getElementById('um-id').value;
  if (isSA) {
    const allCb = document.getElementById('um-unit-all');
    if (allCb) { allCb.checked = true; toggleUmAllUnits(true); }
  } else if (isNew) {
    const isNetworkDefault = ['founder','president','president_ops','president_med','ec_member','leadership_council','mhq_ops','auditor'].includes(role);
    const allCb = document.getElementById('um-unit-all');
    if (allCb) {
      allCb.checked = isNetworkDefault;
      if (isNetworkDefault) toggleUmAllUnits(true);
    }
  }
  GRANULAR_MODULE_TABS.forEach(t => {
    const el = document.getElementById('um-mod-' + t);
    if (el) {
      if (isSA) el.checked = true;
      el.disabled = isSA;
    }
  });
  const vgEl = document.getElementById('um-view-graphs');
  if (vgEl) {
    if (isSA) vgEl.checked = true;
    vgEl.disabled = isSA;
  }
  const eqEl = document.getElementById('um-export-qual');
  if (eqEl) {
    if (isSA) eqEl.checked = true;
    eqEl.disabled = isSA;
  }
  const mfEl = document.getElementById('um-multi-fc');
  if (mfEl) {
    if (isSA) mfEl.checked = true;
    mfEl.disabled = isSA;
  }
}

function openCreateUserModal() {
  if (!canUserAccessAudit(state.currentUser)) { showToast('Access Restricted: IAM is limited to Super Admin.'); return; }
  document.getElementById('um-title').textContent = 'Create New User (Custom Scoped Access)';
  document.getElementById('um-save-btn-text').textContent = 'Create User Profile';
  document.getElementById('um-id').value = '';
  document.getElementById('um-fname').value = '';
  document.getElementById('um-lname').value = '';
  document.getElementById('um-email').value = '';
  document.getElementById('um-empid').value = 'SEF-' + Math.floor(100 + Math.random() * 900);
  document.getElementById('um-role').value = 'custom';
  document.getElementById('um-dept').value = 'Hospital Operations';
  document.getElementById('um-status').value = 'Active';
  document.getElementById('um-sso-provider').value = 'Microsoft Entra ID';
  document.getElementById('um-pwd').value = 'Welcome@123';
  document.getElementById('um-2fa').checked = true;
  populateUnitModalSelect([]);
  // Newly created users get ONLY the modules Super Admin explicitly selects, and stay excluded from Org Chart by default
  toggleAllUmModuleCheckboxes(false);
  const vgEl = document.getElementById('um-view-graphs');
  if (vgEl) { vgEl.checked = true; vgEl.disabled = false; }
  const eqEl = document.getElementById('um-export-qual');
  if (eqEl) { eqEl.checked = false; eqEl.disabled = false; }
  const mfEl = document.getElementById('um-multi-fc');
  if (mfEl) { mfEl.checked = false; mfEl.disabled = false; }
  const incOrgEl = document.getElementById('um-include-org');
  if (incOrgEl) incOrgEl.checked = false;
  document.getElementById('um-err').classList.add('hidden');
  handleUserModalRoleChange();
  openModal('user-modal');
}

function openEditUserModal(userId) {
  if (!canUserAccessAudit(state.currentUser)) { showToast('Access Restricted: IAM is limited to Super Admin.'); return; }
  const u = state.users.find(x => x.id === userId);
  if (!u) return;

  document.getElementById('um-title').textContent = `Edit User Profile: ${u.fname} ${u.lname}`;
  document.getElementById('um-save-btn-text').textContent = 'Save Changes & Log Audit';
  document.getElementById('um-id').value = u.id;
  document.getElementById('um-fname').value = u.fname;
  document.getElementById('um-lname').value = u.lname;
  document.getElementById('um-email').value = u.email;
  document.getElementById('um-empid').value = u.empId;
  document.getElementById('um-role').value = (u.role === 'president_ops_lead') ? 'president' : u.role;
  const codes = getUserAssignedUnitCodes(u);
  populateUnitModalSelect(codes === null ? ['ALL'] : codes);
  document.getElementById('um-dept').value = u.dept;
  document.getElementById('um-status').value = u.status;
  document.getElementById('um-sso-provider').value = u.sso;
  document.getElementById('um-pwd').value = u.pwd || 'Welcome@123';
  document.getElementById('um-2fa').checked = !!u.has2FA;
  const isSA = isSuperAdminUser(u);
  GRANULAR_MODULE_TABS.forEach(t => {
    const el = document.getElementById('um-mod-' + t);
    if (el) {
      el.checked = canUserAccessTab(u, t);
      el.disabled = isSA;
    }
  });
  const vgEl = document.getElementById('um-view-graphs');
  if (vgEl) {
    vgEl.checked = canUserViewGraphs(u);
    vgEl.disabled = isSA;
  }
  const eqEl = document.getElementById('um-export-qual');
  if (eqEl) {
    eqEl.checked = canUserExportQualitative(u);
    eqEl.disabled = isSA;
  }
  const mfEl = document.getElementById('um-multi-fc');
  if (mfEl) {
    mfEl.checked = canUserMultiUnitForecast(u);
    mfEl.disabled = isSA;
  }
  const incOrgEl = document.getElementById('um-include-org');
  if (incOrgEl) incOrgEl.checked = !u.excludeFromOrgChart;
  document.getElementById('um-err').classList.add('hidden');
  openModal('user-modal');
}

function saveUserFromModal() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const uid = document.getElementById('um-id').value;
  const fname = document.getElementById('um-fname').value.trim();
  const lname = document.getElementById('um-lname').value.trim();
  const email = document.getElementById('um-email').value.trim().toLowerCase();
  const empId = document.getElementById('um-empid').value.trim().toUpperCase();
  const role = document.getElementById('um-role').value;
  const selectedUnits = getSelectedUmUnits();
  const dept = document.getElementById('um-dept').value.trim() || 'General Operations';
  const status = document.getElementById('um-status').value;
  const sso = document.getElementById('um-sso-provider').value;
  const pwd = document.getElementById('um-pwd').value || 'Welcome@123';
  const has2FA = document.getElementById('um-2fa').checked;
  const canViewGraphs = role === 'superadmin' ? true : (document.getElementById('um-view-graphs')?.checked !== false);
  const canExportQualitative = role === 'superadmin' ? true : !!(document.getElementById('um-export-qual')?.checked);
  const canMultiUnitForecast = role === 'superadmin' ? true : !!(document.getElementById('um-multi-fc')?.checked);
  const excludeFromOrgChart = !(document.getElementById('um-include-org')?.checked);
  const allowedTabs = {};
  GRANULAR_MODULE_TABS.forEach(t => {
    const el = document.getElementById('um-mod-' + t);
    allowedTabs[t] = role === 'superadmin' ? true : !!(el && el.checked);
  });
  const hasExecPlanner = !!allowedTabs.bharath_planner;
  const hasActionTracker = !!allowedTabs.planner;
  const err = document.getElementById('um-err');

  if (!fname || !lname || !email || !empId) {
    err.textContent = 'Please complete all required fields (First Name, Last Name, Email, Employee ID).';
    err.classList.remove('hidden');
    return;
  }

  if (selectedUnits.length === 0) {
    err.textContent = 'Please assign All Units or select at least one Hospital Unit.';
    err.classList.remove('hidden');
    return;
  }

  if (role !== 'superadmin' && !GRANULAR_MODULE_TABS.some(t => allowedTabs[t])) {
    err.textContent = 'Please grant access to at least one Module / Screen for this user.';
    err.classList.remove('hidden');
    return;
  }

  const assignedUnits = selectedUnits.includes('ALL') ? ['ALL'] : selectedUnits;
  const unit = assignedUnits.includes('ALL') ? 'ALL' : (assignedUnits.length === 1 ? assignedUnits[0] : 'MULTI');

  const duplicate = state.users.find(u => u.email.toLowerCase() === email && u.id !== uid);
  if (duplicate) {
    err.textContent = 'Email address "' + email + '" is already assigned to ' + duplicate.fname + ' ' + duplicate.lname + '.';
    err.classList.remove('hidden');
    return;
  }

  const enabledModNames = GRANULAR_MODULE_TABS.filter(t => allowedTabs[t]).join(', ');
  const unitScopeTxt = assignedUnits.join(', ');

  if (uid) {
    const idx = state.users.findIndex(u => u.id === uid);
    if (idx === -1) return;
    const old = state.users[idx];

    let diffList = [];
    if (old.fname !== fname || old.lname !== lname) diffList.push(`Name: "${old.fname} ${old.lname}" -> "${fname} ${lname}"`);
    if (old.email !== email) diffList.push(`Email: "${old.email}" -> "${email}"`);
    if (old.role !== role) diffList.push(`Role: "${old.role}" -> "${role}"`);
    if (JSON.stringify(getUserAssignedUnitCodes(old) || ['ALL']) !== JSON.stringify(assignedUnits)) diffList.push(`Units: "${old.unit}" -> "${unitScopeTxt}"`);
    if (old.dept !== dept) diffList.push(`Dept: "${old.dept}" -> "${dept}"`);
    if (old.status !== status) diffList.push(`Status: "${old.status}" -> "${status}"`);
    if (canUserViewGraphs(old) !== canViewGraphs) diffList.push(`Graphs: ${canUserViewGraphs(old)} -> ${canViewGraphs}`);
    if (!!old.excludeFromOrgChart !== excludeFromOrgChart) diffList.push(`In Org Chart: ${!old.excludeFromOrgChart} -> ${!excludeFromOrgChart}`);
    diffList.push(`Modules: [${enabledModNames}]`);

    const diffStr = diffList.join('; ');
    const oldSnap = cloneAuditSnapshot(old);
    state.users[idx] = {
      ...old, fname, lname, email, empId, role, unit, assignedUnits, dept, status, sso, pwd, has2FA,
      allowedTabs, canViewGraphs, canExportQualitative, canMultiUnitForecast, excludeFromOrgChart, hasExecPlanner, hasActionTracker
    };

    logAuditEvent({
      action: 'USER_UPDATED',
      category: 'USER_MGMT',
      details: `Updated user profile, units (${unitScopeTxt}), graphs (${canViewGraphs ? 'On' : 'Off'}) & module permissions for ${fname} ${lname} (${email}).`,
      target: `${fname} ${lname} (${email})`,
      severity: status === 'Suspended' ? 'WARNING' : 'INFO',
      diff: diffStr,
      undoData: { type: 'user_snapshot', mode: 'update', userId: uid, prevUser: oldSnap }
    });

    showToast(`User profile for ${fname} ${lname} updated.`);
  } else {
    const newId = 'USR-' + Date.now().toString().slice(-6);
    const createdDate = new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
    const newUser = {
      id: newId, fname, lname, email, empId, role, unit, assignedUnits, dept, status, sso, pwd, has2FA,
      allowedTabs, canViewGraphs, canExportQualitative, canMultiUnitForecast, excludeFromOrgChart, hasExecPlanner, hasActionTracker, created: createdDate
    };
    state.users.push(newUser);

    logAuditEvent({
      action: 'USER_CREATED',
      category: 'USER_MGMT',
      details: `Created new user account for ${fname} ${lname} (${email}) [Org Chart: ${excludeFromOrgChart ? 'Excluded' : 'Included'}].`,
      target: `${fname} ${lname} (${email})`,
      severity: 'SUCCESS',
      diff: `Created User [${newId}] Role: ${role}, Units: [${unitScopeTxt}], Graphs: ${canViewGraphs}, OrgChart: ${!excludeFromOrgChart}, Modules: [${enabledModNames}]`,
      undoData: { type: 'user_snapshot', mode: 'create', userId: newId }
    });

    showToast(`New user ${fname} ${lname} created with custom access.`);
  }

  saveState();
  closeModal('user-modal');
  renderUsersTable();
  if (state.tab === 'org' && typeof renderOrgChart === 'function') renderOrgChart();
  syncLivePermissionsAfterIamChange();
}

function assignUserRoleQuick(userId, newRole) {
  if (!canUserAccessAudit(state.currentUser)) { showToast('Access Restricted: Only Super Admin can assign stakeholder roles.'); return; }
  const u = state.users.find(x => x.id === userId);
  if (!u || !newRole || u.role === newRole) return;
  if ((u.isRoot || u.id === 'USR-999') && newRole !== 'superadmin') {
    showToast('Security Safeguard: The root Super Admin role cannot be downgraded.');
    renderUsersTable();
    return;
  }
  const prevRole = u.role;
  const prevUnit = u.unit;
  const oldSnap = cloneAuditSnapshot(u);
  u.role = newRole;
  if (newRole === 'unit_head' && (u.unit === 'ALL' || !u.unit) && state.units.length > 0) {
    u.unit = state.units[0].code;
    u.assignedUnits = [u.unit];
  } else if (newRole !== 'unit_head' && newRole !== 'custom') {
    u.unit = 'ALL';
    u.assignedUnits = ['ALL'];
  }
  logAuditEvent({
    action: 'USER_ROLE_ASSIGNED',
    category: 'USER_MGMT',
    details: `Super Admin assigned stakeholder role "${roleDisplayNames[newRole] || newRole}" to ${u.fname} ${u.lname} (${u.email}).`,
    target: `${u.fname} ${u.lname} (${u.email})`,
    severity: 'INFO',
    diff: `Role: "${prevRole}" -> "${newRole}"${prevUnit !== u.unit ? ` | Unit: "${prevUnit}" -> "${u.unit}"` : ''}`,
    undoData: { type: 'user_snapshot', mode: 'update', userId: u.id, prevUser: oldSnap }
  });
  saveState();
  renderUsersTable();
  syncLivePermissionsAfterIamChange();
  showToast(`Assigned role "${roleDisplayNames[newRole] || newRole}" to ${u.fname} ${u.lname}.`);
}

function assignUserUnitQuick(userId, newUnit) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const u = state.users.find(x => x.id === userId);
  if (!u || !newUnit || u.unit === newUnit) return;
  const prevUnit = u.unit;
  const oldSnap = cloneAuditSnapshot(u);
  u.unit = newUnit;
  u.assignedUnits = newUnit === 'ALL' ? ['ALL'] : [newUnit];
  logAuditEvent({
    action: 'USER_UNIT_ASSIGNED',
    category: 'USER_MGMT',
    details: `Super Admin updated hospital unit scope for ${u.fname} ${u.lname} from ${prevUnit} to ${newUnit}.`,
    target: `${u.fname} ${u.lname} (${u.email})`,
    severity: 'INFO',
    diff: `Unit Scope: "${prevUnit}" -> "${newUnit}"`,
    undoData: { type: 'user_snapshot', mode: 'update', userId: u.id, prevUser: oldSnap }
  });
  saveState();
  renderUsersTable();
  syncLivePermissionsAfterIamChange();
  showToast(`Assigned unit ${newUnit} to ${u.fname} ${u.lname}.`);
}

function toggleUserPlannerAccess(userId, plannerType) {
  if (!canUserAccessAudit(state.currentUser)) { showToast('Access Restricted: Only Super Admin can assign planners.'); return; }
  const u = state.users.find(x => x.id === userId);
  if (!u) return;
  if (isSuperAdminUser(u)) {
    showToast('Super Admins automatically retain full access to all planners.');
    return;
  }
  const oldSnap = cloneAuditSnapshot(u);
  let label = '';
  let nextVal = false;
  if (plannerType === 'exec') {
    const cur = canUserAccessBharathPlanner(u);
    nextVal = !cur;
    u.hasExecPlanner = nextVal;
    if (u.allowedTabs && typeof u.allowedTabs === 'object') u.allowedTabs.bharath_planner = nextVal;
    label = 'Executive To-Do Planner';
  } else if (plannerType === 'graphs') {
    const cur = canUserViewGraphs(u);
    nextVal = !cur;
    u.canViewGraphs = nextVal;
    label = 'Visual Graphs & Charts';
  } else {
    const cur = canUserAccessActionTracker(u);
    nextVal = !cur;
    u.hasActionTracker = nextVal;
    if (u.allowedTabs && typeof u.allowedTabs === 'object') u.allowedTabs.planner = nextVal;
    label = 'Tasks & Action Tracker';
  }
  logAuditEvent({
    action: 'PLANNER_ACCESS_UPDATED',
    category: 'USER_MGMT',
    details: `Super Admin ${nextVal ? 'granted' : 'revoked'} "${label}" access for ${u.fname} ${u.lname} (${u.email}).`,
    target: `${u.fname} ${u.lname} (${u.email})`,
    severity: nextVal ? 'SUCCESS' : 'WARNING',
    diff: `${label}: ${!nextVal} -> ${nextVal}`,
    undoData: { type: 'user_snapshot', mode: 'update', userId: u.id, prevUser: oldSnap }
  });
  saveState();
  renderUsersTable();
  syncLivePermissionsAfterIamChange();
  showToast(`${label} ${nextVal ? 'enabled for' : 'disabled for'} ${u.fname} ${u.lname}.`);
}

function promptDeleteUser(userId) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const u = state.users.find(x => x.id === userId);
  if (!u) return;

  if (state.currentUser && state.currentUser.id === u.id) {
    alert('Security Safeguard: You cannot delete your own currently active account.');
    return;
  }
  if (u.isRoot || u.id === 'USR-999') {
    alert('Security Safeguard: The master root Super Admin account cannot be deleted.');
    return;
  }

  document.getElementById('del-target-id').value = u.id;
  document.getElementById('del-target-name').textContent = u.fname + ' ' + u.lname;
  document.getElementById('del-target-email').textContent = u.email;
  document.getElementById('del-target-meta').textContent = `Role: ${u.role.toUpperCase()} • Unit: ${u.unit} • ID: ${u.empId}`;
  document.getElementById('del-reason-note').value = '';
  document.getElementById('del-err').classList.add('hidden');
  openModal('delete-user-modal');
}

function executeUserDeletion() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const uid = document.getElementById('del-target-id').value;
  const reasonSelect = document.getElementById('del-reason-select').value;
  const reasonNote = document.getElementById('del-reason-note').value.trim();

  const idx = state.users.findIndex(u => u.id === uid);
  if (idx === -1) {
    closeModal('delete-user-modal');
    return;
  }

  const u = state.users[idx];
  const fullReason = reasonSelect + (reasonNote ? ' (' + reasonNote + ')' : '');
  const deletedUserSnap = cloneAuditSnapshot(u);

  state.users.splice(idx, 1);

  logAuditEvent({
    action: 'USER_DELETED',
    category: 'USER_MGMT',
    details: `Permanently deleted user account for ${u.fname} ${u.lname} (${u.email}).`,
    target: `${u.fname} ${u.lname} (${u.email})`,
    severity: 'WARNING',
    diff: `Mandatory Deletion Reason: ${fullReason} | Former Role: ${u.role} | Unit: ${u.unit}`,
    undoData: { type: 'user_restore', user: deletedUserSnap, idx }
  });

  saveState();
  closeModal('delete-user-modal');
  renderUsersTable();
  populateQuickLoginPills();
  showToast(`User ${u.fname} ${u.lname} removed from directory.`);
}

function toggleUserStatus(userId) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const u = state.users.find(x => x.id === userId);
  if (!u) return;
  if (state.currentUser && state.currentUser.id === u.id) {
    alert('Cannot alter status of current active session user.');
    return;
  }
  const prev = u.status;
  u.status = (u.status === 'Active') ? 'Suspended' : 'Active';

  logAuditEvent({
    action: 'USER_STATUS_CHANGED',
    category: 'USER_MGMT',
    details: `User account status changed from ${prev} to ${u.status}.`,
    target: `${u.fname} ${u.lname} (${u.email})`,
    severity: u.status === 'Suspended' ? 'WARNING' : 'SUCCESS',
    diff: `Status: ${prev} -> ${u.status}`,
    undoData: { type: 'user_status_restore', userId: u.id, prevStatus: prev }
  });

  saveState();
  renderUsersTable();
  showToast(`Status for ${u.fname} updated to ${u.status}.`);
}

function resetUserPassword(userId) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const u = state.users.find(x => x.id === userId);
  if (!u) return;
  const prevPwd = u.pwd;
  u.pwd = 'Welcome@123';

  logAuditEvent({
    action: 'PASSWORD_RESET',
    category: 'SECURITY',
    details: `Temporary credentials issued for ${u.fname} ${u.lname}.`,
    target: u.email,
    severity: 'WARNING',
    diff: 'Password reset to default institutional standard (Welcome@123). Next login requires reset.',
    undoData: { type: 'user_password_restore', userId: u.id, prevPwd }
  });

  saveState();
  showToast(`Password for ${u.fname} reset to Welcome@123.`);
}

function renderUsersTable() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const search = (document.getElementById('iam-search')?.value || '').toLowerCase();
  const roleFilter = document.getElementById('iam-role-filter')?.value || 'ALL';
  const statusFilter = document.getElementById('iam-status-filter')?.value || 'ALL';

  const filtered = state.users.filter(u => {
    const matchSearch = !search ||
      (u.fname + ' ' + u.lname).toLowerCase().includes(search) ||
      u.email.toLowerCase().includes(search) ||
      u.empId.toLowerCase().includes(search) ||
      u.dept.toLowerCase().includes(search);
    const matchRole = roleFilter === 'ALL' || (roleFilter === 'president' ? (u.role === 'president' || u.role === 'president_ops_lead') : u.role === roleFilter);
    const matchStatus = statusFilter === 'ALL' || (statusFilter === 'INACTIVE' ? u.status !== 'Active' : u.status === statusFilter);
    return matchSearch && matchRole && matchStatus;
  });

  const total = state.users.length;
  const active = state.users.filter(u => u.status === 'Active').length;
  const suspended = state.users.filter(u => u.status !== 'Active').length;
  if (document.getElementById('iam-total-users')) document.getElementById('iam-total-users').textContent = total;
  if (document.getElementById('iam-active-users')) document.getElementById('iam-active-users').textContent = active;
  if (document.getElementById('iam-suspended-users')) document.getElementById('iam-suspended-users').textContent = suspended;

  const tbody = document.getElementById('iam-users-tbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-slate-400 font-bold">No users matching search criteria.</td></tr>';
    return;
  }

  const iamRoleOptions = [
    ['custom', 'Custom Role'],
    ['founder', 'Founder / Co-Founder'],
    ['president_ops', 'President Ops'],
    ['president_med', 'President Med'],
    ['president', 'O/o the President'],
    ['ec_member', 'EC Member'],
    ['leadership_council', 'LC Member'],
    ['mhq_ops', 'MHQ Ops'],
    ['unit_head', 'Unit Head'],
    ['superadmin', 'Super Admin'],
    ['auditor', 'Auditor']
  ];

  tbody.innerHTML = filtered.map(u => {
    const isSelf = state.currentUser && state.currentUser.id === u.id;
    const isRootAdmin = !!(u.isRoot || u.id === 'USR-999');
    const isSA = isSuperAdminUser(u);
    const hasExec = canUserAccessBharathPlanner(u);
    const hasTracker = canUserAccessActionTracker(u);
    const hasGraphs = canUserViewGraphs(u);
    const assignedCodes = getUserAssignedUnitCodes(u);
    const modCount = GRANULAR_MODULE_TABS.filter(t => canUserAccessTab(u, t)).length;
    const statusPill = u.status === 'Active'
      ? '<span class="badge-on text-[10px] font-extrabold px-2 py-0.5 rounded-full">Active</span>'
      : u.status === 'Suspended'
        ? '<span class="badge-risk text-[10px] font-extrabold px-2 py-0.5 rounded-full">Suspended</span>'
        : '<span class="bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold px-2 py-0.5 rounded-full">Deactivated</span>';

    const effectiveRoleVal = (u.role === 'president_ops_lead') ? 'president' : u.role;
    const roleSelectHtml = `
      <select onchange="assignUserRoleQuick('${u.id}', this.value)" ${isRootAdmin ? 'disabled title="Root Super Admin role locked"' : 'title="Assign Stakeholder Role"'} class="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-orange-400 ${isRootAdmin ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:border-orange-300'}">
        ${iamRoleOptions.map(([val, lbl]) => `<option value="${val}" ${effectiveRoleVal === val ? 'selected' : ''}>${lbl}</option>`).join('')}
      </select>`;

    let unitSelectHtml = '';
    if (assignedCodes === null) {
      unitSelectHtml = '<span class="text-slate-500 font-bold whitespace-nowrap">All Units</span>';
    } else if (assignedCodes.length > 1) {
      unitSelectHtml = `<button type="button" onclick="openEditUserModal('${u.id}')" title="Assigned Units: ${escSlideHtml(assignedCodes.join(', '))} (Click to edit)" class="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-[10.5px] font-extrabold whitespace-nowrap hover:bg-teal-100">${escSlideHtml(assignedCodes.slice(0, 2).join(', '))}${assignedCodes.length > 2 ? ` +${assignedCodes.length - 2}` : ''} (${assignedCodes.length})</button>`;
    } else if (u.role === 'unit_head') {
      const oneCode = assignedCodes[0] || u.unit;
      unitSelectHtml = `<select onchange="assignUserUnitQuick('${u.id}', this.value)" title="Assign Hospital Unit" class="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-extrabold text-slate-900 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-orange-400 cursor-pointer">
          ${state.units.map(un => `<option value="${escSlideHtml(un.code)}" ${oneCode === un.code ? 'selected' : ''} title="${escSlideHtml(un.name)}">${escSlideHtml(un.code)}</option>`).join('')}
        </select>`;
    } else {
      unitSelectHtml = `<button type="button" onclick="openEditUserModal('${u.id}')" title="Assigned Unit (Click to edit multi-unit scope)" class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-extrabold whitespace-nowrap hover:bg-slate-200">${escSlideHtml(assignedCodes[0] || u.unit)}</button>`;
    }

    const plannerControlsHtml = isSA
      ? `<div class="flex items-center gap-1 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap"><i class="fa-solid fa-crown mr-1"></i>All Modules &amp; Graphs</span>
        </div>`
      : `<div class="flex items-center gap-1 whitespace-nowrap">
          <button type="button" onclick="openEditUserModal('${u.id}')" title="Edit allowed modules (${modCount}/${GRANULAR_MODULE_TABS.length} active)" class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-slate-100 text-slate-800 border-slate-200 hover:border-teal-400 hover:bg-teal-50 whitespace-nowrap transition">
            <i class="fa-solid fa-sliders mr-1 text-teal-700"></i>${modCount}/${GRANULAR_MODULE_TABS.length} Tabs
          </button>
          <button type="button" onclick="toggleUserPlannerAccess('${u.id}','graphs')" title="${hasGraphs ? 'Visual Graphs Enabled (Click to hide charts)' : 'Visual Graphs Hidden (Click to allow charts)'}" class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap transition ${hasGraphs ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100' : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'}">
            <i class="fa-solid ${hasGraphs ? 'fa-chart-column' : 'fa-eye-slash'} mr-1"></i>${hasGraphs ? 'Graphs' : 'No Graphs'}
          </button>
          <button type="button" onclick="toggleUserPlannerAccess('${u.id}','exec')" title="${hasExec ? 'Click to revoke Executive To-Do Planner' : 'Click to assign Executive To-Do Planner'}" class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap transition ${hasExec ? 'bg-violet-100 text-violet-900 border-violet-300 hover:bg-violet-200' : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-violet-300 hover:text-violet-700'}">
            <i class="fa-solid ${hasExec ? 'fa-calendar-check' : 'fa-plus'} mr-1"></i>Exec Planner
          </button>
          <button type="button" onclick="toggleUserPlannerAccess('${u.id}','tracker')" title="${hasTracker ? 'Click to revoke Tasks & Action Tracker' : 'Click to enable Tasks & Action Tracker'}" class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap transition ${hasTracker ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100' : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-blue-300 hover:text-blue-700'}">
            <i class="fa-solid ${hasTracker ? 'fa-list-check' : 'fa-plus'} mr-1"></i>Tracker
          </button>
        </div>`;

    return `<tr>
      <td class="px-2.5 py-2.5">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-black text-xs shrink-0">
            ${u.fname ? u.fname[0] : ''}${u.lname ? u.lname[0] : ''}
          </div>
          <div class="min-w-0">
            <div class="font-extrabold text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
              <span>${escSlideHtml(u.fname)} ${escSlideHtml(u.lname)}</span>
              ${isSelf ? '<span class="bg-blue-100 text-blue-800 text-[9px] font-black px-1.5 py-0.2 rounded">YOU</span>' : ''}
              ${u.excludeFromOrgChart ? '<span class="bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-bold px-1.5 py-0.2 rounded" title="Excluded from Organization &amp; Governance Chart">Non-Org</span>' : ''}
            </div>
            <div class="text-[11px] text-slate-500 font-mono whitespace-nowrap">${escSlideHtml(u.email)} &bull; ${escSlideHtml(u.empId)}</div>
          </div>
        </div>
      </td>
      <td class="px-2.5 py-2.5">${roleSelectHtml}</td>
      <td class="px-2.5 py-2.5">${unitSelectHtml}</td>
      <td class="px-2.5 py-2.5 text-slate-600 font-medium text-[11px] whitespace-nowrap">${escSlideHtml(u.dept)}</td>
      <td class="px-2.5 py-2.5">${plannerControlsHtml}</td>
      <td class="px-2.5 py-2.5 whitespace-nowrap">
        <div class="flex items-center gap-1.5">
          <span class="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap">${escSlideHtml(u.sso || 'Azure AD')}</span>
          ${u.has2FA ? '<i class="fa-solid fa-shield-check text-emerald-600 text-xs" title="2FA Enforced"></i>' : '<i class="fa-solid fa-shield-xmark text-slate-300 text-xs" title="2FA Disabled"></i>'}
        </div>
      </td>
      <td class="px-2.5 py-2.5 text-center whitespace-nowrap">${statusPill}</td>
      <td class="px-2.5 py-2.5 text-right whitespace-nowrap">
        <div class="flex items-center justify-end gap-1.5">
          <button onclick="openEditUserModal('${u.id}')" title="Edit Profile & Unit Assignment" class="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center justify-center transition">
            <i class="fa-solid fa-pen text-[11px]"></i>
          </button>
          <button onclick="resetUserPassword('${u.id}')" title="Reset Password" class="w-7 h-7 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800 rounded-lg flex items-center justify-center transition">
            <i class="fa-solid fa-key text-[11px]"></i>
          </button>
          <button onclick="toggleUserStatus('${u.id}')" title="${u.status==='Active'?'Suspend Access':'Activate Access'}" class="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center justify-center transition">
            <i class="fa-solid ${u.status==='Active'?'fa-user-slash text-amber-600':'fa-user-check text-emerald-600'} text-[11px]"></i>
          </button>
          <button onclick="promptDeleteUser('${u.id}')" title="Delete User (Mandatory Audit Reason)" class="w-7 h-7 bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 rounded-lg flex items-center justify-center transition">
            <i class="fa-solid fa-trash text-[11px]"></i>
          </button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function clickIamKpiCard(statusType) {
  const srch = document.getElementById('iam-search');
  const rSel = document.getElementById('iam-role-filter');
  const sSel = document.getElementById('iam-status-filter');
  if (srch) srch.value = '';
  if (rSel) rSel.value = 'ALL';
  if (sSel) sSel.value = statusType;
  renderUsersTable();
  document.getElementById('iam-users-tbody')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clickPlannerKpiCard(colStatus) {
  const srch = document.getElementById('dir-search');
  const uSel = document.getElementById('dir-unit-filter');
  const bSel = document.getElementById('dir-bucket-filter');
  if (colStatus === 'ALL') {
    if (srch) srch.value = '';
    if (uSel) uSel.value = 'ALL';
    if (bSel) bSel.value = 'ALL';
    renderPlannerBoard();
    document.getElementById('planner-kanban-board')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }
  const colMap = {
    'In Progress': 'kanban-inprogress',
    'Submitted for Review': 'kanban-review',
    'Closed': 'kanban-closed'
  };
  const colBody = document.getElementById(colMap[colStatus]);
  const colWrap = colBody ? colBody.parentElement : null;
  if (colWrap) {
    colWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
    colWrap.classList.add('ring-2', 'ring-orange-400');
    setTimeout(() => colWrap.classList.remove('ring-2', 'ring-orange-400'), 1800);
  }
}

function clickAuditKpiCard(mode) {
  const srch = document.getElementById('aud-search');
  const cSel = document.getElementById('aud-cat-filter');
  const sSel = document.getElementById('aud-sev-filter');
  if (srch) srch.value = '';

  if (mode === 'DIRECTIVES') {
    if (cSel) cSel.value = 'PLANNER_TASK';
    if (sSel) sSel.value = 'ALL';
  } else if (mode === 'AUTH') {
    if (cSel) cSel.value = 'AUTH_SSO';
    if (sSel) sSel.value = 'ALL';
  } else if (mode === 'ALERTS') {
    if (cSel) cSel.value = 'ALL';
    if (sSel) sSel.value = 'ALERTS';
  } else {
    if (cSel) cSel.value = 'ALL';
    if (sSel) sSel.value = 'ALL';
  }

  renderAuditTable();
  document.getElementById('aud-table-tbody')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ==================== 7. AUDIT TRAILS MODULE ====================
function renderAuditTable() {
  const search = (document.getElementById('aud-search')?.value || '').toLowerCase();
  const catFilter = document.getElementById('aud-cat-filter')?.value || 'ALL';
  const sevFilter = document.getElementById('aud-sev-filter')?.value || 'ALL';

  const filtered = state.auditLogs.filter(a => {
    const matchSearch = !search ||
      a.id.toLowerCase().includes(search) ||
      a.action.toLowerCase().includes(search) ||
      a.actor.toLowerCase().includes(search) ||
      a.target.toLowerCase().includes(search) ||
      a.details.toLowerCase().includes(search) ||
      a.ip.includes(search);
    const matchCat = catFilter === 'ALL' || a.category === catFilter;
    const matchSev = sevFilter === 'ALL' || (sevFilter === 'ALERTS' ? (a.sev === 'WARNING' || a.sev === 'CRITICAL') : a.sev === sevFilter);
    return matchSearch && matchCat && matchSev;
  });

  if (document.getElementById('aud-total-records')) document.getElementById('aud-total-records').textContent = state.auditLogs.length;
  if (document.getElementById('aud-directives-count')) document.getElementById('aud-directives-count').textContent = state.auditLogs.filter(a => a.category === 'PLANNER_TASK').length;
  if (document.getElementById('aud-auth-events')) document.getElementById('aud-auth-events').textContent = state.auditLogs.filter(a => a.category === 'AUTH_SSO').length;
  if (document.getElementById('aud-security-alerts')) document.getElementById('aud-security-alerts').textContent = state.auditLogs.filter(a => a.sev === 'WARNING' || a.sev === 'CRITICAL').length;

  // Highlight active Audit KPI card & update quick-link context bar
  ['ALL', 'DIRECTIVES', 'AUTH', 'ALERTS'].forEach(k => {
    const card = document.getElementById('aud-card-' + k);
    if (!card) return;
    const isActive =
      (k === 'DIRECTIVES' && catFilter === 'PLANNER_TASK' && sevFilter === 'ALL') ||
      (k === 'AUTH' && catFilter === 'AUTH_SSO' && sevFilter === 'ALL') ||
      (k === 'ALERTS' && sevFilter === 'ALERTS') ||
      (k === 'ALL' && catFilter === 'ALL' && sevFilter === 'ALL');
    card.classList.toggle('ring-2', isActive);
    card.classList.toggle('ring-orange-400', isActive);
  });

  const banner = document.getElementById('aud-active-banner');
  if (banner) {
    if (catFilter === 'PLANNER_TASK') {
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <span class="font-bold text-slate-800">Showing <strong>${filtered.length}</strong> Task &amp; Action Tracker audit records.</span>
        <div class="flex items-center gap-2">
          <button onclick="switchTab('planner')" class="bg-orange-500 hover:bg-orange-600 text-white font-bold text-[11px] px-3 py-1.5 rounded-xl transition">Open Tasks &amp; Action Tracker &rarr;</button>
          <button onclick="clickAuditKpiCard('ALL')" class="text-slate-600 hover:text-slate-900 font-bold text-[11px] px-2 py-1">Show All Logs</button>
        </div>`;
    } else if (catFilter === 'AUTH_SSO') {
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <span class="font-bold text-slate-800">Showing <strong>${filtered.length}</strong> Active Directory &amp; SSO authentication records.</span>
        <div class="flex items-center gap-2">
          <button onclick="switchTab('users')" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-xl transition">Open Active Directory &amp; IAM &rarr;</button>
          <button onclick="openADConfigModal()" class="bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-[11px] px-3 py-1.5 rounded-xl transition">AD Gateway Settings</button>
          <button onclick="clickAuditKpiCard('ALL')" class="text-slate-600 hover:text-slate-900 font-bold text-[11px] px-2 py-1">Show All Logs</button>
        </div>`;
    } else if (sevFilter === 'ALERTS') {
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <span class="font-bold text-amber-900">Showing <strong>${filtered.length}</strong> Security Alerts (Warning &amp; Critical events).</span>
        <button onclick="clickAuditKpiCard('ALL')" class="text-slate-700 hover:text-slate-900 font-bold text-[11px] bg-white border border-slate-300 px-3 py-1 rounded-xl">Reset Filter</button>`;
    } else {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }
  }

  const tbody = document.getElementById('aud-table-tbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="p-6 text-center text-slate-400 font-bold">No audit trail records matching filter.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(a => {
    const sevBadge = a.sev === 'SUCCESS'
      ? '<span class="badge-on text-[10px] font-extrabold px-2 py-0.5 rounded-full">SUCCESS</span>'
      : a.sev === 'WARNING'
        ? '<span class="badge-risk text-[10px] font-extrabold px-2 py-0.5 rounded-full">WARNING</span>'
        : a.sev === 'CRITICAL'
          ? '<span class="badge-crit text-[10px] font-extrabold px-2 py-0.5 rounded-full">CRITICAL</span>'
          : '<span class="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold px-2 py-0.5 rounded-full">INFO</span>';

    const actionIcons = {
      PLANNER_TASK_ASSIGNED: '<i class="fa-solid fa-bullhorn text-orange-500 mr-1.5"></i>',
      PLANNER_TASK_UPDATED: '<i class="fa-solid fa-arrows-rotate text-blue-500 mr-1.5"></i>',
      PLANNER_SYNC_COMPLETED: '<i class="fa-solid fa-cloud-arrow-up text-blue-600 mr-1.5"></i>',
      ACTIVE_DIRECTORY_SYNC: '<i class="fa-brands fa-microsoft text-blue-600 mr-1.5"></i>',
      USER_CREATED: '<i class="fa-solid fa-user-plus text-emerald-600 mr-1.5"></i>',
      USER_UPDATED: '<i class="fa-solid fa-user-pen text-blue-600 mr-1.5"></i>',
      USER_DELETED: '<i class="fa-solid fa-trash text-rose-600 mr-1.5"></i>',
      SSO_AUTHENTICATED: '<i class="fa-solid fa-shield-halved text-orange-500 mr-1.5"></i>',
      LOGIN_SUCCESS: '<i class="fa-solid fa-right-to-bracket text-emerald-600 mr-1.5"></i>',
      LOGIN_FAILED: '<i class="fa-solid fa-circle-xmark text-rose-600 mr-1.5"></i>',
      PASSWORD_RESET: '<i class="fa-solid fa-key text-amber-600 mr-1.5"></i>',
      REPORT_SUBMITTED: '<i class="fa-solid fa-file-circle-check text-purple-600 mr-1.5"></i>',
      COMPLIANCE_NOTE: '<i class="fa-solid fa-certificate text-teal-600 mr-1.5"></i>',
      AUDIT_ACTION_RESTORED: '<i class="fa-solid fa-rotate-left text-orange-600 mr-1.5"></i>',
      AUDIT_EVENT_RESOLVED: '<i class="fa-solid fa-check-double text-teal-600 mr-1.5"></i>'
    };

    const recoveryBadge = a.restoredAt
      ? `<span class="inline-block ml-1.5 bg-purple-100 text-purple-800 border border-purple-200 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">RESTORED</span>`
      : (a.resolvedAt
        ? `<span class="inline-block ml-1.5 bg-teal-100 text-teal-800 border border-teal-200 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">RESOLVED</span>`
        : (a.undoData ? `<span class="inline-block ml-1.5 bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full">Restorable</span>` : ''));

    return `<tr onclick="inspectAuditEvent('${a.id}')" class="cursor-pointer hover:bg-slate-50 transition">
      <td class="p-3">
        <div class="font-mono font-black text-slate-900">${a.id}</div>
        <div class="text-[10px] text-slate-500 whitespace-nowrap">${a.time}</div>
      </td>
      <td class="p-3 font-extrabold text-slate-800 whitespace-nowrap">
        ${actionIcons[a.action] || '<i class="fa-solid fa-circle-dot text-slate-400 mr-1.5"></i>'}${a.action}${recoveryBadge}
      </td>
      <td class="p-3 text-slate-700 font-semibold">${a.actor}</td>
      <td class="p-3 text-slate-600">${a.target}</td>
      <td class="p-3 text-slate-800">
        <div class="font-medium">${a.details}</div>
        <div class="text-[10px] text-slate-500 font-mono truncate max-w-xs md:max-w-sm lg:max-w-md xl:max-w-xl mt-0.5">${a.diff}</div>
      </td>
      <td class="p-3 font-mono text-[11px] text-slate-500">${a.ip}</td>
      <td class="p-3 text-center">${sevBadge}</td>
    </tr>`;
  }).join('');
}

let activeInspectedAuditId = null;

function describeAuditUndoAction(uData) {
  if (!uData || !uData.type) return 'Mark this audit record resolved with your Super Admin remark.';
  const map = {
    directive_restore: 'Restores the deleted task (plus any linked Slide 5 Action Plan item) back to Tasks & Action Tracker.',
    directive_remove_created: 'Removes the accidentally assigned task from Tasks & Action Tracker.',
    directive_snapshot: 'Reverts this task (and linked Slide 1 Action Plan state) back to its state right before this change.',
    action_plan_snapshot: 'Reverts the Action Plan item and linked task status/remarks back to before this change.',
    directive_comment_restore: 'Restores the deleted task comment back into the task discussion thread.',
    discussion_restore: 'Restores the deleted Data Discussion thread and all its replies.',
    discussion_remove_created: 'Removes this Data Discussion flag thread.',
    discussion_reply_restore: 'Restores the deleted Data Discussion reply back into the thread.',
    discussion_edit_restore: 'Reverts the edited discussion text and suggested value back to the prior text.',
    discussion_reply_edit_restore: 'Reverts the edited reply text back to the prior message.',
    discussion_status_restore: 'Reverts the Data Discussion status (and any applied correction metric if changed).',
    unit_remove_created: 'Removes the newly added hospital unit.',
    unit_status_restore: 'Reverts this hospital unit back to its prior Active / Inactive status.',
    unit_snapshot: 'Reverts unit metadata (name, city, state, Unit Head) back to its prior values.',
    user_restore: 'Restores the deleted Active Directory / IAM user account back into the directory.',
    user_snapshot: 'Reverts user profile creation/edits back to the previous directory state.',
    user_status_restore: 'Reverts the user Active / Suspended status back to what it was before.',
    user_password_restore: 'Restores the user\'s previous password.',
    users_bulk_restore: 'Restores the full Unit & User Roster from right before the official roster reset.',
    reports_multi_restore: 'Reverts modified or cleared monthly report data back to the snapshot taken before this action.',
    bp_share_restore: 'Reverts the Best Practice Network sharing status back to its prior state.',
    review_comment_restore: 'Restores the deleted Leadership Council advisory observation back into the 6-Slide Review.',
    config_snapshot: 'Reverts platform configuration (branding, review calendar, or buckets) to its prior snapshot.'
  };
  return map[uData.type] || 'Restores the affected record back to its state prior to this action.';
}

function restoreReportSnapshotMap(prevReportsMap, replaceAll) {
  if (!prevReportsMap || typeof prevReportsMap !== 'object') return;
  if (replaceAll) {
    state.reports = cloneAuditSnapshot(prevReportsMap) || {};
    return;
  }
  if (!state.reports) state.reports = {};
  Object.keys(prevReportsMap).forEach(rk => {
    const snap = prevReportsMap[rk];
    if (snap === null) delete state.reports[rk];
    else state.reports[rk] = cloneAuditSnapshot(snap);
  });
}

function applyAuditUndoPayload(uData) {
  if (!uData || !uData.type) return false;
  switch (uData.type) {
    case 'directive_restore': {
      if (!uData.directive) return false;
      state.directives = (state.directives || []).filter(x => x.id !== uData.directive.id);
      const insIdx = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, state.directives.length) : 0;
      state.directives.splice(insIdx, 0, cloneAuditSnapshot(uData.directive));
      restoreReportSnapshotMap(uData.reportSnapshots, false);
      return true;
    }
    case 'directive_remove_created': {
      state.directives = (state.directives || []).filter(x => x.id !== uData.directiveId);
      return true;
    }
    case 'directive_snapshot': {
      if (!uData.directive) return false;
      const idx = (state.directives || []).findIndex(x => x.id === uData.directive.id);
      if (idx !== -1) state.directives[idx] = cloneAuditSnapshot(uData.directive);
      else state.directives.unshift(cloneAuditSnapshot(uData.directive));
      restoreReportSnapshotMap(uData.reportSnapshots, false);
      return true;
    }
    case 'action_plan_snapshot': {
      restoreReportSnapshotMap(uData.reportSnapshots, false);
      if (uData.directiveId && uData.prevDirective) {
        const dIdx = (state.directives || []).findIndex(x => x.id === uData.directiveId);
        if (dIdx !== -1) state.directives[dIdx] = cloneAuditSnapshot(uData.prevDirective);
      }
      return true;
    }
    case 'directive_comment_restore': {
      const d = (state.directives || []).find(x => x.id === uData.dirId);
      if (!d || !uData.comment) return false;
      if (!Array.isArray(d.comments)) d.comments = [];
      if (!d.comments.some(c => c.id === uData.comment.id)) {
        const pos = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, d.comments.length) : d.comments.length;
        d.comments.splice(pos, 0, cloneAuditSnapshot(uData.comment));
      }
      return true;
    }
    case 'discussion_restore': {
      if (!uData.flag) return false;
      state.dataCorrectionRequests = (state.dataCorrectionRequests || []).filter(x => x.id !== uData.flag.id);
      const pos = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, state.dataCorrectionRequests.length) : 0;
      state.dataCorrectionRequests.splice(pos, 0, cloneAuditSnapshot(uData.flag));
      return true;
    }
    case 'discussion_remove_created': {
      state.dataCorrectionRequests = (state.dataCorrectionRequests || []).filter(x => x.id !== uData.flagId);
      return true;
    }
    case 'discussion_reply_restore': {
      const f = (state.dataCorrectionRequests || []).find(x => x.id === uData.flagId);
      if (!f || !uData.reply) return false;
      if (!Array.isArray(f.comments)) f.comments = [];
      if (!f.comments.some(r => r.id === uData.reply.id)) {
        const pos = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, f.comments.length) : f.comments.length;
        f.comments.splice(pos, 0, cloneAuditSnapshot(uData.reply));
      }
      return true;
    }
    case 'discussion_edit_restore': {
      const f = (state.dataCorrectionRequests || []).find(x => x.id === uData.flagId);
      if (!f) return false;
      f.comment = uData.prevComment;
      f.suggestedVal = uData.prevSuggestedVal;
      f.commentEdited = !!uData.prevEdited;
      f.commentEditedAt = uData.prevEditedAt || '';
      return true;
    }
    case 'discussion_reply_edit_restore': {
      const f = (state.dataCorrectionRequests || []).find(x => x.id === uData.flagId);
      const c = f && Array.isArray(f.comments) ? f.comments.find(r => r.id === uData.replyId) : null;
      if (!c) return false;
      c.text = uData.prevText;
      c.edited = !!uData.prevEdited;
      c.editedAt = uData.prevEditedAt || '';
      return true;
    }
    case 'discussion_status_restore': {
      const f = (state.dataCorrectionRequests || []).find(x => x.id === uData.flagId);
      if (!f || !uData.prevMeta) return false;
      Object.assign(f, cloneAuditSnapshot(uData.prevMeta));
      if (uData.prevReportsMap) {
        restoreReportSnapshotMap(uData.prevReportsMap, false);
        if (typeof syncDiscussionMetricsFromReport === 'function') syncDiscussionMetricsFromReport(f.unitCode, f.month);
      }
      return true;
    }
    case 'unit_remove_created': {
      state.units = (state.units || []).filter(u => u.code !== uData.unitCode);
      if (state.reports) delete state.reports[uData.unitCode + '|Oct 2026'];
      return true;
    }
    case 'unit_status_restore': {
      const u = (state.units || []).find(x => x.code === uData.unitCode);
      if (!u) return false;
      u.status = uData.prevStatus || 'Active';
      return true;
    }
    case 'unit_snapshot': {
      const idx = (state.units || []).findIndex(x => x.code === uData.unitCode);
      if (idx === -1 || !uData.prevUnit) return false;
      state.units[idx] = cloneAuditSnapshot(uData.prevUnit);
      return true;
    }
    case 'user_restore': {
      if (!uData.user) return false;
      state.users = (state.users || []).filter(x => x.id !== uData.user.id);
      const pos = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, state.users.length) : state.users.length;
      state.users.splice(pos, 0, cloneAuditSnapshot(uData.user));
      return true;
    }
    case 'user_snapshot': {
      if (uData.mode === 'create') {
        state.users = (state.users || []).filter(x => x.id !== uData.userId);
        return true;
      }
      const idx = (state.users || []).findIndex(x => x.id === uData.userId);
      if (idx === -1 || !uData.prevUser) return false;
      state.users[idx] = cloneAuditSnapshot(uData.prevUser);
      return true;
    }
    case 'user_status_restore': {
      const u = (state.users || []).find(x => x.id === uData.userId);
      if (!u) return false;
      u.status = uData.prevStatus;
      return true;
    }
    case 'user_password_restore': {
      const u = (state.users || []).find(x => x.id === uData.userId);
      if (!u) return false;
      u.pwd = uData.prevPwd;
      return true;
    }
    case 'users_bulk_restore': {
      if (Array.isArray(uData.prevUnits)) state.units = cloneAuditSnapshot(uData.prevUnits);
      if (Array.isArray(uData.prevUsers)) state.users = cloneAuditSnapshot(uData.prevUsers);
      normalizeUnitsListStatus(state.units);
      return true;
    }
    case 'reports_multi_restore': {
      restoreReportSnapshotMap(uData.prevReportsMap, !!uData.replaceAll);
      return true;
    }
    case 'bp_share_restore': {
      const r = getSingleMonthReport(uData.unitCode, uData.month);
      if (!r.wellShared) r.wellShared = {};
      r.wellShared[uData.itemIdx] = !!uData.prevShared;
      r.userEdited = true;
      return true;
    }
    case 'review_comment_restore': {
      const r = getReport(uData.unitCode, uData.month);
      if (!r || !uData.comment) return false;
      if (!Array.isArray(r.councilComments)) r.councilComments = [];
      if (!r.councilComments.some(c => c.id === uData.comment.id)) {
        const pos = (typeof uData.idx === 'number' && uData.idx >= 0) ? Math.min(uData.idx, r.councilComments.length) : r.councilComments.length;
        r.councilComments.splice(pos, 0, cloneAuditSnapshot(uData.comment));
      }
      return true;
    }
    case 'config_snapshot': {
      if (!uData.prevConfig) return false;
      state.config = { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), ...cloneAuditSnapshot(uData.prevConfig) };
      return true;
    }
    default:
      return false;
  }
}

function inspectAuditEvent(id) {
  const a = state.auditLogs.find(x => x.id === id);
  if (!a) return;
  activeInspectedAuditId = a.id;
  document.getElementById('aud-insp-id').textContent = a.id;
  document.getElementById('aud-insp-time').textContent = a.time;
  document.getElementById('aud-insp-act').textContent = a.action;
  document.getElementById('aud-insp-actor').textContent = a.actor;
  document.getElementById('aud-insp-target').textContent = a.target;
  document.getElementById('aud-insp-ip').textContent = a.ip;
  document.getElementById('aud-insp-tok').textContent = a.token;
  document.getElementById('aud-insp-sev').textContent = a.sev;
  document.getElementById('aud-insp-diff').textContent = a.details + '\n\n--- Diff / Payload ---\n' + a.diff;

  const outcomeBanner = document.getElementById('aud-insp-outcome-banner');
  if (outcomeBanner) {
    if (a.restoredAt) {
      outcomeBanner.className = 'rounded-2xl p-3.5 text-xs space-y-1 bg-purple-50 border border-purple-200 text-purple-900';
      outcomeBanner.innerHTML = `<div class="font-extrabold"><i class="fa-solid fa-rotate-left mr-1.5"></i>Action Restored / Reverted by ${escSlideHtml(a.restoredBy || 'Super Admin')} (${escSlideHtml(a.restoredAt)})</div><div><strong>Remark:</strong> ${escSlideHtml(a.restoreRemark || '')}</div>`;
      outcomeBanner.classList.remove('hidden');
    } else if (a.resolvedAt) {
      outcomeBanner.className = 'rounded-2xl p-3.5 text-xs space-y-1 bg-teal-50 border border-teal-200 text-teal-900';
      outcomeBanner.innerHTML = `<div class="font-extrabold"><i class="fa-solid fa-check-double mr-1.5"></i>Marked Resolved by ${escSlideHtml(a.resolvedBy || 'Super Admin')} (${escSlideHtml(a.resolvedAt)})</div><div><strong>Remark:</strong> ${escSlideHtml(a.resolutionRemark || '')}</div>`;
      outcomeBanner.classList.remove('hidden');
    } else {
      outcomeBanner.classList.add('hidden');
      outcomeBanner.innerHTML = '';
    }
  }

  const saPanel = document.getElementById('aud-insp-sa-panel');
  if (saPanel) {
    const isSA = isSuperAdminUser(state.currentUser);
    saPanel.classList.toggle('hidden', !isSA);
    if (isSA) {
      const hintEl = document.getElementById('aud-insp-sa-hint');
      const remInp = document.getElementById('aud-insp-sa-remark');
      const errEl = document.getElementById('aud-insp-sa-err');
      const resBtn = document.getElementById('aud-insp-restore-btn');
      const markBtn = document.getElementById('aud-insp-resolve-btn');
      const canRestore = !!(a.undoData && !a.restoredAt);
      if (hintEl) {
        hintEl.textContent = a.restoredAt
          ? 'This action has already been restored.'
          : (canRestore ? describeAuditUndoAction(a.undoData) : 'This audit entry has no destructive state rollback payload. You can record a resolution remark below.');
      }
      if (remInp) {
        remInp.value = '';
        remInp.disabled = !!(a.restoredAt && a.resolvedAt);
      }
      if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
      if (resBtn) resBtn.classList.toggle('hidden', !canRestore);
      if (markBtn) markBtn.classList.toggle('hidden', !!a.resolvedAt);
    }
  }
  openModal('audit-detail-modal');
}

function getValidatedInspectorRemark() {
  const remEl = document.getElementById('aud-insp-sa-remark');
  const errEl = document.getElementById('aud-insp-sa-err');
  const remark = (remEl ? remEl.value : '').trim();
  if (remark.length < 5) {
    if (errEl) {
      errEl.textContent = 'Mandatory Super Admin remark required (at least 5 characters) before proceeding.';
      errEl.classList.remove('hidden');
    }
    return null;
  }
  if (errEl) errEl.classList.add('hidden');
  return remark;
}

function refreshViewsAfterAuditRestore() {
  if (typeof applyPlatformConfig === 'function') applyPlatformConfig();
  if (typeof populateUnitDropdowns === 'function') populateUnitDropdowns();
  if (typeof populateDirectiveFilterUnits === 'function') populateDirectiveFilterUnits();
  if (typeof populateQuickLoginPills === 'function') populateQuickLoginPills();
  if (typeof updatePlannerNavCount === 'function') updatePlannerNavCount(state.currentUser);
  if (typeof updateB6YFlagBadge === 'function') updateB6YFlagBadge();
  if (typeof renderSubmissionReminderBanner === 'function') renderSubmissionReminderBanner();
  if (typeof renderPlannerBoard === 'function') renderPlannerBoard();
  if (typeof renderDiscussionsSpace === 'function') renderDiscussionsSpace();
  if (typeof renderUsersTable === 'function') renderUsersTable();
  if (typeof renderAdminTable === 'function') renderAdminTable();
  if (typeof renderSuperAdminStudio === 'function') renderSuperAdminStudio();
  if (typeof renderOrgChart === 'function') renderOrgChart();
  if (typeof renderBestPractices === 'function') renderBestPractices();
  if (typeof renderBackend6YearGrid === 'function') renderBackend6YearGrid();
  if (state.tab === 'network' && typeof renderNetwork === 'function') renderNetwork();
  if (state.tab === 'review' && typeof renderReview === 'function') renderReview();
  renderAuditTable();
}

function restoreFromAuditEvent() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can restore actions from Audit Trail.');
    return;
  }
  const a = state.auditLogs.find(x => x.id === activeInspectedAuditId);
  if (!a || !a.undoData || a.restoredAt) return;
  const remark = getValidatedInspectorRemark();
  if (!remark) return;
  if (!confirm(`Restore / Undo "${a.action}" (${a.id})?\n\n${describeAuditUndoAction(a.undoData)}\n\nRemark: ${remark}`)) return;

  const ok = applyAuditUndoPayload(a.undoData);
  if (!ok) {
    showToast('Unable to restore this record automatically.');
    return;
  }
  const actorName = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  a.restoredAt = formatRealtimeDateTime(new Date());
  a.restoredBy = actorName;
  a.restoreRemark = remark;
  if (!a.resolvedAt) {
    a.resolvedAt = a.restoredAt;
    a.resolvedBy = actorName;
    a.resolutionRemark = 'Restored & Resolved: ' + remark;
  }

  logAuditEvent({
    action: 'AUDIT_ACTION_RESTORED',
    category: a.category || 'SYSTEM_CONFIG',
    details: `Super Admin (${actorName}) restored/reverted ${a.id} (${a.action} on ${a.target}). Remark: ${remark}`,
    target: `${a.id} • ${a.target}`,
    severity: 'WARNING',
    diff: `Restored ${a.action} | Reason: ${remark}`
  });
  saveState(true);
  refreshViewsAfterAuditRestore();
  inspectAuditEvent(a.id);
  showToast(`Action ${a.id} (${a.action}) restored successfully!`);
}

function resolveAuditEvent() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can resolve audit records.');
    return;
  }
  const a = state.auditLogs.find(x => x.id === activeInspectedAuditId);
  if (!a || a.resolvedAt) return;
  const remark = getValidatedInspectorRemark();
  if (!remark) return;

  const actorName = `${state.currentUser.fname} ${state.currentUser.lname}`.trim();
  a.resolvedAt = formatRealtimeDateTime(new Date());
  a.resolvedBy = actorName;
  a.resolutionRemark = remark;

  logAuditEvent({
    action: 'AUDIT_EVENT_RESOLVED',
    category: a.category || 'SECURITY',
    details: `Super Admin (${actorName}) resolved ${a.id} (${a.action}). Remark: ${remark}`,
    target: `${a.id} • ${a.target}`,
    severity: 'SUCCESS',
    diff: `Resolution Remark: ${remark}`
  });
  saveState(true);
  renderAuditTable();
  inspectAuditEvent(a.id);
  showToast(`Audit record ${a.id} marked Resolved.`);
}

function openAddAuditNoteModal() {
  document.getElementById('note-subject').value = '';
  document.getElementById('note-body').value = '';
  document.getElementById('note-sev').value = 'INFO';
  document.getElementById('note-err').classList.add('hidden');
  openModal('add-audit-note-modal');
}

function saveManualAuditNote() {
  const sub = document.getElementById('note-subject').value.trim();
  const body = document.getElementById('note-body').value.trim();
  const sev = document.getElementById('note-sev').value;
  const err = document.getElementById('note-err');

  if (!sub || !body) {
    err.textContent = 'Please enter both Subject and Observation Remarks.';
    err.classList.remove('hidden');
    return;
  }

  logAuditEvent({
    action: 'COMPLIANCE_NOTE',
    category: 'SECURITY',
    details: `Audit Observation: ${sub}`,
    target: 'Governance Record',
    severity: sev,
    diff: body
  });

  closeModal('add-audit-note-modal');
  showToast('Compliance audit note recorded into the immutable trail.');
}

function getCurrentlyFilteredAuditLogs() {
  const search = (document.getElementById('aud-search')?.value || '').toLowerCase();
  const catFilter = document.getElementById('aud-cat-filter')?.value || 'ALL';
  const sevFilter = document.getElementById('aud-sev-filter')?.value || 'ALL';

  return state.auditLogs.filter(a => {
    const matchSearch = !search ||
      a.id.toLowerCase().includes(search) ||
      a.action.toLowerCase().includes(search) ||
      a.actor.toLowerCase().includes(search) ||
      a.target.toLowerCase().includes(search) ||
      a.details.toLowerCase().includes(search) ||
      (a.diff && a.diff.toLowerCase().includes(search)) ||
      a.ip.includes(search);
    const matchCat = catFilter === 'ALL' || a.category === catFilter;
    const matchSev = sevFilter === 'ALL' || (sevFilter === 'ALERTS' ? (a.sev === 'WARNING' || a.sev === 'CRITICAL') : a.sev === sevFilter);
    return matchSearch && matchCat && matchSev;
  });
}

function parseAuditDateYMD(timeStr) {
  if (!timeStr) return '';
  const datePart = String(timeStr).split(',')[0].trim();
  const dt = new Date(datePart);
  if (isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function downloadAuditLogs(logs, format, suffixLabel) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeSuffix = suffixLabel ? '_' + suffixLabel.replace(/[^A-Za-z0-9_-]/g, '') : '';
  if (format === 'json') {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `sankara_audit_trail${safeSuffix}_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${logs.length} filtered audit records to JSON.`);
    return;
  }

  const headers = ['Event ID', 'Timestamp', 'Action', 'Category', 'Actor', 'Target', 'Details', 'Diff', 'Client IP', 'Severity'];
  const rows = logs.map(a => [
    a.id,
    `"${(a.time || '').replace(/"/g, '""')}"`,
    a.action,
    a.category,
    `"${(a.actor || '').replace(/"/g, '""')}"`,
    `"${(a.target || '').replace(/"/g, '""')}"`,
    `"${(a.details || '').replace(/"/g, '""')}"`,
    `"${(a.diff || '').replace(/"/g, '""')}"`,
    a.ip,
    a.sev
  ]);
  const csvStr = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `sankara_audit_trail${safeSuffix}_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast(`Exported ${logs.length} filtered audit records to CSV.`);
}

function exportAuditTrailCSV() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const logs = getCurrentlyFilteredAuditLogs();
  const cat = document.getElementById('aud-cat-filter')?.value || 'ALL';
  downloadAuditLogs(logs, 'csv', cat === 'ALL' ? '' : cat);
}

function exportAuditTrailJSON() {
  if (!canUserAccessAudit(state.currentUser)) return;
  const logs = getCurrentlyFilteredAuditLogs();
  const cat = document.getElementById('aud-cat-filter')?.value || 'ALL';
  downloadAuditLogs(logs, 'json', cat === 'ALL' ? '' : cat);
}

function openAuditExportModal() {
  if (!canUserAccessAudit(state.currentUser)) {
    showToast('Access Restricted: Audit Trails are restricted to Super Admin.');
    return;
  }

  // Populate dynamic Action & Actor dropdowns from recorded logs
  const actSel = document.getElementById('aexp-action');
  if (actSel) {
    const actions = Array.from(new Set(state.auditLogs.map(a => a.action).filter(Boolean))).sort();
    actSel.innerHTML = '<option value="ALL">All Action Types</option>' + actions.map(a => `<option value="${a}">${a}</option>`).join('');
  }

  const actorSel = document.getElementById('aexp-actor');
  if (actorSel) {
    const actors = Array.from(new Set(state.auditLogs.map(a => a.actor).filter(Boolean))).sort();
    actorSel.innerHTML = '<option value="ALL">All Actors</option>' + actors.map(a => `<option value="${a}">${a}</option>`).join('');
  }

  // Pre-fill with active main table filters
  document.getElementById('aexp-cat').value = document.getElementById('aud-cat-filter')?.value || 'ALL';
  document.getElementById('aexp-sev').value = document.getElementById('aud-sev-filter')?.value || 'ALL';
  document.getElementById('aexp-search').value = document.getElementById('aud-search')?.value || '';
  document.getElementById('aexp-from').value = '';
  document.getElementById('aexp-to').value = '';

  updateAuditExportPreview();
  openModal('audit-export-modal');
}

function getCustomExportFilteredAuditLogs() {
  const cat = document.getElementById('aexp-cat')?.value || 'ALL';
  const sev = document.getElementById('aexp-sev')?.value || 'ALL';
  const action = document.getElementById('aexp-action')?.value || 'ALL';
  const actor = document.getElementById('aexp-actor')?.value || 'ALL';
  const fromDt = document.getElementById('aexp-from')?.value || '';
  const toDt = document.getElementById('aexp-to')?.value || '';
  const search = (document.getElementById('aexp-search')?.value || '').trim().toLowerCase();

  return state.auditLogs.filter(a => {
    if (cat !== 'ALL' && a.category !== cat) return false;
    if (sev === 'ALERTS' && !(a.sev === 'WARNING' || a.sev === 'CRITICAL')) return false;
    if (sev !== 'ALL' && sev !== 'ALERTS' && a.sev !== sev) return false;
    if (action !== 'ALL' && a.action !== action) return false;
    if (actor !== 'ALL' && a.actor !== actor) return false;

    if (fromDt || toDt) {
      const logYmd = parseAuditDateYMD(a.time);
      if (logYmd) {
        if (fromDt && logYmd < fromDt) return false;
        if (toDt && logYmd > toDt) return false;
      }
    }

    if (search) {
      const hay = `${a.id} ${a.action} ${a.actor} ${a.target} ${a.details} ${a.diff} ${a.ip}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function updateAuditExportPreview() {
  const list = getCustomExportFilteredAuditLogs();
  const cntEl = document.getElementById('aexp-match-count');
  if (cntEl) cntEl.textContent = list.length + ' of ' + state.auditLogs.length;
}

function performFilteredAuditExport(format) {
  if (!canUserAccessAudit(state.currentUser)) return;
  const list = getCustomExportFilteredAuditLogs();
  if (list.length === 0) {
    showToast('No audit records match your export filters.');
    return;
  }
  const cat = document.getElementById('aexp-cat')?.value || 'ALL';
  const sev = document.getElementById('aexp-sev')?.value || 'ALL';
  const label = [cat !== 'ALL' ? cat : '', sev !== 'ALL' ? sev : ''].filter(Boolean).join('_') || 'filtered';
  downloadAuditLogs(list, format, label);
  closeModal('audit-export-modal');
}
