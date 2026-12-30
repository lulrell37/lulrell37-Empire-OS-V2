// Subscription-billed Claude, via the Claude Code CLI running headless.
//
// Nothing here is paid per token: this drives the
// `claude` binary authenticated with a long-lived OAuth token minted from a
// Claude Pro/Max account, so calls draw down that subscription's usage pool.
//
//   Setup (once, on any machine logged into the Pro/Max account):
//     $ claude setup-token          # prints a token starting sk-ant-oat...
//   Then on the server set:
//     CLAUDE_SUBSCRIPTION=on
//     CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat...
//
// Limit handling: the CLI reports the subscription's rate-limit state on every
// call (`rate_limit_event` — status + resetsAt). When it says "rejected" (usage
// limit hit), the subscription is parked until that reset time and every caller
// is answered on Grok (llm.js); the first call after the reset tries the
// subscription again. Any other CLI failure falls back to the API for that one
// call only.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const LIMIT_COOLDOWN_MS = 30 * 60000;   // when a limit is hit but no reset time came back
let limitedUntil = 0;
// The reset time Claude names isn't always the real one (2026-12-21: the limit was reset days early and the server sat on the backups).
// So while parked, one call every half hour tries the subscription; the first that works ends the wait, for the engine too.
const PROBE_MS = 30 * 60000; let nextProbe = 0;

// CLAUDE_CODE_OAUTH_TOKEN is the normal way to authenticate on the server; a
// machine where `claude` is already logged in works without it.
function enabled() {
  return process.env.CLAUDE_SUBSCRIPTION === 'on';
}

// On, configured, and not parked on a usage limit.
function subscriptionAvailable(peek = false) {
  if (!enabled()) return false;
  if (limitedUntil && Date.now() >= limitedUntil) {
    console.log('claude subscription: usage window reset — back on the subscription');
    limitedUntil = 0;
  }
  if (authFailedUntil && Date.now() >= authFailedUntil) authFailedUntil = 0;
  if (limitedUntil && !authFailedUntil && !peek && Date.now() >= nextProbe) { nextProbe = Date.now() + PROBE_MS; return true; }
  return !limitedUntil && !authFailedUntil;
}

function markLimited(resetsAtMs) {
  const until = resetsAtMs && resetsAtMs > Date.now() ? resetsAtMs : Date.now() + LIMIT_COOLDOWN_MS;
  if (until > limitedUntil) {
    if (!limitedUntil) nextProbe = Date.now() + PROBE_MS;
    limitedUntil = until;
    console.warn(`claude subscription: usage limit hit — answering on Grok until ${new Date(until).toISOString()}`);
  }
}

// A rejected login (expired / revoked CLAUDE_CODE_OAUTH_TOKEN) used to look
// like any one-off CLI failure: every single call quietly fell through to the
// next provider, forever, with nothing but a log line. Now it parks the
// subscription for an hour, tells the owner on Telegram once, and shows in
// GET /health until a call succeeds again.
const AUTH_COOLDOWN_MS = 60 * 60000;
let authFailedUntil = 0;
let lastError = null;
let ownerTold = false;
const AUTH_RE = /authentication_failed|invalid.{0,20}(api key|token|bearer)|oauth token|\b401\b|not logged in|please run \/login|token (has )?expired|revoked/i;
function markAuthFailed(msg) {
  authFailedUntil = Date.now() + AUTH_COOLDOWN_MS;
  lastError = { at: Date.now(), kind: 'auth', message: String(msg).slice(0, 300) };
  console.error(`claude subscription: LOGIN REJECTED (${lastError.message}) — every Claude call is answered on Grok until CLAUDE_CODE_OAUTH_TOKEN is fixed. Retrying in 1h.`);
  if (!ownerTold) {
    ownerTold = true;
    require('./telegram').notifyOwner(
      `⚠️ Claude subscription login was rejected, so Claude's personas are answering on Grok until it's fixed.\n\n${lastError.message}\n\nFix: run \`claude setup-token\` on a machine logged into your Pro/Max account and put the new token in the deployment's CLAUDE_CODE_OAUTH_TOKEN secret, then republish.`,
      { voiceAfter: true },
    ).catch(() => {});
  }
}

