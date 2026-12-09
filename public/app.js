import {
  ATTEST_AGREE, ATTEST_ESIGN, CHILD_CONSENT, NOTICE, PRIVACY, RELEASE, RULES, WAIVER_VERSION, waiverText,
} from './waiver.js';
import { esc, renderCopy } from './copy.js';

const $ = (s, el = document) => el.querySelector(s);
const form = $('#form');

/* ---------- Render the waiver content ---------- */
$('#notice').textContent = NOTICE;
$('#rules').innerHTML = RULES.map((r) => `<li>${esc(r)}</li>`).join('');
$('#release').innerHTML = RELEASE.map(
  (c) => `<li><strong class="title">${c.n}. ${esc(c.title)}.</strong> ${esc(c.text)}
    ${c.emphasis ? `<strong class="caps">${esc(c.emphasis)}</strong>` : ''}${c.after ? esc(c.after) : ''}</li>`
).join('');
$('#child-consent').textContent = CHILD_CONSENT;
$('#agree-text').textContent = ATTEST_AGREE;
$('#esign-text').textContent = ATTEST_ESIGN;
$('#privacy').textContent = PRIVACY;
$('#dob').max = new Date().toISOString().slice(0, 10);

/* ---------- Children ---------- */
const childList = $('#children');
let childSeq = 0;
function addChild(focus = true) {
  const i = childSeq++;
  const row = document.createElement('div');
  row.className = 'child';
  row.innerHTML = `
    <div><label for="cn${i}">Child's name</label><input id="cn${i}" data-child="name" autocomplete="off"></div>
    <div><label for="ca${i}">Age</label><input id="ca${i}" data-child="age" type="number" min="0" max="17" inputmode="numeric"></div>
    <button type="button" class="icon-btn remove" aria-label="Remove child">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button>
    <p class="error" style="grid-column:1/-1"></p>`;
  row.querySelector('.remove').onclick = () => { row.remove(); updateAddLabel(); };
  childList.append(row);
  updateAddLabel();
  if (focus) row.querySelector('input').focus();
}
function updateAddLabel() {
  $('#add-child').lastChild.textContent = childList.children.length ? ' Add another child' : ' Add a child';
  $('#add-child').hidden = childList.children.length >= 12;
}
$('#add-child').onclick = () => addChild();

/* ---------- Signature pad ---------- */
const canvas = $('#pad');
const ctx = canvas.getContext('2d');
const sigBox = $('.sig-box');
let strokes = []; // array of arrays of [x, y] in CSS pixels
let inkLength = 0;

function sizeCanvas() {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redraw();
}
function drawStroke(c, pts) {
  c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#14202b';
  c.beginPath();
  if (pts.length === 1) { c.arc(pts[0][0], pts[0][1], 1.3, 0, Math.PI * 2); c.fillStyle = '#14202b'; c.fill(); return; }
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  c.lineTo(...pts[pts.length - 1]);
  c.stroke();
}
function redraw() {
  const r = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);
  strokes.forEach((s) => drawStroke(ctx, s));
}
const point = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  strokes.push([point(e)]);
  sigBox.classList.add('signed');
  redraw();
});
canvas.addEventListener('pointermove', (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  const s = strokes[strokes.length - 1];
  const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of events) {
    const p = point(ev), last = s[s.length - 1];
    inkLength += Math.hypot(p[0] - last[0], p[1] - last[1]);
    s.push(p);
  }
  redraw();
});
$('#clear').onclick = () => { strokes = []; inkLength = 0; sigBox.classList.remove('signed'); redraw(); };
new ResizeObserver(sizeCanvas).observe(canvas);

/** Exports the signature as a PNG on white, fitted into 900 x 260. */
function signaturePng() {
  const r = canvas.getBoundingClientRect();
  const out = document.createElement('canvas');
  out.width = 900; out.height = 260;
  const o = out.getContext('2d');
  o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
  const scale = Math.min(out.width / r.width, out.height / r.height);
  o.translate((out.width - r.width * scale) / 2, (out.height - r.height * scale) / 2);
  o.scale(scale, scale);
  strokes.forEach((s) => drawStroke(o, s));
  return out.toDataURL('image/png');
}

/* ---------- Step progress ---------- */
const stepIds = ['s-details', 's-read', 's-children', 's-sign'];
const stepLinks = Object.fromEntries(stepIds.map((id) => [id, $(`[data-step="${id}"]`)]));
function updateProgress() {
  const doc = document.documentElement;
  const pct = Math.min(100, (doc.scrollTop / Math.max(1, doc.scrollHeight - doc.clientHeight)) * 100);
  $('#progress').style.width = pct + '%';
  let current = stepIds[0];
  for (const id of stepIds) if (document.getElementById(id).getBoundingClientRect().top < window.innerHeight * 0.4) current = id;
  stepIds.forEach((id) => {
    stepLinks[id].classList.toggle('active', id === current);
    stepLinks[id].classList.toggle('complete', stepIds.indexOf(id) < stepIds.indexOf(current));
  });
}
addEventListener('scroll', updateProgress, { passive: true });
updateProgress();

