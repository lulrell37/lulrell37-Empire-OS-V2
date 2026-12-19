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
// Job #489 (owner, 2026-12-19): contact email, no phone, socials, nav, church QR, tour map, Empire OS.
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
  const church = fs.readFileSync(path.join(ROOT, 'church.html'), 'utf8');
  assert.ok(!/bible study[^<]*<br>\s*coming soon/i.test(church), 'the Bible study is no longer "coming soon"');
  assert.strictEqual((church.match(/https:\/\/t\.me\/placeholder-empire-bible-study/g) || []).length, 1, 'the placeholder link is in one place (one edit swaps it)');
  assert.ok(/<!-- BIBLE STUDY TELEGRAM LINK: PLACEHOLDER/.test(church), 'the placeholder is labelled');
  assert.ok(church.includes('data-qr-for="bible-study-link"') && church.includes('id="bible-study-link"') && church.includes('src="qrcode.js"'), 'the QR is drawn from the link');
  const qrcode = require(path.join(ROOT, 'qrcode.js'));
  const qr = qrcode(0, 'M'); qr.addData('https://t.me/placeholder-empire-bible-study'); qr.make();
  assert.ok(qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }).startsWith('<svg'), 'the QR library draws an SVG');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(app.includes('data-qr-for') && app.includes('data-tour'), 'app.js wires the QR and the tour');
}
{
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(/<button[^>]*data-tour[^>]*>Tour the Empire<\/button>/.test(home), 'home has the Tour the Empire button');
  const tour = home.match(/<dialog id="tourdlg"[\s\S]*?<\/dialog>/);
  assert.ok(tour, 'the tour map is on the home page');
  for (const p of ['charity.html', 'church.html', 'invest.html', 'empire-merch.html']) assert.ok(tour[0].includes(`href="${p}"`), `the map has a building for ${p}`);
  const links = [...tour[0].matchAll(/<a href="([^"]+)" class="bld"><title>([^<]+)<\/title>/g)];
  assert.ok(links.length >= 8, 'every building is labelled and clickable');
  const eos = home.match(/<section class="eos"[\s\S]*?<\/section>/);
  assert.ok(eos && /Empire OS/.test(eos[0]), 'home has the Empire OS section');
  assert.ok(!/claude|anthropic|openai|grok|gpt|gemini|j\.a\.r\.v\.i\.s|a\.r\.a\.|persona|telegram|agent/i.test(eos[0]), 'Empire OS copy names no providers, agents or tools');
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
