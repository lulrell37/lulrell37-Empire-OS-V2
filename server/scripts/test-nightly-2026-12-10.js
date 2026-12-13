// Nightly review 2026-12-10 (worker #348): hypothetical "how would you" questions are answered, not handed off or built.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const fs = require('fs'), path = require('path');
const P = require('../personas');
const W = require('../workers');
const hq = "If I wanted to fully automate this, how would you go about it?";
assert.strictEqual(P.hypotheticalAsk(hq), true);
assert.strictEqual(P.hypotheticalAsk('How would you handle the lesson plan?'), true);
// must NOT be hypothetical: orders, plain statements, quoted text, questions with no hypothetical frame
for (const t of ['Automate this, go.', 'If I wanted it done I would have said so.', 'Go ahead and build it.', 'Fix the bug and push it', 'what time is the party?', 'He said "how would you do it?" yesterday.', 'Can you run the scan now?']) assert.strictEqual(P.hypotheticalAsk(t), false, t);
// relay gate: A.R.A. and anyone else cannot hand a hypothetical to a lane owner unless he names them
assert.strictEqual(P.relayAllowed(hq, 'jarvis', 'ara', 'map the automation'), false, 'ara -> jarvis blocked on a hypothetical');
assert.strictEqual(P.relayAllowed(hq, 'atlas', 'ara', 'costs'), false);
assert.strictEqual(P.relayAllowed(hq + ' Ask Jarvis too.', 'jarvis', 'ara', 'x'), true, 'named target still allowed');
// since 2026-12-11 a task alone no longer pulls a teammate in: the code says no and his meaning decides (server/teamIntent.js)
assert.strictEqual(P.relayAllowed('Make the listing for the shop', 'selene', 'ara', 'x'), false, 'a task alone is not a team ask');
assert.strictEqual(P.relayNeedsJudgment('Make the listing for the shop', 'selene', 'ara'), true, 'his meaning decides');
assert.strictEqual(P.relayAllowed('Automate this, go.', 'jarvis', 'ara', 'x'), false);
assert.strictEqual(P.relayNeedsJudgment(hq, 'jarvis', 'ara'), false, 'a hypothetical is never judged into a hand-off');
// a hypothetical question is never a Start card
assert.strictEqual(W.ownerGo(hq), false, 'not a go');
assert.strictEqual(W.ownerGo('Fix it. Then how would you test it?'), true, 'an order in another sentence is still a go');
assert.strictEqual(W.possibilityQuestion(hq), true);
assert.strictEqual(W.possibilityQuestion('Fix it. Then how would you test it?'), false, 'an order wins');
// mirror copy in the app carries the same regex and gate
const norm = (s) => s.replace(/\s+/g, '');
const a = fs.readFileSync(path.join(__dirname, '../personas.js'), 'utf8'), b = fs.readFileSync(path.join(__dirname, '../../src/personas/personas.js'), 'utf8');
const re = (s) => /const HYPO_Q = (\/.*\/i);/.exec(s)[1];
assert.strictEqual(re(a), re(b), 'HYPO_Q copies match');
assert.ok(/if\(hypotheticalAsk\(userText\)\)/.test(norm(b).replace(/\s/g, '')) || /hypotheticalAsk\(userText\)/.test(b));
// pinned rules
const { PINNED } = require('../ownerProfile');
for (const k of ['how would you do it', 'A link you can', 'ask ONE short question', 'real numbers', 'healthiest option', 'YOUR failure', 'read the record', 'already done', 'standing rule for every following reply']) assert.ok(PINNED.some((l) => l.includes(k)), 'pinned: ' + k);
console.log('test-nightly-2026-12-10 ok');
process.exit(0);
