// node server/scripts/test-ordered-work.js — an order he gives A.R.A. for J.A.R.V.I.S. becomes a real job (owner, 2026-12-19: the church
// page QR code, Empire OS off the site, the 3D map: "Filed and started", and nothing was). The real relay path; model, GitHub, db faked.
process.env.WORKER_POLL_MS = '100000'; process.env.GITHUB_TOKEN = 'test';
const Module = require('module'); const assert = require('assert');
const settings = {}; const query = async () => ({ rows: [] }); let script = []; const seen = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdef123456789abc', getRow: async () => null, getRows: async () => [], upsertSyncRow: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => (k === 'chatAs' ? async (a, b, sys, msgs) => { seen.push(msgs); return script.length ? script.shift() : 'Understood.'; } : k === 'claudeText' ? async () => '' : t[k]) });
  return m;
};
const P = require('../personas'); const W = require('../workers'); const R = require('../personaRuntime'); const J = require('../intentJudge');
let owed = 'OWED | Three website corrections', ordered = 'ORDERED'; J._setAsk(async (system) => (system === W.ORDER_SYSTEM ? ordered : system === require('../orderedWork').SYSTEM ? owed : 'NO'));
W._setDeps({ gh: async (p) => (/\/issues$/.test(p) ? { number: 501, html_url: 'https://x/1' } : {}), repo: () => ({ owner: 'x', repo: 'y' }), tell: async () => {}, voice: async () => {}, query });
{ const real = global.setTimeout; global.setTimeout = (f, ms, ...a) => real(f, ms === 30e3 ? 0 : ms, ...a); } // the fake model never gives a readable grade: the 30 s before a second try is not waited here
const jobs = () => Object.values(W._list()), clear = () => { for (const k of Object.keys(W._list())) delete W._list()[k]; seen.length = 0; };
const HIS = "About the church part, the QR code is there. I didn't give him one. And then he has the Empire OS on the website. I told him no Empire OS. And the map is 2D. I need 3D and I need it to look good. Tell him to take his time.";
const ASK = '[RELAY_TO: jarvis | Three corrections on the website build (#489): remove the QR code, take Empire OS off, make the map real 3D]';
const go = async (asked = HIS) => { require('../delegation').dropOrder('ara', 'jarvis', asked); // each scene is a new day: the same order twice in 10 minutes is sent once (test-heavy-hitters.js)
  const sink = { confirms: [], media: [], notes: [], warnings: [] }; return { out: String(await R.runInjections(ASK, 'ara', { asked, depth: 0, sink })), sink }; };
