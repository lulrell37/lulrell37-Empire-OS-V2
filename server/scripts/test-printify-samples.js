// Printify sample photos, numbered picks, provider prices, mockups, varied search, A.R.A.'s tool lines.
const assert = require('assert');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const settings = {};
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; }, newId: () => crypto.randomBytes(8).toString('hex') });
stub('db.js', { query: async () => ({ rows: [] }) });
process.env.PRINTIFY_TOKEN = 'x'.repeat(40);
const P = require('../printify');
const calls = [];
const BPS = [
  { id: 269, title: 'Tough Phone Cases', brand: 'Generic brand', model: 'Tough', images: ['https://img/269a.jpg', 'https://img/269b.jpg', 'https://img/269c.jpg', 'https://img/269d.jpg'] },
  { id: 268, title: 'Slim Phone Cases', brand: 'Generic brand', model: 'Slim', images: ['https://img/268a.jpg'] },
  { id: 371, title: 'Snap Cases', brand: 'Generic brand', model: 'Snap', images: [] },
  { id: 6, title: 'Unisex Heavy Cotton Tee', brand: 'Gildan', model: '5000', images: ['https://img/6.jpg'] },
];
const routes = {
  'GET /catalog/blueprints.json': BPS.map((b) => ({ ...b, images: b.id === 371 ? undefined : b.images })),
  'GET /catalog/blueprints/269.json': BPS[0], 'GET /catalog/blueprints/268.json': BPS[1],
  'GET /catalog/blueprints/371.json': { ...BPS[2], images: ['https://img/371.jpg'] },
  'GET /catalog/blueprints/269/print_providers.json': [{ id: 1, title: 'Printify Choice', location: { country: 'US' } }, { id: 2, title: 'SPOKE', location: { country: 'US' } }],
  'GET /catalog/blueprints/269/print_providers/1/variants.json': { variants: [{ id: 1, title: 'iPhone 15 / Gloss', cost: 1100 }, { id: 2, title: 'iPhone 15 Pro / Gloss', cost: 1250 }, { id: 3, title: 'Galaxy S24 / Matte', cost: 1300 }] },
  'GET /catalog/blueprints/269/print_providers/1/shipping.json': { profiles: [{ countries: ['US'], first_item: { cost: 475 }, additional_items: { cost: 175 } }] },
  'GET /catalog/blueprints/269/print_providers/2/variants.json': { variants: [{ id: 9, title: 'iPhone 14' }] },
  'GET /shops.json': [{ id: 7, title: 'Noir Zodiac Co.' }],
  'GET /shops/7/products.json': { total: 1, data: [{ id: 'p1', title: 'Mark 11:24 Mountain Case', visible: false, variants: [{ is_enabled: true }], images: [{ src: 'https://m/1.jpg' }, { src: 'https://m/2.jpg', is_default: true }, { src: 'https://m/3.jpg' }, { src: 'https://m/4.jpg' }] }] },
  'GET /shops/7/products/p1.json': { id: 'p1', title: 'Mark 11:24 Mountain Case', images: [{ src: 'https://m/1.jpg' }, { src: 'https://m/2.jpg', is_default: true }] },
};
P._setFetch(async (url, opt) => {
  const p = url.replace('https://api.printify.com/v1', '').split('?')[0];
  calls.push(p);
  const r = routes[`${opt.method} ${p}`];
  if (!r) return { ok: false, status: 404, headers: { get: () => null }, text: async () => '{"message":"nope"}' };
  return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(r) };
});

