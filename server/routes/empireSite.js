// /empire — "Welcome to The Empire", Tarell's own website, rebuilt from his Canva
// design (owner, 2026-11-23; how it was built and how to change it: server/site-empire/README.md).
// Public. The pages are static files in server/site-empire. Media (his photos and videos,
// ~32 MB) lives in the GitHub release `empire-site-media`, not in the repo, so the
// server's tarball stays small: each file is fetched once into a disk cache and
// served from there (Range requests work, so the videos stream).
// POST /empire/api/form takes every "Contact me / Apply / RSVP / Reserve your seat"
// form and the newsletter sign-up: saved in the synced `site_leads` table and sent to
// him from A.R.A.'s bot right away (nothing dies in silence: if that fails, loud.tellAra).
// CLOSED FOR NOW (2026-12-25): see "TEMPORARY LOCKDOWN" below.
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');

const router = express.Router();
// Inside server/: boot.js downloads only server/ from GitHub, so the pages must live here.
const ROOT = path.join(__dirname, '..', 'site-empire');
const CACHE = () => process.env.EMPIRE_SITE_CACHE || path.join(os.homedir(), '.empire-bin', 'site-media');
const own = require('../ownRepo');
const MEDIA_TAG = 'empire-site-media';
const MEDIA_URL = () => process.env.EMPIRE_SITE_MEDIA_URL || `https://github.com/${own.REPO}/releases/download/${MEDIA_TAG}`;
// Which release file is which, read once an hour (a private project has no plain download address). A list that can't be read, or a file
// not on it, is tried at the plain address, as before.
let list = null;
async function mediaList() {
  if (list && Date.now() - list.at < 3600e3) return list.files;
  const files = new Map(), rel = await fetch(`${own.API}/releases/tags/${MEDIA_TAG}`, { headers: own.headers(), signal: AbortSignal.timeout(20e3) });
  if (!rel.ok) throw new Error(`the list of the site's media: ${rel.status}`);
  const { id } = await rel.json();
  for (let p = 1; p <= 20; p++) {
    const r = await fetch(`${own.API}/releases/${id}/assets?per_page=100&page=${p}`, { headers: own.headers(), signal: AbortSignal.timeout(20e3) });
    if (!r.ok) throw new Error(`the list of the site's media: ${r.status}`);
    const a = await r.json(); for (const x of a) files.set(x.name, x);
    if (a.length < 100) break;
  }
  list = { at: Date.now(), files }; return files;
}
let listing = null;
const mediaFiles = () => (listing = listing || mediaList().finally(() => { listing = null; })); // one read however many files are asked for at once
async function mediaFile(name) {
  if (process.env.EMPIRE_SITE_MEDIA_URL || !own.token()) return { url: `${MEDIA_URL()}/${name}`, headers: {} };
  const a = await mediaFiles().then((m) => m.get(name), (e) => { console.error(`empire site failed: ${e.message}`); return null; });
  return a ? own.asset(a) : { url: `${MEDIA_URL()}/${name}`, headers: {} };
}
const SAFE = /^[A-Za-z0-9_-]{1,40}\.(webp|svg|mp4|png|jpg)$/;
const TYPES = { webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg' };

const fetching = new Map();
async function ensureMedia(name) {
  const file = path.join(CACHE(), name);
  if (fs.existsSync(file)) return file;
  if (!fetching.has(name)) {
    fetching.set(name, (async () => {
      const from = await mediaFile(name), r = await fetch(from.url, { redirect: 'follow', headers: from.headers });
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

// TEMPORARY LOCKDOWN (owner's order, 2026-12-25), until the real fix (rate limiting + injection hardening) is in:
// someone was sending probe entries with shell commands in them through the forms. Nothing can be submitted through this
// site unless the synced setting `empire_forms_open` is exactly `true`. Missing, anything else, or a setting that can't
// be read = closed. Setting it to `true` is all it takes to bring every form back as it was (no code change,
// no redeploy). A change either way takes effect within OPEN_MS. While closed:
//  - every request that sends something (any path, any method but GET / HEAD / OPTIONS) gets a 503 before its body is
//    even read: nothing parsed, nothing saved, nobody told, one plain log line with the count every 10 minutes at most;
//  - the pages go out without their forms (closeForms), so there is nothing for app.js to send. The HTML files keep them.
const CLOSED_TEXT = 'Submissions are temporarily closed.';
const OPEN_MS = 10e3; // how long one read of the setting is good for, so a flood of requests isn't a flood of database reads
const READ_MS = 2000;
let gate = { at: 0, open: false }, reading = null;
function formsOpen() {
  if (gate.at && Date.now() - gate.at < OPEN_MS) return Promise.resolve(gate.open);
  if (!reading) {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('the database took too long')), READ_MS); });
    const read = Promise.resolve().then(() => require('../syncStore').getSetting('empire_forms_open', 'false'));
    reading = Promise.race([read, late])
      .then((v) => v === true || v === 'true')
      // "failed" is the word the sentinel tells him about: forms he had opened are shut by this.
      .catch((e) => { console.error('empire site failed: the forms setting could not be read, so the forms stay closed:', e.message); return false; })
      .then((open) => { clearTimeout(timer); gate = { at: Date.now(), open }; reading = null; return open; });
  }
  return reading;
}
const LOG_MS = 10 * 60e3;
let turned = { at: 0, n: 0 };
function logRejected() { // never what was sent; the server's log holds 400 lines, so a flood gets one line every 10 minutes
  turned.n++;
  if (turned.at && Date.now() - turned.at < LOG_MS) return;
  console.log(`empire site: ${turned.n === 1 ? 'submission' : `${turned.n} submissions`} rejected (forms closed)`);
  turned = { at: Date.now(), n: 0 };
}
router.use(async (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || await formsOpen()) return next();
  logRejected();
  // `error` is what a page still open from before the lockdown shows its visitor.
  res.status(503).set('Cache-Control', 'no-store').json({ ok: false, message: CLOSED_TEXT, error: CLOSED_TEXT });
});

// A page with every way to send something taken out: the newsletter and contact forms, and the Typeform newsletter on Home.
// The contact pop-up keeps the pieces app.js fills in, so "Contact me" still opens it and says it's closed.
function closeForms(html) {
  return html
    .replace(/<form\b([^>]*)>[\s\S]*?<\/form>/gi, (_, attrs) => (/\bdata-kind="newsletter"/.test(attrs)
      ? `<div class="news"><p>${CLOSED_TEXT}</p></div>`
      : `<div class="lead"><h3 class="ftitle">Contact me</h3><p>${CLOSED_TEXT}</p><span name="topic" hidden></span><div class="btns"><button type="button" class="ghost" onclick="this.closest('dialog').close()">Close</button></div><small class="msg" style="display:none"></small></div>`))
    .replace(/<div class="el emb"([^>]*)><iframe\b[^>]*typeform\.com[^>]*><\/iframe><\/div>/gi, `<div class="el"$1><p style="text-align:center;font-size:20px;margin:9cqw 0 20px">${CLOSED_TEXT}</p></div>`)
    .replace(/<iframe\b[^>]*typeform\.com[^>]*>[\s\S]*?<\/iframe>/gi, `<p>${CLOSED_TEXT}</p>`);
}
// The HTML file an address opens, worked out the way express.static below does it (`/x/../gym` is /gym there too), or null:
// a picture, a script, nothing there.
function pageFile(url) {
  let p;
  try { p = path.posix.normalize(`./${decodeURIComponent(url)}`); } catch { return null; }
  if (p === './') p = 'index.html';
  if (!/\.html$/.test(p)) p = `${p}.html`;
  return /^[A-Za-z0-9_-]+\.html$/.test(p) ? path.join(ROOT, p) : null;
}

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
  try {
    const { upsertSyncRow, newId } = require('../syncStore');
    await upsertSyncRow('site_leads', newId(), lead);
  } catch (e) {
    console.error('empire site failed: saving a form:', e.message);
  }
  const text = kind === 'newsletter'
    ? `📰 New newsletter sign-up on your Empire site: ${lead.email}`
    : `🏰 Someone filled out "${lead.topic || 'Contact me'}" on your Empire site:\n\nName: ${lead.name}${lead.email ? `\nEmail: ${lead.email}` : ''}${lead.phone ? `\nPhone: ${lead.phone}` : ''}${lead.message ? `\n\n"${lead.message}"` : ''}`;
  try {
    const tg = require('../telegram');
    const bot = tg.botFor('ara');
    if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error('A.R.A.\'s bot isn\'t set up');
    await bot.sendMessage(tg.OWNER_ID, text); // sendMessage escapes it for Telegram
  } catch (e) {
    console.error('empire site failed: telling him about a form:', e.message);
    require('../loud').tellAra(`empire-form-${lead.created_at}`, text);
  }
  res.json({ ok: true });
});

