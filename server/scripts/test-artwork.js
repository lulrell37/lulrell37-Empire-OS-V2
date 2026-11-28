// node server/scripts/test-artwork.js — [ARTWORK] parsing, provider order, sizes, fallbacks.
const assert = require('assert');
const m = require('../telegramMedia');
process.env.OPENAI_API_KEY = 'x'; process.env.XAI_API_KEY = 'x';
const rec = (calls, id, fail) => ({ name: id, needs: id === 'pollinations' ? undefined : undefined, squareOnly: id === 'xai',
  run: async (p, shape) => { calls.push([id, p, shape.openai]); if (fail) throw new Error(`${id} down`); return Buffer.from(id); } });
(async () => {
  assert.deepStrictEqual(m.parseArtwork('a lion | oil painting | portrait'), { prompt: 'a lion', style: 'oil painting', aspect: 'portrait' });
  assert.deepStrictEqual(m.parseArtwork('a lion | landscape'), { prompt: 'a lion', style: '', aspect: 'landscape' });
  assert.deepStrictEqual(m.parseArtwork('a lion'), { prompt: 'a lion', style: '', aspect: 'square' });
  assert.strictEqual(m.mediaFromTags([{ name: 'ARTWORK', arg: 'a | b' }])[0].name, 'ARTWORK');
  assert.deepStrictEqual([m.SHAPES.portrait.openai, m.SHAPES.landscape.openai, m.SHAPES.square.openai], ['1024x1536', '1536x1024', '1024x1024']);
  assert.deepStrictEqual(m.SHAPES.portrait.pollinations, { w: 832, h: 1216 });

  // order: openai first
  let calls = [];
  let P = { openai: { ...rec(calls, 'openai'), name: 'OpenAI gpt-image-1' }, xai: { ...rec(calls, 'xai'), name: 'xAI' }, pollinations: { ...rec(calls, 'pollinations'), name: 'Pollinations' } };
  let r = await m.artwork('logo | flat vector | portrait', P);
  assert.strictEqual(r.provider, 'OpenAI gpt-image-1'); assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0][1], 'logo. Style: flat vector'); assert.strictEqual(calls[0][2], '1024x1536');

  // portrait: openai fails -> xAI skipped (square only) -> pollinations
  calls = [];
  P = { openai: rec(calls, 'openai', true), xai: rec(calls, 'xai'), pollinations: { ...rec(calls, 'pollinations'), name: 'Pollinations' } };
  r = await m.artwork('x | | portrait', P);
  assert.deepStrictEqual(calls.map((c) => c[0]), ['openai', 'pollinations']); assert.strictEqual(r.provider, 'Pollinations');

  // square: openai fails -> xAI used
  calls = [];
  P = { openai: rec(calls, 'openai', true), xai: { ...rec(calls, 'xai'), name: 'xAI grok-2-image' }, pollinations: rec(calls, 'pollinations') };
  r = await m.artwork('x', P);
  assert.deepStrictEqual(calls.map((c) => c[0]), ['openai', 'xai']); assert.strictEqual(r.provider, 'xAI grok-2-image');

  // all fail -> one error naming each
  calls = [];
  P = { openai: rec(calls, 'openai', true), xai: rec(calls, 'xai', true), pollinations: rec(calls, 'pollinations', true) };
  await assert.rejects(m.artwork('x', P), /openai down \| xai down \| pollinations down/);

  // GENERATE_IMAGE order unchanged: pollinations first
  calls = [];
  P = { openai: rec(calls, 'openai'), xai: rec(calls, 'xai'), pollinations: rec(calls, 'pollinations') };
  await m.imageChain('x', ['pollinations', 'xai', 'openai'], 'square', P);
  assert.strictEqual(calls[0][0], 'pollinations');
  console.log('test-artwork: ok');
})().catch((e) => { console.error(e); process.exit(1); });
