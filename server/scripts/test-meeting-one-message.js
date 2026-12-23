// node server/scripts/test-meeting-one-message.js — owner, 2026-12-23: a teammate's progress during the executive meeting shows in A.R.A.'s
// chat, never S.E.L.E.N.E.'s; and the meeting reaches him once, whole, never A.T.L.A.S.'s part first.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), S = require('../syncStore'), store = {};
S.getSetting = async (k, d) => (k in store ? store[k] : d); S.setSetting = async (k, v) => { store[k] = v; };
const J = require('../jobProgress'), PB = require('../personaBoards'), P = require('../personaRuntime'), E = require('../execTeam');
PB._setDeps({ ready: () => true, send: async () => 1, edit: async () => {}, pin: async () => {}, unpin: async () => {}, log: async () => {}, openAfterMs: 0 });
(async () => {
  const real = P.relayToPersona, boards = [];
  // Whoever asks in the meeting, or in the team's projects, the job is on her board and nobody else's.
  P.relayToPersona = async (id, msg, o) => { const T = PB.handoff(id, o.from, msg); boards.push(['ara', 'atlas', 'selene', 'sage'].filter((b) => PB.textFor(b))); assert(/S\.A\.G\.E\./.test(PB.textFor('ara'))); T.done('ok'); return 'ok'; };
  for (const from of ['selene', 'atlas', 'ara']) await J.withBoss('ara', () => P.relayToPersona('sage', 'find prices', { from }));
  assert.deepStrictEqual(boards, [['ara'], ['ara'], ['ara']]);
  const src = (f) => require('fs').readFileSync(require.resolve(f), 'utf8');
  for (const f of ['../execTeam', '../execProjects']) assert(/relay: \(id, msg, from[^\n]*withBoss\('ara', \(\) => require\('\.\/personaRuntime'\)\.relayToPersona/.test(src(f)), `${f} runs its hand-offs for A.R.A.`);
  P.relayToPersona = real;

  // Called with the meeting in the same reply, or after it: nothing goes to them on the side.
  E._setDeps({ now: () => Date.now() }); let met = 0; const tag = E.tag; E.tag = async (n) => { met++; return `${n}: ✓ sitting down`; };
  const run = (text, sink = {}) => P.runInjections(text, 'ara', { asked: 'Have the executive team meet again. Tell Atlas and Selene to go point by point.', sink, convo: '' });
  let out = await run('[EXEC_MEET: his seven points]\n[RELAY_TO: atlas | your brief for the CFO seat]\n[RELAY_TO: selene | your brief]');
  assert.strictEqual(met, 1); assert.strictEqual((out.match(/not sent, and it doesn't need to be/g) || []).length, 2, out); assert(!/YOU ASKED/.test(out));
  const sink = {}; await run('[EXEC_MEET: his points]', sink); out = await run('[RELAY_TO: atlas | the CFO brief]', sink);
  assert(/not sent, and it doesn't need to be/.test(out), out); assert(sink.relayed.has('atlas'));
  E.tag = tag;
  // With no meeting called, or for anyone else, hand-offs are as they were.
  assert(!E.inMeeting('atlas', '[RELAY_TO: atlas | x]', new Set(['[MONEY_LOG]']))); assert(!E.inMeeting('sage', '[EXEC_MEET]')); assert(!E.inMeeting('atlas', '[EXEC_LAST]')); assert(E.inMeeting('selene', '', new Set(['[EXEC_MEET: x]'])));
  console.log('ok: meeting work shows in A.R.A.\'s chat; the meeting comes once, whole'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
