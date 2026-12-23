import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { pool, SANKARA_INITIAL_USERS } from './db.js';

export const MASTER_ADMIN_PASSCODE = 'Sankara_Admin@2026';
export const SMTP_ALLOWED_ADMIN_EMAILS = ['saravanan@sankaraeye.com', 'prabhanjan@sankaraeye.com'] as const;

export function isAllowedSmtpAdminEmail(email?: string | null): boolean {
  const clean = String(email || '').trim().toLowerCase();
  return (SMTP_ALLOWED_ADMIN_EMAILS as readonly string[]).includes(clean);
}

export interface RuntimeSmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface RuntimeNotificationConfig {
  bottleneckEnabled: boolean;
  bottleneckCc: string;
  fivesCc: string;
  opExEnabled: boolean;
  opExCc: string;
}

let runtimeSmtpConfig: RuntimeSmtpConfig = {
  enabled: process.env.SMTP_ENABLED !== 'false',
  host: process.env.SMTP_HOST || 'smtp.zoho.com',
  port: parseInt(process.env.SMTP_PORT || '465', 10),
  secure: process.env.SMTP_SECURE === 'false' ? false : true,
  user: process.env.SMTP_USER || 'is.support@sankaraeye.com',
  pass: process.env.SMTP_PASS || '3fKebcsUWLWr',
  from: process.env.SMTP_FROM || '"Sankara Operations Desk" <is.support@sankaraeye.com>'
};

let runtimeNotificationConfig: RuntimeNotificationConfig = {
  bottleneckEnabled: process.env.BOTTLENECK_MAIL_ENABLED !== 'false',
  bottleneckCc: process.env.BOTTLENECK_CC_EMAILS || 'arsh.mishra@sankaraeye.com, prabhanjan@sankaraeye.com',
  fivesCc: process.env.FIVES_CC_EMAILS || '',
  opExEnabled: process.env.OPEX_MAIL_ENABLED !== 'false',
  opExCc: process.env.OPEX_CC_EMAILS || ''
};

let credentialsHydratedOnce = false;

