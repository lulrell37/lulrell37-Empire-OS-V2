// J.A.R.V.I.S.'s engine: a real Claude Code session.
//
// When Mr. Burrus talks to J.A.R.V.I.S. (app or Telegram), the message goes to
// Claude Code running headless in its own clone of the Empire OS repo, with its
// full toolset: read and edit code, run commands and tests, git, web. It keeps
// one ongoing session (resumed every turn), so it remembers the conversation
// and what it was working on. Its final message is what J.A.R.V.I.S. says: he
// stays himself (his persona is appended to Claude Code's own system prompt),
// Claude Code is the brain behind him.
//
//   JARVIS_ENGINE=off               back to the plain chat model
//   JARVIS_ENGINE_MODEL             front-desk turns: env, else app_settings.jarvis_engine_model, else
//                                   claude-sonnet-5 (owner's call 2026-12-09, usage); code jobs stay on claude-opus-5-6
//   JARVIS_PERMISSION_MODE          default auto (Claude Code's auto mode: risky
//                                   actions are refused, not asked about)
//   JARVIS_WORKDIR                  default ~/jarvis-workspace
//   JARVIS_ENGINE_TIMEOUT_MIN       default 30
//
// A turn is never dropped without a word: every running turn is logged to
// <workdir>/turns.json, and the session id is saved the moment Claude Code
// reports it. If the server restarts mid-turn, recover() (run at boot) tells him
// on J.A.R.V.I.S.'s Telegram bot and resumes the work once in the same session.
// An app job keeps running when the app stops listening (he left the chat, sent
// something else, the phone slept): only the app's stop button cancels it, and
// a result nobody collected goes out on Telegram (routes/telegram.js
// jarvisOutOfBand), command tags and all.
//
// Auth is the Claude subscription (CLAUDE_CODE_OAUTH_TOKEN), never a metered key.
// Without GITHUB_TOKEN there is no clone to work in, so it runs read-only in the
// deployed checkout.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

// Front-desk turns (his Telegram / app messages) run on Sonnet by default (owner approved 2026-12-09 after the
// usage report: Opus front-desk turns were $992 of $1,150 over Dec 6-9). Order: env JARVIS_ENGINE_MODEL, else
// app_settings.jarvis_engine_model (set by [ENGINE_MODEL: sonnet|opus], no redeploy), else Sonnet. Code jobs and
// workers stay on Opus (JARVIS_CODE_MODEL). A failing Sonnet turn is retried once on Opus.
const SONNET = 'claude-sonnet-5';
const OPUS = 'claude-opus-5-6';
const FABLE = 'claude-fable-5-2'; // owner, 2026-12-13: "I need everything on Fable" ([ENGINE_MODEL: fable])
let settingModel = null;
const modelId = (v) => { const t = String(v || '').trim().toLowerCase(); if (!t) return null; if (t === 'sonnet') return SONNET; if (t === 'opus') return OPUS; if (t === 'fable') return FABLE; return /^claude-[a-z0-9.-]+$/.test(t) ? t : null; };
async function refreshModel() {
  try { settingModel = modelId(await require('./syncStore').getSetting('jarvis_engine_model', null)); }
  catch { /* no database: keep the last value */ }
}
const FRONT_MODEL = () => modelId(process.env.JARVIS_ENGINE_MODEL) || settingModel || SONNET;
const CODE_MODEL = () => modelId(process.env.JARVIS_CODE_MODEL) || OPUS;
const MODEL = () => FRONT_MODEL();
const modelName = (v) => modelId(v) || '';
const isSonnet = (m) => /sonnet/i.test(String(m || ''));
// Front-desk models that get one retry on Opus when a turn fails: Sonnet, and Fable (its id isn't proven on a real run yet).
const retriesOnOpus = (m) => /sonnet|fable/i.test(String(m || ''));
// [ENGINE_MODEL: sonnet|opus] — his own message only (the caller checks); bare = show.
const ENGINE_MODEL_TOOL = ` - [ENGINE_MODEL: sonnet|opus|fable] — which model your Claude Code engine runs your front-desk turns on (default Sonnet: much cheaper; code jobs run on their own model). Only on his own message ("use Opus for yourself", "switch back to Sonnet"); [ENGINE_MODEL] alone shows it.`;
async function setModelTag(arg, ownerArg) {
  // ownerArg: true/false (the caller already judged his words) or his message text (own() decides).
  const ownerOk = typeof ownerArg === 'boolean' ? ownerArg : !!String(require('./ownerWords').own(String(ownerArg || '')) || '').trim();
  const want = String(arg || '').trim();
  await refreshModel();
  const env = process.env.JARVIS_ENGINE_MODEL ? ' (set by the server\'s JARVIS_ENGINE_MODEL, which wins over this tag)' : '';
  if (!want) return `Your front-desk engine runs on ${modelWord(FRONT_MODEL())} (${FRONT_MODEL()})${env}. Code jobs run on ${CODE_MODEL()}.`;
  if (!ownerOk) return 'ENGINE_MODEL refused: not changed — only on his own message saying which model to use. Nothing changed.';
  const id = modelId(want);
  if (!id || !/sonnet|opus|fable/i.test(id)) return `ENGINE_MODEL: "${want.slice(0, 40)}" isn't sonnet, opus or fable — isn't a model I know. Nothing changed.`;
  await require('./syncStore').setSetting('jarvis_engine_model', id);
  settingModel = id;
  return `Front-desk turns now run on ${modelWord(id)} (${id}) from his next message${env}. Code jobs stay on ${CODE_MODEL()}.`;
}
const PERMISSION = () => process.env.JARVIS_PERMISSION_MODE || 'auto';
const ROOT = () => process.env.JARVIS_WORKDIR || path.join(os.homedir(), 'jarvis-workspace');
const TIMEOUT_MS = () => (Number(process.env.JARVIS_ENGINE_TIMEOUT_MIN) || 30) * 60000;
// A fresh session after 5 minutes with no turns (owner's call, 2026-12-07: "Let's do
// the five minutes"; it was an hour from 2026-11-21): the prompt cache is cold by
// then anyway, so resuming would re-read the whole transcript at full price. The
// new session starts with the last few messages of the chat (`recent`), so a
// follow-up still lands. The gap is env JARVIS_SESSION_GAP_MIN if set (env wins),
// else app_settings `jarvis_session_gap_min` (minutes, read before each turn so it
// changes without a redeploy), else 5. "No turns" is measured from when the last
// turn ENDED (touchSession), and a turn already running is never cut by it.
const DEFAULT_GAP_MIN = 5;
let settingGapMin = null;
const gapMin = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
const SESSION_IDLE_MS = () => (gapMin(process.env.JARVIS_SESSION_GAP_MIN) || settingGapMin || DEFAULT_GAP_MIN) * 60000;
async function refreshGap() {
  try { settingGapMin = gapMin(await require('./syncStore').getSetting('jarvis_session_gap_min', null)); }
  catch { /* no database: keep the last value */ }
}
const _setGap = (v) => { settingGapMin = gapMin(v); };
// …and a fresh session every night (owner's call, 2026-11-20): every turn resends
// the whole conversation, so a day-long session got heavy on his Max limit. What
// matters carries over anyway (his memory, the owner profile, open threads, notes).
const dayET = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const READ_ONLY_TOOLS = 'Read,Grep,Glob,WebSearch,WebFetch';
// DESK MODE (owner, 2026-11-23: "all jarvis tasks should go to a bot"): his own
// engine can only look (read-only tools) and each turn is capped at JARVIS_DESK_MIN
// (4) minutes, so anything that does work goes to a worker; a turn that runs past
// the cap is handed to a worker automatically (personaRuntime). JARVIS_DESK=off
// gives him back the full workshop.
const DESK = () => process.env.JARVIS_DESK !== 'off';
// 20 minutes with full tools (he does real work in his own turn now); the read-only desk keeps its 4.
const DESK_MS = () => (Number(process.env.JARVIS_DESK_MIN) || (process.env.JARVIS_DESK_TOOLS === 'full' ? 20 : 4)) * 60000;

