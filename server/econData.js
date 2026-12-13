// 8:30 AM ET data desk: fast release numbers and per-market calls (owner, 2026-12-04).
// 2026-12-04: the 8:30 release moved every pair, but the desk only handed gold to
// T.A.L.O.N. and its first read was at 8:32 on a slow web search. Now:
//   - forecasts come from the free Forex Factory calendar feed (read before 8:30, cached),
//   - actuals come from BLS's public API (CPI, PPI, payrolls, unemployment, wages) seconds after
//     the release; anything BLS doesn't publish falls back to W.I.R.E.'s Claude web read,
//   - the surprise is turned into a USD direction, and from that a call for every market it moves.
// Pure functions are exported for node server/scripts/test-econ-desk.js.
const CAL_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const BLS_URL = process.env.BLS_API_KEY ? 'https://api.bls.gov/publicAPI/v2/timeseries/data/' : 'https://api.bls.gov/publicAPI/v1/timeseries/data/';
const TZ = 'America/New_York';

// Calendar title (USD, 8:30) -> how to read it. `bls` = series id; `kind` picks the math.
const REPORTS = [
  { re: /^core cpi m\/m/i, key: 'core_cpi', name: 'Core CPI m/m', bls: 'CUSR0000SA0L1E', kind: 'pct', thresh: 0.1, weight: 2, sign: 1 },
  { re: /^cpi m\/m/i, key: 'cpi', name: 'CPI m/m', bls: 'CUSR0000SA0', kind: 'pct', thresh: 0.1, weight: 2, sign: 1 },
  { re: /^core ppi m\/m/i, key: 'core_ppi', name: 'Core PPI m/m', bls: 'WPSFD49104', kind: 'pct', thresh: 0.1, weight: 1, sign: 1 },
  { re: /^ppi m\/m/i, key: 'ppi', name: 'PPI m/m', bls: 'WPSFD4', kind: 'pct', thresh: 0.1, weight: 1, sign: 1 },
  { re: /^non-?farm employment change/i, key: 'nfp', name: 'Nonfarm payrolls', bls: 'CES0000000001', kind: 'diff', thresh: 50, weight: 2, sign: 1 },
  { re: /^unemployment rate/i, key: 'unemp', name: 'Unemployment rate', bls: 'LNS14000000', kind: 'level', thresh: 0.1, weight: 1, sign: -1 },
  { re: /^average hourly earnings m\/m/i, key: 'ahe', name: 'Hourly earnings m/m', bls: 'CES0500000003', kind: 'pct', thresh: 0.1, weight: 1, sign: 1 },
];
// Everything else released at 8:30 (claims, retail sales, GDP, PCE, durable goods…) that
// the Claude web read handles.
const OTHER_830 = /(unemployment claims|retail sales|gdp|pce|durable goods|trade balance|housing starts|building permits|philly|empire state|import prices|productivity|employment cost)/i;

// "0.3%", "92K", "1.2M", "-0.1%" -> number (K stays thousands, M -> thousands), null if blank.
function parseNum(s) {
  const m = String(s ?? '').trim().match(/^(-?\d+(?:\.\d+)?)\s*([KMB%]?)$/i);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2].toUpperCase();
  return u === 'M' ? n * 1000 : u === 'B' ? n * 1e6 : n;
}

const etParts = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second, wd: p.weekday, day: `${p.year}-${p.month}-${p.day}` };
};
// Seconds since 00:00 ET. The window is 8:30:00 - 8:40:00 ET on weekdays.
const etSeconds = (d = new Date()) => { const t = etParts(d); return t.h * 3600 + t.mi * 60 + t.s; };
const WINDOW_START = 8 * 3600 + 30 * 60, WINDOW_END = 8 * 3600 + 40 * 60;
const isWeekday = (d = new Date()) => !/^(Sat|Sun)$/.test(etParts(d).wd);
const inWindow = (d = new Date()) => isWeekday(d) && etSeconds(d) >= WINDOW_START && etSeconds(d) < WINDOW_END;

