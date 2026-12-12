// His build hold (server/workers.js holdSince / holdLifted / startGate): his later orders and "take the hold off" lift it,
// judged by meaning (the judge is stubbed here with a fake that reads the messages the way the real model prompt asks),
// a hold alone still blocks, and a hold given after a go blocks again. Same gate for A.R.A.'s ARA_JOB_START.
const assert = require('assert');
const W = require('../workers');
const HOLD = "Do not file anything through cloud code. We're not building.";
let n = 0;
const mk = (msgs) => ({ query: async (sql, args) => (/role = 'user'/.test(sql) ? { rows: msgs.slice().reverse().map((c, i) => ({ content: c, ts: Date.now() - i })) } : { rows: [] }) });
// stand-in for the model: lifted when anything after the hold (list item 2 on) is an order or a lift
const ORDER = /take the build hold off|lift the build hold|start (?:a new|the build)|cancel that job|make sure all three|build (?:the|something)/i;
const judge = async (system, user) => { n++; const items = user.split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '')); return items.slice(1).some((x) => ORDER.test(x)) ? 'YES' : 'NO'; };
const run = async (history, asked, owner) => {
  W._setDeps({ ...mk(history), judge });
  return W.startGate('code | t | task', { asked, owner });
};
(async () => {
  // tonight's phrasings after a hold: all start (messages in tg_messages hold the hold, then the order is the current message)
  for (const o of ['Cancel that job and start a new one with what I just gave you', 'And make sure all three types are correct', 'start the build', 'Start a new one', 'Build the length cutoff fix.']) {
    const g = await run([HOLD], o);
    assert.strictEqual(g.run, true, `should start: ${o}`);
    const a = await run([HOLD], o, 'ara');
    assert.strictEqual(a.run, true, `A.R.A. should start: ${o}`);
  }
  // lift in an earlier message, plain order later
  let g = await run([HOLD, 'Take the build hold off', 'ok'], 'Fix it.');
  assert.strictEqual(g.run, true, 'lift then later order starts');
  // an order alone while the hold is the newest: no later word, judged NO -> blocked
  g = await run([HOLD], 'Fix it.');
  assert.strictEqual(g.run, false, 'hold alone blocks'); assert.ok(/build hold/.test(g.text));
  const a = await run([HOLD], 'Fix it.', 'ara');
  assert.strictEqual(a.run, false); assert.ok(/ARA_JOB_START/.test(a.text));
  // a hold given AFTER a go blocks: only messages from the newest hold on are judged
  g = await run([HOLD, 'Take the build hold off', 'build the thing', "Actually, don't build anything."], 'Fix it.');
  assert.strictEqual(g.run, false, 'hold after a go blocks');
  // no hold today: no judge call at all
  n = 0; g = await run(['Looks good, thanks'], 'Fix it.');
  assert.strictEqual(g.run, true); assert.strictEqual(n, 0, 'no hold, no model call');
  // a hold in a QUESTION is no hold; a quoted-yesterday message is ignored (ts today only)
  g = await run(["Why did you say don't build anything?"], 'Fix it.'); assert.strictEqual(g.run, true);
  // judge unsure / failing never starts silently
  W._setDeps({ ...mk([HOLD]), judge: async () => { throw new Error('boom'); } });
  g = await W.startGate('code | t | task', { asked: 'Fix it.' }); assert.strictEqual(g.run, false);
  W._setDeps({ ...mk([HOLD]), judge: async () => 'UNSURE' });
  g = await W.startGate('code | t | task', { asked: 'Fix it.' }); assert.strictEqual(g.run, false); assert.ok(/unclear/.test(g.text));
  // replays and relays are not held (unchanged)
  W._setDeps({ ...mk([HOLD]), judge });
  g = await W.startGate('code | t | task', { asked: 'Fix it.', depth: 1 }); assert.notStrictEqual(g.text && /build hold/.test(g.text), true);
  // the hold judge prompt carries his words from the newest hold on, not older history
  let seen = '';
  W._setDeps({ ...mk(['old chatter', HOLD, 'thanks']), judge: async (s, u) => { seen = u; return 'NO'; } });
  await W.startGate('code | t | task', { asked: 'Fix it.' });
  assert.ok(/We're not building/.test(seen) && !/old chatter/.test(seen) && /Fix it\./.test(seen) && /thanks/.test(seen));
  W._setDeps(null);
  console.log('test-build-hold-lift ok');
})().catch((e) => { console.error(e); process.exit(1); });
