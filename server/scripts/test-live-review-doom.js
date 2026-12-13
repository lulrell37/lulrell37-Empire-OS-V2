// Live review 2026-12-10 (worker #369, DOOM): opinion asks don't start a venture, thought experiments carry no ledger, verified negatives aren't empty claims.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const fs = require('fs'), path = require('path');
const P = require('../personas');
const C = require('../claimCheck');
const bio = 'My name is Tarell Burrus. I run the greatest digital agency. Now I would like to build my brand and give those in need a piece of my intelligence by what I can build for them.';
assert.strictEqual(P.detectVenture(bio + '\n\nwhat do you think?'), false, 'opinion ask is not a launch order');
assert.strictEqual(P.detectVenture(bio + ' Thoughts?'), false);
assert.strictEqual(P.detectVenture(bio + ' How does this read?'), false);
assert.strictEqual(P.detectVenture('I want to start a dog walking business.'), true, 'plain statements still start one');
assert.strictEqual(P.detectVenture('I would like to build my brand. Get it going.'), true);
// both copies carry the same OPINION_ASK
const re = (s) => /const OPINION_ASK = (\/.*\/i);/.exec(s)[1];
assert.strictEqual(re(fs.readFileSync(path.join(__dirname, '../personas.js'), 'utf8')), re(fs.readFileSync(path.join(__dirname, '../../src/personas/personas.js'), 'utf8')));
// thought experiments
for (const t of ["No, no. Don't look at anything I have. I want to hear how you would do it. You're locked in your apartment. How would you create a business empire? No armor.",
  'Same scenario in place, but you are building a personal brand from scratch on Instagram. How would you do it?',
  'Okay, let\'s change the scenario. You are locked in your apartment. All you have is a computer. What does that change?']) assert.strictEqual(P.pureHypothetical(t), true, t);
for (const t of ['What is my Instagram plan?', 'Run the scan now', 'Build my brand from scratch, go.', 'What is in my ledger?', '[SENT ON YOUR OWN — x]']) assert.strictEqual(P.pureHypothetical(t), false, t);
assert.ok(/Do NOT cite his ledger/.test(P.PURE_HYPO_BLOCK));
// verified negatives are state reports, not claims; real claims still count
for (const t of ['But nothing from that chain lives in this note beyond the bio itself, and nothing further has run since — not this turn, not the one before it.', 'Nothing else was started.']) assert.strictEqual(C.detect(t).length, 0, t);
for (const t of ['I have saved the note now.', 'Running the create now.', 'Sending it to Scribe now.']) assert.ok(C.detect(t).length >= 1, t);
console.log('test-live-review-doom ok');
process.exit(0);
