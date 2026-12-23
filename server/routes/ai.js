// Transparent proxy to the AI providers so their keys live here, not in the APK.
//
//   ANY /ai/<provider>/<upstream path>   ->   https://<provider base>/<upstream path>
//
// The request/response bodies (including SSE streams and multipart uploads) are
// piped straight through, so the app's existing provider payloads are unchanged.
const express = require('express');
const { Readable } = require('stream');
const { claudeSubRun, subscriptionAvailable, toCliPrompt } = require('../claudeSub');
const serverLog = require('../serverLog');

const r = express.Router();

// Replit's edge gives up on an app request at ~300s and answers it with its own
// 408, so a Claude call has to end, one way or the other, well inside that.
const SUB_BUDGET_MS = { plain: 200000, search: 270000 };

const PROVIDERS = {
  openai: {
    base: 'https://api.openai.com',
    envKey: 'OPENAI_API_KEY',
    headers: (k) => ({ authorization: 'Bearer ' + k }),
  },
  xai: {
    base: 'https://api.x.ai',
    envKey: '', // no key: his subscription only (xaiViaSubscription)
    headers: (k) => ({ authorization: 'Bearer ' + k }),
  },
  google: {
    base: 'https://generativelanguage.googleapis.com',
    envKey: 'GEMINI_API_KEY',
    headers: (k) => ({ 'x-goog-api-key': k }),
  },
  elevenlabs: {
    base: 'https://api.elevenlabs.io',
    envKey: 'ELEVENLABS_API_KEY',
    headers: (k) => ({ 'xi-api-key': k }),
  },
};

