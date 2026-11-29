// node server/scripts/test-nightly-review.js — nightly chat review (server/nightlyReview.js).
const assert = require('assert');
const cb = require('../chatBackup');
const cl = require('../chatLogs');
const nr = require('../nightlyReview');
const sw = require('../switches');

const at = (iso, h, m = 0) => Date.parse(`${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`);
const NOW = at('2026-11-29', 4); // 4 AM: the day that just finished is 2026-11-28
const DAY = '2026-11-28';

function makeEnv(rows, opts = {}) {
  let id = 0; rows.forEach((r) => { r.id = ++id; });
  const settings = {}; const sent = []; const started = []; const calls = [];
  const env = { settings, sent, started, calls, failStart: !!opts.failStart, model: () => '{"findings":[]}' };
  nr._set({
    db: { query: async (sql, p) => {
      if (/SELECT DISTINCT persona/.test(sql)) return { rows: [...new Set(rows.filter((r) => r.role === 'user' && r.ts >= p[0] && r.ts < p[1]).map((r) => r.persona))].map((persona) => ({ persona })) };
      if (/FROM tg_messages WHERE persona/.test(sql)) return { rows: rows.filter((r) => r.persona === p[0] && r.ts >= p[1] && r.ts < p[2]).sort((a, b) => a.ts - b.ts) };
      throw new Error(`unexpected sql ${sql}`);
    } },
    store: { getSetting: async (k) => settings[k] || null, setSetting: async (k, v) => { settings[k] = v; } },
    backup: cb,
    claude: async (sys, user) => { calls.push({ sys, user }); return env.model(user, sys); },
    workers: { start: async (o) => { if (env.failStart) throw new Error('no slot'); started.push(o); return { id: 200 + started.length, ...o }; } },
    profile: () => ({ current: async () => '- [all] Never ask me for what a teammate has', linesFor: (p) => p }),
    roster: () => require('../personas').ROSTER,
    chatLogs: () => cl,
    send: async (t) => { sent.push(t); },
    now: () => NOW,
  });
  return env;
}
const finding = (q) => ({ kind: 'repeat', quotes: q, wanted: 'push the worker', wrong: 'treated "ship it" as not a go', cause: 'ownerGo in workers.js misses "ship it"' });

