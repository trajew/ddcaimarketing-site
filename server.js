const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const ADMIN_HTML = path.join(__dirname, 'admin', 'index.html');
const DATA_DIR = path.join(__dirname, 'data');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const CFG_FILE = path.join(DATA_DIR, 'tracking-config.json');

const DEFAULT_CFG = {
  crmEndpoint: 'https://script.google.com/macros/s/AKfycbzC62ijcKoYtv7e79FjmshKNEscFtDSQb7csRCIkAETEevMRZsskOgnYwrjR3Dk7iZz/exec',
  gtmId: '',
  ga4Id: '',
  googleAdsId: '',
  clarityId: '',
  metaPixelId: '',
  linkedinId: '',
  gscVerify: '',
  bingVerify: ''
};

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function hashPassword(pw, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(pw, auth) {
  if (!auth || !auth.salt || !auth.hash) return false;
  const test = crypto.scryptSync(String(pw), auth.salt, 64);
  const stored = Buffer.from(auth.hash, 'hex');
  if (test.length !== stored.length) return false;
  return crypto.timingSafeEqual(test, stored);
}

function generateTempPass() {
  return 'DDC-' + crypto.randomBytes(6).toString('base64url');
}

function envDigest(str) {
  return crypto.createHash('sha256').update(String(str || '')).digest('hex');
}

function initAuth(forceReset) {
  const envPass = process.env.DDC_ADMIN_TEMP_PASS;
  const tempPw = (envPass && envPass.length >= 6) ? envPass : generateTempPass();
  const h = hashPassword(tempPw);
  const auth = {
    salt: h.salt,
    hash: h.hash,
    envPassDigest: envPass ? envDigest(envPass) : '',
    mustChangePassword: true,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(auth, null, 2), 'utf8');
  if (!envPass) {
    console.log('====================================================');
    console.log('DDC ADMIN ' + (forceReset ? 'RESET ' : '') + 'ONE-TIME TEMP PASSWORD: ' + tempPw);
    console.log('Login at: https://ddcaimarketing.com/admin/');
    console.log('====================================================');
  } else {
    console.log('DDC ADMIN initialized from DDC_ADMIN_TEMP_PASS environment variable (must change on login).');
  }
  return auth;
}

function loadAuth() {
  if (process.env.DDC_ADMIN_RESET === '1' || !fs.existsSync(AUTH_FILE)) {
    return initAuth(process.env.DDC_ADMIN_RESET === '1');
  }
  try {
    const auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    // Auto-reset if owner sets a brand-new DDC_ADMIN_TEMP_PASS in Hostinger env vars
    if (process.env.DDC_ADMIN_TEMP_PASS && process.env.DDC_ADMIN_TEMP_PASS.length >= 6) {
      const curDigest = envDigest(process.env.DDC_ADMIN_TEMP_PASS);
      if (auth.envPassDigest !== curDigest) {
        return initAuth(true);
      }
    }
    return auth;
  } catch (e) {
    return initAuth(true);
  }
}

function saveAuth(auth) {
  fs.writeFileSync(AUTH_FILE, JSON.stringify(auth, null, 2), 'utf8');
}

function loadConfig() {
  if (!fs.existsSync(CFG_FILE)) {
    fs.writeFileSync(CFG_FILE, JSON.stringify(DEFAULT_CFG, null, 2), 'utf8');
    return Object.assign({}, DEFAULT_CFG);
  }
  try {
    return Object.assign({}, DEFAULT_CFG, JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')));
  } catch (e) {
    return Object.assign({}, DEFAULT_CFG);
  }
}

function validateAndSanitizeConfig(input) {
  const out = {};
  const rules = {
    gtmId: /^$|^GTM-[A-Z0-9]{4,12}$/,
    ga4Id: /^$|^G-[A-Z0-9]{6,14}$/,
    googleAdsId: /^$|^AW-[0-9]{6,14}$/,
    clarityId: /^$|^[a-z0-9]{6,20}$/i,
    metaPixelId: /^$|^[0-9]{8,20}$/,
    linkedinId: /^$|^[0-9]{4,12}$/,
    gscVerify: /^$|^[A-Za-z0-9_-]{16,100}$/,
    bingVerify: /^$|^[A-Fa-f0-9]{16,64}$/,
    crmEndpoint: /^$|^https:\/\/[^\s"'<>]{10,400}$/
  };
  for (const key of Object.keys(rules)) {
    const val = String((input && input[key]) || '').trim();
    if (!rules[key].test(val)) {
      return { error: 'Invalid format for ' + key + ': "' + val.slice(0, 32) + '"' };
    }
    out[key] = val;
  }
  return { config: out };
}

// Initialize on boot
let AUTH = loadAuth();
let LIVE_CFG = loadConfig();

// Session token signing + rate limiter
const loginAttempts = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 5 * 60 * 1000 };
  if (now > entry.resetAt) { entry.count = 0; entry.resetAt = now + 5 * 60 * 1000; }
  loginAttempts.set(ip, entry);
  return entry.count >= 10;
}
function recordFail(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 5 * 60 * 1000 };
  entry.count += 1;
  loginAttempts.set(ip, entry);
}

