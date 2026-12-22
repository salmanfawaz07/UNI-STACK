import crypto from 'node:crypto';
import { get, run } from './db.js';

const SESSION_DAYS = 30;
const sha = v => crypto.createHash('sha256').update(v).digest('hex');

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(password, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const cookie = (value, maxAge) =>
  `us_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}` +
  (process.env.NODE_ENV === 'production' ? '; Secure' : '');

const readToken = req => /(?:^|;\s*)us_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];

export function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  run('DELETE FROM sessions WHERE expires < ?', Date.now());
  run('INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)', sha(token), userId, Date.now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', cookie(token, SESSION_DAYS * 86400));
}
export function endSession(req, res) {
  const t = readToken(req);
  if (t) run('DELETE FROM sessions WHERE token=?', sha(t));
  res.setHeader('Set-Cookie', cookie('', 0));
}
export function currentUser(req) {
  const t = readToken(req);
  if (!t) return null;
  const u = get(`SELECT u.id,u.name,u.email,u.role,u.branch,u.pro_until FROM sessions s
    JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?`, sha(t), Date.now());
  if (!u) return null;
  u.pro = u.role === 'admin' || (!!u.pro_until && u.pro_until > new Date().toISOString());
  return u;
}