export function parseEmailList(input: any): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : String(input).split(/[,;\n]/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item || '').trim().toLowerCase();
    if (clean && clean.includes('@') && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export async function hydrateCredentialsFromDb(): Promise<void> {
  try {
    const res = await pool.query(
      `SELECT key, value FROM system_credentials WHERE category IN ('smtp', 'notifications')`
    );
    for (const row of res.rows) {
      if (row.key === 'SMTP_ENABLED') runtimeSmtpConfig.enabled = row.value !== 'false';
      if (row.key === 'SMTP_HOST' && row.value) runtimeSmtpConfig.host = row.value;
      if (row.key === 'SMTP_PORT' && row.value) runtimeSmtpConfig.port = parseInt(row.value, 10) || 465;
      if (row.key === 'SMTP_SECURE') runtimeSmtpConfig.secure = row.value === 'true';
      if (row.key === 'SMTP_USER' && row.value) runtimeSmtpConfig.user = row.value;
      if (row.key === 'SMTP_PASS' && row.value) runtimeSmtpConfig.pass = row.value;
      if (row.key === 'SMTP_FROM' && row.value) runtimeSmtpConfig.from = row.value;
      if (row.key === 'BOTTLENECK_MAIL_ENABLED') runtimeNotificationConfig.bottleneckEnabled = row.value !== 'false';
      if (row.key === 'BOTTLENECK_CC_EMAILS') runtimeNotificationConfig.bottleneckCc = row.value;
      if (row.key === 'FIVES_CC_EMAILS') runtimeNotificationConfig.fivesCc = row.value;
      if (row.key === 'OPEX_MAIL_ENABLED') runtimeNotificationConfig.opExEnabled = row.value !== 'false';
      if (row.key === 'OPEX_CC_EMAILS') runtimeNotificationConfig.opExCc = row.value;
    }
  } catch (_) {
    // Graceful fallback when running without PostgreSQL
  } finally {
    credentialsHydratedOnce = true;
  }
}

export async function ensureCredentialsHydrated(): Promise<void> {
  if (!credentialsHydratedOnce) {
    await hydrateCredentialsFromDb();
  }
}

export function getRuntimeSmtpConfig(): RuntimeSmtpConfig {
  return { ...runtimeSmtpConfig };
}

export function getRuntimeNotificationConfig(): RuntimeNotificationConfig {
  return { ...runtimeNotificationConfig };
}

export async function updateRuntimeCredentials(
  smtp: Partial<RuntimeSmtpConfig>,
  notifications?: Partial<RuntimeNotificationConfig>,
  updatedBy = 'prabhanjan@sankaraeye.com'
): Promise<{ smtp: RuntimeSmtpConfig; notifications: RuntimeNotificationConfig }> {
  const nextUser = smtp.user !== undefined ? String(smtp.user).trim() : runtimeSmtpConfig.user;
  runtimeSmtpConfig = {
    enabled: smtp.enabled !== undefined ? (smtp.enabled === true || String(smtp.enabled) === 'true') : runtimeSmtpConfig.enabled,
    host: String(smtp.host || runtimeSmtpConfig.host).trim(),
    port: parseInt(String(smtp.port || runtimeSmtpConfig.port || '465'), 10),
    secure: smtp.secure !== undefined ? (smtp.secure === true || String(smtp.secure) === 'true') : runtimeSmtpConfig.secure,
    user: nextUser,
    pass: String(smtp.pass !== undefined ? smtp.pass : runtimeSmtpConfig.pass).trim(),
    from: String(smtp.from || runtimeSmtpConfig.from || `"Sankara Operations Desk" <${nextUser}>`).trim()
  };

  if (notifications) {
    runtimeNotificationConfig = {
      bottleneckEnabled:
        notifications.bottleneckEnabled !== undefined
          ? Boolean(notifications.bottleneckEnabled)
          : runtimeNotificationConfig.bottleneckEnabled,
      bottleneckCc:
        notifications.bottleneckCc !== undefined
          ? String(notifications.bottleneckCc).trim()
          : runtimeNotificationConfig.bottleneckCc,
      fivesCc:
        notifications.fivesCc !== undefined
          ? String(notifications.fivesCc).trim()
          : runtimeNotificationConfig.fivesCc,
      opExEnabled:
        notifications.opExEnabled !== undefined
          ? Boolean(notifications.opExEnabled)
          : runtimeNotificationConfig.opExEnabled,
      opExCc:
        notifications.opExCc !== undefined
          ? String(notifications.opExCc).trim()
          : runtimeNotificationConfig.opExCc
    };
  }

  process.env.SMTP_ENABLED = String(runtimeSmtpConfig.enabled);
  process.env.SMTP_HOST = runtimeSmtpConfig.host;
  process.env.SMTP_PORT = String(runtimeSmtpConfig.port);
  process.env.SMTP_SECURE = String(runtimeSmtpConfig.secure);
  process.env.SMTP_USER = runtimeSmtpConfig.user;
  process.env.SMTP_PASS = runtimeSmtpConfig.pass;
  process.env.SMTP_FROM = runtimeSmtpConfig.from;
  process.env.BOTTLENECK_MAIL_ENABLED = String(runtimeNotificationConfig.bottleneckEnabled);
  process.env.BOTTLENECK_CC_EMAILS = runtimeNotificationConfig.bottleneckCc;
  process.env.FIVES_CC_EMAILS = runtimeNotificationConfig.fivesCc;
  process.env.OPEX_MAIL_ENABLED = String(runtimeNotificationConfig.opExEnabled);
  process.env.OPEX_CC_EMAILS = runtimeNotificationConfig.opExCc;

  try {
    const credsToSave: Array<[string, string, string, string]> = [
      ['SMTP_ENABLED', String(runtimeSmtpConfig.enabled), 'smtp', 'Global SMTP Gateway Enable/Disable Toggle'],
      ['SMTP_HOST', runtimeSmtpConfig.host, 'smtp', 'Outgoing SMTP Server Hostname'],
      ['SMTP_PORT', String(runtimeSmtpConfig.port), 'smtp', 'Outgoing SMTP Port'],
      ['SMTP_SECURE', String(runtimeSmtpConfig.secure), 'smtp', 'SSL Encryption'],
      ['SMTP_USER', runtimeSmtpConfig.user, 'smtp', 'SMTP Account / Username'],
      ['SMTP_PASS', runtimeSmtpConfig.pass, 'smtp', 'SMTP Application Password'],
      ['SMTP_FROM', runtimeSmtpConfig.from, 'smtp', 'Default Sender Header'],
      ['BOTTLENECK_MAIL_ENABLED', String(runtimeNotificationConfig.bottleneckEnabled), 'notifications', 'Auto-email Unit Heads on Bottleneck updates'],
      ['BOTTLENECK_CC_EMAILS', runtimeNotificationConfig.bottleneckCc, 'notifications', 'Default CC recipients for Bottleneck updates'],
      ['FIVES_CC_EMAILS', runtimeNotificationConfig.fivesCc, 'notifications', 'Default CC recipients for 5S Audit reports'],
      ['OPEX_MAIL_ENABLED', String(runtimeNotificationConfig.opExEnabled), 'notifications', 'Enable Module 3 OpEx automated SMTP emails'],
      ['OPEX_CC_EMAILS', runtimeNotificationConfig.opExCc, 'notifications', 'Default CC recipients for Module 3 alerts']
    ];

    for (const [k, v, cat, desc] of credsToSave) {
      await pool.query(
        `INSERT INTO system_credentials (key, value, category, description, updated_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (key) DO UPDATE SET
           value = EXCLUDED.value,
           category = EXCLUDED.category,
           updated_by = EXCLUDED.updated_by,
           updated_at = CURRENT_TIMESTAMP`,
        [k, v, cat, desc, updatedBy]
      );
    }

    await pool.query(
      `INSERT INTO audit_logs (unit_id, bottleneck_id, action, details, user_role)
       VALUES ('SYSTEM', 'CREDENTIALS', 'UPDATE_PRODUCTION_CREDENTIALS', $1, 'Super Admin')`,
      [JSON.stringify({ updatedBy, smtpUser: runtimeSmtpConfig.user, host: runtimeSmtpConfig.host, bottleneckCc: runtimeNotificationConfig.bottleneckCc })]
    );
  } catch (err: any) {
    console.warn('[Credentials DB Persist Warning]:', err?.message);
  }

  try {
    const envPaths = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), 'pxapp/.env')
    ];
    for (const p of envPaths) {
      if (fs.existsSync(p)) {
        let content = fs.readFileSync(p, 'utf-8');
        const updateLine = (key: string, val: string) => {
          const regex = new RegExp(`^${key}=.*$`, 'm');
          if (regex.test(content)) {
            content = content.replace(regex, `${key}=${val}`);
          } else {
            content += `\n${key}=${val}`;
          }
        };
        updateLine('SMTP_ENABLED', String(runtimeSmtpConfig.enabled));
        updateLine('SMTP_HOST', runtimeSmtpConfig.host);
        updateLine('SMTP_PORT', String(runtimeSmtpConfig.port));
        updateLine('SMTP_SECURE', String(runtimeSmtpConfig.secure));
        updateLine('SMTP_USER', runtimeSmtpConfig.user);
        updateLine('SMTP_PASS', runtimeSmtpConfig.pass);
        updateLine('SMTP_FROM', runtimeSmtpConfig.from);
        updateLine('BOTTLENECK_CC_EMAILS', runtimeNotificationConfig.bottleneckCc);
        fs.writeFileSync(p, content, 'utf-8');
      }
    }
  } catch (_) {}

  return { smtp: getRuntimeSmtpConfig(), notifications: getRuntimeNotificationConfig() };
}

