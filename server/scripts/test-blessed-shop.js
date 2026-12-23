// node server/scripts/test-blessed-shop.js — Blessed Visionary's shop (server/blessedShop.js): shirts are
// built from his Printify products by the catalog (shirts.json), S.C.R.I.B.E.'s descriptions come live
// from the Drive note (saved copy when it can't be read), the public list is empty until he turns the
// shop on. The cart, checkout and the order into Printify: test-blessed-checkout.js.
const assert = require('assert');
const Module = require('module');

const settings = {};
const printifyCalls = [];
const told = [];
let noteText = null;
let noteThrows = false;
const SHOP = { id: 27648841, title: 'Noir Zodiac Co.', sales_channel: 'etsy' };
let SHOPS = [SHOP];
let PAGES = null; // the shop's list split over pages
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
    if (/\/products\.json/.test(p)) { if (PAGES) { const n = Number(p.match(/[?&]page=(\d+)/)[1]); return { data: PAGES[n - 1] || [], last_page: PAGES.length }; } return { data: PRODUCTS, last_page: 1 }; }
    throw new Error(`unexpected ${p}`);
  }, draftIds: async () => { if (draftsThrow) throw new Error('db down'); return DRAFTS; } };
  if (req === './syncStore') return { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, val) => { settings[k] = String(val); } };
  if (req === './google') return { readDriveNote: async () => { if (noteThrows) throw new Error('drive down'); return noteText; } };
  if (req === './telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { told.push(t); } }) };
  if (req === './loud') return { tellAra: (k, t) => told.push(`LOUD ${t}`) };
  return load.call(this, req, parent, ...rest);
};
const shop = require('../blessedShop');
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
  // ---- every page of the shop is read (job #526), a short one in the middle and a product on the sixth included
  const tees = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'blessed-basic-tees.json'), 'utf8'));
  const filler = (n, k) => Array.from({ length: n }, (_, i) => ({ id: `z${k}-${i}`, title: `Aries ${k}-${i} | Noir Zodiac Co.`, options: [], variants: [], images: [], visible: true }));
  PAGES = [[...filler(47, 1), ...tees.slice(0, 3)], [...filler(20, 2), tees[3]], filler(50, 3), filler(50, 4), filler(50, 5), tees.slice(4)]; shop._reset();
  const far = (await shop.products({ fresh: true })).find((x) => x.id === 'basic-tee');
  assert.deepStrictEqual([...new Set(far.variants.map((x) => `${x.color}/${x.back}`))].sort(), ['Black/Gray', 'Black/Green', 'Black/Pink', 'White/Gray', 'White/Green', 'White/Pink'], 'all six Basic Tees, whatever page they are on');
  const said = await shop.statusText(); assert.match(said, /Basic Tee: on the site \(colors White, Black; back prints Pink, Green, Gray\)\n/); assert.ok(!/title doesn't say which/.test(said));
  assert.strictEqual(printifyCalls.filter((c) => /products\.json/.test(c.p)).length, 12); printifyCalls.length = 0; PAGES = null; shop._reset();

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
  assert.match(st, /Basic Tee: on the site[^\n]*NOT in Printify yet: Black, Black shirt with the Pink back print, White shirt with the Pink back print, Black shirt with the Green back print, White shirt with the Green back print, Black shirt with the Gray back print, White shirt with the Gray back print/, 'every missing shirt named, color and back print');
  assert.match(await shop.shopTag('status', { persona: 'jarvis' }), /closed \(no Stripe key saved yet\)[^\n]*Checkout opening soon[\s\S]*Orders from the site: none yet/, 'checkout closed is said');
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
  assert.match(st, /NOT in Printify yet:[^\n]*Black shirt with the Gray back print \(made as a draft, not published yet\), White shirt with the Gray back print(?! \()/);
  assert.ok(!/Pink back print \(made as a draft/.test(st), 'only the drafted color is marked');
  GRAY.title = 'Blessed Visionary Black Tee Grey Head'; shop._reset(); assert.match(await shop.shopTag('status', { persona: 'jarvis' }), /Black shirt with the Gray back print \(made as a draft/, 'grey is gray'); GRAY.title = 'Blessed Visionary Basic Tee Gray Head';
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

  console.log('blessed shop: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
