// Renders a signed waiver as a printable record. Used by the guest
// confirmation screen and the admin dashboard.
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const fmtDate = (ymd) => {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { dateStyle: 'medium' });
};

export function renderCopy(w, { admin = false } = {}) {
  const kids = (w.children || []).length
    ? w.children.map((c) => `${esc(c.name)} (${esc(c.age)})`).join(', ')
    : 'None';
  const rows = [
    ['Reference', `<strong>${esc(w.reference)}</strong>`],
    ['Name', esc(w.name)],
    ['Date of birth', fmtDate(w.dob)],
    ['Phone', esc(w.phone)],
    w.email ? ['Email', esc(w.email)] : null,
    ['Emergency contact', esc(w.emergency)],
    ['Children', kids],
    ['Signed', fmtDateTime(w.signedAt)],
    ['Waiver version', esc(w.waiverVersion)],
    admin && w.ip ? ['IP address', esc(w.ip)] : null,
    admin && w.userAgent ? ['Device', esc(w.userAgent)] : null,
    admin && w.waiverHash ? ['Text SHA-256', `<code style="font-size:.78rem">${esc(w.waiverHash)}</code>`] : null,
  ].filter(Boolean);

  return `
    <article class="copy">
      <h3>Signed waiver · Suncrest Ridge Farm</h3>
      <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <p style="margin:0 0 4px;font-weight:600">Signature</p>
      ${w.signature ? `<img class="sig-img" src="${esc(w.signature)}" alt="Signature of ${esc(w.name)}">` : '<p class="muted">No image</p>'}
      <p style="margin:18px 0 6px;font-weight:600">Waiver text agreed to</p>
      <pre>${esc(w.waiverText)}</pre>
    </article>`;
}
