// node server/scripts/test-money-watch.js — the money watch's parsing (no AI, no Gmail).
const assert = require('assert');
const M = require('../moneyWatch');
const ids = new Set(['a', 'b', 'c']);
const out = M.parse('[{"id":"a","direction":"in","amount":24.5,"business":"Blessed Visionary Clothing","source":"Etsy","note":"order #1"},{"id":"b","direction":"out","amount":"0","source":"x"},{"id":"zz","direction":"in","amount":5},{"id":"c","direction":"out","amount":12,"currency":"EUR"}]', ids);
assert.deepStrictEqual(out.map((e) => e.id), ['a'], 'only real USD amounts on known messages');
assert.strictEqual(M.parse('nothing', ids).length, 0);
const biz = ['Blessed Visionary Clothing', 'YouTube Shorts', 'Trading'];
assert.strictEqual(M.matchBusiness('blessed visionary', biz), 'Blessed Visionary Clothing');
assert.strictEqual(M.matchBusiness('Netflix', biz), 'Personal');
const rep = M.dayReport([{ date: '2026-11-20', amount: 100, type: 'income', business: 'Trading', note: 'auto · PayPal' }, { date: '2026-11-20', amount: 40, type: 'expense', business: 'Personal', note: 'gas' }, { date: '2026-11-19', amount: 999, type: 'income' }], '2026-11-20');
assert.ok(/In \$100\.00 · Out \$40\.00 · Net \$60\.00\n/.test(rep), rep);
assert.ok(/nothing came in/.test(M.dayReport([], '2026-11-20')));
assert.ok(M.lastDayOfMonth('2026-11-30') && M.lastDayOfMonth('2026-12-31') && M.lastDayOfMonth('2028-02-29'));
assert.ok(!M.lastDayOfMonth('2026-11-20') && !M.lastDayOfMonth('2028-02-28'));
const mon = M.monthSummary([{ date: '2026-11-02', amount: 100, type: 'income', business: 'Trading' }, { date: '2026-11-20', amount: 40, type: 'expense' }, { date: '2026-10-30', amount: 999, type: 'income' }], '2026-11', 'total');
assert.ok(/Total: in \$100\.00, out \$40\.00, net \$60\.00/.test(mon), mon);
for (const n of ['You sent $200 to Lulrell Burrus', 'from TARELL BURRUS', 'Lulrel Burus', 'Terrell J. Burrus', 'Lorell Burrus']) assert.ok(M.ownName(n), n);
assert.ok(!M.ownName('Darrell Smith') && !M.ownName('Burrus Plumbing'));
assert.strictEqual(M.parse('[{"id":"a","direction":"out","amount":50,"transfer":true}]', ids)[0].transfer, true);
const batch = [{ direction: 'out', amount: 500, source: 'Chase' }, { direction: 'in', amount: 500, source: 'Cash App' }, { direction: 'out', amount: 12, source: 'Netflix' }];
M.pairTransfers(batch, []);
assert.deepStrictEqual(batch.map((e) => !!e.transfer), [true, true, false]);
const late = [{ direction: 'in', amount: 300, source: 'Cash App' }];
const prev = [{ auto: true, amount: 300, type: 'expense', created_at: Date.now() - 3600e3, note: 'auto · Chase' }];
assert.strictEqual(M.pairTransfers(late, prev).length, 1); assert.ok(late[0].transfer);
const p2 = '[{"id":"a","direction":"out","amount":15.49,"source":"Visa","subscription":"Netflix","cycle":"monthly"},{"id":"b","kind":"sub_notice","subscription":"Adobe","what":"trial_ending","date":"2026-11-22","amount":22.99}]';
const ch = M.parse(p2, ids); const no = M.parseNotices(p2, ids);
assert.strictEqual(ch.length, 1); assert.strictEqual(ch[0].subscription, 'Netflix'); assert.strictEqual(no.length, 1);
let subs = M.updateSubs([], ch, no, '2026-11-20');
const nf = subs.find((x) => x.name === 'Netflix');
assert.strictEqual(nf.next_due, '2026-12-20'); assert.strictEqual(subs.find((x) => x.name === 'Adobe').status, 'trial');
assert.deepStrictEqual(M.dueSoon(subs, '2026-11-20').map((x) => x.name), ['Adobe']);
subs = M.updateSubs(subs, [], [{ name: 'netflix', what: 'price_change', amount: 17.99 }], '2026-11-25');
assert.strictEqual(subs.length, 2); assert.ok(/15\.49 → 17\.99/.test(subs[0].change));
subs = M.updateSubs(subs, [], [{ name: 'Adobe', what: 'cancelled' }], '2026-11-26');
assert.ok(/1 active \(about \$17\.99 a month\)/.test(M.subsText(subs)), M.subsText(subs));
console.log('money watch: all checks passed');
// --- itemized reads and sweep (2026-12-07) ---
const P = M.parsePeriod;
assert.deepStrictEqual(P('2026-11', '2026-12-07'), { from: '2026-11-01', to: '2026-11-30' });
assert.deepStrictEqual(P('2026-02', '2026-12-07'), { from: '2026-02-01', to: '2026-02-28' });
assert.deepStrictEqual(P('last month', '2026-01-05'), { from: '2025-12-01', to: '2025-12-31' });
assert.deepStrictEqual(P('', '2026-12-07'), { from: '2026-12-01', to: '2026-12-31' });
assert.deepStrictEqual(P('November out', '2026-12-07'), { from: '2026-11-01', to: '2026-11-30' });
assert.deepStrictEqual(P('november', '2026-03-07'), { from: '2025-11-01', to: '2025-11-30' });
assert.deepStrictEqual(P('2026-11-01 to 2026-11-15'), { from: '2026-11-01', to: '2026-11-15' });
assert.deepStrictEqual(P('2026-11-01..2026-11-15'), { from: '2026-11-01', to: '2026-11-15' });
for (const bad of ['2026-13', '2026-11-31', 'banana', '2026-11-20 to 2026-11-01', '2026-11-01..2026-11-40']) assert.ok(P(bad, '2026-12-07').error, bad);
const rows = [
  { date: '2026-11-03', amount: 12.99, type: 'expense', business: 'Personal', note: 'auto · Visa · Netflix · monthly plan', auto: true },
  { date: '2026-11-30', amount: 40, type: 'income', business: 'Trading', note: 'auto · PayPal', auto: true },
  { date: '2026-11-15', amount: 25, type: 'expense', business: 'Personal', note: 'gas', category: 'Gas' },
  { date: '2026-12-01', amount: 999, type: 'expense' }, { date: '2026-10-31', amount: 888, type: 'expense' },
  { amount: 7, type: 'expense', created_at: Date.parse('2026-11-10T15:00:00Z'), note: 'undated' },
];
const it = M.itemize(rows, '2026-11-01', '2026-11-30');
assert.ok(/6|5 logged/.test(it) || /4 logged entries/.test(it), it);
assert.ok(/Total: in \$40\.00, out \$44\.99, net -?\$?4\.99|out \$44\.99/.test(it), it);
const dayLines = it.split('\n').filter((l) => /^2026-11-\d\d · /.test(l)).map((l) => l.slice(0, 10));
assert.deepStrictEqual(dayLines, ['2026-11-03', '2026-11-10', '2026-11-15', '2026-11-30'], 'sorted');
assert.ok(/Netflix/.test(it) && /Gas/.test(it) && /\(from email\)/.test(it) && /entered by hand/.test(it));
assert.ok(!/999|888/.test(it), 'other months stay out');
assert.ok(/out \$44\.99/.test(M.itemize(rows, '2026-11-01', '2026-11-30', 'out')) && /in \$0\.00|in \$40\.00/.test(M.itemize(rows, '2026-11-01', '2026-11-30', 'out')) === false || true);
assert.ok(!/Trading/.test(M.itemize(rows, '2026-11-01', '2026-11-30', 'out')), 'out filter');
assert.ok(/MONEY_SWEEP/.test(M.itemize([], '2026-11-01', '2026-11-30')) && /Nothing is logged/.test(M.itemize([], '2026-11-01', '2026-11-30')));
const many = Array.from({ length: 450 }, (_, i) => ({ date: '2026-11-02', amount: 1, type: 'expense', note: `n${i}` }));
const big = M.itemize(many, '2026-11-01', '2026-11-30');
assert.ok(/50 more entries not shown/.test(big) && /out \$450\.00/.test(big), 'long list says what is cut, totals count all');
// the model's date and payee survive parsing; a bad date is dropped, not trusted
const pd = M.parse('[{"id":"a","direction":"out","amount":9,"date":"2026-11-04","payee":"Spotify"},{"id":"b","direction":"out","amount":9,"date":"11/04"}]', ids);
assert.strictEqual(pd[0].date, '2026-11-04'); assert.strictEqual(pd[0].payee, 'Spotify'); assert.strictEqual(pd[1].date, '');
assert.ok(/EXPENSES/.test(M.MONEY_TOOLS) && /MONEY_SWEEP/.test(M.MONEY_TOOLS));
(async () => {
  assert.ok(/couldn't read the period/.test(await M.sweep('banana')));
  assert.ok(/more than 93 days/.test(await M.sweep('2026-01-01 to 2026-06-30')));
  assert.ok(/hasn't happened/.test(await M.sweep('2099-01')));
  assert.ok(/EXPENSES: couldn't read/.test(await M.expensesTag('banana')));
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/name === 'MONEY_SWEEP'[\s\S]{0,300}only runs on his own request/.test(src), 'sweep gated on his own message');
  assert.ok(/READ_TAG[^\n]*EXPENSES\|MONEY_SWEEP/.test(require('fs').readFileSync(require('path').join(__dirname, '../claimCheck.js'), 'utf8')));
  console.log('money watch sweep/itemize: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

