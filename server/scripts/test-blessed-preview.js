// The static Blessed Visionary preview (server/scripts/blessed-preview.js): page shape, ribbon, form stub, shop snapshot.
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const P = require(path.join(__dirname, 'blessed-preview.js'));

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

// The single page: everything inside, nothing linked, the shop answered from the snapshot.
const files = { 'styles.css': 'body{color:red}', 'site.js': "var x='</script>';fetch('api/products')", 'photo-look-1.jpg': Buffer.from([0xff, 0xd8, 0xff, 9]),
  'logo.jpg': Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]), 'logo-square.jpg': Buffer.from([0xff, 0xd8, 0xff, 4]),
  'favicon.ico': Buffer.from([0, 0, 1, 0]), 'favicon-32.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]), 'favicon-192.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 2]), 'apple-touch-icon.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 3]) };
const one = P.singleFile(out, files, { items: [{ title: 'Dove </script> Logo' }] });
assert(!/(src|href)="(?!https?:|data:|#|mailto:)/.test(one), 'no page file is linked');
assert(!one.includes('href="styles.css"') && !one.includes('src="site.js"'), 'styles and script are inside');
assert.strictEqual((one.match(/<\/script>/g) || []).length, (one.match(/<script[ >]/g) || []).length, 'a </script> inside the code or data never closes the tag early');
assert(one.indexOf("String(u)==='api/products'") < one.indexOf("var x="), 'the shop stub runs before site.js');
assert(one.indexOf(P.FORM_STUB) > -1, 'forms still answer that it is a preview');
assert(one.includes(P.RIBBON), 'preview ribbon kept');
assert(/BV_PHOTOS=\{"photo-look-1\.jpg":"data:image\/jpeg;base64,/.test(one), 'his photos for the slots are inside'); assert(/data:image\/jpeg;base64,/.test(one) && /data:image\/png;base64,/.test(one), 'pictures are inside');
for (const f of Object.keys(P.PICS)) assert(!one.includes(`"${f}"`), `${f} is inside, not linked`);
assert.throws(() => P.singleFile(out, { ...files, 'logo.jpg': undefined }, { items: [{}] }), /logo\.jpg missing/, 'a missing logo is refused, never a broken picture');
assert(/pointer-events:none/.test(P.RIBBON), 'the preview ribbon never takes a tap meant for a button under it');
assert.throws(() => P.singleFile(out, { ...files, 'site.js': '' }, { items: [{}] }), /missing/, 'a missing piece is refused');
assert.throws(() => P.singleFile(out, files, { items: [] }), /no shirts/, 'an empty shop is refused');
assert.throws(() => P.singleFile('<html><body></body></html>', files, { items: [{}] }), /changed shape/, 'a changed page is refused');
assert(!P.SINGLE.includes(`${path.sep}server${path.sep}`), 'single page lives outside server/');
// Pushing the preview with the site must not start a paid APK build: both live under paths build.yml ignores.
const yml = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'build.yml'), 'utf8');
for (const f of [P.SINGLE, P.OUT, require.resolve('./blessed-preview.js')]) {
  const rel = path.relative(path.join(__dirname, '..', '..'), f).split(path.sep).join('/');
  assert(yml.includes(`- '${rel.split('/')[0]}/**'`), `${rel} never starts an APK build`);
}
// The committed page is what the site's own files make today: a site change without a rebuilt preview fails here.
const now = Object.fromEntries(fs.readdirSync(P.OUT).filter((f) => f !== 'api').map((f) => [f, fs.readFileSync(path.join(P.OUT, f))]));
for (const f of ['styles.css', 'site.js', ...Object.keys(P.PICS)]) assert(now[f].equals(fs.readFileSync(path.join(__dirname, '..', 'site-blessed', f))), `preview's ${f} is the site's`);
assert.strictEqual(now['index.html'].toString(), P.previewHtml(fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'index.html'), 'utf8')), "preview's page is the site's");

// The committed preview carries his 4 named shirts and their 7 colorways, each shown in plain text on the card
// (not only inside a dropdown: the one-color Dove Logo has no dropdown at all).
const shipped = JSON.parse(fs.readFileSync(path.join(P.OUT, 'api', 'products'), 'utf8')).items;
const want = { 'Blessed Visionary Doves Fly': ['Black', 'White'], 'Blessed Visionary Mark 11:24': ['Black', 'White'],
  'Blessed Visionary Dove Logo': ['White'], 'Blessed Visionary Basic Tee': ['White', 'Black'] };
assert.deepStrictEqual(shipped.map((x) => x.title).sort(), Object.keys(want).sort(), 'exactly his four titles, as he named them');
for (const it of shipped) assert.deepStrictEqual([...it.colors].sort(), [...want[it.title]].sort(), `${it.title} colorways`);
assert.strictEqual(shipped.reduce((n, x) => n + x.colors.length, 0), 7, '7 colorways in all');
// ...and every colorway (color + back print) has its own Printify photo on the card (owner, 2026-12-20).
const looks = new Map();
for (const it of shipped) for (const x of it.variants) looks.set(`${it.title}|${x.color}|${x.back || ''}`, x.image);
// 7 colors, and the Basic Tee's black comes with a pink or a green head: 8 looks, 8 photos.
assert.strictEqual(looks.size, 8, 'Doves Fly 2, Mark 11:24 2, Dove Logo 1, Basic Tee 3 (white/pink, black/pink, black/green)');
for (const [k, u] of looks) assert.ok(/^https:\/\/images\.printify\.com\/mockup\//.test(String(u)), `${k} has its photo`);
assert.strictEqual(new Set(looks.values()).size, 8, 'each one shows a different photo');
const siteJs = fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'site.js'), 'utf8');
assert(/'Colors: ' : 'Color: '/.test(siteJs) && /'Back print: '/.test(siteJs), 'colors and back prints are written on the card');
assert(/filter\(Boolean\)/.test(siteJs.slice(siteJs.indexOf('var named'), siteJs.indexOf('var cols'))), 'a blank color never shows as an empty name');
assert(!/innerHTML/.test(siteJs), 'shop text goes in with textContent only');
const single = fs.readFileSync(P.SINGLE, 'utf8');
assert(single.includes("'Colors: ' : 'Color: '"), 'the single preview page is rebuilt with the colors line');
console.log('test-blessed-preview: ok');
