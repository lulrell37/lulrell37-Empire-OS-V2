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

// Job #489 (owner, 2026-12-19): contact email, no phone, socials, nav.
const EMAIL = 'tarellburrus@gmail.com';
const IG = 'https://www.instagram.com/tarellb01';
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  assert.ok(html.includes(`href="mailto:${EMAIL}"`), `${f} shows the business email`);
  assert.ok(html.includes(`href="${IG}"`), `${f} links his Instagram`);
  assert.ok(/class="x"/.test(html) && !/href="https?:\/\/(www\.)?(x|twitter)\.com/.test(html), `${f}: X shown but never linked to an invented handle`);
  assert.ok(!/name="phone"|tel:|\(\d{3}\)\s*\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(html), `${f} has no phone number or phone field`);
  const nav = html.match(/<nav>[\s\S]*?<\/nav>/)[0];
  for (const p of ['charity.html', 'church.html', 'invest.html']) assert.ok(nav.includes(`href="${p}"`), `${f}: ${p} is in the top nav`);
  assert.ok(!html.includes('href="marketplace.html"'), `${f} doesn't link the hidden Marketplace page`);
  assert.ok(!/join the empire/i.test(html), `${f}: no Join the Empire button was built`);
}
assert.ok(fs.existsSync(path.join(ROOT, 'marketplace.html')), 'the Marketplace page itself stays');
// The mishearing must not exist anywhere in the repo.
{
  const { execSync } = require('child_process');
  const repo = path.join(__dirname, '..', '..');
  const bad = ['tarot', 'bursts@'].join('');
  let hits = '';
  try { hits = execSync(`git grep -il "${bad}" -- . ':!**/node_modules/**'`, { cwd: repo, encoding: 'utf8' }); } catch { hits = ''; }
  assert.strictEqual(hits.trim(), '', `the misheard email shows up in: ${hits}`);
}
{
  // Job #490 (owner, 2026-12-19): the Church page's QR code is gone (he never gave one); the link stays.
  const church = fs.readFileSync(path.join(ROOT, 'church.html'), 'utf8');
  assert.ok(!/bible study[^<]*<br>\s*coming soon/i.test(church), 'the Bible study is no longer "coming soon"');
  assert.strictEqual((church.match(/https:\/\/t\.me\/placeholder-empire-bible-study/g) || []).length, 1, 'the placeholder link is in one place (one edit swaps it)');
  assert.ok(/<!-- BIBLE STUDY TELEGRAM LINK: PLACEHOLDER/.test(church), 'the placeholder is labelled');
  assert.ok(church.includes('id="bible-study-link"'), 'the Bible study link stays');
  assert.ok(!fs.existsSync(path.join(ROOT, 'qrcode.js')), 'the QR library is gone');
  for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|css)$/.test(x))) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/qrcode|data-qr|class="qr"|\.qr\b|scan the code|QR code/i.test(t), `${f} has no QR code left`);
  }
}
{
  // Job #490: no "Empire OS" anywhere in the site he shows the public (every page, script, style and list).
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(ROOT).filter((x) => !/README\.md$|THREE-LICENSE/.test(x))) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/empire[\s_-]*os\b/i.test(t), `${path.relative(ROOT, f)} still mentions Empire OS`);
  }
}
{
  // Job #490: Tour the Empire is a real 3D city (Three.js, served from the site itself), with a plain list of the same places.
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(/<button[^>]*data-tour[^>]*>Tour the Empire<\/button>/.test(home), 'home has the Tour the Empire button');
  const tour = home.match(/<dialog id="tourdlg"[\s\S]*?<\/dialog>/);
  assert.ok(tour, 'the tour is on the home page');
  assert.ok(/<canvas class="tour3d"/.test(tour[0]) && tour[0].includes('class="tourlabels"') && tour[0].includes('class="tourpanel"'), 'the tour has its 3D canvas, labels and place card');
  assert.ok(!/<svg class="tourmap"/.test(tour[0]), 'the old flat SVG map is gone');
  const chips = [...tour[0].matchAll(/<a href="([^"]+)" class="bld" data-b="([a-z]+)">([^<]+)<\/a>/g)].map((m) => ({ href: m[1], id: m[2], name: m[3] }));
  assert.ok(chips.length >= 8, 'every place is in the list under the map');
  for (const p of ['charity.html', 'church.html', 'invest.html', 'empire-merch.html']) assert.ok(chips.some((c) => c.href === p), `the map has ${p}`);
  const src = fs.readFileSync(path.join(ROOT, 'tour3d.js'), 'utf8');
  const places = [...src.matchAll(/\{ id: '(\w+)', name: '([^']+)', href: '([^']+)'/g)].map((m) => ({ id: m[1], name: m[2], href: m[3] }));
  assert.deepStrictEqual(places, chips, 'the 3D buildings and the list are the same places');
  for (const p of places) assert.ok(fs.existsSync(path.join(ROOT, p.href)), `${p.name} goes to a real page`);
  for (const p of places) assert.ok(new RegExp(`case '${p.id}':`).test(src), `${p.name} has its own 3D building`);
  assert.ok(src.includes("from './vendor/three.module.min.js'") && fs.existsSync(path.join(ROOT, 'vendor', 'three.module.min.js')), 'Three.js is served from the site itself');
  assert.ok(fs.readFileSync(path.join(ROOT, 'vendor', 'RoomEnvironment.js'), 'utf8').includes("from './three.module.min.js'"), 'the vendored helper imports the local Three.js (no bare "three")');
  assert.ok(!/from 'three'|https?:\/\//.test(src.replace(/\/\/[^\n]*/g, '')), 'tour3d.js loads nothing from outside the site');
  // Job #491: the city is modelled, never built from stock shapes (no boxes, cylinders, circles, rings, spheres…).
  assert.ok(/export const PRIMITIVES = \[[^\]]*'BoxGeometry'[^\]]*'CylinderGeometry'[^\]]*'CircleGeometry'/.test(src) && src.includes('audit()'), 'the tour lists the banned stock shapes and can audit its own scene');
  const BANNED = /THREE\.(Box|Cylinder|Circle|Ring|Sphere|Cone|Torus|TorusKnot|Plane|Capsule|Icosahedron|Octahedron|Dodecahedron|Tetrahedron|Polyhedron|Tube)(Buffer)?Geometry\b/;
  for (const f of ['tour3d.js', 'tourkit.js', 'tourcity.js']) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const hit = code.match(BANNED);
    assert.ok(!hit, `${f} builds a stock primitive shape (${hit && hit[0]})`);
    for (const m of code.matchAll(/from\s+'([^']+)'/g)) assert.ok(/^\.\/[\w./-]+\.js$/.test(m[1]), `${f} imports ${m[1]} from outside the site`);
    assert.ok(!/https?:\/\//.test(code), `${f} loads nothing from outside the site`);
  }
  // the check itself: a banned shape is caught, the names in the PRIMITIVES list are not
  assert.ok(BANNED.test('new THREE.CylinderGeometry(1, 1, 2)') && BANNED.test('new THREE.CircleGeometry(4)') && !BANNED.test("['BoxGeometry', 'CylinderGeometry']") && !BANNED.test('new THREE.ExtrudeGeometry(s)'), 'the primitive check catches stock shapes only');
  // Job #497 (owner, 2026-12-19): he approved the SECOND city (#491, commit 49bff67, built in
  // tourkit.js / tourcity.js) and rejected the third (#492's Poly Haven kit loaded as a .glb). The
  // approved one stays until he says otherwise: merging #492 or its kit loader back fails here.
  assert.ok(fs.existsSync(path.join(ROOT, 'tourkit.js')) && src.includes("from './tourkit.js'"), 'the approved city (#491) is built from tourkit.js');
  assert.ok(!/KIT_FILE|GLTFLoader|\.glb\b/.test(src.replace(/\/\/[^\n]*/g, '')), 'the rejected third city (#492, .glb kit) is not back in tour3d.js');
  assert.ok(!fs.existsSync(path.join(ROOT, 'vendor', 'GLTFLoader.js')), 'the rejected third city\'s GLTF loader is not back');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(app.includes('data-tour') && app.includes('tour3d.js') && app.includes("classList.add('flat')"), 'app.js opens the 3D tour and falls back to the list');
  assert.ok(!/(^|[^.\w])import\s*\(/.test(app.replace("'return import(u)'", '')), 'app.js has no bare import() an old browser would choke on (forms must keep working)');
}
const sent = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === '../syncStore') return { upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../google') return { gmailSend: async (m) => { sent.push({ mail: m }); } };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, SAFE, sendConfirmation, confirmationFor } = require('../routes/empireSite');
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
    // A form with an email gets the fixed confirmation; the visitor's own words never go in it.
    r = await post({ kind: 'contact', topic: 'Apply Here — Opportunity', name: 'Buy cheap pills at spam.example', email: 'Visitor@Example.com', message: 'click http://spam.example' });
    assert.strictEqual(r.status, 200);
    await new Promise((ok) => setTimeout(ok, 50));
    let mails = sent.filter((x) => x.mail);
    assert.strictEqual(mails.length, 1, 'one confirmation email');
    assert.strictEqual(mails[0].mail.to, 'visitor@example.com');
    assert.ok(!/spam|pills|Opportunity/i.test(mails[0].mail.subject + mails[0].mail.body), 'nothing the visitor typed is in the email');
    assert.ok(!sent.some((x) => x.mail && x.mail.to === 'b@x.co'), 'phone-only and bot forms get no email');
    r = await post({ kind: 'newsletter', email: 'visitor@example.com' });
    await new Promise((ok) => setTimeout(ok, 50));
    assert.strictEqual(sent.filter((x) => x.mail).length, 1, 'one confirmation per address a day');
    assert.match(confirmationFor({ kind: 'newsletter' }).body, /subscribed/);
    // A failed send is logged for the sentinel and the address can try again.
    const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'fail@x.co' }, { gmailSend: async () => { throw new Error('google not linked'); } }), 'failed');
    console.error = ce;
    assert.ok(errs.some((e) => /empire site failed: confirmation email: google not linked/.test(e)));
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'fail@x.co' }, { gmailSend: async () => {} }), 'sent', 'retry after a failure works');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'a@b.co, victim@x.co' }), 'skipped', 'never two recipients');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: '' }), 'skipped');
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
