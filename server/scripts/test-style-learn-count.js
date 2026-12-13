// node server/scripts/test-style-learn-count.js — [STYLE_LEARN] watches his newest 15 reels, paced, count overridable.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
process.env.STYLE_LEARN_PAUSE_MS = '0';
const assert = require('assert');
const path = require('path');
const R = require('../rawEdit');

// splitCount: only explicit phrasings; handles with digits and links are untouched.
assert.deepStrictEqual(R.splitCount('tarellb01'), { count: null, rest: 'tarellb01' });
assert.deepStrictEqual(R.splitCount('tarellb01 count=12'), { count: 12, rest: 'tarellb01' });
assert.deepStrictEqual(R.splitCount('newest 15 reels of tarellb01'), { count: 15, rest: 'of tarellb01' });
assert.strictEqual(R.splitCount('count=99 tarellb01').count, 30, 'capped');
assert.strictEqual(R.splitCount('https://x.com/a/status/15').count, null);
assert.strictEqual(R.splitCount('tate: https://www.instagram.com/reel/15/').count, null);
assert.strictEqual(R.STYLE_LEARN_COUNT, 15);

// Mock the world.
const listed = [], downloads = [];
let failFrom = Infinity;
const inject = (rel, exp) => { const f = require.resolve(path.join('..', rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
inject('clipScan', {
  ytdlp: async (args) => { listed.push(args); const n = +args[args.indexOf('--playlist-items') + 1].split('-')[1]; return Array.from({ length: n }, (_, i) => `https://www.instagram.com/reel/r${i}/`).join('\n'); },
  downloadYouTube: async (u) => { downloads.push(u); if (downloads.length > failFrom) throw new Error('login required'); throw new Error('stop-before-ffmpeg'); },
  duration: async () => 10,
});
let browserReels = null; // null = no browser in tests (falls back to the downloader's listing)
inject('browserAgent', { instagramReels: async (h, n) => { if (!browserReels) throw new Error('no Chrome in tests'); return browserReels.slice(0, n); } });
inject('siteLogins', { ensureLogin: async () => false });
inject('llm', { transcribeWords: async () => [], claudeText: async () => '{"summary":"s","prefs":{}}' });
inject('vision', { lookAtImages: async () => 'look' });

(async () => {
  await assert.rejects(R.learnStyleInner('tarellb01'), /couldn't watch any/);
  assert.ok(listed[0].includes('1-15'), listed[0].join(' '));
  assert.strictEqual(downloads.length, 3, 'three refused downloads in a row stop it (no hammering)');
  listed.length = 0; downloads.length = 0;
  await assert.rejects(R.learnStyleInner('tarellb01 count=6'), /couldn't watch any/);
  assert.ok(listed[0].includes('1-6'));
  listed.length = 0; downloads.length = 0;
  // direct links are all watched up to the cap, not listed
  await assert.rejects(R.learnStyleInner('https://a.co/1 https://a.co/2'), /couldn't watch any/);
  assert.strictEqual(listed.length, 0);
  assert.strictEqual(downloads.length, 2);
  // the logged-in browser lists them (2026-12-12): the downloader's listing isn't used at all
  listed.length = 0; downloads.length = 0; browserReels = Array.from({ length: 20 }, (_, i) => `https://www.instagram.com/reel/b${i}/`);
  await assert.rejects(R.learnStyleInner('tarellb01'), /couldn't watch any/);
  assert.strictEqual(listed.length, 0, 'no downloader listing when the browser listed them');
  assert.ok(downloads[0].includes('/reel/b0/'), 'downloads the reels the browser found');
  console.log('style learn count: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
