import { state, api, html, render, head, empty, options, go, loadData, saveData, toast, $ } from '../ui.js';

export async function projects(el) {
  const q = new URLSearchParams(location.search);
  render(html`${head('Project Lab', 'Practical engineering projects to build your portfolio.', ['/tools', 'Back to tools'])}
    <div class="card row" style="margin-bottom:18px">
      <input class="grow" id="q" placeholder="Search by project, tech or domain…" value="${q.get('q') || ''}" style="margin:0;width:auto">
      <select id="category" style="margin:0;width:auto"><option value="">All categories</option>${options(state.config.categories, q.get('category'))}</select>
      <select id="difficulty" style="margin:0;width:auto"><option value="">All levels</option>${options(['Beginner', 'Intermediate', 'Advanced'], q.get('difficulty'))}</select>
      <button class="btn red" id="surprise">Surprise me</button></div>
    <div id="list"></div>`, el);
  let seq = 0, timer;
  async function load(page = 1) {
    const id = ++seq, p = new URLSearchParams({ page });
    for (const k of ['q', 'category', 'difficulty']) if ($('#' + k, el).value) p.set(k, $('#' + k, el).value);
    history.replaceState(null, '', '/projects?' + p);
    const d = await api('/projects?' + p);
    if (id !== seq) return;
    render(html`<p class="faint" style="margin-bottom:10px">${d.total} project(s)</p>
      ${d.items.length ? html`<div class="grid">${d.items.map(x => html`<a class="card" href="/projects/${x.id}"><span class="badge">${x.difficulty}</span> <span class="faint">${x.domain}</span>
        <h3>${x.title}</h3><p>${x.overview}…</p><span class="go">${x.category}</span></a>`)}</div>
      <div class="row" style="justify-content:center;margin-top:24px"><button class="btn" id="prev" ${d.page <= 1 ? 'disabled' : ''}>← Prev</button><span class="muted">Page ${d.page} of ${d.pages}</span><button class="btn" id="next" ${d.page >= d.pages ? 'disabled' : ''}>Next →</button></div>`
      : empty('No projects match. Try a different search.')}`, $('#list', el));
    if ($('#prev', el)) { $('#prev', el).onclick = () => load(d.page - 1); $('#next', el).onclick = () => load(d.page + 1); }
  }
  $('#q', el).oninput = () => { clearTimeout(timer); timer = setTimeout(() => el.isConnected && load(), 250); };
  $('#category', el).onchange = $('#difficulty', el).onchange = () => load();
  $('#surprise', el).onclick = async () => { const r = await api('/projects/random'); if (r.id) go('/projects/' + r.id); };
  await load(+q.get('page') || 1);
}

export async function project(el, id) {
  const [p, saved] = await Promise.all([api('/projects/' + id), loadData('saved', [])]);
  const block = (t, v) => v ? html`<div class="card"><h3 style="margin-top:0">${t}</h3><p class="pre">${v}</p></div>` : '';
  render(html`${head(p.title, `${p.category}${p.subcategory ? ' · ' + p.subcategory : ''}`, ['/projects', 'Back to Project Lab'])}
    <div class="row" style="margin-bottom:18px"><span class="badge red">${p.difficulty}</span>${p.domain ? html`<span class="badge">${p.domain}</span>` : ''}<button class="btn small" id="save">${saved.some(s => s.id === p.id) ? '★ Saved' : '☆ Save'}</button></div>
    <div style="display:grid;gap:14px;max-width:820px">
      ${block('Overview', p.overview)}${block('Tech stack', p.stack)}${block('What you will learn', p.outcomes)}
      ${p.locked ? html`<div class="card feature" style="border-color:#e8b33c55"><div><h3 style="margin-top:0">🔒 Build blueprint</h3><p>Architecture, monetization ideas and starter links are part of UniStack Pro.</p></div><a class="btn red" href="/pricing">Unlock with Pro</a></div>`
      : html`${block('Architecture', p.architecture)}${block('Monetization', p.monetization)}${p.link ? html`<a class="btn soft" href="${p.link}" target="_blank" rel="noopener">Starter resources ↗</a>` : ''}`}
    </div>`, el);
  $('#save', el).onclick = async e => {
    const i = saved.findIndex(s => s.id === p.id);
    i < 0 ? saved.push({ id: p.id, title: p.title }) : saved.splice(i, 1);
    await saveData('saved', saved).catch(err => toast(err.message, true));
    e.target.textContent = i < 0 ? '★ Saved' : '☆ Save';
  };
}
