// node server/scripts/test-city-route.js — /city serves the game gzipped from disk (server/routes/city.js).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const city = require('../routes/city');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'city-test-'));
process.env.CITY_CACHE = path.join(dir, 'cache');
const html = `<!doctype html><title>Empire City</title><script>window.__PACK=${JSON.stringify('A'.repeat(200000))}</script>`;

const app = express();
app.use('/city', city.router);
const srv = app.listen(0);
const base = `http://127.0.0.1:${srv.address().port}/city`;
const get = (p = '/', headers = {}) => new Promise((res, rej) => {
  require('http').get(base + p, { headers }, (r) => { const b = []; r.on('data', (c) => b.push(c)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(b) })); }).on('error', rej);
});

(async () => {
  // A local build.
  const local = path.join(dir, 'build.html');
  fs.writeFileSync(local, html);
  process.env.CITY_HTML = local;
  let r = await get('/', { 'accept-encoding': 'gzip, br' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers['content-encoding'], 'gzip');
  assert(r.body.length < html.length / 10, 'gzip shrinks the base64');
  assert.strictEqual(zlib.gunzipSync(r.body).toString(), html);
  const etag = r.headers.etag;
  assert.strictEqual((await get('/index.html', { 'if-none-match': etag })).status, 304);
  r = await get('/');
  assert(!r.headers['content-encoding'] && r.body.toString() === html, 'no gzip asked: plain file');

  // The release: downloaded once, served while a newer one is checked in the background.
  delete process.env.CITY_HTML;
  city._reset();
  let version = '2026-12-12T18:00:00Z', downloads = 0, checks = 0, body = html;
  city._setDeps({ fetch: async (url) => {
    if (/api\.github\.com/.test(url)) { checks++; return { ok: true, status: 200, json: async () => ({ assets: [{ name: 'empire-city.html', browser_download_url: 'https://dl/x', updated_at: version, size: Buffer.byteLength(body) }] }) }; }
    downloads++;
    const { Readable } = require('stream');
    return { ok: true, status: 200, body: Readable.toWeb(Readable.from([Buffer.from(body)])) };
  } });
  r = await get('/', { 'accept-encoding': 'gzip' });
  assert.strictEqual(zlib.gunzipSync(r.body).toString(), html);
  assert.deepStrictEqual([checks, downloads], [1, 1]);
  await get('/');
  assert.deepStrictEqual([checks, downloads], [1, 1], 'no re-check inside 10 min');
  // A restart reads the cached copy without asking GitHub first.
  city._reset();
  version = '2026-12-13T09:00:00Z'; body = html.replace('Empire City', 'Empire City v2');
  r = await get('/', { 'accept-encoding': 'gzip' });
  assert.strictEqual(zlib.gunzipSync(r.body).toString(), html, 'old copy served at once');
  await new Promise((x) => setTimeout(x, 100));
  assert.strictEqual(downloads, 2, 'newer release fetched in the background');
  r = await get('/', { 'accept-encoding': 'gzip' });
  assert(/v2/.test(zlib.gunzipSync(r.body).toString()), 'then served');

  // Nothing published yet: a plain 503 that says so.
  city._reset();
  fs.rmSync(process.env.CITY_CACHE, { recursive: true, force: true });
  city._setDeps({ fetch: async () => ({ ok: false, status: 404 }) });
  r = await get('/');
  assert.strictEqual(r.status, 503);
  assert(/publish-city/.test(r.body.toString()));
  srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('city route ok');
})().catch((e) => { console.error(e); srv.close(); process.exit(1); });
