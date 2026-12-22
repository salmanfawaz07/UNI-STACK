import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { all, get, run, db, settings, DEFAULT_SETTINGS, UPLOAD_DIR } from './db.js';
import { hashPassword, verifyPassword, startSession, endSession, currentUser } from './auth.js';
import { send, fail, readJson, readBody, str, required, httpUrl, rateLimit } from './http.js';
import { BRANCHES, CATEGORIES } from './seed.js';

const routes = [];
const route = (method, pattern, handler, access = 'public') => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ method, re, keys, handler, access });
};

const PRO_DAYS = { semester: 180, year: 365 };
const razorpayOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const clientIp = req => (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
const email = v => { const e = str(v, 200).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail(400, 'Enter a valid email address.'); return e; };
const password = v => { const p = String(v ?? ''); if (p.length < 8 || p.length > 200) fail(400, 'Password must be at least 8 characters.'); return p; };

/* ---------- public ---------- */
route('GET', '/api/config', ({ user }) => {
  const s = settings();
  return {
    user, branches: BRANCHES, categories: CATEGORIES, announcement: s.announcement, contact: s.contact_email,
    prices: { semester: +s.price_semester, year: +s.price_year },
    payments: { razorpay: razorpayOn(), upi: s.upi_id, upiName: s.upi_name },
    stats: {
      projects: get('SELECT COUNT(*) n FROM projects').n,
      resources: get('SELECT COUNT(*) n FROM resources').n,
      subjects: get('SELECT COUNT(*) n FROM subjects').n,
      students: get("SELECT COUNT(*) n FROM users WHERE role='student'").n
    }
  };
});

route('POST', '/api/auth/signup', async ({ req, res }) => {
  rateLimit('signup:' + clientIp(req), 20, 3600e3);
  const b = await readJson(req);
  const name = required(b.name, 'Name', 80), mail = email(b.email), pass = password(b.password);
  if (get('SELECT 1 FROM users WHERE email=?', mail)) fail(409, 'An account with this email already exists.');
  const r = run('INSERT INTO users(name,email,pass,branch) VALUES(?,?,?,?)', name, mail, hashPassword(pass), str(b.branch, 10));
  startSession(res, Number(r.lastInsertRowid));
  return { ok: true };
});
route('POST', '/api/auth/login', async ({ req, res }) => {
  const b = await readJson(req);
  const mail = str(b.email).toLowerCase();
  rateLimit(`login:${clientIp(req)}:${mail}`, 10, 900e3);
  const u = get('SELECT id,pass FROM users WHERE email=?', mail);
  if (!u || !verifyPassword(String(b.password ?? '').slice(0, 200), u.pass)) fail(401, 'Wrong email or password.');
  startSession(res, u.id);
  return { ok: true };
});
route('POST', '/api/auth/logout', ({ req, res }) => (endSession(req, res), { ok: true }));
route('POST', '/api/auth/password', async ({ req, res, user }) => {
  const b = await readJson(req);
  rateLimit('pw:' + user.id, 10, 900e3);
  if (!verifyPassword(String(b.current ?? ''), get('SELECT pass FROM users WHERE id=?', user.id).pass)) fail(400, 'Current password is wrong.');
  run('UPDATE users SET pass=? WHERE id=?', hashPassword(password(b.next)), user.id);
  run('DELETE FROM sessions WHERE user_id=?', user.id);
  startSession(res, user.id);
  return { ok: true };
}, 'user');

route('GET', '/api/projects', ({ query }) => {
  const where = [], p = [];
  const q = str(query.get('q'), 100);
  if (q) { where.push('(title LIKE ? OR domain LIKE ? OR stack LIKE ? OR subcategory LIKE ? OR overview LIKE ?)'); p.push(...Array(5).fill(`%${q}%`)); }
  for (const k of ['category', 'difficulty']) if (query.get(k)) { where.push(`${k}=?`); p.push(query.get(k)); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const size = 12, total = get(`SELECT COUNT(*) n FROM projects ${w}`, ...p).n;
  const page = Math.max(1, Math.min(parseInt(query.get('page')) || 1, Math.ceil(total / size) || 1));
  const items = all(`SELECT id,title,category,subcategory,difficulty,domain,stack,substr(overview,1,150) overview
    FROM projects ${w} ORDER BY id LIMIT ? OFFSET ?`, ...p, size, (page - 1) * size);
  return { items, total, page, pages: Math.ceil(total / size) || 1 };
});
route('GET', '/api/projects/random', () => get('SELECT id FROM projects ORDER BY RANDOM() LIMIT 1') || {});
route('GET', '/api/projects/:id', ({ params, user }) => {
  const p = get('SELECT * FROM projects WHERE id=?', params.id) || fail(404, 'Project not found.');
  // Full build blueprint is a Pro benefit; overview and stack stay free.
  if (!user?.pro) { p.locked = !!(p.architecture || p.monetization || p.link); p.architecture = p.monetization = p.link = ''; }
  return p;
});

route('GET', '/api/vault/:branch', ({ params }) => ({
  subjects: all('SELECT * FROM subjects WHERE branch=? ORDER BY regulation DESC, semester, name', params.branch),
  resources: all(`SELECT r.id,r.subject_id,r.title,r.type,r.url,r.filename,r.downloads FROM resources r
    JOIN subjects s ON s.id=r.subject_id WHERE s.branch=? ORDER BY r.type, r.title`, params.branch)
}));
route('GET', '/api/resources/:id/open', ({ params, res }) => {
  const r = get('SELECT * FROM resources WHERE id=?', params.id) || fail(404, 'Resource not found.');
  run('UPDATE resources SET downloads=downloads+1 WHERE id=?', r.id);
  if (!r.file) { res.writeHead(302, { Location: r.url }); return void res.end(); }
  const full = path.join(UPLOAD_DIR, path.basename(r.file));
  if (!fs.existsSync(full)) fail(404, 'File is missing on the server.');
  res.writeHead(200, {
    'Content-Type': r.file.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(r.filename)}`,
    'Content-Length': fs.statSync(full).size
  });
  pipeline(fs.createReadStream(full), res, () => {});
});

route('GET', '/api/products', () => all('SELECT id,name,brand,category,description,price,mrp,image,featured FROM products WHERE active=1 ORDER BY featured DESC, id'));
route('GET', '/api/products/:id/go', ({ params, res }) => {
  const p = get('SELECT * FROM products WHERE id=? AND active=1', params.id) || fail(404, 'Product not found.');
  run('UPDATE products SET clicks=clicks+1 WHERE id=?', p.id);
  const u = new URL(p.url), tag = settings().affiliate_tag;
  if (tag && /(^|\.)amazon\.(in|com)$/.test(u.hostname)) u.searchParams.set('tag', tag);
  res.writeHead(302, { Location: u.href }); res.end();
});

route('GET', '/api/opportunities', () => all(`SELECT * FROM opportunities WHERE active=1 AND (deadline='' OR deadline>=date('now','localtime'))
  ORDER BY CASE WHEN deadline='' THEN 1 ELSE 0 END, deadline`));

/* ---------- student data (dashboard, saved resume) ---------- */
const DATA_KEYS = ['subjects', 'tasks', 'saved', 'resume'];
route('GET', '/api/me/data/:key', ({ params, user }) => {
  const r = get('SELECT value FROM user_data WHERE user_id=? AND key=?', user.id, params.key);
  return { value: r ? JSON.parse(r.value) : null };
}, 'user');
route('PUT', '/api/me/data/:key', async ({ req, params, user }) => {
  if (!DATA_KEYS.includes(params.key)) fail(404, 'Unknown data key.');
  const b = await readJson(req, 100 * 1024);
  run(`INSERT INTO user_data(user_id,key,value) VALUES(?,?,?)
    ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value`, user.id, params.key, JSON.stringify(b.value ?? null));
  return { ok: true };
}, 'user');

/* ---------- billing: UniStack Pro ---------- */
function grantPro(userId, plan) {
  const u = get('SELECT pro_until FROM users WHERE id=?', userId);
  const from = u.pro_until && u.pro_until > new Date().toISOString() ? Date.parse(u.pro_until) : Date.now();
  run('UPDATE users SET pro_until=? WHERE id=?', new Date(from + PRO_DAYS[plan] * 864e5).toISOString(), userId);
}
const planOf = v => (Object.hasOwn(PRO_DAYS, v) ? v : fail(400, 'Unknown plan.'));
const priceOf = plan => Math.round(+settings()['price_' + plan] * 100);

route('POST', '/api/billing/order', async ({ req, user }) => {
  if (!razorpayOn()) fail(400, 'Online checkout is not configured.');
  rateLimit('order:' + user.id, 20, 3600e3);
  const plan = planOf((await readJson(req)).plan), amount = priceOf(plan);
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST', headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, currency: 'INR', receipt: `u${user.id}-${Date.now()}` }),
    signal: AbortSignal.timeout(15000)
  }).catch(() => null);
  if (!r?.ok) fail(502, 'The payment provider did not respond. Try again.');
  const order = await r.json();
  run("INSERT INTO payments(user_id,plan,amount,method,order_id) VALUES(?,?,?,'razorpay',?)", user.id, plan, amount, order.id);
  return { orderId: order.id, amount, key: process.env.RAZORPAY_KEY_ID };
}, 'user');
route('POST', '/api/billing/verify', async ({ req, user }) => {
  if (!razorpayOn()) fail(400, 'Online checkout is not configured.');
  const b = await readJson(req);
  const p = get("SELECT * FROM payments WHERE order_id=? AND user_id=? AND status='pending'", str(b.razorpay_order_id), user.id)
    || fail(404, 'Order not found.');
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${p.order_id}|${str(b.razorpay_payment_id)}`).digest('hex');
  const given = Buffer.from(str(b.razorpay_signature));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, Buffer.from(expected))) fail(400, 'Payment signature did not match.');
  run("UPDATE payments SET status='paid', ref=? WHERE id=?", str(b.razorpay_payment_id), p.id);
  grantPro(user.id, p.plan);
  return { ok: true };
}, 'user');
route('POST', '/api/billing/upi', async ({ req, user }) => {
  if (!settings().upi_id) fail(400, 'UPI payments are not set up yet.');
  rateLimit('upi:' + user.id, 10, 3600e3);
  const b = await readJson(req), plan = planOf(b.plan), ref = str(b.utr, 30);
  if (!/^\d{12}$/.test(ref)) fail(400, 'Enter the 12-digit UTR number from your UPI app.');
  if (get('SELECT 1 FROM payments WHERE ref=?', ref)) fail(409, 'This UTR was already submitted.');
  run("INSERT INTO payments(user_id,plan,amount,method,ref) VALUES(?,?,?,'upi',?)", user.id, plan, priceOf(plan), ref);
  return { ok: true };
}, 'user');
route('GET', '/api/billing/mine', ({ user }) => all('SELECT plan,amount,method,status,created_at FROM payments WHERE user_id=? ORDER BY id DESC LIMIT 20', user.id), 'user');

