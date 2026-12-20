// node server/scripts/test-blessed-colorway-photos.js — every Blessed Visionary colorway shows its own photo
// (owner, 2026-12-20: "I need all the shirts on there"). The card showed one mockup whatever color was picked,
// so on a phone the white Doves Fly, white Mark 11:24 and the black Basic Tees were never seen.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require(path.join(__dirname, '..', 'blessedShop.js'));
const P = require(path.join(__dirname, '..', '..', 'scripts', 'blessed-preview.js'));

const OPTS = [{ type: 'color', values: [{ id: 1, title: 'White' }, { id: 2, title: 'Black' }] }, { type: 'size', values: [{ id: 10, title: 'M' }, { id: 11, title: 'L' }] }];
const v = (id, opts) => ({ id, price: 2499, cost: 9999, options: opts, is_enabled: true, is_available: true });
const im = (pid, vid, label, ids, extra = {}) => ({ src: `https://images.printify.com/mockup/${pid}/${vid}/1/x.jpg?camera_label=${label}`, variant_ids: ids, ...extra });

// 1. Printify's own variant_ids: each color gets its own front, never the size chart or another color's photo.
const mark = { id: 'mk', title: 'Blessed Visionary Mark 11:24 Tee', visible: true, options: OPTS,
  variants: [v(100, [1, 10]), v(101, [1, 11]), v(200, [2, 10]), v(201, [2, 11])],
  images: [im('mk', 200, 'front-2', [200, 201], { is_default: true }), im('mk', 100, 'size-chart', [100, 101]), im('mk', 100, 'front-2', [100, 101]), im('mk', 100, 'folded', [100, 101])] };
const m = S.merge({ key: 'mark-11-24', title: 'Blessed Visionary Mark 11:24' }, [{ p: mark, back: '' }], '');
const imgOf = (it, color, back = '') => [...new Set(it.variants.filter((x) => x.color === color && (x.back || '') === back).map((x) => x.image))];
assert.deepStrictEqual(imgOf(m, 'White'), [mark.images[2].src], 'white gets the white front, not the size chart or folded shot');
assert.deepStrictEqual(imgOf(m, 'Black'), [mark.images[0].src], 'black gets the black front');
assert.ok(!JSON.stringify(m).includes('imageBack') && !JSON.stringify(m).includes('9999'), 'no internal field, no cost leaves');

// 2. Several products make one card: a photo never crosses products, even with the same variant id (Printify reuses them).
const dfW = { id: 'dfw', title: 'Blessed Visionary Doves Fly White Tee', visible: true, options: OPTS, variants: [v(100, [1, 10])], images: [im('dfw', 100, 'front-2', [100])] };
const dfB = { id: 'dfb', title: 'Copy of Unisex Heavy Cotton Tee', visible: true, options: OPTS, variants: [v(100, [2, 10])], images: [im('dfb', 100, 'front-2', [100])] };
const d = S.merge({ key: 'doves-fly', title: 'Blessed Visionary Doves Fly' }, [{ p: dfB, back: '' }, { p: dfW, back: '' }], '');
assert.deepStrictEqual(imgOf(d, 'Black'), [dfB.images[0].src]);
assert.deepStrictEqual(imgOf(d, 'White'), [dfW.images[0].src]);

// 3. Back-print colorways (same front, a different head on the back) show their back mockup.
const basic = (id, color) => ({ id, title: 'Blessed Visionary Black Tee', visible: true, options: OPTS, variants: [v(300, [color, 10])],
  images: [im(id, 300, 'front-2', [300]), im(id, 300, 'back-2', [300])] });
const b = S.merge({ key: 'basic-tee', title: 'Blessed Visionary Basic Tee' }, [{ p: basic('pk', 2), back: 'Pink' }, { p: basic('gr', 2), back: 'Green' }], '');
assert.deepStrictEqual(imgOf(b, 'Black', 'Pink'), [basic('pk', 2).images[1].src], 'pink-head back mockup');
assert.deepStrictEqual(imgOf(b, 'Black', 'Green'), [basic('gr', 2).images[1].src], 'green-head back mockup');
// ...but a shirt with no back print keeps its front even when a back mockup exists.
assert.deepStrictEqual(imgOf(S.merge({ key: 'x', title: 'X' }, [{ p: basic('pk', 2), back: '' }], ''), 'Black'), [basic('pk', 2).images[0].src]);

// 4. Not a photo: a non-Printify address, a size chart only, a variant that's disabled, or none at all.
const bad = { id: 'bd', title: 'Blessed Visionary Dove Logo White', visible: true, options: OPTS, variants: [v(100, [1, 10]), { ...v(101, [1, 11]), is_enabled: false }],
  images: [{ src: 'http://evil.example/x.jpg?camera_label=front', variant_ids: [100] }, im('bd', 100, 'size-chart', [100]), im('bd', 101, 'front-2', [101])] };
const bd = S.merge({ key: 'dove-logo', title: 'Blessed Visionary Dove Logo' }, [{ p: bad, back: '' }], '');
assert.ok(bd.variants.every((x) => !x.image), 'no bad, size-chart or disabled-variant photo is picked');

// 5. Printify gave no variant_ids: the mockup address names the variant it shows, so its color is known.
const noIds = { ...mark, id: 'mk2', images: mark.images.map((i) => ({ src: i.src.replace('/mk/', '/mk2/'), is_default: i.is_default })) };
const m2 = S.merge({ key: 'mark-11-24', title: 'Blessed Visionary Mark 11:24' }, [{ p: noIds, back: '' }], '');
assert.match(imgOf(m2, 'White')[0], /\/mk2\/100\/1\/x\.jpg\?camera_label=front-2$/, 'white from the address');
assert.match(imgOf(m2, 'Black')[0], /\/mk2\/200\/1\/x\.jpg\?camera_label=front-2$/, 'black from the address');
// an address naming a variant of ANOTHER product, or one not in the card, is never used
const lone = S.fillVariantImages({ images: ['https://images.printify.com/mockup/other/100/1/x.jpg?camera_label=front', 'https://images.printify.com/mockup/me/999/1/x.jpg?camera_label=front'],
  variants: [{ id: 100, color: 'White', product: 'me' }] });
assert.ok(!lone.variants[0].image, 'no photo from another product or an unknown variant');
assert.doesNotThrow(() => S.fillVariantImages({}), 'an empty item is fine');

// 6. The preview built from the live server's answer: every colorway keeps a Printify photo, nothing else leaks.
const live = { items: [{ ...d, cost: 1, images: [...d.images, 'http://evil.example/a.jpg'], variants: d.variants.map((x) => ({ ...x, image: undefined, cost: 5 })) }], checkout: true };
const snap = P.fromLive(live);
assert.strictEqual(snap.checkout, false, 'preview checkout always closed');
assert.ok(!JSON.stringify(snap).includes('evil') && !JSON.stringify(snap).includes('cost'), 'only Printify photos, no cost');
assert.ok(snap.items[0].variants.every((x) => /^https:\/\/images\.printify\.com\//.test(x.image)), 'each colorway gets its photo back from the addresses');

// 7. The page: the photo follows the pick, each colorway is a small picture, text only (no innerHTML).
const js = fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'site.js'), 'utf8');
assert.ok(/okImg\(v\.image\)/.test(js) && /className = cls/.test(js) && /'looks'/.test(js), 'photo per pick and the colorway pictures are wired');
assert.ok(!/innerHTML/.test(js), 'textContent only');
assert.ok(/\.product-card \.looks/.test(fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'styles.css'), 'utf8')), 'styled');
console.log('test-blessed-colorway-photos: ok');
