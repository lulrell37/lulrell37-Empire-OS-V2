// Memory readings in the heartbeat, the memory guard's choice (helper, then the server itself), and the
// worker-token grants that two jobs changing at once used to wipe. node server/scripts/test-mem-watch.js
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const MW = require('../memWatch');

// --- the guard's choice ---
const big = { pid: 2, kb: 400 * 1024, cmd: 'claude' };
assert.deepStrictEqual(MW.pick({ helpers: [big], serverKb: 900 * 1024, lowCount: 1 }), { kill: 'helper', proc: big }, 'a big helper goes first');
assert.deepStrictEqual(MW.pick({ helpers: [big], serverKb: 900 * 1024, lowCount: 5 }), { kill: 'helper', proc: big }, 'helper still first, even when long short');
const small = { pid: 3, kb: 30 * 1024, cmd: 'chrome' };
assert.strictEqual(MW.pick({ helpers: [small], serverKb: 900 * 1024, lowCount: 1 }), null, 'one low reading never restarts the server');
assert.deepStrictEqual(MW.pick({ helpers: [small], serverKb: 900 * 1024, lowCount: 2 }), { kill: 'server' }, 'two in a row, no helper: restart the server');
assert.deepStrictEqual(MW.pick({ helpers: [], serverKb: 500 * 1024, lowCount: 3 }), { kill: 'server' });
assert.strictEqual(MW.pick({ helpers: [], serverKb: 200 * 1024, lowCount: 9 }), null, 'a small server is not the hog: left alone');
assert.strictEqual(MW.pick({}), null, 'no data: nothing');
process.env.MEM_GUARD_SERVER_MB = '1000';
assert.strictEqual(MW.pick({ helpers: [], serverKb: 900 * 1024, lowCount: 3 }), null, 'MEM_GUARD_SERVER_MB raises the line');
delete process.env.MEM_GUARD_SERVER_MB;

// --- readings ---
const s = MW.snapshot(Date.UTC(2026, 11, 14, 1, 42));
for (const k of ['t', 'avail', 'total', 'rss', 'heap', 'ext']) assert.strictEqual(typeof s[k], 'number', k);
assert.ok(Array.isArray(s.top) && s.top.length <= 4);
for (const p of s.top) assert.ok(!/sk-ant|ghp_|--/.test(p.name), 'process names carry no arguments or keys');
assert.ok(JSON.stringify(Array(5).fill(s)).length < 3000, 'five readings stay small for a minute heartbeat');
const text = MW.lines([{ t: Date.UTC(2026, 11, 14, 1, 42), avail: 120, total: 2048, rss: 980, heap: 400, ext: 350, top: [{ name: 'node index.js', mb: 980 }, { name: 'claude', mb: 410 }] }]);
assert.match(text, /8:42 PM ET: 120 MB free of 2048 MB; server 980 MB \(heap 400, buffers 350\); biggest: node index\.js 980 MB, claude 410 MB/);
assert.ok(!/ — /.test(text), 'no " — " (onBoot splits the report on it)');
assert.strictEqual(MW.lines(null), '');
assert.strictEqual(MW.lines([{ nope: 1 }]), '');

// --- the outage report carries them ---
const { vanished } = require('../redeploy');
const t = Date.now();
const r = vanished({ at: t - 11 * 60000, boot: 1, mem: [{ t: t - 12 * 60000, avail: 90, total: 2048, rss: 1500, heap: 300, ext: 1100, top: [] }] }, t);
assert.match(r, /went down without warning/);
assert.match(r, /Last memory readings before it went down:\n.*90 MB free of 2048 MB; server 1500 MB/);
assert.strictEqual(r.split(' — ')[0], 'went down without warning', 'the headline split still works');
assert.match(vanished({ at: t - 20 * 60000, boot: 1 }, t), /No memory readings were saved/, 'an old heartbeat with none says so');
assert.strictEqual(vanished({ at: t - 20 * 60000, boot: 1, clean: true, mem: [] }, t), null);

// --- worker-token grants: changes at the same moment never wipe each other ---
(async () => {
  const WT = require('../workerTools');
  let store = '{}'; let failRead = false;
  const sync = {
    getSetting: async (k, f) => { await new Promise((r) => setTimeout(r, 5)); if (failRead) throw new Error('db down'); return store || f; },
    setSetting: async (k, v) => { await new Promise((r) => setTimeout(r, 5)); store = v; },
  };
  WT._setDeps({ sync });
  const a = await WT.grantTools({ id: 1 });
  // job 1 ends while jobs 2 and 3 start, all at once
  const [, b, c] = await Promise.all([WT.revoke(1), WT.grantTools({ id: 2 }), WT.grantTools({ id: 3 })]);
  assert.strictEqual(await WT.toolGrant(a, 1), null, 'the ended job lost its token');
  assert.ok(await WT.toolGrant(b, 2), 'job 2 keeps its token');
  assert.ok(await WT.toolGrant(c, 3), 'job 3 keeps its token');
  // a failed read never writes back an empty list
  failRead = true;
  await assert.rejects(WT.grantTools({ id: 4 }), /db down/);
  await assert.rejects(WT.revoke(2), /db down/);
  failRead = false;
  assert.ok(await WT.toolGrant(b, 2) && await WT.toolGrant(c, 3), 'a database blip wiped nobody');
  // and the chain carries on after a failure
  const e = await WT.grantTools({ id: 5 });
  assert.ok(await WT.toolGrant(e, 5) && await WT.toolGrant(c, 3));
  // unreadable JSON starts fresh (nothing in it to keep)
  store = 'not json';
  const f = await WT.grantTools({ id: 6 });
  assert.ok(await WT.toolGrant(f, 6));
  console.log('test-mem-watch: ok');
})().catch((e) => { console.error(e); process.exit(1); });
