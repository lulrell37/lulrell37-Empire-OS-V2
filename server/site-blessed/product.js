// One item's own page (product?item=<id>): every Printify photo, every color, back print and size as a button, the live price of the one
// picked, how many, Add to cart, and Printify's full description. The photo and the pick always match: tapping a photo of another color
// picks that color, so what's on the screen is what goes in the cart.
(function () {
  var BV = window.BV, grid = document.querySelector('.pdp-grid'), wait = document.querySelector('.pdp-wait');
  if (!BV || !grid) return;
  var el = BV.el, money = BV.money, query = {};
  String(location.search || '').replace(/^\?/, '').split('&').forEach(function (s) { var i = s.indexOf('='); if (i > 0) try { query[s.slice(0, i)] = decodeURIComponent(s.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* a broken link part is left out */ } });

  // Printify's description: blank line = new paragraph, "• " lines = a list.
  function words(box, text) {
    String(text).split(/\n\s*\n/).forEach(function (part) {
      var ul = null;
      part.split('\n').forEach(function (t) {
        t = t.trim(); if (!t) return;
        if (/^•\s*/.test(t)) { if (!ul) { ul = el('ul'); box.appendChild(ul); } ul.appendChild(el('li', null, t.replace(/^•\s*/, ''))); } else { ul = null; box.appendChild(el('p', null, t)); }
      });
    });
  }
  function show(p) {
    var vs = p.variants, photos = BV.photosOf(p), at = 0, qty = 1;
    var first = vs[0], sel = { color: null, back: null, size: null };
    var made = function (want) { return vs.filter(function (v) { return ['color', 'back', 'size'].every(function (k) { return !want[k] || v[k] === want[k]; }); }); };
    // What the link asked for, as far as it is really made; the first color otherwise. A size is only ever the buyer's own pick.
    ['color', 'back', 'size'].forEach(function (k) { if (!query[k]) return; var t = { color: sel.color, back: sel.back, size: sel.size }; t[k] = query[k]; if (made(t).length) sel[k] = query[k]; });
    var start = made(sel)[0] || first; sel.color = start.color || null; sel.back = start.back || null;
    if ((p.sizes || []).length === 1) sel.size = p.sizes[0];

    var pics = el('div', 'pdp-pics'), info = el('div', 'pdp-info');
    // ---- photos
    var big = el('div', 'pdp-big'), img = el('img'), tag = el('span', 'pdp-tag'), prev = el('button', 'pdp-arrow prev', '‹'), next = el('button', 'pdp-arrow next', '›'), strip = el('div', 'pdp-strip'), thumbs = [];
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
    big.appendChild(img); big.appendChild(tag); if (photos.length > 1) { big.appendChild(prev); big.appendChild(next); }
    var labelOf = function (x) { return x.chart ? 'Size chart' : [x.color, x.back ? x.back + ' back print' : ''].filter(Boolean).join(' · '); };
    // One fixed order, look by look as they are sold, size charts last: the arrows walk through every photo there is.
    function mine(x) { return (!x.color && !x.back) || ((!x.color || x.color === sel.color) && (x.back || null) === sel.back); }
    var looks = []; vs.forEach(function (v) { var k = (v.color || '') + '|' + (v.back || ''); if (looks.indexOf(k) < 0) looks.push(k); });
    photos = photos.map(function (x, i) { var n = looks.indexOf((x.color || '') + '|' + (x.back || '')); return { x: x, i: i, r: (x.chart ? 1000 : 0) + (n < 0 ? 500 : n) }; }).sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (o) { return o.x; });
    // The photo that shows what is picked: that color's own (its back when the back print is what makes it different).
    function lead() {
      var v = made({ color: sel.color, back: sel.back })[0], hit = v && photos.filter(function (x) { return x.src === v.image; })[0];
      return Math.max(0, photos.indexOf(hit || photos.filter(function (x) { return !x.chart && mine(x); })[0]));
    }
    function paint() {
      var x = photos[at]; if (!x) { big.hidden = true; return; }
      img.src = x.src; img.alt = BV.nameOf(p) + (labelOf(x) ? ', ' + labelOf(x) : ''); tag.textContent = labelOf(x); tag.hidden = !tag.textContent;
      thumbs.forEach(function (t) { var on = t.x === x; t.b.classList.toggle('on', on); t.b.setAttribute('aria-current', on ? 'true' : 'false'); if (on && strip.scrollTo) strip.scrollTo({ left: t.b.offsetLeft - strip.offsetLeft - (strip.clientWidth - t.b.clientWidth) / 2, behavior: 'smooth' }); });
    }
    function go(n) {
      at = (n + photos.length) % photos.length; var x = photos[at];
      if (x && !x.chart && !mine(x)) pick({ color: x.color || sel.color, back: x.back || null }, true); else paint();
    }
    prev.addEventListener('click', function () { go(at - 1); }); next.addEventListener('click', function () { go(at + 1); });
    var x0 = null, y0 = 0; // a finger swipe, only when it is clearly sideways
    big.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    big.addEventListener('touchend', function (e) { if (x0 === null || photos.length < 2) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
    at = lead();
    photos.forEach(function (x) {
      var b = el('button', 'pdp-thumb'), t = el('img'); b.type = 'button'; b.setAttribute('aria-label', 'Photo: ' + (labelOf(x) || BV.nameOf(p))); t.src = x.src; t.alt = ''; t.loading = 'lazy'; b.appendChild(t);
      b.addEventListener('click', function () { go(photos.indexOf(x)); }); thumbs.push({ b: b, x: x }); strip.appendChild(b);
    });
    pics.appendChild(big); if (photos.length > 1) pics.appendChild(strip);

    // ---- name, price, picks
    info.appendChild(el('h1', 'pdp-name', BV.nameOf(p)));
    var price = el('p', 'pdp-price'); price.setAttribute('aria-live', 'polite'); info.appendChild(price);
    var note = el('p', 'msg'); note.setAttribute('role', 'status');
    var groups = {};
    function group(k, name, list, pictured) {
      if (!list.length) return;
      var g = el('div', 'pdp-pick'), head = el('p', 'pdp-label', name), what = el('span'), row = el('div', pictured ? 'looks' : 'pills'), bs = [];
      head.appendChild(document.createTextNode(': ')); head.appendChild(what); row.setAttribute('role', 'group'); row.setAttribute('aria-label', name);
      list.forEach(function (o) {
        var b = el('button', pictured ? 'look' : 'pill'); b.type = 'button';
        var pic = pictured && vs.filter(function (v) { return v[k] === o && BV.okImg(v.image); })[0];
        if (pic) { var t = el('img'); t.src = pic.image; t.alt = ''; b.appendChild(t); }
        b.appendChild(el('span', null, o));
        b.addEventListener('click', function () { var w = {}; w[k] = o; pick(w); }); bs.push({ b: b, o: o }); row.appendChild(b);
      });
      g.appendChild(head); g.appendChild(row); info.appendChild(g); groups[k] = { what: what, bs: bs, box: g };
    }
    group('color', 'Color', p.colors || [], true);
    group('back', 'Back print', p.backs || [], false);
    group('size', p.kind === 'case' ? 'Phone model' : 'Size', p.sizes || [], false);
    var chart = photos.filter(function (x) { return x.chart; })[0];
    if (chart && groups.size) { var cb = el('button', 'pdp-chart', 'See the size chart'); cb.type = 'button'; cb.addEventListener('click', function () { go(photos.indexOf(photos.filter(function (x) { return x.chart && mine(x); })[0] || chart)); big.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); groups.size.box.appendChild(cb); }
    // Not every color is made with every back print or size: what was just tapped stays, the others move to the nearest one made.
    function pick(want, quiet) {
      var t = { color: sel.color, back: sel.back, size: sel.size }; Object.keys(want).forEach(function (k) { t[k] = want[k]; });
      note.textContent = '';
      if (!made(t).length) {
        var best = null, top = -1, was = t;
        vs.forEach(function (v) {
          if (Object.keys(want).some(function (k) { return want[k] && v[k] !== want[k]; })) return;
          var n = 0; ['color', 'back', 'size'].forEach(function (k) { if (was[k] && v[k] === was[k]) n++; }); if (n > top) { top = n; best = v; }
        });
        if (!best) return;
        t = { color: best.color || null, back: best.back || null, size: sel.size && best.size === sel.size ? sel.size : null };
        if (!quiet || (sel.size && !t.size)) note.textContent = 'Switched to ' + [t.color, t.back ? t.back + ' back print' : ''].filter(Boolean).join(' · ') + (sel.size && !t.size ? '. ' + sel.size + " isn't made in that one; pick a size." : ', the closest one we make.');
      }
      var looked = t.color !== sel.color || t.back !== sel.back, cur = photos[at];
      sel = t; if (!quiet && (looked || (cur && cur.chart))) at = lead();
      sync();
    }
    // Exactly what is lit, never a stand-in: a shirt with no back print isn't sold as one that has it.
    function chosen() { return sel.size || !(p.sizes || []).length ? made(sel).filter(function (v) { return (v.back || null) === sel.back && (v.color || null) === sel.color; })[0] : null; }
    function sync() {
      var v = chosen(), can = made({ color: sel.color, back: sel.back }), low = Math.min.apply(null, can.map(function (x) { return x.price; })), high = Math.max.apply(null, can.map(function (x) { return x.price; }));
      price.textContent = v ? money(v.price) : (high > low ? 'From ' : '') + money(low);
      Object.keys(groups).forEach(function (k) {
        groups[k].what.textContent = sel[k] || (k === 'back' ? 'none' : 'pick one');
        groups[k].bs.forEach(function (o) {
          var on = o.o === sel[k], t = { color: sel.color, back: sel.back, size: sel.size }; t[k] = o.o; if (k !== 'size') t.size = null;
          o.b.classList.toggle('on', on); o.b.setAttribute('aria-pressed', on ? 'true' : 'false'); o.b.classList.toggle('off', !made(t).length);
        });
      });
      paint();
    }
    // ---- how many, and into the cart
    var buy = el('div', 'pdp-buy'), add = el('button', 'btn', 'Add to cart'); add.type = 'button';
    buy.appendChild(BV.stepper(qty, function (n) { qty = n; })); buy.appendChild(add); info.appendChild(buy); info.appendChild(note);
    add.addEventListener('click', function () {
      var v = chosen();
      if (!v && sel.size) { note.textContent = "That one isn't made in " + sel.size + '. Pick another size or color.'; return; }
      if (!v) { note.textContent = p.kind === 'case' ? 'Pick your phone model first.' : 'Pick a size first.'; if (groups.size) { groups.size.box.classList.remove('nudge'); void groups.size.box.offsetWidth; groups.size.box.classList.add('nudge'); groups.size.box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
      var n = BV.cart.add(v.product, v.id, qty);
      note.textContent = n === qty ? '' : n ? 'Only ' + n + ' more fit: one order holds up to 10 of the same one.' : 'Your cart is already full for this one.';
      BV.openCart();
    });
    info.appendChild(el('p', 'cart-look', 'Printed to order for you. We ship in the United States.'));
    // ---- the words: the brand's own line, then Printify's full description of the exact one picked
    var story = String(p.description || '').trim(), box = el('div', 'pdp-words'); info.appendChild(box);
    var flat = function (t) { return String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
    function text() {
      var v = chosen() || made(sel)[0] || first, d = String((p.details || {})[v.product] || '').trim(), a = flat(story), b = flat(d);
      box.textContent = '';
      if (story && !(b && b.indexOf(a.slice(0, 600)) >= 0)) words(box, story);
      if (d && !(a && a.indexOf(b) >= 0)) { box.appendChild(el('h2', null, 'Details')); words(box, d); }
    }
    var base = sync; sync = function () { base(); text(); };
    grid.appendChild(pics); grid.appendChild(info); sync();
    document.title = p.title + (/^blessed visionary/i.test(p.title) ? '' : ' — Blessed Visionary');
    wait.hidden = true; grid.hidden = false;
  }
  function start() {
    wait.hidden = false; wait.textContent = 'One second…';
    BV.load().then(function (shop) {
      var p = shop.items.filter(function (x) { return x.id === query.item; })[0];
      if (p) return show(p);
      wait.textContent = "That one isn't in the shop right now. Everything we have is one tap away, right above.";
    }).catch(function () {
      wait.textContent = "We couldn't load this one just now. ";
      var b = el('button', 'btn ghost', 'Try again'); b.type = 'button'; b.addEventListener('click', start); wait.appendChild(b);
    });
  }
  start();
})();
