// ==================== 2. AUDIT TRAIL LOGGING ENGINE ====================
function cloneAuditSnapshot(val) {
  if (val === undefined || val === null) return val;
  try { return JSON.parse(JSON.stringify(val)); } catch (e) { return null; }
}

function captureReportsSnapshotMap(reportKeys) {
  const out = {};
  (reportKeys || []).forEach(rk => {
    if (!rk) return;
    out[rk] = state.reports && Object.prototype.hasOwnProperty.call(state.reports, rk)
      ? cloneAuditSnapshot(state.reports[rk])
      : null;
  });
  return out;
}

function logAuditEvent({ action, category, details, target, severity = 'INFO', diff = '', undoData = null }) {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) + ', ' +
                  now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:true });
  const eventId = 'AUD-' + Math.floor(1000 + Math.random() * 9000);
  const actor = state.currentUser
    ? `${state.currentUser.fname} ${state.currentUser.lname} [Emp: ${state.currentUser.empId}] (${state.currentUser.email})`
    : 'System Gateway / Active Directory';

  const entry = {
    id: eventId,
    time: dateStr,
    action,
    category,
    actor,
    target: target || 'System',
    details,
    ip: state.clientIp,
    token: state.sessionToken || ('sso_tok_' + Math.random().toString(36).substring(2, 9)),
    sev: severity,
    diff: diff || details
  };
  if (undoData && typeof undoData === 'object') {
    entry.undoData = cloneAuditSnapshot(undoData);
  }

  state.auditLogs.unshift(entry);
  if (state.auditLogs.length > 250) state.auditLogs.pop();
  // Prune heavy undo snapshots on older entries beyond top 80 to keep server DB lean
  for (let idx = 80; idx < state.auditLogs.length; idx++) {
    if (state.auditLogs[idx] && state.auditLogs[idx].undoData) {
      delete state.auditLogs[idx].undoData;
    }
  }
  saveState();
  if (state.tab === 'audit') renderAuditTable();
  return entry;
}

// ==================== 3. ACTIVE DIRECTORY & SSO ====================
function generateSessionToken(user, provider) {
  return 'ad_sso_' + btoa(user.id + ':' + user.email + ':' + Date.now()).replace(/=/g, '').substring(0, 24);
}

function openSSOModal() {
  const sel = document.getElementById('sso-user-select');
  const activeUsers = state.users.filter(u => u.status === 'Active');
  sel.innerHTML = activeUsers.map(u => {
    const uLabel = u.unit === 'ALL' ? 'All Units' : (u.unit);
    return `<option value="${u.id}">${u.fname} ${u.lname} &mdash; ${u.email} (${u.role.toUpperCase()} &bull; ${uLabel})</option>`;
  }).join('');
  document.getElementById('sso-modal-err').classList.add('hidden');
  openModal('sso-modal');
}

function performSSOLogin() {
  const userId = document.getElementById('sso-user-select').value;
  const user = state.users.find(u => u.id === userId);
  if (!user) {
    const err = document.getElementById('sso-modal-err');
    err.textContent = 'Selected Active Directory account identity not found.';
    err.classList.remove('hidden');
    return;
  }
  closeModal('sso-modal');
  enterAppWithUser(user, 'Microsoft Entra ID (Azure AD)');
}

function triggerLoginCardShake() {
  const pop = document.getElementById('landing-login-popover');
  if (!pop) return;
  pop.classList.remove('login-shake');
  void pop.offsetWidth;
  pop.classList.add('login-shake');
}

function resetLoginSubmitState() {
  const btn = document.getElementById('login-submit-btn');
  const bar = document.getElementById('login-brand-bar');
  if (bar) bar.classList.remove('is-loading');
  if (btn) {
    btn.disabled = false;
    btn.classList.remove('opacity-90', 'bg-teal-700');
    btn.innerHTML = '<span>Log In</span>';
  }
}

function mapPxUserOverrideToOpEx(pxU) {
  if (!pxU || !pxU.email) return null;
  const parts = String(pxU.name || pxU.email.split('@')[0] || 'User').trim().split(/\s+/);
  const roleStr = String(pxU.role || '').toLowerCase();
  let opRole = 'unit_head';
  if (roleStr.includes('super admin') && roleStr.includes('view')) opRole = 'leadership_council';
  else if (roleStr.includes('super admin') || roleStr.includes('chief technology officer') || roleStr.includes('it admin')) opRole = 'superadmin';
  else if (roleStr === 'founder' || roleStr.includes('co founder')) opRole = 'founder';
  else if (roleStr === 'president operations' || roleStr.includes('president_ops')) opRole = 'president_ops';
  else if (roleStr === 'president med. adm & qlty' || roleStr.includes('president med')) opRole = 'president_med';
  else if (roleStr === 'lc member' || roleStr.includes('leadership council')) opRole = 'leadership_council';
  else if (roleStr === 'ec member' || roleStr.includes('executive council')) opRole = 'ec_member';
  else if (roleStr.includes('president')) opRole = 'president';
  else if (roleStr.includes('auditor')) opRole = 'auditor';
  else if (roleStr.includes('operations team')) opRole = 'mhq_ops';
  else if (roleStr.includes('custom')) opRole = 'custom';

  const assigned = Array.isArray(pxU.assignedUnits) && pxU.assignedUnits.length > 0 ? pxU.assignedUnits : ['ALL'];
  return {
    id: pxU.id || 'USR-' + Date.now(),
    fname: parts[0] || 'User',
    lname: parts.slice(1).join(' '),
    email: String(pxU.email).trim().toLowerCase(),
    empId: pxU.empId || '',
    role: opRole,
    unit: assigned.includes('ALL') ? 'ALL' : (assigned.length > 1 ? 'MULTI' : assigned[0]),
    assignedUnits: assigned,
    dept: pxU.designation || pxU.department || 'Operations',
    status: pxU.status || 'Active',
    sso: 'Microsoft Entra ID',
    has2FA: true,
    pwd: pxU.password || 'Sankara@123',
    allowedTabs: pxU.allowedTabs,
    canViewGraphs: pxU.canViewGraphs !== false,
    canExportQualitative: Boolean(pxU.canExportQualitative),
    canMultiUnitForecast: pxU.canMultiUnitForecast,
    excludeFromOrgChart: Boolean(pxU.excludeFromOrgChart),
    _fromPxOverrides: true
  };
}

