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
      .then(function () { msg.textContent = data.kind === 'newsletter' ? "You're subscribed. Welcome to The Empire." : "Got it — we'll be in touch soon."; form.reset(); })
      .catch(function (e) { msg.textContent = "Couldn't send that (" + e.message + '). Please try again.'; });
  }
  document.querySelectorAll('form[data-kind]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      send(f).then(function () { if (f.closest('dialog')) setTimeout(function () { dlg.close(); }, 1400); });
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
  // Home: "Tour the Empire" opens the map of buildings (also at #tour).
  // The 3D city (tour3d.js + Three.js) loads only the first time the tour opens. No WebGL or a
  // failed load = the place list under it is the tour (class "flat"), never a blank box.
  var tour = document.getElementById('tourdlg');
  var city = null, loading = false;
  function flat(why) {
    if (!tour) return;
    tour.classList.add('flat');
    var l = tour.querySelector('.tourload'); if (l) l.textContent = 'The 3D map can\'t run on this device. Pick a place below.';
    if (window.console && why) console.warn('tour 3d:', why);
  }
  function webgl() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  function startCity() {
    if (city) { city.play(); return; }
    if (loading || tour.classList.contains('flat')) return;
    if (!webgl()) { flat('no webgl'); return; }
    loading = true;
    var load;
    try { load = new Function('u', 'return import(u)'); } catch (e) { loading = false; flat('no module support'); return; }
    load(new URL('tour3d.js', document.baseURI).href).then(function (m) {
      city = m.start({ canvas: tour.querySelector('.tour3d'), labels: tour.querySelector('.tourlabels'), panel: tour.querySelector('.tourpanel'), onError: flat });
      if (!city) { flat('renderer failed'); return; }
      tour.classList.add('ready'); window.__tour = city;
      if (tour.open) city.play();
      var want = /^#tour=([a-z]+)$/.exec(location.hash); // #tour=church opens on that building
      if (want) city.focus(want[1]);
    }).catch(flat).then(function () { loading = false; });
  }
  function openTour() {
    if (!tour) return;
    if (tour.showModal) { if (!tour.open) tour.showModal(); } else tour.setAttribute('open', '');
    startCity();
  }
  if (tour) {
    tour.addEventListener('close', function () { if (city) city.pause(); });
    tour.querySelectorAll('.tourlist a[data-b]').forEach(function (a) {
      a.addEventListener('mouseenter', function () { if (city) city.hover(a.getAttribute('data-b')); });
      a.addEventListener('mouseleave', function () { if (city) city.hover(null); });
    });
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-tour]')) { e.preventDefault(); openTour(); }
  });
  if (/^#tour(=[a-z]+)?$/.test(location.hash)) openTour();
  // Pause the motivation clips that aren't on screen.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { x.target.play && x.target.play().catch(function () {}); } else { x.target.pause && x.target.pause(); } });
    }, { threshold: 0.15 });
    document.querySelectorAll('video').forEach(function (v) { io.observe(v); });
  }
})();