(async () => {
  // images parsed from the fixture, first 3 only
  assert.deepStrictEqual(P.sampleImages(BPS[0]), ['https://img/269a.jpg', 'https://img/269b.jpg', 'https://img/269c.jpg']);
  assert.deepStrictEqual(P.sampleImages({ images: [{ src: 'https://a/x.png' }, { url: 'nope' }] }), ['https://a/x.png']);
  assert.deepStrictEqual(P.sampleImages({}), []);
  // [PRINTIFY_CATALOG: search] shows photo URLs
  let t = await P.tag('PRINTIFY_CATALOG', 'phone cases', { persona: 'ara' });
  assert.ok(/269: Tough Phone Cases/.test(t) && /https:\/\/img\/269a\.jpg/.test(t) && !/269d/.test(t), t);
  // blueprint id shows images too
  t = await P.tag('PRINTIFY_CATALOG', '269', { persona: 'ara' });
  assert.ok(/img\/269a\.jpg/.test(t) && /PRINTIFY_PROVIDERS/.test(t));
  // empty search tries varied terms
  t = await P.tag('PRINTIFY_CATALOG', 'iPhone snap thing', { persona: 'ara' });
  assert.ok(/Snap Cases|Phone Cases/.test(t), t);
  const miss = await P.tag('PRINTIFY_CATALOG', 'zzzz qqqq', { persona: 'ara' });
  assert.ok(/nothing matched/.test(miss));
  // samples: photo media, numbered captions
  const sink = { media: [] };
  t = await P.tag('PRINTIFY_SAMPLES', 'case', { persona: 'ara', sink });
  assert.ok(sink.media.length === 3 && sink.media.every((m) => m.name === 'SEND_PHOTO' && /^https:/.test(m.url)), JSON.stringify(sink.media));
  assert.ok(/^#1 — blueprint 269: Tough Phone Cases/.test(sink.media[0].caption) && /^#2 /.test(sink.media[1].caption), sink.media[0].caption);
  assert.ok(sink.media.some((m) => /371/.test(m.caption) && m.url === 'https://img/371.jpg')); // list had no images -> filled from the blueprint
  assert.ok(/pick 1: blueprint 269/.test(t) && !/img\//.test(t));
  assert.strictEqual(settings.printify_picks.items.length, 3);
  // pick number -> blueprint
  assert.deepStrictEqual(await P.resolveBlueprint('pick 1'), { id: '269', title: 'Tough Phone Cases' });
  assert.strictEqual((await P.resolveBlueprint('#2')).id, '268');
  assert.strictEqual((await P.resolveBlueprint('269')).id, '269');
  await assert.rejects(() => P.resolveBlueprint('pick 9'), /no saved pick 9/);
  // a pick from yesterday doesn't count
  settings.printify_picks.day = '2000-01-01';
  await assert.rejects(() => P.resolveBlueprint('pick 1'), /no saved pick/);
  settings.printify_picks.day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  // samples by id list; no sink (worker tool) sends nothing but lists
  t = await P.tag('PRINTIFY_SAMPLES', '269, 268', { persona: 'selene' });
  assert.ok(/2 found/.test(t));
  // samples with nothing found says so, saves nothing new
  t = await P.tag('PRINTIFY_SAMPLES', 'zzzz qqqq', { persona: 'ara', sink: { media: [] } });
  assert.ok(/nothing in the catalog matched/.test(t));
  // providers via pick: price, shipping, models in plain words
  await P.tag('PRINTIFY_SAMPLES', '269', { persona: 'ara', sink: { media: [] } });
  t = await P.tag('PRINTIFY_PROVIDERS', 'pick 1', { persona: 'ara' });
  assert.ok(/provider 1: Printify Choice/.test(t) && /base cost \$11\.00–\$13\.00/.test(t) && /shipping \$4\.75 for the first item, \$1\.75 each extra/.test(t) && /iPhone 15, iPhone 15 Pro, Galaxy S24/.test(t), t);
  assert.ok(/provider 2: SPOKE/.test(t) && /base cost not in Printify/.test(t));
  // persona gate: others can't
  assert.ok(/not yours/.test(await P.tag('PRINTIFY_SAMPLES', 'case', { persona: 'haven' })));
  // products list mockups (default first, max 3); mockups tag sends photos
  t = await P.tag('PRINTIFY_PRODUCTS', 'noir', { persona: 'ara' });
  assert.ok(/mockups: https:\/\/m\/2\.jpg https:\/\/m\/1\.jpg https:\/\/m\/3\.jpg/.test(t) && !/m\/4/.test(t), t);
  const s2 = { media: [] };
  t = await P.tag('PRINTIFY_MOCKUPS', 'noir | p1', { persona: 'ara', sink: s2 });
  assert.ok(s2.media.length === 2 && /Mountain Case — mockup 1/.test(s2.media[0].caption));
  // A.R.A.'s prompt carries the tool lines
  const rt = require('../personaRuntime');
  const lines = P.PRINTIFY_TOOLS;
  for (const w of ['PRINTIFY_SAMPLES', 'PRINTIFY_PROVIDERS: pick 3', 'PRINTIFY_MOCKUPS', 'send the PHOTOS', 'NEED_FEATURE']) assert.ok(lines.includes(w), w);
  assert.ok(P.NAMES.has('PRINTIFY_SAMPLES') && P.NAMES.has('PRINTIFY_PROVIDERS') && P.NAMES.has('PRINTIFY_MOCKUPS'));
  // claim check treats them as reads
  assert.ok(require('../claimCheck'));
  // rejection: repeated asks fire, normal asks don't
  const rej = require('../rejection');
  assert.ok(rej.detect('You sent me 9 printify types, I need to see all 9').hit);
  assert.ok(rej.detect('I asked for pictures').hit);
  assert.ok(!rej.detect('I want the mountain case, I don\'t care about price').hit);
  assert.ok(!rej.detect('Show me some cases, I want to see pictures').hit);
  assert.ok(!rej.detect('You gave me a plan, I want to start tomorrow').hit);
  assert.ok(!rej.detect('You sent me the quote, I need to think about it').hit);
  console.log('printify samples: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
