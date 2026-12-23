// Blessed Visionary's website (owner, 2026-12-19: "create a Blessed Visionary website for
// blessedvisionary.com… a modern site… we'll worry about logos later"). Public. Static pages in
// server/site-blessed (placeholders for the logo, colors and product photos; see its README.md).
// Served at /blessed/ on this server, and at the root of any request whose host is
// blessedvisionary.com (www too), so pointing the domain at this server is all it takes to go live.
// POST api/form takes the email list and the contact form: saved in `site_leads` (site: 'blessed')
// and sent to him from A.R.A.'s bot (nothing dies in silence: if that fails, loud.tellAra).
const express = require('express');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'site-blessed');
const HOST = /^(www\.)?blessedvisionary\.com$/i;
const router = express.Router();

// Per IP, per kind: the forms (6 per 10 min), the shipping cost (40) and paying (10) never use up each other's tries.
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
      "You're on the list. When something new drops, you'll hear about it first.", '',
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

router.post('/api/form', express.json({ limit: '20kb' }), async (req, res) => {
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
    ? `👕 New sign-up for the Blessed Visionary list: ${lead.email}`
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

// The shop (server/blessedShop.js): every item read live from his Printify account. The cart, the address and the shipping cost work;
// paying (Stripe's own page) waits for a live Stripe key, and until then the pay step says "Checkout opening soon".
router.get('/api/products', async (req, res) => {
  const shop = require('../blessedShop');
  try {
    const items = await shop.publicProducts();
    const c = await shop.checkoutState().catch(() => ({ open: false }));
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ items, checkout: !!c.open });
  } catch (e) {
    res.set('Cache-Control', 'no-store').status(502).json({ items: [], checkout: false, error: 'the shop is being updated, check back soon' });
  }
});
// Where Stripe sends the buyer back: the brand domain when the request came in on it, else this server's /blessed/.
function siteBase(req) {
  if (HOST.test(String(req.hostname || ''))) return `https://${String(req.hostname).toLowerCase()}/`; // the same address they came from (www or not): their cart lives there
  const u = (process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '')).replace(/\/$/, '');
  return u ? `${u}/blessed/` : `${req.protocol}://${req.get('host')}/blessed/`;
}
// What the buyer reads is always one of ours; anything unexpected is logged and said plainly.
const ALL_MAX = { quote: 120, pay: 30, order: 120 }; // everyone together, per minute: his Printify and Stripe accounts are never flooded
const minute = {};
function crowded(what) { const m = Math.floor(Date.now() / 60e3), c = minute[what] = (minute[what] && minute[what].m === m) ? minute[what] : { m, n: 0 }; return ++c.n > ALL_MAX[what]; }
function shopStep(what, run, sorry) {
  return async (req, res) => {
    if (limited(req.ip, what, what === 'pay' ? 10 : 40)) return res.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
    if (crowded(what)) return res.status(503).json({ error: 'The shop is very busy right now. Try again in a minute.' });
    res.set('Cache-Control', 'no-store');
    try { res.json(await run(require('../blessedShop'), req.body || {}, req)); } catch (e) {
      if (!e.status) console.error(`blessed shop failed: ${what}:`, e.message);
      const { fields, gone, soon, again, quote } = e;
      res.status(e.status || 502).json({ error: e.status ? e.message : sorry, fields, gone, soon, again, quote });
    }
  };
}
router.post('/api/quote', express.json({ limit: '20kb' }), shopStep('quote', async (shop, b) => {
  const q = await shop.quote({ items: b.items, ship: b.ship });
  return { subtotal: q.subtotal, shipping: q.shipping, total: q.total, checkout: !!(await shop.checkoutState()).open };
}, "We couldn't work that out just now. Try again in a minute."));
router.post('/api/checkout', express.json({ limit: '20kb' }), shopStep('pay', (shop, b, req) => shop.startCheckout({ items: b.items, ship: b.ship, total: b.total, attempt: b.attempt }, siteBase(req)),
  "We couldn't open the payment page. Nothing was charged. Try again in a minute."));
router.get('/api/order', shopStep('order', (shop, b, req) => shop.orderStatus(req.query.id), "We couldn't check your payment this second."));
router.post('/api/stripe-webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
  try {
    const r = await require('../blessedShop').webhook(req.body, req.get('stripe-signature'));
    res.status(r.status).json(r.body);
  } catch (e) {
    console.error('blessed shop failed: stripe webhook:', e.message);
    res.status(500).json({ error: 'failed' });
  }
});
// A shirt's own page, with that shirt's name and photo in the link preview when it is shared. The page itself is the same file for
// every item and fills in from api/products; when Printify is slow the plain page goes out at once.
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
router.get('/product', async (req, res) => {
  let page = fs.readFileSync(path.join(ROOT, 'product.html'), 'utf8');
  try {
    const items = await Promise.race([require('../blessedShop').publicProducts(), new Promise((ok) => setTimeout(ok, 1500, []).unref())]);
    const it = items.find((x) => x.id === String(req.query.item || ''));
    if (it) {
      const words = String(it.description || Object.values(it.details || {})[0] || '').replace(/\s+/g, ' ').slice(0, 200);
      page = page.split('Blessed Visionary — Faith-Inspired Streetwear').join(esc(`${it.title}${/^blessed visionary/i.test(it.title) ? '' : ' — Blessed Visionary'}`));
      if (words) page = page.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, (m, a) => a + esc(words));
      const want = (v) => ['color', 'back'].every((k) => !req.query[k] || v[k] === String(req.query[k])); // the color in the link, not just the first
      const pic = ((it.variants || []).find((v) => v.image && want(v)) || {}).image || it.images[0];
      if (pic) page = page.replace('</head>', () => `<meta property="og:image" content="${esc(pic)}">\n</head>`);
    }
  } catch (e) { console.error('blessed site failed: link preview of a shirt:', e.message); }
  res.set('Cache-Control', 'public, max-age=60').type('html').send(page);
});

router.get('/', (req, res, next) => {
  // At /blessed (no slash) the page's relative links would miss: add it. On the domain, / is fine.
  if (req.baseUrl && !req.originalUrl.split('?')[0].endsWith('/')) return res.redirect(301, `${req.baseUrl}/`);
  next();
});
// Only the site's own kinds of file are served (never its README.md or anything dropped in by mistake).
const PUBLIC = /^\/(?:[A-Za-z0-9_-]+(?:\.(?:html|css|js|svg|png|jpg|webp|ico))?)?$/;
router.use((req, res, next) => (PUBLIC.test(req.path) ? next() : res.status(404).type('text').send('Not found')));
router.use(express.static(ROOT, { extensions: ['html'], index: 'index.html', maxAge: '10m', dotfiles: 'ignore' }));
router.use((req, res) => res.status(404).type('text').send('Not found'));

// A paid order that a restart or a Printify outage left unfinished is picked up here: byHost sees every request to the server (its own
// health checks too), so this looks at most every 5 minutes with no loop of its own. One small read when there is nothing to do.
let looked = 0;
function finishOrders(now = Date.now()) {
  if (now - looked < 5 * 60e3) return;
  looked = now;
  Promise.resolve().then(() => require('../blessedShop').resume()).catch((e) => console.error('blessed shop failed: finishing orders:', e.message));
}
// Mounted first in index.js: a request for blessedvisionary.com gets the site at its root,
// every other host passes straight through to the rest of the server.
function byHost(req, res, next) {
  finishOrders();
  if (!HOST.test(String(req.hostname || ''))) return next();
  return router(req, res, next);
}

module.exports = { router, byHost, HOST, ROOT, sendConfirmation, confirmationFor };
