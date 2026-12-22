import { state, api, html, render, head, empty, options, onSubmit, go, toast, $, $$ } from '../ui.js';
import { refresh } from '../app.js';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const RTYPES = ['Notes', 'Syllabus', 'Previous Paper', 'Important Questions', 'Lab Manual', 'Textbook', 'Video'];
const branches = () => state.config.branches.map(b => b[0]);
// field: [name, label, type, choices]
const SCHEMA = {
  projects: { columns: ['title', 'category', 'difficulty'], import: true, fields: () => [['title', 'Title'], ['category', 'Category', 'select', state.config.categories], ['subcategory', 'Subcategory'], ['difficulty', 'Difficulty', 'select', LEVELS], ['domain', 'Domain'], ['stack', 'Tech stack'], ['overview', 'Overview', 'area'], ['architecture', 'Architecture (Pro)', 'area'], ['outcomes', 'Learning outcomes', 'area'], ['monetization', 'Monetization (Pro)', 'area'], ['link', 'Starter resource link (Pro)']] },
  subjects: { columns: ['branch', 'regulation', 'semester', 'name', 'code'], import: true, fields: () => [['branch', 'Branch', 'select', branches()], ['regulation', 'Regulation (e.g. R22)'], ['semester', 'Semester', 'select', [1, 2, 3, 4, 5, 6, 7, 8]], ['name', 'Subject name'], ['code', 'Subject code']] },
  resources: { columns: ['title', 'type', 'subject', 'downloads'], fields: subjects => [['subject_id', 'Subject', 'select', subjects.map(s => [s.id, `${s.branch} · ${s.regulation} · Sem ${s.semester} · ${s.name}`])], ['title', 'Title'], ['type', 'Type', 'select', RTYPES], ['url', 'Link (or upload a file below)'], ['upload', 'File (max 25 MB)', 'file']] },
  products: { columns: ['name', 'category', 'price', 'clicks', 'active'], import: true, fields: () => [['name', 'Name'], ['brand', 'Brand'], ['category', 'Category'], ['description', 'Description', 'area'], ['price', 'Price (₹)', 'number'], ['mrp', 'MRP (₹)', 'number'], ['url', 'Affiliate link'], ['image', 'Image link'], ['featured', 'Featured', 'check'], ['active', 'Visible in store', 'check']] },
  opportunities: { columns: ['title', 'org', 'type', 'deadline', 'active'], import: true, fields: () => [['title', 'Title'], ['org', 'Organisation'], ['type', 'Type', 'select', ['Internship', 'Hackathon', 'Scholarship', 'Contest', 'Job']], ['location', 'Location'], ['deadline', 'Deadline', 'date'], ['url', 'Apply link'], ['description', 'Description', 'area'], ['active', 'Visible', 'check']] }
};
const TABS = ['overview', 'projects', 'subjects', 'resources', 'products', 'opportunities', 'payments', 'users', 'settings'];

// CSV parser with quoted fields.
function parseCsv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  const [header, ...body] = rows.filter(r => r.some(v => v.trim()));
  return body.map(r => Object.fromEntries(header.map((h, i) => [h.replace('\ufeff', '').trim().toLowerCase(), r[i] ?? ''])));
}
const control = ([name, label, type, choices], v) => {
  if (type === 'area') return html`<label>${label}<textarea name="${name}">${v}</textarea></label>`;
  if (type === 'select') return html`<label>${label}<select name="${name}">${options(choices, v)}</select></label>`;
  if (type === 'check') return html`<label><input type="checkbox" name="${name}" value="1" ${v ? 'checked' : ''}>${label}</label>`;
  if (type === 'file') return html`<label>${label}<input type="file" name="${name}" accept=".pdf,.docx,.pptx,.xlsx,.zip,.png,.jpg,.jpeg"></label>`;
  return html`<label>${label}<input name="${name}" type="${type || 'text'}" ${type === 'number' ? 'step=any min=0' : ''} value="${v}"></label>`;
};

