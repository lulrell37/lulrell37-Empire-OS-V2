// T.A.L.O.N.'s paper test of ONE strategy, on the demo account only (Mr. Burrus, 2026-12-26: find a winning strategy, put it on
// T.A.L.O.N., ship it without waiting for a push, switch him to demo, turn him on and measure how he does; 30 trades after costs).
// S.A.G.E. researched it, A.T.L.A.S. locked it the same day: the Nasdaq noise band (rules: server/talonNoise.js).
//
//   Entry  a closed 5-minute candle between 9:45 AM and 3 PM ET breaks out of the noise band (talonNoise.signalAt). One trade at
//          a time; after one, nothing until a candle closes back inside the band, or the next day.
//   Stop   the wider of 2x the 5m ATR and T.A.L.O.N.'s stop minimum (0.4% of price, 1.2x the 1H ATR). Never moved. The
//          "danger zone" part of his main stop rule is not used here (A.T.L.A.S.'s lock; it was made for pullback entries).
//   Exit   3:55 PM ET, or the stop. No target.
//   Kept   $40 most at the stop, 0.02 lot most, his market and trading switches, the two-loss day stop, no bad prices.
//
// While the test is on, nothing else of his trades (gate, asked by talonSwitch.blocked, so tlPlaceOrder, news trades, the 8:30
// desk, quick scalps, add-ons and re-entries all obey it); orders Mr. Burrus gives by hand still go through. The order itself
// carries demoOnly, so it can't reach a live account even if the account changes in the same second.
//
// A trade counts toward the 30 only when its entry, exit and cost are confirmed: real fills, and the account's own balance before
// and after (the broker's order history has no commission). Anything else is named and left out.
//
// State: app_settings.talon_paper_test { status: ready | running | failed | ended, startedAt, verdicts… }, talon_noise_sessions (the
// last sessions' 5m closes), talon_paper_slot (the last candle handled and the order it sent, so a restart never doubles or loses
// one). [PAPER_TEST] status, [PAPER_TEST_START] once (A.R.A., J.A.R.V.I.S.), [PAPER_TEST_END] on his words.
// node server/scripts/test-talon-paper.js · backtest: node server/scripts/backtest-noise-band.js
const N = require('./talonNoise');

const STRATEGY = 'noise_band', MARKET = 'NAS100', SETUP = `strat:${STRATEGY}`, NAME = 'Nasdaq noise band';
const KEY = 'talon_paper_test', SESSIONS = 'talon_noise_sessions', SLOT = 'talon_paper_slot';
// A.T.L.A.S.'s lines (2026-12-26). modelCost: what the backtest charged a 0.02-lot trade (0.96 spread + 0.25 a fill at $0.20 a point).
const RULE = { target: 30, next: 60, every: 10, failNet: -150, stopNet: -300, modelCost: 0.29, costOver: 2 };
const FRESH_MS = 75e3; // a candle older than this is history, not an entry

let deps = null;
const d = () => ({
  getSetting: (...a) => require('./syncStore').getSetting(...a), setSetting: (...a) => require('./syncStore').setSetting(...a),
  tl: require('./tradeLocker'), journal: require('./tradeJournal'), sw: require('./talonSwitch'),
  alerts: require('./talonAlerts'), rows: (t) => require('./syncStore').syncedRows(t), tell: (k, t) => require('./loud').tellAra(k, t),
  wait: (ms) => new Promise((r) => setTimeout(r, ms)), now: () => Date.now(), ...(deps || {}),
});

const tellHim = (k, t) => { Promise.resolve(d().tell(k, t)).catch((e) => console.error(`talon paper failed: telling him: ${e.message}`)); }; // never waited for: a slow Telegram must not hold up an exit
const parse = (raw, dflt) => { if (raw == null || raw === '') return dflt; const v = typeof raw === 'string' ? JSON.parse(raw) : raw; return v == null ? dflt : v; };
const load = async (get = d().getSetting) => parse(await get(KEY, ''), null); // `get`: a caller's own reader (talonSwitch)
const save = (s) => d().setSetting(KEY, JSON.stringify(s));
const ACTIVE = ['ready', 'running', 'failed'];
const isActive = (s) => !!s && ACTIVE.includes(s.status) && process.env.PAPER_TEST !== 'off';
const isMine = (t) => t.setup === SETUP;
const sentAt = (t) => Number(t.placed_at) || Number(t.opened_at) || 0; // when its order went out (an order found again later is journaled later)
const num = (v) => { const n = Number(v); return v == null || v === '' || !isFinite(n) ? null : n; };
const usd = (v) => `${v < 0 ? '-' : '+'}$${Math.abs(v).toFixed(2)}`;
const when = (ms) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// --- who may trade ----------------------------------------------------------------------------------------------------
// Why an automatic order can't go out because of the test ('' = it can). `strategy` = what is asking.
async function gate(symbol, strategy = '', get = undefined) {
  const s = await load(get);
  if (strategy === STRATEGY) return s && s.status === 'failed' ? `T.A.L.O.N. is running no trades: the ${NAME} test failed and waits for Mr. Burrus` : '';
  if (!isActive(s)) return '';
  return s.status === 'failed' ? `T.A.L.O.N. is running no trades: the ${NAME} test failed and waits for Mr. Burrus ([PAPER_TEST_END] on his words lets his other strategies trade again)` : `T.A.L.O.N. is running the ${NAME} test on demo, so nothing else of his trades until it ends`;
}
// For the "he is back on" receipts: what really trades now. '' = no test.
async function onNote(get = undefined) {
  const s = await load(get);
  if (!isActive(s)) return '';
  return s.status === 'failed' ? ` BUT NOTHING TRADES YET: the ${NAME} demo test failed and holds everything. Tell Mr. Burrus that, and ask him once whether to end the test; on his yes, [PAPER_TEST_END].`
    : ` While the ${NAME} demo test runs, ONLY that strategy on the Nasdaq trades, on demo. Every other market and strategy waits until the test ends ([PAPER_TEST_END] on his words). Say it that way, not that everything trades.`;
}
const active = async (get = undefined) => isActive(await load(get));

