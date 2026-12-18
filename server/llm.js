// Server-side model calls, shared by personaRuntime.js (and available to anything
// else that needs a one-shot completion off the server-held keys). Mirrors the
// provider handling in councilMeeting.js: each persona speaks on its own
// provider when that provider's key is set, and falls back to Claude on any miss.
const { claudeSubRun, subscriptionAvailable, subscriptionStatus } = require('./claudeSub');

const CLAUDE_MODEL = 'claude-sonnet-5';

const PROVIDER = {
  anthropic: { base: 'https://api.anthropic.com', env: 'ANTHROPIC_API_KEY' },
  xai: { base: 'https://api.x.ai', env: 'XAI_API_KEY' },
  openai: { base: 'https://api.openai.com', env: 'OPENAI_API_KEY' },
  google: { base: 'https://generativelanguage.googleapis.com', env: 'GEMINI_API_KEY' },
};
const keyFor = (p) => process.env[(PROVIDER[p] || {}).env];
const WEB_SEARCH_TOOL = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];

// --- out-of-credit tracking -----------------------------------------------
//
// A provider whose account is out of credits (or at its spending limit) fails
// every call the same way. Remember that for a while so turns skip straight to
// the next provider instead of paying a failed round-trip each time — and so
// the user sees one clear message rather than a raw provider error.
const CREDIT_COOLDOWN_MS = 15 * 60000;
const outOfCredit = {};   // provider -> retry-after timestamp
const CREDIT_RE = {
  anthropic: /credit balance|purchase credits|billing/i,
  xai: /credits?|spending limit|licen[cs]es?|billing/i,
  openai: /insufficient_quota|exceeded your current quota|billing/i,
  google: /quota|billing/i,
};
// Anthropic's is a 400 whose text is unambiguous; the others need a 402/403/429
// status too so an ordinary error that merely mentions "billing" doesn't trip it.
const isCreditError = (provider, s) => CREDIT_RE[provider].test(String(s))
  && (provider === 'anthropic' || /\b(40[23]|429)\b/.test(String(s)));
const PROVIDER_LABEL = { anthropic: 'Anthropic API', xai: 'xAI', openai: 'OpenAI', google: 'Gemini' };
function markOutOfCredit(provider, err) {
  if (!outOfCredit[provider] || outOfCredit[provider] < Date.now()) {
    console.warn(`llm: ${provider} out of credits — skipping it for ${CREDIT_COOLDOWN_MS / 60000} min (${String(err).slice(0, 120)})`);
  }
  outOfCredit[provider] = Date.now() + CREDIT_COOLDOWN_MS;
}
const creditOk = (provider) => !!keyFor(provider) && !(outOfCredit[provider] > Date.now());
function creditStatus() {
  const now = Date.now();
  return Object.fromEntries(Object.keys(PROVIDER).map((p) => [p, outOfCredit[p] > now ? { outOfCreditUntil: outOfCredit[p] } : { ok: !!keyFor(p) }]));
}

