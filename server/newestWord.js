// HIS NEWEST WORD WINS, for every persona (owner, 2026-12-22: "i need newest word wins for all personas"). He took "no Stripe" back and 45
// seconds later the work A.R.A. had going still ordered it. Every other persona works through his messages one at a time, so theirs could not
// see a newer one at all until the old order was done.
//   hear(text, persona)  the moment a message of his arrives (Telegram, the game, the app, a call), before any queue: every turn that is
//                        running gets it, whoever he said it to, and a turn still waiting in line gets it when it starts.
//   open / close         one running turn of a persona; its hand-offs share it.
//   changed()            right before a persona acts (a tag, a hand-off, saving or sending): one Haiku call, only when he did say something
//                        since. CHANGES = nothing runs and the persona decides again. No answer = held too: one more round, never a wrong order.
// Each persona on the job is told once per thing he said. NEWEST_WORD=off. node server/scripts/test-newest-word.js
const enabled = () => process.env.NEWEST_WORD !== 'off';
const turns = new Map(); // id -> { id, persona, asked, at, said: [{ text, to }], told: Map(who -> how many of them) }
let heard = [], seq = 0, hook = null;
const STALE_MS = 60 * 60e3, KEEP_MS = 10 * 60e3;
const norm = (t) => { let s = String(t || ''); try { s = require('./llm').fixNames(s); } catch { /* as it is */ } return s.replace(/\s+/g, ' ').trim(); };
const nameOf = (p) => { const r = require('./personas').ROSTER[p]; return (r && r.name) || p; };
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function hear(text, persona = '', now = Date.now()) {
  const s = norm(text); if (!enabled() || !s || /^\[(SENT ON YOUR OWN|The server restarted)/.test(s)) return;
  heard = heard.filter((x) => now - x.at < KEEP_MS).slice(-60);
  if (heard.some((x) => x.text === s && x.to === persona && now - x.at < 60e3)) return; // the app and calls may report one message twice
  const x = { text: s, to: persona, at: now }; heard.push(x);
  for (const [id, t] of turns) { if (now - t.at > STALE_MS) turns.delete(id); else t.said.push(x); }
}
function open(persona, asked, now = Date.now()) {
  const id = ++seq, s = norm(asked); let i = -1;
  heard.forEach((x, n) => { if (x.text === s && x.to === persona) i = n; });
  turns.set(id, { id, persona, asked: s, at: now, said: i < 0 ? [] : heard.slice(i + 1), told: new Map() }); // what came in while it waited its turn
  return id;
}
const close = (id) => { turns.delete(id); };

// What he said after `at` that this server has heard, saved in a thread or not yet (server/pushAhead.js).
const recent = (at) => heard.filter((x) => x.at > at).map((x) => x.text);
const before = (at) => heard.filter((x) => x.at < at).map((x) => x.text); // said before it, though the thread may only get it after
const heardAt = (text) => { const s = norm(text), hit = [...heard].reverse().find((x) => x.text === s || x.text.endsWith(s)); return hit ? hit.at : 0; }; // endsWith: a Telegram reply carries the quoted message in front

const SYSTEM = `An assistant is part way through something Mr. Burrus asked for, and he has said more since, to it or to a teammate. Judge by meaning. CHANGES: something he said since takes back, corrects, narrows, adds to, pauses or stops what he asked for or what is about to run, or makes part of it wrong. SAME: what he said since is about something else, or only a comment, thanks, an answer to a quiz, drill or other question, a separate new request, or a question that changes nothing. Answer with one word: CHANGES or SAME.`;
// '' = carry on. who: the persona about to act (a teammate it was handed to counts on its own).
async function changed(id, who, about) {
  const t = turns.get(id); if (!enabled() || !t) return '';
  const from = t.told.get(who) || 0, fresh = t.said.slice(from); if (!fresh.length) return '';
  t.told.set(who, t.said.length);
  const l = fresh.map((x) => `"${cut(x.text, 600)}"${x.to && x.to !== t.persona ? ` (said to ${nameOf(x.to)})` : ''}`).join('\n');
  const v = await (hook || require('./intentJudge').choose)('he changed it', SYSTEM, `HE ASKED ${nameOf(t.persona)}: "${cut(t.asked, 1500)}"\nHE SAID SINCE:\n${l}\nABOUT TO RUN:\n${String(about).slice(0, 3000)}`, ['CHANGES', 'SAME'], { fallback: 'CHANGES' });
  if (v === 'SAME') return '';
  console.log(`newest word: ${who} held: he said more since`);
  return `[HOLD: NOTHING IN THAT REPLY RAN. Mr. Burrus said this after he asked, and his newest word wins:\n${l}\nDecide again with it. Still right = send the same tags again now. Changed = send what fits what he says now, once: not what a reply to that newer message already did. Taken back = send nothing for that part and say so in a few words. If an older version was already passed on or started, send the correction.]`;
}
module.exports = { hear, recent, before, heardAt, open, close, changed, enabled, _setChoose: (f) => { hook = f; }, _reset: () => { turns.clear(); heard = []; } };
