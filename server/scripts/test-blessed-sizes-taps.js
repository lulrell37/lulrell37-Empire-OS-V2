// node server/scripts/test-blessed-sizes-taps.js — Blessed Visionary, owner 2026-12-20: every shirt offers sizes only up
// through XL (read from Printify, so future shirts too), nothing on the shop page is a dead tap, and his real logo is in.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const SHOP = require('../blessedShop');
const P = require(path.join(__dirname, 'blessed-preview.js'));
const SITE = path.join(__dirname, '..', 'site-blessed');

// 1. The size rule: up to XL stays, every bigger size goes, whatever Printify calls it.
for (const z of ['XS', '2XS', 'XXS', 'S', 'M', 'L', 'XL', 'X-Large', 'XL Tall', 'XLT', 'Small', 'One size', 'S/M', 'L/XL', '2XS/XS', 'XS/S', '2X-Small', '2 XS', 'XX-Small', 'Extra Extra Small', 'Extra Large', 'M to XL', '11x14', '8x10', '16 x 20', '11″ x 14″', "Women's XL", 'iPhone 17 Pro Max', '', undefined, null]) {
  assert.strictEqual(SHOP.sizeAllowed(z), true, `${z} stays`);
}
for (const z of ['2XL', 'XXL', '3XL', 'XXXL', '4XL', '5XL', '6XL', '2X', '3X', '2XL Tall', 'XXL Tall', '2 XL', '2-XL', 'xxl', 'Extra Extra Large', '2XLarge', '10XL', 'XL/2XL', 'L/2XL', 'XL-2XL', 'XL/XXL', 'XLarge/2XLarge', 'Extra Large/2XL', 'Large/2XL', 'XL–2XL', 'XL, 2XL', 'XL to 2XL', 'M/L/XL/2XL',
  "Women's 2XL", 'Unisex 2XL', 'Mens XXL', 'Tall 2XL', 'Double Extra Large', 'Triple XL', 'XX-Large', '2XLT', '2X-Large']) {
  assert.strictEqual(SHOP.sizeAllowed(z), false, `${z} goes`);
}
assert.deepStrictEqual(SHOP.sortSizes(['M', 'S', 'XL', 'L']), ['S', 'M', 'L', 'XL'], 'S M L XL order (Printify gave "M, S, XL, L")');
assert.deepStrictEqual(SHOP.sortSizes(['L', 'XS', 'Odd', 'M']), ['XS', 'M', 'L', 'Odd'], 'an unknown size name keeps its place after');

// 2. A future shirt, straight from Printify: only XL and down reach the card; a shirt made only in big sizes shows nothing.
const opt = (sizes) => [{ type: 'color', values: [{ id: 1, title: 'Black' }] }, { type: 'size', values: sizes.map((t, i) => ({ id: 100 + i, title: t })) }];
const sizes = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const p = { id: 'new', title: 'Blessed Visionary Future Tee', options: opt(sizes),
  variants: sizes.map((t, i) => ({ id: 900 + i, price: i < 4 ? 2499 : 2899, is_enabled: true, options: [1, 100 + i] })),
  images: [{ src: 'https://images.printify.com/mockup/new/904/1/x.jpg?camera_label=front', variant_ids: [904] }] };
const s = SHOP.shape(p);
assert.deepStrictEqual(s.sizes, ['S', 'M', 'L', 'XL'], 'future shirt: S-XL only');
assert.strictEqual(s.variants.length, 4);
assert.strictEqual(s.priceMax, 2499, 'big-size prices are gone with them');
assert.strictEqual(SHOP.shape({ ...p, options: opt(['2XL', '3XL']), variants: [{ id: 1, price: 2899, options: [1, 100] }, { id: 2, price: 2899, options: [1, 101] }] }), null,
  'a shirt with only sizes past XL never shows a card with no sizes');
const caseP = { id: 'case', title: 'Blessed Visionary Case', options: [{ type: 'color', values: [{ id: 1, title: 'Clear' }] }], variants: [{ id: 5, price: 2999, options: [1] }], images: [] };
assert.strictEqual(SHOP.shape(caseP).variants.length, 1, 'a phone case (no size) is untouched');

// 3. The preview built from the live server's answer (which may still be on the old code) drops them too.
const live = { items: [{ id: 'doves-fly', title: 'Blessed Visionary Doves Fly', images: [], price: 2499, priceMax: 2899, colors: ['Black', 'White'], sizes: ['M', 'S', 'XL', 'L', '2XL'],
  variants: [{ id: 1, price: 2499, color: 'Black', size: 'M', product: 'a' }, { id: 2, price: 2899, color: 'Black', size: '2XL', product: 'a' }, { id: 3, price: 2499, color: 'Black', size: 'S', product: 'a' },
    { id: 4, price: 2899, color: 'White', size: '3XL', product: 'b' }] },
{ id: 'big', title: 'Only big', variants: [{ id: 9, price: 2899, color: 'Black', size: '2XL', product: 'c' }] }] };
const snap = P.fromLive(live);
assert.strictEqual(snap.items.length, 1, 'a shirt left with no size up to XL is dropped');
assert.deepStrictEqual(snap.items[0].sizes, ['S', 'M']);
assert.deepStrictEqual(snap.items[0].colors, ['Black'], 'a color that only had big sizes is gone');
assert.strictEqual(snap.items[0].priceMax, 2499);
const built = JSON.parse(fs.readFileSync(path.join(P.OUT, 'api', 'products'), 'utf8')).items;
for (const it of built) {
  assert.ok(it.sizes.length && it.sizes.every((z) => SHOP.sizeAllowed(z)), `${it.title}: committed preview sizes stop at XL (${it.sizes})`);
  assert.ok(it.variants.every((v) => SHOP.sizeAllowed(v.size)), `${it.title}: no big-size variant in the committed preview`);
}
const single = fs.readFileSync(P.SINGLE, 'utf8');
assert.ok(!/"size":"(2|3|4|5)XL"/.test(single) && !/"(2|3|4|5)XL"/.test(single), 'the single preview page carries no size past XL');

