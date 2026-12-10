// The "agree first" gate on [WORKER_START] (server/workers.js ownerGo / startGate).
const assert = require('assert');
const workers = require('../workers');
const go = [
  'go', 'yes do it', 'Ok go ahead', 'fix it', 'put a worker on it', 'Make me a logo for Empire Digital',
  'build the quiz feature', 'sign me up for groq', 'can you set up the groq account', 'Retry the Groq sign up', 'sounds good',
  'i nee to verbaly be able to pin message to chat', 'I need to be able to pin messages', 'i want to be able to see the board',
];
const no = [
  'the groq sign up keeps failing', 'why did the worker fail?', 'Jarvis keeps coming back to me',
  'what do you think is wrong', 'is the server down?', '[SENT ON YOUR OWN, 3:00 PM ET — not a reply to him] x', '',
  '[The server restarted] carry on',
  'I need to know why it failed', 'i want to understand this', 'why do I need to be able to pin?', 'I need to be able to pin, but hold on',
];
for (const t of go) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);
for (const t of no) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);
// Owner, 2026-11-26: "try the sign up again" said any way he says it starts at once.
for (const t of ['Jarvis, try the sign up again', 'tell him to try the sign up again', 'have the worker try again', 'Alright Jarvis. Try the sign up again', 'give the groq signup another shot', 'okay so try it one more time']) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);
for (const t of ['why did it try again?', 'Jarvis why is the sign up failing', 'so what happened with the sign up']) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);

// Owner, 2026-11-28: "also remove selens emotions…" and "I want you to leave out briefs…" were not a go.
for (const t of ['also remove selens emotions and everything from her voice.', "I want you to leave out briefs and anything passed on into A.R.A.'s chat, only my conversation with her.", 'Remove Selene\'s emotions', 'and also switch it off']) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);

// Worker #171: a hold is not a go; a refusal plus an order is.
for (const t of ["i dont want a grok voice give her a girl android voice.", "I don't want that, switch her to a female voice"]) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);
for (const t of ["let's implement everything except the last one. Actually, do some research before we do that. Is there anything like Ponytail that gives us lower cost?", 'hold on, do it later', 'go, but not yet', "don't start anything"]) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);
for (const t of ['I don\'t want to pay for that, why is it charged?', 'I do not want to lose it']) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);
// Owner, 2026-11-30 9:10/9:11 PM ET: "continue that one" / "Continue the job" was refused as a go.
for (const t of ['continue that one', 'Continue the job', 'continue', 'carry on', 'keep going', 'Resume', 'proceed', 'Jarvis, continue the job', 'ok continue that one.', 'tell him to continue the job', 'carry on with it', 'Continue the job!']) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);
for (const t of ['should we continue?', 'continue explaining', 'continue the story about the war', 'do we continue with it?', 'when will it resume?', 'resume the conversation about my taxes']) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);

const firstDone = (async () => {
  const rows = [];
  workers._setDeps({ query: async (sql, args) => { if (/FROM tg_messages/.test(sql)) return { rows: [] }; rows.push(args); return { rows: [] }; }, judge: async () => 'NO' });
  let g = await workers.startGate('code | Fix the Groq link | do the thing', { asked: 'groq keeps failing', depth: 0 });
  assert.strictEqual(g.run, false);
  assert.ok(/NOT STARTED/.test(g.text));
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0][2], 'worker_start');
  assert.ok(/Fix the Groq link/.test(rows[0][3]));
  g = await workers.startGate('code | x | y', { asked: 'go', depth: 0 });
  assert.strictEqual(g.run, true);
  g = await workers.startGate('code | x | y', { asked: 'go', depth: 1 });
  assert.strictEqual(g.run, false, 'a relay is never his go');
  console.log('test-worker-gate: ok');
})().catch((e) => { console.error(e); process.exit(1); });

// Only-him stops vs ones the worker settles itself.
{
  const w = require('../workers');
  for (const q of ['Enter the code we texted to your phone number ending 42', 'Approve the sign-in on your phone', 'Add a credit card to continue', 'Should I submit the order?'])
    assert.strictEqual(w.onlyHim(q), true, q);
  for (const q of ['Which account name should I use?', 'What password should the new account have?', 'Pick a plan: Free or Dev?', 'The page asks for an organization name'])
    assert.strictEqual(w.onlyHim(q), false, q);
  console.log('test-worker-gate: only-him ok');
}

