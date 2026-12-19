// node server/scripts/test-ara-job-truth.js — A.R.A. answers "what ran / who built it" from the record, never memory
// (owner, 2026-12-19: "Stop telling me wrong information… Never tell me something and then have to go back on your word").
// Seen 2026-12-19: her 9:15 turn ran past the 4-min desk cap and was handed to background job #487, which built the
// Blessed Visionary page and finished at 9:24:53. The capped turn's reply (the website list) was saved in her history
// but never sent, so he asked for the list again at 9:21. At 9:25 she read [JOBS] (running only), saw nothing, and told
// him her true "I started it" was false; at 9:30 she said "No one" built it, from memory.
//   1  THE JOB RECORD (workers.jobRecord): running AND finished jobs of both owners, what each finished one reported
//   2  [JOBS] with nothing running never reads as "nothing ran"
//   3  a capped turn's reply is saved marked NOT SENT with the job's number; a quick turn is unmarked
//   4  if the hand-off can't start, the late reply goes out and its marker is corrected
//   5  the record is in her Telegram prompt (replays too) and the app's /shared/context, for A.R.A. only
process.env.WORKER_POLL_MS = '10';
process.env.TELEGRAM_BOT_TOKEN_JARVIS = 'test-token';
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const fs = require('fs'), path = require('path');
const settings = {};
let dbDown = false;
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => { if (dbDown) throw new Error('db down'); return k in settings ? settings[k] : f; }, setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdef123456789' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const AD = require('../araDesk');
const J = require('../jobProgress');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

