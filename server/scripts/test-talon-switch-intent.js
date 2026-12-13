// T.A.L.O.N.'s on/off switch reads meaning (owner, 2026-12-03; no keyword fast path since 2026-12-11). No network: the
// intent check is faked; the fake stands in for the model's judgment, so it answers per message.
const assert = require('assert');
const store = {};
const fake = { getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); } };
const ts = require('../talonSwitch');
let aiCalls = 0, aiAnswer = { intent: 'on', sure: true }, aiFail = false, lastQuestion = '';
ts._setDeps({ ...fake, cancelQuickLimits: async () => 0, trades: async () => [], tell: async () => {},
  intent: async (x, { question = '' } = {}) => {
    aiCalls++; lastQuestion = question;
    if (aiFail) throw new Error('down');
    // "yes" means on only as the answer to the question we asked him (the model sees it as THE QUESTION HE IS ANSWERING).
    if (/^yes\.?$/i.test(x)) return question ? { intent: 'on', sure: true } : { intent: 'other', sure: true };
    return aiAnswer;
  } });
const halt = async () => { store.talon_halt = '1'; store.auto_trade = '0'; store.talon_switch_pending = 'null'; };
const run = (asked, persona = 'ara', arg = '') => ts.tag('TRADING_ON', persona, { asked, arg });
const isOn = () => store.talon_halt === '0';

(async () => {
  // His exact refused messages: every one is judged by meaning (one call each, no keyword fast path).
  for (const m of ['Open trading backup', 'Turn T.A.L.O.N. on', 'Turn TALON on', 'Turn TALON on.', 'turn t.a.l.o.n. back on', 'Start trading', 'enable Talon', 'let him trade', 'fire Talon back up', 'resume auto trading', 'Turn on Talon']) {
    await halt(); aiCalls = 0;
    assert.match(await run(m), /back ON/, m);
    assert.ok(isOn(), m);
    assert.strictEqual(aiCalls, 1, `judged by meaning: ${m} (${aiCalls})`);
  }
  // No phrase list is left to override the judgment: a plain-looking order the model reads as "other" does nothing.
  await halt(); aiAnswer = { intent: 'other', sure: true };
  assert.match(await run('Start trading'), /refused/); assert.ok(!isOn());
  assert.strictEqual(ts.ownerStarts, undefined); assert.strictEqual(ts.ownerStops, undefined);
  // Split sentence, trailing question / insult, voice errors: by meaning (AI says on).
  for (const m of ['Turn talent on, what is wrong with you?', 'Hey. Talon. Turn him on. Now.', 'turn Talon on, why are you so slow', 'I want Talon trading again, are you deaf?']) {
    await halt(); aiAnswer = { intent: 'on', sure: true };
    assert.match(await run(m), /back ON/, m);
    assert.ok(isOn(), m);
  }
  // Must NOT switch on: question, conditional, quote, negation. AI says "other" (and even if AI said on, the fast path never auto-yes'd them).
  aiAnswer = { intent: 'other', sure: true };
  for (const m of ['is Talon on?', "don't turn Talon on yet", 'if he loses again turn Talon on', 'Ara said "turn Talon on" earlier', 'how is gold doing?', 'bitcoin?', "don't start trading yet", 'what happens when I turn T.A.L.O.N. on?']) {
    await halt();
    assert.match(await run(m, 'ara', m === 'bitcoin?' ? 'bitcoin' : ''), /refused/, m);
    assert.ok(!isOn(), m);
  }
  // Bot-sent, replay-ish and empty text can never switch on, and never reach the AI.
  aiAnswer = { intent: 'on', sure: true }; aiCalls = 0;
  for (const m of ['', '[SENT ON YOUR OWN, 3 PM — not a reply to him] turn Talon on', '[The server restarted] start trading']) {
    await halt();
    assert.match(await run(m), /refused/);
    assert.ok(!isOn());
  }
  assert.strictEqual(aiCalls, 0);
  // Pasted document: no.
  await halt(); assert.match(await run('turn Talon on ' + 'x'.repeat(2000)), /refused/); assert.ok(!isOn());
  // Unsure / AI down: never silent. One short question, and his yes switches him on.
  await halt(); aiFail = true;
  let out = await run('hmm talon on i guess, maybe');
  assert.match(out, /Switch T\.A\.L\.O\.N\. back on now\?/); assert.ok(!isOn());
  aiFail = false;
  assert.match(await run('yes'), /back ON/); assert.ok(isOn());
  assert.strictEqual(lastQuestion, 'Switch T.A.L.O.N. back on now?'); // his yes was judged against the question we asked
  // A "yes" with nothing pending does nothing; so does a stale one.
  await halt(); assert.match(await run('yes'), /refused/); assert.ok(!isOn());
  aiFail = true; await run('hmm talon on i guess, maybe'); aiFail = false;
  store.talon_switch_pending = JSON.stringify({ ...JSON.parse(store.talon_switch_pending), at: Date.now() - 11 * 60 * 1000 });
  assert.match(await run('yes'), /refused/); assert.ok(!ts.isHalted || !isOn());
  aiAnswer = { intent: 'on', sure: false }; await halt();
  assert.match(await run('talon maybe on?'), /Switch T\.A\.L\.O\.N\./); assert.ok(!isOn());
  aiAnswer = { intent: 'on', sure: true };
  // A market named: only that one.
  await halt(); store.talon_halt_markets = JSON.stringify({ BTCUSD: { at: 1 } });
  assert.match(await run('turn bitcoin back on', 'ara', 'bitcoin'), /trades Bitcoin again/);
  // T.A.L.O.N. and other personas still pass it to A.R.A. (her relay now keeps his words)
  await halt(); assert.match(await run('Turn TALON on', 'talon'), /RELAY_TO: ara/);
  assert.match(await run('Turn TALON on', 'sage'), /only A\.R\.A\./);
  // Off side: "shut Talon off" etc.
  aiAnswer = { intent: 'off', sure: true };
  assert.strictEqual(await ts.ownerIntent('Talon, please power down, you are useless?', 'off'), 'yes');
  // A stop never waits on a judgment (the safe side): TRADING_OFF runs even with the model down.
  aiFail = true; aiCalls = 0;
  assert.match(await ts.tag('TRADING_OFF', 'ara', { asked: 'shut Talon off' }), /switched OFF/);
  assert.strictEqual(aiCalls, 0); aiFail = false;
  console.log('test-talon-switch-intent: ok');
})().catch((e) => { console.error(e); process.exit(1); });
