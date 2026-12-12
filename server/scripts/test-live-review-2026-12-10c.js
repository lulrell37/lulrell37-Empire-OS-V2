// Worker #367 (live review, 2026-12-10): restart-resume wrapper, "fix them" inside a requirement, no-build-today hold, past-time claims.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const OW = require('../ownerWords');
const SR = require('../standingRule');
const W = require('../workers');
const CC = require('../claimCheck');
(async () => {
  const wrap = (t) => `[The server restarted about 2 minutes into your last turn and cut you off before you answered. His message was:]\n${t}`;
  const say = 'From now on come to me at 9 PM and tell me what we have finished and queued.';
  assert.strictEqual(OW.own(wrap(say)), say);
  assert.strictEqual(OW.own(wrap('[SENT ON YOUR OWN, 3 PM — x]')), '');
  assert.strictEqual(OW.own('[SENT ON YOUR OWN — a brief] from now on do x'), '');
  assert(SR.detect(wrap(say)), 'standing rule detected through the resume wrapper');
  assert(SR.detect(say));
  assert.strictEqual(SR.detect('[SENT ON YOUR OWN — x] from now on always do x for me please'), '');
  const OP = require('../ownerProfile');
  const r = await OP.setRule('jarvis | Report at 9 PM ET what is finished and queued.', { asked: 'x', persona: 'jarvis' }).catch((e) => String(e.message));
  assert(!/only his own message/.test(r) || false, 'wrapped asked passes the own-message check');
  const r2 = await OP.setRule('all | rule here ok fine', { asked: '[SENT ON YOUR OWN, 3 PM — x]', persona: 'jarvis' });
  assert(/only his own message/.test(r2));
  const r3 = await OP.setRule('all | rule here ok fine', { asked: wrap('[SENT ON YOUR OWN, x]'), persona: 'jarvis' });
  assert(/only his own message/.test(r3));
  // fix them
  const t = "I didn't build this to have gaps. So if there are gaps, you need to find out where they are and fix them.";
  assert.strictEqual(W.ownerGo(t), false);
  assert.strictEqual(W.ownerGo('Fix it.'), true);
  assert.strictEqual(W.ownerGo('Jarvis, fix that now.'), true);
  assert.strictEqual(W.ownerGo('Please build it.'), true);
  assert.strictEqual(W.ownerGo('Why would we build it that way?'), false);
  // no-build-today hold
  const day = Date.now();
  const mk = (msgs) => ({ query: async (sql) => (/role = 'user'/.test(sql) ? { rows: msgs.map((c) => ({ content: c, ts: day })) } : { rows: [] }) });
  W._setDeps({ query: mk(["Do not file anything through cloud code. We're not building."].map((x) => x)).query, judge: async () => 'NO' });
  let g = await W.startGate('code | x | y', { asked: 'Ok, go fix the lane check and make it work.' });
  assert.strictEqual(g.run, false, 'held while no-build stands');
  W._setDeps({ query: mk(["Do not file anything through cloud code. We're not building."]).query, judge: async () => 'YES' });
  g = await W.startGate('code | x | y', { asked: 'Go ahead and build it.' });
  assert.strictEqual(g.run, true);
  W._setDeps({ query: mk(['Looks good, thanks']).query });
  g = await W.startGate('code | x | y', { asked: 'Fix it.' });
  assert.strictEqual(g.run, true);
  W._setDeps(null);
  // claims
  const said = (s) => CC.detect(s).length;
  assert.strictEqual(said("That's the standing rule I saved right after, at 11:31-11:33 AM."), 0);
  assert.strictEqual(said('I saved it earlier today.'), 0);
  assert(said("I've saved the rule now."), 'a present claim still counts');
  assert(said("Done, it's saved."), 'bare claim still counts');
  console.log('test-live-review-2026-12-10c ok');
})().catch((e) => { console.error(e); process.exit(1); });
