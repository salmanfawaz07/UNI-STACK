import { html, render, head, onSubmit, $, $$ } from '../ui.js';

const back = ['/tools', 'Back to tools'];
const fail = m => { throw new Error(m); };
const num = (v, label, min = 0, max = 1e6) => {
  const n = Number(v);
  if (v === '' || !Number.isFinite(n) || n < min || n > max) fail(`${label} must be between ${min} and ${max}.`);
  return n;
};
const field = (name, label, attrs, value = '') => html`<label>${label}<input name="${name}" type="number" step="any" value="${value}" placeholder="${attrs}" required></label>`;
const shell = (el, title, sub, fields, button) => render(html`<div class="narrow">${head(title, sub, back)}
  <form class="card">${fields}<div class="row"><button class="btn red grow">${button}</button><button class="btn" type="reset">Reset</button></div></form><div id="out"></div></div>`, el);
const wire = (el, fn) => {
  onSubmit($('form', el), d => render(fn(d), $('#out', el)));
  $('form', el).addEventListener('reset', () => render('', $('#out', el)));
};
const tone = ok => ok ? 'var(--green)' : 'var(--red)';

export function attendanceResult(total, done, need = 75) {
  const pct = total ? done / total * 100 : 0, r = need / 100;
  return {
    pct, safe: pct >= need,
    canBunk: Math.max(0, Math.floor(done / r - total + 1e-9)),
    mustAttend: r >= 1 ? (done < total ? Infinity : 0) : Math.max(0, Math.ceil((r * total - done) / (1 - r) - 1e-9))
  };
}

export function attendance(el) {
  shell(el, 'Attendance Calculator', 'Know exactly when you can bunk.', html`
    ${field('total', 'Total classes conducted', 'e.g. 40')}${field('done', 'Classes attended', 'e.g. 30')}${field('need', 'Required percentage', '75', 75)}`, 'Calculate Attendance');
  wire(el, d => {
    const total = num(d.total, 'Total classes', 1), done = num(d.done, 'Classes attended', 0, total), need = num(d.need, 'Required percentage', 1, 100);
    const a = attendanceResult(total, done, need), shown = Math.round(a.pct * 100) / 100;
    const msg = !a.safe ? (a.mustAttend === Infinity ? '100% can no longer be reached.' : `Attend the next ${a.mustAttend} class(es) without a break to reach ${need}%.`)
      : a.canBunk ? `You can miss ${a.canBunk} more class(es) and stay at ${need}% or above.` : "You're right at the edge! Don't bunk anymore. 😬";
    return html`<div class="card result" style="--c:${tone(a.safe)}">
      <div class="row" style="justify-content:space-between"><div><span class="faint">ATTENDANCE</span><div class="big">${shown}%</div></div><span class="badge">${a.safe ? '✓ Safe' : '✗ Short'}</span></div>
      <div class="bar"><i style="width:${a.pct}%"></i><em style="left:${need}%"></em></div><div class="note">${msg}</div></div>
      <div class="mini"><div class="card"><b>${total}</b><span>Total</span></div><div class="card"><b>${done}</b><span>Attended</span></div><div class="card"><b>${a.canBunk}</b><span>Can Bunk</span></div></div>
      <p class="note faint">attendance = (${done} / ${total}) × 100 = ${shown}%</p>`;
  });
}

export function marks(el) {
  shell(el, 'Marks Calculator', 'Find out how much you need in End Sem to pass.', html`
    <div class="two">${field('mid', 'Mid semester marks', 'e.g. 18')}${field('assign', 'Assignment marks', 'e.g. 10')}
    ${field('end', 'Maximum end sem marks', 'e.g. 60', 60)}${field('pass', 'Total marks to pass', 'e.g. 40', 40)}</div>
    ${field('min', 'Minimum needed in end sem alone (0 if none)', 'e.g. 21', 21)}
    <p class="faint" style="margin-bottom:14px">Defaults are common values. Check your regulation and change them if needed.</p>`, 'Calculate Required Marks');
  wire(el, d => {
    const mid = num(d.mid, 'Mid marks'), a = num(d.assign, 'Assignment marks'), end = num(d.end, 'End sem maximum', 1), pass = num(d.pass, 'Passing marks', 1), min = num(d.min, 'Minimum', 0, end);
    const need = Math.ceil(Math.max(0, min, pass - mid - a)), ok = need <= end;
    return html`<div class="card result" style="--c:${tone(ok)}"><span class="faint">YOU NEED IN END SEM</span><div class="big">${need} / ${end}</div>
      <div class="bar"><i style="width:${need / end * 100}%"></i></div>
      <div class="note">${!ok ? 'This is more than the paper carries. Ask your faculty about supplementary or improvement options.' : need <= end * .5 ? 'Very doable. Revise well and you are through.' : 'Possible, but plan your revision now.'}</div></div>`;
  });
}

export function cgpa(el) {
  shell(el, 'Target CGPA Planner', 'Find out what GPA you need this semester to hit your target.', html`
    <label>Number of semesters completed<input name="n" type="number" min="1" max="11" value="3" required></label>
    <div id="sems"></div>${field('target', 'Target CGPA', 'e.g. 8.5')}
    <p class="faint" style="margin-bottom:14px">Leave credits at 1 to treat all semesters equally.</p>`, 'Calculate Required GPA');
  const sems = () => {
    const n = Math.min(11, Math.max(1, parseInt($('[name=n]', el).value) || 1));
    const old = $$('#sems input', el).map(i => i.value);
    render(html`${Array.from({ length: n }, (_, i) => html`<div class="two"><label>Sem ${i + 1} GPA<input class="g" type="number" step="0.01" min="0" max="10" placeholder="e.g. 7.5" required></label><label>Sem ${i + 1} credits<input class="c" type="number" min="1" max="60" value="1" required></label></div>`)}
      <label>Current semester credits<input id="cur" type="number" min="1" max="60" value="1" required></label>`, $('#sems', el));
    $$('#sems input', el).forEach((input, i) => { if (old[i] && old.length === n * 2 + 1) input.value = old[i]; });
  };
  sems();
  $('[name=n]', el).addEventListener('input', sems);
  wire(el, d => {
    const gpas = $$('.g', el).map(i => num(i.value, 'GPA', 0, 10)), creds = $$('.c', el).map(i => num(i.value, 'Credits', 1, 60));
    const cur = num($('#cur', el).value, 'Credits', 1, 60), target = num(d.target, 'Target CGPA', 0, 10);
    const points = gpas.reduce((s, g, i) => s + g * creds[i], 0), done = creds.reduce((a, b) => a + b, 0);
    const need = (target * (done + cur) - points) / cur, ok = need <= 10;
    return html`<div class="card result" style="--c:${tone(ok)}"><span class="faint">REQUIRED GPA THIS SEMESTER</span><div class="big">${Math.max(0, need).toFixed(2)}</div>
      <div class="note">Current CGPA: ${(points / done).toFixed(2)}. ${ok ? (need <= 0 ? 'Your target is already secured.' : 'Reachable on a 10-point scale.') : `Not reachable in one semester. The most you can reach now is ${((points + 10 * cur) / (done + cur)).toFixed(2)}.`}</div></div>`;
  });
}
