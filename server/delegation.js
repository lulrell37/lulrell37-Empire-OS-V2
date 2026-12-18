// His orders for another persona, and her "I'll have Scribe redo it", are carried out (worker #313,
// owner 2026-12-07 10:18 PM ET: A.R.A. "does not do this stuff to the level she's supposed to").
//
// Seen, 2026-12-07 8:08 PM ET: he said "redo this one too"; A.R.A. answered "I'll have Scribe redo it" with
// no [RELAY_TO]; at 8:10 he had to ask "did you have Scribe redo it? I shouldn't have to come to you and ask".
// `promisedHandoffs` (personas.js) only knows send / pass / tell / ask…, never "have" or "get" ("I'll have X do
// it"), and nothing looked at HIS words: "Tell H.A.V.E.N. I'll eat when the work's done" or "tell him to push the
// rest" could be answered with "I'll tell her" and nothing ever reached her. Two pure detectors:
//   delegations(reply, names, self)  → ids a reply promises to have/get do something
//   orderedTo(userText, names, self) → { ids, pronoun } his own words order passed to someone
// personaRuntime.js runs one hand-off round for any of them that no [RELAY_TO] reached (same round as
// promisedHandoffs). Server only; personas.js and its src mirror are untouched. DELEGATION=off stops it.
// node server/scripts/test-delegation.js
const enabled = () => process.env.DELEGATION !== 'off';

const stripQuoted = (t) => String(t || '')
  .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
  .replace(/^\s*>.*$/gm, ' ')
  .replace(/"[^"\n]*"|“[^”\n]*”/g, ' ');

// Replace every persona's name as written (A.T.L.A.S., ATLAS, Atlas; never a lowercase word) with @@id@@.
function tagNames(text, names) {
  let s = String(text || '');
  for (const [id, name] of Object.entries(names)) {
    const plain = String(name).replace(/\./g, '');
    const word = plain.charAt(0) + plain.slice(1).toLowerCase();
    const dotted = plain.split('').join('\\.?') + '\\.?';
    s = s.replace(new RegExp(`\\b(?:${dotted}|${word})(?![A-Za-z])`, 'g'), ` @@${id}@@ `);
  }
  return s;
}

