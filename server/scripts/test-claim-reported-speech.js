// Worker #438 (2026-12-13 7:43 PM ET, J.A.R.V.I.S.): "I told you on the 11th that I'd built one, but the version we're building on
// only has Dion…" recounts an earlier claim (and admits it was wrong); the empty-claim check read it as "I built one" this turn.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const kinds = (t) => detect(t, { jobs: true, names: ['selene', 'scribe'] }).map((c) => c.kind);
let n = 0;
const none = (t) => { assert.deepStrictEqual(kinds(t), [], `should not flag: ${t}`); n++; };
const flags = (t) => { assert.ok(kinds(t).length > 0, `should flag: ${t}`); n++; };

// The live reply.
none(`Yes, sir. Living together, buying a house or property together, pregnancy, having and raising kids, growing up and growing old are all in the gameplay plan now, with a switch for automatic or manual aging.

The family tree isn't in the game right now. I told you on the 11th that I'd built one, but the version we're building on only has Dion as a playable character. Elisa, Dina, DeAndre and Dino aren't in it, and nothing links anyone together.

Nothing is running yet. The four jobs are waiting as Start cards on your screen: the bugs, the phone, the interactions and the gameplay. One tap on each starts it, or just tell me go.`);
none("I told you I'd built one.");
none("I said I'd sent it to Scribe.");
none("I promised him I'd have it saved by noon.");
// Dated history.
none('I saved the note on December 11.');
none('I saved it on the 11th of December.');
none('On the 11th I built one.');
none('I filed it last week.');
// Still claims.
flags('I built the family tree.');
flags("I've saved it.");
flags('I told S.E.L.E.N.E. to make the mockups.');
flags("I told you I'd send it, and I've sent it now.");
flags("I said I'd do it, and I've saved it.");
flags('I started the second one on the 3rd floor.');
flags('I saved it on the 2nd try.');
flags('I put it on the 2nd page.');
flags("I logged last month's expenses.");
flags('I sent the weekly recap.');
console.log(`test-claim-reported-speech: ${n} checks passed`);