// Worker #194 (2026-12-03): a go the regex misses gets one Claude yes/no against J.A.R.V.I.S.'s previous reply.
firstDone.then(async () => {
  const calls = [];
  let answer = 'YES', boom = false, prev = 'I think T.A.L.O.N.\'s switch is stuck off. I\'d put a worker on it: fix the switch and turn trading on. Want that?';
  workers._setDeps({
    query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows: prev === null ? [] : [{ content: prev }] } : { rows: [] }),
    judge: async (sys, user) => { calls.push(user); if (boom) throw new Error('claude down'); return answer; },
  });
  const t1 = "I already told you about these phrases. Clearly, I want T.A.L.O.N. turned on. We have to understand what I am saying. I need smart A.I., not retarded A.I.";
  // (the original t2, 'i nee to verbaly be able to pin message to chat', is now a regex go via worker #192's NEED rule, so the judge cases use a phrase the regex still misses.)
  assert.strictEqual(workers.ownerGo('i nee to verbaly be able to pin message to chat'), true, 'NEED rule catches the stated capability');
  const t2 = 'Clearly pinning has to work in Telegram, I already told you that twice.';
  assert.strictEqual(workers.ownerGo(t1), false, 'regex alone still misses it (fast path unchanged)');
  for (const t of [t1, t2]) {
    calls.length = 0;
    const g = await workers.startGate('code | x | y', { asked: t, depth: 0 });
    assert.strictEqual(g.run, true, `intent check should make this a go: ${t}`);
    assert.ok(calls.length === 1 && calls[0].includes(t.slice(0, 30)) && /T\.A\.L\.O\.N\.'s switch is stuck/.test(calls[0]), 'judge gets his words and J.A.R.V.I.S.\'s previous reply');
  }
  // Regex fast path never calls the model.
  calls.length = 0;
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'go', depth: 0 })).run, true);
  assert.strictEqual(calls.length, 0, 'no model call when the regex already says go');
  // Model says NO / unsure / garbage / fails: Start card exactly as before.
  const cases = [['NO', false], ['I am not sure', false], ['', false], [null, false], ['yes', true]];
  for (const [a, want] of cases) {
    answer = a;
    const g = await workers.startGate('code | Fix it | z', { asked: t2, depth: 0 });
    assert.strictEqual(g.run, want, `answer ${a}`);
    if (!want) { assert.ok(g.confirm && /NOT STARTED/.test(g.text), 'Start card kept'); }
  }
  answer = 'YES';
  const errs = []; const oe = console.error; console.error = (m) => errs.push(String(m));
  boom = true;
  let g = await workers.startGate('code | x | y', { asked: t2, depth: 0 });
  assert.strictEqual(g.run, false, 'failed check keeps the Start card');
  assert.ok(g.confirm);
  assert.ok(errs.some((m) => /^worker gate failed: claude down/.test(m)), 'failure is logged as "worker gate failed: why"');
  boom = false; console.error = oe;
  // Never asks the model (so never a go) for: relays, replays, bot-sent turns, holds, empty, possibility questions.
  calls.length = 0;
  const blocked = [
    ['code | x | y', { asked: t2, depth: 1 }],
    ['code | x | y', { asked: t2, depth: 0, replay: true }],
    ['code | x | y', { asked: '[SENT ON YOUR OWN, 3:00 PM ET — not a reply to him] I need X done', depth: 0 }],
    ['code | x | y', { asked: '[The server restarted] I need X', depth: 0 }],
    ['code | x | y', { asked: 'hold on, I need to think first', depth: 0 }],
    ['code | x | y', { asked: '', depth: 0 }],
    ['code | x | y', { asked: 'can it pin messages to the chat?', depth: 0 }],
    ['code | x | y', { asked: 'is it possible to turn on Talon from here?', depth: 0 }],
  ];
  for (const [a, o] of blocked) { const r = await workers.startGate(a, o); assert.strictEqual(r.run, false, JSON.stringify(o)); }
  assert.strictEqual(calls.length, 0, 'the model is not even asked for those');
  // Questions / problem reports the regex rejects reach the judge, which says NO: Start card.
  answer = 'NO';
  for (const t of ['what do we have waiting to push', "what's wrong with the pin feature", 'Talon keeps being off', 'no, not that one']) {
    const r = await workers.startGate('code | x | y', { asked: t, depth: 0 });
    assert.strictEqual(r.run, false, t);
  }
  // No previous reply on record: still asks (a direct order needs none) and carries "(none)".
  answer = 'YES'; prev = null; calls.length = 0;
  assert.strictEqual((await workers.startGate('code | x | y', { asked: t1, depth: 0 })).run, true);
  assert.ok(/\(none\)/.test(calls[0]));
  console.log('test-worker-gate: intent check ok');
}).catch((e) => { console.error(e); process.exit(1); });

// 2026-12-09 8:26 PM ET: "All four" (reply to J.A.R.V.I.S.'s four-fix offer) wasn't a go.
for (const t of ['All four', 'all four.', 'Yes, all four', 'both', 'All of them', 'everything', 'ok all of them please']) assert.strictEqual(workers.ownerGo(t), true, `should be a go: ${t}`);
for (const t of ['all four are wrong', 'all of them failed?', 'both of them are broken', 'everything is down', 'wait, all four?', 'hold on, all four']) assert.strictEqual(workers.ownerGo(t), false, `should not be a go: ${t}`);
firstDone.then(() => new Promise((r) => setTimeout(r, 1500))).then(async () => {
  // The judge sees the message he replied to (an older one, with other replies in between) and the TAIL of long replies.
  let seen = '';
  const offer = 'x'.repeat(5000) + ' Want me to start all four fixes?';
  workers._setDeps({ query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows: [{ content: 'Saved the token.' }, { content: offer }] } : { rows: [] }), judge: async (sys, user) => { seen = user; return /Want me to start all four/.test(user) ? 'YES' : 'NO'; } });
  const g = await workers.startGate('code | Cut usage | task', { asked: '[HE IS REPLYING TO YOUR MESSAGE from Wed 8:20 PM ET (telegram message 6516): "Here\'s how I\'d fix it: 1. a 2. b. Want me to start all four?". What he says next is about THAT message, not whatever came in after it.] The four of them, whatever you think is best', depth: 0 });
  assert.strictEqual(g.run, true, 'intent check should see the offer');
  assert.ok(/(?:replying to \(his answer is about THIS\)|HE REPLIED TO THIS MESSAGE[^\n]*)[\s\S]*Here's how I'd fix it/.test(seen), 'quoted message passed to judge');
  assert.ok(seen.includes('Want me to start all four'), 'tail of a long reply kept');
  console.log('worker gate: all-four / reply-to context ok');
}).catch((e) => { console.error(e); process.exit(1); });
