// A bare "yes" answers the last question; Instagram share links are recognised (worker #267, 2026-12-06).
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const w = require('../workers');
const clip = require('../clipScan');
const tr = require('../transcribe');
const askHim = "That link didn't go through, sir. Can you resend it, or just forward the post itself?";
assert.strictEqual(w.bareYesToHisQuestion('Yes', askHim), true);
assert.strictEqual(w.bareYesToHisQuestion('yeah sir', askHim), true);
// must NOT block: offers to build, statements, real orders
assert.strictEqual(w.bareYesToHisQuestion('Yes', 'I would have a worker wire it in. Do you want me to build it?'), false);
assert.strictEqual(w.bareYesToHisQuestion('Yes', 'Should I start a worker on it?'), false);
assert.strictEqual(w.bareYesToHisQuestion('Yes', 'Done, sir.'), false);
assert.strictEqual(w.bareYesToHisQuestion('fix it', askHim), false);
assert.strictEqual(w.bareYesToHisQuestion('Yes, build it and forward the post', askHim), false);
assert.strictEqual(w.bareYesToHisQuestion('Yes', ''), false);
// share links
for (const u of ['https://www.instagram.com/share/BATrQaI93-', 'https://www.instagram.com/share/_5R_YlJQh', 'https://www.instagram.com/share/reel/BAbc12/']) { assert.strictEqual(clip.isSocialVideo(u), 'instagram', u); assert.strictEqual(tr.sourceOf(u), 'instagram', u); }
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/mavgpt/'), null);
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/share/'), null);
assert.strictEqual(clip.isSocialVideo('https://evil.com/share/BATrQaI93-'), null);
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/reel/Cabc123/'), 'instagram');
console.log('test-yes-and-share ok');
process.exit(0);
