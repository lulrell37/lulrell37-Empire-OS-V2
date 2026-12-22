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
        .then(function () { msg.textContent = data.kind === 'newsletter' ? "You're on the list. We'll let you know when the first drop is live." : "Got it, we'll be in touch soon."; f.reset(); })
        .catch(function (err) { msg.textContent = "Couldn't send that (" + err.message + '). Please try again.'; });
    });
  });
})();

// The shop: shirts read live from Printify through api/products. Built with textContent only (no
// HTML from the server is ever put on the page) and Printify's own https image addresses only.
(function () {
  var sec = document.getElementById('shop');
  if (!sec || !window.fetch) return;
  var grid = sec.querySelector('.shop-grid');
  var note = sec.querySelector('.shop-note');
  var money = function (c) { return '$' + (Number(c) / 100).toFixed(2); };
  var okImg = function (u) { return /^https:\/\/images(-api)?\.printify\.com\//i.test(String(u || '')); };
  if (/[?&]order=thanks/.test(location.search)) {
    note.textContent = "Thank you! Your order is in. You'll get an email when it ships.";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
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
    var buy = el('button', 'btn', checkoutOpen ? 'Buy now' : 'Coming soon · Notify me');
    buy.type = 'button';
    buy.addEventListener('click', function () {
      var v = current(); if (!v) return;
      if (!checkoutOpen) {
        // Checkout isn't open yet: say so and take them to the email list, so the tap always does something.
        var what = [v.color, v.back ? v.back + ' back' : '', v.size].filter(Boolean).join(', ');
        msg.textContent = "Checkout isn't open yet. Add your email below and we'll tell you the moment "
          + (String(p.title).replace(/^Blessed Visionary\s*/i, '') || p.title) + (what ? ' (' + what + ')' : '') + ' is ready.';
        var drop = document.getElementById('drop');
        if (drop) {
          drop.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var dm = drop.querySelector('.msg'); if (dm) dm.textContent = msg.textContent;
          var mail = drop.querySelector('input[type="email"]');
          if (mail) setTimeout(function () { try { mail.focus({ preventScroll: true }); } catch (e) { mail.focus(); } }, 600);
        }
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
  // No shirts to show: the Tees tile goes to the email list instead of a hidden section.
  function noShop() {
    document.querySelectorAll('a.tees').forEach(function (a) { a.setAttribute('href', '#drop'); if (a.classList.contains('soon')) a.textContent = 'Coming soon · Notify me'; });
  }
  // Still loading: a tap on Tees goes to the list too, never to a section that isn't showing yet.
  document.querySelectorAll('a.tees').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var drop = document.getElementById('drop');
      if (sec.hidden && drop) { e.preventDefault(); drop.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  });
  fetch('api/products').then(function (r) { return r.json(); }).then(function (j) {
    var items = (j && j.items) || [];
    if (!items.length) { noShop(); return; }
    items.forEach(function (p) { grid.appendChild(card(p, !!j.checkout)); });
    sec.hidden = false;
    var link = document.querySelector('.nav-shop'); if (link) link.hidden = false;
  }).catch(noShop); // no shop yet: the page stands without it
})();
