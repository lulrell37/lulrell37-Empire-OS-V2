// Replay of fv-370: "Have Scribe write a caption about our money budget and pricing for the launch."
// Scribe asked which launch instead of writing. The pinned ask-one-question rule must not cover short copy.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const { PINNED } = require('../ownerProfile');
const line = PINNED.find((l) => /one short question/.test(l));
assert.ok(line, 'ask-one-question rule still present for plans and builds');
assert.ok(/only if you truly can't tell/.test(line), 'asking is the exception');
assert.ok(/caption/.test(line) && /always written now/.test(line) && /what you assumed/.test(line), 'copy is written with a stated assumption');
console.log('ok');
