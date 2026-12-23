// node server/scripts/test-blessed-one-color.js — pick a color on a shirt's page and every photo is that color, however the photos are
// gone through (owner, 2026-12-22, job #523). Runs the real page script on the four shirts as they are in Printify, on the old server's
// answer and on this server's, and on the Basic Tee with all six color / back print pairs, the way it will be once those are in Printify.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const S = require('../blessedShop');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'site-blessed', f), 'utf8');
const copy = (x) => JSON.parse(JSON.stringify(x));

function node(tag) {
  const cls = new Set(), on = {};
  const n = { tag, children: [], attrs: {}, _t: '', hidden: false, gone: 0,
    set textContent(t) { n._t = String(t); n.children = []; }, get textContent() { return n._t + n.children.map((c) => c.textContent).join(''); },
    set className(c) { cls.clear(); String(c).split(/\s+/).forEach((x) => x && cls.add(x)); },
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) },
    appendChild(c) { c.parentNode = n; n.children.push(c); return c; }, setAttribute(k, v) { n.attrs[k] = v; }, getAttribute: (k) => n.attrs[k], removeAttribute(k) { if (k === 'src') { n.src = ''; n.gone++; } },
    addEventListener(e, f) { (on[e] = on[e] || []).push(f); }, fire(e, o = {}) { (on[e] || []).forEach((f) => f({ preventDefault() {}, target: n, ...o })); },
    all(f) { return n.children.flatMap((c) => [...(f(c) ? [c] : []), ...c.all(f)]); }, focus() {}, contains: () => false, scrollIntoView() {}, querySelector: () => null, querySelectorAll: () => [] };
  return n;
}
async function open(item, search = '', at = {}) {
  const grid = node('div'), wait = node('p'), q = { '.pdp-grid': grid, '.pdp-wait': wait }, m = {};
  const document = { createElement: node, createTextNode: (t) => { const x = node('#'); x.textContent = t; return x; }, querySelector: (s) => q[s] || null, title: '', body: node('body'), addEventListener() {} };
  grid.hidden = true;
  const asked = at.asked || [], window = { fetch: async (u) => { asked.push(u); if (u !== 'api/products') { if (at.adds === undefined) throw new Error('offline'); return { ok: !!at.adds, json: async () => copy(at.adds) }; } return { ok: true, json: async () => ({ items: [copy(item)], checkout: false }) }; }, addEventListener() {}, localStorage: { setItem: (k, v) => { m[k] = String(v); }, getItem: (k) => (k in m ? m[k] : null), removeItem: (k) => { delete m[k]; } } };
  vm.runInNewContext(`${read('shop.js')}\n${read('product.js')}`, { document, window, location: { search: `?item=${encodeURIComponent(item.id)}${search}`, hash: '', pathname: at.path || '/blessed/product' } });
  let bag = 0; window.BV.openCart = () => { bag++; };
  await new Promise((r) => setTimeout(r, 5));
  assert.ok(!grid.hidden, `${item.title}: the page opens`);
  const one = (c) => grid.all((x) => x.classList.contains(c))[0], many = (c) => grid.all((x) => x.classList.contains(c)), big = one('pdp-big'), img = big.children[0];
  const tap = (c, t) => { const b = many(c).find((x) => x.textContent === t); assert.ok(b && !b.hidden, `${item.title}: ${t} can be tapped`); b.fire('click'); };
  const swipe = (dx, dy = 0) => { big.fire('touchstart', { touches: [{ clientX: 200, clientY: 200 }] }); big.fire('touchend', { changedTouches: [{ clientX: 200 + dx, clientY: 200 + dy }] }); };
  return { grid, img, tap, swipe, many, one, cart: () => copy(window.BV.cart.lines()), lit: () => [...many('look'), ...many('pill')].filter((x) => x.classList.contains('on')).map((x) => x.textContent) };
}
// What a Printify photo really shows: its address names the product and the variant drawn in it.
const drawn = (item, src) => { const m = String(src).match(/\/mockup\/([^/]+)\/(\d+)\//), v = item.variants.find((x) => String(x.product) === m[1] && String(x.id) === m[2]); assert.ok(v, `${src} is one of this shirt's own`); return `${v.color || ''}|${v.back || ''}`; };

// Every color (and back print) of an item, through the arrows both ways, swipes and the small pictures.
async function walk(item, want, at, full = item) {
  const looks = [...new Set(full.variants.map((v) => `${v.color || ''}|${v.back || ''}`))], got = {};
  for (const look of looks) for (const from of looks) {
    const [color, back] = look.split('|'), [c0, b0] = from.split('|');
    const p = await open(item, `&color=${encodeURIComponent(c0)}${b0 ? `&back=${b0}` : ''}`, at);
    if (color && item.colors.length) p.tap('look', color); if (back) p.tap('pill', back);
    const seen = new Set(), check = (how) => { seen.add(p.img.src); assert.ok(!/size-chart/.test(p.img.src), `${item.title} ${look}: the size chart (a white shirt) isn't in the photos`); assert.strictEqual(drawn(full, p.img.src), look, `${item.title}: ${look} picked after ${from}, ${how} shows it only`); };
    check('the first photo');
    const thumbs = p.many('pdp-thumb'), next = p.one('next'), prev = p.one('prev'), n = thumbs.length;
    for (let i = 0; i < 2 * n + 1; i++) { next.fire('click'); check('the next arrow'); }
    for (let i = 0; i < 2 * n + 1; i++) { prev.fire('click'); check('the back arrow'); }
    for (let i = 0; i < n + 1; i++) { p.swipe(-90); check('a swipe'); p.swipe(90); check('a swipe back'); p.swipe(-90); }
    p.swipe(-90, 300); check('scrolling the page');
    for (const t of thumbs) { assert.strictEqual(drawn(full, t.children[0].src), look, 'every small picture is that color'); t.fire('click'); check('a small picture'); }
    assert.deepStrictEqual(p.lit(), [color, back].filter(Boolean), 'the pick never moves by itself');
    assert.strictEqual(next.hidden, n < 2, 'arrows only when there is more than one photo'); assert.strictEqual(seen.size, n, 'each photo of it is reached');
    // The size chart is there on its own button, and going on from it comes back to the same color.
    const cb = p.one('pdp-chart');
    if (cb) for (const back2 of [() => cb.fire('click'), () => next.fire('click'), () => p.swipe(-90), () => p.tap('pill', item.sizes[0])]) { cb.fire('click'); assert.match(p.img.src, /size-chart/); assert.strictEqual(cb.textContent, 'Back to the photos'); assert.ok(!p.many('pdp-thumb').some((t) => t.classList.contains('on'))); back2(); check('after the size chart'); assert.strictEqual(cb.textContent, 'See the size chart'); }
    if (item.sizes.length) { p.tap('pill', item.sizes[0]); check('picking a size'); p.many('btn').find((b) => b.textContent === 'Add to cart').fire('click'); const l = p.cart()[0], v = full.variants.find((x) => x.product === l.p && x.id === l.v); assert.strictEqual(`${v.color || ''}|${v.back || ''}`, look, 'and that color goes in the cart'); }
    got[look] = n;
  }
  if (want) assert.deepStrictEqual(got, want); return looks.length;
}

// Products the way Printify sends them: every color of the blank is listed, only his is switched on.
const OPT = [{ type: 'color', values: [{ id: 1, title: 'White' }, { id: 2, title: 'Black' }] }, { type: 'size', values: [{ id: 10, title: 'S' }, { id: 11, title: 'M' }] }];
const ID = { White: [100, 101], Black: [200, 201] };
const pic = (pid, vid, label, ids) => ({ src: `https://images.printify.com/mockup/${pid}/${vid}/9/x.jpg?camera_label=${label}`, variant_ids: ids });
const product = (id, title, on, cams, extra = {}) => ({ id, title, visible: true, description: '', options: OPT,
  variants: Object.entries(ID).flatMap(([c, ids]) => ids.map((v, i) => ({ id: v, price: 2499, options: [c === 'White' ? 1 : 2, 10 + i], is_enabled: on.includes(c), is_available: true }))),
  images: on.flatMap((c) => cams.map((l) => pic(id, ID[c][0], l, ID[c]))), ...extra });

(async () => {
  let looks = 0;
  // 1. His four shirts as they are today, through the live server's older answer (what the preview shows).
  const live = JSON.parse(read('../scripts/fixtures/blessed-products.json')).items;
  assert.deepStrictEqual(live.map((x) => x.id), ['doves-fly', 'mark-11-24', 'dove-logo', 'basic-tee']);
  const n = [{ 'Black|': 1, 'White|': 3 }, { 'Black|': 1, 'White|': 1 }, { 'White|': 1 }, { 'White|Pink': 2, 'Black|Pink': 2, 'Black|Green': 2 }];
  for (const [i, it] of live.entries()) { const old = copy(it); old.variants.forEach((v) => { delete v.image; }); looks += await walk(old, n[i]); await walk(it, n[i]); }

  // 2. This server's own answer, with every photo and the size charts, and the three missing Basic Tees in Printify: they join by
  // themselves, by name, and each shows only its own.
  const cat = S.catalog(), basic = cat.find((x) => x.key === 'basic-tee'), cams = ['front-2', 'back-2', 'size-chart', 'folded'], ids = ['6b24675929c8cd23cb0fff92', '6b2468947521aeec0e0e2252', '6b246f67df0a4e984902be41']; assert.ok(ids.every((id) => basic.printify.some((x) => x.id === id)));
  const shop = [product(ids[0], 'Blessed Visionary White Basic', ['White'], cams), product(ids[1], 'Blessed Visionary Black Tee', ['Black'], cams), product(ids[2], 'Blessed Visionary Black Tee', ['Black'], cams)];
  const card = () => S.merge(basic, S.productsFor(basic, shop), 'x');
  assert.deepStrictEqual(await walk(card(), { 'White|Pink': 3, 'Black|Pink': 3, 'Black|Green': 3 }), 3);
  shop.push(product('n1', 'Blessed Visionary Basic Tee Black Gray Head', ['Black'], cams), product('n2', 'Blessed Visionary Basic Tee White Green Head', ['White'], cams), product('n3', 'Blessed Visionary Basic Tee White Gray Head', ['White'], cams));
  const six = card(); assert.strictEqual(new Set(six.variants.map((v) => v.product)).size, 6);
  looks += await walk(six, { 'White|Pink': 3, 'Black|Pink': 3, 'Black|Green': 3, 'White|Green': 3, 'White|Gray': 3, 'Black|Gray': 3 });
  assert.ok(six.variants.every((v) => six.images.includes(v.image)), 'the front page has a photo of each of the six too');

  // However he titles a new one: it joins under its own head color, or gets its own card. It is never sold as "no back print" or as another's.
  const one = (title, color) => { const all = [...shop.slice(0, 3), product('new', title, [color], cams)], hit = S.productsFor(basic, all).find((x) => x.p.id === 'new'), own = S.unlisted([basic], all).find((x) => x.prods.some((q) => q.p.id === 'new')); return hit ? hit.back : own ? 'own card' : S.notShown([basic], all).some((q) => q.id === 'new') ? 'listed for him' : 'lost'; };
  for (const [t, c, want] of [['Blessed Visionary Basic Tee Black Gray Head', 'Black', 'Gray'], ['Blessed Visionary Black Tee Gray Head', 'Black', 'Gray'], ['Blessed Visionary White Tee Grey Head', 'White', 'Gray'], ['Blessed Visionary Basic White Tee with Green Head', 'White', 'Green'], ['Blessed Visionary White Basic Gray', 'White', 'Gray'],
    ['Blessed Visionary White Basic', 'White', 'own card'], ['Blessed Visionary White Basic Tee Green & Gray Heads', 'White', 'own card'], ['Blessed Visionary Basic Tee Green/Gray Head', 'White', 'own card'], ['Blessed Visionary Basic Tee Green Head Gray Head', 'White', 'own card'], ['Blessed Visionary Basic Tee Green and Gray Heads', 'White', 'own card'], ['Blessed Visionary Black Basic', 'Black', 'own card'], ['Blessed Visionary Black Tee Red Head', 'Black', 'own card'], ['Blessed Visionary Lion Head Tee Green', 'Black', 'own card'], ['Blessed Visionary Black Tee', 'Black', 'listed for him'], ['Blessed Visionary White Tee Gray', 'White', 'listed for him']]) assert.strictEqual(one(t, c), want, t);
  assert.ok(!card().variants.some((v) => !v.back));
  // One product with both shirt colors on: it brings the one that is missing, and Black with the green head stays the one there was.
  const with1 = (...more) => S.merge(basic, S.productsFor(basic, [...shop.slice(0, 3), ...more]), 'x'), P3 = { 'White|Pink': 3, 'Black|Pink': 3, 'Black|Green': 3 };
  const duo = with1(product('gg', 'Blessed Visionary Basic Tee Green Head', ['White', 'Black'], cams)); await walk(duo, { ...P3, 'White|Green': 3 });
  assert.deepStrictEqual([...new Set(duo.variants.filter((v) => v.color === 'Black' && v.back === 'Green').map((v) => v.product))], [ids[2]]); assert.ok(!duo.photos.some((x) => x.product === 'gg' && x.color !== 'White'));
  await walk(with1(product('gy', 'Blessed Visionary Basic Tee Gray Head', ['White', 'Black'], cams)), { ...P3, 'White|Gray': 3, 'Black|Gray': 3 });
  // The word in front of "head" is the head's color, whatever color the shirt is; two heads never share a card or a name.
  const dye = (p, name) => ({ ...p, options: [{ ...OPT[0], values: [{ id: 1, title: 'White' }, { id: 2, title: name }] }, OPT[1]] });
  const odd = (title, name) => S.productsFor(basic, [...shop.slice(0, 3), dye(product('new', title, ['Black'], cams), name)]).find((x) => x.p.id === 'new');
  assert.strictEqual(odd('Blessed Visionary Pink Tee Gray Head', 'Azalea').back, 'Gray'); assert.strictEqual(odd('Blessed Visionary Basic Tee Gray Head', 'Sport Grey').back, 'Gray'); assert.ok(!odd('Blessed Visionary Basic Gray Tee', 'Sport Grey'), 'a gray shirt is not a gray head');
  // As Printify tags that blank ("Crew neck" and all), and with a hole in its list: still the Basic Tee, never a hoodie. A real sweatshirt still is one.
  const TAGS = ['Cotton', 'Crew neck', 'DTG', "Men's Clothing", 'Regular fit', 'T-shirts', 'Unisex'];
  for (const t of ['Blessed Visionary Basic Tee Gray Head', 'Blessed Visionary Black Tee Gray Head', 'Blessed Visionary Basic Tee Black Gray Head', 'Blessed Visionary Black T-Shirt - Gray Head', 'Blessed Visionary Black Tee (Gray Head Back Print)']) { const g = product('new', t, ['Black'], cams, { tags: TAGS }); assert.strictEqual((S.productsFor(basic, [...shop.slice(0, 3), g]).find((x) => x.p.id === 'new') || {}).back, 'Gray', t); }
  assert.strictEqual(S.kindOf({ title: 'Blessed Visionary Faith', tags: ['Crew neck', 'Sweatshirts'] }), 'hoodie'); assert.strictEqual(S.kindOf({ title: 'Blessed Visionary Hoodie Gray Head', tags: TAGS }), 'hoodie'); assert.strictEqual(S.kindOf({ title: 'Blessed Visionary Lion Head Mug' }), 'accessory');
  const hole = product('gg', 'Blessed Visionary Basic Tee Green Head', ['White', 'Black'], cams); hole.variants.unshift(null); assert.ok(with1(hole).variants.some((v) => v.color === 'White' && v.back === 'Green'));
  const group = product('g', 'Blessed Visionary Faith Tee', ['White', 'Black'], []); group.images = [{ src: 'https://images.printify.com/custom/both.jpg', variant_ids: [100, 200] }]; assert.ok(S.shape(group).variants.every((v) => !v.image));
  const two = S.unlisted([basic], [...shop.slice(0, 3), product('r', 'Blessed Visionary Black Tee Red Head', ['Black'], cams), product('b', 'Blessed Visionary White Tee Blue Head', ['White'], cams)]); assert.deepStrictEqual(two.map((x) => x.sh.title.match(/Red|Blue/)[0]).sort(), ['Blue', 'Red']);

  // 3. Both colors in one product (Mark 11:24), photos tagged wrong, with both colors, or not at all: the address says what is drawn.
  const both = product('mk', 'Blessed Visionary Mark 11:24 Tee', ['White', 'Black'], cams);
  both.images = [pic('mk', 200, 'front-2', [100, 101, 200, 201]), pic('mk', 100, 'front-2', [100, 101, 200, 201]), pic('mk', 100, 'folded', []), pic('mk', 200, 'back-2', [100]), { src: 'https://images.printify.com/custom/group-shot.jpg', variant_ids: [100, 200] }, { src: 'https://images.printify.com/custom/unknown.jpg' }, pic('mk', 200, 'size-chart', [200])];
  const mk = S.merge({ key: 'mark-11-24', title: 'Blessed Visionary Mark 11:24' }, [{ p: both, back: '' }], '');
  looks += await walk(mk, { 'White|': 2, 'Black|': 2 });
  // A photo of a color that isn't for sale is never on the page; a one-color shirt keeps a photo whose color isn't written anywhere.
  const off = product('df', 'Blessed Visionary Doves Fly White Tee', ['White'], ['front-2']); off.images.push(pic('df', 200, 'front-2', [100, 200]), { src: 'https://images.printify.com/custom/worn.jpg' });
  const solo = S.merge({ key: 'doves-fly', title: 'Blessed Visionary Doves Fly' }, [{ p: off, back: '' }], '');
  assert.ok(!JSON.stringify(solo.photos).includes('/200/')); const sp = await open(solo); assert.strictEqual(sp.many('pdp-thumb').length, 2, 'its own two photos');

  // 4. The color leads. White is made in Pink only: the other prints aren't offered on it, and nothing on White ever turns it Black.
  const w = await open(live[3], '&color=White'), pills = () => w.many('pill').filter((x) => !x.hidden && /Pink|Green|Gray/.test(x.textContent)).map((x) => x.textContent);
  assert.deepStrictEqual(pills(), ['Pink']); w.tap('look', 'Black'); assert.deepStrictEqual(pills(), ['Pink', 'Green']); w.tap('pill', 'Green');
  assert.ok(w.many('look')[1].children[0].src.includes(ids[2]), 'the little Black picture shows the print picked');
  w.tap('pill', 'M'); const before = w.img.gone; w.tap('look', 'White'); assert.ok(w.img.gone > before, 'the black photo goes at once, even while the white one loads');
  assert.deepStrictEqual(w.lit(), ['White', 'Pink', 'M']); assert.match(w.grid.textContent, /Switched to White · Pink back print, the closest one we make\./);
  const short = copy(live[3]); short.variants = short.variants.filter((v) => !(v.color === 'White' && v.size === 'XL')); const s = await open(short, '&color=White');
  s.tap('pill', 'XL'); assert.deepStrictEqual(s.lit(), ['White', 'Pink'], 'a size never turns the shirt another color'); assert.match(s.grid.textContent, /XL isn't made in this one/);
  s.tap('look', 'Black'); s.tap('pill', 'XL'); s.tap('look', 'White'); assert.deepStrictEqual(s.lit(), ['White', 'Pink']); assert.match(s.grid.textContent, /XL isn't made in this one; pick a size/);

  // 5. A color with no photo at all shows none, never another color's.
  const bare = copy(live[1]); bare.images = bare.images.filter((u) => u.includes('/12124/')); bare.variants.forEach((v) => { if (v.color === 'White') delete v.image; });
  const b = await open(bare, '&color=Black'); assert.ok(!b.one('pdp-big').hidden); b.tap('look', 'White'); assert.ok(b.one('pdp-big').hidden && !b.many('pdp-thumb').length); b.tap('look', 'Black'); assert.ok(!b.one('pdp-big').hidden);
  // A size chart on an item with no sizes still has its button.
  const mug = await open({ id: 'mug', title: 'Blessed Visionary Mug', kind: 'accessory', images: [], colors: [], backs: [], sizes: [], price: 1, priceMax: 1, photos: [{ src: 'https://images.printify.com/mockup/m/1/2/x.jpg?camera_label=front' }, { src: 'https://images.printify.com/mockup/m/1/3/x.jpg?camera_label=size-chart', chart: true }], variants: [{ id: 1, price: 999, product: 'm' }] });
  assert.ok(mug.one('pdp-chart') && !/size-chart/.test(mug.img.src) && mug.one('next').hidden);

  // 6. His six real Basic Tees, as Printify sent them on 2026-12-22 (job #526). The three newest are titled "Copy of …", which names no head:
  // they are on the card by id, each with the head its own print shows, its own photos and its own price.
  const six6 = JSON.parse(read('../scripts/fixtures/blessed-basic-tees.json')), real = (list) => S.merge(basic, S.productsFor(basic, list), 'x'), P6 = { 'White|Pink': 2, 'Black|Pink': 2, 'Black|Green': 2, 'White|Green': 2, 'White|Gray': 2, 'Black|Gray': 2 };
  const NEW = { '6b2b1e512506c51ff60bd8aa': ['Black|Gray', 2999], '6b2b1d30515e0d7788031be4': ['White|Green', 2499], '6b2b1ca67ed02a3d170f45b4': ['White|Gray', 2499] };
  const tee = real(six6); looks += await walk(tee, P6); assert.deepStrictEqual([tee.colors, tee.backs, tee.sizes], [['White', 'Black'], ['Pink', 'Green', 'Gray'], ['S', 'M', 'L', 'XL']]);
  for (const [id, [look, price]] of Object.entries(NEW)) { const vs = tee.variants.filter((v) => v.product === id); assert.strictEqual(vs.length, 4); vs.forEach((v) => { assert.strictEqual(`${v.color}|${v.back}`, look); assert.strictEqual(v.price, price); assert.ok(v.image.includes(`/${id}/`) && /back/.test(v.image)); }); }
  assert.deepStrictEqual(S.notShown(cat, six6), []); assert.deepStrictEqual(S.unlisted(cat, six6), []);
  const bg = await open(tee, '&color=Black&back=Gray&size=M'); assert.match(bg.one('pdp-price').textContent, /^\$29\.99$/); bg.tap('look', 'White'); assert.deepStrictEqual(bg.lit(), ['White', 'Gray', 'M'], 'the head stays, the shirt changes'); assert.match(bg.one('pdp-price').textContent, /^\$24\.99$/);
  // The little pictures on the front page: the white ones, then the black ones, the heads in the same order. The preview has them the same way.
  const inOrder = (it) => [...new Set(it.variants.map((v) => `${v.color}|${v.back}`))], ROWS = ['White|Pink', 'White|Green', 'White|Gray', 'Black|Pink', 'Black|Green', 'Black|Gray']; assert.deepStrictEqual(inOrder(tee), ROWS);
  // Another copy he makes later is never guessed onto the card: it is listed for J.A.R.V.I.S. to look at.
  const later = { ...copy(six6[5]), id: 'later' }; assert.ok(!S.productsFor(basic, [...six6, later]).some((x) => x.p.id === 'later')); assert.deepStrictEqual(S.notShown(cat, [...six6, later]).map((p) => p.id), ['later']);
  // One of them with no price, switched off or gone from Printify: that one is left out, the page and the other five stay. With no photo: it can still be bought, and shows none of the others'.
  const alter = (f) => six6.map((p) => { const q = copy(p); if (q.id === '6b2b1ca67ed02a3d170f45b4') f(q); return q; }), { 'White|Gray': _g, ...P5 } = P6;
  for (const f of [(q) => q.variants.forEach((v) => { v.price = 0; }), (q) => q.variants.forEach((v) => { delete v.price; }), (q) => q.variants.forEach((v) => { v.is_available = false; }), (q) => { q.variants = []; }, (q) => { q.visible = false; }, (q) => { q.is_deleted = true; }]) await walk(real(alter(f)), P5);
  await walk(real(six6.filter((p) => p.id !== '6b2b1ca67ed02a3d170f45b4')), P5);
  for (const f of [(q) => { q.images = []; }, (q) => { delete q.images; }]) { const nb = await open(real(alter(f)), '&color=White&back=Pink'); nb.tap('pill', 'Gray'); assert.ok(nb.one('pdp-big').hidden && !nb.many('pdp-thumb').length); assert.match(nb.one('pdp-price').textContent, /24\.99/); nb.tap('pill', 'Green'); assert.ok(nb.img.src.includes('/6b2b1d30515e0d7788031be4/')); }

  // 7. The branch preview: the live server's older list knows three of the six, preview-adds.json brings the other three, exactly as this
  // server would sell them. The real site never asks for that file, a list that has them already is left alone, and without the file it is today's page.
  const adds = JSON.parse(read('preview-adds.json')), prev = { path: '/preview/blessed/526/product', adds, asked: [] }, old = copy(live[3]); old.variants.forEach((v) => { delete v.image; });
  for (const v of adds.items[0].variants) assert.deepStrictEqual(v, tee.variants.find((x) => x.product === v.product && x.id === v.id), 'the same as the real thing');
  assert.deepStrictEqual(Object.keys(NEW).sort(), [...new Set(adds.items[0].variants.map((v) => v.product))].sort()); assert.ok(!/cost|token|print_areas|profit/i.test(JSON.stringify(adds) + JSON.stringify(six6)), 'nothing private in a public file');
  const w9 = { document: {}, window: {}, location: {} }; vm.runInNewContext(read('shop.js'), w9); const soon = Date.parse(adds.until) - 1;
  assert.deepStrictEqual(inOrder(w9.window.BV.withAdds([copy(old)], copy(adds), soon)[0]), ROWS); assert.deepStrictEqual(copy(w9.window.BV.withAdds(copy(live.slice(0, 3)), copy(adds), soon)), live.slice(0, 3), 'the other shirts are untouched'); assert.deepStrictEqual(copy(w9.window.BV.withAdds([copy(tee)], copy(adds), soon)), [copy(tee)]);
  const down = { ...copy(old), photos: [] }; assert.deepStrictEqual(copy(w9.window.BV.withAdds([copy(down)], copy(adds), soon)), [down], 'once this code is live, a shirt taken down stays down in previews');
  if (Date.now() < Date.parse(adds.until)) { looks += await walk(old, P6, prev, tee); await walk(live[3], P6, prev, tee); assert.ok(prev.asked.includes('preview-adds.json')); await walk(tee, P6, prev); for (const x of live.slice(0, 3)) await walk(x, null, prev); }
  await walk(live[3], n[3], { path: '/preview/blessed/526/product' }); await walk(live[3], n[3], { path: '/preview/blessed/526/product', adds: null }); await walk(live[3], n[3], { path: '/preview/blessed/526/product', adds: { ...adds, until: '2026-01-01' } });
  for (const at of ['/blessed/product', '/product']) { const o = { path: at, adds, asked: [] }; await walk(live[3], n[3], o); assert.ok(o.asked.length && o.asked.every((u) => u === 'api/products')); }
  console.log(`test-blessed-one-color: ok (${looks} colors walked by arrows, swipes and small pictures)`);
})().catch((e) => { console.error(e); process.exit(1); });