export function getActiveTransporter(customConfig?: Partial<RuntimeSmtpConfig>) {
  const cleanedCustom: Partial<RuntimeSmtpConfig> = {};
  if (customConfig) {
    if (customConfig.host && String(customConfig.host).trim()) cleanedCustom.host = String(customConfig.host).trim();
    if (customConfig.port) cleanedCustom.port = Number(customConfig.port);
    if (customConfig.secure !== undefined) cleanedCustom.secure = Boolean(customConfig.secure);
    if (customConfig.user && String(customConfig.user).trim()) cleanedCustom.user = String(customConfig.user).trim();
    if (customConfig.pass && String(customConfig.pass).trim()) cleanedCustom.pass = String(customConfig.pass).trim();
    if (customConfig.from && String(customConfig.from).trim()) cleanedCustom.from = String(customConfig.from).trim();
  }
  const conf = { ...runtimeSmtpConfig, ...cleanedCustom };
  if (
    conf.host === 'smtp.zoho.in' &&
    String(conf.user || '').trim().toLowerCase() === 'is.support@sankaraeye.com'
  ) {
    conf.host = 'smtp.zoho.com';
    conf.port = 465;
    conf.secure = true;
  }
  return nodemailer.createTransport({
    host: conf.host,
    port: conf.port,
    secure: conf.secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: conf.user,
      pass: conf.pass
    },
    tls: {
      rejectUnauthorized: false
    }
  });
}

