// POST /api/waivers — a guest signs a waiver (public).
import { createHash, randomInt } from 'node:crypto';
import { WAIVER_VERSION, waiverText } from '../public/waiver.js';
import { store } from '../lib/store.js';
import { clientIp, readJson, route, send } from '../lib/http.js';

const TEXT = waiverText();
const HASH = createHash('sha256').update(TEXT).digest('hex');
const MAX_SIGNATURE_BYTES = 400_000;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function ageOn(dob, today = new Date()) {
  const [y, m, d] = dob.split('-').map(Number);
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d)) age--;
  return age;
}

function reference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += alphabet[randomInt(alphabet.length)];
  return `SRF-${s}`;
}

export function validate(body) {
  const errors = {};
  const name = str(body.name, 120);
  const dob = str(body.dob, 10);
  const phone = str(body.phone, 30);
  const email = str(body.email, 160);
  const emergency = str(body.emergency, 160);
  const signature = typeof body.signature === 'string' ? body.signature : '';

  if (name.length < 3 || !/\s/.test(name)) errors.name = 'Enter your full legal name.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) errors.dob = 'Enter your date of birth.';
  else if (ageOn(dob) < 18) errors.dob = 'You must be 18 or older to sign. A parent or guardian signs for children.';
  else if (ageOn(dob) > 120) errors.dob = 'Check your date of birth.';
  if ((phone.match(/\d/g) || []).length < 7) errors.phone = 'Enter a phone number.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Check your email address.';
  if (emergency.length < 3 || (emergency.match(/\d/g) || []).length < 7)
    errors.emergency = 'Enter an emergency contact name and phone number.';

  const rawChildren = Array.isArray(body.children) ? body.children.slice(0, 12) : [];
  const children = [];
  rawChildren.forEach((c, i) => {
    const cname = str(c?.name, 80);
    const cage = Number(c?.age);
    if (!cname && (c?.age === '' || c?.age == null)) return; // empty row
    if (!cname) errors[`children.${i}.name`] = "Enter the child's name.";
    if (!Number.isInteger(cage) || cage < 0 || cage > 17) errors[`children.${i}.age`] = 'Age must be 0 to 17.';
    children.push({ name: cname, age: cage });
  });

  if (body.agree !== true) errors.agree = 'You must agree to the waiver.';
  if (body.esign !== true) errors.esign = 'You must agree to sign electronically.';
  if (!signature.startsWith('data:image/png;base64,')) errors.signature = 'Sign in the box.';
  else if (signature.length > MAX_SIGNATURE_BYTES) errors.signature = 'Signature image is too large. Clear it and sign again.';
  if (body.waiverVersion !== WAIVER_VERSION)
    errors.waiverVersion = 'The waiver was updated while you had it open. Reload the page and sign again.';

  return { errors, value: { name, dob, phone, email, emergency, children, signature } };
}

export default route({
  async POST(req, res) {
    let body;
    try {
      body = await readJson(req);
    } catch {
      return send(res, 400, { error: 'Invalid request.' });
    }
    const { errors, value } = validate(body || {});
    if (Object.keys(errors).length) return send(res, 422, { error: 'Please fix the highlighted fields.', errors });

    const ref = reference();
    const { id } = await store().create({
      ...value,
      nameLower: value.name.toLowerCase(),
      reference: ref,
      agree: true,
      esign: true,
      waiverVersion: WAIVER_VERSION,
      waiverHash: HASH,
      waiverText: TEXT,
      clientSignedAt: str(body.clientSignedAt, 40),
      ip: clientIp(req),
      userAgent: str(req.headers['user-agent'], 400),
    });
    return send(res, 201, { id, reference: ref, signedAt: new Date().toISOString() });
  },
});
