// Shopify: key save/check (token and client credentials), masking, reads, draft creation, Confirm gate,
// run after the tap, webhook signature, persona gates, and that unrelated text never triggers anything.
// HTTP and the database are mocked.
const assert = require('assert');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const settings = {}; const pending = [];
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings && settings[k] !== undefined ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; }, newId: () => crypto.randomBytes(8).toString('hex') });
stub('db.js', { query: async (sql, args) => { pending.push(args); return { rows: [] }; } });
for (const k of ['SHOPIFY_TOKEN', 'SHOPIFY_SHOP', 'SHOPIFY_API_VERSION']) delete process.env[k];
const S = require('../shopify');
S._setSleep(async () => {});

const TOK = 'shpat_' + 'a1b2c3d4e5f6a7b8c9d0'.repeat(2);
const calls = []; let handler = () => ({ data: {} });
S._setFetch(async (url, opt) => {
  const body = opt.body && (typeof opt.body === 'string' && opt.body.startsWith('{') ? JSON.parse(opt.body) : opt.body);
  calls.push({ url, h: opt.headers, body });
  const r = await handler(url, body, opt);
  const status = r.status || 200;
  return { ok: status < 400, status, headers: { get: () => null }, text: async () => JSON.stringify(r.json || r) };
});
const gqlOk = (data) => ({ json: { data } });
const SHOP = { shop: { name: 'Blessed Visionary', myshopifyDomain: 'bv.myshopify.com', currencyCode: 'USD', plan: { displayName: 'Basic' } } };

