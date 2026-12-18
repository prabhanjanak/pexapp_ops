const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const pgDb = require('./db/postgres');

const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';
const BASE_DIR = __dirname;
const DB_FILE = path.join(BASE_DIR, 'sankara-db.json');
const MAX_BODY_BYTES = 100 * 1024 * 1024; // 100 MB limit for full multi-year state sync

function normalizeBasePath(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '/') return '';
  const prefixed = s.startsWith('/') ? s : '/' + s;
  return prefixed.replace(/\/+$/, '');
}

const BASE_PATH = normalizeBasePath(process.env.BASE_PATH !== undefined ? process.env.BASE_PATH : '/op-excellence');
const CORS_ORIGINS = String(process.env.CORS_ORIGINS || '*')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
const PROXY_AUTH_ENABLED = String(process.env.PROXY_AUTH_ENABLED || 'true').toLowerCase() !== 'false';
const PROXY_AUTH_SECRET = String(process.env.PROXY_AUTH_SECRET || '').trim();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject'
};

function getNetworkInterfacesList() {
  const result = [];
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach(name => {
    (ifaces[name] || []).forEach(info => {
      if (info.family === 'IPv4' && !info.internal) {
        result.push({ name, ip: info.address, url: `http://${info.address}:${PORT}${BASE_PATH}` });
      }
    });
  });
  return result;
}

function getLanUrls() {
  return getNetworkInterfacesList().map(x => `${x.name}: ${x.url}`);
}

function applyCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (CORS_ORIGINS.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else if (origin && CORS_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-User-Email, X-User-Id, X-Forwarded-User, X-Proxy-Secret');
}

function stripBasePath(pathname) {
  if (!BASE_PATH) return pathname || '/';
  if (pathname === BASE_PATH || pathname === BASE_PATH + '/') return '/';
  if (pathname.startsWith(BASE_PATH + '/')) return pathname.slice(BASE_PATH.length) || '/';
  // Also allow root-mounted requests when reverse proxy strips BASE_PATH before forwarding
  return pathname || '/';
}

function loadJsonFallbackDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.data) {
        return {
          version: Number(parsed.version) || 1,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          data: parsed.data
        };
      }
    }
  } catch (err) {
    console.error('Failed to read sankara-db.json, starting fresh:', err.message);
  }
  return { version: 0, updatedAt: null, data: null };
}

function persistJsonFallbackDb(dbObj) {
  const payload = JSON.stringify(dbObj);
  const tmpFile = DB_FILE + '.tmp';
  try {
    fs.writeFileSync(tmpFile, payload, 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    try { fs.writeFileSync(DB_FILE, payload, 'utf8'); } finally {
      try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (e) {}
    }
  }
}

let serverDb = { version: 0, updatedAt: null, data: null };
let usingPostgres = false;
const sseClients = new Set();

function broadcastUpdate(meta) {
  const payload = `event: update\ndata: ${JSON.stringify(meta)}\n\n`;
  sseClients.forEach(res => {
    try {
      res.write(payload);
    } catch (e) {
      sseClients.delete(res);
    }
  });
}

function sendJson(res, statusCode, bodyObj) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(bodyObj));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const txt = Buffer.concat(chunks).toString('utf8');
        resolve(txt ? JSON.parse(txt) : {});
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function normalizeSharedPayload(rawData) {
  const d = rawData && typeof rawData === 'object' ? rawData : {};
  return {
    units: Array.isArray(d.units) ? d.units : [],
    users: Array.isArray(d.users) ? d.users : [],
    directives: Array.isArray(d.directives) ? d.directives : [],
    auditLogs: Array.isArray(d.auditLogs) ? d.auditLogs : [],
    reports: d.reports && typeof d.reports === 'object' && !Array.isArray(d.reports) ? d.reports : {},
    bpFeedback: d.bpFeedback && typeof d.bpFeedback === 'object' && !Array.isArray(d.bpFeedback) ? d.bpFeedback : {},
    dataCorrectionRequests: Array.isArray(d.dataCorrectionRequests) ? d.dataCorrectionRequests : [],
    bharathTodos: Array.isArray(d.bharathTodos) ? d.bharathTodos : [],
    config: d.config && typeof d.config === 'object' ? d.config : null
  };
}

