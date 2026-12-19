// The "agree first" gate on [WORKER_START] (server/workers.js ownerGo / startGate).
// Since 2026-12-11 (Build Scope: no phrase-matching for his intent) every go is judged by MEANING: one model call
// (`intentVerdict`) per message, no keyword fast path. The model is faked here (deps.judge), standing in for its answer;
// what's tested is that every message of his reaches the judgment with its context, that the verdict decides, and
// that what code still decides (bot-sent turns, relays, empty text, failures) holds.
const assert = require('assert');
const workers = require('../workers');

// Messages from his real chats, with the answer the model should give. They used to be phrase-regex cases.
const GO = [
  'go', 'yes do it', 'Ok go ahead', 'fix it', 'put a worker on it', 'Make me a logo for Empire Digital',
  'build the quiz feature', 'sign me up for groq', 'can you set up the groq account', 'Retry the Groq sign up', 'sounds good',
  'i nee to verbaly be able to pin message to chat', 'I need to be able to pin messages', 'Jarvis, try the sign up again',
  'tell him to try the sign up again', 'also remove selens emotions and everything from her voice.', "i dont want a grok voice give her a girl android voice.",
  'continue that one', 'Continue the job', 'All four', 'Yes, all four',
  "I already told you about these phrases. Clearly, I want T.A.L.O.N. turned on. We have to understand what I am saying. I need smart A.I., not retarded A.I.",
];
const NO = [
  'the groq sign up keeps failing', 'why did the worker fail?', 'what do you think is wrong', 'is the server down?',
  'I need to know why it failed', 'why do I need to be able to pin?', 'I need to be able to pin, but hold on',
  "let's implement everything except the last one. Actually, do some research before we do that.", 'hold on, do it later',
  "don't start anything", 'should we continue?', 'continue the story about the war', 'all four are wrong', 'wait, all four?',
];
const truth = new Map([...GO.map((t) => [t, 'YES']), ...NO.map((t) => [t, 'NO'])]);
const msgOf = (user) => (String(user).match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || [])[1];

