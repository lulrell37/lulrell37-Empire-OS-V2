// The static Blessed Visionary preview (scripts/blessed-preview.js): page shape, ribbon, form stub, shop snapshot.
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const P = require(path.join(__dirname, '..', '..', 'scripts', 'blessed-preview.js'));

const html = fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'index.html'), 'utf8');
const out = P.previewHtml(html);
assert(out.includes(P.RIBBON) && out.includes(P.FORM_STUB), 'ribbon and form stub added');
assert(out.indexOf(P.FORM_STUB) < out.indexOf('<script src="site.js">'), 'stub runs before site.js');
assert(/noindex/.test(out), 'preview not indexed');
assert.throws(() => P.previewHtml('<html><body>no script</body></html>'), /changed shape/, 'a changed page is refused, not half-built');

// Snapshot: only his named Blessed Visionary shirts, never zodiac or a hidden product; no Etsy link; no cost.
const prod = (id, title, extra = {}) => ({ id, title, visible: true, description: '<p>d</p>',
  options: [{ type: 'color', values: [{ id: 1, title: 'White' }] }, { type: 'size', values: [{ id: 2, title: 'M' }] }],
  variants: [{ id: 10, price: 2499, cost: 1200, is_enabled: true, options: [1, 2] }],
  images: [{ src: `https://images.printify.com/mockup/${id}/x.jpg?camera_label=front`, is_default: true }],
  external: { handle: 'https://www.etsy.com/listing/123' }, ...extra });
const all = [prod('a', 'Blessed Visionary Dove Logo White'), prod('z', 'Aries Phone Case | Noir Zodiac Co.'), prod('h', 'Blessed Visionary Dove Logo Hidden', { visible: false })];
const snap = P.snapshot(all, '');
assert.strictEqual(snap.items.length, 1, 'one shirt: the Dove Logo');
assert(/Dove Logo/.test(snap.items[0].title));
assert.strictEqual(snap.items[0].etsy, '', 'no Etsy link in the preview');
assert(!JSON.stringify(snap).includes('1200'), 'no cost leaves');
assert.strictEqual(snap.checkout, false, 'checkout closed');
assert.strictEqual(P.snapshot([prod('z', 'Taurus | Noir Zodiac Co.')], '').items.length, 0, 'zodiac never shows');
assert(!P.OUT.includes(`${path.sep}server${path.sep}`), 'preview lives outside server/, never served by the live server');
console.log('test-blessed-preview: ok');
