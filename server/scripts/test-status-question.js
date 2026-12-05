// A status question is answered, never a worker start (worker #250, 2026-12-05).
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const w = require('../workers');
const orig = "J.A.R.V.I.S., I don't know what the heck you're talking about. We still need to fix that because sometimes we still come back with something completely different from what I said. I said log into Instagram. Is that done?";
assert.strictEqual(w.ownerGo(orig), false, 'the original message is not a go');
assert.strictEqual(w.statusQuestion('Did we log into Instagram? Yes or no?'), false, 'two-sentence tail "Yes or no?" is not a status opener');
assert.strictEqual(w.statusQuestion('Is that done?'), true);
// must still be gos
for (const t of ['fix it', 'go ahead', 'Yes. Is it live after?', 'Okay, fix that.', 'build it', 'put a worker on it', "let's try the Instagram login now"]) assert.strictEqual(w.ownerGo(t), true, t);
// the tool-results message carries his words
const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
assert.ok(/\$\{asking\(userText\)\}\[If something/.test(src), 'lookup round restates his message');
console.log('test-status-question ok');
process.exit(0);
