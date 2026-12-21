// node server/scripts/test-money-sources.js — whose money is whose (moneySources.js), the early Claude recheck (claudeSub.js), deleted builds (workers.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
process.env.CLAUDE_SUBSCRIPTION = 'on'; process.env.CLAUDE_CODE_OAUTH_TOKEN = process.env.CLAUDE_CODE_OAUTH_TOKEN || 'x';
const assert = require('assert'); const store = {}, ss = require('../syncStore');
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(Date.now());
let rev, biz; const put = [];
ss.getSetting = async (k, d) => (k in store ? store[k] : d); ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async (t) => (t === 'revenue' ? rev : biz); ss.upsertSyncRow = async (t, id, d) => { put.push([id, d]); rev = rev.map((r) => (r.sync_id === id ? { sync_id: id, ...d } : r)); };
const M = require('../moneySources');
const r = (id, amount, note, x = {}) => ({ sync_id: id, amount, note: `auto · Cash App · ${note}`, type: 'income', business: 'Personal', date: day, auto: true, ...x });
(async () => {
  biz = [{ business: 'Lawn Care / Junk Removal' }, { business: 'Empire Digital' }];
  rev = [r('1', 900, 'Payment received from Dan Hill'), r('2', 200, 'Payment from Dan Hill for materials'), r('3', 75, 'Payment from Dan Hill for gas'), r('4', 400, 'Payment received from Bea Hill for supplies'), r('5', 50, 'Payment from Stan Lee for haircut'), r('6', 740, 'payment from Dan Hill'), r('7', 100, 'Payment to Dan Hill', { type: 'expense' }), r('8', 52, 'Payment received for materials')];
  for (const [n, v] of [['for materials', 1], ['for gas', 1], ['to cover the materials', 1], ['reimbursement', 1], ['for a haircut', 0], ['for painting the house', 0], ['for lawn work', 0]]) assert.strictEqual(M.covers({ note: n }), !!v, n);
  assert(!M.covers({ note: 'for materials', type: 'expense' }));
  const u = M.unplaced(rev, {}); assert.strictEqual(u[0].name, 'Dan Hill'); assert.strictEqual(u[0].total, 1640, 'materials and gas are not his pay'); assert(!u.some((x) => x.name === 'Bea Hill'));
  const asks = []; assert.strictEqual(await M.askOnce(async (t) => asks.push(t)), 1); assert(/Dan Hill: \$1,640\.00 in 2 payments/.test(asks[0]) && !/Stan/.test(asks[0])); assert.strictEqual(await M.askOnce(async (t) => asks.push(t)), 0, 'asked once');
  assert(/only his own message/.test(await M.teach('Dan | lawn care', { asked: '' }))); assert(!put.length);
  assert(/isn't on his list/.test(await M.teach('Dan Hill | Painting', { asked: 'Dan is painting' })));
  assert(/more than one matches/.test(await M.teach('Hill | lawn care', { asked: 'x is lawn care' })));
  const t = await M.teach('Dan | lawn care', { asked: 'Dan is my lawn care work' }); assert(/✓ Dan Hill is Lawn Care/.test(t) && /3 earlier/.test(t), t);
  assert.strictEqual(rev.find((x) => x.sync_id === '2').business, 'Personal', 'materials money never becomes business income'); assert.strictEqual(rev.find((x) => x.sync_id === '1').business, 'Lawn Care / Junk Removal'); assert(!('sync_id' in put[0][1]));
  const { rules } = await M.load(); assert.strictEqual(M.ruleFor({ payee: 'DAN HILL' }, rules).business, 'Lawn Care / Junk Removal'); assert.strictEqual(M.ruleFor({ note: 'x' }, rules), null); assert(/Dan Hill = Lawn Care/.test(M.known(rules)));
  assert(/NOT income: \$727\.00 in 4 payments/.test(await M.text()), await M.text());
  console.log('PASS whose money is whose; materials money is never income');

  const C = require('../claudeSub'), t0 = Date.now, log = [console.log, console.warn]; console.log = console.warn = () => {}; let now = t0(); Date.now = () => now;
  C.noteLimit(now + 3 * 86400e3, 'limit'); const a = C.subscriptionAvailable(); now += 31 * 60000; const still = C.limitedNow(), b = C.subscriptionAvailable(), c = C.subscriptionAvailable(); Date.now = t0; [console.log, console.warn] = log;
  assert.deepStrictEqual([a, still, b, c], [false, true, true, false], 'one try each half hour while it says limited'); console.log('PASS the Claude limit is rechecked early, one call at a time');

  const W = require('../workers'); let prs = [], branch404 = true, down = false;
  const err = (m) => { throw new Error(m); };
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), gh: async (p) => (down ? err('GitHub: 500 server') : /pulls/.test(p) ? prs : branch404 ? err('GitHub: Not Found') : { ahead_by: 2 }), getSetting: async () => '{}', setSetting: async () => {}, tell: async () => {} });
  const w = (b) => ({ kind: 'code', status: 'done', branch: b, pushed: 'pushed 1' });
  const g = w('g'); assert.strictEqual(await W.mergedInMain(g), 'dropped'); assert(!W.shippable(g), 'a deleted build is never offered again');
  prs = [{ merged_at: 'x' }]; const m = w('m'); assert.strictEqual(await W.mergedInMain(m), true); prs = []; branch404 = false; assert.strictEqual(await W.mergedInMain(w('l')), false);
  down = true; const d = w('d'); assert.strictEqual(await W.mergedInMain(d), null); assert(!d.dropped, 'GitHub being down deletes nothing'); console.log('PASS deleted builds stop being listed');
  console.log('ALL PASS'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.stack); process.exit(1); });
