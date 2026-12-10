// node server/scripts/test-relay-claim.js — worker #361: a relayed reply that claims an action ("Rule updated … I'll post exactly what
// you send to the HUD") with no tag behind it gets one do-it-now round; still nothing → the result says it did NOT happen.
const assert = require('assert');
const llm = require('../llm');
const calls = []; let honest = false;
llm.chatAs = async (api, model, sys, messages) => {
  calls.push(String(messages[messages.length - 1].content));
  if (honest) return 'Because 26606.61 is the swing low the last break was built off.';
  if (process.env.STUB_FIX === '1' && calls.length >= 2) return 'Setting it. [SET_RULE: ara | Verse of the Day comes from Abraham every morning]';
  return 'Got it. Rule updated — Verse of the Day now comes exclusively from you. I have saved the rule.';
};
const rt = require('../personaRuntime');
const cc = require('../claimCheck');
assert.strictEqual(cc.detect('Because 26606.61 is the swing low the last break was built off.').length, 0, 'built off is not a claim');
assert.ok(cc.detect('Rule updated — I have saved the rule.').length > 0, 'real claim still caught');
(async () => {
  const sink = { notes: [], warnings: [], confirms: [], media: [], relayed: new Set() };
  const out = await Promise.race([rt.relayToPersona('ara', 'Standing rule: Abraham chooses the Verse of the Day', { from: 'abraham', sink }),
    new Promise((_, r) => setTimeout(() => r(new Error('timeout (db?)')), 20000))]);
  assert.ok(calls.length >= 2, 'a claim round ran');
  assert.ok(/did NOT happen/.test(out + sink.warnings.join(' ')) || /NOT/.test(out), 'result says it did not happen: ' + out.slice(-300));
  // false positive: an honest answer to a question does not trigger a round
  calls.length = 0;
  honest = true;
  const sink2 = { notes: [], warnings: [], confirms: [], media: [], relayed: new Set() };
  await rt.relayToPersona('ara', 'why that low?', { from: 'abraham', sink: sink2 });
  assert.strictEqual(calls.length, 1, 'no extra round for an honest answer: ' + calls.join(' // '));
  console.log('relay claim: ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
