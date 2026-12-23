// node server/scripts/test-exec-thread.js — the executive meeting reads his real chat with A.R.A. through the real reader, only the database is made up.
// 2026-12-23: "what he and A.R.A. said: require(...).thread is not a function": every test stood in for the reader, so nobody saw it wasn't exported.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), chat = require('../routes/chat'), X = require('../execTeam');
const t = Date.now(); let asked = null;
chat._test.setDb({ query: async (sql, p) => { asked = p; return { rows: [{ id: 2, role: 'assistant', content: 'Upwork is $10.59 of credits you bought.', ts: t - 60e3 }, { id: 1, role: 'user', content: 'I bought credits on Upwork.', ts: t - 120e3 }] }; } });
(async () => {
  const heard = await X._test.known();
  assert.strictEqual(asked[0], 'ara');
  assert(/Mr\. Burrus: I bought credits on Upwork\.[\s\S]*A\.R\.A\. to him: Upwork is \$10\.59/.test(heard), heard);
  console.log('ok: the meeting hears what he and A.R.A. said'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
