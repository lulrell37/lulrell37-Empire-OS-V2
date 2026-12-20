// node server/scripts/test-blessed-shop.js — Blessed Visionary's shop (server/blessedShop.js): shirts are
// built from his Printify products by the catalog (shirts.json), S.C.R.I.B.E.'s descriptions come live
// from the Drive note (saved copy when it can't be read), the public list is empty until he turns the
// shop on, checkout stays closed without Stripe + his switch and prices from the server only, the Stripe
// webhook checks its signature and places ONE Printify order per paid session (held, never sent to
// production), and every failure reaches him.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const settings = {};
const printifyCalls = [];
const told = [];
let noteText = null;
let noteThrows = false;
let printifyOrderFails = false;
const SHOP = { id: 27648841, title: 'Noir Zodiac Co.', sales_channel: 'etsy' };
let SHOPS = [SHOP];
let DRAFTS = []; let draftsThrow = false;
const v = (id, price, opts, extra = {}) => ({ id, price, options: opts, is_enabled: true, is_available: true, title: '', cost: 7777, ...extra });
const OPTS = [{ name: 'Colors', type: 'color', values: [{ id: 1, title: 'White' }, { id: 2, title: 'Black' }] }, { name: 'Sizes', type: 'size', values: [{ id: 10, title: 'M' }, { id: 11, title: 'L' }, { id: 12, title: '2XL' }, { id: 13, title: '3XL' }] }];
const img = (pid, label, extra = {}) => ({ src: `https://images.printify.com/mockup/${pid}/1/2/x.jpg?camera_label=${label}`, variant_ids: [], ...extra });
const PRODUCTS = [
  { id: 'dfw', title: 'Blessed Visionary Doves Fly White Tee', options: OPTS, variants: [v(101, 2999, [1, 10]), v(102, 2999, [1, 11]), v(103, 3399, [1, 12]), v(104, 3599, [1, 13])], images: [img('dfw', 'size-chart'), img('dfw', 'front-2')], visible: true, external: { handle: 'https://www.etsy.com/listing/123/doves' } },
  { id: 'm1124', title: 'Blessed Visionary Mark 11:24 Tee', options: OPTS, variants: [v(201, 3199, [1, 10]), v(202, 3199, [2, 10]), v(203, 3499, [2, 11], { is_enabled: false })], images: [img('m1124', 'back-2'), img('m1124', 'front-2', { is_default: true })], visible: true },
  { id: 'dlw', title: 'Blessed Visionary Dove Logo White', options: OPTS, variants: [v(301, 2799, [1, 10])], images: [img('dlw', 'front-2'), { src: 'http://evil.example/x.jpg' }], visible: true },
  { id: 'bw', title: 'Blessed Visionary White Basic', options: OPTS, variants: [v(101, 2499, [1, 10])], images: [img('bw', 'front-2')], visible: true },
  { id: 'bb', title: 'Blessed Visionary Black Tee', options: OPTS, variants: [v(401, 2499, [2, 10])], images: [], visible: true },
  { id: 'copy', title: 'Copy of Unisex Heavy Cotton Tee', options: OPTS, variants: [v(1, 100, [1, 10])], images: [], visible: true },
  // The real Doves Fly Black (job #494): titled "Copy of…" in Printify, listed by id in shirts.json.
  { id: '6b244991d86520eb000e64ff', title: 'Copy of Unisex Heavy Cotton Tee', options: OPTS, variants: [v(601, 2999, [2, 10]), v(602, 2999, [2, 11])], images: [img('6b244991d86520eb000e64ff', 'front-2')], visible: true },
  { id: 'aries', title: 'Aries Phone Case | Noir Zodiac Co.', options: OPTS, variants: [v(1, 100, [1, 10])], images: [], visible: true },
  { id: 'hid', title: 'Blessed Visionary Doves Fly Black Tee', options: OPTS, variants: [v(501, 2999, [2, 10])], images: [], visible: false },
];