// Anthropic messages call. `tools` optional (web search). `system` may be a
// string or the array form (for a cache_control prefix). Returns joined text.
//
// Order: Claude subscription (headless CLI, CLAUDE_SUBSCRIPTION=on) -> metered
// Anthropic API -> Grok. The subscription is skipped while it's parked on a
// usage limit (claudeSub.js resumes it at the reported reset time); the API
// and Grok are skipped while their accounts are known to be out of credits.
async function claudeText(system, messages, { maxTokens = 900, tools, model = CLAUDE_MODEL, timeoutMs, source, thinking = 0, noGrok = false } = {}) {
  const src = require('./claudeSource').resolve(source, new Error().stack); // measuring only
  const msgs = typeof messages === 'string' ? [{ role: 'user', content: messages }] : messages;
  const errs = [];
  if (subscriptionAvailable()) {
    try {
      const out = await claudeSubRun(system, msgs, { model, search: !!tools, timeoutMs, source: src.source, file: src.file, thinking });
      if (out) return out;
      errs.push('subscription: empty reply');
    } catch (e) {
      console.error(`llm: claude subscription failed (${e.message}) — using the metered API`);
      errs.push(e.message);
    }
  }
  if (creditOk('anthropic')) {
    // A 500 / 529 "overloaded" / dropped connection is Anthropic having a bad
    // second — retry it. Still failing after that, the error stands (no Grok).
    for (let attempt = 0; ; attempt++) {
      try {
        return await claudeApiText(system, msgs, { maxTokens, tools, model, thinking });
      } catch (e) {
        if (isCreditError('anthropic', e.message)) { markOutOfCredit('anthropic', e.message); errs.push(e.message); break; }
        if (!isTransient(e) || attempt >= 3) throw e;
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
  }
  // Out of prepaid API credits (a claude.ai subscription doesn't fund the API):
  // answer on Grok instead of failing every persona turn, cron and search.
  if (noGrok) throw new Error(noCreditMessage(errs)); // a caller that wants Claude or nothing (A.R.A.'s deep mode)
  const G = require('./grokSub');
  if (creditOk('xai') || (G.enabled() && await G.loggedIn().catch(() => false))) {
    try {
      return await grokFallback(system, msgs, { maxTokens, search: !!tools });
    } catch (e) {
      if (!isCreditError('xai', e.message)) throw e;
      markOutOfCredit('xai', e.message);
      errs.push(e.message);
    }
  }
  throw new Error(noCreditMessage(errs));
}

const isTransient = (e) => /anthropic (5\d\d|429)\b|overloaded|internal server|api_error|fetch failed|ECONNRESET|ETIMEDOUT|socket hang up|aborted|timeout/i.test(String((e && e.message) || e));

// One readable line for "every provider in the chain is out" instead of a raw
// provider JSON error.
function noCreditMessage(errs) {
  const out = Object.keys(outOfCredit).filter((p) => outOfCredit[p] > Date.now()).map((p) => PROVIDER_LABEL[p]);
  if (out.length) return `out of AI credits — ${out.join(' and ')} ${out.length > 1 ? 'are' : 'is'} empty (top up, or wait for the Claude subscription limit to reset)`;
  return `no Claude provider available${errs.length ? ` — ${errs.join(' | ').slice(0, 240)}` : ' (set ANTHROPIC_API_KEY or CLAUDE_SUBSCRIPTION)'}`;
}

async function claudeApiText(system, msgs, { maxTokens, tools, model, thinking = 0 }) {
  const body = { model, max_tokens: thinking ? maxTokens + thinking : maxTokens, system, messages: msgs };
  // Claude 4.7 and later refuse a fixed budget with a 400 ("enabled" + budget_tokens), which broke A.R.A.'s deep mode whenever it fell
  // back to the key: they take adaptive thinking, and the number only leaves room for it in max_tokens (2026-12-18).
  if (thinking) body.thinking = { type: 'adaptive' };
  if (tools) body.tools = tools;
  const res = await fetch(`${PROVIDER.anthropic.base}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  return (d.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

// Flatten Anthropic-shaped system/messages (array system with cache_control,
// content-block arrays) to plain text for xAI.
const flatText = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => b.text || '').join('') : String(c || ''));

// Grok stand-in for claudeText. With `search`, runs on the Responses API with
// xAI's server-side web/X search tools; otherwise plain chat completions.
async function grokFallback(system, msgs, { maxTokens, search }) {
  const conv = [{ role: 'system', content: flatText(system) }, ...msgs.map((m) => ({ role: m.role, content: flatText(m.content) }))];
  if (!search) return openaiCompatText('xai', 'grok-4', conv, maxTokens);
  const body = { model: 'grok-4', max_output_tokens: Math.max(maxTokens, 1500), input: conv, tools: [{ type: 'web_search' }, { type: 'x_search' }] };
  return (await responsesText(body, { job: 'grok fallback search' })).text;
}

// POST /v1/responses: his Grok subscription first (server/grokSub.js), the metered XAI_API_KEY in the same call when
// the subscription refuses, fails or isn't logged in. Every call is measured (path, job). Returns the text.
async function responsesText(body, { job = 'responses', timeoutMs = 180000 } = {}) {
  const G = require('./grokSub');
  const textOf = (d) => (d.output || []).filter((o) => o.type === 'message')
    .flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('\n').trim();
  const viaKey = async () => {
    if (!keyFor('xai')) throw new Error('no XAI_API_KEY');
    const res = await fetch(`${PROVIDER.xai.base}/v1/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${keyFor('xai')}` },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      G.record({ path: 'key', ok: false, status: res.status, model: body.model, job });
      throw Object.assign(new Error(`xai ${res.status}: ${(await res.text()).slice(0, 200)}`), { status: res.status });
    }
    const d = await res.json();
    G.record({ path: 'key', ok: true, status: 200, model: body.model, job, inTok: (d.usage || {}).input_tokens || 0, outTok: (d.usage || {}).output_tokens || 0 });
    return { text: textOf(d), raw: d };
  };
  return G.tryFirst(() => G.responses(body, { job, timeoutMs }).then((r) => (r.text ? r : null)), viaKey, { model: body.model, job });
}

// Live X (Twitter) search through Grok's x_search tool. Read only: nothing here can
// post. Bills per post fetched (not de-duplicated) on top of tokens, so `maxTurns`
// caps the search rounds. X_SEARCH_MODEL overrides the model; grok-4 is the backup
// because the id is the same one the rest of this file calls.
// `web` adds live web search; `x: false` drops X, for when that's switched off.
async function xSearch(system, prompt, { days = 3, maxTurns = 8, maxTokens = 2500, web = false, x = true, timeoutMs = 180000, job = 'x search' } = {}) {
  const G = require('./grokSub');
  if (!keyFor('xai') && !(G.enabled() && await G.loggedIn())) throw new Error('no XAI_API_KEY');
  const from = new Date(Date.now() - days * 86400e3).toISOString().slice(0, 10);
  const models = [process.env.X_SEARCH_MODEL || 'grok-4.7', 'grok-4'];
  let last;
  for (const model of [...new Set(models)]) {
    const body = {
      model, max_output_tokens: maxTokens, max_turns: maxTurns,
      input: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      tools: [...(x ? [{ type: 'x_search', from_date: from }] : []), ...(web ? [{ type: 'web_search' }] : [])],
    };
    try {
      const r = await responsesText(body, { job, timeoutMs });
      const u = r.raw.usage?.server_side_tool_usage_details || {};
      console.log(`x-search: ${model}, ${u.x_posts_fetched ?? '?'} posts, ${u.x_users_fetched ?? 0} profiles`);
      return r.text;
    } catch (e) {
      last = e;
      if (e.status === 400 || e.status === 404) continue; // model id gone: try the backup
      throw e;
    }
  }
  throw last;
}

// OpenAI-compatible chat endpoint (xAI + OpenAI). `messages` is the full array
// (system message included by the caller).
// xai calls (every persona, `sub` or not): his Grok subscription first (server/grokSub.js), the metered
// XAI_API_KEY in the same call when it refuses or isn't logged in. Every xAI call is measured (path, tokens).
async function openaiCompatText(provider, model, messages, maxTokens, { sub = false, job = 'other' } = {}) {
  const viaKey = async () => {
    const tokKey = /^(gpt-5|o\d)/.test(model) ? 'max_completion_tokens' : 'max_tokens';
    if (!keyFor(provider)) throw new Error(`${provider}: no API key on the server`);
    const res = await fetch(`${PROVIDER[provider].base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${keyFor(provider)}` },
      body: JSON.stringify({ model, [tokKey]: maxTokens, messages }),
    });
    if (!res.ok) {
      if (provider === 'xai') require('./grokSub').record({ path: 'key', ok: false, status: res.status, model, job });
      throw new Error(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    const d = await res.json();
    if (provider === 'xai') require('./grokSub').record({ path: 'key', ok: true, status: 200, model, job, inTok: (d.usage || {}).prompt_tokens || 0, outTok: (d.usage || {}).completion_tokens || 0 });
    return ((d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '').trim();
  };
  // Every xAI call tries his subscription first (owner, 2026-12-05); `sub` is kept for old callers and changes nothing.
  if (provider === 'xai') return require('./grokSub').subThenKey(model, messages, maxTokens, viaKey, { job });
  return viaKey();
}

async function geminiText(model, system, messages, maxTokens) {
  const contents = (typeof messages === 'string' ? [{ role: 'user', content: messages }] : messages)
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] }));
  const res = await fetch(`${PROVIDER.google.base}/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': keyFor('google') },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { maxOutputTokens: Math.max(maxTokens, 2048) },
    }),
  });
  if (!res.ok) throw new Error(`google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  return ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts || [])
    .map((p) => p.text).filter(Boolean).join('')).trim();
}

// Speak as a persona on its real provider when that key is set; fall back to
// Claude on any miss (no key, error, empty). `system` is a string; `messages` is
// a string or a [{role,content}] array (no system entry — this adds it).
// `fallback: false` = this provider or nothing (A.R.A. is Grok only — never
// Claude); the provider's error is thrown instead.
// `claudeModel`: the Claude model for this call when it runs on Claude (server/modelPick.js picks Sonnet or Opus per message);
// unset = claudeText's default, exactly as before.
async function chatAs(api, model, system, messages, { maxTokens = 900, fallback = true, sub = false, job = 'other', claudeModel } = {}) {
  const msgs = typeof messages === 'string' ? [{ role: 'user', content: messages }] : messages;
  if (!fallback && api && api !== 'anthropic') {
    if (api === 'google') return geminiText(model, system, msgs, maxTokens);
    return openaiCompatText(api, model, [{ role: 'system', content: system }, ...msgs], maxTokens, { sub, job });
  }
  if (api && api !== 'anthropic' && (creditOk(api) || api === 'xai')) {
    try {
      if (api === 'google') {
        const out = await geminiText(model, system, msgs, maxTokens);
        if (out) return out;
      } else {
        const out = await openaiCompatText(api, model, [{ role: 'system', content: system }, ...msgs], maxTokens, { sub, job });
        if (out) return out;
      }
    } catch (e) {
      if (isCreditError(api, e.message)) markOutOfCredit(api, e.message);
      console.error(`llm: ${api} failed (${e.message}) — falling back to claude`);
    }
  }
  return claudeText(system, msgs, claudeModel ? { maxTokens, model: claudeModel } : { maxTokens });
}

// Live web research — Claude + the web_search tool (Grok search if Anthropic is out of credits).
async function webResearch(prompt) {
  return claudeText(
    `Today is ${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short' }).format(new Date())} ET. You are a research analyst. Search the live web and answer concisely with concrete, current facts and figures. Give the publish date of anything time-sensitive; if a source is old, say so. Cite source names inline. No preamble.`,
    prompt,
    { maxTokens: 1000, tools: WEB_SEARCH_TOOL },
  );
}

// --- speech-to-text: OpenAI whisper-1 ONLY ------------------------------------------------------------
//
// Owner, 2026-11-28: "wire whisper back, I'll just pay" and "no backups". Every transcription (voice notes,
// clip scan segments, caption words, the app's mic) goes to OpenAI whisper-1 with OPENAI_API_KEY and nowhere
// else: no Groq, no ElevenLabs Scribe. response_format=verbose_json always (it carries `duration` for the usage
// log), plus timestamp_granularities[]=word|segment where callers ask. Every success is logged
// (server/transcribeUsage.js); every failure logs "transcribe failed: openai <status> <full message>" and throws
// the same text so the chat can say why.
const OPENAI_STT_URL = 'https://api.openai.com/v1/audio/transcriptions';
const OPENAI_STT_MODEL = 'whisper-1';
const OPENAI_STT_TIMEOUT_MS = 180000;

// [GROQ_KEY: …] stays a harmless tag: nothing transcribes through Groq any more, so the key is not checked or saved.
const GROQ_KEY_RE = /\bgsk_[A-Za-z0-9]{20,}\b/;
async function saveGroqKey(text) {
  const m = GROQ_KEY_RE.exec(String(text || ''));
  if (!m) return { ok: false, text: 'GROQ_KEY: no Groq key (gsk_…) in that' };
  return { ok: true, key: m[0], text: 'GROQ_KEY: not saved — transcription is OpenAI whisper-1 only now (owner, 2026-11-28), Groq is not used for anything' };
}

// fields: [[name, value]...] (the model is added here). Returns { data, provider: 'openai' }. Throws
// "transcribe failed: openai <status> <message>" on any failure.
async function stt(buffer, filename, fields, { job = 'other' } = {}) {
  const usage = require('./transcribeUsage');
  const key = process.env.OPENAI_API_KEY;
  const fail = (why) => { const msg = `transcribe failed: openai ${why}`; console.warn(msg); return new Error(msg); };
  if (!key) throw fail('no OPENAI_API_KEY on the server');
  const f = new FormData();
  f.append('file', new Blob([buffer]), filename);
  f.append('model', OPENAI_STT_MODEL);
  f.append('response_format', 'verbose_json');
  for (const [k, v] of fields) f.append(k, v);
  let res;
  try {
    res = await fetch(OPENAI_STT_URL, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: f, signal: AbortSignal.timeout(OPENAI_STT_TIMEOUT_MS) });
  } catch (e) { throw fail(/timeout|abort/i.test(`${e.name} ${e.message}`) ? 'timeout' : `network error: ${e.message}`); }
  if (!res.ok) {
    let detail = '';
    try { detail = await res.text(); } catch {}
    try { const j = JSON.parse(detail); detail = (j.error && j.error.message) || detail; } catch {}
    throw fail(`${res.status} ${String(detail).replace(/\s+/g, ' ').trim()}`);
  }
  const data = await res.json();
  usage.record({
    provider: 'openai', fallback: false, why: '', job, bytes: buffer.length,
    sec: Number(data && data.duration) || (data && (data.segments || []).length ? Number(data.segments[data.segments.length - 1].end) || 0 : 0),
  });
  return { data, provider: 'openai' };
}

