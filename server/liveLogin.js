// He logs a persona in himself, on any site (owner, 2026-12-21: "can i log a persona in through the app instead of website?" …
// "lets do that. do i have to tell you what apps or i can do it for any?"). Any.
//
// He sees the personas' own browser live on his screen and signs in with his own hands: password, code, face check, captcha. The login
// is made where it is used, so a site has less reason to end it than one copied over from his phone. When he taps Done the login is
// shared with every persona's browser (Instagram and YouTube also go to R.O.G.U.E.'s downloads).
//
// What he types goes to that browser and nowhere else: never logged, never stored, never in a prompt; no persona or AI sees the screen
// while he's on it. Page: GET /logins (public, empty without a key). API: /logins/api/* with the server key, or a pass from a
// one-time link [LOGIN_LINK: site] sends to his own Telegram (10 min, one use; the pass lasts 30 min and opens only this).
// LIVE_LOGIN=off. Failures log `live login failed: why`. node server/scripts/test-live-login.js
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getSetting, setSetting } = require('./syncStore');
const enabled = () => process.env.LIVE_LOGIN !== 'off';
const IDLE = 8 * 60e3, KEY = 'live_logins';
let deps = null;
const B = () => (deps && deps.browser) || require('./browserAgent');
let S = null, chain = Promise.resolve(); // one login at a time

const KNOWN = { instagram: 'https://www.instagram.com/accounts/login/', youtube: 'https://accounts.google.com/ServiceLogin?service=youtube', google: 'https://accounts.google.com/', facebook: 'https://www.facebook.com/login', tiktok: 'https://www.tiktok.com/login', x: 'https://x.com/login', twitter: 'https://x.com/login', etsy: 'https://www.etsy.com/signin', shopify: 'https://accounts.shopify.com/', printify: 'https://printify.com/app/login', upwork: 'https://www.upwork.com/ab/account-security/login', fiverr: 'https://www.fiverr.com/login', canva: 'https://www.canva.com/login', linkedin: 'https://www.linkedin.com/login', squarespace: 'https://login.squarespace.com/', paypal: 'https://www.paypal.com/signin', amazon: 'https://www.amazon.com/gp/sign-in.html', chatgpt: 'https://chatgpt.com/auth/login', pinterest: 'https://www.pinterest.com/login/' };
// "instagram", "etsy.com", a full address -> a public web address, or ''
function toUrl(raw) {
  const t = String(raw || '').trim(); if (!t) return '';
  const k = t.toLowerCase().replace(/\s+/g, ''); if (Object.prototype.hasOwnProperty.call(KNOWN, k)) return KNOWN[k];
  let u; try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[\w.-]+:\d+/.test(t) ? t : `https://${t.includes('.') ? t.replace(/\s+/g, '') : `${k}.com`}`); } catch { return ''; }
  if (deps && deps.local && u.hostname === '127.0.0.1') return u.href;
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(u.protocol) || u.username || !/\./.test(h) || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(local|localhost|internal)$/i.test(h)) return ''; // never the server's own network
  return u.href;
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const personaFor = (url) => (/(^|\.)instagram\.com$/.test(hostOf(url)) ? 'site-instagram' : 'login');
// A pop-up often closes itself on his last tap, and the browser then never answers for it: that used to hang 30 seconds and end in an error
// (2026-12-30). While he is in one, a call without an answer checks that its window is still there; gone = `popGone`, and he is back on the page.
async function send(m, p = {}) {
  const s = S, pop = s.pop, call = s.b.cdp.send(m, p, s.session);
  if (!pop) return call;
  const done = call.then((v) => ({ v }), (e) => ({ e }));
  for (;;) {
    let t; const r = await Promise.race([done, new Promise((k) => { t = setTimeout(k, 250); })]); clearTimeout(t);
    if (r && !r.e) return r.v;
    const { targetInfos } = await s.b.cdp.send('Target.getTargets');
    if (!targetInfos.some((x) => x.targetId === pop) || (r && /session with given id not found/i.test(r.e.message))) throw Object.assign(new Error('that pop-up closed'), { popGone: true });
    if (r) throw r.e;
  }
}
const toMain = () => { if (S) { S.pop = null; S.session = S.main; } };

