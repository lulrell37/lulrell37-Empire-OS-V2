// node server/scripts/test-ara-job-truth.js — A.R.A. answers "what ran / who built it" from the record, never memory
// (owner, 2026-12-19: "Stop telling me wrong information… Never tell me something and then have to go back on your word").
// Seen 2026-12-19: her 9:15 turn ran past the 4-min desk cap and was handed to background job #487, which built the
// Blessed Visionary page and finished at 9:24:53. The capped turn's reply (the website list) was saved in her history
// but never sent, so he asked for the list again at 9:21. At 9:25 she read [JOBS] (running only), saw nothing, and told
// him her true "I started it" was false; at 9:30 she said "No one" built it, from memory.
//   1  THE JOB RECORD (workers.jobRecord): running AND finished jobs of both owners, what each finished one reported
//   2  [JOBS] with nothing running never reads as "nothing ran"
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

  const rt = src('personaRuntime.js');
  // 5 — in her prompt (Telegram, replays too) and the app's context, hers only
  assert.match(rt, /if \(persona === 'ara'\) sys = `\$\{sys\}\\n\\n\$\{await require\('\.\/workers'\)\.jobRecord\(\)/);
  assert.match(rt, /id === 'ara' \? await require\('\.\/workers'\)\.jobRecord\(\)\.catch/, 'a teammate\'s hand-off to her carries it too');
  const sh = src('routes/shared.js');
  assert.match(sh, /if \(persona === 'ara'\) parts\.push\(await require\('\.\.\/workers'\)\.jobRecord\(\)/);

  console.log('test-ara-job-truth: all passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