async function handleDirectLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pwd = document.getElementById('login-pwd').value;
  const al = document.getElementById('login-alert');
  const btn = document.getElementById('login-submit-btn');
  const bar = document.getElementById('login-brand-bar');

  if (!email || !pwd) {
    al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-amber-50 text-amber-800 border border-amber-200';
    al.innerHTML = '<i class="fa-solid fa-circle-info mt-0.5 shrink-0"></i><span>Please enter your Username and Password.</span>';
    al.classList.remove('hidden');
    triggerLoginCardShake();
    return;
  }

  let deletedKeys = [];
  if (typeof localStorage !== 'undefined') {
    try {
      const delRaw = localStorage.getItem('sankara_deleted_users_v2');
      if (delRaw) {
        const parsedDel = JSON.parse(delRaw);
        if (Array.isArray(parsedDel)) deletedKeys = parsedDel.map(x => String(x || '').trim().toLowerCase()).filter(Boolean);
      }
    } catch (_) {}
  }

  if (deletedKeys.includes(email)) {
    al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-200';
    al.innerHTML = '<i class="fa-solid fa-ban mt-0.5 shrink-0"></i><span>This user account has been removed. Contact Super Admin.</span>';
    al.classList.remove('hidden');
    triggerLoginCardShake();
    return;
  }

  let user = null;
  let matchedOverride = false;

  // First check unified overrides in localStorage so ID/email/permission updates win over stale defaults
  if (typeof localStorage !== 'undefined') {
    try {
      const ovRaw = localStorage.getItem('sankara_users_overrides_v2');
      if (ovRaw) {
        const ovList = JSON.parse(ovRaw);
        if (Array.isArray(ovList)) {
          const pxMatch = ovList.find(u => u && ((u.email && u.email.toLowerCase() === email) || (u.empId && String(u.empId).toLowerCase() === email)));
          if (pxMatch) {
            user = mapPxUserOverrideToOpEx(pxMatch);
            matchedOverride = true;
          }
        }
      }
    } catch (_) {}
  }

  if (!user) {
    const candidate = state.users.find(u => u && ((u.email && u.email.toLowerCase() === email) || (u.empId && String(u.empId).toLowerCase() === email)));
    if (candidate) {
      const candId = String(candidate.id || '').toLowerCase();
      const candEmail = String(candidate.email || '').toLowerCase();
      const candEmp = String(candidate.empId || '').toLowerCase();
      const isDeleted = deletedKeys.includes(candId) || deletedKeys.includes(candEmail) || (candEmp && deletedKeys.includes(candEmp));
      // If local overrides updated this user's empId or email, block logging in with the stale ID
      let hasNewerOverride = false;
      if (typeof localStorage !== 'undefined') {
        try {
          const ovList = JSON.parse(localStorage.getItem('sankara_users_overrides_v2') || '[]');
          if (Array.isArray(ovList)) {
            hasNewerOverride = ovList.some(o => o && (o.id === candidate.id || (candEmail && String(o.email || '').toLowerCase() === candEmail)));
          }
        } catch (_) {}
      }
      if (!isDeleted && !hasNewerOverride) {
        user = candidate;
      }
    }
  }

  // Fallback to backend /api/auth/login (catches accounts created in PostgreSQL / PX / cross-module)
  if (!user && isHttpServerRuntime()) {
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, password: pwd })
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok && json && json.user) {
        user = mapPxUserOverrideToOpEx({ ...json.user, password: pwd });
        if (user && !state.users.some(u => u && u.email && u.email.toLowerCase() === user.email)) {
          state.users.push(user);
        }
      } else if (resp.status === 401 && String(json.error || '').toLowerCase().includes('invalid password')) {
        al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-200';
        al.innerHTML = '<i class="fa-solid fa-lock mt-0.5 shrink-0"></i><span>Invalid password. Try Forgot password or contact Super Admin.</span>';
        al.classList.remove('hidden');
        triggerLoginCardShake();
        return;
      } else if (resp.status === 403 && json.error) {
        al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-amber-50 text-amber-800 border border-amber-200';
        al.innerHTML = `<i class="fa-solid fa-ban mt-0.5 shrink-0"></i><span>${json.error}</span>`;
        al.classList.remove('hidden');
        triggerLoginCardShake();
        return;
      }
    } catch (_) {}
  }

  if (!user) {
    al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-200';
    al.innerHTML = '<i class="fa-solid fa-circle-exclamation mt-0.5 shrink-0"></i><span>Account not recognized. Please check your credentials or contact Super Admin.</span>';
    al.classList.remove('hidden');
    triggerLoginCardShake();
    logAuditEvent({ action:'LOGIN_FAILED', category:'AUTH_SSO', details:'Failed login attempt: Unregistered user ' + email, target:email, severity:'WARNING' });
    return;
  }
  if (user.status !== 'Active') {
    al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-amber-50 text-amber-800 border border-amber-200';
    al.innerHTML = '<i class="fa-solid fa-ban mt-0.5 shrink-0"></i><span>Account is ' + user.status + '. Please contact Super Admin.</span>';
    al.classList.remove('hidden');
    triggerLoginCardShake();
    logAuditEvent({ action:'LOGIN_BLOCKED', category:'AUTH_SSO', details:'Login blocked: Account status is ' + user.status, target:user.email, severity:'WARNING' });
    return;
  }
  const expectedPwd = user.pwd || (user._fromPxOverrides ? 'Sankara@123' : 'Welcome@123');
  if (pwd !== expectedPwd && !(user._fromPxOverrides && (pwd === 'Sankara@123' || pwd === 'Welcome@123'))) {
    al.className = 'p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-200';
    al.innerHTML = '<i class="fa-solid fa-lock mt-0.5 shrink-0"></i><span>Invalid password. Try Forgot password or contact Super Admin.</span>';
    al.classList.remove('hidden');
    triggerLoginCardShake();
    logAuditEvent({ action:'LOGIN_FAILED', category:'AUTH_SSO', details:'Bad credentials entered for ' + email, target:user.email, severity:'WARNING' });
    return;
  }

  al.classList.add('hidden');
  if (bar) bar.classList.add('is-loading');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('opacity-90');
    btn.innerHTML = '<i class="fa-solid fa-circle-notch spin"></i><span>Signing in...</span>';
  }

  setTimeout(() => {
    if (btn) {
      btn.classList.add('bg-teal-700');
      btn.innerHTML = '<i class="fa-solid fa-check"></i><span>Welcome, ' + (user.fname || 'User') + '</span>';
    }
    setTimeout(() => {
      resetLoginSubmitState();
      toggleLandingLoginCard(false);
      enterAppWithUser(user, user.sso || 'Microsoft Entra ID');
    }, 220);
  }, 320);
}

const SESSION_STORAGE_KEY = 'sankara_active_session_v9';

function getDefaultLandingTabForUser(user) {
  if (!user) return 'network';
  if (!user.allowedTabs && user.role === 'unit_head' && !isMultiOrAllUnitUser(user)) return 'review';
  for (const t of GRANULAR_MODULE_TABS) {
    if (canUserAccessTab(user, t)) return t;
  }
  return 'review';
}

function saveActiveSession() {
  try {
    if (!state.currentUser) {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_STORAGE_KEY);
      if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const sessPayload = JSON.stringify({
      userId: state.currentUser.id || '',
      email: state.currentUser.email || '',
      empId: state.currentUser.empId || '',
      role: state.currentUser.role || '',
      ssoProvider: state.ssoProvider || state.currentUser.sso || 'Microsoft Entra ID',
      sessionToken: state.sessionToken || '',
      loginTimestamp: state.loginTimestamp || Date.now(),
      tab: state.tab || getDefaultLandingTabForUser(state.currentUser),
      unitCode: state.unitCode || '',
      month: state.month || ''
    });
    // Per-tab sessionStorage isolates concurrent browser tabs while keeping refresh logged in
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_STORAGE_KEY, sessPayload);
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (e) {}
}

function clearActiveSession() {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (e) {}
}

function restoreActiveSession() {
  try {
    let raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_STORAGE_KEY) : null;
    if (!raw && typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw && typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(SESSION_STORAGE_KEY, raw);
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
    if (!raw) return false;
    const sess = JSON.parse(raw);
    if (!sess || (!sess.userId && !sess.email && !sess.empId)) return false;
    const user = (state.users || []).find(u =>
      (sess.userId && u.id === sess.userId) ||
      (sess.email && u.email && u.email.toLowerCase() === String(sess.email).toLowerCase()) ||
      (sess.empId && u.empId && u.empId === sess.empId)
    );
    if (!user || user.status !== 'Active') {
      clearActiveSession();
      return false;
    }
    enterAppWithUser(user, sess.ssoProvider || user.sso || 'Microsoft Entra ID', {
      isRestore: true,
      sessionToken: sess.sessionToken,
      loginTimestamp: sess.loginTimestamp,
      tab: sess.tab,
      unitCode: sess.unitCode,
      month: sess.month
    });
    return true;
  } catch (e) {
    return false;
  }
}