(async () => {
  // parse + fingerprint
  assert.deepStrictEqual(nr.parseFindings('no json here'), []);
  assert.strictEqual(nr.parseFindings('```json\n{"findings":[{"kind":"repeat","quotes":["a"],"wanted":"w","wrong":"x","cause":"c"},{"kind":"repeat","quotes":[],"wanted":"w"}]}\n```').length, 1);
  assert.strictEqual(nr.fingerprint('ara', { kind: 'repeat', quotes: ['Ship IT!!'] }), nr.fingerprint('ara', { kind: 'repeat', quotes: ['ship it'] }));

  // 1) repeated ask + frustrated correction → ONE worker for the night, one report via finish
  const rows = [
    { persona: 'jarvis', role: 'user', content: 'put a worker on it', ts: at(DAY, 9) },
    { persona: 'jarvis', role: 'assistant', content: 'What would you like me to do?', ts: at(DAY, 9, 1) },
    { persona: 'jarvis', role: 'user', content: 'I said ship it, ship the worker', ts: at(DAY, 9, 2) },
    { persona: 'ara', role: 'user', content: 'what time is dinner', ts: at(DAY, 10) },
    { persona: 'ara', role: 'assistant', content: 'Six.', ts: at(DAY, 10, 1) },
    { persona: 'ara', role: 'user', content: 'no, I meant Friday', ts: at(DAY, 10, 2) },
    { persona: 'ara', role: 'assistant', content: '[SENT ON YOUR OWN, x — not a reply]\nalert', ts: at(DAY, 11) },
    { persona: 'talon', role: 'assistant', content: 'unprompted', ts: at(DAY, 12) }, // no user message → not reviewed
  ];
  let env = makeEnv(rows);
  env.model = (user) => JSON.stringify({ findings: /ship it/.test(user) ? [finding(['I said ship it, ship the worker'])] : /Friday/.test(user) ? [{ kind: 'correction', quotes: ['no, I meant Friday'], wanted: 'Friday dinner', wrong: 'answered for today', cause: 'calendarBlock ignores weekday' }] : [] });
  let r = await nr.tick();
  assert.strictEqual(r.day, DAY); assert.strictEqual(r.findings, 2); assert.strictEqual(r.personas, 2);
  assert.strictEqual(env.calls.length, 2, 'one model call per persona that talked');
  assert(!env.calls.some((c) => /alert|unprompted/.test(c.user)), 'alerts and persona-only chats are left out');
  assert(env.calls.every((c) => /Never ask me for what a teammate has/.test(c.sys)), 'his standing rules go in');
  assert.strictEqual(env.started.length, 1, 'one worker per night');
  assert.strictEqual(env.started[0].purpose, 'review');
  assert(/ship it/.test(env.started[0].task) && /Friday/.test(env.started[0].task) && /NEVER change trading/.test(env.started[0].task));
  assert(r.cost > 0, 'cost estimated');
  assert.strictEqual(env.sent.length, 0, 'nothing sent until the worker reports');
  let st = JSON.parse(env.settings.nightly_review);
  assert.strictEqual(st.last_day, DAY); assert.strictEqual(st.runs[0].worker, 201); assert(st.runs[0].cost > 0);
  assert.strictEqual(Object.keys(st.seen).length, 2);

  // same night again: nothing more (one run per day), even forced → no repeat findings, no second worker
  assert.strictEqual((await nr.tick()).skipped, 'already reviewed');
  r = await nr.tick({ force: true });
  assert.strictEqual(r.findings, 0); assert.strictEqual(env.started.length, 1, 'no repeat findings → no second worker');
  assert(/Nothing to fix/.test(env.sent[0]));
  env.sent.length = 0;
  // the next night the same complaint is not reported again
  env.model = () => JSON.stringify({ findings: [finding(['i said ship it ship the worker'])] });
  rows.push({ persona: 'jarvis', role: 'user', content: 'again', ts: at('2026-11-29', 9), id: 99 });
  r = await nr.tick({ now: at('2026-11-30', 4) });
  assert.strictEqual(r.findings, 0); assert.strictEqual(env.started.length, 1);
  assert(/ALREADY REPORTED/.test(env.calls[env.calls.length - 1].sys), 'past findings go into the prompt');

  env.sent.length = 0;
  // finish(): report says push, and nothing ships by itself
  await nr.finish({ id: 201, title: 'Nightly review: 2026-11-28', status: 'done', result: '1. "ship it" → fixed ownerGo.', pushed: 'pushed worker/201', issueUrl: 'https://x/1' });
  assert(/say "push"|Say "push"/i.test(env.sent[0]) && /ship it/.test(env.sent[0]) && /Nothing is live/.test(env.sent[0]));
  env.sent.length = 0;
  await nr.finish({ id: 202, title: 'Nightly review: d', status: 'failed', result: '' });
  assert(/didn't finish/.test(env.sent[0]));

  // 2) clean day: one-line report, no worker
  env = makeEnv([{ persona: 'ara', role: 'user', content: 'good morning', ts: at(DAY, 8) }, { persona: 'ara', role: 'assistant', content: 'Good morning.', ts: at(DAY, 8, 1) }]);
  r = await nr.tick();
  assert.strictEqual(r.findings, 0); assert.strictEqual(env.started.length, 0);
  assert.strictEqual(env.sent.length, 1); assert(/Nothing to fix/.test(env.sent[0]));

  // 3) nobody talked: quiet
  env = makeEnv([{ persona: 'ara', role: 'assistant', content: 'unprompted', ts: at(DAY, 8) }]);
  r = await nr.tick();
  assert(r.quiet); assert.strictEqual(env.sent.length, 0); assert.strictEqual(env.calls.length, 0);

  // 4) a worker that can't start: findings aren't marked seen, the day isn't closed, a re-run tries again
  env = makeEnv([{ persona: 'ara', role: 'user', content: 'ship it', ts: at(DAY, 8) }], { failStart: true });
  env.model = () => JSON.stringify({ findings: [finding(['ship it'])] });
  await assert.rejects(() => nr.tick(), /no slot/);
  assert(!env.settings.nightly_review, 'nothing saved after a failed start');
  env.failStart = false;
  r = await nr.tick();
  assert.strictEqual(r.findings, 1); assert.strictEqual(env.started.length, 1);

  // 5) the switch: key exists, off → the scheduler's isOn says so; NIGHTLY_REVIEW=off stops tick
  assert(sw.SWITCHES.nightly_review, 'switch key registered');
  const store = {}; sw._setDeps({ getSetting: async (k, dflt) => (k in store ? store[k] : dflt), setSetting: async (k, v) => { store[k] = v; } });
  assert.strictEqual(await sw.isOn('nightly_review'), true);
  store.switch_nightly_review = 'off';
  assert.strictEqual(await sw.isOn('nightly_review'), false);
  process.env.NIGHTLY_REVIEW = 'off';
  assert.strictEqual((await nr.tick()).skipped, 'NIGHTLY_REVIEW=off');
  delete process.env.NIGHTLY_REVIEW;
  assert(/nightly review/.test(require('fs').readFileSync(require('path').join(__dirname, '../sentinel.js'), 'utf8')), 'in the sentinel SCHEDULED list');
  assert(/nightly_review/.test(require('fs').readFileSync(require('path').join(__dirname, '../index.js'), 'utf8')));
  console.log('nightly review: all tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
