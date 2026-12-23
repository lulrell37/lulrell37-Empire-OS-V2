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
        .then(function () { msg.textContent = data.kind === 'newsletter' ? "You're on the list. You'll hear about the next drop first." : "Got it, we'll be in touch soon."; f.reset(); })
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

// The shop on the front page: a card per item, read live from Printify (shop.js, window.BV). A tap on a card opens that item's own
// page (owner, 2026-12-22: "when you click a shirt it should open up a page for just that shirt"), with the color and size picked here.
(function () {
  var sec = document.getElementById('shop'), BV = window.BV;
  if (!sec || !BV || !window.fetch) return;
  var kindsBox = sec.querySelector('.shop-kinds');
  var el = BV.el, money = BV.money, okImg = BV.okImg, kindOf = BV.kindOf, KINDS = BV.KINDS;
  function card(p) {
    var c = el('article', 'card product-card');
    var pic = el('a', 'shot'), touched = {};
    var imgs = (p.images || []).filter(okImg);
    // The photo follows the color (and back print) picked: each variant carries its own Printify mockup.
    var shown = imgs[0] || '';
    var im = el('img'); im.alt = p.title; im.loading = 'lazy';
    if (shown) { im.src = shown; pic.appendChild(im); }
    var show = function (u) {
      if (!okImg(u)) return;
      if (im.src && shirtOf(im.src) !== shirtOf(u)) im.removeAttribute('src'); // the last color goes at once, not when the new photo is in
      shown = u; im.src = u; im.hidden = false; if (!im.parentNode) pic.appendChild(im);
    };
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
    var h = el('h3'), title = el('a', null, BV.nameOf(p)); h.appendChild(title); c.appendChild(h);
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
          touched.color = touched.back = 1; pickedOne(l.back ? ['color', 'back'] : ['color']); show(l.src);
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
      var v = current(); price.textContent = v ? money(v.price) : 'Not available in that combination';
      // The picture of the color / back picked, whatever the size (a size can be missing a photo).
      var look = pick(colorSel ? colorSel.value : null, null, backSel ? backSel.value : null);
      var src = (v && okImg(v.image)) ? v.image : (look && okImg(look.image) ? look.image : '');
      if (src) show(src);
      else if ((p.colors || []).length > 1 || (p.backs || []).length > 1) { shown = ''; im.hidden = true; } // no photo of this one: never another color's
      looks.forEach(function (l) { if (l.btn) l.btn.classList.toggle('on', l.src === shown); });
      aim();
    };
    // This item's own page, opened with what was picked here (only what the visitor really picked: a size nobody chose isn't carried).
    var view = el('a', 'btn', kindOf(p).view);
    var aim = function () {
      var v = current() || {}, pick = { color: touched.color && v.color, back: touched.back && v.back, size: touched.size && v.size };
      pic.href = title.href = view.href = BV.href(p, pick);
    };
    pic.setAttribute('aria-label', 'See ' + BV.nameOf(p));
    // Anywhere else on the card (the words, the price, the space between) opens it too; the pickers and links keep their own tap.
    c.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a, button, select, option')) return;
      if (window.getSelection && String(window.getSelection())) return; // selecting text isn't a tap
      view.click();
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
    if (colorSel) colorSel.addEventListener('change', function () { touched.color = 1; pickedOne(['color']); });
    if (sizeSel) sizeSel.addEventListener('change', function () { touched.size = 1; pickedOne(['size']); });
    if (backSel) backSel.addEventListener('change', function () { touched.back = 1; pickedOne(['back']); });
    c.appendChild(view);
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
  var moved = false;
  ['wheel', 'touchmove', 'keydown'].forEach(function (k) { window.addEventListener(k, function () { moved = true; }, { passive: true }); });
  BV.load().then(function (shop) {
    var items = shop.items;
    if (!items.length) { noShop(); return; }
    var live = KINDS.map(function (x) { return { x: x, items: items.filter(function (p) { return kindOf(p) === x; }) }; }).filter(function (g) { return g.items.length; });
    var title = sec.querySelector('.shop-title');
    live.forEach(function (g, i) {
      var box = el('div', 'shop-kind'); box.id = 'shop-' + g.x.k;
      if (i === 0 && title) title.textContent = g.x.name; else box.appendChild(el('h2', null, g.x.name));
      var grid = el('div', 'grid shop-grid');
      g.items.forEach(function (p) { grid.appendChild(card(p)); });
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
    // Come here from another page through a link to a part of this one: the shop just pushed everything under it down (or was the part
    // asked for), so go there again, unless the visitor is already scrolling.
    var want = /^#[a-z][\w-]*$/.test(location.hash || '') && location.hash !== '#top' && document.getElementById(location.hash.slice(1));
    var land = function () { if (want && !moved) want.scrollIntoView({ behavior: 'instant', block: 'start' }); };
    land(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(land); // the lettering loading late moves the lines again
  }).catch(noShop); // no shop yet: the page stands without it
})();
