import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unistack-'));
Object.assign(process.env, { DATA_DIR: dir, PORT: '0', ADMIN_EMAIL: 'admin@test.in', ADMIN_PASSWORD: 'admin-pass-123', RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '', SITE_URL: '', NODE_ENV: 'test' });

let base, server;
before(async () => {
  ({ server } = await import('../server/index.js'));
  if (!server.listening) await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); server.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(base + url, {
      method, redirect: 'manual',
      headers: { cookie, ...(body ? { 'content-type': raw ? 'application/octet-stream' : 'application/json' } : {}), ...headers },
      body: body ? (raw ? body : JSON.stringify(body)) : undefined
    });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    const data = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text();
    return { status: r.status, data, headers: r.headers };
  };
}
const admin = client(), student = client(), guest = client();

test('public content is seeded', async () => {
  assert.equal((await guest('GET', '/api/projects')).data.total, 45);
  assert.equal((await guest('GET', '/api/products')).data.length, 2);
  assert.ok((await guest('GET', '/api/vault/CSE')).data.subjects.length);
});
test('signup, login and access control', async () => {
  assert.equal((await student('POST', '/api/auth/signup', { name: 'S', email: 's@test.in', password: 'short' })).status, 400);
  assert.equal((await student('POST', '/api/auth/signup', { name: 'S', email: 's@test.in', password: 'student-pass' })).status, 200);
  assert.equal((await student('GET', '/api/admin/users')).status, 403);
  assert.equal((await guest('GET', '/api/admin/users')).status, 401);
  assert.equal((await admin('POST', '/api/auth/login', { email: 'admin@test.in', password: 'admin-pass-123' })).status, 200);
  assert.equal((await guest('POST', '/api/auth/login', { email: 'admin@test.in', password: 'nope' })).status, 401);
});
test('cross-site writes are blocked', async () => {
  assert.equal((await admin('POST', '/api/auth/logout', {}, { origin: 'https://evil.example' })).status, 403);
});
test('project blueprint is locked until Pro is approved', async () => {
  let p = (await student('GET', '/api/projects/1')).data;
  assert.equal(p.locked, true); assert.equal(p.architecture, '');
  await admin('PUT', '/api/admin/settings', { upi_id: 'x@upi' });
  assert.equal((await student('POST', '/api/billing/upi', { plan: 'semester', utr: '12' })).status, 400);
  assert.equal((await student('POST', '/api/billing/upi', { plan: 'semester', utr: '123456789012' })).status, 200);
  assert.equal((await student('POST', '/api/billing/upi', { plan: 'year', utr: '123456789012' })).status, 409);
  const [pay] = (await admin('GET', '/api/admin/payments')).data;
  assert.equal((await admin('PUT', `/api/admin/payments/${pay.id}`, { status: 'paid' })).status, 200);
  p = (await student('GET', '/api/projects/1')).data;
  assert.ok(p.architecture);
  assert.equal((await admin('GET', '/api/admin/overview')).data.revenue, 149);
});
test('admin uploads a vault file and a student downloads it', async () => {
  const up = await admin('POST', '/api/admin/upload?name=unit1.pdf', Buffer.from('%PDF-1.4 test'));
  assert.equal(up.status, 200);
  const r = await admin('POST', '/api/admin/resources', { subject_id: 1, title: 'Unit 1', type: 'Notes', ...up.data });
  assert.equal(r.status, 200);
  const dl = await guest('GET', `/api/resources/${r.data.id}/open`);
  assert.equal(dl.data, '%PDF-1.4 test');
  assert.match(dl.headers.get('content-disposition'), /unit1\.pdf/);
  await admin('DELETE', `/api/admin/resources/${r.data.id}`);
  assert.equal(fs.readdirSync(path.join(dir, 'uploads')).length, 0);
  assert.equal((await admin('POST', '/api/admin/upload?name=x.html', Buffer.from('a'))).status, 400);
});
test('bulk import is all or nothing', async () => {
  const good = { title: 'T', category: 'IoT', overview: 'O' };
  assert.equal((await admin('POST', '/api/admin/import/projects', { rows: [good, { title: 'bad' }] })).status, 400);
  assert.equal((await guest('GET', '/api/projects')).data.total, 45);
  assert.equal((await admin('POST', '/api/admin/import/projects', { rows: [good] })).data.imported, 1);
});
test('store redirect adds the affiliate tag; unsafe links are refused', async () => {
  await admin('PUT', '/api/admin/settings', { affiliate_tag: 'unistack-21' });
  const r = await guest('GET', '/api/products/1/go');
  assert.equal(r.status, 302); assert.match(r.headers.get('location'), /tag=unistack-21/);
  assert.equal((await admin('POST', '/api/admin/products', { name: 'n', category: 'c', price: 1, url: 'javascript:alert(1)' })).status, 400);
});
test('saved student data round-trips', async () => {
  await student('PUT', '/api/me/data/tasks', { value: [{ t: 'exam' }] });
  assert.deepEqual((await student('GET', '/api/me/data/tasks')).data.value, [{ t: 'exam' }]);
  assert.equal((await student('PUT', '/api/me/data/other', { value: 1 })).status, 404);
});
test('static files cannot escape the public folder', async () => {
  const r = await guest('GET', '/..%2fserver%2fdb.js');
  assert.ok(!String(r.data).includes('DatabaseSync'));
});
