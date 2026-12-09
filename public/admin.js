import { esc, fmtDate, fmtDateTime, renderCopy } from './copy.js';

const $ = (s, el = document) => el.querySelector(s);

async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.endsWith('/session')) { showLogin(); throw new Error('Signed out'); }
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ---------- Auth ---------- */
function showLogin() {
  $('#app').hidden = true;
  $('#login').hidden = false;
  closeDrawer();
  $('#password').focus();
}
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  loadStats();
  load();
}
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#login-error');
  err.textContent = '';
  const btn = e.submitter || $('#login-form button');
  btn.disabled = true;
  try {
    await api('/api/admin/session', { method: 'POST', body: JSON.stringify({ password: $('#password').value }) });
    $('#password').value = '';
    showApp();
  } catch (ex) {
    err.textContent = ex.message;
    $('#password').select();
  } finally {
    btn.disabled = false;
  }
});
$('#logout').onclick = async () => {
  await api('/api/admin/session', { method: 'DELETE' }).catch(() => {});
  showLogin();
};

/* ---------- Filters ---------- */
const state = { q: '', range: 'today', from: '', to: '', cursor: null, rows: [], todayDate: null };
const farmToday = () => state.todayDate || new Date().toLocaleDateString('en-CA');
const shift = (ymd, days) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
function rangeParams() {
  const t = farmToday();
  switch (state.range) {
    case 'today': return { from: t, to: t };
    case '7': return { from: shift(t, -6), to: t };
    case '30': return { from: shift(t, -29), to: t };
    case 'custom': return { from: state.from, to: state.to };
    default: return {};
  }
}
function rangeLabel() {
  if (state.q) return `matching “${state.q}”`;
  const { from, to } = rangeParams();
  if (state.range === 'all' || (!from && !to)) return 'all time';
  if (state.range === 'today') return 'today';
  return `${from ? fmtDate(from) : 'start'} – ${to ? fmtDate(to) : 'now'}`;
}
function setRange(range, { reload = true } = {}) {
  state.range = range;
  document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.range === range)));
  $('#custom-range').hidden = range !== 'custom';
  if (reload && range !== 'custom') load();
}
document.querySelectorAll('.chip').forEach((c) => (c.onclick = () => setRange(c.dataset.range)));
$('#apply-range').onclick = () => {
  state.from = $('#from').value;
  state.to = $('#to').value;
  load();
};
let searchTimer;
$('#q').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.q = e.target.value.trim(); load(); }, 250);
});

$('#export').onclick = () => {
  const p = new URLSearchParams(Object.entries(rangeParams()).filter(([, v]) => v));
  location.href = `/api/admin/export?${p}`;
};

/* ---------- Data ---------- */
async function loadStats() {
  try {
    const s = await api('/api/admin/stats');
    state.todayDate = s.todayDate;
    $('#st-today').textContent = s.today.toLocaleString();
    $('#st-7').textContent = s.last7.toLocaleString();
    $('#st-30').textContent = s.last30.toLocaleString();
    $('#st-all').textContent = s.total.toLocaleString();
  } catch {}
}

let loadSeq = 0;
async function load(append = false) {
  const seq = ++loadSeq;
  if (!append) {
    state.cursor = null;
    state.rows = [];
    $('#rows').innerHTML = Array.from({ length: 5 }, () => '<tr class="skeleton"><td></td><td></td><td></td><td></td><td></td></tr>').join('');
    $('#empty').hidden = true;
  }
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  else Object.entries(rangeParams()).forEach(([k, v]) => v && p.set(k, v));
  if (append && state.cursor) p.set('cursor', state.cursor);
  try {
    const { waivers, nextCursor } = await api(`/api/admin/waivers?${p}`);
    if (seq !== loadSeq) return;
    state.rows = append ? [...state.rows, ...waivers] : waivers;
    state.cursor = nextCursor;
    render();
  } catch (e) {
    if (seq !== loadSeq) return;
    $('#rows').innerHTML = '';
    $('#meta').textContent = e.message;
  }
}
$('#more').onclick = () => load(true);

