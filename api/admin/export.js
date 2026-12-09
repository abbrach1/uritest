// GET /api/admin/export?from=YYYY-MM-DD&to=YYYY-MM-DD — CSV of waivers (no signature images).
import { isAdmin } from '../../lib/auth.js';
import { query, route, send } from '../../lib/http.js';
import { store } from '../../lib/store.js';
import { rangeFrom } from './waivers.js';

const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default route({
  async GET(req, res) {
    if (!isAdmin(req)) return send(res, 401, { error: 'Please sign in.' });
    const range = rangeFrom(query(req));
    const rows = [];
    let cursor;
    do {
      const page = await store().list({ ...range, cursor, limit: 500 });
      rows.push(...page.waivers);
      cursor = page.nextCursor;
    } while (cursor && rows.length < 20000);

    const header = ['Reference', 'Signed at', 'Name', 'Date of birth', 'Phone', 'Email', 'Emergency contact', 'Children', 'Checked in at', 'Note'];
    const lines = [header, ...rows.map((w) => [
      w.reference, w.signedAt, w.name, w.dob, w.phone, w.email, w.emergency,
      (w.children || []).map((c) => `${c.name} (${c.age})`).join('; '), w.checkedInAt || '', w.note,
    ])].map((r) => r.map(cell).join(','));

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename="suncrest-waivers-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.end('﻿' + lines.join('\r\n'));
  },
});