// Once, at boot: the strategy goes on the Nasdaq and the test waits at 0 of 30. Nothing trades until T.A.L.O.N. is switched on.
async function seed() {
  if (process.env.PAPER_TEST === 'off') return { skipped: 'PAPER_TEST=off' };
  if (await load()) return { skipped: 'already set' };
  return inLine(seedNow);
}
// What the Nasdaq was on before (a first try that got half way must not remember itself).
const old = (c) => (c && c.base && c.base !== STRATEGY ? c : null);
async function seedNow() {
  if (await load()) return { skipped: 'already set' };
  const cfg = parse(await d().getSetting('talon_strategies', '{}'), {});
  await d().setSetting('talon_strategies', JSON.stringify({ ...cfg, [MARKET]: { base: STRATEGY, windows: [] } }));
  await d().sw.cancelLimits().catch((e) => console.error(`talon paper failed: resting limits: ${e.message}`)); // nothing left waiting from the other desks
  await save({ strategy: STRATEGY, market: MARKET, status: 'ready', readyAt: d().now(), startedAt: null, verdicts: [], told: 0, was: old(cfg[MARKET]) });
  const back = parse(await d().getSetting('talon_strategies', '{}'), {});
  if ((back[MARKET] || {}).base !== STRATEGY) throw new Error('the strategy setting did not save');
  console.log(`talon paper: ${NAME} set on ${MARKET}, test ready at 0 of ${RULE.target}`);
  return { ready: true };
}

// Set up and in charge of its market? Asked by the 5-minute loop before anything else may trade: a boot with the database down
// sets it up here instead, and a lost or changed row for the Nasdaq is put back, so the old playbook never takes over quietly.
// ensureNow is for what already runs in the line: waiting for the line from inside it would wait forever.
const ensure = () => inLine(ensureNow);
async function ensureNow() {
  if (process.env.PAPER_TEST === 'off') return false;
  if (!(await load())) await seedNow();
  if (!(await active())) return false;
  const raw = await d().getSetting('talon_strategies', '{}');
  let cfg; try { cfg = parse(raw, {}); } catch { cfg = {}; }
  if ((cfg[MARKET] || {}).base !== STRATEGY || ((cfg[MARKET] || {}).windows || []).length) {
    await d().setSetting('talon_strategies', JSON.stringify({ ...cfg, [MARKET]: { base: STRATEGY, windows: [] } }));
    console.error(`talon paper failed: the Nasdaq's strategy setting was missing or changed during the test; put back on ${NAME}`);
  }
  return true;
}

// --- history ---------------------------------------------------------------------------------------------------------
// The last sessions' opens and 5m closes, merged with what was saved, so a short broker history still adds up over days.
function wantedDays(day, n = 16) {
  const out = [], [y, m, dd] = day.split('-').map(Number);
  for (let t = Date.UTC(y, m - 1, dd) - 864e5; out.length < n; t -= 864e5) { const x = new Date(t).toISOString().slice(0, 10); if (N.fullSession(x)) out.push(x); }
  return out.reverse();
}
const whole = (s) => s && s.open > 0 && s.close > 0 && Object.keys(s.at || {}).length >= 74;
let tableMem = null; // { day, table }
let askedAt = 0; // the last time the broker was asked for the missing sessions
async function tableFor(day) {
  if (tableMem && tableMem.day === day) return tableMem.table;
  const days = wantedDays(day);
  let saved = {};
  try { saved = parse(await d().getSetting(SESSIONS, '{}'), {}); } catch { saved = {}; }
  const missing = () => days.filter((x) => !whole(saved[x]));
  if (missing().length && Math.abs(d().now() - askedAt) > 20 * 60e3) {
    askedAt = d().now();
    const take = async (bars, end) => { for (const s of N.sessions(await d().tl.tlHistory(MARKET, '5m', bars, end))) if (s.day < day && whole(s)) saved[s.day] = { open: s.open, close: s.close, at: s.at }; };
    // A month in one go; what the broker refuses or cuts short is asked for again a few days at a time.
    if (missing().length > 2) await take(7600).catch((e) => console.log(`talon paper: a month of candles in one request didn't work (${e.message}); asking in pieces`));
    let tries = 0, err = null;
    for (let i = days.length - 1; i >= 0 && tries < 18; i--) {
      if (whole(saved[days[i]])) continue;
      tries++;
      await take(1200, Date.parse(`${days[i]}T22:00:00Z`)).catch((e) => { err = e; });
    }
    if (err) console.log(`talon paper: some older candles are not there yet (${err.message})`);
    const keep = Object.fromEntries(Object.entries(saved).filter(([k]) => days.includes(k)));
    await d().setSetting(SESSIONS, JSON.stringify(keep));
    saved = keep;
  }
  const list = days.filter((x) => whole(saved[x])).map((x) => ({ day: x, ...saved[x] }));
  // Yesterday's close is part of the band: without the session right before this one there is no band, never an older one's.
  const table = list.length && list[list.length - 1].day === days[days.length - 1] ? N.noiseTable(list, day) : null;
  if (!table) throw new Error(`not enough clean 5-minute history yet (${list.length} of the last ${days.length} sessions, ${N.RULES.sessions} needed including ${days[days.length - 1]})`);
  tableMem = { day, table };
  return table;
}

let asks = 0; // every ask is a new one, never the 20-second-old answer again
// The closed 5m bars up to the candle that closed at `closeMs`. Asked again a few times: it can take the broker a moment.
async function barsAt(closeMs) {
  for (let i = 0; ; i++) {
    const b = (await d().tl.tlHistory(MARKET, '5m', 320 + (asks++ % 40))).filter((x) => Number(x.t) + N.M5 <= closeMs);
    if (b.length && Number(b[b.length - 1].t) + N.M5 === closeMs) return b;
    if (i >= 6) throw Object.assign(new Error(`the ${when(closeMs)} candle has not come from the broker yet`), { late: true });
    await d().wait(3000);
  }
}

// --- one candle --------------------------------------------------------------------------------------------------------
// What the rules say about the candle that closed at `closeMs`. Pure once the bars are in: { sig } or { why }.
function read({ bars, table, closeMs, lastExit = null }) {
  const { day, min } = N.et(closeMs - 1);
  const at = min + 1; // the candle's close, as a clock minute
  if (!N.inWindow(at)) return { why: 'outside 9:45 AM-3 PM ET' };
  const today = bars.map((b, i) => ({ b, i, e: N.et(Number(b.t)) })).filter((x) => x.e.day === day && x.e.min >= N.OPEN);
  const first = today.find((x) => x.e.min === N.OPEN);
  if (!first) return { why: "today's 9:30 candle is missing" };
  const open = Number(first.b.o), i = bars.length - 1, bd = N.band(table, open, at);
  if (!bd) return { why: 'no noise line for this time of day' };
  if (lastExit && !today.some((x) => Number(x.b.t) + N.M5 > lastExit && x.i < i && N.inside(x.b.c, N.band(table, open, x.e.min + 5)))) return { why: 'waiting for a close back inside the band after the last trade', band: bd };
  const sig = N.signalAt(bars, N.indicators(bars), i, bd);
  return sig ? { sig, band: bd } : { why: N.inside(bars[i].c, bd) ? 'inside the noise band' : 'outside the band, but not a clean trend break', band: bd };
}

