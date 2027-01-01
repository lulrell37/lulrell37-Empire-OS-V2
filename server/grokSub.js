// A.R.A.'s Grok calls on his X / SuperGrok SUBSCRIPTION instead of the metered XAI_API_KEY (owner, 2026-12-04:
// "go ahead and wire in the subscription. I just paid for it."). Since 2026-12-21 it is the ONLY way to Grok: the metered
// XAI_API_KEY is not read anywhere in the server (see subOnly).
//
// Login = OAuth 2.0 device-code flow, the same one xAI's Grok CLI / Grok Build, Hermes Agent, OpenCode and pi-xai use.
// Endpoints, client id and scope taken from the open-source ports (pi-xai xai-oauth.ts, which cites xai-org/grok-build
// auth/config.rs): device code https://auth.x.ai/oauth2/device/code, token https://auth.x.ai/oauth2/token, public client
// b1a00492-073a-47ea-816f-4c329264a828 (the Grok CLI's own, not a secret). Calls: https://api.x.ai/v1 with the bearer.
//
// We do NOT assume it works: xAI says the subscription's weekly pool covers eligible first-party use, and some
// subscribers get a 403 despite an active plan. Every call is measured (path, status, tokens; app_settings.grok_usage)
// and the last refusal is kept word for word, so [GROK_STATUS] shows what really happened.
//
// Tokens live in app_settings.grok_sub only: never logged, never in a receipt (`scrub`).
const ISSUER = 'https://auth.x.ai';
const DEVICE_URL = `${ISSUER}/oauth2/device/code`;
const TOKEN_URL = `${ISSUER}/oauth2/token`;
const CLIENT_ID = process.env.GROK_OAUTH_CLIENT_ID || 'b1a00492-073a-47ea-816f-4c329264a828';
const SCOPE = 'openid profile email offline_access grok-cli:access api:access conversations:read conversations:write';
const API_BASE = 'https://api.x.ai/v1';
const REFRESH_SKEW_MS = 10 * 60e3;          // refresh when under 10 min left
const KEEP_DAYS = 60;

let fetchFn = (...a) => fetch(...a);
let sleepFn = (ms) => new Promise((r) => setTimeout(r, ms));
const sync = () => require('./syncStore');
const getJ = async (k, d) => { try { return JSON.parse(await sync().getSetting(k, '')) || d; } catch { return d; } };
const setJ = (k, v) => sync().setSetting(k, JSON.stringify(v));

const enabled = () => process.env.GROK_SUB !== 'off';

