// node server/scripts/test-drive-files.js — his own big files into his Drive (GET/POST /drive-files, server/jobFiles.js hisFiles): behind the server key, into one folder, never shared, never sent twice.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
process.env.TMPDIR = fs.mkdtempSync(path.join(os.tmpdir(), 'test-drive-files-')); process.on('exit', () => fs.rmSync(process.env.TMPDIR, { recursive: true, force: true }));
const store = {}; require.cache[require.resolve('../syncStore')] = { id: 'x', filename: 'x', loaded: true, exports: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } } };
const express = require('express'), JF = require('../jobFiles');
const folders = [], files = [], asked = []; let down = false;
const google = {
  gapi: async (url, o = {}) => {
    asked.push(`${o.method || 'GET'} ${url}`); if (down) throw new Error('google 500: nope');
    if (url.endsWith('/root')) return { id: 'ROOT' };
    if (url.endsWith('/about')) return { storageQuota: { limit: '1000', usage: '400' } };
    if (o.method === 'POST') { const id = `F${folders.length + 1}`; folders.push({ id, name: o.json.name, parent: o.json.parents[0] }); return { id }; }
    const m = /name='((?:\\.|[^'\\])*)' and '([^']+)' in parents/.exec(o.query.q);
    if (m) { const f = folders.find((x) => x.name === m[1] && x.parent === m[2]); return { files: f ? [{ id: f.id }] : [] }; }
    const all = files.filter((x) => o.query.q.includes(`'${x.parent}'`)), at = Number(o.query.pageToken || 0); // two pages, so a long folder is read to its end
    return { files: all.slice(at, at + 1), nextPageToken: at + 1 < all.length ? String(at + 1) : undefined };
  },
  driveUploadFile: async (file, name, mime, parent) => { const b = fs.readFileSync(file); files.push({ id: `ID${files.length + 1}`, name, parent, size: String(b.length), md5Checksum: crypto.createHash('md5').update(b).digest('hex') }); return { id: files[files.length - 1].id, name }; },
};
JF._set({ google: () => google, tell: async () => { throw new Error('nothing is told'); } });
(async () => {
  const app = express(), auth = (q, r, n) => (q.headers.authorization === 'Bearer key' ? n() : r.status(401).json({ error: 'no' }));
  app.get('/drive-files', auth, (q, r) => JF.hisFiles(q, r)); app.post('/drive-files', auth, (q, r) => JF.hisFiles(q, r));
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); }), base = `http://127.0.0.1:${srv.address().port}/drive-files`;
  const go = async (q, body, key = 'key') => { const r = await fetch(base + q, { method: body == null ? 'GET' : 'POST', body, headers: { authorization: `Bearer ${key}` } }); return { status: r.status, ...(await r.json()) }; };
  const F = '?folder=Game%20models';
  assert.strictEqual((await go(F, null, 'wrong')).status, 401); assert.strictEqual((await go('')).status, 400); assert.strictEqual((await go(F, 'x')).status, 400);
  let r = await go(F); assert.strictEqual(r.room, 600); assert.deepStrictEqual(r.files, []);
  assert.strictEqual((await go(`${F}&name=a.tar`, 'hello')).ok, true); assert.strictEqual((await go(`${F}&name=../../b.tar`, 'world')).name, 'b.tar');
  r = await go(F); assert.deepStrictEqual(r.files.map((x) => [x.name, x.size]), [['a.tar', 5], ['b.tar', 5]], 'every page of the folder is read');
  assert.strictEqual((await go(`${F}&name=a.tar`, 'hello')).had, true); assert.strictEqual(files.length, 2, 'the same file is not sent twice');
  assert.ok(!(await go(`${F}&name=a.tar`, 'HELLO')).had, 'same size, different inside: sent'); assert.strictEqual(files.length, 3);
  assert.deepStrictEqual(folders.map((f) => f.name), [JF.ROOT, 'Game models']); assert.ok(!asked.some((x) => /permission/i.test(x)), 'never shared');
  const err = console.error, said = []; console.error = (m) => said.push(String(m)); down = true; JF._set({ google: () => google }); r = await go(`${F}&name=c.tar`, 'x'); console.error = err;
  assert.strictEqual(r.status, 502); assert.ok(/^job files failed: /.test(said[0])); assert.deepStrictEqual(fs.readdirSync(process.env.TMPDIR).filter((n) => n.startsWith('his-upload')), [], 'nothing is left on the disk');
  // the real server puts the key in front of it
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8'); assert.strictEqual((idx.match(/app\.(get|post)\('\/drive-files', auth,/g) || []).length, 2); assert.strictEqual((idx.match(/'\/drive-files'/g) || []).length, 2);
  srv.close(); console.log('drive files: ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