function makeSessionToken() {
  const exp = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  const payload = String(exp);
  const sig = crypto.createHmac('sha256', AUTH.sessionSecret).update(payload).digest('hex');
  return payload + '.' + sig;
}

function verifySession(req) {
  const cookieHeader = String(req.headers.cookie || '');
  const m = cookieHeader.match(/(?:^|;\s*)ddc_admin_sess=([^;]+)/);
  if (!m) return false;
  const parts = m[1].split('.');
  if (parts.length !== 2) return false;
  const exp = parseInt(parts[0], 10);
  if (!exp || Date.now() > exp) return false;
  const expected = crypto.createHmac('sha256', AUTH.sessionSecret).update(parts[0]).digest('hex');
  const a = Buffer.from(parts[1], 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function setSessionCookie(res, req, token) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = proto === 'https' || (req.connection && req.connection.encrypted);
  const flags = 'Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (token ? 43200 : 0) + (isHttps ? '; Secure' : '');
  res.setHeader('Set-Cookie', 'ddc_admin_sess=' + (token || '') + '; ' + flags);
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 32768) { req.destroy(); reject(new Error('Payload too large')); }
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function probeUrlStatus(targetUrl) {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(targetUrl); } catch (e) { resolve({ ok: false, status: 0 }); return; }
    const req = https.request({
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: 'GET',
      timeout: 5500,
      headers: { 'User-Agent': 'DDC-HealthCheck/1.0' }
    }, (res) => {
      res.resume();
      const ok = res.statusCode >= 200 && res.statusCode < 400;
      resolve({ ok, status: res.statusCode });
    });
    req.on('error', () => resolve({ ok: false, status: 0 }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0 }); });
    req.end();
  });
}

function postExternalWebhook(targetUrl, payloadObj, redirectsLeft) {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(targetUrl); } catch (e) { resolve({ ok: false, error: 'Invalid URL' }); return; }
    if (u.protocol !== 'https:') { resolve({ ok: false, error: 'HTTPS URL required' }); return; }
    const data = JSON.stringify(payloadObj);
    const req = https.request({
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: redirectsLeft < 3 ? 'GET' : 'POST',
      headers: redirectsLeft < 3 ? {} : { 'Content-Type': 'text/plain;charset=utf-8', 'Content-Length': Buffer.byteLength(data) },
      timeout: 12000
    }, (res) => {
      if ((res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 303) && res.headers.location && redirectsLeft > 0) {
        res.resume();
        postExternalWebhook(res.headers.location, payloadObj, redirectsLeft - 1).then(resolve);
        return;
      }
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, response: body.slice(0, 300) }));
    });
    req.on('error', (err) => resolve({ ok: false, error: String(err) }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'Timed out' }); });
    if (redirectsLeft === 3) req.write(data);
    req.end();
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.webmanifest', '.xml', '.txt', '.svg']);

