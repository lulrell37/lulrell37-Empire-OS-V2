// node server/scripts/test-live-login.js — he signs a persona in himself (server/liveLogin.js): the real page, in a real Chrome, against a
// local site with a password and a pop-up; plus who may open it. Skips the browser part only when no Chrome is on this machine.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x'; process.env.SYNC_TOKEN = 'srv'; process.env.PUBLIC_URL = 'https://empire.test'; delete process.env.BROWSER_WS_URL;
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'); process.env.BROWSER_PROFILES = fs.mkdtempSync(path.join(os.tmpdir(), 'login-'));
const chrome = process.env.CHROME_PATH || ['/repl/tools/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x)); if (chrome) process.env.CHROME_PATH = chrome;
const store = {}, ss = require('../syncStore'); ss.getSetting = async (k, d) => (k in store ? store[k] : d); ss.setSetting = async (k, v) => { store[k] = v; };
const L = require('../liveLogin'), B = require('../browserAgent'), express = require('express');
const logs = []; for (const k of ['log', 'warn', 'error']) { const o = console[k]; console[k] = (...a) => { logs.push(a.join(' ')); o(...a); }; }
(async () => {
  for (const [a, b] of [['instagram', 'https://www.instagram.com/accounts/login/'], ['etsy.com', 'https://etsy.com/'], ['https://a.co/x?y=1', 'https://a.co/x?y=1'], ['my bank.com', 'https://mybank.com/'], ['somesite', 'https://somesite.com/']]) assert.strictEqual(L.toUrl(a), b);
  for (const a of ['', 'file:///etc/passwd', 'javascript:alert(1)', 'http://127.0.0.1', 'http://169.254.169.254/x', 'http://localhost:3000', 'http://[::1]/', 'https://u:p@a.co', 'http://db.internal']) assert.strictEqual(L.toUrl(a), '', a);
  assert.strictEqual(L.personaFor('https://www.instagram.com/x'), 'site-instagram'); assert.strictEqual(L.personaFor('https://notinstagram.com'), 'login');
  // the way in
  let dm = []; L._setDeps({ dm: async (u) => dm.push(u), local: true });
  assert(/only on his own/.test(await L.tag('LOGIN_LINK', 'etsy', { asked: '' })) && !dm.length);
  const r = await L.tag('LOGIN_LINK', 'etsy', { asked: 'log you in to etsy' }); assert(/✓/.test(r) && !r.includes('once=')); const code = /once=([\w-]+)/.exec(dm[0])[1];
  const app = express(); app.use('/logins', L.router(require('../auth')));
  let got = null; app.use('/shop', express.urlencoded({ extended: false }));
  app.get('/shop', (q, s) => s.send('<title>Shop</title><body style="margin:0"><form method=post action=/shop/in><input name=u style="position:absolute;left:20px;top:40px;width:200px;height:30px"><input name=p type=password style="position:absolute;left:20px;top:100px;width:200px;height:30px"><button style="position:absolute;left:20px;top:160px;width:100px;height:30px">In</button></form><button onclick="window.open(\'/shop/pop\')" style="position:absolute;left:20px;top:220px;width:100px;height:30px">Google</button>'));
  app.get('/shop/pop', (q, s) => s.send('<title>Popup</title><button onclick="window.close()" style="position:absolute;left:0;top:0;width:200px;height:200px">close</button>'));
  app.post('/shop/in', (q, s) => { got = q.body; s.cookie('sess', 'abc', { httpOnly: true, maxAge: 9e7 }); s.send('<title>Welcome</title>hi'); });
  const srv = await new Promise((r) => { const x = app.listen(0, '127.0.0.1', () => r(x)); }), O = `http://127.0.0.1:${srv.address().port}`;
  const f = (p, key, body) => fetch(`${O}/logins${p}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  for (const p of ['/api/list', '/api/frame', '/api/state']) assert.strictEqual((await f(p, 'nope')).status, 401); for (const p of ['/api/start', '/api/do', '/api/done']) assert.strictEqual((await f(p, '', {})).status, 401);
  assert.strictEqual((await f('/api/list', 'srv')).status, 200); assert.strictEqual((await f('', '')).status, 200); assert(!/srv/.test(await (await f('', '')).text()));
  const pass = (await (await f('/api/once', '', { code })).json()).pass; assert(pass); assert.strictEqual((await f('/api/once', '', { code })).status, 403, 'one use'); assert.strictEqual((await f('/api/list', pass)).status, 200);
  assert.strictEqual((await f('/api/frame', 'srv')).status, 409);
  console.log('PASS only he gets in; only real web addresses open');
  if (!chrome) { console.log('SKIPPED the browser part: no Chrome here'); process.exit(0); }
  const s0 = await f('/api/start', pass, { site: `${O}/shop`, width: 400, height: 600 }); const st = await s0.json(); assert.strictEqual(s0.status, 200, JSON.stringify(st));
  const state = async () => (await f('/api/state', pass)).json(), until = async (fn) => { for (let i = 0; i < 60; i++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; }, act = async (a) => assert.strictEqual((await f('/api/do', pass, a)).status, 200);
  assert(await until(async () => (await state()).title === 'Shop')); const im = Buffer.from(await (await f('/api/frame', pass)).arrayBuffer()); assert(im[0] === 0xff && im[1] === 0xd8 && im.length > 1000, 'a real picture');
  await act({ t: 'tap', x: 100, y: 55 }); await act({ t: 'text', text: 'wrong' }); await act({ t: 'clear' }); await act({ t: 'text', text: 'tarell' }); await act({ t: 'tap', x: 100, y: 115 }); assert((await state()).secret, 'a password box hides what he types'); await act({ t: 'text', text: 'S3cret!pass' });
  await act({ t: 'tap', x: 60, y: 235 }); assert(await until(async () => { await f('/api/frame', pass); return (await state()).title === 'Popup'; }), 'a sign-in pop-up is followed'); const t0 = Date.now(); await act({ t: 'tap', x: 50, y: 50 }); assert(Date.now() - t0 < 10e3, 'a pop-up that closes on his tap never hangs'); assert(await until(async () => { await f('/api/frame', pass); return (await state()).title === 'Shop'; }), 'and back');
  await act({ t: 'tap', x: 60, y: 175 }); assert(await until(async () => got)); assert.deepStrictEqual({ ...got }, { u: 'tarell', p: 'S3cret!pass' });
  assert(await until(async () => (await state()).title === 'Welcome')); const d = await (await f('/api/done', pass, {})).json(); assert(d.saved >= 1, JSON.stringify(d));
  const jar = fs.readFileSync(path.join(process.env.BROWSER_PROFILES, 'shared-cookies.json'), 'utf8'); assert(/"sess"/.test(jar) && !/S3cret/.test(jar)); assert.strictEqual(fs.statSync(path.join(process.env.BROWSER_PROFILES, 'shared-cookies.json')).mode & 0o77, 0);
  const b = await B.browserFor('jarvis'); const { cookies } = await b.cdp.send('Storage.getCookies', {}); assert(cookies.some((c) => c.name === 'sess'), "J.A.R.V.I.S.'s browser is signed in"); B.closeBrowser('jarvis');
  assert(!logs.join('\n').includes('S3cret') && !JSON.stringify(store).includes('S3cret') && !JSON.stringify(store).includes('sess'), 'what he typed is nowhere'); assert.strictEqual((await L.list())[0].site, '127.0.0.1');
  console.log('PASS he signs in with his own hands, pop-up included, and every persona has the login'); console.log('ALL PASS'); for (let i = 0; ; i++) { try { fs.rmSync(process.env.BROWSER_PROFILES, { recursive: true, force: true }); break; } catch (e) { if (i > 100) throw e; await new Promise((z) => setTimeout(z, 100)); } } /* Chrome is still putting its files away */ process.exit(0);
})().catch((e) => { console.error('FAIL', e.stack); try { for (const k of [...B._browsers.keys()]) B.closeBrowser(k); } catch { /* */ } process.exit(1); });
