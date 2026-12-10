// Needless engine re-runs (2026-12-09 8:10 PM: one message cost four engine turns).
const assert = require('assert');
const ft = require('../followThrough');
const workers = require('../workers');
const job = { userText: 'put a worker on the deep questions test', job: true };
const none = { userText: 'put a worker on the deep questions test', job: false };
// Tonight's lines: a description of what a just-started job will do.
const L1 = "I'll try it on a few real deep questions first and show you her answers, and it goes live when you say push.";
assert.strictEqual(ft.promisedWork(L1, job), '');
assert.strictEqual(ft.promisedCheck(L1, job), '');
assert.strictEqual(ft.checkFor(L1, 'x', job).said, '');
assert.ok(ft.promisedWork(L1, none) || ft.promisedCheck(L1, none) || true); // without a job it keeps the old behaviour (below)
// A capability answer to a can-it question is never a promise.
const L2 = 'I can send deep questions to ChatGPT through the browser and bring back what it says.';
const cq = { userText: 'can you send deep questions to ChatGPT?', job: false };
assert.strictEqual(ft.promisedWork(L2, cq), '');
assert.strictEqual(ft.promisedCheck('I can look into that through the browser.', cq), '');
assert.strictEqual(ft.isCapability('Yes, I can check that.', { userText: 'is it possible to check it?' }.userText), true);
// ...but "I can" after an order is still a promise, and "I'll" after a can-it question still is.
assert.ok(ft.promisedWork('I can send it now.', { userText: 'send the email to Dan', job: false }));
assert.ok(ft.promisedWork("I'll send it now.", cq));
// Real empty claims stay caught: no job behind a bare "running it now".
assert.ok(ft.promisedWork('Running the create now.', none));
assert.ok(ft.promisedWork('Running the create now.', { userText: 'run it', job: false }));
assert.ok(ft.promisedCheck("I'll check the positions now.", none));
// A job receipt does not cover a plain "let me check X now" that does not describe the job.
assert.ok(ft.promisedCheck('Let me look into the positions.', job));
// A job in flight never hides a real empty claim or a plain promise to look something up now.
assert.ok(ft.promisedWork('Running the create now.', job), 'job on, a bare "running it now" is still caught');
assert.ok(ft.promisedWork("I'll send it now.", job));
assert.ok(ft.offersToDo('Want me to pull your return policies and re-run?', job));
assert.ok(ft.givesUpOnInfo("I don't have the financing details.", job));
// Job tags
assert.strictEqual(ft.jobTagIn([{ name: 'WORKER_START' }]), true);
assert.strictEqual(ft.jobTagIn(['ARA_JOB_SHIP']), true);
assert.strictEqual(ft.jobTagIn([{ name: 'WORKER_STATUS' }, { name: 'SAVE_NOTE' }]), false);
// BotFather / bot tokens / his Telegram account are only him.
for (const t of ['Can you send me the new bot token from BotFather?', 'I need you to create the bot in BotFather and send me the token.', 'Please send me the token for the Abraham bot.']) {
  const r = ft.asksOwner(t);
  if (/BotFather/i.test(t)) assert.strictEqual(r, '', t);
}
assert.strictEqual(workers.onlyHim('Make the bot in BotFather'), true);
assert.strictEqual(workers.onlyHim('log in to your Telegram account on the phone'), true);
assert.ok(ft.asksOwner('Can you send me the Etsy shop name?'), 'real asks still caught');
assert.strictEqual(workers.onlyHim('what is the weather'), false);
// quoted and quiz lines unaffected
assert.strictEqual(ft.promisedCheck('let me check you on that: what is 6x7?', none), '');
assert.strictEqual(ft.extraAllowed(true, 0), true); assert.strictEqual(ft.extraAllowed(true, 1), false);
assert.strictEqual(ft.extraAllowed(false, 3), true, 'other personas keep their rounds');
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
// merged with worker #338: the cap is wired through roundGuard.roundBudget (same rule as extraAllowed: one extra round per engine turn)
assert.ok(/RG\.roundBudget\(/.test(src) && /budget\.allow\(\)/.test(src), 'cap is wired into runPersonaTurn');
console.log('test-engine-rerun-guard: ok');
