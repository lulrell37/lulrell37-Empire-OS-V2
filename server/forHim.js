// A WARNING HE READS IS PLAIN WORDS (owner, 2026-12-24, after a "NOT SAVED … use [NOTE_REPLACE: …] … [REPLACE_NOTE_ALL: …]" line
// reached him: "the fix needs to apply to all personas"). A warning is written for the persona: what went wrong and which tag to use
// instead. The persona still gets it whole (its second go, the reply check's record, a call's results). The line under a reply is for him:
// what didn't happen and what state things are in, no command tags and no instructions to the persona. Code, no AI; every persona's
// footer goes through here (personaRuntime.js). It never turns a failure into nothing: something is always left.
const title = (n) => n.replace(/\.(md|txt)$/i, '');
const NOTE = [
  [/^NOT SAVED — writing that would have erased most of "([\s\S]+?)" \(it has/, (m) => `I didn't change your note "${title(m[1])}". What I was about to save would have erased most of it, so it's exactly as it was.`],
  [/^NOTE_REPLACE: "[\s\S]*?" isn't in "([\s\S]+?)" — the note is unchanged/, (m) => `I didn't change your note "${title(m[1])}". I couldn't find the part I meant to change, so it's exactly as it was.`],
  [/^(?:NOTE_REPLACE|EDIT_NOTE|APPEND_NOTE|REPLACE_NOTE_ALL): no note named "([\s\S]+?)"$/, (m) => `I couldn't find a note called "${m[1]}", so nothing was changed.`],
  [/^NOTE_REPLACE needs /, () => "The note wasn't changed: I didn't say clearly enough which part to change."],
  [/^TRADE_ENTER not placed — he asked for an entry that waits/, () => 'No trade was placed. You asked for an entry that waits for price, and what I had would have bought or sold right now.'],
];
const TAG = /\[[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*(?::[^\]]*)?\](?!\()/g; // [NOTE_REPLACE: a | b], [REDEPLOY]; never a markdown link
const TO_PERSONA = /\b(tell (?:Mr\.[ \u0002]Burrus|him)|say (?:so|plainly)|never say|in your (?:reply|own words)|hand it to (?:her|him))\b/i;
const MARK = '\u0001';
function plain(warning) {
  const w = String(warning || '').trim();
  for (const [re, say] of NOTE) { const m = re.exec(w); if (m) return say(m); }
  let t = w;
  if (TAG.test(w) || TO_PERSONA.test(w)) {
    TAG.lastIndex = 0;
    t = w.replace(TAG, MARK).replace(/\bMr\. /g, 'Mr.\u0002').replace(/ ?\([^()]*\u0001[^()]*\)/g, '');
    const parts = t.split(/(\s*;\s+|\s+—\s+|(?<=[.!?])\s+)/); // clause, separator, clause …
    let out = '';
    for (let i = 0; i < parts.length; i += 2) {
      const c = parts[i];
      if (!c.trim() || c.includes(MARK) || TO_PERSONA.test(c)) continue;
      out += (out ? parts[i - 1] || ' ' : '') + c;
    }
    t = out.trim() || t.split(MARK).join('').replace(/\s{2,}/g, ' ').trim();
    t = t.replace(/\u0002/g, ' ');
    if (t.split(/\s+/).length < 3) t = "something I tried didn't go through";
  }
  TAG.lastIndex = 0;
  // a tag's name on its own ("CREATE_EVENT failed") reads as words; links and file names are left alone
  return t.replace(/(^|[\s("“])([A-Z]{2,}(?:_[A-Z0-9]+)+)(?=$|[\s:,.;)"”])/g, (_, a, n) => a + n.toLowerCase().replace(/_/g, ' '));
}
module.exports = { plain };
