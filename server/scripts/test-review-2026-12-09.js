// Review of Dec 7-9 chats (worker #332): stray Yes opener, unlooked store prices, tag-only replies, standing rules saved by code,
// a drill set she wrote herself, pinned rules. Run: node server/scripts/test-review-2026-12-09.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ft = require('../followThrough');
const sr = require('../standingRule');
const sq = require('../stephanieQuiz');
(async () => {
  // A. stray Yes
  const cut = (u, r) => ft.stripStrayYes(u, r);
  assert.strictEqual(cut('have ara change it', 'Yes. A.R.A. swapped today\'s entry to hand-eye drills.'), 'A.R.A. swapped today\'s entry to hand-eye drills.');
  assert.strictEqual(cut('Make those adjustments.', 'Yes — adjusting the list and plan now with your exact changes.'), 'Adjusting the list and plan now with your exact changes.');
  const keep = (u, r) => assert.strictEqual(cut(u, r), r, `must keep: ${u}`);
  keep('Does Atlas think I missed the entry?', 'Yes. She thinks you missed the clean entry.');
  keep('Is that everything', 'Yes. Nothing else is queued.');
  keep('Stephanie, is that right?', 'Yes. That is right.');
  keep('Yes.', 'Yes, going ahead with that now.');            // he said yes: hers is not stray
  keep('Okay, that works, right', 'Yes. It works.');
  keep('[SENT ON YOUR OWN — x]', 'Yes. Hello there friend.'); // bot-sent turn untouched
  keep('have ara change it', 'Yes.');                         // nothing left to say: keep the whole reply
  keep('Send the email to Bob', 'No. I can\'t send email from this chat, ask A.R.A. instead.'); // a No is a refusal: kept
  keep('Can you pull my numbers', 'Yes. Pulling them now for you today.'); // a request answered yes is fine
  assert.strictEqual(ft.stripStrayYesSpoken('have ara change it', '[softly] Yes. A.R.A. swapped today\'s entry.'), '[softly] A.R.A. swapped today\'s entry.');
  assert.strictEqual(ft.stripStrayYesSpoken('Is it done?', '[softly] Yes. It is done now.'), '[softly] Yes. It is done now.');
  // B. prices
  const priced = 'Updated list (Walmart): 4 dozen Great Value eggs ($6.68), 3 jars Great Value peanut butter ($4.56)';
  assert.ok(ft.quotesPricesUnlooked(priced, 0));
  assert.strictEqual(ft.quotesPricesUnlooked(priced, 1), '', 'a lookup ran: no round');
  assert.strictEqual(ft.quotesPricesUnlooked('Walmart has eggs for about $3', 0), '', 'one amount is not a price list');
  assert.strictEqual(ft.quotesPricesUnlooked('The 4-hour rule costs you $10 and $20 in fees', 0), '', 'no store named');
  assert.strictEqual(ft.quotesPricesUnlooked('He said "Walmart eggs $5 and $6" is cheap', 0), '', 'quoted text');
  assert.ok(/SEARCH_WEB/.test(ft.PRICE_ROUND('x')));
  // C. tag-only reply
  assert.strictEqual(ft.emptyReplyNeedsWords('May I ask what your bigger picture is to all these fortress questions?', '', true), true);
  assert.strictEqual(ft.emptyReplyNeedsWords('https://www.instagram.com/share/_o5Jp0IyN', '', true), true);
  assert.strictEqual(ft.emptyReplyNeedsWords('Save this to a note called Plan', '', true), false, 'he asked for the save');
  assert.strictEqual(ft.emptyReplyNeedsWords('Also, add to the calendar on December 18th to invest', '', true), false, 'an order: receipt is the answer');
  assert.strictEqual(ft.emptyReplyNeedsWords('What is the plan?', 'Here it is', true), false, 'has words');
  assert.strictEqual(ft.emptyReplyNeedsWords('What is the plan?', '', false), false, 'no receipts');
  assert.strictEqual(ft.emptyReplyNeedsWords('[SENT ON YOUR OWN — x]', '', true), false);
  // D. standing rules
  const hits = ['Stephanie, keep it exactly like this from now on. This is how it should be every time.', "Listen, I didn't tell you to send anything to Woke. That's all I asked. Don't let that happen again.", 'Anything you give me from now on needs to be the healthiest option, but still what I ask for.', 'Anytime I ask for something, I need a direct link.'];
  for (const h of hits) assert.ok(sr.detect(h), `should detect: ${h}`);
  const misses = ['Because each time a process enters the critical section, you always have to unlock it afterward so nobody waits forever, which is what bounded waiting means in the lesson and why the mutex has a single key that the process holds while it works.','Is that what we do every time?', 'If I say always, what happens?', 'Okay thanks, next section.', 'He said "from now on" and I did not like it', '[SENT ON YOUR OWN — never again will this be sent]', 'Why do you always say that?'];
  for (const m of misses) assert.strictEqual(sr.detect(m), '', `must not detect: ${m}`);
  const saved = [];
  const call = async () => '{"rule":"When teaching a lesson, keep the section, key takeaway and check question in one message with bullets."}';
  const save = async (arg, o) => { saved.push([arg, o]); return 'SET_RULE: ✓ saved'; };
  let note = await sr.maybeSave({ persona: 'stephanie', userText: hits[0], reply: 'ok', call, save });
  assert.ok(/standing rule saved for stephanie/.test(note) && saved.length === 1 && /^stephanie \| /.test(saved[0][0]) && saved[0][1].asked === hits[0]);
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: hits[0], reply: '', call, save, emittedSetRule: true }), '', 'already emitted');
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: hits[0], reply: '', call, save, eligible: false }), '', 'relay / bot turn');
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: 'Okay next', reply: '', call, save }), '');
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: hits[0], reply: '', call: async () => '{"rule":"NONE"}', save }), '', 'model says one-off');
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: hits[0], reply: '', call: async () => { throw new Error('down'); }, save }), '', 'AI failure never throws');
  assert.strictEqual(await sr.maybeSave({ persona: 'ara', userText: hits[0], reply: '', call, save: async () => 'SET_RULE: not saved — x' }), '', 'refused save is not claimed');
  assert.strictEqual((saved.length), 1);
  // E. drill set she wrote
  const q = { questions: [{ a: 4, b: 14 }, { a: 8, b: 35 }, { a: 8, b: 21 }, { a: 12, b: 9 }, { a: 6, b: 67 }] };
  assert.strictEqual(sq.inventedSet('Here is the next set:\n\n1. 7 × 18 =?\n2. 9 × 24 =?\n3. 5 × 47 =?\n4. 11 × 13 =?\n5. 8 × 29 =?', q), true);
  assert.strictEqual(sq.inventedSet('1. 4 × 14\n2. 8 × 35\n3. 8 × 21\n4. 12 × 9\n5. 6 × 67', q), false, 'the code\'s own set');
  assert.strictEqual(sq.inventedSet('Break it: 9 × 20 = 180', q), false, 'a worked example, not a set');
  assert.ok(/QUIZ_NOW/.test(sq.NO_OWN_SET) && /QUIZ_NOW/.test(sq.OWN_SET_ROUND));
  // F. pinned rules + wiring
  const { PINNED } = require('../ownerProfile');
  for (const k of [/pass nothing on to any persona he did not name/, /price comes from a real lookup|comes from a real lookup/, /never reply with only/, /direct link/, /QUIZ_NOW/]) assert.ok(PINNED.some((l) => k.test(l)), `pinned: ${k}`);
  const rt = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/\$\{inj\}\\n\\n\$\{asking\(userText\)\}\[Now give/.test(rt), 'the do-over round restates his message');
  for (const k of ['stripStrayYes', 'PRICE_ROUND', 'WORDS_ROUND', 'OWN_SET_ROUND', "require('./standingRule')"]) assert.ok(rt.includes(k), `wired: ${k}`);
  assert.ok(/Tello/.test(fs.readFileSync(path.join(__dirname, '../llm.js'), 'utf8')), 'voice vocabulary has Tello');
  console.log('test-review-2026-12-09: ok');
})().catch((e) => { console.error(e); process.exit(1); });
