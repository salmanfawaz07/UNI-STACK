import http from 'node:http';
import fs from 'node:fs';
import { pipeline } from 'node:stream';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch {}

const { get, run } = await import('./db.js');
const { hashPassword } = await import('./auth.js');
const { handleApi } = await import('./routes.js');
const { seed } = await import('./seed.js');
const { send, HttpError } = await import('./http.js');

seed();

if (!get("SELECT 1 FROM users WHERE role='admin'")) {
  const mail = (process.env.ADMIN_EMAIL || 'admin@unistack.local').toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  run(`INSERT INTO users(name,email,pass,role) VALUES('Admin',?,?,'admin')
    ON CONFLICT(email) DO UPDATE SET role='admin', pass=excluded.pass`, mail, hashPassword(pass));
  console.log(`\n  Admin account created\n  Email:    ${mail}\n  Password: ${process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : pass}\n  Change it after your first login.\n`);
}

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const CSP = [
  "default-src 'self'", "script-src 'self' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:", "connect-src 'self' https://*.razorpay.com",
  "frame-src https://*.razorpay.com", "frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'"
].join('; ');

export const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', CSP);
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      // Block cross-site writes (CSRF).
      if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin) {
        const host = process.env.SITE_URL ? new URL(process.env.SITE_URL).host : req.headers.host;
        if (new URL(req.headers.origin).host !== host) return send(res, 403, { error: 'Cross-site request blocked.' });
      }
      return await handleApi(req, res, url);
    }
    let file = path.join(PUBLIC, path.normalize(decodeURIComponent(url.pathname)));
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(PUBLIC, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    pipeline(fs.createReadStream(file), res, () => {});
  } catch (e) {
    const status = e instanceof HttpError ? e.status : e instanceof URIError ? 400 : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Something went wrong.' : e.message });
    else res.end();
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`UniStack running at http://localhost:${server.address().port}`));
