// A code job that says itself it isn't finished: PARTLY DONE, a NOT DONE line on its own list, a first line that contradicts itself, its
// last "what can go wrong" round still finding something, or no verdict at all (owner, 2027-01-01: no gaps in testing, and nothing half
// done may reach him sounding like it can be pushed). server/workers.js sends these through the same check as finished work
// (leadCheck.js, then araGrade.js), and one that really can't go further alone reaches him as NOT ready, with what is still broken.
// Pure text, no AI, no state. node server/scripts/test-unfinished-jobs.js
const clean = (t) => String(t || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const NOTHING = /^\W*(?:nothing|none|no(?:ne)?\b(?: new| more| other)?(?: (?:risks?|flaws?|problems?|issues?))?|zero|0)\b/i;

// The NOT DONE lines of its own ASKED AND DONE list.
function notDone(text) {
  const list = (/ASKED AND DONE:?[^\n]*\n([\s\S]*?)(?=\n\s*(?:#+ |\*\*|[A-Z][A-Z' ]{6,}:)|$)/.exec(String(text || '')) || [])[1] || '';
  return list.split('\n').map((l) => /^\s*[-*•](.*?)[—–-]\s*\**NOT DONE\b\**\s*(.*)$/.exec(l)).filter(Boolean)
    .map((m) => `${clean(m[1])}${clean(m[2]) ? ` ${clean(m[2])}` : ''}`.trim() || 'one of the things asked for').slice(0, 10);
}
// "Rounds run: 4; round 4 still found: …" (fixVerify.js WHAT CAN GO WRONG). Only that report line itself, never words about the rule; what it
// marks NEEDS YOUR OK is his to decide, not an open flaw.
function stillFound(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const m = /^[\s>#*_`•-]*Rounds run\b.*?\bround\s+\d+\s+still\s+(?:found|finds)\b\s*:?\s*(.*)$/i.exec(raw);
    if (!m) continue;
    for (const x of clean(m[1]).split(/\s*;\s*/)) if (/[a-z0-9]{2}/i.test(x) && !NOTHING.test(x) && !/NEEDS YOUR OK/i.test(x)) out.push(x);
  }
  return out.slice(0, 10);
}
// What its own report puts on him: "<the risk> — NEEDS YOUR OK (<why>)".
const needsOk = (text) => String(text || '').split('\n').map((l) => /^\s*(?:[-*•]|\d+[.)])?\s*(.+?)\s*[—–-]+\s*\**NEEDS YOUR OK\b\**\s*(.*)$/.exec(l)).filter(Boolean).map((m) => `${clean(m[1])}${clean(m[2]) ? ` ${clean(m[2])}` : ''}`).slice(0, 8);
const open = (text) => [...notDone(text), ...stillFound(text)];

// Words in an unfinished job's own report that read like "push it" never reach him. Only the clause that says so goes; the rest stays.
const PUSHY = /\b(?:ready (?:for (?:you|your|him|his|mr\b|a push|the push|push|shipping|launch|review|release)|to (?:push|ship|go|merge|deploy|launch|release|be (?:pushed|shipped|merged|released)))|(?:is|are|it[’']?s|that[’']?s|all|now|everything|fully|and) (?:now |all |fully )?ready(?=\s*(?:[.,;:!?)*]|$|when|whenever|as soon|once))|ready[- ]to[- ](?:push|ship)|built and tested|say (?:the word|["“'‘]?(?:push|yes|go)\b)|push it (?:when|whenever|now|live)|(?:once|when|until|after) you (?:push|say)|(?:your|his) push\b|(?:waiting (?:on|for)|(?:just )?needs?) (?:your|his|mr\.? burrus[’']?s?) (?:push|yes|tap|go)\b|for your (?:yes|go|tap)\b|good to go|all set)/i;
const PUSHY_NOT = /\b(?:not|isn[’']?t|aren[’']?t|wasn[’']?t|never|nothing|nowhere near)\b[^.!?;,]{0,30}\b(?:ready|built and tested|good to go|all set)/i;
const pushy = (x) => PUSHY.test(x) && !PUSHY_NOT.test(x);
function noPushTalk(text) {
  return String(text || '').split('\n').map((raw) => {
    if (!pushy(raw)) return raw;
    const lead = (/^\s*(?:#+\s+|[-*•]\s+|\d+[.)]\s+)?/.exec(raw) || [''])[0];
    const kept = raw.slice(lead.length).split(/(?<!\b[A-Z]\.)(?<=[.!?]["”’)*]*)\s+/).map((s) => {
      if (!pushy(s)) return s;
      const end = (/[.!?]["”’)*]*$/.exec(s) || ['.'])[0];
      const words = (x) => x.split(/\s+/).filter(Boolean).length;
      const rest = s.split(/(?<=[,;:])\s+|\s+[—–-]\s+/).map((c) => (pushy(c) ? c.split(/\s+(?=\b(?:and|but|so)\b\s)/).filter((y) => !pushy(y) && words(y) >= 5).join(' ') : c)).filter(Boolean).join(' ').replace(/^(?:and|but|so|yes)\b[\s,]*/i, '').replace(/[\s,;:]+$/, '');
      return words(rest) >= 4 && !pushy(rest) ? cap(/[.!?]["”’)*]*$/.test(rest) ? rest : rest + end) : '';
    }).filter(Boolean).join(' ');
    // a bold mark whose other half went with the clause
    const t = (kept.match(/\*\*/g) || []).length % 2 ? kept.replace(/\*\*/g, '') : kept;
    return t ? lead + t : null;
  }).filter((l) => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// What he reads on top of an unfinished job: what is still broken, and what only he can give. From the check when it ran, else the job's own lines.
function lists(w) {
  const fix = w.openFix && w.openFix.length ? w.openFix : (w.openHim && w.openHim.length ? [] : open(w.result));
  const him = w.openHim && w.openHim.length ? w.openHim : needsOk(w.result);
  return { fix: [...new Set(fix.map((x) => noPushTalk(x)).filter(Boolean))], him: [...new Set(him.map((x) => noPushTalk(x)).filter(Boolean))].filter((x) => !fix.includes(x)) };
}
const bullets = (l) => l.map((x) => `- ${x}`).join('\n');
function block(w) {
  const { fix, him } = lists(w);
  return [w.noVerdict && 'It stopped part-way, without a final report.',
    fix.length ? `Here is what is still broken:\n${bullets(fix)}` : !him.length && 'Here is what is still broken: it stopped before the work was finished. What it did get done is below.',
    him.length && `What only you can give:\n${bullets(him)}`].filter(Boolean).join('\n\n');
}
function spoken(w) {
  const { fix, him } = lists(w), dot = (x) => (/[.!?]$/.test(x) ? x : `${x}.`);
  return [fix.length && `Still broken: ${fix.slice(0, 2).map(dot).join(' ')}${fix.length > 2 ? ` And ${fix.length - 2} more.` : ''}`, him.length && `Only you can give: ${him.slice(0, 2).map(dot).join(' ')}`].filter(Boolean).join(' ');
}
const LIVE = 'Is it live? No, and it is NOT ready to push.';
module.exports = { notDone, stillFound, needsOk, open, noPushTalk, lists, block, spoken, LIVE };