const mine = async () => (await d().journal.allTrades()).filter(isMine);
let last = null; // the last look, for the status line
// One look at a time: its own clock, the 5-minute loop and [TALON_RUN] never overlap, so no order is handled twice.
let line = Promise.resolve();
const inLine = (fn) => { const run = line.then(fn); line = run.catch(() => {}); return run; };
const manage = () => inLine(manageNow);
const tick = () => inLine(tickNow);

async function tickNow() {
  try {
    await manageNow();
    await ensureNow();
    const s = await load();
    if (!isActive(s) && !(s && (await require('./talonStrategies').active(MARKET)) === STRATEGY)) return { skipped: 'no test' };
    const r = await enter(s);
    if (r.why || r.entered) last = { at: d().now(), what: r.entered ? 'entered a trade' : r.why };
    return r;
  } catch (e) {
    console.error(`talon paper failed: ${e.message}`);
    last = { at: d().now(), what: `couldn't look: ${e.message}` };
    return { error: e.message, late: !!e.late };
  }
}

async function enter(s) {
  const { tl, sw, journal, alerts } = d();
  const now = d().now(), closeMs = Math.floor(now / N.M5) * N.M5, { day, min } = N.et(now);
  if (process.env.PAPER_TEST === 'off') return { why: 'switched off on this server (PAPER_TEST=off)' };
  if ((await require('./talonStrategies').active(MARKET)) !== STRATEGY) return { why: 'the Nasdaq is on another strategy' };
  if (!N.fullSession(day)) return { why: 'not a full New York session today' };
  if (min >= 9 * 60 + 30 && min < N.RULES.from) { await tableFor(day); return { why: 'getting ready for 9:45 AM' }; } // history in hand before the first candle
  if (!N.inWindow(min - (min % 5))) return { why: 'outside 9:45 AM-3 PM ET' };
  if (now - closeMs > FRESH_MS) return { why: 'between candles' };
  if ((await d().getSetting('auto_trade', '0')) !== '1') return { why: 'T.A.L.O.N. is switched off' };
  const off = await sw.blocked(MARKET, { strategy: STRATEGY });
  if (off) return { why: off };
  await tl.tlFollowAccount();
  if (!tl.tlStatus().connected) await tl.tlConnect();
  if (tl.tlStatus().env !== 'demo') return { why: 'he is on the LIVE account; this strategy trades on demo only' };
  if (s && s.status === 'ready') { s.status = 'running'; s.startedAt = now; await save(s); console.log('talon paper: the test is running, 0 of 30'); }

  const slot = parse(await d().getSetting(SLOT, '{}'), {});
  if (slot.sent) return { why: 'an order he sent is still unaccounted for, so no new one' };
  if (slot.closeMs === closeMs) return { skipped: 'this candle was handled' };
  const trades = await mine();
  const today = trades.filter((t) => N.et(sentAt(t)).day === day);
  if (trades.some((t) => t.status === 'open')) return { why: 'a trade is open' };
  if (today.some((t) => t.status === 'unknown' && !t.given_up)) return { why: 'a trade today was never matched to a broker position, so no new one until it is' };
  if (slot.day === day && (slot.rejects || 0) >= 3) return { why: 'the broker refused 3 orders today' };

  const [table, bars] = [await tableFor(day), await barsAt(closeMs)];
  const exits = today.map((t) => num(t.exit_at) || num(t.closed_at)).filter(Boolean);
  if (slot.day === day && slot.skippedAt) exits.push(slot.skippedAt);
  const r = read({ bars, table, closeMs, lastExit: exits.length ? Math.max(...exits) : null });
  if (!r.sig) return { why: r.why };

  if (d().now() - closeMs > 2 * FRESH_MS) return { why: 'the broker was too slow, so the candle got old' };
  const { sig } = r, dir = sig.side === 'buy' ? 1 : -1;
  const base = { closeMs, day, rejects: slot.day === day ? slot.rejects || 0 : 0, skippedAt: slot.day === day ? slot.skippedAt || null : null };
  const q = await tl.tlQuote(MARKET);
  const mid = num(q.mid), atrH = await tl.tlAtr1H(MARKET);
  if (!(mid > 0) || !(num(q.bid) > 0) || !(num(q.ask) > 0)) throw new Error('no Nasdaq price to trade on');
  const dist = Math.max(N.RULES.stopAtr * sig.atr, tl.minStopDist(MARKET, mid, atrH));
  const contract = await tl.tlContractSize(MARKET);
  const lots = tl.riskLots(MARKET, dist, tl.MAX_QTY, contract);
  if (lots == null) {
    await once('nosize', "⚠️ T.A.L.O.N. can't read what a Nasdaq point is worth on the demo account, so he can't size a trade and the test stands still. J.A.R.V.I.S. has to look at it.");
    throw new Error("couldn't read the Nasdaq contract size, so nothing can be sized");
  }
  if (!lots) {
    await d().setSetting(SLOT, JSON.stringify({ ...base, skippedAt: now }));
    await once('wide', `⚠️ T.A.L.O.N. had a real Nasdaq signal in the demo test and couldn't take it: the smallest size (0.01 lot) would lose $${(dist * contract * 0.01).toFixed(0)} at his stop, over the $40 limit. A Nasdaq point is worth $${contract} a lot on this account (the test was built on $10).${contract > 15 ? ' That refuses nearly every trade, so the count will not move until this is decided.' : ' One wide day like this is normal; he only says it once.'}`);
    return { why: tl.tooWideText(MARKET, dist) };
  }
  const { roundPrice } = require('./marketStructure');
  const stop = roundPrice(mid - dir * dist);
  const balance = num((await tl.tlAccountState()).balance);
  const why = `${NAME}: 5m close ${roundPrice(sig.close)} ${dir > 0 ? 'above' : 'below'} the noise line ${roundPrice(dir > 0 ? sig.band.upper : sig.band.lower)}, trend strength ${sig.er.toFixed(2)}. Out at 3:55 PM ET`;
  const row = { symbol: MARKET, side: sig.side, qty: lots, entry: mid, stopLoss: stop, takeProfit: undefined, rationale: why, setup: SETUP, auto: true, setupId: `${MARKET}-${closeMs}-${STRATEGY}`, alert: false,
    extra: { q_bid: num(q.bid), q_ask: num(q.ask), balance_before: balance, usd_per_point: contract, signal_at: closeMs } };
  // Written down before the order goes: this candle is used, and an order whose answer is lost can be found again.
  const intent = { ...base, sent: { at: now, row } };
  await d().setSetting(SLOT, JSON.stringify(intent));
  let o;
  try {
    o = await tl.tlPlaceOrder({ symbol: MARKET, side: sig.side, qty: lots, stopLoss: stop, strategy: STRATEGY, demoOnly: true, zoneGuard: false });
  } catch (e) {
    if (e.halted || e.tooWide) { await d().setSetting(SLOT, JSON.stringify(base)); return { why: e.message }; }
    // No answer is not a refusal: then look for the order. A clear refusal is final, and nothing is looked for (a position
    // Mr. Burrus opened himself in that minute must never be taken for this one).
    if (e.sent && !e.refused) {
      intent.sent = { at: e.sentAt || now, final: 1, row: { ...row, stopLoss: e.stopLoss ?? stop, qty: e.qty ?? lots } }; // what really left
      await d().setSetting(SLOT, JSON.stringify(intent)).catch((x) => console.error(`talon paper failed: ${x.message}`));
      await d().wait(3000);
      const got = await adopt(intent).catch((x) => { console.error(`talon paper failed: looking for the order: ${x.message}`); return null; });
      if (got) return { entered: true, recovered: true };
      console.error(`talon paper failed: no answer to the order (${e.message}); looking for it every 5 minutes`);
      return { error: e.message };
    }
    await d().setSetting(SLOT, JSON.stringify({ ...base, rejects: base.rejects + 1 }));
    alerts.orderRejected({ symbol: MARKET, side: sig.side, error: e.message });
    return { error: e.message };
  }
  await book(intent, { ...o, stopLoss: o.stopLoss ?? stop });
  return { entered: true };
}

