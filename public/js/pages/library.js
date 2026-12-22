import { state, api, html, render, head, empty, options, $, $$ } from '../ui.js';

const COLORS = ['#e43f3f', '#3f7fe4', '#8b4fe4', '#2fc769', '#d9418c', '#e8b33c', '#3f9fe4'];

export function vault(el) {
  render(html`<section class="hero"><h1 style="font-size:clamp(40px,8vw,76px)">Academic<b>Vault</b></h1><p class="tag">Resources by Branch</p><p>Study material organised by branch, regulation and semester.</p></section>
    <div class="divider">All branches</div><div class="grid">${state.config.branches.map(([code, name], i) => html`
    <a class="card" href="/vault/${code}" style="--c:${COLORS[i % 7]}"><span class="icon">🎓</span><h3>${code}</h3><p>${name}</p><span class="go">Explore branch →</span></a>`)}</div>`, el);
}

export async function branch(el, code) {
  const info = state.config.branches.find(b => b[0] === code);
  if (!info) return render(empty('Unknown branch.'), el);
  const d = await api('/vault/' + code);
  const uniq = key => [...new Set(d.subjects.map(s => s[key]))];
  render(html`${head(code, info[1], ['/vault', 'All branches'])}
    <div class="card row" style="margin-bottom:18px"><input class="grow" id="q" placeholder="Search subject or resource…" style="margin:0;width:auto">
      <select id="reg" style="margin:0;width:auto"><option value="">All regulations</option>${options(uniq('regulation'))}</select>
      <select id="sem" style="margin:0;width:auto"><option value="">All semesters</option>${options(uniq('semester').sort().map(n => [n, 'Semester ' + n]))}</select>
      <select id="type" style="margin:0;width:auto"><option value="">All types</option>${options([...new Set(d.resources.map(r => r.type))])}</select></div><div id="list"></div>`, el);
  function draw() {
    const [q, reg, sem, type] = ['q', 'reg', 'sem', 'type'].map(i => $('#' + i, el).value.toLowerCase());
    const cards = d.subjects.filter(s => (!reg || s.regulation.toLowerCase() === reg) && (!sem || String(s.semester) === sem)).map(s => {
      const whole = !q || `${s.name} ${s.code}`.toLowerCase().includes(q);
      const res = d.resources.filter(r => r.subject_id === s.id && (!type || r.type.toLowerCase() === type) && (whole || r.title.toLowerCase().includes(q)));
      if ((!whole && !res.length) || (type && !res.length)) return '';
      return html`<div class="card"><span class="badge">${s.regulation} · Sem ${s.semester}</span><h3>${s.name} <span class="faint">${s.code}</span></h3>
        ${res.length ? html`<div class="list">${res.map(r => html`<div><span><b>${r.title}</b><br><span class="faint">${r.type} · ${r.downloads} opens</span></span>
          <a class="btn small soft" href="/api/resources/${r.id}/open" target="_blank" rel="noopener">${r.filename ? 'Download' : 'Open ↗'}</a></div>`)}</div>`
        : html`<p class="faint">Resources coming soon.</p>`}</div>`;
    }).filter(Boolean);
    render(cards.length ? html`<div class="grid">${cards}</div>` : empty('Nothing matches yet.'), $('#list', el));
  }
  $$('input,select', el).forEach(i => i.oninput = draw);
  draw();
}

export async function store(el) {
  const items = await api('/products');
  let cat = '';
  render(html`${head(html`Academic <b>Store</b>`, 'Student essentials and practical engineering products.')}
    <div class="card row" style="margin-bottom:20px"><span class="faint grow">As an Amazon Associate we earn from qualifying purchases. Prices are indicative; check the seller's page.</span>
      ${['', ...new Set(items.map(p => p.category))].map(c => html`<button class="btn small" data-c="${c}">${c || 'All'}</button>`)}</div><div id="list"></div>`, el);
  const rupee = n => '₹' + Number(n).toLocaleString('en-IN');
  function draw() {
    $$('[data-c]', el).forEach(b => b.classList.toggle('soft', b.dataset.c === cat));
    const list = items.filter(p => !cat || p.category === cat);
    render(list.length ? html`<div class="grid">${list.map(p => html`<div class="card">
      ${p.image ? html`<img src="${p.image}" alt="" loading="lazy" style="width:100%;height:160px;object-fit:contain;background:#fff;border-radius:10px;margin-bottom:12px">` : ''}
      <span class="faint">${p.brand}</span> ${p.featured ? html`<span class="badge red">Featured</span>` : ''}<h3>${p.name}</h3><p>${p.description}</p>
      <div class="row" style="justify-content:space-between;margin-top:16px"><div><b style="font-size:20px">${rupee(p.price)}</b><br>${p.mrp > p.price ? html`<span class="strike">${rupee(p.mrp)}</span>` : ''}</div>
      <a class="btn soft" href="/api/products/${p.id}/go" target="_blank" rel="sponsored noopener">View product</a></div></div>`)}</div>` : empty('No products yet.'), $('#list', el));
  }
  $$('[data-c]', el).forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
  draw();
}

export async function opportunities(el) {
  const items = await api('/opportunities');
  render(html`${head('Opportunities', 'Internships, hackathons and scholarships, sorted by deadline.')}
    ${items.length ? html`<div class="grid">${items.map(o => html`<div class="card"><span class="badge red">${o.type}</span> <span class="faint">${o.location}</span><h3>${o.title}</h3><p>${o.org}</p><p class="faint">${o.description}</p>
      <div class="row" style="justify-content:space-between;margin-top:14px"><span class="faint">${o.deadline ? 'Apply by ' + o.deadline : 'Open'}</span><a class="btn small soft" href="${o.url}" target="_blank" rel="noopener">Apply ↗</a></div></div>`)}</div>`
    : empty('No open opportunities right now. Check back soon.')}`, el);
}
