// Admin sign-in: one shared password (ADMIN_PASSWORD) exchanged for a signed,
// HttpOnly session cookie. Changing the password signs everyone out.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'srf_admin';
const MAX_AGE = 60 * 60 * 12; // 12 hours

const secret = () =>
  process.env.SESSION_SECRET || createHash('sha256').update(`srf-session:${process.env.ADMIN_PASSWORD}`).digest('hex');

const sign = (value) => createHmac('sha256', secret()).update(value).digest('base64url');

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export const adminConfigured = () => Boolean(process.env.ADMIN_PASSWORD);

export function passwordMatches(given) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof given !== 'string') return false;
  // Hash both so the comparison is constant-time regardless of length.
  const h = (s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(given), h(expected));
}

function cookieAttrs(req, maxAge) {
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL ? '; Secure' : '';
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function startSession(req, res) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const value = `${exp}.${sign(String(exp))}`;
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; ${cookieAttrs(req, MAX_AGE)}`);
}

export function endSession(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; ${cookieAttrs(req, 0)}`);
}

export function isAdmin(req) {
  if (!adminConfigured()) return false;
  const cookies = Object.fromEntries(
    (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2)
  );
  const [exp, sig] = (cookies[COOKIE] || '').split('.');
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now() / 1000;
}

/* Basic brute-force brake: per-instance, per-IP. */
const attempts = new Map();
export function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60_000);
  attempts.set(ip, list);
  return list.length >= 10;
}
export function recordFailure(ip) {
  attempts.set(ip, [...(attempts.get(ip) || []), Date.now()]);
}