async function start(site, { width = 420, height = 760 } = {}) {
  if (!enabled()) throw new Error('logins are switched off on the server');
  const url = toUrl(site); if (!url) throw new Error("that isn't a web address I can open");
  const persona = personaFor(url), br = B();
  if (S && S.persona !== persona) await finish({ save: false });
  let b; const was = br._browsers && br._browsers.get(persona);
  if (was && was.busy && !(S && S.b === was)) throw new Error('a persona is using that browser right now; try again in a minute');
  try { b = await br.browserFor(persona); await b.cdp.send('Browser.getVersion'); }
  catch (e) { // a hosted browser that won't open must not end it: the server's own Chrome is next
    console.error(`live login failed: the first browser didn't open (${e.message}); trying the server's own`);
    br.closeBrowser(persona);
    try { b = await br.browserFor('site-login'); await b.cdp.send('Browser.getVersion'); } catch (e2) { throw new Error(`neither browser would open. Hosted: ${e.message.slice(0, 160)}. The server's own: ${e2.message.slice(0, 160)}`); }
  }
  b.busy = true;
  S = { persona: b.persona || persona, b, session: b.session, main: b.session, tabs: new Map(), at: Date.now(), view: { width: clamp(width, 360, 1280), height: clamp(height, 480, 1000) }, site: hostOf(url) };
  watch(); await size();
  const nav = await send('Page.navigate', { url });
  if (nav && nav.errorText) throw new Error(/HTTP_RESPONSE_CODE/.test(nav.errorText) ? `${S.site} refused the server's browser just now (usually too many requests from this address). Wait 15 minutes and try once more` : `the site didn't open (${nav.errorText})`);
  return state();
}
const clamp = (n, a, z) => Math.min(z, Math.max(a, Math.round(Number(n) || a)));
const size = () => send('Emulation.setDeviceMetricsOverride', { ...S.view, deviceScaleFactor: 1, mobile: false }).catch(() => {});
let timer = null;
function watch() { clearInterval(timer); timer = setInterval(() => { if (!S) return clearInterval(timer); if (Date.now() - S.at > IDLE) finish({ save: false }).catch(() => {}); }, 30e3); if (timer.unref) timer.unref(); }
const need = () => { if (!S) throw Object.assign(new Error('no browser is open; pick the site again'), { status: 409 }); S.at = S.b.lastUsed = Date.now(); };
// "Continue with Google" opens a second window: follow the newest one, and come back when it closes.
async function follow() {
  const { targetInfos } = await S.b.cdp.send('Target.getTargets'), pages = targetInfos.filter((t) => t.type === 'page');
  if (!S.first) { S.first = new Set(pages.map((t) => t.targetId)); return; }
  const pop = pages.filter((t) => !S.first.has(t.targetId)).pop(), want = pop ? pop.targetId : null;
  if (want === (S.pop || null)) return;
  S.pop = want;
  if (!want) { S.session = S.main; return; }
  try { S.session = (await S.b.cdp.send('Target.attachToTarget', { targetId: want, flatten: true })).sessionId; await size(); }
  catch (e) { toMain(); if (!/no target with given id/i.test(e.message)) throw e; } // it closed before it could be shown
}
async function frame() {
  need(); await follow();
  const shot = () => send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
  const { data } = await shot().catch((e) => { if (!e.popGone) throw e; toMain(); return shot(); });
  return Buffer.from(data, 'base64');
}
async function state() {
  need(); const r = await send('Runtime.evaluate', { expression: '({u:location.href,t:document.title,f:(e=>!!e&&(/^(input|textarea|select)$/i.test(e.tagName)||e.isContentEditable))(document.activeElement),p:!!document.activeElement&&document.activeElement.type==="password"})', returnByValue: true }).catch(() => null);
  const v = (r && r.result && r.result.value) || {}; return { open: true, site: S.site, url: String(v.u || '').slice(0, 300), title: String(v.t || '').slice(0, 120), typing: !!v.f, secret: !!v.p, ...S.view };
}
function act(a) { const run = chain.then(() => act0(a || {})).catch((e) => { if (!e.popGone) throw e; toMain(); return { ok: true }; }); chain = run.catch(() => {}); return run; } // in the order he did them
async function act0(a) {
  need();
  if (a.t === 'tap') {
    const x = clamp(a.x, 0, S.view.width), y = clamp(a.y, 0, S.view.height);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
  } else if (a.t === 'text') await send('Input.insertText', { text: String(a.text || '').slice(0, 2000) });
  else if (a.t === 'clear') await send('Runtime.evaluate', { expression: '(e=>{if(e&&e.select)e.select();else document.execCommand("selectAll")})(document.activeElement)' }).then(() => B().press({ ...S.b, session: S.session }, 'Backspace'));
  else if (a.t === 'key') await B().press({ ...S.b, session: S.session }, a.key);
  else if (a.t === 'scroll') await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: S.view.width / 2, y: S.view.height / 2, deltaX: 0, deltaY: clamp(a.dy, -3000, 3000) });
  else if (a.t === 'back') await send('Runtime.evaluate', { expression: 'history.back()' });
  else if (a.t === 'reload') await send('Page.reload');
  else throw Object.assign(new Error('unknown action'), { status: 400 });
  return { ok: true };
}
// Done: every persona has it. Closed without Done (or left alone 8 min): nothing is shared.
async function finish({ save = true } = {}) {
  if (!S) return { ok: true, saved: 0 };
  const s = S, br = B(); let saved = 0; clearInterval(timer);
  try {
    if (save) {
      const { cookies = [] } = await s.b.cdp.send('Storage.getCookies', {}), base = s.site.split('.').slice(-2).join('.');
      saved = cookies.filter((c) => String(c.domain).replace(/^\./, '').endsWith(base)).length;
      if (!saved) throw new Error(`${s.site} left no login behind, so there is nothing to share yet. Finish signing in, then tap Done`);
      await br.saveJar(s.b);
      for (const [id, o] of (br._browsers || new Map())) if (o !== s.b) await br.loadJar(o.cdp).catch((e) => console.error(`live login failed: ${id}'s open browser: ${e.message}`));
      for (const d of ['instagram', 'youtube']) if (s.site.includes(d) || (d === 'youtube' && /google/.test(s.site))) await Promise.resolve().then(() => require('./siteLogins').saveCookies(d, cookies)).catch((e) => console.error(`live login failed: ${d} downloads: ${e.message}`));
      let l = {}; try { l = JSON.parse(await getSetting(KEY, '{}')) || {}; } catch { l = {}; }
      l[s.site] = Date.now(); await setSetting(KEY, JSON.stringify(l));
    } else await s.b.cdp.send('Page.navigate', { url: 'about:blank' }, s.main).catch(() => {});
  } catch (e) { if (save) { watch(); throw e; } } // still open: he can carry on
  S = null; s.b.busy = false; br.closeBrowser(s.persona);
  return { ok: true, saved, site: s.site };
}
async function list() { let l = {}; try { l = JSON.parse(await getSetting(KEY, '{}')) || {}; } catch { l = {}; } return Object.entries(l).map(([site, at]) => ({ site, at })).sort((a, b) => b.at - a.at); }

