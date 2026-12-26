// Blessed Visionary's website (owner, 2026-12-19: "create a Blessed Visionary website for
// blessedvisionary.com… a modern site… we'll worry about logos later"). Public. Static pages in
// server/site-blessed (placeholders for the logo, colors and product photos; see its README.md).
// Served at /blessed/ on this server, and at the root of any request whose host is
// blessedvisionary.com (www too), so pointing the domain at this server is all it takes to go live.
// POST api/form takes the email list and the contact form: saved in `site_leads` (site: 'blessed')
// and sent to him from A.R.A.'s bot (nothing dies in silence: if that fails, loud.tellAra).
// CLOSED FOR NOW (2026-12-26): see "TEMPORARY LOCKDOWN" below.
const express = require('express');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'site-blessed');
const HOST = /^(www\.)?blessedvisionary\.com$/i;
const router = express.Router();

// Per IP, per kind: the forms (6 per 10 min) and checkout (20 per 10 min, someone buying several
// shirts) never use up each other's tries.
const hits = new Map();
function limited(ip, kind = 'form', max = 6) {
  const now = Date.now();
  const key = `${kind}|${ip}`;
  const list = (hits.get(key) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

// Every form a visitor sends gets a "we got it" email from his linked Gmail, like the Empire
// site's (owner, 2026-12-19: confirmation email on form submissions). The text is fixed (nothing
// the visitor typed goes in it), so the form can't be used to send spam through his account; one
// confirmation per address a day and CONFIRM_PER_DAY in all keep it that way.
const CONFIRM_PER_DAY = Number(process.env.BLESSED_CONFIRM_PER_DAY) || 150;
const confirmed = { day: '', count: 0, sent: new Set() };
const PLAIN_EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
function confirmationFor(lead) {
  if (lead.kind === 'newsletter') {
    return { subject: "You're on the Blessed Visionary list", body: [
      'Hi,', '',
      "You're on the list. You'll hear the moment the first drop, the Mark 11:24 Mountain Case, goes live.", '',
      'Wear the vision before the world sees it.', '',
      'Blessed Visionary',
      "If you didn't sign up, ignore this email and nothing more will be sent.",
    ].join('\n') };
  }
  return { subject: 'We got your message — Blessed Visionary', body: [
    'Hi,', '',
    "Thanks for reaching out to Blessed Visionary. Your message came through and we'll be in touch soon.", '',
    'Wear the vision before the world sees it.', '',
    'Blessed Visionary',
    "If you didn't fill out a form on our site, you can ignore this email.",
  ].join('\n') };
}
async function sendConfirmation(lead, deps = {}) {
  const to = String(lead.email || '').toLowerCase();
  if (!to || !PLAIN_EMAIL.test(to)) return 'skipped';
  const day = new Date().toISOString().slice(0, 10);
  if (confirmed.day !== day) { confirmed.day = day; confirmed.count = 0; confirmed.sent = new Set(); }
  if (confirmed.sent.has(to)) return 'already';
  if (confirmed.count >= CONFIRM_PER_DAY) { console.error('blessed site failed: confirmation email: daily cap reached'); return 'cap'; }
  confirmed.sent.add(to); confirmed.count++;
  try {
    const send = deps.gmailSend || require('../google').gmailSend;
    await send({ to, ...confirmationFor(lead) });
    return 'sent';
  } catch (e) {
    confirmed.sent.delete(to);
    confirmed.count--;
    console.error('blessed site failed: confirmation email:', e.message);
    return 'failed';
  }
}

// TEMPORARY LOCKDOWN (owner's order, 2026-12-26), the same as the Empire site's (routes/empireSite.js): a probe came in
// through the first-drop sign-up. Nobody can sign up or write in through this site unless the synced setting
// `blessed_forms_open` is exactly `true`. Missing, anything else, or a setting that can't be read = closed. Setting it to
// `true` is all it takes to bring both forms back as they were (no code change, no redeploy); a change either way takes
// effect within OPEN_MS. While closed:
//  - every request that sends something (any path, any method but GET / HEAD / OPTIONS) gets a 503 before its body is even
//    read: nothing parsed, nothing saved, nobody told or emailed, one plain log line with the count every 10 minutes at most.
//    The shop's two (SHOP) are not forms and go on as before: checkout has its own switch, and Stripe's word that an order
//    was paid must never be turned away;
//  - the page goes out without its forms (closeForms). index.html keeps them.
const CLOSED_TEXT = 'Submissions are temporarily closed.';
const SHOP = /^\/api\/(?:checkout|stripe-webhook)\/?$/i; // the addresses Express gives those two routes below
const OPEN_MS = 10e3; // how long one read of the setting is good for, so a flood of requests isn't a flood of database reads
const READ_MS = 2000;
let gate = { at: 0, open: false }, reading = null, asked = 0;
let wasOpen = false; // the last answer the database really gave was "open"
function formsOpen() {
  if (gate.at && Math.abs(Date.now() - gate.at) < OPEN_MS) return Promise.resolve(gate.open);
  if (!reading) {
    let timer;
    const n = ++asked, at = Date.now();
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('the database took too long')), READ_MS); });
    // An answer that comes after READ_MS still counts for the next visitor, unless a newer question has been asked since.
    const read = Promise.resolve().then(() => require('../syncStore').getSetting('blessed_forms_open', 'false')).then((v) => {
      const open = v === true || v === 'true';
      if (n === asked) { wasOpen = open; gate = { at, open }; }
      return open;
    });
    reading = Promise.race([read, late])
      // "failed" is the word the sentinel tells him about: only when this shuts forms he had opened. Closed already = silence.
      .catch((e) => { gate = { at: Date.now(), open: false }; if (wasOpen) console.error('blessed site failed: the forms setting could not be read, so the forms stay closed:', e.message); return false; })
      .then((open) => { clearTimeout(timer); reading = null; return open; });
  }
  return reading;
}
const LOG_MS = 10 * 60e3;
let turned = { at: 0, n: 0 };
function logRejected() { // never what was sent
  turned.n++;
  if (turned.at && Date.now() - turned.at < LOG_MS) return;
  console.log(`blessed site: ${turned.n === 1 ? 'submission' : `${turned.n} submissions`} rejected (forms closed)`);
  turned = { at: Date.now(), n: 0 };
}
async function openOnly(req, res, next) {
  if (await formsOpen()) return next();
  logRejected();
  // `error` is what a page still open from before the lockdown shows its visitor.
  res.status(503).set('Cache-Control', 'no-store').json({ ok: false, message: CLOSED_TEXT, error: CLOSED_TEXT });
}
router.use((req, res, next) => (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || (req.method === 'POST' && SHOP.test(req.path)) ? next() : openOnly(req, res, next)));
// The page with each form swapped for one line saying it's closed. His email and Instagram under the contact form stay.
function closeForms(html) {
  return html.replace(/<form\b([^>]*)>[\s\S]*?<\/form>/gi, (_, attrs) => `<p class="closed">${/\bdata-kind="newsletter"/.test(attrs) ? 'Sign-ups are temporarily closed.' : /\bdata-kind="contact"/.test(attrs) ? 'This contact form is temporarily closed.' : CLOSED_TEXT}</p>`);
}

