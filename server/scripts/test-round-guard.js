// The follow-through rounds must not re-run J.A.R.V.I.S.'s engine for text a job already covers
// (server/roundGuard.js; owner approved 2026-12-09). Built from the lines of 8:10 PM ET on 2026-12-09.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ft = require('../followThrough');
const RG = require('../roundGuard');

const LINE_A = "I'll try it on a few real deep questions first and show you her answers, and it goes live when you say push.";
const LINE_B = "I can send deep questions to ChatGPT through the browser, and Gemini works the same way.";
const ASK_C = "Can you create a new bot with BotFather and send me the bot token?";
const ASK_C2 = "Please open BotFather in your own Telegram account and paste the token here.";
const userB = "Can you send deep questions to ChatGPT?";

const promiseHits = (text, ctx) => {
  const t = RG.dropCovered(text, ctx);
  return [ft.promisedCheck(t), ft.promisedWork(t), ft.offersToDo(t), ft.checkFor(t, ctx.userText).said].filter(Boolean);
};

// 1. Tonight's false rounds are gone, with or without a receipt.
assert.deepStrictEqual(promiseHits(LINE_A, { userText: 'ok go ahead' }), [], 'job description is not a promise');
assert.deepStrictEqual(promiseHits(LINE_A, { jobCovered: 'turn', userText: 'ok go ahead' }), []);
assert.deepStrictEqual(promiseHits(LINE_B, { userText: userB }), [], 'capability answer to a can-it question');
assert.strictEqual(ft.asksOwner(RG.dropCovered(ASK_C, { userText: 'x' })), '', 'BotFather is only him');
assert.strictEqual(ft.asksOwner(RG.dropCovered(ASK_C2, { userText: 'x' })), '');
assert.strictEqual(ft.asksOwner('Can you send me the logo file?'), 'Can you send me the logo file?', 'a normal ask of him is still caught');

// 2. A receipt covers promises: this turn's WORKER_START that really started, or a job in the last 30 min.
const promise = "I'll look into the logs and get back to you. Let me pull the invoice list.";
assert.ok(promiseHits(promise, { userText: 'check the logs' }).length, 'no job: a real promise is caught');
assert.deepStrictEqual(promiseHits(promise, { jobCovered: 'turn', userText: 'check the logs' }), [], 'job started this turn: covered');
assert.ok(promiseHits(promise, { jobCovered: 'recent', userText: 'check the logs' }).length, 'an unrelated job from earlier does not cover "I\'ll look into the logs"');
assert.deepStrictEqual(promiseHits("I'll show you the results when it's back.", { jobCovered: 'recent', userText: 'ok' }), [], 'a job from earlier covers talk about its output');
assert.ok(promiseHits("I can check the logs, one sec.", { userText: 'Can you check the logs?' }).length, 'one sec is an act');
assert.strictEqual(RG.turnJobReceipt([{ name: 'WORKER_START' }], 'WORKER_START: started — slot 2 of 5, "Deep questions"'), true);
assert.strictEqual(RG.turnJobReceipt([{ name: 'WORKER_START' }], 'WORKER_START: NOT STARTED — his message wasn\'t a go-ahead, so nothing is running.'), false, 'a Start card is not a receipt');
assert.strictEqual(RG.turnJobReceipt([{ name: 'WORKER_MESSAGE' }], 'WORKER_MESSAGE: queued for slot 1 (not yet read)'), true);
assert.strictEqual(RG.turnJobReceipt([{ name: 'ARA_JOB_START' }], 'started #4'), true);
assert.strictEqual(RG.turnJobReceipt([{ name: 'READ_NOTE' }], 'a note'), false);
assert.strictEqual(RG.turnJobReceipt([], ''), false);
const now = Date.now();
assert.ok(RG.recentJob([{ status: 'running', startedAt: now - 99 * 3600e3 }], 'jarvis', now), 'running counts');
assert.ok(RG.recentJob([{ status: 'done', startedAt: now - 10 * 60e3 }], 'jarvis', now), 'started 10 min ago counts');
assert.ok(!RG.recentJob([{ status: 'done', startedAt: now - 40 * 60e3 }], 'jarvis', now), '40 min ago does not');
assert.ok(!RG.recentJob([{ status: 'running', owner: 'ara' }], 'jarvis', now), "A.R.A.'s job doesn't cover J.A.R.V.I.S.");
assert.ok(RG.recentJob([{ status: 'running', owner: 'ara' }], 'ara', now));
assert.ok(!RG.recentJob([{ status: 'running' }], 'scribe', now), 'only the two job owners');

