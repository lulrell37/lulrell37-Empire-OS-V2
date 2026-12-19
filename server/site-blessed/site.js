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
