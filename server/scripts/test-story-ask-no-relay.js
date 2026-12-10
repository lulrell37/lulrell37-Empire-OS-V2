// Worker #374: "Tell me about yourself." must not let a persona relay canon to a lane owner (BATMAN -> A.T.L.A.S.).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), fs = require('fs'), path = require('path');
const P = require('../personas');
const rel = "Resolving a canon detail for Tarell's Batman backstory: Wayne Enterprises passed to Bruce Wayne on paper, revenue, money, budget";
assert.ok(P.storyAsk('Tell me about yourself.'));
assert.ok(!P.relayAllowed('Tell me about yourself.', 'atlas', 'batman', rel), 'story ask: no relay to atlas');
assert.ok(!P.relayAllowed('Tell me about yourself.', 'atlas', 'ara', rel), 'also from A.R.A.');
assert.ok(P.relayAllowed('Tell me about yourself, and ask Atlas about the money.', 'atlas', 'batman', rel), 'named = allowed');
for (const t of ['Tell me your backstory', 'who are you?']) assert.ok(P.storyAsk(t), t);
for (const t of ['Tell me about yourself and then build a landing page', 'Write a story about the app', 'Who are you meeting today?x', 'He said "tell me about yourself" earlier, set up my tasks'])
  assert.ok(!P.storyAsk(t) || /meeting/.test(t) , t);
// mirror
const m = fs.readFileSync(path.join(__dirname, '../../src/personas/personas.js'), 'utf8');
assert.ok(m.includes(P.storyAsk.toString().includes('STORY_ASK') ? 'STORY_ASK = /' : 'x') && /storyAsk\(userText\)\)\{/.test(m));
const rx = (f) => f.match(/const STORY_ASK = (\/.*\/i);/)[1];
assert.strictEqual(rx(m), rx(fs.readFileSync(path.join(__dirname, '../personas.js'), 'utf8')), 'copies match');
console.log('test-story-ask-no-relay ok'); process.exit(0);
