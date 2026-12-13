// node server/scripts/test-lane-check.js — the lane check (server/laneCheck.js): a reply that answers another persona's lane
// with nobody from that lane consulted is caught by MEANING (a model judgment, no keywords), gets one round to relay, then a ⚠️ line.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
// Retired 2026-12-11 (personas no longer pull lane owners in on their own): off by default, LANE_CHECK=on runs it.
delete process.env.LANE_CHECK;
if (require('../laneCheck').enabled()) { console.error('lane check must be off by default'); process.exit(1); }
process.env.LANE_CHECK = 'on';
const assert = require('assert');
const fs = require('fs');
const Module = require('module');
let llmCalls = [];
let llmAnswer = '{"lanes":[]}';
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './llm' && parent && /laneCheck\.js$/.test(parent.filename)) return { claudeText: async (sys, msgs, o) => { llmCalls.push({ sys, msgs, o }); if (llmAnswer instanceof Error) throw llmAnswer; return llmAnswer; } };
  if (req === '../laneCheck') return load.call(this, req, parent, ...rest);
  return load.call(this, req, parent, ...rest);
};
const L = require('../laneCheck');
const { ROSTER } = require('../personas');
const names = Object.fromEntries(Object.entries(ROSTER).map(([k, v]) => [k, v.name]));
const REPLY = 'My rate for this should be $85 an hour, and I would price the package at $2,500 flat with a 30% deposit up front.';
const ctx = (o = {}) => ({ persona: 'jarvis', userText: 'what should I charge per hour for the build?', reply: REPLY, consulted: [], ...o });

