// node server/scripts/test-business-changes.js — BUSINESS_RENAME / MERGE / RETIRE / RESTORE / READ_BUSINESS
// (server/personaTools.js) against an in-memory sync store: revenue follows a rename, a merge moves
// revenue and keeps the survivor's targets, retire keeps the row (active:false), changes are logged.
const Module = require('module');
const assert = require('assert');
const tables = { business_targets: new Map(), revenue: new Map() };
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async (sql, args) => { if (/UPDATE sync_rows SET deleted/.test(sql)) tables[args[0]].delete(args[1]); return { rows: [] }; } };
  if (req === './syncStore') return {
    syncedRow: async (t, id) => (tables[t] && tables[t].get(id)) || null,
    syncedRows: async (t) => [...tables[t].entries()].map(([sync_id, d]) => ({ ...d, sync_id })),
    upsertSyncRow: async (t, id, d) => { tables[t].set(id, { ...d }); },
    getSetting: async (k) => settings[k], setSetting: async (k, v) => { settings[k] = v; },
    newId: () => 'x', todayET: () => '2026-11-29',
  };
  if (req === './google' || req === './scoutLeads') return new Proxy({}, { get: () => () => {} });
  return load.call(this, req, parent, ...rest);
};
const T = require('../personaTools');
(async () => {
  const w = (name, arg) => T.writeTag({ name, arg }, 'atlas');
  tables.business_targets.set('Noir Zodiac Co.', { business: 'Noir Zodiac Co.', target: 500, week_goal: 100, notes: 'cases' });
  tables.business_targets.set('Side Gig', { business: 'Side Gig', target: 50, week_goal: 10, notes: '' });
  tables.revenue.set('r1', { business: 'Noir Zodiac Co.', amount: 40, type: 'income', date: '2026-11-10' });
  tables.revenue.set('r2', { business: 'Side Gig', amount: 25, type: 'income', date: '2026-11-12' });

  let r = await w('BUSINESS_RENAME', 'noir zodiac co. | Blessed Visionary');
  assert.match(r.ok, /Renamed 'Noir Zodiac Co.' to 'Blessed Visionary' — 1 revenue entries relinked/);
  assert.ok(!tables.business_targets.has('Noir Zodiac Co.') && tables.business_targets.get('Blessed Visionary').target === 500);
  assert.strictEqual(tables.revenue.get('r1').business, 'Blessed Visionary');
  assert.ok((await w('BUSINESS_RENAME', 'Nope | X')).warn);
  assert.ok((await w('BUSINESS_RENAME', 'Side Gig | blessed visionary')).warn, 'name clash refused');

  r = await w('BUSINESS_MERGE', 'Side Gig | Blessed Visionary');
  assert.match(r.ok, /\$25 month-to-date moved.*now \$65/);
  assert.ok(!tables.business_targets.has('Side Gig'));
  const bv = tables.business_targets.get('Blessed Visionary');
  assert.strictEqual(bv.target, 500);
  assert.match(bv.notes, /\(absorbed Side Gig on 2026-11-29\)/);
  assert.strictEqual(tables.revenue.get('r2').business, 'Blessed Visionary');

  r = await w('BUSINESS_RETIRE', 'Blessed Visionary | closed shop');
  assert.match(r.ok, /Retired/);
  const row = tables.business_targets.get('Blessed Visionary');
  assert.strictEqual(row.active, false); assert.strictEqual(row.retired_reason, 'closed shop'); assert.strictEqual(row.retired_at, '2026-11-29');
  assert.match(await T.readTag({ name: 'READ_BUSINESS', arg: 'blessed' }, 'ara'), /RETIRED 2026-11-29: closed shop.*\$65/);
  r = await w('BUSINESS_RESTORE', 'Blessed Visionary');
  assert.strictEqual(tables.business_targets.get('Blessed Visionary').active, true);
  assert.strictEqual(JSON.parse(settings.business_changes).length, 4);
  console.log('test-business-changes: ok');
})().catch((e) => { console.error(e); process.exit(1); });