// openOnly again once the body is in: one begun while the forms were open and finished after he closed them is refused too.
router.post('/api/form', express.json({ limit: '20kb' }), openOnly, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // the hidden field: a bot filled it
  if (limited(req.ip)) return res.status(429).json({ error: 'too many tries — wait a few minutes' });
  const kind = b.kind === 'newsletter' ? 'newsletter' : 'contact';
  const lead = {
    site: 'blessed', kind, topic: clip(b.topic, 160), name: clip(b.name, 120), email: clip(b.email, 160),
    phone: clip(b.phone, 40), message: clip(b.message, 3000), page: 'blessedvisionary', created_at: Date.now(),
  };
  if (lead.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email)) return res.status(400).json({ error: 'that email doesn\'t look right' });
  if (kind === 'newsletter' && !lead.email) return res.status(400).json({ error: 'an email is needed' });
  if (kind === 'contact' && !lead.name) return res.status(400).json({ error: 'a name is needed' });
  if (kind === 'contact' && !lead.email && !lead.phone) return res.status(400).json({ error: 'an email or phone is needed' });
  try {
    const { upsertSyncRow, newId } = require('../syncStore');
    await upsertSyncRow('site_leads', newId(), lead);
  } catch (e) {
    console.error('blessed site failed: saving a form:', e.message);
  }
  const text = kind === 'newsletter'
    ? `👕 New sign-up for the Blessed Visionary first drop: ${lead.email}`
    : `👕 Someone wrote in on the Blessed Visionary site:\n\nName: ${lead.name}${lead.email ? `\nEmail: ${lead.email}` : ''}${lead.phone ? `\nPhone: ${lead.phone}` : ''}${lead.message ? `\n\n"${lead.message}"` : ''}`;
  try {
    const tg = require('../telegram');
    const bot = tg.botFor('ara');
    if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error('A.R.A.\'s bot isn\'t set up');
    await bot.sendMessage(tg.OWNER_ID, text);
  } catch (e) {
    console.error('blessed site failed: telling him about a form:', e.message);
    require('../loud').tellAra(`blessed-form-${lead.created_at}`, text);
  }
  res.json({ ok: true });
  sendConfirmation(lead).catch(() => {});
});

