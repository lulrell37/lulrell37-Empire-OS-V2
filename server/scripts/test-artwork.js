// [ARTWORK]: OpenAI gpt-image-1 only, no fallback. Uses a fake fetch (no network, no key needed).
const assert = require('assert');
const m = require('../telegramMedia');
(async () => {
  assert(m.MEDIA_TAGS.has('ARTWORK'));
  assert.deepStrictEqual(m.mediaFromTags([{ name: 'ARTWORK', arg: 'a lion' }]), [{ name: 'ARTWORK', arg: 'a lion' }]);
  assert.strictEqual(m.artworkSize('a lion'), '1024x1024');
  assert.strictEqual(m.artworkSize('widescreen city'), '1536x1024');
  assert.strictEqual(m.artworkSize('portrait of a king'), '1024x1536');
  process.env.OPENAI_API_KEY = 'sk-test';
  const calls = [];
  const ok = async (url, o) => { calls.push({ url, body: JSON.parse(o.body) }); return { ok: true, json: async () => ({ data: [{ b64_json: Buffer.from('PNGDATA').toString('base64') }] }) }; };
  const buf = await m.generateArtwork('widescreen city', { fetch: ok });
  assert.strictEqual(buf.toString(), 'PNGDATA');
  assert.strictEqual(calls.length, 1);
  assert(calls[0].url.includes('api.openai.com'));
  assert.strictEqual(calls[0].body.model, 'gpt-image-1'); assert.strictEqual(calls[0].body.quality, 'high'); assert.strictEqual(calls[0].body.size, '1536x1024');
  // failure: one call only, clear error, no other provider
  let n = 0; const bad = async (url) => { n++; assert(url.includes('api.openai.com')); return { ok: false, status: 400, json: async () => ({ error: { message: 'billing hard limit' } }) }; };
  await assert.rejects(m.generateArtwork('x', { fetch: bad }), /openai 400: billing hard limit/);
  assert.strictEqual(n, 1);
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(m.generateArtwork('x', { fetch: bad }), /OPENAI_API_KEY/);
  console.log('artwork ok');
})().catch((e) => { console.error(e); process.exit(1); });
