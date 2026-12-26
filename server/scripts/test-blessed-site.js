// node server/scripts/test-blessed-site.js — Blessed Visionary's website (server/site-blessed,
// routes/blessedSite.js): the page loads at /blessed/ and at the root of blessedvisionary.com, other
// hosts are untouched, only page files are served, every local link and anchor lands, and the form
// takes good input, refuses bad, drops bots and is rate limited. And the temporary lockdown
// (`blessed_forms_open`, 2026-12-26): closed unless the setting is exactly true, nothing read, saved, sent or emailed, no
// form on the page, the shop untouched; true brings it all back.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', 'site-blessed');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  if (/^(https?:|mailto:)/.test(href)) continue;
  if (href.startsWith('#')) { assert.ok(href === '#top' ? html.includes('id="top"') : html.includes(`id="${href.slice(1)}"`), `anchor ${href} has a section`); continue; }
  assert.ok(fs.existsSync(path.join(ROOT, href)), `index.html uses ${href}, which isn't in site-blessed`);
}
assert.ok(!/empire os|\bai\b|artificial intelligence/i.test(html), 'the brand site never mentions Empire OS or AI (his rule)');
assert.ok(/KJV/.test(html), 'the hero verse is labelled KJV');
assert.ok(!/Every verse is quoted from the King James/.test(html), 'no claim that every verse is KJV: the case carries his chosen wording of Mark 11:24');
// The current stuff (2026-12-19, job #493): the first drop, his real contact and Instagram, S.C.R.I.B.E.'s copy.
assert.match(html, /id="first-drop"[\s\S]*Mark 11:24 Mountain Case[\s\S]*\$29\.99[\s\S]*Tough magnetic silicone/);
assert.match(html, /Faith you can hold in your hand\./);
assert.match(html, /Wear the vision before the world sees it\./);
assert.ok(/href="https:\/\/www\.instagram\.com\/tarellb01"/.test(html), 'Instagram link');
assert.ok(/mailto:tarellburrus@gmail\.com/.test(html), 'his business email');
assert.ok(!/tarotbursts/i.test(html), 'never the misheard email');
assert.ok(!/etsy\.com\/listing\/4628223731/.test(html), 'no link to the Etsy draft (a draft is a dead page to the public)');
assert.ok(!/zodiac/i.test(html), 'one God-focused brand, no zodiac');
assert.ok(!/\$\d+\.00\b/.test(html), 'no round-number pricing');
const svg = fs.readFileSync(path.join(ROOT, 'case-mark-11-24.svg'), 'utf8');
assert.match(svg, /MARK 11:24/); assert.ok(!/<script|on\w+=/i.test(svg), 'the case picture has no script');

