import { html, render, head, toast, $, $$ } from '../ui.js';
import { jpegsToPdf } from '../pdf.js';

const FONTS = ['Gloria Hallelujah', 'Caveat', 'Indie Flower', 'Patrick Hand', 'Shadows Into Light', 'Dancing Script', 'Architects Daughter'];
const INKS = [['Dark Black', '#15151a'], ['Black', '#333338'], ['Dark Blue', '#14286e'], ['Blue', '#1f4fc4'], ['Dark Red', '#7d1420'], ['Red', '#c62330']];
const PAPERS = ['White', 'Ruled', 'Grid', 'Legal Pad', 'Old Paper'];
const W = 1240, H = 1754; // A4 at 150 dpi

function paper(ctx, type, gap, top) {
  ctx.fillStyle = type === 'Old Paper' ? '#f1e3c4' : type === 'Legal Pad' ? '#fdf6b8' : '#fffef9';
  ctx.fillRect(0, 0, W, H);
  const line = (x1, y1, x2, y2, c) => { ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  if (type === 'Ruled' || type === 'Legal Pad') {
    for (let y = top; y < H - 60; y += gap) line(0, y + 8, W, y + 8, '#a9bdd6');
    line(130, 0, 130, H, '#e59a9a');
  }
  if (type === 'Grid') { for (let x = 0; x < W; x += gap / 2) line(x, 0, x, H, '#d5dde8'); for (let y = (top + 8) % (gap / 2); y < H; y += gap / 2) line(0, y, W, y, '#d5dde8'); }
}

// Greedy word wrap that also splits words longer than a line.
function wrap(ctx, text, max) {
  const lines = [];
  for (const para of text.replace(/\t/g, '    ').split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= max) { line = next; continue; }
      if (line) lines.push(line);
      while (ctx.measureText(word).width > max) {
        let n = 1; while (ctx.measureText(word.slice(0, n + 1)).width <= max) n++;
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

export function writer(el) {
  const s = { font: FONTS[0], ink: INKS[2][1], paper: 'Ruled' };
  const choice = (key, value, label, style = '') => html`<button type="button" class="btn small ${s[key] === value ? 'on' : ''}" data-k="${key}" data-v="${value}" style="${style}">${label}</button>`;
  render(html`${head('Assignment Writer', 'Text to handwriting · Multi-page · Download as PDF or image', ['/tools', 'Back to tools'])}
    <div class="split"><div class="side">
      <div class="card"><label>Text<textarea id="text" rows="9" maxlength="20000" placeholder="Type or paste your text. Long text flows onto new pages."></textarea></label><p class="faint" id="count"></p></div>
      <div class="card"><label>Font</label><div class="choices">${FONTS.map(f => choice('font', f, f, `font-family:'${f}'`))}</div></div>
      <div class="card"><label>Ink colour</label><div class="choices">${INKS.map(([n, c]) => choice('ink', c, n, `border-bottom:4px solid ${c}`))}</div></div>
      <div class="card"><label>Paper</label><div class="choices">${PAPERS.map(p => choice('paper', p, p))}</div></div>
      <div class="card"><label>Font size<input type="range" id="size" min="22" max="48" value="32"></label><label>Line spacing<input type="range" id="gap" min="40" max="80" value="54"></label>
        <label><input type="checkbox" id="mark" checked>UniStack watermark</label></div>
      <div class="row"><button class="btn red grow" id="pdf">Download PDF</button><button class="btn" id="png">Images</button></div>
    </div><div class="pages" id="pages"></div></div>`, el);

  let timer, job = 0;
  async function draw() {
    const id = ++job, text = $('#text', el).value, size = +$('#size', el).value, gap = +$('#gap', el).value, top = 150;
    await document.fonts.load(`${size}px "${s.font}"`, text || 'a').catch(() => {});
    if (id !== job) return;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${size}px "${s.font}"`;
    const lines = wrap(probe, text, W - 160 - 70), per = Math.floor((H - 90 - top) / gap) + 1, pages = [];
    for (let p = 0; p < Math.max(1, Math.ceil(lines.length / per)); p++) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      paper(ctx, s.paper, gap, top);
      ctx.fillStyle = s.ink; ctx.font = `${size}px "${s.font}"`;
      lines.slice(p * per, (p + 1) * per).forEach((l, i) => ctx.fillText(l, 160, top + i * gap));
      if ($('#mark', el).checked) { ctx.fillStyle = '#99999999'; ctx.font = '22px sans-serif'; ctx.fillText('UniStack', W - 140, H - 30); }
      pages.push(c);
    }
    $('#pages', el).replaceChildren(...pages);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    $('#count', el).textContent = `${text.length} chars · ${words} words · ${pages.length} page(s)`;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(draw, 200); };
  ['#text', '#size', '#gap', '#mark'].forEach(q => $(q, el).addEventListener('input', later));
  $$('[data-k]', el).forEach(b => b.onclick = () => {
    s[b.dataset.k] = b.dataset.v;
    $$(`[data-k="${b.dataset.k}"]`, el).forEach(x => x.classList.toggle('on', x === b));
    draw();
  });
  const download = (blob, name) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const ready = async () => { if (!$('#text', el).value.trim()) { toast('Type some text first.', true); return null; } clearTimeout(timer); await draw(); return $$('#pages canvas', el); };
  $('#pdf', el).onclick = async () => { const pages = await ready(); if (pages) download(jpegsToPdf(pages.map(c => c.toDataURL('image/jpeg', .9)), W, H), 'assignment.pdf'); };
  $('#png', el).onclick = async () => (await ready())?.forEach((c, i) => c.toBlob(b => download(b, `assignment-${i + 1}.png`)));
  draw();
}