const REDIRECTS = {
  '/services/digital-marketing': '/services/performance-marketing-for-schools/',
  '/services/seo-schools': '/services/seo-for-schools/',
  '/services/google-ads': '/services/google-ads-for-schools/',
  '/services/meta-ads': '/services/meta-ads-for-schools/',
  '/services/student-recruitment': '/services/performance-marketing-for-schools/',
  '/services/ai-agents': '/services/ai-voice-agent-for-schools/',
  '/services/crm-automation': '/services/admissions-crm/',
  '/services/local-seo': '/services/seo-for-schools/',
  '/services/reputation-management': '/services/seo-for-schools/',
  '/industries/cbse-schools': '/schools/cbse-schools/',
  '/industries/icse-schools': '/schools/icse-schools/',
  '/industries/international-schools': '/schools/international-schools/',
  '/landing/hyderabad-schools': '/cities/hyderabad/',
  '/landing/cbse-schools': '/schools/cbse-schools/',
  '/landing/international-schools': '/schools/international-schools/',
  '/tools/admission-growth-calculator': '/admissions-calculator/',
  '/tools/marketing-roi-calculator': '/admissions-calculator/',
  '/tools/enrollment-forecast': '/admissions-calculator/',
  '/tools/lead-quality-score': '/free-admissions-audit/',
  '/tools/audit': '/free-admissions-audit/',
  '/blog': '/guides/',
  '/privacy': '/privacy-policy/',
  '/terms-of-service': '/terms/'
};

function baseHeaders(ext) {
  const isAsset = ['.css', '.js', '.woff2', '.webp', '.jpg', '.jpeg', '.png', '.svg', '.ico'].includes(ext);
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate'
  };
}

function injectLiveHeadTags(htmlBuf) {
  let html = htmlBuf.toString('utf8');
  const tags = [];
  if (LIVE_CFG.gscVerify) {
    tags.push('<meta name="google-site-verification" content="' + LIVE_CFG.gscVerify + '">');
  }
  if (LIVE_CFG.bingVerify) {
    tags.push('<meta name="msvalidate.01" content="' + LIVE_CFG.bingVerify + '">');
  }
  tags.push('<script src="/api/tracking-config.js"></script>');
  const injection = tags.join('\n  ') + '\n</head>';
  html = html.replace('</head>', injection);
  return Buffer.from(html, 'utf8');
}

