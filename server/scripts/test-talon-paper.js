// The demo test of T.A.L.O.N.'s Nasdaq noise band (server/talonNoise.js rules, server/talonPaper.js loop), against a stand-in broker.
const assert = require('assert');
const { install } = require('./fake-broker');
const M = 60e3, H = 3600e3;
// Made-up minutes: 30 quiet days (a slow swing of about 0.3% around the open), then the test day's own path.
const wave = (day, min) => 20000 + 45 * Math.sin(min / 47 + day) + 3 * Math.sin(min * 1.7 + day * 3);
const START = Date.parse('2026-10-05T00:00:00Z'), DAY = Date.parse('2026-11-18T00:00:00Z'); // a Wednesday, ET = UTC-5
const bars = [];
for (let t = START; t < DAY + 3 * 24 * H; t += M) {
  const d = Math.floor((t - START) / (24 * H)), m = Math.floor((t % (24 * H)) / M);
  let c = wave(d, m), o = wave(d, m - 1);
  const et = m - 300;
  if (t >= DAY && t < DAY + 24 * H) { // up and away from 11:00 ET, held to the close
    const up = (x) => (x < 660 ? 0 : Math.min(520, (x - 660) * 6)); c += up(et); o += up(et - 1);
  }
  bars.push({ t, o: +o.toFixed(2), h: +(Math.max(o, c) + 2).toFixed(2), l: +(Math.min(o, c) - 2).toFixed(2), c: +c.toFixed(2) });
}
const B = install({ bars, spread: 1, slip: 0.5, feePerLot: 6, balance: 1000 });
console.log = () => {}; const out = (s) => process.stdout.write(`${s}\n`);
const errs = []; console.error = (...a) => errs.push(a.join(' '));

const paper = require('../talonPaper'), auto = require('../talonAutoTrade'), N = require('../talonNoise'), sw = require('../talonSwitch'), tl = require('../tradeLocker'), J = require('../tradeJournal'), st = require('../talonStrategies');
const at = (hm, s = 7, day = DAY) => day + 5 * H + (Number(hm.split(':')[0]) * 60 + Number(hm.split(':')[1])) * M + s * 1000;
const fresh = async (over = {}) => {
  for (const k of [...B.rows.keys()]) B.rows.delete(k);
  Object.assign(B, { positions: [], orders: [], log: [], notes: [], fail: {}, balance: 1000, env: 'demo', historyFrom: 0, maxBars: 0, contract: 10, now: at('9:00') }, over);
  B.hidden.clear(); errs.length = 0; paper._reset(); tl.tlReset(); tl._staleContracts();
  B.set('talon_account', 'demo'); B.set('talon_halt', '1'); B.set('auto_trade', '0');
  await paper.seed();
};
const run = async (from, to, { fast = true, main = true } = {}) => { let r; for (let t = at(from, 0); t <= at(to, 0); t += 5 * M) { if (fast) { B.to(t + 7e3); r = await paper.tick(); } if (main) { B.to(t + 20e3); await auto.tick(); } } return r; };
const settle = async () => { await paper.manage(); for (let i = 0; i < 60; i++) await new Promise(setImmediate); }; // the looks, then the reports going out
const start = () => paper.tag('PAPER_TEST_START', { persona: 'ara' });
const T = []; const test = (n, f) => T.push([n, f]);

