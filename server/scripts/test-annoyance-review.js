// node server/scripts/test-annoyance-review.js — the live review when he sounds annoyed (server/annoyanceReview.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://u:p@127.0.0.1:1/x';
const assert = require('assert');
const cb = require('../chatBackup');
const cl = require('../chatLogs');
const nr = require('../nightlyReview');
const ar = require('../annoyanceReview');

const NOW = Date.parse('2026-11-29T15:00:00-05:00');
const MIN = 60000;

// ---- the detector ----
const hit = (t, recent = []) => ar.detect(t, recent).hit;
for (const t of [
  "she's pissing me off", 'you are not listening to me', 'I already told you that', 'stop saying you are running it',
  "you're wasting my credits", 'what the fuck is she doing', 'how many times do I have to say it', 'I just told you to push it',
  'this is useless', 'for the last time, relay it to Atlas', 'stop saying that', "I'm so frustrated with this",
]) assert(hit(t), `should fire: ${t}`);
for (const t of [
  'what time is dinner', 'push it', 'nice work, that was great', 'damn that looks good', 'can you check the weather',
  'thanks, that is what I wanted', '', '[SENT ON YOUR OWN — a follow-up you promised him] you are not listening',
  'x'.repeat(2000) + ' fuck', // a pasted document is not frustration
]) assert(!hit(t), `should not fire: ${t.slice(0, 50)}`);
// repeating himself: a near-copy of one of his last messages
const first = 'put a worker on the calendar problem and tell me when it is fixed';
assert(hit('put a worker on the calendar problem, and tell me when its fixed please', [first]), 'near-copy of an earlier message = repeat');
assert(!hit('put a worker on the calendar problem and tell me when it is fixed', []), 'no earlier message, no repeat');
assert(!hit('what is the weather tomorrow in Waldorf', [first]), 'a different message is not a repeat');
assert(ar.detect("she's pissing me off", []).reasons.includes('annoyed'));
assert.deepStrictEqual(ar.detect('ok thanks', []).reasons, []);
// weak signals need company
assert(!hit('damn nice'), 'a lone mild word is not enough');
assert(hit('ugh, you again? seriously'), 'mild + aimed at the persona + again');

// ---- the window ----
assert.strictEqual(ar.windowStart(NOW, 0, 0), NOW - 3 * 3600000, 'no earlier review or fix → the last 3 hours');
assert.strictEqual(ar.windowStart(NOW, NOW - 100 * MIN, 0), NOW - 100 * MIN, 'covers from the previous review\'s end');
assert.strictEqual(ar.windowStart(NOW, 0, NOW - 50 * MIN), NOW - 50 * MIN, 'or from the last fix');
assert.strictEqual(ar.windowStart(NOW, NOW - 9 * 3600000, NOW - 8 * 3600000), NOW - 3 * 3600000, 'never more than 3 hours back');