// --- forecasts: today's USD 8:30 events from the calendar feed ---
async function fetchJson(url, opts = {}, ms = 8000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (!r.ok) throw new Error(`${url} answered ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
// Events of `day` (YYYY-MM-DD ET) that are USD and at 8:30 ET: [{ title, forecast, previous, report }]
function todays830(events, day) {
  return (Array.isArray(events) ? events : []).filter((e) => e && e.country === 'USD' && typeof e.date === 'string' && e.date.startsWith(day) && /T08:30:00/.test(e.date))
    .map((e) => ({ title: String(e.title || ''), forecast: parseNum(e.forecast), previous: parseNum(e.previous), report: REPORTS.find((r) => r.re.test(String(e.title || ''))) || null }));
}
async function loadForecasts(day, fetcher = fetchJson) {
  const events = await fetcher(CAL_URL);
  const out = todays830(events, day); out.feedOk = (Array.isArray(events) ? events : []).some((e) => e && typeof e.date === 'string' && e.date.startsWith(day)); return out;
}

// --- actuals: BLS public API ---
const prevMonth = (t) => (t.mo === 1 ? { y: t.y - 1, m: 12 } : { y: t.y, m: t.mo - 1 });
// BLS series data -> { year, m, value, prior } of the newest point, newest first in the feed.
function latestPoint(series) {
  const rows = (series?.data || []).filter((r) => /^M(0[1-9]|1[0-2])$/.test(r.period) && isFinite(Number(r.value)));
  if (rows.length < 2) return null;
  const a = rows[0], b = rows[1];
  return { y: +a.year, m: +a.period.slice(1), value: Number(a.value), prior: Number(b.value) };
}
// The release's own actual for a report from the BLS series, or null if the newest point isn't the month just reported.
function actualFor(rep, series, t) {
  const p = latestPoint(series);
  const want = prevMonth(t);
  if (!p || p.y !== want.y || p.m !== want.m) return null;
  if (rep.kind === 'pct') return +((p.value / p.prior - 1) * 100).toFixed(1);
  if (rep.kind === 'diff') return Math.round(p.value - p.prior);
  return +p.value.toFixed(1);
}
async function fetchBls(ids, t, fetcher = fetchJson) {
  const body = { seriesid: ids, startyear: String(t.y - 1), endyear: String(t.y) };
  if (process.env.BLS_API_KEY) body.registrationkey = process.env.BLS_API_KEY;
  const j = await fetcher(BLS_URL, { method: 'POST', headers: { 'Content-type': 'application/json' }, body: JSON.stringify(body) });
  if (j?.status && j.status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS ${j.status}: ${(j.message || []).join(' ').slice(0, 160)}`);
  const out = {};
  for (const s of j?.Results?.series || []) out[s.seriesID] = s;
  return out;
}

// --- the decision ---
// rows: [{ rep, forecast, actual }] -> { score, conviction, usd, lines }
function score(rows) {
  let total = 0, n = 0;
  const lines = [];
  for (const r of rows) {
    if (r.actual == null) continue;
    n++;
    const unit = r.rep.kind === 'diff' ? 'K' : '%';
    const f = r.forecast;
    if (f == null) { lines.push(`${r.rep.name} ${r.actual}${unit} (no forecast)`); continue; }
    const diff = +(r.actual - f).toFixed(3);
    const hit = Math.abs(diff) >= r.rep.thresh - 1e-9;
    const dirn = hit ? Math.sign(diff) * r.rep.sign : 0; // +1 = USD up
    total += dirn * r.rep.weight;
    lines.push(`${r.rep.name} ${r.actual}${unit} vs ${f}${unit}${dirn > 0 ? ' (hot)' : dirn < 0 ? ' (soft)' : ' (in line)'}`);
  }
  const abs = Math.abs(total);
  return { n, total, usd: total > 0 ? 'up' : total < 0 ? 'down' : 'none', conviction: abs >= 3 ? 'high' : abs >= 2 ? 'medium' : 'low', lines };
}
const MARKETS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'NAS100', 'BTCUSD'];
// A USD direction -> a call for each market. Gold, EUR/USD, GBP/USD and the Nasdaq move against the dollar,
// USD/JPY with it; Bitcoin only when the surprise is strong (high), as a medium call.
function marketCalls(usd, conviction) {
  const calls = {};
  const strong = /^(high|medium)$/.test(conviction) && (usd === 'up' || usd === 'down');
  for (const sym of MARKETS) {
    if (!strong) { calls[sym] = { side: 'none', conviction: 'low', why: 'no clear USD move' }; continue; }
    const withUsd = sym === 'USDJPY';
    const side = (usd === 'up') === withUsd ? 'buy' : 'sell';
    if (sym === 'BTCUSD') { calls[sym] = conviction === 'high' ? { side, conviction: 'medium', why: 'strong surprise' } : { side: 'none', conviction: 'low', why: 'reaction not clear enough' }; continue; }
    calls[sym] = { side, conviction: sym === 'NAS100' && conviction === 'high' ? 'medium' : conviction, why: `USD ${usd}` };
  }
  return calls;
}
// The Claude web read speaks in gold terms: gold sell = USD up.
const usdFromGold = (side) => (side === 'sell' ? 'up' : side === 'buy' ? 'down' : 'none');

module.exports = { REPORTS, OTHER_830, MARKETS, parseNum, etParts, etSeconds, inWindow, isWeekday, WINDOW_START, WINDOW_END, todays830, loadForecasts, fetchBls, latestPoint, actualFor, score, marketCalls, usdFromGold, fetchJson };
