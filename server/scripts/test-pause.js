// "i just want her to pause when i say pause" (owner, 2026-12-30): 3:40 PM "pause all work", and the team's project was running again at 3:44. One pause
// covers his list, the jobs and the team's projects until he says keep going. No network, no database, no AI. node server/scripts/test-pause.js
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const set = {}, store = { getSetting: async (k, f) => (k in set ? set[k] : f), setSetting: async (k, v) => { set[k] = String(v); } };
const Module = require('module'), load = Module._load;
Module._load = function (req, ...rest) { return req === './syncStore' ? { ...load.call(this, req, ...rest), ...store } : load.call(this, req, ...rest); };
const S = require('../stopWork'), L = require('../theLead'), P = require('../execProjects'), J = require('../intentJudge'), SW = require('../switches'), W = require('../workers');
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  SW._setDeps(store); let only = 'unset', projects = 0, steps = 0, savedBefore = null;
  L._set({ store, W: { list: async () => ({}), workOnly: async (n) => { only = n; return { saving: [], left: [] }; }, samePlan: () => false, setPrio: async () => {} }, own: (t) => t, question: () => false, atOnce: () => 8, now: () => Date.now(), ask: async () => {}, projects: () => { projects++; } });
  let list = [{ id: 'j1', board: 'ara', title: 'PROJECT Per-pair strategies', step: 'x', mins: 2 }], picks = '{"stop":[],"pause":true}', down = false, seen = ''; const stopped = [];
  J._setAsk(async (s, u, { spot }) => { if (down) throw new Error('model unavailable (test)'); if (spot === 'pause everything') { seen = u; return /"pause":true/.test(picks) ? 'YES' : 'NO'; } return spot === 'stop jobs' ? picks : 'NO'; });
  S._setDeps({ items: async () => list, stop: async (i) => { savedBefore = JSON.parse(set.jarvis_lead).only; stopped.push(i.id); return true; }, lead: L });
  ok(!(await L.stopped()), 'not paused to begin with');
  let r = await S.tag('STOP_JOBS', 'pause everything', { asked: 'pause all work', persona: 'ara' });
  ok(/✓ PAUSED/.test(r) && /keep going/.test(r) && /team's projects/.test(r), 'she is told the truth: paused, projects too');
  ok(stopped.join() === 'j1' && Array.isArray(savedBefore), 'what is running stops, and the pause was saved first');
  ok(await L.stopped() && Array.isArray(only) && !only.length && !('switch_auto_builds' in set), 'jobs wait too, and his build hold is not touched');
  // the team's projects, through the real gate
  set.exec_projects = JSON.stringify({ seq: 1, list: [{ id: 1, name: 'x', goal: 'g', why: 'w', status: 'active', notes: [], steps: [{ who: 'sage', what: 'y', status: 'todo', tries: 0 }] }], day: {} });
  r = await P.tick(); ok(r.skipped && r.off && JSON.parse(set.exec_projects).list[0].steps[0].status === 'todo', 'the ten-minute check starts nothing while paused');
  let on = true, thought = 0; P._setDeps && P._setDeps({ on: async () => on, relay: async () => { on = false; throw new Error('cancelled'); }, think: async () => { thought++; return '{}'; }, send: async () => {} });
  for (const [how, relay] of [['words', async () => { on = false; return '(Mr. Burrus stopped this: S.A.G.E. did not finish it and changed nothing more. It is NOT done.)'; }], ['an error', async () => { on = false; throw new Error('cancelled'); }]]) {
    on = true; thought = 0; P._setDeps({ on: async () => on, relay, think: async () => { thought++; return '{}'; }, send: async () => {} }); const res = await P.runStep(1);
    const st = JSON.parse(set.exec_projects).list[0].steps[0]; ok(res === false && !thought && st.status === 'doing' && st.tries === 0, `a step he paused halfway waits, it is not failed (it ended with ${how}) ${JSON.stringify({ res, thought, st })}`);
  }
  P._setDeps(null);
  list = [{ id: 'j9', board: 'atlas', title: 'Late one', step: 'x', mins: 1 }]; stopped.length = 0;
  await S.tag('STOP_JOBS', 'everything', { asked: 'why are things running i said nothing runs', persona: 'ara' }); ok(/ALREADY PAUSED: yes/.test(seen) && stopped.join() === 'j9', 'he asks why something still runs: it stops');
  r = await L.tag('WORK_GO', '', { asked: 'keep going', persona: 'ara' }); ok(/back on everything/.test(r) && !(await L.stopped()) && projects === 1 && !('switch_auto_builds' in set), 'keep going: the work is back, and his build hold is not touched');
  await SW.set(['auto_builds'], false); await S.tag('STOP_JOBS', 'pause', { asked: 'pause', persona: 'ara' }); await L.tag('WORK_GO', '', { asked: 'keep going', persona: 'ara' }); ok(set.switch_auto_builds === 'off', 'a build hold he set stays on through a pause and a keep going');
  down = true; J._clear && J._clear(); for (const t of ['Pause', 'pause everything', 'A.R.A., pause all work.', 'please pause it all']) { r = await S.tag('STOP_JOBS', 'pause', { asked: t, persona: 'ara' }); if (t !== 'please pause it all') ok(/✓ PAUSED/.test(r), `the check is down: "${t}" still pauses`); await L.tag('WORK_GO', '', { asked: 'keep going' }); }
  for (const t of ['pause the clip scan', 'should I pause everything while I travel, or keep some of it going?']) { r = await S.tag('STOP_JOBS', 'x', { asked: t, persona: 'ara' }); ok(!/PAUSED/.test(r) && !(await L.stopped()), `the check is down: "${t}" is not a pause`); } down = false; J._clear && J._clear();
  picks = '{"stop":["j9"],"pause":false}'; r = await S.tag('STOP_JOBS', 'pause', { asked: 'pause', persona: 'ara' }); ok(/✓ PAUSED/.test(r), 'a bare "pause" pauses everything even when the check picks one job'); await L.tag('WORK_GO', '', { asked: 'keep going' }); J._clear && J._clear();
  picks = '{"stop":["j9"],"pause":false}'; r = await S.tag('STOP_JOBS', 'late one', { asked: 'stop the late one', persona: 'ara' }); ok(/stopped 1/.test(r) && !(await L.stopped()), 'stopping one job pauses nothing');
  r = await S.tag('STOP_JOBS', 'all', { asked: '[SENT ON YOUR OWN — x] pause', persona: 'ara' }); ok(/refused/.test(r) && !(await L.stopped()), 'only he can pause');
  L._set({ store: { ...store, setSetting: async () => { throw new Error('no database'); } }, now: () => Date.now(), W: { workOnly: async () => ({}) }, sw: { isOn: async () => false, set: async () => {} } }); picks = '{"stop":[],"pause":true}'; J._clear && J._clear();
  r = await S.tag('STOP_JOBS', 'pause', { asked: 'pause everything now', persona: 'ara' }); ok(/did NOT save/.test(r) && !/✓/.test(r), 'a pause that did not save is never called paused');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