/* ---------- admin ---------- */
const int = (v, lo, hi, label) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) fail(400, `${label} must be ${lo}-${hi}.`); return n; };
const money = (v, label) => { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 1e7) fail(400, `${label} is not a valid amount.`); return n; };
const oneOf = (v, list, label) => (list.includes(v) ? v : fail(400, `${label} must be one of: ${list.join(', ')}`));
const flag = v => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
const branchCodes = BRANCHES.map(b => b[0]);

const ENTITIES = {
  projects: b => ({
    title: required(b.title, 'Title', 150), category: oneOf(b.category, CATEGORIES, 'Category'),
    subcategory: str(b.subcategory, 100), difficulty: oneOf(b.difficulty || 'Intermediate', ['Beginner', 'Intermediate', 'Advanced'], 'Difficulty'),
    domain: str(b.domain, 100), stack: str(b.stack, 300), overview: required(b.overview, 'Overview', 3000),
    architecture: str(b.architecture, 5000), outcomes: str(b.outcomes, 3000), monetization: str(b.monetization, 3000),
    link: httpUrl(b.link, 'Link', true)
  }),
  subjects: b => ({
    branch: oneOf(b.branch, branchCodes, 'Branch'), regulation: required(b.regulation, 'Regulation', 20),
    semester: int(b.semester, 1, 8, 'Semester'), name: required(b.name, 'Name', 150), code: str(b.code, 30)
  }),
  resources: b => {
    const v = {
      subject_id: int(b.subject_id, 1, 1e9, 'Subject'), title: required(b.title, 'Title', 200),
      type: oneOf(b.type, ['Notes', 'Syllabus', 'Previous Paper', 'Important Questions', 'Lab Manual', 'Textbook', 'Video'], 'Type'),
      url: httpUrl(b.url, 'Link', true), file: str(b.file, 100), filename: str(b.filename, 200)
    };
    if (!get('SELECT 1 FROM subjects WHERE id=?', v.subject_id)) fail(400, 'That subject does not exist.');
    if (v.file && (v.file !== path.basename(v.file) || !fs.existsSync(path.join(UPLOAD_DIR, v.file)))) fail(400, 'Uploaded file not found.');
    if (!v.url && !v.file) fail(400, 'Add a link or upload a file.');
    return v;
  },
  products: b => ({
    name: required(b.name, 'Name', 150), brand: str(b.brand, 60), category: required(b.category, 'Category', 60),
    description: str(b.description, 500), price: money(b.price, 'Price'), mrp: b.mrp ? money(b.mrp, 'MRP') : null,
    url: httpUrl(b.url, 'Affiliate link'), image: httpUrl(b.image, 'Image link', true),
    featured: flag(b.featured), active: flag(b.active ?? 1)
  }),
  opportunities: b => {
    const deadline = str(b.deadline, 10);
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) fail(400, 'Deadline must be YYYY-MM-DD.');
    return {
      title: required(b.title, 'Title', 150), org: required(b.org, 'Organisation', 100),
      type: oneOf(b.type, ['Internship', 'Hackathon', 'Scholarship', 'Contest', 'Job'], 'Type'), location: str(b.location, 100),
      deadline, url: httpUrl(b.url, 'Apply link'), description: str(b.description, 1000), active: flag(b.active ?? 1)
    };
  }
};