// Said to him once per test. Runs inside the line, like every write to the test's state.
async function once(key, text) {
  const s = await load();
  if (!s || (s.said || {})[key]) return;
  await save({ ...s, said: { ...(s.said || {}), [key]: d().now() } });
  tellHim(`talon-paper-${key}`, text);
}
// Can it trade here at all? What the smallest size loses at his stop minimum, read live from the account.
async function sizeCheck() {
  const { tl } = d(), contract = await tl.tlContractSize(MARKET);
  if (!(contract > 0)) return { ok: false, line: "what a Nasdaq point is worth can't be read from the account, so no trade can be sized" };
  const mid = num((await tl.tlQuote(MARKET)).mid);
  if (!(mid > 0)) throw new Error('no Nasdaq price right now');
  const min = tl.minStopDist(MARKET, mid, await tl.tlAtr1H(MARKET).catch(() => 0)), loss = min * contract * 0.01, limit = tl.maxLossFor(MARKET);
  return { ok: loss <= limit, line: `a Nasdaq point is worth $${contract} a lot on this account, so the smallest trade risks $${loss.toFixed(2)} at his minimum stop of ${min.toFixed(0)} points (limit $${limit})${loss <= limit ? '' : ': too much, every trade would be refused'}` };
}

// The order went in: journal it (again next tick if that fails), tell him, forget the intent.
async function book(intent, o) {
  const row = { ...intent.sent.row, qty: o.qty ?? intent.sent.row.qty, stopLoss: o.stopLoss ?? intent.sent.row.stopLoss, orderId: o.orderId, placedAt: intent.sent.at };
  row.extra = { ...row.extra, init_stop: row.stopLoss };
  await d().setSetting(SLOT, JSON.stringify({ ...intent, sent: { ...intent.sent, row, orderId: String(o.orderId) } })).catch((e) => console.error(`talon paper failed: saving the order number: ${e.message}`));
  if ((await d().journal.allTrades()).some((t) => String(t.order_id) === String(o.orderId))) return clearSent(intent);
  try { await d().journal.recordTradeOpen(row); }
  catch (e) { d().journal.journalFailed(e); return; }
  await clearSent(intent);
  const s = await load().catch(() => null), n = s ? (await counted(s)).n : 0;
  d().alerts.tradeOpened({ symbol: MARKET, side: row.side, qty: row.qty, entry: row.entry, stopLoss: row.stopLoss, takeProfit: null, exit: 'out at 3:55 PM ET', rationale: `${row.rationale} (demo test, ${n} of ${RULE.target} measured so far)`, setup: 'strategy' });
  console.log(`talon paper: ${row.side} ${row.qty} ${MARKET} @ ~${row.entry} SL ${row.stopLoss}`);
}
const clearSent = async (x) => { const s = parse(await d().getSetting(SLOT, '{}'), {}); if (s.closeMs === x.closeMs) { delete s.sent; await d().setSetting(SLOT, JSON.stringify(s)); } };

const pidOf = (r) => String(r.position ?? r.positionId ?? r.positionID ?? '');
const rowTime = (r) => { const c = r.createdDate ?? r.lastModified; return Number(c) || Date.parse(c || '') || 0; };
// An order that was sent but never journaled (no answer, a restart in between, a database blip): found in the broker's history.
async function adopt(slot) {
  const sent = slot && slot.sent;
  if (!sent) return false;
  const { tl, journal } = d();
  const all = await journal.allTrades();
  if (sent.orderId && all.some((t) => String(t.order_id) === sent.orderId)) { await clearSent(slot); return true; }
  if (sent.orderId) { await book(slot, { orderId: sent.orderId }); return true; }
  const inst = await tl.tlInstrument(MARKET), known = new Set(all.map((t) => String(t.order_id)));
  // Same side, no bigger than what he sent, made right after he sent it, and with his stop when the broker shows one.
  const hist = await tl.tlOrdersHistory(), hit = hist.filter((r) => String(r.tradableInstrumentId) === String(inst.id) && r.side === sent.row.side && /market/i.test(String(r.type || 'market'))
    && !known.has(String(r.id)) && Number(r.filledQty) > 0 && Number(r.filledQty) <= sent.row.qty + 1e-9 && rowTime(r) - sent.at > -5e3 && rowTime(r) - sent.at < 180e3);
  // Every order of his carries his stop. One without it, or with another, is not his, however well the rest fits.
  if (hit.length) {
    const [positions, resting] = [await tl.tlPositions(), await tl.tlOrders().catch(() => [])];
    const stopOf = (r) => {
      if (Number(r.stopLoss) > 0) return Number(r.stopLoss);
      const p = positions.find((x) => String(x.id) === pidOf(r)), o = p && p.stopLossId && resting.find((x) => String(x.id) === String(p.stopLossId));
      if (o) return Number(o.stopPrice) || Number(o.price) || 0;
      const done = hist.find((x) => /stop/i.test(String(x.type || '')) && pidOf(x) && pidOf(x) === pidOf(r)); // already stopped out
      return done ? Number(done.stopPrice) || Number(done.price) || 0 : 0;
    };
    const ok = hit.filter((r) => Math.abs(stopOf(r) - sent.row.stopLoss) <= sent.row.stopLoss * (sent.final ? 5e-4 : 1e-3));
    hit.splice(0, hit.length, ...ok);
  }
  if (hit.length === 1) { await book(slot, { orderId: hit[0].id, qty: num(hit[0].filledQty) }); return true; }
  if (hit.length > 1) console.error(`talon paper failed: ${hit.length} orders could be the one sent at ${when(sent.at)}; not guessing`);
  // He keeps looking and takes no other trade that day; Mr. Burrus hears once. The next day it is over.
  if (d().now() - sent.at > 30 * 60e3 && !sent.told) {
    await d().setSetting(SLOT, JSON.stringify({ ...slot, sent: { ...sent, told: 1 } }));
    tellHim('talon-paper-lost', `⚠️ T.A.L.O.N. sent a Nasdaq ${sent.row.side} at ${when(sent.at)} ET on demo and the broker never confirmed it${hit.length ? '; more than one position could be his' : ''}. He takes no other trade today. If there is a Nasdaq ${sent.row.side} of ${sent.row.qty} in TradeLocker that you didn't open, close it: he can't do it at 3:55 by himself. Its stop is ${sent.row.stopLoss}.`);
  }
  if (N.et(d().now()).day !== N.et(sent.at).day) await clearSent(slot);
  return false;
}

