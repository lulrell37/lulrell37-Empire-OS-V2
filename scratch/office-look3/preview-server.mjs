// Preview of the game as it runs from his server (/city/), for recordings before anything ships.
//   PREVIEW_TOKEN=<his token> node preview-server.mjs [port]
// Reads his real data from the live server (tasks, notes, persona chats, desk alerts, HUD tables, workers, jobs, weather)
// and WRITES NOTHING: sync pushes, money, saves and messages stay in this process. The /game/* endpoints that only ship
// with the city-server branch are answered here the same way that branch answers them.
import http from 'http';import fs from 'fs';import zlib from 'zlib';import path from 'path';
const LIVE = process.env.LIVE_URL || 'https://lulrell-37-empire-os-v-2--lulrell37.replit.app';
const TOKEN = process.env.PREVIEW_TOKEN; if (!TOKEN) { console.error('PREVIEW_TOKEN missing'); process.exit(1); }
const PORT = +(process.argv[2] || 9600);
// Serves the streamed build (dist/city, built by `node build.mjs`) file by file from disk. It used to read and gzip the whole
// 174 MB one-file build into memory at start (2026-12-17: part of what ran this 8 GB machine out of memory).
const CITY = new URL('./dist/city/', import.meta.url).pathname;
if (!fs.existsSync(CITY + 'index.html')) { console.error('no dist/city build: run node build.mjs first'); process.exit(1); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };
const cityFile = (res, p) => { let rel = decodeURIComponent(p.replace(/^\/city\/?/, '').replace(/^\//, '')) || 'index.html';
  const f = path.join(CITY, path.normalize(rel)); if (!f.startsWith(CITY) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, { error: 'not in the build' });
  const gz = /\.(html|js|json|gltf)$/.test(f); res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': rel === 'index.html' ? 'no-cache' : 'max-age=31536000', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
  const s = fs.createReadStream(f); (gz ? s.pipe(zlib.createGzip()) : s).pipe(res); };
const live = async (p) => { const r = await fetch(LIVE + p, { headers: { Authorization: 'Bearer ' + TOKEN } }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
const rows = async (t) => ((await live(`/sync/pull?since=0&tables=${t}`)).changes?.[t] || []).filter((r) => !r.deleted).map((r) => ({ sync_id: r.sync_id, ...(r.data || {}) }));
const todayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const obj = (v, d) => { if (v && typeof v === 'object') return v; try { return JSON.parse(v); } catch { return d; } };
let state = null; const sec = async (f) => { try { return await f(); } catch (e) { return { error: e.message }; } };

async function hud() {
  const today = todayET(); const h = (await rows('hud_state').catch(() => []))[0] || {};
  const [tasks, businesses, trading, workers, jobs, weather] = await Promise.all([
    sec(async () => { const all = await rows('tasks'); const open = all.filter((t) => !Number(t.completed)).sort((a, b) => String(a.due_date || '~').localeCompare(String(b.due_date || '~')));
      return { open: open.length, doneToday: 0, list: open.slice(0, 25).map((t) => ({ title: t.title || '', due: t.due_date || null, overdue: !!(t.due_date && String(t.due_date).slice(0, 10) < today) })) }; }),
    sec(async () => { const [tg, rev] = await Promise.all([rows('business_targets'), rows('revenue')]); const m = {}; for (const r of rev) if ((r.type || 'income') === 'income' && String(r.date || '').startsWith(today.slice(0, 7))) m[r.business] = (m[r.business] || 0) + (+r.amount || 0);
      return tg.sort((a, b) => (+a.sort_order || 0) - (+b.sort_order || 0)).map((t) => ({ name: t.business, target: +t.target || 0, revenue: Math.round((m[t.business] || 0) * 100) / 100 })); }),
    sec(async () => { const all = await rows('trades'); return { open: all.filter((t) => t.status === 'open').map((t) => ({ symbol: t.symbol, side: t.side, entry: +t.entry_ref || null, stop: +t.stop_loss || null, target: +t.take_profit || null })), closedToday: 0, plToday: 0, halted: false }; }),
    sec(async () => (await live('/workers')).items || []), sec(async () => (await live('/jobs')).items || []),
    sec(async () => { const w = await live('/weather/live'); return { text: w.text || w.summary || JSON.stringify(w).slice(0, 300) }; }),
  ]);
  const items = (obj(h.morning_routine, []) || []).map((r) => (typeof r === 'string' ? { id: r, label: r } : r)), done = obj(h.morning_routine_done, {}) || {};
  return { at: Date.now(), score: { score: +h.empire_score || 0, streak: +h.streak || 0 }, daily: { word: h.word_of_day, phonetic: h.word_phonetic, def: h.word_def, verse: h.verse_of_day, verseRef: h.verse_ref, fact: h.fact_of_day },
    news: { brief: h.news_brief || null }, routine: { items: items.map((r) => ({ label: r.label || r.id, done: !!done[r.id] })), done: items.filter((r) => done[r.id]).length, total: items.length },
    batman: { today: null, done: false }, tasks, businesses, trading, workers, jobs, calendar: { text: '' }, weather, money: state?.money || null };
}
async function feed(since) {
  const out = [];
  for (const p of ['ara', 'jarvis', 'talon', 'atlas', 'selene', 'wire']) {
    try { const a = (await live(`/chat/${p}/alerts?limit=8`)).alerts || [];
      for (const m of a) { const t = +m.ts || Date.parse(m.ts) || 0; if (t > since) out.push({ id: `${p}:${m.id || t}`, t, source: 'persona', persona: p, title: p.toUpperCase().split('').join('.') + '.', text: String(m.content || m.text || '').replace(/^\[[^\]]*\]\s*/, '').slice(0, 600) }); } } catch { /* that persona has none */ }
  }
  return { items: out.sort((a, b) => a.t - b.t).slice(-40), serverTime: Date.now() };
}
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  try {
    if (p === '/' || p === '/city') { res.writeHead(302, { Location: '/city/' }); return res.end(); }
    if (p.startsWith('/city/')) return cityFile(res, p);
    if (p === '/sync/pull' && req.method === 'GET') return send(res, 200, await live(p + u.search));
    if (p === '/sync/push') { const b = await readBody(req); return send(res, 200, { ok: true, applied: Object.values(b.changes || {}).flat().length, preview: 'not written' }); }
    if (/^\/chat\/\w+$/.test(p) && req.method === 'GET') return send(res, 200, await live(p + u.search));
    if (p === '/game/state') { if (req.method === 'PUT') { state = (await readBody(req)).state; return send(res, 200, { ok: true }); } return send(res, 200, { state, updated_at: 0 }); }
    if (p === '/game/money') { const b = await readBody(req); return send(res, 200, { ok: true, preview: b }); }
    if (p === '/game/hud') return send(res, 200, await hud());
    if (p === '/game/feed') return send(res, 200, await feed(+u.searchParams.get('since') || 0));
    if (p === '/game/tg/status') return send(res, 200, { status: 'needs_api', error: 'preview: your Telegram signs in after the push', me: null });
    if (p.startsWith('/game/talk/')) return send(res, 200, { reply: '(preview: not sent)' });
    return send(res, 404, { error: 'not in the preview' });
  } catch (e) { return send(res, 502, { error: e.message }); }
}).listen(PORT, () => console.log(`preview on http://127.0.0.1:${PORT}/city/`));