// ---- the way in from Telegram
const once = new Map(), passes = new Map();
function link(site) { const c = crypto.randomBytes(24).toString('base64url'); once.set(c, Date.now() + 10 * 60e3); return `${String(process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '')).replace(/\/+$/, '')}/logins#once=${c}${site ? `&site=${encodeURIComponent(site)}` : ''}`; }
function redeem(c) { const t = once.get(String(c)); once.delete(String(c)); if (!t || t < Date.now()) return null; const p = `login_${crypto.randomBytes(24).toString('base64url')}`; passes.set(p, Date.now() + 30 * 60e3); return p; }
const passOk = (p) => { const t = passes.get(String(p)); if (t && t > Date.now()) return true; passes.delete(String(p)); return false; };
const TAGS = new Set(['LOGIN_LINK', 'LOGINS']);
async function tag(name, arg, { asked = '' } = {}) {
  const l = await list(), when = (t) => new Date(t).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
  if (name === 'LOGINS') return `LOGINS he made himself: ${l.map((x) => `${x.site} (${when(x.at)})`).join(', ') || 'none yet'}. A site can end one whenever it likes; if you land on a sign-in page, it did.`;
  if (!enabled()) return 'LOGIN_LINK: switched off on the server.';
  if (!require('./intentJudge').his(asked)) return 'LOGIN_LINK: only on his own message.';
  if (arg && !toUrl(arg)) return `LOGIN_LINK: "${arg}" isn't a site I can open.`;
  const u = link(arg); if (!/^https:/.test(u)) return "LOGIN_LINK: the server doesn't know its own web address (PUBLIC_URL), so there is no link.";
  await (deps && deps.dm ? deps.dm(u, arg) : require('./telegram').botFor('ara').sendMessage(require('./telegram').OWNER_ID, `🔐 Sign in to ${arg || 'any site'} here. It works once, for 10 minutes:\n${u}`, { voice: false, log: false })); // voice: a link can't be read aloud; log: a sign-in link is never kept in a chat history
  if (!(deps && deps.dm)) await require('./telegram').logOwn('ara', require('./telegram').OWNER_ID, `🔐 I sent him my one-time link to sign in to ${arg || 'a site'} with his own hands, so I can do what he asked there. (The link itself isn't kept.)`).catch(() => {});
  return `LOGIN_LINK: ✓ the link is in his chat with A.R.A.: he taps it, signs in to ${arg || 'the site he picks'} himself in your browser, and taps Done. Don't write the link or ask for his password.`;
}
const TOOL = ' - [LOGIN_LINK: instagram, or any site] — he wants to log you in somewhere, or a site needs HIM to sign in: he gets a one-time link, sees your browser live and signs in with his own hands; you never see the password. Any site. In the game it is the Logins app on his phone. [LOGINS] — which sites he has signed you in to.';

