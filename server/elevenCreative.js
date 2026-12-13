// ElevenLabs creative generation for ads (owner's "Yes", 2026-12-06): Noir Zodiac Co. and Blessed
// Visionary Clothing campaigns. Checked against ElevenLabs' docs the same day:
//   REST (xi-api-key, the key voice already uses): music POST /v1/music, sound effects POST /v1/sound-generation,
//        speech POST /v1/text-to-speech/{voice}. There is NO REST endpoint for images, video or the Ads Engine.
//   MCP  https://api.elevenlabs.io/v1/mcp-creative (streamable HTTP, JSON-RPC): image, video, flows, brand kits,
//        and the ads_* scopes. It answers 401 to an API key: it needs OAuth 2.0 + PKCE (auth server
//        api.us.elevenlabs.io, scopes incl. image_video_generation, flows, ads_read, ads_write). So images, video
//        and ads need ONE sign-in tap from him ([ELEVEN_CONNECT]); music, sound effects and speech work now.
// Tags (parsed in personaRuntime.runInjections -> tag() below):
//   [ELEVEN_TOOLS]  [ELEVEN_STATUS]  [ELEVEN_CONNECT]
//   [ELEVEN_CREATE: kind | brand | prompt | options]   kind music|sfx|speech|image|video|ads
//   [ELEVEN_MCP: tool | {json args}]                    any MCP tool (J.A.R.V.I.S., A.R.A.)
// Spending: music, sound effects, speech and images run at once under a daily cap; video, ads and raw MCP
// writes are a Confirm card first (tg_pending `eleven_create`). Nothing is posted anywhere: results come to him
// on Telegram (and are saved on the server). The API key and OAuth tokens are masked everywhere (scrub()).
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sync = () => require('./syncStore');

const REST = 'https://api.elevenlabs.io';
const MCP_URL = 'https://api.elevenlabs.io/v1/mcp-creative';
const AUTH_URL = 'https://elevenlabs.io/app/oauth/authorize';
const TOKEN_URL = 'https://api.us.elevenlabs.io/v1/oauth/token';
const SCOPES = 'flows image_video_generation voice_generation text_to_speech ads_read ads_write user_read';
const KINDS = ['music', 'sfx', 'speech', 'image', 'video', 'ads'];
const NEEDS_LOGIN = new Set(['image', 'video', 'ads']);
const CONFIRM_KINDS = new Set(['video', 'ads']);
const BRANDS = {
  noir: 'Noir Zodiac Co. (zodiac-themed phone cases, Etsy shop)',
  blessed: 'Blessed Visionary Clothing (faith-driven streetwear shirts)',
};
const WHO = { ELEVEN_CONNECT: ['jarvis', 'ara'], ELEVEN_MCP: ['jarvis', 'ara'] };
const ALL_WHO = ['jarvis', 'ara', 'selene', 'scribe', 'rogue', 'hook', 'atlas'];
const DAILY_CAP = () => Number(process.env.ELEVEN_CREATE_PER_DAY) || 12;
const enabled = () => String(process.env.ELEVEN_CREATIVE || '').toLowerCase() !== 'off';
const OUT_DIR = () => process.env.ELEVEN_OUT_DIR || path.join(os.homedir(), '.empire-bin', 'eleven-creative');

let httpFetch = (...a) => fetch(...a); // tests swap this
const _setFetch = (f) => { httpFetch = f; };

