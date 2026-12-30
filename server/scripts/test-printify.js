// Printify: key save/check, token masking, catalog parsing, draft creation + pricing,
// publish gate, webhook signature, sentinel expiry. HTTP and the database are mocked.
const assert = require('assert');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const settings = {}; const pending = [];
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; }, newId: () => crypto.randomBytes(8).toString('hex') });
stub('db.js', { query: async (sql, args) => { pending.push(args); return { rows: [] }; } });
delete process.env.PRINTIFY_TOKEN;
const P = require('../printify');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const mk = (exp) => `${b64({ alg: 'HS256' })}.${b64({ sub: 'x', exp })}.${'s'.repeat(20)}`;
const GOOD = mk(Math.floor(Date.now() / 1000) + 200 * 86400);
const calls = [];
let routes = {};
P._setFetch(async (url, opt) => {
  const p = url.replace('https://api.printify.com/v1', '');
  calls.push({ method: opt.method, p, body: opt.body && JSON.parse(opt.body), h: opt.headers });
  const key = `${opt.method} ${p.split('?')[0]}`;
  const r = routes[key];
  if (!r) return { ok: false, status: 404, headers: { get: () => null }, text: async () => '{"message":"nope"}' };
  if (r.status) return { ok: false, status: r.status, headers: { get: () => null }, text: async () => JSON.stringify(r.body || {}) };
  return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(typeof r === 'function' ? r() : r) };
});

