import { state, html, raw, render, head, toast, loadData, saveData, $, $$ } from '../ui.js';

const TEMPLATES = [['modern', 'Modern'], ['minimalist', 'Minimalist'], ['executive', 'Executive', true], ['compact', 'Compact'], ['creative', 'Creative', true]];
const PERSONAL = [['name', 'Full name'], ['title', 'Job title'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location'], ['linkedin', 'LinkedIn'], ['github', 'GitHub / Portfolio']];
const LISTS = {
  experience: ['Experience', [['role', 'Role'], ['org', 'Company'], ['when', 'Duration'], ['points', 'Achievements (one per line)', true]]],
  education: ['Education', [['role', 'Degree'], ['org', 'College'], ['when', 'Years'], ['points', 'Score / details', true]]],
  projects: ['Projects', [['role', 'Project name'], ['org', 'Tech stack'], ['when', 'Year or link'], ['points', 'What you built (one per line)', true]]]
};

export async function resume(el) {
  const r = await loadData('resume', { template: 'modern', personal: {}, summary: '', skills: '', experience: [{}], education: [{}], projects: [{}] });
  const locked = t => TEMPLATES.find(x => x[0] === t)[2] && !state.config.user?.pro;
  if (locked(r.template)) r.template = 'modern';
  const input = (path, label, value, area) => html`<label>${label}${area ? html`<textarea data-p="${path}">${value}</textarea>` : html`<input data-p="${path}" value="${value}">`}</label>`;
  const form = () => html`
    <div class="card"><div class="two">${PERSONAL.map(([k, l]) => input('personal.' + k, l, r.personal[k] || ''))}</div>
      ${input('summary', 'Summary', r.summary, true)}${input('skills', 'Skills (comma separated)', r.skills, true)}</div>
    ${Object.entries(LISTS).map(([key, [title, fields]]) => html`<div class="card"><h3 style="margin-top:0">${title}</h3>
      ${r[key].map((item, i) => html`<div style="border-bottom:1px solid var(--line);margin-bottom:14px">${fields.map(([f, l, area]) => input(`${key}.${i}.${f}`, l, item[f] || '', area))}<button class="btn small" data-remove="${key}.${i}" style="margin-bottom:12px">Remove</button></div>`)}
      <button class="btn small soft" data-add="${key}">+ Add</button></div>`)}`;
  const sheet = () => {
    const p = r.personal, contact = [p.email, p.phone, p.location, p.linkedin, p.github].filter(Boolean).join('  ·  ');
    const section = (title, body) => body ? html`<h4>${title}</h4>${body}` : '';
    const entries = key => {
      const items = r[key].filter(x => x.role || x.org);
      return items.length ? items.map(x => html`<div class="entry"><span>${x.when}</span><b>${x.role}</b>${x.org ? ' — ' + x.org : ''}
        ${x.points ? html`<ul>${x.points.split('\n').filter(Boolean).map(t => html`<li>${t}</li>`)}</ul>` : ''}</div>`) : '';
    };
    return html`<article class="sheet ${r.template}"><header><h2>${p.name || 'Your Name'}</h2><div>${p.title}</div><div>${contact}</div></header>
      ${section('Summary', r.summary && html`<p class="pre">${r.summary}</p>`)}${section('Skills', r.skills)}
      ${section('Experience', entries('experience'))}${section('Projects', entries('projects'))}${section('Education', entries('education'))}</article>`;
  };
  render(html`<div class="no-print">${head('Resume Builder', state.config.user ? 'Saved to your account as you type.' : 'Saved in this browser as you type.', ['/tools', 'Back to tools'])}
      <div class="row" style="margin-bottom:18px"><div class="tabs grow" style="margin:0">${TEMPLATES.map(([id, n]) => html`<button class="btn small ${r.template === id ? 'on' : ''}" data-t="${id}">${n}${locked(id) ? ' 🔒' : ''}</button>`)}</div>
      <button class="btn red" id="print">↓ Download PDF</button></div></div>
    <div class="split"><div class="side no-print" id="form"></div><div id="preview"></div></div>`, el);
  const preview = () => render(sheet(), $('#preview', el));
  let timer;
  const changed = () => { preview(); clearTimeout(timer); timer = setTimeout(() => saveData('resume', r).catch(e => toast(e.message, true)), 700); };
  const build = () => { render(form(), $('#form', el)); preview(); };
  build();
  $('#form', el).addEventListener('input', e => {
    const keys = e.target.dataset.p?.split('.'); if (!keys) return;
    const last = keys.pop();
    keys.reduce((o, k) => o[k], r)[last] = e.target.value;
    changed();
  });
  $('#form', el).addEventListener('click', e => {
    const { add, remove } = e.target.dataset;
    if (add) r[add].push({});
    else if (remove) { const [k, i] = remove.split('.'); r[k].splice(+i, 1); }
    else return;
    build(); changed();
  });
  $$('[data-t]', el).forEach(b => b.onclick = () => {
    if (locked(b.dataset.t)) return toast('This template is part of UniStack Pro.', true);
    r.template = b.dataset.t;
    $$('[data-t]', el).forEach(x => x.classList.toggle('on', x === b));
    changed();
  });
  $('#print', el).onclick = () => (r.personal.name ? print() : toast('Add your name first.', true));
}
