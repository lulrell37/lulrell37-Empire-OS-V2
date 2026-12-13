// 8:30 data desk: timing, fast source, every market, sizing. No network, no database.
// node server/scripts/test-econ-desk.js
const assert = require('assert');
process.env.ECON_PRICE = 'off'; // the report tests below never touch TradeLocker; the price desk is tested at the end with injected reads
const store = require('../syncStore');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
const sentAlerts = [];
require('../talonAlerts').araNote = (t) => { sentAlerts.push(t); };
const econ = require('../econData');
const nw = require('../newsWire');
const tl = require('../tradeLocker');
// The fixtures are dated 2026-12-04; pin the desk's "today" so the test doesn't depend on the real date.
for (const fn of ['runEconDesk', 'runEconWindow', 'prefetchEconForecasts']) { const orig = nw[fn]; nw[fn] = (d = {}) => orig({ today: '2026-12-04', ...d }); }

// ET wall clock -> Date (Dec 2026 = EST, UTC-5; Jul 2026 = EDT, UTC-4)
const at = (h, m, s = 0, day = '2026-12-04', off = 5) => new Date(`${day}T${String(h + off).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}Z`);
const reset = () => { for (const k of Object.keys(settings)) delete settings[k]; sentAlerts.length = 0; Object.assign(nw._econState, { day: '', forecasts: null, claudeAt: 0, claudeN: 0, running: false }); };

// Calendar feed rows (Forex Factory shape) and BLS series.
const cal = (rows) => rows.map(([title, forecast, date = '2026-12-04T08:30:00-05:00', country = 'USD']) => ({ title, country, date, impact: 'High', forecast, previous: '' }));
const jobsFeed = cal([['Non-Farm Employment Change', '92K'], ['Unemployment Rate', '4.1%'], ['Average Hourly Earnings m/m', '0.3%']]);
const cpiFeed = cal([['CPI m/m', '0.2%'], ['Core CPI m/m', '0.2%']]);
const series = (id, rows) => ({ seriesID: id, data: rows.map(([y, m, v], i) => ({ year: String(y), period: `M${String(m).padStart(2, '0')}`, value: String(v), ...(i === 0 ? { latest: 'true' } : {}) })) });
const blsFor = (map) => async (ids) => Object.fromEntries(ids.filter((i) => map[i]).map((i) => [i, map[i]]));
// November data (published in December): CPI up 0.5% vs 0.2% forecast = hot.
const hotCpi = { CUSR0000SA0: series('CUSR0000SA0', [[2026, 11, 100.5], [2026, 10, 100]]), CUSR0000SA0L1E: series('CUSR0000SA0L1E', [[2026, 11, 100.4], [2026, 10, 100]]) };
const staleCpi = { CUSR0000SA0: series('CUSR0000SA0', [[2026, 10, 100], [2026, 9, 99.8]]), CUSR0000SA0L1E: series('CUSR0000SA0L1E', [[2026, 10, 100], [2026, 9, 99.8]]) };
const loadFeed = (rows) => async (day) => econ.loadForecasts(day, async () => rows);