(async () => {
  // key: refused -> not saved
  routes = { 'GET /shops.json': { status: 401, body: { message: 'bad' } } };
  let r = await P.saveKey(GOOD);
  assert.ok(!r.ok && settings.printify_token === undefined && !r.text.includes(GOOD));
  // key: ok -> saved, masked, headers right
  routes = { 'GET /shops.json': [{ id: 7, title: 'Noir Zodiac Co.', sales_channel: 'etsy' }] };
  r = await P.saveKey(`here: ${GOOD}`);
  assert.ok(r.ok && settings.printify_token === GOOD && !r.text.includes(GOOD) && /Noir Zodiac/.test(r.text));
  const c = calls[calls.length - 1];
  assert.ok(/EmpireOS/.test(c.h['user-agent']) && c.h.authorization === `Bearer ${GOOD}`);
  assert.ok(!(await P.saveKey('hello')).ok);
  // mask
  assert.ok(!P.mask(`failed with ${GOOD}`, GOOD).includes(GOOD));
  // error text never carries the token
  routes = { 'GET /shops.json': { status: 500, body: { message: `boom ${GOOD}` } } };
  const t = await P.tag('PRINTIFY_SHOPS', '', { persona: 'jarvis' });
  assert.ok(/failed/.test(t) && !t.includes(GOOD));
  // persona gate
  assert.ok(/not yours/.test(await P.tag('PRINTIFY_KEY', GOOD, { persona: 'haven' })));

  // catalog
  routes = {
    'GET /shops.json': [{ id: 7, title: 'Noir Zodiac Co.' }, { id: 8, title: 'Blessed Visionary Clothing' }],
    'GET /catalog/blueprints.json': [{ id: 6, title: 'Unisex Heavy Cotton Tee', brand: 'Gildan', model: '5000' }, { id: 384, title: 'Tough Phone Case', brand: 'Generic', model: 'x' }],
    'GET /catalog/blueprints/6/print_providers.json': [{ id: 29, title: 'Monster Digital', location: { country: 'US' } }],
    'GET /catalog/blueprints/6/print_providers/29/variants.json': { id: 29, title: 'Monster', variants: [{ id: 1, title: 'Black / S', placeholders: [{ position: 'front' }] }, { id: 2, title: 'Black / M', placeholders: [{ position: 'front' }] }, { id: 3, title: 'White / M', placeholders: [{ position: 'front' }] }] },
  };
  assert.ok(/6: Unisex Heavy Cotton Tee/.test(await P.catalogText('cotton tee')) && !/384/.test(await P.catalogText('cotton tee')));
  assert.ok(/29: Monster Digital/.test(await P.catalogText('6')));
  assert.ok(/3 total/.test(await P.catalogText('6 | 29')));

  // draft: creates, reads costs, reprices, never publishes
  calls.length = 0;
  routes['POST /uploads/images.json'] = { id: 'img1' };
  routes['POST /shops/8/products.json'] = { id: 'prod1', variants: [{ id: 1, cost: 600, is_enabled: true }, { id: 2, cost: 650, is_enabled: true }] };
  routes['PUT /shops/8/products/prod1.json'] = {};
  settings.printify_markup = '2.5';
  const out = await P.createDraft('blessed | 6 | 29 | Crown Tee | https://x.test/a.png | A tee | black');
  assert.ok(/DRAFT/.test(out) && /NOT published/.test(out), out);
  const made = calls.find((x) => x.p === '/shops/8/products.json').body;
  assert.deepStrictEqual(made.variants.map((v) => v.id), [1, 2]); // "black" filter
  assert.strictEqual(made.print_areas[0].placeholders[0].images[0].id, 'img1');
  const put = calls.find((x) => x.method === 'PUT').body;
  assert.deepStrictEqual(put.variants.map((v) => v.price), [P.priceFor(600, 2.5), P.priceFor(650, 2.5)]);
  assert.strictEqual(P.priceFor(600, 2.5), 1499);
  assert.ok(!calls.some((x) => /publish/.test(x.p)), 'draft never publishes');
  assert.ok(/needs/.test(await P.createDraft('x | 6')));

  // publish is gated: tag makes a card, calls nothing
  calls.length = 0;
  routes['GET /shops/8/products/prod1.json'] = { id: 'prod1', title: 'Crown Tee', variants: [{ is_enabled: true }] };
  const sink = { confirms: [] };
  const pt = await P.tag('PRINTIFY_PUBLISH', 'blessed | prod1', { persona: 'jarvis', sink });
  assert.ok(/NOT published/.test(pt) && sink.confirms.length === 1);
  assert.ok(!calls.some((x) => /publish\.json/.test(x.p)));
  const row = pending[pending.length - 1];
  assert.strictEqual(row[2], 'printify_publish');
  routes['POST /shops/8/products/prod1/publish.json'] = {};
  await P.runPublish(JSON.parse(row[5]));
  assert.ok(calls.some((x) => x.method === 'POST' && /publish\.json/.test(x.p)));

  // webhook: signature
  const secret = 'topsecret'; settings.printify_webhook_secret = secret;
  const body = Buffer.from(JSON.stringify({ id: 'e1', type: 'order:created', resource: { id: 'o1', data: { shop_id: 7, label: '1042' } } }));
  const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
  assert.ok(P.verifySignature(body, sig, secret) && !P.verifySignature(body, 'sha256=00', secret));
  const sent = [];
  assert.strictEqual(await P.webhook({ body, headers: {} }, async (x) => sent.push(x)), 401);
  assert.strictEqual(await P.webhook({ body, headers: { 'x-pfy-signature': 'sha256=' + 'a'.repeat(64) } }, async (x) => sent.push(x)), 401);
  assert.strictEqual(await P.webhook({ body, headers: { 'x-pfy-signature': sig } }, async (x) => sent.push(x)), 200);
  assert.strictEqual(await P.webhook({ body, headers: { 'x-pfy-signature': sig } }, async (x) => sent.push(x)), 200); // retry: once
  assert.strictEqual(sent.length, 1);
  assert.ok(/new order #1042 for Noir Zodiac Co\./.test(sent[0]), sent[0]);

  // webhook registration
  process.env.PUBLIC_URL = 'https://empire.test';
  calls.length = 0;
  routes['GET /shops/7/webhooks.json'] = [];
  routes['POST /shops/7/webhooks.json'] = {};
  assert.ok(/order:shipment:created/.test(await P.registerWebhooks('noir')));
  assert.strictEqual(calls.filter((x) => x.method === 'POST').length, 3);
  assert.ok(calls.every((x) => !x.body || !x.body.url || x.body.url === 'https://empire.test/printify/webhook'));

  // sentinel: expiry
  const day = 86400e3; const now = Date.now();
  settings.printify_token = mk(Math.floor((now + 10 * day) / 1000));
  let w = await P.checkExpiry(now);
  assert.ok(w.length === 1 && w[0].severity === 'warn' && !w[0].msg.includes(settings.printify_token));
  settings.printify_token = mk(Math.floor((now + 30 * day) / 1000));
  assert.strictEqual((await P.checkExpiry(now)).length, 0);
  settings.printify_token = mk(Math.floor((now - day) / 1000));
  assert.ok(/expired/.test((await P.checkExpiry(now))[0].msg));
  { // his real costs, never a screenshot from him
    routes = { 'GET /shops.json': [{ id: 7, title: 'Blessed' }], 'GET /shops/7/products.json': { last_page: 1, data: [{ id: 'p1', title: 'Doves Fly White Tee', blueprint_id: 12, print_provider_id: 29, variants: [{ title: 'White / S', cost: 1100, price: 2999, is_enabled: true }, { title: 'Black / S', cost: 1100, price: 2999, is_enabled: true }, { title: 'White / 2XL', cost: 1350, price: 2999, is_enabled: true }, { title: 'Red / S', cost: 1, price: 2, is_enabled: false }] }, { id: 'p2', title: 'Dove Logo', blueprint_id: 12, print_provider_id: 29, variants: [] }] },
      'GET /catalog/blueprints/12/print_providers/29/shipping.json': { profiles: [{ countries: ['US'], first_item: { cost: 475 }, additional_items: { cost: 240 } }] }, 'GET /catalog/blueprints/12/print_providers.json': [{ id: 29, title: 'Monster Digital' }], 'GET /catalog/blueprints/12.json': { brand: 'Bella+Canvas', model: '3001', title: 'Tee' } };
    let o = await P.tag('PRINTIFY_COSTS', 'blessed | doves fly', { persona: 'atlas' }); assert.ok(/Bella\+Canvas 3001 Tee, printed by Monster Digital/.test(o) && /\$4\.75 first item, \$2\.40 each extra/.test(o) && /S: sells \$29\.99, costs \$11\.00, leaves \$14\.24 if we pay shipping, \$18\.99/.test(o) && /2XL: sells \$29\.99, costs \$13\.50/.test(o) && !/Dove Logo/.test(o) && !/\$0\.01/.test(o), o); assert.strictEqual(o.match(/ S: sells/g).length, 1);
    o = await P.tag('PRINTIFY_COSTS', 'blessed | hoodie', { persona: 'ara' }); assert.ok(/nothing in Blessed matches[\s\S]*Doves Fly White Tee/.test(o)); assert.ok(P.NAMES.has('PRINTIFY_COSTS') && /PRINTIFY_COSTS/.test(P.PRINTIFY_TOOLS)); }
  process.env.PRINTIFY_TOKEN = 'envtoken'; assert.strictEqual(await P.token(), 'envtoken');
  console.log('printify: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
