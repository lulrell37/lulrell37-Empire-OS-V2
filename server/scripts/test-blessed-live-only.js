// node server/scripts/test-blessed-live-only.js — Blessed Visionary (owner, 2026-12-22, job #520): the moving line is one endless
// strip, nothing says "coming soon", everything for sale comes from Printify (no typed-in case), and photo slots are labelled.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('../blessedShop');
const SITE = path.join(__dirname, '..', 'site-blessed');
const read = (f) => fs.readFileSync(path.join(SITE, f), 'utf8');
const html = read('index.html'), css = read('styles.css'), js = read('site.js') + read('shop.js') + read('product.js') + read('checkout.js');

// 1. The moving line: two identical copies, one animation on the strip, exactly one copy long, no stray space on the strip.
const copies = [...html.matchAll(/<div class="band-copy">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
assert.strictEqual(copies.length, 2); assert.strictEqual(copies[0], copies[1], 'the two copies are the same');
const words = [...copies[0].matchAll(/<span>(\w+)<\/span><i>✦<\/i>/g)].map((m) => m[1]);
assert.ok(words.length >= 12 && words.every((w, i) => w === ['Purpose', 'Faith', 'Vision', 'Discipline'][i % 4]), 'his four words, in order, whole rounds');
assert.strictEqual(words.length % 4, 0, 'a copy ends where the next one starts');
const rule = (sel) => { const m = css.match(new RegExp(`(?:^|\\n)${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`)); assert.ok(m, sel); return m[1]; };
assert.match(css, /@keyframes band \{ from \{ transform: translate3d\(0, 0, 0\); \} to \{ transform: translate3d\(-50%, 0, 0\); \} \}/);
assert.match(rule('.band-strip'), /width: max-content; animation: band \d+s linear infinite/);
assert.ok(!/gap|padding|margin/.test(rule('.band-strip')) && !/gap|padding|margin/.test(rule('.band-copy')), 'space outside a copy would show as a jump');
assert.match(rule('.band-copy'), /min-width: 100vw/, 'a wide screen never sees the end');
assert.ok(!/\.band (span|i)[^{]*\{[^}]*animation/.test(css) && (css.match(/animation: band/g) || []).length === 1, 'the words never move on their own');

// 2. No "coming soon" or "launching soon" anywhere a visitor can read, and no product, price or drawing typed into the page.
for (const [n, t] of [['index.html', html], ['site.js', js.replace(/\/\/.*$/gm, '')]]) assert.ok(!/(coming|launching)\s+soon/i.test(t), `${n} says nothing is coming soon`);
const seen = html.replace(/<!--[\s\S]*?-->/g, '');
assert.ok(!/\$\d/.test(seen), 'no price typed in'); assert.ok(!/Mountain Case|first drop/i.test(seen), 'no case typed in');
assert.ok(!fs.readdirSync(SITE).some((f) => /case.*\.svg$/.test(f)), 'the drawn case is gone');

// 3. What a product is.
const P = (id, title, extra = {}) => ({ id, title, visible: true, options: [{ type: 'size', values: [{ id: 1, title: 'M' }] }], variants: [{ id: 7, price: 2999, is_enabled: true, options: [1] }],
  images: [{ src: `https://images.printify.com/mockup/${id}/7/1/x.jpg?camera_label=front`, is_default: true, variant_ids: [7] }], ...extra });
const k = (t, x) => S.kindOf(P('x', t, x));
for (const [t, want] of [['Blessed Visionary Mark 11:24 Tee', 'shirt'], ['Blessed Visionary White Basic', 'shirt'], ['Blessed Visionary Dove Logo White', 'shirt'], ['Copy of Unisex Heavy Cotton Tee', 'shirt'],
  ['Mark 11:24 Mountain Case', 'case'], ['Blessed Visionary Doves Fly iPhone Case', 'case'], ['Mark 11:24 Mountain Case for iPhone 17', 'case'], ['Blessed Visionary Hoodie', 'hoodie'], ['Blessed Visionary Doves Fly Hooded Sweatshirt', 'hoodie'],
  ['Blessed Visionary Mug', 'accessory'], ['Blessed Visionary Dad Hat', 'accessory'], ['Blessed Visionary Pillow Case', 'accessory'],
  ['Blessed Visionary Doves Fly Joggers', 'accessory'], ['Blessed Visionary Basic Shorts', 'accessory'], ['Blessed Visionary Hooded Blanket', 'accessory'], ['Blessed Visionary Jacket', 'accessory'], ['Blessed Visionary Mark 11:24 Candle', 'accessory']]) assert.strictEqual(k(t), want, t);
for (const [t, want] of [['Let Freedom Ring Tee', 'shirt'], ['Candle in the Dark Tee', 'shirt'], ['Robe of Righteousness Tee Black', 'shirt'], ['My Cup Runneth Over', 'shirt'], ['In Case You Forgot', 'shirt'], ['Hoodie Season Tee', 'shirt'], ['Pencil Case', 'accessory'], ['AirPods Case', 'accessory']]) assert.strictEqual(k(`Blessed Visionary ${t}`, { tags: ['T-shirts'] }), want, t);
for (const [t, want] of [['Black Excellence', 'Black Excellence'], ['The Black Sheep', 'The Black Sheep'], ['Grey Area', 'Grey Area'], ['Lion Navy Hoodie', 'Lion Hoodie'], ['Lion Black Tee', 'Lion'], ['Lion Hoodie Navy', 'Lion Hoodie'], ['Black Phone Case', 'Phone Case'], ['Lion Phone Case - Matte Black', 'Lion Phone Case'], ['Black Crewneck', 'Crewneck']]) assert.strictEqual(S.unlisted([], [P('t', `Blessed Visionary ${t}`)])[0].sh.title, `Blessed Visionary ${want}`);
assert.strictEqual(k('Blessed Visionary Dove Logo', { tags: ['Hoodies', 'DTG'] }), 'hoodie', "a title that doesn't say: Printify's tags do");
assert.strictEqual(k('Blessed Visionary Dove Logo', { options: [{ type: 'size', values: [{ id: 1, title: '9oz' }] }] }), 'accessory');

// 4. A new product joins as its own thing; never as a color of the shirt with the same name; zodiac, hidden and unnamed never do.
const all = [P('tee', 'Blessed Visionary Mark 11:24 Tee'), P('case', 'Mark 11:24 Mountain Case', { description: 'Printify words' }), P('hood', 'Blessed Visionary Mark 11:24 Hoodie'), P('hood2', 'Blessed Visionary Black Hoodie'),
  P('z', 'Aries Phone Case | Dark Cosmic Ram Clear Flexi Case | Noir Zodiac Co.'), P('off', 'Blessed Visionary Doves Fly Case', { visible: false }), P('other', 'Some Other Case'), P('v', 'Blessed Visionary Black Tee')];
const shirts = S.catalog(); const mark = shirts.find((x) => x.key === 'mark-11-24');
assert.deepStrictEqual(S.productsFor(mark, all).map((x) => x.p.id), ['tee'], 'only the tee is the shirt');
const auto = S.unlisted(shirts, all).map((u) => S.merge(u.sh, u.prods, u.copy));
assert.deepStrictEqual(auto.map((x) => [x.kind, x.title]), [['case', 'Mark 11:24 Mountain Case'], ['hoodie', 'Blessed Visionary Mark 11:24 Hoodie'], ['hoodie', 'Blessed Visionary Hoodie']]);
assert.strictEqual(new Set(auto.map((x) => x.id)).size, auto.length, 'checkout ids never collide');
assert.deepStrictEqual([auto[0].price, auto[0].images[0], auto[0].description], [2999, all[1].images[0].src, 'Printify words'], "the case shows Printify's own price, photo and words");
assert.deepStrictEqual(S.notShown(shirts, all).map((p) => p.id), ['other', 'v'], 'what could not be placed is listed for J.A.R.V.I.S.');

assert.deepStrictEqual(S.productsFor(shirts.find((x) => x.key === 'doves-fly'), [P('jog', 'Blessed Visionary Doves Fly Joggers')]), [], 'joggers never join the shirt');
// Another design or cut with a shirt's name in it gets its own card (folded in, it would hide behind the tee of its color)...
const near = ['Mark 11:24 Mountain Tee', 'Blessed Visionary Mark 11:24 Long Sleeve', 'Blessed Visionary Basic Tank'].map((t, i) => P(`n${i}`, t));
assert.ok(shirts.every((sh) => !S.productsFor(sh, near).length)); assert.deepStrictEqual(S.unlisted(shirts, near).map((u) => u.sh.title), near.map((p) => p.title));
// ...while his real ones, and the gray head to come, still join theirs.
for (const [key, t] of [['mark-11-24', 'Blessed Visionary Mark 11:24 Tee'], ['doves-fly', 'Blessed Visionary Doves Fly White Tee'], ['dove-logo', 'Blessed Visionary Dove Logo White'], ['basic-tee', 'Blessed Visionary White Basic'], ['basic-tee', 'Blessed Visionary Basic Tee Gray Head']]) assert.strictEqual(S.productsFor(shirts.find((x) => x.key === key), [P('r', t)]).length, 1, t);
// The same color twice can't share a card: every product stays visible and is ordered as itself.
const C = (id, title, color) => P(id, title, { options: [{ type: 'color', values: [{ id: 9, title: color }] }, { type: 'size', values: [{ id: 1, title: 'M' }] }], variants: [{ id: 7, price: 2999, is_enabled: true, options: [9, 1] }] });
const cards = (list) => [...shirts.map((sh) => S.merge(sh, S.productsFor(sh, list), '')).filter(Boolean), ...S.unlisted(shirts, list).map((u) => S.merge(u.sh, u.prods, ''))];
const same = [C('new', 'Blessed Visionary Mark 11:24 Tee Red Print', 'Black'), C('old', 'Blessed Visionary Mark 11:24 Tee', 'Black'), C('w', 'Blessed Visionary Mark 11:24 White Tee', 'White'), C('rh', 'Blessed Visionary Basic Tee Red Head', 'Black'), C('gh', 'Blessed Visionary Basic Tee Grey Head', 'Black'), C('l1', 'Blessed Visionary Lion Tee', 'Black'), C('l2', 'Blessed Visionary Lion Back Print Tee', 'Black')];
const got = cards(same); const where = (id) => got.filter((c) => c.variants.some((v) => v.product === id));
for (const p of same) assert.strictEqual(where(p.id).length, 1, `${p.title} is on exactly one card`);
for (const c of got) { const seen = c.variants.map((v) => [v.color, v.back, v.size].join('|')); assert.strictEqual(new Set(seen).size, seen.length, `${c.title}: every pick is one product`); }
assert.strictEqual(new Set(got.map((c) => c.id)).size, got.length); assert.strictEqual(where('old')[0].id, 'mark-11-24', 'the plain name keeps the card'); assert.strictEqual(where('w')[0].id, 'mark-11-24');
assert.strictEqual(where('gh')[0].variants[0].back, 'Gray'); assert.notStrictEqual(where('rh')[0].id, 'basic-tee', 'a red head is never sold as a pink one');
assert.deepStrictEqual(S.unlisted(shirts, [C('a', 'Blessed Visionary Lion Hoodie Black', 'Black'), C('b', 'Blessed Visionary Lion Hoodie White', 'White')]).map((u) => [u.sh.title, u.prods.length]), [['Blessed Visionary Lion Hoodie', 2]]);
// A case with a finish: both can be picked, each at its own price; a finish with one value isn't a choice.
const fin = (names) => S.shape(P('fc', 'Mark 11:24 Mountain Case', { options: [{ type: 'size', values: [{ id: 1, title: 'iPhone 17' }] }, { name: 'Surface', type: 'surface', values: names.map((t, i) => ({ id: 10 + i, title: t })) }],
  variants: names.map((t, i) => ({ id: 7 + i, price: 2999 + i * 200, is_enabled: true, options: [1, 10 + i] })) })).variants.map((v) => [v.size, v.price]);
assert.deepStrictEqual(fin(['Glossy', 'Matte']), [['iPhone 17 · Glossy', 2999], ['iPhone 17 · Matte', 3199]]);
assert.deepStrictEqual(fin(['Glossy']), [['iPhone 17', 2999]]);

// 5. Photo slots are labelled in the page, named in the README, and their names are ones the server will serve.
const PUBLIC = new RegExp(fs.readFileSync(path.join(__dirname, '..', 'routes', 'blessedSite.js'), 'utf8').match(/const PUBLIC = \/(.+)\/;/)[1]);
const slots = [...html.matchAll(/data-photo="([^"]+)"/g)].map((m) => m[1]).concat('photo-look-1.jpg');
assert.deepStrictEqual(slots, ['photo-hero.jpg', 'photo-story.jpg', 'photo-look-1.jpg']);
for (const f of slots) { assert.ok(read('README.md').includes(f), `${f} is in the README`); assert.ok(PUBLIC.test(`/${f}`), `${f} can be served`); }
assert.match(html, /data-photo-row="photo-look-" hidden/, 'the picture wall stays away until a picture is in');
console.log('test-blessed-live-only: ok');
