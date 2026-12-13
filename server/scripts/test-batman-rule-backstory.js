// Worker #359: a long rule saves (or is refused loudly), a failed save is never told as saved, "tell me about yourself" is pinned as a story.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), fs = require('fs'), path = require('path');
const O = require('../ownerProfile');
const long = 'x'.repeat(1500) + ' canon';
assert.ok(!O.parseRule('batman | ' + long).error, '1500-char canon rule is accepted');
assert.ok(O.parseRule('batman | ' + 'y'.repeat(O.MAX_RULE + 50)).error.includes('pieces'), 'over the cap says split it');
assert.ok(O.parseRule('batman | short').error, 'too short still refused');
assert.ok(!O.parseRule('all | Always answer first in plain words.').error, 'ordinary rule unchanged');
assert.ok(/did NOT save|not saved/.test(O.SET_RULE_TOOLS) && /narrate/.test(O.SET_RULE_TOOLS));
assert.ok(O.PINNED.some((l) => /Tell me about yourself/.test(l) && /first person/.test(l)));
const src = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
assert.ok(/sink\.ruleFailed = /.test(src) && /standing rule did NOT save/.test(src), 'failed save guard wired');
// the claim pattern: fires on "saved" claims, not on an honest reply
const re = /\b(saved|locked in|locked it|permanent(?:ly)?|noted|stored|logged|it'?s (?:in|set)|written)\b/i;
assert.ok(re.test('Locked in, Mr. Burrus. Saved for good this time.'));
assert.ok(!re.test("That didn't go through, it was too long. I'll split it."));
console.log('test-batman-rule-backstory ok');
process.exit(0);