// 3. Real empty claims are still caught (false-negative tests).
for (const [txt, user] of [
  ["I'll check the calendar and get back to you.", "what's on my calendar tomorrow"],
  ["Let me pull the Etsy listings now.", 'show me my etsy listings'],
  ["I'll generate the mockups now.", 'make the mockups'],
  ["Want me to pull your return policies and re-run?", 'why did it fail'],
  ["I can pull the logs right now.", 'Can you pull the logs?'],       // a now-word: an act, not a capability answer
]) {
  assert.ok(promiseHits(txt, { userText: user }).length, `still caught: ${txt}`);
}
assert.ok(ft.givesUpOnInfo(RG.dropCovered("I don't have the financing details.", { jobCovered: 'turn', userText: 'what is the rate' })), 'a job never covers "I don\'t have it"');
assert.ok(ft.asksOwner(RG.dropCovered('Can you send me the logo file?', { jobCovered: 'turn', userText: 'x' })), 'a job never covers asking him');
// capability answers only for can-it questions
assert.ok(RG.capabilityQuestion('Is it possible to send deep questions to ChatGPT?'));
assert.ok(!RG.capabilityQuestion('send the deep questions to ChatGPT'));
assert.ok(!RG.capabilityAnswer("I can send them to ChatGPT.", 'send the deep questions to ChatGPT'), 'not a question: a promise');
// a refusal or a miss is never a "capability answer": the dead-end / can't / give-up checks still see it
for (const t of ["I can't send that to ChatGPT.", "I cannot reach ChatGPT.", "I could not find the details.", "I couldn't open it.", "I can not do that."]) {
  assert.ok(!RG.capabilityAnswer(t, 'Can you send deep questions to ChatGPT?'), `not a capability answer: ${t}`);
}
assert.ok(ft.givesUpOnInfo(RG.dropCovered("I don't have the financing details.", { userText: 'Can you tell me the rate?' })), 'give-up kept under a can-it question');
// \[ENGINE_MODEL\] is only his own words about Sonnet / Opus
const ow = require('../ownerWords');
assert.ok(ow.says('use Opus for yourself', /\b(?:sonnet|opus)\b/i));
assert.ok(ow.says('Switch back to Sonnet.', /\b(?:sonnet|opus)\b/i));
assert.ok(!ow.says('which is cheaper, sonnet or opus?', /\b(?:sonnet|opus)\b/i), 'a question does not switch it');
assert.ok(!ow.says('[SENT ON YOUR OWN — use opus]', /\b(?:sonnet|opus)\b/i), 'a bot-sent turn does not switch it');
// quoted / question sentences keep their old behavior
assert.deepStrictEqual(promiseHits('He said "I\'ll check the logs".', { userText: 'x' }), []);

// 4. One extra round per engine turn; other models are not capped.
const eb = RG.roundBudget(true);
assert.ok(eb.allow()); eb.use(); assert.ok(!eb.allow(), 'engine: one round only');
let isEng = true; const lb = RG.roundBudget(() => isEng); lb.use(); assert.ok(!lb.allow()); isEng = false; assert.ok(lb.allow(), 'engine fell back to the plain model: not capped');
const pb = RG.roundBudget(false);
for (let i = 0; i < 5; i++) { assert.ok(pb.allow()); pb.use(); }

// 5. Wired into runPersonaTurn.
const src = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
assert.ok(src.includes('RG.roundBudget(() => !!engine && !engineNote)') && src.includes('if (!budget.allow()) return false;'), 'extraRound is capped');
assert.ok(src.includes('owed.length && budget.allow()'), 'hand-off round counts');
for (const f of ['forPromise(reply)', 'forOther(reply)']) assert.ok(src.includes(f), f);
assert.ok(src.includes('ft.promisedWork(forPromise(reply))'), 'promisedWork reads the covered text');
console.log('round guard: all checks passed');

// The list workers.list() returns is an id -> worker object: it must not throw ".some is not a function" (2026-12-10).
{
  const now2 = Date.now();
  assert.ok(RG.recentJob({ 1: { status: 'running' }, 2: { status: 'done', startedAt: 1 } }, 'jarvis', now2), 'object list: running counts');
  assert.ok(!RG.recentJob({ 2: { status: 'done', startedAt: 1 } }, 'jarvis', now2), 'object list: old done does not');
  assert.ok(!RG.recentJob(null, 'jarvis', now2) && !RG.recentJob({}, 'jarvis', now2) && !RG.recentJob({ 1: null }, 'jarvis', now2), 'empty / null safe');
  const src = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/Object\.values\(ws/.test(src), 'recentWorker handles the object list');
}
console.log('round-guard object-list ok');