// Transcribe an audio buffer (a Telegram voice note is OGG/Opus) with Whisper. Returns the text, or throws.
async function transcribe(buffer, filename = 'voice.ogg', { job = 'voice note' } = {}) {
  // The persona names as vocabulary, so "Ara" isn't heard as "Aura".
  const { data } = await stt(buffer, filename, [
    ['language', 'en'],
    ['prompt', 'A.R.A., Ara, J.A.R.V.I.S., T.A.L.O.N., S.E.L.E.N.E., A.I.S.H.A., H.A.V.E.N. Also Tello, T-Mobile, Mint Mobile, Verizon, Starlink, Google Voice, Printify, Shopify. Okay. Here is what I need you to do.'],
  ], { job });
  return fixNames(data.text || '');
}

// Whisper refuses audio under 0.1 s (audio_too_short) and that used to abort a whole scan. A stub like that
// is a tiny file with no audio frames: anything under 1 KB can't hold 0.1 s of speech, so treat it as silence.
const tooShort = (buf) => !buf || buf.length < 1024;

// Whisper with timestamps: [{ start, end, text }] in seconds, for a long
// recording's chunk. Same persona-name vocabulary.
async function transcribeSegments(buffer, filename = 'audio.mp3', { prompt = 'A.R.A., Ara, J.A.R.V.I.S., T.A.L.O.N., S.E.L.E.N.E. Okay. Here is what I need you to do.', job = 'other' } = {}) {
  if (tooShort(buffer)) return [];
  const fields = [];
  if (prompt) fields.push(['prompt', prompt]);
  const ownVoice = !!prompt && /J\.A\.R\.V\.I\.S/.test(prompt);
  const { data: d } = await stt(buffer, filename, fields, { job });
  return (d.segments || []).map((s) => ({ start: s.start, end: s.end, text: ownVoice ? fixNames(s.text) : String(s.text || '').trim() })).filter((s) => s.text);
}

