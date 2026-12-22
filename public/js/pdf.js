// Minimal PDF writer: one full-bleed JPEG per A4 page.
export function jpegsToPdf(dataUrls, width, height) {
  const parts = [], offsets = []; let length = 0;
  const enc = new TextEncoder();
  const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); length += b.length; };
  const object = (n, ...body) => { offsets[n] = length; push(`${n} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  const pages = dataUrls.map((_, i) => 3 + i * 3);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(n => n + ' 0 R').join(' ')}] >>`);
  dataUrls.forEach((url, i) => {
    const n = pages[i], jpeg = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
    const content = 'q 595 0 0 842 0 0 cm /Im Do Q';
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
  });
  const xref = length;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
