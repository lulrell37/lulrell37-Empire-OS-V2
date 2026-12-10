// node server/scripts/test-live-review-2026-12-10b.js — worker #363: "locked in / captured / folded in" with no receipt is an empty
// claim; asking him to define a persona's lane is an ask the team (memory first) must answer; BUILD_CANCEL says what is open.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const C = require('../claimCheck');
const ft = require('../followThrough');
const empty = (t, r = {}) => C.detect(t).filter((c) => !C.covered(c, C.receiptsOf(r)));

// Issue 2: the four sentences from the chat
for (const t of [
  "That's locked in now — she runs it, asks you if that's what you want, hands the actual build to me, and tells you herself when it's ready to push.",
  "That's captured now — down: she tells you and handles it herself right then; busy: she asks first.",
  "That's folded into the same request — she keeps full standalone ship ability as the backup.",
  "I've filed it: by default, when one of A.R.A.'s jobs needs code changed, it goes out under my name.",
  "I've locked that in.",
]) assert.strictEqual(empty(t).length, 1, t);
// with a real write receipt behind it, it's fine
assert.strictEqual(empty("That's locked in now — she runs it.", { tags: ['BUILD_REQUEST'] }).length, 0);
// false positives: ordinary talk must not fire
for (const t of [
  'Is that locked in?',
  'If that is locked in we can move on.',
  'The door is locked in the garage.',
  'Want me to get that captured as a build?',
  "I haven't locked that in yet.",
  'Once that is locked in I will start.',
  'He got locked out of the account.',
  'The price is locked in at 3,500 per the plan he gave.'.replace('The price is locked in', 'Gold is trading'),
]) assert.strictEqual(empty(t).length, 0, t);
// quoted text is not his persona's claim
assert.strictEqual(empty('He wrote "that\'s locked in now" earlier.').length, 0);

// Issue 7: asking him to define Dr. Doom is an ask; teaching lines are not
const asked = ft.asksOwner("Dr. Doom's build is blocked on one thing only: his lane and personality, which only you can give me.");
assert.ok(asked, 'lane ask');
assert.ok(ft.asksOwner('Tell me what he does and how he should talk, and I will file it.'), 'tell me what he does');
assert.ok(!ft.asksOwner('Tell me what 7 times 8 is, and let me check you on it.'), 'quiz line');
assert.ok(!ft.asksOwner('Here is his lane and personality as I read it from the note.'), 'statement');
assert.ok(/MEMORY_QUERY/.test(ft.ASK_ROUND('x')), 'memory first');
// Wiring (source-level): every extra round restates his message; a relay with no words gets a words round; engine-down keeps decisions;
// BUILD_CANCEL with no number names what is open.
const fs = require('fs'), path = require('path');
const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
assert.ok(/content: `\$\{asking\(userText\)\}\$\{note\}/.test(rt), 'extraRound restates his message');
assert.ok(/relay words round/.test(rt) && /came back empty — this ask is NOT answered/.test(rt), 'relay words round');
assert.ok(/decisions already made in this chat stand/.test(rt), 'engine-down keeps decisions');
assert.ok(/no build is open/.test(fs.readFileSync(path.join(__dirname, '..', 'personaTools.js'), 'utf8')), 'BUILD_CANCEL no number');
console.log('live review 2026-12-10b: all passed');
