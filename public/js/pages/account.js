import { state, api, html, render, head, empty, options, onSubmit, go, toast, loadData, saveData, $, $$ } from '../ui.js';
import { refresh } from '../app.js';
import { attendanceResult } from './calculators.js';

const next = () => { const n = new URLSearchParams(location.search).get('next'); return n && /^\/(?!\/)[\w/-]*$/.test(n) ? n : '/dashboard'; };

function authPage(el, signingUp) {
  render(html`<div class="narrow">${head(signingUp ? 'Create your account' : 'Welcome back', signingUp ? 'Free. Save your attendance, deadlines and resume.' : 'Log in to UniStack.')}
    <form class="card">
      ${signingUp ? html`<label>Name<input name="name" autocomplete="name" required maxlength="80"></label>` : ''}
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Password<input name="password" type="password" autocomplete="${signingUp ? 'new-password' : 'current-password'}" minlength="${signingUp ? 8 : 1}" required></label>
      ${signingUp ? html`<label>Branch<select name="branch">${options(state.config.branches.map(b => b[0]))}</select></label>` : ''}
      <button class="btn red full">${signingUp ? 'Sign up' : 'Log in'}</button>
      <p class="faint" style="margin-top:12px;text-align:center">${signingUp ? html`Already have an account? <a href="/login"><u>Log in</u></a>` : html`New here? <a href="/signup"><u>Sign up</u></a>`}</p>
    </form></div>`, el);
  onSubmit($('form', el), async d => {
    await api(signingUp ? '/auth/signup' : '/auth/login', { method: 'POST', body: d });
    await refresh(); go(next());
  });
}
export const login = el => authPage(el, false);
export const signup = el => authPage(el, true);

export async function dashboard(el) {
  const { user } = state.config;
  if (!user) return go('/login?next=/dashboard');
  const [subjects, tasks, saved, pays] = await Promise.all([loadData('subjects', []), loadData('tasks', []), loadData('saved', []), api('/billing/mine')]);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = d => Math.round((new Date(d + 'T00:00') - today) / 864e5);
  const persist = async (key, value) => { try { await saveData(key, value); draw(); } catch (e) { toast(e.message, true); } };
  function draw() {
    tasks.sort((a, b) => a.date.localeCompare(b.date));
    render(html`${head('Hi, ' + user.name.split(' ')[0], user.pro ? (user.pro_until ? 'UniStack Pro until ' + new Date(user.pro_until).toLocaleDateString('en-IN') : 'Pro access') : 'Free plan')}
    <div class="grid" style="align-items:start">
      <div class="card"><h3 style="margin-top:0">📊 Attendance by subject</h3>
        <div class="list">${subjects.map((s, i) => { const a = attendanceResult(s.total, s.done); return html`<div><span><b>${s.name}</b><br><span style="color:var(--${a.safe ? 'green' : 'red'})">${s.total ? a.pct.toFixed(1) + '%' : 'No classes yet'}</span>
          <span class="faint">${s.done}/${s.total}${s.total ? (a.safe ? ` · can miss ${a.canBunk}` : ` · attend next ${a.mustAttend}`) : ''}</span></span>
          <span class="row"><button class="btn small" data-mark="${i}:1">Present</button><button class="btn small" data-mark="${i}:0">Absent</button><button class="btn small" data-del="subjects:${i}" aria-label="Delete">✕</button></span></div>`; })}</div>
        <form id="addSub" style="margin-top:14px"><label>Subject<input name="name" required maxlength="60"></label><div class="two"><label>Attended<input name="done" type="number" min="0" value="0" required></label><label>Conducted<input name="total" type="number" min="0" value="0" required></label></div><button class="btn small soft">+ Add subject</button></form></div>
      <div class="card"><h3 style="margin-top:0">⏳ Deadlines</h3>
        <div class="list">${tasks.map((t, i) => { const n = days(t.date); return html`<div><span><b>${t.title}</b><br><span class="faint">${t.date} · ${n < 0 ? 'past' : n === 0 ? 'today' : n + ' day(s) left'}</span></span><button class="btn small" data-del="tasks:${i}">Done</button></div>`; })}</div>
        <form id="addTask" style="margin-top:14px"><label>Exam or assignment<input name="title" required maxlength="80"></label><label>Date<input name="date" type="date" required></label><button class="btn small soft">+ Add deadline</button></form></div>
      <div class="card"><h3 style="margin-top:0">★ Saved projects</h3>${saved.length ? html`<div class="list">${saved.map(p => html`<div><a href="/projects/${p.id}">${p.title}</a><span>→</span></div>`)}</div>` : html`<p>Save projects from the <a href="/projects"><u>Project Lab</u></a>.</p>`}</div>
      <div class="card"><h3 style="margin-top:0">Account</h3><p>${user.email}</p>
        ${pays.length ? html`<div class="list">${pays.filter(p => !(p.method === 'razorpay' && p.status === 'pending')).map(p => html`<div><span>${p.plan} · ₹${p.amount / 100}</span><span class="badge">${p.status}</span></div>`)}</div>` : ''}
        <form id="pw" style="margin-top:14px"><label>Current password<input name="current" type="password" required></label><label>New password<input name="next" type="password" minlength="8" required></label><button class="btn small">Change password</button></form>
        <button class="btn full" id="logout" style="margin-top:14px">Log out</button></div>
    </div>`, el);
    onSubmit($('#addSub', el), d => { const done = +d.done, total = +d.total; if (done > total) throw new Error('Attended cannot exceed conducted.'); subjects.push({ name: d.name, done, total }); return persist('subjects', subjects); });
    onSubmit($('#addTask', el), d => { tasks.push(d); return persist('tasks', tasks); });
    onSubmit($('#pw', el), async (d, f) => { await api('/auth/password', { method: 'POST', body: d }); f.reset(); toast('Password changed.'); });
    $$('[data-mark]', el).forEach(b => b.onclick = () => { const [i, p] = b.dataset.mark.split(':').map(Number); subjects[i].total++; subjects[i].done += p; persist('subjects', subjects); });
    $$('[data-del]', el).forEach(b => b.onclick = () => { const [key, i] = b.dataset.del.split(':'); const list = key === 'tasks' ? tasks : subjects; list.splice(+i, 1); persist(key, list); });
    $('#logout', el).onclick = async () => { await api('/auth/logout', { method: 'POST', body: {} }); await refresh(); go('/'); };
  }
  draw();
}

