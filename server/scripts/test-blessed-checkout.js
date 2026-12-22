// node server/scripts/test-blessed-checkout.js — the Blessed Visionary cart, checkout and the way to Printify (job #521, owner 2026-12-22).
// His rule: a successful payment and a Printify order are never faked, not even in a test. So this proves every way it must NOT go
// through, the payload Printify would get, and that only a real, live, exact payment counts. The paid path itself first runs on his
// first real order.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');
delete process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_WEBHOOK_SECRET;

const settings = {}, told = [], printify = [], stripe = [];
let onPrintify = () => { throw new Error('Printify 503 on POST: down'); }, onStripe = () => { throw new Error('no Stripe in this test'); };
const OPTS = [{ type: 'color', values: [{ id: 1, title: 'White' }, { id: 2, title: 'Black' }] }, { type: 'size', values: [{ id: 10, title: 'M' }, { id: 12, title: '2XL' }] }];
const pic = (id, v, label, ids) => ({ src: `https://images.printify.com/mockup/${id}/${v}/9/x.jpg?camera_label=${label}`, variant_ids: ids });
const PRODUCTS = [
  { id: 'dfw', title: 'Blessed Visionary Doves Fly White Tee', visible: true, options: OPTS, description: '<p>Soft &amp; <b>heavy</b>.</p><ul><li>100% cotton</li><li>Classic fit</li></ul>',
    variants: [{ id: 101, price: 2499, cost: 1111, is_enabled: true, options: [1, 10] }, { id: 102, price: 2899, is_enabled: true, options: [1, 12] }],
    images: [pic('dfw', 101, 'size-chart', [101, 102]), pic('dfw', 101, 'front', [101]), pic('dfw', 101, 'folded', [101]), pic('dfw', 101, 'person-1', [101]), pic('dfw', 101, 'person-2', [101]), pic('dfw', 101, 'back', [101]), pic('dfw', 102, 'front', [102]), { src: 'https://evil.example/x.jpg' }] },
  { id: 'm', title: 'Blessed Visionary Mark 11:24 Tee', visible: true, options: OPTS, variants: [{ id: 101, price: 2799, is_enabled: true, options: [2, 10] }], images: [pic('m', 101, 'front', [])] },
];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './printify') return { draftIds: async () => [], api: async (method, p, body) => {
    if (p === '/shops.json') return [{ id: 27648841, title: 's' }];
    if (/\/products\.json/.test(p)) return { data: PRODUCTS };
    printify.push({ method, p, body }); return onPrintify(method, p, body);
  } };
  if (req === './syncStore') return { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './google') return { readDriveNote: async () => null };
  if (req === './telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { told.push(t); } }) };
  return load.call(this, req, parent, ...rest);
};
const S = require('../blessedShop');
S._setFetch(async (url, o) => { stripe.push({ url, ...o }); return onStripe(url, o); });
const answer = (status, j) => ({ ok: status < 400, status, json: async () => j });
const orders = () => JSON.parse(settings.blessed_orders || '{}');
const makes = () => printify.filter((c) => /orders\.json$|send_to_production/.test(c.p));
const fails = async (p) => { try { await p; } catch (e) { return e; } throw new assert.AssertionError({ message: 'it went through' }); };
const SHIP = { name: 'Jay Van Doe', email: 'jay@x.co', address1: '1 Main St', address2: 'Apt 2', city: 'Waldorf', state: 'md', zip: '20601' };
const CART = [{ from: 'dfw', variant: 101, qty: 2 }, { from: 'm', variant: 101, qty: 1 }];
const LIVE = `sk_live_${'a'.repeat(24)}`;

