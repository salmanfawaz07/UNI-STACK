export const state = { config: null };
export const app = () => document.getElementById('app');

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Tagged template: every value is escaped unless wrapped in raw() or produced by html``.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Safe(String(s));
export function html(strings, ...values) {
  const out = v => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(out).join('') : v === false || v == null ? '' : String(v).replace(/[&<>"']/g, c => ESC[c]);
  return new Safe(strings.reduce((a, s, i) => a + s + (i < values.length ? out(values[i]) : ''), ''));
}
export function render(content, el = app()) { el.innerHTML = String(content); return el; }
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(message, error) {
  const d = document.createElement('div');
  d.textContent = message; if (error) d.className = 'err';
  document.getElementById('toast').replaceChildren(d);
  setTimeout(() => d.remove(), 4000);
}
export async function api(url, { method = 'GET', body, file } = {}) {
  const r = await fetch('/api' + url, {
    method,
    headers: file ? { 'Content-Type': 'application/octet-stream' } : body ? { 'Content-Type': 'application/json' } : {},
    body: file || (body ? JSON.stringify(body) : undefined)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
export const formData = form => Object.fromEntries(new FormData(form));
export function onSubmit(form, handler) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const b = form.querySelector('button[type=submit],button:not([type])');
    if (b) b.disabled = true;
    try { await handler(formData(form), form); } catch (err) { toast(err.message, true); }
    if (b) b.disabled = false;
  });
}
export const go = path => { history.pushState(null, '', path); dispatchEvent(new PopStateEvent('popstate')); };
export const head = (title, sub, back) => html`<div class="head">${back ? html`<a class="back" href="${back[0]}">← ${back[1]}</a>` : ''}<h1>${title}</h1><p>${sub}</p></div>`;
export const empty = text => html`<div class="empty">${text}</div>`;
export const options = (list, selected) => list.map(v => {
  const [value, label] = Array.isArray(v) ? v : [v, v];
  return html`<option value="${value}" ${String(value) === String(selected) ? 'selected' : ''}>${label}</option>`;
});
// Saved in the account when logged in, otherwise in this browser.
export async function loadData(key, fallback) {
  if (state.config.user) return (await api('/me/data/' + key)).value ?? fallback;
  try { return JSON.parse(localStorage.getItem('us_' + key)) ?? fallback; } catch { return fallback; }
}
export async function saveData(key, value) {
  if (state.config.user) return api('/me/data/' + key, { method: 'PUT', body: { value } });
  try { localStorage.setItem('us_' + key, JSON.stringify(value)); } catch {}
}