// ---- the whole path ----
function env(rows, opts = {}) {
  let id = 0; rows.forEach((r) => { r.id = ++id; });
  const e = { settings: {}, sent: [], started: [], calls: [], model: () => '{"findings":[]}', now: NOW, shipped: [], failStart: false, ...opts };
  nr._set({
    db: { query: async (sql, p) => {
      if (/FROM tg_messages WHERE persona/.test(sql)) return { rows: rows.filter((r) => r.persona === p[0] && r.ts >= p[1] && r.ts < p[2]).sort((a, b) => a.ts - b.ts) };
      throw new Error(`nr: unexpected sql ${sql}`);
    } },
    store: { getSetting: async (k) => e.settings[k] || null, setSetting: async (k, v) => { e.settings[k] = v; } },
    backup: cb, claude: async (sys, user) => { e.calls.push({ sys, user }); return e.model(user); },
    workers: {}, profile: () => ({ current: async () => '- [all] Never claim what did not run', linesFor: (p) => p }),
    roster: () => require('../personas').ROSTER, chatLogs: () => cl, send: async () => {}, now: () => e.now,
  });
  ar._set({
    store: { getSetting: async (k, f) => e.settings[k] || f, setSetting: async (k, v) => { e.settings[k] = v; } },
    db: { query: async (sql, p) => {
      if (/role = 'user'/.test(sql)) return { rows: rows.filter((r) => r.persona === p[0] && r.role === 'user' && r.ts >= p[1]).sort((a, b) => b.ts - a.ts).slice(0, 5).map((r) => ({ content: r.content })) };
      throw new Error(`ar: unexpected sql ${sql}`);
    } },
    nr: () => nr,
    workers: () => ({
      start: async (o) => { if (e.failStart) throw new Error('no slot'); e.started.push(o); return { id: 300 + e.started.length, ...o }; },
      list: async () => ({ 1: { id: 1, shipped: e.shipped[0] || 0, purpose: 'review', title: 'x', task: 'x' } }),
    }),
    on: async () => e.on !== false, send: async (t) => { e.sent.push(t); }, now: () => e.now,
  });
  return e;
}
const at = (m) => NOW - m * MIN;
const chat = () => [
  { persona: 'ara', role: 'user', content: 'run the Printify catalog search for phone cases', ts: at(40) },
  { persona: 'ara', role: 'assistant', content: 'Running the search now.', ts: at(39) },
  { persona: 'ara', role: 'user', content: 'did it run?', ts: at(30) },
  { persona: 'ara', role: 'assistant', content: 'Pulling it now.', ts: at(29) },
  { persona: 'ara', role: 'user', content: 'run the Printify catalog search for phone cases', ts: at(20) },
  { persona: 'ara', role: 'assistant', content: '[SENT ON YOUR OWN, x — not a reply] alert text', ts: at(10) },
  { persona: 'jarvis', role: 'user', content: 'what is the build status', ts: at(30) },
];

