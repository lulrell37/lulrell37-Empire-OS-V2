// Blessed Visionary: the mobile menu and the two forms (email list + contact), which post
// to api/form on the same server; the server saves them and tells Mr. Burrus.
(function () {
  var nav = document.querySelector('.nav');
  var btn = document.querySelector('.menu');
  if (btn) btn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.querySelectorAll('.nav nav a').forEach(function (a) {
    a.addEventListener('click', function () { nav.classList.remove('open'); btn && btn.setAttribute('aria-expanded', 'false'); });
  });
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
  document.querySelectorAll('form[data-kind]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {};
      new FormData(f).forEach(function (v, k) { data[k] = v; });
      data.kind = f.getAttribute('data-kind');
      var msg = f.querySelector('.msg');
      msg.textContent = 'Sending…';
      fetch('api/form', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'failed'); }); })
        .then(function () { msg.textContent = data.kind === 'newsletter' ? "You're on the list. You'll hear about the next drop first." : "Got it, we'll be in touch soon."; f.reset(); document.querySelectorAll('.product-card .msg').forEach(function (m) { m.textContent = ''; }); })
        .catch(function (err) { msg.textContent = "Couldn't send that (" + err.message + '). Please try again.'; });
    });
  });
})();

// Photo slots: a picture dropped into this folder under a slot's name shows by itself (see the PHOTO SLOT notes in index.html
// and README.md). No picture yet = the page stays as designed, never a broken image.
(function () {
  var inside = window.BV_PHOTOS || {}; // the one-page preview carries its pictures inside
  function load(name, ok, none) {
    var im = document.createElement('img');
    im.onload = function () { ok(im); };
    im.onerror = function () { if (none) none(); };
    im.alt = '';
    im.src = inside[name] || name;
  }
  document.querySelectorAll('[data-photo]').forEach(function (box) {
    load(box.getAttribute('data-photo'), function (im) {
      if (box.classList.contains('hero')) { box.style.setProperty('--photo', 'url("' + im.src + '")'); }
      else { im.alt = 'Blessed Visionary'; box.textContent = ''; box.appendChild(im); }
      box.classList.add('has-photo');
    });
  });
  document.querySelectorAll('[data-photo-row]').forEach(function (sec) {
    var wall = sec.querySelector('.wall');
    (function next(n) {
      if (n > 9) return;
      load(sec.getAttribute('data-photo-row') + n + '.jpg', function (im) { im.alt = 'Blessed Visionary, worn'; wall.appendChild(im); sec.hidden = false; next(n + 1); });
    })(1);
  });
})();