const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './printify') return { api: async (method, p, body) => {
    printifyCalls.push({ method, p, body });
    if (p === '/shops.json') return SHOPS;
    if (/\/products\.json/.test(p)) return { data: PRODUCTS, last_page: 1 };
    if (/\/orders\.json$/.test(p)) { if (printifyOrderFails) throw new Error('Printify 400 on POST /orders: address invalid'); return { id: 'po_1' }; }
    throw new Error(`unexpected ${p}`);
  }, draftIds: async () => { if (draftsThrow) throw new Error('db down'); return DRAFTS; } };
  if (req === './syncStore') return { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, val) => { settings[k] = String(val); } };
  if (req === './google') return { readDriveNote: async () => { if (noteThrows) throw new Error('drive down'); return noteText; } };
  if (req === './telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { told.push(t); } }) };
  if (req === './loud') return { tellAra: (k, t) => told.push(`LOUD ${t}`) };
  return load.call(this, req, parent, ...rest);
};
const shop = require('../blessedShop');
const stripeCalls = [];
shop._setFetch(async (url, opts) => {
  stripeCalls.push({ url, opts });
  return { ok: true, status: 200, json: async () => ({ id: 'cs_test', url: 'https://checkout.stripe.com/c/pay/cs_test' }) };
});

const NOTE = `BLESSED VISIONARY — SHIRT PRODUCT DESCRIPTIONS (5 designs, 7 colorway options) — Job #493

1) BLESSED VISIONARY DOVES FLY — White, Black
Two doves in flight, one shirt, one mission.

2) BLESSED VISIONARY MARK 11:24 T-SHIRT — Black, White
"Therefore I say unto you, What things soever ye desire." Scripture on cotton.

3) BLESSED VISIONARY DOVE LOGO — White only
The mark, stripped down.

4) BLESSED VISIONARY BASIC TEE — Black or White, back-print head color: Pink / Green / Gray
The staple.

Colorway count: Doves Fly (2) ... = 7 total. Written by S.C.R.I.B.E. for task #493.`;