(async () => {
  // ---- flags: the judge says the reply answers atlas's lane, nobody consulted ----
  llmAnswer = '{"lanes":[{"id":"atlas","said":"$85 an hour, $2,500 flat"}]}';
  let r = await L.judge(ctx());
  assert.deepStrictEqual(r.map((x) => x.id), ['atlas']);
  assert.ok(/85/.test(r[0].said));
  assert.strictEqual(llmCalls.length, 1);
  assert.ok(/WHO OWNS WHAT/.test(llmCalls[0].sys) && /atlas/.test(llmCalls[0].sys), 'the judge gets the real lane map');
  assert.ok(llmCalls[0].o.noGrok && /haiku/.test(llmCalls[0].o.model), 'cheap model, Claude only');
  // fenced / chatty JSON still parses
  llmAnswer = 'Sure:\n```json\n{"lanes":[{"id":"aisha","said":"the contract is void"}]}\n```';
  assert.deepStrictEqual((await L.judge(ctx())).map((x) => x.id), ['aisha']);
  // two lanes at once
  llmAnswer = '{"lanes":[{"id":"atlas","said":"a"},{"id":"talon","said":"b"}]}';
  assert.deepStrictEqual((await L.judge(ctx())).map((x) => x.id), ['atlas', 'talon']);

  // ---- passes: the owner WAS consulted (relayed first, then answered from the result) ----
  llmAnswer = '{"lanes":[{"id":"atlas","said":"$85 an hour"}]}';
  assert.deepStrictEqual(await L.judge(ctx({ consulted: ['atlas'], relayedReplies: 'YOU ASKED A.T.L.A.S.: ...\nA.T.L.A.S. REPLIED: $85 an hour' })), []);
  // consulted another persona only: atlas still flags
  assert.deepStrictEqual((await L.judge(ctx({ consulted: ['sage'] }))).map((x) => x.id), ['atlas']);
  // the persona's own lane never flags itself, even if the model returns it
  llmAnswer = '{"lanes":[{"id":"jarvis","said":"the bug is in server.js"}]}';
  assert.deepStrictEqual(await L.judge(ctx()), []);
  // relay chain members never flag
  llmAnswer = '{"lanes":[{"id":"atlas","said":"x"}]}';
  assert.deepStrictEqual(await L.judge(ctx({ chain: ['atlas'] })), []);
  // the relayed teammate's words reach the judge as sourced information
  await L.judge(ctx({ consulted: ['sage'], relayedReplies: 'S.A.G.E. REPLIED: market rate is $85' }));
  assert.ok(/market rate is \$85/.test(llmCalls[llmCalls.length - 1].msgs[0].content));

  // ---- never a false positive: ordinary conversation, nothing returned ----
  for (const a of ['{"lanes":[]}', '{}', 'NO', '', 'I cannot tell', '{"lanes":"none"}', '{"lanes":[{"id":"nobody","said":"x"}]}', '{"lanes":[{"said":"no id"}]}', 'not json {']) {
    llmAnswer = a;
    assert.deepStrictEqual(await L.judge(ctx({ reply: "Sounds good, I'll look at it after lunch and tell you what I find. Anything else on the build?" })), [], `no flag for: ${a}`);
  }
  // a judge that throws is silent (logged), never a flag and never throws out
  const origErr = console.error; let logged = '';
  console.error = (m) => { logged += m; };
  llmAnswer = new Error('boom');
  assert.deepStrictEqual(await L.judge(ctx()), []);
  console.error = origErr;
  assert.ok(/lane check failed: boom/.test(logged), 'failure logged for the sentinel');
  // the injectable asker works too
  assert.deepStrictEqual((await L.judge(ctx(), { ask: async () => '{"lanes":[{"id":"scout","said":"leads"}]}' })).map((x) => x.id), ['scout']);

  // ---- already covered by promisedHandoffs: a broken promise is that check's, and a relay that went out ends this one ----
  const { promisedHandoffs, handoffNames } = require('../personas');
  assert.ok(promisedHandoffs('Relaying the pricing to Atlas now.', handoffNames(), 'jarvis').includes('atlas'));
  // that promise + the relay really sent => consulted has atlas => this check adds nothing (no double flag)
  llmAnswer = '{"lanes":[{"id":"atlas","said":"pricing"}]}';
  assert.deepStrictEqual(await L.judge(ctx({ reply: 'Relaying the pricing to Atlas now. Rate looks like $85.', consulted: ['atlas'] })), []);

  // ---- eligibility: his own top-level live messages only ----
  assert.ok(L.eligible({ persona: 'jarvis', userText: 'what should I charge?', reply: REPLY }));
  assert.ok(!L.eligible({ persona: 'jarvis', userText: 'what should I charge?', reply: REPLY, topLevel: false }), 'relays / jobs / queued turns');
  assert.ok(!L.eligible({ persona: 'jarvis', userText: '[SENT ON YOUR OWN — a follow-up you promised him', reply: REPLY }), 'bot-sent turns');
  assert.ok(!L.eligible({ persona: 'jarvis', userText: 'q', reply: REPLY, replay: true }), 'fix-verify replays');
  assert.ok(!L.eligible({ persona: 'jarvis', userText: '   ', reply: REPLY }));
  assert.ok(!L.eligible({ persona: 'jarvis', userText: 'hi', reply: 'ok done.' }), 'a one-liner has no room to answer a lane');
  process.env.LANE_CHECK = 'off';
  assert.ok(!L.eligible({ persona: 'jarvis', userText: 'hi', reply: REPLY }), 'LANE_CHECK=off');
  process.env.LANE_CHECK = 'on';

  // ---- the round and the notice ----
  const note = L.LANE_ROUND([{ id: 'atlas', said: '$85 an hour' }], names);
  assert.ok(/A\.T\.L\.A\.S\./.test(note) && /RELAY_TO/.test(note) && /Never mention this note/.test(note));
  assert.ok(/not consulted/.test(L.noticeLine([{ id: 'atlas' }], names)));

  // false-positive guards are in the judge's instructions: lessons and recorded facts are not lane answers
  assert.ok(/teaching or explaining general knowledge/.test(L.SYSTEM('r', 's')) && /already on record/.test(L.SYSTEM('r', 's')));

  // ---- no keyword detection anywhere in the module (owner's 2026-12-07 rule) ----
  const src = fs.readFileSync(require.resolve('../laneCheck'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/LANES\b/.test(src), 'does not use the keyword LANES table');
  assert.ok(!/\.test\(\s*(userText|reply|text)\b/.test(src), 'no regex test on the reply or his words');

  // ---- wiring: the runtime and the app route call it, after the hand-off round and before the claim check ----
  const rt = fs.readFileSync(require.resolve('../personaRuntime'), 'utf8');
  const i = rt.indexOf("require('./laneCheck')");
  assert.ok(i > rt.indexOf('const unsentOrdered') && i < rt.indexOf("require('./claimCheck')"), 'ordered between the hand-off round and the claim check');
  assert.ok(/laneNotice\) fx\.warnings\.push/.test(rt), 'the ⚠️ line reaches the reply');
  assert.ok(/topLevel: cantEligible/.test(rt), 'his own top-level messages only');
  assert.ok(/lc\.eligible\(\{ persona, userText, reply: stripCues\(stripTags\(reply\)\), replay: !!replay/.test(rt), 'replays skipped');

  // ---- the app path (/shared/follow): relayed replies trusted, flagged ones get the round / notice ----
  llmCalls = [];
  const shared = require('../routes/shared');
  const ft = { enabled: () => true };
  shared._setDeps({ ft, runtime: { recentWorker: async () => false }, follow: () => ({}) });
  llmAnswer = '{"lanes":[{"id":"atlas","said":"$85 an hour"}]}';
  let o = await shared.followClaims('jarvis', REPLY, 'what should I charge?', false, []);
  assert.ok(/RELAY_TO/.test(o.claim) && /A\.T\.L\.A\.S\./.test(o.claim), 'app: not final -> a round to relay');
  o = await shared.followClaims('jarvis', REPLY, 'what should I charge?', true, []);
  assert.ok(/not consulted/.test(o.notice), 'app: final -> a notice');
  llmCalls = [];
  o = await shared.followClaims('jarvis', REPLY, 'what should I charge?', false, ['RELAY_TO']);
  assert.ok(!o.claim && !o.notice && llmCalls.length === 0, 'app: a reply with a RELAY_TO is trusted and costs no call');
  o = await shared.followClaims('jarvis', REPLY, 'what should I charge?', false, null);
  assert.ok(!o.claim && !o.notice, 'old APKs send no tags: skipped');
  llmAnswer = '{"lanes":[]}';
  o = await shared.followClaims('ara', REPLY, 'chat', false, []);
  assert.ok(!o.claim && !o.notice, 'app: ordinary talk passes');
  console.log('lane check: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
