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
for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const href = raw.replace(/\?v=\d+$/, '');
  if (/^(https?:|mailto:)/.test(href)) continue;
  if (href.startsWith('#')) { assert.ok(href === '#top' ? html.includes('id="top"') : html.includes(`id="${href.slice(1)}"`), `anchor ${href} has a section`); continue; }
  assert.ok(fs.existsSync(path.join(ROOT, href)), `index.html uses ${href}, which isn't in site-blessed`);
}
assert.ok(!/empire os|\bai\b|artificial intelligence/i.test(html), 'the brand site never mentions Empire OS or AI (his rule)');
assert.ok(/KJV/.test(html), 'the hero verse is labelled KJV');
assert.ok(!/Every verse is quoted from the King James/.test(html), 'no claim that every verse is KJV: the case carries his chosen wording of Mark 11:24');
// His real contact and Instagram, S.C.R.I.B.E.'s copy. No product, price or picture is typed into the page (job #520).
assert.match(html, /Wear the vision before the world sees it\./);
// Job #528 (owner, 2026-12-22), on every page and in every file of the site, so a page added later is held to it too: no email address
// of his, one Instagram (blessedvisionary1), the year 2024 typed in and never worked out from today's date.
const EMAIL = /[A-Za-z0-9._%+-]+(?:@|&#64;|%40)(?!example\.)(?![A-Za-z0-9.-]*\.(?:png|jpe?g|webp|svg|js|css)\b)[A-Za-z][A-Za-z0-9-]*\.[A-Za-z]{2,}/, pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
for (const f of ['checkout.html', 'index.html', 'product.html']) assert.ok(pages.includes(f), f);
for (const t of ['a@b.co', 'mailto:some.one@gmail.com', 'x&#64;gmail.com']) assert.ok(EMAIL.test(t), t);
for (const t of ['Instagram · @blessedvisionary1', 'type="email" name="email"', 'logo@2x.png', 'lib@3.min.js', 'photo@large.webp', 'you@example.com']) assert.ok(!EMAIL.test(t), `${t} is not his address`);
for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|css|json|md|svg|txt|xml)$/.test(x))) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  assert.ok(!EMAIL.test(t) && !/(?:href="|href=')mailto:/i.test(t), `${f}: no email address`);
  assert.ok(!/tarellb01|tarellburrus/i.test(t), `${f}: nothing of the old email or Instagram`);
  assert.ok(!/getFullYear|id="yr"/.test(t), `${f}: no year worked out from the clock`);
}
for (const f of pages) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8'), foot = (t.match(/<footer[\s\S]*?<\/footer>/) || [''])[0], shown = t.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ');
  const ig = [...t.matchAll(/https?:\/\/[^"']*instagram\.com[^"']*/g)].map((m) => m[0]);
  assert.ok(ig.length >= 1 && ig.every((u) => u === 'https://www.instagram.com/blessedvisionary1/'), `${f}: the new Instagram everywhere: ${ig}`);
  assert.match(foot, /instagram\.com\/blessedvisionary1\//, `${f}: Instagram in the footer`);
  assert.match(foot, /<p class="small">© 2024 Blessed Visionary\. All rights reserved\.<\/p>/, `${f}: © 2024`);
  // Only a copyright or "since / est." year is the site's year: "2000 push-ups" in a story is fine.
  assert.deepStrictEqual([...new Set([...shown.matchAll(/(?:©|&copy;|copyright|\best\.?|\bsince)\s*((?:19|20)\d\d)/gi)].map((m) => m[1]))], ['2024'], `${f}: no other year for the site`);
  assert.ok(!/<(a|p|li)\b[^>]*>\s*<\/\1>/.test(foot), `${f}: nothing empty left in the footer`);
}
assert.match(html, />Instagram · @blessedvisionary1<\/a>/);
assert.match(html, /<form class="contact-form" data-kind="contact">/, 'the contact form is still how people write');
assert.ok(!/etsy\.com\/listing\/4628223731/.test(html), 'no link to the Etsy draft (a draft is a dead page to the public)');
assert.ok(!/zodiac/i.test(html), 'one God-focused brand, no zodiac');
assert.ok(!/\$\d+\.00\b/.test(html), 'no round-number pricing');
// His real logo (2026-12-20, the B + dove photo): header, footer, Our Story and the tab / home-screen icon; the old star placeholder is gone.
assert.ok(!/logo\.svg|data-placeholder="logo"/.test(html), 'no placeholder logo left on the page');
assert.match(html, /<header[\s\S]*?<img class="logo" src="logo\.jpg"[\s\S]*?<\/header>/, 'header shows his logo');
assert.match(html, /<link rel="icon" href="favicon\.ico"/); assert.match(html, /<link rel="icon" href="favicon-32\.png"/); assert.match(html, /<link rel="apple-touch-icon" href="apple-touch-icon\.png"/);
// The item page and checkout: every file and every link back to the front page is real; one form's fields; no card field of our own.
for (const f of ['product.html', 'checkout.html']) {
  const pg = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, raw] of pg.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(raw)) continue;
    const [file, hash] = raw.replace(/\?v=\d+/, '').split('#');
    if (hash) { assert.ok(file === './' && html.includes(`id="${hash}"`), `${f}: ${raw} lands`); continue; }
    assert.ok(file === './' || fs.existsSync(path.join(ROOT, file)), `${f} uses ${raw}`);
  }
  assert.ok(!/empire os|zodiac|\$\d/i.test(pg.replace(/<!--[\s\S]*?-->/g, '')), `${f}: nothing typed in`);
}
const co = fs.readFileSync(path.join(ROOT, 'checkout.html'), 'utf8');
assert.deepStrictEqual([...co.matchAll(/<(?:input|select)[^>]* name="([^"]+)"/g)].map((m) => m[1]), ['name', 'email', 'phone', 'address1', 'address2', 'city', 'state', 'zip'], 'who and where, and never a card number');
assert.ok(!/cc-number|card number|cvc/i.test(co));
for (const f of ['logo.jpg', 'logo-square.jpg', 'favicon.ico', 'favicon-32.png', 'favicon-192.png', 'apple-touch-icon.png']) {
  const b = fs.readFileSync(path.join(ROOT, f));
  assert.ok(b.length > 500 && b.length < 120000, `${f} is a real, small image (${b.length} bytes)`);
}

const sent = [];
const siteSettings = {};
const mails = [];
let failMail = false;
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === '../syncStore') return { upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === './syncStore') return { getSetting: async (k, d) => (k in siteSettings ? siteSettings[k] : d), setSetting: async () => {} };
  if (req === './printify') return { api: async () => { throw new Error('no Printify in this test'); } };
  if (req === './google') return { readDriveNote: async () => null };
  if (req === '../google') return { gmailSend: async (m) => { mails.push(m); if (failMail) throw new Error('gmail down'); } };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, byHost, sendConfirmation, confirmationFor } = require('../routes/blessedSite');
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
    r = await fetch(`${base}/blessed/photo-hero.jpg`); assert.strictEqual(r.status, 404, 'an empty photo slot is a plain 404, never the page');
    for (const f of ['logo.jpg', 'logo-square.jpg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png']) { r = await fetch(`${base}/blessed/${f}`); assert.strictEqual(r.status, 200, f); assert.match(r.headers.get('content-type'), /image/, f); }
    r = await asHost('/favicon.ico', 'blessedvisionary.com'); assert.strictEqual(r.status, 200, 'the tab icon is at the brand domain root too'); assert.match(r.headers.get('content-type'), /icon/);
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
    assert.match(sent[3].t, /Blessed Visionary list: fan@x\.co/);
    assert.strictEqual((await post({ kind: 'contact', name: 'No way to reach' })).status, 400);
    assert.strictEqual((await post({ kind: 'newsletter', email: 'bad' })).status, 400);
    const n = sent.length;
    assert.strictEqual((await post({ kind: 'contact', name: 'bot', email: 'b@x.co', website: 'spam' })).status, 200);
    assert.strictEqual(sent.length, n, 'the hidden field drops bots quietly');
    for (let i = 0; i < 6; i++) await post({ kind: 'newsletter', email: `a${i}@x.co` });
    assert.strictEqual((await post({ kind: 'newsletter', email: 'z@x.co' })).status, 429, 'rate limited');
    // The shop shows by default (job #494): Printify unreadable = a plain 502 with no items (the page stands
    // without the shop, no server error text); switched off = nothing listed; checkout closed; the webhook
    // needs Stripe's signature.
    r = await fetch(`${base}/blessed/api/products`); assert.strictEqual(r.status, 502);
    let j = await r.json(); assert.deepStrictEqual(j.items, []); assert.strictEqual(j.checkout, false);
    assert.ok(!/Printify in this test/.test(JSON.stringify(j)), 'the server\'s error never reaches the page');
    siteSettings.blessed_shop = 'off';
    r = await fetch(`${base}/blessed/api/products`); assert.strictEqual(r.status, 200);
    j = await r.json(); assert.deepStrictEqual(j.items, []); assert.strictEqual(j.checkout, false);
    r = await fetch(`${base}/blessed/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"items":[{"from":"a","variant":1,"qty":1}]}' });
    assert.strictEqual(r.status, 503, 'checkout closed'); j = await r.json(); assert.ok(j.soon && /opening soon/i.test(j.error) && !j.url, 'said plainly, no payment page');
    // An item's own page and checkout open at /blessed/ and on the brand domain, even while Printify can't be read.
    delete siteSettings.blessed_shop;
    for (const p of ['product?item=doves-fly', 'product', 'checkout', 'shop.js', 'product.js', 'checkout.js']) {
      r = await fetch(`${base}/blessed/${p}`); assert.strictEqual(r.status, 200, p);
      r = await asHost(`/${p}`, 'blessedvisionary.com'); assert.strictEqual(r.status, 200, `${p} on the domain`);
    }
    // A shared link to one color carries that color's photo, not the first one's (job #523).
    const shopMod = require('../blessedShop'), realList = shopMod.publicProducts;
    shopMod.publicProducts = async () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'blessed-products.json'), 'utf8')).items;
    const og = async (q) => ((await (await fetch(`${base}/blessed/product?item=${q}`)).text()).match(/og:image" content="([^"]*)/) || [])[1];
    assert.match(await og('mark-11-24&color=White'), /12100/); assert.match(await og('mark-11-24&color=Black'), /12124/); assert.match(await og('basic-tee&color=Black&back=Green'), /6b246f67df0a4e984902be41/); assert.match(await og('mark-11-24&color=%3Cb%3E&color=x'), /mockup/);
    shopMod.publicProducts = realList;
    r = await fetch(`${base}/blessed/api/order?id=nope`); assert.strictEqual(r.status, 404); r = await fetch(`${base}/blessed/api/order`); assert.strictEqual(r.status, 404);
    r = await fetch(`${base}/blessed/api/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.strictEqual(r.status, 400); assert.ok((await r.json()).fields.includes('zip'), 'what is missing is named');
    r = await fetch(`${base}/blessed/api/stripe-webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=00' }, body: '{"type":"checkout.session.completed"}' });
    assert.strictEqual(r.status, 400, 'an unsigned webhook is refused');
    r = await fetch(`${base}/blessed/shirts.json`); assert.strictEqual(r.status, 404, 'the catalog file isn\'t served');
    // Confirmation emails: fixed text, never the visitor's words, once per address a day.
    await new Promise((ok) => setTimeout(ok, 50));
    assert.ok(mails.some((m) => m.to === 'jay@x.co' && /We got your message/.test(m.subject)), 'contact form confirmation sent');
    assert.ok(mails.some((m) => m.to === 'fan@x.co' && /on the Blessed Visionary list/.test(m.subject)), 'newsletter confirmation sent');
    assert.ok(!mails.some((m) => /Wholesale/.test(m.body)), 'the visitor\'s message never goes in the email');
    assert.ok(!mails.some((m) => m.to === 'b@x.co'), 'a bot gets no email');
    const evil = confirmationFor({ kind: 'contact', name: '<a href=x>click</a>', message: 'buy pills' });
    assert.ok(!/click|pills/.test(evil.body + evil.subject));
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'jay@x.co' }), 'already');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'not an email' }), 'skipped');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'x@y.co, z@w.co' }), 'skipped', 'one address only');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', phone: '555' }), 'skipped');
    failMail = true;
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'retry@x.co' }), 'failed');
    failMail = false;
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'retry@x.co' }), 'sent', 'a failed send can be tried again');
    console.log('blessed site: all checks passed');
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});
