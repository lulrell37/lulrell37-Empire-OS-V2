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
  Object.assign(B, { positions: [], orders: [], log: [], notes: [], fail: {}, balance: 1000, env: 'demo', historyFrom: 0, maxBars: 0, now: at('9:00') }, over);
  B.hidden.clear(); errs.length = 0; paper._reset(); tl.tlReset();
  B.set('talon_account', 'demo'); B.set('talon_halt', '1'); B.set('auto_trade', '0');
  await paper.seed();
};
const run = async (from, to, { fast = true, main = true } = {}) => { let r; for (let t = at(from, 0); t <= at(to, 0); t += 5 * M) { if (fast) { B.to(t + 7e3); r = await paper.tick(); } if (main) { B.to(t + 20e3); await auto.tick(); } } return r; };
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
  await fresh(); await start(); for (let i = 1; i <= 9; i++) put(i, 5); await paper.judge(); assert.strictEqual(B.notes.length, 0, 'quiet until 10');
  put(10, -3); put(11, 9000, { cost_state: 'left out', left_out: 'x', bad_fill: true }); await paper.judge(); await paper.judge();
  assert.strictEqual(B.notes.length, 1, 'once'); assert(/10 of 30/.test(B.notes[0]) && /\+\$42\.00 after costs/.test(B.notes[0]), B.notes[0]);
  for (let i = 12; i <= 31; i++) put(i, 2); await paper.judge(); assert(/Verdict.*PASS/.test(B.notes[1])); assert.strictEqual((await paper.load()).status, 'running', 'stays on demo after a pass');
  for (let i = 40; i < 60; i++) put(i, -30); await paper.judge(); assert.strictEqual((await paper.load()).status, 'failed'); assert(/stopped the .* test early/.test(B.notes[B.notes.length - 1]));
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

(async () => {
  for (const [n, f] of T) { try { await f(); } catch (e) { out(`FAILED: ${n}\n${e.stack}\nerrors: ${errs.slice(0, 5).join('\n')}`); process.exit(1); } }
  out(`talon paper ok (${T.length} checks)`); process.exit(0);
})();
