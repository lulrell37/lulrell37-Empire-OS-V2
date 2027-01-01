// A code job that says itself it isn't finished: PARTLY DONE, a NOT DONE line on its own list, a first line that contradicts itself, its
// last "what can go wrong" round still finding something, or no verdict at all (owner, 2027-01-01: no gaps in testing, and nothing half
// done may reach him sounding like it can be pushed). server/workers.js sends these through the same check as finished work
// (leadCheck.js, then araGrade.js), and one that really can't go further alone reaches him as NOT ready, with what is still broken.
// Pure text, no AI, no state. node server/scripts/test-unfinished-jobs.js
const clean = (t) => String(t || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const NOTHING = /^\W*(?:nothing|none|no(?:ne)?\b(?: new| more| other)?(?: (?:risks?|flaws?|problems?|issues?))?|zero|0)\b/i;

// The NOT DONE lines of its own ASKED AND DONE list: a bullet, a number or a table row, with the verdict at the end of the line.
function notDone(text) {
  const out = []; let on = 0; // 0 = outside the list, else the heading's level (9 = not a # heading)
  for (const raw of String(text || '').split('\n')) {
    const h = /^\s*(#+)?[\s>*_]*(.*?)[\s*_]*$/.exec(raw), level = h[1] ? h[1].length : 9;
    if (/^ASKED AND DONE\b/.test(h[2])) { on = level; continue; }
    if (!on) continue;
    if ((h[1] && level <= on) || (!/^\s*[-*•|\d]\s/.test(raw) && /^[A-Z][A-Z' ]{6,}:?$/.test(h[2]))) { on = 0; continue; }
    const line = raw.replace(/"[^"]*"|“[^”]*”/g, (q) => q.replace(/NOT DONE/g, 'not done')); // a line that only talks about the words
    const m = /^\s*(?:[-*•]|\d+[.)]|\|)\s*(.*?)\s*(?:[—–:|]|\s-|-\s)\s*[^\w\s]*\s*NOT DONE\b[*_]*\s*(.*)$/.exec(line);
    // Not live yet is not unfinished: builds wait for his push.
    if (m && !/[—–:|-]\s*[*_]*DONE\b/.test(m[2]) && !/\b(?:your|his) push\b|\bsays? ["“'‘]?push\b|\buntil (?:you|he) push/i.test(m[2])) out.push(`${clean(m[1])} ${clean(m[2]).replace(/^[|\s]+|[|\s]+$/g, '')}`.trim() || 'one of the things asked for');
  }
  return out.slice(0, 10);
}
// A thing its own line says is his to give, or nobody else's.
const HIS = /\b(?:needs?|waiting (?:on|for)|waits? (?:on|for)) (?:you|your|his|him|mr\.? burrus)\b|\bonly (?:you|he|mr\.? burrus) (?:can|has|have|holds?|knows?)\b|NEEDS YOUR OK/i;
// "Rounds run: 4; round 4 still found: …" (fixVerify.js WHAT CAN GO WRONG). Only that report line itself, never words about the rule, and only
// when it is about the LAST round: a clean round after it means it was fixed. What is his to give is not an open flaw.
function stillFound(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const m = /^[\s>#*_`•-]*Rounds run\b\D*(\d+)?.*\bround\s+(\d+)\s+still\s+(?:found|finds)\b\s*:?\s*(.*)$/i.exec(raw.replace(/[*_`]+/g, ''));
    if (!m || (m[1] && Number(m[2]) < Number(m[1])) || /\bround\b[^;.]*\b(?:found|finds) (?:nothing|no\b)/i.test(m[3])) continue;
    for (const x of clean(m[3]).split(/\s*;\s*/)) if (/[a-z0-9]{2}/i.test(x) && !/^<[^>]*>\.?$/.test(x) && !NOTHING.test(x) && !HIS.test(x)) out.push(x);
  }
  return out.slice(0, 10);
}
// What its own report puts on him: "<the risk> — NEEDS YOUR OK (<why>)", or the bullets under a NEEDS YOUR OK heading.
function needsOk(text) {
  const out = []; let under = false;
  for (const l of String(text || '').split('\n')) {
    const m = /^\s*(?:[-*•]|\d+[.)])?\s*(.*?[^\s*_#>-].*?)\s*[—–-]+\s*\**NEEDS YOUR OK\b\**\s*(.*)$/.exec(l);
    if (m) { out.push(`${clean(m[1])}${clean(m[2]) ? ` ${clean(m[2])}` : ''}`); continue; }
    if (/^[\s#*_>]*NEEDS YOUR OK\b[^a-z]*$/.test(l)) { under = true; continue; }
    const b = under && /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l);
    if (b) { if (!NOTHING.test(clean(b[1]))) out.push(clean(b[1])); } else if (l.trim()) under = false;
  }
  return out.slice(0, 8);
}
// The flaws of its last round that nothing in `said` speaks about.
const left = (text, said) => { const w = (t) => new Set(String(t).toLowerCase().match(/[a-z0-9]{4,}/g) || []), have = w(said.join(' ')); return stillFound(text).filter((x) => ![...w(x)].some((y) => have.has(y))); };
const open = (text) => [...notDone(text), ...stillFound(text)];

// An unfinished job's own words about pushing, shipping, going live or being ready never reach him: any clause that touches it goes, the rest
// stays, and the full report is one tap away. Broad on purpose (a list of exact phrases always missed the next one); "not ready" and "not
// live" are the truth and stay.
const PUSHY = /\b(?:push\w*|ship(?:s|ped|ping|pable)?|merg(?:e|es|ed|ing)|deploy\w*|releas\w*|launch\w*|ready|production|live|good to go|all set|(?:re)?approv\w*|green ?light\w*|built,? (?:and )?tested|tested and built|(?:your|his|the) (?:yes|go|tap|word|ok|okay|go-ahead)|say (?:go|yes|so|when)|go(?:es)? out|all green|(?:everything|it|all|this|that|work|and)(?: is|[’']s| are)? (?:now |all |fully )?(?:done|finished|complete))\b/i;
const PUSHY_NOT = /\b(?:not|isn[’']?t|aren[’']?t|wasn[’']?t|never|nothing|nowhere near)\b[^.!?;,:—–]{0,30}?\b(?:ready(?: (?:to|for) (?:push|ship|merge|deploy|release))?|live|pushed|shipped|merged|deployed|released|built and tested|good to go|all set|done|finished|complete)\b/gi;
const pushy = (x) => PUSHY.test(x.replace(/https?:\/\/\S+/g, ' ').replace(PUSHY_NOT, ' '));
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
// The things themselves are shown as they are, whatever words they use; only "your push" on its own is not a thing to give.
const ASKS_PUSH = /^\W*(?:ship|push|merge|deploy) (?:it|this|live|to main|the (?:branch|fix|work))\b|^\W*(?:(?:just|only|needs?|waiting (?:on|for)) )*(?:(?:your|his|a|the) (?:push|yes|go|tap)(?: (?:to|for) (?:push|ship|merge|go live|it)\b.*)?|say ["“'‘]?(?:push|go|yes).*)\W*$/i;
const shown = (l) => [...new Set(l.map((x) => String(x || '').replace(/\s*\([^()]*\b(?:says? ["“'‘]?push|(?:your|his) (?:push|tap))\b[^()]*\)/gi, '').trim()).filter((x) => x && !ASKS_PUSH.test(x)))];
function lists(w) {
  const looked = (w.openFix && w.openFix.length) || (w.openHim && w.openHim.length), own = looked ? [] : open(w.result);
  const fix = looked ? w.openFix || [] : own.filter((x) => !HIS.test(x));
  const him = looked ? w.openHim || [] : [...own.filter((x) => HIS.test(x)), ...needsOk(w.result)];
  return { fix: shown(fix), him: shown(him).filter((x) => !fix.includes(x)) };
}
const bullets = (l) => l.map((x) => `- ${x}`).join('\n');
function block(w) {
  const { fix, him } = lists(w);
  return [w.noVerdict && 'It stopped part-way, without a final report.',
    fix.length ? `Here is what is still broken:\n${bullets(fix)}` : !him.length && 'Here is what is still broken: it stopped before the work was finished. What it did get done is below.',
    him.length && `What only you can give:\n${bullets(him)}`,
    (fix.length || !him.length) && w.heldBack && 'I did not send it back to be fixed, because your hold on automatic jobs covers that too. Say "redo my orders" and I keep fixing until it is right.'].filter(Boolean).join('\n\n');
}
function spoken(w) {
  const { fix, him } = lists(w), dot = (y) => { const x = y.length > 170 ? y.slice(0, 168).replace(/\s+\S*$/, '') : y; return /[.!?]$/.test(x) ? x : `${x}.`; };
  return [fix.length && `Still broken: ${fix.slice(0, 2).map(dot).join(' ')}${fix.length > 2 ? ` And ${fix.length - 2} more.` : ''}`, him.length && `Only you can give: ${him.slice(0, 2).map(dot).join(' ')}`].filter(Boolean).join(' ');
}
const LIVE = 'Is it live? No, and it is NOT ready to push.';
module.exports = { left, notDone, stillFound, needsOk, open, noPushTalk, lists, block, spoken, LIVE };
