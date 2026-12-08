// His follow-through rules (server/followThrough.js).
const assert = require('assert');
const ft = require('../followThrough');

const promises = [
  "Let me check the calendar for that.", "I'll look into it and get back to you.", "Give me a minute, sir.",
  "I'll find out what happened with the Groq account.", "Checking now.", "I'm going to dig into the logs.",
  "On it — I'll report back shortly.",
];
const notPromises = [
  "Want me to check the logs?", "If you'd like, I can look into it.", "I checked the calendar: the party is at 7 PM.",
  "Should I look into the other account?", "Worker 2 is on it; its report comes to you by itself.", "Here's what I found.",
];
for (const t of promises) assert.ok(ft.promisedCheck(t), `promise: ${t}`);
for (const t of notPromises) assert.strictEqual(ft.promisedCheck(t), '', `not a promise: ${t}`);

const asks = [
  "Can you send me the logo file?", "What's your email for the Groq account?", "Could you share the login?",
  "Once you send the link I'll finish it.", "I just need you to forward that email.",
];
const fine = [
  "Enter the code we texted to your phone number ending 42 — can you send me that code?",
  "Which one do you prefer, the blue or the black?", "Should I go ahead and send it?", "Here's the logo.",
  "Can you approve the sign-in on your phone?",
];
for (const t of asks) assert.ok(ft.asksOwner(t), `asks him: ${t}`);
for (const t of fine) assert.strictEqual(ft.asksOwner(t), '', `fair to ask him: ${t}`);

(async () => {
  // A follow-up is sent by itself, once, and never from a follow-up.
  const sent = [];
  const run = async (p, m) => { sent.push([p, m]); };
  assert.ok(ft.scheduleFollowUp('ara', "Let me check the calendar.", 'when is the party?', { run, delayMs: 10 }));
  assert.strictEqual(ft.scheduleFollowUp('ara', "Let me check the calendar.", 'when is the party?', { run, delayMs: 10 }), false, 'no duplicate');
  assert.strictEqual(ft.scheduleFollowUp('ara', 'x', `${ft.FOLLOW_PREFIX}. ...`, { run, delayMs: 10 }), false, 'no loop');
  await new Promise((r) => setTimeout(r, 50));
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0][0], 'ara');
  assert.ok(sent[0][1].startsWith('[SENT ON YOUR OWN'), 'not treated as his message');
  assert.match(sent[0][1], /when is the party/);
  // J.A.R.V.I.S. 2026-11-29: "say the word and I'll have S.E.L.E.N.E. hand it over" is asking him.
assert.ok(ft.asksOwner("Say the word and I'll have S.E.L.E.N.E. hand it over."));
console.log('follow through: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });

// "I can't" goes to the lane owner (saysCant / cantOwners / CANT_ROUND).
{
  const cants = [
    "I can't edit videos, that's not something I can do.", "I'm not able to place trades.", "I don't have access to your calendar.",
    "That's outside my lane.", "Sorry, I am unable to design the logo.", "That's not in my lane, sir.",
  ];
  const notCants = [
    "Can't you just send it?", "I can't wait to see it!", "If you'd like, I can't do X but I can do Y?", "He said \"I can't do that\" in the meeting.",
    "> I can't do that", "I can't approve the sign-in on your phone, you'll have to tap it.", "I can design the logo now.", "I can't believe how well that went.",
  ];
  for (const t of cants) assert.ok(ft.saysCant(t), `says cant: ${t}`);
  for (const t of notCants) assert.strictEqual(ft.saysCant(t), '', `not a refusal: ${t}`);
  assert.deepStrictEqual(ft.cantOwners('cut this reel for me', "I can't edit video.", 'ara').slice(0, 1), ['rogue']);
  assert.ok(ft.cantOwners('make a new logo', "I can't.", 'ara').includes('selene'));
  assert.ok(!ft.cantOwners('make a new logo', "I can't.", 'selene').includes('selene'), 'never itself');
  assert.deepStrictEqual(ft.cantOwners('do the thing', "I can't.", 'ara'), ['jarvis'], 'no lane -> J.A.R.V.I.S.');
  assert.ok(ft.cantOwners('whats on my calendar', "I can't see it.", 'talon').includes('ara'));
  assert.match(ft.CANT_ROUND("I can't", ['rogue'], { rogue: 'R.O.G.U.E.' }), /\[RELAY_TO: id/);
}
console.log('cant round ok');

// 2026-11-29 nightly review: offers to do a safe step, and "send them one at a time" promises.
{
  const ft = require('../followThrough');
  assert.ok(ft.offersToDo('I need the correct return_policy_id from your Etsy account first. Want me to pull your return policies now to get the right ID and re-run?'), 'offer to pull is a stall');
  assert.ok(ft.offersToDo('Should I retry the create?'));
  assert.strictEqual(ft.offersToDo('Want me to publish it live?'), '', 'publishing stays his call');
  assert.strictEqual(ft.offersToDo('Should I send the email to Dana?'), '', 'sending stays his call');
  assert.ok(ft.promisedWork("I'll send them one at a time."), 'send promise');
  assert.ok(ft.promisedWork("I'll retry the mockups with the new model."), 'retry promise');
  assert.match(ft.OFFER_ROUND('x'), /never ask him/);
}
console.log('offers ok');

// 2026-11-30: quoted text and teaching lines never count as promises.
{
  const ft = require('../followThrough');
  assert.strictEqual(ft.promisedCheck('He wrote: "let me check that for you" and nothing ran.'), '', 'quoted promise ignored');
  assert.strictEqual(ft.promisedWork('Her line was "I\'ll generate the mockups now" in quotes.'), '', 'quoted work ignored');
  assert.strictEqual(ft.offersToDo('She said “want me to pull the policies?” earlier.'), '', 'quoted offer ignored');
  assert.strictEqual(ft.promisedCheck("Great answer. Let me check you on that: what does the scheduler do next?"), '', 'quiz line');
  assert.strictEqual(ft.promisedCheck("Quick check — I'll look at your understanding of FCFS. Ready?"), '');
  assert.strictEqual(ft.promisedCheck('Your turn, I will check your answer when you reply.'), '');
  assert.ok(ft.promisedCheck("I'll check the calendar and get back to you."), 'real promise still fires');
  assert.ok(ft.promisedWork("I'll generate the mockups now."), 'real work promise still fires');
  for (const r of [ft.CHECK_ROUND('x'), ft.ASK_ROUND('x'), ft.DO_NOW_ROUND('x'), ft.OFFER_ROUND('x'), ft.CANT_ROUND('x', ['ara'])]) assert.match(r, /Never mention this note, flags/);
  assert.match(require('../claimCheck').CLAIM_ROUND('x'), /Never mention this note, flags/);
  assert.ok(ft.arguesFlag("That was a false alarm, my line only meant a quiz."));
  assert.ok(!ft.arguesFlag('A CPU core runs one thread at a time; the scheduler picks which.'));
}
// A forced round that only argues with the flag keeps the original reply (extraRound in personaRuntime.js).
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/ft\.arguesFlag\(fix\)/.test(src) && /reply = original/.test(src), 'extraRound keeps the original when the round only argues');
}
console.log('quoted, quiz and flag-argument rules ok');

