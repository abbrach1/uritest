// GET    /api/admin/session  — am I signed in?
// POST   /api/admin/session  — sign in with { password }
// DELETE /api/admin/session  — sign out
import { adminConfigured, endSession, isAdmin, passwordMatches, recordFailure, startSession, tooManyAttempts } from '../../lib/auth.js';
import { clientIp, readJson, route, send } from '../../lib/http.js';

export default route({
  async GET(req, res) {
    send(res, 200, { authenticated: isAdmin(req), configured: adminConfigured() });
  },
  async POST(req, res) {
    if (!adminConfigured()) return send(res, 503, { error: 'Admin is not set up. Add ADMIN_PASSWORD in Vercel.' });
    const ip = clientIp(req);
    if (tooManyAttempts(ip)) return send(res, 429, { error: 'Too many attempts. Wait 15 minutes and try again.' });
    const { password } = await readJson(req).catch(() => ({}));
    if (!passwordMatches(password)) {
      recordFailure(ip);
      await new Promise((r) => setTimeout(r, 400));
      return send(res, 401, { error: 'That password is not right.' });
    }
    startSession(req, res);
    send(res, 200, { authenticated: true });
  },
  async DELETE(req, res) {
    endSession(req, res);
    send(res, 200, { authenticated: false });
  },
});
