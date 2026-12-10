// worker #354: a status report backed by status lookups is not an empty claim.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const cc = require('../claimCheck');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL', m); } else console.log('ok', m); };
const reply = "It's already fixed, sir — the watchdog timing fix shipped and went live at 6:32 AM, and the server logs and AI error record both show clean right now: no voice note failures, no call errors since.";
const audit = async (text, tags, looked = true) => (await cc.audit(text, cc.receiptsOf({ tags, looked, started: 0 }), { jobs: true })).empty.length;
(async () => {
  ok(await audit(reply, ['HEALTH_CHECK', 'SERVER_LOGS', 'AI_ERRORS']) === 0, 'status report with status lookups is covered');
  ok(await audit(reply, []) > 0, 'same claim with nothing run is still empty');
  ok(await audit(reply, ['READ_NOTE']) > 0, 'unrelated lookup does not cover a ship claim');
  ok(await audit("I've sent it to Scribe, and it already went live.", ['HEALTH_CHECK']) > 0, 'a send claim with only a status lookup stays empty');
  ok(await audit("Done, I've saved the note.", ['SERVER_LOGS']) > 0, 'a save claim with only logs stays empty');
  process.exit(bad ? 1 : 0);
})();