(async () => {
  // --- helpers ---
  assert.strictEqual(econ.parseNum('92K'), 92); assert.strictEqual(econ.parseNum('0.3%'), 0.3); assert.strictEqual(econ.parseNum(''), null);
  assert.strictEqual(econ.inWindow(at(8, 29, 59)), false);
  assert.strictEqual(econ.inWindow(at(8, 30, 0)), true);
  assert.strictEqual(econ.inWindow(at(8, 39, 59)), true);
  assert.strictEqual(econ.inWindow(at(8, 40, 0)), false);
  assert.strictEqual(econ.inWindow(at(8, 35, 0, '2026-12-05')), false, 'Saturday');
  assert.strictEqual(econ.inWindow(at(8, 30, 0, '2026-07-15', 4)), true, 'EDT: the window follows the ET clock, not UTC');
  assert.strictEqual(econ.inWindow(at(7, 30, 0, '2026-07-15', 4)), false);

  // --- a hot CPI: every market gets its call ---
  let placed;
  const handoff = async (impacts) => { placed = impacts; return { placed: impacts.map((i) => i.symbol), skipped: {} }; };
  reset();
  let r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(r.release, true); assert.match(r.source, /BLS/);
  const side = Object.fromEntries(placed.map((i) => [i.symbol, i.side]));
  assert.deepStrictEqual(side, { XAUUSD: 'sell', EURUSD: 'sell', GBPUSD: 'sell', USDJPY: 'buy', NAS100: 'sell', BTCUSD: 'sell' }, 'hot CPI + core: gold, EUR, GBP, Nasdaq sell; USD/JPY buy; strong enough for Bitcoin');
  assert.strictEqual(settings.wire_830_date, '2026-12-04');
  assert.ok(/BLS/.test(sentAlerts[0]) && /USDJPY/.test(sentAlerts[0]) && /BTCUSD/.test(sentAlerts[0]), 'alert names the source and every market');
  // already handled (a restart or a second tick) -> never trades twice
  placed = null;
  assert.deepStrictEqual(await nw.runEconDesk({ now: at(8, 30, 32), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(hotCpi), handoff }), { skipped: 'already handled today' });
  assert.strictEqual(placed, null);

  // --- soft number is the reverse ---
  reset();
  const softCpi = { CUSR0000SA0: series('CUSR0000SA0', [[2026, 11, 100], [2026, 10, 100]]), CUSR0000SA0L1E: series('CUSR0000SA0L1E', [[2026, 11, 100], [2026, 10, 100]]) };
  await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(softCpi), handoff });
  assert.deepStrictEqual(Object.fromEntries(placed.map((i) => [i.symbol, i.side])), { XAUUSD: 'buy', EURUSD: 'buy', GBPUSD: 'buy', USDJPY: 'sell', NAS100: 'buy', BTCUSD: 'buy' });

  // medium surprise (headline CPI only): every market but Bitcoin
  reset();
  const medCpi = { CUSR0000SA0: series('CUSR0000SA0', [[2026, 11, 100.5], [2026, 10, 100]]) };
  await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cal([['CPI m/m', '0.2%']])), fetchBls: blsFor(medCpi), handoff });
  assert.deepStrictEqual(placed.map((i) => i.symbol).sort(), ['EURUSD', 'GBPUSD', 'NAS100', 'USDJPY', 'XAUUSD'], 'Bitcoin only on a strong surprise');

  // --- in line: no trades ---
  reset(); placed = null;
  const okCpi = { CUSR0000SA0: series('CUSR0000SA0', [[2026, 11, 100.2], [2026, 10, 100]]), CUSR0000SA0L1E: series('CUSR0000SA0L1E', [[2026, 11, 100.2], [2026, 10, 100]]) };
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(r.release, true); assert.strictEqual(placed, null, 'in line = nothing handed over');

  // --- jobs: payrolls strong, unemployment lower, wages hot -> USD up, with Bitcoin a medium call only on a strong surprise ---
  reset();
  const jobs = { CES0000000001: series('CES0000000001', [[2026, 11, 20300], [2026, 10, 20100]]), LNS14000000: series('LNS14000000', [[2026, 11, 3.8], [2026, 10, 4.1]]), CES0500000003: series('CES0500000003', [[2026, 11, 101], [2026, 10, 100]]) };
  r = await nw.runEconDesk({ now: at(8, 30, 1), loadForecasts: loadFeed(jobsFeed), fetchBls: blsFor(jobs), handoff });
  assert.strictEqual(r.conviction, 'high');
  assert.strictEqual(placed.find((i) => i.symbol === 'BTCUSD').side, 'sell', 'a strong surprise: Bitcoin sells too');

  // --- not out yet (BLS still showing last month): pending, nothing set, no Claude before 90 s ---
  reset(); let claudeCalls = 0;
  const claudeRead = async () => { claudeCalls++; return { pending: true }; };
  r = await nw.runEconDesk({ now: at(8, 30, 0), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(staleCpi), handoff, claudeRead });
  assert.deepStrictEqual(r, { pending: true }); assert.strictEqual(claudeCalls, 0); assert.strictEqual(settings.wire_830_date, undefined);

  // --- a source that is down: falls back to the web read and says so ---
  reset(); placed = null;
  const down = async () => { throw new Error('BLS 503'); };
  const web = async () => ({ reports: 'Initial jobless claims', numbers: '260K vs 225K', side: 'buy', conviction: 'high', reason: 'claims jumped' });
  const cpiAndClaims = cal([['CPI m/m', '0.2%'], ['Unemployment Claims', '225K']]);
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cpiAndClaims), fetchBls: down, handoff, claudeRead: web });
  assert.strictEqual(r.release, true); assert.match(r.source, /web search/); assert.match(sentAlerts[0], /web search/);
  assert.strictEqual(placed.find((i) => i.symbol === 'XAUUSD').side, 'buy', 'soft claims: gold buy');

  // --- calendar down: web read ---
  reset(); placed = null;
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: async () => { throw new Error('feed down'); }, fetchBls: down, handoff, claudeRead: web });
  assert.strictEqual(r.release, true); assert.match(r.source, /web search/);

  // --- no 8:30 release (holiday, or the release is at 10:00) ---
  reset(); placed = null;
  const tenAm = cal([['ISM Services PMI', '52', '2026-12-04T10:00:00-05:00'], ['Retail Sales m/m', '0.3%', '2026-12-04T10:00:00-05:00']]);
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(tenAm), fetchBls: down, handoff, claudeRead: web });
  assert.strictEqual(r.release, false); assert.strictEqual(placed, null); assert.strictEqual(settings.wire_830_date, '2026-12-04');
  // a feed with nothing for today at all is a feed problem, not a holiday: web read
  reset();
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(cal([['CPI m/m', '0.2%', '2026-12-09T08:30:00-05:00']])), fetchBls: down, handoff, claudeRead: web });
  assert.strictEqual(r.release, true);

  // --- mixed signals: net zero -> nothing ---
  reset(); placed = null;
  const mixed = { CES0000000001: series('CES0000000001', [[2026, 11, 20300], [2026, 10, 20100]]), LNS14000000: series('LNS14000000', [[2026, 11, 4.1], [2026, 10, 4.1]]), CUSR0000SA0: series('CUSR0000SA0', [[2026, 11, 100], [2026, 10, 100]]) };
  const mixedFeed = cal([['Non-Farm Employment Change', '92K'], ['CPI m/m', '0.2%']]);
  r = await nw.runEconDesk({ now: at(8, 30, 2), loadForecasts: loadFeed(mixedFeed), fetchBls: blsFor(mixed), handoff });
  assert.strictEqual(r.usd, 'none'); assert.strictEqual(placed, null);

  // --- a halted market / the day stop: reported as not placed ---
  reset();
  const sw = require('../talonSwitch');
  const realHalt = sw.haltedMarkets; sw.haltedMarkets = async () => ({ EURUSD: true });
  const tlm = require('../tradeLocker');
  const origStatus = tlm.tlStatus;
  // real handoff, trading blocked outright (two-loss day stop): everything skipped with the reason
  const realBlocked = sw.blocked; sw.blocked = async () => 'two losing trades today, done for the day';
  const out = await nw.newsTradeHandoff([{ symbol: 'EURUSD', side: 'sell', confidence: 'high', thesis: 't' }, { symbol: 'XAUUSD', side: 'sell', confidence: 'high', thesis: 't' }]);
  assert.strictEqual(out.skipped.EURUSD, 'that market is switched off');
  assert.match(out.skipped.XAUUSD, /two losing trades/); assert.deepStrictEqual(out.placed, []);
  sw.haltedMarkets = realHalt; sw.blocked = realBlocked;

  // --- the 8:30:00 / 30 s / 8:40 loop ---
  const mkClock = (start) => { let t = start.getTime(); return { nowFn: () => new Date(t), sleep: async (ms) => { t += ms; } }; };
  reset(); let reads = [];
  let clock = mkClock(at(8, 30, 0));
  let res = await nw.runEconWindow({ ...clock, loadForecasts: loadFeed(cpiFeed), fetchBls: async (i, t) => { reads.push(clock.nowFn().toISOString().slice(11, 19)); return reads.length >= 3 ? blsFor(hotCpi)(i) : blsFor(staleCpi)(i); }, handoff, claudeRead });
  assert.deepStrictEqual(reads, ['13:30:00', '13:30:30', '13:31:00'], 'first read 8:30:00 sharp, then every 30 s, stopping at a result');
  assert.strictEqual(res.release, true); assert.strictEqual(res.tries, 3);

  // never a result: reads until 8:39:30, stops at 8:40, tells him
  reset(); reads = []; claudeCalls = 0;
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, loadForecasts: loadFeed(cpiFeed), fetchBls: async (i) => { reads.push(clock.nowFn().toISOString().slice(11, 19)); return blsFor(staleCpi)(i); }, handoff, claudeRead });
  assert.strictEqual(reads.length, 20); assert.strictEqual(reads[0], '13:30:00'); assert.strictEqual(reads[19], '13:39:30');
  assert.strictEqual(res.gaveUp, true); assert.ok(sentAlerts.some((a) => /couldn't find the 8:30 numbers by 8:40/.test(a)));
  assert.ok(claudeCalls >= 1 && claudeCalls <= 5, `web read throttled (${claudeCalls})`);

  // restart in the middle: day already handled -> the loop reads once, trades nothing, ends
  reset(); settings.wire_830_date = '2026-12-04'; placed = null;
  clock = mkClock(at(8, 34, 10));
  res = await nw.runEconWindow({ ...clock, loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(placed, null); assert.strictEqual(res.skipped, 'already handled today');
  // outside the window / weekend: no reads
  reset(); res = await nw.runEconWindow({ ...mkClock(at(8, 41, 0)), loadForecasts: loadFeed(cpiFeed), fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(res.gaveUp, true); assert.strictEqual(res.tries, 0);

  // --- the window keeps going after a trade: a second release, other markets (owner 2026-12-04 8:52 AM) ---
  // CPI out at 8:30:00 (hot), jobless claims only at 8:31:00 (soft) -> the desk trades CPI's markets, keeps reading, then handles claims.
  reset(); let batches = [];
  const h2 = async (impacts) => { batches.push(impacts); return { placed: impacts.map((i) => i.symbol), skipped: {} }; };
  let webOut = { pending: true };
  const webRead = async () => webOut;
  const feed2 = cal([['CPI m/m', '0.2%'], ['Unemployment Claims', '225K']]);
  clock = mkClock(at(8, 30, 0)); reads = [];
  const claimsOutAt = at(8, 31, 0).getTime();
  res = await nw.runEconWindow({ ...clock, everyMs: 30000, loadForecasts: loadFeed(feed2), fetchBls: async (i) => blsFor(hotCpi)(i), handoff: h2,
    claudeRead: async () => { reads.push(clock.nowFn().toISOString().slice(11, 19)); return clock.nowFn().getTime() >= claimsOutAt ? { reports: 'Initial jobless claims', numbers: '260K vs 225K', side: 'buy', conviction: 'high', reason: 'claims jumped' } : { pending: true }; } });
  assert.strictEqual(batches.length >= 1, true); assert.ok(batches[0].some((i) => i.symbol === 'XAUUSD' && i.side === 'sell'));
  assert.ok(reads.length >= 1, 'kept reading after the first trade');
  assert.strictEqual(res.release, true); assert.strictEqual(res.done, true, 'both releases handled -> window done');
  // second release flips every market: none of the already-traded markets is doubled or flipped
  const second = batches[1] || [];
  assert.deepStrictEqual(second.map((i) => `${i.symbol} ${i.side}`), ['BTCUSD buy'], 'only the market CPI left untouched trades; gold/EUR/GBP/JPY/NAS are not flipped');
  assert.ok(sentAlerts.some((a) => /already traded on the earlier release/.test(a)), 'alert says why');
  assert.ok(sentAlerts.some((a) => /Still watching until 8:40/.test(a)), 'first alert says it is still watching');

  // a second report that moves markets the first one did not (Bitcoin: medium CPI left it out, strong jobs call it)
  reset(); batches = [];
  const medFeed = cal([['CPI m/m', '0.2%'], ['Non-Farm Employment Change', '92K'], ['Unemployment Rate', '4.1%'], ['Average Hourly Earnings m/m', '0.3%']]);
  const bothBls = { ...medCpi, ...jobs };
  let phase = 0;
  const bls2 = async (ids) => (phase === 0 ? blsFor(medCpi)(ids) : blsFor(bothBls)(ids));
  r = await nw.runEconDesk({ now: at(8, 30, 1), loadForecasts: loadFeed(medFeed), fetchBls: bls2, handoff: h2 });
  assert.strictEqual(r.done, false, 'jobs still due -> not done'); assert.strictEqual(settings.wire_830_date, undefined);
  assert.ok(!batches[0].some((i) => i.symbol === 'BTCUSD'));
  phase = 1;
  r = await nw.runEconDesk({ now: at(8, 30, 31), loadForecasts: loadFeed(medFeed), fetchBls: bls2, handoff: h2 });
  assert.deepStrictEqual(batches[1].map((i) => i.symbol), ['BTCUSD'], 'only the market not yet traded goes in');
  assert.strictEqual(r.done, true); assert.strictEqual(settings.wire_830_date, '2026-12-04');
  // a handled report is never read again: CPI is not in the second BLS request
  let askedIds = null; reset(); batches = []; phase = 0;
  await nw.runEconDesk({ now: at(8, 30, 1), loadForecasts: loadFeed(medFeed), fetchBls: bls2, handoff: h2 });
  await nw.runEconDesk({ now: at(8, 30, 31), loadForecasts: loadFeed(medFeed), fetchBls: async (ids) => { askedIds = ids; return {}; }, handoff: h2 });
  assert.ok(askedIds && !askedIds.includes('CUSR0000SA0'), 'CPI already handled, not asked again');
  // restart mid-window (state saved): CPI is not traded again, jobs still can be
  batches = []; Object.assign(nw._econState, { forecasts: null });
  r = await nw.runEconDesk({ now: at(8, 31, 0), loadForecasts: loadFeed(medFeed), fetchBls: async (ids) => blsFor(bothBls)(ids), handoff: h2 });
  assert.ok(batches.flat().every((i) => i.symbol === 'BTCUSD'), 'after a restart only the new report trades');
  // a window that ends with part handled: tells him what was traded and what never came
  reset(); batches = [];
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, loadForecasts: loadFeed(medFeed), fetchBls: async (ids) => blsFor(medCpi)(ids), handoff: h2, claudeRead });
  assert.strictEqual(res.gaveUp, true);
  assert.ok(sentAlerts.some((a) => /window closed at 8:40/.test(a) && /Never found: Nonfarm payrolls/.test(a)), 'partial day reported');
  assert.strictEqual(settings.wire_830_date, '2026-12-04');

  // --- sizing: $40 is a ceiling, never a target ---
  const loss = (sym, dist, lots, px) => lots * dist * (sym === 'USDJPY' ? 100000 / px : 100000);
  // cap = the order's own 0.02
  assert.strictEqual(tl.sizingCap('EURUSD', 0.02, undefined), 0.02);
  assert.strictEqual(tl.sizingCap('NAS100', 0.02, undefined), 0.02, 'Nasdaq keeps the base size');
  assert.strictEqual(tl.sizingCap('NAS100', 0.02, 5), 5, 'the retired Nasdaq desk still sizes to its own dollars');
  assert.strictEqual(tl.sizingCap('NAS100', 0.02, 500), tl.INDEX_MAX_QTY);
  // small stops stay at 0.02 and lose well under $40
  let lots = tl.riskLots('EURUSD', 0.0020, tl.sizingCap('EURUSD', 0.02), undefined, 1.08);
  assert.strictEqual(lots, 0.02); assert.ok(loss('EURUSD', 0.0020, lots, 1.08) < 40);
  lots = tl.riskLots('NAS100', 100, tl.sizingCap('NAS100', 0.02), 1);
  assert.strictEqual(lots, 0.02); assert.ok(lots * 100 * 1 < 40, 'Nasdaq 100-point stop at 0.02 is not sized up to $40');
  // a wide stop is cut down so the loss is at most $40
  lots = tl.riskLots('EURUSD', 0.0300, tl.sizingCap('EURUSD', 0.02), undefined, 1.08);
  assert.ok(lots < 0.02 && lots > 0 && loss('EURUSD', 0.0300, lots, 1.08) <= 40 + 1e-9, `cut to ${lots}`);
  lots = tl.riskLots('USDJPY', 4, tl.sizingCap('USDJPY', 0.02), undefined, 156);
  assert.ok(loss('USDJPY', 4, lots, 156) <= 40 + 1e-9);
  lots = tl.riskLots('NAS100', 5000, tl.sizingCap('NAS100', 0.02), 1);
  assert.ok(lots === 0 || lots * 5000 <= 40, 'a Nasdaq stop past the ceiling is skipped or cut');
  // gold and Bitcoin unchanged
  assert.strictEqual(tl.riskLots('XAUUSD', 20, 0.02), 0.02); assert.strictEqual(tl.riskLots('XAUUSD', 41, 0.02), 0);
  assert.strictEqual(tl.riskLots('BTCUSD', 3000, 0.02), 0.01);
  // no stop past the ceiling ever gets a bigger size than asked
  for (const sym of ['EURUSD', 'GBPUSD', 'USDJPY', 'NAS100']) for (const d of [0.001, 0.01, 0.1, 1, 10, 100]) {
    const l = tl.riskLots(sym, d, tl.sizingCap(sym, 0.02), sym === 'NAS100' ? 1 : undefined, 100);
    assert.ok(l === null || l <= 0.02, `${sym} ${d}: ${l}`);
  }

  // =====================================================================================================
  // PRICE DESK (owner, 2026-12-11): price is read from an 8:29:30 baseline every 30 s; a real move trades
  // (via a retest watch, never a market order), even when the numbers are in line, and price beats the score.
  // =====================================================================================================
  const ep = require('../econPrice');
  const DAY = '2026-12-04';
  const B0 = { XAUUSD: 2000, EURUSD: 1.08, GBPUSD: 1.27, USDJPY: 150, NAS100: 18000, BTCUSD: 40000 };
  const U0 = { XAUUSD: 0.5, EURUSD: 0.0002, GBPUSD: 0.0002, USDJPY: 0.03, NAS100: 5, BTCUSD: 40 }; // average 1m range
  let px, armed, armBehaviour;
  const setPx = (o = {}) => { px = { ...B0, ...o }; };
  const mkDesk = () => ({
    baseRead: async (sym) => ({ price: B0[sym], unit: U0[sym], atr: U0[sym] * 8 }),
    priceRead: async (sym) => { const v = px[sym]; if (v instanceof Error) throw v; return v; },
    arm: async (a) => { armed.push(a); return armBehaviour ? armBehaviour(a) : { armed: `watching ${a.symbol}`, level: a.price, stop: a.price - 1, target: null }; },
  });
  const priceReset = async () => { reset(); armed = []; armBehaviour = null; setPx(); const d = mkDesk(); await nw.recordEconBaseline({ desk: d, today: DAY, now: at(8, 29, 30) }); return d; };
  const okFeed = loadFeed(cpiFeed);

  // pure maths: bar = 4 x average 1m range; small moves are noise; direction follows the move
  assert.strictEqual(ep.reaction({ price: 100, unit: 1 }, 103).signal, null, '3x an average minute is not enough');
  assert.strictEqual(ep.reaction({ price: 100, unit: 1 }, 104).signal, 'buy');
  assert.strictEqual(ep.reaction({ price: 100, unit: 1 }, 96).signal, 'sell');
  assert.strictEqual(ep.reaction({ price: 100, unit: 1, atr: 20 }, 105).signal, null, 'also must clear 0.35 x the 15m ATR (7)');
  assert.strictEqual(ep.reaction({ price: 100, unit: null }, 130).ok, false, 'no volatility read = no signal, never a guess');
  assert.strictEqual(ep.reaction({ price: 100, unit: 1 }, null).ok, false);
  assert.strictEqual(ep.avgRange([{ t: 0, h: 2, l: 1 }], 1e9), null, 'too few bars -> no volatility');
  assert.match(ep.describe('XAUUSD', { price: 2000 }, ep.reaction({ price: 2000, unit: 0.5 }, 2010)), /2000\.00 -> 2010\.00 \(\+10\.00, \+0\.50%\) rose — a real move/);
  assert.match(ep.describe('XAUUSD', { price: 2000 }, ep.reaction({ price: 2000, unit: 0.5 }, 2000.4)), /inside its normal noise/);

  // baseline is saved before anything trades; a second call keeps it
  let d = await priceReset();
  const bl = JSON.parse(settings.wire_830_baseline);
  assert.strictEqual(bl.day, DAY); assert.strictEqual(bl.prices.XAUUSD.price, 2000); assert.deepStrictEqual(Object.keys(bl.prices).sort(), Object.keys(B0).sort());
  assert.strictEqual((await nw.recordEconBaseline({ desk: d, today: DAY, now: at(8, 29, 31) })).skipped, 'already recorded');
  // a market whose baseline read fails is named, not guessed
  reset(); const badDesk = { ...mkDesk(), baseRead: async (sym) => { if (sym === 'GBPUSD') throw new Error('feed down'); return { price: B0[sym], unit: U0[sym] }; } };
  const rb = await nw.recordEconBaseline({ desk: badDesk, today: DAY, now: at(8, 29, 30) });
  assert.match(rb.failed.GBPUSD, /feed down/); assert.ok(!rb.recorded.includes('GBPUSD'));

  // 1) in-line numbers + a big gold move up = a BUY retest watch on gold (the score alone would have done nothing)
  d = await priceReset(); placed = null; setPx({ XAUUSD: 2006 });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1); assert.strictEqual(armed[0].symbol, 'XAUUSD'); assert.strictEqual(armed[0].side, 'buy');
  assert.strictEqual(placed, null, 'in-line numbers hand nothing over; the desk is not a market order');
  assert.ok(JSON.parse(settings.wire_830_state).placed.includes('XAUUSD'), 'saved as traded');
  assert.ok(sentAlerts.some((a) => /price moved on the release/.test(a) && /XAUUSD: 2000\.00 -> 2006\.00/.test(a) && /no market order/.test(a)), 'the price alert says how far and which way');
  assert.ok(sentAlerts.some((a) => /XAUUSD: PRICE MOVE → BUY retest watch armed/.test(a) && /rose/.test(a)), 'the report alert shows the real reaction, never "no reaction"');
  assert.ok(!sentAlerts.some((a) => /no reaction/i.test(a)));
  const rx = JSON.parse(settings.wire_830_reaction); assert.strictEqual(rx.day, DAY); assert.ok(rx.lines.some((l) => /XAUUSD.*rose/.test(l))); assert.deepStrictEqual(rx.armed, ['XAUUSD'], 'the brief reads this');
  // the next tick (30 s later): price still up, nothing doubled or re-armed
  await nw.runEconDesk({ now: at(8, 30, 32), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1, 'one desk trade per market per day');
  // and a flip the other way on an already-traded market is not traded
  setPx({ XAUUSD: 1990 });
  await nw.runEconDesk({ now: at(8, 31, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1, 'not flipped');

  // 2) numbers say sell (hot CPI), price goes UP: follow price. The report's market order is not placed for gold.
  d = await priceReset(); placed = null; setPx({ XAUUSD: 2007 });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(armed.find((a) => a.symbol === 'XAUUSD').side, 'buy', 'price wins over a hot-CPI sell');
  assert.ok(!placed.some((i) => i.symbol === 'XAUUSD'), 'no sell order against price');
  assert.deepStrictEqual(placed.map((i) => i.symbol).sort(), ['BTCUSD', 'EURUSD', 'GBPUSD', 'NAS100', 'USDJPY'], 'markets with no price move keep the report call');
  assert.match(r.skipped.XAUUSD, /already traded on the price move/.test(r.skipped.XAUUSD) ? /./ : /followed price/);
  assert.ok(sentAlerts.some((a) => /the numbers said SELL; followed price/.test(a)));
  // price agreeing with the numbers also enters on a retest only, never the report's market order
  d = await priceReset(); placed = null; setPx({ XAUUSD: 1993, EURUSD: 1.0795 }); // gold -7 = 14 minutes of range, EUR -0.0005 = 2.5 min
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(armed.find((a) => a.symbol === 'XAUUSD').side, 'sell'); assert.ok(!placed.some((i) => i.symbol === 'XAUUSD'));
  assert.ok(placed.some((i) => i.symbol === 'EURUSD'), 'EUR/USD only drifted: the numbers\' call stands');

  // 3) a small move does not trade, and the alert says so honestly
  d = await priceReset(); placed = null; setPx({ XAUUSD: 2000.9 });
  await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 0); assert.ok(sentAlerts.some((a) => /XAUUSD: no call from the numbers/.test(a) && /inside its normal noise/.test(a)));

  // 4) a bad quote is ignored (an impossible print, a failed read, no volatility), and nothing trades on it
  d = await priceReset(); setPx({ XAUUSD: 7188, EURUSD: new Error('quote refused: impossible price'), GBPUSD: NaN });
  await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 0);
  assert.ok(JSON.parse(settings.wire_830_reaction === undefined ? '{"lines":[]}' : settings.wire_830_reaction).lines.every((l) => !/XAUUSD.*7188.*real move/.test(l)));
  reset(); armed = []; setPx({ XAUUSD: 2050 });
  const noVol = { ...mkDesk(), baseRead: async (sym) => ({ price: B0[sym], unit: null }) };
  await nw.recordEconBaseline({ desk: noVol, today: DAY, now: at(8, 29, 30) });
  await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: { ...noVol, arm: mkDesk().arm }, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 0, 'no volatility read: a 2.5% gold move still does not trade on a guess');

  // 5) the price moves BEFORE the numbers are out: still trades; the report later handles the other markets
  d = await priceReset(); placed = null; setPx({ XAUUSD: 2008, NAS100: 17960 });
  r = await nw.runEconDesk({ now: at(8, 30, 0), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(staleCpi), handoff, claudeRead: async () => ({ pending: true }) });
  assert.strictEqual(r.pending, true); assert.deepStrictEqual(armed.map((a) => `${a.symbol} ${a.side}`).sort(), ['NAS100 sell', 'XAUUSD buy'], 'actuals not out, price already moved: trade');
  assert.strictEqual(r.priceActive, true, 'the loop keeps going');
  assert.strictEqual(settings.wire_830_date, undefined);

  // 6) arming fails: the market is given back, retried, then the attempts run out and it says so (never a market order)
  d = await priceReset(); placed = null; setPx({ XAUUSD: 2006 }); armBehaviour = () => ({ skipped: 'levels call failed' });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.ok(!JSON.parse(settings.wire_830_state).placed.includes('XAUUSD'), 'a failed arm gives the market back');
  assert.ok(!placed.some((i) => i.symbol === 'XAUUSD'), 'no report order for a market price signalled');
  assert.match(r.skipped.XAUUSD, /no retest watch was armed \(levels call failed\)/);
  await nw.runEconDesk({ now: at(8, 30, 32), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  await nw.runEconDesk({ now: at(8, 31, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  await nw.runEconDesk({ now: at(8, 31, 32), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(armed.filter((a) => a.symbol === 'XAUUSD').length, 3, 'at most 3 arming attempts (each can cost a levels call)');
  // arming that throws is caught the same way
  d = await priceReset(); setPx({ XAUUSD: 2006 }); armBehaviour = () => { throw new Error('boom'); };
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.ok(!JSON.parse(settings.wire_830_state || '{"placed":[]}').placed.includes('XAUUSD'));

  // 7) a restart inside the window resumes: baseline and the traded markets come back from the saved state, nothing re-armed
  d = await priceReset(); setPx({ XAUUSD: 2006 });
  await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1);
  Object.assign(nw._econState, { day: '', forecasts: null, claudeAt: 0, claudeN: 0, running: false }); // process restarted
  let baseCalls = 0; const d2 = { ...d, baseRead: async (sym) => { baseCalls++; return { price: B0[sym], unit: U0[sym] }; } };
  await nw.runEconDesk({ now: at(8, 35, 2), today: DAY, desk: d2, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1, 'XAUUSD is not armed twice after a restart'); assert.strictEqual(baseCalls, 0, 'the saved baseline is reused, not re-read mid-window');
  // a restart with NO saved baseline (server was down at 8:29:30): rebuilt from the bars, marked late, still trades
  reset(); armed = []; setPx({ XAUUSD: 2006 }); let lateWhen = null;
  await nw.runEconDesk({ now: at(8, 34, 2), today: DAY, desk: { ...mkDesk(), baseRead: async (sym, nowD) => { lateWhen = nowD; return { price: B0[sym], unit: U0[sym] }; } }, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(JSON.parse(settings.wire_830_baseline).late, true); assert.strictEqual(armed.length, 1);
  // outside the window the price desk never runs
  reset(); armed = []; setPx({ XAUUSD: 2100 });
  const outside = await nw.deskPriceTick({ placed: [], reports: [], web: [] }, at(8, 45, 0), { today: DAY, desk: mkDesk() });
  assert.strictEqual(outside.hasBaseline, false); assert.strictEqual(armed.length, 0);

  // 8) the window loop keeps analyzing every 30 s to 8:40 after the reports are handled, and says how it ended
  d = await priceReset(); placed = null; reads = [];
  let flat = 0; const priceReads = [];
  const loopDesk = { ...d, priceRead: async (sym) => { if (sym === 'XAUUSD') priceReads.push(clock.nowFn().toISOString().slice(11, 19)); return px[sym]; } };
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, today: DAY, desk: loopDesk, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(priceReads.length, 20, 'one price read every 30 s from 8:30:00 to 8:39:30'); assert.strictEqual(priceReads[0], '13:30:00'); assert.strictEqual(priceReads[19], '13:39:30');
  assert.ok(sentAlerts.some((a) => /window closed at 8:40/.test(a) && /Price since the 8:29:30 baseline/.test(a) && /XAUUSD: 2000\.00 -> 2000\.00.*unchanged/.test(a)));
  // once every market has traded the loop stops early
  d = await priceReset(); setPx({ XAUUSD: 2010, EURUSD: 1.0900, GBPUSD: 1.2800, USDJPY: 151, NAS100: 18100, BTCUSD: 41000 });
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(armed.length, 6, 'all six markets moved: six watches, one each'); assert.ok(res.tries <= 2, `stopped early (${res.tries})`);
  // ...but not while a desk watch is still waiting for its rejection: the 30-s loop checks it on every tick to 8:40
  d = await priceReset(); setPx({ XAUUSD: 2010, EURUSD: 1.0900, GBPUSD: 1.2800, USDJPY: 151, NAS100: 18100, BTCUSD: 41000 });
  const wt = []; let waiting = 1;
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, today: DAY, desk: { ...d, watchTick: async (o) => { wt.push(o); }, watching: async () => waiting }, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.strictEqual(wt.length, 20, `the desk watch is checked every 30 s to 8:40 (${wt.length})`); assert.ok(wt.every((o) => o.deskOnly === true && o.now > 0));
  d = await priceReset(); setPx({ XAUUSD: 2010, EURUSD: 1.0900, GBPUSD: 1.2800, USDJPY: 151, NAS100: 18100, BTCUSD: 41000 }); wt.length = 0; waiting = 0;
  clock = mkClock(at(8, 30, 0));
  res = await nw.runEconWindow({ ...clock, today: DAY, desk: { ...d, watchTick: async (o) => { wt.push(o); }, watching: async () => waiting }, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff });
  assert.ok(res.tries <= 2, 'entered (nothing waiting): the loop stops early again');
  // a watch check that throws is logged; the price desk carries on
  d = await priceReset(); setPx({ XAUUSD: 2006 });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: { ...d, watchTick: async () => { throw new Error('tl down'); } }, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 1); assert.strictEqual(r.priceActive, true);
  // a holiday (no 8:30 release) never trades price
  d = await priceReset(); setPx({ XAUUSD: 2100 });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: loadFeed(tenAm), fetchBls: down, handoff });
  assert.strictEqual(r.release, false); assert.strictEqual(armed.length, 0);
  // price off by env: the old behaviour exactly
  process.env.ECON_PRICE = 'off'; reset(); armed = []; setPx({ XAUUSD: 2100 });
  r = await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, loadForecasts: okFeed, fetchBls: blsFor(hotCpi), handoff }); assert.strictEqual(armed.length, 0); assert.ok(!('price' in r));

  // 9) armDeskWatch: level, stop and every switch
  const snapOk = async () => ({}), fmtS = () => '', lvl = async () => ({ stopLoss: 1990, takeProfit: 2030 }), guardOk = (a) => ({ stopLoss: a.stopLoss, takeProfit: a.takeProfit });
  let got = null; const armCap = async (a) => { got = a; return 'watching'; };
  const baseD = { gate: async () => '', snapshot: snapOk, format: fmtS, levels: lvl, guard: guardOk, share: async (a) => a.takeProfit, arm: armCap };
  let ar = await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, baseD);
  assert.strictEqual(got.level, 2005, 'a buy retests halfway back from the high (never above price)'); assert.strictEqual(got.stop, 1990); assert.strictEqual(got.desk, true);
  ar = await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't', unit: 0.5 }, baseD);
  assert.strictEqual(got.unit, 0.5); assert.strictEqual(got.base, 2000, 'the watch knows the pre-release price (a close back through it ends the watch) and the 1m unit');
  assert.strictEqual(nw.deskLevel({ side: 'sell', base: 2000, ext: 1990, price: 1996 }), 1996);
  ar = await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2003, thesis: 't' }, baseD);
  assert.strictEqual(got.level, 2003, 'price already pulled back past halfway: level is price, never above it');
  ar = await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'sell', base: 2000, ext: 1990, price: 1992, thesis: 't' }, { ...baseD, levels: async () => ({ stopLoss: 2010, takeProfit: 1970 }) });
  assert.strictEqual(got.level, 1995, 'a sell retests halfway back up from the low');
  assert.deepStrictEqual(await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, { ...baseD, gate: async () => 'two losing trades today' }), { skipped: 'two losing trades today' });
  assert.deepStrictEqual(await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, { ...baseD, levels: async () => null }), { skipped: "couldn't set levels" });
  assert.deepStrictEqual(await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, { ...baseD, guard: () => ({ skip: 'targets pay too little' }) }), { skipped: 'targets pay too little' });
  // the real gate: the day stop, a halted market, news trades off
  const realBl = sw.blocked, realHalt2 = sw.haltedMarkets;
  sw.blocked = async () => 'stopped for the day'; sw.haltedMarkets = async () => ({});
  assert.deepStrictEqual(await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, { ...baseD, gate: undefined }), { skipped: 'stopped for the day' });
  sw.blocked = async () => ''; sw.haltedMarkets = async () => ({ XAUUSD: true });
  assert.deepStrictEqual(await nw.armDeskWatch({ symbol: 'XAUUSD', side: 'buy', base: 2000, ext: 2010, price: 2008, thesis: 't' }, { ...baseD, gate: undefined }), { skipped: 'that market is switched off' });
  sw.blocked = realBl; sw.haltedMarkets = realHalt2;

  // 10) the retest watch in desk mode: expiry, switches at the moment of entry, no manual order
  const rt = require('../talonRetest');
  assert.strictEqual(rt.retestCheck({ watch: { side: 'buy', level: 100, armedAt: Date.now() - 3 * 3600e3, hours: 2 }, bars: [], price: 100 }).end, 'expired', 'desk watches last 2 h, not 8');
  assert.notStrictEqual(rt.retestCheck({ watch: { side: 'buy', level: 100, armedAt: Date.now() - 3 * 3600e3 }, bars: [], price: 100 }).end, 'expired', 'hand watches keep their 8 h');
  // 10a) Build List item 18: the desk enters on a QUICK REJECTION at the level on the 1m chart, not a 15m close
  const M1 = 60e3, tq = Math.floor(Date.now() / M1) * M1, armQ = tq - 6 * M1;
  const pre1 = Array.from({ length: 60 }, (_, i) => ({ t: armQ - (60 - i) * M1, o: 100.5, h: 100.6, l: 100.4, c: 100.5 }));  // unit 0.2
  const qW = (extra = {}) => ({ id: 'q', symbol: 'XAUUSD', side: 'buy', level: 100, stop: 99.5, target: 103, base: 99, unit: 0.2, armedAt: armQ, status: 'watching', desk: true, hours: 2, ...extra });
  const after = (rows) => rows.map(([o, h, l, c], k) => ({ t: armQ + k * M1, o, h, l, c }));
  const rej = [100.3, 100.4, 99.95, 100.32];   // wick into the level, closes back above it in the top half
  let q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([[100.6, 100.7, 100.3, 100.4]])], price: 100.4, now: tq });
  assert.ok(q.wait && /no 1m candle has rejected/.test(q.wait), 'no touch yet: wait');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([[100.6, 100.7, 100.3, 100.4], rej])], price: 100.35, now: tq });
  assert.ok(q.enter, `a 1m rejection enters at once: ${JSON.stringify(q)}`); assert.strictEqual(q.enter.stop, 99.5, 'the desk\'s own stop');
  q = rt.quickCheck({ watch: qW({ unit: null }), bars: [...pre1, ...after([rej])], price: 100.35, now: tq });
  assert.ok(q.enter, 'unit measured from the 1m bars before arming when the watch has none');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([[100.1, 100.2, 99.98, 100.02]])], price: 100.05, now: tq });
  assert.ok(q.wait, 'a close in the bottom half of its range is not a rejection');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([rej, [100.3, 100.3, 99.7, 99.8]])], price: 99.85, now: tq });
  assert.ok(q.wait, 'a later 1m close back through the level cancels the rejection');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([rej])], price: 100.9, now: tq });
  assert.ok(q.wait && /not chasing/.test(q.wait), 'price ran 3 average minutes past the level: wait, never chase');
  q = rt.quickCheck({ watch: qW({ target: 100.9 }), bars: [...pre1, ...after([rej])], price: 100.35, now: tq });
  assert.ok(q.wait && /pays under/.test(q.wait), 'target too close at the real price: wait');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1, ...after([[100, 100.1, 99.4, 99.45]])], price: 99.45, now: tq });
  assert.strictEqual(q.end, 'failed', 'a 1m close through the stop ends it');
  q = rt.quickCheck({ watch: qW({ stop: 98 }), bars: [...pre1, ...after([[100, 100.1, 98.8, 98.9]])], price: 98.9, now: tq });
  assert.strictEqual(q.end, 'failed', 'a 1m close back past the pre-release price ends it (the move reversed)');
  assert.strictEqual(rt.quickCheck({ watch: qW({ armedAt: tq - 3 * 3600e3 }), bars: pre1, price: 100.3, now: tq }).end, 'expired', 'desk watches last 2 h');
  q = rt.quickCheck({ watch: qW({ side: 'sell', level: 100, stop: 100.5, target: 97, base: 101 }), bars: [...pre1, ...after([[99.7, 100.05, 99.6, 99.68]])], price: 99.65, now: tq });
  assert.ok(q.enter, 'sell: wick up into the level, close back below in the bottom half');
  q = rt.quickCheck({ watch: qW(), bars: [...pre1.map((b) => ({ ...b, t: b.t })), { t: armQ - M1, o: 100.3, h: 100.4, l: 99.95, c: 100.32 }], price: 100.35, now: tq });
  assert.ok(q.wait, 'a candle that closed before the watch was armed never counts');

  // 10b) retestTick in desk mode: 1m chart, switches at the moment of entry, never a hand order
  const M15 = 900e3, t0 = Math.floor(Date.now() / M15) * M15;
  const bars15 = Array.from({ length: 60 }, (_, i) => ({ t: t0 - (60 - i) * M15, o: 100.5, h: 101, l: 99.9, c: 100.5, v: 1 }));
  const bars1q = [...pre1, ...after([rej])];
  const origH = tl.tlHistory, origQ = tl.tlQuote, origP = tl.tlPlaceOrder;
  const tfAsked = []; tl.tlHistory = async (s, tf) => { tfAsked.push(tf); return tf === '1m' ? bars1q : bars15; }; tl.tlQuote = async () => ({ ask: 100.35, bid: 100.33, mid: 100.34 });
  const orders = []; tl.tlPlaceOrder = async (o) => { orders.push(o); return { qty: 0.02, stopLoss: o.stopLoss, takeProfit: o.takeProfit, orderId: 'o1', side: o.side }; };
  const mkWatch = (extra = {}) => ({ w1: { ...qW(), id: 'w1', note: 'n', ...extra } });
  settings.talon_retests = JSON.stringify(mkWatch());
  sw.blocked = async () => 'switched off by him'; sentAlerts.length = 0;
  await rt.retestTick({ marketOpen: true });
  assert.strictEqual(JSON.parse(settings.talon_retests).w1.status, 'blocked'); assert.strictEqual(orders.length, 0, 'a switch that came on after arming still stops the desk watch');
  assert.ok(sentAlerts.some((a) => /ended without a trade — switched off by him/.test(a)));
  sw.blocked = async () => ''; sw.haltedMarkets = async () => ({ XAUUSD: true });
  settings.talon_retests = JSON.stringify(mkWatch()); await rt.retestTick({ marketOpen: true });
  assert.strictEqual(JSON.parse(settings.talon_retests).w1.status, 'blocked'); assert.strictEqual(orders.length, 0);
  sw.haltedMarkets = async () => ({});
  settings.news_wire_trades = '0';
  settings.talon_retests = JSON.stringify(mkWatch()); await rt.retestTick({ marketOpen: true });
  assert.strictEqual(JSON.parse(settings.talon_retests).w1.status, 'blocked', 'news trades switched off after arming: no entry'); assert.strictEqual(orders.length, 0);
  delete settings.news_wire_trades;
  sw.blocked = async () => { throw new Error('db down'); };
  settings.talon_retests = JSON.stringify(mkWatch()); await rt.retestTick({ marketOpen: true });
  assert.strictEqual(JSON.parse(settings.talon_retests).w1.status, 'blocked', 'a switch check that fails blocks, never trades on a guess'); assert.strictEqual(orders.length, 0);
  sw.blocked = async () => '';
  tfAsked.length = 0;
  settings.talon_retests = JSON.stringify(mkWatch()); await rt.retestTick({ marketOpen: true });
  assert.strictEqual(orders.length, 1); assert.strictEqual(orders[0].manual, false, 'the desk obeys halts and live arming in tlPlaceOrder: not a hand order');
  assert.strictEqual(orders[0].qty, undefined, 'no size passed: tlPlaceOrder sizes from its own 0.02 down to the $40 ceiling');
  assert.ok(tfAsked.includes('1m') && !tfAsked.includes('15m'), 'the desk watch reads the 1m chart, not the 15m');
  assert.strictEqual(JSON.parse(settings.talon_retests).w1.status, 'entered');
  assert.ok(sentAlerts.some((a) => /1m candle rejected 100 on XAUUSD/.test(a)));
  // one desk trade per market per day: a second desk watch on the same market (the other side) never enters
  orders.length = 0;
  settings.talon_retests = JSON.stringify({ ...mkWatch({ status: 'entered', enteredAt: Date.now() }), w2: { ...qW(), id: 'w2' } });
  await rt.retestTick({ marketOpen: true });
  assert.strictEqual(orders.length, 0); assert.strictEqual(JSON.parse(settings.talon_retests).w2.status, 'blocked');
  // the 30-s loop and the 5-min tick overlapping never enter twice
  orders.length = 0; settings.talon_retests = JSON.stringify(mkWatch());
  await Promise.all([rt.retestTick({ marketOpen: true, deskOnly: true }), rt.retestTick({ marketOpen: true })]);
  assert.strictEqual(orders.length, 1, 'serialized: one order');
  // deskOnly leaves his own hand watches to the 5-min tick
  orders.length = 0; settings.talon_retests = JSON.stringify(mkWatch({ desk: undefined, hours: undefined, unit: undefined, base: undefined }));
  await rt.retestTick({ marketOpen: true, deskOnly: true }); assert.strictEqual(orders.length, 0);
  assert.strictEqual(await rt.deskWatching(), 0);
  // his own hand watches are untouched: manual order, switched-off market still goes (he was already asked)
  sw.haltedMarkets = async () => ({ XAUUSD: true }); orders.length = 0;
  settings.talon_retests = JSON.stringify(mkWatch({ desk: undefined, hours: undefined, armedAt: t0 - 3 * M15 })); await rt.retestTick({ marketOpen: true });
  assert.strictEqual(orders.length, 1); assert.strictEqual(orders[0].manual, true);
  // arming a desk watch does not replace one of his own on the same market, and vice versa
  sw.haltedMarkets = async () => ({});
  settings.talon_retests = JSON.stringify(mkWatch({ desk: undefined, hours: undefined, status: 'watching' }));
  await rt.arm({ symbol: 'XAUUSD', side: 'buy', stop: 99, target: 104, level: 100.5, desk: true, hours: 2, note: 'x' });
  const watches = Object.values(JSON.parse(settings.talon_retests));
  assert.strictEqual(watches.filter((w) => w.status === 'watching').length, 2, 'his watch and the desk\'s coexist');
  tl.tlHistory = origH; tl.tlQuote = origQ; tl.tlPlaceOrder = origP; sw.blocked = realBl; sw.haltedMarkets = realHalt2;


  // 12) readBase: live at 8:29:30; a LATE rebuild (restart after 8:30) uses the bars before 8:30, never the live quote
  const mins = Array.from({ length: 90 }, (_, i) => ({ t: at(8, 30, 0).getTime() - (90 - i) * 60e3, o: 100, h: 100.5, l: 99.5, c: 100 + (i === 89 ? 0.2 : 0), v: 1 }));
  const newsBars = [...mins, { t: at(8, 30, 0).getTime(), o: 100.2, h: 108, l: 100, c: 107, v: 9 }, { t: at(8, 31, 0).getTime(), o: 107, h: 110, l: 106, c: 109, v: 9 }];
  const live = await ep.readBase('XAUUSD', { history: async () => mins, quote: async () => ({ mid: 100.1 }) }, at(8, 29, 30).getTime(), at(8, 30, 0).getTime());
  assert.strictEqual(live.price, 100.1); assert.ok(live.unit > 0.9 && live.unit < 1.1, `unit ${live.unit}`);
  const lateRead = await ep.readBase('XAUUSD', { history: async () => newsBars, quote: async () => ({ mid: 109 }) }, at(8, 34, 0).getTime(), at(8, 30, 0).getTime());
  assert.strictEqual(lateRead.price, 100.2, 'the pre-news close, not the live 109'); assert.ok(lateRead.unit < 1.1, 'volatility from before the news bars'); assert.strictEqual(lateRead.late, true);
  assert.match((await ep.readBase('XAUUSD', { history: async () => [], quote: async () => ({ mid: 109 }) }, at(8, 34, 0).getTime(), at(8, 30, 0).getTime())).error, /no 1m bars/);
  assert.match((await ep.readBase('XAUUSD', { history: async () => mins, quote: async () => { throw new Error('quote refused (badPrice)'); } }, at(8, 29, 30).getTime(), at(8, 30, 0).getTime())).error, /badPrice/, 'a refused quote is an error, never a price');

  // 13) six markets move at once: arming runs together, not one after another (a slow levels call can't hold the 30 s tick)
  d = await priceReset(); setPx({ XAUUSD: 2010, EURUSD: 1.0900, GBPUSD: 1.2800, USDJPY: 151, NAS100: 18100, BTCUSD: 41000 });
  let cur = 0, peak = 0; armBehaviour = async () => { cur++; peak = Math.max(peak, cur); await new Promise((r) => setTimeout(r, 15)); cur--; return { armed: 'ok' }; };
  await nw.runEconDesk({ now: at(8, 30, 2), today: DAY, desk: d, loadForecasts: okFeed, fetchBls: blsFor(okCpi), handoff });
  assert.strictEqual(armed.length, 6); assert.ok(peak >= 2, `armed concurrently (peak ${peak})`);
  assert.deepStrictEqual(JSON.parse(settings.wire_830_state).placed.sort(), Object.keys(B0).sort());
  assert.ok(Object.keys(JSON.parse(settings.wire_830_state).armed).length === 6 && JSON.parse(settings.wire_830_state).tries.XAUUSD === 1, 'armed + tries survive a restart');

  // 11) the brief carries the real reaction (and says never "no reaction" for a move)
  assert.ok(require('fs').readFileSync(require('path').join(__dirname, '..', 'newsWire.js'), 'utf8').includes('never write "no reaction"'));
  console.log('econ desk ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