function save(table, values, id) {
  const cols = Object.keys(values), vals = Object.values(values);
  try {
    if (id) {
      if (!run(`UPDATE ${table} SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, ...vals, id).changes) fail(404, 'Item not found.');
      return id;
    }
    return Number(run(`INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`, ...vals).lastInsertRowid);
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) fail(409, 'That entry already exists.');
    throw e;
  }
}
const removeFiles = files => files.filter(Boolean).forEach(f => fs.rmSync(path.join(UPLOAD_DIR, path.basename(f)), { force: true }));

route('GET', '/api/admin/overview', () => ({
  users: get('SELECT COUNT(*) n FROM users').n,
  pro: get('SELECT COUNT(*) n FROM users WHERE pro_until>?', new Date().toISOString()).n,
  revenue: get("SELECT COALESCE(SUM(amount),0)/100.0 n FROM payments WHERE status='paid'").n,
  pending: get("SELECT COUNT(*) n FROM payments WHERE status='pending' AND method='upi'").n,
  clicks: get('SELECT COALESCE(SUM(clicks),0) n FROM products').n,
  downloads: get('SELECT COALESCE(SUM(downloads),0) n FROM resources').n,
  projects: get('SELECT COUNT(*) n FROM projects').n,
  resources: get('SELECT COUNT(*) n FROM resources').n
}), 'admin');

for (const [table, clean] of Object.entries(ENTITIES)) {
  route('GET', `/api/admin/${table}`, () => table === 'resources'
    ? all(`SELECT r.*, s.branch||' · Sem '||s.semester||' · '||s.name subject FROM resources r JOIN subjects s ON s.id=r.subject_id ORDER BY r.id DESC`)
    : all(`SELECT * FROM ${table} ORDER BY id DESC`), 'admin');
  route('POST', `/api/admin/${table}`, async ({ req }) => ({ id: save(table, clean(await readJson(req))) }), 'admin');
  route('PUT', `/api/admin/${table}/:id`, async ({ req, params }) => {
    const values = clean(await readJson(req));
    const old = table === 'resources' && get('SELECT file FROM resources WHERE id=?', params.id);
    save(table, values, params.id);
    if (old && old.file !== values.file) removeFiles([old.file]);
    return { ok: true };
  }, 'admin');
  route('DELETE', `/api/admin/${table}/:id`, ({ params }) => {
    const files = table === 'resources' ? all('SELECT file FROM resources WHERE id=?', params.id)
      : table === 'subjects' ? all('SELECT file FROM resources WHERE subject_id=?', params.id) : [];
    if (!run(`DELETE FROM ${table} WHERE id=?`, params.id).changes) fail(404, 'Item not found.');
    removeFiles(files.map(f => f.file));
    return { ok: true };
  }, 'admin');
}

route('POST', '/api/admin/import/:table', async ({ req, params }) => {
  if (!['projects', 'subjects', 'products', 'opportunities'].includes(params.table)) fail(404, 'Import is not supported here.');
  const { rows } = await readJson(req, 5 * 1024 * 1024);
  if (!Array.isArray(rows) || !rows.length || rows.length > 2000) fail(400, 'Provide between 1 and 2000 rows.');
  db.exec('BEGIN');
  try {
    rows.forEach((row, i) => {
      try { save(params.table, ENTITIES[params.table](row ?? {})); }
      catch (e) { e.message = `Row ${i + 2}: ${e.message}`; throw e; }
    });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { imported: rows.length };
}, 'admin');

route('POST', '/api/admin/upload', async ({ req, query }) => {
  const name = str(query.get('name'), 200), ext = path.extname(name).toLowerCase();
  if (!['.pdf', '.docx', '.pptx', '.xlsx', '.zip', '.png', '.jpg', '.jpeg'].includes(ext)) fail(400, 'Allowed: PDF, DOCX, PPTX, XLSX, ZIP, PNG, JPG.');
  if (req.headers['content-type'] !== 'application/octet-stream') fail(415, 'Unexpected upload type.');
  const body = await readBody(req, 25 * 1024 * 1024);
  if (!body.length) fail(400, 'The file is empty.');
  const file = crypto.randomUUID() + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), body);
  return { file, filename: name };
}, 'admin');

route('GET', '/api/admin/users', () => all('SELECT id,name,email,role,branch,pro_until,created_at FROM users ORDER BY id DESC LIMIT 500'), 'admin');
route('PUT', '/api/admin/users/:id', async ({ req, params, user }) => {
  const b = await readJson(req);
  const u = get('SELECT * FROM users WHERE id=?', params.id) || fail(404, 'User not found.');
  if (b.role) {
    if (u.id === user.id) fail(400, 'You cannot change your own role.');
    run('UPDATE users SET role=? WHERE id=?', oneOf(b.role, ['student', 'admin'], 'Role'), u.id);
  }
  if (b.pro === true) grantPro(u.id, 'semester');
  if (b.pro === false) run('UPDATE users SET pro_until=NULL WHERE id=?', u.id);
  return { ok: true };
}, 'admin');
route('GET', '/api/admin/payments', () => all(`SELECT p.*, u.email FROM payments p JOIN users u ON u.id=p.user_id
  WHERE NOT (p.method='razorpay' AND p.status='pending') ORDER BY p.status='pending' DESC, p.id DESC LIMIT 500`), 'admin');
route('PUT', '/api/admin/payments/:id', async ({ req, params }) => {
  const status = oneOf((await readJson(req)).status, ['paid', 'rejected'], 'Status');
  const p = get("SELECT * FROM payments WHERE id=? AND status='pending' AND method='upi'", params.id) || fail(404, 'No pending UPI payment with that id.');
  run('UPDATE payments SET status=? WHERE id=?', status, p.id);
  if (status === 'paid') grantPro(p.user_id, p.plan);
  return { ok: true };
}, 'admin');
route('GET', '/api/admin/settings', () => settings(), 'admin');
route('PUT', '/api/admin/settings', async ({ req }) => {
  const b = await readJson(req);
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (!(key in b)) continue;
    let v = str(b[key], 300);
    if (key.startsWith('price_') && !(Number(v) >= 1)) fail(400, 'Prices must be at least ₹1.');
    run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, v);
  }
  return { ok: true };
}, 'admin');

export async function handleApi(req, res, url) {
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const user = currentUser(req);
    if (r.access !== 'public' && !user) fail(401, 'Please log in first.');
    if (r.access === 'admin' && user.role !== 'admin') fail(403, 'Admins only.');
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const out = await r.handler({ req, res, params, query: url.searchParams, user });
    if (out !== undefined && !res.headersSent) send(res, 200, out);
    return;
  }
  fail(404, 'Not found.');
}
