// node server/scripts/test-build-hold.js — "do not build anything until I say" is a code gate (server/buildHold.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://u:p@127.0.0.1:1/x';
const assert = require('assert');
const bh = require('../buildHold');
const store = {};
bh._setDeps({ getSetting: async (k, dflt) => (k in store ? store[k] : dflt), setSetting: async (k, v) => { store[k] = v; } });

// detection: his orders hold, everything else doesn't
for (const t of [
  "Do not build anything else until I say to. I don't care what it is, an automatic check, nightly review, nothing gets built until I say so. Do you understand me?".replace(/ Do you understand me\?/, ''),
  'Nothing gets built until I say so.', "Don't build anything until I say so", 'Hold all builds.', 'stop building anything', 'no more builds tonight',
]) assert(bh.detect(t) && bh.detect(t).hold, `should hold: ${t}`);
for (const t of [
  'I thought I told you do not build anything until I say so', // a report of the order, not a new one
  'Can you build the dashboard?', 'build me a landing page', 'if you build anything, tell me', 'why did the nightly review build that?',
  'what is built so far?', 'the building is on 5th street', 'He said "do not build anything" in the video',
  '[SENT ON YOUR OWN — x] Do not build anything until I say so', '[A HAND-OFF from A.R.A.] nothing gets built until I say so', '',
  'x'.repeat(700) + ' nothing gets built until I say so',
]) assert(!bh.detect(t), `should not hold: ${t.slice(0, 50)}`);
for (const t of ['You can start building again.', 'Lift the build hold.', 'Resume builds', 'builds are back on', 'start building again'])
  assert(bh.detect(t) && bh.detect(t).lift, `should lift: ${t}`);
for (const t of ['will you resume builds?', 'should I lift the build hold?', 'resume the video']) assert(!bh.detect(t), `should not lift: ${t}`);
// a restart-wrapped turn is still his words
assert(bh.detect('[The server restarted at 5:07. His message was:]\nNothing gets built until I say so.').hold);

(async () => {
  // gate
  assert.strictEqual(await bh.blocks('review'), '', 'no hold: nothing blocked');
  assert.match(await bh.apply({ userText: 'Do not build anything else until I say to.' }), /hold ON/);
  for (const p of ['review', 'annoyance', 'claimfix', 'gapaudit', 'autofix', 'feature', 'fixverify']) assert(await bh.blocks(p), `${p} must be blocked`);
  assert.strictEqual(await bh.blocks(''), '', 'his own order (no purpose) still starts');
  assert.strictEqual(await bh.blocks('rebase'), '', 'ship machinery he ordered passes');
  assert.strictEqual(await bh.blocks('integration'), '');
  assert(bh.heldNow({ kind: 'code', purpose: 'review' }) && !bh.heldNow({ kind: 'code', purpose: '' }) && !bh.heldNow({ kind: 'browse', purpose: 'review' }));
  assert.match(await bh.line(), /BUILD HOLD IS ON/);
  // a real start is refused
  const W = require('../workers');
  W._setDeps({ getSetting: async (k, dflt) => (k in store ? store[k] : dflt), setSetting: async (k, v) => { store[k] = v; }, upsertSyncRow: async () => {} });
  await assert.rejects(() => W.start({ kind: 'code', title: 'Live review: jarvis', task: 'x', purpose: 'annoyance' }), /build hold/);
  // a second order or a non-order leaves it as is; lifting needs his words
  assert.strictEqual(await bh.apply({ userText: 'what is the weather' }), '');
  assert(await bh.blocks('review'));
  assert.match(await bh.apply({ userText: 'ok, you can start building again' }), /hold OFF/);
  assert.strictEqual(await bh.blocks('review'), '');
  assert.strictEqual(await bh.apply({ userText: 'resume builds' }), '', 'lifting when nothing is held says nothing');
  process.env.BUILD_HOLD = 'off';
  await bh.set('x'); assert.strictEqual(await bh.blocks('review'), '', 'BUILD_HOLD=off turns the gate off');
  console.log('test-build-hold: ok');
})().catch((e) => { console.error(e); process.exit(1); });
