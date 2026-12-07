const assert = require('assert');
const ft = require('../followThrough');
const clip = require('../clipScan');
const ba = require('../browserAgent');
// Issue 1: A.R.A.'s clarify-first reply to a reel link
const reply = 'Mr. Burrus, that IG share link and "game?" — you mean is the reel itself a game/challenge, or you want me to treat it like one for the Empire stuff? Confirm before I move. ❤️';
assert(ft.deadEnd(reply), 'clarify-first reply is a dead end');
const link = 'https://www.instagram.com/share/reel/BAbc123xyz/';
assert.strictEqual(clip.isSocialVideo(link), 'instagram');
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/share/AbCdEf123/'), 'instagram');
assert.strictEqual(clip.isSocialVideo('https://www.instagram.com/someone/'), null);
assert.deepStrictEqual(ft.videoLinks(`${link} game?`), [link]);
assert(ft.SEARCH_ROUND('x', `${link} game?`).includes(`[TRANSCRIBE: ${link}]`));
assert(!ft.SEARCH_ROUND('x', 'what is the weather').includes('TRANSCRIBE'));
// false positives: ordinary replies and teaching text stay quiet
assert(!ft.deadEnd('Here is the breakdown: the reel shows a push-up challenge. Want me to log it?'));
assert(!ft.deadEnd('Let me check you on lesson 3. Your turn: what is 7 x 8?'));
assert.deepStrictEqual(ft.videoLinks('see https://example.com/page'), []);
assert.deepStrictEqual(ft.videoLinks(''), []);
// Issue 2: pacing and cool-down
const u = 'https://www.instagram.com/tarell/';
ba.HOST_COOL.clear();
assert.strictEqual(ba.pacingMs(u, 1000), 0);
ba.noteLoad(u, 1000);
assert(ba.pacingMs(u, 2000) > 0 && ba.pacingMs(u, 2000) <= 8000, 'gap between loads');
assert.strictEqual(ba.pacingMs(u, 20000), 0);
const w1 = ba.noteRateLimit(u, 20000), w2 = ba.noteRateLimit(u, 20000), w3 = ba.noteRateLimit(u, 20000);
assert.deepStrictEqual([w1, w2, w3], [60000, 120000, 240000]);
assert(ba.pacingMs(u, 20000) >= 240000);
assert.strictEqual(ba.pacingMs('https://example.com/', 20000), 0, 'other hosts untouched');
ba.noteLoadedOk(u);
assert(ba.RATE_LIMITED.test('Too many requests. Please wait a few minutes before you try again.'));
assert(!ba.RATE_LIMITED.test('Follow 120 followers. Posts and reels about requests for comment'));
console.log('ok');
