// "Stop X" stops X (server/stopWork.js, switches.scopeOf, a Stop button on every persona's board). No network, no database.
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const J = require('../intentJudge'), SW = require('../switches'), S = require('../stopWork'), PB = require('../personaBoards'), JP = require('../jobProgress'), TS = require('../talonSwitch');
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  const set = {}; SW._setDeps({ getSetting: async (k, d) => (k in set ? set[k] : d), setSetting: async (k, v) => { set[k] = v; } });
  let traded = 0; for (const k of ['off', 'on', 'marketOff', 'marketOn', 'startAll']) TS[k] = async () => { traded++; return ''; };
  let scope = 'WORK', picks = '{"stop":[]}', down = false, seen = '';
  J._setAsk(async (sys, user, { spot }) => { if (down) throw new Error('model unavailable (test)'); seen = user; return spot === 'switch scope' ? scope : spot === 'stop jobs' ? picks : 'NO'; });
  const board = 'A.R.A., stop everything running on your progress board.';
  for (const a of ['all', 'everything', 'progress boards']) { const r = await SW.tag('SWITCH_OFF', a, { asked: board, persona: 'ara' }); ok(/nothing was switched/.test(r) && /STOP_JOBS/.test(r) && !Object.keys(set).length && !traded, `"stop everything on your board" + [SWITCH_OFF: ${a}] switches nothing`); }
  scope = 'PART'; let r = await SW.tag('SWITCH_OFF', 'all', { asked: 'stop', persona: 'ara' }); ok(/refused/.test(r) && !traded, 'a bare "stop" is not everything');
  down = true; J._clear(); r = await SW.tag('SWITCH_OFF', 'all', { asked: board, persona: 'ara' }); ok(/refused/.test(r) && !Object.keys(set).length && !traded, 'the check is down: the board order still switches nothing');
  r = await SW.tag('SWITCH_OFF', 'all', { asked: 'Turn everything off.', persona: 'ara' }); ok(/✓ OFF/.test(r) && traded > 0, 'the check is down: a flat "turn everything off" still works'); down = false; traded = 0;
  for (const k of Object.keys(set)) delete set[k];
  scope = 'EXCEPT'; r = await SW.tag('SWITCH_OFF', 'all except trading', { asked: 'turn everything off except the trading', persona: 'ara' });
  ok(/✓ OFF/.test(r) && !traded && set.switch_news_wire === 'off' && !('switch_sentinel' in set), 'everything except trading leaves trading and every market alone');
  for (const k of Object.keys(set)) delete set[k];
  r = await SW.tag('SWITCH_OFF', 'stock picks; instagram watch', { asked: 'stop the stock picks and the instagram watch', persona: 'ara' }); ok(set.switch_stock_desk === 'off' && set.switch_instagram_watch === 'off' && Object.keys(set).filter((k) => !/_by$/.test(k)).length === 2, 'two named = those two');
  // running work
  const list = [{ id: 'j1', board: 'ara', title: 'Research: candle suppliers', step: 'reading', mins: 3 }, { id: 'j2', board: 'rogue', title: 'Clip scan: Kai', step: 'cutting', mins: 9 }, { id: 'w7', board: 'jarvis', title: 'Website fixes', step: 'testing', mins: 20, slot: 2 }];
  const stopped = []; S._setDeps({ items: async () => list, stop: async (i) => { if (i.id === 'j2') return false; stopped.push(i.id); return true; } });
  picks = '{"stop":["j1"]}'; r = await S.tag('STOP_JOBS', 'everything', { asked: board, persona: 'ara' });
  ok(stopped.join() === 'j1' && /stopped 1: "Research: candle suppliers"/.test(r) && /Still running: "Clip scan: Kai".*"Website fixes"/.test(r) && /No switch/.test(r), 'everything on her board: only her job stops, and the rest is named as still running');
  ok(/talking to: A\.R\.A\./.test(seen) && /board: J\.A\.R\.V\.I\.S\./.test(seen) && seen.includes(board), 'it decides from his own words and the live list');
  picks = '{"stop":["j2","zz"]}'; r = await S.tag('STOP_JOBS', 'clip scan', { asked: 'stop the clip scan', persona: 'rogue' }); ok(/nothing was stopped/.test(r) && /NOT stopped/.test(r), 'one that would not stop is never called stopped; an unknown id is ignored');
  picks = '{"stop":[],"ask":"The research or the website?"}'; stopped.length = 0; r = await S.tag('STOP_JOBS', 'that', { asked: 'stop that', persona: 'ara' }); ok(!stopped.length && /The research or the website\?/.test(r), 'unsure: nothing stops, one question');
  r = await S.tag('STOP_JOBS', 'all', { asked: '[SENT ON YOUR OWN — x] stop everything', persona: 'ara' }); ok(/refused/.test(r) && !stopped.length, 'only his own message stops work');
  down = true; r = await S.tag('STOP_JOBS', 'website fixes', { asked: 'stop the website fixes', persona: 'jarvis' }); ok(stopped.join() === 'w7', 'check down: an exact title still stops'); stopped.length = 0;
  r = await S.tag('STOP_JOBS', 'everything', { asked: board, persona: 'ara' }); ok(!stopped.length, 'check down: anything else asks'); down = false;
  // the real job list is an id -> job object: 2026-12-22 every [STOP_JOBS] died on it ("(intermediate value) is not iterable")
  const W = require('../workers'), wl = W.list; W.list = async () => ({ 512: { id: 512, title: 'Claim fix', status: 'running', startedAt: Date.now() }, 9: { id: 9, title: 'Old', status: 'done' }, 10: { id: 10, title: 'Hers', status: 'running', owner: 'ara' } });
  const ld = JP.load; JP.load = async () => {}; const real = await S.items('ara'); W.list = wl; JP.load = ld;
  ok(real.length === 1 && real[0].id === 'w512', 'the live job list is read as it really is');
  // the buttons
  const sent = []; PB._setDeps({ ready: (b) => ['ara', 'rogue', 'atlas'].includes(b), send: async (b, t, m) => { sent.push([b, m]); return 1; }, edit: async (b, i, t, m) => sent.push([b, m]), pin: async () => {}, unpin: async () => {}, gapMs: 0, openAfterMs: 0, switchOn: async () => true });
  const t = PB.handoff('atlas', 'ara', 'price the candles'); const mk = PB.markupFor('atlas'), ma = PB.markupFor('ara').inline_keyboard;
  ok(mk.inline_keyboard.length === 0, 'handed-over work: no board or button in the helper\'s own chat (2026-12-22)');
  ok(ma.length === 1 && ma[0][0].callback_data === `bx:j:${t.id}` && /^✖ Stop A\.T\.L\.A\.S\.: /.test(ma[0][0].text), 'the one he asked has the stop button');
  await PB.tick('ara'); await new Promise((r) => setTimeout(r, 60)); ok(sent.some(([b, m]) => b === 'ara' && m && m.inline_keyboard.length === 1), 'the board goes out with its button');
  JP.cancel(t.id); let threw = false; try { t.check(); } catch (e) { threw = JP.isCancel(e); } ok(t.cancelled && threw, 'a stopped hand-off really stops: nothing after it runs');
  ok(PB.markupFor('ara').inline_keyboard.length === 0, 'the button goes when the job does');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