function enterAppWithUser(user, ssoProvider, opts) {
  const isRestore = !!(opts && opts.isRestore);
  state.currentUser = user;
  state.ssoProvider = ssoProvider || user.sso || 'Microsoft Entra ID';
  state.sessionToken = (isRestore && opts.sessionToken) ? opts.sessionToken : generateSessionToken(user, state.ssoProvider);

  const visibleUserUnits = getVisibleUnitsForUser(user);
  const assignedCodes = getUserAssignedUnitCodes(user);
  if (assignedCodes !== null && visibleUserUnits.length > 0) {
    if (isRestore && opts.unitCode && visibleUserUnits.some(u => u.code === opts.unitCode)) {
      state.unitCode = opts.unitCode;
    } else if (!visibleUserUnits.some(u => u.code === state.unitCode)) {
      state.unitCode = visibleUserUnits[0].code;
    }
  } else if (isRestore && opts.unitCode && state.units.some(u => u.code === opts.unitCode)) {
    state.unitCode = opts.unitCode;
  } else {
    state.unitCode = state.unitCode || 'CBE';
  }
  if (isRestore && opts.month) {
    state.month = opts.month;
  }

  if (!isRestore) {
    logAuditEvent({
      action: 'SSO_AUTHENTICATED',
      category: 'AUTH_SSO',
      details: `User authenticated via ${state.ssoProvider} (Active Directory).`,
      target: `${user.fname} ${user.lname} (${user.email})`,
      severity: 'SUCCESS',
      diff: `Role: ${user.role} | Unit Scope: ${user.unit} | Tenant: sankaraeye.com | JTI: ${state.sessionToken.substring(0, 16)}...`
    });
  }

  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  document.getElementById('embedded-boot-loader')?.remove();
  document.documentElement.classList.remove('is-embedded-portal');
  state.loginTimestamp = (isRestore && opts.loginTimestamp) ? Number(opts.loginTimestamp) : Date.now();
  if (typeof applyCriteriaRuleLabelsToDom === 'function') applyCriteriaRuleLabelsToDom();
  if (typeof updateMoneyUnitButtons === 'function') updateMoneyUnitButtons();



  document.getElementById('user-name-display').textContent = `${user.fname} ${user.lname}`;
  const visibleCount = getVisibleUnitsForUser(user).length;
  const hasAllUnitsAccess = getUserAssignedUnitCodes(user) === null;
  const isMultiOrAll = hasAllUnitsAccess || visibleCount > 1;
  const isNetwork = canUserAccessTab(user, 'network') || isMultiOrAll;
  const uObj = state.units.find(u => u.code === state.unitCode) || state.units[0];
  const scopeDesc = hasAllUnitsAccess ? ('All ' + state.units.length + ' Units') : (visibleCount > 1 ? `${visibleCount} Assigned Units` : (uObj ? uObj.name : state.unitCode));
  document.getElementById('user-unit-label').textContent = `${roleDisplayNames[user.role] || user.role} • ${scopeDesc}`;
  const manualUrl = user.role === 'unit_head' ? 'user-manual.html?role=unit_head' : 'user-manual.html';
  ['sidebar-manual-link', 'sidebar-manual-link-collapsed', 'mobile-manual-link'].forEach(id => {
    const lnk = document.getElementById(id);
    if (lnk) lnk.setAttribute('href', manualUrl);
  });
  const ssoLbl = document.getElementById('nav-sso-label');
  if (ssoLbl) ssoLbl.textContent = state.ssoProvider.includes('Entra') ? 'Entra ID' : 'OneID';
  updatePlannerNavCount(user);
  const assignBtn = document.getElementById('btn-assign-directive');
  if (assignBtn) assignBtn.classList.toggle('hidden', user.role === 'unit_head' || user.role === 'auditor' || user.role === 'custom');
  const dirFilterWrap = document.getElementById('dir-unit-filter');
  if (dirFilterWrap) dirFilterWrap.classList.toggle('hidden', !isMultiOrAll);

  // Show identical executive top-bar shell for ALL users (single-unit users see locked unit pill)
  const unitWrap = document.getElementById('nav-unit-wrap');
  const unitSel = document.getElementById('nav-unit-select');
  if (unitWrap) {
    unitWrap.classList.remove('hidden');
    unitWrap.classList.add('flex');
  }
  const isSA = isSuperAdminUser(user);
  const canAccessRestrictedAdmin = canUserAccessAudit(user);
  GRANULAR_MODULE_TABS.forEach(t => {
    document.getElementById('tab-' + t)?.classList.toggle('hidden', !canUserAccessTab(user, t));
  });
  document.getElementById('tab-admin').classList.toggle('hidden', !isSA);
  document.getElementById('tab-users').classList.toggle('hidden', !canAccessRestrictedAdmin);
  document.getElementById('tab-audit').classList.toggle('hidden', !canAccessRestrictedAdmin);
  const b6yTab = document.getElementById('tab-backend6y');
  if (b6yTab) b6yTab.classList.toggle('hidden', !canAccessRestrictedAdmin);
  const mobTrackerBtn = document.getElementById('mobile-btn-planner');
  if (mobTrackerBtn) mobTrackerBtn.classList.toggle('hidden', !canUserAccessTab(user, 'planner'));
  const mobDiscBtn = document.getElementById('mobile-btn-discussions');
  if (mobDiscBtn) mobDiscBtn.classList.toggle('hidden', !canUserAccessTab(user, 'discussions'));
  const bpShareBtn = document.getElementById('bp-share-from-unit-btn');
  if (bpShareBtn) bpShareBtn.classList.toggle('hidden', !canUserAccessTab(user, 'entry'));
  if (typeof updateBharathPlannerNavCount === 'function') updateBharathPlannerNavCount(user);
  if (typeof updateFocusAreasGapBadge === 'function') updateFocusAreasGapBadge();
  if (typeof updateLiveSyncUiStatus === 'function') updateLiveSyncUiStatus();

  populateUnitDropdowns();
  populateDirectiveFilterUnits();
  if (unitSel) {
    if (isMultiOrAll && (state.tab === 'network' || state.tab === 'kpi' || state.tab === 'focus') && [...unitSel.options].some(o => o.value === 'ALL')) {
      unitSel.value = 'ALL';
    } else if ([...unitSel.options].some(o => o.value === state.unitCode)) {
      unitSel.value = state.unitCode;
    }
    unitSel.disabled = !isMultiOrAll;
    unitSel.classList.toggle('cursor-pointer', isMultiOrAll);
    unitSel.classList.toggle('cursor-default', !isMultiOrAll);
    unitSel.title = isMultiOrAll ? 'Switch Hospital Unit' : 'Assigned Hospital Unit';
  }

  ensureRealtimeMonthOption();
  if (typeof changeFYFilter === 'function' && document.getElementById('fy-select')) {
    const fyEl = document.getElementById('fy-select');
    const ptEl = document.getElementById('period-type-select');
    const mEl = document.getElementById('month-select');
    const rollupRestore = typeof parsePeriodRollup === 'function' ? parsePeriodRollup(state.month) : null;
    const restoredFy = rollupRestore ? rollupRestore.fy : getFYFromMonth(state.month, '');
    if (fyEl && restoredFy && [...fyEl.options].some(o => o.value === restoredFy)) fyEl.value = restoredFy;
    const restoredType = rollupRestore
      ? (rollupRestore.code === 'ALL'
          ? 'YEARLY'
          : rollupRestore.code === 'YTD'
          ? 'YTD'
          : ['H1', 'H2'].includes(rollupRestore.code)
          ? 'HALF_YEARLY'
          : 'QUARTERLY')
      : 'MONTHLY';
    if (ptEl) ptEl.value = restoredType;
    if (mEl && ptEl && fyEl) {
      mEl.innerHTML = getSubPeriodOptionsHTML(restoredType, fyEl.value || 'FY26-27');
      if ([...mEl.options].some(o => o.value === state.month)) mEl.value = state.month;
    }
    const dispLbl = typeof formatPeriodDisplayLabel === 'function' ? formatPeriodDisplayLabel(state.month) : state.month;
    document.querySelectorAll('.month-lbl').forEach(el => el.textContent = dispLbl);
  }
  renderSubmissionReminderBanner();
  updateB6YFlagBadge();
  if (canUserAccessAudit(user) && state.config && state.config.linkedSheetAutoSync && state.config.linkedSheetUrl && typeof toggleLiveSheetAutoSync === 'function') {
    toggleLiveSheetAutoSync(true, true);
  }

  // Default post-login landing page respecting Super Admin module permissions
  const validTabs = ['network','kpi','forecast','focus','review','entry','planner','bharath_planner','discussions','practices','org','users','audit','backend6y','admin'];
  let targetTab = getDefaultLandingTabForUser(user);
  if (isRestore && opts && opts.tab && validTabs.includes(opts.tab) && canUserAccessTab(user, opts.tab)) {
    targetTab = opts.tab;
  }
  switchTab(targetTab);
  saveActiveSession();
}