// --- open and finished trades, on every tick whatever is switched off ------------------------------------------------------
async function manageNow() {
  try { await manageTrades(); }
  finally { await judge().catch((e) => console.error(`talon paper failed: the count: ${e.message}`)); report().catch((e) => console.error(`talon paper failed: report to him: ${e.message}`)); } // never waited for: a slow Telegram must not hold up an exit
}
async function manageTrades() {
  const { tl, journal } = d();
  const slot = parse(await d().getSetting(SLOT, '{}'), {});
  const list = await mine(), now = d().now();
  let open = list.filter((t) => t.status === 'open');
  const lost = list.filter((t) => t.status === 'unknown' && !t.given_up);
  const unpriced = list.filter((t) => t.status === 'closed' && !t.cost_state);
  if ((await tl.tlActiveEnv().catch(() => null)) === 'live') { // its trades are on demo and can't be reached from the live account
    for (const t of (await d().rows('trades')).filter((x) => x.persona === 'talon' && isMine(x) && x.status === 'open' && !x.parked_told)) {
      await d().journal.patchTrade(t.sync_id, { parked_told: 1 });
      tellHim('talon-paper-parked', `⚠️ T.A.L.O.N. is on the live account now, and his demo Nasdaq ${t.side} from the test is still open on demo. It keeps its stop (${t.stop_loss}), but he can't close it at 3:55 from here. Switch him back to demo, or close it in TradeLocker. It won't count in the test.`);
    }
    return;
  }
  if (!slot.sent && !open.length && !lost.length && !unpriced.length) return;
  if (!tl.tlStatus().connected) await tl.tlConnect();
  if (tl.tlStatus().env !== 'demo') return; // its trades are on demo: nothing to see from the live account
  await tl.tlContractSize(MARKET).catch(() => 0); // the journal's P/L needs it, and a restart forgets it
  if (slot.sent) await adopt(slot);
  // Booked as closed with no exit price while the broker still lists it (one empty answer from the broker does that): it is open.
  const blind = unpriced.filter((t) => t.position_id && num(t.exit_price) == null);
  if (blind.length) {
    const ids = new Set((await tl.tlPositions()).map((p) => String(p.id)));
    for (const t of blind.filter((x) => ids.has(String(x.position_id)))) {
      open = [...open, await journal.patchTrade(t.sync_id, { status: 'open', closed_at: null, outcome: null, realized_pl: null, r_multiple: null, closed_by: null, misses: 0, gone: 0 })];
      console.log(`talon paper: #${t.position_id} was booked closed but is still open at the broker; open again`);
    }
  }
  for (const t of lost) await revive(t).catch((e) => console.error(`talon paper failed: matching ${t.sync_id}: ${e.message}`));
  for (const t of open) await timeExit(t).catch(async (e) => {
    console.error(`talon paper failed: 3:55 exit: ${e.message}`);
    tellHim('talon-paper-exit', `⚠️ T.A.L.O.N. couldn't close his demo Nasdaq ${t.side} at 3:55 PM (${String(e.message).slice(0, 160)}). Its stop is still on; he keeps trying every 5 minutes.`);
  });
  for (const t of unpriced) if (now - Number(t.closed_at) > 60e3) await price(t).catch((e) => console.error(`talon paper failed: cost of ${t.sync_id}: ${e.message}`));
}

// The journal gave up on it ("never appeared"): the order's own row in the broker's history says what really happened.
async function revive(t) {
  const { tl, journal } = d();
  const r = (await tl.tlOrdersHistory()).find((x) => String(x.id) === String(t.order_id));
  const pid = r && String(r.position ?? r.positionId ?? r.positionID ?? '');
  if (r && Number(r.filledQty) > 0 && pid) return journal.patchTrade(t.sync_id, { status: 'open', outcome: null, closed_at: null, review: null, misses: 0, position_id: pid, entry_fill: num(r.avgPrice) });
  if (r && !(Number(r.filledQty) > 0) && /cancel|reject|expire/i.test(String(r.status || ''))) return journal.patchTrade(t.sync_id, { given_up: 'the broker never filled it' });
  if (d().now() - Number(t.opened_at) > 3 * 864e5) return journal.patchTrade(t.sync_id, { given_up: 'never found in the broker\'s history' });
}

async function timeExit(t) {
  const { tl, journal } = d();
  const o = N.et(sentAt(t)), n = N.et(d().now());
  if (n.day === o.day && n.min < N.RULES.flat) return;
  const positions = await tl.tlPositions();
  let id = t.position_id;
  if (!id) { // not bound yet: only its own order's row, or the one position it can be
    const hist = await tl.tlOrdersHistory(), own = hist.find((r) => String(r.id) === String(t.order_id));
    id = own ? String(own.position ?? own.positionId ?? own.positionID ?? '') : '';
    if (!id) {
      const all = await journal.allTrades();
      const p = await journal.fuzzyPosition(t, positions, await tl.tlInstrumentsById(), new Set(all.map((x) => x.position_id).filter(Boolean).map(String)), hist);
      id = p ? String(p.id) : '';
    }
    if (!id) throw new Error("his position can't be told apart at the broker");
  }
  if (!positions.some((p) => String(p.id) === String(id))) return; // already gone: the journal books it
  const q = await tl.tlQuote(MARKET).catch(() => null);
  await journal.patchTrade(t.sync_id, { position_id: String(id), closed_by: 'strategy', exit_quote: q ? num(t.side === 'buy' ? q.bid : q.ask) : null, late_exit: n.day !== o.day || n.min >= N.CLOSE ? 1 : null });
  try { await tl.tlClosePosition(id); }
  catch (e) { // gone anyway = the close went through without an answer, or its stop was faster; price() tells which from the fill
    if ((await tl.tlPositions()).some((p) => String(p.id) === String(id))) { if (e.refused) await journal.patchTrade(t.sync_id, { closed_by: null, exit_quote: null }); throw e; }
    return;
  }
  console.log(`talon paper: closed ${t.side} ${MARKET} #${id} at the 3:55 PM exit`);
}