function loadCheckout() {
  return window.Razorpay ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load checkout.'));
    document.head.append(s);
  });
}

export function pricing(el) {
  const { user, prices, payments } = state.config;
  const plans = [['semester', 'Semester Pass', '6 months'], ['year', 'Year Pass', '12 months']];
  render(html`${head(html`UniStack <b>Pro</b>`, 'One payment. No auto-renewal. Core tools stay free.')}
    <div class="grid">
      <div class="card"><h3 style="margin-top:0">Free</h3><div class="price">₹0</div><ul class="ticks"><li>All calculators</li><li>Assignment writer</li><li>Academic Vault</li><li>Project overviews</li><li>3 resume templates</li><li>Dashboard and deadlines</li></ul></div>
      ${plans.map(([id, name, period]) => html`<div class="card" style="border-color:#e43f3f66"><h3 style="margin-top:0">${name}</h3><div class="price">₹${prices[id]}</div><p>for ${period}</p>
        <ul class="ticks"><li>Everything in Free</li><li>Full project blueprints</li><li>Executive and Creative resume templates</li></ul>
        <button class="btn red full" data-plan="${id}">Get ${name}</button></div>`)}
    </div><div id="pay" style="margin-top:20px"></div>`, el);
  $$('[data-plan]', el).forEach(b => b.onclick = async () => {
    const plan = b.dataset.plan;
    if (!user) return go('/login?next=/pricing');
    try {
      if (payments.razorpay) {
        await loadCheckout();
        const o = await api('/billing/order', { method: 'POST', body: { plan } });
        new window.Razorpay({
          key: o.key, amount: o.amount, currency: 'INR', order_id: o.orderId, name: 'UniStack', prefill: { name: user.name, email: user.email },
          handler: async res => { try { await api('/billing/verify', { method: 'POST', body: res }); await refresh(); toast('You are Pro now!'); go('/dashboard'); } catch (e) { toast(e.message, true); } }
        }).open();
      } else if (payments.upi) {
        const link = 'upi://pay?' + new URLSearchParams({ pa: payments.upi, pn: payments.upiName, am: prices[plan], cu: 'INR', tn: 'UniStack ' + plan });
        render(html`<form class="card narrow"><h3 style="margin-top:0">Pay ₹${prices[plan]} by UPI</h3><p>Send to <b>${payments.upi}</b> (${payments.upiName}), then enter the 12-digit UTR from your UPI app. Pro is activated after we verify it.</p>
          <p style="margin:12px 0"><a class="btn soft" href="${link}">Open UPI app (on phone)</a></p><label>UTR number<input name="utr" inputmode="numeric" pattern="\\d{12}" required></label><button class="btn red full">Submit for verification</button></form>`, $('#pay', el));
        onSubmit($('#pay form', el), async d => { await api('/billing/upi', { method: 'POST', body: { plan, utr: d.utr } }); render(empty('Received. Your Pro access will start once the payment is verified.'), $('#pay', el)); });
        $('#pay', el).scrollIntoView({ behavior: 'smooth' });
      } else toast('Payments are not switched on yet. Please check back soon.', true);
    } catch (e) { toast(e.message, true); }
  });
}
