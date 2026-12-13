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
