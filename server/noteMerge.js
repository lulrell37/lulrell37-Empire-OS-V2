// A SHORT EDIT TO A LONG NOTE SAVES (owner, 2026-12-24: "i wanted the fix to save the note"). A persona that writes over a long note with
// only the piece he asked for ([EDIT_NOTE: Zero to One | the new line]) used to be refused, so nothing was lost but nothing was saved
// either. Now the piece is worked into the note and everything else stays word for word: added at the end, or put in place of the one
// part it changes. One cheap model call says which; the code does the writing, so nothing he didn't ask to change can go. No answer from
// the model = added at the end. The whole note is only ever replaced on his own words asking for that. For every persona.
// node server/scripts/test-note-saves.js
const SEE = 60000; // how much of the note the model is shown
const SYSTEM = `A note of Mr. Burrus's exists. His assistant wrote only a short piece for it instead of the whole note. Decide how that piece goes in so his note ends up as he asked and nothing else in it changes. Answer with ONE JSON object, nothing around it:
{"how":"add"} - the piece is new: it goes at the end.
{"how":"change","old":"…","new":"…"} - the piece corrects, updates or removes something already in the note. "old" = that part copied from the note EXACTLY, character for character, as short as it can be while appearing once. "new" = what stands there afterwards (empty if he asked to remove it).
{"how":"whole"} - ONLY when his own words ask for the entire note to be replaced, rewritten or shortened.
Unsure = add.`;
const words = (t) => String(t || '').trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
// where `old` stands in the note, allowing for different spacing; null when it isn't there or stands there more than once
function spot(cur, old) {
  if (!String(old || '').trim()) return null;
  const hits = [...cur.matchAll(new RegExp(words(old), 'g'))];
  return hits.length === 1 ? { at: hits[0].index, len: hits[0][0].length } : null;
}
async function decide({ cur, piece, ask, title }) {
  const user = `His message: """${String(ask || '(none: the assistant is writing on its own)').slice(0, 3000)}"""\n\nThe note "${title}":\n"""${cur.slice(0, SEE)}"""\n\nThe piece the assistant wrote:\n"""${piece.slice(0, 12000)}"""`;
  const raw = String(await require('./intentJudge').ask(SYSTEM, user, { spot: 'note edit', maxTokens: 3000, timeoutMs: 45000 }) || '');
  const m = /\{[\s\S]*\}/.exec(raw);
  const v = m && JSON.parse(m[0]);
  if (!v || !['add', 'change', 'whole'].includes(v.how)) throw new Error(`no usable answer: ${raw.slice(0, 80)}`);
  return v;
}
// The piece without the opening lines the note already has (its title, a heading written again).
function fresh(cur, piece) {
  const have = new Set(cur.split('\n').map((l) => l.trim()).filter(Boolean)); const L = piece.split('\n');
  while (L.length > 1 && (!L[0].trim() || have.has(L[0].trim()))) L.shift();
  return L.join('\n').trim();
}
// -> { text, how: 'add' | 'change' | 'whole' | 'same' }: the note as it should be saved
async function merge({ cur, piece, ask = '', title = '' }) {
  const p = String(piece || '').trim();
  let v = { how: 'add' };
  try { v = await decide({ cur, piece: p, ask, title }); } catch (e) { console.error(`note merge failed: ${title}: ${e.message}; added at the end instead`); }
  if (v.how === 'whole' && String(ask || '').trim()) return { text: p, how: 'whole' };
  if (v.how === 'change') {
    const s = spot(cur, v.old);
    if (s && s.len < cur.length * 0.5) return { text: cur.slice(0, s.at) + String(v.new || '') + cur.slice(s.at + s.len), how: 'change' };
  }
  if (cur.includes(p)) return { text: cur, how: 'same' };
  return { text: `${cur.replace(/\s+$/, '')}\n\n${fresh(cur, p)}`, how: 'add' };
}
// [NOTE_REPLACE] quoting words that aren't in the note exactly: the one part it means, or null
async function find({ cur, old, next, ask = '', title = '' }) {
  try {
    const v = await decide({ cur, piece: `Change this: ${old}\nto this: ${next}`, ask, title });
    const s = v.how === 'change' && spot(cur, v.old);
    return s && s.len < cur.length * 0.5 ? cur.slice(0, s.at) + String(v.new || '') + cur.slice(s.at + s.len) : null;
  } catch (e) { console.error(`note merge failed: ${title}: ${e.message}`); return null; }
}
const SAID = { add: 'added to the end, everything already in it kept', change: 'only that part changed, the rest kept', whole: 'the whole note replaced, as you asked', same: 'it already had that, so nothing needed changing' };
module.exports = { merge, find, spot, SAID, SYSTEM };