test('rules: the published conditions, both ways, and none of the near misses', () => {
  const mk = (closes) => closes.map((c, i) => ({ t: i * 3e5, o: i ? closes[i - 1] : c, h: Math.max(c, i ? closes[i - 1] : c) + 0.2, l: Math.min(c, i ? closes[i - 1] : c) - 0.2, c }));
  const flat = Array.from({ length: 40 }, (_, i) => 100 + (i % 2 ? 0.3 : -0.3)), up = [...flat, 101, 102, 103, 104, 105, 106, 107], bd = { upper: 103, lower: 97 };
  const sig = (cl, b = bd) => { const x = mk(cl); return N.signalAt(x, N.indicators(x), x.length - 1, b); };
  assert.strictEqual(sig(up).side, 'buy');
  assert.strictEqual(sig(up.map((v) => 200 - v)).side, 'sell', 'the mirror sells');
  assert.strictEqual(sig(up, { upper: 108, lower: 97 }), null, 'inside the band = nothing');
  assert.strictEqual(sig(up, null), null, 'no band = nothing');
  assert.strictEqual(sig([...flat, 110, 104, 109, 103.5, 108, 103.6, 107, 104]), null, 'choppy = nothing');
  assert.strictEqual(sig([...up, 106.5]), null, 'no new 8-candle high = nothing');
});
test('calendar: weekends, holidays and early closes are not trading days; the clock change is followed', () => {
  for (const d of ['2026-12-26', '2026-12-25', '2026-12-24', '2026-11-27', '2026-11-26', '2027-01-01', '2026-07-03', '2027-07-05']) assert.strictEqual(N.fullSession(d), false, d);
  for (const d of ['2026-12-28', '2026-11-18', '2026-10-12', '2026-11-11', '2026-12-31']) assert.strictEqual(N.fullSession(d), true, d);
  assert.deepStrictEqual(N.et(Date.parse('2026-10-30T13:30:00Z')), { day: '2026-10-30', min: 570 });
  assert.deepStrictEqual(N.et(Date.parse('2026-11-02T14:30:00Z')), { day: '2026-11-02', min: 570 });
});
test('set up at boot: on the Nasdaq, 0 of 30, still OFF, other markets as they were, never set twice', async () => {
  await fresh(); 
  assert.strictEqual(JSON.parse(B.get('talon_strategies')).NAS100.base, 'noise_band');
  assert.strictEqual((await paper.load()).status, 'ready');
  assert.strictEqual(B.get('talon_halt'), '1');
  assert((await paper.seed()).skipped);
  assert(/ready at 0 of 30/.test(await sw.statusText()));
  assert(/noise_band = Nasdaq noise band/.test(await st.tag('TALON_STRATEGIES', '')), 'in his strategy list');
  await run('9:30', '16:05'); assert.strictEqual(B.log.length, 0, 'switched off = no trade');
});
test('a whole day: in on the breakout, stop at his minimum, out at 3:55, cost read from the balance, counted', async () => {
  await fresh(); assert(/✓ T\.A\.L\.O\.N\. is ON, demo account only/.test(await start()));
  await run('9:30', '16:05');
  const o = B.log.filter((x) => x.open);
  assert.strictEqual(o.length, 1, `one trade: ${JSON.stringify(B.log)}`);
  assert.strictEqual(o[0].side, 'buy'); assert(o[0].qty <= 0.02);
  const min = tl.minStopDist('NAS100', o[0].px, 0);
  assert(o[0].px - o[0].sl >= min - 2, `stop ${o[0].px - o[0].sl} vs minimum ${min}`);
  assert((o[0].px - o[0].sl) * o[0].qty * 10 <= 41, 'about $40 at most');
  assert.strictEqual(N.et(B.log.find((x) => x.close).at).min, 955, 'out at 3:55');
  const t = B.trades()[0];
  assert.strictEqual(t.setup, 'strat:noise_band'); assert.strictEqual(t.closed_by, 'strategy'); assert.strictEqual(t.cost_state, 'measured');
  assert(Math.abs(t.fees - 0.12) < 0.011, `6 a lot x 0.02 = 0.12, got ${t.fees}`);
  assert(Math.abs(t.net_pl - (B.balance - 1000)) < 0.02, 'net = what the account really gained');
  assert(Math.abs(t.spread_usd - 0.2) < 1e-6); assert(Math.abs(t.slippage_usd - 0.2) < 0.02, `half a point each way: ${t.slippage_usd}`);
  assert.strictEqual((await paper.counted(await paper.load())).n, 1);
  assert(/1 trades measured: 1 won/.test(await paper.tag('PAPER_TEST')));
  assert(B.notes.some((n) => /No target, out at 3:55 PM ET/.test(n)) && B.notes.some((n) => /at his set exit time/.test(n) && !/I didn't close this one/.test(n)), B.notes.join('\n'));
  assert.deepStrictEqual(errs, []);
});
test('demo only: a live account never gets an order, even switched mid-candle with live trading armed', async () => {
  await fresh(); await start(); B.env = 'live'; B.set('talon_account', 'live'); B.set('talon_live', '1');
  await run('9:30', '16:05'); assert.strictEqual(B.log.length, 0);
  await assert.rejects(tl.tlPlaceOrder({ symbol: 'NAS100', side: 'buy', stopLoss: 100, strategy: 'noise_band', demoOnly: true }), /demo account only/);
  await fresh({ env: 'live' }); assert(/NOT started.*LIVE/.test(await start())); assert.strictEqual(B.get('talon_halt'), '1');
});
test('while it runs nothing else trades: every other automatic order is refused, his own hand order is not', async () => {
  await fresh(); await start(); B.now = at('10:00');
  for (const s of ['', 'donchian']) await assert.rejects(tl.tlPlaceOrder({ symbol: 'XAUUSD', side: 'buy', stopLoss: 1, strategy: s }), /running the Nasdaq noise band test/);
  assert(sw.isBlockMessage(await sw.blocked('BTCUSD')), 'a switch working, not a rejected order to alert him about');
  assert.strictEqual(await sw.blocked('NAS100', { strategy: 'noise_band' }), '');
  const r = await tl.tlPlaceOrder({ symbol: 'NAS100', side: 'buy', stopLoss: 19800, manual: true }); assert(r.orderId);
  assert(/Nasdaq is in the .* demo test/.test(await st.tag('TALON_STRATEGY', 'nasdaq | playbook', { asked: 'put nasdaq on the playbook' })));
  assert(/Nothing trades there yet/.test(await st.tag('TALON_STRATEGY', 'gold | donchian', { asked: 'gold on donchian' })));
  assert(/own hours/.test(await st.tag('TALON_STRATEGY', 'nasdaq | noise band | 10am-11am', { asked: 'x' })));
});
test('the start works once: after his stop only his own words turn him on; a teammate can\'t start it', async () => {
  await fresh(); assert(/only A\.R\.A\./.test(await paper.tag('PAPER_TEST_START', { persona: 'talon' })));
  await start(); await sw.off({ by: 'ara' });
  const r = await start(); assert(/not started again/.test(r) && /only Mr\. Burrus's own words/.test(r)); assert.strictEqual(B.get('talon_halt'), '1');
});
test('his own "start trading" starts the test too', async () => {
  await fresh(); await sw.on(); await run('9:30', '10:00');
  const s = await paper.load(); assert.strictEqual(s.status, 'running'); assert(s.startedAt);
});
test('switched off with a trade open: no new one, and the open one still goes out at 3:55', async () => {
  await fresh(); await start(); await run('9:30', '13:00'); assert.strictEqual(B.positions.length, 1);
  await sw.off({ by: 'ara' }); await run('13:05', '16:05');
  assert.strictEqual(B.positions.length, 0); assert.strictEqual(N.et(B.log.find((x) => x.close).at).min, 955); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('the order goes in but the answer is lost: found again, one position, no second order', async () => {
  await fresh(); await start(); B.fail.lostAnswer = true; await run('9:30', '16:05');
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); const t = B.trades(); assert.strictEqual(t.length, 1); assert.strictEqual(t[0].cost_state, 'measured'); assert.strictEqual(B.positions.length, 0);
});
test('the server dies right after the order: the next look finds and journals it, and it still goes out at 3:55', async () => {
  await fresh(); await start(); let died = false;
  B.fail.db = (sql, a) => { if (/INSERT INTO sync_rows/.test(sql) && B.positions.length && !died) { if (a[0] === 'trades' || a[1] === 'talon_paper_slot') return true; } return false; };
  for (let t = at('9:30', 0); !B.positions.length; t += 5 * M) { B.to(t + 7e3); await paper.tick(); }
  died = true; B.fail.db = null; paper._reset();
  assert.strictEqual(B.trades().length, 0, 'nothing in the journal yet');
  const e = N.et(B.now); await run(`${Math.floor(e.min / 60)}:${String(e.min % 60 + 5).padStart(2, '0')}`, '16:05');
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.trades().length, 1); assert.strictEqual(B.positions.length, 0);
});
test('the broker refuses: he is told, and after 3 refusals he stops trying that day', async () => {
  await fresh(); await start(); B.fail.reject = 'Market closed'; await run('9:30', '15:00');
  assert.strictEqual(B.log.length, 0); assert.strictEqual(B.notes.filter((n) => /order was rejected/.test(n)).length, 3); assert.strictEqual(B.trades().length, 0);
});
test('3:55 close refused: he is told, it keeps trying, and a late exit is left out of the count', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); B.fail.close = 'busy'; await run('15:55', '16:00');
  assert(B.notes.some((n) => /LOUD talon-paper-exit/.test(n))); assert.strictEqual(B.positions.length, 1);
  B.fail.close = null; await run('16:05', '16:15');
  assert.strictEqual(B.positions.length, 0); const t = B.trades()[0]; assert.strictEqual(t.cost_state, 'left out'); assert(/after its 3:55/.test(t.left_out));
  assert.strictEqual((await paper.counted(await paper.load())).n, 0);
});
test('a trade the journal lost ("never appeared") is matched from its own order row, closed at 3:55 and counted; no new trade meanwhile', async () => {
  await fresh(); await start(); let hid = false;
  for (let t = at('9:30', 0); t <= at('16:05', 0); t += 5 * M) {
    B.to(t + 7e3); await paper.tick();
    if (!hid && B.positions.length) { hid = true; B.hidden.add(B.positions[0].id); B.hidden.add(B.orders[0].id); }
    B.to(t + 20e3); await auto.tick();
    if (hid && B.trades()[0].status === 'unknown') { B.hidden.clear(); }
  }
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.positions.length, 0);
  const t = B.trades()[0]; assert.strictEqual(t.status, 'closed'); assert.strictEqual(t.cost_state, 'measured', JSON.stringify(t));
});
test('a trade he closes, moves or that something else closed is not the strategy\'s result: left out', async () => {
  for (const [how, why] of [['owner', /closed it himself/], ['move', /changed its stop/], ['broker', /something other than/]]) {
    await fresh(); await start(); await run('9:30', '13:00'); const t = B.trades()[0];
    if (how === 'owner') await J.patchTrade(t.sync_id, { closed_by: 'owner' });
    if (how === 'move') { await J.patchTrade(t.sync_id, { stop_loss: t.stop_loss + 30 }); }
    B.close(B.positions[0], B.bid()); await run('13:05', '13:20');
    const x = B.trades()[0]; assert.strictEqual(x.cost_state, 'left out', how); assert(why.test(x.left_out), x.left_out);
  }
});
test('the commission: another trade in between means the balance proves nothing, so a known rate or no count, never a guess', async () => {
  await fresh(); await start(); await run('9:30', '15:50');
  B.orders.push({ id: 'his', side: 'buy', type: 'market', status: 'Filled', qty: 0.01, filledQty: 0.01, avgPrice: 20000, position: 'hisP', at: B.now }); B.balance -= 50;
  await run('15:55', '16:15'); let t = B.trades()[0]; assert.strictEqual(t.cost_state, undefined, 'waits'); assert(/cost still being confirmed/.test(await paper.statusText()));
  for (let i = 0; i < 3; i++) B.rows.set(`trades|k${i}`, { persona: 'talon', setup: 'strat:noise_band', status: 'closed', cost_state: 'measured', fee_from: 'balance', fees: 0.12, qty: 0.02, opened_at: DAY - 9 * 864e5, closed_at: DAY - 9 * 864e5 });
  await paper.manage(); t = B.trades().find((x) => x.sync_id.length > 5); assert.strictEqual(t.cost_state, 'measured'); assert.strictEqual(t.fee_from, 'rate'); assert.strictEqual(t.fees, 0.12);
});
test('one trade at a time, and nothing new until a close back inside the band', async () => {
  await fresh(); await start(); await run('9:30', '12:00'); assert.strictEqual(B.positions.length, 1);
  B.close(B.positions[0], B.bid()); await run('12:05', '15:00');
  assert.strictEqual(B.log.filter((x) => x.open).length, 1, 'price never came back inside, so no second trade');
});
test('two looks at the same candle (its own clock and the 5-minute loop) make one order', async () => {
  await fresh(); await start(); await run('9:30', '15:00'); const n = B.log.filter((x) => x.open).length;
  B.to(at('15:00', 30)); await Promise.all([paper.tick(), paper.tick()]); assert.strictEqual(n, 1); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('not enough history, a missing session or a missing candle = no trade, never a guess', async () => {
  await fresh(); await start(); paper._reset(); B.rows.delete('app_settings|talon_noise_sessions'); B.historyFrom = DAY - 5 * 24 * H; await run('9:30', '15:00');
  assert.strictEqual(B.log.length, 0); assert(errs.some((e) => /not enough clean 5-minute history/.test(e)));
  const wk = paper.wantedDays('2026-11-30'); assert.strictEqual(wk[wk.length - 1], '2026-11-25', 'Thanksgiving and the half day are skipped');
});
test('saved sessions add up when the broker only gives a few days at a time', async () => {
  await fresh(); await start(); const saved = JSON.parse(B.get('talon_noise_sessions')); assert(Object.keys(saved).length === 16);
  paper._reset(); B.historyFrom = DAY - 3 * 24 * H; await run('9:30', '16:05'); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('a broker that refuses a month of candles in one request: asked in pieces, ready the same day', async () => {
  await fresh({ maxBars: 2000 }); assert(/Its price history is loaded/.test(await start())); assert(/Price history: ready \(14 sessions up to 2026-11-17\)/.test(await paper.statusText()));
  await run('9:30', '16:05'); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('the count, the verdict and the early stop follow A.T.L.A.S.\'s lines', async () => {
  const c = (o) => ({ n: 30, net: 0, best: 0, avgCost: 0.4, ...o });
  assert.strictEqual(paper.verdict(c({ net: 60, best: 40 })).v, 'PASS'); assert.strictEqual(paper.verdict(c({ net: 60, best: 80 })).v, 'NOT ENOUGH');
  assert.strictEqual(paper.verdict(c({ net: -20 })).v, 'NOT ENOUGH'); assert.strictEqual(paper.verdict(c({ net: -150 })).v, 'FAIL'); assert.strictEqual(paper.verdict(c({ net: 60, best: 10, avgCost: 2.4 })).v, 'FAIL');
  const put = (i, net, more = {}) => B.rows.set(`trades|x${i}`, { persona: 'talon', symbol: 'NAS100', side: 'buy', setup: 'strat:noise_band', status: 'closed', cost_state: 'measured', net_pl: net, realized_pl: net, fees: 0.1, spread_usd: 0.2, qty: 0.02, opened_at: at('9:00') + i * 1000, closed_at: at('9:00') + i * 1000, ...more });
  await fresh(); await start(); for (let i = 1; i <= 9; i++) put(i, 5); await settle(); assert.strictEqual(B.notes.length, 0, 'quiet until 10');
  put(10, -3); put(11, 9000, { cost_state: 'left out', left_out: 'x', bad_fill: true }); await settle(); await settle();
  assert.strictEqual(B.notes.length, 1, 'once'); assert(/10 of 30/.test(B.notes[0]) && /\+\$42\.00 after costs/.test(B.notes[0]), B.notes[0]);
  for (let i = 12; i <= 31; i++) put(i, 2); await settle(); assert(/Verdict.*PASS/.test(B.notes[1])); assert.strictEqual((await paper.load()).status, 'running', 'stays on demo after a pass');
  for (let i = 40; i < 60; i++) put(i, -30); await settle(); assert.strictEqual((await paper.load()).status, 'failed'); assert(/stopped the .* test early/.test(B.notes[B.notes.length - 1]));
  assert(/test failed/.test(await sw.blocked('NAS100', { strategy: 'noise_band' }))); assert(await sw.blocked('XAUUSD'), 'and the old playbook does not take over by itself');
});
test('old trades and other strategies never count toward the 30', async () => {
  await fresh(); B.rows.set('trades|old', { persona: 'talon', setup: 'strat:noise_band', status: 'closed', cost_state: 'measured', net_pl: 99, opened_at: at('8:00', 0, DAY - 24 * H), closed_at: 1 });
  B.rows.set('trades|pb', { persona: 'talon', setup: 'scalp', status: 'closed', realized_pl: 50, opened_at: at('12:00'), closed_at: at('12:30') });
  await start(); assert.strictEqual((await paper.counted(await paper.load())).n, 0);
});
test('ending it takes his words; then his other strategies trade again', async () => {
  await fresh(); await start(); const I = require('../intentJudge');
  I._setAsk(async () => 'NO'); assert(/not ended/.test(await paper.tag('PAPER_TEST_END', { asked: 'how is the test going?', persona: 'ara' }))); assert(/not ended/.test(await paper.tag('PAPER_TEST_END', { asked: '', persona: 'ara' })));
  I._setAsk(async () => 'YES'); assert(/✓ ended/.test(await paper.tag('PAPER_TEST_END', { asked: 'end the Nasdaq test', persona: 'ara' })));
  assert.strictEqual(await sw.blocked('XAUUSD'), ''); assert.strictEqual(JSON.parse(B.get('talon_strategies')).NAS100.base, 'playbook');
});
test('the two-loss day stop and a market he switched off still hold', async () => {
  await fresh(); await start(); for (const i of [1, 2]) B.rows.set(`trades|l${i}`, { persona: 'talon', symbol: 'NAS100', side: 'buy', setup: 'strat:noise_band', status: 'closed', cost_state: 'measured', net_pl: -20, outcome: 'loss', realized_pl: -20, opened_at: at('9:10'), closed_at: at('9:20') + i, entry_ref: 20000, stop_loss: 19900, exit_price: 19900 });
  await run('9:30', '15:00'); assert.strictEqual(B.log.length, 0);
  await fresh(); await start(); await sw.marketOff(['NAS100'], { by: 'ara' }); await run('9:30', '15:00'); assert.strictEqual(B.log.length, 0);
});
test('a price 10% off is never traded or counted', async () => {
  await fresh(); await start(); await run('9:30', '13:00'); const t = B.trades()[0];
  B.close(B.positions[0], 40000); await run('13:05', '13:20');
  const x = B.trades().find((y) => y.sync_id === t.sync_id); assert(x.bad_fill); assert.strictEqual(x.cost_state, 'left out'); assert(/impossible price/.test(x.left_out));
  const txt = await J.tradeStats({ symbol: 'NAS100', days: 9999 }); assert(/LEFT OUT: 1 trade|no closed trades/.test(txt), txt);
  assert(!/40000.*\(/.test(await J.formatTradeRecord().then((r) => r.split('\n')[0])));
});

// --- found by the review of 2026-12-26 ---
const his = (o) => { B.orders.push({ id: 'hisO', side: 'buy', type: 'market', status: 'Filled', qty: 0.02, filledQty: 0.02, avgPrice: 20100, position: 'hisP', at: B.now, ...o }); B.positions.push({ id: 'hisP', side: 'buy', qty: (o && o.qty) || 0.02, px: 20100, sl: null, at: B.now }); };
test('his own Nasdaq position opened in the same minute is never taken for T.A.L.O.N.\'s, touched or counted', async () => {
  for (const how of ['refused', 'bigger, no answer', 'before, no answer', 'same size, no stop, no answer', 'smaller, his own stop, no answer']) {
    await fresh(); await start(); let done = false;
    B.fail.http = (m, p) => { if (m === 'POST' && /\/orders$/.test(p) && !done) { done = true; const now = B.now; if (how === 'before, no answer') B.now -= 40e3; his(how.startsWith('bigger') ? { qty: 0.1, filledQty: 0.1 } : how.startsWith('smaller') ? { qty: 0.01, filledQty: 0.01, sl: 19700 } : {}); B.now = now; if (how === 'refused') { B.fail.reject = 'Not enough margin'; return null; } return 'fetch failed'; } return null; };
    await run('9:30', '16:15');
    assert.strictEqual(B.trades().length, 0, how); const p = B.positions.find((x) => x.id === 'hisP'); assert(p && p.sl == null, `${how}: still open, no stop put on it`);
  }
});
test('an order that was never confirmed blocks a second one that day; he is told once; found late, it is his and goes out', async () => {
  await fresh(); await start(); B.fail.lostAnswer = true; let id = null;
  for (let t = at('9:30', 0); t <= at('16:05', 0); t += 5 * M) {
    B.to(t + 7e3); if (!id && B.positions.length) { id = B.orders[0].id; } await paper.tick(); if (!id && B.positions.length) { id = B.orders[0].id; }
    if (id) (N.et(t).min < 900 ? B.hidden.add(id) : B.hidden.delete(id)); B.to(t + 20e3); await auto.tick();
  }
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.trades().length, 1); assert.strictEqual(B.positions.length, 0);
  await fresh(); await start(); let sent = 0; B.fail.http = (m, p) => (m === 'POST' && /\/orders$/.test(p) ? (sent++, 'fetch failed') : null); await run('9:30', '16:05');
  assert.strictEqual(sent, 1, 'never a second order while the first is unaccounted for'); assert.strictEqual(B.notes.filter((n) => /talon-paper-lost/.test(n)).length, 1);
});
test('two looks at once, from the loop and the clock, never book one order twice', async () => {
  await fresh(); await start(); for (let t = at('9:30', 0); t <= at('13:00', 0); t += 5 * M) { B.to(t + 7e3); await Promise.all([paper.tick(), paper.manage(), paper.tick(), paper.manage()]); }
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.trades().length, 1); assert.strictEqual(B.notes.filter((n) => /just opened/.test(n)).length, 1);
});
test('an old trade still open elsewhere does not stop the cost from being read', async () => {
  await fresh(); B.rows.set('trades|old', { persona: 'talon', symbol: 'XAUUSD', side: 'buy', setup: 'manual', status: 'open', position_id: 'zz', opened_at: DAY - 864e5, entry_ref: 3500, stop_loss: 3400, qty: 0.01 });
  B.positions.push({ id: 'zz', inst: 5, side: 'buy', qty: 0.01, px: 3500, sl: 3400, at: DAY - 864e5 }); await start(); await run('9:30', '16:05');
  const t = B.trades().find((x) => x.setup === 'strat:noise_band'); assert.strictEqual(t.cost_state, 'measured'); assert.strictEqual(t.fee_from, 'balance');
});
test('an "off" from him after it was set up beats the one-time start', async () => {
  await fresh(); B.now += 60e3; await sw.off({ by: 'ara', why: 'keep Talon off' }); assert(/NOT started.*newer word wins/.test(await start())); assert.strictEqual(B.get('talon_halt'), '1'); assert(!(await paper.load()).usedStart);
});
test('"he is back on" says what really trades, and a failed test says so', async () => {
  await fresh(); assert(/ONLY that strategy on the Nasdaq trades/.test(await sw.on())); assert(/ONLY that strategy/.test(await sw.marketOn(['XAUUSD'])));
  const s = await paper.load(); s.status = 'failed'; B.set('talon_paper_test', s); assert(/BUT NOTHING TRADES YET/.test(await sw.on())); assert(/test failed/.test(await sw.blocked('XAUUSD')));
});
test('a candle that reaches the broker\'s history late is still used', async () => {
  await fresh(); await start(); const f = global.fetch; let n = 0;
  global.fetch = async (u, o) => { const r = await f(u, o); if (!/trade\/history/.test(u) || !/resolution=5m/.test(u)) return r; const j = JSON.parse(await r.text()); if (++n % 4) j.d.barDetails = j.d.barDetails.filter((b) => b.t + 5 * M < Math.floor(B.now / 3e5) * 3e5); return { ...r, text: async () => JSON.stringify(j) }; };
  try { await run('9:30', '16:05'); } finally { global.fetch = f; } assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('the 3:55 close goes through but its answer is lost: still the strategy\'s result, no false alarm', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); const f = global.fetch; let once = true;
  global.fetch = async (u, o) => { const r = await f(u, o); if (once && o && o.method === 'DELETE') { once = false; throw new Error('fetch failed'); } return r; };
  try { await run('15:55', '16:15'); } finally { global.fetch = f; }
  assert.strictEqual(B.trades()[0].cost_state, 'measured', B.trades()[0].left_out); assert(!B.notes.some((n) => /I didn't close this one|couldn't close/.test(n)));
});
test('the broker\'s closing row comes late: the trade is measured when it does, from the real fill', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); B.to(at('15:55')); await paper.tick(); const row = B.orders[B.orders.length - 1]; B.hidden.add(row.id); B.to(at('15:55', 20)); await auto.tick(); await run('16:00', '16:15');
  assert.strictEqual(B.trades()[0].status, 'closed'); assert.strictEqual(B.trades()[0].cost_state, undefined); B.hidden.clear(); await run('16:20', '16:25');
  const t = B.trades()[0]; assert.strictEqual(t.cost_state, 'measured'); assert.strictEqual(t.exit_price, row.avgPrice); assert(Math.abs(t.net_pl - (B.balance - 1000)) < 0.02);
});
test('server down from the entry to the next morning: closed at once, and left out of the count', async () => {
  await fresh(); await start(); B.fail.db = (sql, a) => /INSERT INTO sync_rows/.test(sql) && B.positions.length && (a[0] === 'trades' || a[1] === 'talon_paper_slot');
  for (let t = at('9:30', 0); !B.positions.length; t += 5 * M) { B.to(t + 7e3); await paper.tick(); }
  B.fail.db = null; B.positions[0].sl = null; const next = DAY + 24 * H; B.to(at('9:35', 7, next)); await paper.tick(); B.to(at('9:40', 7, next)); await paper.tick(); await auto.tick(); B.to(at('9:45', 20, next)); await auto.tick();
  assert.strictEqual(B.positions.length, 0); const t = B.trades()[0]; assert(t.left_out && /after its 3:55/.test(t.left_out), JSON.stringify(t));
});
test('a report that could not be sent goes out later, once', async () => {
  await fresh(); await start(); for (let i = 1; i <= 10; i++) B.rows.set(`trades|x${i}`, { persona: 'talon', setup: 'strat:noise_band', status: 'closed', cost_state: 'measured', net_pl: 5, qty: 0.02, opened_at: at('9:00') + i });
  const T2 = require('../telegram'), b = T2.botFor(), ok = b.sendMessage; b.sendMessage = async () => { throw new Error('telegram down'); }; await settle(); assert.strictEqual(B.notes.length, 0);
  b.sendMessage = ok; await settle(); assert.strictEqual(B.notes.length, 0, 'not hammered: 30 minutes'); B.now += 31 * M; await settle(); await settle(); assert.strictEqual(B.notes.filter((n) => /10 of 30/.test(n)).length, 1);
});
test('a report stuck in Telegram never holds up the 3:55 exit or the loop', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); const s = await paper.load(); s.outbox = [{ text: 'stuck', tries: 0, next: 0 }]; B.set('talon_paper_test', s);
  const b = require('../telegram').botFor(), ok = b.sendMessage; b.sendMessage = () => new Promise(() => {}); const imm = global.setTimeout; global.setTimeout = (fn, ms, ...x) => (ms > 100e3 ? setImmediate(() => {}) : imm(fn, ms, ...x));
  try { B.to(at('15:55')); await paper.tick(); assert.strictEqual(B.positions.length, 0, 'out at 3:55'); B.to(at('15:55', 20)); assert(!/already running/.test((await auto.tick()).skipped)); } finally { b.sendMessage = ok; global.setTimeout = imm; }
});
test('one empty answer about positions does not lose an open trade', async () => {
  await fresh(); await start(); await run('9:30', '13:00'); const p = B.positions[0]; B.hidden.add(p.id); await run('13:05', '13:05'); assert.strictEqual(B.trades()[0].status, 'open'); assert(!B.notes.some((n) => /closed BUY/.test(n)), 'no false "closed"');
  await run('13:10', '13:20'); assert.strictEqual(B.trades()[0].status, 'closed', 'three empty looks: booked'); B.hidden.clear();
  await run('13:25', '16:05'); assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.positions.length, 0); assert.strictEqual(B.trades()[0].cost_state, 'measured', B.trades()[0].left_out);
});
test('the broker refuses the 3:55 close and he closes it by hand: his close, left out', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); B.fail.close = 'busy'; await run('15:55', '15:55'); B.fail.close = null; B.now += 60e3; B.close(B.positions[0], B.bid() + 40); await run('16:00', '16:15');
  assert.strictEqual(B.trades()[0].cost_state, 'left out');
});
test('a database blip before the order leaves is not an order that got lost', async () => {
  await fresh(); await start(); let n = 0; B.fail.db = (sql) => /trade_creds/.test(sql) && B.get('talon_paper_slot') && JSON.parse(B.get('talon_paper_slot')).sent && n++ < 1; await run('9:30', '16:05');
  assert(!B.notes.some((x) => /talon-paper-lost/.test(x))); assert.strictEqual(B.log.filter((x) => x.open).length, 1, 'the next candle can still trade');
});
test('a plain yes to "end the test?" ends it: the judge sees the question', async () => {
  await fresh(); await start(); const I = require('../intentJudge'); let seen = ''; I._setAsk(async (_s, u) => { seen = u; return /end the test\?/i.test(u) ? 'YES' : 'NO'; });
  assert(/not ended/.test(await paper.tag('PAPER_TEST_END', { asked: 'yes', persona: 'ara', context: 'A.R.A.: want some lunch?' }))); I._clear();
  assert(/✓ ended/.test(await paper.tag('PAPER_TEST_END', { asked: 'yes', persona: 'ara', context: 'A.R.A.: Should I end the test?' })), seen);
});
test('any lost answer is looked into, whatever its words: dropped while reading, or a server error in JSON', async () => {
  for (const kind of ['terminated', '500']) {
    await fresh(); await start(); const f = global.fetch; let once = true;
    global.fetch = async (u, o) => { const r = await f(u, o); if (!(once && o && o.method === 'POST' && /\/orders$/.test(u))) return r; once = false; return kind === '500' ? { ok: false, status: 500, headers: { get: () => null }, text: async () => '{"s":"error","errmsg":"Something went wrong"}' } : { ...r, text: async () => { throw new TypeError('terminated'); } }; };
    try { await run('9:30', '16:05'); } finally { global.fetch = f; }
    assert.strictEqual(B.log.filter((x) => x.open).length, 1, kind); assert.strictEqual(B.trades().length, 1); assert.strictEqual(B.trades()[0].cost_state, 'measured'); assert(!B.notes.some((n) => /was rejected/.test(n)));
  }
});
test('a slow broker and a moved price: the order is known by what really left', async () => {
  await fresh(); await start(); const f = global.fetch; let slow = true;
  global.fetch = async (u, o) => { if (slow && o && o.method === 'POST' && /\/orders$/.test(u)) { slow = false; B.now += 70e3; await f(u, o); throw new Error('fetch failed'); } return f(u, o); };
  try { await run('9:30', '16:05'); } finally { global.fetch = f; }
  assert.strictEqual(B.log.filter((x) => x.open).length, 1); assert.strictEqual(B.trades().length, 1); assert.strictEqual(B.positions.length, 0);
});
test('a 3:55 close with no answer that goes through a moment later is still his; a hung Telegram does not hold the retry', async () => {
  await fresh(); await start(); await run('9:30', '15:50'); const f = global.fetch; let p = null;
  global.fetch = async (u, o) => { if (!p && o && o.method === 'DELETE') { p = B.positions[0]; throw new Error('timed out'); } return f(u, o); };
  const L = require('../loud'), was = L.tellAra; L.tellAra = () => new Promise(() => {});
  try { B.to(at('15:55')); await paper.tick(); B.to(at('15:55', 12)); B.close(p, B.bid()); B.to(at('15:55', 20)); await auto.tick(); await run('16:00', '16:15'); } finally { global.fetch = f; L.tellAra = was; }
  assert.strictEqual(B.trades()[0].cost_state, 'measured', B.trades()[0].left_out); assert(!B.notes.some((n) => /I didn't close/.test(n)));
});
test('it REPLACES what he traded: after either way of switching on, only the Nasdaq on this strategy can order, on every market', async () => {
  for (const how of ['start', 'trading on']) {
    await fresh(); if (how === 'start') await start(); else await sw.startAll(); B.now = at('10:00'); assert.strictEqual(B.get('talon_halt'), '0'); assert.strictEqual(B.get('auto_trade'), '1');
    for (const sym of ['XAUUSD', 'BTCUSD', 'NAS100', 'EURUSD', 'GBPUSD', 'USDJPY']) for (const x of [{}, { minStop: false }, { limitPrice: 100 }, { strategy: 'playbook' }]) await assert.rejects(tl.tlPlaceOrder({ symbol: sym, side: 'buy', stopLoss: 1, ...x }), /running the Nasdaq noise band test/, `${how} ${sym}`);
    await run('9:30', '16:05'); const o = B.log.filter((x) => x.open); assert.strictEqual(o.length, 1); assert.strictEqual(B.trades()[0].setup, 'strat:noise_band');
  }
});
test('its setting is lost, broken or changed, or the database was down at boot: put back or nothing trades, never the old playbook', async () => {
  for (const v of [null, 'not json', '{}', '{"NAS100":{"base":"playbook","windows":[]},"XAUUSD":{"base":"donchian","windows":[]}}']) {
    await fresh(); await start(); if (v == null) B.rows.delete('app_settings|talon_strategies'); else B.set('talon_strategies', v); B.to(at('9:40', 20)); const r = await auto.tick();
    assert(/demo test, so only that strategy trades/.test(r.skipped), JSON.stringify(r)); const c = JSON.parse(B.get('talon_strategies')); assert.strictEqual(c.NAS100.base, 'noise_band'); if (v && /donchian/.test(v)) assert.strictEqual(c.XAUUSD.base, 'donchian');
  }
  await fresh(); B.rows.delete('app_settings|talon_paper_test'); B.rows.delete('app_settings|talon_strategies'); await sw.on(); B.fail.db = (sql, a) => /INSERT/.test(sql) && a[1] === 'talon_paper_test'; B.to(at('9:40', 20));
  let r = await auto.tick(); assert(/crashed/.test(r.skipped), 'not set up = no trading at all'); B.fail.db = null; B.to(at('9:45', 20)); r = await auto.tick(); assert(/demo test/.test(r.skipped)); assert.strictEqual((await paper.load()).status, 'running');
});
test('a point worth $100 instead of $10: the start is refused in plain words and not used up; mid-test he is told once', async () => {
  await fresh({ contract: 100 }); const r = await start(); assert(/NOT started.*\$100 a lot.*every trade would be refused/.test(r), r); assert.strictEqual(B.get('talon_halt'), '1'); assert(!(await paper.load()).usedStart);
  await sw.on(); await run('9:30', '16:05'); assert.strictEqual(B.log.length, 0); const n = B.notes.filter((x) => /talon-paper-wide/.test(x)); assert.strictEqual(n.length, 1); assert(/\$100 a lot/.test(n[0]));
  await fresh(); assert(/Size: a Nasdaq point is worth \$10 a lot/.test(await start())); assert.strictEqual(B.get('auto_trade'), '1'); assert.strictEqual(B.get('talon_halt'), '0');
});
test('set-up failed at boot: its own clock, the loop and the start all set it up themselves, and nothing hangs', async () => {
  const lost = () => { B.rows.delete('app_settings|talon_paper_test'); B.rows.delete('app_settings|talon_strategies'); };
  const inTime = (p) => { let done = false; return Promise.race([p.then((x) => { done = true; return x; }), (async () => { for (let i = 0; i < 5000 && !done; i++) await new Promise(setImmediate); if (!done) throw new Error('it hangs'); return p; })()]); };
  await fresh(); lost(); B.to(at('9:55')); await inTime(paper.tick()); assert.strictEqual((await paper.load()).status, 'ready'); B.to(at('9:55', 20)); await inTime(auto.tick());
  await fresh(); lost(); assert(/✓/.test(await inTime(start()))); assert.strictEqual(JSON.parse(B.get('talon_strategies')).NAS100.base, 'noise_band');
  // half way: the strategy was written, the test was not; ending it later still gives the playbook back
  await fresh(); B.rows.delete('app_settings|talon_paper_test'); await inTime(start()); require('../intentJudge')._setAsk(async () => 'YES'); require('../intentJudge')._clear();
  await paper.tag('PAPER_TEST_END', { asked: 'end it', persona: 'ara' }); assert.strictEqual(JSON.parse(B.get('talon_strategies')).NAS100.base, 'playbook');
});
test('an old point value is not used when it cannot be read again', async () => {
  await fresh(); await start(); tl._staleContracts(); B.fail.details = true; await run('9:30', '16:05'); assert.strictEqual(B.log.length, 0); assert.strictEqual(B.notes.filter((n) => /talon-paper-nosize/.test(n)).length, 1);
});
test('impossible prices stay out of the 9 PM recap too', async () => {
  await fresh(); const day = new Date(); B.rows.set('trades|b', { persona: 'talon', symbol: 'XAUUSD', side: 'sell', status: 'closed', outcome: 'loss', realized_pl: -3620, bad_fill: true, opened_at: +day - 1000, closed_at: +day });
  B.rows.set('trades|g', { persona: 'talon', symbol: 'XAUUSD', side: 'sell', status: 'closed', outcome: 'win', realized_pl: 4, opened_at: +day - 1000, closed_at: +day });
  await require('../talonAlerts').runDailyRecap(); const n = B.notes.find((x) => /recap/.test(x)); assert(/Realized \+\$4\.00/.test(n) && /Left out: 1/.test(n), n);
});
test('limits resting from the other desks are cancelled when the test starts', async () => {
  await fresh(); B.set('talon_quick_pending', [{ sym: 'XAUUSD', orderId: 'q1' }]); let del = 0; B.fail.http = (m, p) => { if (m === 'DELETE' && /orders\/q1/.test(p)) del++; return null; };
  await start(); assert.strictEqual(del, 1);
});
test('PAPER_TEST=off lets everything else trade; a failed switch-on does not use up the start; an unfilled order does not block the day', async () => {
  await fresh(); process.env.PAPER_TEST = 'off'; try { assert.strictEqual(await paper.gate('XAUUSD'), ''); assert.strictEqual(await paper.active(), false); } finally { delete process.env.PAPER_TEST; }
  B.fail.db = (sql, a) => /INSERT/.test(sql) && a[1] === 'talon_halt'; await assert.rejects(start(), /nothing started/); B.fail.db = null; assert.strictEqual((await paper.load()).status, 'ready'); assert(/✓/.test(await start()));
  B.rows.set('trades|u', { persona: 'talon', symbol: 'NAS100', side: 'buy', setup: 'strat:noise_band', status: 'unknown', given_up: 'the broker never filled it', opened_at: at('9:50') }); await run('9:30', '16:05'); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});
test('switched to the live account with a test trade open: he is told once, nothing on live is touched', async () => {
  await fresh(); await start(); await run('9:30', '13:00'); B.env = 'live'; B.set('talon_account', 'live'); await run('13:05', '16:05');
  assert.strictEqual(B.notes.filter((n) => /talon-paper-parked/.test(n)).length, 1); assert.strictEqual(B.positions.length, 1); assert.strictEqual(B.log.filter((x) => x.open).length, 1);
});

(async () => {
  for (const [n, f] of T.filter(([x]) => !process.env.ONLY || x.includes(process.env.ONLY))) { try { await f(); } catch (e) { out(`FAILED: ${n}\n${e.stack}\nerrors: ${errs.slice(0, 5).join('\n')}`); process.exit(1); } }
  out(`talon paper ok (${T.length} checks)`); process.exit(0);
})();
