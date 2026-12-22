// node server/scripts/test-open-site.js — [OPEN_SITE] opens any public site and tells the truth about it (owner, 2026-12-22).
const assert = require('assert'); process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:9/x';
process.env.OPEN_SITE_TRIES_MS = '40,40,40'; const O = require('../openSite');
const R = (status, body = '', h = {}) => new Response(status >= 300 && status < 400 ? null : body, { status, headers: { 'content-type': 'text/html', ...h } });
const long = `<title>Fundraiser &amp; hope</title><script>SECRET()</script><p>${'Bringing hope. '.repeat(40)}</p>`;
const web = { 'https://gofund.me/a': () => R(301, '', { location: 'https://www.gofundme.com/f/x' }), 'https://www.gofundme.com/f/x': () => R(200, long), 'https://gone.com/': () => R(404, 'nope'), 'https://guard.com/': () => R(403, 'x'),
  'https://shell.com/': () => R(200, '<title>App</title><div id=root></div>'), 'https://in.com/': () => R(302, '', { location: 'http://10.0.0.5/admin' }), 'https://wall.com/': () => R(403, '<title>Just a moment...</title>'), 'https://down.com/': () => { throw Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNRESET' } }); }, 'https://loop.com/': () => R(302, '', { location: '/' }) };
let used = [], page = { url: 'https://guard.com/', title: 'Guard', text: 'Welcome in. '.repeat(30), shot: Buffer.from('j') };
let hangs = 0; const hang = (o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
O._setDeps({ fetch: async (u, o) => (hangs-- > 0 ? hang(o) : web[u]()), lookup: async (h) => { if (h === 'nowhere.zz') throw Object.assign(new Error('x'), { code: 'ENOTFOUND' }); return [{ address: /inside\.com|replit/.test(h) ? '192.168.1.4' : '93.184.216.34' }]; }, chrome: async (u) => { used.push(u); if (page instanceof Error) throw page; return { ...page, url: u }; } });
(async () => {
  let r = await O.open('gofund.me/a'); assert.strictEqual(r.ok, true); assert.match(r.text, /OPENS: yes, it lands on https:\/\/www\.gofundme\.com/); assert.match(r.text, /Fundraiser & hope/); assert.ok(!/SECRET/.test(r.text)); assert.strictEqual(used.length, 0, 'no browser needed');
  r = await O.open('https://guard.com/'); assert.ok(r.ok && used.length === 1, 'refused the plain way: the real browser opens it');
  r = await O.open('https://shell.com/'); assert.ok(r.ok && used.length === 2 && /Welcome in/.test(r.text), 'an app page is read in the browser');
  r = await O.open('https://gofund.me/a | show'); assert.ok(r.media.length === 1 && r.media[0].buffer, 'a picture when he wants one');
  r = await O.open('https://gone.com/'); assert.strictEqual(r.ok, false); assert.match(r.text, /DOES NOT OPEN: page not found/);
  r = await O.open('nowhere.zz'); assert.match(r.text, /DOES NOT OPEN: there is no site/); r = await O.open('https://loop.com/'); assert.match(r.text, /circle/);
  page = { title: 'Just a moment...', text: 'Verify you are human', shot: Buffer.from('j') }; r = await O.open('https://wall.com/ | show'); assert.strictEqual(r.ok, null); assert.match(r.text, /COULD NOT TELL/); assert.strictEqual(r.media.length, 0);
  page = new Error('Chrome went away'); r = await O.open('https://down.com/'); assert.strictEqual(r.ok, false); assert.match(r.text, /DID NOT OPEN just now/); r = await O.open('https://shell.com/'); assert.strictEqual(r.ok, true, 'it answered: it opens');
  web['https://his-app.replit.app/preview/empire/518/'] = () => R(200, long); r = await O.open('https://his-app.replit.app/preview/empire/518/'); assert.strictEqual(r.ok, true, 'his own previews');
  page = new Error('net::ERR_SSL_VERSION_OR_CIPHER_MISMATCH'); r = await O.open('https://down.com/'); assert.match(r.text, /certificate/);
  hangs = 2; r = await O.open('https://gofund.me/a'); assert.strictEqual(r.ok, true, 'hung twice, then answered'); page = new Error('Page.navigate timed out');
  hangs = 99; page = { title: '502 Bad Gateway', text: '502 Bad Gateway', shot: Buffer.from('j') }; r = await O.open('https://gofund.me/a | show'); assert.strictEqual(r.ok, false); assert.match(r.text, /DID NOT OPEN just now: the site answered with its own error page/); assert.strictEqual(r.media.length, 0);
  page = { title: 'Oops', text: 'z'.repeat(900), status: 404 }; r = await O.open('https://gofund.me/a'); assert.match(r.text, /page not found/); page = { title: 'Our 404 day parade', text: 'Come to the parade. '.repeat(60), status: 200 }; assert.strictEqual((await O.open('https://gofund.me/a')).ok, true); page = new Error('Page.navigate timed out');
  hangs = 99; r = await O.open('https://gofund.me/a'); assert.strictEqual(r.ok, null); assert.match(r.text, /COULD NOT TELL: the site never answered[\s\S]*It did open from here at \d+:\d\d [AP]M ET/); r = await O.open('https://guard.com/x'); assert.strictEqual(r.ok, null); assert.ok(!/did open/.test(r.text)); hangs = 0;
  web['https://busy.com/'] = () => R(503, ''); page = new Error('net::ERR_HTTP_RESPONSE_CODE_FAILURE'); r = await O.open('https://busy.com/'); assert.strictEqual(r.ok, false); assert.match(r.text, /answered with an error \(503\)/);
  const n = used.length; for (const u of ['http://127.0.0.1:3000/', 'http://localhost/', 'http://169.254.169.254/x', 'https://inside.com/', 'https://in.com/', 'file:///etc/passwd', 'http://[::1]/', 'http://x.replit.app:8080/', 'https://a.replit.app.evil.internal/', 'http://db.internal/']) { r = await O.open(u); assert.strictEqual(r.ok, false, u); assert.ok(!/OPENS: yes/.test(r.text), u); } assert.strictEqual(used.length, n, 'private addresses never reach the browser');
  r = await O.open('https://a.com/magic?token=abcdef123456'); assert.match(r.text, /NOT opened/);
  // it is in his tools, his jobs know it, and a question from him does not switch it off
  assert.match(require('../browserAgent').BROWSE_TOOLS, /\[OPEN_SITE: link\]/); const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.ok(!/QUESTION_BLOCKS = new Set\([^)]*OPEN_SITE/.test(src));
  const sink = { notes: [], warnings: [], confirms: [], media: [] }; const out = await require('../personaRuntime').runInjections('[OPEN_SITE: https://gofund.me/a]', 'jarvis', { depth: 0, sink, asked: 'does the donation link open?', chain: ['jarvis'] }); assert.match(out, /OPENS: yes/);
  const RT = require('../personaRuntime'); assert.match(await RT.runInjections('[OPEN_SITE: https://gofund.me/a]', 'ara', { depth: 0, sink, asked: 'does it open?', chain: ['ara'] }), /OPENS: yes/); assert.match(RT.araToolsFor([]), /\[OPEN_SITE: link\]/, 'A.R.A. has it on every message');
  console.log('open site: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