(async () => {
  // 1 — the record
  W._setDeps({ gh: async () => ({}), repo: () => ({ owner: 'x', repo: 'y' }), tell: async () => {}, voice: async () => {} });
  const list = await W.list();
  for (const k of Object.keys(list)) delete list[k];
  let rec = await W.jobRecord();
  assert.match(rec, /THE JOB RECORD/);
  assert.match(rec, /Nothing started or finished in the last day/, 'an empty list says so');
  const now = Date.now();
  list['487'] = { id: '487', owner: 'ara', kind: 'code', status: 'done', title: 'A.R.A., baby, we got a lot to do. I need you to get the list', createdAt: now - 6e5, startedAt: now - 6e5, endedAt: now - 3e5, branch: 'worker/487-x', result: '**Worker #487 — x**\n\nDONE. Both things you asked for are done. A.R.A. got the website list and I built the Blessed Visionary site. It isn\'t live yet.' };
  list['486'] = { id: '486', kind: 'code', status: 'running', title: 'Empire website fixes', createdAt: now - 1e5, startedAt: now - 1e5, current: 'Running tests' };
  list['400'] = { id: '400', owner: 'ara', kind: 'research', status: 'done', title: 'Old one', createdAt: now - 3 * 864e5, endedAt: now - 2 * 864e5, result: 'ancient' };
  rec = await W.jobRecord({ now });
  assert.match(rec, /#487 \(YOURS, code\) "A\.R\.A\., baby/, 'her finished job is listed as hers');
  assert.match(rec, /done, not shipped yet, finished /, 'finished, with its state and when');
  assert.match(rec, /I built the Blessed Visionary site/, 'what it reported is in the record, so "who built it" is answered from it');
  assert.ok(!/Worker #487/.test(rec), 'the run header is stripped');
  assert.match(rec, /#486 \(J\.A\.R\.V\.I\.S\.'s, code\) "Empire website fixes" — running, started .* now: Running tests/, 'his running job too');
  assert.ok(!/#400/.test(rec), 'older than a day is left out');
  assert.match(rec, /"nothing running" never means "nothing ran"/);
  assert.match(rec, /handed to the background is YOUR job and counts as you starting it/);
  assert.match(rec, /Never take back something you told him without checking it here first/);
  assert.ok(rec.indexOf('#486') < rec.indexOf('#487'), 'newest first');
  for (let i = 0; i < 60; i++) list[String(1000 + i)] = { id: String(1000 + i), kind: 'code', status: 'done', title: `Job ${i} `.repeat(8), createdAt: now - 1000, endedAt: now - 1000 + i, result: 'DONE. '.repeat(80) };
  rec = await W.jobRecord({ now, max: 3500 });
  assert.ok(rec.length < 4200, `capped (${rec.length})`);
  assert.match(rec, /…and \d+ older ones: \[ARA_JOB_STATUS\]/, 'the rest are pointed to, never silently dropped');
  for (const k of Object.keys(list)) delete list[k];
  // an unreadable list never looks empty
  W._setDeps({ gh: async () => ({}), repo: () => ({ owner: 'x', repo: 'y' }), tell: async () => {}, voice: async () => {} });
  dbDown = true;
  rec = await W.jobRecord();
  dbDown = false;
  assert.match(rec, /couldn't be read \(db down\).*do NOT know/s, 'a failed read says she does not know');
  W._setDeps({ gh: async () => ({}), repo: () => ({ owner: 'x', repo: 'y' }), tell: async () => {}, voice: async () => {} });

  // 2 — [JOBS] empty
  const jt = await J.tag('JOBS', '', {});
  assert.match(jt, /nothing is running this second/);
  assert.match(jt, /never means nothing ran/);

  // 3 — a capped turn's reply is marked NOT SENT with the job's number
  const R = require('../personaRuntime');
  const note = R.unsentNote({ handed: true, mins: 4, id: '487' });
  assert.match(note, /^\[NOT SENT TO HIM — this turn ran past 4 min/);
  assert.match(note, /#487, in THE JOB RECORD/);
  assert.match(note, /has NOT reached him: give it to him in full/);
  assert.match(note, /never "again"/);
  assert.match(R.unsentNote({ handed: true }), /past 4 min, so he was told it moved to a background job of yours instead, and/, 'no id yet still reads right');
  const rt = src('personaRuntime.js');
  assert.match(rt, /const notSent = capped && capped\.handed \? unsentNote\(capped\) : '';\n\s*await saveMessage\(persona, 'assistant', `\$\{notSent\}/, 'the saved reply carries the marker');
  assert.match(rt, /if \(capped\) capped\.saved = true;/);
  assert.match(rt, /memRemember\(persona, `YOU: \$\{userText\}\\n\$\{p\.name\}\$\{notSent \?/, 'memory knows it was not sent');
  // the real desk path: past the cap, opts.capped is handed and names the job
  const TG = require('../routes/telegram');
  AD._setDeps({ capMs: 30 });
  let seenOpts; let release; const gate = new Promise((r) => { release = r; });
  TG._setTurnFn(async (id, text, deliver, opts) => { seenOpts = opts; await gate; return { text: 'late list', spoken: 'x' }; });
  const out = await TG._araAwareTurn('ara', 'go build the blessed visionary site and get me the list', async () => {}, { inGroupChat: false, voice: false, query: async () => ({ rows: [] }) });
  assert.match(out.text, /background|on the side|digging/, 'he hears the hand-off line');
  assert.ok(seenOpts && seenOpts.capped && seenOpts.capped.handed === true, 'the turn knows it was handed off');
  assert.ok(seenOpts.capped.id && W._list()[seenOpts.capped.id], 'with the real job id');
  assert.strictEqual(W._list()[seenOpts.capped.id].owner, 'ara');
  release(); await sleep(10);
  // a quick turn is never marked
  TG._setTurnFn(async (id, text, deliver, opts) => { seenOpts = opts; return { text: 'quick', spoken: 'q' }; });
  await TG._araAwareTurn('ara', 'hey', async () => {}, { inGroupChat: false, voice: false, query: async () => ({ rows: [] }) });
  assert.ok(!seenOpts.capped.handed, 'a reply that went out is not marked unsent');

  // 4 — the hand-off can't start: the late reply goes out, its marker is corrected
  const start = W.start; W.start = async () => { throw new Error('github down'); };
  const ins = [];
  TG._setTurnFn(async (id, text, deliver, opts) => { await sleep(60); opts.capped.saved = true; seenOpts = opts; return { text: 'the late answer', spoken: 'x' }; });
  const late = await TG._araAwareTurn('ara', 'research the market', async () => {}, { inGroupChat: false, voice: false, query: async (a, v) => { ins.push({ a, v }); return { rows: [] }; } });
  W.start = start;
  assert.strictEqual(late.text, 'the late answer', 'no job: the turn itself answers');
  assert.strictEqual(seenOpts.capped.handed, false);
  const un = ins.find((x) => /^UPDATE tg_messages SET content = regexp_replace/.test(x.a));
  assert.ok(un, 'the NOT SENT marker comes off the reply that went out after all');
  assert.match(un.a, /'\^\\\[NOT SENT TO HIM\[\^\\n\]\*\\n'/, 'only the marker line is removed');
  assert.match(un.a, /persona = 'ara' AND role = 'assistant' AND ts >= \$1 AND content LIKE '\[NOT SENT TO HIM%'/, 'only her rows from this turn');
  // the same marker removed in JS, as Postgres would (regexp_replace with that pattern)
  const marked = R.unsentNote({ handed: true }) + 'the late answer\nline two';
  assert.strictEqual(marked.replace(/^\[NOT SENT TO HIM[^\n]*\n/, ''), 'the late answer\nline two');
  assert.ok(!/\n/.test(R.unsentNote({ handed: true, id: '9' }).slice(0, -1)), 'the marker is one line (so the unmark removes all of it)');
  // a reply that went out normally is never touched
  assert.ok(!ins.some((x) => /INSERT/.test(x.a) && /Correction/.test(String(x.v && x.v[2]))), 'no stray correction row');
  AD._setDeps(null);

  // the unsent reply stays out of his Drive chat log and the app's thread (he never got it), everything else stays in
  const F = require('../chatFilter');
  const conv = F.conversation([{ id: 1, role: 'user', content: 'go build it' }, { id: 2, role: 'assistant', content: `${R.unsentNote({ handed: true, id: '487' })}Here is the list` }, { id: 3, role: 'assistant', content: 'moved to background' }, { id: 4, role: 'user', content: 'give me the list' }, { id: 5, role: 'assistant', content: 'Here it is' }]).kept.map((r) => r.id);
  assert.deepStrictEqual(conv, [1, 3, 4, 5], 'the unsent reply is dropped, his next message and its reply are kept');
  assert.deepStrictEqual(F.conversation([{ id: 1, role: 'assistant', content: 'He said [NOT SENT TO HIM yet' }]).kept.map((r) => r.id), [1], 'only a row that STARTS with the marker');
  const CH = require('../routes/chat');
  CH._test.setDb({ query: async () => ({ rows: [{ id: 3, role: 'assistant', content: 'moved', ts: 3 }, { id: 2, role: 'assistant', content: `${R.unsentNote({ handed: true })}list`, ts: 2 }, { id: 1, role: 'user', content: 'go', ts: 1 }] }) });
  assert.deepStrictEqual((await CH._test.thread('ara', 10)).map((r) => r.id), [1, 3], 'not in the app thread');
  CH._test.setDb(null);

  // 5 — in her prompt (Telegram, replays too) and the app's context, hers only
  assert.match(rt, /if \(persona === 'ara'\) sys = `\$\{sys\}\\n\\n\$\{await require\('\.\/workers'\)\.jobRecord\(\)/);
  assert.match(rt, /id === 'ara' \? await require\('\.\/workers'\)\.jobRecord\(\)\.catch/, 'a teammate\'s hand-off to her carries it too');
  const sh = src('routes/shared.js');
  assert.match(sh, /if \(persona === 'ara'\) parts\.push\(await require\('\.\.\/workers'\)\.jobRecord\(\)/);
  assert.match(src('araDesk.js'), /info\.id = w\.id;/);

  console.log('test-ara-job-truth: all passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