// What a finished trade really cost and made, or why it can't be counted.
async function price(t) {
  const { tl, journal } = d();
  const per = num(t.usd_per_point) * num(t.qty), dir = t.side === 'buy' ? 1 : -1, hist = await tl.tlOrdersHistory();
  // The broker's own rows, read again: they can come minutes after the journal booked the close.
  const own = hist.find((r) => String(r.id) === String(t.order_id)), closer = t.position_id ? journal.pickCloser(hist.filter((r) => pidOf(r) === String(t.position_id)), t.side) : null;
  const fill = num(own && own.avgPrice) || num(t.entry_fill), exit = num(closer && closer.avgPrice) || num(t.exit_price), gross = num(t.realized_pl);
  const out = (why) => journal.patchTrade(t.sync_id, { cost_state: 'left out', left_out: why });
  if (t.bad_fill || (fill > 0 && exit > 0 && Math.abs(exit / fill - 1) > 0.1)) return out('the broker filled it at an impossible price');
  if (fill == null || !(exit > 0) || !(per > 0)) return d().now() - Number(t.closed_at) > 864e5 ? out('its real fill prices never came back from the broker') : null;
  if (t.late_exit) return out('it was closed after its 3:55 PM exit');
  // Only the strategy's own result counts: not one he closed, moved or gave a target, nor one the broker closed for another reason.
  if (t.closed_by && t.closed_by !== 'strategy') return out('Mr. Burrus closed it himself');
  if (num(t.take_profit) || Math.abs(num(t.stop_loss) - num(t.init_stop)) > 1e-6) return out('Mr. Burrus changed its stop or target');
  const atStop = (exit - t.stop_loss) * dir <= 0.15 * Math.abs(fill - t.stop_loss);
  if (t.closed_by !== 'strategy' && !atStop) return out('something other than its stop or its 3:55 exit closed it');
  const real = +((exit - fill) * dir * per).toFixed(2); // from the two real fills, not the journal's estimate
  if (gross == null || Math.abs(gross - real) > 0.05 || num(t.exit_price) !== exit || num(t.entry_fill) !== fill) await journal.patchTrade(t.sync_id, { realized_pl: real, entry_fill: fill, exit_price: exit, outcome: real > 0 ? 'win' : real < 0 ? 'loss' : 'breakeven', r_multiple: +(((exit - fill) * dir) / Math.abs(fill - t.stop_loss)).toFixed(2) });
  const slipIn = t.q_ask > 0 ? (fill - (dir > 0 ? t.q_ask : t.q_bid)) * dir : null;
  const quote = num(t.exit_quote);
  const meant = t.closed_by === 'strategy' && !(atStop && quote != null && Math.abs(exit - quote) > Math.abs(exit - t.stop_loss)) ? quote : num(t.stop_loss);
  const slipOut = meant != null ? (meant - exit) * dir : null;
  // Fees: what the account's balance moved, less what the two fills made. Only when nothing else moved it in between.
  const now = d().now(), opened = sentAt(t);
  const others = (await journal.allTrades()).some((x) => x.sync_id !== t.sync_id && ((Number(x.opened_at) > opened - 60e3) || (Number(x.closed_at) > opened - 60e3)));
  const foreign = others || hist.some((r) => { const p = pidOf(r); return p && p !== String(t.position_id) && Number(r.filledQty) > 0 && Math.max(rowTime(r), Number(r.lastModified) || 0) > opened - 60e3; });
  let fees = null, how = null;
  if (!foreign && num(t.balance_before) != null) {
    const bal = num((await tl.tlAccountState()).balance);
    if (bal != null) { const f = +(real - (bal - t.balance_before)).toFixed(2); if (f >= -0.06 && f <= 5) { fees = Math.max(0, f); how = 'balance'; } }
  }
  if (fees == null) { // the rate the broker charged on trades that could be read cleanly
    const known = (await mine()).filter((x) => x.fee_from === 'balance' && x.qty > 0).map((x) => x.fees / x.qty);
    if (known.length >= 3) { fees = +((known.reduce((a, v) => a + v, 0) / known.length) * t.qty).toFixed(2); how = 'rate'; }
  }
  if (fees == null) return now - Number(t.closed_at) > 864e5 ? out('its commission could not be confirmed') : null;
  const spread = t.q_ask > 0 && t.q_bid > 0 ? (t.q_ask - t.q_bid) * per : 0;
  await journal.patchTrade(t.sync_id, { cost_state: 'measured', fees, fee_from: how, spread_usd: +spread.toFixed(2), slippage_usd: +(((slipIn || 0) + (slipOut || 0)) * per).toFixed(2), net_pl: +(real - fees).toFixed(2) });
}

