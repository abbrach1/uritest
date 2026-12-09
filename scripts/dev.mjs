// Local preview without Vercel or Firebase: serves public/ and the api/ functions,
// storing waivers in memory (lost on restart).
//   ADMIN_PASSWORD=letmein npm run dev
// To use your real Firestore locally instead, run `vercel dev` with .env.local.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 3000);
process.env.ADMIN_PASSWORD ||= 'letmein';

const docs = new Map();
const inRange = (w, { from, to }) => (!from || w.signedAt >= from) && (!to || w.signedAt < to);
globalThis.__waiverStore = {
  async create(record) {
    const id = randomUUID().replace(/-/g, '').slice(0, 20);
    docs.set(id, { ...record, id, signedAt: new Date().toISOString(), checkedInAt: null, note: '' });
    return { id };
  },
  async list({ q = '', from, to, limit = 50, cursor } = {}) {
    let all = [...docs.values()].sort((a, b) => b.signedAt.localeCompare(a.signedAt));
    const term = q.trim().toLowerCase();
    if (term) all = all.filter((w) => w.nameLower.startsWith(term) || w.reference.toLowerCase() === term);
    else all = all.filter((w) => inRange(w, { from, to }) && (!cursor || w.signedAt < cursor));
    const page = all.slice(0, limit).map(({ signature, waiverText, ...rest }) => rest);
    return { waivers: page, nextCursor: !term && all.length > limit ? page[page.length - 1].signedAt : null };
  },
  async count(range = {}) {
    return [...docs.values()].filter((w) => inRange(w, range)).length;
  },
  async get(id) {
    return docs.get(id) || null;
  },
  async update(id, { checkedIn, note }) {
    const w = docs.get(id);
    if (!w) return null;
    if (checkedIn !== undefined) w.checkedInAt = checkedIn ? new Date().toISOString() : null;
    if (note !== undefined) w.note = note;
    return w;
  },
};

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://local');
  try {
    if (pathname.startsWith('/api/')) {
      const file = join(root, normalize(pathname).replace(/^[/\\]+/, '') + '.js');
      if (!file.startsWith(join(root, 'api'))) throw Object.assign(new Error(), { code: 'ENOENT' });
      const mod = await import(pathToFileURL(file).href);
      return await mod.default(req, res);
    }
    let rel = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!extname(rel)) rel += '.html'; // cleanUrls, like vercel.json
    const file = join(root, 'public', normalize(rel));
    if (!file.startsWith(join(root, 'public'))) throw Object.assign(new Error(), { code: 'ENOENT' });
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch (err) {
    if (err.code !== 'ENOENT' && err.code !== 'ERR_MODULE_NOT_FOUND') console.error(err);
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, () => {
  console.log(`Waiver site:  http://localhost:${PORT}`);
  console.log(`Admin:        http://localhost:${PORT}/admin  (password: ${process.env.ADMIN_PASSWORD})`);
  console.log('Storage:      in memory (restart clears it)');
});
