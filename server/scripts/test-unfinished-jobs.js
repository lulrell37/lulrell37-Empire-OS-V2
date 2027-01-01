// node server/scripts/test-unfinished-jobs.js — a job that says itself it isn't finished goes through the same check as finished work, goes
// back while it can fix anything itself, and when it reaches Mr. Burrus it says NOT ready and what is still broken, never "push it"
// (owner, 2027-01-01). server/unfinished.js, workers.js, leadCheck.js, araGrade.js, workerRerun.js, switches.js, jarvisNightly.js, theLead.js.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
process.env.WORKER_POLL_MS = '5'; process.env.WORKER_TG_BOARD = 'off'; process.env.PERSONA_TG_BOARDS = 'off';
const assert = require('assert'), Module = require('module');
const settings = {}, load = Module._load;
Module._load = function (q, p, ...x) {
  if (q === './syncStore' || q === '../syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (q === './db') return { query: async () => ({ rows: [] }) };
  if (q === './decidedSoFar') return { attach: async (t) => t };
  if (q === './jobLessons') return { fromReport: async () => { lessons++; return []; }, forJob: async () => '', learn: async () => [], areaOf: () => 'all' };
  if (q === './loud') return { tellAra: async () => ({}) };
  return load.call(this, q, p, ...x);
};
let lessons = 0;
const U = require('../unfinished'), W = require('../workers'), C = require('../leadCheck'), R = require('../workerRerun'), S = require('../switches');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 3000) => { for (let t = 0; t < ms; t += 5) { if (f()) return true; await sleep(5); } return false; };
// What he could read as "push it". "NOT ready" is the only way the word may appear.
const noPush = (t, why = '') => { const x = t.replace(/\b(?:NOT|not) ready(?: to (?:push|ship))?/g, ''); assert.ok(!/\bready\b|built and tested|say "?push|your (?:yes|push|tap)\b|good to go|partly done/i.test(x), `${why}\n${t}`); };
const quiet = async (f) => { const e = console.error; console.error = () => {}; try { return await f(); } finally { console.error = e; } };

(async () => {
  // ── reading a report ──
  const st0 = (result) => W.codeStatus({ status: 'done', result }).status;
  const LIST = 'PARTLY DONE\n\n**ASKED AND DONE:**\n- The map turns — DONE (clicked it)\n- **The door** — **NOT DONE** (no time)\n* Sound – NOT DONE\n\nWHAT CAN GO WRONG\n- a NOT DONE line in a report — FIXED (test: x)';
  assert.deepStrictEqual(U.notDone(LIST), ['The door (no time)', 'Sound']);
  assert.deepStrictEqual(U.notDone('DONE\nNothing left NOT DONE here.\n- it says NOT DONE when a step fails'), [], 'only its own list counts');
  assert.deepStrictEqual(U.stillFound('Rounds run: 4; round 4 still found: a quiz line sets it off; the app path'), ['a quiz line sets it off', 'the app path']);
  assert.deepStrictEqual(U.stillFound('**Rounds run: 4; round 4 still found:** the app path.'), ['the app path.']);
  for (const t of ['Rounds run: 3; the final round found nothing new.', 'Rounds run: 4; round 4 still found: nothing new.', 'Rounds run: 4; round 4 still found: no new risks', 'Rounds run: 4; round 4 still found: none', 'Rounds run: 4; round 4 still found: <risks>',
    'Rounds run: 3; round 2 still found a bug in hold, fixed; the final round found nothing new.', 'Rounds run: 3; round 2 still found a bug in hold, fixed.', 'Rounds run: 4; round 4 still found: Etsy refuses our key, only Mr. Burrus can make a new one', 'Rounds run: 4; round 4 still found: the key needs your login',
    'The rule says a report ends with "Rounds run: 4; round 4 still found: x".', 'I taught it to read "round 4 still found: a flaw".', 'Rounds run: 4; round 4 still found: the stop size — NEEDS YOUR OK (trading)', '']) assert.deepStrictEqual(U.stillFound(t), [], t);
  for (const t of ['two shirts share a name. I fixed and tested that afterward', 'the last two lines above, both now fixed and tested.']) { const r = `PARTLY DONE\nRounds run: 4; round 4 still found: ${t}`; assert.match(U.block({ result: r }), /still broken:\n- Its last round of checks found something\. That was fixed, but no clean round has run since\.$/, t); assert.ok(!/shirts|both now/.test(U.block({ result: r }))); }
  for (const t of ['Rounds run: 4; the last one found three small things, now fixed and covered by the final test run.', 'Rounds run: 2 this run. The last fresh review found three faults; all are fixed and tested, and I did not run another review after that.', 'Rounds run: 2; round 2 found three faults, now fixed. I did not run another full review after those fixes.', 'Rounds run: 5, one more than your limit; round 5 still found the stairs faults above, now fixed.']) assert.strictEqual(st0(`DONE\n${t}`), 'unfinished', t);
  for (const t of ['Rounds run: 5 in this run, one over the usual 4; the final round found nothing new in the code.', 'Rounds run: 3; round 2 found a bug, fixed; the last round was clean.', 'Rounds run: 4; the final round found nothing new that this change causes, only the three small faults above that main already has.', 'Rounds run: 3; round 1 found two things, both fixed.', 'The last review found two things and I fixed them.']) assert.strictEqual(st0(`DONE\n${t}`), 'done', t);
  assert.deepStrictEqual(U.stillFound('Rounds run: 4; round 4 still found: the door, not fixed yet'), ['the door, not fixed yet']);
  // every shape of a NOT DONE line, and the ones that only talk about it
  for (const [l, want] of [['2. b — NOT DONE', 'b'], ['- b: NOT DONE', 'b'], ['- b — ❌ NOT DONE', 'b'], ['| b | NOT DONE | no time |', 'b no time'], ['**Part two**\n- b — NOT DONE', 'b'], ['### Part two\n- b - **NOT DONE**', 'b']]) assert.deepStrictEqual(U.notDone(`DONE\nThe ASKED AND DONE list is below.\n\n## ASKED AND DONE:\n- a — DONE (x)\n${l}\n\n## What I did\n- c — NOT DONE`), [want], l);
  assert.deepStrictEqual(st0('DONE\nASKED AND DONE:\n- The door — DONE (x)\n- Live — NOT DONE (it waits for your push)'), 'done', 'not live yet is not unfinished');
  for (const h of ['## 1. ASKED AND DONE', '1. ASKED AND DONE:', '✅ ASKED AND DONE', '**ASKED AND DONE:**', 'My ASKED AND DONE list:']) assert.deepStrictEqual(U.notDone(`${h}\n- The door — NOT DONE (no time)\n\n2. WHAT CAN GO WRONG\n- x — NOT DONE`), ['The door (no time)'], h);
  for (const [l, want] of [['- NOT DONE: the door', 'the door'], ['- The door (NOT DONE, no time)', 'The door , no time'], ['- The door ❌ NOT DONE', 'The door ❌'], ['- The door — PARTLY DONE (half)', 'The door (half)'], ['- Phone login — NOT DONE (it still crashes; the rest is ready for your push)', 'Phone login (it still crashes; the rest is ready for your push)']]) { const g = U.notDone(`ASKED AND DONE:\n${l}`); assert.strictEqual(g.length, 1, l); assert.ok(g[0].includes(want.slice(0, 8)), `${l} → ${g}`); assert.strictEqual(st0(`DONE\nASKED AND DONE:\n${l}`), 'unfinished', l); }
  for (const l of ['- The gate — NOT DONE (not live until the door works)', '- The mail — NOT DONE (waiting on your tap)', '- The gate — NOT DONE (it fails after a restart)', '- The gate — NOT DONE (needs a restart test)', '- The gate — NOT DONE (not tested, it has to ship first)']) assert.strictEqual(st0(`DONE\nASKED AND DONE:\n${l}`), 'unfinished', l);
  for (const l of ['- Live — NOT DONE (waiting for your push)', '- Live — NOT DONE (not until you push)', "- Check it live — NOT DONE (it can't be checked until it ships)", '- Ship it — NOT DONE (waiting on your tap)', '- The real thing — NOT DONE (it has to ship first)', '- The new page — NOT DONE (needs the restart)', "- The sign — NOT DONE (built, but can't be seen until this is live)", '- Live — NOT DONE (needs your push and a restart)', '- The door — DONE. Left out on purpose: NOT DONE list for the old page', '- The door — DONE (shows NOT DONE when it fails)', '- The door: DONE']) assert.strictEqual(st0(`DONE\nASKED AND DONE:\n${l}`), 'done', l);
  for (const l of ['- a job with a "- NOT DONE" line goes back — DONE (test)', '- a job that says NOT DONE goes back — DONE (test)', '- a job with a — NOT DONE line goes back — DONE (test)']) assert.deepStrictEqual(U.notDone(`ASKED AND DONE:\n${l}`), [], l);
  assert.deepStrictEqual(U.needsOk('NEEDS YOUR OK:\n- the stop rule\n- the key\n\nProof:\n- x'), ['the stop rule', 'the key']); assert.deepStrictEqual(U.needsOk('**NEEDS YOUR OK**\n- None'), []);
  assert.deepStrictEqual(U.needsOk('- the stop rule — NEEDS YOUR OK (trading logic)\nit never NEEDS YOUR OK here'), ['the stop rule (trading logic)']);

  // ── words that read like "push it" go, everything else stays ──
  for (const [a, b] of [
    ['It is ready for your yes, but the third test still fails.', 'The third test still fails.'],
    ['Built and tested. The door sticks.', 'The door sticks.'], ['- Ready to push.\n- The door sticks.', '- The door sticks.'],
    ['It is not live yet: it needs your push and a server redeploy.', 'It is not live yet.'], ['Everything is ready. Say "push" and it goes live.', ''],
    ['**Yes, she can do both on any video, once you push.** Two tests fail.', '**Yes, she can do both on any video.** Two tests fail.'],
    ['The shop is good to go.', ''], ["It's waiting on your push.", ''],
  ]) assert.strictEqual(U.noPushTalk(a), b, a);
  // every way of saying it, not a list of phrases (the fresh review got each of these through)
  for (const t of ['The fix works and is safe to push. You can push this now.', 'Push when ready.', 'Just give the word and I will ship it.', 'Ship it whenever you want.', 'Say "merge" and it ships.', 'Approve it and it goes live.', 'Built, tested, and waiting to ship.', 'Ready for production.', 'It is not live until you push.', 'Everything is finished.', 'Give it the green light.']) assert.ok(!/push|ship|merge|ready|approve|goes live|finished|green/i.test(U.noPushTalk(t)), `${t} → ${U.noPushTalk(t)}`);
  for (const t of ['It stays dark until you say the name.', 'It is NOT ready to push.', "It isn't ready yet.", 'It is not live.', 'Nothing here is built and tested yet.', 'I already read the report.', 'The player says go and the car moves.', 'Say hello to the guard and he lets you in.', 'See https://x.y/ready and https://x.y/your-push', '- a\n- b\n\nA.R.A. said so.']) assert.strictEqual(U.noPushTalk(t), t, t);

  // with no check to go by, its own lines are sorted: what it says is his to give is never called broken
  { const l = U.lists({ result: 'PARTLY DONE\nASKED AND DONE:\n- Wider stop — NOT DONE (it changes trading, so it needs his OK)\n- The door — NOT DONE (no time)\n\nWHAT CAN GO WRONG\n- a bigger loss on gold — NEEDS YOUR OK (trading)' });
    assert.deepStrictEqual(l, { fix: ['The door (no time)'], him: ['Wider stop (it changes trading, so it needs his OK)', 'a bigger loss on gold (trading)'] }); }

  // what he must give, and what is broken, are never filtered away; "your push" alone is not a thing to give
  for (const t of ['Changing the stop size needs your yes.', 'It needs your yes before the stop-loss changes.', 'Your OK to change the stop rule']) assert.ok(U.block({ openFix: [], openHim: [t] }).includes(`What only you can give:\n- ${t}`), t);
  for (const t of ['Login fails until you say yes on your phone.', 'Everything is all set except the login, which fails.', 'The push notification is late.']) assert.ok(U.block({ openFix: [t], openHim: [] }).includes(`still broken:\n- ${t}`), t);
  assert.deepStrictEqual(U.lists({ openFix: ['x'], openHim: ['Your push.', 'needs a push and a restart', 'tap the redeploy card', 'His OK to push this', 'Your OK to merge it', 'Your go-ahead to ship it', 'Ship it (waiting on your tap)', 'Say "push" and it ships', 'Needs your yes'] }).him, []);

  assert.deepStrictEqual(U.lists({ result: 'PARTLY DONE\nASKED AND DONE:\n- The weapons — NOT DONE (all built and tested; the left hand is left)' }).fix, ['The weapons (the left hand is left)']);
  assert.deepStrictEqual(U.lists({ openFix: ['The old page shows (it clears up when you say push)'], openHim: [] }).fix, ['The old page shows']);
  // ── what a run really is ──
  const st = (result, status = 'done') => { const o = W.codeStatus({ status, result }); return [o.status, !!o.partial, !!o.noVerdict]; };
  assert.deepStrictEqual(st('PARTLY DONE\nx'), ['unfinished', true, false]);
  assert.deepStrictEqual(st(LIST.replace('PARTLY DONE', 'DONE')), ['unfinished', true, false]);
  assert.deepStrictEqual(st('DONE — check FAILED, live'), ['unfinished', true, false]);
  assert.deepStrictEqual(st('Still rendering, waiting on it.'), ['unfinished', true, true]);
  assert.deepStrictEqual(st('DONE\nAll good.\nRounds run: 4; round 4 still found: the app path'), ['unfinished', true, false], 'DONE with an open flaw is not done');
  assert.deepStrictEqual(st('DONE\nAll good.\nRounds run: 2; the final round found nothing new.'), ['done', false, false]);
  assert.deepStrictEqual(st('CONTINUE\nThe door is not built yet.'), ['unfinished', true, false], 'out of runs and still not through is not finished');
  assert.deepStrictEqual(st('FAILED\nx'), ['failed', false, false]);
  for (const p of ['rebase', 'integration']) { const c = (r) => W.codeStatus({ status: 'done', result: r }, p).status; assert.strictEqual(c('DONE\nRounds run: 4; the last one found three small things, now fixed.'), 'done', 'his push is never stopped by that'); assert.strictEqual(c('PARTLY DONE\nx'), 'unfinished'); }
  for (const s of ['needs_you', 'stopped', 'failed']) assert.deepStrictEqual(st('PARTLY DONE', s), [s, false, false], 'only a run that says it ended is read');

  // ── the check itself, on an unfinished job ──
  {
    let sys = '', user = '', ans = {}; const urls = [];
    C._set({ repo: () => ({ owner: 'o', repo: 'r' }), gh: async (p) => { urls.push(p); return { files: [{ filename: 'a.js', status: 'modified', additions: 1, deletions: 0, patch: '+x' }] }; }, look: async () => ({ text: '', unopened: [] }), sites: async () => [], rules: async () => '',
      ask: async (s, u) => { sys = s; user = u; return JSON.stringify({ judged: ['x'], grade: 'C', why: 'w', fix: [], not_seen: [], only_him: [], ...ans }); } });
    const w = (o) => ({ id: '1', kind: 'code', title: 'Map', task: 'Fix the map', status: 'unfinished', partial: true, result: LIST, branch: 'worker/1-map', pushed: 'pushed `x`', ...o });
    ans = { fix: ['Finish the door'], only_him: ['Which key to use'] }; let r = await C.check(w());
    assert.match(sys, /THIS JOB SAYS ITSELF THAT IT IS NOT FINISHED/); assert.match(user, /STILL OPEN BY ITS OWN REPORT[^\n]*\n- The door \(no time\)\n- Sound/);
    assert.match(r.redo, /^It said itself it was not finished\..*1\) Finish the door.*don't wait on them.*Which key to use/); assert.deepStrictEqual(r.onlyHim, ['Which key to use']); assert.ok(!/Finish the door/.test(r.line)); assert.match(r.line, /It is NOT finished\./);
    ans = { only_him: ['Your OK on the stop rule'] }; r = await C.check(w()); assert.strictEqual(r.redo, '', 'only he can move it: it comes to him'); assert.deepStrictEqual([r.fix, r.onlyHim], [[], ['Your OK on the stop rule']]);
    r = await C.check(w({ result: `${LIST}\nRounds run: 4; round 4 still found: the app path` })); assert.deepStrictEqual(r.fix, ['the app path'], 'he reads the flaw, not the order'); assert.match(r.redo, /still found this, fix it and run rounds until one finds nothing: the app path/, 'an open flaw the check left out goes back');
    ans = { only_him: ['A new Etsy key'] }; r = await C.check(w({ result: 'PARTLY DONE\nRounds run: 4; round 4 still found: Etsy turns our key away' })); assert.strictEqual(r.redo, '', 'one it put on him is his');
    ans = { grade: 'A+' }; r = await C.check(w()); assert.strictEqual(r.grade, 'A', 'never an A+'); assert.ok(!/say DONE/.test(r.fix.join())); assert.match(r.redo, /say DONE on the first line/, 'nothing open is no answer: it finishes, or says DONE with the proof');
    ans = { fix: ['x y'] }; assert.strictEqual((await C.check(w(), { mayRedo: false })).redo, ''); assert.strictEqual(await C.check(w({ status: 'needs_you' })), null, 'what waits on him is not checked'); assert.strictEqual(await C.check(w({ purpose: 'review' })), null);
    // finished work is asked exactly as before
    ans = { grade: 'A+' }; r = await C.check(w({ status: 'done', partial: false, result: 'DONE\nok' })); assert.strictEqual(sys, C.SYSTEM); assert.ok(!/STILL OPEN/.test(user)); assert.ok(!('onlyHim' in r)); assert.strictEqual(r.line, 'I checked it myself: A+.');
    // a game job's code is in the private project: opened there, and never called "nothing changed"
    urls.length = 0; await C.check(w({ status: 'done', task: 'Run bash scripts/game-code.sh, then fix the door', pushed: 'no commits', result: 'DONE\nok' }));
    assert.deepStrictEqual(urls, ['/repos/lulrell37/empire-city-models/compare/game%2Flive...worker%2F1-map']); assert.ok(!/nothing in the code changed/.test(user)); assert.match(user, /private game project/);
    urls.length = 0; await C.check(w({ status: 'done', pushed: 'no commits', result: 'DONE\nok' })); assert.deepStrictEqual(urls, []); assert.match(user, /nothing in the code changed/);
    C._set(null);
  }

  // ── may it go back? always, hold or no hold (owner, 2027-01-01); only his own word on this one stops it ──
  const on = () => S.isOn('redo_his_orders');
  assert.strictEqual(await on(), true); await S.set(['auto_builds'], false); assert.strictEqual(await on(), true, 'his hold is about jobs that start by themselves: work he ordered still goes back');
  assert.strictEqual(await S.isOn('worker_auto_rerun'), false); assert.strictEqual(await S.isOn('nightly_review'), false, 'the hold still holds everything that starts by itself');
  await S.tag('SWITCH_OFF', 'redo my orders', { asked: 'turn off redo my orders', persona: 'jarvis' }); assert.strictEqual(await on(), false, 'his own word on it wins'); await S.tag('SWITCH_ON', 'redoing my orders', { asked: 'turn on redoing my orders', persona: 'jarvis' }); assert.strictEqual(await on(), true);
  await S.set(['worker_auto_rerun'], false); assert.strictEqual(await on(), false, 'auto rerun off, said later, stops it too'); await S.set(['redo_his_orders'], true); assert.strictEqual(await on(), true, 'and his newest word turns it on again'); delete settings.switch_worker_auto_rerun; delete settings.switch_redo_his_orders;
  await S.set(['auto_builds'], false); assert.strictEqual(await on(), true); delete settings.switch_auto_builds;
  assert.ok(!S.match('all').includes('redo_his_orders')); for (const p of ['orders', 'standing orders', 'my orders', 'jobs', 'auto builds', 'auto rerun', 'pause']) assert.ok(!S.match(p).includes('redo_his_orders'), p);

  // ── through the job machinery ──
  const told = [], issue = [], sent = []; let script = [], checks = [], looked = [], grades = null, hold = null;
  const check = async (w, o) => { looked.push({ id: w.id, status: w.status, mayRedo: o.mayRedo, result: w.result }); if (hold) await hold; const c = checks.shift(); if (!c || c === 'down') return { grade: '', grades: w.checks || [], redo: '', note: 'not checked', line: "I couldn't check this one myself." }; const g = c.g || 'C';
    return { grade: g, grades: [...(w.checks || []), g], why: 'a part is missing', fix: c.fix || [], onlyHim: c.him || [], note: '', line: `I checked it myself: ${g}.`, redo: c.fix && c.fix.length && o.mayRedo ? `It is ${g}. 1) ${c.fix[0]}` : '' }; };
  const deps = (x = {}) => ({ repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async (t, o, opt) => { told.push({ t, o: o || 'jarvis', opt }); }, voice: null, keep: async () => {}, onDone: () => null, siteLinks: async () => [], saveNote: async () => null, summarize: async () => '', deadLinks: async () => [], checkJob: check, ...(grades ? { gradeJob: async () => grades.shift() || null } : {}),
    gh: async (p, o = {}) => { if (/\/issues$/.test(p)) return { number: 5, html_url: 'https://github.com/o/r/issues/5' }; if (/\/compare\//.test(p)) return { ahead_by: 1, files: [] }; if (/comments/.test(p)) { if (o.method === 'POST') issue.push(o.body); return issue; }
      if (/dispatches/.test(p)) { const c = o.body.client_payload; sent.push(c); const r = script.shift(); if (r) issue.push({ body: `<!-- worker-result status=${/^FAILED/.test(r) ? 'failed' : 'done'} leg=${c.leg} -->\n**Worker #${c.worker} — done** · branch: pushed \`${c.branch}\`\n\n${r}` }); return {}; } return { workflow_runs: [] }; }, ...x });
  const go = async (o, runs, cs, x) => { await sleep(20); told.length = issue.length = sent.length = looked.length = 0; lessons = 0; script = runs; checks = cs; W._setDeps(deps(x)); const w = await W.start({ kind: 'code', title: 'Map', task: 'fix the server map', ...o }); return W._list()[w.id]; };
  const DOOR = { title: 'Garage door sensor page', task: 'build the garage door sensor page on the server' };
  const PD = 'PARTLY DONE\nReady for your yes: built and tested.\n- the door test still fails';

  // PARTLY DONE → checked → sent back with what to fix → DONE → checked → only then he hears
  let w = await go({}, [PD, 'DONE\nIt all works.'], [{ fix: ['Make the door test pass'] }, { g: 'A+' }]); assert.ok(await until(() => told.length));
  assert.deepStrictEqual(looked.map((x) => x.status), ['unfinished', 'done']); assert.strictEqual(sent.length, 2); assert.strictEqual(sent[0].branch, sent[1].branch); assert.strictEqual(told.length, 1);
  assert.match(told[0].t, /^✅ I've finished/); assert.ok(issue.some((c) => /opened and checked, and sent back\. It is C\. 1\) Make the door test pass/.test(c.body || c))); assert.strictEqual(W._list()[w.id].partial, false); assert.strictEqual(w.openFix, null, 'nothing left over from the earlier run');
  // the same for every other way of not being finished
  for (const r of [LIST.replace('PARTLY DONE', 'DONE'), 'DONE — the last check did not pass', 'Still rendering, I will look again later.', 'DONE\nRounds run: 4; round 4 still found: the app path']) {
    w = await go({}, [r, 'DONE\nok'], [{ fix: ['Finish it'] }, { g: 'A+' }]); assert.ok(await until(() => told.length), r); assert.strictEqual(looked[0].status, 'unfinished', r); assert.strictEqual(sent.length, 2, r); assert.match(told[0].t, /^✅/, r);
  }
  // only he can move it: checked first, then his, said plainly
  w = await go({}, [`${PD}\n- the stop rule — NEEDS YOUR OK (trading logic)\nSay "push" and it goes live.`], [{ him: ['Your OK to change the stop rule'] }]); assert.ok(await until(() => told.length)); await sleep(30);
  assert.strictEqual(looked.length, 1); assert.strictEqual(sent.length, 1); assert.strictEqual(w.status, 'needs_you'); assert.strictEqual(w.partial, true); assert.match(w.progress, /NOT ready/);
  assert.match(told[0].t, /^✋ NOT ready — "Map"/); assert.match(told[0].t, /What only you can give:\n- Your OK to change the stop rule/); assert.match(told[0].t, /NOT ready to push\./); noPush(told[0].t, 'his message');
  noPush(W.spokenReport(w), 'its voice'); assert.match(W.spokenReport(w), /^Map is not ready\..*Your OK to change the stop rule/); noPush(W.liveLine(w)); 
  const status = await W.statusText(); assert.match(status, /NOT finished, NOT ready to push/); const mine = status.slice(status.indexOf(`(id ${w.id})`)); assert.ok(!/waiting to ship/.test(mine), mine); noPush(mine.replace('never offer it as ready to push', ''), 'the list they read from'); assert.match(mine, /Only you can give: Your OK to change the stop rule/);
  assert.match(await W.jobRecord(), /"Map" — NOT finished, NOT ready to push, finished/);
  // send-backs held: still checked, still said as NOT ready with what is broken, never a push offer (a long report and the full-text form too)
  settings.switch_redo_his_orders = 'off';
  for (const plain of ['', 'off']) {
    process.env.WORKER_PLAIN = plain; w = await go({}, [`${PD}\n\n## What I did\n${'I moved the wall a little. '.repeat(40)}It is ready to ship.\n\n## Needs you\nSay push when you like.`], [{ fix: ['Make the door test pass', 'Test it on a phone'] }]); assert.ok(await until(() => told.length));
    assert.strictEqual(looked[0].mayRedo, false); assert.strictEqual(sent.length, 1); assert.match(told[0].t, /^✋ NOT ready — "Map" \(code, 1 min\)\n\nHere is what is still broken:\n- Make the door test pass\n- Test it on a phone\n\nI did not send it back to be fixed, because you switched that off[^\n]*Say "redo my orders"/); noPush(told[0].t, `plain=${plain}`); noPush(W.spokenReport(w));
  }
  delete process.env.WORKER_PLAIN;
  // his word turns them on without lifting the hold
  settings.switch_redo_his_orders = 'on'; w = await go({}, [PD, 'DONE\nok'], [{ fix: ['x'] }, { g: 'A+' }]); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 2); assert.match(told[0].t, /^✅/);
  // with it on, a sent-back run that fails goes on too, and the ones the hold kept back go back the moment he says it
  w = await go({}, [PD, 'FAILED\nit broke', 'DONE\nok'], [{ fix: ['x'] }, { g: 'A+' }]); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 3); assert.match(told[0].t, /^✅/);
  settings.switch_redo_his_orders = 'off'; w = await go({}, [PD, 'DONE\nok'], [{ fix: ['Make the door test pass'] }, { g: 'A+' }]); assert.ok(await until(() => told.length)); assert.strictEqual(w.status, 'needs_you'); told.length = 0;
  assert.match(await S.tag('SWITCH_ON', 'redo my orders', { asked: 'redo my orders', persona: 'jarvis' }), /Sent back to be fixed now: "Map"/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/); assert.ok(issue.some((c) => /1\) Make the door test pass/.test(c.body || c)));
  assert.match(await S.tag('SWITCH_ON', 'redo my orders', { asked: 'redo my orders', persona: 'jarvis' }), /No unfinished job was waiting/);
  // ── "redo my orders" finds every one his hold kept back, and only those ──
  const L0 = require('../theLead'), say = () => S.tag('SWITCH_ON', 'redo my orders', { asked: 'redo my orders', persona: 'jarvis' });
  const kept = async (o, c) => { settings.switch_redo_his_orders = 'off'; const x = await go(o, [PD, 'DONE\nok'], [c, { g: 'A+' }], { lead: L0 }); assert.ok(await until(() => told.length)); await sleep(30); assert.strictEqual(x.status, 'needs_you'); return x; };
  // the check was down too: he is still told about the hold, and it still goes back
  w = await kept(DOOR, 'down'); assert.match(told[0].t, /because you switched that off/); noPush(told[0].t); told.length = 0; assert.match(await say(), /Sent back to be fixed now: "Garage door/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/);
  // days later
  w = await kept(DOOR, { fix: ['x'] }); { const old = Date.now() - 3 * 86400e3, all = JSON.parse(settings.workers); Object.assign(all[w.id], { endedAt: old, createdAt: old - 6e4, startedAt: old - 6e4 }); all.gone = { id: 'gone', kind: 'code', title: 'Old', status: 'done', createdAt: old, endedAt: old }; settings.workers = JSON.stringify(all); }
  const other = await go({ title: 'Something else entirely', task: 'paint the fence' }, ['DONE\nok'], [{ g: 'A+' }]); assert.ok(await until(() => told.length)); assert.ok(W._list()[w.id], 'kept'); assert.ok(!W._list().gone, 'everything else still goes after a day'); assert.ok(other);
  // only his part is left: nothing to redo
  w = await kept({ title: 'Mailbox flag sensor', task: 'build the mailbox flag sensor page' }, { him: ['A new Etsy key'] }); assert.ok(!/you switched that off/.test(told[0].t)); { const n = sent.length; assert.match(await say(), /No unfinished job was waiting|Sent back/); await sleep(40); assert.ok(!sent.slice(n).some((c) => c.branch === w.branch)); }
  // only A.R.A.'s grade named what to fix (the check was down, or saw only his part): the hold is said, and it still goes back
  for (const c of ['down', { him: ['A new key'] }]) {
    settings.switch_redo_his_orders = 'off'; grades = [{ grade: 'C', grades: ['C'], why: 'w', fix: ['Make it black'], line: 'My grade: C.', redo: '' }, null]; w = await go({ askedBy: 'ara', title: 'Window boxes page', task: 'build the window boxes page' }, [PD, 'DONE\nok'], [c, { g: 'A+' }], { lead: L0 }); assert.ok(await until(() => told.length)); await sleep(30);
    assert.match(told[0].t, /still broken:\n- Make it black/); assert.match(told[0].t, /you switched that off/); noPush(told[0].t); told.length = 0; assert.match(await say(), /Sent back to be fixed now: "Window boxes page"/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /finished what you had me give him/); grades = null; W._list()[w.id].title += ` ${w.id}`; await sleep(20);
  }
  // one that came back before any of this existed (no mark on it)
  await sleep(20); { const all = JSON.parse(settings.workers); all.old1 = { id: 'old1', kind: 'code', title: 'Older half job', task: 't', status: 'needs_you', partial: true, result: PD, branch: 'worker/old1', issue: 5, createdAt: Date.now() - 9e5, startedAt: Date.now() - 9e5, endedAt: Date.now() - 6e5, leg: 1 }; all.old2 = { ...all.old1, id: 'old2', title: 'Older one on him', branch: 'worker/old2', result: 'PARTLY DONE\nWaiting on you for the card number.' }; all.old3 = { ...all.old1, id: 'old3', title: 'Older failed one', branch: 'worker/old3', status: 'failed', partial: false, result: 'FAILED\nthe door test breaks' }; all.old4 = { ...all.old3, id: 'old4', kind: 'browse', title: 'Older sign up', branch: '' }; settings.workers = JSON.stringify(all); }
  settings.switch_redo_his_orders = 'off'; script = ['DONE\nok', 'DONE\nok']; checks = [{ g: 'A+' }, { g: 'A+' }]; W._setDeps(deps({ lead: L0 })); await W.list(); { const t = await say(); assert.match(t, /"Older half job"/); assert.match(t, /"Older failed one"/); assert.ok(!/Older one on him|Older sign up/.test(t), 'never a browser job: it could act on a site twice'); } await sleep(60);
  // one that failed while the hold was on goes back too
  settings.switch_redo_his_orders = 'off'; w = await go({ title: 'Chimney cap photo', task: 'build the chimney cap photo page' }, ['FAILED\nthe login page test breaks', 'DONE\nok'], [{ g: 'A+' }], { lead: L0 }); assert.ok(await until(() => told.length)); await sleep(30); assert.strictEqual(w.status, 'failed'); told.length = 0; assert.match(await say(), /Sent back to be fixed now: [^.]*"Chimney cap photo"/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/);
  // and one the hold stopped while it waited to run again (a usage limit, or the gap after a failure)
  delete settings.switch_redo_his_orders; w = await go({ title: 'Gutter guard photo', task: 'build the gutter guard photo page' }, ["FAILED\nYou've hit your weekly limit · resets in 3 hours", 'DONE\nok'], [{ g: 'A+' }], { lead: L0 }); assert.ok(await until(() => w.status === 'queued' && w.rerunKind === 'limit')); await S.set(['redo_his_orders'], false); w.rerunAt = Date.now() - 1; await W.setPrio({}); assert.ok(await until(() => told.length)); await sleep(30); assert.strictEqual(w.status, 'failed'); told.length = 0;
  assert.match(await say(), /Sent back to be fixed now: [^.]*"Gutter guard photo"/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/);
  // one whose job is already gone from the job list is named, not called "nothing waiting"
  { const st = await L0.read(); st.items.push({ n: ++st.seq, pos: 99, project: '', kind: 'code', title: 'Two days old', task: '', status: 'stuck', note: 'NOT ready.', jobs: ['5555'], addedAt: 1 }); settings[L0.KEY] = JSON.stringify(st); assert.match(await say(), /too old to go back by themselves: [^.]*"Two days old"/); }
  // he dropped it from his list, or started it again since: left alone
  w = await kept({ title: 'Porch light timer', task: 'build the porch light timer page' }, { fix: ['x'] }); let item = (await L0.read()).items.find((i) => i.jobs.includes(w.id)); assert.strictEqual(item.status, 'stuck');
  W._list()[w.id].title = 'Porch light timer'; await L0.tag('WORK_DROP', String(item.n), { asked: 'drop that one', persona: 'jarvis' }); item = (await L0.read()).items.find((i) => i.n === item.n); assert.strictEqual(item.status, 'dropped'); const n0 = sent.length; await say(); await sleep(40); assert.ok(!sent.slice(n0).some((c) => c.branch === w.branch), 'dropped work never comes back'); assert.strictEqual(w.status, 'needs_you');
  w = await kept({ title: 'Cellar stairs rail', task: 'build the cellar stairs rail page' }, { fix: ['x'] }); W._list()['999'] = { id: '999', kind: 'code', title: 'again', status: 'running', branch: w.branch, createdAt: Date.now() + 5, startedAt: Date.now() }; const n1 = sent.length; await say(); await sleep(40); assert.ok(!sent.slice(n1).some((c) => c.branch === w.branch), 'never two jobs on one branch'); delete W._list()['999'];
  // sent back from his list: it reads as being worked on, so picking it up again can't start a second one
  w = await kept({ title: 'Attic window latch', task: 'build the attic window latch page' }, { fix: ['x'] }); script = []; await say(); await sleep(40); item = (await L0.read()).items.find((i) => i.jobs.includes(w.id)); assert.strictEqual(item.status, 'working'); assert.strictEqual(w.status, 'running');
  // a restart during that run: what he heard before is not this run's report
  { const since = []; const db = { query: async (q, a) => { since.push(a[0]); return { rows: a[0] <= first ? [{}] : [] }; } }, first = Date.now() - 1; w.reranAt = Date.now(); w.recovered = true; w.startedAt = first - 1000; W._setDeps(deps({ db })); await W.list(); told.length = 0;
    W._report({ ...w, status: 'done', partial: false, result: 'DONE\nok', grades: null }); assert.ok(await until(() => told.length)); assert.ok(since[0] > first); }
  await W.stop(w.id); await sleep(30);
  delete settings.switch_redo_his_orders; delete settings.switch_auto_builds;
  // the check is down: it runs again like any unfinished run, unless only he can move it
  w = await go({}, [PD, 'DONE\nok'], ['down', { g: 'A+' }]); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 2); assert.match(told[0].t, /^✅/);
  w = await go({}, ['PARTLY DONE\nWaiting on you for the card number.'], ['down']); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 1); assert.match(told[0].t, /^✋ NOT ready/); noPush(told[0].t);
  await quiet(async () => { w = await go({}, [PD, 'DONE\nok'], [], { checkJob: async (x) => { if (x.status === 'unfinished') throw new Error('boom'); return null; } }); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 2, 'a check that throws never hands him half a job'); });
  // stopped while his switch is being read, with the check down: still stopped
  { const real = S.isOn; let hit = 0; w = await go(DOOR, [PD, 'DONE\nok'], ['down']); S.isOn = async (k) => { const v = await real(k); if (looked.length && w.status === 'unfinished' && !hit) { hit = 1; await W.stop(w.id); } return v; }; await until(() => hit, 400); await sleep(60); S.isOn = real; assert.ok(hit); assert.strictEqual(w.status, 'stopped'); assert.strictEqual(sent.length, 1); }
  // one that keeps coming back unfinished is spaced out, he hears why once, and the lesson is learned once
  w = await go({}, [PD, PD, PD], [{ fix: ['a'] }, { fix: ['b'] }, { fix: ['c'] }]); assert.ok(await until(() => w.status === 'queued' && w.openRuns === 3)); assert.ok(w.rerunAt - Date.now() > 4 * 60e3); assert.strictEqual(sent.length, 3); assert.strictEqual(lessons, 1);
  assert.strictEqual(told.length, 1); assert.match(told[0].t, /done this over twice/); await W.stop(w.id); assert.strictEqual(w.status, 'stopped');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 9].map((n) => R.gapMs(n) / 60e3), [0, 0, 5, 10, 15, 15]);
  // he switches redoing off while it waits to go back: it doesn't run again, it comes to him as NOT ready and says why
  w = await go({}, [PD, PD, PD, 'DONE\nok'], [{ fix: ['a'] }, { fix: ['b'] }, { fix: ['The third thing'] }, { g: 'A+' }]); assert.ok(await until(() => w.status === 'queued' && w.openRuns === 3)); told.length = 0; await S.set(['redo_his_orders'], false); w.rerunAt = Date.now() - 1; await W.stop('none'); W.allow(null); await W.setPrio({}); assert.ok(await until(() => told.length)); await sleep(30);
  assert.strictEqual(sent.length, 3, 'no fourth run'); assert.strictEqual(w.status, 'needs_you'); assert.match(told[0].t, /^✋ NOT ready[\s\S]*still broken:\n- The third thing[\s\S]*you switched that off/); noPush(told[0].t); delete settings.switch_redo_his_orders;
  assert.match(S.SWITCH_TOOLS, /REDO MY ORDERS[^\n]*\[SWITCH_ON: redo my orders\]/, 'they know what he means by it');
  // a usage limit is waited out, never "checked"
  w = await go({}, ["You've hit your weekly limit · resets 1am (UTC)"], []); assert.ok(await until(() => w.status === 'queued' && w.rerunKind === 'limit')); assert.strictEqual(looked.length, 0); await W.stop(w.id);

  // ── while it is being checked ──
  const during = async (f) => { let free; hold = new Promise((r) => { free = r; }); w = await go(DOOR, [PD, 'DONE\nok'], [{ fix: ['x'] }, { g: 'A+' }]); assert.ok(await until(() => looked.length)); assert.strictEqual(w.status, 'unfinished'); const r = await f(w); hold = null; free(); await sleep(80); return r; };
  await during(async (x) => { assert.match(await W.statusText(), /NOT finished, being checked right now/); assert.ok(await W.alreadyGoing(DOOR), 'the same order is not started a second time');
    assert.ok((await require('../stopWork').items('jarvis')).some((i) => i.id === `w${x.id}`), 'stop reaches it'); assert.match(await W.stop(x.id), /won't be sent back/); });
  assert.strictEqual(w.status, 'stopped'); assert.strictEqual(sent.length, 1, 'stopped while it was checked: not sent back'); assert.strictEqual(told.length, 0);
  await during(async (x) => { assert.strictEqual((await W.stopById(x.id)).ok, true); }); assert.strictEqual(w.status, 'stopped');
  await during(async (x) => { assert.strictEqual((await W.hold(x.id)).held, true); }); assert.strictEqual(w.status, 'held'); assert.strictEqual(w.endedAt, null, 'on hold is never cleaned away after a day'); assert.strictEqual(sent.length, 1); await W.stop(w.id);
  // he stops it, or puts it on hold, at the very moment it is being sent back: his word stands
  for (const act of ['stop', 'hold']) for (const at of ['note', 'why']) {
    let did = 0; const hit = async () => { if (!did && (at === 'note' ? sent.length === 1 : sent.length === 3)) { did = 1; await W[act](w.id); } };
    const base = deps(); w = null; const runs = at === 'note' ? [PD, 'DONE\nok'] : [PD, PD, PD, 'DONE\nok'];
    w = await go(DOOR, runs, runs.map(() => ({ fix: ['x'] })), at === 'note' ? { gh: async (p, o = {}) => { if (/comments/.test(p) && o.method === 'POST') await hit(); return base.gh(p, o); } } : { tell: async (t) => { told.push({ t, o: 'jarvis' }); if (/done this over/.test(t)) await hit(); } });
    assert.ok(await until(() => did), `${act} ${at}`); await sleep(80); assert.strictEqual(w.status, act === 'stop' ? 'stopped' : 'held', `${act} at ${at}`); assert.strictEqual(sent.length, at === 'note' ? 1 : 3, `${act} at ${at}: no new run`); await W.stop(w.id);
  }
  // a restart in the middle of it: it is checked again, never lost and never handed over half done
  settings.workers = JSON.stringify({ 90: { id: '90', kind: 'code', title: 'Cut', task: 'fix the cut', status: 'unfinished', partial: true, result: PD, branch: 'worker/90-cut', pushed: 'pushed `x`', issue: 5, createdAt: Date.now(), startedAt: Date.now(), endedAt: Date.now(), leg: 1 } });
  told.length = issue.length = sent.length = looked.length = 0; script = ['DONE\nok']; checks = [{ fix: ['x'] }, { g: 'A+' }]; W._setDeps(deps()); await W.recover(); assert.ok(await until(() => told.length)); assert.deepStrictEqual(looked.map((x) => x.status), ['unfinished', 'done']); assert.match(told[0].t, /^✅/);

  // ── a real needs-you goes straight to him, exactly as before ──
  told.length = looked.length = 0; w = await go({ kind: 'browse', title: 'Sign up', task: 'sign up' }, [], [], { browse: async () => ({ status: 'ask', result: 'It texted a code to your phone. What is it?', text: 'It texted a code to your phone. What is it?' }), find: async () => null });
  assert.ok(await until(() => told.length)); assert.strictEqual(looked.length, 0); assert.strictEqual(w.status, 'needs_you'); assert.ok(!w.partial); assert.match(told[0].t, /^✋ I need you on — "Sign up"/); assert.match(told[0].t, /texted a code/); assert.ok(!/NOT ready/.test(told[0].t));
  // jobs with their own rounds or report keep them: no check, and a real blocker is still his at once
  w = await go({ purpose: 'review' }, ['PARTLY DONE\n- the stop rule — NEEDS YOUR OK (trading)'], []); assert.ok(await until(() => told.length)); assert.strictEqual(looked.length, 0); assert.strictEqual(w.status, 'needs_you'); noPush(told[0].t);
  w = await go({ owner: 'ara' }, ['PARTLY DONE\n- the stop rule — NEEDS YOUR OK (trading)'], []); assert.ok(await until(() => told.length)); assert.strictEqual(looked.length, 0); assert.strictEqual(told[0].o, 'ara'); assert.match(told[0].t, /NOT ready/); noPush(told[0].t);

  // ── through A.R.A.: checked, graded, sent back; what only he can give comes from her, as NOT ready ──
  grades = [{ grade: 'C', grades: ['C'], why: 'w', fix: ['Make it black'], line: 'My grade: C.', redo: 'A.R.A. graded it C. 1) Make it black' }, null];
  w = await go({ askedBy: 'ara' }, [PD, PD], [{ him: ['Your OK'] }, { him: ['Your OK on the stop rule'] }]); assert.ok(await until(() => told.length)); await sleep(30); assert.strictEqual(sent.length, 2); assert.strictEqual(told.length, 1); assert.strictEqual(told[0].o, 'ara');
  assert.match(told[0].t, /^✋ NOT ready: J\.A\.R\.V\.I\.S\. has not finished what you had me give him: Map\.\n\nWhat only you can give:\n- Your OK on the stop rule/); noPush(told[0].t, 'through her'); noPush(told[0].opt.spoken, 'her voice');
  for (const j of Object.values(require('../jobProgress')._jobs())) noPush(`${j.reason || ''} ${j.result || ''}`, 'her board');
  {
    const G = require('../araGrade'); let u = ''; const store = { getSetting: async () => '[]', setSetting: async () => {} }, post = [];
    const put = (a) => G._set({ store, on: async () => true, ask: async (s, x) => { u = x; return JSON.stringify(a); }, eye: () => null, post: async (f, t) => post.push(t), open: async () => ({ text: '', unopened: [] }), evidence: async () => ({ text: '', unopened: [] }), rules: async () => '' });
    const j = { id: '1', title: 'T', task: 't', askedBy: 'ara', status: 'unfinished', partial: true, result: PD, openHim: ['Your OK'] };
    put({ grade: 'NONE', why: 'waits on him' }); assert.strictEqual(await G.gradeJob(j), null); assert.match(u, /NOT finished\.\) ?|only Mr\. Burrus can give: Your OK/); assert.match(u, /only Mr\. Burrus can give: Your OK\. Never send it back for those/);
    put({ grade: 'A+', why: 'x', fix: [] }); await G.gradeJob(j); assert.ok(!post.some((t) => /A\+/.test(t)), 'nobody is told an unfinished job is an A+'); G._set(null);
  }
  grades = null;

  // ── everywhere else it is named ──
  await sleep(20); W._setDeps(deps()); await W.list(); const at = Date.now();
  Object.assign(W._list(), { 71: { id: '71', kind: 'code', title: 'Whole job', status: 'done', createdAt: at, endedAt: at, branch: 'worker/71-w', pushed: 'pushed x', result: 'DONE' }, 72: { id: '72', kind: 'code', title: 'Half job', status: 'needs_you', partial: true, createdAt: at, endedAt: at, branch: 'worker/72-h', pushed: 'pushed x', result: PD } });
  const all = W._resolveShip('all', ''); assert.ok(all.pick.some((x) => x.id === '71')); assert.ok(!all.pick.some((x) => x.partial), '"push all" is what is finished'); assert.ok(all.left.some((x) => x.id === '72'));
  for (const ref of ['72', '#72', 'half job', 'worker/72-h']) assert.deepStrictEqual(W._resolveShip(ref, '').pick.map((x) => x.id), ['72'], `${ref}: his own word on that one still ships it`);
  assert.deepStrictEqual(W._resolveShip('all, 72', '').left.filter((x) => x.id === '72'), [], 'named beside "all" it goes along');
  for (const k of Object.keys(W._list())) if (k !== '72') delete W._list()[k];
  const out = await W.ship('all'); assert.match(out, /^nothing to ship/); assert.match(out, /LEFT OUT because it is NOT finished: #72 "Half job"/);
  const N = require('../jarvisNightly'); N._setDeps({ workers: [{ id: '1', kind: 'code', title: 'Half', status: 'needs_you', partial: true, endedAt: at, branch: 'b', pushed: 'pushed b' }, { id: '2', kind: 'code', title: 'Looking', status: 'unfinished', partial: true, endedAt: at, percent: 95, branch: 'c', pushed: 'pushed c' }], jobs: [], prs: [], merged: async () => false, now: at });
  const night = (await N.reportText()).text; assert.match(night, /Didn't finish today \(1\):\n1\. Half \(NOT ready, not finished\)/); assert.match(night, /Waiting to ship: nothing/); assert.match(night, /Running now \(1\):\n2\. Looking/); assert.match(night, /Finished today: nothing/);
  N._setDeps({ workers: [{ id: '1', kind: 'code', title: 'Late one', status: 'needs_you', partial: true, endedAt: at - 22 * 3600e3, branch: 'worker/1-l', pushed: 'pushed b' }], jobs: [], prs: [{ number: 4, title: 'PR of it', branch: 'worker/1-l' }], merged: async () => false, now: at }); const two = [{ id: '10', kind: 'code', title: 'Gate', status: 'needs_you', partial: true, createdAt: at - 9e6, endedAt: at - 8e6, branch: 'worker/10-g', pushed: 'pushed b' }, { id: '12', kind: 'code', title: 'Gate', status: 'done', createdAt: at - 7e6, endedAt: at - 6e6, branch: 'worker/10-g', pushed: 'pushed b' }];
  const late = (await N.reportText()).text; assert.match(late, /1\. Late one \(NOT ready/); assert.ok(!/PR of it/.test(late), 'nor its pull request');
  for (const shipped of [0, 1]) { N._setDeps({ workers: [two[0], { ...two[1], shipped }], jobs: [], prs: [], merged: async () => !!shipped, now: at }); const g = (await N.reportText()).text; assert.ok(!/NOT ready/.test(g), g); assert.match(g, /Finished today \(1\)/); } N._setDeps(null);
  Object.assign(W._list(), { 73: { id: '73', kind: 'code', title: 'Pushed half', status: 'needs_you', partial: true, shipped: 1, createdAt: at, endedAt: at, branch: 'worker/73-p', pushed: 'pushed x', result: PD } }); assert.ok(!/NOT ready to push, shipped/.test(await W.jobRecord())); assert.match(await W.jobRecord(), /he had it pushed anyway, shipped/);
  const L = require('../theLead'); { const row = (x) => { const i = {}; L._settle(i, { kind: 'code', status: 'needs_you', partial: true, branch: 'b', result: PD, ...x }, at); return i; };
    let i = row({ openFix: ['The door sticks'], openHim: [] }); assert.strictEqual(i.status, 'stuck', 'nothing for him to give: it is not "waiting on you"'); assert.match(i.note, /^NOT ready\. Still broken: The door sticks/); i = row({ openFix: [], openHim: ['Your OK'] }); assert.strictEqual(i.status, 'needs_you'); assert.match(i.note, /^NOT ready\. Only you can give: Your OK/); i = row({ partial: false, result: 'Which account?' }); assert.deepStrictEqual([i.status, i.note], ['needs_you', 'Which account?']); }
  const src = require('fs').readFileSync(require.resolve('../theLead'), 'utf8'); assert.ok(L && /!j\.grading && j\.status !== 'unfinished'/.test(src), 'his list never reads a job being checked as built');
  console.log('unfinished jobs: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