// --- the count -----------------------------------------------------------------------------------------------------------
async function counted(s) {
  const all = (await mine()).filter((t) => Number(t.opened_at) >= Number(s.startedAt || 0) && s.startedAt);
  const ok = all.filter((t) => t.cost_state === 'measured').sort((a, b) => a.opened_at - b.opened_at);
  const nets = ok.map((t) => Number(t.net_pl)), sum = (a) => a.reduce((x, y) => x + y, 0);
  const cost = ok.map((t) => Number(t.fees || 0) + Number(t.spread_usd || 0) + Number(t.slippage_usd || 0));
  let eq = 0, pk = 0, dd = 0; for (const v of nets) { eq += v; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  const win = nets.filter((v) => v > 0), lossSum = -sum(nets.filter((v) => v <= 0));
  const left = all.filter((t) => t.cost_state === 'left out' || t.given_up);
  return { n: ok.length, net: +sum(nets).toFixed(2), wins: win.length, losses: nets.length - win.length, best: win.length ? Math.max(...win) : 0, pf: lossSum > 0 ? +(sum(win) / lossSum).toFixed(2) : null, drop: +dd.toFixed(2),
    costs: +sum(cost).toFixed(2), avgCost: ok.length ? sum(cost) / ok.length : 0, fees: +sum(ok.map((t) => Number(t.fees || 0))).toFixed(2),
    open: all.filter((t) => t.status === 'open').length, waiting: all.filter((t) => t.status === 'closed' && !t.cost_state).length + all.filter((t) => t.status === 'unknown' && !t.given_up).length,
    left: left.map((t) => ({ at: t.opened_at, why: t.left_out || t.given_up })), leftNet: +sum(left.map((t) => Number(t.realized_pl) || 0).filter((v) => Math.abs(v) < 100)).toFixed(2) };
}
// A.T.L.A.S.'s verdict. Pure.
function verdict(c) {
  const dearer = c.avgCost - RULE.modelCost;
  if (c.net <= RULE.failNet) return { v: 'FAIL', why: `down $${Math.abs(c.net).toFixed(2)}, past the $${-RULE.failNet} line` };
  if (dearer >= RULE.costOver) return { v: 'FAIL', why: `real costs ran $${dearer.toFixed(2)} a trade above the backtest, which is the whole edge` };
  if (c.net > 0 && c.net - c.best > 0) return { v: 'PASS', why: 'ahead after costs, and still ahead without the best trade' };
  return { v: 'NOT ENOUGH', why: c.net > 0 ? 'ahead, but only because of one trade' : `${usd(c.net)}, inside the lines` };
}
const say = (c) => `${c.n} trades measured: ${c.wins} won, ${c.losses} lost, **${usd(c.net)} after costs** (costs $${c.costs.toFixed(2)}, worst drop $${c.drop.toFixed(2)}${c.pf != null ? `, profit factor ${c.pf}` : ''})${c.left.length ? `. Left out: ${c.left.length} (${[...new Set(c.left.map((x) => x.why))].join('; ')})` : ''}`;
async function judge() {
  const s = await load();
  if (!s || s.status !== 'running') return;
  const c = await counted(s);
  const note = async (text) => { s.outbox = [...(s.outbox || []), { text, tries: 0, next: 0 }]; await save(s); }; // sent by report(), and again until it went out
  if (c.net + c.leftNet <= RULE.stopNet) {
    s.status = 'failed'; s.verdicts.push({ at: d().now(), n: c.n, v: 'STOPPED', net: c.net });
    return note(`🛑 **T.A.L.O.N. → A.R.A.: I stopped the ${NAME} test early.** It is down past $${-RULE.stopNet}, A.T.L.A.S.'s line. ${say(c)}. No new trades from me until Mr. Burrus decides what is next. It was all demo money.`);
  }
  const mark = Math.floor(c.n / RULE.every) * RULE.every;
  if (mark <= (s.told || 0) || !mark) return;
  s.told = mark;
  let text = `📊 **T.A.L.O.N. → A.R.A.: demo test, ${c.n < RULE.target ? `${c.n} of ${RULE.target}` : `${c.n} trades in`}.** ${NAME}: ${say(c)}.`;
  if (mark === RULE.target || mark === RULE.next) {
    const v = verdict(c); s.verdicts.push({ at: d().now(), n: c.n, v: v.v, net: c.net });
    text += `\n**Verdict by A.T.L.A.S.'s lines: ${v.v}** (${v.why}).`;
    if (v.v === 'FAIL') { s.status = 'failed'; text += ' I take no new trades until Mr. Burrus decides.'; }
    else if (v.v === 'PASS') text += ' It stays on demo; going live is Mr. Burrus\'s call, and the size gets looked at first.';
    else text += mark === RULE.target ? ` It keeps running on demo to ${RULE.next} trades, same rules.` : ' It keeps running on demo until Mr. Burrus says otherwise.';
  }
  return note(text);
}
// His reports, outside the line above: one at a time, 3 minutes at most, a failed one again after 30 minutes as text only.
let sending = false;
async function report() {
  if (sending) return;
  sending = true;
  try {
    for (const m of ((await load()) || {}).outbox || []) {
      if ((m.next || 0) > d().now()) return;
      // Written down first, so a restart or a hang in the middle waits its 30 minutes too.
      await box((o) => o.map((x) => (x.text === m.text ? { ...x, tries: (x.tries || 0) + 1, next: d().now() + 30 * 60e3 } : x)));
      const go = d().alerts.sendFromAra(m.text, m.text, m.tries ? { from: 'talon', alert: true } : { from: 'talon', report: true });
      let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('Telegram took over 3 minutes')), 180e3); });
      const ok = await Promise.race([Promise.resolve(go), late]).catch((e) => { console.error(`talon paper failed: report to him: ${e.message}`); return false; }).finally(() => clearTimeout(timer));
      if (!ok) return;
      await box((o) => o.filter((x) => x.text !== m.text));
    }
  } finally { sending = false; }
}
const box = (fn) => inLine(async () => { const s = await load(); if (s) { s.outbox = fn(s.outbox || []); await save(s); } });

// --- what the personas see -------------------------------------------------------------------------------------------------
async function shortLine(get = undefined) {
  const s = await load(get).catch(() => null);
  if (!isActive(s)) return '';
  const c = await counted(s).catch(() => null);
  const n = c ? `${c.n} of ${RULE.target} trades measured, ${usd(c.net)} after costs` : 'count unreadable right now';
  return `demo test of the ${NAME} strategy: ${s.status === 'ready' ? `ready at 0 of ${RULE.target}, starts when he is switched on` : s.status === 'failed' ? `FAILED (${n}), no trades until Mr. Burrus decides` : n}; nothing else of his trades while it is on`;
}
async function statusText() {
  const s = await load();
  if (!s) return 'PAPER_TEST: no test is set up.';
  const c = await counted(s), env = await d().tl.tlActiveEnv().catch(() => null), halted = await d().sw.isHalted();
  const L = [`PAPER_TEST: ${NAME} on the Nasdaq (strategy "${STRATEGY}"), ${s.status.toUpperCase()}${s.startedAt ? ` since ${when(s.startedAt)} ET` : ''}. ${s.status === 'ended' ? '' : `T.A.L.O.N. is ${halted ? 'OFF' : 'ON'}, on the ${env === 'demo' ? 'DEMO account' : env ? 'LIVE account, where this strategy never trades' : 'account: couldn\'t read which'}.`}`,
    `Count: ${say(c)}. Target ${RULE.target}.${c.open ? ` ${c.open} open now.` : ''}${c.waiting ? ` ${c.waiting} finished, cost still being confirmed.` : ''}`];
  for (const v of s.verdicts || []) L.push(`Verdict at ${v.n}: ${v.v} (${usd(v.net)}).`);
  if (isActive(s)) L.push(await tableFor(N.et(d().now()).day).then((x) => `Price history: ready (${N.RULES.sessions} sessions up to ${x.prevDay}).`, (e) => `Price history: NOT ready, so no trade yet: ${e.message}.`));
  if (isActive(s)) L.push(await sizeCheck().then((x) => `Size: ${x.line}.`, (e) => `Size: couldn't be checked (${e.message}).`));
  if (last) L.push(`Last look ${when(last.at)} ET: ${last.what}.`);
  if (s.status === 'ready') L.push('It has not started: [PAPER_TEST_START] switches T.A.L.O.N. on for it (once, on Mr. Burrus\'s standing order of December 26).');
  L.push('Backtest 2020-2026 with the same code: 949 trades, +$1,955 at his size, profit factor 1.27, about 2.6 trades a week, worst drop $456. 30 trades take about 12 weeks.');
  return L.join('\n');
}

