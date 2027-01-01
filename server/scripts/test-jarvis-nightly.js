// node server/scripts/test-jarvis-nightly.js — J.A.R.V.I.S.'s 9 PM ET status report (owner, 2026-12-11, build list
// item 16): finished today, waiting to ship, running and in line; always sent, short; scheduled with a switch.
// 2026-12-13 (his Dec 10 rule): plain words, no job or PR numbers; decision items numbered 1, 2, 3; it asks what to keep
// and push off, and his answer is acted on in code that night (answer()).
const assert = require('assert');
const N = require('../jarvisNightly');
const now = Date.parse('2026-12-11T21:00:00-05:00');
const h = 3600e3;
(async () => {
  const workers = [
    { id: '301', kind: 'code', title: 'Group chat double posts', status: 'done', endedAt: now - 2 * h, branch: 'worker/301-g', pushed: 'pushed worker/301-g' },
    { id: '302', kind: 'code', title: 'Voice fix already shipped', status: 'done', endedAt: now - 3 * h, branch: 'worker/302-v', pushed: 'pushed worker/302-v' },
    { id: '303', kind: 'code', title: 'Board buttons', status: 'needs_you', partial: true, endedAt: now - h, branch: 'worker/303-b', pushed: 'pushed worker/303-b' },
    { id: '304', kind: 'browse', title: 'Groq sign up', status: 'failed', endedAt: now - 4 * h },
    { id: '305', kind: 'code', title: 'Yesterday job', status: 'done', endedAt: now - 30 * h, branch: 'worker/305-y', pushed: 'pushed worker/305-y' },
    { id: '306', kind: 'code', title: 'Talon chart', status: 'running', slot: 2, percent: 40 },
    { id: '307', kind: 'code', title: 'Etsy sync', status: 'queued' },
    { id: '308', kind: 'code', title: 'A.R.A. research', status: 'done', owner: 'ara', endedAt: now - h, branch: 'worker/308', pushed: 'no commits' },
  ];
  const jobs = [
    { id: '5', persona: 'rogue', title: 'Clip scan: Kai', status: 'done', endedAt: now - h },
    { id: '6', persona: 'sage', title: 'Deep research: forex', status: 'running', percent: 60 },
  ];
  const merged = async (w) => ({ 'worker/301-g': false, 'worker/302-v': true, 'worker/303-b': false, 'worker/305-y': false }[w.branch] ?? null);
  const sent = [];
  const store = {};
  N._setDeps({ workers, jobs, prs: [{ number: 41, title: 'Build: Etsy listing editor', branch: 'claude/issue-41' }, { number: 42, title: 'dup of 301', branch: 'worker/301-g' }], merged, tell: async (t) => sent.push(t), now, getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); } });
  const r = await N.tick();
  assert.ok(r.sent);
  const t = sent[0];
  assert.match(t, /^🌙 Tonight's report, Friday, Dec 11/);
  assert.match(t, /✅ Finished today \(4\):/);
  for (const x of ['Group chat double posts', 'Voice fix already shipped', 'A.R.A. research (A.R.A.)', 'R.O.G.U.E.: Clip scan: Kai']) assert.ok(t.includes(x) || (x.startsWith('R.O.G.U.E.') && /ROGUE: Clip scan|R\.O\.G\.U\.E\.: Clip scan/.test(t)), x + '\n' + t);
  assert.ok(!/Finished today[\s\S]*Yesterday job[\s\S]*Waiting to ship/.test(t), 'yesterday is not today');
  assert.match(t, /❌ Didn't finish today \(2\):\n1\. Board buttons \(NOT ready, not finished\)\n2\. Groq sign up \(didn't finish\)/);
  const ship = t.split('📦')[1].split('🔧')[0];
  assert.match(ship, /Finished, waiting to ship \(3\)/);
  assert.ok(!/number \d|Pull request \d|#\d|push \d/i.test(t), 'no job or pull request numbers anywhere');
  for (const x of ['3. Group chat double posts', '4. Yesterday job', '5. Build: Etsy listing editor (open pull request)']) assert.ok(ship.includes(x), x + '\n' + ship);
  assert.ok(!/Board buttons/.test(ship), 'an unfinished job is never offered to ship');
  assert.ok(!/Voice fix already shipped|dup of 301|A\.R\.A\. research/.test(ship), 'shipped, duplicate PR and nothing-pushed are not waiting');
  assert.match(t, /🔧 Running now \(2\):\n6\. Talon chart — 40%\n(?:S\.A\.G\.E\.|SAGE): Deep research: forex — 60%/);
  assert.match(t, /⏳ Waiting in line \(1\):\n7\. Etsy sync/);
  assert.match(t, /Which do you want to keep, and which should I push off to tomorrow\?/);
  const saved = JSON.parse(store.jarvis_nightly_last);
  assert.deepStrictEqual(saved.items.map((i) => [i.n, i.kind, i.id || i.branch]), [[1, 'retry', '303'], [2, 'retry', '304'], [3, 'ship', '301'], [4, 'ship', '305'], [5, 'ship', 'claude/issue-41'], [6, 'running', '306'], [7, 'queued', '307']]);

  // an unfinished job whose conflict fix failed is still listed, and its branch is never offered; nor is a finished one under newer unfinished work
  {
    const code = (id, o) => ({ id, kind: 'code', status: 'done', endedAt: now - h, createdAt: Number(id), pushed: `pushed ${o.branch}`, ...o }), got = [];
    const list = [code('401', { title: 'Half a door', branch: 'worker/401', status: 'needs_you', partial: true }), code('402', { title: 'Fix conflict', branch: 'worker/401', purpose: 'rebase', status: 'failed' }),
      code('403', { title: 'First part', branch: 'worker/403' }), code('404', { title: 'Second part', branch: 'worker/403', status: 'needs_you', partial: true })];
    list.push(code('405', { title: 'Done door', branch: 'worker/405' }), code('406', { title: 'Fix conflict 2', branch: 'worker/405', purpose: 'rebase', status: 'needs_you', partial: true }));
    N._setDeps({ workers: list, jobs: [], prs: [{ number: 1, title: 'PR door', branch: 'worker/401' }, { number: 2, title: 'PR part', branch: 'worker/403' }], merged: async () => false, tell: async (x) => got.push(x), now, getSetting: async (k, f) => f, setSetting: async () => {} });
    await N.tick();
    assert.match(got[0], /Half a door \(NOT ready, not finished\)/); assert.match(got[0], /Second part \(NOT ready, not finished\)/);
    assert.match(got[0], /waiting to ship \(1\):\n\d+\. Done door/, 'a conflict fix that is only partly done never hides finished work'); assert.ok(!/PR door|PR part|First part/.test(got[0].split('📦')[1]), got[0]);
  }

  // ── his answer, acted on in code ──
  const J = require('../intentJudge');
  const acts = [];
  const Wfake = {
    ship: async (ref, owner) => { acts.push(['ship', ref, owner]); return 'merged into main'; },
    list: async () => ({ 304: { id: '304', kind: 'browse', title: 'Groq sign up', task: 'sign up', branch: '' } }),
    start: async (o) => { acts.push(['start', o.title, o.kind]); return { slot: 3 }; },
    holdJob: async (id, at) => { acts.push(['hold', id, at ? 'morning' : 'now']); return true; },
  };
  const base = { workers, jobs, prs: [], merged, tell: async () => {}, now: now + 600e3, getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); }, W: Wfake };
  N._setDeps(base);
  J._setAsk(async (sys, user) => (/what time is it/.test(user) ? '{"answering": false}' : '{"answering": true, "keep": [2, 3, 7], "later": [5, 6]}'));
  assert.strictEqual(await N.answer('what time is it?'), '', 'not an answer: nothing done');
  assert.strictEqual(acts.length, 0);
  assert.strictEqual(await N.answer('[SENT ON YOUR OWN, 9 PM] keep all'), '', 'a bot-sent turn is never his answer');
  const block = await N.answer('keep 2, 3 and the Etsy one, push off the PR and the chart');
  assert.deepStrictEqual(acts, [['start', 'Groq sign up', 'browse'], ['ship', '301', 'jarvis'], ['hold', '307', 'now']]);
  assert.match(block, /kept "Groq sign up": running it again now \(slot 3\)/);
  assert.match(block, /kept "Group chat double posts": merged into main/);
  assert.match(block, /pushed off "Build: Etsy listing editor": left for tomorrow's report/);
  assert.match(block, /pushed off "Talon chart": it's already running, so it finishes/);
  assert.match(block, /Not decided yet: "Board buttons", "Yesterday job"/);
  assert.ok(!/\b30[1-7]\b/.test(block.replace(/"[^"]*"/g, '')), 'no job numbers for him');
  assert.strictEqual(await N.answer('keep everything'), '', 'answered once: a second message is a normal turn');
  // a pushed-off job in line waits until 8 AM
  store.jarvis_nightly_last = JSON.stringify({ ...saved, answered: false });
  acts.length = 0;
  J._setAsk(async () => '{"answering": true, "keep": [], "later": [7]}');
  await N.answer('push the etsy one to tomorrow');
  assert.deepStrictEqual(acts, [['hold', '307', 'morning']]);
  // too late (past 3 AM): not treated as an answer
  store.jarvis_nightly_last = JSON.stringify({ ...saved, answered: false });
  N._setDeps({ ...base, now: now + 7 * 3600e3 });
  assert.strictEqual(await N.answer('keep all'), '');
  // a failing step is reported, never hidden
  store.jarvis_nightly_last = JSON.stringify({ ...saved, answered: false });
  N._setDeps({ ...base, W: { ...Wfake, ship: async () => { throw new Error('merge conflict'); } } });
  J._setAsk(async () => '{"answering": true, "keep": [3], "later": []}');
  const errLog = console.error; console.error = () => {};
  assert.match(await N.answer('ship it'), /kept "Group chat double posts": FAILED — merge conflict/);
  console.error = errLog;
  J._setAsk(null);
  assert.strictEqual(new Date(N.nextMorning(Date.parse('2026-12-11T21:30:00-05:00'))).toISOString(), '2026-12-12T13:00:00.000Z', '8 AM ET next day');
  // J.A.R.V.I.S.'s turn runs it on his own top-level message
  assert.ok(/require\('\.\/jarvisNightly'\)\.answer\(userText\)/.test(require('fs').readFileSync(require.resolve('../personaRuntime'), 'utf8')));
  // the queue respects a morning hold
  assert.ok(/!w\.holdUntil \|\| w\.holdUntil <= Date\.now\(\)/.test(require('fs').readFileSync(require.resolve('../workers'), 'utf8')));
  // unknown merge state is said as unknown, never as waiting or shipped
  N._setDeps({ workers: [workers[0]], jobs: [], prs: [], merged: async () => null, tell: async (x) => sent.push(x), now, getSetting: async () => '', setSetting: async () => {} });
  await N.tick();
  assert.match(sent[1], /Couldn't check GitHub for: Group chat double posts/);
  assert.match(sent[1], /📦 Waiting to ship: nothing\./);
  // a quiet day still gets a report
  N._setDeps({ workers: [], jobs: [], prs: [], tell: async (x) => sent.push(x), now, getSetting: async () => '', setSetting: async () => {} });
  await N.tick();
  assert.match(sent[2], /Finished today: nothing\.[\s\S]*Waiting to ship: nothing\.[\s\S]*Running now: nothing\.[\s\S]*A quiet day/);
  // wiring: schedule with a switch key at 9 PM ET, the sentinel watches its failures
  const fs = require('fs');
  const idx = fs.readFileSync(require.resolve('../index'), 'utf8');
  assert.ok(/timed\('jarvis_nightly', 'times_jarvis_nightly'[\s\S]{0,200}jarvis nightly failed/.test(idx) && require('../knobs').KNOBS.times_jarvis_nightly.def === '21:00');
  assert.ok(/startJarvisNightlyCron\(\);/.test(idx));
  assert.ok(require('../switches').SWITCHES.jarvis_nightly);
  assert.deepStrictEqual(require('../switches').match('jarvis nightly'), ['jarvis_nightly']);
  assert.ok(/'jarvis nightly'/.test(fs.readFileSync(require.resolve('../sentinel'), 'utf8')));
  console.log('test-jarvis-nightly: ok');
})().catch((e) => { console.error(e); process.exit(1); });
