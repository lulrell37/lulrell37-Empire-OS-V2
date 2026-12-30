// node server/scripts/test-private-repo.js — the game, the Empire site's media, the site previews and the link check all work when the
// project is private (server/ownRepo.js): a stand-in GitHub that answers 404 to anyone without the key, as a private project does.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'private-')); process.env.CITY_CACHE = path.join(dir, 'city'); process.env.EMPIRE_SITE_CACHE = path.join(dir, 'media'); process.env.GITHUB_TOKEN = 'ghs_test'; delete process.env.EMPIRE_SITE_MEDIA_URL;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const real = global.fetch, seen = []; let isPrivate = true, listDown = false;
const g = path.join(dir, 'g'); fs.mkdirSync(path.join(g, 'a'), { recursive: true }); fs.writeFileSync(path.join(g, 'index.html'), '<p>GAME</p>'); execFileSync('tar', ['-czf', g + '.tgz', '-C', g, '.']);
const tgz = fs.readFileSync(g + '.tgz'), half = Math.ceil(tgz.length / 2), parts = [tgz.subarray(0, half), tgz.subarray(half)];
const O = require('../ownRepo'), A = O.API, blobs = { 1: Buffer.from(JSON.stringify({ unpacked: 1000, parts: parts.map((b, i) => ({ name: `p${i}`, size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') })) })), 2: parts[0], 3: parts[1], 150: Buffer.from('PICTURE') };
const as = (id, name) => ({ id, name, url: `${A}/releases/assets/${id}`, browser_download_url: `https://github.com/${O.REPO}/releases/download/t/${name}`, updated_at: 'v1', size: 1 });
const media = [...Array(149)].map((_, i) => as(1000 + i, `f${i}.webp`)).concat(as(150, 'hero.webp'));
global.fetch = async (u, o = {}) => {
  u = String(u); if (/127\.0\.0\.1/.test(u)) return real(u, o);
  const h = new Headers(o.headers), key = h.get('authorization') === 'Bearer ghs_test'; seen.push([u, key]);
  assert(!key || u.startsWith('https://api.github.com/'), `the key went to ${u}`);
  const j = (x) => new Response(JSON.stringify(x)), no = new Response('Not Found', { status: 404 });
  if (!u.startsWith(A) && !u.startsWith('https://api.github.com/repos/o/r')) return isPrivate ? no : new Response(/issues\/999/.test(u) ? 'x' : 'PUBLIC', { status: /issues\/999/.test(u) ? 404 : 200 });
  if (!key && isPrivate) return no;
  const p = u.replace(A, '').replace('https://api.github.com/repos/o/r', ''); let m;
  if (p === '') return j({ private: isPrivate });
  if (p === '/releases/tags/empire-city') return j({ assets: [as(1, 'empire-city.json'), as(2, 'p0'), as(3, 'p1')] });
  if (p === '/releases/tags/empire-site-media') return listDown ? new Response('x', { status: 502 }) : j({ id: 7, assets: media.slice(0, 30) });
  if ((m = /^\/releases\/7\/assets\?per_page=100&page=(\d)$/.exec(p))) return j(media.slice((m[1] - 1) * 100, m[1] * 100));
  if ((m = /^\/releases\/assets\/(\d+)$/.exec(p))) return h.get('accept') === 'application/octet-stream' ? new Response(blobs[m[1]]) : j({});
  if (/^\/contents\/server\/site-empire\/index\.html\?ref=abc$/.test(p)) return h.get('accept') === 'application/vnd.github.raw' ? new Response('<title>Preview page</title>') : j({});
  if (/^\/(issues\/5|actions\/runs\/77)$/.test(p)) return j({}); return no;
};
(async () => {
  const express = require('express'), app = express(); app.use('/city', require('../routes/city').router); const site = require('../routes/empireSite'); app.use('/empire', site.router || site);
  const P = require('../sitePreview'); P._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), gh: async () => [{ ref: 'refs/heads/worker/5-x', object: { sha: 'abc' } }], products: async () => [], fetch: (...a) => fetch(...a) }); app.use('/preview', P.router || P);
  const srv = app.listen(0), b = `http://127.0.0.1:${srv.address().port}`, get = async (p) => { const r = await fetch(b + p); return [r.status, await r.text()]; };
  for (let i = 0; i < 40 && (await get('/city/'))[0] !== 200; i++) await new Promise((r) => setTimeout(r, 50));
  assert.deepStrictEqual(await get('/city/'), [200, '<p>GAME</p>'], 'a new game arrives');
  assert.deepStrictEqual(await get('/empire/media/hero.webp'), [200, 'PICTURE'], "the site's pictures, past the first page of the list");
  assert.strictEqual((await get('/empire/media/nothere.webp'))[0], 404);
  const pv = await get('/preview/empire/5/'); assert.strictEqual(pv[0], 200, pv[1]); assert.match(pv[1], /Preview page/);
  const L = require('../linkCheck'), R = `https://github.com/${O.REPO}`, dead = async (t) => { L._cache.clear(); return (await L.deadLinks(t)).map((x) => x.url).sort(); };
  assert.deepStrictEqual(await dead(`${R}/issues/5 ${R}/actions/runs/77 ${R}/tree/main ${R}/issues/404 https://github.com/some/other`), [`${R}/issues/404`, 'https://github.com/some/other'].sort(), 'his own reports open for him; a report that does not exist is still dead');
  // still public, or no key: as before
  isPrivate = false; assert.deepStrictEqual(await dead(`${R}/issues/5 ${R}/issues/999`), [`${R}/issues/999`]);
  fs.rmSync(process.env.EMPIRE_SITE_CACHE, { recursive: true, force: true }); delete process.env.GITHUB_TOKEN; assert.deepStrictEqual(await get('/empire/media/hero.webp'), [200, 'PUBLIC'], 'no key: the plain address');
  assert.deepStrictEqual(O.asset({ url: `${A}/releases/assets/1`, browser_download_url: 'x' }), { url: 'x', headers: {} });
  srv.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log('private project: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e, seen.slice(-6)); process.exit(1); });
