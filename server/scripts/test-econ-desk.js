// 8:30 data desk: timing, fast source, every market, sizing. No network, no database.
// node server/scripts/test-econ-desk.js
const assert = require('assert');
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
  console.log('econ desk ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
