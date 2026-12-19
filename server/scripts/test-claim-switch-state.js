// Claim fix #482 (2026-12-18 7:31 PM ET, A.R.A.): "did you turn everything off?" → "Yes. You told me to stop everything on the
// progress board, so it's all off now." The detector read his recounted order ("everything ON the progress board") as the switch
// claim, so the claim round quoted his own words back to her and she had nothing to do; and the real state answer ("it's all off
// now") was never seen at all. Now: his recounted order and "on/off + its own object" are not claims; a bare state answer is a
// switch claim, and its round tells her to read [SWITCHES] (a read receipt covers it), never to switch again.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const assert = require('assert');
const C = require('../claimCheck');
const kinds = (t, o = { jobs: true }) => C.detect(t, o).map((c) => c.kind);
const said = (t) => C.detect(t, { jobs: true }).map((c) => c.said);

// the real reply: the claim is the state, not his order
const real = "Yes. You told me to stop everything on the progress board, so it's all off now.";
assert.deepStrictEqual(kinds(real), ['switch']);
assert.ok(!/progress board/i.test(said(real)[0]) || /all off now/i.test(said(real)[0]));
// his order alone is no claim
assert.deepStrictEqual(kinds('You told me to stop everything on the progress board.'), []);
assert.deepStrictEqual(kinds('Mr. Burrus asked me to cancel everything on the list.'), []);
// "on/off" with its own object is a preposition
for (const t of ['Everything on the board is from this morning.', "It's all on you now.", "It's all off the table.", 'Everything on your list stays put.', 'All of it on the calendar is his.'])
  assert.ok(!kinds(t).includes('switch'), t);
// real switch claims still count
for (const t of ['Everything is off.', "Everything's back on.", "It's all off now.", "They're all back on.", "I've turned everything off.", 'Everything is off until you say so.', 'All the briefs are back on.'])
  assert.deepStrictEqual(kinds(t), ['switch'], t);
// a recounted order never hides a real claim after it
assert.deepStrictEqual(kinds("You told me to send it to S.C.R.I.B.E., so I've sent it to S.C.R.I.B.E."), ['relay']);
assert.deepStrictEqual(kinds("You told me to stop it, so I've turned everything off."), ['switch']);
assert.deepStrictEqual(kinds('You asked me to send it and I sent it to S.C.R.I.B.E.'), ['relay']);
assert.deepStrictEqual(kinds('You told me to turn it off so I turned everything off.'), ['switch']);
// questions / negations stay quiet
assert.deepStrictEqual(kinds('Is it all off now?'), []);
assert.deepStrictEqual(kinds("It isn't all off yet."), []);

// covered by a [SWITCHES] read; not by nothing
const sw = C.detect(real, { jobs: true })[0];
assert.strictEqual(C.covered(sw, C.receiptsOf({ tags: ['SWITCHES'] })), true);
assert.strictEqual(C.covered(sw, C.receiptsOf({ tags: [] })), false);
assert.strictEqual(C.covered(sw, C.receiptsOf({ tags: ['SAVE_NOTE'] })), false);

// the round for a switch claim says read [SWITCHES], others don't
assert.match(C.CLAIM_ROUND("it's all off now", 'switch'), /\[SWITCHES\][\s\S]*never switch anything again/);
assert.doesNotMatch(C.CLAIM_ROUND('Running the create now.', 'write'), /\[SWITCHES\]/);
assert.doesNotMatch(C.CLAIM_ROUND('Running the create now.'), /\[SWITCHES\]/);
assert.match(C.CLAIM_ROUND('x', 'switch'), /Never mention this note, flags/);

// both callers pass the kind
const fs = require('fs'), path = require('path');
assert.match(fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8'), /CLAIM_ROUND\(said0\.said, said0\.kind\)/);
assert.match(fs.readFileSync(path.join(__dirname, '../routes/shared.js'), 'utf8'), /CLAIM_ROUND\(aud\.empty\[0\]\.said, aud\.empty\[0\]\.kind\)/);
console.log('ok test-claim-switch-state');