function render() {
  const rows = state.rows;
  $('#meta').textContent = `${rows.length}${state.cursor ? '+' : ''} waiver${rows.length === 1 ? '' : 's'} ${rangeLabel()}`;
  $('#empty').hidden = rows.length > 0;
  $('#more').hidden = !state.cursor;
  $('#rows').innerHTML = rows.map((w) => `
    <tr data-id="${esc(w.id)}" tabindex="0">
      <td class="guest"><strong>${esc(w.name)}</strong><span>${esc(w.phone)}</span></td>
      <td class="mono">${esc(w.reference)}</td>
      <td>${fmtDateTime(w.signedAt)}</td>
      <td>${w.children.length ? `${w.children.length} · <span class="muted" style="margin:0">${w.children.map((c) => esc(c.name.split(' ')[0])).join(', ')}</span>` : '<span class="muted" style="margin:0">—</span>'}</td>
      <td><button class="pill ${w.checkedInAt ? 'on' : ''}" data-checkin="${esc(w.id)}">${w.checkedInAt ? '✓ Checked in' : 'Check in'}</button></td>
    </tr>`).join('');
}

$('#rows').addEventListener('click', (e) => {
  const pill = e.target.closest('[data-checkin]');
  if (pill) { e.stopPropagation(); return toggleCheckIn(pill.dataset.checkin); }
  const tr = e.target.closest('tr[data-id]');
  if (tr) openDrawer(tr.dataset.id);
});
$('#rows').addEventListener('keydown', (e) => {
  const tr = e.target.closest('tr[data-id]');
  if (tr && e.key === 'Enter' && e.target === tr) openDrawer(tr.dataset.id);
});

async function toggleCheckIn(id) {
  const row = state.rows.find((r) => r.id === id) || (current?.id === id ? current : null);
  if (!row) return;
  try {
    const w = await api(`/api/admin/waivers?id=${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify({ checkedIn: !row.checkedInAt }),
    });
    row.checkedInAt = w.checkedInAt;
    render();
    if (current?.id === id) { current = w; renderDrawer(); }
    toast(w.checkedInAt ? `${w.name} checked in` : 'Check-in undone');
  } catch (e) { toast(e.message); }
}

/* ---------- Drawer ---------- */
let current = null;
let lastFocus = null;
async function openDrawer(id) {
  lastFocus = document.activeElement;
  $('#scrim').hidden = false;
  $('#drawer').hidden = false;
  $('#d-title').textContent = 'Loading…';
  $('#d-body').innerHTML = '<p class="muted">Loading waiver…</p>';
  $('#drawer').focus();
  try {
    current = await api(`/api/admin/waivers?id=${encodeURIComponent(id)}`);
    renderDrawer();
  } catch (e) {
    $('#d-body').innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}
function renderDrawer() {
  const w = current;
  $('#d-title').textContent = w.name;
  $('#d-body').innerHTML = `
    <div class="staff">
      <div class="staff-row">
        <span class="checkin-state ${w.checkedInAt ? 'on' : ''}">${w.checkedInAt ? `✓ Checked in ${fmtDateTime(w.checkedInAt)}` : 'Not checked in'}</span>
        <div style="display:flex;gap:8px">
          <button class="btn ${w.checkedInAt ? 'ghost' : 'dark'} sm" id="d-checkin">${w.checkedInAt ? 'Undo check-in' : 'Check in'}</button>
          <button class="btn ghost sm" id="d-print">Print</button>
        </div>
      </div>
      <label for="d-note">Staff note</label>
      <textarea id="d-note" maxlength="1000" placeholder="Visible to staff only">${esc(w.note || '')}</textarea>
      <div style="text-align:right;margin-top:8px"><button class="btn ghost sm" id="d-save">Save note</button></div>
    </div>
    ${renderCopy(w, { admin: true })}`;
  $('#d-checkin').onclick = () => toggleCheckIn(w.id);
  $('#d-print').onclick = () => print();
  $('#d-save').onclick = async () => {
    try {
      current = await api(`/api/admin/waivers?id=${encodeURIComponent(w.id)}`, {
        method: 'PATCH', body: JSON.stringify({ note: $('#d-note').value }),
      });
      const row = state.rows.find((r) => r.id === w.id);
      if (row) row.note = current.note;
      toast('Note saved');
    } catch (e) { toast(e.message); }
  };
}
function closeDrawer() {
  $('#scrim').hidden = true;
  $('#drawer').hidden = true;
  current = null;
  lastFocus?.focus?.();
}
$('#close').onclick = closeDrawer;
$('#scrim').onclick = closeDrawer;
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer(); });

/* ---------- Boot ---------- */
setRange('today', { reload: false });
api('/api/admin/session')
  .then((s) => {
    if (!s.configured) {
      $('#login-error').textContent = 'Admin is not set up yet: add ADMIN_PASSWORD in your Vercel project settings.';
    }
    s.authenticated ? showApp() : showLogin();
  })
  .catch(showLogin);
