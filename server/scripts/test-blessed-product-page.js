// node server/scripts/test-blessed-product-page.js — each Blessed Visionary item's own page and the checkout page (job #521, owner
// 2026-12-22: "a page for just that shirt"). Runs the real page scripts on a small stand-in page: every photo is reached, every color /
// back print / size can be picked, what goes in the cart is exactly what is on the screen, and with payment closed nothing is sent.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'site-blessed', f), 'utf8');
const items = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'blessed-products.json'), 'utf8')).items;
const copy = (x) => JSON.parse(JSON.stringify(x));

function node(tag) {
  const cls = new Set(), on = {};
  const n = { tag, children: [], attrs: {}, on, _t: '', value: '', hidden: false, disabled: false,
    set textContent(t) { n._t = String(t); n.children = []; }, get textContent() { return n._t + n.children.map((c) => c.textContent).join(''); },
    set className(c) { cls.clear(); String(c).split(/\s+/).forEach((x) => x && cls.add(x)); }, get className() { return [...cls].join(' '); },
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) },
    appendChild(c) { if (c.parentNode) c.parentNode.children = c.parentNode.children.filter((x) => x !== c); c.parentNode = n; n.children.push(c); return c; },
    setAttribute(k, v) { n.attrs[k] = v; }, getAttribute: (k) => n.attrs[k], addEventListener(e, f) { (on[e] = on[e] || []).push(f); }, fire(e, o = {}) { (on[e] || []).forEach((f) => f({ preventDefault() {}, target: n, ...o })); },
    all(f) { return n.children.flatMap((c) => [...(f(c) ? [c] : []), ...c.all(f)]); }, focus() {}, contains: () => false, scrollIntoView() {}, querySelector: () => null, querySelectorAll: () => [] };
  return n;
}
const tick = () => new Promise((r) => setTimeout(r, 15));
async function page(script, search, answer, extra = {}) {
  const q = {}, calls = [];
  const document = { createElement: node, createTextNode: (t) => { const x = node('#'); x.textContent = t; return x; }, querySelector: (s) => q[s] || null, title: '', body: node('body'), addEventListener() {} };
  Object.assign(q, extra);
  const fetch = async (u, o) => { calls.push({ u, body: o && o.body && JSON.parse(o.body) }); const a = typeof answer === 'function' ? answer(u) : answer; if (a instanceof Error) throw a; return { ok: !a.status, json: async () => a }; };
  const m = {}, window = { fetch, addEventListener() {}, crypto: require('crypto').webcrypto, localStorage: { setItem: (k, v) => { m[k] = String(v); }, getItem: (k) => (k in m ? m[k] : null), removeItem: (k) => { delete m[k]; } } };
  if (extra.cart) m.bv_cart = JSON.stringify(extra.cart);
  const location = { search, hash: '', href: '' };
  vm.runInNewContext(`${read('shop.js')}\n${read(script)}`, { document, window, location, setTimeout: (f) => setTimeout(f, 0), Uint8Array });
  const BV = window.BV; let opened = 0; BV.openCart = () => { opened++; };
  await tick(); return { q, calls, document, BV, location, cart: () => copy(BV.cart.lines()), opened: () => opened };
}
const btn = (root, c, t) => root.all((x) => x.tag === 'button' && x.classList.contains(c) && (t === undefined || x.textContent === t))[0];

