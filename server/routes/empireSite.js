// /empire — "Welcome to The Empire", Tarell's own website, rebuilt from his Canva
// design (owner, 2026-11-23; how it was built and how to change it: server/site-empire/README.md).
// Public. The pages are static files in server/site-empire. Media (his photos and videos,
// ~32 MB) lives in the GitHub release `empire-site-media`, not in the repo, so the
// server's tarball stays small: each file is fetched once into a disk cache and
// served from there (Range requests work, so the videos stream).
// POST /empire/api/form takes every "Contact me / Apply / RSVP / Reserve your seat"
// form: saved in the synced `site_leads` table and sent to him from A.R.A.'s bot right away (nothing
// dies in silence: if that fails, loud.tellAra), and the visitor gets a fixed confirmation email from
// his Gmail (sendConfirmation). The newsletter sign-up (footer, "News & updates") goes on the daily
// list instead (server/newsletter.js): the visitor hears "you're on the list" only when it was really
// saved, and its email carries a one-tap way off the list (/empire/unsubscribe).
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');

const router = express.Router();
// Inside server/: boot.js downloads only server/ from GitHub, so the pages must live here.
const ROOT = path.join(__dirname, '..', 'site-empire');
const CACHE = () => process.env.EMPIRE_SITE_CACHE || path.join(os.homedir(), '.empire-bin', 'site-media');
const MEDIA_URL = () => process.env.EMPIRE_SITE_MEDIA_URL || 'https://github.com/lulrell37/lulrell37-Empire-OS-V2/releases/download/empire-site-media';
const SAFE = /^[A-Za-z0-9_-]{1,40}\.(webp|svg|mp4|png|jpg)$/;
const TYPES = { webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg' };

const fetching = new Map();
async function ensureMedia(name) {
  const file = path.join(CACHE(), name);
  if (fs.existsSync(file)) return file;
  if (!fetching.has(name)) {
    fetching.set(name, (async () => {
      const r = await fetch(`${MEDIA_URL()}/${name}`, { redirect: 'follow' });
      if (!r.ok) throw new Error(`media ${name}: ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      fs.mkdirSync(CACHE(), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, file);
      return file;
    })().finally(() => fetching.delete(name)));
  }
  return fetching.get(name);
}

// Fetch every file the pages use once, a few minutes after boot, so the first
// visitor isn't the one waiting on GitHub.
function prewarm() {
  let names = [];
  try {
    for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const m of html.matchAll(/media\/([A-Za-z0-9_-]+\.(?:webp|svg|mp4|png|jpg))/g)) names.push(m[1]);
    }
  } catch { return; }
  names = [...new Set(names)];
  (async () => {
    let failed = 0;
    for (const n of names) await ensureMedia(n).catch(() => { failed++; });
    if (failed) console.error(`empire site failed: ${failed} of ${names.length} media files couldn't be fetched from the release`);
  })();
}

router.get('/media/:name', async (req, res) => {
  const name = req.params.name;
  if (!SAFE.test(name)) return res.status(404).end();
  try {
    const file = await ensureMedia(name);
    res.set('Cache-Control', 'public, max-age=604800');
    res.type(TYPES[name.split('.').pop()]);
    res.sendFile(file);
  } catch (e) {
    console.error('empire site failed: media', e.message);
    res.status(404).end();
  }
});

// The forms.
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

// Every form a visitor sends gets an automatic "we got it" email (owner, 2026-12-19),
// sent from his linked Gmail. The text is fixed (nothing the visitor typed goes in it),
// so the form can't be used to send someone else spam through his account; one
// confirmation per address a day and CONFIRM_PER_DAY in all keep it that way.
const CONFIRM_PER_DAY = Number(process.env.EMPIRE_CONFIRM_PER_DAY) || 150;
const NEWS_PER_DAY = Number(process.env.EMPIRE_NEWS_CONFIRM_PER_DAY) || 200; // its own, so a rush of sign-ups never uses up the contact form's (Gmail stops at 500 a day)
const confirmed = { day: '', count: 0, news: 0, sent: new Set() };
const PLAIN_EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
function confirmationFor(lead) {
  if (lead.kind === 'newsletter') {
    return { subject: 'Welcome to The Empire', body: [
      'Hi,', '',
      "You're on the list for The Empire's daily newsletter. News and updates will come to this inbox.", '',
      'Praise God | Get Money | Knowledge is Everything', '',
      'Tarell Burrus — The Empire',
      lead.unsub ? `Didn't sign up, or changed your mind? Take this address off the list: ${lead.unsub}` : "Didn't sign up, or changed your mind? Reply and say so, and we'll take this address off the list.",
    ].join('\n') };
  }
  return { subject: 'We got your message — The Empire', body: [
    'Hi,', '',
    "Thanks for reaching out through The Empire's website. Your submission came through and we'll be in touch soon.", '',
    'Praise God | Get Money | Knowledge is Everything', '',
    'Tarell Burrus — The Empire',
    "If you didn't fill out a form on our site, you can ignore this email.",
  ].join('\n') };
}
async function sendConfirmation(lead, deps = {}) {
  const to = String(lead.email || '').toLowerCase();
  if (!to || !PLAIN_EMAIL.test(to)) return 'skipped';
  const day = new Date().toISOString().slice(0, 10);
  if (confirmed.day !== day) { confirmed.day = day; confirmed.count = 0; confirmed.news = 0; confirmed.sent = new Set(); }
  // A contact form gets one a day; the newsletter's is one per sign-up, and the list itself knows who is still owed it.
  const news = lead.kind === 'newsletter', key = `${news ? 'newsletter' : 'contact'}:${to}`, n = news ? 'news' : 'count';
  if (!news && confirmed.sent.has(key)) return 'already';
  if (confirmed[n] >= (news ? NEWS_PER_DAY : CONFIRM_PER_DAY)) { console.error('empire site failed: confirmation email: daily cap reached'); return 'cap'; }
  confirmed.sent.add(key); confirmed[n]++;
  try {
    const send = deps.gmailSend || require('../google').gmailSend;
    await send({ to, ...confirmationFor(lead) });
    return 'sent';
  } catch (e) {
    confirmed.sent.delete(key); confirmed[n]--;
    console.error('empire site failed: confirmation email:', e.message);
    return 'failed';
  }
}

router.post('/api/form', express.json({ limit: '20kb' }), async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // the hidden field: a bot filled it
  if (limited(req.ip)) return res.status(429).json({ error: 'too many tries — wait a few minutes' });
  const kind = b.kind === 'newsletter' ? 'newsletter' : 'contact';
  const lead = {
    kind, topic: clip(b.topic, 160), name: clip(b.name, 120), email: clip(b.email, 160), phone: clip(b.phone, 40),
    message: clip(b.message, 3000), page: clip(b.page, 120), created_at: Date.now(),
  };
  if (lead.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email)) return res.status(400).json({ error: 'that email doesn\'t look right' });
  if (kind === 'newsletter' && !lead.email) return res.status(400).json({ error: 'an email is needed' });
  if (kind === 'contact' && !lead.name) return res.status(400).json({ error: 'a name is needed' });
  if (kind === 'contact' && !lead.email && !lead.phone) return res.status(400).json({ error: 'an email or phone is needed' });
  let joined = null;
  if (kind === 'newsletter') {
    const list = require('../newsletter');
    if (!list.clean(lead.email)) return res.status(400).json({ error: 'that email doesn\'t look right' });
    try { joined = await list.subscribe(lead.email, lead.page); } catch (e) {
      console.error('empire site failed: saving a newsletter sign-up:', e.message);
      return res.status(503).json({ error: e.full ? 'a lot of people are signing up right now' : 'the list couldn\'t be reached just now' });
    }
    if (!joined.owed) return res.json({ ok: true }); // already on it, with its email: nothing to tell him, nothing to send
    lead.email = joined.email; lead.unsub = siteHome() ? `${siteHome()}/unsubscribe?t=${joined.token}` : '';
  } else try {
    const { upsertSyncRow, newId } = require('../syncStore');
    await upsertSyncRow('site_leads', newId(), lead);
  } catch (e) {
    console.error('empire site failed: saving a form:', e.message);
  }
  const text = kind === 'newsletter'
    ? `📰 New daily newsletter sign-up on your Empire site: ${lead.email}`
    : `🏰 Someone filled out "${lead.topic || 'Contact me'}" on your Empire site:\n\nName: ${lead.name}${lead.email ? `\nEmail: ${lead.email}` : ''}${lead.phone ? `\nPhone: ${lead.phone}` : ''}${lead.message ? `\n\n"${lead.message}"` : ''}`;
  if (joined) { // what the page says next depends on whether the email really went
    const going = sendConfirmation(lead).catch(() => 'failed').then(async (r) => { if (r === 'sent') await require('../newsletter').emailed(lead.email).catch((e) => console.error('empire site failed: noting a newsletter confirmation:', e.message)); return r; });
    const how = await Promise.race([going, new Promise((ok) => setTimeout(ok, 10e3, 'slow').unref())]);
    res.json({ ok: true, ...(how === 'sent' ? { emailed: true } : how === 'failed' || how === 'cap' ? { emailed: false } : {}) });
    if (!joined.isNew || !tellHim()) return;
  }
  try {
    const tg = require('../telegram');
    const bot = tg.botFor('ara');
    if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error('A.R.A.\'s bot isn\'t set up');
    await bot.sendMessage(tg.OWNER_ID, text); // sendMessage escapes it for Telegram
  } catch (e) {
    console.error('empire site failed: telling him about a form:', e.message);
    require('../loud').tellAra(`empire-form-${lead.created_at}`, text);
  }
  if (joined) return;
  res.json({ ok: true });
  sendConfirmation(lead).catch(() => {});
});

// One message to him per sign-up, but never a flood of them: past TELL_MAX in an hour the rest just go on the list.
const TELL_MAX = 25;
let told = { at: 0, n: 0 };
function tellHim() {
  if (Date.now() - told.at > 3600e3) told = { at: Date.now(), n: 0 };
  return ++told.n <= TELL_MAX;
}
// This site's own address, from the server's settings only (a visitor's request can't choose what goes in an email).
function siteHome() {
  if (process.env.EMPIRE_SITE_URL) return process.env.EMPIRE_SITE_URL.replace(/\/+$/, '');
  const u = process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '');
  return u ? `${u.replace(/\/+$/, '')}/empire` : '';
}
// The way off the newsletter: the link in the email opens this page and its button does it. Opening the link
// alone changes nothing, because mail scanners open every link they see.
const offPage = (h, p, form = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${h} — The Empire</title><link rel="stylesheet" href="style.css"></head><body><main class="hero-map"><div class="inner" style="max-width:640px;margin:0 auto;padding:14vh 24px;text-align:center"><a href="./"><img src="tb-logo-small.webp" alt="The Empire" style="width:120px;margin:0 auto 28px"></a><h1 style="font:700 34px 'Cinzel',serif">${h}</h1><p>${p}</p>${form}</div></main></body></html>`;
router.get('/unsubscribe', (req, res) => {
  const t = String(req.query.t || ''), ok = require('../newsletter').TOKEN.test(t);
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  if (!ok) return res.status(400).type('html').send(offPage('That link isn\'t complete', 'Open the link straight from the email, or reply to it and we\'ll take you off the list.'));
  res.type('html').send(offPage('Leave the daily newsletter?', 'One tap and the emails stop.', `<form method="post" action="unsubscribe"><input type="hidden" name="t" value="${t}"><button>Unsubscribe</button></form>`));
});
router.post('/unsubscribe', express.urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (await require('../newsletter').unsubscribe((req.body || {}).t)) return res.type('html').send(offPage('You\'re off the list', 'No more newsletter emails. You can sign up again any time at the bottom of any page.'));
    return res.status(404).type('html').send(offPage('We couldn\'t find that sign-up', 'Reply to the email and we\'ll take you off the list.'));
  } catch (e) {
    console.error('empire site failed: unsubscribe:', e.message);
    return res.status(503).type('html').send(offPage('That didn\'t go through', 'You are still on the list. Please try again in a minute.'));
  }
});


router.get('/', (req, res, next) => {
  if (!req.originalUrl.endsWith('/') && !req.originalUrl.includes('?')) return res.redirect(301, `${req.originalUrl}/`);
  next();
});
// Addresses that are gone (job #522, owner 2026-12-22): "Let's Do Business" is Empire HQ now; Consulting, Application Assistance
// (resume writing) and its Testimonials are off the site, and lead to the one business page, Empire Digital. Deals is gone too (job #527): its old address opens Home.
const MOVED = { 'let-s-do-business': 'empire-hq', 'lets-do-business': 'empire-hq', consulting: 'empire-digital', 'application-assistance': 'empire-digital', testimonials: 'empire-digital', deals: '' };
router.get(/^\/([a-z-]+)(?:\.html)?\/?$/, (req, res, next) => (Object.hasOwn(MOVED, req.params[0]) ? res.redirect(301, `${req.baseUrl}/${MOVED[req.params[0]]}`) : next()));

// Pages carry share tags (og:url, og:image) that must be full addresses; the HTML holds
// __SITE__ and it is filled in here with this site's own address.
const HOST_OK = /^[a-z0-9.-]+(?::\d{1,5})?$/i;
function siteUrl(req) {
  if (process.env.EMPIRE_SITE_URL) return process.env.EMPIRE_SITE_URL.replace(/\/+$/, '');
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim() === 'http' ? 'http' : 'https';
  if (HOST_OK.test(host)) return `${proto}://${host}${req.baseUrl}`;
  if (process.env.PUBLIC_URL) return `${process.env.PUBLIC_URL.replace(/\/+$/, '')}${req.baseUrl}`;
  return req.baseUrl;
}
const pageCache = new Map();
function readPage(file) {
  const st = fs.statSync(file);
  const hit = pageCache.get(file);
  if (hit && hit.mtime === st.mtimeMs) return hit.html;
  const html = fs.readFileSync(file, 'utf8');
  pageCache.set(file, { mtime: st.mtimeMs, html });
  return html;
}
router.get(/^\/(?:([a-z0-9-]+?)(?:\.html)?)?$/, (req, res, next) => {
  const slug = req.params[0] || 'index';
  const file = path.join(ROOT, `${slug}.html`);
  if (!fs.existsSync(file)) return next();
  let html;
  try { html = readPage(file); } catch (e) { return next(); }
  res.set('Cache-Control', 'private, max-age=600'); // the address inside comes from the request
  res.type('html').send(html.split('__SITE__').join(siteUrl(req)));
});
router.use(express.static(ROOT, { extensions: ['html'], index: 'index.html', maxAge: '10m' }));

module.exports = { router, prewarm, ensureMedia, SAFE, siteUrl, sendConfirmation, confirmationFor, resetLimit: () => { hits.clear(); told = { at: 0, n: 0 }; } };