const POSSESSIVE = /^\s*['’]s\b/; // "I'll have Scribe's notes" is a thing, not a person
const NOT = /\b(?:not|never|neither|nor|without|no need|won'?t|can'?t|cannot|didn'?t|don'?t|do not|stop|want me to|should i|shall i|if|when|unless|whether|would you like|do you want|should|could i|may i|might|already|did you|have you|haven'?t|why|how come)\b|n't\b/i;

// ---- her side: "I'll have Scribe redo it", "getting Jarvis on it" ------------------------------------
const PROMISE_HAVE = /(?:\b(?:I'll|I will|I'm going to|I am going to|I'm gonna|let me|I'm|I am|we'll|we will|I'll go ahead and|I'm about to)\s+(?:\w+\s+){0,2}?(?:have|get)|\b(?:having|getting))\s*$/i;
function delegations(text, names, self) {
  const s = tagNames(stripQuoted(text), names);
  const out = new Set();
  for (const sentence of s.split(/[.!?\n]+/)) {
    const re = /@@(\w+)@@/g; let m;
    while ((m = re.exec(sentence))) {
      if (m[1] === self || POSSESSIVE.test(sentence.slice(m.index + m[0].length))) continue;
      const before = sentence.slice(0, m.index).replace(/@@\w+@@/g, 'them').split(/[;:—]| - | but /i).pop();
      if (PROMISE_HAVE.test(before) && !NOT.test(before.replace(PROMISE_HAVE, ''))) out.add(m[1]);
    }
  }
  return [...out];
}

// ---- his side: "tell H.A.V.E.N. I'll eat when the work's done", "have Scribe redo it", "tell him to push the rest" ----
const VERBS = "(?:tell|ask|have|get|let|remind|message|ping|notify|loop in|(?:relay|pass|send|forward)(?: it| this| that| the \\w+)? (?:on )?to|give)";
const LEADS = "(?:(?:hey|ok|okay|so|and|then|also|now|please|just|go ahead and|go|ara|a\\.?r\\.?a\\.?)\\W+)*(?:(?:(?:can|could|will|would) you|i need you to|i want you to|you need to|make sure you|make sure to|you should)\\W+(?:please\\W+)?)?";
const ORDER_VERB = new RegExp(`^\\W*${LEADS}${VERBS}\\s*$`, 'i');
const POLITE_Q = /^\W*(?:(?:ara|a\.?r\.?a\.?|hey|please)\W+){0,2}(?:can|could|will|would) you\b/i;
// "tell him to …", "have him make another one", "get her to redo it" (2026-12-14: "have him make another one" about
// S.C.R.I.B.E. wasn't seen as an order, so she wrote the script herself and said Scribe did).
const PRONOUN_ORDER = /(?:^|[\s,;:])(?:(?:tell|ask|let|remind|message|notify)\s+(?:him|her|them)\s+(?:to|that|i|we|about|know|it|he|she|they|the|my|our)\b|(?:have|get)\s+(?:him|her|them)\s+(?:to\s+)?(?:re-?)?(?:do|make|write|redo|rewrite|try|read|model|create|draft|fix|change|add|send|put|start|finish|look|use|base|go|pull|save|edit|update)\w*\b)/i;
function orderedTo(text, names, self) {
  const ids = new Set(); let pronoun = false;
  const s = tagNames(stripQuoted(text), names);
  for (const sentence of s.split(/(?<=[.!?\n])\s+|\n+/)) {
    const q = /\?\s*$/.test(sentence.trim());
    if (q && !POLITE_Q.test(sentence)) continue;
    const re = /@@(\w+)@@/g; let m;
    while ((m = re.exec(sentence))) {
      if (m[1] === self || POSSESSIVE.test(sentence.slice(m.index + m[0].length))) continue;
      const before = sentence.slice(0, m.index).replace(/@@(?:ara)@@/g, '').replace(/@@\w+@@/g, 'them');
      const lead = before.split(/[;:—]| - /).pop();
      if (ORDER_VERB.test(lead) && !NOT.test(lead.replace(new RegExp(VERBS + '\\s*$', 'i'), ''))) ids.add(m[1]);
    }
    if (!ids.size && PRONOUN_ORDER.test(sentence) && !NOT.test(sentence.replace(PRONOUN_ORDER, '')) && (!q || POLITE_Q.test(sentence))) pronoun = true;
  }
  return { ids: [...ids], pronoun: pronoun && !ids.size };
}

// Whose message A.R.A. passed on most recently (20 min), for "tell him to push the rest".
async function lastPassedFrom(deps = {}) {
  try {
    const db = deps.db || require('./db');
    const passedFrom = deps.passedFrom || require('./talonAlerts').passedFrom;
    const r = await db.query("SELECT content, ts FROM tg_messages WHERE persona = 'ara' AND role = 'assistant' AND content LIKE '[SENT ON YOUR OWN%' AND ts > $1 ORDER BY ts DESC, id DESC LIMIT 3", [Date.now() - 20 * 60e3]);
    for (const row of r.rows || []) {
      const body = String(row.content).replace(/^\[[^\]]*\]\s*/, '');
      const id = passedFrom(body);
      if (id) return id;
    }
  } catch (e) { console.error(`delegation failed: last pass-off: ${e.message}`); }
  return null;
}

// "Tell him to do the other one" right after she talked about a teammate's work: "him" is the teammate last named in
// her recent replies (newest first), when no pass-off answers it.
function lastNamed(history, names, self) {
  const mine = (history || []).filter((m) => m && m.role === 'assistant').slice(-3).reverse();
  for (const m of mine) {
    const ids = [...tagNames(String(m.content || ''), names).matchAll(/@@(\w+)@@/g)].map((x) => x[1]).filter((id) => id !== self);
    if (ids.length) return ids[ids.length - 1];
  }
  return null;
}

// His own words only: the "[HE IS REPLYING TO …]" lead-in is stripped (it quotes HER message); bot-sent turns,
// restarts, replays and pasted documents are never his orders.
const REPLY_LEAD = /^\[HE IS REPLYING TO[\s\S]*?(?:not whatever came in after it\.|\])\s*\]?\s*/;
const userBody = (userText) => String(userText || '').replace(REPLY_LEAD, '').trim();
const countsAsHis = (userText) => { const t = userBody(userText); return !!t && !/^\[/.test(t) && t.length < 1500; };

const ORDER_ROUND = (who, asked) => `[He told you to pass something to ${who}, and no [RELAY_TO] went out this turn, so nothing reached them. His words: "${String(asked).slice(0, 600)}". Saying you'll tell them isn't telling them. Do it now: emit [RELAY_TO: id | his instruction, complete, with his exact words and every detail they need] for each one, and nothing else. Never mention this note.]`;

module.exports = { lastNamed, enabled, userBody, delegations, orderedTo, lastPassedFrom, countsAsHis, ORDER_ROUND, tagNames };
