// node server/scripts/test-blessed-site.js — Blessed Visionary's website (server/site-blessed,
// routes/blessedSite.js): the page loads at /blessed/ and at the root of blessedvisionary.com, other
// hosts are untouched, only page files are served, every local link and anchor lands, and the form
// takes good input, refuses bad, drops bots and is rate limited.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', 'site-blessed');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  if (/^https?:/.test(href)) continue;
  if (href.startsWith('#')) { assert.ok(href === '#top' ? html.includes('id="top"') : html.includes(`id="${href.slice(1)}"`), `anchor ${href} has a section`); continue; }
  assert.ok(fs.existsSync(path.join(ROOT, href)), `index.html uses ${href}, which isn't in site-blessed`);
}
assert.ok(!/empire os|\bai\b|artificial intelligence/i.test(html), 'the brand site never mentions Empire OS or AI (his rule)');
assert.ok(/KJV/.test(html), 'scripture is quoted from the KJV');

const sent = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === '../syncStore') return { upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, byHost } = require('../routes/blessedSite');
const express = require('express');
const app = express();
app.set('trust proxy', true);
app.use(byHost);
app.get('/', (req, res) => res.send('ok'));
app.use('/blessed', router);
app.get('/health', (req, res) => res.send('health'));
const srv = app.listen(0, async () => {
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;
  const asHost = (p, host, opts = {}) => fetch(`${base}${p}`, { ...opts, headers: { ...(opts.headers || {}), 'X-Forwarded-Host': host }, redirect: 'manual' });
  const post = (b, host) => fetch(`${base}${host ? '' : '/blessed'}/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(host ? { 'X-Forwarded-Host': host } : {}) }, body: JSON.stringify(b) });
  try {
    let r = await fetch(`${base}/blessed/`); assert.strictEqual(r.status, 200); assert.match(await r.text(), /Wear the <em>vision/);
    r = await fetch(`${base}/blessed`, { redirect: 'manual' }); assert.strictEqual(r.status, 301); assert.strictEqual(r.headers.get('location'), '/blessed/');
    r = await fetch(`${base}/blessed/styles.css`); assert.strictEqual(r.status, 200);
    r = await fetch(`${base}/blessed/README.md`); assert.strictEqual(r.status, 404, 'README not served');
    r = await fetch(`${base}/blessed/..%2Froutes%2FblessedSite.js`); assert.strictEqual(r.status, 404, 'no way out of the folder');
    // The domain gets the site at its root, www too, any case.
    for (const h of ['blessedvisionary.com', 'www.blessedvisionary.com', 'BlessedVisionary.com']) {
      r = await asHost('/', h); assert.strictEqual(r.status, 200, h); assert.match(await r.text(), /Blessed&nbsp;Visionary/);
    }
    r = await asHost('/site.js', 'blessedvisionary.com'); assert.strictEqual(r.status, 200);
    r = await asHost('/health', 'blessedvisionary.com'); assert.strictEqual(r.status, 404, 'server routes are not exposed on the brand domain');
    // Other hosts are untouched: the server's own / and /health answer as before.
    r = await fetch(`${base}/`); assert.strictEqual(await r.text(), 'ok');
    r = await asHost('/', 'notblessedvisionary.com'); assert.strictEqual(await r.text(), 'ok', 'a look-alike host is not the brand domain');
    r = await asHost('/', 'blessedvisionary.com.evil.co'); assert.strictEqual(await r.text(), 'ok');
    r = await fetch(`${base}/health`); assert.strictEqual(await r.text(), 'health');
    // Forms, at /blessed and on the domain.
    r = await post({ kind: 'contact', topic: 'Contact — Blessed Visionary', name: 'Jay', email: 'jay@x.co', message: 'Wholesale?' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(sent[0].t, 'site_leads'); assert.strictEqual(sent[0].d.site, 'blessed');
    assert.match(sent[1].t, /Blessed Visionary[\s\S]*Jay[\s\S]*jay@x\.co[\s\S]*Wholesale/);
    r = await post({ kind: 'newsletter', email: 'fan@x.co' }, 'blessedvisionary.com'); assert.strictEqual(r.status, 200);
    assert.match(sent[3].t, /first drop: fan@x\.co/);
    assert.strictEqual((await post({ kind: 'contact', name: 'No way to reach' })).status, 400);
    assert.strictEqual((await post({ kind: 'newsletter', email: 'bad' })).status, 400);
    const n = sent.length;
    assert.strictEqual((await post({ kind: 'contact', name: 'bot', email: 'b@x.co', website: 'spam' })).status, 200);
    assert.strictEqual(sent.length, n, 'the hidden field drops bots quietly');
    for (let i = 0; i < 6; i++) await post({ kind: 'newsletter', email: `a${i}@x.co` });
    assert.strictEqual((await post({ kind: 'newsletter', email: 'z@x.co' })).status, 429, 'rate limited');
    console.log('blessed site: all checks passed');
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});
