// node server/scripts/test-blessed-picks.js — Blessed Visionary shop card (job #516, 2026-12-22): White with the Green back
// isn't made, and picking it left a dead button. Runs the real site.js on a tiny stand-in page and makes every pick.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'site-blessed', f), 'utf8');
const JS = `${read('shop.js')}\n${read('site.js')}`;
// The live server's own answer for his 4 shirts (2026-12-22), with each colorway's photo.
const items = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'blessed-products.json'), 'utf8')).items;

function node(tag) {
  const cls = new Set(); const on = {};
  const n = { tag, children: [], attrs: {}, on, textContent: '', value: '', hidden: false,
    set className(c) { cls.clear(); String(c).split(/\s+/).forEach((x) => cls.add(x)); }, get className() { return [...cls].join(' '); },
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => (v === undefined ? !cls.has(c) : v) ? (cls.add(c), true) : (cls.delete(c), false) },
    appendChild(c) { c.parentNode = n; n.children.push(c); if (tag === 'select' && n.children.length === 1) n.value = c.value; return c; },
    setAttribute(k, v) { n.attrs[k] = v; }, removeAttribute(k) { delete n.attrs[k]; if (k === 'src') n.src = ""; }, getAttribute: (k) => n.attrs[k],
    addEventListener(e, f) { (on[e] = on[e] || []).push(f); }, fire(e, o = {}) { (on[e] || []).forEach((f) => f({ preventDefault() {}, ...o })); },
    all(f) { return n.children.flatMap((c) => [...(f(c) ? [c] : []), ...c.all(f)]); }, querySelector: () => null, closest: () => null, click() { n.clicked = (n.clicked || 0) + 1; }, focus() {}, scrollIntoView() { n.scrolled = (n.scrolled || 0) + 1; } };
  return n;
}
async function page(answer) {
  const kinds = node('div'), title = node('h2'), note = node('p'), sec = node('section'), drop = node('section');
  sec.hidden = true; sec.querySelector = (s) => ({ '.shop-kinds': kinds, '.shop-title': title, '.shop-note': note }[s]);
  const link = node('a'), collLink = node('a'); collLink.hidden = true;
  const tiles = node('div'), collections = node('section'); collections.hidden = true;
  const contact = node('section'), form = node('form'), box = node('textarea'), who = node('input'), fmsg = node('p');
  form.querySelector = (s) => ({ 'textarea[name="message"]': box, '.msg': fmsg, 'input[name="name"]': who }[s] || null);
  const document = { createElement: node, querySelector: (s) => ({ '.contact-form': form, '.tiles': tiles }[s] || null), getElementById: (id) => ({ shop: sec, drop, collections, contact }[id] || null),
    querySelectorAll: (s) => ({ 'a.to-shop': [link], 'a.to-collections': [collLink] }[s] || []) };
  const calls = [];
  const fetch = async (u) => { calls.push(u); if (answer instanceof Error) throw answer; return { ok: true, json: async () => answer /* a never-ending promise = still loading */ }; };
  const window = { fetch, addEventListener() {}, localStorage: { m: {}, setItem(k, v) { this.m[k] = String(v); }, getItem(k) { return k in this.m ? this.m[k] : null; }, removeItem(k) { delete this.m[k]; } } };
  document.createTextNode = (t) => ({ ...node('#text'), textContent: t });
  vm.runInNewContext(JS, { document, window, fetch, location: { search: '', hash: '' }, encodeURIComponent, JSON, Array, Math, Promise, Error, setTimeout: () => 0, FormData: Map, Date, String, Number, Object });
  await new Promise((r) => setTimeout(r, 20));
  const cards = kinds.children.flatMap((k) => k.children[k.children.length - 1].children);
  return { cards, kinds, title, sec, drop, link, collLink, tiles, collections, contact, box, fmsg, calls };
}