// The app's microphone (transcribeAudio in src/services/aiService.js) posts OpenAI's whisper-1 here and it goes
// straight to OpenAI (owner, 2026-11-28: "wire whisper back, I'll just pay", "no backups"): no Groq, no ElevenLabs.
// Success is logged to the transcription usage log below, once the reply is read.
r.all('/:provider/*', async (req, res) => {
  let sttBody = null;
  const isStt = req.params.provider === 'openai' && req.method === 'POST' && req.params[0] === 'v1/audio/transcriptions';
  if (isStt) sttBody = await readBody(req);
  if (req.params.provider === 'anthropic') return claudeTurn(req, res);
  const p = PROVIDERS[req.params.provider];
  if (!p) return res.status(404).json({ error: 'unknown provider: ' + req.params.provider });
  const xai = req.params.provider === 'xai';
  const key = xai ? '' : process.env[p.envKey];
  if (!key && !xai) return res.status(502).json({ error: `${req.params.provider} key not configured on server` });

  const upstreamPath = req.params[0] || '';
  const qs = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?').slice(1).join('?') : '';
  const url = `${p.base}/${upstreamPath}${qs}`;

  const headers = { ...p.headers(key) };
  const ct = req.get('content-type');
  if (ct) headers['content-type'] = ct;
  const accept = req.get('accept');
  if (accept) headers.accept = accept;

  const hasBody = !['GET', 'HEAD'].includes(req.method);

  // Grok / OpenAI chat turns: a reasoning model can think in silence long enough
  // for Replit's edge to drop the request ("Internal Server Error" on the phone),
  // so they get the same keep-alive as Claude (claudeTurn). Audio, uploads etc. stay piped.
  const chatCall = req.method === 'POST' && ['xai', 'openai'].includes(req.params.provider)
    && /^v1\/(chat\/completions|responses)$/.test(upstreamPath);
  const holdBody = chatCall || (xai && hasBody);
  // Only ONE reader may consume the request. The old code always opened a web
  // stream on it and then read it again with readBody — any body over ~64 KB
  // (every real app turn) never finished, so calls hung until the edge answered 408.
  // A.R.A.'s voice from the app and on calls: words only, so no cue is read out loud (2026-12-21; works with the app he already has).
  if (req.params.provider === 'elevenlabs' && req.method === 'POST' && upstreamPath.startsWith(`v1/text-to-speech/${require('../personas').personaVoiceId('ara')}`)) {
    const raw = await readBody(req);
    try { const j = JSON.parse(raw.toString('utf8')); const t = require('../araVoice').wordsOnly(j.text); if (t) j.text = t; sttBody = Buffer.from(JSON.stringify(j)); } catch { sttBody = raw; }
  }
  let body = sttBody || (hasBody && !holdBody ? Readable.toWeb(req) : undefined);
  const t0 = Date.now();
  let stopKeepAlive = () => {};
  const rec = { provider: req.params.provider, method: req.method, path: upstreamPath, ua: req.get('user-agent') || '', bytes: Number(req.get('content-length')) || null };
  let recorded = false;
  const record = (ok, status, detail) => {
    if (recorded) return;
    recorded = true;
    serverLog.recordAi({ ...rec, ok, status, detail: detail ? String(detail).replace(/\s+/g, ' ').slice(0, 300) : '', ms: Date.now() - t0 });
  };
  res.on('close', () => { if (!recorded) record(res.statusCode < 400 && res.writableFinished, res.writableFinished ? res.statusCode : `${res.statusCode} (closed early — app hung up or edge cut it)`); });

  try {
    if (holdBody) {
      body = await readBody(req);
      rec.uploadMs = Date.now() - t0;
      rec.bytes = body.length;
      let streaming = false;
      try { const j = JSON.parse(body.toString('utf8')); streaming = !!j.stream; rec.model = j.model; rec.stream = streaming; } catch {}
      if (chatCall) stopKeepAlive = streaming ? keepAliveSse(res) : keepAlive(res);
    }

    let upstream;
    // The app's Grok calls: his subscription only, never a metered key (owner, 2026-12-21).
    if (xai) upstream = await xaiViaSubscription(url, req.method, headers, body, upstreamPath, rec);
    if (!upstream) upstream = await fetch(url, { method: req.method, headers, body, duplex: hasBody && !Buffer.isBuffer(body) ? 'half' : undefined });
    stopKeepAlive();
    if (!upstream.ok) {
      // Keep what the provider said: it's the evidence [AI_ERRORS] shows.
      const raw = await upstream.text().catch(() => '');
      record(false, upstream.status, raw || '(empty body)');
      console.warn(`ai proxy: ${req.params.provider} ${upstream.status} on /${upstreamPath}: ${raw.replace(/\s+/g, ' ').slice(0, 200)}`);
      if (res.headersSent && isSse(res)) {
        // The stream is already open — hand the API's error over as an SSE event.
        let err; try { err = JSON.parse(raw); } catch { err = { type: 'error', error: { type: 'api_error', message: `${req.params.provider} ${upstream.status}: ${raw.slice(0, 200)}` } }; }
        if (err && !err.type) err = { type: 'error', error: { type: 'api_error', message: `${req.params.provider} ${upstream.status}: ${String(err.error || err.message || raw).slice(0, 200)}` } };
        return sendJson(res, upstream.status, err);
      }
      if (!res.headersSent) {
        res.status(upstream.status).set('cache-control', 'no-store');
        const rct = upstream.headers.get('content-type');
        if (rct) res.set('content-type', rct);
      }
      return res.end(raw);
    }
    if (!res.headersSent) {
      res.status(upstream.status);
      const rct = upstream.headers.get('content-type');
      if (rct) res.set('content-type', rct);
      res.set('cache-control', 'no-store');
    }
    if (isStt) {
      const txt = await upstream.text();
      try { const j = JSON.parse(txt); require('../transcribeUsage').record({ provider: 'openai', job: 'app voice', bytes: sttBody.length, sec: Number(j.duration) || 0 }); } catch {}
      return res.end(txt);
    }
    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (e) {
    // The app hung up mid-upload: nobody is left to answer. Before this sat
    // inside the try, that rejection went unhandled and took the whole server
    // down (every persona then got "Internal server error" while it restarted).
    stopKeepAlive();
    const secs = Math.round((Date.now() - t0) / 1000);
    record(false, req.aborted ? 'app hung up' : 502, e.message);
    if (req.aborted || e.message === 'aborted') return console.warn(`ai proxy: app closed the request after ${secs}s`, req.params.provider);
    console.error(`ai proxy failed after ${secs}s`, req.params.provider, e.message);
    sendJson(res, 502, { type: 'error', error: { type: 'proxy_error', message: 'proxy failed: ' + e.message } });
  }
});

// One Grok call on his subscription. Always returns a response: xAI's own on success, or its refusal (status and words, token masked)
// for the app to show. There is no key to fall back to. Logged `grok sub failed: <status> <message>` and measured.
async function xaiViaSubscription(url, method, headers, body, upstreamPath, rec) {
  const G = require('../grokSub');
  const job = `app /ai/xai ${upstreamPath.replace(/^v1\//, '')}`;
  let status = 502; let msg;
  try {
    let token = G.enabled() ? await G.accessToken() : null;
    if (!token) msg = 'the Grok subscription is not logged in on the server: say "log in to Grok" to A.R.A.';
    else {
      const go = (tk) => fetch(url, { method, headers: { ...headers, authorization: `Bearer ${tk}` }, body, signal: AbortSignal.timeout(180000) });
      let r = await go(token);
      if (r.status === 401) { token = await G.accessToken({ force: true }); r = await go(token); }
      if (r.ok) { G.record({ path: 'subscription', ok: true, status: 200, model: rec.model || '', job }); return r; }
      status = r.status;
      msg = G.scrub(await r.text().catch(() => ''), [token]).replace(/\s+/g, ' ').slice(0, 300);
    }
  } catch (e) { msg = `network ${G.scrub(e.message).slice(0, 300)}`; }
  console.error(`grok sub failed: ${status} ${msg}`);
  G.record({ path: 'subscription', ok: false, status, model: rec.model || '', job, error: msg });
  return new Response(JSON.stringify({ error: { message: msg } }), { status, headers: { 'content-type': 'application/json' } });
}

// A non-streaming Claude call sends nothing until the whole reply exists — the
// subscription CLI alone can take minutes — and Replit's edge drops a silent
// request, answering the app with its own "Internal server error". After 10s
// of silence, commit a 200 and trickle spaces (leading whitespace is still
// valid JSON) so the connection stays open; an error that comes after that
// goes out as an Anthropic-shaped error body instead of a status code.
function keepAlive(res) {
  let iv = null;
  const t = setTimeout(() => {
    if (res.headersSent || res.writableEnded) return;
    res.status(200).set({ 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.write(' ');
    iv = setInterval(() => { if (!res.writableEnded) res.write(' '); }, 10000);
  }, 10000);
  const stop = () => { clearTimeout(t); if (iv) clearInterval(iv); };
  res.on('close', stop);
  return stop;
}

// The streaming twin of keepAlive: a streamed reply from the subscription sends
// nothing until its first word, and the edge cut that silence off with a 408
// (the app's "HTTP 408"). After 5s, commit the SSE stream and send Anthropic's
// own `ping` event every 10s — the app already skips pings — until real events
// flow. A late error then goes out as an SSE `error` event.
function keepAliveSse(res) {
  let iv = null;
  const ping = () => { if (!res.writableEnded) res.write('event: ping\ndata: {"type": "ping"}\n\n'); };
  const t = setTimeout(() => {
    if (res.headersSent || res.writableEnded) return;
    res.status(200).set({ 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    ping();
    iv = setInterval(ping, 10000);
  }, 5000);
  const stop = () => { clearTimeout(t); if (iv) clearInterval(iv); };
  res.on('close', stop);
  return stop;
}

const isSse = (res) => /event-stream/.test(String(res.get('content-type') || ''));

// res.status().json(), or — once a keep-alive has already sent the headers —
// the same body written onto the open response (as an SSE event on a stream).
function sendJson(res, status, obj) {
  if (res.writableEnded) return;
  if (!res.headersSent) return res.status(status).json(obj);
  if (isSse(res)) return res.end(`event: ${obj.type || 'message'}\ndata: ${JSON.stringify(obj)}\n\n`);
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

// A Claude turn from the app: his Claude subscription and nothing else, no metered Anthropic key (owner, 2026-12-23: "remove
// anthropic api out the code"). When Claude is at its limit or down, the error goes back before any text, and the app answers
// that turn on Grok: the apps he already has do that for an error that says "billing", so it says there is no billing key.
async function claudeTurn(req, res) {
  const path = req.params[0] || '', t0 = Date.now();
  if (req.method !== 'POST' || path !== 'v1/messages') return res.status(404).json({ type: 'error', error: { type: 'not_found_error', message: 'only v1/messages is served, on the Claude subscription' } });
  const rec = { provider: 'anthropic', method: 'POST', path, ua: req.get('user-agent') || '', bytes: Number(req.get('content-length')) || null };
  let stop = () => {}, out;
  try {
    const raw = await readBody(req);
    rec.uploadMs = Date.now() - t0; rec.bytes = raw.length;
    let b; try { b = JSON.parse(raw.toString('utf8')); } catch { return res.status(400).json({ type: 'error', error: { type: 'invalid_request_error', message: 'the request was not JSON' } }); }
    rec.model = b.model; rec.stream = !!b.stream;
    stop = b.stream ? keepAliveSse(res) : keepAlive(res);
    out = subscriptionAvailable() ? await trySubscription(b, res) : { error: 'at its usage limit or logged out' };
  } catch (e) {
    out = { error: e.message };
    if (req.aborted || e.message === 'aborted') { stop(); serverLog.recordAi({ ...rec, ok: false, status: 'app hung up', detail: '', ms: Date.now() - t0 }); return; }
  }
  stop();
  serverLog.recordAi({ ...rec, ok: !out.error, status: out.error ? 503 : 200, detail: out.error ? String(out.error).replace(/\s+/g, ' ').slice(0, 300) : '', ms: Date.now() - t0 });
  if (!out.error || out.sent) return;
  console.error(`ai proxy: claude subscription failed (${out.error})`);
  sendJson(res, 503, { type: 'error', error: { type: 'overloaded_error', message: `Claude subscription unavailable, no billing key: ${String(out.error).slice(0, 160)}` } });
}

// The subscription takes words only. A picture is looked at first (vision.js) and what's in it goes in its place.
async function describeImages(messages) {
  if (!Array.isArray(messages)) return messages;
  const out = [];
  for (const m of messages) {
    const pics = Array.isArray(m.content) ? m.content.filter((c) => c.type === 'image' && c.source && c.source.type === 'base64') : [];
    if (!pics.length) { out.push(m); continue; }
    const words = m.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    const seen = await require('../vision').lookAtImages(pics.map((p) => ({ mime: p.source.media_type, data: Buffer.from(p.source.data, 'base64') })), words || 'Describe this.');
    out.push({ ...m, content: [...m.content.filter((c) => !pics.includes(c)), { type: 'text', text: `[He attached ${pics.length > 1 ? `${pics.length} pictures` : 'a picture'}. What is in ${pics.length > 1 ? 'them' : 'it'}:]\n${seen}` }] });
  }
  return out;
}

// Answer a Messages API request from the subscription, in the same shape the
// API would (SSE events when `stream`, else a message JSON). Returns {} once it
// has answered, or { error } (with `sent` when text had already gone out).
async function trySubscription(b, res) {
  const tools = b.tools || [];
  if (tools.some((t) => !String(t.type || '').startsWith('web_search'))) return { error: 'it can only search the web, no other tools' };
  b = { ...b, messages: await describeImages(b.messages) };
  if (!toCliPrompt(b.system, b.messages)) return { error: 'it takes words and pictures only' };

  const model = b.model || 'claude-sonnet-5';
  const ctrl = new AbortController();
  res.on('close', () => { if (!res.writableFinished) ctrl.abort(); });
  const sse = (ev) => res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    if (!res.headersSent) res.status(200).set({ 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    sse({ type: 'message_start', message: { id: 'msg_sub', type: 'message', role: 'assistant', model, content: [], usage: { input_tokens: 0, output_tokens: 0 } } });
    sse({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
  };
  const endStream = () => {
    sse({ type: 'content_block_stop', index: 0 });
    sse({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 0 } });
    sse({ type: 'message_stop' });
    res.end();
  };
  try {
    const text = await claudeSubRun(b.system, b.messages, {
      source: 'app proxy /ai/claude',
      model,
      search: tools.length > 0,
      timeoutMs: tools.length > 0 ? SUB_BUDGET_MS.search : SUB_BUDGET_MS.plain,
      signal: ctrl.signal,
      onText: b.stream ? (t) => { start(); sse({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } }); } : undefined,
    });
    if (b.stream) { start(); endStream(); return {}; }
    sendJson(res, 200, {
      id: 'msg_sub', type: 'message', role: 'assistant', model,
      content: [{ type: 'text', text }], stop_reason: 'end_turn',
      usage: { input_tokens: 0, output_tokens: 0 },
    });
    return {};
  } catch (e) {
    if (e.name === 'AbortError') { if (!res.writableEnded) res.end(); return { error: 'the app closed it', sent: true }; }
    if (!started) return { error: e.message };
    // Text already reached the app — close the message out rather than restart it.
    console.error(`ai proxy: claude subscription failed mid-reply (${e.message})`);
    endStream();
    return { error: e.message, sent: true };
  }
}

module.exports = r;
