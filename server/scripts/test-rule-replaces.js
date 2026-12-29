// node server/scripts/test-rule-replaces.js — a new standing rule replaces the old one it goes against (server/ownerProfile.js), the old
// one is kept in the history, a rule others still follow is not taken from them, and an unsure or failed check removes nothing.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), Module = require('module'), load = Module._load, st = {}, kept = [];
Module._load = function (q, p, ...x) {
  if (q === './syncStore') return { getSetting: async (k, f) => (k in st ? st[k] : f), setSetting: async (k, v) => { st[k] = String(v); } };
  if (q === './profileHistory') return { replace: async (k, v, why) => { kept.push([st[k], why]); st[k] = v; } };
  if (q === './google') return { googleLinked: async () => false, saveDriveNote: async () => ({}), readDriveNote: async () => '' };
  return load.call(this, q, p, ...x);
};
const P = require('../ownerProfile'), J = require('../intentJudge');
const own = () => st[P.KEY].split('\n').filter((l) => !P.PINNED.includes(l));
let say = 'NONE'; J._setAsk(async (s, u, { spot }) => { assert.strictEqual(spot, 'rule against rule'); if (say instanceof Error) throw say; const n = (t) => (u.split("\n").find((l) => /^\d+\./.test(l) && l.includes(t)) || '').split('.')[0]; return typeof say === 'function' ? say(n) : say; });
const set = (a) => P.setRule(a, { asked: 'from now on do it this way' });
const base = '- [jarvis] Zebra reports are long and full of detail (2026-12-01)\n- [jarvis] Zebra pictures go to the blue folder (2026-12-02)\n- [all] Zebra calls end with a summary (2026-12-03)';
(async () => {
  const start = () => { st[P.KEY] = P.normalize(base); kept.length = 0; };
  start(); say = (n) => n('long and full'); let r = await set('jarvis | Zebra reports are three lines at most');
  assert.match(r, /✓ saved.*REPLACED this older rule.*long and full of detail/); assert.ok(!own().some((l) => /long and full/.test(l))); assert.ok(own().some((l) => /three lines/.test(l))); assert.ok(own().some((l) => /blue folder/.test(l)));
  assert.match(kept[0][0], /long and full/, 'the old profile is kept');
  start(); say = (n) => n('end with a summary'); r = await set('jarvis | Zebra calls never end with a summary'); assert.match(r, /still there because others follow it/); assert.ok(own().some((l) => /end with a summary \(2026-12-03\)/.test(l)));
  start(); r = await set('all | Zebra calls never end with a summary'); assert.match(r, /REPLACED/); assert.ok(!own().some((l) => /2026-12-03/.test(l)));
  for (const bad of ['NONE', 'maybe 1 or so', '1,2,3,4,5,6', '99', new Error('down')]) { start(); say = bad; r = await set('jarvis | Zebra notes are kept a week'); assert.match(r, /✓ saved/); if (bad !== '1,2,3,4,5,6') assert.ok(!/REPLACED/.test(r), String(bad)); }
  start(); assert.match(await P.setRule('jarvis | Zebra notes are kept a week', { asked: '[SENT ON YOUR OWN — x]' }), /not saved/);
  console.log('a new rule replaces the old one: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
