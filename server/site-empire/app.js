// The Empire site: every "Contact me / Apply / RSVP / Reserve your seat" button opens
// one form; it and the newsletter post to /empire/api/form, which tells Tarell.
(function () {
  var dlg = document.getElementById('formdlg');
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-form]');
    if (!b || !dlg) return;
    e.preventDefault();
    var topic = b.getAttribute('data-form');
    dlg.querySelector('.ftitle').textContent = topic;
    dlg.querySelector('[name=topic]').value = topic + ' — ' + document.title;
    dlg.querySelector('.msg').textContent = '';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  });
  function send(form) {
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = v; });
    data.kind = form.getAttribute('data-kind');
    data.page = location.pathname;
    var msg = form.querySelector('.msg');
    msg.textContent = 'Sending…';
    return fetch('api/form', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'failed'); return j; }); })
      .then(function (j) {
        msg.textContent = j.preview ? 'This is a preview, so nothing was saved or sent. It works once the site is live.'
          : data.kind !== 'newsletter' ? "Got it — we'll be in touch soon."
          : j.emailed === false ? "You're on the list for the daily newsletter. The confirmation email didn't go out just now, but your spot is saved."
          : j.emailed ? "You're on the list for the daily newsletter. Check your email for the confirmation."
          : "You're on the list for the daily newsletter.";
        form.reset(); return true;
      })
      .catch(function (e) { msg.textContent = "Couldn't send that (" + e.message + '). Please try again.'; return false; });
  }
  document.querySelectorAll('form[data-kind]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button:not([type="button"])'); if (btn) { if (btn.disabled) return; btn.disabled = true; } // one tap, one sign-up
      send(f).then(function (ok) { if (btn) btn.disabled = false; if (ok && f.closest('dialog')) setTimeout(function () { dlg.close(); }, 1400); });
    });
  });
  // Charity: the Donate button goes to donationUrl in settings.js, in a new tab. With none set (or one that
  // isn't a real https address) it is a marked placeholder that can't be clicked. Hidden until this has run.
  var donate = document.getElementById('donate-btn');
  if (donate) {
    var raw = String((window.EMPIRE_SETTINGS || {}).donationUrl || '').trim(), to = '';
    try { var u = new URL(raw); if (u.protocol === 'https:' && u.hostname.indexOf('.') > 0 && !u.username) to = raw; } catch (e) { /* not an address */ }
    if (to) {
      donate.setAttribute('href', to); donate.setAttribute('target', '_blank'); donate.setAttribute('rel', 'noopener noreferrer');
    } else {
      donate.textContent = 'DONATION LINK PENDING — Mr. Burrus to provide';
      donate.classList.add('pending'); donate.setAttribute('aria-disabled', 'true');
      if (raw && window.console) console.warn('donationUrl in settings.js is not a full https:// address:', raw);
    }
    donate.removeAttribute('hidden');
  }
  // The menu (three lines, every page): Home and Map. Closes on a tap outside, on Escape and after a choice.
  var burger = document.querySelector('.burger'), menu = document.getElementById('topmenu');
  function setMenu(open) {
    document.body.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (burger && menu) {
    burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.burger') && (!e.target.closest('#topmenu') || e.target.closest('#topmenu a'))) setMenu(false); });
    menu.addEventListener('focusout', function (e) { if (e.relatedTarget && !e.relatedTarget.closest('.top')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('open')) { setMenu(false); burger.focus(); } });
  }
  // The map ("Tour the Empire" on Home; Map in the menu and "Empire Map" in the footer of every page come here
  // through ./#tour). Nobody waits for it: a picture of the city with every place already a link shows at once
  // (index.html), and the live 3D city (tour3d.js + Three.js) takes over when it is ready. If it can't run on
  // the device the picture simply stays, and works.
  var tour = document.getElementById('tourdlg');
  var city = null, loading = false, modules = null;
  var smooth = function (e) { return e && typeof e.then === 'function'; };
  function flat(why) {
    if (!tour) return;
    tour.classList.remove('ready'); tour.classList.add('flat'); city = null;
    var l = tour.querySelector('.tourlabels'); if (stillLabels && l && !l.querySelector('.st')) { l.innerHTML = stillLabels; if (tour.open) fitStill(); }
    if (window.console && why) console.warn('tour 3d:', why);
  }
  var stillLabels = tour ? tour.querySelector('.tourlabels').innerHTML : '';
  var gl = null; // asked once: every ask makes a graphics context
  function webgl() {
    if (gl === null) gl = hasGl();
    return gl;
  }
  function hasGl() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  function getModules() { // the code only; nothing is built until the map is opened
    if (modules) return modules;
    var load;
    try { load = new Function('u', 'return import(u)'); } catch (e) { return null; }
    modules = load(new URL('tour3d.js', document.baseURI).href);
    modules.catch(function () { modules = null; });
    return modules;
  }
  // The picture was taken from the live city's own starting view, so it lines up with it on any screen:
  // --k is how much of the city's height this screen shows next to the picture's.
  function fitStill() {
    var s = tour.querySelector('.tourstage'), w = s.clientWidth, h = s.clientHeight; if (!w || !h) return;
    var a = w / h, seen = Math.tan((w < 640 ? 26 : 21) * Math.PI / 180) * (a < 1 ? Math.pow(1 / a, 0.6) : 1);
    var tall = a < 1, shot = tall ? Math.tan(26 * Math.PI / 180) * Math.pow(1 / 0.54, 0.6) : Math.tan(21 * Math.PI / 180);
    s.classList.toggle('tall', tall); s.style.setProperty('--k', (shot / seen).toFixed(4));
    spreadStill();
  }
  // Labels never cover each other and never leave the map: each takes the free spot nearest its building, up first (on a
  // longer stem), then to a side or down. The ones in front choose first. boxes: [{ x (middle), y (bottom), w, h, first }]
  // on a map W by H -> [{ dx, up, stem }] in pixels. The live city uses it too.
  var spots = null;
  function spread(boxes, W, H) {
    if (!spots) {
      spots = [];
      for (var up = -300; up <= 300; up += 6) for (var dx = -360; dx <= 360; dx += 12) spots.push([dx, up, Math.abs(dx) * 1.2 + (up < 0 ? -up * 1.6 : up)]);
      spots.sort(function (a, b) { return a[2] - b[2]; });
    }
    var out = [], placed = [];
    boxes.map(function (b, i) { return i; }).sort(function (a, b) { return (boxes[b].first ? 1 : 0) - (boxes[a].first ? 1 : 0) || boxes[b].y - boxes[a].y; }).forEach(function (i) {
      var b = boxes[i], half = b.w / 2, X = Math.min(W - half - 3, Math.max(half + 3, b.x)), Y = Math.min(H - 4, Math.max(b.h + 4, b.y)), got = [X, Y];
      for (var n = 0; n < spots.length; n++) {
        var x = X + spots[n][0], y = Y - spots[n][1];
        if (x < half + 3 || x > W - half - 3 || y < b.h + 4 || y > H - 4) continue;
        if (placed.some(function (p) { return Math.abs(p.x - x) < (p.w + b.w) / 2 + 3 && y > p.y - p.h - 3 && y - b.h < p.y + 3; })) continue;
        got = [x, y]; break;
      }
      placed.push({ i: i, x: got[0], y: got[1], w: b.w, h: b.h });
      var dx = got[0] - b.x, up2 = b.y - got[1];
      out[i] = { dx: dx, up: up2, stem: up2 >= 0 && Math.abs(dx) < half - 8 ? up2 + 7 : 0 };
    });
    placed.forEach(function (p) { // a stem never runs across another name (job #527): one that would is left off
      var s = out[p.i]; if (s.stem && placed.some(function (q) { return q !== p && Math.abs(q.x - boxes[p.i].x) < q.w / 2 + 3 && q.y > p.y && q.y - q.h < p.y + s.stem; })) s.stem = 0;
    });
    return out;
  }
  spread.put = function (a, s) { // where a label ended up, for its CSS
    a.style.setProperty('--dx', s.dx.toFixed(1) + 'px'); a.style.setProperty('--lift', s.up.toFixed(1) + 'px'); a.style.setProperty('--stem', s.stem.toFixed(1) + 'px');
  };
  function spreadStill() {
    var l = [].slice.call(tour.querySelectorAll('.tlabel.st')), r0 = tour.querySelector('.tourstage').getBoundingClientRect(); if (!l.length) return;
    l.forEach(function (a) { spread.put(a, { dx: 0, up: 0, stem: 7 }); });
    var at = spread(l.map(function (a) { var r = a.getBoundingClientRect(); return { x: r.left - r0.left + r.width / 2, y: r.bottom - r0.top, w: r.width, h: r.height, first: a.classList.contains('main') }; }), r0.width, r0.height);
    l.forEach(function (a, i) { spread.put(a, at[i]); });
  }
  // Which building of the picture is at this point of the screen (tour-hit.js), or within a fingertip of it.
  var hits = {};
  function inPicture(x, y) {
    var all = window.TOUR_HIT, s = tour.querySelector('.tourstage'); if (!all) return null;
    var name = s.classList.contains('tall') ? 'tall' : 'wide', m = all[name], r = s.getBoundingClientRect();
    if (!hits[name]) hits[name] = m.rows.split('/').map(function (row) { return row.replace(/(\D)(\d+)/g, function (_, c, n) { return new Array(+n + 1).join(c); }); });
    var one = r.height / 100 * (parseFloat(s.style.getPropertyValue('--k')) || 1);
    var cx = Math.floor((x - r.left - r.width / 2) / one + m.w / 2), cy = Math.floor((y - r.top - r.height / 2) / one + m.h / 2) - m.top;
    var near = Math.max(1, Math.round(10 / one)), best = null, d = 1e9;
    for (var j = -near; j <= near; j++) for (var i = -near; i <= near; i++) {
      var c = (hits[name][cy + j] || '').charAt(cx + i), far = i * i + j * j;
      if (c && c !== '.' && far < d && far <= near * near) { best = c; d = far; }
    }
    return best ? all.ids[best.charCodeAt(0) - 97] : null;
  }
  function startCity() {
    if (city) { city.play(); return; }
    if (loading || tour.classList.contains('flat')) return;
    if (!webgl()) { flat('no webgl'); return; }
    loading = true;
    var m = getModules();
    if (!smooth(m)) { loading = false; flat('no module support'); return; }
    m.then(function (mod) {
      return mod.start({ canvas: tour.querySelector('.tour3d'), labels: tour.querySelector('.tourlabels'), spread: spread, onError: flat });
    }).then(function (c) {
      if (tour.classList.contains('flat')) return;
      if (!c) { flat('renderer failed'); return; }
      city = c; window.__tour = city;
      tour.classList.add('ready');
      if (tour.open) city.play();
    }).catch(flat).then(function () { loading = false; });
  }
  function picture() { var i = new Image(); i.src = window.innerWidth < window.innerHeight ? 'tour-tall.webp' : 'tour-wide.webp'; return i; }
  function setHash(h) { try { history.replaceState(history.state, '', h || location.href.split('#')[0]); } catch (e) { /* a preview page may not be allowed to */ } }
  function openTour() {
    if (!tour) return;
    if (tour.showModal) { if (!tour.open) tour.showModal(); } else tour.setAttribute('open', '');
    fitStill();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStill); // the lettering changes how wide a label is
    setHash('#tour'); // so Back from a page returns to the map
    // The picture is on the screen before the 3D work starts (3 s at most on a slow line).
    var begun = false, begin = function () { if (begun) return; begun = true; requestAnimationFrame(function () { setTimeout(function () { if (tour.open) startCity(); }, 0); }); };
    var img = picture(); setTimeout(begin, 3000);
    if (img.decode) img.decode().then(begin, begin); else { img.onload = img.onerror = begin; }
  }
  if (tour) {
    tour.addEventListener('close', function () { if (city) city.pause(); setHash(''); });
    window.addEventListener('resize', function () { if (tour.open) fitStill(); });
    var down = null;
    tour.querySelector('.tourstage').addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; }, true);
    tour.querySelector('.tourstage').addEventListener('pointermove', function (e) { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down.moved = true; }, true);
    // Where the finger really was decides: a phone moves a tap onto the nearest link, so a building beside another
    // place's name used to open that place.
    tour.querySelector('.tourstage').addEventListener('click', function (e) {
      if (!e.detail || !down) return; // a keyboard press on a name: the link itself
      var on = document.elementFromPoint(down.x, down.y), name = e.target.closest('a'), live = tour.classList.contains('ready') && city;
      if (name && on && on.closest('a')) return; // on a name
      if (live && !name) return; // the live city takes its own taps
      if (down.moved || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { e.preventDefault(); return; } // a drag isn't a tap
      if (live) { if (city.tap(down.x, down.y)) e.preventDefault(); return; }
      var id = inPicture(down.x, down.y), a = id && tour.querySelector('.tourlist a[data-b="' + id + '"]');
      if (a) { e.preventDefault(); location.href = a.href; }
    }, true);
    tour.querySelectorAll('.tourlist a[data-b]').forEach(function (a) {
      a.addEventListener('mouseenter', function () { if (city) city.hover(a.getAttribute('data-b')); });
      a.addEventListener('mouseleave', function () { if (city) city.hover(null); });
    });
    // On Home, fetch the picture and the 3D code once the page itself is done, so the map is there on the first tap.
    window.addEventListener('load', function () {
      var saving = navigator.connection && navigator.connection.saveData;
      if (saving || tour.open) return;
      (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(function () {
        picture();
        if (webgl()) getModules();
      });
    });
  }
  document.addEventListener('click', function (e) {
    var b = tour && e.target.closest('[data-tour]'); // on a page without the map the link goes to Home's
    if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); openTour();
  });
  if (/^#tour\b/.test(location.hash)) openTour();
  window.addEventListener('hashchange', function () { if (/^#tour\b/.test(location.hash) && tour && !tour.open) openTour(); });
  // The Motivation Wall: tap any tile and that video plays, with sound, and the others stop (a phone can only
  // run a few at once, which is why some used to do nothing). Tap it again to pause.
  var tiles = [].slice.call(document.querySelectorAll('.tile'));
  tiles.forEach(function (tile) {
    var v = tile.querySelector('video'), b = tile.querySelector('.play');
    function state(on) { tile.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    function stop() { state(false); tile.classList.remove('wait'); v.pause(); }
    tile.stopTile = stop;
    b.addEventListener('click', function () {
      if (tile.classList.contains('on')) { stop(); return; }
      tiles.forEach(function (o) { if (o !== tile) o.stopTile(); });
      if (v.error || v.networkState === 3) v.load(); // it failed earlier: fetch it again
      if (v.muted) { v.muted = false; v.loop = false; if (v.readyState > 0) v.currentTime = 0; }
      v.volume = 1; state(true); if (v.readyState < 3) tile.classList.add('wait');
      var p = v.play();
      if (p && p.catch) p.catch(function (e) {
        if (!tile.classList.contains('on') || (e && e.name === 'AbortError')) return;
        v.muted = true; // the browser won't start it with sound: start it anyway
        var q = v.play(); if (q && q.catch) q.catch(function () { if (tile.classList.contains('on')) stop(); });
      });
    });
    v.addEventListener('playing', function () { tile.classList.remove('wait'); });
    v.addEventListener('waiting', function () { if (tile.classList.contains('on')) tile.classList.add('wait'); });
    v.addEventListener('ended', function () { stop(); v.currentTime = 0; });
    v.addEventListener('error', function () { if (tile.classList.contains('on')) stop(); });
  });
  // Pause the background clips that aren't on screen (a wall tile someone started is theirs to stop).
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.target.closest('.tile') && (!x.target.muted || tiles.some(function (o) { return o.classList.contains('on'); }))) return; if (x.isIntersecting) { x.target.play && x.target.play().catch(function () {}); } else { x.target.pause && x.target.pause(); } });
    }, { threshold: 0.15 });
    document.querySelectorAll('video').forEach(function (v) { if (!v.closest('.tile') || v.autoplay) io.observe(v); });
  }
})();