// ---- secrets never leave this file in clear ---------------------------------------------------
const JWT_RE = /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g;
function scrub(text, extra = []) {
  let s = String(text == null ? '' : text).replace(JWT_RE, (x) => `${x.slice(0, 6)}…`);
  for (const k of [process.env.ELEVENLABS_API_KEY, ...extra]) if (k && String(k).length > 8) s = s.split(String(k)).join(`${String(k).slice(0, 4)}…`);
  return s.replace(/(access_token|refresh_token|code_verifier|xi-api-key)["'=: ]+[A-Za-z0-9._~+/-]{8,}/gi, '$1=…');
}
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const getJ = async (k, d) => { try { return (await sync().getSetting(k, d)) || d; } catch { return d; } };
const setJ = (k, v) => sync().setSetting(k, v);

// ---- pure parsing ---------------------------------------------------------------------------
// "kind | brand | prompt | key=value; key=value"  (the brand field is optional: noir / blessed / blank)
function parseCreate(arg) {
  const parts = String(arg || '').split('|').map((x) => x.trim());
  const kind = (parts.shift() || '').toLowerCase().replace(/^(sound ?effects?|sound|effect)$/, 'sfx').replace(/^(voice|voiceover|vo|tts)$/, 'speech').replace(/^(picture|photo)$/, 'image').replace(/^ad$/, 'ads');
  if (!KINDS.includes(kind)) return { error: `kind must be one of ${KINDS.join(', ')}` };
  let brand = '';
  if (parts.length > 1 && brandOf(parts[0])) brand = brandOf(parts.shift());
  const optsAt = parts.length > 1 && /^[a-z_]+\s*=/i.test(parts[parts.length - 1]) ? parts.pop() : '';
  const prompt = parts.join(' | ').trim();
  if (!prompt) return { error: 'needs a prompt: [ELEVEN_CREATE: kind | brand | prompt | options]' };
  const opts = {};
  for (const kv of optsAt.split(/;/)) { const m = /^\s*([a-z_]+)\s*=\s*(.+?)\s*$/i.exec(kv); if (m) opts[m[1].toLowerCase()] = m[2]; }
  return { kind, brand, prompt, opts };
}
function brandOf(s) {
  const t = String(s || '').toLowerCase();
  if (/noir|zodiac/.test(t)) return 'noir';
  if (/blessed|visionary|\bbv\b/.test(t)) return 'blessed';
  return '';
}
const withBrand = (prompt, brand) => (brand ? `For ${BRANDS[brand]}. ${prompt}` : prompt);

// SSE or JSON body of an MCP reply -> the JSON-RPC message
function parseMcpBody(raw, ctype) {
  const t = String(raw || '').trim();
  if (!t) return null;
  if (/event-stream/i.test(ctype || '') || /^(event|data):/m.test(t)) {
    let last = null;
    for (const block of t.split(/\n\n+/)) {
      const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
      if (data) { try { const j = JSON.parse(data); if (j && (j.result !== undefined || j.error)) last = j; } catch { /* partial */ } }
    }
    return last;
  }
  try { return JSON.parse(t); } catch { return null; }
}
// MCP tool result -> { text, blobs: [{buffer, mime}], urls }
function unpackResult(result) {
  const out = { text: '', blobs: [], urls: [] };
  const lines = [];
  for (const c of (result && result.content) || []) {
    if (!c) continue;
    if (c.type === 'text' && c.text) {
      lines.push(c.text);
      for (const u of c.text.match(/https?:\/\/[^\s"'<>)\]]+/g) || []) out.urls.push(u.replace(/[.,;]+$/, ''));
    } else if ((c.type === 'image' || c.type === 'audio') && c.data) out.blobs.push({ buffer: Buffer.from(c.data, 'base64'), mime: c.mimeType || (c.type === 'image' ? 'image/png' : 'audio/mpeg') });
    else if ((c.type === 'resource_link' || c.type === 'resource') && (c.uri || (c.resource && c.resource.uri))) out.urls.push(c.uri || c.resource.uri);
  }
  if (result && result.structuredContent) lines.push(JSON.stringify(result.structuredContent).slice(0, 2000));
  out.text = lines.join('\n').slice(0, 3000);
  out.urls = [...new Set(out.urls)];
  return out;
}
const extOf = (mime) => ({ 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4', 'audio/wav': 'wav' }[String(mime).split(';')[0].trim()] || 'bin');
const mediaKind = (mime) => (/^image\//.test(mime) ? 'photo' : /^video\//.test(mime) ? 'video' : /^audio\//.test(mime) ? 'audio' : 'document');

// ---- OAuth (same shape as server/etsy.js) ----------------------------------------------------
function publicBase() {
  return String(process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${String(process.env.REPLIT_DOMAINS).split(',')[0]}` : '')).replace(/\/+$/, '');
}
const redirectUri = () => (publicBase() ? `${publicBase()}/elevencreative/callback` : '');
// ElevenLabs advertises client_id_metadata_document_supported: the client id is the URL of a public JSON document.
const clientId = () => process.env.ELEVEN_OAUTH_CLIENT_ID || (publicBase() ? `${publicBase()}/elevencreative/client.json` : '');
function clientDocument() {
  return { client_id: clientId(), client_name: 'Empire OS', redirect_uris: [redirectUri()], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: SCOPES };
}
async function connectLink() {
  if (!redirectUri()) return { error: 'the server has no public URL (PUBLIC_URL) to receive ElevenLabs\' redirect' };
  const verifier = b64url(crypto.randomBytes(32));
  const state = b64url(crypto.randomBytes(18));
  await setJ('eleven_pending', { state, verifier, ts: Date.now() });
  const q = new URLSearchParams({ response_type: 'code', client_id: clientId(), redirect_uri: redirectUri(), scope: SCOPES, state, code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', resource: MCP_URL });
  return { url: `${AUTH_URL}?${q}`, redirect: redirectUri() };
}
async function tokenCall(params, hide) {
  let res;
  try { res = await httpFetch(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams(params), signal: AbortSignal.timeout(30000) }); }
  catch (e) { throw new Error(scrub(`ElevenLabs sign-in unreachable: ${e.message}`, hide)); }
  const raw = await res.text();
  let j; try { j = JSON.parse(raw); } catch { j = {}; }
  if (!res.ok || !j.access_token) throw new Error(scrub(`ElevenLabs token ${res.status}: ${(j.error_description || j.error || j.detail || raw).toString().slice(0, 200)}`, hide));
  return j;
}
async function saveTokens(j) {
  const old = await getJ('eleven_tokens', {});
  const t = { access: j.access_token, refresh: j.refresh_token || old.refresh, expires_at: Date.now() + (Number(j.expires_in) || 3600) * 1000, scope: j.scope || old.scope || SCOPES, at: Date.now() };
  await setJ('eleven_tokens', t);
  return t;
}
async function exchange(code, state) {
  const pend = await getJ('eleven_pending', null);
  if (!pend || !pend.state || pend.state !== state) throw new Error('unknown or reused sign-in link (state mismatch): ask for a new [ELEVEN_CONNECT]');
  if (Date.now() - pend.ts > 30 * 60e3) throw new Error('that sign-in link expired: ask for a new [ELEVEN_CONNECT]');
  await setJ('eleven_pending', {}); // single use
  return saveTokens(await tokenCall({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), client_id: clientId(), code_verifier: pend.verifier, resource: MCP_URL }, [code, pend.verifier]));
}
let refreshing = null;
async function accessToken({ force = false } = {}) {
  const t = await getJ('eleven_tokens', null);
  if (!t || !t.access) throw new Error('not signed in to ElevenLabs creative: he taps the link from [ELEVEN_CONNECT] once');
  if (!force && t.expires_at - Date.now() > 120e3) return t.access;
  if (!t.refresh) throw new Error('the ElevenLabs sign-in expired: ask for a new [ELEVEN_CONNECT]');
  if (!refreshing) refreshing = tokenCall({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: clientId() }, [t.refresh, t.access]).then(saveTokens).then((n) => n.access).finally(() => { refreshing = null; });
  return refreshing;
}

// ---- MCP client (streamable HTTP, JSON-RPC 2.0) -----------------------------------------------
let session = null; // { id, token }
async function rpc(method, params, { notify = false, retry = true } = {}) {
  const tok = await accessToken();
  const headers = { authorization: `Bearer ${tok}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  if (session && session.id) headers['mcp-session-id'] = session.id;
  const body = notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: crypto.randomBytes(4).toString('hex'), method, params };
  let res;
  try { res = await httpFetch(MCP_URL, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(method === 'tools/call' ? 240000 : 60000) }); }
  catch (e) { throw new Error(scrub(`ElevenLabs MCP unreachable: ${e.message}`, [tok])); }
  if (res.status === 401 && retry) { await accessToken({ force: true }); session = null; return rpc(method, params, { notify, retry: false }); }
  const sid = res.headers && res.headers.get && res.headers.get('mcp-session-id');
  if (sid) session = { id: sid };
  const raw = await res.text();
  if (notify) return null;
  if (!res.ok) {
    if (res.status === 404 && session && retry) { session = null; return rpc(method, params, { notify, retry: false }); }
    throw new Error(scrub(`ElevenLabs MCP ${res.status}: ${raw.slice(0, 250)}`, [tok]));
  }
  const msg = parseMcpBody(raw, res.headers && res.headers.get && res.headers.get('content-type'));
  if (!msg) throw new Error('ElevenLabs MCP gave an unreadable reply');
  if (msg.error) throw new Error(scrub(`ElevenLabs MCP: ${msg.error.message || JSON.stringify(msg.error)}`.slice(0, 300), [tok]));
  return msg.result;
}
async function mcp(method, params) {
  if (!session) {
    session = {};
    await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'empire-os', version: '1.0' } });
    await rpc('notifications/initialized', {}, { notify: true });
  }
  return rpc(method, params);
}
let toolCache = null;
async function listTools({ fresh = false } = {}) {
  if (toolCache && !fresh && Date.now() - toolCache.at < 600e3) return toolCache.tools;
  const tools = []; let cursor;
  for (let i = 0; i < 10; i++) {
    const r = await mcp('tools/list', cursor ? { cursor } : {});
    tools.push(...((r && r.tools) || []));
    cursor = r && r.nextCursor;
    if (!cursor) break;
  }
  toolCache = { at: Date.now(), tools };
  return tools;
}
async function callTool(name, args) {
  const r = await mcp('tools/call', { name, arguments: args || {} });
  const u = unpackResult(r);
  if (r && r.isError) throw new Error(scrub(`${name} said: ${u.text || 'error'}`.slice(0, 400)));
  return u;
}
// Fills a tool's arguments from its own schema: prompt-like field gets the prompt, options by name.
function buildArgs(tool, prompt, opts) {
  const props = (tool && tool.inputSchema && tool.inputSchema.properties) || {};
  const names = Object.keys(props);
  const args = {};
  const pf = ['prompt', 'text', 'description', 'brief', 'query', 'instructions'].find((n) => names.includes(n)) || 'prompt';
  args[pf] = prompt;
  for (const [k, v] of Object.entries(opts || {})) if (!names.length || names.includes(k)) args[k] = /^\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v;
  return args;
}
const pickTool = (tools, re) => tools.find((t) => re.test(t.name));

// ---- REST generators ------------------------------------------------------------------------
async function restAudio(pathAndQuery, body) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set on the server');
  let res;
  try { res = await httpFetch(REST + pathAndQuery, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) }); }
  catch (e) { throw new Error(scrub(`ElevenLabs unreachable: ${e.message}`)); }
  if (!res.ok) { const t = await res.text().catch(() => ''); throw new Error(scrub(`ElevenLabs ${res.status} on ${pathAndQuery.split('?')[0]}: ${t.slice(0, 250)}`)); }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('ElevenLabs returned no audio');
  return { buffer, mime: 'audio/mpeg' };
}
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
async function makeMusic(prompt, opts) {
  const body = { prompt: prompt.slice(0, 4000), model_id: 'music_v1' };
  const secs = num(opts.seconds || opts.duration, 3, 600); if (secs) body.music_length_ms = Math.round(secs * 1000);
  if (/^(true|yes|1)$/i.test(opts.instrumental || '')) body.force_instrumental = true;
  return restAudio('/v1/music?output_format=mp3_44100_128', body);
}
async function makeSfx(prompt, opts) {
  const body = { text: prompt.slice(0, 450) };
  const secs = num(opts.seconds || opts.duration, 0.5, 30); if (secs) body.duration_seconds = secs;
  const inf = num(opts.influence, 0, 1); if (inf != null) body.prompt_influence = inf;
  return restAudio('/v1/sound-generation?output_format=mp3_44100_128', body);
}
async function makeSpeech(prompt, opts) {
  // His brand voiceover uses the voice id he names, else the server's default voice (the one personaVoice uses for J.A.R.V.I.S.).
  const voice = opts.voice || process.env.ELEVEN_AD_VOICE_ID || process.env.ELEVENLABS_VOICE_ID || (() => { try { return require('./personas').ROSTER.jarvis.voiceId; } catch { return ''; } })();
  if (!voice) throw new Error('no voice id: give voice=<id> or set ELEVEN_AD_VOICE_ID');
  return restAudio(`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { text: prompt.slice(0, 4500), model_id: opts.model || 'eleven_multilingual_v2' });
}

// ---- one generation ---------------------------------------------------------------------------
function saveFile(kind, buffer, mime) {
  const dir = OUT_DIR();
  fs.mkdirSync(dir, { recursive: true });
  const name = `${new Date().toISOString().slice(0, 10)}-${kind}-${crypto.randomBytes(3).toString('hex')}.${extOf(mime)}`;
  fs.writeFileSync(path.join(dir, name), buffer);
  return name;
}
async function download(url) {
  const res = await httpFetch(url, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  return { buffer, mime: (res.headers.get('content-type') || '').split(';')[0] };
}
async function generate({ kind, brand, prompt, opts }) {
  const p = withBrand(prompt, brand);
  if (kind === 'music') return { blobs: [await makeMusic(p, opts)], text: '', urls: [] };
  if (kind === 'sfx') return { blobs: [await makeSfx(prompt, opts)], text: '', urls: [] };
  if (kind === 'speech') return { blobs: [await makeSpeech(prompt, opts)], text: '', urls: [] };
  const tools = await listTools();
  const tool = kind === 'image' ? pickTool(tools, /generate_image$/) : kind === 'video' ? pickTool(tools, /generate_video$/) : pickTool(tools, /(^|_)ads?(_|$)|campaign/i);
  if (!tool) throw new Error(kind === 'ads' ? 'the Ads Engine tools are not in the MCP tool list for this account: see [ELEVEN_TOOLS]' : `no ${kind} tool in the MCP list: see [ELEVEN_TOOLS]`);
  return { ...(await callTool(tool.name, buildArgs(tool, p, opts))), tool: tool.name };
}
// Turns a generation into Telegram media + a short receipt; saves every file.
async function deliver(res, kind, sink, label) {
  const files = []; const sent = [];
  const blobs = [...res.blobs];
  for (const u of res.urls || []) {
    if (!/\.(png|jpe?g|webp|gif|mp4|mov|webm|mp3|wav|m4a)(\?|$)/i.test(u) && !/\/(download|media|assets?|files?)\//i.test(u)) continue;
    try { blobs.push(await download(u)); } catch (e) { sent.push(`(could not fetch ${scrub(u).slice(0, 80)}: ${e.message})`); }
    if (blobs.length >= 6) break;
  }
  for (const b of blobs) {
    const name = saveFile(kind, b.buffer, b.mime);
    files.push(name);
    if (sink && sink.media) sink.media.push({ name: 'ELEVEN_MEDIA', buffer: b.buffer, kind: mediaKind(b.mime), filename: name, caption: label.slice(0, 900) });
  }
  return { files, extra: sent };
}
async function bumpDaily() {
  const day = new Date().toISOString().slice(0, 10);
  const log = await getJ('eleven_creative_log', {});
  const n = log.day === day ? log.count : 0;
  if (n >= DAILY_CAP()) return false;
  await setJ('eleven_creative_log', { day, count: n + 1, last: Date.now() });
  return true;
}
async function run(plan, sink) {
  if (NEEDS_LOGIN.has(plan.kind) || plan.mcp) { /* login checked in accessToken */ }
  if (!(await bumpDaily())) return `ELEVEN_CREATE: today's limit of ${DAILY_CAP()} generations is used up (ELEVEN_CREATE_PER_DAY). Nothing was made.`;
  const res = plan.mcp ? { ...(await callTool(plan.mcp.tool, plan.mcp.args)), tool: plan.mcp.tool } : await generate(plan);
  const label = `${plan.kind}${plan.brand ? ` — ${BRANDS[plan.brand].split(' (')[0]}` : ''}: ${String(plan.prompt || plan.mcp.tool).slice(0, 120)}`;
  const d = await deliver(res, plan.kind || 'mcp', sink, label);
  const bits = [`ELEVEN_CREATE ✓ ${plan.kind || plan.mcp.tool}${d.files.length ? `: ${d.files.length} file(s) ${sink && sink.media ? 'go to him right after your reply' : 'saved on the server'} (${d.files.join(', ')})` : ': no file came back'}.`];
  if (!d.files.length && res.text) bits.push(`The tool said: ${res.text.slice(0, 800)}`);
  if (!d.files.length && (res.urls || []).length) bits.push(`Links: ${res.urls.slice(0, 5).join(' ')}`);
  if (!d.files.length && plan.kind === 'video') bits.push('Video can take a while to render: check later with [ELEVEN_MCP: creative_get_generations | {}].');
  bits.push(...d.extra);
  return bits.join('\n');
}

// ---- Confirm card for the expensive ones ------------------------------------------------------
async function propose(plan, persona) {
  const id = sync().newId().slice(0, 12);
  const what = plan.mcp ? `MCP tool ${plan.mcp.tool}` : `${plan.kind}${plan.brand ? ` for ${BRANDS[plan.brand].split(' (')[0]}` : ''}`;
  const label = `Generate ${what} with ElevenLabs?`;
  const detail = `Uses ElevenLabs credits. Prompt: ${String(plan.prompt || JSON.stringify(plan.mcp.args)).slice(0, 500)}`;
  await require('./db').query('INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, persona, 'eleven_create', label, detail, JSON.stringify({ plan }), Date.now()]);
  return { confirm: { id, label, detail }, text: `ELEVEN_CREATE: NOT generated yet: waiting on his Confirm tap (it spends ElevenLabs credits). Tell him it's waiting; the result comes to him after the tap.` };
}
// He tapped Confirm. Results go to him straight from A.R.A.'s bot (a card has no reply to ride on).
async function runConfirmed(pl) {
  const media = [];
  const text = await run(pl.plan, { media });
  if (media.length) {
    try {
      const tgm = require('./telegram');
      const chat = tgm.OWNER_ID;
      const bot = tgm.bots.ara;
      for (const m of media) await bot.sendFile(chat, m.kind, m.buffer, { log: false, filename: m.filename, caption: m.caption });
    } catch (e) { console.error(`eleven creative failed: send after confirm: ${scrub(e.message)}`); return `${text}\n(made, but sending it to Telegram failed: ${scrub(e.message)}; saved on the server)`; }
  }
  return text;
}

// ---- tags -----------------------------------------------------------------------------------
async function toolsText() {
  const lines = ['ELEVEN TOOLS (ElevenLabs creative, for Noir Zodiac Co. and Blessed Visionary Clothing ads):',
    '- music (REST, works now): [ELEVEN_CREATE: music | noir | a 20s dark cinematic zodiac-themed ad bed | seconds=20; instrumental=true]',
    '- sfx (REST, works now): [ELEVEN_CREATE: sfx | a soft whoosh and shimmer | seconds=3]',
    '- speech / voiceover (REST, works now): [ELEVEN_CREATE: speech | blessed | the script to read | voice=<voice id>]'];
  const t = await getJ('eleven_tokens', null);
  if (!t || !t.access) {
    lines.push('- image, video and the Ads Engine: need his ONE sign-in tap first. [ELEVEN_CONNECT] sends it (ElevenLabs only offers these through its OAuth MCP, not the API key).');
    return lines.join('\n');
  }
  try {
    const tools = await listTools({ fresh: true });
    lines.push(`- image: [ELEVEN_CREATE: image | noir | prompt | key=value]  - video: [ELEVEN_CREATE: video | blessed | prompt] (Confirm tap)  - ads: [ELEVEN_CREATE: ads | brand | brief] (Confirm tap)`);
    lines.push(`LIVE MCP TOOLS (${tools.length}), callable with [ELEVEN_MCP: tool | {json args}]:`);
    for (const x of tools) { const req = (x.inputSchema && x.inputSchema.required) || []; lines.push(`  ${x.name}${req.length ? ` (needs ${req.join(', ')})` : ''}: ${String(x.description || '').replace(/\s+/g, ' ').slice(0, 110)}`); }
  } catch (e) { lines.push(`- signed in, but the live tool list failed: ${scrub(e.message)}`); }
  return lines.join('\n');
}
async function statusText() {
  const t = await getJ('eleven_tokens', null);
  const log = await getJ('eleven_creative_log', {});
  const today = log.day === new Date().toISOString().slice(0, 10) ? log.count : 0;
  return `ELEVEN STATUS: REST key ${process.env.ELEVENLABS_API_KEY ? 'set (music, sound effects, speech work)' : 'MISSING'}. Creative sign-in (images, video, ads): ${t && t.access ? `signed in${t.refresh ? '' : ', no refresh token'}, token ${t.expires_at > Date.now() ? 'valid' : 'will refresh on next use'}` : 'NOT signed in: [ELEVEN_CONNECT]'}. Generations today: ${today}/${DAILY_CAP()}.`;
}
async function tag(name, arg, { persona = 'jarvis', sink } = {}) {
  if (!enabled()) return `${name}: ElevenLabs creative is switched off (ELEVEN_CREATIVE=off)`;
  const allowed = WHO[name] || ALL_WHO;
  if (!allowed.includes(persona)) return `${name}: not yours: ask J.A.R.V.I.S. or A.R.A.`;
  try {
    switch (name) {
      case 'ELEVEN_TOOLS': return await toolsText();
      case 'ELEVEN_STATUS': return await statusText();
      case 'ELEVEN_CONNECT': {
        const r = await connectLink();
        if (r.error) return `ELEVEN_CONNECT: ${r.error}`;
        await require('./talonAlerts').araNote(`🎬 ElevenLabs creative sign-in: tap, log in and press Allow (images, video and ads for Noir Zodiac Co. and Blessed Visionary; every video or ad still waits on your Confirm tap):\n${r.url}\n(link good for 30 minutes)`);
        return 'ELEVEN_CONNECT: the sign-in link is on his Telegram from A.R.A. Tell him it takes one tap; nothing runs until he does it.';
      }
      case 'ELEVEN_CREATE': {
        const plan = parseCreate(arg);
        if (plan.error) return `ELEVEN_CREATE: ${plan.error}`;
        if (NEEDS_LOGIN.has(plan.kind)) { const t = await getJ('eleven_tokens', null); if (!t || !t.access) return `ELEVEN_CREATE: ${plan.kind} needs his one-time ElevenLabs sign-in first. Run [ELEVEN_CONNECT] and tell him to tap the link; nothing was made.`; }
        if (CONFIRM_KINDS.has(plan.kind)) { const r = await propose(plan, persona); if (sink && sink.confirms) sink.confirms.push(r.confirm); return r.text; }
        return await run(plan, sink);
      }
      case 'ELEVEN_MCP': {
        const [tool, ...rest] = String(arg || '').split('|');
        const toolName = (tool || '').trim();
        if (!/^[a-z0-9_]{3,80}$/i.test(toolName)) return 'ELEVEN_MCP needs: tool | {json args}';
        let args = {}; const j = rest.join('|').trim();
        if (j) { try { args = JSON.parse(j); } catch { return 'ELEVEN_MCP: the args are not valid JSON'; } }
        const t = await getJ('eleven_tokens', null);
        if (!t || !t.access) return 'ELEVEN_MCP: not signed in. [ELEVEN_CONNECT] first.';
        if (/^creative_(list|get)_/.test(toolName)) { // reads answer at once, no credits
          const u = await callTool(toolName, args);
          return `ELEVEN_MCP ${toolName}: ${u.text || '(no text)'}${u.urls.length ? `\nLinks: ${u.urls.slice(0, 8).join(' ')}` : ''}`.slice(0, 3500);
        }
        const r = await propose({ kind: '', prompt: '', mcp: { tool: toolName, args } }, persona);
        if (sink && sink.confirms) sink.confirms.push(r.confirm);
        return r.text;
      }
      default: return null;
    }
  } catch (e) {
    const msg = scrub(e.message);
    console.error(`eleven creative failed: ${name}: ${msg}`);
    return `${name} failed: ${msg}`;
  }
}
const NAMES = new Set(['ELEVEN_TOOLS', 'ELEVEN_STATUS', 'ELEVEN_CONNECT', 'ELEVEN_CREATE', 'ELEVEN_MCP']);

const ELEVEN_TOOLS_TEXT = ` ELEVENLABS ADS (music, sound effects, voiceover, images, video, Ads Engine — for Noir Zodiac Co. phone cases and Blessed Visionary Clothing shirts):
 - [ELEVEN_TOOLS] — what it can make right now, live. [ELEVEN_STATUS] — sign-in state and today's count.
 - [ELEVEN_CREATE: kind | brand | prompt | options] — kind: music, sfx, speech (voiceover), image, video, ads. brand: noir or blessed (optional). options: key=value; key=value (music/sfx: seconds=, instrumental=true; speech: voice=<id>). Music, sound effects, speech and images are made at once and sent to him on Telegram; video and ads are a Confirm tap first (they spend credits). Plan the campaign yourself (concept, script, shots, music brief) THEN make the pieces; never claim something was made without this tag's ✓ receipt.
 - Images, video and ads need his one-time ElevenLabs sign-in: if the receipt says so, run [ELEVEN_CONNECT] and tell him to tap the link. Music, sound effects and speech work without it.
 - [ELEVEN_MCP: tool | {json args}] (J.A.R.V.I.S., A.R.A.) — any tool from [ELEVEN_TOOLS] (flows, brand kits, voice design); reads run now, anything that generates is a Confirm tap. Nothing here posts or publishes an ad anywhere: he does that.`;

module.exports = { tag, NAMES, ELEVEN_TOOLS_TEXT, parseCreate, parseMcpBody, unpackResult, buildArgs, scrub, connectLink, exchange, accessToken, clientDocument, runConfirmed, run, listTools, callTool, redirectUri, clientId, KINDS, CONFIRM_KINDS, _setFetch, _reset: () => { session = null; toolCache = null; } };