const sent = [];
const siteSettings = {};
const mails = [];
let failMail = false;
let setting; // app_settings.blessed_forms_open as stored: undefined = no such row, a function = what the database does instead
let reads = 0, ahead = 0; // reads of the setting; how far the clock has been moved on
const now = Date.now; Date.now = () => now() + ahead;
const later = (ms) => { ahead += ms; };
const logs = [];
for (const k of ['log', 'warn', 'error']) { const o = console[k]; console[k] = (...a) => { logs.push(a.join(' ')); if (!/^blessed (site|shop)[: ]/.test(a[0])) o(...a); }; }
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  const from = path.basename((parent && parent.filename) || '');
  if (req === './db' && from === 'syncStore.js') return { query: async (sql, args) => {
    assert.deepStrictEqual([/^\s*SELECT/.test(sql), ...args], [true, 'app_settings', 'blessed_forms_open'], 'the only thing read is the setting');
    reads++;
    if (typeof setting === 'function') return setting();
    return { rows: setting === undefined ? [] : [{ data: { key: 'blessed_forms_open', value: setting } }] };
  } };
  // The real getSetting, so "no such setting" is what a fresh server really answers.
  if (req === '../syncStore' && from === 'blessedSite.js') return { getSetting: load.call(this, req, parent, ...rest).getSetting, upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../loud') return { tellAra: (k, t) => { sent.push({ t }); } };
  if (req === './syncStore') return { getSetting: async (k, d) => (k in siteSettings ? siteSettings[k] : d), setSetting: async () => {} };
  if (req === './printify') return { api: async () => { throw new Error('no Printify in this test'); } };
  if (req === './google') return { readDriveNote: async () => null };
  if (req === '../google') return { gmailSend: async (m) => { mails.push(m); if (failMail) throw new Error('gmail down'); } };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, byHost, sendConfirmation, confirmationFor, closeForms, _forgetGate } = require('../routes/blessedSite');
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
  const set = (v) => { setting = v; _forgetGate(); };
  const CLOSED = 'Submissions are temporarily closed.';
  const quiet = (why) => assert.deepStrictEqual([sent.length, mails.length], [0, 0], `${why}: nothing saved, nobody told, no email`);
  const refused = async (r, why) => { assert.strictEqual(r.status, 503, why); assert.strictEqual(r.headers.get('cache-control'), 'no-store'); assert.deepStrictEqual(await r.json(), { ok: false, message: CLOSED, error: CLOSED }, why); quiet(why); };
  const rawGet = (u, headers = {}) => new Promise((ok, no) => require('http').get({ port, path: u, headers }, (r) => { let t = ''; r.on('data', (d) => { t += d; }).on('end', () => ok({ status: r.statusCode, t })); }).on('error', no));
  const good = { kind: 'contact', topic: 'Contact — Blessed Visionary', name: 'Jay', email: 'jay@x.co', message: 'Wholesale?' };
  // The words the sentinel would tell him about (its own pattern).
  const alarms = () => logs.filter((l) => /^([\w .'\-/]{3,60}?)\s+(?:cron\s+)?failed\b[:\s-]*(.*)/i.test(l) && /blessed site/.test(l));
  try {
    // CLOSED. No setting at all, as on the day this ships; at /blessed and on the domain.
    set(undefined);
    for (const host of [undefined, 'blessedvisionary.com', 'www.blessedvisionary.com']) {
      await refused(await post({ kind: 'newsletter', email: 'fan@x.co' }, host), 'the first-drop sign-up');
      await refused(await post(good, host), 'the contact form');
    }
    await refused(await post({ kind: 'contact', name: 'Probe; sleep 5; #', topic: '$(touch /tmp/prb)', email: 'a@x.co' }), 'a probe');
    await refused(await post({ website: 'spam' }), 'a bot in the hidden field');
    // Turned away before the body is looked at: broken JSON and an oversized body are answered the same, not 400 / 413.
    const raw = (body, type, p = '/blessed/api/form', method = 'POST') => fetch(`${base}${p}`, { method, headers: { 'Content-Type': type }, body });
    await refused(await raw('{not json', 'application/json'), 'broken JSON');
    await refused(await raw('x'.repeat(300e3), 'application/json'), 'an oversized body');
    await refused(await raw('email=a@x.co', 'application/x-www-form-urlencoded'), 'a plain browser form');
    for (const [p, m] of [['/api/form/', 'POST'], ['/API/FORM', 'POST'], ['/api/form', 'PUT'], ['/api/form', 'PATCH'], ['/api/f%6frm', 'POST'], ['/x.txt', 'PUT'], ['/', 'POST'], ['/index.html', 'DELETE'], ['/api/checkout/../form', 'POST'], ['/api/checkout/x', 'POST'], ['/api/products', 'POST'], ['/api/checkout', 'PUT']]) await refused(await raw('{}', 'application/json', `/blessed${p}`, m), `${m} ${p}`);
    assert.strictEqual((await fetch(`${base}/blessed/api/form?kind=newsletter&email=a@x.co`)).status, 404, 'a GET sends nothing either'); quiet('a GET');
    assert.ok(!logs.some((l) => /sleep|touch|Jay|x\.co/.test(l)), 'what was sent is never logged');
    const lines = () => logs.filter((l) => /submissions? rejected/.test(l));
    assert.deepStrictEqual(lines(), ['blessed site: submission rejected (forms closed)']);
    for (let i = 0; i < 60; i++) await post(good);
    assert.strictEqual(lines().length, 1, 'a flood does not fill the log');
    later(10 * 60e3); await post(good); await post(good);
    assert.strictEqual(lines().length, 2); assert.match(lines()[1], /^blessed site: \d\d submissions rejected \(forms closed\)$/, 'ten minutes on, one line says how many');
    // The shop's own two go on exactly as before: never this gate's answer, whatever way the address is written.
    for (const p of ['/blessed/api/checkout', '/blessed/api/checkout/', '/blessed/API/Checkout']) {
      const c = await raw('{"product":"doves-fly","variant":1}', 'application/json', p);
      assert.strictEqual(c.status, 503); assert.strictEqual((await c.json()).error, "checkout isn't open yet", `${p}: the shop's own answer`);
    }
    const hook = await fetch(`${base}/blessed/api/stripe-webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=00' }, body: '{"type":"checkout.session.completed"}' });
    assert.strictEqual(hook.status, 400, 'Stripe still reaches the shop (which refuses a bad signature itself)');
    assert.strictEqual((await fetch(`${base}/blessed/api/products`)).status, 502, 'the shop list is still the shop\'s own answer');
    // Only exactly true opens it; a database that errors or hangs keeps it closed.
    assert.strictEqual(alarms().length, 0, 'a submission never makes a line the sentinel would tell him about');
    for (const v of ['false', '', '0', '1', 'yes', 'on', 'open', 'truee', 'TRUE ', 'not true', ['true'], null, false, {}, () => { throw new Error('db down'); }, () => new Promise(() => {})]) { set(v); await refused(await post(good), `setting ${typeof v === 'function' ? v : JSON.stringify(v)}`); }
    set(() => { throw new Error('db down'); }); for (let i = 0; i < 4; i++) { later(11e3); await refused(await post(good), 'just started, database down'); }
    assert.strictEqual(alarms().length, 0, 'whatever the database does, someone submitting while closed never sets off an alarm');
    // The page, by every address it answers to: the closed lines, nothing to fill in or send, everything else as it was.
    set(undefined);
    const count = (h, re) => (h.match(re) || []).length;
    const closedPage = (t, u) => {
      assert.ok(!/<form|<input|<textarea|type="submit"/i.test(t), `${u} still has something to submit`);
      assert.strictEqual(t, html.replace(/<form class="signup"[\s\S]*?<\/form>/, '<p class="closed">Sign-ups are temporarily closed.</p>').replace(/<form class="contact-form"[\s\S]*?<\/form>/, '<p class="closed">This contact form is temporarily closed.</p>'), `${u}: only the two forms changed`);
      assert.ok(t.includes('id="shop"') && t.includes('class="grid shop-grid"') && t.includes('mailto:') && t.includes('site.js'));
      assert.strictEqual(count(t, /<div/g), count(t, /<\/div>/g));
    };
    for (const [u, h] of [['/blessed/'], ['/blessed/index.html'], ['/blessed/index'], ['/blessed/?a=1'], ['/blessed/?order=thanks'], ['/blessed/index.html?x#y'], ['/', 'blessedvisionary.com'], ['/index', 'www.blessedvisionary.com'], ['/?fbclid=a', 'blessedvisionary.com']]) {
      const p = await (h ? asHost(u, h) : fetch(`${base}${u}`));
      assert.strictEqual(p.status, 200, u); assert.match(p.headers.get('content-type'), /text\/html/); assert.strictEqual(p.headers.get('cache-control'), 'no-cache', u);
      closedPage(await p.text(), u);
    }
    assert.strictEqual((await fetch(`${base}/blessed/`, { method: 'HEAD' })).status, 200);
    // Roundabout addresses, sent raw (fetch would tidy them up first): a page only ever without its forms.
    const around = ['/#?', '/#/index?', '/#a?b', '/index.html#?', '/x%2f..%2findex.html', '/x/..%2findex.html', '/x/%2e%2e/index.html', '/api/../index.html', '/x/../', '/x/..', '//index', '//', '/./index.html', '/%2e/index', '/x/../../index', '/index.html%00', '/index.html/', '/INDEX.HTML', '/Index', '/%69ndex.html', '\\?#', '\\?a#', '\\#?', '\\#', '/\\?#', '/\\index?#', '\\index?#', '/x\\..\\index.html#', '#', '?#', '?a#/', '/%', '/%zz', '/%c0%ae', '/README.md', '/shirts.json'];
    for (const [pre, headers] of [['/blessed', {}], ['', { 'X-Forwarded-Host': 'blessedvisionary.com' }], ['/BLESSED', {}], ['/%62lessed', {}]]) for (const u of around) {
      if (!pre && !u.startsWith('/')) continue;
      const g = await rawGet(`${pre}${u}`, headers);
      assert.ok(!/<form|<input/i.test(g.t), `${pre}${u} still shows a form`); assert.ok(g.status < 500, `${pre}${u}: ${g.status}`);
      if (g.status === 200 && /<html/.test(g.t)) closedPage(g.t, `${pre}${u}`);
    }
    for (const u of ['styles.css', 'site.js', 'logo.svg', 'case-mark-11-24.svg']) assert.strictEqual(await (await fetch(`${base}/blessed/${u}`)).text(), fs.readFileSync(path.join(ROOT, u), 'utf8'), `${u} is untouched`);
    assert.strictEqual(closeForms('<p>Fill in the form to <b>sign up</b></p>'), '<p>Fill in the form to <b>sign up</b></p>', 'words about forms are left alone');
    assert.ok(!/<input/.test(closeForms('<FORM action="x"><input name="a"></FORM>')), 'a form added later is closed too');
    quiet('everything above');

    // The gate over time, with nothing wiped in between (set() forgets the last answer; `setting =` does not).
    const status = async () => (await fetch(`${base}/blessed/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"website":"x"}' })).status;
    set(() => new Promise((ok) => setTimeout(ok, 300, { rows: [{ data: { value: 'true' } }] }))); reads = 0; // slow, so they really overlap
    assert.deepStrictEqual([...new Set(await Promise.all(Array.from({ length: 40 }, status)))], [200]); assert.strictEqual(reads, 1, '40 at once are one read of the setting');
    setting = 'false'; later(5e3); assert.strictEqual(await status(), 200, 'one read is good for 10 seconds');
    later(6e3); assert.strictEqual(await status(), 503, 'then he sees it closed');
    let a = alarms().length;
    setting = () => { throw new Error('db down'); }; for (let i = 0; i < 3; i++) { later(11e3); assert.strictEqual(await status(), 503); }
    assert.strictEqual(alarms().length, a, 'closed by him and the database fails: still closed, and still silent');
    setting = 'true'; later(11e3); assert.strictEqual(await status(), 200, 'and open again');
    for (let i = 1; i <= 2; i++) { setting = () => { throw new Error('db down'); }; later(11e3); assert.strictEqual(await status(), 503, 'open, then the database is down: shut, never the old answer'); assert.strictEqual(alarms().length, a + i, 'each failed read is one the sentinel hears (it tells him at two)'); }
    assert.ok(alarms().every((l) => /could not be read, so the forms stay closed: db down/.test(l)));
    setting = () => new Promise(() => {}); later(11e3); assert.strictEqual(await status(), 503); assert.match(alarms().pop(), /took too long/, 'a database that hangs is reported the same');
    setting = 'true'; later(11e3); assert.strictEqual(await status(), 200, 'the database is back, and so are the forms');
    // A slow database: shut while it thinks, but its late answer counts, so slow is never the same as closed for good.
    const slow = (v, ms) => () => new Promise((ok) => setTimeout(ok, ms, { rows: [{ data: { value: v } }] }));
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    set(slow('true', 2300)); assert.strictEqual(await status(), 503, 'no answer in 2 seconds: closed'); await wait(500); assert.strictEqual(await status(), 200, 'the late answer opened it');
    set('false'); set(slow('true', 2600)); assert.strictEqual(await status(), 503); setting = 'false'; later(11e3); assert.strictEqual(await status(), 503); await wait(900);
    a = alarms().length; setting = () => { throw new Error('db down'); }; assert.strictEqual(await status(), 503, 'an old late "open" never undoes a newer "closed"'); later(11e3); await status(); assert.strictEqual(alarms().length, a, 'nor does it bring the alarm back');
    set(slow('true', 2300)); assert.strictEqual(await status(), 503); later(11e3); setting = 'false'; await wait(500); assert.strictEqual(await status(), 503, 'and one that is out of date is asked for again');
    // Begun while open, finished after he closed it: refused. And a server clock that steps back never keeps an old "open".
    set('true');
    const held = await new Promise((ok, no) => {
      const body = JSON.stringify({ kind: 'newsletter', email: 'held@x.co' });
      const q = require('http').request({ port, path: '/blessed/api/form', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (x) => { x.resume(); ok(x.statusCode); }).on('error', no);
      q.write(body.slice(0, 5)); setTimeout(() => { setting = 'false'; later(11e3); q.end(body.slice(5)); }, 150);
    });
    assert.strictEqual(held, 503, 'a half-sent form finished after closing');
    set('true'); assert.strictEqual(await status(), 200); setting = 'false'; later(-3600e3); assert.strictEqual(await status(), 503, 'the clock went back an hour'); later(3600e3);
    set('true'); assert.strictEqual(await status(), 200);
    quiet('the hidden field');

    // OPEN: that one setting brings back everything, exactly as it was. The rest of this file is the site's own behaviour.
    set(true); assert.ok((await (await fetch(`${base}/blessed/`)).text()).includes('<form'), 'a real true counts');
    set('true');
    for (const u of ['', 'index.html', 'index']) assert.strictEqual(await (await fetch(`${base}/blessed/${u}`)).text(), html, 'the page is back as it was');
    let r = await fetch(`${base}/blessed/`); assert.strictEqual(r.status, 200); assert.match(await r.text(), /Wear the <em>vision/);
    r = await fetch(`${base}/blessed`, { redirect: 'manual' }); assert.strictEqual(r.status, 301); assert.strictEqual(r.headers.get('location'), '/blessed/');
    r = await fetch(`${base}/blessed/styles.css`); assert.strictEqual(r.status, 200);
    r = await fetch(`${base}/blessed/case-mark-11-24.svg`); assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /svg/);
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
    // The shop shows by default (job #494): Printify unreadable = a plain 502 with no items (the page stands
    // without the shop, no server error text); switched off = nothing listed; checkout closed; the webhook
    // needs Stripe's signature.
    r = await fetch(`${base}/blessed/api/products`); assert.strictEqual(r.status, 502);
    let j = await r.json(); assert.deepStrictEqual(j.items, []); assert.strictEqual(j.checkout, false);
    assert.ok(!/Printify in this test/.test(JSON.stringify(j)), 'the server\'s error never reaches the page');
    siteSettings.blessed_shop = 'off';
    r = await fetch(`${base}/blessed/api/products`); assert.strictEqual(r.status, 200);
    j = await r.json(); assert.deepStrictEqual(j.items, []); assert.strictEqual(j.checkout, false);
    r = await fetch(`${base}/blessed/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"product":"doves-fly","variant":1}' });
    assert.strictEqual(r.status, 503, 'checkout closed');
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
    // INJECTION: what a visitor types is only ever data. With the forms open, probes in every field start no program, write no
    // file, load no code; they are saved and told word for word, and never reach the email.
    const cp = require('child_process'), did = [];
    const spy = (o, names) => { for (const k of names) { const was = o[k]; o[k] = function (...x) { did.push(`${k} ${String(x[0]).slice(0, 80)}`); return was.apply(this, x); }; } };
    spy(cp, ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']);
    spy(fs, ['writeFile', 'writeFileSync', 'appendFile', 'appendFileSync', 'createWriteStream', 'open', 'openSync', 'mkdir', 'mkdirSync', 'rename', 'renameSync', 'symlink', 'unlink', 'rm', 'rmSync']);
    spy(fs.promises, ['writeFile', 'appendFile', 'open', 'mkdir', 'rename']);
    later(11 * 60e3); set('true'); sent.length = 0; mails.length = 0;
    const evilText = ['; touch /tmp/prb531 #', '$(touch /tmp/prb531)', '`touch /tmp/prb531`', '../../../tmp/prb531', "'); require('fs').writeFileSync('/tmp/prb531','x');//", '${process.exit(1)}'];
    for (const t of evilText.slice(0, 6)) assert.strictEqual((await post({ kind: 'contact', topic: t, name: t, phone: t, message: t, page: t, site: t, email: 'probe@x.co' })).status, 200);
    later(11 * 60e3); set('true');
    assert.strictEqual((await post({ kind: '../../x', name: { a: 1 }, phone: ['$(id)'], email: '' })).status, 200, 'not text: made into text');
    assert.strictEqual((await post({ kind: 'newsletter', email: 'a@x.co\r\nBcc: all@x.co' })).status, 400, 'no second address or header');
    await new Promise((ok) => setTimeout(ok, 50));
    const saved = sent.filter((x) => x.t === 'site_leads');
    assert.deepStrictEqual(saved.slice(0, 6).map((x) => x.d.name), evilText, 'kept word for word as text');
    assert.ok(saved.every((x) => x.d.site === 'blessed' && x.d.page === 'blessedvisionary' && ['contact', 'newsletter'].includes(x.d.kind)), 'the visitor can\'t set where it is filed');
    assert.ok(!mails.some((m) => /prb531|process/.test(JSON.stringify(m))), 'none of it is in an email');
    assert.deepStrictEqual(did, [], 'no program started, no file made'); assert.ok(!fs.existsSync('/tmp/prb531'));
    // And closed again the moment it isn't true any more.
    set('false'); sent.length = 0; mails.length = 0; await refused(await post(good), 'closed again');
    process.stdout.write('blessed site: all checks passed\n'); // console.log is being listened to above
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});