function sanitizeUserForClient(u) {
  if (!u) return null;
  const copy = { ...u };
  delete copy.pwd;
  delete copy.pass;
  return copy;
}

async function resolveProxyAuthenticatedUser(req) {
  if (!PROXY_AUTH_ENABLED) return null;
  if (PROXY_AUTH_SECRET && req.headers['x-proxy-secret'] !== PROXY_AUTH_SECRET) {
    return null;
  }
  const emailHdr = String(req.headers['x-user-email'] || req.headers['x-auth-email'] || '').trim();
  const idHdr = String(req.headers['x-user-id'] || req.headers['x-forwarded-user'] || '').trim();
  if (!emailHdr && !idHdr) return null;

  if (usingPostgres) {
    const pgUser = await pgDb.findUserByProxyHeader(emailHdr, idHdr);
    if (pgUser) return sanitizeUserForClient(pgUser);
  }
  const users = (serverDb.data && Array.isArray(serverDb.data.users)) ? serverDb.data.users : [];
  const match = users.find(u =>
    (emailHdr && String(u.email || '').toLowerCase() === emailHdr.toLowerCase()) ||
    (idHdr && (String(u.empId || '').toLowerCase() === idHdr.toLowerCase() || String(u.id || '').toLowerCase() === idHdr.toLowerCase()))
  );
  return sanitizeUserForClient(match);
}