async function content(el, tab) {
  const schema = SCHEMA[tab];
  const [items, subjects] = await Promise.all([api('/admin/' + tab), tab === 'resources' ? api('/admin/subjects') : []]);
  const fields = schema.fields(subjects);
  render(html`<div class="row" style="margin-bottom:12px"><input id="q" class="grow" placeholder="Filter…" style="margin:0;width:auto">
    <button class="btn red" id="add">+ Add</button>
    ${schema.import ? html`<label class="btn" style="margin:0;text-transform:none">Import CSV<input type="file" id="csv" accept=".csv" hidden></label><button class="btn" id="template">CSV template</button>` : ''}</div>
    <div class="card table" id="rows"></div><dialog></dialog>`, el);
  const dialog = $('dialog', el), reload = () => content(el, tab);
  function draw() {
    const q = $('#q', el).value.toLowerCase();
    const list = items.filter(i => !q || Object.values(i).join(' ').toLowerCase().includes(q));
    render(list.length ? html`<table><tr>${schema.columns.map(c => html`<th>${c}</th>`)}<th></th></tr>${list.slice(0, 200).map(i => html`<tr>${schema.columns.map(c => html`<td>${c === 'active' ? (i[c] ? 'Yes' : 'No') : i[c]}</td>`)}
      <td style="white-space:nowrap"><button class="btn small" data-edit="${i.id}">Edit</button> <button class="btn small soft" data-del="${i.id}">Delete</button></td></tr>`)}</table>
      ${list.length > 200 ? html`<p class="faint">Showing 200 of ${list.length}. Filter to find more.</p>` : ''}` : empty('Nothing here yet.'), $('#rows', el));
  }
  function edit(item) {
    if (tab === 'resources' && !subjects.length) return toast('Add a subject first.', true);
    render(html`<h3 style="margin-bottom:14px">${item.id ? 'Edit' : 'Add'} ${tab}</h3><form>${fields.map(f => control(f, item[f[0]] ?? (f[0] === 'active' ? 1 : '')))}
      ${item.filename ? html`<p class="faint">Current file: ${item.filename}</p>` : ''}
      <div class="row"><button class="btn red grow">Save</button><button class="btn" type="button" id="cancel">Cancel</button></div></form>`, dialog);
    $('#cancel', dialog).onclick = () => dialog.close();
    onSubmit($('form', dialog), async (data, form) => {
      if (tab === 'resources') {
        const file = form.upload.files[0];
        delete data.upload;
        Object.assign(data, { file: item.file || '', filename: item.filename || '' });
        if (file) Object.assign(data, await api('/admin/upload?name=' + encodeURIComponent(file.name), { method: 'POST', file }));
      }
      for (const [name, , type] of fields) if (type === 'check') data[name] = form[name].checked ? 1 : 0;
      await api(`/admin/${tab}${item.id ? '/' + item.id : ''}`, { method: item.id ? 'PUT' : 'POST', body: data });
      dialog.close(); toast('Saved.'); reload();
    });
    dialog.showModal();
  }
  $('#q', el).oninput = draw;
  $('#add', el).onclick = () => edit({});
  $('#rows', el).onclick = async e => {
    const { edit: id, del } = e.target.dataset;
    if (id) edit(items.find(i => i.id === +id));
    if (del && confirm(tab === 'subjects' ? 'Delete this subject and all its resources?' : 'Delete this item?')) {
      try { await api(`/admin/${tab}/${del}`, { method: 'DELETE' }); reload(); } catch (err) { toast(err.message, true); }
    }
  };
  if (schema.import) {
    $('#csv', el).onchange = async e => {
      try {
        const rows = parseCsv(await e.target.files[0].text());
        const r = await api('/admin/import/' + tab, { method: 'POST', body: { rows } });
        toast(`Imported ${r.imported} rows.`); reload();
      } catch (err) { toast(err.message, true); e.target.value = ''; }
    };
    $('#template', el).onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([fields.map(f => f[0]).join(',') + '\n'], { type: 'text/csv' }));
      a.download = tab + '.csv'; a.click();
    };
  }
  draw();
}

