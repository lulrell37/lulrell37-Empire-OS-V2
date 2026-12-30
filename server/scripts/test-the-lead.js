// node server/scripts/test-the-lead.js — J.A.R.V.I.S. as the lead (server/theLead.js) on the real job machinery (server/workers.js) with a
// stand-in GitHub: one list, his order, hold and pick back up, working down it, his jobs before his own, the half-hour look, a restart.
process.env.WORKER_POLL_MS = '5';
process.env.WORKER_HOLD_WAIT_MS = '60';
process.env.WORKER_HOLD_GRACE_MS = '60';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers'), L = require('../theLead');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (await f()) return; await sleep(5); } throw new Error(`never happened: ${what}`); };
const told = [], said = [], cancelled = [];
let gh, now = 0;
function fakeGitHub() {
  const g = { issues: {}, sent: [], runs: [], n: 100, ahead: {} };
  g.call = async (p, o = {}) => {
    if (/\/issues$/.test(p)) { const number = ++g.n; g.issues[number] = []; return { number, html_url: `https://github.com/x/y/issues/${number}` }; }
    let m = /\/issues\/(\d+)\/comments/.exec(p);
    if (m) { if (o.method === 'POST') g.issues[m[1]].push({ body: o.body.body }); return g.issues[m[1]]; }
    if (/\/dispatches$/.test(p)) { const c = o.body.client_payload; g.sent.push(c); g.runs.push({ id: 900 + g.runs.length, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'r' }); return {}; }
    if (/\/actions\/runs\?/.test(p)) return { workflow_runs: [...g.runs].reverse() };
    m = /\/actions\/runs\/(\d+)\/cancel$/.exec(p); if (m) { cancelled.push(m[1]); return {}; }
    m = /\/actions\/runs\/(\d+)$/.exec(p); if (m) return g.runs.find((r) => r.id === Number(m[1]));
    m = /\/compare\/main\.\.\.(.+)$/.exec(p); if (m) return { ahead_by: g.ahead[decodeURIComponent(m[1])] ?? 1, files: [] };
    throw new Error(`unexpected ${p}`);
  };
  g.report = (id, status, text, pushed = 'pushed `b` (1 commit(s) ahead of main)') => { const c = g.sent.filter((x) => x.worker === String(id)).pop(); g.issues[c.issue].push({ body: `<!-- worker-result status=${status} leg=${c.leg} -->\n**Worker #${id} — ${status}** (run ${c.leg}) · branch: ${pushed} · [run](x)\n\n${text}` }); };
  return g;
}
const HIS = 'Put these on the list';
let max = () => 2;
const boot = () => {
  W._setDeps({ gh: gh.call, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse: null, tell: async (t) => { told.push(t); }, voice: null, saveNote: async () => ({ link: 'https://drive.google.com/x' }), onDone: () => null, siteLinks: async () => [], keep: async () => {}, say: async (id, t) => { said.push([id, t]); }, lead: L, readyLinks: async () => [] });
  L._set({ store: { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } }, W,
    own: (t) => (/^\[/.test(t || '') ? '' : String(t || '')), atOnce: () => max(), now: () => Date.now() + now, ask: async (id, t) => { said.push([id, t]); }, words: async (a) => a });
};
const T = (n, a, asked = HIS) => L.tag(n, a, { asked });
const item = async (n) => (await L.read()).items.find((i) => i.n === n);
const job = async (n) => { const i = await item(n); return (await W.list())[i.jobs[i.jobs.length - 1]]; };
const fresh = async () => { await sleep(120); for (const k of Object.keys(settings)) delete settings[k]; told.length = said.length = cancelled.length = 0; now = 0; gh = fakeGitHub(); boot(); };