export function buildSenderAddress(displayLabel?: string, customConfig?: Partial<RuntimeSmtpConfig>): string {
  const conf = { ...runtimeSmtpConfig, ...customConfig };
  const authEmail = String(conf.user || 'is.support@sankaraeye.com').trim();
  if (displayLabel) {
    return `"${displayLabel.replace(/"/g, '')}" <${authEmail}>`;
  }
  return conf.from || `"Sankara Operations Desk" <${authEmail}>`;
}

export async function sendPlatformEmail(opts: {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  fromLabel?: string;
  attachments?: any[];
  customConfig?: Partial<RuntimeSmtpConfig>;
  bypassDisabledCheck?: boolean;
}): Promise<{ messageId: string; accepted: string[]; disabled?: boolean }> {
  await ensureCredentialsHydrated();
  if (!runtimeSmtpConfig.enabled && !opts.bypassDisabledCheck) {
    console.log(`[SMTP Disabled] Skipped outbound email "${opts.subject}"`);
    return { messageId: 'smtp-disabled', accepted: [], disabled: true };
  }
  const toList = parseEmailList(opts.to);
  if (toList.length === 0) {
    throw new Error('At least one valid recipient email is required');
  }
  const toSet = new Set(toList);
  const ccList = parseEmailList(opts.cc).filter((e) => !toSet.has(e));
  const bccList = parseEmailList(opts.bcc).filter((e) => !toSet.has(e));

  const transporter = getActiveTransporter(opts.customConfig);
  const info = await transporter.sendMail({
    from: buildSenderAddress(opts.fromLabel, opts.customConfig),
    to: toList,
    cc: ccList.length > 0 ? ccList : undefined,
    bcc: bccList.length > 0 ? bccList : undefined,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    attachments: opts.attachments && opts.attachments.length > 0 ? opts.attachments : undefined
  });

  return {
    messageId: info.messageId,
    accepted: Array.isArray(info.accepted) ? info.accepted.map(String) : toList
  };
}

export async function resolveUnitHeadEmailsForUnit(unitId: string): Promise<Array<{ email: string; name: string }>> {
  const results = new Map<string, string>();
  try {
    const res = await pool.query(
      `SELECT email, name FROM users WHERE unit_id = $1 AND LOWER(role) LIKE '%unit head%'`,
      [unitId]
    );
    for (const row of res.rows) {
      const em = String(row.email || '').trim().toLowerCase();
      if (em && em.includes('@')) results.set(em, row.name || 'Unit Head');
    }
  } catch (_) {}

  if (results.size === 0) {
    for (const u of SANKARA_INITIAL_USERS) {
      if (u.unit_id === unitId && String(u.role || '').toLowerCase().includes('unit head')) {
        const em = String(u.email || '').trim().toLowerCase();
        if (em && em.includes('@')) results.set(em, u.name || 'Unit Head');
      }
    }
  }

  return Array.from(results.entries()).map(([email, name]) => ({ email, name }));
}