(async () => {
  // 1) a calm message starts nothing
  let e = env(chat());
  let r = await ar.consider('ara', 'ok thanks, what is the weather', { now: NOW });
  assert.strictEqual(r.hit, false); assert.strictEqual(e.started.length, 0);

  // 2) he is annoyed: ONE worker starts on its own, no go needed, reviewing her chat; the worker's task carries what it needs
  e = env(chat());
  e.model = () => JSON.stringify({ findings: [{ kind: 'false-claim', quotes: ['did it run?'], wanted: 'the search to run', wrong: '"Running the search now" with no tag', cause: 'no tag behind the claim' }] });
  r = await ar.consider('ara', "she's pissing me off, stop saying you're running it", { now: NOW });
  assert(r.hit && r.started, JSON.stringify(r)); assert.strictEqual(e.started.length, 1);
  const w = e.started[0];
  assert.strictEqual(w.purpose, 'annoyance'); assert.strictEqual(w.kind, 'code');
  assert(/Live review: A\.R\.A\./.test(w.title), w.title);
  assert(/LIVE REVIEW/.test(w.task) && /pissing me off/.test(w.task), 'the task says why it started');
  assert(/Mr\. Burrus: run the Printify catalog search/.test(w.task) && /A\.R\.A\.: Running the search now/.test(w.task), 'the chat from the window is in the task');
  assert(!/alert text/.test(w.task), 'desk alerts are left out of the chat');
  assert(!/what is the build status/.test(w.task), 'only that persona\'s chat');
  assert(/ISSUE 1/.test(w.task) && /no tag behind the claim/.test(w.task), 'findings reuse the nightly review\'s task text');
  assert(/file:line/.test(w.task) && /waiting on his push/.test(w.task), 'rundown shape asked for');
  assert(/REPLAY: <persona id>/.test(w.task), 'the worker is asked for a replay line');
  assert(/Never touch main/.test(w.task) && /NEVER change trading/.test(w.task), 'same limits as the nightly review');
  const ns = JSON.parse(e.settings.nightly_review);
  assert(Object.keys(ns.seen).some((k) => k.startsWith('ara|false-claim')), 'its findings are marked seen so the nightly review does not repeat them');

  // 3) a second angry message inside 90 minutes starts nothing, and the slot is kept
  e.now = NOW + 30 * MIN;
  r = await ar.consider('ara', 'you are not listening!!', { now: NOW + 30 * MIN });
  assert.strictEqual(r.skipped, 'one per persona per 90 minutes'); assert.strictEqual(e.started.length, 1);
  // other personas are separate
  r = await ar.consider('jarvis', 'I already told you to push it', { now: NOW + 30 * MIN });
  assert(r.started, 'a different persona gets its own review'); assert.strictEqual(e.started.length, 2);

  // 4) after 90 minutes the next one covers from the previous one's end
  const later = NOW + 100 * MIN;
  e.now = later;
  r = await ar.consider('ara', 'how many times do I have to say it', { now: later });
  assert(r.started, JSON.stringify(r)); assert.strictEqual(r.from, NOW + 1, 'starts where the previous review ended');
  assert.strictEqual(e.started.length, 3);

  // 5) from the last fix when that is more recent
  e = env(chat(), { shipped: [at(25)] });
  r = await ar.consider('ara', 'she keeps ignoring me, wtf', { now: NOW });
  assert.strictEqual(r.from, at(25), 'covers from the last fix');

  // 6) no findings: still reviewed, the worker gets the chat and the trigger
  e = env(chat());
  r = await ar.consider('ara', 'this is useless, fuck', { now: NOW });
  assert(r.started && r.findings === 0);
  assert(/no specific issue/.test(e.started[0].task) && /THE CHAT/.test(e.started[0].task));

  // 7) switch off / env off → nothing; a worker that can't start frees the slot
  e = env(chat(), { on: false });
  r = await ar.consider('ara', "she's pissing me off", { now: NOW });
  assert.strictEqual(r.skipped, 'switch off'); assert.strictEqual(e.started.length, 0);
  e = env(chat(), { failStart: true });
  r = await ar.consider('ara', "she's pissing me off", { now: NOW });
  assert(r.error, 'a failed start is reported');
  e.failStart = false;
  r = await ar.consider('ara', "she's pissing me off still", { now: NOW + MIN });
  assert(r.started, 'the slot was freed, so the next angry message retries');
  process.env.ANNOYANCE_REVIEW = 'off';
  e = env(chat());
  r = await ar.consider('ara', "she's pissing me off", { now: NOW });
  assert.strictEqual(r.skipped, 'off'); delete process.env.ANNOYANCE_REVIEW;

  // 8) the rundown goes to him
  e = env(chat());
  await ar.finish({ id: 301, title: 'Live review: A.R.A.', status: 'done', pushed: 'pushed worker/301', result: 'Seen at 2:20 PM: "did it run?" ...\nFix: personaRuntime.js:1700\nREPLAY: ara | run the search | tag runs', issueUrl: 'https://x/1' });
  assert(/annoyed/.test(e.sent[0]) && /Seen at 2:20 PM/.test(e.sent[0]) && /Say "push"/.test(e.sent[0]) && /proven|replay/i.test(e.sent[0]));
  assert(!/REPLAY:/.test(e.sent[0]), 'the machine line is not shown to him');
  await ar.finish({ id: 302, title: 'Live review: A.R.A.', status: 'failed', result: '' });
  assert(/didn't finish/.test(e.sent[1]));

  // 9) wiring
  const sw = require('../switches');
  assert(sw.SWITCHES.annoyance_review && sw.SWITCHES.fix_verify, 'spoken switches exist');
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'routes', 'telegram.js'), 'utf8');
  assert(/annoyanceReview'\)\.consider\(personaId, text\)/.test(src), 'wired into his direct Telegram messages');
  assert(/annoyance/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'workers.js'), 'utf8')), 'worker reports route to finish');
  console.log('annoyance review: all checks passed');
})().catch((x) => { console.error(x); process.exit(1); });
