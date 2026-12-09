import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../api/waivers.js';
import { WAIVER_VERSION, waiverText } from '../public/waiver.js';
import { farmMidnight } from '../lib/http.js';

const good = {
  name: 'Jamie Rivera', dob: '1990-04-12', phone: '845-555-0100', email: '',
  emergency: 'Sam Rivera 845-555-0142', children: [{ name: 'Ava Rivera', age: 9 }],
  agree: true, esign: true, signature: 'data:image/png;base64,AAAA', waiverVersion: WAIVER_VERSION,
};

test('accepts a complete waiver', () => {
  const { errors, value } = validate(good);
  assert.deepEqual(errors, {});
  assert.deepEqual(value.children, [{ name: 'Ava Rivera', age: 9 }]);
});

test('rejects minors, missing consent, bad children and stale versions', () => {
  const thisYear = new Date().getUTCFullYear();
  const { errors } = validate({
    ...good, dob: `${thisYear - 10}-01-01`, agree: false, esign: 'yes',
    children: [{ name: '', age: 20 }], signature: '', waiverVersion: 'old',
  });
  assert.ok(errors.dob && errors.agree && errors.esign && errors.signature && errors.waiverVersion);
  assert.ok(errors['children.0.name'] && errors['children.0.age']);
});

test('drops fully empty child rows', () => {
  const { errors, value } = validate({ ...good, children: [{ name: '', age: '' }] });
  assert.deepEqual(errors, {});
  assert.equal(value.children.length, 0);
});

test('waiver text contains the key legal language verbatim', () => {
  const t = waiverText();
  assert.match(t, /THIS RELEASE INCLUDES CLAIMS CAUSED BY THE NEGLIGENCE OF THE RELEASED PARTIES/);
  assert.match(t, /courts of Orange County, New York/);
});

test('farm midnight handles EST and EDT', () => {
  assert.equal(farmMidnight('2026-01-15'), '2026-01-15T05:00:00.000Z');
  assert.equal(farmMidnight('2026-07-04'), '2026-07-04T04:00:00.000Z');
});

test('NY additions: ATV ages, ESRA, 5-326 severability, ponds and property hazards', () => {
  const t = waiverText();
  for (const re of [/Children under 10 may not drive an ATV/, /Electronic Signatures and Records Act/, /section 5-326/,
    /voluntarily assume all of them/, /barbed wire/, /Fishing ponds/, /PRIVACY/]) assert.match(t, re);
});
