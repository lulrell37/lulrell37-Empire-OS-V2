// node server/scripts/test-delegation.js
const assert = require('assert');
const dg = require('../delegation');
const { handoffNames } = require('../personas');
const N = handoffNames();
const del = (t, self = 'ara') => dg.delegations(t, N, self);
const ord = (t, self = 'ara') => dg.orderedTo(t, N, self);

// her promises (2026-12-07 8:08 PM: "I'll have Scribe redo it")
assert.deepStrictEqual(del("Got it. Scrap the soft movie-scene version. I'll have Scribe redo it with a harder approach."), ['scribe']);
assert.deepStrictEqual(del("I'll have Jarvis push the rest."), ['jarvis']);
assert.deepStrictEqual(del("Getting S.C.R.I.B.E. on it now."), ['scribe']);
assert.deepStrictEqual(del("I'm going to get Atlas to pull the numbers."), ['atlas']);
// false positives
for (const t of ['Want me to have Scribe redo it?', "I won't have Scribe redo it.", 'Scribe will have it by noon.', 'If I have Scribe redo it, it takes an hour.',
  'He said "I\'ll have Scribe redo it" earlier.', "I'll have a look at the calendar.", 'You should have Scribe redo it.', "I'll have to ask Scribe first."]) assert.deepStrictEqual(del(t), [], t);
assert.deepStrictEqual(del("I'll have A.R.A. do it", 'ara'), [], 'never herself');
for (const t of ["I'll have Scribe's notes ready.", "I'll get Jarvis's answer.", "I'll get Scribe\u2019s script."]) assert.deepStrictEqual(del(t), [], t);
assert.deepStrictEqual(ord("Tell Scribe's team hi").ids, [], 'possessive is not the persona');

// his orders
assert.deepStrictEqual(ord("Tell H.A.V.E.N. I'll eat when the work's done.").ids, ['haven']);
assert.deepStrictEqual(ord("Ara, tell Haven I'll eat when the work's done.").ids, ['haven']);
assert.deepStrictEqual(ord('Have Scribe redo it.').ids, ['scribe']);
assert.deepStrictEqual(ord('Get Jarvis to push the rest').ids, ['jarvis']);
assert.deepStrictEqual(ord('Let Talon know to stand down.').ids, ['talon']);
assert.deepStrictEqual(ord('Can you tell Stephanie to pause the drills?').ids, ['stephanie']);
assert.deepStrictEqual(ord('Please ask Atlas where the money went. Also tell Haven I ate.').ids.sort(), ['atlas', 'haven']);
assert.strictEqual(ord('Tell him to push the rest.').pronoun, true, 'pronoun order resolves to the last pass-off');
assert.deepStrictEqual(ord('Tell him to push the rest.').ids, []);
// must NOT fire: questions, negations, reports, conditionals, quotes, talk about them, himself
for (const t of ["Don't tell Haven.", 'Did you tell Haven?', 'Should I tell Haven I ate?', 'I told Haven already.', 'If you tell Scribe, he will redo it.',
  'What did Haven say?', 'Haven told me to eat.', 'He said "tell Haven" earlier.', 'Tell me what Jarvis said.', 'Never ask Atlas about that.', 'I have Scribe on my phone.',
  "Why did you tell Talon that?", 'Do you want me to ask Atlas?']) assert.deepStrictEqual(ord(t).ids, [], t);
assert.strictEqual(ord("Don't tell him anything.").pronoun, false);
assert.strictEqual(ord('Did you tell him?').pronoun, false);
assert.deepStrictEqual(ord('Tell A.R.A. to wait', 'ara').ids, [], 'never herself');

// his words vs bot turns and the reply lead-in
assert.strictEqual(dg.countsAsHis('[SENT ON YOUR OWN — a follow-up] tell Haven hi'), false);
assert.strictEqual(dg.countsAsHis('[The server restarted] tell Haven'), false);
assert.strictEqual(dg.countsAsHis('x'.repeat(2000)), true, 'he dictates long messages: they are his'); assert.strictEqual(dg.countsAsHis('x'.repeat(13000)), false);
const lead = '[HE IS REPLYING TO YOUR MESSAGE from Sat 7:00 PM ET (telegram message 1): "tell Haven to scream". What he says next is about THAT message, not whatever came in after it.]\nOkay.';
assert.strictEqual(dg.userBody(lead), 'Okay.');
assert.strictEqual(dg.countsAsHis(lead), true);
assert.deepStrictEqual(ord(dg.userBody(lead)).ids, [], "her quoted words are never his order");
assert.deepStrictEqual(ord(dg.userBody(lead.replace('Okay.', 'Tell Haven I ate.'))).ids, ['haven']);

// last pass-off resolves "him"
(async () => {
  const rows = [{ content: '[SENT ON YOUR OWN, Mon 9:00 PM ET — not a reply to him]\nJ.A.R.V.I.S. → A.R.A.: the fix is live', ts: 1 }];
  const who = await dg.lastPassedFrom({ db: { query: async () => ({ rows }) }, passedFrom: (b) => (/J\.A\.R\.V\.I\.S\./.test(b) ? 'jarvis' : null) });
  assert.strictEqual(who, 'jarvis');
  assert.strictEqual(await dg.lastPassedFrom({ db: { query: async () => { throw new Error('db down'); } } }), null, 'a failed read never throws');
  console.log('delegation tests passed');
})();

// "tell him / her", no name: read by meaning (owner, 2026-12-19)
(async () => {
  const J = require('../intentJudge'), P = require('../personas'); let say = 'SCRIBE', n = 0, seen = '';
  J._setAsk(async (sys, user) => { n++; seen = user; if (say === 'down') throw new Error('down'); return say; });
  const h = [{ role: 'assistant', content: 'The new script is in.' }];
  assert.strictEqual(await dg.whoFor('tel him to make it shorter', h), 'scribe'); assert.ok(seen.includes('The new script is in.') && seen.includes('tel him'));
  say = 'NONE'; assert.strictEqual(await dg.whoFor('tell her I love her', h), '');
  say = 'down'; const e = console.error; console.error = () => {}; assert.strictEqual(await dg.whoFor('tell him to redo that', h), null, 'failed read = the old guess'); console.error = e;
  n = 0; assert.strictEqual(await dg.whoFor('what time is it', h), ''); assert.strictEqual(await dg.whoFor('[SENT ON YOUR OWN — x] tell him', h), ''); assert.strictEqual(n, 0, 'no call without him / her, or for a bot turn');
  assert.ok(P.relayAllowed('Tell him to use what Sage found', 'scribe', 'ara', 'x'), 'a name inside the order does not block it');
  assert.ok(!P.relayAllowed("all I asked for is Sage's research", 'atlas', 'ara', 'x')); assert.ok(!P.relayAllowed("don't tell him yet", 'scribe', 'ara', 'x'));
})().catch((e) => { console.error(e); process.exit(1); });

// prompt rules
(async () => {
  const { CONTINUITY } = require('../personaRuntime');
  assert(/BARE follow-up/.test(CONTINUITY) && /states its own request/.test(CONTINUITY), 'continuity: his own request beats the newest alert');
  assert(/"what happened\?"/.test(CONTINUITY), 'bare follow-ups still read as about the alert');
  const Q = require('../stephanieQuiz');
  assert.strictEqual(typeof Q.araDrillBlock, 'function');
  console.log('prompt rule tests passed');
})();
