// TradeLocker REST client — server-side port of src/services/tradeLocker.js.
// The client version is a pure fetch-based REST client with no RN-specific
// code; the only change here is where credentials come from (the trade_creds
// table via routes/trade.js, instead of expo-secure-store). Session state
// (token, instrument cache, rate-limit backoff) lives in module scope exactly
// as it does on-device — except here the process is long-lived, so the
// session actually survives between cycles instead of resetting on every
// cold app open.
const { query } = require('./db');
const droppedLogged = new Set(); // bad-candle log lines already written today (cleanBars)

const BASE = { demo: 'https://demo.tradelocker.com/backend-api', live: 'https://live.tradelocker.com/backend-api' };

// Column orders from GET /trade/config (accountDetailsConfig / positionsConfig).
const ACCOUNT_COLS = ['balance', 'projectedBalance', 'availableFunds', 'blockedBalance', 'cashBalance', 'unsettledCash', 'withdrawalAvailable', 'stocksValue', 'optionValue', 'initialMarginReq', 'maintMarginReq', 'marginWarningLevel', 'blockedForStocks', 'stockOrdersReq', 'stopOutLevel', 'warningMarginReq', 'marginBeforeWarning', 'todayGross', 'todayNet', 'todayFees', 'todayVolume', 'todayTradesCount', 'openGrossPnL', 'openNetPnL', 'positionsCount', 'ordersCount'];
const POSITION_COLS = ['id', 'tradableInstrumentId', 'routeId', 'side', 'qty', 'avgPrice', 'stopLossId', 'takeProfitId', 'openDate', 'unrealizedPl', 'strategyId'];

const RES_MS = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '30m': 1800e3, '1H': 3600e3, '4H': 14400e3, '1D': 86400e3, '1W': 604800e3 };

const MAX_QTY = 0.02; // hard lot cap — enforced on every order
const ENTRY_COPIES = 1; // every trade T.A.L.O.N. takes goes in once (owner, 2026-11-22: was 2 on Bitcoin)
const COPIES_BY_SYMBOL = {}; // per-market override, if one is ever wanted again
const entryCopies = (sym) => COPIES_BY_SYMBOL[String(sym).toUpperCase()] ?? ENTRY_COPIES;

