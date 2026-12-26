// "Noise band": the rules of T.A.L.O.N.'s Nasdaq strategy (server/talonStrategies.js key `noise_band`), pure functions
// only: no broker, no clock, no AI. S.A.G.E.'s research, 2026-12-26 (Zarattini / Aziz / Barbon's intraday noise area with
// the trend filters of the NAS100 rule set at github.com/Darthh/NasdaqBacktests). The live loop is server/talonPaper.js;
// server/scripts/backtest-noise-band.js replays the same functions over 2020-2026.
//
// On every CLOSED 5-minute candle, New York time:
//   long   close > EMA16, EMA16 above its value 3 candles ago, close > the highest high of the 8 candles before it,
//          efficiency ratio(20) > 0.40, close > the upper noise line. Short = the mirror.
//   noise  m = the average |close / that day's 09:30 open - 1| at this clock time over the last 14 full sessions.
//          upper = max(today's open, last session's 16:00 close) x (1 + m); lower = min(of the two) x (1 - m).
//   rearm  after a trade, nothing new until a 5m close back inside the band (or the next day).
const TZ = 'America/New_York';
const RULES = { ema: 16, slope: 3, breakout: 8, er: 20, erMin: 0.4, atr: 14, stopAtr: 2, trailAtr: 3.5, sessions: 14, from: 9 * 60 + 45, to: 15 * 60, flat: 15 * 60 + 55 };
const M5 = 300e3;
const OPEN = 9 * 60 + 30, CLOSE = 16 * 60;

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
// ET day and minute of the day. The offset only changes on the hour, so it is worked out once per hour.
const hourCache = new Map();
function et(ms) {
  const h = Math.floor(ms / 3600e3);
  let c = hourCache.get(h);
  if (!c) {
    const p = Object.fromEntries(fmt.formatToParts(new Date(h * 3600e3)).map((x) => [x.type, x.value]));
    c = { day: `${p.year}-${p.month}-${p.day}`, base: (parseInt(p.hour, 10) % 24) * 60 };
    if (hourCache.size > 200000) hourCache.clear();
    hourCache.set(h, c);
  }
  return { day: c.day, min: c.base + Math.floor((ms - h * 3600e3) / 60e3) };
}

// Is `day` ('YYYY-MM-DD', ET) a full New York stock session? Weekends, market holidays and 1 PM closes are not.
const shut = new Map(); // year -> the days that are closed or close early
function shutDays(y) {
  if (!shut.has(y)) {
    const set = new Set(require('./holidays').holidaysIn(y).filter((h) => /stock market close/i.test(h.note || '') && !(y < 2022 && /Juneteenth/.test(h.name))).map((h) => h.date));
    set.add(`${y}-07-03`); // 1 PM close (or the holiday's day off) whenever it is a weekday
    shut.set(y, set);
  }
  return shut.get(y);
}
function fullSession(day) {
  const [y, m, d] = day.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd !== 0 && wd !== 6 && !shutDays(y).has(day);
}

// Indicators over closed 5m bars, one value per bar.
function indicators(b, R = RULES) {
  const n = b.length, ema = new Array(n), atr = new Array(n).fill(null), er = new Array(n).fill(null), hh = new Array(n).fill(null), ll = new Array(n).fill(null);
  const k = 2 / (R.ema + 1);
  const tr = new Array(n), ch = new Array(n);
  let sTr = 0, sCh = 0;
  for (let i = 0; i < n; i++) {
    const p = i ? b[i - 1].c : null;
    ema[i] = i ? b[i].c * k + ema[i - 1] * (1 - k) : b[i].c;
    tr[i] = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - p), Math.abs(b[i].l - p)) : b[i].h - b[i].l;
    ch[i] = i ? Math.abs(b[i].c - p) : 0;
    sTr += tr[i]; sCh += ch[i];
    if (i >= R.atr) sTr -= tr[i - R.atr];
    if (i > R.er) sCh -= ch[i - R.er];
    if (i >= R.atr - 1) atr[i] = sTr / R.atr;
    if (i >= R.er) er[i] = sCh > 0 ? Math.abs(b[i].c - b[i - R.er].c) / sCh : 0;
    if (i >= R.breakout) {
      let h = -Infinity, l = Infinity;
      for (let j = i - R.breakout; j < i; j++) { if (b[j].h > h) h = b[j].h; if (b[j].l < l) l = b[j].l; }
      hh[i] = h; ll[i] = l;
    }
  }
  return { ema, atr, er, hh, ll };
}