function toggleLandingLoginCard(forceOpen) {
  const pop = document.getElementById('landing-login-popover');
  const btn = document.getElementById('landing-login-toggle-btn');
  if (!pop) return;
  const currentlyOpen = pop.classList.contains('is-open');
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen;
  pop.classList.toggle('is-open', shouldOpen);
  if (btn) {
    btn.classList.toggle('bg-teal-50', shouldOpen);
    btn.classList.toggle('ring-2', shouldOpen);
    btn.classList.toggle('ring-[#0F4C5C]/25', shouldOpen);
  }
  if (shouldOpen) {
    resetLoginSubmitState();
    const emailInp = document.getElementById('login-email');
    setTimeout(() => {
      if (emailInp) emailInp.focus();
    }, 80);
  }
}

function handleLandingBackdropClick(e) {
  const pop = document.getElementById('landing-login-popover');
  if (!pop || !pop.classList.contains('is-open')) return;
  if (e.target.closest('#landing-login-popover') || e.target.closest('#landing-login-toggle-btn') || e.target.closest('[data-open-login]')) return;
  toggleLandingLoginCard(false);
}

function getSuperAdminContactEmails() {
  const cfg = state.config || DEFAULT_CONFIG;
  const rawPrimary = (cfg.superAdminEmail || '').trim();
  const primary = (!rawPrimary || rawPrimary === 'otp@sankaraeye.com') ? 'is.support@sankaraeye.com' : rawPrimary;
  const cc = (cfg.superAdminCcEmail !== undefined ? cfg.superAdminCcEmail : 'saurabhrai@sankaraeye.com').trim();
  return { primary, cc };
}

function toggleForgotPwdHelp(forceOpen) {
  const panel = document.getElementById('forgot-pwd-panel');
  const statusEl = document.getElementById('forgot-pwd-status');

  if (!panel) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !shouldOpen);

  if (!shouldOpen && statusEl) {
    statusEl.textContent = '';
    statusEl.classList.add('hidden');
  }
}

function submitForgotPwdRequest() {
  const entered = (document.getElementById('login-email')?.value || '').trim();
  const statusEl = document.getElementById('forgot-pwd-status');
  const targetLabel = entered || prompt('Enter your Sankara Email or Employee ID for password reset:') || '';
  if (!targetLabel.trim()) return;
  const cleanTarget = targetLabel.trim();
  if (!Array.isArray(state.pwdResetRequests)) state.pwdResetRequests = [];
  const reqId = 'PWD-' + Math.floor(10000 + Math.random() * 90000);
  state.pwdResetRequests.unshift({
    id: reqId,
    userIdentifier: cleanTarget,
    requestedAt: new Date().toISOString(),
    status: 'Open'
  });
  if (state.pwdResetRequests.length > 200) state.pwdResetRequests.length = 200;
  saveState(true);
  logAuditEvent({
    action: 'PASSWORD_RESET_TICKET_LOGGED',
    category: 'AUTH_SSO',
    details: `In-app password reset ticket ${reqId} logged for "${cleanTarget}" for Super Admin review.`,
    target: cleanTarget,
    severity: 'WARNING'
  });
  if (statusEl) {
    statusEl.className = 'text-[10.5px] font-bold text-emerald-700';
    statusEl.textContent = `Reset ticket ${reqId} submitted to Super Admin.`;
    statusEl.classList.remove('hidden');
  }
}

async function parseApiJsonResponse(resp) {
  const txt = await resp.text();
  if (!txt || !txt.trim()) {
    return { ok: false, error: `Server returned HTTP ${resp.status} with an empty response. (Static hosts like Netlify/GitHub Pages do not run Node.js SMTP; use the Node server or a serverless function.)` };
  }
  try {
    return JSON.parse(txt);
  } catch (e) {
    return { ok: false, error: `Unexpected server response (HTTP ${resp.status}). Static hosting cannot run Node.js SMTP directly.` };
  }
}

async function sendForgotPwdOtpSmtp() {
  const entered = (document.getElementById('login-email')?.value || '').trim();
  const statusEl = document.getElementById('forgot-pwd-status');
  const otpBox = document.getElementById('forgot-otp-box');
  if (!entered) {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-amber-700';
      statusEl.textContent = 'Enter your Sankara Email or Employee ID above first.';
      statusEl.classList.remove('hidden');
    }
    return;
  }
  if (!isHttpServerRuntime()) {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-amber-700';
      statusEl.textContent = 'SMTP OTP requires the Node server runtime. Use "Log Reset Ticket & Email IT Support" below.';
      statusEl.classList.remove('hidden');
    }
    return;
  }
  try {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-teal-800';
      statusEl.textContent = 'Sending 6-digit OTP via SMTP...';
      statusEl.classList.remove('hidden');
    }
    const resp = await fetch(getAppApiUrl('api/auth/forgot-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: entered })
    });
    const json = await parseApiJsonResponse(resp);
    if (!resp.ok || !json.ok) {
      if (statusEl) {
        statusEl.className = 'text-[10.5px] font-bold text-rose-700';
        statusEl.textContent = json.error || 'Could not send OTP via SMTP. Use IT Support ticket below.';
        statusEl.classList.remove('hidden');
      }
      return;
    }
    if (otpBox) otpBox.classList.remove('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-emerald-700';
      statusEl.textContent = `OTP sent to ${json.emailMasked} (valid ${json.expiresInMin || 15} mins).`;
      statusEl.classList.remove('hidden');
    }
  } catch (err) {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-rose-700';
      statusEl.textContent = 'SMTP request failed: ' + err.message;
      statusEl.classList.remove('hidden');
    }
  }
}