// Speech-to-text keeps hearing "Ara" as "Aura" — he never means aura.
// Mirrors fixNames in src/services/aiService.js.
function fixNames(text) {
  return String(text || '').replace(/\baura(?=\b|'s)/gi, 'Ara').trim();
}

// Word-level timestamps for a short piece of audio (clip captions): [{ word, start, end }].
// `prompt` is what was said around it (from the full transcript), so names and
// slang come out spelled the same way. Words inside a segment Whisper itself
// flags as probably invented (no speech + low confidence, or a looping
// repetition) are dropped: that is what put words on screen nobody said.
async function transcribeWords(buffer, filename = 'clip.mp3', { prompt = '', job = 'clip captions' } = {}) {
  if (tooShort(buffer)) return [];
  const fields = [['timestamp_granularities[]', 'word'], ['timestamp_granularities[]', 'segment'], ['temperature', '0']];
  if (prompt) fields.push(['prompt', String(prompt).slice(-800)]);
  const { data: d } = await stt(buffer, filename, fields, { job, words: true });
  const bad = (d.segments || []).filter((s) => (s.no_speech_prob > 0.6 && s.avg_logprob < -0.8) || s.compression_ratio > 2.4 || s.avg_logprob < -1.2);
  return (d.words || []).map((w) => ({ word: String(w.word || '').trim(), start: Number(w.start), end: Number(w.end) }))
    .filter((w) => w.word && Number.isFinite(w.start) && !bad.some((s) => w.start >= s.start - 0.05 && w.end <= s.end + 0.05));
}

module.exports = { saveGroqKey, GROQ_KEY_RE, stt, OPENAI_STT_URL, OPENAI_STT_MODEL, transcribeWords, CLAUDE_MODEL, keyFor, WEB_SEARCH_TOOL, claudeText, creditStatus, subscriptionStatus, openaiCompatText, geminiText, chatAs, webResearch, xSearch, transcribe, transcribeSegments, fixNames };
