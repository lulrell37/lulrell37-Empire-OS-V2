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

(async () => {
  const rows = [];
  workers._setDeps({ query: async (sql, args) => { rows.push(args); return { rows: [] }; } });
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
