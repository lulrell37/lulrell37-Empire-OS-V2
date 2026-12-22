// One item's own page (product?item=<id>): every color, back print and size as a button, the live price of the one picked, how many, Add
// to cart, and Printify's full description. The photos are ONLY the color (and back print) picked: the arrows, a swipe and the small
// pictures stay inside it and never show another (owner, 2026-12-22). Printify's size chart is drawn on a white shirt, so it isn't one of
// the photos: it opens from its own button. The color leads: a back print or size never changes it.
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
    var vs = p.variants, every = BV.photosOf(p), photos = [], at = 0, charted = false, qty = 1;
    var first = vs[0], sel = {};
    // Exactly these: null = has none (a plain back), left out = any.
    var made = function (want) { return vs.filter(function (v) { return ['color', 'back', 'size'].every(function (k) { return want[k] === undefined || (v[k] || null) === want[k]; }); }); };
    // What the link asked for, as far as it is really made; the first color otherwise. A size is only ever the buyer's own pick.
    ['color', 'back', 'size'].forEach(function (k) { if (!query[k]) return; var t = { color: sel.color, back: sel.back, size: sel.size }; t[k] = query[k]; if (made(t).length) sel[k] = query[k]; });
    var start = made(sel)[0] || first; sel = { color: start.color || null, back: start.back || null, size: sel.size || null };
    if ((p.sizes || []).length === 1) sel.size = p.sizes[0];

    var pics = el('div', 'pdp-pics'), info = el('div', 'pdp-info');
    // ---- photos
    var big = el('div', 'pdp-big'), img = el('img'), tag = el('span', 'pdp-tag'), prev = el('button', 'pdp-arrow prev', '‹'), next = el('button', 'pdp-arrow next', '›'), strip = el('div', 'pdp-strip'), thumbs = [];
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
    big.appendChild(img); big.appendChild(tag); big.appendChild(prev); big.appendChild(next); pics.appendChild(big); pics.appendChild(strip);
    var lookOf = function (o) { return [o.color, o.back ? o.back + ' back print' : ''].filter(Boolean).join(' · '); };
    // The photos of the one picked and nothing else. One whose color isn't known is left out when there is more than one color.
    var oneColor = vs.every(function (v) { return v.color === first.color; });
    function mine(x) { return ((x.color || null) === sel.color || (oneColor && !x.color)) && (x.back || null) === sel.back; }
    function gather() {
      var own = every.filter(function (x) { return !x.chart && mine(x); }), v = made({ color: sel.color, back: sel.back })[0];
      if (!own.length && v && BV.okImg(v.image)) own = [{ src: v.image, color: v.color, back: v.back }];
      // First the one that shows what makes it different (its back, when that is the print picked), then the rest as Printify has them.
      var lead = v && own.filter(function (x) { return x.src === v.image; })[0];
      photos = lead ? [lead].concat(own.filter(function (x) { return x !== lead; })) : own;
      at = 0; charted = false; thumbs = []; strip.textContent = '';
      photos.forEach(function (x, i) {
        var b = el('button', 'pdp-thumb'), t = el('img'); b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + photos.length + ': ' + (lookOf(x) || BV.nameOf(p))); t.src = x.src; t.alt = ''; b.appendChild(t);
        b.addEventListener('click', function () { go(i); }); thumbs.push(b); strip.appendChild(b);
      });
      strip.hidden = prev.hidden = next.hidden = photos.length < 2;
    }
    var chart = function () { var c = every.filter(function (x) { return x.chart; }); return c.filter(mine)[0] || c[0]; };
    var chartBtn = null, shownLook = null;
    function paint() {
      var x = charted ? chart() : photos[at], look = charted ? 'chart' : lookOf(sel); big.hidden = !x;
      if (chartBtn) chartBtn.textContent = charted ? 'Back to the photos' : 'See the size chart';
      if (!x) return;
      // The last color goes at once: on a slow phone it would stay up until the new photo is in.
      if (shownLook !== null && shownLook !== look) img.removeAttribute('src');
      shownLook = look; img.src = x.src; tag.textContent = charted ? 'Size chart' : lookOf(sel); tag.hidden = !tag.textContent; img.alt = BV.nameOf(p) + (tag.textContent ? ', ' + tag.textContent : '');
      thumbs.forEach(function (b, i) { var on = !charted && i === at; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); if (on && strip.scrollTo) strip.scrollTo({ left: b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.clientWidth) / 2, behavior: 'smooth' }); });
    }
    function go(n) { if (!photos.length) return; charted = false; at = (n + photos.length) % photos.length; paint(); }
    prev.addEventListener('click', function () { go(charted ? at : at - 1); }); next.addEventListener('click', function () { go(charted ? at : at + 1); });
    var x0 = null, y0 = 0; // a finger swipe, only when it is clearly sideways
    big.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    big.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(charted ? at : at + (dx < 0 ? 1 : -1)); }, { passive: true });

    // ---- name, price, picks
    info.appendChild(el('h1', 'pdp-name', BV.nameOf(p)));
    var price = el('p', 'pdp-price'); price.setAttribute('aria-live', 'polite'); info.appendChild(price);
    var note = el('p', 'msg'); note.setAttribute('role', 'status');
    var groups = {}, NONE = { color: 'Standard', back: 'No back print' };
    // Sold with a back print and without one: "No back print" is a choice of its own.
    var withNone = function (k, list) { list = list || []; return list.length && vs.some(function (v) { return !v[k]; }) ? list.concat([null]) : list; };
    function group(k, name, list, pictured) {
      if (!list.length) return;
      var g = el('div', 'pdp-pick'), head = el('p', 'pdp-label', name), what = el('span'), row = el('div', pictured ? 'looks' : 'pills'), bs = [];
      head.appendChild(document.createTextNode(': ')); head.appendChild(what); row.setAttribute('role', 'group'); row.setAttribute('aria-label', name);
      list.forEach(function (o) {
        var b = el('button', pictured ? 'look' : 'pill'); b.type = 'button';
        var t = null; if (pictured && vs.some(function (v) { return (v[k] || null) === o && BV.okImg(v.image); })) { t = el('img'); t.alt = ''; b.appendChild(t); }
        b.appendChild(el('span', null, o || NONE[k]));
        b.addEventListener('click', function () { pick(k, o); }); bs.push({ b: b, o: o, img: t }); row.appendChild(b);
      });
      g.appendChild(head); g.appendChild(row); info.appendChild(g); groups[k] = { what: what, bs: bs, box: g };
    }
    group('color', 'Color', withNone('color', p.colors), true);
    group('back', 'Back print', withNone('back', p.backs), false);
    group('size', p.kind === 'case' ? 'Phone model' : 'Size', p.sizes || [], false);
    if (chart()) { chartBtn = el('button', 'pdp-chart', 'See the size chart'); chartBtn.type = 'button'; chartBtn.addEventListener('click', function () { charted = !charted; paint(); big.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); (groups.size ? groups.size.box : info).appendChild(chartBtn); }
    // A color not made with the back print or size picked before takes the nearest one that is, and says so. A size or a back print
    // never changes the color.
    function pick(k, o) {
      var was = sel, t = { color: sel.color, back: sel.back, size: sel.size }; t[k] = o; note.textContent = '';
      if (k === 'size') { if (!made(t).length) { note.textContent = o + " isn't made in this one. Pick another size."; return; } sel = t; charted = false; return sync(); }
      if (!made({ color: t.color, back: t.back }).length) {
        var v = made({ color: t.color })[0]; if (k !== 'color' || !v) return;
        t.back = v.back || null; note.textContent = 'Switched to ' + lookOf(t) + ', the closest one we make.';
      }
      if (t.size && !made(t).length) { t.size = null; note.textContent = [note.textContent, was.size + " isn't made in this one; pick a size."].filter(Boolean).join(' '); }
      sel = t; if (t.color !== was.color || t.back !== was.back) gather(); charted = false;
      sync();
    }
    // Exactly what is lit, never a stand-in: a shirt with no back print isn't sold as one that has it.
    function chosen() { return sel.size || !(p.sizes || []).length ? made(sel)[0] : null; }
    function sync() {
      var v = chosen(), can = made({ color: sel.color, back: sel.back }), low = Math.min.apply(null, can.map(function (x) { return x.price; })), high = Math.max.apply(null, can.map(function (x) { return x.price; }));
      price.textContent = v ? money(v.price) : (high > low ? 'From ' : '') + money(low);
      Object.keys(groups).forEach(function (k) {
        groups[k].what.textContent = sel[k] || NONE[k] || 'pick one';
        groups[k].bs.forEach(function (o) {
          var on = o.o === sel[k];
          o.b.classList.toggle('on', on); o.b.setAttribute('aria-pressed', on ? 'true' : 'false');
          if (k === 'back') o.b.hidden = !made({ color: sel.color, back: o.o }).length; // only the prints this color is made with
          if (k === 'size') o.b.classList.toggle('off', !made({ color: sel.color, back: sel.back, size: o.o }).length);
          if (o.img) { var same = made({ color: o.o }).filter(function (v) { return BV.okImg(v.image); }), pic = same.filter(function (v) { return (v.back || null) === sel.back; })[0] || same[0]; if (o.img.src !== pic.image) o.img.src = pic.image; }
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
      var v = chosen() || made({ color: sel.color, back: sel.back })[0] || first, d = String((p.details || {})[v.product] || '').trim(), a = flat(story), b = flat(d);
      box.textContent = '';
      if (story && !(b && b.indexOf(a.slice(0, 600)) >= 0)) words(box, story);
      if (d && !(a && a.indexOf(b) >= 0)) { box.appendChild(el('h2', null, 'Details')); words(box, d); }
    }
    var base = sync; sync = function () { base(); text(); };
    grid.appendChild(pics); grid.appendChild(info); gather(); sync();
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
