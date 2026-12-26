// A stand-in TradeLocker and database for tests: the real tradeLocker.js, tradeJournal.js and the loops run against it with a clock
// the test moves. Prices come from one-minute bid bars [{ t, o, h, l, c }]. Require it BEFORE any server module.
const path = require('path');
const realNow = Date.now.bind(Date);
process.env.TALON_CHARTS = 'off';

function install({ bars, spread = 1, slip = 0, feePerLot = 0, contract = 10, balance = 1000, env = 'demo', symbol = 'NAS100', id = 77 }) {
  const B = { now: bars[0].t, bars, spread, slip, feePerLot, balance, env, positions: [], orders: [], seq: 1000, log: [], fail: {}, hidden: new Set(), historyFrom: 0, notes: [], contract };
  // Database: sync_rows in memory; everything else answers empty.
  const rows = new Map();
  B.rows = rows;
  B.set = (k, v) => rows.set(`app_settings|${k}`, { key: k, value: typeof v === 'string' ? v : JSON.stringify(v) });
  B.get = (k) => { const r = rows.get(`app_settings|${k}`); return r ? r.value : undefined; };
  B.trades = () => [...rows].filter(([k]) => k.startsWith('trades|')).map(([k, v]) => ({ ...v, sync_id: k.slice(7) }));
  const query = async (sql, a = []) => {
    if (B.fail.db && B.fail.db(sql, a)) throw new Error('database blip');
    if (/FROM trade_creds/.test(sql)) return { rows: [{ id: 2, email: 'e', password: 'p', server: 's', env: B.env }] };
    if (/INSERT INTO sync_rows/.test(sql)) { rows.set(`${a[0]}|${a[1]}`, JSON.parse(a[2])); return { rows: [] }; }
    if (/FROM sync_rows/.test(sql) && /sync_id = \$2/.test(sql)) { const r = rows.get(`${a[0]}|${a[1]}`); return { rows: r ? [{ data: JSON.parse(JSON.stringify(r)) }] : [] }; }
    if (/FROM sync_rows/.test(sql)) return { rows: [...rows].filter(([k]) => k.startsWith(`${a[0]}|`)).map(([k, v]) => ({ sync_id: k.slice(String(a[0]).length + 1), data: JSON.parse(JSON.stringify(v)) })) };
    return { rows: [] };
  };
  const stub = (file, exports) => { const f = require.resolve(path.join(__dirname, '..', file)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
  stub('db.js', { query, pool: { query } });
  stub('loud.js', { tellAra: async (k, t) => { B.notes.push(`LOUD ${k}: ${t}`); return 'telegram'; } });
  // His phone: every message A.R.A. would send lands in B.notes.
  const bot = { isConfigured: () => true, sendMessage: async (_id, t) => { B.notes.push(t); return { ids: [1] }; }, sendVoice: async () => {}, sendFile: async () => {} };
  stub('telegram.js', { OWNER_ID: 1, botFor: () => bot });
  stub('personaVoice.js', { voiceNote: async () => ({ ogg: null }), relayFrom: () => null });
  stub('memory.js', { memRemember: () => {} });

  Date.now = () => B.now;
  global.setTimeout = (fn, ms, ...x) => { const h = setImmediate(fn, ...x); return h; }; // waits take no time here
  global.clearTimeout = (h) => clearImmediate(h);

  const find = (t) => { let lo = 0, hi = bars.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].t <= t) lo = m + 1; else hi = m; } return lo - 1; };
  const bid = () => { const b = bars[Math.max(0, find(B.now))]; return B.now - b.t < 60e3 ? b.o : b.c; };
  B.bid = bid;
  const close = (p, px) => {
    const dir = p.side === 'buy' ? 1 : -1;
    B.balance += (px - p.px) * dir * p.qty * B.contract - (feePerLot * p.qty) / 2;
    B.positions = B.positions.filter((x) => x !== p);
    B.orders.push({ id: `o${B.seq++}`, side: p.side === 'buy' ? 'sell' : 'buy', type: 'market', status: 'Filled', qty: p.qty, filledQty: p.qty, avgPrice: px, position: p.id, at: B.now });
    B.log.push({ close: p.id, px, at: B.now });
  };
  B.close = close;
  // Move the clock: every minute that finished in between can take a stop.
  B.to = (t) => {
    let i = find(B.now);
    for (; i < bars.length && bars[i].t + 60e3 <= t; i++) {
      if (bars[i].t + 60e3 <= B.now) continue;
      const b = bars[i];
      for (const p of [...B.positions]) {
        if (p.sl == null || p.at >= b.t + 60e3) continue;
        B.now = Math.max(B.now, b.t + 30e3);
        if (p.side === 'buy' ? b.l <= p.sl : b.h + spread >= p.sl) close(p, p.side === 'buy' ? Math.min(p.sl, p.at > b.t ? p.sl : b.o) - slip : Math.max(p.sl, p.at > b.t ? p.sl : b.o + spread) + slip);
      }
    }
    B.now = t;
  };
  const agg = (ms, from, to) => { const out = []; let cur = null; for (let i = Math.max(0, find(from) + (bars[Math.max(0, find(from))].t < from ? 1 : 0)); i < bars.length && bars[i].t < to; i++) { const b = bars[i], k = Math.floor(b.t / ms) * ms, done = b.t + 60e3 <= to, h = done ? b.h : b.o, l = done ? b.l : b.o, c = done ? b.c : b.o; if (!cur || cur.t !== k) out.push(cur = { t: k, o: b.o, h, l, c, v: 1 }); else { cur.h = Math.max(cur.h, h); cur.l = Math.min(cur.l, l); cur.c = c; } } return out; };
  const ok = (d) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ s: 'ok', d }), json: async () => ({ s: 'ok', d }) });
  const raw = (o) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(o) });
  const bad = (m) => ({ ok: false, status: 400, headers: { get: () => null }, text: async () => JSON.stringify({ s: 'error', errmsg: m }) });
  const RES = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1H': 3600e3, '4H': 14400e3, '1D': 86400e3 };
  global.fetch = async (url, opt = {}) => {
    const u = new URL(url), p = u.pathname.replace('/backend-api', ''), m = opt.method || 'GET', q = Object.fromEntries(u.searchParams), body = opt.body ? JSON.parse(opt.body) : {};
    if (B.fail.http) { const r = B.fail.http(m, p, body); if (r) throw new Error(r); }
    B.host = u.host;
    if (p === '/auth/jwt/token' || p === '/auth/jwt/refresh') return raw({ accessToken: 't', refreshToken: 'r', expireDate: new Date(B.now + 3600e3).toISOString() });
    if (p === '/auth/jwt/all-accounts') return raw({ accounts: [{ id: 2, accNum: 1, name: 'demo', currency: 'USD' }] });
    if (/\/instruments$/.test(p)) return ok({ instruments: [{ tradableInstrumentId: id, name: symbol, routes: [{ id: 1, type: 'TRADE' }, { id: 2, type: 'INFO' }] }, { tradableInstrumentId: 5, name: 'XAUUSD', routes: [{ id: 1, type: 'TRADE' }, { id: 2, type: 'INFO' }] }] });
    if (/\/trade\/instruments\//.test(p) && B.fail.details) return bad('no details');
    if (/\/trade\/instruments\//.test(p)) return ok({ contractSize: B.contract });
    if (p === '/trade/config') return ok({});
    if (p === '/trade/quotes') { const b = bid(); return ok({ bp: b, ap: +(b + spread).toFixed(2) }); }
    if (p === '/trade/history' && B.maxBars && (Number(q.to) - Number(q.from)) / RES[q.resolution] > B.maxBars) return bad('too many bars');
    if (p === '/trade/history') return ok({ barDetails: agg(RES[q.resolution], Math.max(Number(q.from), B.historyFrom), Math.min(Number(q.to), B.now)) });
    if (/\/state$/.test(p)) return ok({ accountDetailsData: [B.balance] });
    if (/\/positions$/.test(p)) return ok({ positions: B.positions.filter((x) => !B.hidden.has(x.id)).map((x) => [x.id, x.inst || id, 1, x.side, x.qty, x.px, x.sl == null ? null : `s${x.id}`, null, x.at, (bid() - x.px) * (x.side === 'buy' ? 1 : -1) * x.qty * B.contract]) });
    if (/\/ordersHistory$/.test(p)) return ok({ ordersHistory: B.orders.filter((o) => !B.hidden.has(o.id)).map((o) => [o.id, o.inst || id, 1, o.type, o.side, o.status, o.qty, o.filledQty, o.avgPrice, 0, 0, 'IOC', 0, o.position, o.sl ?? null, null, null, null, null, o.at, o.at]) });
    if (/\/trade\/orders\//.test(p) && m === 'DELETE') return ok({});
    if (/\/orders$/.test(p) && m === 'GET') return ok({ orders: [] });
    if (/\/orders$/.test(p) && m === 'POST') {
      if (B.fail.reject) return bad(B.fail.reject);
      const o = { id: `o${B.seq++}`, side: body.side, type: 'market', qty: body.qty, position: `p${B.seq++}`, at: B.now, status: 'Filled', filledQty: body.qty, sl: body.stopLoss };
      const px = body.side === 'buy' ? bid() + spread + slip : bid() - slip;
      o.avgPrice = px; B.orders.push(o); B.balance -= (feePerLot * body.qty) / 2;
      B.positions.push({ id: o.position, side: body.side, qty: body.qty, px, sl: body.stopLoss, tp: body.takeProfit, at: B.now });
      B.log.push({ open: o.position, order: o.id, side: body.side, qty: body.qty, px, sl: body.stopLoss, at: B.now });
      if (B.fail.lostAnswer) { B.fail.lostAnswer = false; throw new Error('fetch failed'); }
      return ok({ orderId: o.id });
    }
    if (/\/trade\/positions\//.test(p) && m === 'DELETE') { const x = B.positions.find((y) => p.endsWith(`/${y.id}`)); if (B.fail.close) return bad(B.fail.close); if (!x) return bad('position not found'); close(x, x.side === 'buy' ? bid() - slip : bid() + spread + slip); return ok({}); }
    if (/\/trade\/positions\//.test(p) && m === 'PATCH') { const x = B.positions.find((y) => p.endsWith(`/${y.id}`)); if (x && body.stopLoss != null) x.sl = body.stopLoss; return ok({}); }
    throw new Error(`fake broker: ${m} ${p}`);
  };
  return B;
}
module.exports = { install, realNow };
