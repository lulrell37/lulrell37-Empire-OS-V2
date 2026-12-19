// Blessed Visionary's website (owner, 2026-12-19: "create a Blessed Visionary website for
// blessedvisionary.com… a modern site… we'll worry about logos later"). Public. Static pages in
// server/site-blessed (placeholders for the logo, colors and product photos; see its README.md).
// Served at /blessed/ on this server, and at the root of any request whose host is
// blessedvisionary.com (www too), so pointing the domain at this server is all it takes to go live.
// POST api/form takes the email list and the contact form: saved in `site_leads` (site: 'blessed')
// and sent to him from A.R.A.'s bot (nothing dies in silence: if that fails, loud.tellAra).
const express = require('express');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'site-blessed');
const HOST = /^(www\.)?blessedvisionary\.com$/i;
const router = express.Router();

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 6;
}
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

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

// Mounted first in index.js: a request for blessedvisionary.com gets the site at its root,
// every other host passes straight through to the rest of the server.
function byHost(req, res, next) {
  if (!HOST.test(String(req.hostname || ''))) return next();
  return router(req, res, next);
}

module.exports = { router, byHost, HOST, ROOT };