// The shop: everything read live from Printify through api/products. Built with textContent only (no
// HTML from the server is ever put on the page) and Printify's own https image addresses only.
(function () {
  var sec = document.getElementById('shop');
  if (!sec || !window.fetch) return;
  var kindsBox = sec.querySelector('.shop-kinds');
  var note = sec.querySelector('.shop-note');
  var money = function (c) { return '$' + (Number(c) / 100).toFixed(2); };
  var okImg = function (u) { return /^https:\/\/images(-api)?\.printify\.com\//i.test(String(u || '')); };
  if (/[?&]order=thanks/.test(location.search)) {
    note.textContent = "Thank you! Your order is in. You'll get an email when it ships.";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // What is sold, in this order. A kind with nothing live in Printify isn't on the page at all: no tile, no "coming soon"
  // (owner, 2026-12-22). `ask` is the button while card payment isn't open yet.
  var KINDS = [
    { k: 'shirt', name: 'Shirts', ask: 'Order this shirt', words: 'Heavyweight cotton. Scripture and statements that start conversations.' },
    { k: 'hoodie', name: 'Hoodies', ask: 'Order this hoodie', words: "Built for early mornings, late nights and everything you're building in between." },
    { k: 'case', name: 'Phone Cases', ask: 'Order this case', words: 'Faith you can hold in your hand. A verse you see every time you pick up your phone.' },
    { k: 'accessory', name: 'Accessories & More', ask: 'Order this', words: 'Everyday pieces that keep the vision in front of you.' }
  ];
  var kindOf = function (p) { return KINDS.filter(function (x) { return x.k === p.kind; })[0] || KINDS[0]; };
  // An answer from a server that is still on older code (a branch preview reads the live one): sizes past XL come off, and
  // each color gets its photo from the mockup addresses (/mockup/<product>/<variant>/). A current answer passes through unchanged.
  var BIG = /(^|[^a-z0-9])([2-9]|1\d)[ -]?x(?![ -]?s|\s*\d)|(^|[^a-z0-9])x{2,}(?![ -]?s)[ -]?l?(arge)?($|[^a-z0-9])/i;
  function tidy(p) {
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
  }
  function card(p, checkoutOpen) {
    var c = el('article', 'card product-card');
    var pic = el('div', 'shot');
    var imgs = (p.images || []).filter(okImg);
    // The photo follows the color (and back print) picked: each variant carries its own Printify mockup.
    var shown = imgs[0] || '';
    var im = el('img'); im.alt = p.title; im.loading = 'lazy';
    if (shown) { im.src = shown; pic.appendChild(im); }
    var show = function (u) { if (!okImg(u)) return; shown = u; im.src = u; if (!im.parentNode) pic.appendChild(im); };
    // A mouse over the photo shows another side of the SAME shirt (same Printify product and color), never another color;
    // a finger tap (which also counts as "over") changes nothing (2026-12-22: tapping the black shirt showed the white one).
    var shirtOf = function (u) { return (String(u).match(/\/mockup\/[^/]+\/[^/]+\//) || [''])[0]; };
    pic.addEventListener('pointerenter', function (e) {
      if (!e || e.pointerType !== 'mouse') return;
      var k = shirtOf(shown), o = k && imgs.filter(function (u) { return u !== shown && shirtOf(u) === k; })[0];
      if (o) im.src = o;
    });
    pic.addEventListener('pointerleave', function () { if (shown && im.src !== shown) im.src = shown; });
    c.appendChild(pic);
    c.appendChild(el('h3', null, String(p.title).replace(/^Blessed Visionary\s*/i, '') || p.title));
    if (p.description) String(p.description).split(/\n\s*\n/).forEach(function (t) { c.appendChild(el('p', 'desc', t.trim())); });
    // Every colorway in plain sight, not only inside a dropdown (a one-color shirt has no dropdown at all).
    var named = function (a) { return (a || []).map(function (x) { return String(x || '').trim(); }).filter(Boolean); };
    var cols = named(p.colors), bks = named(p.backs);
    if (cols.length) c.appendChild(el('p', 'colors', (cols.length > 1 ? 'Colors: ' : 'Color: ') + cols.join(' · ')));
    if (bks.length) c.appendChild(el('p', 'colors', 'Back print: ' + bks.join(' · ')));
    // Every colorway as a small picture, so each one is seen without opening a dropdown (owner, 2026-12-20).
    var looks = [];
    (p.variants || []).forEach(function (v) {
      if (!okImg(v.image)) return;
      var k = (v.color || '') + '|' + (v.back || '');
      if (!looks.some(function (l) { return l.k === k; })) looks.push({ k: k, color: v.color || '', back: v.back || '', src: v.image });
    });
    var thumbs = null;
    if (looks.length > 1) {
      thumbs = el('div', 'looks');
      looks.forEach(function (l) {
        var b = el('button', 'look'); b.type = 'button';
        var name = [l.color, l.back ? l.back + ' back' : ''].filter(Boolean).join(' · ');
        b.setAttribute('aria-label', name); b.title = name;
        var t = el('img'); t.src = l.src; t.alt = name; t.loading = 'lazy'; b.appendChild(t);
        b.appendChild(el('span', null, name));
        b.addEventListener('click', function () {
          if (colorSel && l.color) colorSel.value = l.color;
          if (backSel && l.back) backSel.value = l.back;
          pickedOne(l.back ? ['color', 'back'] : ['color']); show(l.src);
        });
        l.btn = b; thumbs.appendChild(b);
      });
      c.appendChild(thumbs);
    }
    var price = el('p', 'price', p.priceMax > p.price ? 'From ' + money(p.price) : money(p.price));
    c.appendChild(price);
    var vs = p.variants || [];
    var pick = function (color, size, back) { return vs.filter(function (v) { return (!color || v.color === color) && (!size || v.size === size) && (!back || v.back === back); })[0]; };
    var colorSel, sizeSel, backSel;
    var row = el('div', 'choose');
    if ((p.colors || []).length > 1) { colorSel = el('select'); colorSel.setAttribute('aria-label', 'Color'); p.colors.forEach(function (x) { var o = el('option', null, x); o.value = x; colorSel.appendChild(o); }); row.appendChild(colorSel); }
    if ((p.backs || []).length > 1) { backSel = el('select'); backSel.setAttribute('aria-label', 'Back print'); p.backs.forEach(function (x) { var o = el('option', null, 'Back: ' + x); o.value = x; backSel.appendChild(o); }); row.appendChild(backSel); }
    if ((p.sizes || []).length) { sizeSel = el('select'); sizeSel.setAttribute('aria-label', 'Size'); p.sizes.forEach(function (x) { var o = el('option', null, x); o.value = x; sizeSel.appendChild(o); }); row.appendChild(sizeSel); }
    if (row.children.length) c.appendChild(row);
    var msg = el('p', 'msg');
    var current = function () { return pick(colorSel ? colorSel.value : null, sizeSel ? sizeSel.value : null, backSel ? backSel.value : null); };
    var sync = function () {
      // Never a dead button (owner, 2026-12-20: "not clickable"): with checkout closed it still answers a tap (see below).
      var v = current(); price.textContent = v ? money(v.price) : 'Not available in that combination'; buy.disabled = !v;
      // The picture of the color / back picked, whatever the size (a size can be missing a photo).
      var look = pick(colorSel ? colorSel.value : null, null, backSel ? backSel.value : null);
      var src = (v && okImg(v.image)) ? v.image : (look && okImg(look.image) ? look.image : '');
      if (src) show(src);
      looks.forEach(function (l) { if (l.btn) l.btn.classList.toggle('on', l.src === shown); });
    };
    var buy = el('button', 'btn', checkoutOpen ? 'Buy now' : kindOf(p).ask);
    buy.type = 'button';
    buy.addEventListener('click', function () {
      var v = current(); if (!v) return;
      if (!checkoutOpen) {
        // Card payment isn't open yet: the pick goes into the contact form, so sending it puts a real order request in front
        // of Mr. Burrus. A second pick is added under the first, and anything the visitor typed stays.
        var form = document.querySelector('.contact-form');
        var box = form && form.querySelector('textarea[name="message"]');
        if (!box) return;
        var name = String(p.title).replace(/^Blessed Visionary\s*/i, '') || p.title;
        var line = 'I want to order: ' + [name, v.color, v.back ? v.back + ' back print' : '', v.size ? 'size ' + v.size : ''].filter(Boolean).join(', ') + ' (' + money(v.price) + ').';
        if (String(box.value).split('\n').indexOf(line) < 0) box.value = (box.value ? String(box.value).replace(/\s+$/, '') + '\n' : '') + line;
        box.rows = Math.min(10, Math.max(4, String(box.value).split('\n').length * 2));
        var fm = form.querySelector('.msg');
        msg.textContent = 'Added to your order request below. Add your name and email there and tap Send.';
        if (fm) fm.textContent = 'Your order is written in. Add your name and email, then tap Send. No payment is taken here; we write back to finish it with you.';
        var sect = document.getElementById('contact') || form;
        sect.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var who = form.querySelector('input[name="name"]');
        if (who) setTimeout(function () { try { who.focus({ preventScroll: true }); } catch (e) { who.focus(); } }, 700);
        return;
      }
      buy.disabled = true; msg.textContent = 'Opening checkout…';
      fetch('api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: p.id, variant: v.id, from: v.product, qty: 1 }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !/^https:\/\/checkout\.stripe\.com\//.test(String(j.url || ''))) throw new Error(j.error || 'failed'); location.href = j.url; }); })
        .catch(function (e) { msg.textContent = "Couldn't open checkout (" + e.message + ').'; buy.disabled = false; });
    });
    // Not every color is made with every back print: a pick that isn't made moves the other pickers to the nearest one
    // that is (what was just picked stays), so the button is never dead (2026-12-22).
    var pickedOne = function (keep) {
      msg.textContent = '';
      if (!current()) {
        var sels = { color: colorSel, back: backSel, size: sizeSel };
        var keys = Object.keys(sels).filter(function (k) { return sels[k]; });
        var best = null, top = -1;
        vs.forEach(function (v) {
          var n = 0;
          if (keep.some(function (k) { return sels[k] && v[k] !== sels[k].value; })) return;
          keys.forEach(function (k) { if (v[k] === sels[k].value) n++; });
          if (n > top) { top = n; best = v; }
        });
        if (best) {
          keys.forEach(function (k) { if (best[k]) sels[k].value = best[k]; });
          msg.textContent = 'Switched to ' + [best.color, best.back ? best.back + ' back' : '', best.size].filter(Boolean).join(' · ') + ', the closest one we make.';
        }
      }
      sync();
    };
    if (colorSel) colorSel.addEventListener('change', function () { pickedOne(['color']); });
    if (sizeSel) sizeSel.addEventListener('change', function () { pickedOne(['size']); });
    if (backSel) backSel.addEventListener('change', function () { pickedOne(['back']); });
    c.appendChild(buy);
    if (/^https:\/\/(www\.)?etsy\.com\/listing\/\d+/i.test(String(p.etsy || ''))) { var e = el('a', 'soon', 'Also on Etsy'); e.href = p.etsy; e.target = '_blank'; e.rel = 'noopener'; c.appendChild(e); }
    c.appendChild(msg);
    sync();
    return c;
  }
  var each = function (q, f) { document.querySelectorAll(q).forEach(f); };
  // Nothing to show (shop switched off, or it can't be read): no link to a section that isn't there; the list link stays.
  function noShop() { each('a.to-shop', function (a) { a.hidden = true; }); }
  // Still loading: a tap on Shop goes to the list, never to a section that isn't showing yet.
  each('a.to-shop', function (a) {
    a.addEventListener('click', function (e) {
      var drop = document.getElementById('drop');
      if (sec.hidden && drop) { e.preventDefault(); drop.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  });
  fetch('api/products').then(function (r) { return r.json(); }).then(function (j) {
    var items = ((j && j.items) || []).map(tidy).filter(Boolean);
    if (!items.length) { noShop(); return; }
    var live = KINDS.map(function (x) { return { x: x, items: items.filter(function (p) { return kindOf(p) === x; }) }; }).filter(function (g) { return g.items.length; });
    var title = sec.querySelector('.shop-title');
    live.forEach(function (g, i) {
      var box = el('div', 'shop-kind'); box.id = 'shop-' + g.x.k;
      if (i === 0 && title) title.textContent = g.x.name; else box.appendChild(el('h2', null, g.x.name));
      var grid = el('div', 'grid shop-grid');
      g.items.forEach(function (p) { grid.appendChild(card(p, !!j.checkout)); });
      box.appendChild(grid); kindsBox.appendChild(box);
    });
    // The collections: one tile per kind that is really for sale, with its first item's own picture. One kind = no need for tiles.
    var tiles = document.querySelector('.tiles'), coll = document.getElementById('collections');
    if (live.length > 1 && tiles && coll) {
      live.forEach(function (g) {
        var c = el('article', 'card'), a = el('a', 'ph'), src = (g.items[0].images || []).filter(okImg)[0];
        a.href = g === live[0] ? '#shop' : '#shop-' + g.x.k; // the first kind's heading is the shop's own
        if (src) { var im = el('img'); im.src = src; im.alt = ''; im.loading = 'lazy'; a.appendChild(im); }
        a.appendChild(el('span', null, g.x.name));
        c.appendChild(a); c.appendChild(el('h3', null, g.x.name)); c.appendChild(el('p', null, g.x.words));
        tiles.appendChild(c);
      });
      coll.hidden = false; each('a.to-collections', function (a) { a.hidden = false; });
    }
    sec.hidden = false;
  }).catch(noShop); // no shop yet: the page stands without it
})();