async function verifyForgotPwdOtpSmtp() {
  const entered = (document.getElementById('login-email')?.value || '').trim();
  const otp = (document.getElementById('forgot-otp-code')?.value || '').trim();
  const newPassword = document.getElementById('forgot-otp-newpwd')?.value || '';
  const statusEl = document.getElementById('forgot-pwd-status');
  if (!entered || !otp || newPassword.length < 6) {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-amber-700';
      statusEl.textContent = 'Enter the 6-digit OTP and a new password (min 6 characters).';
      statusEl.classList.remove('hidden');
    }
    return;
  }
  try {
    const resp = await fetch(getAppApiUrl('api/auth/reset-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: entered, otp, newPassword })
    });
    const json = await parseApiJsonResponse(resp);
    if (!resp.ok || !json.ok) {
      if (statusEl) {
        statusEl.className = 'text-[10.5px] font-bold text-rose-700';
        statusEl.textContent = json.error || 'OTP verification failed.';
        statusEl.classList.remove('hidden');
      }
      return;
    }
    const localU = (state.users || []).find(u => u && ((u.email || '').toLowerCase() === entered.toLowerCase() || (u.empId || '').toLowerCase() === entered.toLowerCase()));
    if (localU) { localU.pwd = newPassword; persistStateToLocalStorage(); }
    document.getElementById('forgot-otp-box')?.classList.add('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-emerald-700';
      statusEl.textContent = json.message || 'Password updated! You can now log in.';
      statusEl.classList.remove('hidden');
    }
  } catch (err) {
    if (statusEl) {
      statusEl.className = 'text-[10.5px] font-bold text-rose-700';
      statusEl.textContent = 'Reset failed: ' + err.message;
      statusEl.classList.remove('hidden');
    }
  }
}

function openChangePasswordModal() {
  if (!state.currentUser) return;
  ['chg-pwd-current', 'chg-pwd-new', 'chg-pwd-confirm'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const st = document.getElementById('chg-pwd-status');
  if (st) { st.textContent = ''; st.classList.add('hidden'); }
  openModal('change-password-modal');
}

async function submitChangePassword() {
  const u = state.currentUser;
  if (!u) return;
  const cur = document.getElementById('chg-pwd-current')?.value || '';
  const nw = document.getElementById('chg-pwd-new')?.value || '';
  const cf = document.getElementById('chg-pwd-confirm')?.value || '';
  const st = document.getElementById('chg-pwd-status');
  const showSt = (cls, msg) => {
    if (!st) return;
    st.className = 'text-[11px] font-bold ' + cls;
    st.textContent = msg;
    st.classList.remove('hidden');
  };
  if (!cur || nw.length < 6) {
    showSt('text-rose-700', 'Enter current password and a new password (min 6 characters).');
    return;
  }
  if (nw !== cf) {
    showSt('text-rose-700', 'New password and confirmation do not match.');
    return;
  }
  if (isHttpServerRuntime()) {
    try {
      const resp = await fetch(getAppApiUrl('api/auth/change-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: u.id, email: u.email, currentPassword: cur, newPassword: nw })
      });
      const json = await parseApiJsonResponse(resp);
      if (!resp.ok || !json.ok) {
        showSt('text-rose-700', json.error || 'Could not change password.');
        return;
      }
      u.pwd = nw;
      const target = (state.users || []).find(x => x && x.id === u.id);
      if (target) target.pwd = nw;
      persistStateToLocalStorage();
      closeModal('change-password-modal');
      showToast(json.emailSent ? 'Password changed & confirmation email sent via SMTP!' : 'Password changed successfully!');
      return;
    } catch (err) {
      showSt('text-rose-700', 'Server error: ' + err.message);
      return;
    }
  }
  const target = (state.users || []).find(x => x && x.id === u.id);
  if (!target || cur !== (target.pwd || 'Welcome@123')) {
    showSt('text-rose-700', 'Current password is incorrect.');
    return;
  }
  target.pwd = nw;
  u.pwd = nw;
  saveState(true);
  closeModal('change-password-modal');
  showToast('Password changed successfully!');
}

function applySmtpPreset(kind) {
  const hostEl = document.getElementById('sa-smtp-host');
  const portEl = document.getElementById('sa-smtp-port');
  const secEl = document.getElementById('sa-smtp-secure');
  const userEl = document.getElementById('sa-smtp-user');
  const fromEl = document.getElementById('sa-smtp-from');
  if (kind === 'zoho_in') {
    if (hostEl) hostEl.value = 'smtp.zoho.in';
    if (portEl) portEl.value = '465';
    if (secEl) secEl.value = 'true';
    if (userEl && !userEl.value) userEl.value = 'is.support@sankaraeye.com';
    if (fromEl && !fromEl.value) fromEl.value = 'Sankara IT Support <is.support@sankaraeye.com>';
  } else if (kind === 'zoho_com') {
    if (hostEl) hostEl.value = 'smtp.zoho.com';
    if (portEl) portEl.value = '465';
    if (secEl) secEl.value = 'true';
    if (userEl && !userEl.value) userEl.value = 'is.support@sankaraeye.com';
    if (fromEl && !fromEl.value) fromEl.value = 'Sankara IT Support <is.support@sankaraeye.com>';
  } else if (kind === 'm365') {
    if (hostEl) hostEl.value = 'smtp.office365.com';
    if (portEl) portEl.value = '587';
    if (secEl) secEl.value = 'false';
  }
  showToast('SMTP preset applied! Enter your password and click Save SMTP Settings.');
}

function saveSmtpConfig() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can configure SMTP.');
    return;
  }
  if (!state.config) state.config = { ...DEFAULT_CONFIG };
  const typedPass = document.getElementById('sa-smtp-pass')?.value || '';
  state.config.smtp = {
    host: (document.getElementById('sa-smtp-host')?.value || '').trim() || 'smtp.zoho.com',
    port: Number(document.getElementById('sa-smtp-port')?.value || 465),
    secure: document.getElementById('sa-smtp-secure')?.value !== 'false',
    user: (document.getElementById('sa-smtp-user')?.value || '').trim() || 'is.support@sankaraeye.com',
    pass: typedPass,
    from: (document.getElementById('sa-smtp-from')?.value || '').trim() || 'Sankara IT Support <is.support@sankaraeye.com>'
  };
  saveState(true);
  const st = document.getElementById('sa-smtp-status');
  if (st) {
    st.className = 'text-xs font-bold text-emerald-700';
    st.textContent = 'SMTP settings saved! Click "Send Test Email" to verify connectivity.';
    st.classList.remove('hidden');
  }
  showToast('SMTP Email settings saved!');
}

async function testSmtpConfig() {
  if (!isSuperAdminUser(state.currentUser)) return;
  const st = document.getElementById('sa-smtp-status');
  const typedPass = (document.getElementById('sa-smtp-pass')?.value || '').trim();
  const rawHost = (document.getElementById('sa-smtp-host')?.value || '').trim() || 'smtp.zoho.com';
  const rawUser = (document.getElementById('sa-smtp-user')?.value || '').trim() || 'is.support@sankaraeye.com';
  const smtp = {
    host: (rawHost === 'smtp.zoho.in' && rawUser.toLowerCase() === 'is.support@sankaraeye.com') ? 'smtp.zoho.com' : rawHost,
    port: Number(document.getElementById('sa-smtp-port')?.value || 465),
    secure: document.getElementById('sa-smtp-secure')?.value !== 'false',
    user: rawUser,
    ...(typedPass ? { pass: typedPass } : {}),
    from: (document.getElementById('sa-smtp-from')?.value || '').trim() || 'Sankara IT Support <is.support@sankaraeye.com>'
  };
  const to = prompt('Enter recipient email address for SMTP test:', state.currentUser?.email || 'is.support@sankaraeye.com');
  if (!to) return;
  if (st) {
    st.className = 'text-xs font-bold text-teal-700';
    st.textContent = `Testing SMTP connection to ${smtp.host}:${smtp.port}...`;
    st.classList.remove('hidden');
  }
  try {
    const resp = await fetch(getAppApiUrl('api/smtp/test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, smtp })
    });
    const json = await parseApiJsonResponse(resp);
    if (!resp.ok || !json.ok) {
      if (st) {
        st.className = 'text-xs font-bold text-rose-700';
        st.textContent = 'SMTP Test Failed: ' + (json.error || 'Unknown error');
      }
      return;
    }
    if (st) {
      st.className = 'text-xs font-bold text-emerald-700';
      st.textContent = `Test email sent successfully to ${json.to} via ${json.host}:${json.port}!`;
    }
  } catch (err) {
    if (st) {
      st.className = 'text-xs font-bold text-rose-700';
      st.textContent = 'SMTP Test Error: ' + err.message;
    }
  }
}

