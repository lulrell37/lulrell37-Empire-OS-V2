// node server/scripts/test-worker-upkeep.js — (B) J.A.R.V.I.S.'s engine checkout is
// fast-forwarded to main before a turn; (C) [WORKER_STATUS] says shipped / waiting to ship
// from main, and [WORKER_SHIP] skips an already-merged branch. Local git + mocked GitHub.
process.env.INTEGRATION_CHECK = "off"; // these ships test the direct single-branch merge; the integration check has its own test
const Module = require('module');
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const E = require('../jarvisEngine');
const W = require('../workers');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

(async () => {
  // ── B: engine checkout
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'upkeep-'));
  const origin = path.join(t, 'origin'), clone = path.join(t, 'clone'), other = path.join(t, 'other');
  fs.mkdirSync(origin);
  git(origin, 'init', '-q', '-b', 'main'); git(origin, 'config', 'user.email', 'a@b'); git(origin, 'config', 'user.name', 'a');
  fs.writeFileSync(path.join(origin, 'a.txt'), '1'); git(origin, 'add', '.'); git(origin, 'commit', '-qm', 'one');
  git(t, 'clone', '-q', origin, clone); git(clone, 'config', 'user.email', 'a@b'); git(clone, 'config', 'user.name', 'a');
  fs.writeFileSync(path.join(origin, 'a.txt'), '2'); git(origin, 'commit', '-qam', 'two');
  const tip = git(origin, 'rev-parse', 'HEAD');
  await E.ensureCurrent(clone);
  assert.strictEqual(git(clone, 'rev-parse', 'HEAD'), tip, 'fast-forwarded to main');
  const line = await E.checkoutLine(clone);
  assert.ok(line.startsWith(tip.slice(0, 7)) && /old/.test(line), line);
  assert.match(E.engineBrief('P', { readOnly: false, dir: clone, checkout: line }), /YOUR CHECKOUT[\s\S]*AUTHORITATIVE/);
  assert.doesNotMatch(E.engineBrief('P', { readOnly: false, dir: clone }), /YOUR CHECKOUT/);
  // once a minute: a new origin commit isn't fetched on an immediate second call
  fs.writeFileSync(path.join(origin, 'a.txt'), '3'); git(origin, 'commit', '-qam', 'three');
  await E.ensureCurrent(clone, Date.now());
  assert.notStrictEqual(git(clone, 'rev-parse', 'HEAD'), git(origin, 'rev-parse', 'HEAD'), 'throttled to once a minute');
  // dirty tree: skipped quietly, edits kept
  E._resetSync(); fs.writeFileSync(path.join(clone, 'a.txt'), 'mine');
  await E.ensureCurrent(clone);
  assert.strictEqual(fs.readFileSync(path.join(clone, 'a.txt'), 'utf8'), 'mine');
  assert.notStrictEqual(git(clone, 'rev-parse', 'HEAD'), git(origin, 'rev-parse', 'HEAD'));
  // a broken remote never throws and never blocks past the wait
  E._resetSync(); git(clone, 'checkout', '-q', 'a.txt'); git(clone, 'remote', 'set-url', 'origin', path.join(t, 'nope'));
  const t0 = Date.now(); await E.ensureCurrent(clone); assert.ok(Date.now() - t0 < 6000);
  await E.ensureCurrent(path.join(t, 'not-a-repo'));

  // ── C: shipped vs waiting
  const mk = () => ({
    1: { id: '1', kind: 'code', title: 'Old', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1 },
    2: { id: '2', kind: 'code', title: 'New', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
  });
  let calls = [];
  const setup = () => {
    settings.workers = JSON.stringify(mk()); calls = [];
    W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async () => {},
      gh: async (p, o = {}) => {
        calls.push({ p, o });
        if (/compare\/main\.\.\.worker%2F1-a|compare\/main\.\.\.worker\/1-a/.test(p)) return { ahead_by: 0, files: [] };
        if (/\/compare\//.test(p)) return { ahead_by: 2, files: [{ filename: 'src/x.js' }] };
        if (/\/merges$/.test(p)) return { sha: 'abc' };
        throw new Error('unexpected ' + p);
      } });
  };
  setup();
  let out = await W.tag('WORKER_STATUS', '');
  const l1 = out.split('\n').find((l) => /"Old"/.test(l)), l2 = out.split('\n').find((l) => /"New"/.test(l));
  assert.match(l1, /shipped \(in main\)/); assert.match(l2, /waiting to ship/);
  setup();
  out = await W.ship('1, 2');
  assert.match(out, /"New": merged into main/); assert.match(out, /Skipped: "Old" \(worker\/1-a\): already in main/);
  assert.strictEqual(calls.filter((c) => /\/merges$/.test(c.p)).length, 1, 'only the unmerged one merged');
  setup();
  out = await W.ship('1');
  assert.match(out, /nothing to ship: .*already in main, skipped/);
  assert.strictEqual(calls.filter((c) => /\/merges$/.test(c.p)).length, 0);
  // Deleted branch (compare fails): merged PR = shipped; nothing found = UNKNOWN, never blank.
  for (const [prs, re] of [[[{ merged_at: '2026-12-01' }], /shipped \(in main\)/], [[], /merge state UNKNOWN/]]) {
    settings.workers = JSON.stringify({ 5: { id: '5', kind: 'code', title: 'Gone', status: 'done', branch: 'worker/5-gone' + prs.length, pushed: 'pushed', createdAt: 5 } });
    W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async () => {},
      gh: async (p) => { if (/\/compare\//.test(p)) throw new Error('404 not found'); if (/\/pulls\?/.test(p)) return prs; throw new Error('unexpected ' + p); } });
    assert.match(await W.tag('WORKER_STATUS', ''), re);
  }
  console.log('worker upkeep OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
