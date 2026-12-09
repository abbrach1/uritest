// GET /api/admin/stats — counts for the dashboard header.
import { isAdmin } from '../../lib/auth.js';
import { farmDay, farmMidnight, route, send } from '../../lib/http.js';
import { store } from '../../lib/store.js';

export default route({
  async GET(req, res) {
    if (!isAdmin(req)) return send(res, 401, { error: 'Please sign in.' });
    const today = farmMidnight(farmDay(0));
    const [total, todayCount, week, month] = await Promise.all([
      store().count(),
      store().count({ from: today }),
      store().count({ from: farmMidnight(farmDay(-6)) }),
      store().count({ from: farmMidnight(farmDay(-29)) }),
    ]);
    send(res, 200, { total, today: todayCount, last7: week, last30: month, todayDate: farmDay(0) });
  },
});