(async () => {
  let picks = 0;
  for (const it of items) {
    const src = copy(it); src.details = Object.fromEntries([...new Set(it.variants.map((v) => v.product))].map((p) => [p, `Words of ${p}.\n• one\n• two`]));
    const open = async (s) => { const p = await page('product.js', s, { items: [copy(src)], checkout: false }, { '.pdp-grid': node('div'), '.pdp-wait': node('p') }); const g = p.q['.pdp-grid'];
      return { ...p, g, img: () => g.all((x) => x.classList.contains('pdp-big'))[0].children[0].src, note: () => g.all((x) => x.classList.contains('msg'))[0].textContent, price: () => g.all((x) => x.classList.contains('pdp-price'))[0].textContent, tag: () => g.all((x) => x.classList.contains('pdp-tag'))[0].textContent, add: () => btn(g, 'btn', 'Add to cart').fire('click') }; };
    const p = await open(`?item=${it.id}`);
    assert.ok(!p.q['.pdp-grid'].hidden && p.q['.pdp-wait'].hidden); assert.ok(p.document.title.includes(it.title));
    // Every photo Printify gave is there, and the arrow gets to each of them.
    const all = [...new Set([...it.images, ...it.variants.map((v) => v.image)])], seen = new Set([p.img()]), next = btn(p.g, 'pdp-arrow', '›');
    for (let i = 0; next && i < all.length; i++) { next.fire('click'); seen.add(p.img()); }
    assert.strictEqual(seen.size, all.length, `${it.title}: every photo is reached`);
    // No size picked: nothing goes in, and it says so.
    const q = await open(`?item=${it.id}`); q.add(); assert.deepStrictEqual(q.cart(), []); assert.match(q.note(), /Pick a size first/); assert.strictEqual(q.opened(), 0);
    // Every real variant, picked by tapping: that exact one goes in, at its price, with its photo and its product's own words on the screen.
    for (const v of it.variants) {
      const s = await open(`?item=${it.id}`);
      for (const [c, t] of [['look', v.color], ['pill', v.back], ['pill', v.size]]) { const b = t && btn(s.g, c, t); if (b) b.fire('click'); }
      const on = s.g.all((x) => (x.classList.contains('look') || x.classList.contains('pill')) && x.classList.contains('on')).map((x) => x.textContent);
      assert.deepStrictEqual(on, [v.color, v.back, v.size].filter(Boolean), 'what is lit is what was tapped'); assert.strictEqual(s.img(), v.image, 'the photo is the one picked'); assert.strictEqual(s.price(), `$${(v.price / 100).toFixed(2)}`);
      const words = s.g.all((x) => x.classList.contains('pdp-words'))[0].textContent; assert.ok(words.includes(`Words of ${v.product}.`) && words.includes(it.description.slice(0, 30)), 'Printify\'s own words for that one, and the brand\'s line');
      s.add(); assert.deepStrictEqual(s.cart(), [{ p: String(v.product), v: v.id, q: 1 }]); assert.strictEqual(s.opened(), 1); picks++;
      // The same one straight from a link (what the card on the front page sends).
      const l = await open(`?item=${it.id}&color=${encodeURIComponent(v.color)}${v.back ? `&back=${v.back}` : ''}&size=${v.size}`); l.add(); assert.deepStrictEqual(l.cart(), [{ p: String(v.product), v: v.id, q: 1 }]);
    }
    // Walking the photos moves the pick with them: the shirt on the screen is the shirt that goes in.
    const w = await open(`?item=${it.id}&size=${it.sizes[it.sizes.length - 1]}`), nx = btn(w.g, 'pdp-arrow', '›');
    for (let i = 0; nx && i < all.length; i++) { nx.fire('click'); const v = it.variants.find((x) => String(w.img()).includes(`/mockup/${x.product}/`) && w.tag().startsWith(x.color)); assert.ok(v, w.img()); w.BV.cart.clear(); w.add(); if (w.cart().length) assert.strictEqual(w.cart()[0].p, v.product, 'never another color than the one shown'); }
  }
  // A link that asks for what isn't made, junk, an item that's gone, and a shop that can't be read: plain words, no dead page.
  const basic = items.find((x) => x.id === 'basic-tee'), look = async (s, a) => (await page('product.js', s, a, { '.pdp-grid': node('div'), '.pdp-wait': node('p') })).q;
  const odd = await look('?item=basic-tee&color=White&back=Green&size=9XL&x=%E0%A4%A', { items: [copy(basic)] }); assert.ok(!odd['.pdp-grid'].hidden && btn(odd['.pdp-grid'], 'look', 'White').classList.contains('on'));
  for (const s of ['?item=nope', '', '?item=%3Cimg%3E']) assert.match((await look(s, { items: [copy(basic)] }))['.pdp-wait'].textContent, /isn't in the shop right now/);
  for (const a of [new Error('down'), { items: [], error: 'the shop is being updated' }]) assert.match((await look('?item=basic-tee', a))['.pdp-wait'].textContent, /couldn't load[\s\S]*Try again/);
  // A plain one next to ones with a back print, same color: what is on the screen is what goes in, never the print of another.
  const V = (id, product, back) => ({ id, price: 2499, color: 'Black', size: 'M', product, ...(back ? { back } : {}), image: `https://images.printify.com/mockup/${product}/${id}/1/x.jpg?camera_label=front` }), mix = { id: 'mix', title: 'Blessed Visionary Basic Tee', images: [V(1, 'g').image, V(2, 'plain').image], price: 1, priceMax: 1, colors: ['Black'], backs: ['Green'], sizes: ['M'], variants: [V(1, 'g', 'Green'), V(2, 'plain')] };
  const mx = await page('product.js', '?item=mix', { items: [mix] }, { '.pdp-grid': node('div'), '.pdp-wait': node('p') }); btn(mx.q['.pdp-grid'], 'pdp-arrow', '›').fire('click'); btn(mx.q['.pdp-grid'], 'btn').fire('click'); assert.deepStrictEqual(mx.cart(), [{ p: 'plain', v: 2, q: 1 }]);
  // A phone case (none is live today): its model is picked like a size and named as one.
  const kase = { id: 'case', kind: 'case', title: 'Mark 11:24 Case', images: [basic.images[0]], price: 1, priceMax: 1, colors: [], backs: [], sizes: ['iPhone 17 · Glossy', 'iPhone 17 · Matte'], variants: [{ id: 7, price: 2999, size: 'iPhone 17 · Glossy', product: 'c' }, { id: 8, price: 3199, size: 'iPhone 17 · Matte', product: 'c' }] };
  const k = (await look('?item=case', { items: [kase] }))['.pdp-grid']; assert.match(k.textContent, /Phone model: pick one/); btn(k, 'pill', 'iPhone 17 · Matte').fire('click'); assert.match(k.textContent, /\$31\.99/);

  // ---- checkout
  const fields = ['name', 'email', 'phone', 'address1', 'address2', 'city', 'state', 'zip'];
  const co = async (answer, cart, search = '') => { const form = node('form'), msg = node('p'), go = node('button'), at = (s) => ({ '.msg': msg, 'button[type="submit"]': go }[s]); form.querySelector = at; form.elements = Object.fromEntries(fields.map((f) => [f, Object.assign(node('input'), { value: 'x' })]));
    const e = { '.co-form': form, cart }; for (const c of ['grid', 'wait', 'done', 'lines', 'totals', 'pay', 'paytitle']) e[`.co-${c}`] = node('div'); e['.co-grid'].hidden = e['.co-done'].hidden = true; const p = await page('checkout.js', search, answer, e); return { ...p, form, msg, pay: e['.co-pay'], totals: e['.co-totals'] }; };
  const v = basic.variants[0], cart = [{ p: v.product, v: v.id, q: 2 }], shop = (openNow, more = {}) => (u) => (u === 'api/products' ? { items: [copy(basic)], checkout: openNow } : more[u.split('?')[0]] || { status: 502, error: 'no' });
  const shut = await co(shop(false, { 'api/quote': { subtotal: 4998, shipping: 715, total: 5713, checkout: false } }), cart);
  assert.match(shut.pay.textContent, /Checkout opening soon/); shut.form.fire('submit'); await tick(); assert.match(shut.totals.textContent, /Shipping\$7\.15Total\$57\.13/); assert.match(shut.pay.textContent, /Checkout opening soon/); assert.ok(!btn(shut.pay, 'btn'), 'no pay button while payment is closed');
  assert.deepStrictEqual(shut.calls.map((c) => c.u), ['api/products', 'api/quote']); assert.deepStrictEqual(shut.calls[1].body.items, [{ from: v.product, variant: v.id, qty: 2 }]);
  const pre = await co(shop(false, { 'api/quote': { ok: true, preview: true } }), cart); pre.form.fire('submit'); await tick(); assert.match(pre.totals.textContent, /Worked out on the live site/); assert.ok(!/NaN|undefined/.test(pre.totals.textContent), 'a preview never shows a made-up number');
  const open = await co(shop(true, { 'api/quote': { subtotal: 4998, shipping: 715, total: 5713, checkout: true }, 'api/checkout': { url: 'https://checkout.stripe.com.evil.example/x' } }), cart);
  assert.ok(!btn(open.pay, 'btn'), 'no pay button before the address and the full total'); open.form.fire('submit'); await tick(); const pay = btn(open.pay, 'btn'); assert.strictEqual(pay.textContent, 'Pay $57.13'); pay.fire('click'); await tick(); assert.strictEqual(open.location.href, '', 'only Stripe\'s own address is ever opened'); assert.strictEqual(open.calls[2].body.total, 5713); assert.match(open.calls[2].body.attempt, /^[a-f0-9]{32}$/);
  open.form.fire('input'); assert.ok(!btn(open.pay, 'btn') && /Add your address/.test(open.totals.textContent), 'a changed address needs its own shipping cost');
  // An unpaid return leaves a working cart on the page: a change redraws it, and Pay is never left hanging.
  const late = await co(shop(true, { 'api/quote': { subtotal: 4998, shipping: 715, total: 5713, checkout: true }, 'api/order': { order: 'x', paid: false } }), cart, '?order=bv-aaaaaaaaaaaaaaaaaaaa'); for (let i = 0; i < 12; i++) await tick();
  assert.match(late.q['.co-done'].textContent, /hasn't gone through/); late.form.fire('submit'); await tick(); const stalePay = btn(late.pay, 'btn'); assert.ok(stalePay); late.BV.cart.set(v.product, v.id, 3); assert.match(late.q['.co-totals'].textContent, /Items\$74\.97ShippingAdd your address/); stalePay.fire('click'); await tick(); assert.ok(!late.calls.some((c) => c.u === 'api/checkout'));
  let reads = 0; const sold = await co((u) => (u === 'api/products' ? { items: reads++ ? [{ ...copy(basic), variants: basic.variants.slice(1) }] : [copy(basic)], checkout: true } : { status: 400, error: 'Something in your cart is no longer available.', gone: {} }), cart); sold.form.fire('submit'); await tick(); await tick(); assert.strictEqual(reads, 2); assert.match(sold.q['.co-wait'].textContent + sold.q['.co-lines'].textContent, /isn't available any more[\s\S]*No longer available/, 'sold out meanwhile: the page says which');
  const none = await co(shop(false), []); assert.match(none.q['.co-wait'].textContent, /Your cart is empty/);
  // Back from Stripe: not paid is said as not paid, and the cart stays.
  const back = await co(shop(true, { 'api/order': { order: 'bv-x', paid: false, checking: true } }), cart, '?order=bv-aaaaaaaaaaaaaaaaaaaa'); assert.match(back.q['.co-done'].textContent, /checking your payment[\s\S]*don't pay again/i); assert.strictEqual(back.cart().length, 1);
  const off = await co(shop(true, { 'api/order': { order: 'bv-x', paid: false, stopped: true } }), cart, '?order=bv-aaaaaaaaaaaaaaaaaaaa'); assert.match(off.q['.co-done'].textContent, /order was stopped[\s\S]*payment is being returned/); assert.ok(!/have your order/.test(off.q['.co-done'].textContent));
  const lost = await co(shop(true), cart, '?order=bv-aaaaaaaaaaaaaaaaaaaa'); assert.match(lost.q['.co-done'].textContent, /couldn't check your payment/); assert.strictEqual(lost.cart().length, 1);
  assert.match(read('styles.css'), /\.pdp-grid, \.co-grid \{ grid-template-columns: minmax\(0, 1fr\); \}/, 'a long strip of photos never widens the phone page');
  console.log(`test-blessed-product-page: ok (${picks} variants bought into the cart by tapping)`);
})().catch((e) => { console.error(e); process.exit(1); });