// The full sessions found in the bars, oldest first: { day, open (09:30), close (16:00), at: { minute: close } }.
function sessions(bars, isFull = fullSession) {
  const out = new Map(), known = new Map();
  for (const b of bars) {
    const { day, min } = et(Number(b.t));
    if (min < OPEN || min >= CLOSE) continue;
    if (!known.has(day)) known.set(day, isFull(day));
    if (!known.get(day)) continue;
    let s = out.get(day);
    if (!s) out.set(day, s = { day, open: null, close: null, at: {}, n: 0 });
    if (min === OPEN) s.open = Number(b.o);
    s.at[min + 5] = Number(b.c); s.n++;
    if (min === CLOSE - 5) s.close = Number(b.c);
  }
  return [...out.values()];
}

// The noise table for `day`: per clock minute the average move from the open over the last 14 sessions before it that
// have that minute, and the last session's close. null = not enough history (then nothing is traded, never a guess).
function noiseTable(list, day, R = RULES) {
  const before = list.filter((s) => s.day < day && s.open);
  const last = before[before.length - 1];
  if (before.length < R.sessions || !last || !last.close) return null;
  const m = {};
  for (let min = OPEN + 5; min <= CLOSE; min += 5) {
    const v = [];
    for (let i = before.length - 1; i >= 0 && v.length < R.sessions; i--) { const c = before[i].at[min]; if (c) v.push(Math.abs(c / before[i].open - 1)); }
    if (v.length === R.sessions) m[min] = v.reduce((a, x) => a + x, 0) / R.sessions;
  }
  return { day, prevDay: last.day, prevClose: last.close, m };
}

// The noise lines at a clock minute (a candle's close time). null when any piece is missing.
function band(table, open, min) {
  const m = table && table.m[min];
  if (!(m > 0) || !(open > 0) || !(table.prevClose > 0)) return null;
  return { upper: Math.max(open, table.prevClose) * (1 + m), lower: Math.min(open, table.prevClose) * (1 - m), m };
}

// The signal on closed bar i, or null. { side, close, atr, band, er }
function signalAt(b, ind, i, bd, R = RULES) {
  if (!bd || i < R.er + 1 || i < R.ema || !(ind.atr[i] > 0)) return null;
  const c = b[i].c, e = ind.ema[i], e3 = ind.ema[i - R.slope];
  if (!(ind.er[i] > R.erMin)) return null;
  if (c > bd.upper && c > ind.hh[i] && c > e && e > e3) return { side: 'buy', close: c, atr: ind.atr[i], band: bd, er: ind.er[i] };
  if (c < bd.lower && c < ind.ll[i] && c < e && e < e3) return { side: 'sell', close: c, atr: ind.atr[i], band: bd, er: ind.er[i] };
  return null;
}
const inside = (c, bd) => !!bd && c >= bd.lower && c <= bd.upper;
const inWindow = (min, R = RULES) => min >= R.from && min < R.to;

// Where the trailing stop belongs now: `dist` behind the best price since entry, only ever tighter. null = leave it.
function trailTo({ side, stop, extreme, dist }) {
  const dir = side === 'buy' ? 1 : -1;
  const v = extreme - dir * dist;
  return (v - stop) * dir > 0 ? v : null;
}

module.exports = { RULES, M5, OPEN, CLOSE, et, fullSession, indicators, sessions, noiseTable, band, signalAt, inside, inWindow, trailTo };
