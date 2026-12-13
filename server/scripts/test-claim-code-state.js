// A status line about shipped code is not an empty claim; real action claims still are (2026-12-10, J.A.R.V.I.S.).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const real = "To close the loop on that last line, sir — that fix is already done and live, not a pending ability. It's the same check I mentioned for item 7: before I tell you a background job is running, I now have to actually read the real job list. Nothing further needed there.";
assert.strictEqual(detect(real).length, 0, 'status of shipped fix is not a claim');
assert.strictEqual(detect('The fix is live and merged.').length, 0);
for (const t of ['The note is saved.', 'The email is sent.', 'The calendar update is done.', "I've saved the note.", 'I fixed it.', 'The event is created.'])
  assert.ok(detect(t).length > 0, 'still a claim: ' + t);
console.log('ok claim code state');