// 4. No dead buttons: with checkout closed the button still answers (it writes the pick into the order form).
const js = fs.readFileSync(path.join(SITE, 'site.js'), 'utf8');
assert.ok(!/buy\.disabled\s*=\s*!v\s*\|\|\s*!checkoutOpen/.test(js), 'the button is not switched off just because checkout is closed');
assert.match(js, /buy\.disabled = !v;/, 'only an impossible combination disables it');
assert.match(js, /if \(!checkoutOpen\) \{[\s\S]{0,1800}getElementById\('contact'\)[\s\S]{0,400}return;/, 'closed checkout: the pick goes to the order form, never to checkout');
assert.match(js, /checkoutOpen \? 'Buy now' : kindOf\(p\)\.ask/);
assert.ok(js.indexOf("if (!checkoutOpen) {") < js.indexOf("fetch('api/checkout'"), 'the closed-checkout answer comes before any checkout call');
assert.ok(!/innerHTML/.test(js), 'still textContent only');
assert.match(P.RIBBON, /pointer-events:none/, 'the preview ribbon never swallows a tap');

// 4b. What looks tappable is (2026-12-22): the header logo goes to the top (its target can't be the sticky header itself,
// which is always "already there"), every collection tile is a link, Tees goes to the shirts, or to the list with no shop.
{
  const page = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  assert.match(page, /<body id="top">/); assert.strictEqual((page.match(/id="top"/g) || []).length, 1);
  assert.ok(!/class="ph\b|class="soon/.test(page), 'no tile typed into the page: they are made from what Printify has');
  assert.match(fs.readFileSync(path.join(SITE, 'styles.css'), 'utf8'), /max-width: 760px\) \{ \.section \{ scroll-margin-top: 16px; \} \}/, 'the phone header never covers a heading after a menu tap');
  const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const m of page.matchAll(/href="#([^"]*)"/g)) assert.ok(ids.has(m[1]), `#${m[1]} exists`);
  assert.strictEqual((page.match(/<a [^>]*href="#shop"[^>]*>/g) || []).filter((a) => /\bto-shop\b/.test(a)).length, 2, 'both Shop links are ones the script can take away');
  assert.match(js, /if \(!items\.length\) \{ noShop\(\); return; \}/); assert.match(js, /\.catch\(noShop\)/);
}

// 5. His logo: header, story and footer, tab icon; the placeholder is gone; the files are real and servable.
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
assert.ok(!html.includes('logo.svg') && !fs.existsSync(path.join(SITE, 'logo.svg')), 'placeholder logo gone');
assert.strictEqual((html.match(/src="logo\.jpg"/g) || []).length, 2, 'logo in header and footer');
assert.strictEqual((html.match(/src="logo-square\.jpg"/g) || []).length, 1, 'logo in the story');
assert.match(html, /<link rel="icon" href="favicon-32\.png" type="image\/png" sizes="32x32">/);
// His second photo (the B and the words readable) replaced the one on black, where the lettering vanished: never back.
assert.ok(!html.includes('"favicon.png"') && !fs.existsSync(path.join(SITE, 'favicon.png')), 'the older black-background icon is gone');
assert.ok(!/\.logo[^}]*background: #000/.test(fs.readFileSync(path.join(SITE, 'styles.css'), 'utf8')), 'the logo sits on white, not black');
const jpg = fs.readFileSync(path.join(SITE, 'logo.jpg'));
const png = fs.readFileSync(path.join(SITE, 'favicon-32.png'));
assert.ok(jpg[0] === 0xff && jpg[1] === 0xd8 && jpg.length < 120 * 1024, 'logo.jpg is a small real JPEG');
assert.ok(png.slice(1, 4).toString() === 'PNG' && png.length < 60 * 1024, 'favicon-32.png is a small real PNG');
const route = fs.readFileSync(path.join(__dirname, '..', 'routes', 'blessedSite.js'), 'utf8');
const PUBLIC = new RegExp(route.match(/const PUBLIC = \/(.+)\/;/)[1]);
assert.ok(PUBLIC.test('/logo.jpg') && PUBLIC.test('/logo-square.jpg') && PUBLIC.test('/favicon-32.png') && PUBLIC.test('/favicon.ico'), 'the server serves them all');
assert.ok(single.includes('data:image/jpeg;base64,') && single.includes('data:image/png;base64,'), 'the single preview page carries the logo and tab icon inside');
console.log('test-blessed-sizes-taps: ok');