// On his standing order of 2026-12-26 ("turn him on… to measure how he does"): once, for this test, on demo only. After that, on
// and off are his words again ([TRADING_ON] / [TRADING_OFF]).
async function start() {
  const { tl, sw } = d(), s = await load();
  if (!s) { if (process.env.PAPER_TEST === 'off') return 'PAPER_TEST: switched off on this server.'; await seedNow(); return start(); }
  if (s.status !== 'ready' || s.usedStart) return `PAPER_TEST: not started again. It was already started once${await sw.isHalted() ? ', and T.A.L.O.N. is switched off now: only Mr. Burrus\'s own words turn him back on ([TRADING_ON])' : ' and T.A.L.O.N. is on'}.\n${await statusText()}`;
  await tl.tlFollowAccount().catch(() => {});
  const env = await tl.tlActiveEnv();
  if (env !== 'demo') return `PAPER_TEST: NOT started. T.A.L.O.N. is on ${env === 'live' ? 'the LIVE account' : 'an account I could not read'}, and this test is demo only. [TRADE_ACCOUNT: demo] first.`;
  if ((await sw.haltedMarkets())[MARKET]) return 'PAPER_TEST: NOT started. Mr. Burrus switched T.A.L.O.N. off on the Nasdaq; he has to say to turn it back on.';
  if ((await require('./talonStrategies').active(MARKET)) !== STRATEGY) return `PAPER_TEST: NOT started. The Nasdaq is on another strategy now; [TALON_STRATEGY: nasdaq | ${STRATEGY}] on Mr. Burrus's words first.`;
  const offAt = parse(await d().getSetting('talon_halt_at', '{}'), {}).at || 0;
  if (await sw.isHalted() && offAt > s.readyAt) return `PAPER_TEST: NOT started. T.A.L.O.N. was switched off at ${when(offAt)} ET, after this test was set up, and that newer word wins. Mr. Burrus has to say to turn him on ([TRADING_ON]); that starts the test too.`;
  const size = await sizeCheck().catch((e) => ({ ok: true, line: `couldn't be checked yet (${e.message})` }));
  if (!size.ok) return `PAPER_TEST: NOT started, and T.A.L.O.N. stays off: ${size.line}. The count would sit at 0. Tell Mr. Burrus in plain words. The one start is not used up.`;
  const before = { ...s };
  Object.assign(s, { usedStart: d().now(), status: 'running', startedAt: d().now() });
  await save(s);
  try { await sw.on(); await sw.cancelLimits().catch((e) => console.error(`talon paper failed: resting limits: ${e.message}`)); }
  catch (e) { await save(before); throw new Error(`T.A.L.O.N. could not be switched on (${e.message}); nothing started, try again`); }
  let ready = '';
  try { await tableFor(N.et(d().now()).day); ready = 'Its price history is loaded.'; } catch (e) { ready = `One thing to watch: ${e.message}. It takes no trade until that is in.`; }
  return `PAPER_TEST: ✓ T.A.L.O.N. is ON, demo account only, trading only the ${NAME} strategy. Count: 0 of ${RULE.target}. ${ready} Size: ${size.line}. He looks at every 5-minute candle 9:45 AM-3 PM ET on full market days and is out by 3:55 PM; expect about 2 or 3 trades a week, so quiet days are normal.`;
}
async function end(asked, context = '') {
  const s = await load();
  if (!isActive(s)) return 'PAPER_TEST: no test is running.';
  if (!(await require('./intentJudge').orders('paper test', asked, "end T.A.L.O.N.'s demo test of the Nasdaq strategy, so his other strategies can trade again (a yes to being asked whether to end it counts)", { context: context ? `What was said just before (the question he is answering may be in it):\n${String(context).slice(-1500)}` : '' }))) return 'PAPER_TEST: not ended. Only Mr. Burrus\'s own words end the test.';
  s.status = 'ended'; s.endedAt = d().now(); await save(s);
  const cfg = parse(await d().getSetting('talon_strategies', '{}'), {});
  cfg[MARKET] = old(s.was) || { base: 'playbook', windows: [] };
  await d().setSetting('talon_strategies', JSON.stringify(cfg));
  return `PAPER_TEST: ✓ ended at ${(await counted(s)).n} trades. T.A.L.O.N.'s other strategies can trade again${await d().sw.isHalted() ? ' once he is switched on' : ' from his next cycle'}. An open test trade still closes at 3:55 PM.`;
}
const TAGS = new Set(['PAPER_TEST', 'PAPER_TEST_START', 'PAPER_TEST_END']);
async function tag(name, { asked = '', persona = '', context = '' } = {}) {
  if (name === 'PAPER_TEST_START') return ['ara', 'jarvis'].includes(persona) ? inLine(start) : 'PAPER_TEST: only A.R.A. or J.A.R.V.I.S. start it. Nothing changed.';
  if (name === 'PAPER_TEST_END') return inLine(() => end(asked, context));
  return statusText();
}
const WHO = new Set(['ara', 'jarvis', 'atlas', 'talon']);
const TOOLS = ` - [PAPER_TEST] — T.A.L.O.N.'s demo test of the Nasdaq noise-band strategy: where it stands of 30 trades, won and lost, net after real costs, the verdict. Read it before saying anything about how the test is going. [PAPER_TEST_START] (A.R.A., J.A.R.V.I.S.) switches him on for it, once, on Mr. Burrus's order of December 26. [PAPER_TEST_END] only on his words. While it runs nothing else of T.A.L.O.N.'s trades, and never on a live account.`;

module.exports = { STRATEGY, MARKET, SETUP, NAME, RULE, TAGS, WHO, TOOLS, seed, ensure, gate, onNote, active, tick, manage, read, tableFor, wantedDays, counted, verdict, report, start, end, tag, statusText, shortLine, load, isMine,
  _setDeps: (x) => { deps = x; }, _reset: () => { tableMem = null; askedAt = 0; last = null; sending = false; } };
