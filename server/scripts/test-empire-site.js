// node server/scripts/test-empire-site.js — his website (server/site-empire): every link
// between pages lands on a page, every media file a page uses is in the release list
// (server/site-empire/media.json), and the form endpoint takes good input and refuses bad.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', 'site-empire');
const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'media.json'), 'utf8'));
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
assert.ok(pages.length >= 30, 'the pages are there');
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
    if (/^(https?:|tel:|mailto:|\/\/)/.test(href) || /fonts\.g/.test(href) || /^media\/|\.css$/.test(href)) continue;
    const target = href === './' ? 'index.html' : href;
    assert.ok(fs.existsSync(path.join(ROOT, target)), `${f} links to ${href}, which isn't a page`);
  }
  for (const [, m] of html.matchAll(/media\/([A-Za-z0-9_.-]+)/g)) assert.ok(media[m], `${f} uses media/${m}, which isn't in media.json (upload it to the release)`);
  assert.ok(html.includes('id="formdlg"') && html.includes('app.js'), `${f} has the form`);
}
// Batch 1 fixes (worker #486): every page has its own description and share tags,
// the site icon is real, the charity "t" is the cross figure, the gym typos are gone,
// the old let-s-do-business address is gone from the pages.
const descs = new Map();
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const desc = (html.match(/<meta name="description" content="([^"]+)">/) || [])[1];
  assert.ok(desc && desc.length >= 30 && desc.length <= 170, `${f} has a description of a sensible length`);
  assert.ok(!descs.has(desc), `${f} shares its description with ${descs.get(desc)}`);
  descs.set(desc, f);
  for (const prop of ['og:title', 'og:description', 'og:image', 'og:url']) assert.ok(html.includes(`property="${prop}"`), `${f} has ${prop}`);
  assert.ok(html.includes('content="__SITE__/og.jpg"'), `${f}'s og:image is filled in with the site address`);
  assert.ok(html.includes('rel="icon" href="favicon.ico"') && html.includes('rel="apple-touch-icon"'), `${f} has the site icon`);
  assert.ok(!html.includes('let-s-do-business'), `${f} still links to the old address`);
}
assert.strictEqual(descs.size, pages.length);
for (const f of ['favicon.ico', 'icon-192.png', 'apple-touch-icon.png', 'og.jpg', 'cross-t.svg']) assert.ok(fs.statSync(path.join(ROOT, f)).size > 500, `${f} is there`);
const charity = fs.readFileSync(path.join(ROOT, 'charity.html'), 'utf8');
assert.match(charity, /Resurrec<img class="cross-t" src="cross-t.svg" alt="t">ion<\/h2>/, 'the cross figure is the t in Resurrection');
assert.ok(!/Resurrec\s+ion/.test(charity), 'no gap left in Resurrection');
const gym = fs.readFileSync(path.join(ROOT, 'gym.html'), 'utf8');
assert.ok(!/ppush|aLWAYS/.test(gym) && gym.includes('100 push-ups') && gym.includes('Always stretch before'), 'gym typos fixed');
assert.ok(fs.existsSync(path.join(ROOT, 'lets-do-business.html')) && !fs.existsSync(path.join(ROOT, 'let-s-do-business.html')));
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
assert.match(css, /\.brand span \{ white-space: nowrap; \}/, 'the name in the header never wraps');
assert.match(css, /img\.cross-t \{[^}]*height: \.92em/, 'the cross figure is sized off the font');
// No video tile on the three pages that overflowed sits outside its box.
for (const f of ['charity.html', 'life-insurance-opportunity.html', 'motivation.html']) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, st] of html.matchAll(/<div class="el md vd" style="([^"]*)"/g)) {
    const g = (k) => parseFloat(st.match(new RegExp(`(?<![-\\w])${k}:(-?[\\d.]+)%`))[1]);
    assert.ok(g('left') >= 0 && g('top') >= 0 && g('left') + g('width') <= 100.001 && g('top') + g('height') <= 100.001, `${f}: a video box sticks out (${st.slice(0, 60)})`);
  }
}
const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'));
assert.ok(pj.every((p) => fs.existsSync(path.join(ROOT, `${p.slug}.html`)) && p.description), 'pages.json matches the files');