/* ---------- Validation & submit ---------- */
function setError(key, message) {
  if (key.startsWith('children.')) {
    const [, idx, field] = key.split('.');
    const row = childList.children[Number(idx)];
    if (!row) return;
    const err = row.querySelector('.error');
    err.textContent = [err.textContent, message].filter(Boolean).join(' ');
    row.querySelector(`[data-child="${field}"]`).classList.add('invalid');
    return;
  }
  const el = $(`.error[data-for="${key}"]`);
  if (el) el.textContent = message;
  const input = form.elements[key];
  if (input && input.classList) {
    input.classList.add('invalid');
    input.setAttribute('aria-invalid', 'true');
  }
}
function clearErrors() {
  form.querySelectorAll('.error').forEach((e) => (e.textContent = ''));
  form.querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
  form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
}
form.addEventListener('input', (e) => {
  e.target.classList.remove('invalid');
  e.target.removeAttribute('aria-invalid');
  const err = $(`.error[data-for="${e.target.name}"]`);
  if (err) err.textContent = '';
});

function collect() {
  const f = form.elements;
  const children = [...childList.children]
    .map((row) => ({ name: $('[data-child=name]', row).value.trim(), age: $('[data-child=age]', row).value.trim() }))
    .filter((c) => c.name || c.age)
    .map((c) => ({ name: c.name, age: c.age === '' ? '' : Number(c.age) }));
  return {
    name: f.name.value.trim(), dob: f.dob.value, phone: f.phone.value.trim(), email: f.email.value.trim(),
    emergency: f.emergency.value.trim(), children, agree: f.agree.checked, esign: f.esign.checked,
  };
}

function localErrors(d) {
  const e = {};
  if (d.name.length < 3 || !/\s/.test(d.name)) e.name = 'Enter your full legal name (first and last).';
  if (!d.dob) e.dob = 'Enter your date of birth.';
  else {
    const t = new Date(), [y, m, day] = d.dob.split('-').map(Number);
    let age = t.getFullYear() - y; if (t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < day)) age--;
    if (age < 18) e.dob = 'You must be 18 or older to sign. A parent or guardian signs for children.';
  }
  if ((d.phone.match(/\d/g) || []).length < 7) e.phone = 'Enter a phone number.';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.email = 'Check your email address.';
  if (d.emergency.length < 3 || (d.emergency.match(/\d/g) || []).length < 7) e.emergency = 'Enter an emergency contact name and phone number.';
  d.children.forEach((c, i) => {
    if (!c.name) e[`children.${i}.name`] = "Enter the child's name.";
    if (c.age === '' || !Number.isInteger(c.age) || c.age < 0 || c.age > 17) e[`children.${i}.age`] = 'Age must be 0 to 17.';
  });
  if (!d.agree) e.agree = 'Tick this box to agree to the waiver.';
  if (!d.esign) e.esign = 'Tick this box to agree to sign electronically.';
  if (inkLength < 60) e.signature = 'Sign in the box with your finger or mouse.';
  return e;
}

function focusFirstError() {
  const first = form.querySelector('.invalid, .error:not(:empty)');
  if (!first) return;
  const target = first.classList.contains('error') ? first.closest('.field, .sig, section') || first : first;
  target.scrollIntoView({ block: 'center' });
  if (first.focus) first.focus({ preventScroll: true });
}

const status = $('#status');
const submit = $('#submit');
form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  clearErrors();
  status.textContent = ''; status.className = 'status';
  const data = collect();
  const errs = localErrors(data);
  if (Object.keys(errs).length) {
    Object.entries(errs).forEach(([k, v]) => setError(k, v));
    status.textContent = 'Please fix the highlighted fields.'; status.className = 'status err';
    focusFirstError();
    return;
  }

  submit.disabled = true;
  submit.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="label">Sending…</span>';
  try {
    const payload = { ...data, signature: signaturePng(), waiverVersion: WAIVER_VERSION, clientSignedAt: new Date().toISOString() };
    const res = await fetch('/api/waivers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (body.errors) Object.entries(body.errors).forEach(([k, v]) => setError(k, v));
      throw new Error(body.error || 'Your waiver was not sent.');
    }
    showDone({ ...payload, ...body, waiverText: waiverText() });
  } catch (err) {
    status.textContent = err instanceof TypeError
      ? 'Your waiver was not sent. Check your connection and try again.'
      : err.message;
    status.className = 'status err';
    submit.disabled = false;
    submit.innerHTML = '<span class="label">Sign waiver</span>';
    focusFirstError();
  }
});

function showDone(w) {
  $('#form-wrap').hidden = true;
  $('.steps').hidden = true;
  const done = $('#done');
  done.innerHTML = `
    <div class="card done-card">
      <div class="done-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      <h2 id="h-done">You're all set, ${esc(w.name.split(' ')[0])}</h2>
      <p class="muted" style="margin:8px 0 6px">Your waiver is signed and on file. Show this reference at check-in:</p>
      <div class="ref">${esc(w.reference)}</div>
      <div class="actions no-print">
        <button type="button" class="btn dark" id="print">Save or print a copy</button>
        <button type="button" class="btn ghost" id="another">Sign for another adult</button>
      </div>
    </div>
    ${renderCopy(w)}`;
  done.hidden = false;
  scrollTo(0, 0);
  done.focus();
  $('#print').onclick = () => print();
  $('#another').onclick = () => location.reload();
}
