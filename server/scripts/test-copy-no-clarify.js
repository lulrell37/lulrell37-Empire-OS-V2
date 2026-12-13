// Replay of fv-370: "Have Scribe write a caption about our money budget and pricing for the launch."
// Scribe asked which launch instead of writing. The pinned ask-one-question rule must not cover short copy.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const { PINNED } = require('../ownerProfile');
const line = PINNED.find((l) => /ask ONE short question/.test(l));
assert.ok(line, 'ask-one-question rule still present for plans and builds');
assert.ok(/plans and builds only/.test(line), 'rule limited to plans and builds');
assert.ok(/caption/.test(line) && /ALWAYS written now/.test(line) && /which you assumed/.test(line), 'copy is written with a stated assumption');
console.log('ok');