const sent = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === '../syncStore') return { upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, SAFE } = require('../routes/empireSite');
assert.ok(SAFE.test('MAG_nndPcYQ.webp') && !SAFE.test('../x.webp') && !SAFE.test('a.html'));
const express = require('express');
const app = express();
app.use('/empire', router);
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/empire`;
  const post = (b) => fetch(`${base}/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try {
    let r = await fetch(`${base}/motivation`); assert.strictEqual(r.status, 200);
    let html = await r.text();
    assert.ok(!html.includes('__SITE__'), 'the site address is filled in');
    assert.ok(html.includes(`content="http://127.0.0.1:${srv.address().port}/empire/og.jpg"`), 'og:image is a full address');
    assert.ok(html.includes(`property="og:url" content="http://127.0.0.1:${srv.address().port}/empire/motivation"`));
    r = await fetch(`${base}/`); html = await r.text();
    assert.ok(html.includes(`og:url" content="http://127.0.0.1:${srv.address().port}/empire/"`), 'home page og:url');
    r = await fetch(`${base}/charity.html`); assert.strictEqual(r.status, 200); assert.ok((await r.text()).includes('cross-t.svg'));
    r = await fetch(`${base}/cross-t.svg`); assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /svg/);
    r = await fetch(`${base}/favicon.ico`); assert.strictEqual(r.status, 200);
    r = await fetch(`${base}/style.css`); assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /css/);
    r = await fetch(`${base}/no-such-page`); assert.strictEqual(r.status, 404);
    r = await fetch(`${base}/../package.json`); assert.notStrictEqual(r.status, 200);
    for (const old of ['let-s-do-business', 'let-s-do-business.html', 'let-s-do-business/']) {
      r = await fetch(`${base}/${old}`, { redirect: 'manual' });
      assert.strictEqual(r.status, 301, old); assert.strictEqual(r.headers.get('location'), '/empire/lets-do-business');
    }
    r = await fetch(`${base}/lets-do-business`); assert.strictEqual(r.status, 200);
    // A forged Host can't put markup into the page.
    const { siteUrl } = require('../routes/empireSite');
    const fake = (h, p) => ({ baseUrl: '/empire', protocol: 'http', get: (k) => ({ host: h, 'x-forwarded-proto': p })[k.toLowerCase()] });
    assert.strictEqual(siteUrl(fake('evil"><script>', 'https')), '/empire');
    assert.strictEqual(siteUrl(fake('lulrell.replit.app', 'https')), 'https://lulrell.replit.app/empire');
    assert.strictEqual(siteUrl(fake('a.b', 'javascript')), 'https://a.b/empire');
    process.env.EMPIRE_SITE_URL = 'https://x.example/empire/';
    assert.strictEqual(siteUrl(fake('a.b', 'https')), 'https://x.example/empire');
    delete process.env.EMPIRE_SITE_URL;
    r = await fetch(base, { redirect: 'manual' }); assert.strictEqual(r.status, 301);
    r = await post({ kind: 'contact', topic: 'RSVP — Financial Literacy', name: 'Jay', phone: '240-555-0100', message: 'Two seats' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(sent[0].t, 'site_leads');
    assert.match(sent[1].t, /RSVP — Financial Literacy[\s\S]*Jay[\s\S]*240-555-0100[\s\S]*Two seats/);
    assert.strictEqual((await post({ kind: 'contact', name: 'No way to reach' })).status, 400);
    assert.strictEqual((await post({ kind: 'newsletter', email: 'bad' })).status, 400);
    const n = sent.length;
    assert.strictEqual((await post({ kind: 'contact', name: 'bot', email: 'b@x.co', website: 'spam' })).status, 200);
    assert.strictEqual(sent.length, n, 'the hidden field drops bots quietly');
    for (let i = 0; i < 6; i++) await post({ kind: 'newsletter', email: `a${i}@x.co` });
    assert.strictEqual((await post({ kind: 'newsletter', email: 'z@x.co' })).status, 429, 'rate limited');
    console.log('empire site: all checks passed');
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});