(async () => {
  const calls = [];
  const rows = [];
  const prev = "I think T.A.L.O.N.'s switch is stuck off. I'd put a worker on it: fix the switch and turn trading on. Want that?";
  workers._setDeps({
    query: async (sql, args) => { if (/FROM tg_messages/.test(sql)) return { rows: [{ content: prev }] }; rows.push(args); return { rows: [] }; },
    judge: async (sys, user) => { calls.push({ sys, user }); return truth.get(msgOf(user)) || 'NO'; },
  });

  // Every message is judged (one call each), and the verdict is what decides: no phrase list overrides it either way.
  for (const t of [...GO, ...NO]) {
    calls.length = 0;
    const g = await workers.startGate('code | x | y', { asked: t, depth: 0 });
    assert.strictEqual(g.run, truth.get(t) === 'YES', t);
    assert.strictEqual(calls.filter((c) => c.sys !== workers.ORDER_SYSTEM).length, 1, `judged once: ${t}`); // a not-a-go also gets the "did he order it earlier" look
    assert.ok(calls[0].user.includes(t) && /T\.A\.L\.O\.N\.'s switch is stuck/.test(calls[0].user), 'judge gets his words and the recent replies');
    assert.ok(/by MEANING, never by keywords/.test(calls[0].sys));
  }
  assert.strictEqual(await workers.ownerGo('go'), true, 'ownerGo is the same judgment (async)');
  assert.strictEqual(await workers.ownerGo('why did the worker fail?'), false);
  assert.strictEqual(workers.goWords, undefined, 'no phrase fast path left');
  assert.strictEqual(workers.bareYesToHisQuestion, undefined);

  // Not a go: the Start card, with the task in it.
  rows.length = 0;
  let g = await workers.startGate('code | Fix the Groq link | do the thing', { asked: 'the groq sign up keeps failing', depth: 0 });
  assert.strictEqual(g.run, false); assert.ok(/NOT STARTED/.test(g.text) && g.confirm);
  assert.strictEqual(rows.length, 1); assert.strictEqual(rows[0][2], 'worker_start'); assert.ok(/Fix the Groq link/.test(rows[0][3]));

  // Handed over by a teammate: judged on whether HE ordered it, never the "is this message a go" question.
  calls.length = 0;
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'go', depth: 1 })).run, false);
  assert.deepStrictEqual(calls.map((c) => c.sys === workers.ORDER_SYSTEM), [true]);
  // Never asks the model (so never a go): bot-sent turns, wake-ups, empty, pasted documents.
  calls.length = 0;
  for (const o of [
    { asked: '[SENT ON YOUR OWN, 3:00 PM ET — not a reply to him] I need X done', depth: 0 },
    { asked: '[The server restarted] carry on', depth: 0 },
    { asked: '', depth: 0 },
  ]) assert.strictEqual((await workers.startGate('code | x | y', o)).run, false, JSON.stringify(o).slice(0, 80));
  assert.strictEqual(calls.length, 0, 'the model is not asked for those');
  assert.strictEqual(await workers.ownerGo('[SENT ON YOUR OWN, 3 PM] go'), false);

  // The other verdicts: unsure, a yes to his own question, a can-it question. None starts anything or makes a card.
  const one = (label) => { workers._setDeps({ query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows: [{ content: prev }] } : { rows: [] }), judge: async () => label }); };
  one('UNSURE'); g = await workers.startGate('code | x | y', { asked: 'the first two', depth: 0 });
  assert.ok(!g.run && !g.confirm && /ONE short question/.test(g.text));
  one('ANSWERED'); g = await workers.startGate('code | x | y', { asked: 'Yes', depth: 0 });
  assert.ok(!g.run && !g.confirm && /answered your LAST question/.test(g.text));
  one('POSSIBLE'); g = await workers.startGate('code | x | y', { asked: 'can it pin messages to the chat?', depth: 0 });
  assert.ok(!g.run && !g.confirm && /only asked whether something is possible/.test(g.text));
  one('POSSIBLE'); g = await workers.startGate('code | x | y', { asked: 'can it pin messages?', depth: 0, owner: 'ara' });
  assert.ok(/ARA_JOB_START: NOT STARTED/.test(g.text));
  // Garbage / empty answers are not a go.
  for (const a of ['I am not sure', '', null]) { one(a); assert.strictEqual((await workers.startGate('code | x | y', { asked: 'fix it', depth: 0 })).run, false, String(a)); }

  // The model unavailable: no go, the Start card as before, logged for the sentinel.
  workers._setDeps({ query: async () => ({ rows: [] }), judge: async () => { throw new Error('claude down'); } });
  const errs = []; const oe = console.error; console.error = (m) => errs.push(String(m));
  g = await workers.startGate('code | x | y', { asked: 'fix it', depth: 0 });
  console.error = oe;
  assert.strictEqual(g.run, false); assert.ok(g.confirm);
  assert.ok(errs.some((m) => /^worker gate failed: claude down/.test(m)), 'failure is logged as "worker gate failed: why"');

  // No previous reply on record: still asks (a direct order needs none) and carries "(none)".
  const seen = [];
  workers._setDeps({ query: async () => ({ rows: [] }), judge: async (s, u) => { seen.push(u); return 'YES'; } });
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'Make me a logo', depth: 0 })).run, true);
  assert.ok(/\(none\)/.test(seen[0]));

  // Through the shared intentJudge (no deps.judge): the real call path, faked at the model.
  const fi = require('./fake-intent').install({ 'go gate': { 'All four.': 'YES', 'all four are wrong': 'NO' } });
  workers._setDeps({ query: async () => ({ rows: [] }) });
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'All four.', depth: 0 })).run, true);
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'all four are wrong', depth: 0 })).run, false);
  fi.down = true; require('../intentJudge')._clear();
  assert.strictEqual((await workers.startGate('code | x | y', { asked: 'All four.', depth: 0 })).run, false, 'model down: no go');
  console.log('test-worker-gate: ok');

  // Only-him stops vs ones the worker settles itself (not an intent judgment: what a browser stop asks for).
  for (const q of ['Enter the code we texted to your phone number ending 42', 'Approve the sign-in on your phone', 'Add a credit card to continue', 'Should I submit the order?'])
    assert.strictEqual(workers.onlyHim(q), true, q);
  for (const q of ['Which account name should I use?', 'What password should the new account have?', 'Pick a plan: Free or Dev?', 'The page asks for an organization name'])
    assert.strictEqual(workers.onlyHim(q), false, q);
  console.log('test-worker-gate: only-him ok');

  // 2026-12-09: the judge sees the message he replied to (an older one, with other replies in between) and the TAIL of long replies.
  let user = '';
  const offer = 'x'.repeat(5000) + ' Want me to start all four fixes?';
  workers._setDeps({ query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows: [{ content: 'Saved the token.' }, { content: offer }] } : { rows: [] }), judge: async (sys, u) => { user = u; return /Want me to start all four/.test(u) ? 'YES' : 'NO'; } });
  g = await workers.startGate('code | Cut usage | task', { asked: '[HE IS REPLYING TO YOUR MESSAGE from Wed 8:20 PM ET (telegram message 6516): "Here\'s how I\'d fix it: 1. a 2. b. Want me to start all four?". What he says next is about THAT message, not whatever came in after it.] The four of them, whatever you think is best', depth: 0 });
  assert.strictEqual(g.run, true, 'intent check should see the offer');
  assert.ok(/HE REPLIED TO THIS MESSAGE[^\n]*[\s\S]*Here's how I'd fix it/.test(user), 'quoted message passed to judge');
  assert.ok(user.includes('Want me to start all four'), 'tail of a long reply kept');
  console.log('worker gate: all-four / reply-to context ok');
})().catch((e) => { console.error(e); process.exit(1); });