// Strip anything token-shaped from text that might reach a log, a receipt or him.
function scrub(s, extra = []) {
  let t = String(s == null ? '' : s);
  for (const x of extra) if (x && String(x).length > 8) t = t.split(String(x)).join('[token]');
  return t.replace(/\b(access_token|refresh_token|id_token|device_code)["']?\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]{12,}/gi, '$1=[token]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{12,}/gi, 'Bearer [token]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[token]');
}

const form = (o) => new URLSearchParams(o).toString();
const HDRS = { 'content-type': 'application/x-www-form-urlencoded', 'x-grok-client-surface': 'cli' };

async function post(url, body) {
  const res = await fetchFn(url, { method: 'POST', headers: HDRS, body: form(body), signal: AbortSignal.timeout(30000) });
  const text = await res.text().catch(() => '');
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

// ---- tokens ---------------------------------------------------------------------------------------------
let knownIn = null; // last known login state, for the sync status lines (null = not read yet)
const load = async () => { const t = await getJ('grok_sub', null); knownIn = !!(t && (t.access || t.refresh)); return t; };
async function save(t, prev = {}) {
  const rec = {
    access: t.access_token, refresh: t.refresh_token || prev.refresh || '',
    expires_at: Date.now() + (Number(t.expires_in) || 3600) * 1000,
    obtained_at: prev.obtained_at || Date.now(), refreshed_at: Date.now(),
  };
  await setJ('grok_sub', rec);
  return rec;
}
const loggedIn = async () => { const t = await load(); return !!(t && (t.access || t.refresh)); };

let refreshing = null;
async function refresh(t) {
  if (!t || !t.refresh) throw Object.assign(new Error('no refresh token'), { status: 401 });
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const r = await post(TOKEN_URL, { grant_type: 'refresh_token', client_id: CLIENT_ID, refresh_token: t.refresh });
    if (!r.ok || !r.json || !r.json.access_token) {
      const msg = scrub(r.text || 'no body', [t.refresh, t.access]).slice(0, 300);
      // 400/401 = the grant is dead (revoked / expired): he must log in again. 403 here is usually the plan.
      await noteRefusal(`refresh ${r.status} ${msg}`);
      throw Object.assign(new Error(`xai token refresh ${r.status}: ${msg}`), { status: r.status, dead: [400, 401].includes(r.status) });
    }
    return save(r.json, t);
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// A usable access token, refreshed first when it is about to expire. Null = not logged in.
async function accessToken({ force = false } = {}) {
  let t = await load();
  if (!t || !(t.access || t.refresh)) return null;
  if (force || !t.access || t.expires_at - Date.now() < REFRESH_SKEW_MS) t = await refresh(t);
  return t.access;
}

// ---- login (device code) ----------------------------------------------------------------------------------
let pollTimer = null; let polling = null;
async function tellText(text) {
  try {
    const tg = require('./telegram'); const bot = tg.botFor('ara');
    if (bot && bot.isConfigured() && tg.OWNER_ID) { await bot.sendMessage(tg.OWNER_ID, text); return true; }
  } catch (e) { console.error(`grok sub failed: telegram send: ${scrub(e.message)}`); }
  try { await require('./loud').tellAra(`grok-login:${Date.now()}`, text); } catch {}
  return false;
}

async function startLogin() {
  if (!enabled()) return { error: 'GROK_SUB=off on the server' };
  const r = await post(DEVICE_URL, { client_id: CLIENT_ID, scope: SCOPE, referrer: 'grok-build' });
  if (!r.ok || !r.json || !r.json.device_code) {
    const why = `device code request ${r.status} ${scrub(r.text).slice(0, 300)}`;
    console.error(`grok sub failed: ${why}`);
    return { error: why };
  }
  const d = r.json;
  const url = d.verification_uri_complete || d.verification_uri;
  const interval = Math.max(2, Number(d.interval) || 5);
  const expires = Date.now() + (Number(d.expires_in) || 600) * 1000;
  pollFor(d.device_code, interval, expires);
  await tellText(`🔐 Grok subscription login for A.R.A.: open ${url}\nCode: ${d.user_code}\nSign in with the X account that has the subscription and approve. I'll confirm here when it's done (good for ${Math.round((expires - Date.now()) / 60000)} min).`);
  return { url, code: d.user_code, expiresAt: expires };
}

function pollFor(deviceCode, interval, expires) {
  if (pollTimer) clearTimeout(pollTimer);
  let wait = interval;
  const step = async () => {
    pollTimer = null;
    if (Date.now() > expires) { await tellText('⚠️ Grok subscription login expired before it was approved. Say "log in to Grok" for a new code.'); return; }
    try {
      const r = await post(TOKEN_URL, { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: CLIENT_ID, device_code: deviceCode });
      if (r.json && r.json.access_token) {
        await save(r.json, {});
        await setJ('grok_sub_refusal', null);
        await tellText('✅ A.R.A. is logged in to your Grok subscription. Every Grok call runs on it, and only on it: the paid API key is not used.');
        return;
      }
      const err = (r.json && r.json.error) || '';
      if (err === 'slow_down') wait += 5;
      else if (err && err !== 'authorization_pending') {
        const why = `${err} ${scrub((r.json && r.json.error_description) || r.text).slice(0, 200)}`;
        console.error(`grok sub failed: login ${r.status} ${why}`);
        await tellText(`⚠️ Grok subscription login failed: ${why}`);
        return;
      }
    } catch (e) { console.error(`grok sub failed: login poll: ${scrub(e.message)}`); }
    pollTimer = setTimeout(step, wait * 1000);
    if (pollTimer.unref) pollTimer.unref();
  };
  pollTimer = setTimeout(step, wait * 1000);
  if (pollTimer.unref) pollTimer.unref();
}

// ---- measurement ----------------------------------------------------------------------------------------
const dayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
let usageChain = Promise.resolve();
// path: 'subscription' | 'key'. status: HTTP status (0 = network). `job` = who asked.
function record({ path, ok, status = 0, model = '', job = 'other', inTok = 0, outTok = 0, error = '' }) {
  usageChain = usageChain.then(async () => {
    const u = await getJ('grok_usage', { days: {} });
    const day = (u.days[dayKey()] = u.days[dayKey()] || {});
    const p = (day[path] = day[path] || { calls: 0, ok: 0, failed: 0, in: 0, out: 0, status: {} });
    p.calls++; ok ? p.ok++ : p.failed++; p.in += inTok; p.out += outTok;
    if (!ok) p.status[status] = (p.status[status] || 0) + 1;
    const keys = Object.keys(u.days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete u.days[k];
    if (path === 'subscription' && !ok) u.lastRefusal = { at: Date.now(), status, model, job, error: scrub(error).slice(0, 400) };
    if (path === 'subscription' && ok) u.lastOk = { at: Date.now(), model, job };
    await setJ('grok_usage', u);
  }).catch((e) => console.error(`grok usage failed: ${e.message}`));
  return usageChain;
}
async function noteRefusal(text) { await setJ('grok_sub_refusal', { at: Date.now(), text: scrub(text).slice(0, 400) }).catch(() => {}); }

// ---- the call --------------------------------------------------------------------------------------------
// One authenticated POST to api.x.ai with the subscription bearer; one refresh+retry on a 401. Throws an Error with
// `.status` on refusal (`.skip` when not logged in / switched off: nothing was tried).
async function post_(pathName, bodyObj, { timeoutMs = 120000 } = {}) {
  if (!enabled()) throw Object.assign(new Error('GROK_SUB=off'), { status: 0, skip: true });
  let token = await accessToken();
  if (!token) throw Object.assign(new Error('not logged in'), { status: 0, skip: true });
  const call = (tk) => fetchFn(`${API_BASE}${pathName}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tk}` },
    body: JSON.stringify(bodyObj), signal: AbortSignal.timeout(timeoutMs),
  });
  let res = await call(token);
  if (res.status === 401) { token = await accessToken({ force: true }); res = await call(token); }
  if (!res.ok) {
    const body = scrub(await res.text().catch(() => ''), [token]).replace(/\s+/g, ' ').slice(0, 300);
    throw Object.assign(new Error(`${res.status} ${body}`), { status: res.status });
  }
  return res.json();
}

// Chat completions with the subscription bearer.
async function chat(model, messages, maxTokens, { job = 'ara', timeoutMs, effort } = {}) {
  const d = await post_('/chat/completions', { model, max_tokens: maxTokens, messages, ...(effort ? { reasoning_effort: effort } : {}) }, { timeoutMs });
  const text = ((d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '').trim();
  if (text) record({ path: 'subscription', ok: true, status: 200, model, job, inTok: (d.usage || {}).prompt_tokens || 0, outTok: (d.usage || {}).completion_tokens || 0 });
  return text;
}

// Responses API (web_search / x_search tools) with the subscription bearer. Returns { text, raw }.
async function responses(body, { job = 'responses', timeoutMs = 180000 } = {}) {
  const d = await post_('/responses', body, { timeoutMs });
  const text = (d.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('\n').trim();
  if (text) record({ path: 'subscription', ok: true, status: 200, model: body.model, job, inTok: (d.usage || {}).input_tokens || 0, outTok: (d.usage || {}).output_tokens || 0 });
  return { text, raw: d };
}

// Every Grok call, on his subscription and nothing else (owner, 2026-12-21: "take out the grok api, for some reason it's not using
// subscription and using api"). Until then a refusal, a timeout or an empty reply re-ran the SAME call on the metered XAI_API_KEY: 6 calls
// and 1.2M input tokens on 2026-12-21, all of them X searches that had timed out. The paid key is never read any more. xAI "at capacity"
// (429 / 503) gets one more try on the subscription after a short wait; anything else throws, and the caller does what it always did when
// Grok is out. Logged `grok sub failed: <status> <message>` for the sentinel and recorded with its job.
const CAPACITY_WAIT_MS = 4000;
async function subOnly(subFn, { model = '', job = 'other' } = {}) {
  for (let attempt = 0; ; attempt++) {
    let status = 0; let why;
    try {
      const out = await subFn();
      if (out) return out;
      status = 200; why = 'empty reply';
    } catch (e) { status = e.status || 0; why = e.skip ? `${e.message}: say "log in to Grok"` : scrub(e.message).slice(0, 300); }
    console.error(`grok sub failed: ${status || 'network'} ${why} (${job})`);
    record({ path: 'subscription', ok: false, status, model, job, error: why });
    if (attempt || ![429, 503].includes(status)) throw Object.assign(new Error(`xai ${status || 'subscription'}: ${why}`), { status });
    await sleepFn(CAPACITY_WAIT_MS);
  }
}
const subChat = (model, messages, maxTokens, { job = 'ara' } = {}) =>
  subOnly(() => chat(model, messages, maxTokens, { job }), { model, job });

// Probe what xAI really accepts on the subscription bearer: chat, /responses with web_search, with x_search, and the
// realtime socket handshake. Quotes each refusal word for word. Sends nothing to him; costs a few tokens.
async function probe() {
  const L = [];
  const run = async (name, fn) => { try { L.push(`${name}: ✓ ${await fn()}`); } catch (e) { L.push(`${name}: ✗ ${e.skip ? e.message : `${e.status || 'network'} ${scrub(e.message).slice(0, 300)}`}`); } };
  await run('chat completions', async () => { const t = await chat('grok-4', [{ role: 'user', content: 'Reply with the word ok.' }], 20, { job: 'probe' }); return `"${t.slice(0, 40)}"`; });
  const q = [{ role: 'user', content: 'In one short sentence: what is today\'s date?' }];
  await run('/responses + web_search', async () => (await responses({ model: 'grok-4', max_output_tokens: 300, input: q, tools: [{ type: 'web_search' }] }, { job: 'probe', timeoutMs: 90000 })).text.slice(0, 60));
  await run('/responses + x_search', async () => (await responses({ model: process.env.X_SEARCH_MODEL || 'grok-4.7', max_output_tokens: 300, max_turns: 2, input: q, tools: [{ type: 'x_search' }] }, { job: 'probe', timeoutMs: 90000 })).text.slice(0, 60));
  await run('realtime voice socket', () => new Promise((resolve, reject) => {
    accessToken().then((tk) => {
      if (!tk) return reject(Object.assign(new Error('not logged in'), { skip: true }));
      const WebSocket = require('ws');
      const ws = new WebSocket('wss://api.x.ai/v1/realtime?model=grok-voice-latest', ['realtime', 'openai-insecure-api-key.' + tk, 'openai-beta.realtime-v1']);
      const t = setTimeout(() => { try { ws.terminate(); } catch {} reject(new Error('timed out')); }, 15000);
      ws.on('open', () => { clearTimeout(t); try { ws.close(); } catch {} resolve('socket opened'); });
      ws.on('unexpected-response', (_q, r) => { clearTimeout(t); reject(Object.assign(new Error(`handshake refused (${r.statusMessage || ''})`), { status: r.statusCode })); });
      ws.on('error', (e) => { clearTimeout(t); reject(new Error(e.message)); });
    }).catch(reject);
  }));
  return L.join('\n');
}

// ---- tags -----------------------------------------------------------------------------------------------
const WHO = ['jarvis', 'ara'];
async function statusText() {
  const t = await load(); const u = await getJ('grok_usage', { days: {} });
  const L = [];
  if (!enabled()) L.push('GROK_SUB=off on the server: Grok is off.');
  if (!t || !(t.access || t.refresh)) L.push('Not logged in to the Grok subscription, so nothing can use Grok (the paid key is gone). [GROK_LOGIN] starts the login.');
  else {
    const left = t.expires_at - Date.now();
    L.push(`Logged in. Access token ${left > 0 ? `valid for ${Math.round(left / 60000)} more min (refreshes itself)` : 'expired (refreshes on the next call)'}; ${t.refresh ? 'has a refresh token' : 'NO refresh token (will need a new login when it expires)'}.`);
  }
  const days = Object.keys(u.days || {}).sort().slice(-7);
  const tot = { subscription: { calls: 0, ok: 0, failed: 0, in: 0, out: 0 }, key: { calls: 0, ok: 0, failed: 0, in: 0, out: 0 } };
  for (const d of days) for (const p of ['subscription', 'key']) { const x = (u.days[d] || {})[p]; if (x) for (const k of Object.keys(tot[p])) tot[p][k] += x[k] || 0; }
  for (const p of ['subscription', 'key']) L.push(`Last ${days.length || 0} day(s), ${p === 'key' ? 'API key (metered, removed 2026-12-21)' : 'subscription'}: ${tot[p].calls} calls, ${tot[p].ok} ok, ${tot[p].failed} failed, ${tot[p].in} tokens in / ${tot[p].out} out.`);
  const stat = {}; for (const d of days) for (const [s, n] of Object.entries(((u.days[d] || {}).subscription || {}).status || {})) stat[s] = (stat[s] || 0) + n;
  if (Object.keys(stat).length) L.push(`Subscription refusals by status: ${Object.entries(stat).map(([s, n]) => `${s || 'network'} ×${n}`).join(', ')}.`);
  if (u.lastRefusal) L.push(`Last subscription refusal (${new Date(u.lastRefusal.at).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET, ${u.lastRefusal.job}, ${u.lastRefusal.model}): ${u.lastRefusal.status || 'network'} ${u.lastRefusal.error}`);
  const rf = await getJ('grok_sub_refusal', null);
  if (rf) L.push(`Last token refresh problem (${new Date(rf.at).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET): ${rf.text}`);
  if (u.lastOk) L.push(`Last subscription call that worked: ${new Date(u.lastOk.at).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET (${u.lastOk.model}).`);
  else if (t) L.push('No subscription call has worked yet — whether it counts against the weekly pool is not known until one does.');
  L.push('Every Grok call runs on the subscription only: chat, searches, vision, the council, the app, and live voice calls (from the next APK; an older app still opens its calls with the key saved on the phone). The paid API key is not used by the server. When xAI refuses, the call fails and the caller uses its normal backup. [GROK_PROBE] tests each path now.');
  return L.join('\n');
}

async function tag(name, arg, { persona = 'ara' } = {}) {
  if (!WHO.includes(persona)) return `${name}: only J.A.R.V.I.S. and A.R.A. manage the Grok subscription.`;
  if (name === 'GROK_STATUS') return statusText();
  if (name === 'GROK_PROBE') return probe();
  if (name === 'GROK_LOGIN') {
    const r = await startLogin();
    if (r.error) return `GROK_LOGIN failed: ${r.error}`;
    return 'GROK_LOGIN: ✓ the verification link and code went to him on Telegram as text. Tell him to open it, sign in with the X account that has the subscription and approve; A.R.A.\'s bot confirms when it lands. Never repeat the code or any token back in chat.';
  }
  return null;
}
const TAGS = new Set(['GROK_LOGIN', 'GROK_STATUS', 'GROK_PROBE']);

const GROK_TOOLS = ` - [GROK_LOGIN] — log A.R.A.'s Grok brain in to his X / SuperGrok subscription (device-code login: the link and code go to him on Telegram as text, he approves, her bot confirms). Every Grok call runs on the subscription only; the paid API key is not used anywhere. [GROK_PROBE] — tests now what xAI accepts on the subscription (chat, web search, X search, voice socket), refusals word for word. [GROK_STATUS] — logged in or not, token expiry, calls on each path, the last refusal word for word (J.A.R.V.I.S., A.R.A.). Never repeat a code or token.`;

module.exports = { TAGS, tag, GROK_TOOLS, chat, responses, subOnly, probe, subChat, known: () => knownIn, accessToken, loggedIn, startLogin, statusText, record, scrub, enabled, load,
  ISSUER, DEVICE_URL, TOKEN_URL, CLIENT_ID, SCOPE, API_BASE,
  _setFetch: (f) => { fetchFn = f || ((...a) => fetch(...a)); }, _setSleep: (f) => { sleepFn = f; }, _flush: () => usageChain, _stopPoll: () => { if (pollTimer) clearTimeout(pollTimer); pollTimer = null; } };