const server = http.createServer(async (req, res) => {
  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const reqPath = stripBasePath(urlObj.pathname);

  // Health & DB status endpoint
  if (req.method === 'GET' && reqPath === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      basePath: BASE_PATH || '/',
      version: serverDb.version,
      updatedAt: serverDb.updatedAt
    });
  }

  // Trusted reverse-proxy auth endpoint for parent application sub-path integration
  if (req.method === 'GET' && reqPath === '/api/auth/me') {
    try {
      const user = await resolveProxyAuthenticatedUser(req);
      if (!user) {
        return sendJson(res, 200, { ok: true, authenticated: false, via: null, user: null });
      }
      return sendJson(res, 200, { ok: true, authenticated: true, via: 'proxy', user });
    } catch (err) {
      return sendJson(res, 500, { ok: false, authenticated: false, error: err.message });
    }
  }

  // Server-side KPI MoM Chart API (PostgreSQL op_excellence schema)
  if (req.method === 'GET' && reqPath === '/api/kpi-mom-chart') {
    try {
      const fy = urlObj.searchParams.get('fy') || 'FY26-27';
      const unit = urlObj.searchParams.get('unit') || 'ALL';
      const metric = urlObj.searchParams.get('metric') || 'op';
      const includeAlumni = urlObj.searchParams.get('includeAlumni') !== 'false';
      const payload = await pgDb.buildKpiMomChartPayload({ fy, unit, metric, includeAlumni }, serverDb.data);
      return sendJson(res, 200, payload);
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // Live network interfaces & access URLs
  if (req.method === 'GET' && reqPath === '/api/network-info') {
    const host = os.hostname();
    return sendJson(res, 200, {
      ok: true,
      port: PORT,
      basePath: BASE_PATH || '/',
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      hostname: host,
      localUrl: `http://localhost:${PORT}${BASE_PATH}`,
      hostnameUrl: `http://${host}:${PORT}${BASE_PATH}`,
      interfaces: getNetworkInterfacesList()
    });
  }

  // Live SSE notifications endpoint
  if (req.method === 'GET' && reqPath === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive'
    });
    res.write(`event: hello\ndata: ${JSON.stringify({ version: serverDb.version, updatedAt: serverDb.updatedAt, storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback' })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch (e) {}
    }, 20000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
    return;
  }

  // Read shared DB state
  if (req.method === 'GET' && reqPath === '/api/state') {
    const since = Number(urlObj.searchParams.get('since') || '0');
    if (serverDb.version === 0 || !serverDb.data) {
      return sendJson(res, 200, { seeded: false, supportsPatch: true, storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback', version: 0, updatedAt: null, data: null });
    }
    if (!isNaN(since) && since > 0 && since === serverDb.version) {
      return sendJson(res, 200, { seeded: true, supportsPatch: true, unchanged: true, storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback', version: serverDb.version, updatedAt: serverDb.updatedAt });
    }
    return sendJson(res, 200, {
      seeded: true,
      supportsPatch: true,
      unchanged: false,
      storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
      version: serverDb.version,
      updatedAt: serverDb.updatedAt,
      data: serverDb.data
    });
  }

  // Save / seed / patch shared DB state
  if (req.method === 'POST' && reqPath === '/api/state') {
    try {
      const body = await readJsonBody(req);
      const mode = body.mode === 'seed' ? 'seed' : 'sync';
      if (mode === 'seed' && serverDb.version > 0 && serverDb.data) {
        return sendJson(res, 200, {
          ok: true,
          seededExisting: true,
          version: serverDb.version,
          updatedAt: serverDb.updatedAt,
          data: serverDb.data
        });
      }

      let nextData = null;
      let changedDomains = [];
      let changedReportKeys = [];
      const domainSet = {};

      if (body.patch && typeof body.patch === 'object') {
        const p = body.patch;
        nextData = normalizeSharedPayload(serverDb.data || {});

        if (Array.isArray(p.auditLogsAppend) && p.auditLogsAppend.length > 0) {
          const seen = new Set(nextData.auditLogs.map(a => a && a.id).filter(Boolean));
          const fresh = p.auditLogsAppend.filter(a => a && (!a.id || !seen.has(a.id)));
          if (fresh.length > 0) {
            nextData.auditLogs = fresh.concat(nextData.auditLogs).slice(0, 250);
            if (!changedDomains.includes('auditLogs')) changedDomains.push('auditLogs');
          }
        }
        if (Array.isArray(p.auditLogsUpdate) && p.auditLogsUpdate.length > 0) {
          p.auditLogsUpdate.forEach(upd => {
            if (!upd || !upd.id) return;
            const targetAud = nextData.auditLogs.find(a => a && a.id === upd.id);
            if (targetAud) {
              ['restoredAt', 'restoredBy', 'restoreRemark', 'resolvedAt', 'resolvedBy', 'resolutionRemark'].forEach(k => {
                if (upd[k]) targetAud[k] = upd[k];
              });
              if (!changedDomains.includes('auditLogs')) changedDomains.push('auditLogs');
            }
          });
        }

        if (p.reportsPatch && typeof p.reportsPatch === 'object') {
          const upd = p.reportsPatch.updated && typeof p.reportsPatch.updated === 'object' ? p.reportsPatch.updated : {};
          const del = Array.isArray(p.reportsPatch.deleted) ? p.reportsPatch.deleted : [];
          Object.keys(upd).forEach(k => {
            nextData.reports[k] = upd[k];
            changedReportKeys.push(k);
          });
          del.forEach(k => {
            if (Object.prototype.hasOwnProperty.call(nextData.reports, k)) {
              delete nextData.reports[k];
              changedReportKeys.push(k);
            }
          });
          if (changedReportKeys.length > 0) changedDomains.push('reports');
        }

        ['units', 'users', 'directives', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos', 'config'].forEach(dom => {
          if (Object.prototype.hasOwnProperty.call(p, dom)) {
            nextData[dom] = p[dom];
            domainSet[dom] = true;
            changedDomains.push(dom);
          }
        });

        if (changedDomains.length === 0) {
          return sendJson(res, 200, {
            ok: true,
            unchanged: true,
            version: serverDb.version,
            updatedAt: serverDb.updatedAt
          });
        }
        nextData = normalizeSharedPayload(nextData);
      } else {
        if (!body.data || typeof body.data !== 'object') {
          return sendJson(res, 400, { ok: false, error: 'Missing data object' });
        }
        nextData = normalizeSharedPayload(body.data);
        changedDomains = ['units', 'users', 'directives', 'auditLogs', 'reports', 'bpFeedback', 'dataCorrectionRequests', 'bharathTodos', 'config'];
      }

      const nextVersion = serverDb.version + 1;
      const nextUpdatedAt = new Date().toISOString();

      if (usingPostgres) {
        if (body.patch && typeof body.patch === 'object') {
          await pgDb.applyPatchToPg({ ...body.patch, domainSet }, nextData, nextVersion, nextUpdatedAt);
        } else {
          await pgDb.saveFullStateToPg(nextData, nextVersion, nextUpdatedAt);
        }
      } else {
        persistJsonFallbackDb({ version: nextVersion, updatedAt: nextUpdatedAt, data: nextData });
      }

      serverDb = {
        version: nextVersion,
        updatedAt: nextUpdatedAt,
        data: nextData
      };

      broadcastUpdate({
        version: serverDb.version,
        updatedAt: serverDb.updatedAt,
        clientId: body.clientId || null,
        actor: body.actor || null,
        changedDomains,
        changedReportKeys
      });
      return sendJson(res, 200, {
        ok: true,
        storage: usingPostgres ? 'postgresql:op_excellence' : 'json-fallback',
        version: serverDb.version,
        updatedAt: serverDb.updatedAt,
        changedDomains
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  // Static files (relative to BASE_PATH or root)
  const safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const fullPath = path.resolve(BASE_DIR, safePath);

  if ((!fullPath.startsWith(BASE_DIR + path.sep) && fullPath !== BASE_DIR) || path.basename(fullPath).startsWith('sankara-db.json') || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }

  const ext = path.extname(fullPath).toLowerCase();
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (ext === '.html') headers['Cache-Control'] = 'no-store';
  res.writeHead(200, headers);
  fs.createReadStream(fullPath).pipe(res);
});

async function bootstrapAndListen() {
  if (pgDb.isPostgresEnabled()) {
    try {
      await pgDb.ensureSchema();
      const pgState = await pgDb.loadFullStateFromPg();
      if (pgState && pgState.data && pgState.version > 0) {
        serverDb = pgState;
      } else {
        const jsonSeed = loadJsonFallbackDb();
        if (jsonSeed && jsonSeed.data && jsonSeed.version > 0) {
          await pgDb.saveFullStateToPg(jsonSeed.data, jsonSeed.version, jsonSeed.updatedAt);
          serverDb = jsonSeed;
          console.log(`Auto-seeded PostgreSQL schema op_excellence from sankara-db.json (version ${jsonSeed.version}).`);
        }
      }
      usingPostgres = true;
    } catch (err) {
      console.error('PostgreSQL initialization failed, falling back to sankara-db.json:', err.message);
      serverDb = loadJsonFallbackDb();
      usingPostgres = false;
    }
  } else {
    serverDb = loadJsonFallbackDb();
    usingPostgres = false;
  }

  server.listen(PORT, HOST, () => {
    const modeLbl = usingPostgres ? 'PostgreSQL (schema: op_excellence)' : 'JSON Fallback (set DATABASE_URL for PostgreSQL)';
    console.log(`Sankara Platform running at http://localhost:${PORT}${BASE_PATH} [${modeLbl}] (DB version: ${serverDb.version})`);
    console.log(`Hostname URL: http://${os.hostname()}:${PORT}${BASE_PATH}`);
    getLanUrls().forEach(entry => console.log(`Network Adapter URL -> ${entry}`));
  });
}

bootstrapAndListen();