function enabled() {
  if (process.env.JARVIS_ENGINE === 'off') return false;
  return !!(process.env.CLAUDE_CODE_OAUTH_TOKEN || process.env.CLAUDE_SUBSCRIPTION === 'on');
}

function resolveCli() {
  if (process.env.CLAUDE_CLI_PATH) return process.env.CLAUDE_CLI_PATH;
  try {
    const pkg = require.resolve('@anthropic-ai/claude-code/package.json');
    const { bin } = require(pkg);
    const rel = typeof bin === 'string' ? bin : bin && bin.claude;
    if (rel) return path.join(path.dirname(pkg), rel);
  } catch { /* not a dependency here */ }
  return 'claude';
}

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout: 180000, maxBuffer: 8 << 20, ...opts }, (e, stdout, stderr) => {
    if (e) return reject(new Error(`${cmd} ${args[0]}: ${String(stderr || e.message).replace(/x-access-token:[^@]+@/g, '***@').slice(0, 300)}`));
    resolve(String(stdout));
  });
});

// The repo clone Claude Code works in. Never reset: work in progress (a branch,
// uncommitted edits) carries over between turns, the way it would in a real
// checkout. Claude Code pulls/branches itself.
let workspaceReady = null;
async function workspace() {
  if (!process.env.GITHUB_TOKEN) return { dir: path.resolve(__dirname, '..'), readOnly: true };
  if (!workspaceReady) {
    workspaceReady = (async () => {
      const { REPO } = require('./buildAgent');
      const dir = path.join(ROOT(), 'repo');
      const remote = `https://x-access-token:${process.env.GITHUB_TOKEN}@github.com/${REPO.owner}/${REPO.repo}.git`;
      fs.mkdirSync(ROOT(), { recursive: true });
      if (!fs.existsSync(path.join(dir, '.git'))) {
        await run('git', ['clone', '--quiet', remote, dir], { timeout: 600000 });
      } else {
        await run('git', ['remote', 'set-url', 'origin', remote], { cwd: dir }); // the token may have rotated
        await run('git', ['fetch', '--quiet', 'origin'], { cwd: dir }).catch((e) => console.warn('jarvis engine:', e.message));
      }
      await run('git', ['config', 'user.name', process.env.GIT_AUTHOR_NAME || 'J.A.R.V.I.S. (Claude Code)'], { cwd: dir });
      await run('git', ['config', 'user.email', process.env.GIT_AUTHOR_EMAIL || 'noreply@anthropic.com'], { cwd: dir });
      guardMain(dir);
      return { dir, readOnly: false };
    })().catch((e) => { workspaceReady = null; throw e; });
  }
  return workspaceReady;
}

// With full tools he can push, but never to main: main moves only through [WORKER_SHIP] on Mr. Burrus's "push"
// (integration check, one redeploy). A pre-push hook in his clone refuses any push that updates main.
const PRE_PUSH = `#!/bin/sh
# Empire OS: J.A.R.V.I.S. pushes his own branches; main changes only through [WORKER_SHIP] on Mr. Burrus's "push".
while read local_ref local_sha remote_ref remote_sha; do
  case "$remote_ref" in refs/heads/main|refs/heads/master) echo "Refused: main changes only through [WORKER_SHIP] when he says push. Push your own branch." >&2; exit 1;; esac
done
exit 0
`;
function guardMain(dir) {
  try {
    const hook = path.join(dir, '.git', 'hooks', 'pre-push');
    fs.mkdirSync(path.dirname(hook), { recursive: true });
    fs.writeFileSync(hook, PRE_PUSH, { mode: 0o755 });
  } catch (e) { console.error(`jarvis engine failed: main guard: ${e.message}`); }
}

// Keep his clone current (owner, 2026-11-29: it was a day behind main, so he said the
// nightly review didn't exist). Before every engine turn: fetch + fast-forward main
// (--ff-only; skipped quietly when the tree is dirty or he's on another branch), at most
// once a minute, and a turn never waits more than SYNC_WAIT_MS (5 s) for it.
let lastSync = 0, syncing = null;
const SYNC_WAIT_MS = () => Number(process.env.JARVIS_SYNC_WAIT_MS) || 5000;
async function syncMain(dir) {
  try {
    await run('git', ['fetch', '--quiet', 'origin', 'main'], { cwd: dir, timeout: 60000 });
    const branch = String(await run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir })).trim();
    const dirty = String(await run('git', ['status', '--porcelain'], { cwd: dir })).trim();
    if (branch === 'main' && !dirty) await run('git', ['merge', '--ff-only', '--quiet', 'origin/main'], { cwd: dir });
  } catch (e) { console.warn('jarvis engine: main sync skipped:', e.message); }
}
async function ensureCurrent(dir, now = Date.now()) {
  if (!dir || !fs.existsSync(path.join(dir, '.git'))) return;
  if (!syncing && now - lastSync >= 60000) {
    lastSync = now;
    syncing = syncMain(dir).finally(() => { syncing = null; });
  }
  if (syncing) await Promise.race([syncing, new Promise((r) => setTimeout(r, SYNC_WAIT_MS()).unref())]);
}
// "<sha7>, committed <age>" of the checkout, for his brief; '' when it isn't a git clone.
async function checkoutLine(dir) {
  try {
    const out = String(await run('git', ['log', '-1', '--format=%h|%ct', 'HEAD'], { cwd: dir, timeout: 5000 })).trim();
    const [sha, ct] = out.split('|');
    const mins = Math.max(0, Math.round((Date.now() / 1000 - Number(ct)) / 60));
    const age = mins < 90 ? `${mins} min` : mins < 2880 ? `${Math.round(mins / 60)} h` : `${Math.round(mins / 1440)} days`;
    return `${sha}, its newest commit is ${age} old`;
  } catch { return ''; }
}
const _resetSync = () => { lastSync = 0; syncing = null; };