const EXTRA = {
  async overview(el) {
    const o = await api('/admin/overview');
    render(html`<div class="grid">${[['Students and admins', o.users], ['Pro members', o.pro], ['Revenue (₹)', o.revenue], ['UPI waiting approval', o.pending], ['Store clicks', o.clicks], ['Vault opens', o.downloads], ['Projects', o.projects], ['Vault resources', o.resources]]
      .map(([l, v]) => html`<div class="card"><span class="faint">${l}</span><div class="big" style="--c:var(--pink)">${v}</div></div>`)}</div>`, el);
  },
  async payments(el) {
    const list = await api('/admin/payments');
    render(list.length ? html`<p class="faint" style="margin-bottom:10px">Before approving, match the UTR and amount with your bank or UPI statement.</p><div class="card table"><table><tr><th>User</th><th>Plan</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th></tr>
      ${list.map(p => html`<tr><td>${p.email}</td><td>${p.plan}</td><td>₹${p.amount / 100}</td><td>${p.method}</td><td>${p.ref}</td><td>${p.status === 'pending'
        ? html`<button class="btn small red" data-id="${p.id}" data-s="paid">Approve</button> <button class="btn small" data-id="${p.id}" data-s="rejected">Reject</button>` : p.status}</td></tr>`)}</table></div>` : empty('No payments yet.'), el);
    $$('[data-id]', el).forEach(b => b.onclick = async () => {
      try { await api('/admin/payments/' + b.dataset.id, { method: 'PUT', body: { status: b.dataset.s } }); EXTRA.payments(el); } catch (e) { toast(e.message, true); }
    });
  },
  async users(el) {
    const list = await api('/admin/users'), now = new Date().toISOString();
    render(html`<div class="card table"><table><tr><th>Name</th><th>Email</th><th>Branch</th><th>Role</th><th>Pro until</th><th></th></tr>${list.map(u => html`<tr><td>${u.name}</td><td>${u.email}</td><td>${u.branch}</td><td>${u.role}</td><td>${u.pro_until > now ? u.pro_until.slice(0, 10) : '—'}</td>
      <td style="white-space:nowrap"><button class="btn small" data-id="${u.id}" data-body='${JSON.stringify({ pro: !(u.pro_until > now) })}'>${u.pro_until > now ? 'Remove Pro' : 'Give Pro'}</button>
      ${u.id !== state.config.user.id ? html`<button class="btn small" data-id="${u.id}" data-body='${JSON.stringify({ role: u.role === 'admin' ? 'student' : 'admin' })}'>${u.role === 'admin' ? 'Make student' : 'Make admin'}</button>` : ''}</td></tr>`)}</table></div>`, el);
    $$('[data-id]', el).forEach(b => b.onclick = async () => {
      if (!confirm(b.textContent + ' — are you sure?')) return;
      try { await api('/admin/users/' + b.dataset.id, { method: 'PUT', body: JSON.parse(b.dataset.body) }); EXTRA.users(el); } catch (e) { toast(e.message, true); }
    });
  },
  async settings(el) {
    const s = await api('/admin/settings');
    render(html`<form class="card" style="max-width:560px">${[['announcement', 'Announcement banner'], ['affiliate_tag', 'Amazon Associate tag (e.g. yourname-21)'], ['upi_id', 'UPI ID for Pro payments'], ['upi_name', 'UPI payee name'], ['price_semester', 'Semester Pass price (₹)'], ['price_year', 'Year Pass price (₹)'], ['contact_email', 'Contact email']]
      .map(([k, l]) => control([k, l], s[k]))}<button class="btn red">Save settings</button></form>`, el);
    onSubmit($('form', el), async d => { await api('/admin/settings', { method: 'PUT', body: d }); await refresh(); toast('Settings saved.'); });
  }
};

export async function admin(el, tab = 'overview') {
  if (!state.config.user) return go('/login?next=/admin');
  if (state.config.user.role !== 'admin') return render(empty('This area is for admins.'), el);
  if (!TABS.includes(tab)) return render(empty('Unknown admin section.'), el);
  render(html`${head('Admin', 'Manage everything on UniStack.')}<div class="tabs">${TABS.map(t => html`<a class="btn small ${t === tab ? 'on' : ''}" href="/admin/${t}">${t[0].toUpperCase() + t.slice(1)}</a>`)}</div><div id="panel"></div>`, el);
  await (EXTRA[tab] || (p => content(p, tab)))($('#panel', el));
}