(async () => {
  assert.deepStrictEqual([L.numbers('#3, #7, #6, #9, then the rest'), L.numbers('1-4'), L.numbers('2 and 5'), L.numbers('the hoodie'), L.numbers('')], [[3, 7, 6, 9], [1, 2, 3, 4], [2, 5], null, null]);

  // All eight workers work his list at once (owner, 2026-12-30: no "two at a time"); the ninth goes when one ends.
  await fresh(); max = W.maxAtOnce;
  for (let i = 1; i <= 9; i++) await T('WORK_ADD', `App | code | Thing number ${i} here | do it: ${i}`);
  await T('WORK_GO', 'all'); await sleep(300);
  const all = await W.list(), n = (st) => Object.values(all).filter((w) => w.status === st).length;
  assert.strictEqual(W.maxAtOnce(), 8); assert.strictEqual(n('running'), 8, `running ${n('running')}, waiting ${n('queued')}`);
  assert.strictEqual((await L.read()).items.filter((i) => i.status === 'working').length, 8); assert.notStrictEqual((await item(9)).status, 'working');
  max = () => 2;

  // 8: one list. What he gives starts by itself, no "go" and no switch (2026-12-30); only his own message changes it; never twice.
  await fresh();
  assert.match(await T('WORK_ADD', 'Website | code | Fix the map | the 3D map | keeps its pipes', '[SENT ON YOUR OWN — x]'), /NOTHING changed/);
  assert.match(await T('WORK_LATER', 'Website | code | Fix the map | the 3D map | keeps its pipes'), /saved for later as #1.*NOT started/);
  assert.strictEqual((await item(1)).task, 'the 3D map | keeps its pipes');
  assert.match(await T('WORK_LATER', 'Website | code | Fix the map | x'), /already on the list as #1/);
  await T('WORK_LATER', 'App | code | Header too tall | do it'); await L.tick(); assert.strictEqual(gh.sent.length, 0, 'later is later');
  for (const t of ['Game keyboard back button', 'Shirt mockup picker']) assert.match(await T('WORK_ADD', `App | code | ${t} | do it: ${t}`), /he is on it now/);
  await until(() => gh.sent.length === 2, 'both started on his word alone');
  assert.match(await T('WORK_ADD', 'Website | code | Fix the map | x'), /already on the list: he is on it now/); await T('WORK_HOLD', '1', 'hold 1'); await until(async () => (await item(1)).status === 'hold', 'held again');
  await fresh();
  for (const [t, k] of [['Fix the map', '3D map | keeps its pipes'], ['Header too tall', 'h'], ['Game keyboard back button', 'k'], ['Shirt mockup picker', 's']]) await T('WORK_LATER', `${t === 'Fix the map' ? 'Website' : 'App'} | code | ${t} | ${k}`);
  await L.read(); { const st = JSON.parse(settings.jarvis_lead); for (const i of st.items) Object.assign(i, { status: 'next', note: '' }); settings.jarvis_lead = JSON.stringify(st); }
  // 9: his order
  assert.match(await T('WORK_ORDER', '4, 99'), /nothing moved. #99 is not open/);
  await T('WORK_ORDER', '3, 4');
  assert.deepStrictEqual((await L.read()).items.slice().sort((a, b) => a.pos - b.pos).map((i) => i.n), [3, 4, 1, 2]);
  const g1 = await T('WORK_GO', '', 'keep going');
  assert.match(g1, /Started now: #3, #4/); await until(() => gh.sent.length === 2, 'two dispatched');
  assert.deepStrictEqual(gh.sent.map((s) => s.title), ['Game keyboard back button', 'Shirt mockup picker'], 'his order');
  // one finishes: it is BUILT, not live, he hears it, and the next one starts by itself
  gh.report((await job(3)).id, 'done', 'DONE\nFixed the back button.');
  await until(() => gh.sent.length === 3, 'the next one'); assert.strictEqual(gh.sent[2].title, 'Fix the map');
  await until(async () => (await item(3)).status === 'built', 'built'); assert.match(told.join('\n'), /I've finished — "Game keyboard back button"/);
  assert.match(await T('WORK_LIST', ''), /BUILT, NOT LIVE \(say push\):\n- #3/);
  gh.ahead[(await item(3)).branch] = 0; now = 61e3; // shipped some other way: read from GitHub
  const rn = Date.now; Date.now = () => rn() + 61e3; await L.tick(); Date.now = rn;
  assert.strictEqual((await item(3)).status, 'live');

  // 12: hold. Told to save, CONTINUE = saved with what's left; the next one takes its place; it comes back on the same branch and issue.
  const m = await job(1), hold = await T('WORK_HOLD', '1', 'drop 1 for now');
  assert.match(hold, /saving its work first.*NOT on hold yet/); assert.ok(said.some(([id, t]) => id === m.id && /PUT ON HOLD/.test(t)));
  gh.report(m.id, 'continue', 'CONTINUE\nMap loads. Left: the bridges.');
  await until(async () => (await item(1)).status === 'hold', 'on hold');
  assert.match((await item(1)).left, /Left: the bridges/); await until(() => told.some((t) => /⏸ On hold: "Fix the map".*saved.*the bridges/s.test(t)), 'told it is on hold');
  await until(() => gh.sent.some((s) => s.title === 'Header too tall'), 'the free place is used');
  assert.strictEqual(cancelled.length, 0);
  boot(); await W.recover(); await sleep(30); // a restart keeps it on hold
  assert.strictEqual((await job(1)).status, 'held'); assert.match(await T('WORK_LIST', 'web'), /ON HOLD:\n- #1 Fix the map — left to do:.*bridges/);
  assert.match(await T('WORK_RESUME', '1', 'pick 1 back up'), /✓ picked back up where it was left/);
  await until(() => gh.sent.filter((s) => s.worker === m.id).length === 2, 'dispatched again');
  const again = gh.sent.filter((s) => s.worker === m.id); assert.strictEqual(again[1].branch, again[0].branch); assert.strictEqual(again[1].issue, again[0].issue); assert.strictEqual(again[1].leg, 2);
  assert.ok(gh.issues[again[1].issue].some((c) => /being picked back up now/.test(c.body)));
  // it ignores the ask: cancelled, and what couldn't be confirmed is said
  await T('WORK_HOLD', '1', 'hold 1'); await until(async () => (await job(1)).status === 'held', 'held after no answer');
  assert.strictEqual(cancelled.length, 1); assert.match(told.join('\n'), /couldn't confirm its last changes were saved/);
  // finishing before the hold = finished, not held
  await T('WORK_RESUME', '1', 'go'); await until(async () => (await job(1)).status === 'running' && (await job(1)).leg === 3, 'running'); await T('WORK_HOLD', '1', 'hold 1');
  gh.report((await job(1)).id, 'done', 'DONE\nAll of it.'); await until(async () => (await item(1)).status === 'built', 'built, not held');
  await T('WORK_DROP', '2', 'drop it'); assert.strictEqual((await item(2)).status, 'working', 'a running one is not dropped');

  // "Work on Alpha and nothing else": Alpha runs, the others save and wait, J.A.R.V.I.S.'s own too; it lasts until "keep going".
  await fresh(); max = W.maxAtOnce;
  for (const t of ['Alpha page', 'Bravo form', 'Charlie video']) await T('WORK_ADD', `X | code | ${t} | ${t} work`);
  const own = await W.start({ kind: 'code', title: 'Nightly own', task: 'x', purpose: 'review' }); await until(() => gh.sent.length === 4, 'all four at once');
  const lead = async (n) => (await job(n)).status, sentFor = (w) => gh.sent.filter((s) => s.worker === w.id).length;
  assert.match(await T('WORK_ONLY', '1', 'work on alpha and nothing else'), /✓ only #1, nothing else until he says keep going.*he is on it now.*Saving their work first.*Bravo form.*Charlie video.*Nightly own/s);
  assert.ok(!said.some(([id]) => id === (gh.sent.find((s) => s.title === 'Alpha page')).worker), 'alpha is left alone');
  const [bravo, charlie] = [await job(2), await job(3)];
  for (const w of [bravo, charlie, own]) gh.report(w.id, 'continue', 'CONTINUE\nhalf');
  await until(async () => await lead(2) === 'queued' && await lead(3) === 'queued' && (await W.list())[own.id].status === 'queued', 'saved and waiting'); await L.tick(); await sleep(60);
  for (const w of [bravo, charlie, own]) assert.strictEqual(sentFor(w), 1, 'nothing else runs');
  assert.match(await T('WORK_LIST', ''), /Bravo form \(saved, waiting for you to say keep going\).*WORK ON #1 AND NOTHING ELSE/s);
  boot(); await W.recover(); await sleep(60); assert.strictEqual(sentFor(bravo), 1, 'a restart remembers it');
  // something new he gives meanwhile is his newest word: it runs too
  await T('WORK_ADD', 'X | code | Delta thing | delta work', 'also do delta'); await until(() => gh.sent.some((s) => s.title === 'Delta thing'), 'delta'); assert.strictEqual(sentFor(bravo), 1);
  gh.report((await job(4)).id, 'done', 'DONE\nok'); gh.report((await job(1)).id, 'done', 'DONE\nok');
  await until(() => told.some((t) => /through with what you had me on.*Say keep going/s.test(t)), 'he hears the rest is waiting'); await L.tick(); await sleep(60);
  assert.strictEqual(told.filter((t) => /through with what you had me on/.test(t)).length, 1); assert.strictEqual(sentFor(bravo), 1, 'still nothing else');
  assert.match(await T('WORK_GO', '', 'keep going'), /back on everything/); await until(() => [bravo, charlie, own].every((w) => sentFor(w) === 2), 'the rest picks up where it was');
  assert.strictEqual(gh.sent.filter((s) => s.worker === bravo.id)[1].branch, gh.sent.find((s) => s.worker === bravo.id).branch, 'same branch, nothing lost');
  // not on the list yet, by name; and "start nothing new" leaves what runs alone
  assert.match(await T('WORK_ONLY', 'X | code | Echo page | echo work', 'only the echo page'), /only #5/); await until(() => gh.sent.some((s) => s.title === 'Echo page'), 'echo');
  assert.match(await T('WORK_ONLY', 'the thing'), /nothing changed/); assert.match(await T('WORK_ONLY', '1', '[SENT ON YOUR OWN — x]'), /NOTHING changed/);
  await fresh(); await T('WORK_ADD', 'X | code | Foxtrot | f'); await until(() => gh.sent.length === 1, 'foxtrot'); await T('WORK_GO', 'off', 'start nothing new');
  await W.start({ kind: 'code', title: 'Nightly', task: 'review', purpose: 'review' }); await sleep(60); assert.strictEqual(gh.sent.length, 1); assert.strictEqual(said.length, 0); assert.strictEqual(await lead(1), 'running');
  assert.ok(!['jarvis_lead', 'jarvis_check'].some((k) => JSON.stringify(require('../switches').SWITCHES || {}).includes(k)), 'no on/off switch for it');

  // a job he orders the usual way is on the list too, linked to what was already there; J.A.R.V.I.S.'s own and A.R.A.'s are not
  await fresh(); max = () => 2; for (const t of ['Alpha page', 'Bravo form', 'Charlie video']) await T('WORK_LATER', `X | code | ${t} | ${t} work`);
  await W.start({ kind: 'code', title: 'Charlie video', task: 'Charlie video work' }); assert.strictEqual((await item(3)).status, 'working');
  await W.start({ kind: 'code', title: 'Delta shop fix', task: 'fix the delta shop server' }); assert.strictEqual((await item(4)).title, 'Delta shop fix');
  await W.start({ kind: 'code', title: 'Nightly', task: 'review', purpose: 'review' }); await W.start({ kind: 'code', title: 'Hers', task: 'fix hers server', owner: 'ara' });
  assert.strictEqual((await L.read()).items.length, 4);

  // his jobs first; every place taken = the newest of J.A.R.V.I.S.'s own is saved and makes room, then goes back in line
  await fresh(); for (let i = 0; i < 8; i++) await W.start({ kind: 'code', title: `Own ${i}`, task: 'x', purpose: 'review' });
  await until(() => gh.sent.length >= 8, 'eight of its own'); await W.start({ kind: 'code', title: 'Own late', task: 'x', purpose: 'review' });
  const his = await W.start({ kind: 'code', title: 'His fix', task: 'fix the server page' });
  assert.deepStrictEqual(W._queued().map((w) => w.title), ['His fix', 'Own late']);
  await until(() => said.some(([, t]) => /PUT ON HOLD/.test(t)), 'asked to make room'); const out = said.find(([, t]) => /PUT ON HOLD/.test(t))[0];
  gh.report(out, 'continue', 'CONTINUE\nhalf'); await until(() => gh.sent.some((s) => s.worker === his.id), 'his started');
  assert.strictEqual((await W.list())[out].status, 'queued', 'back in line, not lost'); assert.ok(!told.some((t) => /On hold/.test(t)), 'he is not bothered with it');

  // the half-hour look: quiet an hour = asked once; two hours = he hears once
  await fresh(); await W.start({ kind: 'code', title: 'Stuck thing', task: 'fix server stuck' }); await until(() => gh.sent.length === 1, 'sent');
  await L.tick(); assert.strictEqual(said.length, 0); now = 61 * 60e3; await L.tick(); await L.tick(); assert.strictEqual(said.length, 1); assert.match(said[0][1], /Checking in/);
  now = 125 * 60e3; await L.tick(); await L.tick(); assert.strictEqual(told.filter((t) => /has not moved in about 2 hours/.test(t)).length, 1);

  // a damaged list is never written over, and his prompt says so instead of guessing
  settings.jarvis_lead = '{"broken'; await assert.rejects(T('WORK_ADD', 'X | a | b')); assert.strictEqual(settings.jarvis_lead, '{"broken'); assert.match(await L.block(), /couldn't be read.*Do not guess/s);
  console.log('the lead: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
