// Waiver storage in Cloud Firestore, through the Firebase Admin SDK.
// The browser never talks to Firestore directly: firestore.rules denies all
// client access, so the only way in is through these serverless functions.
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const COLLECTION = 'waivers';
let db;

function credentials() {
  // Option A: the whole service-account JSON, raw or base64-encoded.
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const sa = JSON.parse(json);
    return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key };
  }
  // Option B: three separate variables.
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }
  throw new Error(
    'Firebase is not configured: set FIREBASE_SERVICE_ACCOUNT, or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.'
  );
}

function col() {
  if (!db) {
    const app = getApps()[0] || initializeApp({ credential: cert(credentials()) });
    db = getFirestore(app);
  }
  return db.collection(COLLECTION);
}

const toIso = (v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v ?? null);
const ts = (iso) => Timestamp.fromDate(new Date(iso));

const SUMMARY_FIELDS = ['reference', 'name', 'dob', 'phone', 'email', 'emergency', 'children', 'signedAt', 'checkedInAt', 'note'];

function summary(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    reference: d.reference,
    name: d.name,
    dob: d.dob,
    phone: d.phone,
    email: d.email || '',
    emergency: d.emergency || '',
    children: d.children || [],
    signedAt: toIso(d.signedAt),
    checkedInAt: toIso(d.checkedInAt),
    note: d.note || '',
  };
}

function ranged(query, { from, to }) {
  if (from) query = query.where('signedAt', '>=', ts(from));
  if (to) query = query.where('signedAt', '<', ts(to));
  return query;
}

const firestoreStore = {
  async create(record) {
    const ref = col().doc();
    await ref.set({ ...record, signedAt: FieldValue.serverTimestamp(), checkedInAt: null, note: '' });
    return { id: ref.id };
  },

  /** Newest first. `q` searches by name prefix or exact reference; otherwise filters by date range. */
  async list({ q = '', from, to, limit = 50, cursor } = {}) {
    const term = q.trim();
    if (term) {
      if (/^SRF-[A-Z0-9]{6}$/i.test(term)) {
        const snap = await col().where('reference', '==', term.toUpperCase()).select(...SUMMARY_FIELDS).limit(5).get();
        return { waivers: snap.docs.map(summary), nextCursor: null };
      }
      const lower = term.toLowerCase();
      const snap = await col()
        .where('nameLower', '>=', lower).where('nameLower', '<=', lower + '')
        .orderBy('nameLower').select(...SUMMARY_FIELDS).limit(limit).get();
      return { waivers: snap.docs.map(summary), nextCursor: null };
    }
    let query = ranged(col(), { from, to }).orderBy('signedAt', 'desc');
    if (cursor) query = query.startAfter(ts(cursor));
    const snap = await query.select(...SUMMARY_FIELDS).limit(limit + 1).get();
    const docs = snap.docs.slice(0, limit);
    const waivers = docs.map(summary);
    return { waivers, nextCursor: snap.docs.length > limit ? waivers[waivers.length - 1].signedAt : null };
  },

  async count(range = {}) {
    const snap = await ranged(col(), range).count().get();
    return snap.data().count;
  },

  async get(id) {
    const doc = await col().doc(id).get();
    if (!doc.exists) return null;
    const d = doc.data();
    return { id: doc.id, ...d, signedAt: toIso(d.signedAt), checkedInAt: toIso(d.checkedInAt) };
  },

  /** Only the admin-editable fields: check-in state and a staff note. */
  async update(id, { checkedIn, note }) {
    const ref = col().doc(id);
    const fields = {};
    if (checkedIn !== undefined) fields.checkedInAt = checkedIn ? FieldValue.serverTimestamp() : null;
    if (note !== undefined) fields.note = note;
    try {
      await ref.update(fields);
    } catch (err) {
      if (err.code === 5) return null; // NOT_FOUND
      throw err;
    }
    return this.get(id);
  },
};

// scripts/dev.mjs swaps in an in-memory store so the site runs without Firebase.
export function store() {
  return globalThis.__waiverStore || firestoreStore;
}
