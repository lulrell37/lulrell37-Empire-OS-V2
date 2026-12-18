// Claim fix #447 (2026-12-13, J.A.R.V.I.S.): "So when Mem0 hit its monthly limit, I was told my memory was offline…" is what he
// was told (a passive, done TO him), not an action he took; it was flagged as an empty write claim. Real claims still count.
if (!process.env.DATABASE_URL) process.env.DATABASE_URL = 'postgres://test@localhost/test';
const assert = require('assert');
const c = require('../claimCheck');
const d = (t, o) => c.detect(t, o).length;

const reply = `Yes, sir, that's how it works, and I was wrong to say otherwise. My memory runs on the server's own copy, not Mem0, and the load of your older conversations is complete: all 5,849 saved inputs and all 353 days of chats. I have 5,217 memories of my own, and the nightly run from midnight to 5 AM keeps adding to them.

The mistake was in my own setup. The check that tells me whether my memory is working only looks at Mem0, not at the memory actually in use. So when Mem0 hit its monthly limit, I was told my memory was offline while the server's memory was fine the whole time. That's also why I didn't search my memory for your Metricool session.

The fix is small: make that check look at whichever memory is actually in use. It hasn't started yet. Tap the Start card or say go and I'll make the change.`;
assert.strictEqual(d(reply, { jobs: true }), 0, 'the 7:53 PM reply is not an empty claim');

// the whole audit, with the turn's real receipts (two lookups + a Start card), finds nothing
(async () => {
  const r = c.receiptsOf({ tags: ['MEMORY_CHECK', 'MEMORY_BACKFILL', 'WORKER_START'], looked: true, started: 0, startCards: 1, confirms: 1 });
  const a = await c.audit(reply, r, { jobs: true, classify: async () => { throw new Error('classifier must not be needed'); } });
  assert.strictEqual(a.empty.length, 0);

  // received, not done: every persona, other verbs
  for (const t of [
    'I was told my memory was offline.',
    'We were asked to hold the drill until noon.',
    "I'd been sent the wrong file by the store.",
    'I got flagged as offline by the check.',
    'Earlier I kept getting told the key was dead.',
    'So when the brief failed, I was warned twice.',
    'And when T.A.L.O.N. stopped, we were notified by the watch.',
    "But once the fix ships, it's live.",
  ]) assert.strictEqual(d(t), 0, t);

  // still claims (no receipt = empty)
  for (const t of [
    "I was told to send it, and I've sent it.",
    "I've saved it to your notes.",
    'It was sent to S.E.L.E.N.E.',
    'The email was sent.',
    'Sending it now.',
    'So when you asked, I sent it to Atlas.',
    'I was asked for it, so I saved the note.',
    "And if it helps, I've saved it to Drive.",
  ]) assert.ok(d(t) > 0, t);
  console.log('claim received ok');
})().catch((e) => { console.error(e); process.exit(1); });