// The engine (server/jarvisEngine.js) saw a limit on its own CLI: park the shared subscription state the same way.
function noteLimit(resetsAtMs, msg) {
  markLimited(resetsAtMs || 0);
  lastError = { at: Date.now(), kind: 'limit', message: String(msg || '').slice(0, 300) };
}
function clearLimit() {
  if (!limitedUntil) return;
  limitedUntil = 0; lastError = null; console.log('claude subscription: the limit is already lifted — back on the subscription');
  try { const l = require('./jarvisEngine')._limits; for (const k of Object.keys(l)) delete l[k]; } catch { /* the engine clears its own at the reset */ }
}
const limitedNow = () => { subscriptionAvailable(true); return !!limitedUntil && Date.now() < limitedUntil; };
const limitedUntilMs = () => (limitedNow() ? limitedUntil : 0);

function status() {
  return {
    enabled: enabled(),
    tokenSet: !!process.env.CLAUDE_CODE_OAUTH_TOKEN,
    limited: !!limitedUntil && Date.now() < limitedUntil, limitedUntil: limitedUntil || null,
    authFailed: authFailedUntil > Date.now(), lastError,
  };
}

// Locate the `claude` executable: explicit override, then the installed
// package, then whatever is on PATH.
let cliPath;
function resolveCli() {
  if (cliPath) return cliPath;
  if (process.env.CLAUDE_CLI_PATH) return (cliPath = process.env.CLAUDE_CLI_PATH);
  try {
    const pkgJson = require.resolve('@anthropic-ai/claude-code/package.json');
    const { bin } = require(pkgJson);
    const rel = typeof bin === 'string' ? bin : (bin && bin.claude);
    if (rel) return (cliPath = path.join(path.dirname(pkgJson), rel));
  } catch {
    /* not installed as a dependency — fall through */
  }
  return (cliPath = 'claude');
}

// Anthropic content (string or block array) -> plain text. Returns null if it
// carries anything the CLI prompt can't (images, documents).
function blockText(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (!Array.isArray(c)) return String(c);
  let out = '';
  for (const b of c) {
    if (b.type === 'text') out += b.text || '';
    else if (b.type === 'tool_result') out += blockText(b.content);
    else return null;
  }
  return out;
}

// System (string or cache_control block array) + messages -> the CLI's
// --system-prompt and single prompt string. Returns null when the request
// can't be expressed that way (images etc.), so the caller uses the API.
function toCliPrompt(system, messages) {
  const sys = blockText(system);
  if (sys == null) return null;
  const msgs = typeof messages === 'string' ? [{ role: 'user', content: messages }] : (messages || []);
  const parts = [];
  for (const m of msgs) {
    const t = blockText(m.content);
    if (t == null) return null;
    parts.push(msgs.length === 1 ? t : `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${t}`);
  }
  let prompt = parts.join('\n\n');
  if (msgs.length > 1) prompt = `Conversation so far — reply as the Assistant to the last User message. Output only your reply.\n\n${prompt}`;
  return { system: sys, prompt };
}

