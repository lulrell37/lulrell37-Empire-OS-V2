// A bare "yes" answers the last question; Instagram share links are recognised (worker #267, 2026-12-06).
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const w = require('../workers');
const clip = require('../clipScan');
const tr = require('../transcribe');
const askHim = "That link didn't go through, sir. Can you resend it, or just forward the post itself?";
// Since 2026-12-11 the bare-yes check is part of the go judgment (by meaning, server/workers.js intentVerdict): the judge
// gets his last replies, and its ANSWERED verdict makes the "answered your last question" receipt. The model is faked.
let lastUser = '';
w._setDeps({ query: async (sql) => (/FROM tg_messages/.test(sql) ? { rows: [{ content: askHim }] } : { rows: [] }), judge: async (sys, user) => { lastUser = user; return 'ANSWERED'; } });
const yesDone = (async () => {
  const g = await w.startGate('code | x | y', { asked: 'Yes', depth: 0 });
  assert.strictEqual(g.run, false); assert.ok(!g.confirm && /answered your LAST question/.test(g.text));
  assert.ok(lastUser.includes('Can you resend it'), 'the judge sees the question he answered');
  assert.ok(/ANSWERED — a bare yes/.test(w.INTENT_SYSTEM) && /not an offer to start work/.test(w.INTENT_SYSTEM));
})();
// share links
for (const u of ['https://www.instagram.com/share/BATrQaI93-', 'https://www.instagram.com/share/_5R_YlJQh', 'https://www.instagram.com/share/reel/BAbc12/']) { assert.strictEqual(clip.isSocialVideo(u), 'instagram', u); assert.strictEqual(tr.sourceOf(u), 'instagram', u); }
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/mavgpt/'), null);
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/share/'), null);
assert.strictEqual(clip.isSocialVideo('https://evil.com/share/BATrQaI93-'), null);
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/reel/Cabc123/'), 'instagram');
yesDone.then(() => { console.log('test-yes-and-share ok'); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
