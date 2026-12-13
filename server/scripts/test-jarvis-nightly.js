// node server/scripts/test-jarvis-nightly.js — J.A.R.V.I.S.'s 9 PM ET status report (owner, 2026-12-11, build list
// item 16): finished today, waiting to ship, running and in line; always sent, short; scheduled with a switch.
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
  N._setDeps({ workers, jobs, prs: [{ number: 41, title: 'Build: Etsy listing editor', branch: 'claude/issue-41' }, { number: 42, title: 'dup of 301', branch: 'worker/301-g' }], merged, tell: async (t) => sent.push(t), now });
  const r = await N.tick();
  assert.ok(r.sent);
  const t = sent[0];
  assert.match(t, /^🌙 Tonight's report, Friday, Dec 11/);
  assert.match(t, /✅ Finished today \(5\):/);
  for (const x of ['Group chat double posts', 'Voice fix already shipped', 'Board buttons (partly done)', 'A.R.A. research (A.R.A.)', 'R.O.G.U.E.: Clip scan: Kai']) assert.ok(t.includes(x) || (x.startsWith('R.O.G.U.E.') && /ROGUE: Clip scan|R\.O\.G\.U\.E\.: Clip scan/.test(t)), x + '\n' + t);
  assert.ok(!/Finished today[\s\S]*Yesterday job[\s\S]*Waiting to ship/.test(t), 'yesterday is not today');
  assert.match(t, /❌ Didn't finish today \(1\):\n• Groq sign up \(failed\)/);
  const ship = t.split('📦')[1].split('🔧')[0];
  assert.match(ship, /Waiting to ship \(4\)/);
  for (const x of ['Group chat double posts (number 301', 'Board buttons (number 303', 'Yesterday job (number 305', 'Pull request 41: Build: Etsy listing editor']) assert.ok(ship.includes(x), x + '\n' + ship);
  assert.ok(!/Voice fix already shipped|dup of 301|A\.R\.A\. research/.test(ship), 'shipped, duplicate PR and nothing-pushed are not waiting');
  assert.match(t, /🔧 Running now \(2\):\n• Talon chart — 40%\n• (?:S\.A\.G\.E\.|SAGE): Deep research: forex — 60%/);
  assert.match(t, /⏳ Waiting in line \(1\):\n• Etsy sync/);
  // unknown merge state is said as unknown, never as waiting or shipped
  N._setDeps({ workers: [workers[0]], jobs: [], prs: [], merged: async () => null, tell: async (x) => sent.push(x), now });
  await N.tick();
  assert.match(sent[1], /Couldn't check GitHub for: Group chat double posts/);
  assert.match(sent[1], /📦 Waiting to ship: nothing\./);
  // a quiet day still gets a report
  N._setDeps({ workers: [], jobs: [], prs: [], tell: async (x) => sent.push(x), now });
  await N.tick();
  assert.match(sent[2], /Finished today: nothing\.[\s\S]*Waiting to ship: nothing\.[\s\S]*Running now: nothing\.[\s\S]*A quiet day/);
  // wiring: schedule with a switch key at 9 PM ET, the sentinel watches its failures
  const fs = require('fs');
  const idx = fs.readFileSync(require.resolve('../index'), 'utf8');
  assert.ok(/schedule\('jarvis_nightly', '0 21 \* \* \*'[\s\S]{0,200}jarvis nightly failed[\s\S]{0,80}America\/New_York/.test(idx));
  assert.ok(/startJarvisNightlyCron\(\);/.test(idx));
  assert.ok(require('../switches').SWITCHES.jarvis_nightly);
  assert.deepStrictEqual(require('../switches').match('jarvis nightly'), ['jarvis_nightly']);
  assert.ok(/'jarvis nightly'/.test(fs.readFileSync(require.resolve('../sentinel'), 'utf8')));
  console.log('test-jarvis-nightly: ok');
})().catch((e) => { console.error(e); process.exit(1); });
