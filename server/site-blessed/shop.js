// Blessed Visionary: what every page shares (window.BV): the items read live from Printify through api/products, and the cart.
// The cart holds only WHICH product / variant and how many; names, photos and prices are always looked up live, never kept.
// Text goes in with textContent only, pictures only from Printify's own https addresses.
(function () {
  var BV = window.BV = {};
  var MAX = 10, KEY = 'bv_cart';
  BV.money = function (c) { return '$' + (Number(c) / 100).toFixed(2); };
  BV.okImg = function (u) { return /^https:\/\/images(-api)?\.printify\.com\//i.test(String(u || '')); };
  BV.el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var el = BV.el, okImg = BV.okImg, money = BV.money;
  // What is sold, in this order. A kind with nothing live in Printify isn't on the page at all (owner, 2026-12-22).
  BV.KINDS = [
    { k: 'shirt', name: 'Shirts', view: 'View this shirt', words: 'Heavyweight cotton. Scripture and statements that start conversations.' },
    { k: 'hoodie', name: 'Hoodies', view: 'View this hoodie', words: "Built for early mornings, late nights and everything you're building in between." },
    { k: 'case', name: 'Phone Cases', view: 'View this case', words: 'Faith you can hold in your hand. A verse you see every time you pick up your phone.' },
    { k: 'accessory', name: 'Accessories & More', view: 'View this', words: 'Everyday pieces that keep the vision in front of you.' }
  ];
  BV.kindOf = function (p) { return BV.KINDS.filter(function (x) { return x.k === p.kind; })[0] || BV.KINDS[0]; };
  BV.nameOf = function (p) { return String(p.title).replace(/^Blessed Visionary\s*/i, '') || String(p.title); };
  BV.lookOf = function (v) { return [v.color, v.back ? v.back + ' back print' : '', v.size].filter(Boolean).join(' · '); };

  // An answer from a server that is still on older code (a branch preview reads the live one): sizes past XL come off, and
  // each color gets its photo from the mockup addresses (/mockup/<product>/<variant>/). A current answer passes through unchanged.
  var BIG = /(^|[^a-z0-9])([2-9]|1\d)[ -]?x(?![ -]?s|\s*\d)|(^|[^a-z0-9])x{2,}(?![ -]?s)[ -]?l?(arge)?($|[^a-z0-9])/i;
  BV.tidy = function (p) {
    var vs = (p.variants || []).filter(function (v) { return !BIG.test(String(v.size || '')); });
    if (!vs.length) return null;
    var pics = (p.images || []).filter(okImg).map(function (u) { return { u: u, m: String(u).match(/\/mockup\/([^/]+)\/(\d+)\/.*camera_label=(\w+)/) }; }).filter(function (x) { return x.m; });
    vs.forEach(function (v) {
      if (v.image) return;
      var mine = pics.filter(function (x) { return x.m[1] === String(v.product) && vs.some(function (o) { return String(o.product) === x.m[1] && String(o.id) === x.m[2] && o.color === v.color; }); });
      var side = mine.filter(function (x) { return x.m[3].indexOf(v.back ? 'back' : 'front') === 0; })[0] || mine[0];
      if (side) v.image = side.u;
    });
    var has = function (key) { return function (x) { return vs.some(function (v) { return v[key] === x; }); }; };
    var order = ['XS', 'S', 'M', 'L', 'XL'];
    var sizes = (p.sizes || []).filter(has('size'));
    if (sizes.every(function (x) { return order.indexOf(x) >= 0; })) sizes.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    var prices = vs.map(function (v) { return Number(v.price); });
    p.variants = vs; p.sizes = sizes; p.colors = (p.colors || []).filter(has('color')); p.backs = (p.backs || []).filter(has('back'));
    p.price = Math.min.apply(null, prices); p.priceMax = Math.max.apply(null, prices);
    return p;
  };
  // Every photo of an item with the color / back print it shows, the picked item's own first in line; size charts last.
  BV.photosOf = function (p) {
    var list = (p.photos || []).filter(function (x) { return x && okImg(x.src); });
    if (!list.length) {
      var seen = {};
      list = (p.images || []).concat((p.variants || []).map(function (v) { return v.image; })).filter(function (u) { if (!okImg(u) || seen[u]) return false; seen[u] = 1; return true; }).map(function (u) {
        var m = String(u).match(/\/mockup\/([^/?#]+)\/(\d+)\//) || [];
        var v = (p.variants || []).filter(function (x) { return String(x.product) === m[1] && String(x.id) === m[2]; })[0] || (p.variants || []).filter(function (x) { return x.image === u; })[0]
          || (function (mine) { return mine.length && mine.every(function (x) { return x.color === mine[0].color; }) ? mine[0] : null; })((p.variants || []).filter(function (x) { return String(x.product) === m[1]; }));
        return { src: u, color: v && v.color, back: v && v.back, chart: /camera_label=size-chart/.test(u) };
      });
    }
    return list;
  };

  // A branch preview shows the live server's list, which can't have a product only this branch adds: those come from preview-adds.json
  // (real Printify data), each only while the live list lacks it. The real site never asks for that file.
  var preview = /\/preview\/blessed\//.test(String(location.pathname || ''));
  BV.withAdds = function (items, more, now) {
    if (!more || !Array.isArray(more.items) || !(now < Date.parse(more.until))) return items;
    more.items.forEach(function (a) {
      var p = items.filter(function (x) { return x.id === a.id; })[0]; if (!p) return;
      var fresh = (a.variants || []).filter(function (v) { return !(p.variants || []).some(function (o) { return String(o.product) === String(v.product); }); });
      if (!fresh.length) return;
      var isNew = function (id) { return fresh.some(function (v) { return String(v.product) === String(id); }); };
      var add = function (key, vals) { p[key] = (p[key] || []).concat(vals.filter(function (x, i) { return x && (p[key] || []).indexOf(x) < 0 && vals.indexOf(x) === i; })); };
      add('images', (a.images || []).filter(function (u) { return isNew((String(u).match(/\/mockup\/([^/]+)\//) || [])[1]); }));
      if (p.photos) p.photos = p.photos.concat((a.photos || []).filter(function (x) { return isNew(x.product); }));
      if (p.details) Object.keys(a.details || {}).forEach(function (id) { if (isNew(id)) p.details[id] = a.details[id]; });
      p.variants = (p.variants || []).concat(fresh);
      [['colors', 'color'], ['backs', 'back'], ['sizes', 'size']].forEach(function (k) { add(k[0], fresh.map(function (v) { return v[k[1]]; })); });
      // In the order the real site has them: all of one color together, its back prints in the same order in each.
      var at = function (v) { return (p.colors || []).indexOf(v.color) * 100 + (p.backs || []).indexOf(v.back); };
      p.variants = p.variants.map(function (v, i) { return { v: v, i: i }; }).sort(function (x, y) { return at(x.v) - at(y.v) || x.i - y.i; }).map(function (x) { return x.v; });
    });
    return items;
  };
  // One read per page, tried again when it failed.
  var reading = null;
  BV.load = function () {
    if (!reading) reading = Promise.all([
      window.fetch('api/products', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      preview ? window.fetch('preview-adds.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) : null
    ]).then(function (got) {
      var j = got[0];
      if (j && j.error) throw new Error(j.error);
      return { items: BV.withAdds((j && j.items) || [], got[1], Date.now()).map(BV.tidy).filter(Boolean), open: !!(j && j.checkout) };
    }).catch(function (e) { reading = null; throw e; });
    return reading;
  };
  BV.again = function () { reading = null; return BV.load(); }; // the list may have changed since this page opened
  BV.href = function (p, pick) {
    var q = 'product?item=' + encodeURIComponent(p.id);
    ['color', 'back', 'size'].forEach(function (k) { if (pick && pick[k]) q += '&' + k + '=' + encodeURIComponent(pick[k]); });
    return q;
  };

  // ---- the cart. Kept in this browser. Where the browser won't keep anything (private modes, a branch preview), it rides along in
  // the page links and the tab's own name, so it is still there on the next page and after Back.
  var canKeep = (function () { try { window.localStorage.setItem(KEY + '_t', '1'); window.localStorage.removeItem(KEY + '_t'); return true; } catch (e) { return false; } })();
  var held = null, watchers = [];
  function good(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (x) {
      var p = String((x && x.p) || ''), v = Number(x && x.v), q = Math.floor(Number(x && x.q));
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(p) || !(v > 0) || !(q > 0)) return;
      var same = out.filter(function (o) { return o.p === p && o.v === v; })[0];
      if (same) same.q = Math.min(MAX, same.q + q); else if (out.length < 20) out.push({ p: p, v: v, q: Math.min(MAX, q) });
    });
    return out;
  }
  function pack(list) { return list.map(function (x) { return x.p + '.' + x.v + '.' + x.q; }).join('~'); }
  function unpack(t) { return good(String(t || '').split('~').map(function (s) { var a = s.split('.'); return { p: a[0], v: a[1], q: a[2] }; })); }
  function read() {
    if (canKeep) { try { return good(JSON.parse(window.localStorage.getItem(KEY) || '[]')); } catch (e) { return []; } }
    if (!held) {
      var name = String(window.name || ''), m = String(location.search || '').match(/[?&]cart=([^&]*)/), u = '';
      try { u = m ? decodeURIComponent(m[1]) : ''; } catch (e) { u = ''; }
      held = unpack(name.indexOf('bvcart:') === 0 ? name.slice(7) : u);
    }
    return held.map(function (x) { return { p: x.p, v: x.v, q: x.q }; });
  }
  function write(list) {
    list = good(list);
    if (canKeep) { try { window.localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { canKeep = false; held = list; } } else held = list;
    if (!canKeep) { try { window.name = 'bvcart:' + pack(list); } catch (e) { /* the links still carry it */ } guard(); }
    changed();
  }
  // Only where nothing can be kept: Back from an item's page would show the front page as it was before the item went in the cart, so
  // Back goes to the shop with the cart in the link instead.
  var guarded = false;
  function guard() {
    if (guarded || !document.querySelector || !document.querySelector('.pdp')) return; guarded = true;
    try { window.history.pushState({ bv: 1 }, ''); window.addEventListener('popstate', function () { location.replace('./?cart=' + encodeURIComponent(pack(read())) + '#shop'); }); } catch (e) { /* Back is the browser's own */ }
  }
  function changed() { watchers.forEach(function (f) { f(); }); }
  BV.cart = {
    lines: read,
    count: function () { return read().reduce(function (n, x) { return n + x.q; }, 0); },
    // How many really went in: 0 = that one is already at the most one order can hold.
    add: function (p, v, q) {
      var list = read(), had = list.filter(function (x) { return x.p === String(p) && x.v === Number(v); })[0], before = had ? had.q : 0;
      if (!had && list.length >= 20) return 0;
      write(list.concat([{ p: String(p), v: Number(v), q: q }]));
      return Math.min(MAX, before + q) - before;
    },
    set: function (p, v, q) { write(read().map(function (x) { return x.p === p && x.v === v ? { p: p, v: v, q: Math.min(MAX, Math.max(1, q)) } : x; })); },
    remove: function (p, v) { write(read().filter(function (x) { return !(x.p === p && x.v === v); })); },
    clear: function () { write([]); },
    // A paid order empties the cart once: opening its thank-you page again later leaves a new cart alone.
    paid: function (order) { if (canKeep) try { if (window.localStorage.getItem(KEY + '_paid') === order) return; window.localStorage.setItem(KEY + '_paid', order); } catch (e) { /* then it is emptied */ } if (read().length) write([]); },
    watch: function (f) { watchers.push(f); },
    // The cart against what is for sale right now: [{ p, v, q, item, variant }], variant missing = no longer available.
    priced: function (items) {
      return read().map(function (x) {
        var hit = null;
        items.forEach(function (it) { it.variants.forEach(function (v) { if (!hit && String(v.product) === x.p && Number(v.id) === x.v) hit = { item: it, variant: v }; }); });
        return { p: x.p, v: x.v, q: x.q, item: hit && hit.item, variant: hit && hit.variant };
      });
    }
  };
  BV.totalOf = function (lines) { return lines.reduce(function (n, l) { return n + (l.variant ? l.variant.price * l.q : 0); }, 0); };

  // ---- the cart panel, on every page with a cart button
  BV.closeCart = function () {};
  if (!document.querySelector || !document.body || !document.addEventListener) return;
  document.addEventListener('click', function (e) {
    var a = !canKeep && e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || /^(#|https?:|mailto:|tel:)/.test(a.getAttribute('href'))) return;
    var h = a.getAttribute('href').replace(/([?&])cart=[^&#]*&?/, '$1').replace(/[?&](?=#|$)/, ''), at = h.indexOf('#'), hash = at < 0 ? '' : h.slice(at), path = at < 0 ? h : h.slice(0, at), c = pack(read());
    a.setAttribute('href', path + (c ? (path.indexOf('?') < 0 ? '?' : '&') + 'cart=' + encodeURIComponent(c) : '') + hash);
  }, true);
  var opener = document.querySelector('.cart-btn');
  function badge() {
    if (!opener) return;
    var n = BV.cart.count(), b = opener.querySelector('.cart-n');
    b.textContent = n; b.hidden = !n; opener.setAttribute('aria-label', n ? 'Cart, ' + n + (n === 1 ? ' item' : ' items') : 'Cart, empty');
  }
  BV.cart.watch(badge); badge();
  var back = null, box = null, list = null, foot = null, before = null, shut = null;
  function build() {
    back = el('div', 'cart-back'); box = el('aside', 'cart-panel'); back.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Your cart');
    var top = el('div', 'cart-top'); top.appendChild(el('h2', null, 'Your cart'));
    shut = el('button', 'cart-x', '✕'); shut.type = 'button'; shut.setAttribute('aria-label', 'Close the cart'); shut.addEventListener('click', BV.closeCart); top.appendChild(shut);
    list = el('div', 'cart-list'); foot = el('div', 'cart-foot');
    box.appendChild(top); box.appendChild(list); box.appendChild(foot); back.appendChild(box); document.body.appendChild(back);
    back.addEventListener('click', function (e) { if (e.target === back) BV.closeCart(); });
    document.addEventListener('keydown', function (e) {
      if (back.hidden) return;
      if (e.key === 'Escape') return BV.closeCart();
      if (e.key !== 'Tab') return;
      var f = [].slice.call(box.querySelectorAll('button:not(:disabled), a[href]')), first = f[0], last = f[f.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    BV.cart.watch(function () { if (!back.hidden) draw(); });
  }
  // One line of the cart, as the panel and the checkout page show it.
  BV.cartLine = function (l, fixed) {
    var row = el('div', 'cart-line'), pic = el('div', 'cart-pic'), src = l.variant && (okImg(l.variant.image) ? l.variant.image : (l.item.colors || []).length < 2 && (l.item.backs || []).length < 2 && (l.item.images || []).filter(okImg)[0]); // never another color's photo
    if (src) { var im = el('img'); im.src = src; im.alt = ''; pic.appendChild(im); }
    var mid = el('div', 'cart-mid'), name = l.item ? BV.nameOf(l.item) : 'No longer available';
    if (l.item) { var a = el('a', 'cart-name', name); a.href = BV.href(l.item, l.variant); mid.appendChild(a); mid.appendChild(el('p', 'cart-look', BV.lookOf(l.variant))); }
    else { mid.appendChild(el('strong', 'cart-name', name)); mid.appendChild(el('p', 'cart-look', "It isn't in the total and won't be ordered.")); }
    var row2 = el('div', 'cart-row');
    if (l.variant && !fixed) {
      row2.appendChild(BV.stepper(l.q, function (n) { BV.cart.set(l.p, l.v, n); }, name + (l.variant ? ', ' + BV.lookOf(l.variant) : '')));
    } else if (l.variant) row2.appendChild(el('span', 'cart-look', 'Quantity ' + l.q));
    if (!fixed) { var rm = el('button', 'cart-rm', 'Remove'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + name + (l.variant ? ', ' + BV.lookOf(l.variant) : '')); rm.addEventListener('click', function () { BV.cart.remove(l.p, l.v); }); row2.appendChild(rm); }
    mid.appendChild(row2); row.appendChild(pic); row.appendChild(mid);
    row.appendChild(el('span', 'cart-price', l.variant ? money(l.variant.price * l.q) : ''));
    return row;
  };
  // A redraw keeps the keyboard where it was: the same button of the same line, else the first one there is.
  BV.redraw = function (area, draw, fallback) {
    var a = document.activeElement, inside = a && area.contains(a), label = inside && a.getAttribute('aria-label'); draw(); if (!inside) return;
    var all = [].slice.call(area.querySelectorAll('button:not(:disabled), a[href]')); (all.filter(function (b) { return label && b.getAttribute('aria-label') === label; })[0] || fallback || all[0] || document.body).focus();
  };
  BV.stepper = function (n, set, name) {
    var s = el('div', 'step'), less = el('button', null, '−'), num = el('span', 'step-n', n), more = el('button', null, '+');
    less.type = more.type = 'button'; less.setAttribute('aria-label', 'One less' + (name ? ', ' + name : '')); more.setAttribute('aria-label', 'One more' + (name ? ', ' + name : '')); num.setAttribute('aria-live', 'polite');
    function put(x) { n = Math.min(MAX, Math.max(1, x)); num.textContent = n; less.disabled = n <= 1; more.disabled = n >= MAX; }
    less.addEventListener('click', function () { put(n - 1); set(n); }); more.addEventListener('click', function () { put(n + 1); set(n); });
    put(n); s.appendChild(less); s.appendChild(num); s.appendChild(more); return s;
  };
  BV.soon = function () { // the one step that waits for the Stripe key, said plainly
    var s = el('div', 'soon-box'); s.appendChild(el('strong', null, 'Checkout opening soon'));
    var p = el('p', null, "Card payment isn't set up yet, so nothing can be charged or ordered today. "), a = el('a', null, 'Join the list'); a.href = './#drop'; a.addEventListener('click', function () { BV.closeCart(); }); p.appendChild(a); p.appendChild(document.createTextNode(" and you'll know the day it opens."));
    s.appendChild(p); return s;
  };
  function draw() {
    if (!read().length) {
      list.textContent = ''; foot.textContent = ''; if (!back.contains(document.activeElement)) shut.focus();
      list.appendChild(el('p', 'cart-empty', 'Your cart is empty.'));
      var a = el('a', 'btn', 'See the shop'); a.href = './#shop'; a.addEventListener('click', BV.closeCart); foot.appendChild(a); return;
    }
    if (!list.children.length || !read().length) list.appendChild(el('p', 'cart-empty', 'One second…'));
    BV.load().then(function (shop) {
      var lines = BV.cart.priced(shop.items), live = lines.filter(function (l) { return l.variant; });
      if (!lines.length) return;
      BV.redraw(list, function () { list.textContent = ''; lines.forEach(function (l) { list.appendChild(BV.cartLine(l)); }); }, shut); foot.textContent = '';
      var t = el('p', 'cart-total'); t.appendChild(el('span', null, 'Total')); t.appendChild(el('strong', null, money(BV.totalOf(lines)))); foot.appendChild(t);
      foot.appendChild(el('p', 'cart-look', 'Shipping is added at checkout, once we know where it goes.'));
      if (live.length) { var go = el('a', 'btn', 'Checkout'); go.href = 'checkout'; foot.appendChild(go); }
      if (!shop.open) foot.appendChild(BV.soon());
    }).catch(function () {
      list.textContent = ''; foot.textContent = '';
      list.appendChild(el('p', 'cart-empty', "We couldn't load the prices just now. Your cart is safe."));
      var r = el('button', 'btn', 'Try again'); r.type = 'button'; r.addEventListener('click', draw); foot.appendChild(r);
    });
  }
  BV.openCart = function () { if (!back) build(); before = document.activeElement; back.hidden = false; document.body.classList.add('cart-open'); draw(); shut.focus(); };
  BV.closeCart = function () { if (!back || back.hidden) return; back.hidden = true; document.body.classList.remove('cart-open'); if (before && before.focus) before.focus(); };
  if (opener) opener.addEventListener('click', BV.openCart);
  // Back from another page, or the cart changed in another tab: show what is really in it.
  window.addEventListener('pageshow', function (e) { if (e.persisted) { held = null; changed(); } });
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) changed(); });
})();