function getNotificationPolicy() {
  const cfg = state.config || DEFAULT_CONFIG;
  const pol = cfg.notificationPolicy || DEFAULT_CONFIG.notificationPolicy || {};
  return {
    enabled: pol.enabled !== false,
    allowPresident: pol.allowPresident !== false,
    allowLeadership: !!pol.allowLeadership,
    allowSelective: pol.allowSelective !== false
  };
}

function canUserSendNotifications(u) {
  if (!u) return false;
  const pol = getNotificationPolicy();
  if (!pol.enabled) return false;
  if (isSuperAdminUser(u)) return true;
  if (u.role === 'president' && pol.allowPresident) return true;
  if ((u.role === 'leadership' || u.role === 'executive') && pol.allowLeadership) return true;
  return !!u.canSendNotifications;
}

function getNotificationsForUser(u) {
  const list = Array.isArray(state.notifications) ? state.notifications : [];
  if (!u) return [];
  const pol = getNotificationPolicy();
  if (!pol.enabled && !isSuperAdminUser(u)) return [];
  return list.filter(n => {
    if (!n) return false;
    if (n.targetMode === 'ALL') return true;
    if (n.targetMode === 'ROLES') return Array.isArray(n.targetRoles) && n.targetRoles.includes(u.role);
    if (n.targetMode === 'USERS') return Array.isArray(n.targetUserIds) && n.targetUserIds.includes(u.id);
    return false;
  });
}

function updateNotificationBellBadge() {
  const u = state.currentUser;
  const badge = document.getElementById('nav-notify-badge');
  const mobBadge = document.getElementById('mobile-notify-badge');
  const btn = document.getElementById('nav-notify-btn');
  const pol = getNotificationPolicy();
  if (btn) btn.classList.toggle('hidden', !u || (!pol.enabled && !isSuperAdminUser(u)));
  if (!u) return;
  const mine = getNotificationsForUser(u);
  const unread = mine.filter(n => !Array.isArray(n.readBy) || !n.readBy.includes(u.id)).length;
  [badge, mobBadge].forEach(el => {
    if (!el) return;
    el.textContent = unread > 99 ? '99+' : String(unread);
    el.classList.toggle('hidden', unread === 0);
  });
  const inboxPill = document.getElementById('notif-inbox-unread-pill');
  if (inboxPill) inboxPill.textContent = String(unread);
}

function openNotificationsModal(initialTab) {
  if (!state.currentUser) return;
  const canSend = canUserSendNotifications(state.currentUser);
  const composeBtn = document.getElementById('notif-tab-compose');
  if (composeBtn) composeBtn.classList.toggle('hidden', !canSend);
  const targetSel = document.getElementById('notif-target-mode');
  if (targetSel) {
    const pol = getNotificationPolicy();
    const usersOpt = targetSel.querySelector('option[value="USERS"]');
    if (usersOpt) usersOpt.disabled = !pol.allowSelective && !isSuperAdminUser(state.currentUser);
  }
  switchNotificationsModalTab(initialTab === 'compose' && canSend ? 'compose' : 'inbox');
  openModal('notifications-modal');
}

function switchNotificationsModalTab(tab) {
  const isCompose = tab === 'compose' && canUserSendNotifications(state.currentUser);
  const inboxPane = document.getElementById('notif-pane-inbox');
  const composePane = document.getElementById('notif-pane-compose');
  const inboxBtn = document.getElementById('notif-tab-inbox');
  const composeBtn = document.getElementById('notif-tab-compose');
  const markAllBtn = document.getElementById('notif-mark-all-btn');
  if (inboxPane) inboxPane.classList.toggle('hidden', isCompose);
  if (composePane) composePane.classList.toggle('hidden', !isCompose);
  if (markAllBtn) markAllBtn.classList.toggle('hidden', isCompose);
  if (inboxBtn) {
    inboxBtn.className = !isCompose
      ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#0F4C5C] text-white transition'
      : 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
  }
  if (composeBtn) {
    composeBtn.className = isCompose
      ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#D96B0C] text-white transition'
      : 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-100 text-slate-700 hover:bg-orange-50 hover:text-orange-700 transition';
  }
  if (isCompose) {
    onNotifTargetModeChange();
    renderNotifSelectiveUsersList();
  } else {
    renderNotificationsInbox();
  }
}

function renderNotificationsInbox() {
  const box = document.getElementById('notif-pane-inbox');
  if (!box || !state.currentUser) return;
  const uid = state.currentUser.id;
  const mine = getNotificationsForUser(state.currentUser);
  if (mine.length === 0) {
    box.innerHTML = `<div class="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 font-semibold">No notifications or reminders in your inbox yet.</div>`;
    updateNotificationBellBadge();
    return;
  }
  box.innerHTML = mine.map(n => {
    const isRead = Array.isArray(n.readBy) && n.readBy.includes(uid);
    const isUrgent = n.priority === 'URGENT';
    const dt = n.createdAt ? new Date(n.createdAt).toLocaleString() : '';
    const scopeLbl = n.targetMode === 'ALL' ? 'All Users' : n.targetMode === 'ROLES' ? `Roles: ${(n.targetRoles || []).join(', ')}` : `Selective (${(n.targetUserIds || []).length} users)`;
    return `
      <div class="rounded-2xl border ${isRead ? 'border-slate-200 bg-white' : isUrgent ? 'border-rose-300 bg-rose-50/50' : 'border-teal-300 bg-teal-50/40'} p-3.5 space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${!isRead ? '<span class="w-2 h-2 rounded-full bg-rose-600 inline-block"></span>' : ''}
            <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${isUrgent ? 'bg-rose-100 text-rose-800' : 'bg-teal-100 text-teal-800'}">${isUrgent ? 'Urgent' : 'Reminder'}</span>
            <span class="text-[10px] font-bold text-slate-500">${escSlideHtml(scopeLbl)}</span>
          </div>
          <span class="text-[10px] text-slate-400 font-semibold shrink-0">${escSlideHtml(dt)}</span>
        </div>
        <div class="text-xs font-extrabold text-slate-900">${escSlideHtml(n.subject || '')}</div>
        <div class="text-[11.5px] text-slate-700 whitespace-pre-line leading-relaxed">${escSlideHtml(n.message || '')}</div>
        <div class="flex items-center justify-between pt-1 text-[10.5px] text-slate-500">
          <span>From: <strong class="text-slate-700">${escSlideHtml(n.senderName || 'Governance')}</strong> (${escSlideHtml(n.senderRoleLabel || '')})</span>
          ${!isRead ? `<button type="button" onclick="markNotificationRead('${escSlideHtml(n.id)}')" class="font-bold text-teal-700 hover:underline">Mark read</button>` : '<span class="text-slate-400 font-semibold">Read</span>'}
        </div>
      </div>
    `;
  }).join('');
  updateNotificationBellBadge();
}

function markNotificationRead(id) {
  if (!state.currentUser || !Array.isArray(state.notifications)) return;
  const item = state.notifications.find(n => n && n.id === id);
  if (!item) return;
  if (!Array.isArray(item.readBy)) item.readBy = [];
  if (!item.readBy.includes(state.currentUser.id)) {
    item.readBy.push(state.currentUser.id);
    saveState(true);
  }
  renderNotificationsInbox();
}