// The shop (server/blessedShop.js): shirts read live from his Printify account; checkout stays closed
// until he saves a Stripe key and turns it on.
router.get('/api/products', async (req, res) => {
  const shop = require('../blessedShop');
  try {
    const items = await shop.publicProducts();
    const checkout = await shop.checkoutState().catch(() => ({ open: false }));
    res.set('Cache-Control', 'public, max-age=120');
    res.json({ items, checkout: !!checkout.open });
  } catch (e) {
    res.status(502).json({ items: [], checkout: false, error: 'the shop is being updated, check back soon' });
  }
});
// Where Stripe sends the buyer back: the brand domain when the request came in on it, else this server's /blessed/.
function siteBase(req) {
  if (HOST.test(String(req.hostname || ''))) return 'https://blessedvisionary.com/';
  const u = (process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '')).replace(/\/$/, '');
  return u ? `${u}/blessed/` : `${req.protocol}://${req.get('host')}/blessed/`;
}
router.post('/api/checkout', express.json({ limit: '5kb' }), async (req, res) => {
  if (limited(req.ip, 'checkout', 20)) return res.status(429).json({ error: 'too many tries — wait a few minutes' });
  const b = req.body || {};
  try {
    const url = await require('../blessedShop').startCheckout({ product: b.product, variant: b.variant, from: b.from, qty: b.qty }, siteBase(req));
    res.json({ url });
  } catch (e) {
    if (!e.status) console.error('blessed shop failed: checkout:', e.message);
    res.status(e.status || 502).json({ error: e.status ? e.message : "checkout couldn't start, try again in a minute" });
  }
});
router.post('/api/stripe-webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
  try {
    const r = await require('../blessedShop').webhook(req.body, req.get('stripe-signature'));
    res.status(r.status).json(r.body);
  } catch (e) {
    console.error('blessed shop failed: stripe webhook:', e.message);
    res.status(500).json({ error: 'failed' });
  }
});

router.get('/', (req, res, next) => {
  // At /blessed (no slash) the page's relative links would miss: add it. On the domain, / is fine.
  if (req.baseUrl && !req.originalUrl.split('?')[0].endsWith('/')) return res.redirect(301, `${req.baseUrl}/`);
  next();
});
// Only the site's own kinds of file are served (never its README.md or anything dropped in by mistake).
const PUBLIC = /^\/(?:[A-Za-z0-9_-]+(?:\.(?:html|css|js|svg|png|jpg|webp|ico))?)?$/;
router.use((req, res, next) => (PUBLIC.test(req.path) ? next() : res.status(404).type('text').send('Not found')));
// While the forms are closed (TEMPORARY LOCKDOWN above) a page goes out without them, and is asked for again each time so
// they are back the moment they're opened. PUBLIC has already turned away every roundabout way to write an address.
router.use(async (req, res, next) => {
  const name = req.path === '/' ? 'index' : req.path.slice(1).replace(/\.html$/, '');
  if (!['GET', 'HEAD'].includes(req.method) || name.includes('.') || await formsOpen()) return next();
  let html;
  try { html = await fs.promises.readFile(path.join(ROOT, `${name}.html`), 'utf8'); } catch { return next(); }
  res.set('Cache-Control', 'no-cache').type('html').send(closeForms(html));
});
router.use(express.static(ROOT, { extensions: ['html'], index: 'index.html', maxAge: '10m', dotfiles: 'ignore' }));
router.use((req, res) => res.status(404).type('text').send('Not found'));

// Mounted first in index.js: a request for blessedvisionary.com gets the site at its root,
// every other host passes straight through to the rest of the server.
function byHost(req, res, next) {
  if (!HOST.test(String(req.hostname || ''))) return next();
  return router(req, res, next);
}

module.exports = { router, byHost, HOST, ROOT, sendConfirmation, confirmationFor, closeForms, _forgetGate: () => { gate = { at: 0, open: false }; wasOpen = false; asked++; } };
