import { state, api, html, render, app, go, toast, empty, $, $$ } from './ui.js';
import { home, tools, about, privacy, terms } from './pages/home.js';
import { attendance, marks, cgpa } from './pages/calculators.js';
import { writer } from './pages/writer.js';
import { resume } from './pages/resume.js';
import { projects, project } from './pages/projects.js';
import { vault, branch, store, opportunities } from './pages/library.js';
import { login, signup, dashboard, pricing } from './pages/account.js';
import { admin } from './pages/admin.js';

const ROUTES = [
  [/^\/$/, home], [/^\/tools$/, tools], [/^\/tools\/attendance$/, attendance], [/^\/tools\/marks$/, marks],
  [/^\/tools\/cgpa$/, cgpa], [/^\/tools\/writer$/, writer], [/^\/tools\/resume$/, resume],
  [/^\/projects$/, projects], [/^\/projects\/(\d+)$/, project], [/^\/vault$/, vault], [/^\/vault\/(\w+)$/, branch],
  [/^\/store$/, store], [/^\/opportunities$/, opportunities], [/^\/pricing$/, pricing], [/^\/login$/, login],
  [/^\/signup$/, signup], [/^\/dashboard$/, dashboard], [/^\/admin(?:\/(\w+))?$/, admin],
  [/^\/about$/, about], [/^\/privacy$/, privacy], [/^\/terms$/, terms]
];

export async function refresh() {
  state.config = await api('/config');
  const { user, announcement, contact } = state.config;
  render(html`${announcement}`, $('#banner'));
  render(user
    ? html`${user.role === 'admin' ? html`<a class="btn soft" href="/admin">Admin</a>` : ''}<a class="btn" href="/dashboard">${user.name.split(' ')[0]}${user.pro ? ' ★' : ''}</a>`
    : html`<a class="btn" href="/login">Login</a><a class="btn red" href="/signup">Sign up</a>`, $('#account'));
  render(contact ? html`<a href="mailto:${contact}">Contact</a>` : '', $('#contact'));
}

let visit = 0;
async function route() {
  const id = ++visit, path = location.pathname.replace(/\/+$/, '') || '/';
  const section = path === '/' ? '/' : '/' + path.split('/')[1];
  $$('#links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === section));
  $('#links').classList.remove('open'); $('#menu').setAttribute('aria-expanded', false);
  // Each visit renders into its own container so a slow page cannot overwrite a newer one.
  const view = document.createElement('div');
  render(html`<p class="muted">Loading…</p>`, view);
  app().replaceChildren(view);
  scrollTo(0, 0);
  const match = ROUTES.find(([re]) => re.test(path));
  try {
    if (!match) return render(empty('That page does not exist.'), view);
    await match[1](view, ...match[0].exec(path).slice(1));
  } catch (e) {
    if (id === visit) render(empty(e.message), view);
  }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || a.target || a.hasAttribute('download') || a.pathname.startsWith('/api/') || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); go(a.getAttribute('href'));
});
$('#menu').onclick = () => $('#menu').setAttribute('aria-expanded', $('#links').classList.toggle('open'));
$('#year').textContent = new Date().getFullYear();
addEventListener('popstate', route);
refresh().then(route).catch(e => { toast(e.message, true); render(empty('Could not reach the server. Refresh to try again.')); });