// ---- the page and its API
function router(auth) {
  const express = require('express'), r = express.Router(), json = express.json({ limit: '64kb' });
  r.use((q, s, n) => { s.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src blob:; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self'" }); n(); });
  const file = (f, type) => (q, s) => s.type(type).send(fs.readFileSync(path.join(__dirname, 'logins', f), 'utf8'));
  r.get('/', file('index.html', 'html')); r.get('/app.js', file('app.js', 'js'));
  r.post('/api/once', json, (q, s) => { const p = redeem(q.body && q.body.code); return p ? s.json({ pass: p }) : s.status(403).json({ error: 'That link was already used or ran out. Ask for a new one.' }); });
  const guard = (q, s, n) => (passOk(String(q.get('authorization') || '').replace(/^Bearer\s+/i, '')) ? n() : auth(q, s, n));
  const go = (what, fn) => async (q, s) => { try { await fn(q, s); } catch (e) { if (!e.status) console.error(`live login failed: ${what}: ${e.message}`); s.status(e.status || 500).json({ error: e.message }); } };
  r.get('/api/list', guard, go('list', async (q, s) => s.json({ items: await list(), known: Object.keys(KNOWN).filter((k) => k !== 'twitter'), open: S ? S.site : null })));
  r.post('/api/start', guard, json, go('start', async (q, s) => s.json(await start(q.body.site, q.body))));
  r.get('/api/frame', guard, go('frame', async (q, s) => s.type('jpeg').send(await frame())));
  r.get('/api/state', guard, go('state', async (q, s) => s.json(await state())));
  r.post('/api/do', guard, json, go('do', async (q, s) => s.json(await act(q.body)))); // the words he types are never in a log line
  r.post('/api/done', guard, json, go('done', async (q, s) => s.json(await finish({ save: !(q.body && q.body.cancel) }))));
  return r;
}
module.exports = { enabled, toUrl, personaFor, start, frame, state, act, finish, list, link, redeem, passOk, tag, TAGS, TOOL, router, KNOWN, _setDeps: (x) => { deps = x; S = null; } };
