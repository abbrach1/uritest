// GET   /api/admin/waivers?q=&from=YYYY-MM-DD&to=YYYY-MM-DD&cursor=  — list (newest first)
// GET   /api/admin/waivers?id=abc                                   — one waiver, with signature
// PATCH /api/admin/waivers?id=abc  { checkedIn?: boolean, note?: string }
import { isAdmin } from '../../lib/auth.js';
import { farmMidnight, query, readJson, route, send } from '../../lib/http.js';
import { store } from '../../lib/store.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const nextDay = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

export function rangeFrom(params) {
  const from = params.get('from'), to = params.get('to');
  return {
    from: from && DAY.test(from) ? farmMidnight(from) : undefined,
    to: to && DAY.test(to) ? farmMidnight(nextDay(to)) : undefined, // inclusive end day
  };
}

const guard = (fn) => async (req, res) => (isAdmin(req) ? fn(req, res) : send(res, 401, { error: 'Please sign in.' }));

export default route({
  GET: guard(async (req, res) => {
    const p = query(req);
    const id = p.get('id');
    if (id) {
      const w = await store().get(id);
      return w ? send(res, 200, w) : send(res, 404, { error: 'Waiver not found.' });
    }
    const cursor = p.get('cursor');
    const result = await store().list({
      q: (p.get('q') || '').slice(0, 80),
      ...rangeFrom(p),
      cursor: cursor && !Number.isNaN(Date.parse(cursor)) ? cursor : undefined,
      limit: 50,
    });
    send(res, 200, result);
  }),

  PATCH: guard(async (req, res) => {
    const id = query(req).get('id');
    if (!id) return send(res, 400, { error: 'Missing id.' });
    const body = await readJson(req).catch(() => ({}));
    const patch = {};
    if (typeof body.checkedIn === 'boolean') patch.checkedIn = body.checkedIn;
    if (typeof body.note === 'string') patch.note = body.note.slice(0, 1000);
    if (!Object.keys(patch).length) return send(res, 400, { error: 'Nothing to update.' });
    const w = await store().update(id, patch);
    return w ? send(res, 200, w) : send(res, 404, { error: 'Waiver not found.' });
  }),
});