(async () => {
  const p = await page({ items, checkout: false });
  assert.strictEqual(p.cards.length, 4); assert.strictEqual(p.sec.hidden, false);
  assert.strictEqual(p.link.hidden, false, 'Shop links show'); assert.strictEqual(p.title.textContent, 'Shirts');
  assert.ok(p.collections.hidden && p.collLink.hidden && !p.tiles.children.length, 'only shirts live: no collection tiles, nothing waiting');
  let picks = 0, moved = 0;
  p.cards.forEach((c, i) => {
    const it = items[i];
    const sel = {}; c.all((x) => x.tag === 'select').forEach((s) => { sel[{ Color: 'color', 'Back print': 'back', Size: 'size' }[s.attrs['aria-label']]] = s; });
    const view = c.all((x) => x.classList.contains('btn'))[0];
    const pic0 = c.all((x) => x.classList.contains('shot'))[0], title = c.all((x) => x.tag === 'h3')[0].children[0];
    assert.ok(view.tag === 'a' && pic0.tag === 'a' && title.tag === 'a'); assert.strictEqual(view.textContent, 'View this shirt');
    assert.strictEqual(view.href, `product?item=${it.id}`, 'nothing picked yet: the plain page');
    const msg = c.children[c.children.length - 1];
    const made = () => it.variants.some((v) => Object.keys(sel).every((k) => v[k] === sel[k].value));
    // From every state, every single change of every picker.
    const names = Object.keys(sel);
    const states = names.reduce((all, k) => all.flatMap((s) => sel[k].children.map((o) => ({ ...s, [k]: o.value }))), [{}]).filter((s) => it.variants.some((v) => names.every((k) => v[k] === s[k])));
    for (const s of states) for (const k of names) for (const o of sel[k].children) {
      names.forEach((n) => { sel[n].value = s[n]; });
      const direct = it.variants.some((v) => names.every((n) => v[n] === (n === k ? o.value : s[n])));
      sel[k].value = o.value; sel[k].fire('change'); picks++;
      assert.strictEqual(sel[k].value, o.value, 'what he picked stays');
      assert.ok(made(), `${it.title}: ${k} ${o.value} from ${JSON.stringify(s)} is one that is made`);
      assert.ok(view.href === pic0.href && view.href === title.href && view.href.includes(`${k}=${encodeURIComponent(o.value)}`), 'the page opens on what was picked');
      if (direct) { assert.strictEqual(msg.textContent, '', 'a normal pick says nothing'); names.filter((n) => n !== k).forEach((n) => assert.strictEqual(sel[n].value, s[n], 'a normal pick moves nothing else')); }
      else { moved++; assert.match(msg.textContent, /^Switched to .*, the closest one we make\.$/); if (sel.size && k !== 'size') assert.strictEqual(sel.size.value, s.size, 'his size stays'); }
    }
    // A tap anywhere on the card opens its page; a tap on a picker, a color or while selecting text doesn't.
    c.fire('click', { target: { closest: () => null } }); assert.strictEqual(view.clicked, 1, `${it.title}: the card opens its page`);
    c.fire('click', { target: { closest: (q) => (/select/.test(q) ? {} : null) } }); assert.strictEqual(view.clicked, 1, 'a picker keeps its own tap');
    assert.ok(!p.contact.scrolled && !p.box.value, 'nothing goes to the message box');
    // The big photo: a finger changes nothing, a mouse only ever shows another side of the same shirt, and leaving puts it back.
    const pic = c.all((x) => x.classList.contains('shot'))[0], im = pic.children[0], shirt = (u) => u.split('/').slice(0, 6).join('/');
    for (const b of [null, ...c.all((x) => x.classList.contains('look'))]) {
      if (b) b.fire('click'); const was = im.src;
      pic.fire('pointerenter', { pointerType: 'touch' }); assert.strictEqual(im.src, was, `${it.title}: a tap on the photo keeps the picked color`);
      pic.fire('pointerenter', { pointerType: 'mouse' }); assert.strictEqual(shirt(im.src), shirt(was), `${it.title}: never another color`);
      pic.fire('pointerleave'); assert.strictEqual(im.src, was);
    }
    // Every colorway picture.
    for (const b of c.all((x) => x.classList.contains('look'))) { b.fire('click'); assert.ok(made()); assert.ok(b.classList.contains('on'), 'the tapped picture is the one shown'); }
  });
  assert.ok(moved > 0, 'White + Green back was really tried'); assert.ok(!p.calls.includes('api/checkout'), 'the front page never calls checkout');
  // No shirts, or the shop can't be read: no link to a section that isn't there.
  const slow = await page(new Promise(() => {})); slow.link.fire('click');
  assert.strictEqual(slow.drop.scrolled, 1, 'shirts still loading: Shop goes to the list'); p.link.fire('click');
  assert.strictEqual(p.sec.hidden, false, 'shirts showing: the link does its own job');
  for (const a of [{ items: [] }, new Error('down')]) {
    const q = await page(a);
    assert.strictEqual(q.sec.hidden, true); assert.strictEqual(q.link.hidden, true);
  }
  // A case, a hoodie and a mug go live in Printify: each kind gets its own row and a tile, with its own picture, in order.
  const one = (kind, title, size) => ({ id: kind, kind, title, images: [`https://images.printify.com/mockup/${kind}/1/2/x.jpg?camera_label=front`], price: 2999, priceMax: 2999, colors: [], backs: [], sizes: [size], variants: [{ id: 1, price: 2999, size, product: kind }] });
  const more = await page({ items: [one('accessory', 'Blessed Visionary Mug', '11oz'), one('case', 'Mark 11:24 Mountain Case', 'iPhone 17 Pro Max'), ...items, one('hoodie', 'Blessed Visionary Hoodie', 'L')], checkout: false });
  assert.deepStrictEqual(more.kinds.children.map((k) => k.id), ['shop-shirt', 'shop-hoodie', 'shop-case', 'shop-accessory']);
  assert.deepStrictEqual(more.tiles.children.map((t) => t.children[0].href), ['#shop', '#shop-hoodie', '#shop-case', '#shop-accessory']);
  assert.ok(!more.collections.hidden && !more.collLink.hidden); assert.match(more.tiles.children[2].children[0].children[0].src, /mockup\/case\//, "the case tile is the case's own photo");
  // The answer of a server still on older code (a branch preview): no photo per color, sizes past XL. The page fixes both.
  const old = await page({ checkout: false, items: [{ id: 'd', title: 'Blessed Visionary Doves Fly', images: ['b', 'w'].map((x, i) => `https://images.printify.com/mockup/${x}/${i + 1}/9/x.jpg?camera_label=front-2`), price: 1793, priceMax: 2999, colors: ['Black', 'White'], backs: [], sizes: ['M', 'S', '2XL'],
    variants: [{ id: 1, price: 2499, color: 'Black', size: 'M', product: 'b' }, { id: 5, price: 2499, color: 'Black', size: 'S', product: 'b' }, { id: 2, price: 2499, color: 'White', size: 'S', product: 'w' }, { id: 3, price: 1793, color: 'White', size: '2XL', product: 'w' }] }] });
  const oc = old.cards[0], size = oc.all((x) => x.attrs['aria-label'] === 'Size')[0];
  assert.deepStrictEqual(size.children.map((o) => o.value), ['S', 'M']); assert.strictEqual(oc.all((x) => x.classList.contains('look')).length, 2, 'a picture per color'); assert.strictEqual(oc.all((x) => x.classList.contains('price'))[0].textContent, '$24.99');
  // A color with no photo of its own shows none on its card, never another color's (owner, 2026-12-22); picking the other brings its photo back.
  const mark = JSON.parse(JSON.stringify(items.find((x) => x.id === 'mark-11-24'))); mark.images = mark.images.filter((u) => u.includes('/12124/')); mark.variants.forEach((v) => { if (v.color === 'White') delete v.image; });
  const mc = (await page({ items: [mark], checkout: false })).cards[0], mim = mc.all((x) => x.classList.contains('shot'))[0].children[0], mcol = mc.all((x) => x.attrs['aria-label'] === 'Color')[0];
  assert.ok(!mim.hidden && /12124/.test(mim.src)); mcol.value = 'White'; mcol.fire('change'); assert.ok(mim.hidden); mcol.value = 'Black'; mcol.fire('change'); assert.ok(!mim.hidden && /12124/.test(mim.src));
  console.log(`test-blessed-picks: ok (${picks} picks, ${moved} moved to one that is made)`);
})().catch((e) => { console.error(e); process.exit(1); });