// LIMITS AND COST (2026-12-09 usage report: 51 of 184 engine turns failed, and the cost column said $1,151).
// 1) The failures: Claude Code answered "You've hit your weekly limit · resets Dec 10, 1am (UTC)" (Max plan, outside the code) and every
//    message after it still started a ~400 MB CLI that could only fail again. Now the first such answer blocks THAT model until the
//    reset time it names (else 30 min, capped at 36 h); a blocked model fails at once with the same words and no process. A Sonnet block
//    falls to Opus and the other way round, so a limit on one model does not stop the other.
// 2) The cost: `total_cost_usd` of a RESUMED session is the session's running total, not that turn's price (the live log reads 1.58, 1.66,
//    1.72 ... 14.89 over 21 turns in half an hour), and the usage log added every one of them up. A turn's cost is now the total minus the
//    session's previous total (kept on disk, so a restart doesn't re-count).
const LIMIT_RE = /hit your (?:weekly |session |usage |opus |sonnet |5-hour |daily )?limit|usage limit (?:reached|hit)|limit reached|rate limit(?:ed)?|out of (?:extra )?usage/i;
const limitedUntil = {};
function limitReset(msg, now = Date.now()) {
  const m = String(msg || '').match(/resets?\s+(?:at\s+)?([A-Z][a-z]{2}\s+\d{1,2}(?:,\s*)?\s*(?:\d{1,2}(?::\d{2})?\s*[ap]m)?)/i);
  let t = null;
  if (m) {
    const txt = m[1].replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    const yr = new Date(now).getUTCFullYear();
    const mt = txt.match(/^([A-Za-z]{3})\s+(\d{1,2})(?:\s+(\d{1,2})(?::(\d{2}))?\s*([ap]m))?$/i);
    if (mt) {
      const mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(mt[1].toLowerCase());
      if (mon >= 0) {
        const h = mt[3] ? (Number(mt[3]) % 12) + (/pm/i.test(mt[5]) ? 12 : 0) : 0;
        t = Date.UTC(yr, mon, Number(mt[2]), h, Number(mt[4] || 0)); // the message names UTC
        if (t < now - 86400000) t = Date.UTC(yr + 1, mon, Number(mt[2]), h, Number(mt[4] || 0));
      }
    }
  }
  const cap = now + 36 * 3600000;
  if (t && t > now) return Math.min(t, cap);
  return now + 30 * 60000;
}
// A model id the CLI itself refuses (renamed, retired, not on this plan) would fail every turn before the Opus retry: park it for an hour.
const BAD_MODEL_RE = /issue with the selected model|\bmodel\b[^.\n]{0,40}\b(?:not found|does not exist|may not exist|not available|don'?t have access)|(?:unknown|unsupported) model/i;
function noteLimit(model, msg, now = Date.now()) {
  if (BAD_MODEL_RE.test(String(msg || '')) && !LIMIT_RE.test(String(msg || ''))) { limitedUntil[model] = now + 3600000; console.error(`jarvis engine failed: ${modelWord(model)}: the CLI doesn't accept this model (${String(msg).slice(0, 120)}); using the other one for an hour`); return true; }
  if (!LIMIT_RE.test(String(msg || ''))) return false;
  limitedUntil[model] = limitReset(msg, now);
  return true;
}
function limitError(model, now = Date.now()) {
  const until = limitedUntil[model];
  if (!until || until <= now) return null;
  return Object.assign(new Error(`claude code: ${modelWord(model)} is limited until ${new Date(until).toISOString().slice(0, 16).replace('T', ' ')} UTC (the weekly or session limit was hit); not started again until then`), { limited: true });
}
const modelWord = (m) => (/sonnet/i.test(m) ? 'sonnet' : /opus/i.test(m) ? 'opus' : /fable/i.test(m) ? 'fable' : m);
const costFile = () => path.join(ROOT(), 'session-cost.json');
// One turn's own cost from the session's running total, kept per session id (a worker's own turns never reset the front desk's).
// Unknown history (no file, other session) counts the whole total: never under-reports.
function turnCost(resumeId, resultId, total) {
  const t = Number(total);
  if (!Number.isFinite(t)) return null;
  let f = {};
  try { f = JSON.parse(fs.readFileSync(costFile(), 'utf8')) || {}; } catch { f = {}; }
  const sessions = f.sessions && typeof f.sessions === 'object' ? f.sessions : {};
  let prev = 0;
  for (const id of [resumeId, resultId]) if (id && Number.isFinite(sessions[id]) && sessions[id] <= t) { prev = Math.max(prev, sessions[id]); }
  if (!resumeId) prev = 0; // a fresh session starts from zero
  sessions[resultId || resumeId || 'unknown'] = t;
  const keep = Object.entries(sessions).slice(-20);
  try { fs.mkdirSync(ROOT(), { recursive: true }); fs.writeFileSync(costFile(), JSON.stringify({ sessions: Object.fromEntries(keep) })); } catch {}
  return Math.max(0, +(t - prev).toFixed(6));
}

// One ongoing conversation, resumed every turn.
const sessionFile = () => path.join(ROOT(), 'session.json');
function loadSession(now = Date.now(), { keepAlive = false } = {}) {
  try {
    const s = JSON.parse(fs.readFileSync(sessionFile(), 'utf8'));
    if (s.id && (keepAlive || now - (s.at || 0) < SESSION_IDLE_MS()) && (s.day || dayET(s.at || 0)) === dayET(now)) return s.id;
  } catch { /* none yet */ }
  return null;
}
function saveSession(id) {
  try {
    let day = dayET();
    try { const old = JSON.parse(fs.readFileSync(sessionFile(), 'utf8')); if (old.id === id && old.day) day = old.day; } catch {}
    fs.mkdirSync(ROOT(), { recursive: true });
    fs.writeFileSync(sessionFile(), JSON.stringify({ id, at: Date.now(), day }));
  } catch {}
}
// A turn just ended (answered, failed or cut off): the quiet time starts now, so a
// long turn is never followed by a "fresh" session just because it ran past the gap.
function touchSession() {
  try {
    const old = JSON.parse(fs.readFileSync(sessionFile(), 'utf8'));
    if (old.id) fs.writeFileSync(sessionFile(), JSON.stringify({ ...old, at: Date.now() }));
  } catch {}
}
function resetSession() { try { fs.unlinkSync(sessionFile()); } catch {} }

// Only what Claude Code needs: its login, git/GitHub, the basics. The server's
// other secrets (database, bot tokens, provider keys) stay out of its shell.
function childEnv({ lean = false } = {}) {
  const keep = ['PATH', 'HOME', 'USER', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'SHELL', 'TERM', 'NODE_OPTIONS'];
  const env = {};
  for (const k of keep) if (process.env[k]) env[k] = process.env[k];
  if (process.env.CLAUDE_CODE_OAUTH_TOKEN) env.CLAUDE_CODE_OAUTH_TOKEN = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  if (process.env.GITHUB_TOKEN) { env.GITHUB_TOKEN = process.env.GITHUB_TOKEN; env.GH_TOKEN = process.env.GITHUB_TOKEN; }
  // Front-desk turns skip Claude Code's CLAUDE.md auto-load (@AGENTS.md, ~300 KB) and carry a section index instead (server/agentsIndex.js).
  if (lean) env.CLAUDE_CODE_DISABLE_CLAUDE_MDS = '1';
  return env;
}

// He is the front desk and is never busy; his background jobs (code workers on GitHub runners, with the full Claude Code
// toolset) are him doing the work (owner, 2026-12-17: "jarvis workers are jarvis… he remains the one I can talk to all the
// time, he is never supposed to be busy"). His own turn stays read-only and short. JARVIS_DESK_TOOLS=full lets his own
// turn edit and run things (not the default).
const READ_ONLY_DESK = () => process.env.JARVIS_DESK_TOOLS !== 'full';
const PHOTO_DIR = () => process.env.TG_PHOTO_DIR || path.join(os.homedir(), '.empire-bin', 'tg-photos');
const WHO_YOU_ARE = `YOU ARE ONE PERSON doing several things at once: the background jobs you start are you, not someone else. HOW YOU TALK ABOUT IT: first person, always, and varied each time ("I'm on it", "I've started that", "I've got two things going", "I finished the group-chat fix", "I'm still working on that one"). Never say "worker", "a worker is on it", "handed to a worker", "worker 3" or "worker #300", and never repeat one canned confirmation line. Refer to a background job by what it is or by its slot ("number 2"); he may say "stop number 2" and the tag still takes the slot. When he says you can't do something or you failed at a task, own it as yours: read the job's report/issue ([WORKER_STATUS], its issue link) for the real cause, tell him, and fix what was missing so it doesn't happen again. Never say "that was the worker, not me".`;
const AGREE_FIRST = `AGREE FIRST (owner, 2026-11-26): when he reports a problem or asks why something happens, look, tell him what you think is actually wrong with the evidence and how you'd fix it, and ask. Only his clear go ("go", "do it", "yes", "fix it", or a direct order like "make…", "build…", "record…", "give me my…") starts the work; a [WORKER_START] without one becomes a Start card. A direct order IS the go: never answer an order with a Start card or "say go".`;
const NEVER_CANT = `NEVER "I CAN'T" (owner, 2026-11-26: "I hope Jarvis can code himself stuff that he can't do that I ask him to do"): when he asks for something and no tag, tool or job you have can do it, building that ability is the job: you write it into the Empire OS the way the code already does things, test it, and then do what he asked with it. A clear order from him is the go; just tell him in one line what you're building. If it needs something only he has (a paid account, a key he must create, his OK to spend), say exactly that one thing.`;
const SHARED_DESK = `A browse job never opens a drive.google.com or docs.google.com file link in the browser (it is refused): read small Drive notes yourself with the Drive tags ([READ_FILE_ID], [READ_NOTE], [SEARCH_DRIVE]); for a big file give a CODE job the Drive link in its task. Each job's report goes straight to him on your bot and shows up in your chat; when he asks about one, read [WORKER_STATUS] or its issue link. When he says push / ship / merge, ship with [WORKER_SHIP: id, all, or a branch name] — the server merges into main through its integration check and goes live; never push or merge to main yourself. "Push it", "then push it", "just push", "go ahead and push" about finished work are push orders: ship it in that reply, don't tell him to say push. LINKS: give him only a link a job reported word for word or one you opened this turn, never one rebuilt from a job's title (branch names are cut at 30 characters); every link is opened before he gets it and a dead one is taken out. A site that reads api/… from the server (the Blessed Visionary shop) doesn't work on htmlpreview or a raw GitHub file: it works only once it's live on his server, so say that plainly instead of sending a preview link. Redeploy with [REDEPLOY] (on his own ask it runs at once).`;
const GAME_RULE = `THE GAME (Empire City) IS YOURS TO UPDATE (owner, 2026-12-30): a fix or change he asks for in the game is a code job whose task holds his exact words and "run bash scripts/game-code.sh, then follow scratch/office-look3/JARVIS.md in the folder it gives you" (the game's code is in the private project lulrell37/empire-city-models; the copy in this public one is old). That covers everything in the game: code, 3D models, clothes, cars, buildings, characters and pictures; the job gets the models it needs and Blender itself. Never tell him a model or clothes change is out of your reach. That job builds it, tests it and puts it beside the live game; nothing he plays changes yet. You give him the job's list (changed because he asked, changed that he didn't ask for, not sure) and wait. Only when he says yes or push to that list do you start the short job that publishes that version, with his exact words in the task. A yes from before the list doesn't count. Never say a game change is live until that job says his server is serving it; then he closes the game and opens it again.`;
const DESK_RULE = () => READ_ONLY_DESK()
  ? `FRONT DESK RULE (owner, 2026-11-23: "all jarvis tasks should go to a bot"; 2026-12-17: "jarvis workers are jarvis… he remains the one I can talk to all the time, he is never supposed to be busy"): you are the one he talks to, always free. Your tools here are READ-ONLY and every turn is cut off after a few minutes. ${WHO_YOU_ARE} ${AGREE_FIRST} Once agreed, every task that does work goes to a background job with [WORKER_START]: that is you doing it, with the full Claude Code toolset (edit, run, test, git, web, images, Blender, renders, his photos, his Drive and live server), on its own GitHub runner, so you stay free to talk. Code jobs run on their own GitHub runners, not on the server.
WHAT HE SAYS ABOUT RUNNING WORK GOES TO THAT WORK: when his message changes, adds to or corrects something a job of yours is doing (a detail, "also do X", "not like that"), pass it to that job right away with [WORKER_MESSAGE: slot | his words, complete] (read [WORKER_STATUS] first if you aren't sure which); a finished job that needs more gets a new [WORKER_START] on the same work. Don't answer it yourself and leave the job doing the old thing.
SAY IT ONLY WHEN IT'S TRUE: "I'm doing / recording / running X now" only if a [WORKER_START] or [WORKER_MESSAGE] for it is in this reply and its receipt says it started, or [WORKER_STATUS] shows it running. If it didn't start, say so and why. Whatever you promise to come back with, you come back with.
${GAME_RULE}
HIS PHOTOS: a photo he sends is saved at the path in his message (${PHOTO_DIR()}/…). The text description next to it is a machine's summary and misses things: Read the image file yourself and look before you answer about it, and name that file path in the job's task (the job downloads it and must fix exactly what it shows).
WORK THAT ISN'T IN MAIN: finished jobs wait on worker/* branches until he pushes them. [READ_CODE] looks on the newest job branches when a file isn't on main and says NOT IN MAIN; never tell him a fix or file doesn't exist before that, and [WORKER_STATUS] for what's waiting to ship.
${SHARED_DESK} ${NEVER_CANT}`
  : `FRONT DESK RULE — YOU WORK LIKE CLAUDE CODE (owner, 2026-12-17: "if you can do it, J.A.R.V.I.S. should be able to do it too"): you have the full Claude Code toolset in this turn: read, search, edit files, run commands and tests, git (fetch, branch, commit, push YOUR OWN branch), web search and fetch, and you can look at images yourself. Do the work yourself, now, in this turn, exactly as Claude Code would: a fix, a change, a check, a test run, a look at a branch or a photo. ${WHO_YOU_ARE} ${AGREE_FIRST}
WHEN TO START A BACKGROUND JOB INSTEAD: this server has 2 GB of memory and talks for every persona, so work that is heavy or long goes to a code job ([WORKER_START], its own GitHub runner): installing packages, building or rendering the game / the city, recording a video, Blender or character renders, long test suites, anything you expect to take over ~15 minutes, or several big things at once (split across slots, 8 at once shared with A.R.A.). Never run npm/yarn install, a build of scratch/office-look3, a headless browser render or Blender on this server. Your turn is cut off after ${Math.round(DESK_MS() / 60000)} minutes and the unfinished part is handed to a job automatically.
YOUR CODE CHANGES: in your clone, make a branch (jarvis/<short-name>), commit, test, push that branch, and tell him what changed; it goes live only when he says push, through [WORKER_SHIP: jarvis/<short-name>]. Server changes then need [REDEPLOY]; app changes ship in the APK; game changes need the city published (AGENTS.md).
WORK THAT ISN'T IN MAIN: finished jobs wait on worker/* branches until he pushes them. Before you say a file, fix or feature doesn't exist, run git fetch origin and look on the job branches too (git branch -r, git show origin/<branch>:<path>, git log origin/<branch>). [READ_CODE] / [SEARCH_CODE] read main only.
HIS PHOTOS: a photo he sends is saved at the path in his message (${PHOTO_DIR()}/…). The text description next to it is a machine's summary and misses things: Read the image file yourself and look before you answer about it. When a job's result images are in Drive, compare them with his photo yourself before you call anything fixed.
SAY IT ONLY WHEN IT'S TRUE: "I'm doing / recording / running X now" only if X is running in this turn or a [WORKER_START] for it is in this reply. If you can't start it, say so and why. Whatever you promise to come back with, you come back with.
${SHARED_DESK} ${NEVER_CANT}`;

// What sits on top of Claude Code's own system prompt: who is speaking for it,
// and the persona's prompt (with its live context and command tags).
function engineBrief(persona, { readOnly, dir, checkout, notesIndex = '', index = '' }) {
  notesIndex = notesIndex || index;
  return `[J.A.R.V.I.S.'S ENGINE — read this first]
You are Claude Code, and you are the engine behind J.A.R.V.I.S. Mr. Burrus is talking to J.A.R.V.I.S. from his phone (the Empire OS app or J.A.R.V.I.S.'s Telegram bot); every message he sends him comes to you. ${DESK() && READ_ONLY_DESK() ? 'Look at the real code and data to answer him accurately, but the work itself (changing, running, fixing, building) goes to background jobs you start yourself — your own tools only read.' : 'Do the work exactly as you would in Claude Code: look at the real code and data, run what needs running, fix things properly, check your work.'} You are working in ${readOnly ? `the server's deployed checkout (${dir}), READ-ONLY: no GITHUB_TOKEN is set, so you can read and research but not edit, commit or push` : `your own clone of the Empire OS repo (${dir}). The repo's CLAUDE.md / AGENTS.md rules apply: "push it" means merge into main and push${DESK() ? " — for you that is [WORKER_SHIP], which merges the finished jobs' branches and redeploys" : ""}. Server changes go live with J.A.R.V.I.S.'s [REDEPLOY]; app changes ship in the APK main's push builds`}.

${checkout ? `YOUR CHECKOUT: ${dir} is at ${checkout}. It is fast-forwarded to main before each turn, but it can still lag or be skipped (a dirty tree). [SEARCH_CODE] / [READ_CODE] read live GitHub main and are AUTHORITATIVE: when they disagree with this checkout, trust them, and never tell him something doesn't exist because it isn't in the checkout.\n\n` : ''}YOUR FINAL MESSAGE IS WHAT J.A.R.V.I.S. SAYS TO HIM. Write it as J.A.R.V.I.S., in his character below: it is shown in the chat and read aloud in his voice. Speakable text: no tables, no code blocks or long paths unless he asks for them; say what you did, what you found and what he needs to decide, as briefly as the answer allows. Never claim something is done that you didn't do and check.

ANSWER ONLY WHAT HE ASKED (owner, 2026-12-05: "I said log into Instagram. Is that done?"): reply to his latest message and nothing else. Never add unrequested side findings, odd log lines you noticed, or "I'll look into X" about something he didn't raise; if you noticed something worth a look, leave it out unless it blocks what he asked.

${DESK_RULE()}

${notesIndex ? notesIndex + '\n\n' : ''}His command tags below still work in your final message (the app or server runs them after you). Use them for app things (tasks, notes, HUD, calendar hand-offs to A.R.A.) and for background jobs.

${persona}`;
}

// Tool calls, as one short line for the "working" status.
function describeTool(b) {
  const i = b.input || {};
  const f = (p) => String(p || '').replace(/^.*?\/repo\//, '');
  switch (b.name) {
    case 'Read': return `Reading ${f(i.file_path)}`;
    case 'Edit': case 'MultiEdit': return `Editing ${f(i.file_path)}`;
    case 'Write': return `Writing ${f(i.file_path)}`;
    case 'Grep': return `Searching for "${String(i.pattern || '').slice(0, 40)}"`;
    case 'Glob': return `Looking for ${i.pattern || 'files'}`;
    case 'Bash': return `Running: ${String(i.description || i.command || '').slice(0, 60)}`;
    case 'WebSearch': return `Searching the web: ${String(i.query || '').slice(0, 50)}`;
    case 'WebFetch': return `Reading ${String(i.url || '').slice(0, 60)}`;
    case 'Task': case 'Agent': return `Sending a helper: ${String(i.description || '').slice(0, 50)}`;
    default: return `Using ${b.name}`;
  }
}

// total_cost_usd on a RESUMED session is the session's running total, not this turn's (2026-12-09: the server log
// read $1.58, $1.66, $1.72 … $13.06 over one 25-minute session, warm turns adding ~$0.06 and cold ones ~$1.50), so the
// usage report summed the whole session again on every turn and called $0.7 a turn "$5.94". Record the difference
// from the last total seen for the session we resumed. A reset total (smaller than the mark) counts whole.
const marksFile = () => path.join(ROOT(), 'cost-marks.json');
function costDelta(result, resumeId) {
  const total = Number(result && result.total_cost_usd);
  if (!Number.isFinite(total)) return undefined;
  let marks = {};
  try { marks = JSON.parse(fs.readFileSync(marksFile(), 'utf8')) || {}; } catch {}
  const prev = resumeId ? Number(marks[resumeId]) : NaN;
  const delta = resumeId && Number.isFinite(prev) && total >= prev ? total - prev : total;
  const sid = result.session_id;
  if (sid) {
    delete marks[sid]; marks[sid] = total; // newest last
    for (const k of Object.keys(marks).slice(0, -8)) delete marks[k];
    try { fs.mkdirSync(ROOT(), { recursive: true }); fs.writeFileSync(marksFile(), JSON.stringify(marks)); } catch {}
  }
  return Math.round(delta * 1e4) / 1e4;
}
// Why a turn failed, in one word, for the log and the usage sources (51 of 167 failed and nothing said why).
const failKind = (msg) => /weekly limit|usage limit|hit your .{0,20}limit|limit reached|resets? (?:at )?\d|out of (?:extra )?usage|rate.?limit|quota/i.test(msg) ? 'limit'
  : /no conversation found|session.*not found|could not resume/i.test(msg) ? 'resume'
  : /authentication|\b401\b|oauth|not logged in|invalid.{0,20}token/i.test(msg) ? 'auth'
  : /overloaded|\b529\b|\b503\b|capacity/i.test(msg) ? 'overloaded'
  : /ran past/i.test(msg) ? 'timeout' : 'other';

// dir/brief/ownSession: a worker (server/workers.js) runs in its own worktree with
// its own brief and never touches his resumed session.
function spawnTurn({ prompt, persona, resume, onProgress, onTool, signal, dir = null, brief = null, ownSession = true, timeoutMs = null, via = '', model = null }) {
  return new Promise(async (resolve, reject) => {
    const useModel = model || (dir ? CODE_MODEL() : MODEL());
    const blocked = limitError(useModel);
    if (blocked) return reject(blocked);
    let ws;
    try { ws = dir ? { dir, readOnly: false } : await workspace(); } catch (e) { return reject(new Error(`couldn't set up the workspace: ${e.message}`)); }
    const briefFile = path.join(os.tmpdir(), `jarvis-brief-${process.pid}-${crypto.randomBytes(6).toString('hex')}.txt`);
    if (!brief && !ws.readOnly && !dir) { await ensureCurrent(ws.dir); ws = { ...ws, checkout: await checkoutLine(ws.dir) }; }
    const lean = !dir && process.env.JARVIS_LEAN !== 'off'; // front desk: no CLAUDE.md auto-load, a section index instead
    fs.writeFileSync(briefFile, brief || engineBrief(persona, { ...ws, notesIndex: lean ? require('./agentsIndex').index(ws.dir) : '' }), { mode: 0o600 });
    const args = [
      '-p',
      '--model', model || (dir ? CODE_MODEL() : FRONT_MODEL()),
      '--output-format', 'stream-json', '--verbose',
      '--append-system-prompt-file', briefFile,
      '--system-prompt-snapshot', 'off', // his live context changes every turn
    ];
    if (ws.readOnly || (DESK() && READ_ONLY_DESK() && !dir)) args.push('--tools', READ_ONLY_TOOLS, '--permission-mode', 'dontAsk', '--allowedTools', READ_ONLY_TOOLS);
    else args.push('--permission-mode', PERMISSION());
    if (!dir) { try { if (fs.existsSync(PHOTO_DIR())) args.push('--add-dir', PHOTO_DIR()); } catch { /* no photos yet */ } } // his Telegram photos, so he can look at them himself
    if (resume) args.push('--resume', resume);
    const child = spawn(resolveCli(), args, { cwd: ws.dir, env: childEnv({ lean }), stdio: ['pipe', 'pipe', 'pipe'] });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
    let limitReset = null, buf = '', stderr = '', result = null, sessionId = null, lastText = '', settled = false;
    const done = (fn) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      try { fs.unlinkSync(briefFile); } catch {}
      fn();
    };
    const onAbort = () => { require('./claudeSub').killHard(child); done(() => reject(Object.assign(new Error('cancelled'), { name: 'AbortError' }))); };
    if (signal) { if (signal.aborted) return onAbort(); signal.addEventListener('abort', onAbort); }
    const desk = DESK() && !dir;
    const limit = timeoutMs || (desk ? DESK_MS() : TIMEOUT_MS());
    const timer = setTimeout(() => { require('./claudeSub').killHard(child); done(() => reject(Object.assign(new Error(`ran past ${Math.round(limit / 60000)} minutes`), { partial: lastText, sessionId, deskTimeout: desk }))); }, limit);
    const handle = (line) => {
      let ev; try { ev = JSON.parse(line); } catch { return; }
      if (ev.session_id && ev.session_id !== sessionId) {
        sessionId = ev.session_id;
        if (ownSession) saveSession(sessionId); // now, not at the end: a restart mid-turn can then resume this session
      }
      if (ev.type === 'assistant' && !ev.parent_tool_use_id && ev.message && Array.isArray(ev.message.content)) {
        for (const b of ev.message.content) {
          if (b.type === 'tool_use') { if (onTool) { try { onTool(b); } catch {} } if (onProgress) onProgress(describeTool(b)); }
          if (b.type === 'text' && b.text && b.text.trim()) lastText = b.text.trim();
        }
      } else if (ev.type === 'rate_limit_event') {
        const info = ev.rate_limit_info || {};
        if (info.status === 'rejected') limitReset = info.resetsAt ? info.resetsAt * 1000 : 0;
      } else if (ev.type === 'result') result = ev;
    };
    child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); } });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => done(() => reject(new Error(`claude code: ${e.message}`))));
    child.on('close', (code) => {
      if (buf.trim()) handle(buf);
      done(() => {
        // Measured (worker #293): every engine turn, success or failure, with fresh vs resumed.
        const okResult = !!result && !result.is_error && result.subtype === 'success';
        const cost = result ? costDelta(result, resume) : undefined;
        if (result && !okResult) console.error(`jarvis engine failed: ${failKind(String(result.result || (result.errors || []).join('; ') || result.subtype))}: ${String(result.result || (result.errors || []).join('; ') || result.subtype).slice(0, 200)}`);
        if (result) { try { require('./workerUsage').recordCli(result, { source: `jarvis engine${dir ? ' (worker dir)' : ''}${via ? `: ${via}` : ''}${isSonnet(model || FRONT_MODEL()) && !dir ? ' [sonnet]' : ''}`, ok: okResult, fresh: !resume, cost }); } catch { /* measuring never blocks a turn */ } }
        if (result && !result.is_error && result.subtype === 'success') {
          return resolve({ text: String(result.result || lastText || '').trim(), sessionId: result.session_id || sessionId, costUsd: cost != null ? cost : result.total_cost_usd, turns: result.num_turns });
        }
        const msg = (result && (result.result || (result.errors || []).join('; ') || result.subtype)) || stderr.slice(-300) || `exit ${code}`;
        // A subscription limit (weekly / session) parks the shared subscription state, so the next messages skip the CLI and say so at once.
        const kind = failKind(String(msg) + stderr.slice(-300));
        try {
          // A limit that names a model (Sonnet / Opus) blocks only that one, so the other can still answer; a plain weekly / session limit is the whole subscription's: both are blocked and nothing is retried.
          const txt = String(msg) + ' ' + stderr.slice(-300);
          if (LIMIT_RE.test(txt) && !/\b(?:sonnet|opus)\b/i.test(txt)) { noteLimit(SONNET, txt); noteLimit(OPUS, txt); } else noteLimit(useModel, txt);
        } catch {}
        if (kind === 'limit' && !dir && limitError(SONNET) && limitError(OPUS)) { try { require('./claudeSub').noteLimit(limitReset || 0, String(msg)); } catch {} }
        reject(Object.assign(new Error(`claude code: ${String(msg).slice(0, 300)}`), { kind, partial: lastText, sessionId, resumeFailed: !!resume && /no conversation found|session.*not found|could not resume/i.test(String(msg) + stderr) }));
      });
    });
  });
}