function markAllNotificationsRead() {
  if (!state.currentUser || !Array.isArray(state.notifications)) return;
  const uid = state.currentUser.id;
  let changed = false;
  getNotificationsForUser(state.currentUser).forEach(n => {
    if (!Array.isArray(n.readBy)) n.readBy = [];
    if (!n.readBy.includes(uid)) {
      n.readBy.push(uid);
      changed = true;
    }
  });
  if (changed) saveState(true);
  renderNotificationsInbox();
}

function onNotifTargetModeChange() {
  const mode = document.getElementById('notif-target-mode')?.value || 'ALL';
  const rolesBox = document.getElementById('notif-roles-picker');
  const usersBox = document.getElementById('notif-users-picker');
  if (rolesBox) rolesBox.classList.toggle('hidden', mode !== 'ROLES');
  if (usersBox) usersBox.classList.toggle('hidden', mode !== 'USERS');
}

function renderNotifSelectiveUsersList() {
  const listEl = document.getElementById('notif-users-list');
  if (!listEl) return;
  const q = (document.getElementById('notif-user-search')?.value || '').trim().toLowerCase();
  const prevChecked = new Set([...document.querySelectorAll('.notif-user-cb:checked')].map(el => el.value));
  const users = (state.users || []).filter(u => u && u.status !== 'Inactive' && (!q ||
    (u.name || '').toLowerCase().includes(q) ||
    (u.email || '').toLowerCase().includes(q) ||
    (u.unit || '').toLowerCase().includes(q) ||
    (u.role || '').toLowerCase().includes(q)));
  listEl.innerHTML = users.map(u => `
    <label class="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] cursor-pointer hover:border-teal-300">
      <input type="checkbox" class="notif-user-cb w-3.5 h-3.5 text-teal-600 rounded" value="${escSlideHtml(u.id)}" ${prevChecked.has(u.id) ? 'checked' : ''} onchange="updateNotifSelectedUsersCount()">
      <span class="truncate"><strong class="text-slate-800">${escSlideHtml(u.name || u.email)}</strong> <span class="text-slate-400">(${escSlideHtml(u.unit || u.role || '')})</span></span>
    </label>
  `).join('');
  updateNotifSelectedUsersCount();
}

function updateNotifSelectedUsersCount() {
  const cnt = document.querySelectorAll('.notif-user-cb:checked').length;
  const el = document.getElementById('notif-selected-users-count');
  if (el) el.textContent = String(cnt);
}

function toggleAllNotifUsers(checked) {
  document.querySelectorAll('.notif-user-cb').forEach(cb => { cb.checked = !!checked; });
  updateNotifSelectedUsersCount();
}

function applyNotifTemplate(kind) {
  const subj = document.getElementById('notif-subject');
  const msg = document.getElementById('notif-message');
  const m = state.month || 'Current Month';
  if (kind === 'DATA_SUBMIT') {
    if (subj) subj.value = `Reminder: Please Submit Monthly KPI & Action Plan Data (${m})`;
    if (msg) msg.value = `Dear Unit Heads & Teams,\n\nKindly complete and submit your Monthly KPI actuals, What Went Well / What Went Wrong commentary, and Action Plans for ${m} at the earliest.\n\nRegards,\n${state.currentUser?.name || 'Governance Office'}`;
  } else if (kind === 'ACTION_PLAN') {
    if (subj) subj.value = `Action Plan Closure & Status Update Required (${m})`;
    if (msg) msg.value = `Dear Team,\n\nPlease review your open Action Plans in the Tasks & Action Tracker and update their current progress / submit completed plans for review.\n\nRegards,\n${state.currentUser?.name || 'Governance Office'}`;
  } else if (kind === 'REVIEW_MEET') {
    if (subj) subj.value = `Monthly Performance Review Deck Readiness (${m})`;
    if (msg) msg.value = `Dear Unit Heads,\n\nPlease verify your 6-Slide Unit Review deck and ensure all figures and setbacks are updated ahead of the monthly governance review.\n\nRegards,\n${state.currentUser?.name || 'Governance Office'}`;
  }
}

function sendPlatformNotification() {
  if (!canUserSendNotifications(state.currentUser)) {
    showToast('Permission Denied: Super Admin policy restricts sending notifications.');
    return;
  }
  const mode = document.getElementById('notif-target-mode')?.value || 'ALL';
  const priority = document.getElementById('notif-priority')?.value || 'NORMAL';
  const subject = (document.getElementById('notif-subject')?.value || '').trim();
  const message = (document.getElementById('notif-message')?.value || '').trim();
  if (!subject || !message) {
    alert('Please enter both Subject and Message.');
    return;
  }
  const targetRoles = [...document.querySelectorAll('.notif-role-cb:checked')].map(el => el.value);
  const targetUserIds = [...document.querySelectorAll('.notif-user-cb:checked')].map(el => el.value);
  if (mode === 'ROLES' && targetRoles.length === 0) {
    alert('Select at least one target role.');
    return;
  }
  if (mode === 'USERS' && targetUserIds.length === 0) {
    alert('Select at least one recipient user.');
    return;
  }

  if (!Array.isArray(state.notifications)) state.notifications = [];
  const notif = {
    id: 'NTF-' + Date.now().toString(36).toUpperCase(),
    subject,
    message,
    priority,
    targetMode: mode,
    targetRoles: mode === 'ROLES' ? targetRoles : [],
    targetUserIds: mode === 'USERS' ? targetUserIds : [],
    senderId: state.currentUser.id,
    senderName: state.currentUser.name || state.currentUser.email,
    senderRoleLabel: state.currentUser.roleLabel || state.currentUser.role || 'Admin',
    createdAt: new Date().toISOString(),
    readBy: [state.currentUser.id]
  };
  state.notifications.unshift(notif);
  if (state.notifications.length > 250) state.notifications.length = 250;
  saveState(true);
  updateNotificationBellBadge();

  logAuditEvent({
    action: 'PLATFORM_NOTIFICATION_SENT',
    category: 'GOVERNANCE_ALERT',
    details: `Notification "${subject}" sent (${mode}${mode === 'ROLES' ? ': ' + targetRoles.join(',') : mode === 'USERS' ? ': ' + targetUserIds.length + ' users' : ''}).`,
    target: mode,
    severity: priority === 'URGENT' ? 'WARNING' : 'INFO'
  });

  if (document.getElementById('notif-also-email')?.checked) {
    const recipients = (state.users || []).filter(u => {
      if (!u || u.status === 'Inactive' || !u.email) return false;
      if (mode === 'ALL') return true;
      if (mode === 'ROLES') return targetRoles.includes(u.role);
      if (mode === 'USERS') return targetUserIds.includes(u.id);
      return false;
    }).map(u => u.email);
    if (recipients.length > 0) {
      if (isHttpServerRuntime()) {
        fetch(getAppApiUrl('api/notify-email'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'BROADCAST',
            subject,
            message,
            priority,
            recipients,
            actorName: state.currentUser ? `${state.currentUser.fname || ''} ${state.currentUser.lname || ''}`.trim() : 'Governance Office',
          }),
        })
          .then(r => r.json())
          .then(d => {
            if (d && d.ok) showToast(`Email broadcast queued via SMTP to ${recipients.length} recipient(s).`);
          })
          .catch(() => {});
      } else {
        const mailHref = `mailto:?bcc=${encodeURIComponent(recipients.join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
        try { window.location.href = mailHref; } catch (e) {}
      }
    }
  }

  document.getElementById('notif-subject').value = '';
  document.getElementById('notif-message').value = '';
  showToast('Notification dispatched to selected recipients!');
  switchNotificationsModalTab('inbox');
}

function dispatchOpExSmtpNotification(eventType, payload) {
  try {
    if (!isHttpServerRuntime()) return;
    fetch(getAppApiUrl('api/notify-email'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, ...(payload || {}) }),
    }).catch(() => {});
  } catch (e) {}
}

function saveNotificationGovernanceConfig() {
  if (!isSuperAdminUser(state.currentUser)) {
    showToast('Permission Denied: Only Super Admin can update Notification Governance.');
    return;
  }
  if (!state.config) state.config = { ...DEFAULT_CONFIG };
  state.config.notificationPolicy = {
    enabled: !!document.getElementById('sa-notif-enabled')?.checked,
    allowPresident: !!document.getElementById('sa-notif-allow-president')?.checked,
    allowLeadership: !!document.getElementById('sa-notif-allow-leadership')?.checked,
    allowSelective: !!document.getElementById('sa-notif-allow-selective')?.checked
  };
  saveState(true);
  updateNotificationBellBadge();
  logAuditEvent({
    action: 'NOTIFICATION_POLICY_UPDATED',
    category: 'SYSTEM_CONFIG',
    details: `Super Admin updated Notification Governance (enabled=${state.config.notificationPolicy.enabled}, president=${state.config.notificationPolicy.allowPresident}, leadership=${state.config.notificationPolicy.allowLeadership}, selective=${state.config.notificationPolicy.allowSelective}).`,
    target: 'Notification Governance',
    severity: 'INFO'
  });
  showToast('Notification Governance Policy saved!');
}

function renderPwdResetQueue() {
  const listEl = document.getElementById('sa-pwd-reset-list');
  const cntEl = document.getElementById('sa-pwd-reset-count');
  if (!listEl) return;
  const reqs = Array.isArray(state.pwdResetRequests) ? state.pwdResetRequests : [];
  const openCnt = reqs.filter(r => r && r.status !== 'Resolved').length;
  if (cntEl) cntEl.textContent = `${openCnt} Open`;
  if (reqs.length === 0) {
    listEl.innerHTML = `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center text-slate-500 font-semibold">No password reset tickets logged yet.</div>`;
    return;
  }
  listEl.innerHTML = reqs.slice(0, 30).map(r => {
    const isResolved = r.status === 'Resolved';
    const dt = r.requestedAt ? new Date(r.requestedAt).toLocaleString() : '';
    return `
      <div class="rounded-xl border ${isResolved ? 'border-slate-200 bg-slate-50/70' : 'border-amber-200 bg-amber-50/40'} p-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-extrabold text-slate-900 truncate">${escSlideHtml(r.id)} &bull; ${escSlideHtml(r.userIdentifier)}</div>
          <div class="text-[10.5px] text-slate-500">To: ${escSlideHtml(r.routedTo)} &bull; ${escSlideHtml(dt)}</div>
        </div>
        ${isResolved
          ? '<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full shrink-0">Resolved</span>'
          : `<button type="button" onclick="resolvePwdResetRequest('${escSlideHtml(r.id)}')" class="text-[10.5px] font-extrabold bg-teal-700 hover:bg-teal-800 text-white px-2.5 py-1 rounded-lg shrink-0">Mark Resolved</button>`}
      </div>
    `;
  }).join('');
}