(async () => {
  // ---- the catalog file: his titles, the locked fallback copy, never served publicly
  const cat = shop.catalog();
  assert.deepStrictEqual(cat.map((x) => x.title), ['Blessed Visionary Doves Fly', 'Blessed Visionary Mark 11:24', 'Blessed Visionary Dove Logo', 'Blessed Visionary Basic Tee']);
  assert.ok(cat.every((x) => x.description && x.description.length > 80), 'every shirt has its saved copy as the fallback');
  assert.match(cat[1].description, /Mark 11:24 \(KJV\)/);

  // ---- the note parser
  const secs = shop.parseNote(NOTE);
  assert.strictEqual(secs.length, 4);
  assert.ok(!secs.some((s) => /Colorway count|Written by/.test(s.text)), 'trailer lines never ride into a description');
  assert.deepStrictEqual(shop.parseNote('1) Buy milk\n2) Call mom'), [], 'a numbered list that is not the shirts is not a section');
  const att = shop.attach(cat, secs);
  assert.strictEqual(att.get('doves-fly'), 'Two doves in flight, one shirt, one mission.');
  assert.match(att.get('mark-11-24'), /Scripture on cotton/);
  assert.strictEqual(att.get('dove-logo'), 'The mark, stripped down.', 'Dove Logo never takes the Doves Fly copy (or the reverse)');
  assert.strictEqual(att.get('basic-tee'), 'The staple.');
  // Two sections that both fit one shirt: nothing attached rather than a guess.
  assert.strictEqual(shop.attach(cat, [{ head: 'BLESSED VISIONARY BASIC TEE', text: 'a' }, { head: 'BLESSED VISIONARY BASIC TEE (v2)', text: 'b' }]).get('basic-tee'), undefined);

  // ---- the shop SHOWS by default (his order, job #494); 'off' hides it
  noteText = NOTE;
  assert.strictEqual(await shop.shopOn(), true, 'nothing saved = showing');
  settings.blessed_shop = 'off';
  assert.deepStrictEqual(await shop.publicProducts(), [], "'off' = hidden");
  settings.blessed_shop = 'OFF ';
  assert.strictEqual(await shop.shopOn(), false, 'any case / spacing of off hides it');
  settings.blessed_shop = 'on';
  assert.strictEqual(await shop.shopOn(), true);
  delete settings.blessed_shop;
  shop._reset();
  assert.strictEqual((await shop.publicProducts()).length, 4, 'shown by default');
  // A shirt that's in Printify but not in shirts.json shows by itself; one whose title names no design is listed for him, never guessed.
  {
    const all = [...PRODUCTS, { id: 'faith', title: 'Blessed Visionary Walk By Faith Tee - Black', options: OPTS, variants: [v(901, 2999, [2, 10])], images: [img('faith', 'front-2')], visible: true, description: '<p>Walk by faith.</p>' }];
    const auto = shop.unlisted(shop.catalog(), all);
    assert.strictEqual(auto.length, 1, 'only the shirt missing from shirts.json is added');
    assert.strictEqual(auto[0].sh.title, 'Blessed Visionary Walk By Faith Tee', 'it keeps his Printify title, without the color');
    const hid = shop.notShown(shop.catalog(), all).map((p) => p.title);
    assert.ok(hid.includes('Blessed Visionary Black Tee') && hid.includes('Copy of Unisex Heavy Cotton Tee') && !hid.some((t) => /Zodiac/.test(t)), 'unnamed products are listed for him to check, zodiac never');
  }
  assert.ok((await shop.publicProducts()).every((x) => x.etsy === ''), 'no Etsy link on the site unless he turns them on (the old Etsy connection may be dead)');
  settings.blessed_etsy_links = 'on';
  assert.strictEqual((await shop.publicProducts())[0].etsy, 'https://www.etsy.com/listing/123/doves');
  delete settings.blessed_etsy_links;
  // ---- the full list
  const items = await shop.products({ fresh: true });
  assert.deepStrictEqual(items.map((i) => i.id), ['doves-fly', 'mark-11-24', 'dove-logo', 'basic-tee']);
  const df = items[0];
  assert.strictEqual(df.title, 'Blessed Visionary Doves Fly', 'his title, not Printify\'s');
  assert.strictEqual(df.description, 'Two doves in flight, one shirt, one mission.', 'live note copy');
  assert.ok(!df.variants.some((x) => x.product === 'hid'), 'a hidden Printify product never shows');
  assert.deepStrictEqual(df.colors, ['Black', 'White'], 'Doves Fly Black (the "Copy of…" product) joins by id, White by title');
  assert.ok(df.variants.some((x) => x.product === '6b244991d86520eb000e64ff' && x.color === 'Black'));
  assert.ok(!df.variants.some((x) => x.product === 'copy'), 'an unlisted "Copy of…" product is never pulled in');
  assert.ok(df.images.includes(PRODUCTS[0].images[1].src) && df.images.every((u) => /front/.test(u)), 'front mockups, size chart never');
  assert.ok(!df.images.some((u) => /size-chart/.test(u)), 'no size chart as a product picture');
  assert.strictEqual(df.etsy, 'https://www.etsy.com/listing/123/doves');
  // Sizes stop at XL (owner, 2026-12-20): Printify's 2XL / 3XL variants never reach the page, the price range or checkout.
  assert.ok(!df.sizes.some((z) => /2XL|3XL/.test(z)) && !df.variants.some((x) => /2XL|3XL/.test(x.size || '')), 'no size past XL on the card');
  assert.deepStrictEqual(df.sizes, ['M', 'L'], 'sizes in size order');
  assert.ok(!df.variants.some((x) => x.id === 103 || x.id === 104), '2XL / 3XL variants dropped');
  assert.strictEqual(df.priceMax, 2999, 'a 2XL price never makes "From" range');
  const mk = items[1];
  assert.deepStrictEqual(mk.variants.map((x) => x.id), [201, 202], 'disabled variant left out');
  assert.deepStrictEqual(mk.colors, ['White', 'Black']);
  assert.ok(!items[2].images.some((u) => /evil/.test(u)), 'only Printify https images');
  assert.ok(!JSON.stringify(items).includes('7777') && !JSON.stringify(items).includes('cost'), 'cost never leaves the server');
  assert.ok(!JSON.stringify(items).match(/zodiac|aries|Copy of/i), 'no zodiac, no "Copy of"');
  assert.ok(!items.some((i) => i.variants.some((x) => x.product === 'bb')), 'an unnamed "Black Tee" isn\'t guessed into a shirt');
  assert.strictEqual(items[3].variants[0].product, 'bw');

  // ---- a rush on a cold cache: one Printify read
  shop._reset();
  const n0 = printifyCalls.length;
  await Promise.all([shop.products(), shop.products(), shop.products()]);
  assert.strictEqual(printifyCalls.length - n0, 2, 'one shops + one products read for three visitors');
  // ---- the Basic Tee's back print: listed ids carry it, a new colorway named in Printify joins by itself
  const basic = cat.find((x) => x.key === 'basic-tee');
  const got = shop.productsFor(basic, [
    { id: '6b246f67df0a4e984902be41', title: 'Blessed Visionary Black Tee', visible: true },
    { id: 'g', title: 'Blessed Visionary Basic Tee Gray', visible: true },
    { id: 'h', title: 'Blessed Visionary Basic Tee Gray', visible: false },
    { id: 'z', title: 'Aries Basic Zodiac', visible: true },
  ]).map((x) => `${x.p.id}:${x.back}`);
  assert.deepStrictEqual(got, ['6b246f67df0a4e984902be41:Green', 'g:Gray']);
  const m = shop.merge(basic, [{ p: PRODUCTS[3], back: 'Pink' }, { p: { ...PRODUCTS[4], id: 'bb2' }, back: 'Green' }], 'x');
  assert.deepStrictEqual(m.backs, ['Pink', 'Green']);
  assert.ok(m.variants.every((x) => x.back && x.product));
  // ---- note unreadable: the saved copy, never empty or made up
  noteThrows = true;
  let again = await shop.products({ fresh: true });
  assert.strictEqual(again[0].description, cat[0].description);
  noteThrows = false; noteText = null;
  again = await shop.products({ fresh: true });
  assert.strictEqual(again[1].description, cat[1].description, 'no note yet = saved copy');
  noteText = NOTE;
  await shop.products({ fresh: true });

  // ---- checkout gates
  const tryCheckout = (b) => shop.startCheckout(b, 'https://x.test/blessed/').then((u) => ({ u }), (e) => ({ e }));
  let r = await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw' });
  assert.strictEqual(r.e.status, 503, 'no Stripe key = closed');
  settings.stripe_secret_key = 'sk_test_x';
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw' })).e.status, 503, 'not switched on = closed');
  settings.blessed_checkout = 'live';
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw' })).e.status, 503, 'no webhook secret = closed (a paid order could not be confirmed)');
  settings.stripe_webhook_secret = 'whsec_test';
  settings.blessed_shop = 'off';
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw' })).e.status, 503, 'shop hidden = closed');
  settings.blessed_shop = 'on';
  assert.ok((await shop.checkoutState()).open);
  assert.strictEqual((await shop.publicProducts()).length, 4, 'shop on = shown');
  r = await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw', price: 1 });
  assert.strictEqual(r.u, 'https://checkout.stripe.com/c/pay/cs_test');
  const body = decodeURIComponent(stripeCalls[0].opts.body);
  assert.match(body, /\[unit_amount\]=2999/, 'the server\'s price, never the browser\'s');
  assert.match(body, /metadata\[product\]=dfw/, 'the real Printify product goes in the metadata');
  assert.match(body, /metadata\[variant\]=101/);
  assert.match(body, /success_url=https:\/\/x\.test\/blessed\/\?order=thanks#shop/);
  assert.strictEqual((await tryCheckout({ product: 'nope', variant: 101 })).e.status, 400);
  assert.strictEqual((await tryCheckout({ product: 'mark-11-24', variant: 203 })).e.status, 400, 'a disabled variant can\'t be bought');
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 103, from: 'dfw' })).e.status, 400, 'a 2XL can\'t be bought by sending its id');
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw', qty: 11 })).e.status, 400);
  assert.strictEqual((await tryCheckout({ product: 'doves-fly', variant: 101, from: 'dfw', qty: 0 })).e.status, 400);

  // ---- Stripe signature
  const raw = (o) => Buffer.from(JSON.stringify(o));
  const sign = (buf, secret = 'whsec_test', t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.`).update(buf).digest('hex')}`;
  const b0 = raw({ type: 'ping' });
  assert.ok(shop.verifyStripe(b0, sign(b0), 'whsec_test'));
  assert.ok(!shop.verifyStripe(b0, sign(b0, 'other'), 'whsec_test'), 'wrong secret');
  assert.ok(!shop.verifyStripe(b0, sign(b0, 'whsec_test', Math.floor(Date.now() / 1000) - 900), 'whsec_test'), 'replayed old event');
  assert.ok(!shop.verifyStripe(b0, '', 'whsec_test'));
  assert.ok(!shop.verifyStripe(b0, sign(b0), ''), 'no secret saved = nothing accepted');
  assert.strictEqual((await shop.webhook(b0, 'garbage')).status, 400);

  // ---- a paid session: one Printify order, held, he's told
  const session = { id: 'cs_paid_1', payment_status: 'paid', amount_total: 2999, metadata: { site: 'blessed', product: 'dfw', variant: '101', qty: '1' },
    customer_details: { email: 'buyer@x.co', name: 'Jay Doe', address: { country: 'US', state: 'MD', line1: '1 Main', city: 'Waldorf', postal_code: '20601' } } };
  assert.strictEqual(await shop.onPaid(session), 'ordered');
  const order = printifyCalls.filter((c) => /orders\.json$/.test(c.p));
  assert.strictEqual(order.length, 1);
  assert.deepStrictEqual(order[0].body.line_items, [{ product_id: 'dfw', variant_id: 101, quantity: 1 }]);
  assert.strictEqual(order[0].body.external_id, 'cs_paid_1');
  assert.strictEqual(order[0].body.address_to.first_name, 'Jay');
  assert.ok(!printifyCalls.some((c) => /send_to_production/.test(c.p)), 'never sent to production: he approves in Printify');
  assert.match(told.pop(), /\$29\.99 paid[\s\S]*ON HOLD/);
  assert.strictEqual(await shop.onPaid(session), 'duplicate', 'Stripe retrying the same event places nothing twice');
  assert.strictEqual(JSON.parse(settings.blessed_orders).cs_paid_1.state, 'on hold in Printify');
  // Two copies of one event at the same moment: still one order.
  const s2 = { ...session, id: 'cs_paid_2' };
  const both = await Promise.all([shop.onPaid(s2), shop.onPaid(s2)]);
  assert.deepStrictEqual(both.sort(), ['duplicate', 'ordered']);
  assert.strictEqual(printifyCalls.filter((c) => /orders\.json$/.test(c.p)).length, 2);
  // Not paid, or not ours: nothing.
  assert.strictEqual(await shop.onPaid({ ...session, id: 'cs_u', payment_status: 'unpaid' }), 'ignored');
  assert.strictEqual(await shop.onPaid({ ...session, id: 'cs_o', metadata: { site: 'empire' } }), 'ignored');
  // Printify refuses: he's told plainly, the record says failed.
  printifyOrderFails = true;
  assert.strictEqual(await shop.onPaid({ ...session, id: 'cs_fail' }), 'failed');
  assert.match(told.pop(), /did NOT go in[\s\S]*address invalid/);
  printifyOrderFails = false;
  // An unreadable order list: no order (never risk a second one), and he's told.
  const keep = settings.blessed_orders;
  settings.blessed_orders = '{broken';
  const before = printifyCalls.length;
  assert.strictEqual(await shop.onPaid({ ...session, id: 'cs_x' }), 'failed');
  assert.strictEqual(printifyCalls.length, before);
  assert.match(told.pop(), /couldn't read the order list/);
  settings.blessed_orders = keep;
  // Through the webhook, signed.
  const evb = raw({ type: 'checkout.session.completed', data: { object: { ...session, id: 'cs_hook' } } });
  assert.strictEqual((await shop.webhook(evb, sign(evb))).status, 200);
  await new Promise((ok) => setTimeout(ok, 30));
  assert.ok(JSON.parse(settings.blessed_orders).cs_hook, 'webhook placed the order');

  // ---- the shop: shop 27648841 by default, even when the account has others
  shop._reset();
  SHOPS = [{ id: 1, title: 'Some Other Shop', sales_channel: 'shopify' }, SHOP];
  assert.strictEqual(String((await shop.pickShop()).id), '27648841');
  SHOPS = [{ id: 2, title: 'Blessed Visionary Test', sales_channel: 'custom' }, SHOP];
  assert.strictEqual(String((await shop.pickShop()).id), '27648841', 'a new shop named Blessed never takes over from where his products are');
  settings.blessed_printify_shop = '2';
  assert.strictEqual(String((await shop.pickShop()).id), '2', 'a saved choice still wins');
  delete settings.blessed_printify_shop;
  SHOPS = [SHOP];

  // ---- [BLESSED_SHOP]: status, and on / off only on his own words judged by meaning
  const fake = require('./fake-intent').install({ 'blessed shop': { 'Take the shirts off the Blessed Visionary site for now': 'YES', 'Put the shop back up': 'YES', 'Why is the shop showing?': 'NO' } });
  settings.blessed_shop = 'on'; shop._reset();
  let st = await shop.shopTag('', { persona: 'ara', asked: 'is the shop up?' });
  assert.match(st, /ON \(showing\)/);
  assert.match(st, /27648841/);
  assert.match(st, /Doves Fly: on the site \(colors Black, White\)/);
  assert.match(st, /Basic Tee: on the site[^\n]*NOT in Printify yet: Black, Pink back print, Green back print, Gray back print/, 'missing colorways named');
  assert.match(st, /Checkout: open/);
  delete settings.blessed_checkout;
  assert.match(await shop.shopTag('status', { persona: 'jarvis' }), /closed \(checkout not switched on[^\n]*Coming soon/, 'checkout closed is said');
  settings.blessed_checkout = 'live';
  assert.match(await shop.shopTag('', { persona: 'selene' }), /not yours/);
  assert.match(await shop.shopTag('maybe', { persona: 'jarvis' }), /use \[BLESSED_SHOP\]/);
  // Not his words: nothing changes, no model call
  let calls = fake.calls.length;
  assert.match(await shop.shopTag('off', { persona: 'ara', asked: '' }), /not changed/);
  assert.match(await shop.shopTag('off', { persona: 'ara', asked: '[SENT ON YOUR OWN, 9:00 AM ET — not a reply to him] shop report' }), /not changed/, 'a bot-sent turn never hides it');
  assert.match(await shop.shopTag('off', { persona: 'jarvis', asked: 'Take the shirts off the Blessed Visionary site for now', depth: 2 }), /not changed/, 'a deep relay never hides it');
  assert.strictEqual(fake.calls.length, calls, 'no model call for those');
  assert.strictEqual(settings.blessed_shop, 'on');
  // His words, but a question: NO = nothing changes
  assert.match(await shop.shopTag('off', { persona: 'ara', asked: 'Why is the shop showing?' }), /not changed/);
  assert.strictEqual(settings.blessed_shop, 'on');
  // Model down = nothing changes
  fake.down = true;
  assert.match(await shop.shopTag('off', { persona: 'ara', asked: 'Hide it now please' }), /not changed/);
  fake.down = false;
  assert.strictEqual(settings.blessed_shop, 'on');
  // His order: hidden, then back
  assert.match(await shop.shopTag('off', { persona: 'ara', asked: 'Take the shirts off the Blessed Visionary site for now' }), /now OFF/);
  assert.strictEqual(settings.blessed_shop, 'off');
  assert.deepStrictEqual(await shop.publicProducts(), []);
  assert.match(await shop.shopTag('on', { persona: 'jarvis', asked: 'Put the shop back up', depth: 1 }), /now ON/);
  assert.strictEqual((await shop.publicProducts()).length, 4);
  // Printify unreadable: status says so, never claims a list
  shop._reset(); const keepP = PRODUCTS.slice(); PRODUCTS.length = 0;
  // (empty shop = no shirts on the site, each named)
  st = await shop.shopTag('status', { persona: 'jarvis' });
  assert.match(st, /Doves Fly: NOT on the site/);
  PRODUCTS.push(...keepP); shop._reset();
  assert.match(shop.BLESSED_SHOP_TOOLS, /never create new ones/);

  // ---- a gray-head draft made by [PRINTIFY_COLORWAY] stays off the site until it is published
  const GRAY = { id: 'gray1', title: 'Blessed Visionary Basic Tee Gray Head', options: OPTS, variants: [v(701, 2499, [2, 10])], images: [img('gray1', 'back-2')], visible: true };
  PRODUCTS.push(GRAY); DRAFTS = [{ id: 'gray1', title: GRAY.title }]; shop._reset();
  let gb = (await shop.products({ fresh: true })).find((x) => x.id === 'basic-tee');
  assert.ok(!gb.variants.some((x) => x.product === 'gray1') && !gb.backs.includes('Gray'), 'a draft is never offered on the site');
  st = await shop.shopTag('status', { persona: 'jarvis' });
  assert.match(st, /DRAFTS, kept off the site[\s\S]*Gray Head" \(gray1\)/);
  assert.match(st, /NOT in Printify yet:[^\n]*Gray back print \(made as a draft, not published yet\)/);
  assert.ok(!/Pink back print \(made as a draft/.test(st), 'only the drafted color is marked');
  // published another way (Printify gives it a sales-channel id): shows by itself, with its Gray back print
  GRAY.external = { id: 'etsy-9' }; shop._reset();
  gb = (await shop.products({ fresh: true })).find((x) => x.id === 'basic-tee');
  assert.ok(gb.variants.some((x) => x.product === 'gray1' && x.back === 'Gray'));
  delete GRAY.external;
  // published with [PRINTIFY_PUBLISH] (the draft list no longer has it): shows
  DRAFTS = []; shop._reset();
  gb = (await shop.products({ fresh: true })).find((x) => x.id === 'basic-tee');
  assert.ok(gb.backs.includes('Gray'));
  // held by its title only (its id never got saved): still off the site
  DRAFTS = [{ title: 'blessed visionary basic tee  GRAY head' }]; shop._reset();
  gb = (await shop.products({ fresh: true })).find((x) => x.id === 'basic-tee');
  assert.ok(!gb.backs.includes('Gray'), 'held off by its title');
  // the draft list unreadable: the site still loads, and the last list read still holds the draft back
  draftsThrow = true; shop._reset();
  const still = await shop.products({ fresh: true });
  assert.ok(still.length >= 4 && !still.find((x) => x.id === 'basic-tee').backs.includes('Gray'));
  draftsThrow = false; PRODUCTS.pop(); shop._reset();

  // ---- the page script never puts server text in as HTML
  const js = fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'site.js'), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(js), 'textContent only');
  assert.match(js, /checkout\\\.stripe\\\.com/, 'only a Stripe checkout page is followed');
  console.log('blessed shop: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
