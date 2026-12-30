// node server/scripts/test-site-preview.js — a site on a branch opens on his own server, safely (owner, 2026-12-22).
const assert = require('assert'), express = require('express'); process.env.PUBLIC_URL = 'https://his.example';
const P = require('../sitePreview');
const tree = { 'server/site-empire/index.html': `<html><meta property="og:url" content="__SITE__/">${'x'.repeat(600)}</html>`, 'server/site-empire/charity.html': '<p>charity</p>', 'server/site-empire/vendor/three.module.min.js': 'export{}', 'server/site-blessed/index.html': `<b>${'y'.repeat(600)}</b>`, 'server/index.js': 'SECRET', 'server/site-empire/README.md': 'notes' };
let fetched = 0, down = false;
P._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), products: async () => [{ id: 1 }],
  gh: async (p) => { if (down) throw new Error('GitHub 502'); if (p.includes('/compare/')) return { files: [{ filename: 'server/site-empire/charity.html' }, { filename: 'server/site-blessed/README.md' }] };
    const all = ['worker/517-remove-marketplace', 'worker/5170-other', 'fix/x'].map((b) => ({ ref: `refs/heads/${b}`, object: { sha: 'abc' } })); const q = p.split('matching-refs/')[1]; return all.filter((r) => r.ref.startsWith('refs/' + q)); },
  fetch: async (u) => { fetched++; const f = tree[/api\.github/.test(u) ? u.split('/contents/')[1].split('?')[0] : u.split('/abc/')[1]]; return { status: f ? 200 : 404, ok: !!f, arrayBuffer: async () => Buffer.from(f || '') }; } });
const app = express(); app.use('/preview', P.router);
const srv = app.listen(0, async () => { try {
  const B = `http://127.0.0.1:${srv.address().port}/preview`, get = (p, o) => fetch(B + p, { redirect: 'manual', ...o });
  let r = await get('/empire/517/'), t = await r.text(); assert.strictEqual(r.status, 200); assert.match(t, /https:\/\/his\.example\/preview\/empire\/517\//); assert.match(r.headers.get('content-type'), /html/);
  const csp = r.headers.get('content-security-policy'); assert.match(csp, /^sandbox /); assert.ok(!/allow-same-origin/.test(csp), 'cut off from the key the game keeps here'); assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.strictEqual((await get('/empire/517')).headers.get('location'), '/preview/empire/517/'); assert.strictEqual(await (await get('/empire/517/charity')).text(), '<p>charity</p>'); assert.strictEqual(await (await get('/empire/517/charity.html')).text(), '<p>charity</p>');
  r = await get('/empire/517/vendor/three.module.min.js'); assert.match(r.headers.get('content-type'), /javascript/); assert.strictEqual(r.headers.get('access-control-allow-origin'), '*');
  assert.strictEqual((await get('/empire/517/media/a_1.webp')).headers.get('location'), '/empire/media/a_1.webp');
  assert.strictEqual((await get('/empire/worker~517-remove-marketplace/')).status, 200); const n = fetched; await get('/empire/517/'); assert.strictEqual(fetched, n, 'kept');
  // never anything outside the two sites
  for (const p of ['/empire/517/..%2findex.js', '/empire/517/README.md', '/server/517/index.js', '/__proto__/517/', '/empire/999/', '/empire/..~..~main/', '/empire/517/nope']) { const x = await get(p); assert.strictEqual(x.status, 404, p); assert.ok(!/SECRET/.test(await x.text()), p); }
  assert.ok(!/SECRET/.test(await (await fetch(B + '/empire/517/%2e%2e/index.js')).text()));
  // nothing is sent or bought
  assert.deepStrictEqual(await (await get('/empire/517/api/form', { method: 'POST', body: '{}' })).json(), { ok: true, preview: true }); assert.strictEqual((await get('/blessed/517/api/checkout', { method: 'POST', body: '{}' })).status, 409); assert.strictEqual((await get('/empire/517/api/form', { method: 'OPTIONS' })).status, 204);
  assert.deepStrictEqual(await (await get('/blessed/517/api/products')).json(), { items: [{ id: 1 }], checkout: false });
  assert.deepStrictEqual(await P.linksFor({ id: '517', kind: 'code', branch: 'worker/517-remove-marketplace' }), [{ site: 'empire', name: 'the Empire site', url: 'https://his.example/preview/empire/517/' }]);
  assert.deepStrictEqual(await P.linksFor({ id: '3', kind: 'browse' }), []); assert.match(P.HOW(), /his\.example\/preview\/blessed/);
  // his and A.R.A.'s prompt carry the links themselves, from finished jobs, and they outlive the job list
  const kv = {}, base0 = { repo: () => ({ owner: 'o', repo: 'r' }), products: async () => [], fetch: async () => ({ status: 200, ok: true, arrayBuffer: async () => Buffer.from('x'.repeat(900)) }), settings: { getSetting: async (k, f) => kv[k] ?? f, setSetting: async (k, v) => { kv[k] = v; } } };
  let ahead = 2, gone = false; const gh = async (p) => { if (p.includes('/compare/')) { if (gone) throw new Error('GitHub 404 Not Found'); return { ahead_by: ahead, files: [{ filename: 'server/site-empire/charity.html' }] }; } return [{ ref: 'refs/heads/worker/518-donate', object: { sha: 'abc' } }]; };
  const job = { id: '518', kind: 'code', branch: 'worker/518-donate', title: 'Donation button', endedAt: Date.now() };
  P._setDeps({ ...base0, gh, jobs: async () => [job] }); let bl = await P.block(); assert.match(bl, /"Donation button": https:\/\/his\.example\/preview\/empire\/518\//); assert.match(bl, /never say there is no link/);
  P._setDeps({ ...base0, gh, jobs: async () => [] }); assert.match(await P.block(), /preview\/empire\/518/, 'still there when the job list has moved on');
  P._setDeps({ ...base0, gh: async () => { throw new Error('GitHub 502'); }, jobs: async () => [] }); assert.match(await P.block(), /empire\/518/, 'GitHub down keeps it');
  P._setDeps({ ...base0, gh, jobs: async () => { throw new Error('db'); } }); assert.match(await P.block(), /could not be read/);
  ahead = 0; P._setDeps({ ...base0, gh, jobs: async () => [] }); assert.strictEqual(await P.block(), '', 'in main: nothing left to preview');
  kv.site_previews = JSON.stringify([{ site: 'empire', name: 'x', url: 'u', branch: 'b', at: Date.now() }]); gone = true; P._setDeps({ ...base0, gh, jobs: async () => [] }); assert.strictEqual(await P.block(), '', 'branch deleted');
  P._setDeps({ ...base0, gh: async () => { throw new Error('GitHub 502'); }, jobs: async () => [] });
  assert.deepStrictEqual(await P.linksFor({ id: '517', kind: 'code', branch: 'worker/517-remove-marketplace' }), []); assert.strictEqual((await get('/empire/5170/')).status, 502);
  console.log('site preview: all pass'); process.exit(0);
} catch (e) { console.error(e); process.exit(1); } });
