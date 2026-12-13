// A status question is answered, never a worker start (worker #250, 2026-12-05). Since 2026-12-11 the go gate is
// judged by meaning (server/workers.js intentVerdict): the model is faked here with the answers it should give.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const w = require('../workers');
const orig = "J.A.R.V.I.S., I don't know what the heck you're talking about. We still need to fix that because sometimes we still come back with something completely different from what I said. I said log into Instagram. Is that done?";
const GOS = ['fix it', 'go ahead', 'Yes. Is it live after?', 'Okay, fix that.', 'build it', 'put a worker on it', "let's try the Instagram login now"];
const seen = [];
w._setDeps({ query: async () => ({ rows: [] }), judge: async (sys, user) => {
  seen.push({ sys, user });
  const m = (user.match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || [])[1];
  return GOS.includes(m) ? 'YES' : 'NO';
} });
(async () => {
  const g = await w.startGate('code | x | y', { asked: orig, depth: 0 });
  assert.strictEqual(g.run, false, 'the original message is not a go');
  assert.ok(/"is that done\?"/.test(seen[0].sys), 'the judgment is told a status question is not a go');
  for (const t of GOS) assert.strictEqual(await w.ownerGo(t), true, t);
  assert.strictEqual(w.statusQuestion, undefined, 'no status-question regex left');
  // the tool-results message carries his words
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/\$\{asking\(userText\)\}\[If something/.test(src), 'lookup round restates his message');
  console.log('test-status-question ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
