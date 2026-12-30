// node server/scripts/test-city-route.js — /city serves the streamed game build (server/routes/city.js): the page never cached,
// its hashed files cached for good, both gzipped when they're text; the release archive downloaded once, unpacked, and swapped
// for a newer one in the background.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const express = require('express');
const city = require('../routes/city');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'city-test-'));
process.env.CITY_CACHE = path.join(dir, 'cache');
const page = (v) => `<!doctype html><title>Empire City ${v}</title><script>window.__PACK={"x":"a/abc.js"}</script><script type="module" src="a/abc.js"></script>`;
const code = 'console.log("game");'.repeat(5000);
function buildDir(name, v) {
  const d = path.join(dir, name); fs.mkdirSync(path.join(d, 'a'), { recursive: true });
  fs.writeFileSync(path.join(d, 'index.html'), page(v)); fs.writeFileSync(path.join(d, 'a', 'abc.js'), code);
  fs.writeFileSync(path.join(d, 'a', `only-${v}.jpg`), Buffer.from([0xff, 0xd8, 0xff]));
  return d;
}
function tarOf(d) { const f = d + '.tgz'; execFileSync('tar', ['-czf', f, '-C', d, '.']); return fs.readFileSync(f); }

const app = express();
app.use('/city', city.router);
const srv = app.listen(0);
const base = `http://127.0.0.1:${srv.address().port}`;
const get = (p, headers = {}) => new Promise((res, rej) => {
  require('http').get(base + p, { headers }, (r) => { const b = []; r.on('data', (c) => b.push(c)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(b) })); }).on('error', rej);
});
const text = (r) => (r.headers['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body).toString();

(async () => {
  // A local build.
  process.env.CITY_DIR = buildDir('local', 'v0');
  let r = await get('/city');
  assert.strictEqual(r.status, 301, '/city goes to /city/ so the relative asset URLs work');
  assert.strictEqual(r.headers.location, '/city/');
  r = await get('/city/', { 'accept-encoding': 'gzip' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers['cache-control'], 'no-cache', 'the page is always re-checked');
  assert.strictEqual(text(r), page('v0'));
  assert.strictEqual((await get('/city/index.html', { 'if-none-match': r.headers.etag })).status, 304);
  r = await get('/city/a/abc.js', { 'accept-encoding': 'gzip' });
  assert.strictEqual(r.headers['content-encoding'], 'gzip');
  assert(r.body.length < code.length / 10, 'the game code is gzipped');
  assert.strictEqual(text(r), code);
  assert(/immutable/.test(r.headers['cache-control']), 'hashed files cached for good');
  r = await get('/city/a/only-v0.jpg', { 'accept-encoding': 'gzip' });
  assert(!r.headers['content-encoding'] && r.headers['content-type'] === 'image/jpeg', 'photos go as they are');
  assert.strictEqual((await get('/city/a/..%2Findex.html')).status, 404, 'no path tricks');
  assert.strictEqual((await get('/city/a/missing.js')).status, 404);

  // The release: downloaded once, unpacked, a newer one fetched in the background while the old copy serves.
  delete process.env.CITY_DIR;
  city._reset();
  let version = '2026-12-13T10:00:00Z', downloads = 0, checks = 0, body = tarOf(buildDir('v1', 'v1'));
  city._setDeps({
    untar: (file, to) => new Promise((res) => { execFileSync('tar', ['-xzf', file, '-C', to]); res(); }),
    fetch: async (url) => {
      if (/api\.github\.com/.test(url)) { checks++; return { ok: true, status: 200, json: async () => ({ assets: [{ name: 'empire-city.tar.gz', browser_download_url: 'https://dl/x', updated_at: version, size: body.length }] }) }; }
      downloads++;
      const { Readable } = require('stream');
      return { ok: true, status: 200, body: Readable.toWeb(Readable.from([body])) };
    },
  });
  r = await get('/city/');
  assert.strictEqual(text(r), page('v1'));
  assert.deepStrictEqual([checks, downloads], [1, 1]);
  await get('/city/a/abc.js');
  assert.deepStrictEqual([checks, downloads], [1, 1], 'no re-check inside 10 min');
  // A restart reads the cached copy without asking GitHub first, then picks up the newer one.
  city._reset();
  version = '2026-12-13T12:00:00Z'; body = tarOf(buildDir('v2', 'v2'));
  r = await get('/city/');
  assert.strictEqual(text(r), page('v1'), 'old copy served at once');
  await new Promise((x) => setTimeout(x, 300));
  assert.strictEqual(downloads, 2, 'newer release fetched in the background');
  r = await get('/city/');
  assert.strictEqual(text(r), page('v2'), 'then served');
  assert.strictEqual((await get('/city/a/only-v1.jpg')).status, 200, "a page from the last version still gets its files");

  // Published in pieces (the packed game is over GitHub's 2 GB a file): fetched one by one, checked, unpacked, swapped in.
  const crypto = require('crypto');
  const pieces = (v, bad) => { const t = tarOf(buildDir(v, v)), n = Math.ceil(t.length / 3); return [0, 1, 2].map((i) => { const b = t.subarray(i * n, (i + 1) * n); return { name: `${v}.${i}`, size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), b: bad === i ? Buffer.from('broken') : b }; }); };
  let ps = pieces('v3'), stamp = 'p3', free = null, failOnce = '';
  const { Readable } = require('stream');
  city._setDeps({ get free() { return free; }, waitMs: 1, fetch: async (url) => {
    if (/api\.github\.com/.test(url)) return { ok: true, status: 200, json: async () => ({ assets: [{ name: 'empire-city.tar.gz', browser_download_url: 'https://dl/old', updated_at: version, size: 1 }, { name: 'empire-city.json', browser_download_url: 'https://dl/list', updated_at: stamp }, ...ps.map((x) => ({ name: x.name, browser_download_url: `https://dl/${x.name}` }))] }) };
    if (/list$/.test(url)) return { ok: true, status: 200, json: async () => ({ unpacked: 1000, parts: ps.map(({ b, ...x }) => x) }) };
    const x = ps.find((y) => url.endsWith(y.name)); if (failOnce === x.name) { failOnce = ''; return { ok: false, status: 502 }; }
    return { ok: true, status: 200, body: Readable.toWeb(Readable.from([x.b])) };
  } });
  const wait = () => new Promise((x) => setTimeout(x, 500));
  const reopen = async () => { city._reset(); await get('/city/'); await wait(); return text(await get('/city/')); };
  failOnce = 'v3.1';
  assert.strictEqual(await reopen(), page('v3'), 'the pieces make the game, a piece that failed once is fetched again');
  assert.strictEqual((await get('/city/a/only-v2.jpg')).status, 200, 'the copy before is still there for a page opened on it');
  ps = pieces('v4', 1); stamp = 'p4';
  assert.strictEqual(await reopen(), page('v3'), 'a damaged piece never replaces the game he has');
  ps = pieces('v5'); stamp = 'p5'; free = 10;
  assert.strictEqual(await reopen(), page('v3'), 'no room on the disk: the game he has stays'); free = null;
  assert.strictEqual(await reopen(), page('v5'));
  const left = fs.readdirSync(process.env.CITY_CACHE); assert.strictEqual(left.length, 3, `two copies and the note of which one: ${left}`);

  // A code-only update: one small piece on the end of the same list. Only that piece is fetched, everything else stays, and it also works from nothing.
  const small = (page2, extra) => { const o = fs.mkdtempSync(path.join(os.tmpdir(), 'patch-')); fs.mkdirSync(path.join(o, 'a')); fs.writeFileSync(path.join(o, 'index.html'), page2); fs.writeFileSync(path.join(o, 'a', extra), extra); const b = tarOf(o); fs.rmSync(o, { recursive: true, force: true }); return { name: extra, size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), b }; };
  const fetched = [], inner = ps; const base = ps.slice(); void inner;
  const depsWas = { get free() { return null; }, waitMs: 1, fetch: async (url) => {
    if (/api\.github\.com/.test(url)) return { ok: true, status: 200, json: async () => ({ assets: [{ name: 'empire-city.json', browser_download_url: 'https://dl/list', updated_at: stamp }, ...ps.map((x) => ({ name: x.name, browser_download_url: `https://dl/${x.name}` }))] }) };
    if (/list$/.test(url)) return { ok: true, status: 200, json: async () => ({ unpacked: 1000, parts: ps.map(({ b, ...x }) => x) }) };
    const x = ps.find((y) => url.endsWith(y.name)); fetched.push(x.name); return { ok: true, status: 200, body: Readable.toWeb(Readable.from([x.b])) };
  } };
  city._setDeps(depsWas);
  // the copy on the server was unpacked before small updates existed, so its note doesn't say what it is made of: that is read from the list, nothing is fetched
  const noteFile = path.join(process.env.CITY_CACHE, 'version.json'), note = JSON.parse(fs.readFileSync(noteFile, 'utf8')); delete note.pieces; fs.writeFileSync(noteFile, JSON.stringify(note));
  assert.strictEqual(await reopen(), page('v5')); assert.strictEqual(JSON.parse(fs.readFileSync(noteFile, 'utf8')).pieces.length, 3); assert.deepStrictEqual(fetched, []);
  ps = [...base, small('<html>patch one</html>', 'p1.js')]; stamp = 'p6';
  assert.strictEqual(await reopen(), '<html>patch one</html>'); assert.deepStrictEqual(fetched, ['p1.js'], 'only the new piece is fetched');
  assert.strictEqual((await get('/city/a/only-v5.jpg')).status, 200, 'what the game had is still there'); assert.strictEqual((await get('/city/a/p1.js')).status, 200);
  const meta5 = JSON.parse(fs.readFileSync(path.join(process.env.CITY_CACHE, 'version.json'), 'utf8')), older = fs.readdirSync(process.env.CITY_CACHE).filter((n) => n !== 'version.json' && !meta5.dir.endsWith(n));
  assert.strictEqual(older.length, 1); assert.strictEqual(fs.readFileSync(path.join(process.env.CITY_CACHE, older[0], 'index.html'), 'utf8'), page('v5'), 'the copy before is not written over');
  fetched.length = 0; ps = [...ps, small('<html>patch two</html>', 'p2.js')]; stamp = 'p7';
  assert.strictEqual(await reopen(), '<html>patch two</html>'); assert.deepStrictEqual(fetched, ['p2.js']); assert.strictEqual((await get('/city/a/p1.js')).status, 200);
  fetched.length = 0; fs.rmSync(process.env.CITY_CACHE, { recursive: true, force: true }); city._reset();
  assert.strictEqual(text(await get('/city/')), '<html>patch two</html>', 'a server with nothing fetches all the pieces, the newest wins'); assert.strictEqual(fetched.length, 5); assert.strictEqual((await get('/city/a/only-v5.jpg')).status, 200);
  fetched.length = 0; ps = base; stamp = 'p8'; assert.strictEqual(await reopen(), page('v5'), 'putting the list before back brings that game back');

  // Nothing published yet: a plain 503 that says so.
  city._reset();
  fs.rmSync(process.env.CITY_CACHE, { recursive: true, force: true });
  city._setDeps({ fetch: async () => ({ ok: false, status: 404 }) });
  r = await get('/city/');
  assert.strictEqual(r.status, 503);
  assert(/publish-city/.test(r.body.toString()));
  srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('city route ok');
})().catch((e) => { console.error(e); srv.close(); process.exit(1); });