router.get('/', (req, res, next) => {
  if (!req.originalUrl.endsWith('/') && !req.originalUrl.includes('?')) return res.redirect(301, `${req.originalUrl}/`);
  next();
});
// While the forms are closed (TEMPORARY LOCKDOWN above), a page goes out without them, and is asked for again each time so
// the forms are back the moment they're opened. Anything else that sends a page's HTML must put it through closeForms too.
router.use(async (req, res, next) => { // use, not get('*'): Express answers a broken % in an address with a 500 there
  if (!['GET', 'HEAD'].includes(req.method)) return next();
  if (req.path === '/' && /^[\w/-]*\w\?/.test(req.originalUrl)) return next(); // /empire?x=1: static sends it to /empire/?x=1. Only a plain one: static reads /empire\?# as the page itself
  const file = pageFile(req.path);
  if (!file || await formsOpen()) return next();
  let html;
  try { html = await fs.promises.readFile(file, 'utf8'); } catch { return next(); }
  res.set('Cache-Control', 'no-cache').type('html').send(closeForms(html));
});
router.use(express.static(ROOT, { extensions: ['html'], index: 'index.html', maxAge: '10m' }));

module.exports = { router, prewarm, ensureMedia, SAFE, closeForms, _forgetGate: () => { gate = { at: 0, open: false }; } };
