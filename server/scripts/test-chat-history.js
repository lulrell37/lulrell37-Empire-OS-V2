// node server/scripts/test-chat-history.js — [CHAT_HISTORY] read-only chat reader.
const assert = require('assert');
const cb = require('../chatBackup');
const ch = require('../chatHistory');
const filter = require('../chatFilter');
const logs = require('../chatLogs');
const at = (h, m = 0) => Date.parse(`2026-11-29T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`);
const rows = [
  { id: 1, persona: 'ara', role: 'user', content: 'early message', ts: at(9, 0) },
  { id: 2, persona: 'ara', role: 'user', content: 'what time is dinner?', ts: at(10, 5) },
  { id: 3, persona: 'ara', role: 'assistant', content: '[softly] Six. [SAVE_NOTE: Dinner | six [pm]]', ts: at(10, 6) },
  { id: 4, persona: 'ara', role: 'assistant', content: '[SENT ON YOUR OWN, Sun — not a reply]\nT.A.L.O.N. alert', ts: at(10, 30) },
  { id: 5, persona: 'ara', role: 'user', content: 'thanks', ts: at(11, 0) },
  { id: 7, persona: 'ara', role: 'assistant', content: '[IN THE EMPIRE GROUP CHAT, Sun 10:20 AM ET — T.A.L.O.N. asked you this in front of Mr. Burrus, not in this chat]\nT.A.L.O.N.: levels?\nYou answered: Got it, Talon.', ts: at(10, 20) },
  { id: 6, persona: 'talon', role: 'user', content: 'other persona', ts: at(10, 10) },
];
let sql = [];
const db = { query: async (q, p) => { sql.push(q); assert(/^SELECT/.test(q), 'read-only'); return { rows: rows.filter((r) => r.persona === p[0] && r.ts >= p[1] && r.ts < p[2]).sort((a, b) => a.ts - b.ts) }; } };
logs._set({ db, google: {}, store: {}, backup: cb, roster: () => ({ ara: { name: 'A.R.A.' } }), stripCues: (t) => require('../voiceCues').stripCues(t) });
ch._set({ db, backup: cb, filter, logs, roster: () => ({ ara: { name: 'A.R.A.' }, talon: { name: 'T.A.L.O.N.' } }) });
(async () => {
  let out = await ch.chatHistory('ara | 2026-11-29 | 10:04 AM | 11:30 AM');
  assert(out.includes('10:05 AM — Mr. Burrus: what time is dinner?'), out);
  assert(out.includes('A.R.A.: Six.') && !out.includes('SAVE_NOTE') && !out.includes('softly'), out);
  assert(!out.includes('T.A.L.O.N. alert') && !out.includes('early message') && !out.includes('other persona'), out);
  assert(out.includes('thanks'));
  out = await ch.chatHistory('A.R.A. | 2026-11-29');
  assert(out.includes('early message') && out.includes('4 messages'), out);
  out = await ch.chatHistory('ara | 2026-11-29 | 10:04 AM | 11:30 AM | group');
  assert(out.includes('group / hand-off') && out.includes('Got it, Talon') && out.includes('what time is dinner?') && !out.includes('T.A.L.O.N. alert'), out);
  out = await ch.chatHistory('ara | 2026-11-29 | 10:04 AM | 11:30 AM');
  assert(!out.includes('Got it, Talon'), 'default view still hides group rows');
  assert(/Say which persona/.test(await ch.chatHistory('nobody')));
  assert(/Day must be/.test(await ch.chatHistory('ara | monday')));
  assert(/can't read the time/.test(await ch.chatHistory('ara | 2026-11-29 | soon')));
  assert(/No conversation/.test(await ch.chatHistory('ara | 2026-11-28')));
  assert.strictEqual(ch.parseClock('10:04 AM', '2026-11-29', cb), at(10, 4));
  assert.strictEqual(ch.parseClock('2:30 pm', '2026-07-04', cb), Date.parse('2026-07-04T14:30:00-04:00'));
  console.log('chat history ok');
})().catch((e) => { console.error(e); process.exit(1); });
