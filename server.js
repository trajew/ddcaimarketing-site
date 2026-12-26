const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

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

function sendFile(req, res, filePath, statusCode) {
  const ext = path.extname(filePath).toLowerCase();
  const headers = Object.assign({ 'Content-Type': MIME[ext] || 'application/octet-stream' }, baseHeaders(ext));
  if (statusCode === 404) headers['Cache-Control'] = 'no-store';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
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

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  let pathname = decodeURIComponent(reqUrl.pathname || '/');
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (REDIRECTS[trimmed]) {
    res.writeHead(301, { Location: REDIRECTS[trimmed] + reqUrl.search });
    res.end();
    return;
  }

  // Prevent directory traversal
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let target = path.join(PUBLIC_DIR, safePath);
  if (!target.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(target, (err, st) => {
    if (!err && st.isDirectory()) {
      const idx = path.join(target, 'index.html');
      fs.stat(idx, (e2, st2) => {
        if (!e2 && st2.isFile()) sendFile(req, res, idx, 200);
        else sendFile(req, res, path.join(PUBLIC_DIR, '404.html'), 404);
      });
    } else if (!err && st.isFile()) {
      sendFile(req, res, target, 200);
    } else {
      const htmlTry = target + '.html';
      const dirIdx = path.join(target, 'index.html');
      if (fs.existsSync(dirIdx)) sendFile(req, res, dirIdx, 200);
      else if (fs.existsSync(htmlTry)) sendFile(req, res, htmlTry, 200);
      else sendFile(req, res, path.join(PUBLIC_DIR, '404.html'), 404);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('DDC AI Marketing server listening on port ' + PORT);
});