export async function dispatchBottleneckUpdateEmail(params: {
  eventTitle: string;
  unitId: string;
  unitName?: string;
  bottleneck: any;
  previousStatus?: string;
  updatedBy: string;
  updaterRole?: string;
  changesSummary?: string[];
  extraNote?: string;
}): Promise<void> {
  await ensureCredentialsHydrated();
  if (!runtimeNotificationConfig.bottleneckEnabled) return;

  try {
    const unitHeads = await resolveUnitHeadEmailsForUnit(params.unitId);
    const toList: string[] = [];
    const empEmail = String(params.bottleneck?.assignedEmployeeEmail || params.bottleneck?.assigned_employee_email || '').trim().toLowerCase();
    if (empEmail && empEmail.includes('@')) {
      toList.push(empEmail);
    }
    for (const uh of unitHeads) {
      if (uh.email && !toList.includes(uh.email)) {
        toList.push(uh.email);
      }
    }

    const ccList = parseEmailList(runtimeNotificationConfig.bottleneckCc);
    const finalTo = toList.length > 0 ? toList : ccList;
    if (finalTo.length === 0) return;

    const b = params.bottleneck || {};
    const status = String(b.status || 'Pending Acknowledgement');
    const prevSt = params.previousStatus;
    const isCompleted = /completed|closed|resolved/i.test(status);
    const isAck = /acknowledged/i.test(status);
    const isMhq = /mhq/i.test(status) || Boolean(b.requiresMhqIntervention ?? b.requires_mhq_intervention);

    const accentColor = isCompleted ? '#059669' : isMhq ? '#dc2626' : isAck ? '#0284c7' : '#d96b0c';
    const statusBg = isCompleted ? '#ecfdf5' : isMhq ? '#fef2f2' : isAck ? '#f0f9ff' : '#fff7ed';
    const unitLabel = params.unitName || params.unitId;
    const changesHtml = (params.changesSummary && params.changesSummary.length > 0)
      ? `<ul style="margin:8px 0 0 0;padding-left:18px;color:#334155;font-size:12.5px;line-height:1.6;">${params.changesSummary.map((c) => `<li>${c}</li>`).join('')}</ul>`
      : '';

    const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0b192c;padding:20px 24px;border-bottom:4px solid ${accentColor};">
              <div style="font-size:11px;font-weight:800;color:#fb923c;letter-spacing:1px;text-transform:uppercase;">Sankara Eye Foundation, India • Patient Experience</div>
              <div style="font-size:18px;font-weight:800;color:#ffffff;margin-top:4px;">${params.eventTitle}</div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${unitLabel}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 24px;">
              <div style="background:${statusBg};border:1px solid ${accentColor}33;border-radius:10px;padding:12px 14px;margin-bottom:16px;">
                <div style="font-size:11px;font-weight:800;color:${accentColor};text-transform:uppercase;letter-spacing:0.6px;">Current Bottleneck Status</div>
                <div style="font-size:16px;font-weight:900;color:#0f172a;margin-top:3px;">
                  ${prevSt && prevSt !== status ? `<span style="color:#64748b;font-weight:600;text-decoration:line-through;font-size:13px;margin-right:6px;">${prevSt}</span> → ` : ''}${status} (${b.percentComplete ?? b.percent_complete ?? 0}%)
                </div>
              </div>

              <table width="100%" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:12.5px;color:#1e293b;margin-bottom:14px;">
                <tr><td style="width:150px;color:#64748b;font-weight:700;">Bottleneck Title</td><td style="font-weight:800;color:#0f172a;">${b.title || 'Bottleneck'}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Category / Dept</td><td>${b.category || '—'}${b.department ? ` • ${b.department}` : ''}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Impact / Target</td><td>${b.impactLevel || b.impact_level || 'Medium'} Impact${b.targetDate || b.target_date ? ` • Due: ${b.targetDate || b.target_date}` : ''}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Owner / Assigned</td><td>${b.assignedEmployeeName || b.assigned_employee_name || b.owner || 'Unit Head'}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Updated By</td><td>${params.updatedBy}${params.updaterRole ? ` (${params.updaterRole})` : ''}</td></tr>
                ${(b.remarks || b.notes) ? `<tr><td style="color:#64748b;font-weight:700;vertical-align:top;">Remarks / Notes</td><td>${b.remarks || b.notes}</td></tr>` : ''}
              </table>

              ${changesHtml ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;"><div style="font-size:11px;font-weight:800;color:#0f4c5c;text-transform:uppercase;">Update Details</div>${changesHtml}</div>` : ''}
              ${params.extraNote ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;font-size:12.5px;color:#166534;">${params.extraNote}</div>` : ''}
            </td>
          </tr>
          <tr>
            <td style="background:#0f172a;color:#94a3b8;padding:14px 24px;font-size:11px;text-align:center;">
              Automated notification sent via <strong>is.support@sankaraeye.com</strong> • Project Patient Experience (Bottlenecks)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await sendPlatformEmail({
      to: finalTo,
      cc: ccList,
      subject: `[Bottleneck ${status}] ${unitLabel} — ${String(b.title || 'Update').slice(0, 70)}`,
      html,
      fromLabel: 'Sankara Patient Experience Desk'
    });
  } catch (err: any) {
    console.warn('[Bottleneck SMTP Notice]:', err?.message);
  }
}

export async function dispatchMhqRedirectEmail(params: {
  unitId: string;
  unitName: string;
  unitHeadName: string;
  mhqEmail: string;
  mhqPersonName?: string;
  actorName: string;
  actorRole?: string;
  bottleneck: any;
  note?: string;
}): Promise<{ simulated?: boolean; messageId?: string }> {
  await ensureCredentialsHydrated();

  const unitHeads = await resolveUnitHeadEmailsForUnit(params.unitId);
  const ccSet = new Set<string>();
  for (const uh of unitHeads) {
    if (uh.email && uh.email.toLowerCase() !== params.mhqEmail.trim().toLowerCase()) {
      ccSet.add(uh.email);
    }
  }
  for (const ccEmail of parseEmailList(runtimeNotificationConfig.bottleneckCc)) {
    if (ccEmail && ccEmail.toLowerCase() !== params.mhqEmail.trim().toLowerCase()) {
      ccSet.add(ccEmail);
    }
  }

  const b = params.bottleneck || {};
  const greeting = params.mhqPersonName ? `Dear ${params.mhqPersonName},` : 'Dear Colleague (MHQ),';
  const coreMessage = `${params.actorName} from Operations has redirected a bottleneck from ${params.unitName}. The Unit Head is seeking assistance from MHQ to clear this bottleneck. Kindly coordinate with the Unit Head (${params.unitHeadName}) and solve this.`;

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f4c5c;padding:20px 24px;border-bottom:4px solid #7c3aed;">
              <div style="font-size:11px;font-weight:800;color:#fb923c;letter-spacing:1px;text-transform:uppercase;">Sankara Eye Foundation, India • Operations MHQ Escalation</div>
              <div style="font-size:18px;font-weight:800;color:#ffffff;margin-top:4px;">Bottleneck Redirected to MHQ for Resolution</div>
              <div style="font-size:12px;color:#e2e8f0;margin-top:2px;">${params.unitName}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 24px;color:#1e293b;font-size:13px;line-height:1.65;">
              <p style="margin:0 0 12px 0;font-weight:700;">${greeting}</p>
              <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-left:4px solid #7c3aed;border-radius:10px;padding:14px 16px;margin-bottom:16px;color:#2e1065;font-size:13.5px;font-weight:600;">
                ${coreMessage}
              </div>

              ${params.note ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px 14px;margin-bottom:16px;color:#9a3412;font-size:12.5px;"><strong>Operations Note:</strong> ${params.note}</div>` : ''}

              <table width="100%" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:12.5px;color:#1e293b;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                <tr><td style="width:155px;color:#64748b;font-weight:700;">Hospital Unit</td><td style="font-weight:800;color:#0f172a;">${params.unitName}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Unit Head</td><td style="font-weight:700;">${params.unitHeadName}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Bottleneck Title</td><td style="font-weight:800;color:#0f172a;">${b.title || 'Bottleneck'}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Category / Dept</td><td>${b.category || '—'}${b.department ? ` • ${b.department}` : ''}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Impact / Due Date</td><td>${b.impactLevel || 'Medium'} Impact${b.targetDate ? ` • Target: ${b.targetDate}` : ''}</td></tr>
                <tr><td style="color:#64748b;font-weight:700;">Redirected By</td><td>${params.actorName}${params.actorRole ? ` (${params.actorRole})` : ''}</td></tr>
                ${(b.remarks || b.notes) ? `<tr><td style="color:#64748b;font-weight:700;vertical-align:top;">Details</td><td>${b.remarks || b.notes}</td></tr>` : ''}
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#0f172a;color:#94a3b8;padding:14px 24px;font-size:11px;text-align:center;">
              Dispatched via <strong>is.support@sankaraeye.com</strong> • Sankara Business Excellence Portal
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return sendPlatformEmail({
    to: [params.mhqEmail.trim()],
    cc: Array.from(ccSet),
    subject: `[MHQ Assistance Requested] ${params.unitName} — ${String(b.title || 'Bottleneck').slice(0, 70)}`,
    html,
    fromLabel: 'Sankara Operations MHQ Escalation'
  });
}
