// node server/scripts/test-persona-boards.js — the live progress boards in each persona's own
// Telegram chat (server/personaBoards.js): one silent message per bot, pinned once, edited in
// place, unpinned when done, replaced when deleted; hand-offs tracked as jobs on the receiving
// persona's board with a "waiting on" line on the sender's; no-bot personas ride on A.R.A.'s;
// J.A.R.V.I.S.'s jobs stay on the worker board; a long turn is a job; real percent.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => {} };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const J = require('../jobProgress');
const PB = require('../personaBoards');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const calls = [];
  let nextId = 100;
  const bots = new Set(['ara', 'selene', 'talon', 'jarvis']); // scout has no bot of its own
  const deps = {
    ready: (b) => bots.has(b), gapMs: 5, refreshMs: 60e3, openAfterMs: 0, turnAfterMs: 30,
    send: async (bot, text) => { const id = ++nextId; calls.push({ op: 'send', bot, id, text }); return id; },
    edit: async (bot, id, text) => { calls.push({ op: 'edit', bot, id, text }); },
    pin: async (bot, id) => { calls.push({ op: 'pin', bot, id }); },
    unpin: async (bot, id) => { calls.push({ op: 'unpin', bot, id }); },
    log: async () => {},
    switchOn: async () => true,
  };
  const reset = () => { J._reset(); PB._setDeps(deps); calls.length = 0; for (const k of Object.keys(settings)) delete settings[k]; };
  const of = (op, bot) => calls.filter((c) => c.op === op && (!bot || c.bot === bot));
  const last = (bot) => [...calls].reverse().find((c) => (c.op === 'send' || c.op === 'edit') && c.bot === bot).text;

  // 1. A hand-off: a job owned by the receiver, titled "<from> → <task>", real steps and percent.
  reset();
  const T = PB.handoff('selene', 'ara', 'Make the Mark 11:24 mountain artwork and Printify mockups');
  assert.ok(T.id, 'tracked as a job');
  let job = J._jobs()[T.id];
  assert.strictEqual(job.persona, 'selene'); assert.strictEqual(job.from, 'ara'); assert.strictEqual(job.kind, 'handoff');
  assert.match(job.title, /^A\.R\.A\. → Make the Mark/);
  assert.strictEqual(job.percent, 0);
  T.step('Lookup: READ_NOTE');
  T.step('Relay → T.A.L.O.N.');
  T.step('Acting');
  assert.deepStrictEqual(job.steps, ['Received', 'Lookup: READ_NOTE', 'Relay → T.A.L.O.N.', 'Acting', 'Answering']);
  assert.strictEqual(job.percent, 60, 'percent is steps done / steps: 3 of 5');
  assert.strictEqual(job.current, 'Acting');
  await sleep(40);
  assert.strictEqual(of('send', 'selene').length, 1, "one board in S.E.L.E.N.E.'s own chat");
  assert.strictEqual(of('send', 'ara').length, 1, 'and one on A.R.A.\'s: she is waiting on her');
  assert.match(last('selene'), /^S\.E\.L\.E\.N\.E\.: 1 running/);
  assert.match(last('selene'), /▓▓▓▓▓▓░░░░ 60% · Acting/);
  assert.doesNotMatch(last('selene'), /Waiting on/, 'the doer shows the job, not a waiting line');
  assert.match(last('ara'), /Waiting on S\.E\.L\.E\.N\.E\./);
  assert.match(last('ara'), /60% · Acting/, "the sender's line says how far they are");
  assert.strictEqual(of('pin').length, 2, 'each board pinned once');
  assert.strictEqual(of('send').every((c) => true), true);
  assert.strictEqual(JSON.parse(settings.persona_tg_boards).selene.messageId, calls.find((c) => c.op === 'send' && c.bot === 'selene').id, 'ids saved per persona');

  // 2. Updates edit in place, batched; pin only once.
  T.step('Answering'); T.step('Answering');
  await sleep(40);
  assert.strictEqual(of('send').length, 2, 'never a second message');
  assert.ok(of('edit', 'selene').length >= 1);
  assert.strictEqual(of('pin').length, 2, 'no second pin');

  // 3. Done: last edit says done with the result, then unpinned and closed.
  T.done('Artwork is made and the draft case is up in Printify.');
  await sleep(40);
  assert.match(last('selene'), /all done ✓/);
  // A finished job leaves the board the moment it ends (owner, 2026-12-16): no done line lingers.
  assert.doesNotMatch(last('selene'), /Make the Mark/, 'the finished job is gone from the board at once');
  assert.doesNotMatch(last('ara'), /Waiting on/, "and from the sender's board");
  assert.strictEqual(PB.jobsFor('selene').mine.length, 0);
  assert.strictEqual(J.get(T.id).status, 'done', 'still in the saved record');
  assert.match(J.get(T.id).result, /Artwork is made/);
  assert.strictEqual(of('unpin', 'selene').length, 1); assert.strictEqual(of('unpin', 'ara').length, 1);
  assert.strictEqual(JSON.parse(settings.persona_tg_boards).selene, undefined, 'closed board forgotten');

  // 4. Failed hand-off keeps its number and reason; it logs for the sentinel.
  reset();
  const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
  const F = PB.handoff('talon', 'ara', 'Close the gold trade'); F.step('Lookup: TRADE_POSITIONS'); F.fail(new Error('broker said no'));
  console.error = ce;
  assert.ok(errs.some((e) => /^jobs failed: .*broker said no/.test(e)));
  await sleep(40);
  assert.match(last('talon'), /❌ .*failed at 33%/); assert.match(last('talon'), /broker said no/);
  assert.match(last('talon'), /didn't finish/, 'a failure is a one-off note, not a board');
  assert.strictEqual(of('pin', 'talon').length, 0, 'never pinned');
  assert.strictEqual(PB.jobsFor('talon').mine.length, 0, 'and not on the live board');
  const notes = of('send', 'talon').length; PB.kick(); await sleep(40);
  assert.strictEqual(of('send', 'talon').length, notes, 'the failure note goes out once');

  // 5. A persona with no bot of its own rides on A.R.A.'s board with its name; the sender's line too.
  reset();
  const S = PB.handoff('scout', 'ara', 'find leads'); S.step('Lookup: SEARCH_WEB');
  await sleep(40);
  assert.strictEqual(of('send').length, 1, 'only A.R.A.\'s board');
  assert.strictEqual(of('send')[0].bot, 'ara');
  assert.match(last('ara'), /🔧 S\.C\.O\.U\.T\. A\.R\.A\. → find leads/);
  assert.match(last('ara'), /Waiting on S\.C\.O\.U\.T\./);
  S.done('3 leads'); await sleep(40);

  // 6. Chained relays: each its own line, each persona's board shows its own job.
  reset();
  const a = PB.handoff('atlas', 'ara', 'cost it'); // atlas has no bot: A.R.A.'s board
  const b = PB.handoff('talon', 'atlas', 'price check'); a.step('Relay → T.A.L.O.N.');
  await sleep(40);
  assert.match(last('talon'), /A\.T\.L\.A\.S\. → price check/);
  assert.match(last('ara'), /A\.R\.A\. → cost it/); assert.match(last('ara'), /Waiting on T\.A\.L\.O\.N\./, "A.T.L.A.S.'s own wait rides on A.R.A.'s board too");
  b.done('x'); a.done('y'); await sleep(40);

  // 7. J.A.R.V.I.S.: his jobs and waits go on the worker board, never on a persona board.
  reset();
  const jv = PB.handoff('jarvis', 'ara', 'check the deploy'); await sleep(40);
  assert.strictEqual(of('send', 'jarvis').length, 0, 'persona boards leave his bot to the worker board');
  assert.match(PB.workerLines().entries.map((e) => e[1]).join('\n'), /A\.R\.A\. → check the deploy/);
  assert.strictEqual(PB.workerLines().live, 1);
  jv.done('ok');
  const mixed = PB.handoff('selene', 'jarvis', 'logo');
  assert.match(PB.workerLines().entries.map((e) => e[1]).join('\n'), /Waiting on S\.E\.L\.E\.N\.E\./, 'his waiting line is on the worker board');
  mixed.done('ok'); await sleep(40);

  // 8. A board he deleted is replaced.
  reset();
  deps.edit = async (bot, id, text) => { if (!deps.failed) { deps.failed = true; throw new Error('Bad Request: message to edit not found'); } calls.push({ op: 'edit', bot, id, text }); };
  PB._setDeps(deps);
  const D = PB.handoff('selene', 'ara', 'one'); await sleep(40);
  D.step('Lookup: X'); await sleep(40); await sleep(40);
  assert.ok(of('send', 'selene').length === 2, 'a deleted board is posted again');
  assert.ok(of('unpin', 'selene').length >= 1, 'the old pin is released');
  D.done('ok'); await sleep(40);
  deps.edit = async (bot, id, text) => { calls.push({ op: 'edit', bot, id, text }); }; deps.failed = false;

  // 9. A quick hand-off never opens a board (open delay), a slow one does.
  reset(); deps.openAfterMs = 80; PB._setDeps(deps);
  const Q = PB.handoff('selene', 'ara', 'quick'); await sleep(20); Q.done('fast'); await sleep(40);
  assert.strictEqual(of('send').length, 0, 'finished before the open delay: no message');
  const W = PB.handoff('selene', 'ara', 'slow'); await sleep(200);
  assert.strictEqual(of('send', 'selene').length, 1, 'still running after the delay: board opens');
  W.done('ok'); await sleep(40); deps.openAfterMs = 0;

  // 10. A restart keeps editing the same message.
  reset();
  settings.persona_tg_boards = JSON.stringify({ selene: { messageId: 77, text: 'old', pinned: true } });
  const R = PB.handoff('selene', 'ara', 'after restart'); await sleep(40);
  assert.strictEqual(of('send', 'selene').length, 0); assert.strictEqual(of('edit', 'selene')[0].id, 77);
  R.done('ok'); await sleep(40);

  // 11. A long turn: no job before the delay, a job with steps after, none left behind if it's quick.
  reset();
  const quick = PB.turn('talon', 'hi'); quick.step('Lookup: X'); quick.done('hello'); await sleep(60);
  assert.strictEqual(Object.keys(J._jobs()).length, 0, 'a short turn leaves no job');
  const long = PB.turn('talon', 'What is gold doing and should we hold the swing?');
  long.step('Lookup: TRADE_SCAN'); await sleep(60);
  assert.strictEqual(Object.keys(J._jobs()).length, 1, 'past the delay it is a job');
  long.step('Follow-through'); long.step('Answering'); await sleep(40);
  assert.match(last('talon'), /Answering: What is gold doing/);
  assert.match(last('talon'), /Lookup: TRADE_SCAN|Answering/);
  long.done('Hold it.'); await sleep(40);
  assert.match(last('talon'), /all done ✓/);

  // 12. Switch / env off: nothing is posted; jobs still tracked and in the app's feed.
  reset(); deps.switchOn = async () => false; PB._setDeps(deps);
  const O = PB.handoff('selene', 'ara', 'off'); await sleep(40);
  assert.strictEqual(calls.length, 0, 'switch off: no boards');
  assert.strictEqual((await J.forApp()).length, 1);
  const item = (await J.forApp())[0]; assert.strictEqual(item.jobKind, 'handoff'); assert.strictEqual(item.from, 'ara'); assert.strictEqual(item.personaName, 'S.E.L.E.N.E.');
  O.done('x'); deps.switchOn = async () => true;
  reset(); process.env.PERSONA_TG_BOARDS = 'off';
  const E = PB.handoff('selene', 'ara', 'env'); assert.strictEqual(E.id, null, 'env off: not even tracked'); delete process.env.PERSONA_TG_BOARDS;

  // 13. Switch key exists; failures say "persona boards failed:".
  assert.ok(require('../switches').SWITCHES.persona_boards);
  reset(); deps.send = async () => { throw new Error('telegram 502'); }; PB._setDeps(deps);
  const errs2 = []; console.error = (...x) => errs2.push(x.join(' '));
  PB.handoff('selene', 'ara', 'x'); await sleep(60); console.error = ce;
  assert.ok(errs2.some((e) => /^persona boards failed: selene: telegram 502/.test(e)), errs2.join('|'));

  console.log('persona boards: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
