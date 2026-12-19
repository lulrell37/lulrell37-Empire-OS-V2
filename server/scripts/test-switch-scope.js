// node server/scripts/test-switch-scope.js — "everything ON / IN <one place>" is that place only
// (server/switches.js scopeOf / scopeKeys / stopBoard; owner, 2026-12-18). 7:26 PM ET he said
// "A.R.A., stop everything running on your progress board.", she sent [SWITCH_OFF: all], and every
// switch went off, T.A.L.O.N.'s trading included. A bare "stop everything" still stops every switch
// but the sentinel, reminders and auto fixes going live.
const Module = require('module');
const assert = require('assert');
const settings = {};
const stopped = [];
const fakeWorkers = {
  list: async () => ({}),
  kick: async () => {},
  boardButtons: () => [{ text: '✖ Stop 1: Fix login', data: 'bx:w:41' }, { text: '✖ Stop waiting: Audit', data: 'bx:w:42' }],
  stopById: async (id) => { stopped.push(id); return { ok: true, w: { title: id === '41' ? 'Fix login' : 'Audit' } }; },
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './workers') return fakeWorkers;
  return load.call(this, req, parent, ...rest);
};
const sw = require('../switches');
const ts = require('../talonSwitch');
const J = require('../jobProgress');
const PB = require('../personaBoards');
const fake = { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
sw._setDeps(fake);
ts._setDeps({ ...fake, cancelQuickLimits: async () => 0, trades: async () => [], tell: async () => {} });
PB._setDeps({ ready: (b) => ['ara', 'selene', 'jarvis'].includes(b), gapMs: 5, refreshMs: 60e3, openAfterMs: 1e9, turnAfterMs: 1e9, send: async () => 1, edit: async () => {}, pin: async () => {}, unpin: async () => {}, log: async () => {}, switchOn: async () => true });
require('./fake-intent').install({
  'all or one': { 'stop everything': 'YES', 'turn it all off': 'YES', 'turn off everything except trading': 'YES', 'turn everything off': 'YES' },
  'talon switch': () => '{"intent":"other","sure":true}',
});

const EXEMPT = ['sentinel', 'reminders', 'auto_fix_live'];
const reset = () => { for (const k of Object.keys(settings)) delete settings[k]; J._reset(); stopped.length = 0; };
const offKeys = async () => { const o = []; for (const k of Object.keys(sw.SWITCHES)) if (k !== 'auto_fix_live' && !(await sw.isOn(k))) o.push(k); return o; }; // auto_fix_live is off until he opts in
const HIS = 'A.R.A., stop everything running on your progress board.'; // his words, 2026-12-18 7:26 PM ET

(async () => {
  // ── scopeOf: which words limit the all-word ───────────────────────────────
  assert.deepStrictEqual(sw.scopeOf(HIS), { except: false, target: 'your progress board', board: true });
  for (const t of ['stop everything', 'turn it all off', 'Stop everything.', 'turn everything off', 'turn everything back on', 'turn everything on', 'stop all of it', 'all of them',
    'turn everything off in 10 minutes', 'stop everything for the night', 'stop everything right now', 'everything for me', 'Everything stopped.']) {
    assert.strictEqual(sw.scopeOf(t), null, `"${t}" is a true everything`);
  }
  assert.strictEqual(sw.scopeOf('turn off everything in the group chat').target, 'the group chat');
  assert.deepStrictEqual(sw.scopeKeys('the group chat').keys, [], 'no group-chat switch: nothing is picked from a half match');
  assert.deepStrictEqual(sw.scopeKeys(sw.scopeOf('stop everything on the breaking news desk').target).keys, ['breaking_watch']);
  assert.deepStrictEqual(sw.scopeKeys(sw.scopeOf('turn all the stock picks off').target).keys, ['stock_desk']);
  assert.deepStrictEqual(sw.scopeKeys(sw.scopeOf("stop all of S.C.O.U.T.'s outreach").target).keys, ['scout_outreach']);
  assert.deepStrictEqual(sw.scopeKeys(sw.scopeOf('stop everything T.A.L.O.N. is doing').target).keys, ['trading']);
  assert.ok(!sw.scopeKeys(sw.scopeOf('turn off everything in the news').target).keys.includes('trading'), '"the news" is the news desks, not his news trades');
  assert.deepStrictEqual(sw.scopeOf('turn off everything except trading'), { except: true, target: 'trading' });
  assert.strictEqual(sw.scopeOf("stop everything you're doing").board, true);
  // match(): a bare all-word is still every switch but the three; a scoped one is not.
  assert.ok(sw.match('everything').length > 40 && !EXEMPT.some((k) => sw.match('all').includes(k)));
  assert.deepStrictEqual(sw.match('stock picks'), ['stock_desk']);
  assert.deepStrictEqual(sw.match('everything on the morning brief'), ['morning_brief']);
  assert.deepStrictEqual(sw.match('everything except trading'), [], 'never everything from an except-phrase');

  // ── 1. His exact 7:26 PM message: the jobs on HER board stop, NO switch changes ──
  reset();
  const a1 = J.start('ara', 'Sign up for an X account', ['Open x.com', 'Enter the email']);
  const rider = J.start('scout', 'Find leads', ['Search']); // S.C.O.U.T. has no bot: rides on A.R.A.'s board
  const sel = J.start('selene', 'Mark 11:24 artwork', ['Draw']); // S.E.L.E.N.E.'s own board
  const tal = J.start('jarvis', 'Engine turn', ['Think']); // J.A.R.V.I.S.'s board
  let r = await sw.tag('SWITCH_OFF', 'all', { asked: HIS, persona: 'ara' });
  assert.match(r, /scoped to your progress board/);
  assert.match(r, /Stopped 2/);
  assert.match(r, /NO switch was changed/);
  assert.deepStrictEqual(await offKeys(), [], 'not one switch went off (trading, desks, briefs, the boards themselves)');
  assert.strictEqual(await ts.isHalted(), false, 'T.A.L.O.N. still trading');
  assert.strictEqual(J.get(a1).status, 'cancelled');
  assert.strictEqual(J.get(rider).status, 'cancelled');
  assert.strictEqual(J.get(sel).status, 'running', 'another persona\'s board is untouched');
  assert.strictEqual(J.get(tal).status, 'running', 'J.A.R.V.I.S.\'s board is untouched');
  // The same with the scope in the arg, and with the boards' own switch as the arg.
  reset(); J.start('ara', 'Browse', ['x']);
  r = await sw.tag('SWITCH_OFF', 'everything running on your progress board', { asked: HIS, persona: 'ara' });
  assert.match(r, /Stopped 1/); assert.deepStrictEqual(await offKeys(), []);
  reset(); J.start('ara', 'Browse', ['x']);
  r = await sw.tag('SWITCH_OFF', 'progress boards', { asked: HIS, persona: 'ara' });
  assert.match(r, /Stopped 1/); assert.strictEqual(await sw.isOn('persona_boards'), true, 'the board is not hidden');
  // Nothing running: says so, still no switch.
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'turn off everything on the progress board', persona: 'ara' });
  assert.match(r, /Nothing was running on it/); assert.deepStrictEqual(await offKeys(), []);
  // "everything you're doing" = her own board.
  reset(); const own = J.start('ara', 'Sign in', ['x']);
  r = await sw.tag('SWITCH_OFF', 'all', { asked: "Stop everything you're doing.", persona: 'ara' });
  assert.strictEqual(J.get(own).status, 'cancelled'); assert.deepStrictEqual(await offKeys(), []);
  // J.A.R.V.I.S.'s board is the worker board: its own Stop-button paths.
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'Jarvis, stop everything running on your progress board', persona: 'jarvis' });
  assert.deepStrictEqual(stopped, ['41', '42']); assert.match(r, /Stopped 2/); assert.deepStrictEqual(await offKeys(), []);
  // A board named in the persona's arg but not in his words never stops jobs.
  reset(); const keep = J.start('ara', 'Keep me', ['x']);
  r = await sw.tag('SWITCH_OFF', 'everything on your progress board', { asked: 'stop the stock picks', persona: 'ara' });
  assert.match(r, /doesn't mention a board/); assert.strictEqual(J.get(keep).status, 'running');
  // A board has nothing to turn on.
  r = await sw.tag('SWITCH_ON', 'all', { asked: 'turn everything on your progress board back on', persona: 'ara' });
  assert.match(r, /no switch to turn on/); assert.deepStrictEqual(await offKeys(), []);
  // A quoted line (a reply-to) is not his words: the quote's board scope doesn't decide.
  reset();
  const quoted = await sw.tag('SWITCH_OFF', 'all', { asked: '> stop everything running on your progress board\nstop everything', persona: 'ara' });
  assert.doesNotMatch(quoted, /progress board/);

  // ── 2. A true unscoped "stop everything": every switch but the three, as before ──
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'stop everything', persona: 'ara' });
  assert.match(r, /✓ OFF/);
  const off = await offKeys();
  assert.deepStrictEqual(off.sort(), Object.keys(sw.SWITCHES).filter((k) => !EXEMPT.includes(k)).sort());
  assert.strictEqual(await ts.isHalted(), true);
  reset();
  await sw.tag('SWITCH_OFF', 'everything', { asked: 'turn it all off', persona: 'jarvis' });
  assert.strictEqual((await offKeys()).length, Object.keys(sw.SWITCHES).length - EXEMPT.length);
  // A bare "stop" is still refused as before.
  reset();
  assert.match(await sw.tag('SWITCH_OFF', 'all', { asked: 'stop', persona: 'ara' }), /refused/);
  assert.deepStrictEqual(await offKeys(), []);

  // ── 3. "everything in the group chat": no such switch → ask, nothing changes ──
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'turn off everything in the group chat', persona: 'ara' });
  assert.match(r, /could be|no switch is called that/); assert.match(r, /NOT everything/);
  assert.deepStrictEqual(await offKeys(), []);

  // ── 4. A named desk / switch: only that one ──
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'stop everything on the breaking news desk', persona: 'ara' });
  assert.match(r, /only/); assert.deepStrictEqual(await offKeys(), ['breaking_watch']);
  reset();
  await sw.tag('SWITCH_OFF', 'everything on the morning brief', { asked: 'turn everything off on the morning brief', persona: 'ara' });
  assert.deepStrictEqual(await offKeys(), ['morning_brief']);
  reset();
  await sw.tag('SWITCH_OFF', 'all', { asked: 'stop everything T.A.L.O.N. is doing', persona: 'ara' });
  const tOff = await offKeys();
  assert.ok(tOff.includes('trading') && !tOff.includes('news_wire') && !tOff.includes('morning_brief'), 'only his trading');
  // Turning a scoped trading switch ON still needs his clear trading-on words.
  r = await sw.tag('SWITCH_ON', 'all', { asked: 'turn everything T.A.L.O.N. is doing back on', persona: 'ara' });
  assert.match(r, /refused/); assert.strictEqual(await ts.isHalted(), true);

  // ── 5. "everything except trading" ──
  reset();
  r = await sw.tag('SWITCH_OFF', 'all', { asked: 'turn off everything except trading', persona: 'ara' });
  const exOff = await offKeys();
  assert.ok(!exOff.includes('trading') && !exOff.includes('gold') && !exOff.includes('sentinel'), 'trading and every market spared');
  assert.ok(exOff.includes('news_wire') && exOff.includes('morning_brief'));
  assert.strictEqual(await ts.isHalted(), false);

  // ── 6. False positives: these keep their old meaning ──
  assert.strictEqual(sw.scopeOf('turn everything off but do it quietly'), null, 'a plain "but" is not an exception');
  assert.deepStrictEqual(sw.scopeKeys(sw.scopeOf('turn everything off but leave the sentinel').target).keys, ['sentinel']);
  assert.strictEqual(sw.scopeOf('stop everything on the progress board and the news').target, 'the progress board', 'a clause after "and" is not part of the place');
  reset(); const still = J.start('ara', 'Still running', ['x']);
  r = await sw.tag('SWITCH_OFF', 'progress boards', { asked: 'turn off the progress boards', persona: 'ara' });
  assert.match(r, /✓ OFF — the live progress boards/); assert.deepStrictEqual(await offKeys(), ['persona_boards'], 'naming the boards themselves still hides them');
  assert.strictEqual(J.get(still).status, 'running', 'and stops no job');
  reset();
  await sw.tag('SWITCH_OFF', 'stock picks', { asked: 'stop the stock picks', persona: 'ara' });
  assert.deepStrictEqual(await offKeys(), ['stock_desk']);

  // A place shared by several switches never sweeps in the sentinel or reminders.
  const alerts = sw.scopeKeys(sw.scopeOf('turn off all your alerts').target).keys;
  assert.ok(!alerts.includes('sentinel') && !alerts.includes('reminders'), JSON.stringify(alerts));

  // ── 7. The "no switch called" receipt lists the switches (it printed "[object Promise]") ──
  r = await sw.tag('SWITCH_OFF', 'login', { asked: 'stop the login', persona: 'ara' });
  assert.doesNotMatch(r, /object Promise/); assert.match(r, /no switch called "login"[\s\S]*Every one he can switch/);

  console.log('switch scope: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