function sendFile(req, res, filePath, statusCode, skipInject) {
  const ext = path.extname(filePath).toLowerCase();
  const headers = Object.assign({ 'Content-Type': MIME[ext] || 'application/octet-stream' }, baseHeaders(ext));
  if (statusCode === 404 || skipInject) headers['Cache-Control'] = 'no-store';

  fs.readFile(filePath, (err, rawData) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const data = (ext === '.html' && !skipInject && statusCode === 200) ? injectLiveHeadTags(rawData) : rawData;
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (COMPRESSIBLE.has(ext) && acceptEnc.includes('gzip') && data.length > 512) {
      zlib.gzip(data, (zErr, gz) => {
        if (zErr) {
          res.writeHead(statusCode, headers);
          res.end(data);
        } else {
          headers['Content-Encoding'] = 'gzip';
          headers['Vary'] = 'Accept-Encoding';
          res.writeHead(statusCode, headers);
          res.end(gz);
        }
      });
    } else {
      res.writeHead(statusCode, headers);
      res.end(data);
    }
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = decodeURIComponent(reqUrl.pathname || '/');
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();

  // ---- Dynamic Live Tracking Config JS (public safe IDs only!) ----
  if (trimmed === '/api/tracking-config.js' && req.method === 'GET') {
    const pubCfg = {
      crmEndpoint: LIVE_CFG.crmEndpoint || '',
      gtmId: LIVE_CFG.gtmId || '',
      ga4Id: LIVE_CFG.ga4Id || '',
      googleAdsId: LIVE_CFG.googleAdsId || '',
      clarityId: LIVE_CFG.clarityId || '',
      metaPixelId: LIVE_CFG.metaPixelId || '',
      linkedinId: LIVE_CFG.linkedinId || ''
    };
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end('window.DDC_LIVE_CONFIG=' + JSON.stringify(pubCfg) + ';');
    return;
  }

  // ---- Protected Admin Panel HTML ----
  if ((trimmed === '/admin' || trimmed === '/admin/index.html') && req.method === 'GET') {
    sendFile(req, res, ADMIN_HTML, 200, true);
    return;
  }

  // ---- Admin API ----
  if (trimmed.startsWith('/api/admin/')) {
    try {
      if (trimmed === '/api/admin/login' && req.method === 'POST') {
        if (isRateLimited(ip)) { sendJson(res, 429, { error: 'Too many attempts. Wait 5 minutes and try again.' }); return; }
        const body = await readJsonBody(req);
        if (!verifyPassword(body.password || '', AUTH)) {
          recordFail(ip);
          sendJson(res, 401, { error: 'Invalid password.' });
          return;
        }
        loginAttempts.delete(ip);
        setSessionCookie(res, req, makeSessionToken());
        sendJson(res, 200, { ok: true, mustChangePassword: !!AUTH.mustChangePassword });
        return;
      }

      if (trimmed === '/api/admin/logout' && req.method === 'POST') {
        setSessionCookie(res, req, '');
        sendJson(res, 200, { ok: true });
        return;
      }

      if (!verifySession(req)) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }

      if (trimmed === '/api/admin/status' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, mustChangePassword: !!AUTH.mustChangePassword, config: AUTH.mustChangePassword ? {} : LIVE_CFG });
        return;
      }

      if (trimmed === '/api/admin/change-password' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const newPw = String(body.newPassword || '');
        if (newPw.length < 10) { sendJson(res, 400, { error: 'Password must be at least 10 characters.' }); return; }
        if (!AUTH.mustChangePassword && !verifyPassword(body.currentPassword || '', AUTH)) {
          sendJson(res, 401, { error: 'Current password is incorrect.' });
          return;
        }
        const h = hashPassword(newPw);
        AUTH.salt = h.salt;
        AUTH.hash = h.hash;
        AUTH.mustChangePassword = false;
        AUTH.sessionSecret = crypto.randomBytes(32).toString('hex');
        AUTH.updatedAt = new Date().toISOString();
        saveAuth(AUTH);
        setSessionCookie(res, req, makeSessionToken());
        sendJson(res, 200, { ok: true });
        return;
      }

      if (AUTH.mustChangePassword) {
        sendJson(res, 403, { error: 'Change your temporary password first.' });
        return;
      }

      if (trimmed === '/api/admin/config' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const checked = validateAndSanitizeConfig(body);
        if (checked.error) { sendJson(res, 400, { error: checked.error }); return; }
        LIVE_CFG = checked.config;
        fs.writeFileSync(CFG_FILE, JSON.stringify(LIVE_CFG, null, 2), 'utf8');
        sendJson(res, 200, { ok: true, config: LIVE_CFG });
        return;
      }

      if (trimmed === '/api/admin/reset-temp-password' && req.method === 'POST') {
        const tempPw = generateTempPass();
        const h = hashPassword(tempPw);
        AUTH.salt = h.salt;
        AUTH.hash = h.hash;
        AUTH.mustChangePassword = true;
        AUTH.sessionSecret = crypto.randomBytes(32).toString('hex');
        AUTH.updatedAt = new Date().toISOString();
        saveAuth(AUTH);
        setSessionCookie(res, req, '');
        sendJson(res, 200, { ok: true, tempPassword: tempPw });
        return;
      }

      if (trimmed === '/api/admin/health' && req.method === 'GET') {
        const checks = {};
        const tasks = [];

        function checkTag(key, val, url) {
          if (!val) { checks[key] = { state: 'unset', label: 'Not set' }; return; }
          tasks.push(probeUrlStatus(url).then((r) => {
            checks[key] = r.ok
              ? { state: 'ok', label: 'Connected (HTTP ' + r.status + ')' }
              : { state: 'bad', label: r.status ? ('Error (HTTP ' + r.status + ')') : 'Unreachable' };
          }));
        }

        checkTag('gtmId', LIVE_CFG.gtmId, 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(LIVE_CFG.gtmId || ''));
        checkTag('ga4Id', LIVE_CFG.ga4Id, 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(LIVE_CFG.ga4Id || ''));
        checkTag('googleAdsId', LIVE_CFG.googleAdsId, 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(LIVE_CFG.googleAdsId || ''));
        checkTag('clarityId', LIVE_CFG.clarityId, 'https://www.clarity.ms/tag/' + encodeURIComponent(LIVE_CFG.clarityId || ''));
        checkTag('metaPixelId', LIVE_CFG.metaPixelId, 'https://connect.facebook.net/en_US/fbevents.js');
        checkTag('linkedinId', LIVE_CFG.linkedinId, 'https://snap.licdn.com/li.lms-analytics/insight.min.js');
        checks.gscVerify = LIVE_CFG.gscVerify ? { state: 'ok', label: 'Injected in <head>' } : { state: 'unset', label: 'Not set' };
        checks.bingVerify = LIVE_CFG.bingVerify ? { state: 'ok', label: 'Injected in <head>' } : { state: 'unset', label: 'Not set' };

        if (!LIVE_CFG.crmEndpoint) {
          checks.crmEndpoint = { state: 'unset', label: 'Not set' };
        } else {
          tasks.push(probeUrlStatus(LIVE_CFG.crmEndpoint).then((r) => {
            // Google Apps Script returns 200 or 302/405 on GET for live deployed web apps
            const live = r.ok || r.status === 302 || r.status === 405;
            checks.crmEndpoint = live
              ? { state: 'ok', label: 'Live (HTTP ' + r.status + ')' }
              : { state: 'bad', label: r.status ? ('Error (HTTP ' + r.status + ')') : 'Unreachable' };
          }));
        }

        await Promise.all(tasks);
        sendJson(res, 200, { ok: true, checkedAt: new Date().toISOString(), checks });
        return;
      }

      if (trimmed === '/api/admin/test-webhook' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const url = String(body.url || LIVE_CFG.crmEndpoint || '').trim();
        if (!/^https:\/\//.test(url)) { sendJson(res, 400, { ok: false, error: 'Enter a valid HTTPS webhook URL.' }); return; }
        const testPayload = {
          form_name: 'admin_connectivity_test',
          page_url: 'https://ddcaimarketing.com/admin/',
          name: 'Admin Test Lead',
          school: 'DDC Internal Check',
          role: 'owner_trustee',
          mobile: '+910000000000',
          email: 'admin-test@ddcaimarketing.com',
          city: 'Hyderabad',
          message: 'Live server-side webhook test from /admin/',
          is_qualified_candidate: true,
          submitted_at: new Date().toISOString()
        };
        const result = await postExternalWebhook(url, testPayload, 3);
        sendJson(res, 200, result);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
      return;
    } catch (err) {
      sendJson(res, 500, { error: 'Server error' });
      return;
    }
  }

  // ---- Legacy 301 Redirects ----
  if (REDIRECTS[trimmed]) {
    res.writeHead(301, { Location: REDIRECTS[trimmed] + reqUrl.search });
    res.end();
    return;
  }

  // ---- Static Files ----
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const target = path.join(PUBLIC_DIR, safePath);
  if (!target.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(target, (err, st) => {
    if (!err && st.isDirectory()) {
      const idx = path.join(target, 'index.html');
      fs.stat(idx, (e2, st2) => {
        if (!e2 && st2.isFile()) sendFile(req, res, idx, 200, false);
        else sendFile(req, res, path.join(PUBLIC_DIR, '404.html'), 404, true);
      });
    } else if (!err && st.isFile()) {
      sendFile(req, res, target, 200, false);
    } else {
      const htmlTry = target + '.html';
      const dirIdx = path.join(target, 'index.html');
      if (fs.existsSync(dirIdx)) sendFile(req, res, dirIdx, 200, false);
      else if (fs.existsSync(htmlTry)) sendFile(req, res, htmlTry, 200, false);
      else sendFile(req, res, path.join(PUBLIC_DIR, '404.html'), 404, true);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('DDC AI Marketing server listening on port ' + PORT + ' (admin at /admin/)');
});