// The main stop rule's minimum, applied to every order except quick scalps and
// add-ons (his setups, W.I.R.E.'s news trades, anything else): the stop sits at least gold $10 /
// Bitcoin 0.8% (anything else 0.4%) and 1.2x the 1H ATR14 from entry.
const STOP_FLOOR = { XAUUSD: () => 10, BTCUSD: (px) => px * 0.008, NAS100: (px) => px * 0.004, EURUSD: (px) => px * 0.0015, GBPUSD: (px) => px * 0.0015, USDJPY: (px) => px * 0.0015 };
// Every market is sized to its stop (owner, 2026-11-18 for gold; Bitcoin and Nasdaq,
// 2026-11-26: "the same thing we did for gold to lose less, apply that to Bitcoin and
// Nasdaq"): no position may lose more than its market's MAX_LOSS dollars at its stop.
// Loss = stop distance × lots × $ per 1.0 move per lot (gold 100 oz a lot; Bitcoin and
// Nasdaq from the instrument's contract size). Gold and Bitcoin take the most that fits
// in 0.01 steps under MAX_QTY (gold: a stop up to $20 goes in at 0.02, $20-$40 at 0.01,
// wider is skipped); Nasdaq and forex keep the order's own size (0.02) and are only cut down
// when the stop would lose more than the limit (2026-12-04: $40 is a ceiling, not a target; only the retired
// Nasdaq desk's explicit maxQty sizes up). Every order: setups, swings, re-entries, news trades,
// quick scalps, add-ons, his own.
const GOLD_MAX_LOSS = Number(process.env.GOLD_MAX_LOSS) || 40;
const FX_MAX_LOSS = Number(process.env.FX_MAX_LOSS) || 40;
const MAX_LOSS = { XAUUSD: GOLD_MAX_LOSS, BTCUSD: Number(process.env.BTC_MAX_LOSS) || 40, NAS100: Number(process.env.NAS_MAX_LOSS) || 40, EURUSD: FX_MAX_LOSS, GBPUSD: FX_MAX_LOSS, USDJPY: FX_MAX_LOSS };
// Forex (owner, 2026-11-27: "open up beyond gold, Bitcoin and Nasdaq, use the ones she
// found"): EUR/USD, GBP/USD, USD/JPY. A lot is FX_CONTRACT_SIZE units (100,000 unless
// the instrument says otherwise). Sized like gold since 2026-12-04: the order's own 0.02, cut down only when the stop would lose more than $40. USD/JPY moves in yen, so its
// dollars per 1.0 move per lot are the contract ÷ the price.
const FX = new Set(['EURUSD', 'GBPUSD', 'USDJPY']);
const isFx = (symbol) => FX.has(String(symbol || '').toUpperCase());
const usdBase = (symbol) => /^USD/.test(String(symbol || '').toUpperCase());
const FX_MAX_QTY = Number(process.env.FX_MAX_QTY || 1);
const GOLD_OZ_PER_LOT = 100;
const isIndex = (symbol) => /^(NAS|US100|USTEC|NDX|NQ)/i.test(String(symbol || ''));
const INDEX_MAX_QTY = Number(process.env.INDEX_MAX_QTY || 10);
const isGold = (symbol) => String(symbol || '').toUpperCase() === 'XAUUSD';
const isBtc = (symbol) => /^BTC/i.test(String(symbol || ''));
// The account may call the Nasdaq 100 NAS100, US100, USTEC…: T.A.L.O.N. always says NAS100.
const canonical = (name) => (isIndex(name) && /100|USTEC/i.test(String(name)) ? 'NAS100' : String(name || '').toUpperCase());
const MARKET_NAME = { XAUUSD: 'gold', BTCUSD: 'Bitcoin', NAS100: 'Nasdaq', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY' };
const maxLossFor = (symbol) => MAX_LOSS[canonical(symbol)] ?? GOLD_MAX_LOSS;
const sizedMarket = (symbol) => isGold(symbol) || isBtc(symbol) || isIndex(symbol) || isFx(symbol);
// $ per 1.0 price move per 1.0 lot. Gold is fixed; Bitcoin / Nasdaq come from the
// instrument (BTC_CONTRACT_SIZE / NAS_CONTRACT_SIZE override). Bitcoin falls back to
// 1 (one coin a lot), Nasdaq has no fallback: unknown → no trade, and it says so.
// Read from the account, kept per account and asked again every 6 hours: the Nasdaq was worth $100 a point per lot on the feed in
// November 2026 and $10 in December, so a size remembered from another account or another week is never used.
const contractCache = {}; // "env:account:SYM" -> { n, at }
const contractKey = (sym) => `${session.env}:${session.accountId || ''}:${sym}`;
const contractFresh = (sym) => { const c = contractCache[contractKey(sym)]; return !!c && Math.abs(Date.now() - c.at) < 6 * 3600e3; };
const CONTRACT_SANE = { BTCUSD: [0.001, 10], NAS100: [0.01, 100], EURUSD: [1000, 1000000], GBPUSD: [1000, 1000000], USDJPY: [1000, 1000000] };
const contractEnv = (sym) => Number(process.env[sym === 'BTCUSD' ? 'BTC_CONTRACT_SIZE' : isFx(sym) ? 'FX_CONTRACT_SIZE' : 'NAS_CONTRACT_SIZE']);
function contractKnown(symbol) {
  const sym = canonical(symbol);
  if (sym === 'XAUUSD') return GOLD_OZ_PER_LOT;
  const env = contractEnv(sym);
  if (env > 0) return env;
  return (contractCache[contractKey(sym)] || {}).n || (sym === 'BTCUSD' ? 1 : isFx(sym) ? 100000 : 0);
}
async function tlContractSize(symbol) {
  const sym = canonical(symbol);
  if (sym === 'XAUUSD' || contractFresh(sym) || contractEnv(sym) > 0) return contractKnown(sym);
  const d = await tlInstrumentDetails(symbol).catch(() => null);
  const n = Number(d && (d.contractSize ?? d.lotSize ?? d.contractMultiplier));
  const [lo, hi] = CONTRACT_SANE[sym] || [0, Infinity];
  if (n >= lo && n <= hi) contractCache[contractKey(sym)] = { n, at: Date.now() };
  else if (d) console.error(`tradelocker failed: ${sym} contract size ${isFinite(n) ? n : 'missing'} looks wrong, ${sym === 'BTCUSD' ? 'using 1' : 'so Nasdaq can\'t be sized'}`);
  if (sym === 'NAS100' && !contractFresh(sym)) return 0; // no fallback for the Nasdaq: an old size is not a size
  return contractKnown(sym);
}
// Lots that lose at most the market's limit at this stop, capped at `cap`.
// null = the contract size isn't known (no check possible yet).
// `price` (forex): USD/JPY's contract is in yen per 1.0 move, so it's turned into dollars here.
function riskLots(symbol, stopDist, cap = MAX_QTY, contract = contractKnown(symbol), price = null) {
  if (isFx(symbol) && usdBase(symbol) && Number(price) > 0 && contract > 0) contract = contract / Number(price);
  const d = Math.abs(Number(stopDist));
  if (!(d > 0)) return 0;
  if (!(contract > 0)) return null;
  const fit = Math.floor((maxLossFor(symbol) / (d * contract)) * 100 + 1e-9) / 100;
  return Math.min(cap, +fit.toFixed(2));
}
// The most lots an order may be sized to: its own size, except an index with an explicit maxQty.
const sizingCap = (symbol, q, maxQty) => (isIndex(symbol) && maxQty != null ? Math.min(Number(maxQty) || INDEX_MAX_QTY, INDEX_MAX_QTY) : q);
function goldLots(stopDist, cap = MAX_QTY) { return riskLots('XAUUSD', stopDist, cap, GOLD_OZ_PER_LOT); }
const tooWideText = (symbol, stopDist) => `the ${MARKET_NAME[canonical(symbol)] || canonical(symbol)} stop is ${Math.abs(Number(stopDist)).toFixed(2)} from entry: even 0.01 lot would lose more than the $${maxLossFor(symbol)} ${MARKET_NAME[canonical(symbol)] || ''} limit, so it was skipped`.replace(/  +/g, ' ');
const goldTooWide = (stopDist) => tooWideText('XAUUSD', stopDist);
const minStopDist = (symbol, px, atr1h = 0) => Math.max((STOP_FLOOR[String(symbol).toUpperCase()] || ((p) => p * 0.004))(Number(px)), 1.2 * (Number(atr1h) || 0));
async function tlAtr1H(symbol) { return summarizeBars(await tlHistory(String(symbol).toUpperCase(), '1H', 60))?.atr14 || 0; }

const session = { token: null, refresh: null, exp: 0, env: 'demo', accountId: null, accNum: null, instruments: {}, instrumentList: null, rateLimitedUntil: 0 };

function base() { return BASE[session.env] || BASE.demo; }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Row 1 is the login the app last pushed; rows 2 (demo) and 3 (live) keep one
// of each so T.A.L.O.N. can be switched between them from Telegram
// ([TRADE_ACCOUNT], server/talonCommands.js) — the `talon_account` setting
// says which. No choice made, or that slot empty -> row 1, as before.
async function loadTradeCreds() {
  const want = String(await require('./syncStore').getSetting('talon_account', '').catch(() => '')).toLowerCase();
  const slot = want === 'live' ? 3 : want === 'demo' ? 2 : 1;
  const { rows } = await query('SELECT id, email, password, server, env FROM trade_creds WHERE id = ANY($1) ORDER BY id = $2 DESC, id', [[1, slot], slot]);
  return rows[0] || null;
}

// Which account the saved choice points at right now ('live', 'demo', or null).
async function tlActiveEnv() {
  const c = await loadTradeCreds();
  return c ? (c.env === 'live' ? 'live' : 'demo') : null;
}

// Which account he's really on, in words, from the saved login and settings rather
// than the session (which reads 'demo' until the first login after a restart).
async function tlAccountLine() {
  const { getSetting } = require('./syncStore');
  const [env, armed, want] = await Promise.all([tlActiveEnv(), getSetting('talon_live', '0'), getSetting('talon_account', '')]);
  if (!env) return 'NONE: no TradeLocker login on the server, so he can\'t trade';
  if (env === 'demo') return 'DEMO (practice money)';
  if (String(armed) === '1') return 'LIVE (real money), live trading ON';
  return `LIVE login with live trading OFF, so he places no orders. He is NOT on demo${String(want).toLowerCase() === 'demo' ? ': demo was asked for but he couldn\'t log in to it (tell him to switch to demo again and report the error)' : ''}`;
}

// The session outlives a setting change that came through the app's sync, so
// check the choice against the session before relying on it.
async function tlFollowAccount() {
  const env = await tlActiveEnv();
  if (!env || !session.accountId || env === session.env) return;
  await require('./tradeJournal').parkOpenTrades(session.env);
  tlReset();
}

// A single hung socket serializes behind everything else on the one request
// chain (see `api`) — cap every request so a dropped connection can't wedge
// the whole cycle.
const FETCH_TIMEOUT_MS = 20000;
async function fetchWithTimeout(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error(`TradeLocker request timed out after ${FETCH_TIMEOUT_MS / 1000}s`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Short-TTL cache for market reads (quotes, candles) — a full analysis scan
// asks for the same context quotes repeatedly.
const mdCache = {};
async function cachedRead(key, ttlMs, fn) {
  const hit = mdCache[key];
  if (hit && Date.now() - hit.t < ttlMs) return hit.v;
  const v = await fn();
  mdCache[key] = { t: Date.now(), v };
  return v;
}

// A reply that should be JSON but isn't (an HTML maintenance / Cloudflare / login page
// served with a 200) used to surface as "Unexpected token '<'" from res.json(), with
// nothing saying which call or what came back. Now: parse it or throw an error that
// names the HTTP status, the path and the first 200 characters, and log it the same way.
const notJsonError = (status, path, text) => {
  const msg = `TradeLocker returned a non-JSON reply (HTTP ${status}) on ${path}: ${String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200)}`;
  console.error(`tradelocker failed: ${msg}`);
  return Object.assign(new Error(msg), { notJson: true, status });
};
async function readJson(res, path) {
  const text = await res.text();
  try { return text ? JSON.parse(text) : {}; } catch { throw notJsonError(res.status, path, text); }
}

async function authenticate() {
  const creds = await loadTradeCreds();
  if (!creds?.email || !creds?.password || !creds?.server) throw new Error('TradeLocker not connected on the server. Reconnect in the app — Settings › TRADELOCKER.');
  session.env = creds.env === 'live' ? 'live' : 'demo';
  const res = await fetchWithTimeout(base() + '/auth/jwt/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: creds.email, password: creds.password, server: creds.server }) });
  if (!res.ok) throw new Error('TradeLocker login failed: ' + (await res.text()).slice(0, 120));
  const d = await readJson(res, '/auth/jwt/token');
  session.token = d.accessToken; session.refresh = d.refreshToken;
  session.exp = d.expireDate ? Date.parse(d.expireDate) : Date.now() + 55 * 60e3;
}

async function refreshToken() {
  if (!session.refresh) return authenticate();
  const res = await fetchWithTimeout(base() + '/auth/jwt/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: session.refresh }) });
  if (!res.ok) return authenticate();
  const d = await readJson(res, '/auth/jwt/refresh').catch(() => null);
  if (!d) return authenticate(); // an HTML reply to a refresh: log in fresh
  session.token = d.accessToken; session.refresh = d.refreshToken || session.refresh;
  session.exp = d.expireDate ? Date.parse(d.expireDate) : Date.now() + 55 * 60e3;
}

async function token() {
  if (!session.token) await authenticate();
  else if (Date.now() > session.exp - 60e3) await refreshToken();
  return session.token;
}

function qs(query) {
  if (!query) return '';
  const parts = Object.entries(query).filter(([, v]) => v != null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v));
  return parts.length ? '?' + parts.join('&') : '';
}

// Cloudflare error 1015 = rate limited — HTTP 429, or a 403/503 challenge page.
function looksRateLimited(status, text) {
  return status === 429
    || ((status === 403 || status === 503) && /\b1015\b|rate.?limit|too many request|just a moment|attention required/i.test(text || ''));
}

let apiChain = Promise.resolve();
let lastCallAt = 0;
const CHART_GAP_MS = 350; // candles go slower than everything else
const MIN_GAP_MS = 170; // ~6 req/s ceiling — keeps bursts under Cloudflare's limit

// Chart reads (candles) are most of the traffic. Once the broker says slow down, they stop for a minute instead of hammering on
// (2026-12-21: gold and Bitcoin quick scans failed 29 times each that way), so the room left goes to quotes, stops and orders,
// which are never held here.
const CHART = '/trade/history';
const CHART_REST_MS = 60e3;
let chartRestUntil = 0;
async function rawApi(path, { method = 'GET', body, query } = {}, relogged = false) {
  const t = await token();
  const headers = { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' };
  if (session.accNum != null) headers.accNum = String(session.accNum);
  for (let attempt = 0; ; attempt++) {
    const res = await fetchWithTimeout(base() + path + qs(query), { method, headers, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    if (looksRateLimited(res.status, text)) {
      session.rateLimitedUntil = Date.now() + 10000;
      if (path === CHART && attempt >= 1) { chartRestUntil = Date.now() + CHART_REST_MS; throw new Error(`TradeLocker rate-limited (Cloudflare 1015) on ${method} ${path}; charts wait a minute`); }
      if (attempt >= 3) throw Object.assign(new Error(`TradeLocker rate-limited (Cloudflare 1015) on ${method} ${path}`), { refused: true });
      const ra = Number(res.headers?.get?.('retry-after')) * 1000;
      await sleep(ra > 0 ? Math.min(ra, 15000) : 800 * Math.pow(2, attempt));
      continue;
    }
    let json, parsed = true; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; parsed = false; }
    // Not JSON, or the session was refused: the session is the likeliest cause (an expired
    // token gets the login page back). Log in fresh and try once more, then say what came back.
    // Only reads (GET) or a 401 (refused before it ran) are replayed; an order that may have gone through never is.
    if (!parsed || res.status === 401) {
      if (!relogged && (res.status === 401 || method === 'GET')) {
        console.error(`tradelocker failed: ${method} ${path} gave ${parsed ? 'HTTP 401' : `a non-JSON reply (HTTP ${res.status}): ${text.replace(/\s+/g, ' ').trim().slice(0, 200)}`}; logging in again and retrying once`);
        tlReset();
        await tlConnect();
        return rawApi(path, { method, body, query }, true);
      }
      if (!parsed) throw notJsonError(res.status, `${method} ${path}`, text);
    }
    if (!res.ok || json.s === 'error') throw Object.assign(new Error(`TradeLocker ${method} ${path}: ${(json.errmsg || text || res.status).toString().slice(0, 140)}`), { status: res.status, refused: res.status < 500 }); // refused = a clear no, not a lost answer
    return json;
  }
}

// Every call goes through one chain with a minimum gap between requests.
function api(path, opts) {
  const run = apiChain.then(async () => {
    if (path === CHART && Date.now() < chartRestUntil) throw new Error(`TradeLocker rate-limited: charts wait ${Math.ceil((chartRestUntil - Date.now()) / 1000)} s more`);
    const wait = (path === CHART ? CHART_GAP_MS : MIN_GAP_MS) - (Date.now() - lastCallAt);
    if (wait > 0) await sleep(wait);
    lastCallAt = Date.now();
    return rawApi(path, opts);
  });
  apiChain = run.then(() => {}, () => {}); // never let a rejection break the chain
  return run;
}

// --- Public surface ---

async function tlConnect() {
  await authenticate();
  const res = await fetchWithTimeout(base() + '/auth/jwt/all-accounts', { headers: { Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' } });
  if (!res.ok) throw new Error(`TradeLocker: could not list accounts (HTTP ${res.status}): ${(await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)}`);
  const { accounts = [] } = await readJson(res, '/auth/jwt/all-accounts');
  if (!accounts.length) throw new Error('TradeLocker: no accounts on this login');
  const a = accounts[0];
  session.accountId = a.id; session.accNum = a.accNum;
  return { accountId: a.id, accNum: a.accNum, name: a.name, currency: a.currency, balance: a.accountBalance ?? a.aaccountBalance, status: a.status, env: session.env };
}

function tlStatus() {
  return { connected: !!session.accountId, env: session.env, accountId: session.accountId, rateLimited: Date.now() < session.rateLimitedUntil };
}

async function ensureAccount() { if (!session.accountId) await tlConnect(); }

async function tlAccountState() {
  await ensureAccount();
  return cachedRead('state', 2500, async () => {
    const j = await api(`/trade/accounts/${session.accountId}/state`);
    const arr = j.d?.accountDetailsData || [];
    const out = {}; ACCOUNT_COLS.forEach((c, i) => { out[c] = arr[i]; });
    return out;
  });
}

async function loadInstrumentList() {
  await ensureAccount();
  if (session.instrumentList) return session.instrumentList;
  const j = await api(`/trade/accounts/${session.accountId}/instruments`);
  session.instrumentList = j.d?.instruments || [];
  return session.instrumentList;
}

async function tlListInstruments() {
  const list = await loadInstrumentList();
  return list.map((x) => String(x.name)).filter(Boolean).sort();
}

async function tlInstrumentsById() {
  const list = await loadInstrumentList();
  const out = {};
  for (const x of list) out[String(x.tradableInstrumentId)] = isIndex(x.name) ? canonical(x.name) : String(x.name);
  return out;
}

const NAS_NAMES = (process.env.NAS_SYMBOL ? [process.env.NAS_SYMBOL] : []).concat(['NAS100', 'US100', 'USTEC', 'NAS100USD', 'NDX100', 'NQ100', 'US100CASH', 'NAS100CASH']).map((n) => n.toUpperCase().replace(/[^A-Z0-9]/g, ''));
async function tlInstrument(symbol = 'XAUUSD') {
  await ensureAccount();
  if (session.instruments[symbol]) return session.instruments[symbol];
  const list = await loadInstrumentList();
  const want = symbol.toUpperCase();
  const inst = list.find((x) => String(x.name).toUpperCase() === want)
    || list.find((x) => String(x.name).toUpperCase().replace(/[^A-Z0-9]/g, '') === want.replace(/[^A-Z0-9]/g, ''))
    || (want === 'NAS100' ? NAS_NAMES.map((n) => list.find((x) => String(x.name).toUpperCase().replace(/[^A-Z0-9]/g, '') === n)).find(Boolean) || list.find((x) => canonical(x.name) === 'NAS100') : null);
  if (!inst) {
    const sample = list.map((x) => x.name).slice(0, 40).join(', ');
    throw new Error(`TradeLocker: instrument ${symbol} not found on this account. Available include: ${sample}`);
  }
  const routes = inst.routes || [];
  const trade = routes.find((r) => r.type === 'TRADE');
  const info = routes.find((r) => r.type === 'INFO');
  const meta = { id: inst.tradableInstrumentId, name: inst.name, tradeRouteId: trade?.id, infoRouteId: info?.id, precision: inst.quantityPrecision ?? inst.pricePrecision ?? 2,
    // null when the broker's instrument list doesn't carry it (roundPx then rounds by the price's size;
    // the old fallback of 2 decimals sent EUR/USD stops as 1.08 / 1.09, see roundPx).
    pricePrecision: Number.isInteger(inst.pricePrecision) ? inst.pricePrecision : null };
  session.instruments[symbol] = meta;
  return meta;
}

// Full instrument details (contract size etc.), for sizing an index to its stop.
async function tlInstrumentDetails(symbol) {
  const m = await tlInstrument(symbol);
  const j = await api(`/trade/instruments/${m.id}`, { query: { routeId: m.infoRouteId } });
  return j.d || {};
}

// --- impossible prices (2026-11-27) ------------------------------------------
// On 2026-11-26 the demo feed priced gold at 5381 and then 7188 with the market at
// ~3566; both gold sells were filled there, about $3,620 each. A price more than
// BAD_JUMP (10%) from the last good one isn't a market move for these markets in
// minutes: a quote like that is refused (nothing is traded, sized, closed or read on
// it) and A.R.A. tells him once per 30 min per market. Candles with a close that far
// off their neighbours are dropped, a wick that far off is trimmed back.
const BAD_JUMP = Number(process.env.BAD_PRICE_JUMP) || 0.1;
const lastGood = {}; // symbol -> { price, at }
function cleanBars(bars, resolution) {
  const lim = resolution === '1D' ? Math.max(BAD_JUMP, 0.25) : BAD_JUMP;
  const out = [];
  let dropped = 0, from = 0; // the reference restarts at a real level shift
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const base = out.slice(from).slice(-5).map((x) => x.c).sort((a, z) => a - z);
    const ref = base.length ? base[Math.floor(base.length / 2)] : null;
    const off = (v) => ref && Number(v) > 0 && Math.abs(Number(v) / ref - 1) > lim;
    if (!ref) { out.push(b); continue; }
    // A real move holds: the next two candles close near this one. A bad tick doesn't.
    const holds = (v) => { const nx = bars.slice(i + 1, i + 3); return nx.length === 2 && nx.every((n) => Math.abs(Number(n.c) / Number(v) - 1) <= lim / 2); };
    if (!(Number(b.c) > 0) || (off(b.c) && !holds(b.c))) { dropped++; continue; }
    if (off(b.c)) { from = out.length; out.push(b); continue; } // a real level shift: kept whole
    const x = { ...b };
    if (off(x.o)) x.o = x.c;
    if (off(x.h)) x.h = Math.max(x.o, x.c);
    if (off(x.l)) x.l = Math.min(x.o, x.c);
    if (x.h !== b.h || x.l !== b.l || x.o !== b.o) dropped++;
    out.push(x);
  }
  // The first bar has nothing before it: checked against the second.
  if (out.length > 1 && Math.abs(out[0].c / out[1].c - 1) > lim) { out.shift(); dropped++; }
  return { bars: out, dropped };
}
function badQuote(symbol, mid) {
  const g = lastGood[String(symbol).toUpperCase()];
  if (!g || !(Number(mid) > 0) || Date.now() - g.at > 12 * 3600e3) return null;
  const jump = Math.abs(Number(mid) / g.price - 1);
  return jump > BAD_JUMP ? { jump, ref: g.price } : null;
}
async function tlQuote(symbol = 'XAUUSD') {
  const sym = String(symbol).toUpperCase();
  if (!lastGood[sym]) await tlHistory(sym, '1H', 5).catch(() => {}); // sets the reference price
  const q = await cachedRead('q:' + sym, 7000, async () => {
    const m = await tlInstrument(symbol);
    const j = await api('/trade/quotes', { query: { routeId: m.infoRouteId, tradableInstrumentId: m.id } });
    const d = j.d || {};
    return { symbol, bid: d.bp, ask: d.ap, mid: d.bp != null && d.ap != null ? (d.bp + d.ap) / 2 : null, ts: Date.now() };
  });
  const bad = badQuote(sym, q.mid);
  if (bad) {
    const name = MARKET_NAME[canonical(sym)] || sym;
    const msg = `the broker's feed priced ${name} at ${q.mid} (${Math.round(bad.jump * 100)}% from the last good price, ${bad.ref}) — a bad price, so T.A.L.O.N. is ignoring it`;
    console.error(`tradelocker failed: ${msg}`);
    require('./loud').tellAra(`bad-price:${sym}`, `⚠️ ${msg[0].toUpperCase()}${msg.slice(1)}. Nothing is traded, closed or read on it. If an open trade gets filled at a price like that, ask the broker to reverse it.`).catch(() => {});
    throw Object.assign(new Error(msg), { badPrice: true });
  }
  if (Number(q.mid) > 0) lastGood[sym] = { price: Number(q.mid), at: Date.now() };
  return q;
}

// `end`: the bars before that moment instead of the newest ones.
async function tlHistory(symbol = 'XAUUSD', resolution = '1H', bars = 120, end = 0) {
  return cachedRead(`h:${symbol.toUpperCase()}:${resolution}:${bars}${end ? `:${end}` : ''}`, ({ '1H': 60e3, '4H': 120e3, '1D': 120e3 })[resolution] || 20000, async () => {
    const m = await tlInstrument(symbol);
    const step = RES_MS[resolution] || RES_MS['1H'];
    const to = end || Date.now();
    const from = to - step * Math.min(bars, 20000);
    const j = await api('/trade/history', { query: { routeId: m.infoRouteId, tradableInstrumentId: m.id, resolution, from, to } });
    const raw = (j.d?.barDetails || []).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }));
    const { bars: clean, dropped } = cleanBars(raw, resolution);
    // The same old bad candle is dropped on every read (2026-12-12: hourly "tradelocker failed" lines for one 1D Bitcoin
    // candle): logged once per market, chart and day, so a NEW bad feed still reaches the sentinel.
    const dk = `${symbol}|${resolution}|${dropped}|${new Date().toISOString().slice(0, 10)}`;
    if (dropped && !droppedLogged.has(dk)) { droppedLogged.add(dk); console.error(`tradelocker failed: ${symbol} ${resolution}: ${dropped} candle(s) with an impossible price left out`); }
    const last = clean[clean.length - 1];
    // The reference for quotes: refreshed from clean candles every 10 min at most.
    if (last && Number(last.c) > 0 && resolution !== '1D' && !end) {
      const sym = String(symbol).toUpperCase(), g = lastGood[sym];
      if (!g || Date.now() - g.at > 10 * 60e3) lastGood[sym] = { price: Number(last.c), at: Date.now() };
    }
    return clean;
  });
}

async function tlPositions() {
  await ensureAccount();
  return cachedRead('positions', 2500, async () => {
    const j = await api(`/trade/accounts/${session.accountId}/positions`);
    return (j.d?.positions || []).map((row) => {
      const o = {}; POSITION_COLS.forEach((c, i) => { o[c] = row[i]; });
      return o;
    });
  });
}

function tlBustPositions() { delete mdCache['positions']; delete mdCache['state']; }

const HISTORY_COLS_FALLBACK = ['id', 'tradableInstrumentId', 'routeId', 'type', 'side', 'status', 'qty', 'filledQty', 'avgPrice', 'price', 'stopPrice', 'validity', 'expireDate', 'position', 'stopLoss', 'stopLossType', 'takeProfit', 'takeProfitType', 'strategyId', 'createdDate', 'lastModified', 'isOpen', 'executionInfo', 'positionNetPl', 'positionGrossPl', 'commission', 'swap'];
let historyCols = null;
async function loadHistoryCols() {
  if (historyCols) return historyCols;
  try {
    const j = await api('/trade/config');
    const cfg = j.d?.ordersHistoryConfig;
    const arr = Array.isArray(cfg) ? cfg : (cfg?.columns || cfg?.fields);
    if (Array.isArray(arr) && arr.length) historyCols = arr.map((c) => String(c.id || c.key || c.name || c));
  } catch {}
  historyCols = historyCols || HISTORY_COLS_FALLBACK;
  return historyCols;
}

async function tlOrdersHistory() {
  await ensureAccount();
  const j = await api(`/trade/accounts/${session.accountId}/ordersHistory`);
  const cols = await loadHistoryCols();
  const rows = j.d?.ordersHistory || j.d?.orders || j.d || [];
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    if (!Array.isArray(row)) return row; // already an object on some brokers
    const o = {}; cols.forEach((c, i) => { o[c] = row[i]; });
    return o;
  });
}

// Stop/target prices go out on the instrument's own price precision — an
// off-tick level (an AI's 3985.375) can get the stop dropped while the market
// order still fills.
//
// EUR/USD's lost stops (2026-12-11): the instrument list doesn't always carry
// pricePrecision, and the fallback was 2 decimals, so a forex stop went out as
// 1.08 / 1.09 — up to 50 pips off, and often on the wrong side of price (a buy at
// 1.0870 with its stop at 1.0860 was sent a stop of 1.09, above the entry), which the
// broker drops while the market order fills; ensureStop then re-sent the same bad
// price every 5 minutes. Now, with no precision from the broker, a price keeps the
// decimals its size needs (roundPrice: 2 from 100 up, 3 from 10, 5 below), the same
// as before for gold, Bitcoin, the Nasdaq and USD/JPY. His own hand orders get the same fix since the owner
// OK'd it (2026-12-13); `legacy` is still accepted from the callers but changes nothing.
const roundPx = (m, v, legacy = false) => (void legacy, Number.isInteger(m?.pricePrecision) ? +Number(v).toFixed(m.pricePrecision)
  : roundPrice(v));

// `limitPrice`: a resting limit order at that price (GTC) instead of a market
// order — quick scalps wait back at the pullback zone rather than buying the
// confirmation bar's close. Cancel with tlCancelOrder; tlOrderState says when it fills.
async function tlPlaceOrder({ symbol = 'XAUUSD', side, qty = MAX_QTY, stopLoss, takeProfit, minStop = true, limitPrice = null, maxQty = null, manual = false, strategy = '', demoOnly = false, zoneGuard = true }) {
  // Switched off by him ([TRADING_OFF], server/talonSwitch.js): no automatic order of
  // any kind until he says start. Only an order he gave by hand goes through.
  // Also one market switched off, or done for the day after two losses.
  if (!manual) {
    const why = await require('./talonSwitch').blocked(symbol, { strategy });
    if (why) throw Object.assign(new Error(why), { halted: true });
  }
  await tlFollowAccount();
  await ensureAccount();
  // A strategy still being measured trades on demo only, whatever is armed (server/talonPaper.js).
  if (demoOnly && session.env !== 'demo') throw Object.assign(new Error('this strategy trades on the demo account only, and the account is live, so no order was placed'), { halted: true });
  // The last gate before real money, for every path into here. If the setting
  // can't be read this throws too, so no order goes out on a guess.
  if (session.env === 'live' && String(await require('./syncStore').getSetting('talon_live', '0')) !== '1') {
    throw new Error('this is the LIVE account and live trading isn\'t armed, so no order was placed');
  }
  if (side !== 'buy' && side !== 'sell') throw new Error('side must be buy or sell');
  // MAX_QTY caps every gold/Bitcoin order. Only an index (the Nasdaq desk, sized to
  // its own $ risk at the stop) may pass a larger maxQty, never over INDEX_MAX_QTY.
  const cap = maxQty != null && isIndex(symbol) ? Math.min(Number(maxQty) || 0, INDEX_MAX_QTY) : isFx(symbol) ? FX_MAX_QTY : MAX_QTY;
  const q = Math.min(Math.max(Number(qty) || 0, 0), cap);
  if (!q) throw new Error('qty must be > 0');
  // Never a trade without a stop — same refusal as the app's tlPlaceOrder.
  if (stopLoss == null || !isFinite(Number(stopLoss))) throw new Error('no stop loss given — every trade needs one');
  const m = await tlInstrument(symbol);
  const limit = limitPrice != null && isFinite(Number(limitPrice)) && Number(limitPrice) > 0 ? roundPx(m, limitPrice, manual) : null;
  const body = limit != null
    ? { tradableInstrumentId: m.id, routeId: m.tradeRouteId, side, qty: q, type: 'limit', validity: 'GTC', price: limit }
    : { tradableInstrumentId: m.id, routeId: m.tradeRouteId, side, qty: q, type: 'market', validity: 'IOC', price: 0 };
  // Backstop for the main stop rule: a stop closer than the minimum (or on the
  // wrong side) is pushed out to it. Quick scalps and add-ons run their own
  // tighter stops and pass minStop: false.
  let widenedFrom = null;
  // Where it fills: the limit, or the market now. Gold sizing needs it on every order.
  let entry = limit;
  if (entry == null && (minStop || sizedMarket(symbol))) {
    const qt = await tlQuote(symbol).catch(() => null);
    entry = Number(qt?.mid ?? (side === 'buy' ? qt?.ask : qt?.bid));
  }
  if (minStop && stopLoss != null && isFinite(Number(stopLoss))) {
    if (isFinite(entry) && entry) {
      const min = minStopDist(symbol, entry, await tlAtr1H(symbol).catch(() => 0));
      const dir = side === 'buy' ? 1 : -1;
      if ((entry - Number(stopLoss)) * dir < min - 1e-9) { widenedFrom = Number(stopLoss); stopLoss = entry - dir * min; }
      // Backstop for the danger zone too, for orders that skipped guardStop (his
      // own orders). It can't skip a trade, so past the ceiling it leaves the stop.
      // zoneGuard: false = the noise band, whose entries are breakouts, not pullbacks (its minimum above still holds).
      if (zoneGuard) try {
        const bars = await tlHistory(symbol, '1H', 120);
        const s = summarizeBars(bars.slice(-60));
        const z = zoneStop({ symbol, side, entry, sma20: s?.sma20, atr: s?.atr14, swings: analyzeStructure(closedBars(bars, '1H'))?.swings });
        if (z && !z.tooWide && (Number(stopLoss) - z.stop) * dir > 1e-9) { widenedFrom = widenedFrom ?? Number(stopLoss); stopLoss = z.stop; }
      } catch (e) { console.error(`tradelocker: ${symbol} zone check failed —`, e.message); }
    }
  }
  if (stopLoss != null && isFinite(Number(stopLoss))) { stopLoss = roundPx(m, stopLoss, manual); body.stopLoss = stopLoss; body.stopLossType = 'absolute'; }
  if (takeProfit != null && isFinite(Number(takeProfit))) { takeProfit = roundPx(m, takeProfit, manual); body.takeProfit = takeProfit; body.takeProfitType = 'absolute'; }
  // Sized to the final stop (after any widening above) so it loses at most the
  // market's limit, or refused.
  let sizedFrom = null;
  if (sizedMarket(symbol)) {
    if (!(isFinite(entry) && entry)) throw new Error(`no ${MARKET_NAME[canonical(symbol)] || symbol} price to size the order against, so no order was placed`);
    const dist = entry - Number(stopLoss);
    const contract = await tlContractSize(symbol);
    // Dollars per 1.0 move per lot: USD/JPY's moves are in yen.
    // $40 is a ceiling, never a target (owner, 2026-12-04): the base size is the order's own (the usual
    // 0.02) and is only cut when the stop would lose more. Only an explicit `maxQty` on an index (the
    // retired Nasdaq desk, which sizes to its own dollar risk) still sizes up, to INDEX_MAX_QTY.
    const lots = riskLots(symbol, dist, sizingCap(symbol, q, maxQty), contract, entry);
    if (lots == null) throw new Error(`couldn't read ${symbol}'s contract size, so it can't be sized to the $${maxLossFor(symbol)} limit and no order was placed (NAS_CONTRACT_SIZE sets it)`);
    if (!lots) throw Object.assign(new Error(tooWideText(symbol, dist)), { goldTooWide: true, tooWide: true });
    if (lots !== q) { sizedFrom = q; body.qty = lots; }
  }
  // `sent`: it left for the broker, so an error here can still mean the order is in (everything thrown above this line never left).
  const sentAt = Date.now();
  const j = await api(`/trade/accounts/${session.accountId}/orders`, { method: 'POST', body }).catch((e) => { tlBustPositions(); throw Object.assign(e, { sent: true, sentAt, stopLoss, qty: body.qty }); });
  tlBustPositions();
  if (widenedFrom != null) console.log(`tradelocker: ${symbol} ${side} stop ${widenedFrom} widened to ${stopLoss} (main stop rule)`);
  if (sizedFrom != null) console.log(`tradelocker: ${symbol} ${side} sized ${sizedFrom} → ${body.qty} lot (stop ${Math.abs(entry - Number(stopLoss)).toFixed(2)} away, $${maxLossFor(symbol)} limit)`);
  return { orderId: j.d?.orderId, qty: body.qty, side, symbol, stopLoss, takeProfit, widenedFrom, sizedFrom, limitPrice: limit };
}

// Resting (unfilled) orders on the account.
async function tlOrders() {
  await ensureAccount();
  const j = await api(`/trade/accounts/${session.accountId}/orders`);
  const rows = j.d?.orders || [];
  if (!Array.isArray(rows)) return [];
  let cols = null;
  try {
    const cfg = (await api('/trade/config')).d?.ordersConfig;
    const arr = Array.isArray(cfg) ? cfg : (cfg?.columns || cfg?.fields);
    if (Array.isArray(arr) && arr.length) cols = arr.map((c) => String(c.id || c.key || c.name || c));
  } catch {}
  cols = cols || HISTORY_COLS_FALLBACK;
  return rows.map((row) => {
    if (!Array.isArray(row)) return row;
    const o = {}; cols.forEach((c, i) => { o[c] = row[i]; });
    return o;
  });
}

async function tlCancelOrder(orderId) {
  await ensureAccount();
  await api(`/trade/orders/${orderId}`, { method: 'DELETE' });
  tlBustPositions();
  return { cancelled: orderId };
}

// A limit order's state: still resting ('pending'), 'filled' (with the fill
// price and position), or 'gone' (cancelled, expired or rejected unfilled).
async function tlOrderState(orderId) {
  const id = String(orderId);
  const resting = await tlOrders();
  if (resting.some((o) => String(o.id) === id)) return { state: 'pending' };
  const row = (await tlOrdersHistory()).find((o) => String(o.id) === id);
  if (!row) return { state: 'pending' }; // not in history yet; look again next tick
  const filled = Number(row.filledQty) > 0 || /fill/i.test(String(row.status || ''));
  if (!filled) return { state: 'gone', status: String(row.status || 'unknown') };
  const px = Number(row.avgPrice);
  // The column is `position` on some brokers' config and `positionId` on others (the journal reads both).
  const pid = row.position ?? row.positionId ?? row.positionID;
  return { state: 'filled', avgPrice: isFinite(px) && px ? px : null, positionId: pid != null && pid !== '' ? String(pid) : null };
}

async function tlClosePosition(positionId, qty = 0) {
  await ensureAccount();
  try { await api(`/trade/positions/${positionId}`, { method: 'DELETE', body: { qty: Number(qty) || 0 } }); }
  finally { tlBustPositions(); } // no answer can still mean closed: the next read has to be a new one
  return { closed: positionId };
}

// `manual`: the position is one of his hand orders, which keep the old rounding (see roundPx).
async function tlModifyPosition(positionId, { stopLoss, takeProfit, symbol, manual = false } = {}) {
  if (positionId == null || /^(|undefined|null|nan|0)$/i.test(String(positionId).trim())) throw new Error(`no broker position id to change (got ${JSON.stringify(positionId)})`);
  await ensureAccount();
  const m = symbol ? await tlInstrument(symbol).catch(() => null) : null;
  const body = {};
  if (stopLoss !== undefined) {
    body.stopLoss = stopLoss === null ? null : roundPx(m, stopLoss, manual);
    if (stopLoss !== null) body.stopLossType = 'absolute';
  }
  if (takeProfit !== undefined) {
    body.takeProfit = takeProfit === null ? null : roundPx(m, takeProfit, manual);
    if (takeProfit !== null) body.takeProfitType = 'absolute';
  }
  await api(`/trade/positions/${positionId}`, { method: 'PATCH', body });
  tlBustPositions();
  return { modified: positionId };
}

function tlReset() {
  session.token = null; session.refresh = null; session.exp = 0; session.accountId = null; session.accNum = null;
  session.instruments = {}; session.instrumentList = null; session.rateLimitedUntil = 0;
  for (const k in mdCache) delete mdCache[k];
}

// --- Analysis snapshot: everything T.A.L.O.N. needs to form a view on a pair ---

const { closedBars, analyzeStructure, keyLevels, formatMarketRead, zoneStop, roundPrice } = require('./marketStructure');

const CONTEXT_SYMBOLS = ['DXY', 'EURUSD', 'USDJPY', 'XAUUSD'];

function summarizeBars(bars) {
  if (!bars || bars.length < 3) return null;
  const c = bars.map((b) => b.c);
  const last = c[c.length - 1], first = c[0];
  const smaN = Math.min(20, c.length);
  const sma = c.slice(-smaN).reduce((a, x) => a + x, 0) / smaN;
  const hi = Math.max(...bars.map((b) => b.h)), lo = Math.min(...bars.map((b) => b.l));
  const px = (n) => roundPrice(n);
  // ATR14 — the bar's normal swing, so stops sit past the noise, not inside it.
  const tr = bars.slice(1).map((b, i) => Math.max(b.h - b.l, Math.abs(b.h - bars[i].c), Math.abs(b.l - bars[i].c)));
  const atrN = tr.slice(-14);
  const atr = atrN.reduce((a, x) => a + x, 0) / atrN.length;
  return {
    last: px(last), changePct: +(((last - first) / first) * 100).toFixed(2),
    sma20: px(sma), trend: last > sma ? 'up' : 'down', atr14: px(atr),
    rangeHigh: px(hi), rangeLow: px(lo),
    recent: bars.slice(-6).map((b) => ({ o: px(b.o), h: px(b.h), l: px(b.l), c: px(b.c) })),
  };
}

async function tlSnapshot(symbol = 'XAUUSD') {
  const sym = symbol.toUpperCase();
  const [quote, state, positions] = await Promise.all([
    tlQuote(sym),
    tlAccountState().catch(() => null),
    tlPositions().catch(() => []),
  ]);
  const candles = {};
  const closed = {};
  for (const tf of ['1D', '4H', '1H', '15m']) {
    try {
      // The structure read needs more history than the summary's 60 bars; 15m
      // gets two full days so every session's high and low is in view.
      const bars = await tlHistory(sym, tf, tf === '15m' ? 192 : 120);
      candles[tf] = summarizeBars(bars.slice(-60));
      closed[tf] = closedBars(bars, tf);
    } catch { candles[tf] = null; }
  }
  // Never let the chart read cost him a scan.
  let structure = null, levels = null;
  try {
    const price = Number(quote?.mid);
    structure = {};
    for (const tf of ['1D', '4H', '1H', '15m']) if (closed[tf]) structure[tf] = analyzeStructure(closed[tf]);
    levels = keyLevels({ symbol: sym, daily: closed['1D'] || [], m15: closed['15m'] || [], price });
  } catch (e) { console.error(`tradelocker: structure read failed for ${sym} —`, e.message); structure = null; }
  const context = {};
  const isCrypto = /BTC|ETH|SOL|XRP|DOGE|USDT|USDC/.test(sym);
  if (!isCrypto) {
    for (const s of CONTEXT_SYMBOLS) {
      if (s === sym) continue;
      try { const q = await tlQuote(s); if (q.mid != null) context[s] = +q.mid.toFixed(5); } catch {}
    }
  }
  return { symbol: sym, quote, state, positions, candles, structure, levels, context, ts: Date.now() };
}

function tlFormatSnapshot(snap) {
  if (!snap) return '(market snapshot unavailable)';
  const { quote, state, positions, candles, context } = snap;
  const L = [];
  L.push(`Price ${snap.symbol}: bid ${quote.bid} / ask ${quote.ask} (mid ${quote.mid?.toFixed?.(2)})`);
  if (state) L.push(`Account: balance ${state.balance}, available ${state.availableFunds}, open P/L ${state.openNetPnL}, open positions ${state.positionsCount}`);
  for (const tf of Object.keys(candles)) {
    const c = candles[tf]; if (!c) { L.push(`${tf}: no data`); continue; }
    L.push(`${tf}: last ${c.last}, ${c.changePct >= 0 ? '+' : ''}${c.changePct}% over window, trend ${c.trend} (SMA20 ${c.sma20}), ATR14 ${c.atr14}, range ${c.rangeLow}–${c.rangeHigh}; recent bars ${c.recent.map((b) => `${b.o}/${b.h}/${b.l}/${b.c}`).join('  ')}`);
  }
  const read = formatMarketRead({ structure: snap.structure, levels: snap.levels, price: Number(quote.mid) });
  if (read) L.push(read);
  if (context && Object.keys(context).length) L.push(`Cross-market: ${Object.entries(context).map(([k, v]) => `${k} ${v}`).join(', ')} (read dollar direction / risk tone from these)`);
  if (positions?.length) L.push(`Open positions (all pairs): ${positions.map((p) => `#${p.id} ${p.side} ${p.qty} @ ${p.avgPrice} (uP/L ${p.unrealizedPl})`).join('; ')}`);
  return L.join('\n');
}

module.exports = { _staleContracts: () => Object.values(contractCache).forEach((c) => { c.at = 0; }), roundPx, sizingCap, cleanBars, badQuote, _lastGood: lastGood, isFx, FX, FX_MAX_QTY, tlInstrumentDetails, isIndex, isBtc, canonical, goldLots, goldTooWide, riskLots, tooWideText, maxLossFor, tlContractSize, contractKnown, MAX_LOSS, MARKET_NAME, INDEX_MAX_QTY, GOLD_MAX_LOSS,
  MAX_QTY, ENTRY_COPIES, entryCopies, minStopDist, tlAtr1H,
  tlConnect, tlStatus, tlAccountState, tlListInstruments, tlInstrumentsById, tlInstrument,
  tlQuote, tlHistory, tlPositions, tlOrdersHistory, tlPlaceOrder, tlClosePosition, tlModifyPosition, tlOrders, tlCancelOrder, tlOrderState,
  tlReset, tlActiveEnv, tlAccountLine, tlFollowAccount, tlSnapshot, tlFormatSnapshot, summarizeBars,
};
