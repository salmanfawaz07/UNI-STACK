export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
export async function readBody(req, limit = 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) fail(413, 'That upload is too large.');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
export async function readJson(req, limit) {
  if (!String(req.headers['content-type']).startsWith('application/json')) fail(415, 'Expected JSON.');
  try {
    const v = JSON.parse((await readBody(req, limit)).toString() || '{}');
    if (!v || typeof v !== 'object') throw 0;
    return v;
  } catch (e) { if (e instanceof HttpError) throw e; fail(400, 'Invalid JSON.'); }
}

export const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
export function required(v, label, max) { const s = str(v, max); if (!s) fail(400, `${label} is required.`); return s; }
export function httpUrl(v, label = 'Link', optional = false) {
  const s = str(v, 1000);
  if (!s && optional) return '';
  try { const u = new URL(s); if (u.protocol === 'https:' || u.protocol === 'http:') return u.href; } catch {}
  return fail(400, `${label} must be a full http(s) URL.`);
}

const hits = new Map();
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  if (hits.size > 10000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  let h = hits.get(key);
  if (!h || h.reset < now) hits.set(key, h = { n: 0, reset: now + windowMs });
  if (++h.n > max) fail(429, 'Too many attempts. Try again in a few minutes.');
}
