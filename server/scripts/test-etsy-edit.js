// node server/scripts/test-etsy-edit.js — Etsy full write coverage: plan building, field checks, inventory transform, run order (no network).
const assert = require('assert');
const X = require('../etsyEdit');
const B = (n, a) => X.BUILDERS[n][0](a);

assert.deepStrictEqual(X.parseKV('title=Leo Tee; description=Soft; roar; tags=a, b'), { title: 'Leo Tee', description: 'Soft; roar', tags: 'a, b' });

// shop
let p = B('ETSY_SHOP_EDIT', 'announcement=Free shipping; sale_message=Thank you!');
assert.strictEqual(p.items[0].method, 'PUT'); assert.deepStrictEqual(p.scopes, ['shops_r', 'shops_w']);
assert.throws(() => B('ETSY_SHOP_EDIT', 'vacation=on'), /isn't a field Etsy takes/);
assert.throws(() => B('ETSY_SHOP_EDIT', ''), /no vacation mode/);
// sections
assert.strictEqual(B('ETSY_SECTION', 'create | Zodiac Tees').items[0].form.title, 'Zodiac Tees');
assert.strictEqual(B('ETSY_SECTION', 'delete | 55').items[0].method, 'DELETE');
// create: needs the required fields; images become uploads after the create
assert.throws(() => B('ETSY_LISTING_CREATE', 'title=x'), /needs:/);
const create = 'title=Leo Tee; description=Soft cotton; price=24.99; quantity=10; who_made=i_did; when_made=made_to_order; taxonomy_id=1234; shipping_profile_id=9; tags=leo,zodiac; images=https://x.test/a.png, drive:1AbCdEfGhIjKlMnOpQrStUv';
p = B('ETSY_LISTING_CREATE', create);
assert.strictEqual(p.items[0].capture, 'listing_id'); assert.strictEqual(p.items[0].form.is_supply, 'false');
assert.strictEqual(p.items.length, 3); assert.ok(p.items[1].upload && /\{listing\}/.test(p.items[1].path)); assert.strictEqual(p.items[2].upload.extra.rank, '2');
assert.throws(() => B('ETSY_LISTING_CREATE', create.replace('shipping_profile_id=9; ', '')), /shipping_profile_id/);
assert.ok(B('ETSY_LISTING_CREATE', create.replace('shipping_profile_id=9; ', '') + '; type=download'));
assert.throws(() => B('ETSY_LISTING_CREATE', create + '; tags=' + 'x'.repeat(21)), /20/);
// edit: normal fields -> PATCH, price/quantity -> inventory step
p = B('ETSY_LISTING_EDIT', '77 | title=New; price=19.5; quantity=4; return_policy_id=3; should_auto_renew=yes');
assert.strictEqual(p.items[0].method, 'PATCH'); assert.strictEqual(p.items[0].form.should_auto_renew, 'true');
assert.deepStrictEqual(p.items[1].inventory, { all: { price: 19.5, quantity: 4 } });
assert.throws(() => B('ETSY_LISTING_EDIT', '77 | price_cents=3'), /isn't a field/);
assert.throws(() => B('ETSY_LISTING_EDIT', 'x | title=a'), /numeric id/);
// state: delete needs listings_d; draft refused
assert.deepStrictEqual(B('ETSY_LISTING_STATE', '77 | delete').scopes, ['listings_d']);
assert.throws(() => B('ETSY_LISTING_STATE', '77 | draft'), /inactive/);
assert.strictEqual(B('ETSY_LISTING_STATE', '77 | active').items[0].form.state, 'active');
// inventory
assert.throws(() => B('ETSY_INVENTORY', '77 | variant price=3'), /sku=/);
assert.strictEqual(B('ETSY_INVENTORY', '77 | {"products":[{"sku":"a","offerings":[]}]}').items[0].method, 'PUT');
// images
assert.strictEqual(B('ETSY_IMAGE', '77 | reorder | 5,6,7').items.length, 3);
assert.strictEqual(B('ETSY_IMAGE', '77 | alt | 5 | A leo tee').items[0].multipart.alt_text, 'A leo tee');
assert.strictEqual(B('ETSY_IMAGE', '77 | add | https://x.test/a.jpg | alt=Front; rank=1').items[0].upload.extra.alt_text, 'Front');
assert.strictEqual(B('ETSY_VIDEO', '77 | delete | 9').items[0].method, 'DELETE');
assert.strictEqual(B('ETSY_FILE', '77 | add | drive:1AbCdEfGhIjKlMnOpQrStUv | Guide.pdf | 1').items[0].upload.extra.rank, '1');
// shipping / returns / processing / holiday
p = B('ETSY_SHIPPING', 'create | title=US; origin_country_iso=US; primary_cost=4.5; secondary_cost=1; min_processing_time=1; max_processing_time=3; destination_country_iso=US');
assert.deepStrictEqual(p.scopes, ['shops_w']);
assert.throws(() => B('ETSY_SHIPPING', 'create | title=US'), /needs:/);
assert.strictEqual(B('ETSY_SHIPPING', 'dest_update | 5 | 6 | primary_cost=2').items[0].path, '/shops/{shop}/shipping-profiles/5/destinations/6');
assert.strictEqual(B('ETSY_SHIPPING', 'upgrade_delete | 5 | 7').items[0].method, 'DELETE');
assert.throws(() => B('ETSY_SHIPPING', 'upgrade_add | 5 | upgrade_name=Fast'), /needs:/);
assert.strictEqual(B('ETSY_RETURN', 'create | accepts_returns=true; accepts_exchanges=false; return_deadline=30').items[0].form.accepts_returns, 'true');
assert.throws(() => B('ETSY_RETURN', 'update | 3 | return_deadline=30'), /both flags/);
assert.strictEqual(B('ETSY_RETURN', 'consolidate | 1 | 2').items[0].form.destination_return_policy_id, '2');
assert.strictEqual(B('ETSY_PROCESSING', 'create | readiness_state=made_to_order; min_processing_time=1; max_processing_time=3; processing_time_unit=days').items[0].method, 'POST');
assert.strictEqual(B('ETSY_HOLIDAY', '12 | is_working=false').items[0].form.is_working, 'false');
// personalization, translation
assert.strictEqual(B('ETSY_PERSONALIZATION', '77 | off').items[0].method, 'DELETE');
assert.ok(B('ETSY_PERSONALIZATION', '77 | [{"question_type":"text_input","question_text":"Name","required":true}]').items[0].json.personalization_questions);
assert.strictEqual(B('ETSY_TRANSLATE', '77 | de | title=Hallo').items[0].path, '/shops/{shop}/listings/77/translations/de');
// orders
p = B('ETSY_SHIP_ORDER', '991 | USPS | 9400111 | Thanks!');
assert.deepStrictEqual(p.items[0].json, { carrier_name: 'USPS', tracking_code: '9400111', note_to_buyer: 'Thanks!' }); assert.deepStrictEqual(p.scopes, ['transactions_w']);
assert.strictEqual(B('ETSY_SHIP_ORDER', '991 | carrier=UPS; tracking=1Z').items[0].json.carrier_name, 'UPS');
assert.throws(() => B('ETSY_SHIP_ORDER', '991'), /ETSY_SHIP_ORDER/);
assert.strictEqual(B('ETSY_RECEIPT_EDIT', '991 | was_shipped=true').items[0].form.was_shipped, 'true');
// raw escape hatch stays inside the shop
assert.strictEqual(B('ETSY_API', 'PUT /shops/{shop}/sections/3 | title=Hi').items[0].form.title, 'Hi');
assert.throws(() => B('ETSY_API', 'PUT /users/me | a=1'), /only reaches/);
assert.throws(() => B('ETSY_API', 'GET /shops/{shop}'), /writes only/);
// who may write
assert.ok(X.BUILDERS.ETSY_LISTING_STATE[1].includes('ara') && !X.BUILDERS.ETSY_LISTING_STATE[1].includes('selene'));
assert.ok(X.BUILDERS.ETSY_IMAGE[1].includes('selene'));
assert.deepStrictEqual(X.BUILDERS.ETSY_API[1], ['jarvis']);
// every scope any plan can need is in the OAuth request
const E = require('../etsy');
for (const sc of ['listings_d', 'shops_w', 'transactions_w']) assert.ok(E.SCOPES.split(' ').includes(sc), sc);
assert.deepStrictEqual(E.missingScopes(['shops_w', 'listings_w'], E.OLD_SCOPES.split(' ')), ['shops_w']);

// inventory transform: money objects become numbers, change applies to all or the matching variation
const inv = { products: [
  { sku: 'S', property_values: [{ property_id: 100, property_name: 'Size', value_ids: [1], values: ['Small'] }], offerings: [{ price: { amount: 2000, divisor: 100, currency_code: 'USD' }, quantity: 5, is_enabled: true }] },
  { sku: 'L', property_values: [{ property_id: 100, property_name: 'Size', value_ids: [2], values: ['Large'] }], offerings: [{ price: { amount: 2200, divisor: 100 }, quantity: 3, is_enabled: true }] }], price_on_property: [100] };
let out = X.inventoryForPut(inv, { all: { price: 25 } });
assert.deepStrictEqual(out.products.map((x) => x.offerings[0].price), [25, 25]); assert.deepStrictEqual(out.price_on_property, [100]);
out = X.inventoryForPut(inv, { match: { sku: 'l' }, o: { quantity: 0, is_enabled: false } });
assert.strictEqual(out.products[0].offerings[0].price, 20); assert.strictEqual(out.products[0].offerings[0].quantity, 5);
assert.strictEqual(out.products[1].offerings[0].quantity, 0); assert.strictEqual(out.products[1].offerings[0].is_enabled, false);
out = X.inventoryForPut(inv, { match: { value: 'small' }, o: { sku: 'S2' } }); assert.strictEqual(out.products[0].sku, 'S2');
assert.throws(() => X.inventoryForPut(inv, { match: { sku: 'zz' }, o: { price: 1 } }), /no variation matched/);

// sources
assert.strictEqual(X.driveId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view'), '1AbCdEfGhIjKlMnOpQrStUv');
assert.strictEqual(X.driveId('https://x.test/a.png'), '');
assert.throws(() => X.safeUrl('http://127.0.0.1/a'), /private/);
assert.throws(() => X.safeUrl('file:///etc/passwd'), /http/);

(async () => {
  // run(): scopes missing -> nothing runs; ordered steps; stops at the first failure; {listing} filled from the create
  const calls = [];
  const orig = { api: E.api, shopId: E.shopId, grantedScopes: E.grantedScopes };
  E.shopId = async () => '555';
  E.grantedScopes = async () => E.OLD_SCOPES.split(' ');
  let r = await X.run(B('ETSY_SHOP_EDIT', 'announcement=Hi'));
  assert.ok(/lacks shops_w/.test(r) && /ETSY_CONNECT/.test(r), r);
  E.grantedScopes = async () => E.SCOPES.split(' ');
  E.api = async (path, o = {}) => { calls.push([o.method || 'GET', path]); if (path === '/shops/555/listings' && o.method === 'POST') return { listing_id: 888 }; if (/images/.test(path) && /bad/.test(JSON.stringify([...(o.multipart || [])]))) throw new Error('Etsy 400: bad'); return {}; };
  r = await X.run(B('ETSY_SECTION', 'create | Tees'));
  assert.deepStrictEqual(calls[0], ['POST', '/shops/555/sections']); assert.ok(/done/.test(r), r);
  const mod = require('../etsyEdit');
  // listing create with a failing image fetch: draft exists, later steps not run
  r = await mod.run(B('ETSY_LISTING_CREATE', create.replace('images=https://x.test/a.png, drive:1AbCdEfGhIjKlMnOpQrStUv', 'images=http://127.0.0.1/a.png, https://x.test/b.png')));
  assert.ok(calls.some((c) => c[0] === 'POST' && c[1] === '/shops/555/listings'));
  assert.ok(/✗ image/.test(r) && /draft #888 exists/.test(r) && /NOT run/.test(r), r);
  // a failed create step quotes the title it sent (2026-11-30: A.R.A. said she had no title)
  {
    const prev = E.api;
    E.api = async (path, o = {}) => { if (path === '/shops/555/listings' && o.method === 'POST') throw new Error('Etsy 400: title too long'); return prev(path, o); };
    r = await mod.run(B('ETSY_LISTING_CREATE', create));
    E.api = prev;
    const t = X.parseKV(create).title;
    assert.ok(/✗/.test(r) && r.includes(`"${t}"`) && /title sent/.test(r), r);
  }
  // ids are looked up, never asked of him (2026-11-29)
  {
    const L = { shipping: async () => [{ shipping_profile_id: 11 }], returns: async () => [{ return_policy_id: 1489656956809, accepts_returns: false }],
      readiness: async () => [{ readiness_state_id: 5, readiness_state: 'ready_to_ship' }, { readiness_state_id: 6, readiness_state: 'made_to_order' }],
      taxonomy: async () => [{ id: 1, path: 'Accessories' }, { id: 2085, path: 'Electronics & Accessories > Phone Cases' }] };
    const out = X.parseKV(await mod.resolveCreateArg('title=T; taxonomy_id=phone cases; when_made=made_to_order; return_policy_id=abc', L));
    assert.strictEqual(out.taxonomy_id, '2085'); assert.strictEqual(out.shipping_profile_id, '11');
    assert.strictEqual(out.return_policy_id, '1489656956809'); assert.strictEqual(out.readiness_state_id, '6');
    const keep = X.parseKV(await mod.resolveCreateArg('title=T; return_policy_id=#77; shipping_profile_id=9', L));
    assert.strictEqual(keep.return_policy_id, '77'); assert.strictEqual(keep.shipping_profile_id, '9');
  }
  // over-long title: the error quotes it and says to shorten that one (2026-11-30)
  {
    const long = 'Blessed Visionary ' + 'x'.repeat(130);
    assert.throws(() => X.pickFields({ title: long }, ['title'], 'listing create'), (e) => e.message.includes(long) && /\b148\b/.test(e.message) && /never invent/.test(e.message));
    assert.ok(/shorten that same text yourself/i.test(X.ETSY_EDIT_TOOLS));
  }
  Object.assign(E, orig);
  console.log('etsy edit: ok');
})().catch((e) => { console.error(e); process.exit(1); });
