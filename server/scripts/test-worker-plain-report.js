// node server/scripts/test-worker-plain-report.js — J.A.R.V.I.S.'s finished-job reports are short and plain
// (owner, 2026-12-11, build list item 6): what was wrong, what was done, whether it's live, the full report one
// link away. The headline and the live line come from code, so a summary can never claim done when it isn't.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');

const LONG = `DONE
ROOT CAUSE
The group chat sent every hand-off twice because server/groupChat.js called post() in both relayToPersona and remember (line 212), see commit abcdef1234.

WHAT I DID
- Removed the second post() call so each hand-off goes out once.
- Added a guard so a retry can't double-post.

TESTED
- node server/scripts/test-group-chat.js: 41 of 41 pass.

WHAT CAN GO WRONG
- ${'A long explanation of edge cases. '.repeat(30)}

NEEDS YOUR OK
- Nothing.`;

(async () => {
  // ---- extraction (no model) reads the report's own sections, in plain words ----
  const ex = W.extractPlain(LONG.replace(/^DONE\n/, ''));
  assert.match(ex.wrong, /sent every hand-off twice/);
  assert.ok(!/groupChat\.js|abcdef|server\//.test(ex.wrong), 'no file names or commits: ' + ex.wrong);
  assert.match(ex.did, /Removed the second post\(\) call/);
  assert.match(ex.needs, /^Nothing/);

  // ---- a model summary that claims it's live is thrown away ----
  assert.strictEqual(W.parsePlain('WRONG: x\nDID: Fixed it and it is now live.\nNEEDS: nothing'), null);
  assert.ok(W.parsePlain('WRONG: x\nDID: Fixed it; it is not live yet.\nNEEDS: nothing'));
  assert.strictEqual(W.parsePlain('no lines at all'), null);

  // ---- live line: code, from the job's state only ----
  assert.match(W.liveLine({ kind: 'code', status: 'done', pushed: 'pushed worker/1-x' }), /Not yet\. Say "push" and I'll ship it\./);
  assert.match(W.liveLine({ kind: 'code', status: 'failed' }), /No, nothing from this went live/);
  assert.match(W.liveLine({ kind: 'code', status: 'needs_you', partial: true, noVerdict: true, pushed: 'pushed x' }), /cut off before it finished/);
  assert.match(W.liveLine({ kind: 'code', status: 'done', pushed: 'no commits' }), /nothing to ship/);
  assert.strictEqual(W.liveLine({ kind: 'browse', status: 'done' }), '');

  // ---- a full report through defaultReport ----
  const told = [], notes = [];
  const base = { tell: async (t) => told.push(t), voice: null, gh: async () => ({}), repo: () => ({ owner: 'o', repo: 'r' }), saveNote: async (title, body) => { notes.push({ title, body }); return { link: 'https://docs.google.com/d/n1' }; } };
  W._setDeps({ ...base, summarize: async () => 'WRONG: Every hand-off in the group chat showed up twice.\nDID: I made each one go out once and added a check so it can\'t double up.\nNEEDS: nothing' });
  const w = { id: '7', kind: 'code', title: 'Group chat double posts', status: 'done', createdAt: Date.now() - 600e3, startedAt: Date.now() - 600e3, endedAt: Date.now(), result: LONG, pushed: 'pushed worker/7-group', branch: 'worker/7-group', issueUrl: 'https://github.com/o/r/issues/7' };
  W._report(w); await new Promise((r) => setTimeout(r, 50));
  let t = told.pop();
  assert.match(t, /^✅ I've finished — "Group chat double posts" \(code, 10 min\)\n\n/);
  assert.match(t, /What was wrong: Every hand-off in the group chat showed up twice\./);
  assert.match(t, /What I did: I made each one go out once/);
  assert.ok(!/What I need from you/.test(t), '"nothing" needed is left out');
  assert.match(t, /Is it live\? Not yet\. Say "push" and I'll ship it\./);
  assert.match(t, /Full report: https:\/\/github\.com\/o\/r\/issues\/7$/);
  assert.ok(t.length < 600, 'short: ' + t.length);
  assert.ok(!/edge cases|41 of 41|groupChat\.js/.test(t), 'the long detail stays behind the link');
  assert.strictEqual(notes.length, 0, 'an issue link is enough; nothing saved to Drive');

  // honesty: a FAILED worker never reads as done, whatever the summary says
  W._setDeps({ ...base, summarize: async () => 'WRONG: x\nDID: Everything is done.\nNEEDS: nothing' });
  W._report({ ...w, id: '8', status: 'failed', result: 'FAILED\n' + LONG.slice(5), pushed: '' }); await new Promise((r) => setTimeout(r, 50));
  t = told.pop();
  assert.match(t, /^❌ I couldn't finish — /); assert.match(t, /Is it live\? No, nothing from this went live\./);
  assert.ok(!/Everything is done/.test(t), 'a summary calling an unfinished job done is dropped for the report\'s own words');
  assert.match(t, /What I did: Removed the second post/);
  // cut off with no verdict: still says not ready to ship
  W._report({ ...w, id: '9', status: 'needs_you', partial: true, noVerdict: true, result: LONG.slice(5) }); await new Promise((r) => setTimeout(r, 50));
  t = told.pop();
  assert.match(t, /^✋ NOT ready — [\s\S]*It stopped part-way, without a final report\./); assert.match(t, /not ready to ship/); assert.ok(!/Say "push"/.test(t));

  // no model answer -> the report's own sections; no link -> the full report goes to Drive and is linked
  W._setDeps({ ...base, summarize: async () => { throw new Error('down'); } });
  const re = console.error; console.error = () => {};
  W._report({ ...w, id: '10', kind: 'browse', issueUrl: null, pushed: '' }); await new Promise((r) => setTimeout(r, 50));
  console.error = re;
  t = told.pop();
  assert.match(t, /What was wrong: The group chat sent every hand-off twice/);
  assert.match(t, /Full report: https:\/\/docs\.google\.com\/d\/n1/);
  assert.strictEqual(notes.length, 1); assert.match(notes[0].title, /^Report — Group chat double posts/); assert.match(notes[0].body, /41 of 41 pass/);
  // Drive down too -> the full report is sent rather than lost
  W._setDeps({ ...base, saveNote: async () => { throw new Error('google not linked'); } });
  console.error = () => {};
  W._report({ ...w, id: '11', kind: 'browse', issueUrl: null, pushed: '' }); await new Promise((r) => setTimeout(r, 50));
  console.error = re;
  t = told.pop();
  assert.match(t, /The full report \(I couldn't save it to Drive\)/); assert.match(t, /41 of 41 pass/);

  // a short report is shown as it is
  W._setDeps(base);
  W._report({ ...w, id: '12', result: 'DONE\nFixed the typo in the greeting. Tests pass.' }); await new Promise((r) => setTimeout(r, 50));
  t = told.pop();
  assert.match(t, /\n\nFixed the typo in the greeting\. Tests pass\.\n\nIs it live\? Not yet/);

  // WORKER_PLAIN=off: the old full text
  process.env.WORKER_PLAIN = 'off';
  W._report({ ...w, id: '13' }); await new Promise((r) => setTimeout(r, 50));
  t = told.pop(); delete process.env.WORKER_PLAIN;
  assert.match(t, /Branch: pushed worker\/7-group/); assert.match(t, /41 of 41 pass/);
  console.log('test-worker-plain-report: ok');
})().catch((e) => { console.error(e); process.exit(1); });