// Each `claude` CLI is its own ~200-400 MB process (and a worker's Chrome about
// as much). With no cap, a few persona turns + loops + J.A.R.V.I.S.'s engine at
// once ran the 2 GB machine out of RAM (2026-11-22: 114 MB free, event loop 10 s
// late, froze). Two pools:
//   cli   — the personas' one-shot calls: CLAUDE_CLI_MAX (4; 2 until 2026-12-23,
//           when replies took 1-4 minutes with 2.6 GB free) at once, one of them kept for his own
//           messages, which also go first in line; one that
//           can't start in CLAUDE_CLI_WAIT_S (90 s) fails, so the caller uses
//           Grok instead of the server thrashing.
//   talk  — A.R.A. talking to him: always one of her own; a second message at the same second uses the live place in `cli`.
//   jarvis — J.A.R.V.I.S.'s own engine: always one of his own, so he's never
//           stuck behind a worker (owner: "I need Jarvis open 100% of the time").
//   heavy — browser workers on the server (a Chrome each): CLAUDE_HEAVY_MAX (1)
//           at once. Code workers run on GitHub, not here (server/workers.js).
// Nothing new starts in either while the machine has under
// CLAUDE_CLI_MIN_FREE_MB (350) available.
const POOLS = {
  talk: { max: () => 1, running: 0, waiters: [] }, // A.R.A. answering him: hers alone, like J.A.R.V.I.S.'s (2026-12-30)
  cli: { max: () => Number(process.env.CLAUDE_CLI_MAX) || 4, running: 0, waiters: [] },
  jarvis: { max: () => 1, running: 0, waiters: [] },
  heavy: { max: () => Number(process.env.CLAUDE_HEAVY_MAX) || 1, running: 0, waiters: [] },
};
const MIN_FREE = () => (Number(process.env.CLAUDE_CLI_MIN_FREE_MB) || 350) * 1048576;
const WAIT_MS = () => (Number(process.env.CLAUDE_CLI_WAIT_S) || 90) * 1000;
function freeMem() {
  try { const m = /MemAvailable:\s*(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8')); if (m) return Number(m[1]) * 1024; } catch { /* not linux */ }
  return os.freemem();
}
let pumpTimer = null;
function pump() {
  for (const p of Object.values(POOLS)) {
    // One start per pass: the memory a new process takes shows up only after it starts.
    if (!p.waiters.length || p.running >= p.max() || freeMem() < MIN_FREE()) continue;
    const i = p.waiters.findIndex((w) => w.live); // what he is waiting on goes first
    if (i < 0 && p === POOLS.cli && p.max() >= 3 && p.running >= p.max() - 1) continue; // the last one is his
    p.running++; p.waiters.splice(Math.max(0, i), 1)[0].go();
  }
  if (!pumpTimer && Object.values(POOLS).some((p) => p.waiters.length)) pumpTimer = setTimeout(() => { pumpTimer = null; pump(); }, 2000);
}
// Resolves to a release() once a slot is free; rejects after the wait, or on `signal`.
function cliSlot({ pool = 'cli', waitMs, signal } = {}) {
  if (pool === 'cli' && require('./claudeSource').isTalk() && !POOLS.talk.running && !POOLS.talk.waiters.length) { pool = 'talk'; waitMs = waitMs || WAIT_MS(); }
  const p = POOLS[pool] || POOLS.cli;
  const wait = waitMs || (pool === 'cli' ? WAIT_MS() : 6 * 3600000);
  return new Promise((resolve, reject) => {
    let released = false;
    const release = () => { if (released) return; released = true; p.running--; pump(); };
    const drop = (err) => { clearTimeout(w.t); const i = p.waiters.indexOf(w); if (i >= 0) { p.waiters.splice(i, 1); reject(err); } };
    const onAbort = () => drop(Object.assign(new Error('cancelled while waiting'), { name: 'AbortError' }));
    const w = { live: require('./claudeSource').isLive(), go: () => { clearTimeout(w.t); if (signal) signal.removeEventListener('abort', onAbort); resolve(release); } };
    w.t = setTimeout(() => drop(new Error(`claude cli: server busy (${p.running} running, ${Math.round(freeMem() / 1048576)} MB free) — not starting another`)), wait);
    if (signal) { if (signal.aborted) return reject(Object.assign(new Error('cancelled'), { name: 'AbortError' })); signal.addEventListener('abort', onAbort); }
    p.waiters.push(w);
    pump();
  });
}
const cliLoad = () => ({ ...Object.fromEntries(Object.entries(POOLS).map(([k, p]) => [k, { running: p.running, waiting: p.waiters.length }])), freeMb: Math.round(freeMem() / 1048576) });
// SIGTERM, then SIGKILL: a timed-out CLI left running kept its memory.
function killHard(child) {
  try { child.kill('SIGTERM'); } catch {}
  setTimeout(() => { if (child.exitCode == null && !child.signalCode) { try { child.kill('SIGKILL'); } catch {} } }, 5000).unref();
}

// "You've hit your weekly limit · resets Dec 10, 1am (UTC)" (2026-12-09) matched none of the old wording, so the limit was never
// noticed: health said limited:false and every call, J.A.R.V.I.S.'s engine included, kept starting a CLI that failed at once.
const LIMIT_RE = /usage limit|hit your (?:\w+ )?limit|(?:weekly|session|daily|monthly) limit|rate.?limit|limit reached|out of (?:extra )?usage|resets? (?:at )?\d/i;

// One completion on the subscription. `onText(delta)` streams text as it comes.
// Resolves to the full reply text; rejects on any failure. `search` gives the
// model the WebSearch tool (standing in for the API's web_search tool).
async function claudeSubRun(system, messages, opts = {}) {
  const release = await cliSlot();
  try { return await runCli(system, messages, opts); } finally { release(); }
}

function runCli(system, messages, { model = 'claude-sonnet-5', search = false, onText, signal, timeoutMs, source, file, thinking = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const p = toCliPrompt(system, messages);
    if (!p) return reject(new Error('claude cli: request has non-text content'));
    // Linux caps one argv string at 128 KiB (MAX_ARG_STRLEN), and a persona's
    // system prompt + chat history can pass that — the spawn then failed with
    // E2BIG and the turn quietly went elsewhere. The conversation goes
    // in on stdin; a system prompt that's too big for argv goes via a temp file.
    let sysFile = null;
    let sysArgs = ['--system-prompt', p.system];
    if (Buffer.byteLength(p.system) > 100 * 1024) {
      try {
        sysFile = path.join(os.tmpdir(), `persona-sys-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
        fs.writeFileSync(sysFile, p.system, { mode: 0o600 });
        sysArgs = ['--system-prompt-file', sysFile];
      } catch (e) {
        return reject(new Error(`claude cli: couldn't stage the system prompt (${e.message})`));
      }
    }
    const cleanup = () => { if (sysFile) { try { fs.unlinkSync(sysFile); } catch {} sysFile = null; } };
    const args = [
      '-p',
      '--model', model,
      ...sysArgs,
      '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--tools', search ? 'WebSearch' : '',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--setting-sources', '',
    ];
    if (search) args.push('--allowedTools', 'WebSearch');
    // Drop any API key left in the environment so the CLI authenticates with the
    // OAuth token (subscription), never the API key.
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_AUTH_TOKEN;
    if (thinking) env.MAX_THINKING_TOKENS = String(thinking); // extended thinking budget for this call only

    // Neutral cwd so no CLAUDE.md or project settings leak into the persona.
    const child = spawn(resolveCli(), args, { env, cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    child.on('close', cleanup);
    child.on('error', cleanup);
    child.stdin.on('error', () => {}); // EPIPE if the CLI exits before reading it all
    child.stdin.end(p.prompt);
    let text = '';
    let buf = '';
    let stderr = '';
    let result = null;
    let rejected = false;   // the CLI reported the usage limit (with its reset time)
    let authRejected = false; // Anthropic rejected the OAuth token
    let settled = false;
    const finish = (fn) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      fn();
    };
    const onAbort = () => { killHard(child); finish(() => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))); };
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort);
    }
    const timer = setTimeout(() => { killHard(child); finish(() => reject(new Error('claude cli: timed out'))); }, timeoutMs || (search ? 240000 : 150000));

    const handle = (line) => {
      let ev;
      try { ev = JSON.parse(line); } catch { return; }
      if (ev.type === 'stream_event' && !ev.parent_tool_use_id) {
        const e = ev.event || {};
        if (e.type === 'content_block_delta' && e.delta && e.delta.type === 'text_delta' && e.delta.text) {
          text += e.delta.text;
          if (onText) onText(e.delta.text);
        } else if (e.type === 'message_start' && text && search) {
          // A new assistant message after a search round — keep paragraphs apart.
          text += '\n\n';
          if (onText) onText('\n\n');
        }
      } else if (ev.type === 'system' && ev.subtype === 'api_retry' && ev.error_status === 401) {
        // Don't sit through the CLI's ten retries of a rejected login.
        authRejected = true;
        killHard(child);
      } else if (ev.type === 'rate_limit_event') {
        const info = ev.rate_limit_info || {};
        if (info.status === 'rejected') { rejected = true; markLimited(info.resetsAt ? info.resetsAt * 1000 : 0); }
      } else if (ev.type === 'result') {
        result = ev;
      }
    };
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
    });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (e) => finish(() => reject(new Error(`claude cli: ${e.message}`))));
    child.on('close', (code) => {
      if (buf.trim()) handle(buf);
      finish(() => {
        // Every call that reached a result is measured, failed ones too (they cost usage as well).
        if (result) { try { require('./workerUsage').recordCli(result, { source: source || require('./claudeSource').resolve(null).source, file, ok: !result.is_error && result.subtype === 'success' }); } catch { /* measuring never blocks a reply */ } }
        if (result && !result.is_error && result.subtype === 'success') {
          ownerTold = false;
          clearLimit();
          return resolve(String(text || result.result || '').trim());
        }
        const msg = authRejected ? 'Anthropic rejected the subscription login (401 authentication_failed)'
          : (result && (result.result || (result.errors || []).join('; ') || result.subtype)) || stderr.slice(0, 200) || `exit ${code}`;
        if (authRejected || AUTH_RE.test(msg)) markAuthFailed(msg);
        else if (!rejected && LIMIT_RE.test(msg)) markLimited(0);
        else lastError = { at: Date.now(), kind: 'other', message: String(msg).slice(0, 300) };
        reject(Object.assign(new Error(`claude cli: ${String(msg).slice(0, 240)}`), { partial: text }));
      });
    });
  });
}

module.exports = { noteLimit, limitedNow, limitedUntilMs, claudeSubRun, cliSlot, killHard, cliLoad, subscriptionAvailable, subscriptionEnabled: enabled, subscriptionStatus: status, toCliPrompt };