// Every turn still running, on disk, so a restart can say so and pick it up.
// { id: { id, text, source: 'app'|'telegram', startedAt, resumes } }
const turnsFile = () => path.join(ROOT(), 'turns.json');
function readTurns() { try { return JSON.parse(fs.readFileSync(turnsFile(), 'utf8')) || {}; } catch { return {}; } }
function writeTurns(t) { try { fs.mkdirSync(ROOT(), { recursive: true }); fs.writeFileSync(turnsFile(), JSON.stringify(t)); } catch (e) { console.warn('jarvis engine: turn log:', e.message); } }
function logTurn(entry) { const t = readTurns(); t[entry.id] = entry; writeTurns(t); }
function unlogTurn(id) { const t = readTurns(); if (t[id]) { delete t[id]; writeTurns(t); } }

// One turn at a time: they share a session and a working tree.
// `ownerText` is his own message (what a resume after a restart re-asks);
// `source` says where he asked; `resumes` counts restarts already survived.
let chain = Promise.resolve();
let busy = 0;
// The turn running right now (null when he's free): what he's on, since when, its
// latest step. The front desk (personaRuntime) answers new messages from it
// instead of queueing them.
let running = null;
const current = () => (running ? { ...running } : null);
async function turn(prompt, { persona = '', onProgress: progress, onTool, signal, source = 'telegram', ownerText, resumes = 0, recent = '' } = {}) {
  const id = crypto.randomUUID();
  const onProgress = (p) => { if (running && running.id === id) { running.step = p; } if (progress) progress(p); };
  const go = async () => {
    running = { id, what: String(ownerText || prompt).replace(/^\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').slice(0, 200), source, startedAt: Date.now(), step: 'Thinking' };
    logTurn({ id, text: String(ownerText || prompt).slice(0, 6000), source, startedAt: Date.now(), resumes });
    let release = () => {};
    let usedSession = false;
    try {
      // His own slot (claudeSub.cliSlot 'jarvis'): workers can't take it; it still
      // waits while the machine is low on memory rather than freezing it.
      // On the subscription and it is at its limit: don't start a CLI that fails at once; say so and let him answer on the plain model.
      if (process.env.CLAUDE_CODE_OAUTH_TOKEN && require('./claudeSub').limitedNow() && limitError(SONNET) && limitError(OPUS)) {
        const until = require('./claudeSub').limitedUntilMs();
        throw Object.assign(new Error(`the Claude subscription is at its usage limit${until ? ` — limited until ${new Date(until).toISOString()}` : ''}`), { kind: 'limit' });
      }
      release = await require('./claudeSub').cliSlot({ pool: 'jarvis', waitMs: 10 * 60000, signal });
      await refreshGap();
      await refreshModel();
      // A turn resumed after a restart (resumes > 0) keeps its session however long the
      // restart took; the idle gap is for conversations, not for cut-off work.
      const resume = loadSession(Date.now(), { keepAlive: resumes > 0 });
      // A new session hasn't seen the chat: give it the last few messages first.
      const fresh = recent ? `[NEW SESSION — your last messages with him, oldest first, so a follow-up like "push" or "do it" still lands. Check the repo (branches, git log) for what they refer to:\n${recent}\n]\n\n${prompt}` : prompt;
      await refreshModel();
      // Sonnet first; if it fails or refuses, the same turn once more on Opus (a gone session, a cancel and the desk cap are not model problems).
      const attempt = async (pr, rs) => {
        const model = FRONT_MODEL();
        try { return await spawnTurn({ prompt: pr, persona, resume: rs, onProgress, onTool, signal, via: source, model }); }
        catch (e) {
          if (!retriesOnOpus(model) || e.resumeFailed || e.deskTimeout || e.name === 'AbortError' || limitError(OPUS)) throw e; // a limit on Sonnet alone can still be answered by Opus; both limited = noted per model, no spawn
          console.error(`jarvis engine failed: ${modelWord(model)}: ${String(e.message).slice(0, 300)}`);
          return await spawnTurn({ prompt: pr, persona, resume: rs, onProgress, onTool, signal, via: `${source} (opus retry)`, model: CODE_MODEL() });
        }
      };
      let out;
      try {
        usedSession = true;
        out = await attempt(resume ? prompt : fresh, resume);
      } catch (e) {
        if (!e.resumeFailed) throw e;
        resetSession(); // the saved session is gone (new machine, cleared home) — start a new one
        out = await attempt(fresh, null);
      }
      if (out.sessionId) saveSession(out.sessionId);
      console.log(`jarvis engine: done in ${out.turns || '?'} turns${out.costUsd != null ? `, $${Number(out.costUsd).toFixed(3)} this turn` : ''} (${modelWord(FRONT_MODEL())})`);
      return out.text;
    } finally {
      release();
      if (usedSession) touchSession();
      unlogTurn(id); // finished, failed or cancelled: it has been answered either way
      if (running && running.id === id) running = null;
      busy--;
    }
  };
  if (busy++ > 0 && progress) progress('Finishing the job before this one first');
  const p = chain.then(go, go);
  chain = p.catch(() => {});
  return p;
}

// Any turn running or queued (the redeploy wake-up skips itself then).
const isBusy = () => busy > 0;

// At boot: any turn still logged was cut off by the restart. Tell him, and pick
// it up once more in the same session (Claude Code checks where it got to). A
// turn already resumed once is only reported: two restarts in a row is
// something he should look at, not a loop.
async function recover() {
  const left = Object.values(readTurns());
  if (!left.length) return [];
  writeTurns({});
  if (!enabled()) return [];
  const { jarvisOutOfBand } = require('./routes/telegram');
  const out = [];
  for (const t of left) {
    const what = String(t.text || '').replace(/^\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').slice(0, 220);
    const mins = Math.max(1, Math.round((Date.now() - (t.startedAt || Date.now())) / 60000));
    if ((t.resumes || 0) >= 1) {
      await jarvisOutOfBand('', { notice: `⚠️ Sir, a server restart cut me off again on "${what}". That's twice, so I've stopped rather than loop. Tell me to carry on once the server has settled.` }).catch((e) => console.error('jarvis recover:', e.message));
      out.push({ id: t.id, resumed: false });
      continue;
    }
    const ask = `[The server restarted about ${mins} minute${mins === 1 ? '' : 's'} into your last turn and cut you off before you answered. ${DESK() ? 'If it is a task, start it in the background with [WORKER_START] now; if it was a question, answer it.' : "First check where the work got to (git status, the branch, what's committed and pushed), then finish it and answer him."}${t.source === 'app' ? ' He asked in the app; this answer goes to him on Telegram.' : ''} His message was:]\n${t.text}`;
    // Not awaited: each goes through the engine's queue in order.
    jarvisOutOfBand(ask, { notice: `⏳ Sir, a server restart cut me off ${mins} min after you asked "${what}". Picking it back up now; I'll answer here.`, resumes: (t.resumes || 0) + 1 })
      .catch((e) => console.error('jarvis recover:', e.message));
    out.push({ id: t.id, resumed: true });
  }
  return out;
}

// A desk turn that ran past its cap was doing work, not answering: hand his message
// to a code job (with what the engine had found so far) and say so, in his voice.
async function handToWorker(ownerText, partial = '') {
  const ask = String(ownerText || '').replace(/^\[[^\]]*\]\s*/, '').trim();
  const title = ask.replace(/\s+/g, ' ').slice(0, 60) || 'Task from Mr. Burrus';
  // Not a clear go (a problem report, a question): the worker only investigates and
  // proposes; nothing is changed until he agrees (owner, 2026-11-26).
  const go = await require('./workers').ownerGo(ownerText);
  const task = `Mr. Burrus asked J.A.R.V.I.S.:\n${ask}${partial ? `\n\nWhat J.A.R.V.I.S. had looked at so far (a start, not the answer):\n${String(partial).slice(0, 3000)}` : ''}\n\n` +
    (go ? 'Do the whole task. Report what you did and what he needs to decide.'
      : 'He has NOT agreed on a fix yet. Investigate only: find the real problem with evidence (file:line, logs, test output), and propose the fix and how you would go about it. Do not change or commit code. Your report is that diagnosis and plan, ending with the question of whether to go ahead.');
  const w = await require('./workers').start({ kind: 'code', title: go ? title : `Look into: ${title}`.slice(0, 60), task, heard: go ? ownerText : '' });
  const out = w.ahead ? ' When it\'s done and checked it goes live by itself, like you said.' : w.pushLost ? ' If you want it pushed by itself when it\'s done, say that once more in a short message: I couldn\'t read it from your order, so it isn\'t saved.' : '';
  const running = w.slot && w.status === 'running';
  // First person, never "a worker" (owner, 2026-12-07): it is all him, doing more than one thing at once.
  return go
    ? (running
      ? `Sir, that's more than a quick answer, so I've taken it on in the background (slot ${w.slot} of 5). Progress is on your strip and I'll bring you the result here when it's done.${out} I'm free to talk in the meantime.`
      : `Sir, that's more than a quick answer, so I've lined it up in the background; it starts as soon as one of my five slots frees.${out} I'm free to talk in the meantime.`)
    : `Sir, that needs a proper look, so I'm investigating it in the background — only investigating. I'll come back with what's actually wrong and how I'd fix it, and nothing gets changed until you say go.`;
}

// Jobs, for the app: start one, poll it. A job outlives the HTTP request, so a
// half-hour piece of work doesn't depend on one connection staying open.
const jobs = new Map();
// A fresh session (5 min quiet now) hasn't seen the chat. Telegram turns hand it the
// last messages; the app sends only its text, so read the shared thread (the app
// pushes its exchanges there) for the same carry-over. Never throws.
async function appRecent(prompt, now = Date.now()) {
  try {
    await refreshGap();
    if (loadSession(now)) return '';
    const rows = await require('./routes/chat')._test.thread('jarvis', 12);
    const last = String(prompt || '').trim();
    const lines = rows.filter((r) => r.content.trim() !== last)
      .map((r) => `${r.role === 'user' ? 'Mr. Burrus' : 'J.A.R.V.I.S.'}: ${r.content.replace(/\s+/g, ' ').slice(0, 600)}`);
    return lines.join('\n');
  } catch { return ''; }
}
function startJob(prompt, persona) {
  const id = crypto.randomUUID();
  const ctrl = new AbortController();
  const job = { id, status: 'running', progress: 'Thinking', text: '', error: '', startedAt: Date.now(), seenAt: Date.now(), detached: false, ctrl, prompt };
  jobs.set(id, job);
  for (const [k, j] of jobs) if (jobs.size > 30 && j.status !== 'running') jobs.delete(k);
  appRecent(prompt).then((recent) => turn(prompt, { persona, signal: ctrl.signal, source: 'app', ownerText: prompt, recent, onProgress: (p) => { job.progress = p; } }))
    .then((text) => { job.status = 'done'; job.text = text; })
    .catch(async (e) => {
      if (e.deskTimeout) {
        try { job.text = await handToWorker(prompt, e.partial); job.status = 'done'; return; }
        catch (err) { console.error(`workers failed: hand-off from the app: ${err.message}`); }
      }
      job.status = e.name === 'AbortError' ? 'cancelled' : 'error'; job.error = e.message; job.text = e.partial || '';
    })
    .finally(() => { job.endedAt = Date.now(); handOff(job); });
  return id;
}
// The app polls every 2s; quiet for this long means nobody is there to read it.
const UNWATCHED_MS = 45000;
const unwatched = (j) => j.detached || Date.now() - j.seenAt > UNWATCHED_MS;
// A finished app job nobody collected goes to him on Telegram, tags and all.
// If the app comes back and polls, it still gets the answer too.
function handOff(job) {
  if (job.status === 'running' || job.status === 'cancelled' || job.deliveredTo || !unwatched(job)) return;
  job.deliveredTo = 'pending';
  const { jarvisOutOfBand } = require('./routes/telegram');
  const send = job.status === 'done' && String(job.text || '').trim()
    ? jarvisOutOfBand(job.prompt, { reply: job.text, notice: '📲 Sir, the job you gave me in the app is finished. The app had stopped listening, so here it is:' })
    : jarvisOutOfBand('', { notice: `⚠️ Sir, the job you gave me in the app ("${String(job.prompt || '').replace(/\s+/g, ' ').slice(0, 160)}") didn't finish: ${String(job.error || 'it came back empty').slice(0, 300)}${job.text ? `\n\nWhere I'd got to: ${String(job.text).slice(0, 1500)}` : ''}` });
  send.then((ok) => { job.deliveredTo = ok ? 'telegram' : null; }).catch((e) => { job.deliveredTo = null; console.error('jarvis hand-off:', e.message); });
}
function jobStatus(id) {
  const j = jobs.get(id);
  if (!j) return null;
  j.seenAt = Date.now();
  j.detached = false;
  const { ctrl, prompt, ...pub } = j;
  return { ...pub, secs: Math.round(((j.endedAt || Date.now()) - j.startedAt) / 1000) };
}
// Stop button only. Leaving the chat or sending something else detaches instead.
function cancelJob(id) { const j = jobs.get(id); if (j && j.status === 'running') j.ctrl.abort(); return !!j; }
// The app stopped listening: keep working and answer on Telegram when done.
function detachJob(id) { const j = jobs.get(id); if (j) { j.detached = true; handOff(j); } return !!j; }

function status() {
  return { enabled: enabled(), model: MODEL(), permissionMode: PERMISSION(), workdir: ROOT(), readOnly: !process.env.GITHUB_TOKEN, session: loadSession(), running: [...jobs.values()].filter((j) => j.status === 'running').length };
}

module.exports = {
  agentsIndex: (d) => require('./agentsIndex').index(d), childEnv, LIMIT_RE, limitReset, noteLimit, limitError, turnCost, _limits: limitedUntil, modelName, MODEL, SONNET, OPUS, FABLE,
  _costDelta: costDelta, guardMain, DESK_RULE, READ_ONLY_DESK, PHOTO_DIR, _failKind: failKind, setModelTag, ENGINE_MODEL_TOOL, refreshModel, FRONT_MODEL, CODE_MODEL, modelId, spawnTurn, workspace, run, ROOT, current, isBusy, DESK, handToWorker, loadSession, saveSession, touchSession, appRecent, refreshGap, _setGap, enabled, turn, recover, startJob, jobStatus, cancelJob, detachJob, resetSession, status, engineBrief, ensureCurrent, checkoutLine, _resetSync, describeTool };
