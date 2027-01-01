// node server/scripts/test-every-job-graded.js — every finished job gets A.R.A.'s own grade, whoever started it, and anything under an A+ goes
// back before Mr. Burrus hears it is done, with his hold on automatic builds on or off (owner, 2027-01-01: "Fix oversized car click hitbox"
// reached him as finished with a C on it, and no grade from her anywhere). server/workers.js gate, araGrade.js gradeJob, leadCheck.js, switches.js.
// The first part is that job again: real check, real grade, a fake GitHub with a real flaw in the code, and a stand-in for the model that only
// knows what it is shown.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
process.env.WORKER_POLL_MS = '5'; process.env.WORKER_TG_BOARD = 'off'; process.env.PERSONA_TG_BOARDS = 'off';
const assert = require('assert'), Module = require('module');
const settings = {}, load = Module._load, louds = [];
Module._load = function (q, p, ...x) {
  if (q === './syncStore' || q === '../syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (q === './db') return { query: async () => ({ rows: [] }) };
  if (q === './decidedSoFar') return { attach: async (t) => t };
  if (q === './jobLessons') return { fromReport: async () => [], forJob: async () => '', learn: async () => [], areaOf: () => 'all' };
  if (q === './loud') return { tellAra: async (k, t) => { louds.push(t); return {}; } };
  return load.call(this, q, p, ...x);
};
const W = require('../workers'), C = require('../leadCheck'), G = require('../araGrade'), S = require('../switches'), L = require('../theLead');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 4000) => { for (let t = 0; t < ms; t += 5) { if (f()) return true; await sleep(5); } return false; };
const quiet = async (f) => { const e = console.error; console.error = () => {}; try { return await f(); } finally { console.error = e; } };
const grades = () => JSON.parse(settings.ara_grades || '[]');
const told = [], issue = [], sent = []; let script = [], n0 = 0;
const gh = async (p, o = {}) => { if (/\/issues$/.test(p)) return { number: 5, html_url: 'https://github.com/o/r/issues/5' }; if (/\/compare\//.test(p)) return { ahead_by: 1, files: [] }; if (/comments/.test(p)) { if (o.method === 'POST') issue.push({ body: o.body.body }); return issue; }
  if (/dispatches/.test(p)) { const c = o.body.client_payload; sent.push(c); const r = script.shift(); if (r) issue.push({ body: `<!-- worker-result status=${/^FAILED/.test(r) ? 'failed' : 'done'} leg=${c.leg} -->\n**Worker #${c.worker} — done** · branch: pushed \`${c.branch}\`\n\n${r}` }); return {}; } return { workflow_runs: [] }; };
const deps = (x = {}) => ({ repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async (t, o) => { told.push({ t, o: o || 'jarvis' }); }, voice: null, keep: async () => {}, onDone: () => null, siteLinks: async () => [], saveNote: async () => null, summarize: async () => '', deadLinks: async () => [], gh, ...x });
const fresh = () => { told.length = issue.length = sent.length = louds.length = 0; };
const go = async (o, runs, x) => { await sleep(20); fresh(); script = [...runs]; W._setDeps(deps(x)); const w = await W.start({ kind: 'code', title: `Job ${++n0}`, task: `fix server thing ${n0}`, ...o }); return W._list()[w.id]; };
const OK = 'DONE\nIt works. I checked it myself.';
// what he must never read about work that isn't an A+
const notDone = (t, why = '') => assert.ok(!/✅|I've finished|finished what you had me|say "?push|\bready\b(?<!NOT ready)/i.test(t), `${why}\n${t}`);

(async () => {
  // ══ 1. the job that got through, again: his own order, his hold on, a known flaw in the code, and a report that says it checked itself ══
  const FLAW = '+const HIT_PAD = 3; // metres\n+const hit = (car, p) => inBox(grow(car.box, HIT_PAD), p);', FIXED = '+const hit = (car, p) => insideOutline(car.mesh, p);';
  let code = [FLAW, FLAW, FIXED], looks = 0; const asks = { jarvis: [], ara: [] };
  const seesPad = (u) => /grow\(car\.box/.test(u); // it knows only what it was shown
  const evidence = { repo: () => ({ owner: 'o', repo: 'r' }), gh: async () => { looks++; return { files: [{ filename: 'server/click.js', status: 'modified', additions: 2, deletions: 1, patch: code[sent.length - 1] }] }; }, look: async () => ({ text: '', unopened: [] }), sites: async () => [], rules: async () => '' };
  // his own check is the one that lets it through: only her independent grade can catch it
  C._set({ ...evidence, ask: async (s, u) => { asks.jarvis.push(u); return JSON.stringify({ judged: ['x'], grade: 'A+', why: 'fine', fix: [], not_seen: [] }); } });
  const store = { getSetting: async (k, f) => settings[k] ?? f, setSetting: async (k, v) => { settings[k] = v; } };
  const model = async (s, u) => { asks.ara.push({ s, u, told: told.length }); return JSON.stringify(seesPad(u) ? { judged: ['click.js grows the box by 3 metres'], grade: 'C', why: 'A click beside the car still picks the car.', fix: ['Use the car\'s own outline instead of a bigger box', 'Show a click beside the car doing nothing'] } : { judged: ['outline'], grade: 'A+', why: 'Every click lands only on the car.', fix: [] }); };
  const posts = []; const gdeps = { store, on: async () => S.isOn('ara_grade'), ask: model, eye: () => null, post: async (f, t) => { posts.push(t); }, open: async () => ({ text: '', unopened: [] }), evidence: (w) => C.evidence(w), rules: async () => '', wait: async () => {} };
  G._set(gdeps);
  await S.set(['auto_builds'], false);
  let w = await go({ title: 'Fix oversized car click hitbox', task: 'A click beside a car must not pick the car' }, [OK, OK, 'DONE\nNow it uses the outline.'], { checkJob: C.check, gradeJob: G.gradeJob, lead: L });
  assert.ok(await until(() => told.length), 'he hears in the end');
  assert.deepStrictEqual(sent.map((x) => x.leg || 1), [1, 2, 3], 'it was done over twice, the same job'); assert.strictEqual(new Set(sent.map((x) => x.branch)).size, 1, 'on the same branch'); assert.strictEqual(new Set(sent.map((x) => x.worker)).size, 1);
  assert.deepStrictEqual(asks.ara.map((x) => x.told), [0, 0, 0], 'nothing had reached him while any grade was under an A+');
  assert.strictEqual(told.length, 1, told.map((x) => x.t).join('\n---\n')); assert.match(told[0].t, /^✅ I've finished/); assert.match(told[0].t, /A\.R\.A\.'s grade: C, sent back → C, sent back → A\+\./);
  assert.ok(issue.some((c) => /A\.R\.A\. sent it back\. A\.R\.A\. graded it C\. To be an A\+: 1\) Use the car's own outline/.test(c.body)), 'the next run is told what to change');
  assert.strictEqual(grades().length, 1, 'one line for the job'); assert.deepStrictEqual([grades()[0].who, grades()[0].grades, !!grades()[0].back], ['jarvis', ['C', 'C', 'A+'], false]); assert.match(await G.tag(''), /J\.A\.R\.V\.I\.S\.: C, sent back → C, sent back → A\+ on "Fix oversized car click hitbox"/);
  assert.match(asks.ara[0].u, /grow\(car\.box, HIT_PAD\)/, 'she grades the code, not the report'); assert.strictEqual(looks, 3, 'opened once per run, for both of them');
  assert.match(asks.ara[0].s, /Its report is only a claim/); assert.match(asks.ara[0].s, /NONE is not an answer here/); assert.match(asks.ara[0].s, /never his own words, names, amounts[\s\S]*never ask for code to be pasted/, 'what she writes goes on a public page'); assert.match(C.SYSTEM, /never ask for code to be pasted/);
  assert.strictEqual((await L.read()).items.find((i) => i.jobs.includes(w.id)).status, 'built'); assert.deepStrictEqual([w.status, w.percent, w.progress, w.grading], ['done', 100, 'Finished', false]);

  // the real thing as it happened: his own check says C, the hold is on. It goes back; he hears nothing.
  { const c = ['C', 'A+']; w = await go({}, [OK, OK], { checkJob: async (x) => { const g = c.shift(); return { grade: g, grades: [...(x.checks || []), g], why: 'w', fix: g === 'C' ? ['Fit the box'] : [], note: '', line: `I checked it myself: ${g}.${g === 'C' ? ' Still not right: Fit the box' : ''}`, redo: g === 'C' ? 'It is C. 1) Fit the box' : '' }; } });
    assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 2, 'the hold on automatic builds never stops his own work going back'); assert.strictEqual(told.length, 1); assert.match(told[0].t, /^✅/); }
  delete settings.switch_auto_builds;

  // ══ 2. whoever started it ══
  const real = (x = {}) => ({ gradeJob: G.gradeJob, ...x }); let verdicts = [];
  G._set({ ...gdeps, evidence: async () => ({ text: '', unopened: [] }), ask: async () => { const v = verdicts.shift(); if (v instanceof Error) throw v; return JSON.stringify(v); } });
  const A = { grade: 'A+', why: 'good', fix: [] }, B = { grade: 'B', why: 'one part is thin', fix: ['Finish the thin part'] };
  for (const [name, o, chat] of [['his own order', {}, 'jarvis'], ['A.R.A. handed it over', { askedBy: 'ara' }, 'ara'], ['another teammate did', { askedBy: 'selene' }, 'selene'], ['A.R.A. runs it herself', { owner: 'ara' }, 'ara']]) {
    verdicts = [B, A]; posts.length = 0; w = await go(o, [OK, OK], real()); assert.ok(await until(() => told.length), name); await sleep(20);
    assert.strictEqual(sent.length, 2, `${name}: sent back`); assert.strictEqual(told.length, 1, name); assert.strictEqual(told[0].o, chat, name); assert.match(told[0].t, chat === 'ara' ? /My grade: B, sent back → A\+/ : /A\.R\.A\.'s grade: B, sent back → A\+/, name);
    const g = grades().pop(); assert.deepStrictEqual([g.job, g.who, g.grades], [w.id, o.owner || 'jarvis', ['B', 'A+']], name); assert.strictEqual(posts.length, o.askedBy ? 2 : 0, `${name}: the group hears about hand-offs only, as before`);
  }
  // jobs that start by themselves: graded before their own report or merge runs; the two inside steps of a push are left alone
  for (const purpose of ['review', 'feature', 'claimfix', 'autofix', 'annoyance', 'gapaudit', 'fixverify']) {
    const fin = []; verdicts = [B, A]; w = await go({ purpose }, [OK, OK], real({ onDone: (x) => { fin.push([x.status, !!x.partial]); return true; } })); assert.ok(await until(() => fin.length), purpose); assert.strictEqual(sent.length, 2, purpose); assert.deepStrictEqual(fin, [['done', false]], `${purpose}: nothing merged or reported before the A+`);
  }
  for (const purpose of ['rebase', 'integration']) { const n = grades().length; assert.strictEqual(await G.gradeJob({ id: 'x', title: 't', task: 't', status: 'done', result: OK, purpose }), null); assert.strictEqual(grades().length, n); }
  // his hold is on jobs that start by themselves, so one of those isn't done over: it is reported as not finished, never merged
  { await S.set(['auto_builds'], false); const fin = []; verdicts = [B]; w = await go({ purpose: 'feature' }, [OK, OK], real({ onDone: (x) => { fin.push([x.status, !!x.partial]); return true; } })); assert.ok(await until(() => fin.length)); assert.deepStrictEqual(fin, [['needs_you', true]]); assert.strictEqual(sent.length, 1); delete settings.switch_auto_builds; }
  // research: done over with what was wrong, then one brief
  { const qs = []; verdicts = [B, A]; w = await go({ kind: 'research', title: 'Shirt prices', task: 'what do shirts cost' }, [], real({ research: async (t) => { qs.push(t); return { brief: 'A plain tee costs $12.', title: 'Shirt prices', link: '' }; } })); assert.ok(await until(() => told.length)); assert.strictEqual(qs.length, 2); assert.match(qs[1], /Finish the thin part/); assert.match(told[0].t, /^📋/); }

  // ══ 3. no grade is not a good grade ══
  for (const bad of [new Error('weekly limit'), { grade: 'NONE', why: 'it waits on his tap' }, { grade: 'S' }]) await quiet(async () => {
    verdicts = [bad, A]; w = await go({}, [OK], real({ gradeGapMs: 40 })); assert.ok(await until(() => w.gradeMisses === 1)); assert.strictEqual(told.length, 0, 'held back, not reported as done'); assert.strictEqual(w.status, 'done'); assert.strictEqual(w.grading, true); assert.match(await W.statusText(), /being graded right now: NOT finished until it is an A\+/);
    assert.ok(await until(() => told.length)); await sleep(60); assert.strictEqual(sent.length, 1, 'the work is not done over because the grader was out'); assert.strictEqual(told.length, 1); assert.match(told[0].t, /^✅[\s\S]*A\.R\.A\.'s grade: A\+/); assert.deepStrictEqual([w.grading, w.gradeMisses], [false, 0]);
  });
  await quiet(async () => { // out for long: he hears it once, in plain words; then the report when it is graded; his own check is not run again
    let c = 0; verdicts = [...Array(8)].map(() => new Error('You have hit your weekly limit')); verdicts.push(A);
    w = await go({ title: 'Long wait' }, [OK], real({ gradeGapMs: 5, checkJob: async () => { c++; return { grade: 'A+', grades: ['A+'], line: 'I checked it myself: A+.', note: '', fix: [], redo: '' }; } })); assert.ok(await until(() => told.length === 2)); await sleep(40);
    assert.strictEqual(told.length, 2); assert.match(told[0].t, /^⏳ "Long wait" is built, but it hasn't been graded yet[\s\S]*doesn't count as finished until it gets an A\+/); notDone(told[0].t); assert.match(told[1].t, /^✅/); assert.strictEqual(c, 1);
    // his own check out is the same: waits
    const cs = [{ grade: '', grades: [], redo: '', note: 'not checked', line: "I couldn't check this one myself." }, { grade: 'A+', grades: ['A+'], line: 'I checked it myself: A+.', fix: [], redo: '' }]; verdicts = [A]; w = await go({}, [OK], real({ gradeGapMs: 20, checkJob: async () => cs.shift() })); assert.ok(await until(() => told.length)); assert.strictEqual(told.length, 1); assert.match(told[0].t, /I checked it myself: A\+/); assert.ok(!/couldn't check/.test(told[0].t));
    w = await go({}, [OK], { gradeGapMs: 20, gradeJob: (() => { let k = 0; return async () => { if (!k++) throw new Error('boom'); return { grade: 'A+', grades: ['A+'], line: 'My grade: A+.', fix: [], redo: '' }; }; })() }); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/, 'a grader that throws holds it too');
    // sending it back breaks: it is not reported as done because of that
    { let k = 0; verdicts = [B, A]; const ga = G.gradeJob; w = await go({ title: 'Break' }, [OK], { gradeGapMs: 30, gradeJob: async (x) => { const g = await ga(x); if (!k++) Object.defineProperty(g, 'redo', { get() { throw new Error('boom'); } }); return g; } }); assert.ok(await until(() => told.length)); assert.strictEqual(k, 2); assert.match(told[0].t, /^✅/); }
  });
  // waiting for its grade: stop and hold reach it, a restart doesn't lose it, and it is never cleaned away
  for (const act of ['stop', 'stopById', 'hold']) await quiet(async () => { verdicts = [new Error('down'), A]; w = await go({}, [OK], real({ gradeGapMs: 60 })); assert.ok(await until(() => w.gradeMisses === 1)); await W[act](w.id); await sleep(120); assert.strictEqual(w.status, act === 'hold' ? 'held' : 'stopped', act); assert.strictEqual(told.length, 0, act); await W.stop(w.id); });
  { const old = Date.now() - 3 * 86400e3; settings.workers = JSON.stringify({ 90: { id: '90', kind: 'code', title: 'Cut', task: 'fix the cut', status: 'done', grading: true, gradeMisses: 2, gradeAt: Date.now() + 9e6, result: OK, branch: 'worker/90-cut', pushed: 'pushed `x`', issue: 5, issueUrl: 'https://github.com/o/r/issues/5', createdAt: old, startedAt: old, endedAt: old, leg: 1 } });
    fresh(); verdicts = [B, A]; script = [OK]; const t0 = Date.now(); await sleep(5); W._setDeps(deps(real({ db: { query: async (s1, a) => ({ rows: a[0] <= t0 ? [{}] : [] }) } }))); await W.recover(); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/); assert.strictEqual(sent.length, 1, 'graded after the restart, sent back, then reported, even when he was told where the job is before'); }
  // picked back up after a restart and its report is really in his chat: not sent twice (as before)
  { let q = ''; fresh(); W._setDeps(deps(real({ db: { query: async (s, a) => { q = a[1]; return { rows: [{}] }; } } }))); await W.list(); W._report({ id: '91', kind: 'code', title: 'R', status: 'done', recovered: true, grading: true, result: OK, issueUrl: 'https://x/5', startedAt: 1 }); await sleep(40); assert.strictEqual(told.length, 0); assert.strictEqual(q, '%Full report: https://x/5%', 'only the report itself counts, not a link to the job in a chat'); }

  // ══ 4. under an A+ and it can't go back: NOT ready, and what is wrong; never finished, never "say push" ══
  settings.switch_redo_his_orders = 'off'; verdicts = [B]; w = await go({ title: 'No redo' }, [`${OK}\nIt is ready to ship. Say "push".`], real()); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ NOT ready — "No redo"[\s\S]*still broken:\n- Finish the thin part[\s\S]*you switched that off/); assert.match(told[0].t, /A\.R\.A\.'s grade: B\./); notDone(told[0].t); assert.deepStrictEqual([w.status, w.partial], ['needs_you', true]);
  assert.match(await W.statusText(), /"No redo" — NOT finished, NOT ready to push/); assert.ok(!W._resolveShip('all', '').pick.some((x) => x.id === w.id)); notDone(W.spokenReport(w)); told.length = 0; script = [OK]; verdicts = [A];
  assert.match(await S.tag('SWITCH_ON', 'redo my orders', { asked: 'redo my orders', persona: 'jarvis' }), /"No redo"/); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/); delete settings.switch_redo_his_orders;
  // he switches redoing off while it waits in line to go back
  { verdicts = [B]; w = await go({ title: 'In line' }, [OK, OK], real({ gh: async (p, o = {}) => { if (/comments/.test(p) && o.method === 'POST' && /sent it back/.test(o.body.body)) await S.set(['redo_his_orders'], false); return gh(p, o); } })); assert.ok(await until(() => told.length)); assert.strictEqual(sent.length, 1); assert.match(told[0].t, /^✋ NOT ready — "In line"[\s\S]*Finish the thin part/); notDone(told[0].t); delete settings.switch_redo_his_orders; }
  // a browser job: graded, never run twice by itself; its own words stay whole
  verdicts = [B]; w = await go({ kind: 'browse', title: 'Sign up', task: 'sign up' }, [], real({ browse: async () => ({ status: 'done', success: true, text: 'The account is ready. The name is blue-shirt.', result: 'The account is ready. The name is blue-shirt.' }) })); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ NOT ready — "Sign up"[\s\S]*Finish the thin part[\s\S]*did not do it over by myself[\s\S]*The account is ready\. The name is blue-shirt\./); assert.deepStrictEqual(grades().pop().grades, ['B']);
  verdicts = [A]; w = await go({ kind: 'browse', title: 'Sign in', task: 'sign in' }, [], real({ browse: async () => ({ status: 'done', success: true, text: 'Signed in.', result: 'Signed in.' }) })); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/);
  // research that can't go back
  settings.switch_redo_his_orders = 'off'; verdicts = [B]; w = await go({ kind: 'research', title: 'Ink', task: 'ink prices' }, [], real({ research: async () => ({ brief: 'Ink costs $3.', title: 'Ink', link: '' }) })); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ NOT ready — research: "Ink"[\s\S]*Finish the thin part[\s\S]*Ink costs \$3/); assert.match(W.spokenReport(w), /not ready.*Finish the thin part/); delete settings.switch_redo_his_orders;
  // he had it pushed while it was being graded: said as live and not right, not sent back onto a shipped branch
  { let free; const g = new Promise((r) => { free = r; }); w = await go({ title: 'Pushed early' }, [OK], { gradeJob: async (x) => { await g; return G.gradeJob(x); } }); assert.ok(await until(() => w.grading && /grading/.test(w.progress))); w.shipped = Date.now(); verdicts = [B]; free(); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ NOT ready[\s\S]*Finish the thin part[\s\S]*Yes, it is in main/); assert.strictEqual(sent.length, 1); }
  // both of them find something: one list, each thing once
  settings.switch_redo_his_orders = 'off'; verdicts = [{ ...B, fix: ['Finish the thin part', 'Test it'] }]; w = await go({ title: 'Two lists' }, [OK], real({ checkJob: async () => ({ grade: 'C', grades: ['C'], why: 'w', fix: ['Test it', 'Fit the box'], note: '', line: 'I checked it myself: C. Still not right: Test it Fit the box', redo: '' }) })); assert.ok(await until(() => told.length)); assert.match(told[0].t, /still broken:\n- Test it\n- Fit the box\n- Finish the thin part\n\n/); assert.match(told[0].t, /I checked it myself: C\.\n/); assert.strictEqual(told[0].t.match(/Fit the box/g).length, 1); delete settings.switch_redo_his_orders;

  // ══ 5. while it is being graded, nobody can call it finished ══
  { let free; const g = new Promise((r) => { free = r; }); w = await go({ askedBy: 'ara', title: 'Porch swing page', task: 'build the porch swing page' }, [OK], { gradeJob: async () => { await g; return { grade: 'A+', grades: ['A+'], line: 'My grade: A+.', fix: [], redo: '' }; } }); assert.ok(await until(() => w.grading && /grading/.test(w.progress)));
    const st = await W.statusText(); assert.match(st, /"Porch swing page" — its run ended and it is being graded right now: NOT finished until it is an A\+/); assert.ok(!/Porch swing page[^\n]*(waiting to ship|100%)/.test(st), st); const rec = await W.jobRecord(); assert.match(rec, /"Porch swing page" — its run ended and it is being graded right now[^\n]*its run ended/); assert.ok(!/Porch swing page[^\n]*not shipped yet/.test(rec));
    const all = W._resolveShip('all', ''); assert.ok(!all.pick.some((x) => x.id === w.id)); assert.ok(all.left.some((x) => x.id === w.id), '"push all" leaves it out'); assert.deepStrictEqual(W._resolveShip(w.id, '').pick.map((x) => x.id), [w.id], 'his own word on that one still goes');
    assert.ok(await W.alreadyGoing({ title: 'Porch swing page', task: 'build the porch swing page' }), 'not started a second time'); assert.ok((await require('../stopWork').items('jarvis')).some((i) => i.id === `w${w.id}` && /being graded/.test(i.step)));
    const jb = Object.values(require('../jobProgress')._jobs()).find((x) => /Porch swing page/.test(x.title)); assert.strictEqual(jb.status, 'running', 'her board does not say done yet');
    const N = require('../jarvisNightly'); N._setDeps({ workers: [w], jobs: [], prs: [], merged: async () => false, now: Date.now() }); const night = (await N.reportText()).text; assert.match(night, /Finished today: nothing/); assert.match(night, /Waiting to ship: nothing/); assert.match(night, /Porch swing page — built, being graded/); N._setDeps(null);
    free(); assert.ok(await until(() => told.length)); assert.strictEqual(jb.status, 'done'); assert.match(told[0].t, /^✅ J\.A\.R\.V\.I\.S\. finished what you had me give him[\s\S]*My grade: A\+\./); }

  // ══ 6. what must NOT be graded or held ══
  const never = { gradeJob: async () => { throw new Error('must not be graded'); } };
  w = await go({ title: 'Asks him' }, ['PARTLY DONE\nWaiting on you for the card number.'], { ...never, gradeJob: async () => null }); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ NOT ready/);
  w = await go({ kind: 'browse', title: 'Needs a code', task: 'sign up' }, [], { ...never, browse: async () => ({ status: 'ask', result: 'It texted a code to your phone. What is it?', text: 'It texted a code to your phone. What is it?' }), find: async () => null }); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✋ I need you on — "Needs a code"/);
  w = await go({ title: 'Limit' }, ["You've hit your weekly limit · resets 1am (UTC)"], never); assert.ok(await until(() => w.status === 'queued' && w.rerunKind === 'limit')); await W.stop(w.id);
  settings.switch_ara_grade = 'off'; verdicts = []; w = await go({ title: 'Off' }, [OK], real()); assert.ok(await until(() => told.length)); assert.match(told[0].t, /^✅/); assert.ok(!/grade/.test(told[0].t), 'he switched grading off: the report goes out as before'); delete settings.switch_ara_grade;
  verdicts = [A]; w = await go({ title: 'First time right' }, [OK], real()); assert.ok(await until(() => told.length)); await sleep(30); assert.strictEqual(told.length, 1); assert.strictEqual(sent.length, 1); assert.match(told[0].t, /^✅ I've finished — "First time right"[\s\S]*Say "push"/);
  // the 9 PM report keeps a line for one he had pushed unfinished; his list names both what is broken and what is his
  { const N = require('../jarvisNightly'), at = Date.now(); N._setDeps({ workers: [{ id: '1', kind: 'code', title: 'Pushed half', status: 'needs_you', partial: true, shipped: at, createdAt: at, endedAt: at, branch: 'b', pushed: 'pushed b' }], jobs: [], prs: [], merged: async () => true, now: at }); const t = (await N.reportText()).text; assert.match(t, /Didn't finish today \(1\):\nPushed half \(you had it pushed, but it is not finished\)/); assert.match(t, /Finished today: nothing/); N._setDeps(null);
    const i = {}; L._settle(i, { kind: 'code', status: 'needs_you', partial: true, branch: 'b', result: OK, openFix: ['The door sticks'], openHim: ['Which key to use'] }, at); assert.strictEqual(i.note, 'NOT ready. Still broken: The door sticks. Only you can give: Which key to use'); assert.strictEqual(i.status, 'needs_you'); }
  console.log('every job graded: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
