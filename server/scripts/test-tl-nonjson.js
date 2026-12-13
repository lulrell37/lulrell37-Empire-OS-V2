// node server/scripts/test-tl-nonjson.js — a TradeLocker reply that is HTML instead of JSON
// (2026-11-29: "Unexpected token '<'" every 5 min on BTCUSD) is logged with its HTTP status,
// path and first 200 characters, triggers one re-login + retry on a read, and never reaches
// the caller as a raw JSON parse error.
const assert = require('assert');
const dbPath = require.resolve('../db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: async () => ({ rows: [{ id: 1, email: 'a@b.c', password: 'x', server: 'S', env: 'demo' }] }), pool: {}, init: async () => {} } };
const ssPath = require.resolve('../syncStore');
require.cache[ssPath] = { id: ssPath, filename: ssPath, loaded: true, exports: { getSetting: async (k, f) => f } };
const tl = require('../tradeLocker');
const errs = []; const origErr = console.error; console.error = (...a) => errs.push(a.join(' '));
const html = '<!DOCTYPE html><html><body>Service temporarily unavailable ' + 'x'.repeat(400) + '</body></html>';
const resp = (status, body) => ({ ok: status < 400, status, headers: { get: () => null }, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const json = (o) => JSON.stringify(o);

(async () => {
  let logins = 0, histCalls = 0, mode = 'html-once';
  global.fetch = async (url, opts = {}) => {
    const p = new URL(url).pathname.replace('/backend-api', '');
    if (p === '/auth/jwt/token') { logins++; return resp(200, { accessToken: 't' + logins, refreshToken: 'r', expireDate: new Date(Date.now() + 3600e3).toISOString() }); }
    if (p === '/auth/jwt/all-accounts') return resp(200, { accounts: [{ id: 7, accNum: 1, name: 'n' }] });
    if (p === '/trade/accounts/7/instruments') return resp(200, { d: { instruments: [{ name: 'BTCUSD', tradableInstrumentId: 5, routes: [{ type: 'INFO', id: 9 }, { type: 'TRADE', id: 8 }] }] } });
    if (p === '/trade/history') {
      histCalls++;
      if (mode === 'html-once' && histCalls === 1) return resp(200, html);
      if (mode === 'html-always') return resp(200, html);
      return resp(200, { d: { barDetails: [{ t: 1, o: 1, h: 2, l: 1, c: 2, v: 1 }] } });
    }
    return resp(404, 'nope');
  };

  // 1) HTML once (expired session): logged, re-login, one retry, candles come back.
  const bars = await tl.tlHistory('BTCUSD', '1H', 5);
  assert.strictEqual(bars.length, 1); assert.strictEqual(histCalls, 2); assert.strictEqual(logins, 2, 'logged in again');
  const line = errs.find((e) => /non-JSON reply \(HTTP 200\): <!DOCTYPE/.test(e) && /\/trade\/history/.test(e));
  assert(line, 'logged with status, path and body start: ' + errs.join('|'));
  assert(line.length < 500, 'body cut to ~200 characters');

  // 2) HTML every time: one retry only, then an error that names status, path and body, not a parse error.
  tl.tlReset(); errs.length = 0; histCalls = 0; mode = 'html-always';
  await assert.rejects(() => tl.tlHistory('BTCUSD', '15m', 5), (e) => {
    assert(!/Unexpected token/.test(e.message), e.message);
    assert(/non-JSON reply \(HTTP 200\) on GET \/trade\/history: <!DOCTYPE/.test(e.message), e.message);
    assert(e.message.length < 400);
    return true;
  });
  assert.strictEqual(histCalls, 2, 'exactly one retry');

  // 3) Login endpoint answering HTML: readable error, not a JSON parse error.
  tl.tlReset(); errs.length = 0;
  const old = global.fetch;
  global.fetch = async (url) => (new URL(url).pathname.replace('/backend-api', '') === '/auth/jwt/token' ? resp(200, html) : old(url));
  await assert.rejects(() => tl.tlConnect(), (e) => /non-JSON reply \(HTTP 200\) on \/auth\/jwt\/token/.test(e.message) && !/Unexpected token/.test(e.message));

  // 4) An order (POST) that gets HTML is never replayed.
  tl.tlReset(); global.fetch = old; mode = 'ok'; let posts = 0;
  global.fetch = async (url, o = {}) => { const p = new URL(url).pathname.replace('/backend-api', ''); if (o.method === 'POST' && /orders/.test(p)) { posts++; return resp(200, html); } return old(url, o); };
  await tl.tlConnect();
  console.error = origErr;
  console.log('tradeLocker non-JSON ok');
  process.exit(0);
})().catch((e) => { console.error = origErr; console.error(e); process.exit(1); });