(async () => {
  // ---- what each item's page gets: every photo, the full Printify words, never a cost, a size past XL or a picture from elsewhere
  const items = await S.products({ fresh: true }), dove = items.find((x) => x.id === 'doves-fly');
  assert.strictEqual(dove.photos.length, 6, 'all of its photos, not the first four'); assert.ok(dove.photos[5].chart && !dove.photos[0].chart, 'the size chart is there, last');
  assert.ok(dove.photos.every((x) => x.color === 'White' && x.product === 'dfw' && /^https:\/\/images\.printify\.com/.test(x.src)));
  assert.deepStrictEqual(dove.details, { dfw: 'Soft & heavy.\n• 100% cotton\n• Classic fit' });
  assert.ok(!/1111|2XL|evil/.test(JSON.stringify(items)));
  for (const [html, want] of [['<p>A &amp;lt; B &#8217;s</p>\n<p>C</p>', 'A &lt; B ’s\n\nC'], ['Plain\nlines\n\nstay', 'Plain\nlines\n\nstay'], ['<script>x()</script>ok<style>a{}', 'ok'], ['', ''], [null, ''], ['5 < 6 and <b>7</b>', '5 < 6 and 7'], ['<table><tr><td>S</td><td>18</td></tr></table>', 'S · 18']]) assert.strictEqual(S.fullText(html), want);

  // ---- the address: named when missing, tidy when right
  assert.deepStrictEqual(S.addressOf(SHIP), { first_name: 'Jay', last_name: 'Van Doe', email: 'jay@x.co', phone: '', country: 'US', region: 'MD', address1: '1 Main St', address2: 'Apt 2', city: 'Waldorf', zip: '20601' });
  assert.deepStrictEqual((await fails((async () => S.addressOf(null))())).fields, ['name', 'email', 'address1', 'city', 'state', 'zip']);
  for (const [k, v] of [['name', 'Jay'], ['email', 'jay@x'], ['email', 'a b@x.co'], ['email', 'joe@gmail.com,'], ['state', 'ZZ'], ['state', 'Ontario'], ['zip', '2060'], ['zip', 'K1A 0B1'], ['city', ''], ['address1', ' ']]) assert.deepStrictEqual((await fails((async () => S.addressOf({ ...SHIP, [k]: v }))())).fields, [k], `${k} ${v}`);
  assert.strictEqual(S.addressOf({ ...SHIP, zip: '20601-1234' }).zip, '20601-1234');

  // ---- the cart: our prices, the exact variant of the exact product, nothing that isn't for sale
  const lines = S.linesOf([{ from: 'dfw', variant: 101, qty: 1, price: 1 }, { from: 'dfw', variant: '101', qty: 1 }, { from: 'm', variant: 101, qty: 1 }], items);
  assert.deepStrictEqual(lines.map((l) => [l.product, l.variant, l.qty, l.price]), [['dfw', 101, 2, 2499], ['m', 101, 1, 2799]], 'the same variant number in two products stays two shirts; the browser\'s price is ignored');
  assert.match(lines[0].name, /^Blessed Visionary Doves Fly · White · M$/);
  for (const bad of [[], null, 'x', [{ from: 'dfw', variant: 102, qty: 1 }], [{ variant: 101, qty: 1 }], [{ from: 'dfw', variant: 101, qty: 0 }], [{ from: 'dfw', variant: 101, qty: 1.5 }], [{ from: 'dfw', variant: 101, qty: -3 }], [{ from: 'dfw', variant: 101, qty: 11 }], [{ from: 'dfw', variant: 101, qty: 6 }, { from: 'dfw', variant: 101, qty: 6 }], Array(21).fill({ from: 'dfw', variant: 101, qty: 1 }), [null]]) assert.strictEqual((await fails((async () => S.linesOf(bad, items))())).status, 400, JSON.stringify(bad).slice(0, 80));

  // ---- shipping: Printify's own number for that cart and address, or a plain refusal; never a guess
  onPrintify = () => ({ standard: 712, express: 999 });
  const q = await S.quote({ items: CART, ship: SHIP });
  assert.deepStrictEqual([q.subtotal, q.shipping, q.total], [7797, 712, 8509]);
  assert.strictEqual(printify[0].p, '/shops/27648841/orders/shipping.json'); assert.deepStrictEqual(printify[0].body.line_items, [{ product_id: 'dfw', variant_id: 101, quantity: 2 }, { product_id: 'm', variant_id: 101, quantity: 1 }]);
  for (const a of [{}, null, { standard: null }, { standard: '712' }, { standard: -1 }]) { onPrintify = () => a; assert.strictEqual((await fails(S.quote({ items: CART, ship: SHIP }))).status, 502, JSON.stringify(a)); }
  onPrintify = () => { throw new Error('Printify 400 on POST /x: bad zip'); }; const nogo = await fails(S.quote({ items: CART, ship: SHIP })); assert.strictEqual(nogo.status, 400); assert.ok(!/Printify/.test(nogo.message) && nogo.fields.includes('zip'));
  onPrintify = () => ({ standard: 712 });

  // ---- no key, a test key, a publishable key, junk, or a hidden shop: it stops at "opening soon", nothing asked of Stripe, nothing saved
  const go = (extra) => S.startCheckout({ items: CART, ship: SHIP, total: 8509, attempt: 'A1b2C3d4E5f6G7h8', ...extra }, 'https://s.test/blessed/');
  for (const [k, why] of [[undefined, /no Stripe key saved yet/], ['', /no Stripe key/], [`sk_test_${'a'.repeat(24)}`, /TEST key/], [`pk_live_${'a'.repeat(24)}`, /publishable/], [`rk_live_${'a'.repeat(24)}`, /restricted/], ['hello', /doesn't look like/]]) {
    if (k === undefined) delete settings.stripe_secret_key; else settings.stripe_secret_key = k;
    assert.match((await S.checkoutState()).why, why); const e = await fails(go()); assert.ok(e.soon && e.status === 503 && /opening soon/i.test(e.message));
  }
  settings.stripe_secret_key = LIVE; settings.blessed_shop = 'off'; assert.ok((await fails(go())).soon); delete settings.blessed_shop;
  assert.strictEqual(stripe.length, 0); assert.strictEqual(makes().length, 0); assert.deepStrictEqual(orders(), {}); assert.strictEqual(told.length, 0);

  // ---- with a live key: the payment page is asked for with our own numbers; Stripe refusing it = a plain error and nothing ordered
  assert.ok((await S.checkoutState()).open);
  const moved = await fails(go({ total: 7797 })); assert.strictEqual(moved.status, 409); assert.deepStrictEqual(moved.quote, { subtotal: 7797, shipping: 712, total: 8509 }); assert.strictEqual(stripe.length, 0, 'a total the buyer never saw is never sent to Stripe');
  for (const a of ['', 'short', '../../etc/passwd0000', 'x'.repeat(41)]) assert.strictEqual((await fails(go({ attempt: a }))).status, 400);
  onStripe = () => answer(401, { error: { message: `Invalid API Key provided: ${LIVE}` } });
  const refused = await fails(go()); assert.ok(!refused.status && !refused.message.includes('aaaaaaaa'), 'the key never shows in an error');
  const sent = new URLSearchParams(stripe[0].body);
  assert.strictEqual(stripe[0].url, 'https://api.stripe.com/v1/checkout/sessions'); assert.strictEqual(stripe[0].headers['idempotency-key'], 'bv-A1b2C3d4E5f6G7h8', 'a double tap is one payment page');
  assert.deepStrictEqual(['mode', 'line_items[0][price_data][unit_amount]', 'line_items[0][quantity]', 'line_items[1][price_data][unit_amount]', 'line_items[2][price_data][unit_amount]', 'line_items[2][price_data][product_data][name]', 'customer_email', 'metadata[order]', 'payment_intent_data[shipping][address][postal_code]', 'success_url', 'cancel_url'].map((k) => sent.get(k)),
    ['payment', '2499', '2', '2799', '712', 'Standard shipping', 'jay@x.co', 'bv-A1b2C3d4E5f6G7h8', '20601', 'https://s.test/blessed/checkout?order=bv-A1b2C3d4E5f6G7h8', 'https://s.test/blessed/checkout']);
  assert.match(sent.get('line_items[0][price_data][product_data][name]'), /Doves Fly · White · M/);
  assert.strictEqual(orders()['bv-A1b2C3d4E5f6G7h8'].state, 'paying');
  await S.resume(Date.now() + 6 * 60e3); assert.deepStrictEqual(orders(), {}, 'a try that never got a payment page is dropped, address and all');
  onStripe = () => answer(200, { id: 'cs_live_1', url: 'https://evil.example/pay' }); await fails(go()); await S.resume(Date.now() + 6 * 60e3);

  // ---- on Stripe's page and not paid: no order, ever. Closing the page, waiting, expiring, test money, a wrong amount, another order.
  const id = 'bv-A1b2C3d4E5f6G7h8', page = { object: 'checkout.session', id: 'cs_live_1', url: 'https://checkout.stripe.com/c/pay/cs_live_1', status: 'open', payment_status: 'unpaid', livemode: true, currency: 'usd', amount_total: 8509, metadata: { site: 'blessed', order: id }, payment_intent: 'pi_1' };
  let now = page; onStripe = () => answer(200, now);
  assert.deepStrictEqual(await go(), { url: page.url }); const n = stripe.length; assert.deepStrictEqual(await go(), { url: page.url }); assert.strictEqual(stripe.length, n, 'tapped twice: the same page, no second one');
  assert.deepStrictEqual(await S.orderStatus(id), { order: id, paid: false, held: false, stopped: false, checking: false, total: 8509, items: [{ name: lines[0].name, qty: 2 }, { name: lines[1].name, qty: 1 }] }, 'coming back unpaid is never called paid');
  now = { ...page, status: 'complete' }; assert.strictEqual(await S.confirm(id), 'paying', 'finished but not paid yet: waits');
  onStripe = () => answer(500, {}); for (let i = 0; i < 4; i++) await S.confirm(id).catch(() => {}); assert.strictEqual(told.length, 1, 'Stripe unreachable: he hears once'); assert.match(told[0], /can't reach Stripe/); onStripe = () => answer(200, now);
  now = { ...page, livemode: false, payment_status: 'paid' }; assert.strictEqual(await S.confirm(id), 'check'); assert.match(told[1], /test payment, not real money[\s\S]*did NOT send anything to Printify/);
  assert.deepStrictEqual({ ...(await S.orderStatus(id)), items: 0 }, { order: id, paid: false, held: false, stopped: false, checking: true, total: 8509, items: 0 });
  assert.strictEqual(makes().length, 0); settings.blessed_orders = '{}';
  now = page; await go(); now = { ...page, status: 'expired' }; await S.resume(Date.now() + 6 * 60e3); assert.deepStrictEqual(orders(), {}, 'an abandoned checkout leaves nothing behind');
  assert.strictEqual(await S.confirm('bv-' + 'z'.repeat(20)), 'unknown order'); assert.deepStrictEqual(await S.orderStatus('bv-' + 'z'.repeat(20)), { order: 'bv-' + 'z'.repeat(20), paid: false });
  for (const x of ['', 'x', 'bv-1', '__proto__', { a: 1 }]) assert.strictEqual((await fails(S.orderStatus(x))).status, 404);
  // The rule itself, line by line (data only, nothing is paid here).
  const rec = { session: 'cs_live_1', total: 8509 }, v = (x) => S.verdict({ ...page, status: 'complete', payment_status: 'paid', ...x }, id, rec).state;
  assert.deepStrictEqual([{ payment_status: 'unpaid' }, { payment_status: 'no_payment_required' }, { livemode: false }, { livemode: undefined }, { amount_total: 1 }, { currency: 'eur' }, { metadata: {} }, { metadata: { order: 'bv-other' } }, { id: 'cs_live_2' }, { object: 'x' }].map(v), ['waiting', 'waiting', 'check', 'check', 'check', 'check', 'check', 'check', 'unknown', 'unknown']);
  assert.deepStrictEqual([S.verdict(null, id, rec).state, S.verdict(page, id, {}).state], ['unknown', 'unknown']);

  // ---- the webhook: unsigned or wrongly signed is refused; a good one only makes us ask Stripe
  const raw = (o) => Buffer.from(JSON.stringify(o)), sign = (b, sec, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${require('crypto').createHmac('sha256', sec).update(`${t}.`).update(b).digest('hex')}`;
  const claim = raw({ type: 'checkout.session.completed', data: { object: { ...page, payment_status: 'paid' } } });
  assert.strictEqual((await S.webhook(claim, sign(claim, 'whsec_x'))).status, 400, 'no secret saved: nothing accepted');
  settings.stripe_webhook_secret = 'whsec_x'; now = page; await go();
  assert.strictEqual((await S.webhook(claim, 'garbage')).status, 400); assert.strictEqual((await S.webhook(claim, sign(claim, 'other'))).status, 400); assert.strictEqual((await S.webhook(claim, sign(claim, 'whsec_x', 1000))).status, 400, 'an old one replayed');
  assert.strictEqual((await S.webhook(claim, sign(claim, 'whsec_x'))).status, 200); assert.strictEqual(orders()[id].state, 'paying', 'the event says paid, Stripe itself says no: not paid');
  assert.strictEqual(makes().length, 0, 'Printify was never asked to make anything in all of that');

  // ---- what Printify would get, and what happens when it says no or can't be reached
  const paid = { state: 'x', total: 8509, ref: 'pi_1', lines, ship: S.addressOf(SHIP) };
  assert.deepStrictEqual(S.orderBody(id, paid), { external_id: id, label: 'Blessed Visionary site E5f6G7h8', line_items: [{ product_id: 'dfw', variant_id: 101, quantity: 2 }, { product_id: 'm', variant_id: 101, quantity: 1 }], shipping_method: 1, send_shipping_notification: true, address_to: S.addressOf(SHIP) });
  const no = S.afterFailure(id, paid, new Error('Printify 400 on POST /orders: address invalid'), 0); assert.strictEqual(no.patch.state, 'refused'); assert.match(no.tell, /REFUSED[\s\S]*address invalid[\s\S]*1 Main St, Apt 2, Waldorf, MD, 20601/);
  for (const m of ['Printify 503 on POST: x', 'Printify 429 on POST: x', 'Printify 401 on POST: x', 'Printify unreachable: timeout', 'Printify 409 on POST: same external_id']) { const l = S.afterFailure(id, paid, new Error(m), 0); assert.ok(!l.patch.state && l.patch.next === 300000 && /keep trying/.test(l.tell), m); assert.strictEqual(S.afterFailure(id, { ...paid, told: true, tries: 3 }, new Error(m), 0).tell, '', 'told once'); }
  assert.strictEqual(S.afterFailure(id, { ...paid, tries: 50 }, new Error('down'), 0).patch.next, 6 * 3600e3, 'never further apart than 6 hours');

  // ---- "accepted" is not "being made": only Printify's own status is, and asking twice never happens
  const step = (st, asked) => S.nextStep({ asked }, st);
  for (const st of ['in-production', 'partially-fulfilled', 'fulfilled']) assert.strictEqual(step(st, 1), 'made', st);
  for (const st of ['payment-not-received', 'has-issues', 'unfulfillable', 'source-check-failed']) assert.strictEqual(step(st, 1), 'trouble', st);
  assert.strictEqual(step('canceled', 1), 'canceled'); for (const st of ['pending', 'on-hold', 'cost-calculation']) assert.deepStrictEqual([step(st), step(st, 1)], ['ask', 'wait'], st);
  for (const st of ['sending-to-production', '', 'something new']) assert.strictEqual(step(st), 'wait', st);

  // Money given back while Printify was down: never made. (Data only.)
  assert.deepStrictEqual([{ latest_charge: { refunded: true } }, { latest_charge: { amount_refunded: 100 } }, { latest_charge: { disputed: true } }, { latest_charge: { refunded: false, amount_refunded: 0, disputed: false } }, { latest_charge: 'ch_1' }, null].map(S.givenBack), [true, true, true, false, false, false]);

  settings.blessed_orders = JSON.stringify({ [id]: { at: 1, state: 'refunded', total: 5, lines } }); const st = await S.orderStatus(id); assert.ok(st.stopped && !st.paid && !st.held, 'a refunded buyer is never told the order is coming'); settings.blessed_orders = '{}';

  // ---- a flood of tries is turned away, and the addresses of old unsettled ones aren't kept for good
  settings.blessed_orders = JSON.stringify(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`bv-flood${i}`, { at: Date.now(), state: 'paying' }]))); assert.strictEqual((await fails(go())).status, 503);
  settings.blessed_orders = JSON.stringify(Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`bv-same${i}`, { at: Date.now(), state: 'paying', ship: { email: 'JAY@x.co' } }]))); assert.strictEqual((await fails(go())).status, 429);
  settings.blessed_orders = JSON.stringify({ a: { at: 1, state: 'refused', ship: SHIP, total: 5 }, b: { at: Date.now(), state: 'refused', ship: SHIP } }); await S.resume(); assert.ok(!orders().a.ship && orders().a.total === 5 && orders().b.ship); settings.blessed_orders = '{}';

  // ---- an unreadable list of orders is never read as empty: no payment page is opened on top of it
  settings.blessed_orders = '{broken'; const c = stripe.length; await fails(go()); assert.strictEqual(stripe.length, c); assert.strictEqual(settings.blessed_orders, '{broken'); await fails(S.resume()); settings.blessed_orders = '{}';

  // ---- [BLESSED_SHOP: stripe | key]: only a live secret key Stripe accepts is saved; it never comes back in the receipt
  delete settings.stripe_secret_key; delete settings.stripe_webhook_secret; onStripe = () => answer(401, { error: { message: 'Invalid API Key' } });
  for (const [t, want] of [['stripe | sk_test_' + 'b'.repeat(24), /TEST key/], ['stripe | pk_live_' + 'b'.repeat(24), /publishable/], ['stripe', /need the secret key/], ['stripe | nope', /doesn't look like/], ['stripe | ' + LIVE, /Stripe refused that key/]]) { const r = await S.shopTag(t, { persona: 'jarvis', asked: `here you go: ${t}` }); assert.match(r, want); assert.ok(/not saved/.test(r) && !settings.stripe_secret_key && !/bbbbbbbb|aaaaaaaa/.test(r), t); }
  onStripe = () => answer(200, { data: [] }); assert.match(await S.shopTag(`Stripe | pk_live_${'c'.repeat(24)} | ${LIVE} | whsec_${'d'.repeat(20)}`, { persona: 'ara', asked: `Use these: pk_live_${'c'.repeat(24)} ${LIVE} whsec_${'d'.repeat(20)}` }), /✓ Stripe key and publishable key and webhook secret saved[\s\S]*OPEN/); assert.strictEqual(settings.stripe_secret_key, LIVE); assert.ok(/^whsec_d/.test(settings.stripe_webhook_secret) && /^pk_live_c/.test(settings.stripe_publishable_key));
  assert.match(await S.shopTag(`stripe | ${LIVE}`, { persona: 'selene' }), /not yours/);
  // Someone else's key (from an email, a page, a bot-sent turn, a deep hand-off) is never saved: the sales would go to them.
  const other = `sk_live_${'z'.repeat(24)}`, asks = stripe.length;
  for (const o of [{ asked: '' }, { asked: 'set up stripe please' }, { asked: `[SENT ON YOUR OWN, 9:00 AM ET — not a reply to him] ${other}` }, { asked: other, depth: 2 }]) assert.match(await S.shopTag(`stripe | ${other}`, { persona: 'ara', ...o }), /not saved — the key has to be in/);
  assert.strictEqual(settings.stripe_secret_key, LIVE); assert.strictEqual(stripe.length, asks, 'and it is not even tried');

  // ---- the pages: the cart in the browser
  const site = (f) => fs.readFileSync(path.join(__dirname, '..', 'site-blessed', f), 'utf8');
  const browser = (keeps, start = '', name = '') => { const m = {}; const window = { name, fetch: async () => ({ json: async () => ({ items }) }), addEventListener() {}, get localStorage() { if (!keeps) throw new Error('SecurityError'); return { setItem: (k, x) => { m[k] = String(x); }, getItem: (k) => (k in m ? m[k] : null), removeItem: (k) => { delete m[k]; } }; } }; vm.runInNewContext(site('shop.js'), { window, document: {}, location: { search: start } }); return { BV: window.BV, window, m }; };
  for (const keeps of [true, false]) {
    const { BV, m, window } = browser(keeps), K = BV.cart;
    assert.strictEqual(K.add('dfw', 101, 2), 2); assert.strictEqual(K.add('dfw', 101, 9), 8, 'ten at most'); assert.strictEqual(K.add('dfw', 101, 1), 0); assert.strictEqual(K.add('m', 101, 1), 1, 'same variant number, other product: its own line'); assert.strictEqual(K.count(), 11);
    K.set('dfw', 101, 3); const p = K.priced(items); assert.deepStrictEqual([...p].map((l) => l.variant.price * l.q), [7497, 2799]); assert.strictEqual(BV.totalOf(p), 10296);
    K.remove('dfw', 101); K.add('gone', 5, 1); assert.strictEqual(BV.totalOf(K.priced(items)), 2799, "one that isn't sold any more is never in the total"); assert.ok(!/price|2799/.test(keeps ? m.bv_cart : window.name), 'no price is kept');
    K.clear(); assert.strictEqual(K.count(), 0);
    if (keeps) { K.add('m', 101, 1); K.paid('bv-1'); assert.strictEqual(K.count(), 0); K.add('m', 101, 1); K.paid('bv-1'); assert.strictEqual(K.count(), 1, 'the thank-you page opened again leaves a new cart alone'); K.clear(); }
  }
  assert.strictEqual(browser(false, '?item=x&cart=dfw.101.2~m.101.1').BV.cart.count(), 3, 'where nothing can be kept the link carries it'); assert.strictEqual(browser(true, '?cart=dfw.101.2').BV.cart.count(), 0, "a shared link never fills someone else's cart");
  for (const junk of ['?cart=%E0%A4%A', '?cart=~~..', '?cart=<b>.1.1', '?cart=a.-1.2~b.1.0~c.x.1', `?cart=a.1.999`]) assert.ok(browser(false, junk).BV.cart.count() <= 10);
  const kept = browser(true); kept.m.bv_cart = '{"not":"a list"}'; assert.strictEqual(kept.BV.cart.count(), 0); kept.m.bv_cart = '{broken'; assert.strictEqual(kept.BV.cart.count(), 0);
  // Photos on a server still on older code get their color from the address; checkout only ever follows Stripe's own address.
  const old = browser(true).BV.photosOf({ images: [PRODUCTS[0].images[1].src], variants: [{ id: 101, product: 'dfw', color: 'White', image: PRODUCTS[0].images[1].src }] }); assert.deepStrictEqual([...old].map((x) => [x.color, x.chart]), [['White', false]]);
  const co = site('checkout.js'); assert.match(co, /\^https:\\\/\\\/checkout\\\.stripe\\\.com\\\//); assert.ok(!/have your order/i.test(co.slice(0, co.indexOf('if (j.paid)'))), 'thank you only after the server says paid');
  console.log('test-blessed-checkout: ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
