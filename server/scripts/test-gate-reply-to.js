// The go-ahead gate reads his answer against the message he replied to (2026-12-09 8:20 PM: "All four." became a Start card).
const assert = require('assert');
const workers = require('../workers');
const OFFER = 'I found four fixes: (1) go-ahead gate, (2) re-runs, (3) Sonnet, (4) failed turns. Do you want all four, or only some?';
const OTHER = 'Abraham\'s bot token is something only you can make in BotFather. Tell me when you have it.';
const reply = (body, extra = '') => `[HE IS REPLYING TO YOUR MESSAGE from Wed 8:20 PM ET (telegram message 77)${extra}: "${body}". What he says next is about THAT message, not whatever came in after it.] `;
(async () => {
  const calls = [];
  let rows = [{ content: OTHER }, { content: OFFER }]; // newest first, like the SQL
  // Judge: a stand-in that reads the prompt like a person would.
  const judge = async (sys, user) => {
    calls.push(user);
    const msg = (user.split("Mr. Burrus's message:\n")[1] || '').split('\n\nOne word')[0];
    const sawOffer = user.includes('Do you want all four');
    if (/all four|first two|both/i.test(msg) && sawOffer) return 'YES';
    if (/^(go ahead|do it)\b/i.test(msg)) return 'YES';
    if (/^yes$/i.test(msg) && /HE REPLIED TO THIS MESSAGE[^\n]*\n[^\n]*resend/i.test(user)) return 'ANSWERED';
    if (/^(that one|the second)/i.test(msg) && !sawOffer) return 'UNSURE';
    return 'NO';
  };
  workers._setDeps({ query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows } : { rows: [] }), judge });
  const gate = (asked) => workers.startGate('code | x | y', { asked, depth: 0 });
  // Tonight's exact exchange: offer, then the token reply, then reply-to "All four."
  let g = await gate(reply(OFFER) + 'The first two.');
  assert.strictEqual(g.run, true, 'reply-to + a pick = go (judged by meaning)');
  assert.ok(calls[calls.length - 1].includes('HE REPLIED TO THIS MESSAGE') && calls[calls.length - 1].includes('Do you want all four'), 'judge sees the quoted offer');
  // Without reply-to the offer two messages back is still seen.
  g = await gate('The first two.');
  assert.strictEqual(g.run, true, 'offer two replies back still seen');
  assert.ok(/reply 1 of 2/.test(calls[calls.length - 1]) && /reply 2 of 2/.test(calls[calls.length - 1]));
  // Plain
  g = await gate('yes, start all four');
  assert.strictEqual(g.run, true);
  // The quoted bot text must not make a go by itself (it holds "yes" and "do it").
  // (since 2026-12-11 the judge reads it: his words are only what follows the quote, the quote is context)
  assert.strictEqual(await workers.ownerGo(reply('Should I do it? yes or no') + 'why is the server down?'), false, 'quoted bot text is not his words');
  assert.ok(/Mr\. Burrus's message:\nwhy is the server down\?/.test(calls[calls.length - 1]), 'only his words are judged as his message');
  assert.strictEqual(await workers.ownerGo(reply('I [think] we should go ahead and do it') + 'what is that?'), false, 'a "]" inside the quote does not leak');
  assert.ok(/Mr\. Burrus's message:\nwhat is that\?/.test(calls[calls.length - 1]));
  assert.strictEqual(await workers.ownerGo(reply('x') + 'go ahead'), true);
  // A question / complaint with no offer: not a go, Start card as before.
  rows = [{ content: OTHER }];
  g = await gate('why does it keep failing?');
  assert.strictEqual(g.run, false); assert.ok(g.confirm);
  g = await gate('the quiz keeps jumping around, this is annoying');
  assert.strictEqual(g.run, false); assert.ok(g.confirm);
  // Unsure: no card, J.A.R.V.I.S. asks one question.
  g = await gate('do it');
  assert.strictEqual(g.run, true, 'a plain go is judged a go');
  g = await gate('that one, the second');
  assert.strictEqual(g.run, false); assert.ok(!g.confirm, 'no silent Start card when unsure');
  assert.ok(/ONE short question/.test(g.text));
  // His own quoted message: still passed, flagged as his own.
  const q = workers.quotedReply(reply('earlier words').replace('YOUR MESSAGE', 'HIS OWN EARLIER MESSAGE'));
  assert.strictEqual(q.his, true);
  assert.strictEqual(workers.quotedReply('no reply here'), null);
  assert.strictEqual(workers.stripReply(reply('a "quoted" bit') + 'hello'), 'hello');
  // A bare yes to a reply-to question he was asked is not a go (quoted message used, not the newest row).
  rows = [{ content: 'Want me to build the quiz?' }];
  g = await gate(reply('Can you resend the link?') + 'Yes');
  assert.strictEqual(g.run, false); assert.ok(/answered your LAST question/.test(g.text));
  // The model failing keeps the Start card (as before).
  const oe = console.error; console.error = () => {};
  workers._setDeps({ query: async () => ({ rows }), judge: async () => { throw new Error('down'); } });
  g = await gate('The first two.');
  console.error = oe;
  assert.strictEqual(g.run, false); assert.ok(g.confirm);
  console.log('test-gate-reply-to: ok');
})().catch((e) => { console.error(e); process.exit(1); });
