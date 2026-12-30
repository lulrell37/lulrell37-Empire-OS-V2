// node server/scripts/test-ara-escalate.js — H.A.V.E.N.'s unanswered check-in goes to A.R.A.
// (furious, once, in that one message), and nothing of the anger is kept for the next one (owner, 2026-12-21).
const assert = require('assert');
const store = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async () => [{}];
const sent = [], told = [], relays = [];
require('../talonAlerts').sendFromAra = async (text, spoken, opts) => { sent.push({ text, spoken, opts }); return true; };
require('../loud').tellAra = async (k, t) => { told.push({ k, t }); };
require('../groupChat').relayAsked = async (...a) => { relays.push(a); };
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
  assert.deepStrictEqual(sent[0].opts, { from: 'haven', ownVoice: true, voice: true, inHer: true });
  assert(/A\.R\.A\. — H\.A\.V\.E\.N\. came to me/.test(sent[0].text));
  assert(!('ara_mood' in store), 'no mood is stored: the anger is that one message');
  assert.strictEqual(relays.length, 1);
  await hc.tick({ now: d('2026-12-07T15:40:00Z') }); await hc.tick({ now: d('2026-12-07T16:30:00Z') });
  assert.strictEqual(sent.length, 1, 'no double hand-off');
  // Evening: not on top of the unanswered morning; once the day's morning is escalated it still waits for him.
  // Answer after the reminder stops it.
  store.haven_checkup_state = undefined; delete store.haven_checkup_state; sent.length = 0;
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
  // Helper: no words -> plain text to him.
  told.length = 0; sent.length = 0; llmDown = true;
  await E.escalate({ persona: 'stephanie', brief: 'x', plain: 'plain steph', why: 'w', heading: 'h', failName: 'f', tellKey: 'k1' });
  await E.escalate({ persona: 'haven', brief: 'x', plain: 'plain haven', why: 'w', heading: 'h', failName: 'f', tellKey: 'k2' });
  assert.strictEqual(sent.length, 0); assert.strictEqual(told.length, 2);
  // Heat: the prompt A.R.A. writes from is fully heated, aimed at him only, and never "not cruel".
  assert(/FURIOUS/.test(E.HEAT) && /profanity allowed/.test(E.HEAT) && /never at the teammate/.test(E.HEAT) && /no threats of real-world harm/.test(E.HEAT));
  assert(!/not cruel/i.test(E.HEAT));
  let sys = ''; require('../llm').chatAs = async (a, m, s2) => { sys = s2; return 'words'; };
  await E.araScold('[brief]');
  assert(/FURIOUS/.test(sys) && /Hammer that point/.test(sys), 'araScold carries the heat');
  assert(!/YOUR MOOD/.test(sys));
  // Nothing lingers: her prompt says the anger ended with that message, and the mood module is gone.
  assert(/ONE MESSAGE LONG/.test(E.ONE_MESSAGE) && /normal self/.test(E.ONE_MESSAGE));
  const fs = require('fs'), path = require('path');
  assert(!fs.existsSync(path.join(__dirname, '../araMood.js')));
  for (const f of ['personaRuntime.js', 'personaVoice.js', 'morningBrief.js', 'routes/shared.js']) assert(!/require\('[^']*araMood'\)|ara_mood/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')), f);
  console.log('ara escalate ok');
})().catch((e) => { console.error(e); process.exit(1); });