function resolvePwdResetRequest(id) {
  if (!isSuperAdminUser(state.currentUser)) return;
  const req = (state.pwdResetRequests || []).find(r => r && r.id === id);
  if (!req) return;
  req.status = 'Resolved';
  req.resolvedAt = new Date().toISOString();
  req.resolvedBy = state.currentUser.name || state.currentUser.email;
  saveState(true);
  renderPwdResetQueue();
  showToast(`Ticket ${id} marked Resolved.`);
}

function logout(revoked = false) {
  if (state.currentUser) {
    logAuditEvent({
      action: revoked ? 'SESSION_REVOKED' : 'LOGOUT',
      category: 'AUTH_SSO',
      details: revoked ? 'Active SSO session explicitly revoked by user.' : 'User logged out and destroyed session token.',
      target: state.currentUser.email,
      severity: revoked ? 'WARNING' : 'INFO'
    });
  }
  closeModal('sso-session-modal');
  clearActiveSession();
  state.currentUser = null;
  state.sessionToken = null;
  const pwdInp = document.getElementById('login-pwd');
  const al = document.getElementById('login-alert');
  if (pwdInp) pwdInp.value = '';
  if (al) al.classList.add('hidden');
  toggleForgotPwdHelp(false);
  resetLoginSubmitState();
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('login-view').classList.remove('hidden');
  toggleLandingLoginCard(false);
  if (typeof window !== 'undefined' && window.parent !== window && window.location.search.includes('embedded=1')) {
    try { window.parent.postMessage({ type: 'SANKARA_OP_EX_LOGOUT', revoked }, '*'); } catch (e) {}
  }
}

function switchPortalModule() {
  if (typeof window !== 'undefined' && window.parent !== window) {
    try { window.parent.postMessage({ type: 'SANKARA_OP_EX_SWITCH_MODULE' }, '*'); } catch (e) {}
  }
}

function openSSOSessionModal() {
  if (!state.currentUser) return;
  document.getElementById('sess-user-email').textContent = `${state.currentUser.fname} ${state.currentUser.lname} (${state.currentUser.email})`;
  document.getElementById('sess-provider').textContent = state.ssoProvider;
  document.getElementById('sess-token').textContent = state.sessionToken;
  document.getElementById('sess-issued').textContent = new Date().toLocaleTimeString();
  document.getElementById('sess-ip').textContent = state.clientIp;
  const netEl = document.getElementById('sess-network-urls');
  if (netEl) {
    netEl.innerHTML = `<div class="text-slate-600">Current: <strong>${escSlideHtml(window.location.origin)}</strong></div>`;
    if (isHttpServerRuntime() && !staticDbFallbackMode) {
      fetch(getAppApiUrl('api/network-info'), { cache: 'no-store', credentials: 'include' })
        .then(r => r.ok ? r.json() : null)
        .then(info => {
          if (!info || !info.ok) return;
          const rows = [];
          (info.interfaces || []).forEach(it => {
            rows.push(`<div><span class="font-sans font-bold text-slate-600">${escSlideHtml(it.name)}:</span> <span class="select-all font-bold text-teal-800">${escSlideHtml(it.url)}</span></div>`);
          });
          if (info.hostnameUrl) {
            rows.push(`<div><span class="font-sans font-bold text-slate-600">PC Name:</span> <span class="select-all font-bold text-indigo-700">${escSlideHtml(info.hostnameUrl)}</span></div>`);
          }
          if (rows.length > 0) netEl.innerHTML = rows.join('');
        })
        .catch(() => {});
    }
  }
  openModal('sso-session-modal');
}

function openADConfigModal() {
  openModal('ad-config-modal');
}

function triggerADSync() {
  const now = new Date();
  const timeStr = now.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) + ', ' +
                  now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', hour12:true });
  document.getElementById('ad-sync-time').textContent = timeStr;

  logAuditEvent({
    action: 'ACTIVE_DIRECTORY_SYNC',
    category: 'AUTH_SSO',
    details: 'Triggered manual delta synchronization with Active Directory tenant (sankaraeye.com).',
    target: 'Azure Active Directory',
    severity: 'SUCCESS',
    diff: `Synchronized ${state.users.length} accounts across SEF-SG-UnitHeads, SEF-SG-PresidentOffice, and SEF-SG-MHQOperations.`
  });

  closeModal('ad-config-modal');
  showToast('Active Directory synchronized successfully with sankaraeye.com');
}
