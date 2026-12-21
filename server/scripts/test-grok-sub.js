// A.R.A.'s Grok subscription (server/grokSub.js + llm.js): device-code login, refresh, subscription ONLY (the paid
// key is never used, 2026-12-21), measurement, masking. All HTTP mocked.
const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const settings = {}; const sent = [];
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings && settings[k] !== undefined ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; } });
stub('telegram.js', { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (id, t) => { sent.push(t); } }) });
process.env.XAI_API_KEY = 'xai-KEYKEYKEYKEY1234';
delete process.env.GROK_SUB;
const G = require('../grokSub');
const llm = require('../llm');
const errs = []; const origErr = console.error; console.error = (...a) => { errs.push(a.join(' ')); };

const calls = []; let handler;
const resp = (status, json) => ({ ok: status < 400, status, text: async () => JSON.stringify(json), json: async () => json });
const f = async (url, opt = {}) => { calls.push({ url, h: opt.headers || {}, body: opt.body }); return handler(url, opt); };
G._setFetch(f); global.fetch = f; // llm.js's key path uses global fetch
const ok = (t = 'hi') => resp(200, { choices: [{ message: { content: t } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const isSub = (c) => /Bearer ACC/.test(c.h.authorization || '');
const isKey = (c) => /Bearer xai-KEY/.test(c.h.authorization || '');
const usage = () => JSON.parse(settings.grok_usage || '{"days":{}}');
const today = () => Object.values(usage().days)[0] || {};
const reset = () => { calls.length = 0; errs.length = 0; };
const msgs = [{ role: 'user', content: 'hello' }];

(async () => {
  // 1. not logged in: nothing goes out at all (the paid key is set in the env and must never be used), and it says why
  handler = () => ok('from key');
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true, job: 'ara turn' }), /not logged in/);
  assert.strictEqual(calls.length, 0);
  assert.ok(errs.some((e) => /grok sub failed: .*not logged in/.test(e)));
  await G._flush();
  assert.ok(!today().key, 'no paid call');
  G._setSleep(async () => {}); // the capacity wait

  // 2. device-code login: request goes to auth.x.ai with the Grok CLI client, link + code to him as text, tokens saved, confirmation sent
  reset();
  let polls = 0;
  handler = (url, opt) => {
    if (url === G.DEVICE_URL) return resp(200, { device_code: 'DEVCODE1234567890', user_code: 'ABCD-1234', verification_uri: 'https://x.ai/device', verification_uri_complete: 'https://x.ai/device?c=ABCD-1234', expires_in: 600, interval: 2 });
    if (url === G.TOKEN_URL) { polls++; return polls === 1 ? resp(400, { error: 'authorization_pending' }) : resp(200, { access_token: 'ACC1_0123456789abcdef', refresh_token: 'REF1_0123456789abcdef', expires_in: 3600 }); }
    throw new Error('unexpected ' + url);
  };
  const r = await G.tag('GROK_LOGIN', '', { persona: 'ara' });
  assert.ok(/went to him on Telegram/.test(r) && !/ABCD-1234|DEVCODE/.test(r), 'receipt never carries the code');
  assert.ok(sent.some((t) => /ABCD-1234/.test(t) && /x\.ai\/device/.test(t)));
  const dev = new URLSearchParams(calls[0].body);
  assert.strictEqual(dev.get('client_id'), G.CLIENT_ID); assert.ok(/offline_access/.test(dev.get('scope')));
  await new Promise((res) => setTimeout(res, 7000)); // two polls (2 s, then pending, then 2 s)
  G._stopPoll();
  assert.ok(settings.grok_sub && JSON.parse(settings.grok_sub).access === 'ACC1_0123456789abcdef');
  assert.ok(sent.some((t) => /logged in to your Grok subscription/.test(t)));
  assert.ok(!sent.some((t) => /ACC1_|REF1_/.test(t)), 'tokens never sent to him');

  // 3. logged in: subscription is used first, key untouched
  reset();
  handler = (url, opt) => (isSub({ h: opt.headers }) ? ok('from sub') : resp(500, {}));
  assert.strictEqual(await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true, job: 'ara script' }), 'from sub');
  assert.strictEqual(calls.length, 1); assert.ok(/\/v1\/chat\/completions$/.test(calls[0].url) && isSub(calls[0]));
  await G._flush();
  assert.strictEqual(today().subscription.ok, 1);
  assert.strictEqual(usage().lastOk.job, 'ara script');

  // 4. 401 -> one refresh -> retry on the subscription
  reset();
  let n = 0;
  handler = (url, opt) => {
    if (url === G.TOKEN_URL) { assert.strictEqual(new URLSearchParams(opt.body).get('grant_type'), 'refresh_token'); return resp(200, { access_token: 'ACC2_0123456789abcdef', expires_in: 3600 }); }
    n++; return /ACC2_/.test(opt.headers.authorization) ? ok('after refresh') : resp(401, { error: 'expired' });
  };
  assert.strictEqual(await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true }), 'after refresh');
  assert.strictEqual(JSON.parse(settings.grok_sub).refresh, 'REF1_0123456789abcdef', 'refresh token kept when the reply has none');

  // 5. token about to expire is refreshed BEFORE the call
  const t = JSON.parse(settings.grok_sub); t.expires_at = Date.now() + 1000; settings.grok_sub = JSON.stringify(t);
  reset();
  handler = (url, opt) => (url === G.TOKEN_URL ? resp(200, { access_token: 'ACC3_0123456789abcdef', expires_in: 3600 }) : ok('fresh'));
  await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true });
  assert.strictEqual(calls[0].url, G.TOKEN_URL);

  // 6. 403 on the subscription: the call fails (never the key), logged for the sentinel, refusal kept word for word, token masked
  reset();
  handler = () => resp(403, { error: 'The caller does not have permission to execute the specified operation. Bearer ACC3_0123456789abcdef' });
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true, job: 'ara turn' }), (e) => e.status === 403 && !/ACC3_/.test(e.message));
  assert.ok(calls.length === 1 && !calls.some(isKey));
  assert.ok(errs.some((e) => /^grok sub failed: 403 .*The caller does not have permission/.test(e)), errs.join('|'));
  assert.ok(!errs.join('').includes('ACC3_0123456789abcdef'));
  await G._flush();
  assert.strictEqual(usage().lastRefusal.status, 403);
  assert.ok(!JSON.stringify(usage()).includes('ACC3_0123456789abcdef'));

  // 7. xAI at capacity (429 / 503): one more try on the subscription; still full, a timeout or no network = it fails, no key
  let k = 0;
  reset(); handler = () => (k++ ? ok('second try') : resp(429, { error: 'at capacity' }));
  assert.strictEqual(await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false }), 'second try');
  assert.ok(calls.length === 2 && calls.every(isSub));
  reset(); handler = () => resp(503, { error: 'full' });
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false }), /xai 503/);
  assert.ok(calls.length === 2 && !calls.some(isKey));
  reset(); handler = () => { throw new Error('The operation was aborted due to timeout'); };
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false }), /timeout/);
  assert.strictEqual(calls.length, 1, 'a timeout is not run again');

  // 8. EVERY xAI CALLER uses the subscription, flag or not; other providers never do
  reset(); handler = () => ok('plain');
  await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false });          // W.O.K.E. / ANDREW / council-style, no flag
  await llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: true });
  await llm.openaiCompatText('xai', 'grok-4', msgs, 100);
  assert.ok(calls.length === 3 && calls.every(isSub) && calls.every((c) => !isKey(c)), 'no flag -> still subscription first');
  reset(); handler = () => ok('oa');
  process.env.OPENAI_API_KEY = 'sk-test';
  await llm.openaiCompatText('openai', 'gpt-4o', msgs, 100, { sub: true });
  assert.ok(/api\.openai\.com/.test(calls[0].url) && !/ACC/.test(calls[0].h.authorization));
  delete process.env.OPENAI_API_KEY;
  // 8b. /responses searches (xSearch, grokFallback with search): subscription only
  const rok = (t) => resp(200, { output: [{ type: 'message', content: [{ type: 'output_text', text: t }] }], usage: { input_tokens: 7, output_tokens: 3 } });
  const prevN = Object.values(usage().days)[0].subscription.ok;
  reset(); handler = (u, o) => rok(isSub({ h: o.headers }) ? 'x from sub' : 'x from key');
  assert.strictEqual(await llm.xSearch('sys', 'what is up', { web: true, job: 'woke read' }), 'x from sub');
  assert.ok(/\/v1\/responses$/.test(calls[0].url) && calls.length === 1 && isSub(calls[0]));
  const sent1 = JSON.parse(calls[0].body); assert.ok(sent1.tools.some((t) => t.type === 'x_search') && sent1.tools.some((t) => t.type === 'web_search'));
  await G._flush(); assert.strictEqual(usage().lastOk.job, 'woke read');
  reset(); handler = () => resp(403, { error: 'no x_search on this plan' });
  await assert.rejects(llm.xSearch('sys', 'q'), /403 .*no x_search/);
  assert.ok(calls.length === 1 && isSub(calls[0]));
  // 2026-12-21: six timed-out X searches were run again on the paid key (1.2M tokens). Never again.
  reset(); handler = () => { throw new Error('The operation was aborted due to timeout'); };
  await assert.rejects(llm.xSearch('sys', 'q'), /timeout/);
  assert.ok(calls.length === 1 && !calls.some(isKey));
  // a 400 (model gone) moves to the backup model, on the subscription
  reset(); handler = (u, o) => (JSON.parse(o.body).model === 'grok-4' ? rok('b sub') : resp(400, { error: 'model' }));
  assert.strictEqual(await llm.xSearch('sys', 'q'), 'b sub');
  assert.ok(calls.length === 2 && calls.every(isSub));
  // the Grok last resort of claudeText / T.A.L.O.N.: the search path goes on /responses via the subscription too
  const mod = require('fs').readFileSync(path.join(root, 'llm.js'), 'utf8');
  assert.ok(/responsesText\(body, \{ job: 'grok fallback search' \}\)/.test(mod));
  reset(); handler = () => rok('');
  await assert.rejects(llm.xSearch('sys', 'q'), /empty reply/);
  // 8c. vision (xai) and the council use the subscription first
  reset(); handler = (u, o) => ok(isSub({ h: o.headers }) ? 'sees sub' : 'sees key');
  const vision = require('../vision');
  assert.strictEqual(await vision.lookAtImages([{ mime: 'image/png', data: Buffer.from('x') }], 'what'), 'sees sub');
  assert.ok(isSub(calls[0]) && /chat\/completions/.test(calls[0].url));
  reset(); handler = () => resp(429, { error: 'pool' });
  await assert.rejects(vision.lookAtImages([{ mime: 'image/png', data: Buffer.from('x') }], 'what'));
  assert.ok(calls.length && !calls.some(isKey));
  try {
    const council = require('../councilMeeting');
    if (council._openaiCompatText) { reset(); handler = () => ok('council sub'); assert.strictEqual(await council._openaiCompatText('xai', 'grok-4', 's', 'u', 50), 'council sub'); assert.ok(isSub(calls[0])); }
  } catch (e) { if (e.code === 'ERR_ASSERTION') throw e; }
  // source-level: council, proxy and voice socket go through grokSub
  for (const [f, re] of [['councilMeeting.js', /subChat/], ['routes/ai.js', /xaiViaSubscription/], ['araVoice.js', /G\.accessToken/]]) assert.ok(re.test(require('fs').readFileSync(path.join(root, f), 'utf8')), f);
  // the realtime probe / status text lists the right thing
  assert.ok(G.TAGS.has('GROK_PROBE'));
  const probeOut = await (handler = (u, o) => (/responses/.test(u) ? resp(403, { error: 'Grok CLI tokens cannot use x_search' }) : ok('ok')), G.tag('GROK_PROBE', '', { persona: 'ara' }));
  assert.ok(/\/responses \+ x_search: ✗ 403 .*cannot use x_search/.test(probeOut) && /chat completions: ✓/.test(probeOut), probeOut);
  assert.ok(/only J\.A\.R\.V\.I\.S\. and A\.R\.A\./.test(await G.tag('GROK_PROBE', '', { persona: 'woke' })));

  // 9. kill switch
  process.env.GROK_SUB = 'off'; reset(); handler = () => ok('k');
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true }), /GROK_SUB=off/);
  assert.strictEqual(calls.length, 0); delete process.env.GROK_SUB;

  // 10. tags: only J.A.R.V.I.S. / A.R.A.; status never shows a token; quoted talk about it triggers nothing (tags only)
  assert.ok(/only J\.A\.R\.V\.I\.S\. and A\.R\.A\./.test(await G.tag('GROK_LOGIN', '', { persona: 'selene' })));
  const st = await G.tag('GROK_STATUS', '', { persona: 'jarvis' });
  assert.ok(/Logged in/.test(st) && /Last subscription refusal/.test(st) && /403/.test(st) && !/ACC\d_|REF1_/.test(st));
  assert.ok(/subscription only/.test(st) && /not used by the server/.test(st), 'status says the key is gone');
  assert.ok(G.TAGS.has('GROK_LOGIN') && G.TAGS.has('GROK_STATUS') && !G.TAGS.has('GROK'));
  // scrub
  assert.ok(!G.scrub('Authorization: Bearer abcdefghijklmnop1234 and access_token=zzzzzzzzzzzzzzzz9').match(/abcdefghijklmnop|zzzzzzzzzz/));

  // 11. a dead refresh token (400) is reported, and no key answers for it
  settings.grok_sub = JSON.stringify({ access: 'x', refresh: 'DEADREFRESH123456', expires_at: 1 });
  reset(); handler = (url) => (url === G.TOKEN_URL ? resp(400, { error: 'invalid_grant' }) : ok('key again'));
  await assert.rejects(llm.chatAs('xai', 'grok-4', 'sys', msgs, { fallback: false, sub: true }), /refresh 400/);
  assert.ok(!calls.some(isKey));
  assert.ok(errs.some((e) => /grok sub failed: 400/.test(e)));
  assert.ok(/invalid_grant/.test(await G.tag('GROK_STATUS', '', { persona: 'ara' })));

  // 12. source: nothing on the server or in the phone's call code can reach Grok with a paid key
  const fs = require('fs'); const strip = (x) => x.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (/node_modules|scripts|site-/.test(e.name) ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : /\.js$/.test(e.name) ? [path.join(dir, e.name)] : []));
  for (const file of walk(root)) assert.ok(!/XAI_API_KEY/.test(strip(fs.readFileSync(file, 'utf8'))), `${file} still reads the paid Grok key`);
  const app = path.join(root, '..', 'src');
  for (const file of ['services/realtimeVoice.js', 'services/labVoice.js', 'screens/CommandScreen.js']) {
    const src = fs.readFileSync(path.join(app, file), 'utf8');
    assert.ok(/grokLiveToken/.test(src) && !/keys\??\.grok/.test(src), `${file} opens the call on the subscription`);
  }
  assert.ok(/if\(be\)routes\.push[^\n]*\n\s*else if\(localKey\)/.test(fs.readFileSync(path.join(app, 'services/aiService.js'), 'utf8')), 'server linked = no key route');

  console.error = origErr;
  console.log('test-grok-sub: ok');
  process.exit(0);
})().catch((e) => { console.error = origErr; console.error(e && e.stack || e); process.exit(1); });