(async () => {
  const log = console.log; console.log = () => {};
  // the door: "him" is enough, for her and for anyone; keep-it-here still holds
  for (const f of ['ara', 'haven']) assert.ok(P.relayAllowed(HIS, 'jarvis', f, 'x'), `${f}: "tell him" is a hand-off`);
  assert.ok(P.relayAllowed('the map on the site is flat, I need it 3D', 'jarvis', 'ara', 'x'), 'she is the delegator');
  assert.ok(!P.relayAllowed("don't tell anyone, what do you think of the map", 'jarvis', 'ara', 'x')); assert.ok(!P.relayAllowed('what do you think of the map?', 'jarvis', 'haven', 'x'));
  await W.list();
  // 1 — he looks something up first and files in his SECOND reply: it runs
  clear(); script = ['Checking. [WORKER_STATUS]', 'Filing it now. [WORKER_START: code | Website corrections | remove the QR code; Empire OS off; 3D map (#489)]', 'It is running.'];
  let r = await go(); assert.strictEqual(jobs().length, 1, 'the tag in the second reply started the job'); assert.match(r.out, /It is running/);
  assert.ok(seen[2].some((m) => /✓ started as #/.test(m.content)), 'he saw the real receipt');
  // 2 — the same tag again in a later reply does not start it twice
  clear(); script = ['[WORKER_START: code | Website corrections | a]', 'Started. [WORKER_START: code | Website corrections | a]']; await go(); assert.strictEqual(jobs().length, 1);
  // 3 — he only SAYS it is filed: the server starts it, and she is told the truth
  clear(); script = ['Filed and started, A.R.A.', 'Filed and started, A.R.A.', 'Filed.']; r = await go();
  assert.strictEqual(jobs().length, 1, 'started for him'); assert.strictEqual(jobs()[0].title, 'Three website corrections'); assert.match(jobs()[0].task, /make the map real 3D/); assert.match(jobs()[0].task, /take his time/); assert.match(r.out, /WHAT REALLY HAPPENED[\s\S]*✓ started as #/);
  // 4 — a question, or work he never ordered: nothing starts
  clear(); owed = 'ASKED'; script = ['It is done.', 'It is done.']; await go('ask Jarvis if the map is done'); assert.strictEqual(jobs().length, 0);
  clear(); owed = 'OWED | x'; ordered = 'NOT'; script = ['Filed.', 'Filed.', 'Filed.']; r = await go('tell him thanks'); assert.strictEqual(jobs().length, 0); assert.match(r.out, /NOT STARTED/); ordered = 'ORDERED';
  // 5 — corrections to finished work that is not in main start from that work
  clear(); W._list()['489'] = { id: '489', kind: 'code', status: 'done', title: 'Empire website', branch: 'worker/489-x', endedAt: Date.now() };
  script = ['Filed.', 'Filed.', 'Filed.']; await go(); const j = jobs().find((x) => x.id !== '489'); assert.match(j.task, /git merge origin\/worker\/489-x/);
  // 6 — "also tell him…": still the persona he last passed something to, though the topic suits another; she picks wrong, it is moved
  clear(); owed = 'ASKED'; const D = require('../delegation'); let who = '';
  const send = async (tag, asked, meant) => { who = ''; script = ['Got it.', 'Got it.', 'Got it.']; const sink = { confirms: [], media: [], notes: [], warnings: [], meant: Promise.resolve(meant) }; const out = String(await R.runInjections(tag, 'ara', { asked, depth: 0, sink })); who = [...(sink.relayed || [])].join(); return out; };
  let out = await send('[RELAY_TO: selene | make the logo bigger]', 'also tell him to make the logo bigger', 'jarvis'); assert.strictEqual(who, 'jarvis'); assert.match(out, /went to J\.A\.R\.V\.I\.S\./);
  await send('[RELAY_TO: selene | make the logo bigger]', 'have Selene make the logo bigger and tell her no rush', 'jarvis'); assert.strictEqual(who, 'selene', 'he named her');
  await send('[RELAY_TO: selene | make the logo bigger]', 'tell her to make the logo bigger', null); assert.strictEqual(who, 'selene', 'a failed read changes nothing');
  await send('[RELAY_TO: doom | and the rest]', 'tell him the rest too', 'doom'); assert.strictEqual(who, 'doom', 'Doom, once he was already talking to him');
  await send('[RELAY_TO: sage | find prices]\n[RELAY_TO: jarvis | put them on the site]', 'tell him to put prices on the site', 'jarvis'); assert.ok(/sage/.test(who) && /jarvis/.test(who), 'his part is already going: the other hand-off stays where it is');
  // a hand-off still being worked on counts at once, and the saved ones are read back
  const rec = await D.recentHandoffs(async () => ({ rows: [{ persona: 'scribe', content: '[A HAND-OFF, Sat 1:00 PM ET — A.R.A. asked you this for Mr. Burrus, not in this chat]\nA.R.A.: write the caption\nYou answered: done', ts: Date.now() + 1 }] }));
  assert.ok(rec.some((x) => x.id === 'scribe' && x.message === 'write the caption')); assert.ok(rec.some((x) => x.id === 'doom'));
  console.log = log; console.log('test-ordered-work: all passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
