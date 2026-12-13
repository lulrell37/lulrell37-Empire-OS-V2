// "not something I made up" / "what I sent" are descriptions, not action claims (2026-12-10, S.T.E.P.H.A.N.I.E.).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const no = [
  "That's a real philosophical tradition, not something I made up to sound nice.",
  'I made up my mind.', 'Here is what I sent earlier.', 'Everything I found is below.',
  "That's the stuff I've saved over the years.", 'Honestly I just made that up.',
];
for (const t of no) assert.strictEqual(detect(t).length, 0, t);
const yes = ['I made the note.', "I've sent it to S.E.L.E.N.E.", 'Pulling the price now.'];
for (const t of yes) assert.ok(detect(t).length > 0, t);
assert.strictEqual(detect("Not something I made up. I've sent it to Talon.").length, 1);
console.log('claim not-action: ok');
