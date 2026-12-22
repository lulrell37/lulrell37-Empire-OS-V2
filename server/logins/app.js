// The Logins page (server/liveLogin.js). The server key is the one the game already keeps in this browser, or a pass from a one-time link.
const $ = (i) => document.getElementById(i), H = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, '', location.pathname);
let key = sessionStorage.getItem('login-pass') || localStorage.getItem('empire-token') || '', open = false, V = { width: 420, height: 760 }, old = '';
const base = location.pathname.replace(/\/+$/, '') + '/api/';
async function call(p, body, blob) {
  const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(r.status === 401 ? 'Open this from the app, or ask A.R.A. for a login link.' : j.error || 'The server said ' + r.status), { status: r.status }); }
  return blob ? r.blob() : r.json();
}
const say = (t, ok) => { $('msg').textContent = t || ''; $('msg').className = ok ? 'ok' : ''; }, err = (e) => { $(open ? 'msg' : 'err').textContent = e.message; $('msg').className = ''; };
function show(live) { open = live; $('live').hidden = !live; $('pick').hidden = live; $('err').textContent = ''; if (live) loop(); }
async function list() { const j = await call('list'); $('tiles').replaceChildren(...j.known.map((k) => { const b = document.createElement('button'); b.textContent = k; b.onclick = () => start(k); return b; })); $('done').textContent = j.items.length ? 'Signed in by you: ' + j.items.map((x) => x.site).join(', ') : ''; }
let starting = false;
async function start(site) {
  if (starting || !site) return; starting = true; $('err').textContent = 'Opening their browser… this can take half a minute.';
  try { V = await call('start', { site, width: Math.min(innerWidth, 900), height: Math.max(520, innerHeight - 130) }); show(true); say(''); } catch (e) { err(e); } finally { starting = false; }
}
async function loop() { // one picture after another, so a slow line never piles up
  let bad = 0;
  while (open) {
    try { const b = URL.createObjectURL(await call('frame', null, true)); $('img').src = b; if (old) URL.revokeObjectURL(old); old = b; const s = await call('state'); $('where').textContent = s.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80); $('txt').type = s.secret ? 'password' : 'text'; bad = 0; }
    catch (e) { if (!open) return; if (e.status === 409) { show(false); err(new Error('Their browser closed. Pick the site again.')); return; } if (++bad > 2) err(e); }
    await new Promise((r) => setTimeout(r, bad ? 1500 : 450));
  }
}
const act = (a) => call('do', a).then(() => say('')).catch(err);
let from = null;
$('screen').onpointerdown = (e) => { from = { x: e.clientX, y: e.clientY, s: 0 }; };
$('screen').onpointerup = (e) => { if (!from) return; const dy = from.y - e.clientY, f = from; from = null; const r = $('img').getBoundingClientRect(), k = V.width / r.width; if (Math.abs(dy) > 24) return act({ t: 'scroll', dy: dy * k * 1.6 }); if (Math.abs(f.x - e.clientX) > 24) return; const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; if (x >= 0 && y >= 0 && x <= V.width && y <= V.height) act({ t: 'tap', x, y }); };
$('screen').onwheel = (e) => act({ t: 'scroll', dy: e.deltaY });
$('bar').onsubmit = (e) => { e.preventDefault(); const t = $('txt').value; if (!t) return; $('txt').value = ''; act({ t: 'text', text: t }); };
$('clear').onclick = () => act({ t: 'clear' }); $('enter').onclick = () => { const t = $('txt').value; $('txt').value = ''; (t ? act({ t: 'text', text: t }) : Promise.resolve()).then(() => act({ t: 'key', key: 'Enter' })); };
$('back').onclick = () => act({ t: 'back' }); $('reload').onclick = () => act({ t: 'reload' });
$('ok').onclick = async () => { say('Saving…', true); try { const j = await call('done', {}); show(false); await list().catch(() => {}); $('done').textContent = '✓ ' + j.site + ' is ready for your team. ' + $('done').textContent; } catch (e) { err(e); } };
$('cancel').onclick = async () => { await call('done', { cancel: true }).catch(() => {}); show(false); };
$('f').onsubmit = (e) => { e.preventDefault(); start($('site').value.trim()); };
(async () => {
  try {
    if (H.get('once')) { key = (await call('once', { code: H.get('once') })).pass; sessionStorage.setItem('login-pass', key); }
    await list(); if (H.get('site')) { $('site').value = H.get('site'); start(H.get('site')); }
  } catch (e) { if (sessionStorage.getItem('login-pass')) sessionStorage.removeItem('login-pass'); err(e); }
})();
