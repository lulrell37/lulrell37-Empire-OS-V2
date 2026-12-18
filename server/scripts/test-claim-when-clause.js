// A "when <the thing> is <done>" clause describes how something works; it is not an action claim
// (2026-12-13, J.A.R.V.I.S.: "It reaches your phone when the city is published" was flagged as an empty publish claim).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const none = (t) => assert.deepStrictEqual(detect(t, { jobs: true }), [], `should not flag: ${t}`);
const some = (t) => assert.ok(detect(t, { jobs: true }).length > 0, `should flag: ${t}`);

none("It reaches your phone when the city is published, and that's the job you're seeing as 434.");
none('When the city is published, it reaches your phone.');
none('The game updates once the new build is uploaded.');
none('It goes out as soon as your note is saved.');
none('You get a ping after each order is placed.');
none('It only builds when a push changes the app itself.');

// Real claims still count, with or without a when-clause around them.
some('The note is saved.');
some("It's published now.");
some("I've saved the note when the file was ready.");
some('I published the city when the build was ready.');
some('Your card is sent and the email is queued.');
some("The city is published, and I've sent you the link.");
console.log('ok test-claim-when-clause');
