// [ARTWORK]: OpenAI current OpenAI image model, picked at runtime, no fallback. Uses a fake fetch (no network, no key needed).
const assert = require('assert');
const m = require('../telegramMedia');
(async () => {
  assert(m.MEDIA_TAGS.has('ARTWORK'));
  assert.deepStrictEqual(m.mediaFromTags([{ name: 'ARTWORK', arg: 'a lion' }]), [{ name: 'ARTWORK', arg: 'a lion' }]);
  assert.strictEqual(m.artworkSize('a lion'), '1024x1024');
  assert.strictEqual(m.artworkSize('widescreen city'), '1536x1024');
  assert.strictEqual(m.artworkSize('portrait of a king'), '1024x1536');
  process.env.OPENAI_API_KEY = 'sk-test';
  delete process.env.OPENAI_IMAGE_MODEL;
  const oi = require('../openaiImage');
  const calls = [];
  const modelsFetch = (ids, log) => async (url, o) => { if (url.endsWith('/v1/models')) { log && log.push('models'); return { ok: true, json: async () => ({ data: ids.map((id) => ({ id })) }) }; } return ok(url, o); };
  const ok = async (url, o) => { calls.push({ url, body: JSON.parse(o.body) }); return { ok: true, json: async () => ({ data: [{ b64_json: Buffer.from('PNGDATA').toString('base64') }] }) }; };
  const buf = await m.generateArtwork('widescreen city', { fetch: ok, setting: '' });
  assert.strictEqual(buf.toString(), 'PNGDATA');
  assert.strictEqual(calls.length, 1);
  assert(calls[0].url.includes('api.openai.com'));
  assert.strictEqual(calls[0].body.model, oi.DEFAULT_MODEL); // models call fails in this mock (ok() has no data) -> default assert.strictEqual(calls[0].body.quality, 'high'); assert.strictEqual(calls[0].body.size, '1536x1024');
  // discovery: newest image model from /v1/models, cached
  oi.resetCache(); calls.length = 0; const log = [];
  const ids = ['gpt-4o', 'gpt-image-1', 'gpt-image-2', 'gpt-image-2.5-flare', 'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst', 'gpt-image-2.6-sunburst-2026-11-04'];
  const mf = modelsFetch(ids, log);
  await m.generateArtwork('a lion', { fetch: mf, setting: '' });
  await m.generateArtwork('a lion', { fetch: mf, setting: '' });
  assert.strictEqual(calls[0].body.model, 'gpt-image-2.6-sunburst'); assert.strictEqual(log.length, 1);
  // env override wins, no list call
  oi.resetCache(); calls.length = 0; log.length = 0; process.env.OPENAI_IMAGE_MODEL = 'my-model';
  await m.generateArtwork('a lion', { fetch: mf, setting: '' }); assert.strictEqual(calls[0].body.model, 'my-model'); assert.strictEqual(log.length, 0);
  delete process.env.OPENAI_IMAGE_MODEL;
  // saved setting beats discovery
  oi.resetCache(); calls.length = 0; await m.generateArtwork('x', { fetch: mf, setting: 'saved-model' }); assert.strictEqual(calls[0].body.model, 'saved-model');
  // model not found -> refresh list once, retry with newest
  oi.resetCache(); calls.length = 0; const seen = [];
  const gone = async (url, o) => {
    if (url.endsWith('/v1/models')) return { ok: true, json: async () => ({ data: [{ id: 'gpt-image-2.6-sunburst' }] }) };
    const b = JSON.parse(o.body); seen.push(b.model);
    if (b.model === 'gpt-image-1') return { ok: false, status: 400, json: async () => ({ error: { message: "The model 'gpt-image-1' does not exist." } }) };
    return ok(url, o);
  };
  process.env.OPENAI_IMAGE_MODEL = 'gpt-image-1';
  await m.generateArtwork('x', { fetch: gone }); // env model missing: refresh ignores env
  assert.deepStrictEqual(seen, ['gpt-image-1', 'gpt-image-2.6-sunburst']);
  delete process.env.OPENAI_IMAGE_MODEL;
  // failure: one call only, clear error, no other provider
  let n = 0; const bad = async (url) => { if (url.endsWith('/v1/models')) return { ok: false, status: 500 }; n++; return { ok: false, status: 400, json: async () => ({ error: { message: 'billing hard limit' } }) }; };
  await assert.rejects(m.generateArtwork('x', { fetch: bad, setting: 'm' }), /openai 400: billing hard limit/);
  assert.strictEqual(n, 1);
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(m.generateArtwork('x', { fetch: bad, setting: 'm' }), /OPENAI_API_KEY/);
  console.log('artwork ok');
})().catch((e) => { console.error(e); process.exit(1); });
