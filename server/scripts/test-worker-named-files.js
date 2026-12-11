// node server/scripts/test-worker-named-files.js — Drive files a code job's task names WITHOUT
// links get granted (resolved to ids at dispatch); files its own [SEARCH_DRIVE] finds join the
// grant; anything else still gets refused. All stubbed.
process.env.WORKER_POLL_MS = '10';
const Module = require('module');
const assert = require('assert');
const settings = { switch_worker_auto_rerun: 'off' };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { newId: () => 'abcdef0123456789abcdef', getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './redeploy') return { publicUrl: () => 'https://srv.example' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const WT = require('../workerTools');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ID = (c) => c.repeat(25);
const DRIVE = { 'IMG_2041.jpg': ID('a'), 'Brand Photo 1.png': ID('b'), 'notes.pdf': ID('c') };
const find = async (n) => (DRIVE[n] ? [{ id: DRIVE[n], name: n }] : []);

(async () => {
  // Name extraction
  assert.deepStrictEqual(W.driveNamesIn('Use IMG_2041.jpg and notes.pdf from his Drive'), ['IMG_2041.jpg', 'notes.pdf']);
  assert.deepStrictEqual(W.driveNamesIn('Drive photos "Brand Photo 1.png" please'), ['Brand Photo 1.png']);
  // false positives: code files, paths, URLs, unquoted prose, quoted code with no Drive talk
  assert.deepStrictEqual(W.driveNamesIn('Edit server/workers.js and package.json, see https://x.com/a/pic.jpg'), []);
  assert.deepStrictEqual(W.driveNamesIn('Say "hello there" in the reply'), []);
  assert.deepStrictEqual(W.driveNamesIn('Look in drive for "a/b {x}"'), []);
  assert.deepStrictEqual(W.driveNamesIn(''), []);
  assert.ok(W.driveNamesIn(Array.from({ length: 40 }, (_, i) => `p${i}.jpg`).join(' ')).length <= 20, 'capped');
  // Resolution: only names that exist exactly
  assert.deepStrictEqual(await W.namedDriveIds('IMG_2041.jpg missing.jpg', find), [ID('a')]);
  assert.deepStrictEqual(await W.namedDriveIds('IMG_2041.jpg', async () => { throw new Error('drive down'); }), [], 'a failing lookup grants nothing and never throws');

  const dispatched = [], issues = {};
  let n = 70, runId = 900; const runs = [];
  W._setDeps({
    driveFindExact: find,
    repo: () => ({ owner: 'o', repo: 'r' }), tell: async () => {},
    gh: async (p, o = {}) => {
      if (/\/issues$/.test(p) && o.method === 'POST') { const k = ++n; issues[k] = []; return { number: k, html_url: `https://gh/i/${k}` }; }
      if (/\/dispatches$/.test(p)) { const c = o.body.client_payload; dispatched.push(c); runs.push({ id: ++runId, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'https://gh/run' }); return {}; }
      if (/\/actions\/runs\?/.test(p)) return { workflow_runs: runs };
      const m = /\/issues\/(\d+)\/comments/.exec(p); if (m) return issues[m[1]] || [];
      return {};
    },
  });
  const w = await W.start({ kind: 'code', title: 'Use reference photos', task: 'Build the page using IMG_2041.jpg (Drive); also "Brand Photo 1.png"' });
  for (let i = 0; i < 100 && !dispatched.length; i++) await sleep(10);
  const first = dispatched[0];
  assert.match(first.files_token, /^[0-9a-f]{48}$/, 'named files produce a files token');
  assert.ok(await W.fileGrant(first.files_token, ID('a')), 'named file granted');
  assert.ok(await W.fileGrant(first.files_token, ID('b')), 'quoted name with a file extension granted');
  assert.strictEqual(await W.fileGrant(first.files_token, ID('c')), null, 'an unrelated file is still refused');
  assert.strictEqual(await W.fileGrant('wrong', ID('a')), null);

  // Search-time grant, through the job's tools token
  const toolsToken = first.tools_token;
  assert.ok(toolsToken, 'tools token exists');
  assert.strictEqual(await W.fileGrant(toolsToken, ID('c')), null, 'before any search nothing extra');
  const wid = String(first.worker);
  WT._setDeps({ runtime: {
    findTags: (t) => [...String(t).matchAll(/\[(\w+): ([^\]]*)\]/g)].map((m) => ({ name: m[1], arg: m[2] })),
    runInjections: async (body) => `Drive matches:\n• 2026-12-01  notes.pdf  [id:${ID('c')}]\n(${body})`,
    applyEffects: async () => ({ notes: [], warnings: [], confirms: [] }),
  } });
  const rec = await WT.run(wid, '[SEARCH_DRIVE: notes]');
  assert.match(rec, /worker-files/);
  assert.ok(await W.fileGrant(toolsToken, ID('c')), 'file found by search is granted (tools token)');
  assert.ok(await W.fileGrant(first.files_token, ID('c')), 'and by the files token');
  assert.strictEqual(await W.fileGrant(toolsToken, ID('d')), null, 'a file never found stays refused');
  // Another worker's token does not get this worker's search results
  const other = await WT.grantTools({ id: 999 });
  assert.strictEqual(await W.fileGrant(other, ID('c')), null, 'another job cannot use it');
  // Only SEARCH_DRIVE grants: LIST_NOTES output with ids does not
  await WT.run(wid, '[LIST_NOTES: 5]');
  assert.strictEqual(await W.fileGrant(toolsToken, ID('e')), null);
  // junk ids in a receipt are ignored
  assert.deepStrictEqual(WT.idsFromReceipt('[id:short] [id:' + ID('f') + ']'), [ID('f')]);
  // cap
  const many = Array.from({ length: 80 }, (_, i) => String(i).padStart(2, '0') + 'x'.repeat(22));
  const added = await WT.addFiles('77', many);
  assert.ok(added.length <= 60, 'per-job cap');
  // revoke clears
  await WT.revoke(wid);
  assert.strictEqual(await W.fileGrant(first.files_token, ID('c')) , null, 'revoked after the job ends');
  console.log('ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
