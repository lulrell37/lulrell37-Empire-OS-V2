// node server/scripts/test-ara-escalate.js — H.A.V.E.N.'s unanswered check-in goes to A.R.A.
// (furious, once), and the shared helper bumps her mood for both personas.
const assert = require('assert');
const store = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async () => [{}];
const sent = [], told = [], bumps = [], relays = [];
require('../talonAlerts').sendFromAra = async (text, spoken, opts) => { sent.push({ text, spoken, opts }); return true; };
require('../loud').tellAra = async (k, t) => { told.push({ k, t }); };
require('../groupChat').relayAsked = async (...a) => { relays.push(a); };
require('../araMood').bump = async (m, l, w) => { bumps.push({ m, l, w }); };
let llmDown = false;
require('../llm').chatAs = async () => { if (llmDown) throw new Error('down'); return 'Mr. Burrus. Answer H.A.V.E.N. right now.'; };
require('../llm').claudeText = async () => { throw new Error('down too'); };
const hc = require('../havenCheckup');
const away = require('../away');
const sw = require('../switches');
const msgs = [];
hc._setDeps({ send: async (t) => { msgs.push(t); }, hud: async () => ({}), weather: async () => null, air: async () => null });
const E = require('../araEscalate');
const d = (iso) => new Date(iso); // Dec = EST, UTC-5
(async () => {
  // Morning: sent 7:00, reminded 8:30, escalated 10:00, never again.
  assert.deepStrictEqual(await hc.tick({ now: d('2026-12-07T12:00:00Z') }), { sent: 'morning' });
  assert.deepStrictEqual(await hc.tick({ now: d('2026-12-07T13:31:00Z') }), { reminded: 'morning' });
  assert.deepStrictEqual(await hc.tick({ now: d('2026-12-07T14:00:00Z') }).then((r) => Object.keys(r)[0]), 'skipped', 'too soon after the reminder');
  assert.strictEqual(sent.length, 0);
  assert.deepStrictEqual(await hc.tick({ now: d('2026-12-07T15:02:00Z') }), { escalated: 'morning' });
  assert.strictEqual(sent.length, 1);
  assert.deepStrictEqual(sent[0].opts, { from: 'haven', ownVoice: true, voice: true });
  assert(/A\.R\.A\. — H\.A\.V\.E\.N\. came to me/.test(sent[0].text));
  assert.deepStrictEqual(bumps, [{ m: 'furious', l: 9, w: bumps[0].w }]);
  assert(/H\.A\.V\.E\.N\./.test(bumps[0].w));
  assert.strictEqual(relays.length, 1);
  await hc.tick({ now: d('2026-12-07T15:40:00Z') }); await hc.tick({ now: d('2026-12-07T16:30:00Z') });
  assert.strictEqual(sent.length, 1, 'no double hand-off');
  // Evening: not on top of the unanswered morning; once the day's morning is escalated it still waits for him.
  // Answer after the reminder stops it.
  store.haven_checkup_state = undefined; delete store.haven_checkup_state; sent.length = 0; bumps.length = 0;
  await hc.tick({ now: d('2026-12-08T12:00:00Z') }); await hc.tick({ now: d('2026-12-08T13:31:00Z') });
  await hc.tag('CHECKUP_LOG', 'sleep=7; energy=6; sore=none', { asked: 'I slept 7, energy 6', now: d('2026-12-08T13:40:00Z') });
  const r = await hc.tick({ now: d('2026-12-08T15:05:00Z') });
  assert(!r.escalated, 'an answer after the reminder stops the hand-off');
  assert.strictEqual(sent.length, 0);
  // Away / switch off skip everything.
  delete store.haven_checkup_state;
  await hc.tick({ now: d('2026-12-09T12:00:00Z') }); await hc.tick({ now: d('2026-12-09T13:31:00Z') });
  away._setDeps({ getSetting: async (k, dd) => (k === 'owner_away' ? JSON.stringify({ personas: { haven: { since: 1, why: 'busy' } } }) : dd), setSetting: async () => {}, now: () => d('2026-12-09T15:05:00Z').getTime() });
  assert((await hc.tick({ now: d('2026-12-09T15:05:00Z') })).skipped, 'away skips it');
  away._setDeps(null);
  process.env.HAVEN_CHECKUP = 'off';
  assert((await hc.tick({ now: d('2026-12-09T15:05:00Z') })).skipped, 'switch off skips it');
  delete process.env.HAVEN_CHECKUP;
  assert.strictEqual(sent.length, 0);
  // Evening hand-off: 8 PM, reminded 9:30, handed over 11:00.
  delete store.haven_checkup_state;
  await hc.tick({ now: d('2026-12-10T01:00:00Z') }); // 8 PM EST
  await hc.tick({ now: d('2026-12-10T02:31:00Z') });
  assert.deepStrictEqual(await hc.tick({ now: d('2026-12-10T04:02:00Z') }), { escalated: 'evening' });
  assert.strictEqual(sent.length, 1);
  // Helper: both personas bump furious 9; no words -> plain text to him.
  bumps.length = 0; told.length = 0; sent.length = 0; llmDown = true;
  await E.escalate({ persona: 'stephanie', brief: 'x', plain: 'plain steph', why: 'w', heading: 'h', failName: 'f', tellKey: 'k1' });
  await E.escalate({ persona: 'haven', brief: 'x', plain: 'plain haven', why: 'w', heading: 'h', failName: 'f', tellKey: 'k2' });
  assert.strictEqual(bumps.length, 2); assert(bumps.every((b) => b.m === 'furious' && b.l === 9));
  assert.strictEqual(sent.length, 0); assert.strictEqual(told.length, 2);
  // Heat: the prompt A.R.A. writes from is fully heated, aimed at him only, and never "not cruel".
  assert(/FURIOUS/.test(E.HEAT) && /profanity allowed/.test(E.HEAT) && /never at the teammate/.test(E.HEAT) && /no threats of real-world harm/.test(E.HEAT));
  assert(!/not cruel/i.test(E.HEAT));
  let sys = ''; require('../llm').chatAs = async (a, m, s2) => { sys = s2; return 'words'; };
  await E.araScold('[brief]');
  assert(/FURIOUS/.test(sys) && /Hammer that point/.test(sys), 'araScold carries the heat');
  // Mood: furious stacks to 10 and fades slower than plain anger.
  const mood = require('../araMood');
  assert(mood.HALF_LIFE.furious > mood.HALF_LIFE.angry);
  console.log('ara escalate ok');
})().catch((e) => { console.error(e); process.exit(1); });
