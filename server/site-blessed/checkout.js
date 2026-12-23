// Checkout. 1: name, email and address, then Printify's real shipping cost to that address. 2: Stripe's own payment page. Nothing is
// ordered from here: the server makes the Printify order only once Stripe itself says the payment went through, and this page says
// "paid" only when the server has checked that. With no Stripe key the second step says "Checkout opening soon".
(function () {
  var BV = window.BV, form = document.querySelector('.co-form');
  if (!BV || !form) return;
  var el = BV.el, money = BV.money, one = function (q) { return document.querySelector(q); };
  var grid = one('.co-grid'), wait = one('.co-wait'), done = one('.co-done'), linesBox = one('.co-lines'), totals = one('.co-totals'), pay = one('.co-pay'), msg = form.querySelector('.msg'), go = form.querySelector('button[type="submit"]');
  var shop = null, quote = null, sent = 0, shopping = false; // shopping: the cart and form are on the page (not only a result)
  function api(path, body) {
    return window.fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok && !j.error) return j; var e = new Error(j.error || 'Something went wrong. Try again in a minute.'); e.info = j; throw e; });
    }, function () { throw new Error("We couldn't reach the shop. Check your connection and try again."); });
  }
  var live = function () { return BV.cart.priced(shop.items).filter(function (l) { return l.variant; }); };
  var asked = function () { return live().map(function (l) { return { from: l.p, variant: l.v, qty: l.q }; }); };
  function address() { var a = {}; ['name', 'email', 'phone', 'address1', 'address2', 'city', 'state', 'zip'].forEach(function (k) { a[k] = String(form.elements[k].value || '').trim(); }); return a; }
  function fresh() { var a = new Uint8Array(16), s = ''; window.crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2); return s; }
  function mark(fields) { ['name', 'email', 'phone', 'address1', 'address2', 'city', 'state', 'zip'].forEach(function (k) { var bad = (fields || []).indexOf(k) >= 0; form.elements[k].setAttribute('aria-invalid', bad ? 'true' : 'false'); }); if (fields && fields[0] && form.elements[fields[0]]) form.elements[fields[0]].focus(); }
  function row(name, value, cls) { var d = el('div', cls); d.appendChild(el('dt', null, name)); d.appendChild(el('dd', null, value)); totals.appendChild(d); }
  function draw() {
    var lines = BV.cart.priced(shop.items);
    totals.textContent = ''; pay.textContent = '';
    BV.redraw(linesBox, function () { linesBox.textContent = ''; lines.forEach(function (l) { linesBox.appendChild(BV.cartLine(l)); }); });
    if (!live().length) { grid.hidden = true; wait.hidden = false; wait.textContent = lines.length ? "What was in your cart isn't available any more. Pick something else in the shop." : 'Your cart is empty.'; return; }
    grid.hidden = false; wait.hidden = true;
    row('Items', money(quote && quote.subtotal != null ? quote.subtotal : BV.totalOf(lines)));
    row('Shipping', !quote ? 'Add your address' : quote.preview ? 'Worked out on the live site' : money(quote.shipping));
    if (quote && !quote.preview) row('Total', money(quote.total), 'co-total');
    if (!shop.open) { pay.appendChild(BV.soon()); return; }
    if (!quote) { pay.appendChild(el('p', 'cart-look', "Fill in where it ships first. Then you'll see the full total and pay by card on Stripe's secure page.")); return; }
    var b = el('button', 'btn', 'Pay ' + money(quote.total)), m = el('p', 'msg'), attempt = fresh(); b.type = 'button'; m.setAttribute('role', 'status');
    b.addEventListener('click', function () {
      if (!quote) { draw(); return; }
      b.disabled = true; m.textContent = "Opening Stripe's secure payment page…";
      api('api/checkout', { items: asked(), ship: quote.ship, total: quote.total, attempt: attempt }).then(function (j) {
        if (!/^https:\/\/checkout\.stripe\.com\//.test(String(j.url || ''))) throw new Error("We couldn't open the payment page. Nothing was charged.");
        location.href = j.url;
      }).catch(function (e) {
        var i = e.info || {};
        if (i.gone) { gone(e); return; }
        if (i.soon) { shop.open = false; draw(); return; }
        if (i.quote) { i.quote.ship = quote.ship; quote = i.quote; draw(); pay.appendChild(el('p', 'msg', e.message)); return; }
        b.disabled = false; attempt = fresh(); m.textContent = e.message; if (i.fields) { mark(i.fields); msg.textContent = e.message; }
      });
    });
    pay.appendChild(b); pay.appendChild(m); pay.appendChild(el('p', 'cart-look', "You enter your card on Stripe's own page. We never see your card number."));
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ship = address(), n = ++sent; mark([]); msg.textContent = 'Getting the shipping cost…'; go.disabled = true;
    api('api/quote', { items: asked(), ship: ship }).then(function (j) {
      if (n !== sent) return;
      quote = j.preview ? { preview: true, ship: ship } : { subtotal: j.subtotal, shipping: j.shipping, total: j.total, ship: ship };
      if (!j.preview) shop.open = !!j.checkout;
      msg.textContent = ''; draw(); one('.co-paytitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (err) { if (n === sent && (err.info || {}).gone) return gone(err); if (n === sent) { msg.textContent = err.message; mark((err.info || {}).fields); } }).then(function () { if (n === sent) go.disabled = false; });
  });
  // Something sold out since the page opened: read the list again, so the line itself says which one.
  function gone(e) { quote = null; BV.again().then(function (s) { shop = s; draw(); msg.textContent = e.message; }).catch(function () { msg.textContent = e.message; }); }
  // The address or the cart changed after the shipping was worked out: that number no longer counts.
  function stale() { sent++; go.disabled = false; if (msg.textContent === 'Getting the shipping cost…') msg.textContent = ''; if (quote) { quote = null; draw(); } }
  form.addEventListener('input', stale); form.addEventListener('change', stale);
  BV.cart.watch(function () { sent++; go.disabled = false; quote = null; if (shop && shopping) draw(); });

  // Back from Stripe with an order number: the server asks Stripe, and only then is it called paid.
  var order = (String(location.search || '').match(/[?&]order=(bv-[A-Za-z0-9]{16,40})(?:&|$)/) || [])[1];
  // No email address on the site (his order, 2026-12-22), so "Write to us" opens the contact form.
  function writeUs(before, after) { var p = el('p', null, before), a = el('a', 'write-us', 'Write to us'); a.href = './#contact'; p.appendChild(a); p.appendChild(document.createTextNode(after)); return p; }
  function result(tries) {
    done.hidden = false; wait.hidden = true; done.textContent = '';
    done.appendChild(el('p', null, 'Checking your payment…'));
    api('api/order?id=' + encodeURIComponent(order)).then(function (j) {
      if (!j.paid && !j.checking && !j.stopped && tries < 4) { setTimeout(function () { result(tries + 1); }, 3000); return; }
      done.textContent = '';
      if (j.paid) {
        BV.cart.paid(j.order);
        done.appendChild(el('h2', null, 'Thank you. We have your order.'));
        (j.items || []).forEach(function (x) { done.appendChild(el('p', null, x.qty + ' × ' + x.name)); });
        done.appendChild(el('p', null, 'Paid: ' + money(j.total) + '. Your order number is ' + j.order + '.'));
        done.appendChild(el('p', null, j.held ? "We're looking over the details and will email you if we need anything." : "Everything is printed to order for you. You'll get an email when it ships."));
      } else if (j.stopped) {
        done.appendChild(el('h2', null, 'This order was stopped')); done.appendChild(writeUs("It isn't being made, because the payment is being returned. Your order number is " + j.order + '. Questions? ', '.'));
      } else if (j.checking) {
        done.appendChild(el('h2', null, "We're checking your payment")); done.appendChild(writeUs("Please don't pay again. Your order number is " + j.order + '. ', " if you don't hear back today."));
      } else {
        done.appendChild(el('h2', null, 'That payment hasn\'t gone through')); done.appendChild(el('p', null, "If you didn't finish paying, nothing was charged and your cart is still here. If you did pay, give it a minute and reload this page before trying again. Your order number is " + order + '.'));
        begin();
      }
    }).catch(function (e) { done.textContent = ''; done.appendChild(el('h2', null, "We couldn't check your payment this second")); done.appendChild(el('p', null, "If you paid, it's safe: we check every payment with Stripe by ourselves. Don't pay again; reload this page in a minute. Your order number is " + order + '.')); });
  }
  function begin() {
    BV.load().then(function (s) { shop = s; shopping = true; draw(); }).catch(function () {
      wait.hidden = false; wait.textContent = "We couldn't load your cart just now. It's safe. ";
      var b = el('button', 'btn ghost', 'Try again'); b.type = 'button'; b.addEventListener('click', begin); wait.appendChild(b);
    });
  }
  if (order) result(0); else begin();
  window.addEventListener('pageshow', function (e) { if (e.persisted && shop && shopping) draw(); }); // Back from Stripe: a live Pay button again
})();