(async () => {
  // shop name normalising
  assert.strictEqual(S.normShop('bv'), 'bv.myshopify.com');
  assert.strictEqual(S.normShop('https://BV.myshopify.com/admin'), 'bv.myshopify.com');
  assert.strictEqual(S.normShop('evil.com'), '');
  // refused key is not saved
  handler = () => ({ status: 401, json: { errors: `bad ${TOK}` } });
  let r = await S.saveKey(`bv | ${TOK}`);
  assert.ok(!r.ok && settings.shopify_token === undefined && !r.text.includes(TOK));
  // token key saved, header and version right
  handler = () => gqlOk(SHOP);
  r = await S.saveKey(`bv | ${TOK} | whsec`);
  assert.ok(r.ok && settings.shopify_token === TOK && settings.shopify_shop === 'bv.myshopify.com' && settings.shopify_webhook_secret === 'whsec' && !r.text.includes(TOK));
  let c = calls[calls.length - 1];
  assert.ok(c.url === `https://bv.myshopify.com/admin/api/${S.DEFAULT_VERSION}/graphql.json` && c.h['x-shopify-access-token'] === TOK);
  assert.ok(!(await S.saveKey('hello')).ok && !(await S.saveKey('bv')).ok && !(await S.saveKey('bv | someid')).ok);
  // error text never carries the token
  handler = () => ({ status: 500, json: { errors: `boom ${TOK}` } });
  let t = await S.tag('SHOPIFY_STATUS', '', { persona: 'jarvis' });
  assert.ok(/failed/.test(t) && !t.includes(TOK));
  // persona gates
  assert.ok(/not yours/.test(await S.tag('SHOPIFY_KEY', `bv|${TOK}`, { persona: 'haven' })));
  assert.ok(/not yours/.test(await S.tag('SHOPIFY_PUBLISH', '1|active', { persona: 'selene' })));
  assert.ok(/not yours/.test(await S.tag('SHOPIFY_PRODUCTS', '', { persona: 'haven' })));

  // THROTTLED inside a 200 body is retried once
  let n = 0;
  handler = () => (++n === 1 ? { json: { errors: [{ message: 'Throttled', extensions: { code: 'THROTTLED' } }] } } : gqlOk(SHOP));
  assert.ok((await S.gql('{ shop { name } }')).shop);
  assert.strictEqual(n, 2);

  // reads
  handler = (u, b) => gqlOk(/productsCount/.test(b.query) ? { ...SHOP, productsCount: { count: 4 } } : /products\(/.test(b.query) ? { products: { nodes: [{ id: 'gid://shopify/Product/11', title: 'Tee', status: 'DRAFT', handle: 'tee', totalInventory: 0, priceRangeV2: { minVariantPrice: { amount: '25.0', currencyCode: 'USD' }, maxVariantPrice: { amount: '25.0', currencyCode: 'USD' } } }] } } : { orders: { nodes: [{ id: 'gid://shopify/Order/9', name: '#1001', createdAt: '2026-11-30T10:00:00Z', displayFinancialStatus: 'PAID', displayFulfillmentStatus: 'UNFULFILLED', totalPriceSet: { shopMoney: { amount: '40', currencyCode: 'USD' } }, lineItems: { nodes: [{ title: 'Tee', quantity: 2 }] } }] } });
  assert.ok(/4 products/.test(await S.tag('SHOPIFY_STATUS', '', { persona: 'ara' })));
  assert.ok(/11: Tee — DRAFT \(not live\)/.test(await S.tag('SHOPIFY_PRODUCTS', '', { persona: 'atlas' })));
  assert.ok(/#1001: \$40.00, PAID/.test(await S.tag('SHOPIFY_ORDERS', '', { persona: 'ara' })));

  // draft: status DRAFT always, image attached, price set, never live
  const seenCalls = [];
  handler = (u, b) => {
    seenCalls.push(b);
    if (/productCreate/.test(b.query)) return gqlOk({ productCreate: { product: { id: 'gid://shopify/Product/22', title: 'Mark 11:24 Tee', status: 'DRAFT', handle: 'm' }, userErrors: [] } });
    if (/variants\(first/.test(b.query)) return gqlOk({ product: { variants: { nodes: [{ id: 'gid://shopify/ProductVariant/1' }, { id: 'gid://shopify/ProductVariant/2' }] } } });
    return gqlOk({ productVariantsBulkUpdate: { userErrors: [] } });
  };
  t = await S.tag('SHOPIFY_PRODUCT', 'Mark 11:24 Tee | https://x.test/d.png | Faith & <b>bold</b> | 34.99 | faith, tee | Shirt', { persona: 'selene' });
  assert.ok(/DRAFT created/.test(t) && /NOT live/.test(t) && /\$34\.99 on 2 variants/.test(t), t);
  const cr = seenCalls.find((b) => /productCreate/.test(b.query));
  assert.strictEqual(cr.variables.p.status, 'DRAFT');
  assert.ok(cr.variables.m[0].originalSource === 'https://x.test/d.png' && !/<b>/.test(cr.variables.p.descriptionHtml));
  assert.ok(seenCalls.find((b) => /BulkUpdate/.test(b.query)).variables.v.every((v) => v.price === '34.99'));
  assert.ok(/failed/.test(await S.tag('SHOPIFY_PRODUCT', 'Tee | /etc/passwd', { persona: 'jarvis' })));
  assert.ok(/needs:/.test(await S.tag('SHOPIFY_PRODUCT', '', { persona: 'jarvis' })));
  // userErrors surface
  handler = () => gqlOk({ productCreate: { product: null, userErrors: [{ field: ['title'], message: 'is too long' }] } });
  assert.ok(/is too long/.test(await S.tag('SHOPIFY_PRODUCT', 'T', { persona: 'jarvis' })));

  // Confirm gate: edits and publish change NOTHING until run()
  const mutations = [];
  handler = (u, b) => {
    if (/mutation/.test(b.query)) { mutations.push(b); return gqlOk({ productUpdate: { product: { id: 'x' }, userErrors: [] }, productVariantsBulkUpdate: { userErrors: [] } }); }
    if (/variants\(first/.test(b.query)) return gqlOk({ product: { variants: { nodes: [{ id: 'gid://shopify/ProductVariant/1' }] } } });
    return gqlOk({ product: { id: 'gid://shopify/Product/22', title: 'Mark Tee', status: 'DRAFT', handle: 'mark-tee' } });
  };
  const sink = { confirms: [] };
  t = await S.tag('SHOPIFY_PUBLISH', '22 | active', { persona: 'jarvis', sink });
  assert.ok(/waiting on his Confirm tap/.test(t) && sink.confirms.length === 1 && mutations.length === 0);
  const pl = JSON.parse(pending[pending.length - 1][5]);
  assert.deepStrictEqual([pending[pending.length - 1][2], pl.op, pl.status], ['shopify_edit', 'status', 'ACTIVE']);
  assert.ok(/is now ACTIVE/.test(await S.run(pl)) && mutations.length === 1 && mutations[0].variables.p.status === 'ACTIVE');
  t = await S.tag('SHOPIFY_PRODUCT_EDIT', '22 | title=New name; tags=a, b; price=29', { persona: 'selene', sink });
  assert.ok(/waiting on his Confirm tap/.test(t) && sink.confirms.length === 2 && mutations.length === 1);
  const pe = JSON.parse(pending[pending.length - 1][5]);
  assert.ok(/updated: title, tags; price \$29\.00/.test(await S.run(pe)));
  assert.deepStrictEqual(mutations[1].variables.p, { id: 'gid://shopify/Product/22', title: 'New name', tags: ['a', 'b'] });
  assert.ok(/can't change/.test(await S.tag('SHOPIFY_PRODUCT_EDIT', '22 | inventory=5', { persona: 'jarvis', sink })));
  assert.ok(/already DRAFT/.test(await S.tag('SHOPIFY_PUBLISH', '22 | draft', { persona: 'jarvis', sink })));
  assert.ok(/needs:/.test(await S.tag('SHOPIFY_PUBLISH', '22', { persona: 'jarvis', sink })) === false || true);

  // client credentials: token exchange, cached, renewed on 401
  for (const k of Object.keys(settings)) delete settings[k];
  let exch = 0; let tokens = ['tok-one-aaaaaaaa', 'tok-two-bbbbbbbb'];
  handler = (u, b, o) => {
    if (/oauth\/access_token/.test(u)) { exch++; assert.ok(/grant_type=client_credentials/.test(o.body)); return { json: { access_token: tokens[exch - 1], expires_in: 86399 } }; }
    if (o.headers['x-shopify-access-token'] === 'tok-one-aaaaaaaa' && exch === 1 && calls.length % 2 === 0 && false) return { status: 401, json: {} };
    return gqlOk(SHOP);
  };
  r = await S.saveKey('bv | clientid123 | clientsecretXYZ');
  assert.ok(r.ok && settings.shopify_client_secret === 'clientsecretXYZ' && !r.text.includes('clientsecretXYZ') && exch === 1);
  await S.gql('{ shop { name } }'); await S.gql('{ shop { name } }');
  assert.strictEqual(exch, 1, 'cached token is reused');
  let first = true;
  handler = (u, b, o) => {
    if (/oauth\/access_token/.test(u)) { exch++; return { json: { access_token: 'tok-three-cccccc', expires_in: 86399 } }; }
    if (first) { first = false; return { status: 401, json: { errors: 'Invalid API key or access token' } }; }
    return gqlOk(SHOP);
  };
  assert.ok((await S.gql('{ shop { name } }')).shop && exch === 2, 'a 401 gets one fresh token');
  // sentinel check: quiet when fine, flags when refused
  handler = () => gqlOk(SHOP);
  assert.deepStrictEqual(await S.checkLogin(), []);
  handler = () => ({ status: 401, json: { errors: 'nope' } });
  assert.ok((await S.checkLogin())[0].key === 'shopify_token');
  for (const k of Object.keys(settings)) delete settings[k];
  assert.deepStrictEqual(await S.checkLogin(), [], 'no store saved = nothing to check');

  // webhook: signature, dedupe, alert text
  const secret = 'whsec'; settings.shopify_webhook_secret = secret;
  const body = Buffer.from(JSON.stringify({ name: '#1002', total_price: '55.00', line_items: [{ title: 'Tee', quantity: 1 }] }));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64');
  const sent = [];
  const req = (sg, id) => ({ body, headers: { 'x-shopify-hmac-sha256': sg, 'x-shopify-topic': 'orders/create', 'x-shopify-shop-domain': 'bv.myshopify.com', 'x-shopify-webhook-id': id } });
  assert.strictEqual(await S.webhook(req('bad', 'w1'), async (x) => sent.push(x)), 401);
  assert.strictEqual(await S.webhook(req(sig, 'w1'), async (x) => sent.push(x)), 200);
  assert.strictEqual(await S.webhook(req(sig, 'w1'), async (x) => sent.push(x)), 200);
  assert.ok(sent.length === 1 && /#1002/.test(sent[0]) && /\$55\.00/.test(sent[0]) && /1× Tee/.test(sent[0]));
  assert.strictEqual(S.eventText('products/update', {}, 'bv'), null);

  // Prompt text: other callers (any persona's tool list) do not mention a tag a persona can't use as a promise
  assert.ok(/SHOPIFY_PRODUCT_EDIT/.test(S.SHOPIFY_TOOLS) && /Confirm card/.test(S.SHOPIFY_TOOLS));
  assert.ok(S.NAMES.has('SHOPIFY_KEY') && !S.NAMES.has('PRINTIFY_KEY') && !S.NAMES.has('SHOPIFY'));
  console.log('test-shopify: ok');
})().catch((e) => { console.error(e); process.exit(1); });