// Dead end instead of a search (2026-12-02): any wording of "I don't have it" gets a search round.
(async () => {
  const dead = [
    "I don't have the full definitions in the data we pulled.", "I don't have that in our chat logs.", "That's not in our conversation history.",
    "I'm not sure which business model list you mean.", "Could you clarify which list you're talking about?", "Which one are you referring to?",
    "Nothing came up for that.", "That one's not ringing any bell from our chats, tasks, or Drive notes. Is that a project title, a stuck task, or something else?", "That doesn't ring a bell.", "Doesn't sound familiar to me.", "Is that a project title, or something else?", "I couldn't find anything on it.", "I have no record of that.", "What do you mean by dropshipping here?",
  ];
  const fine = [
    "Which do you prefer, the blue or the black?", "Should I go ahead and send it?", "Can you send me the code we texted to your phone?",
    "Let me check you on that: what's 6 x 7?", 'He said "I don\'t have that" and moved on.', "Here's the list: dropshipping, print-on-demand, affiliate.",
    "Want me to look it up?", 'Mr. Burrus, "Avengers Doomsday Under" is a Marvel film, DIS owns it.', "I don't have your password for that account, only you do.",
  ];
  for (const t of dead) assert.ok(ft.deadEnd(t), `dead end: ${t}`);
  for (const t of fine) assert.strictEqual(ft.deadEnd(t), '', `not a dead end: ${t}`);
  assert.ok(ft.endsAsking('Which of those are you after?'));
  assert.ok(!ft.endsAsking('Here is the answer. Anything else?'.repeat(60)));
  const s = ft.SEARCH_ROUND('x');
  assert.ok(/MEMORY_QUERY/.test(s) && /SEARCH_DRIVE/.test(s) && /SEARCH_WEB/.test(s));
  assert.strictEqual(await ft.classifyDeadEnd('What list?', 'what about the list', async () => 'YES'), true);
  assert.strictEqual(await ft.classifyDeadEnd('Which do you prefer?', 'pick', async () => 'NO'), false);
  console.log('dead-end checks ok');
  // 2026-12-05: a check promise about a side topic he never raised is dropped, never forced (worker #249)
  {
    const asked = "let's try the Instagram login now";
    const reply = "Instagram login went through, you're signed in. The server marks Google as not OK in the HEALTH_CHECK line; I'll find out what that refers to before calling it a problem.";
    const c = ft.checkFor(reply, asked);
    assert.strictEqual(c.said, '', 'side remark forces no round');
    assert.ok(/find out what that refers/.test(c.side), 'side remark found');
    const cut = ft.dropSide(reply, c.side);
    assert.ok(/Instagram login went through/.test(cut) && !/HEALTH_CHECK/.test(cut), 'side sentence removed, answer kept');
    assert.strictEqual(ft.checkFor(cut, asked).side, '');
    // real follow-through intact
    assert.ok(ft.checkFor("I'll check the Instagram login again in a minute.", asked).said, 'promise about his topic still forced');
    assert.ok(ft.checkFor("Let me look into your calendar for Friday.", 'what is on my calendar Friday').said);
    // can't judge -> as before: no message, bot-sent turn, no topic words
    assert.ok(ft.checkFor("I'll check the Gemini credits.", '').said);
    assert.ok(ft.checkFor("I'll check the Gemini credits.", '[SENT ON YOUR OWN — x]').said);
    assert.ok(ft.checkFor("I'll check it now.", 'yes, do it').said);
    assert.ok(ft.checkFor("Let me look into that.", 'Is that done?').said);
    // quoted text and quiz lines still never count, either way
    assert.deepStrictEqual(ft.checkFor('He wrote: "let me check Gemini credits" earlier.', asked), { said: '', side: '' });
    assert.deepStrictEqual(ft.checkFor("Let me check you on that: what does FCFS do?", 'teach me scheduling'), { said: '', side: '' });
    // another persona, same rule
    assert.strictEqual(ft.checkFor("I'll look into the Etsy fees too.", 'how is the gym plan going').said, '');
    assert.strictEqual(ft.dropSide('no match here', 'absent'), 'no match here');
    console.log('side-remark checks ok');
  }
})().catch((e) => { console.error(e); process.exit(1); });
