import { state, html, render, head } from '../ui.js';

export const TOOLS = [
  ['/tools/attendance', '🗓️', 'Attendance Calculator', 'Know exactly how many classes you can bunk, or must attend.', '#e43f3f'],
  ['/tools/marks', '📝', 'Marks Calculator', 'Find out how many marks you need in End Sem to pass.', '#3f7fe4'],
  ['/tools/cgpa', '🎓', 'Target CGPA Planner', 'Find the GPA you need this semester to hit your target.', '#8b4fe4'],
  ['/tools/writer', '✍️', 'Assignment Writer', 'Turn typed text into handwritten-style notebook pages. Download as PDF.', '#2fc769'],
  ['/projects', '🔬', 'Project Lab', 'Explore engineering projects by category, difficulty and tech stack.', '#d9418c'],
  ['/tools/resume', '📄', 'Resume Builder', 'Five templates with live preview and PDF export.', '#e8b33c']
];
const cards = list => html`<div class="grid">${list.map(([href, icon, name, text, color]) => html`
  <a class="card" href="${href}" style="--c:${color}"><span class="icon">${icon}</span><h3>${name}</h3><p>${text}</p><span class="go">Open →</span></a>`)}</div>`;
const feature = (title, text, href, label) => html`<div class="card feature"><div><h2>${title}</h2><p>${text}</p></div><a class="btn soft" href="${href}">${label}</a></div>`;

export function home(el) {
  const s = state.config.stats;
  render(html`
    <section class="hero">
      <span class="pill">● Welcome to UniStack</span>
      <h1>Uni<b>Stack</b></h1>
      <p class="tag">Survive the Semester. Stack Your Success.</p>
      <p>Attendance · Marks · CGPA · Notes · Projects · Resume — everything a student needs, in one place.</p>
      <div class="row" style="justify-content:center;margin-top:20px"><a class="btn red" href="/tools">Explore tools</a><a class="btn" href="${state.config.user ? '/dashboard' : '/signup'}">${state.config.user ? 'My dashboard' : 'Create free account'}</a></div>
      <div class="stats">
        <div><b>75%</b><span>Min Attendance</span></div><div><b>${s.projects}</b><span>Project Ideas</span></div>
        <div><b>${state.config.branches.length}</b><span>Branches</span></div><div><b>∞</b><span>Bunks Planned</span></div>
      </div>
    </section>
    <div class="divider">All tools</div>${cards(TOOLS)}
    <div class="divider">Academic Vault</div>
    ${feature('Academic Vault', 'Notes, previous papers, syllabus and lab manuals curated by UniStack admins, organised by branch, regulation and semester.', '/vault', 'Go to Vault')}
    <div class="divider">Your semester</div>
    <div class="grid">
      ${[['📊', 'Track every subject', 'Save attendance per subject and see which ones need attention.'], ['⏳', 'Never miss a deadline', 'Add exams and assignments and watch the countdown.'], ['🚀', 'Find opportunities', 'Internships, hackathons and scholarships with deadlines.']]
      .map(([i, t, d], n) => html`<a class="card" href="${n === 2 ? '/opportunities' : '/dashboard'}"><span class="icon">${i}</span><h3>${t}</h3><p>${d}</p></a>`)}
    </div>
    <div class="divider">Academic Store</div>
    ${feature('Academic Store', 'Practical student essentials and engineering products through Amazon affiliate links.', '/store', 'Open Store')}
    <div class="divider">UniStack Pro</div>
    ${feature('Go Pro for placement season', `Full project blueprints and premium resume templates from ₹${state.config.prices.semester} per semester. No auto-renewal.`, '/pricing', 'See Pro')}
  `, el);
}
export const tools = el => render(html`${head('All Tools', 'Free to use. No login needed.')}${cards(TOOLS)}`, el);

const page = (title, parts) => el => render(html`<div style="max-width:720px">${head(title, '')}${parts.map(([h, p]) => html`<h3 style="margin:20px 0 6px">${h}</h3><p class="muted">${p}</p>`)}</div>`, el);
export const about = page('About UniStack', [['What it is', 'UniStack puts the everyday things a university student needs in one place: calculators, study resources, project ideas, a resume builder and opportunities.'], ['Independent', 'UniStack is not affiliated with or endorsed by any university. Always confirm rules and syllabus with your college.']]);
export const privacy = page('Privacy', [['What we store', 'Your name, email, a hashed password, your branch, the subjects, tasks and resume you save, and payment references. Card and bank details are never stored on UniStack.'], ['Cookies', 'One login cookie. No advertising trackers. Fonts load from Google Fonts, and checkout from Razorpay when used.'], ['Your choice', 'Tools work without an account, keeping data in your browser. To delete your account, contact us.']]);
export const terms = page('Terms', [['Use', 'Calculators give estimates. Your college records and rules are final. Follow your institution\'s academic integrity rules when using the writing tools.'], ['Content', 'Vault resources belong to their authors. If something here is yours and should be removed, contact us.'], ['Pro', 'Pro is a one-time payment for a fixed period and does not renew automatically. UPI payments are activated after manual verification.'], ['Affiliate disclosure', 'As an Amazon Associate, UniStack earns from qualifying purchases.']]);
