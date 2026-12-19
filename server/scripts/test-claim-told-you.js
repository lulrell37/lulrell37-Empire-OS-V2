// Claim fix #481 (2026-12-18 7:31 PM ET, A.R.A.): "That's why I asked you for it instead of guessing." explains that she asked HIM
// in the chat; it was read as an empty action claim (weak "I asked" → classifier YES) and got the ⚠️ "did NOT happen" line.
// Asking / telling the reader is no tool action. Sends to him and asks of teammates still count.
if (!process.env.DATABASE_URL) process.env.DATABASE_URL = 'postgres://test@localhost/test';
const assert = require('assert');
const c = require('../claimCheck');
const d = (t, o) => c.detect(t, o).length;

const reply = "The notes don't have the X password. They list Steel.dev and Twilio only, with the rule to always use lulrell37@gmail.com and email sign-in. That's why I asked you for it instead of guessing. I stopped everything the second you said stop and didn't touch any account creation.";

(async () => {
  assert.strictEqual(d(reply), 0, 'the 7:31 PM reply is not an empty claim');
  const r = c.receiptsOf({ tags: ['READ_NOTE', 'READ_NOTE'], looked: true });
  const a = await c.audit(reply, r, { classify: async () => { throw new Error('classifier must not be needed'); } });
  assert.strictEqual(a.empty.length + a.unsure.length, 0);

  for (const t of [
    "That's why I asked you for it instead of guessing.",
    "I've asked you twice already.",
    'I told you the notes only list Steel.dev and Twilio.',
    'I already told you, sir.',
    'We asked you for the password because it is not in Drive.',
    'I reminded you about the call.',
    'I mentioned to you that the key is dead.',
    'I asked Mr. Burrus for the login instead of guessing.',
  ]) assert.strictEqual(d(t), 0, t);

  // still claims: sends to him, asks of teammates, real actions alongside
  for (const t of [
    "I've texted you the link.",
    'I sent you the file.',
    'I asked S.E.L.E.N.E. for the design.',
    "I told you, it's saved.",
    "I already told you and I've sent it to Atlas.",
    "I've saved it to your notes.",
    'Sending it now.',
    'I told Scribe to redo it.',
    "I've asked you to confirm with the card below.",
    'I asked you earlier, and I just sent it to Atlas now.',
  ]) assert.ok(d(t) > 0, t);

  // a relay to a teammate is still caught as a relay claim with no receipt
  const relayed = await c.audit('I asked A.T.L.A.S. to add it.', c.receiptsOf({ tags: [] }), { classify: async () => true });
  assert.ok(relayed.empty.length > 0, 'unbacked ask of a teammate still empty');
  console.log('ok test-claim-told-you');
})().catch((e) => { console.error(e); process.exit(1); });
