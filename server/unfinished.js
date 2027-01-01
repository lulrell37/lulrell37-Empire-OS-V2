// A code job that says itself it isn't finished: PARTLY DONE, a NOT DONE line on its own list, a first line that contradicts itself, its
// last "what can go wrong" round still finding something, or no verdict at all (owner, 2027-01-01: no gaps in testing, and nothing half
// done may reach him sounding like it can be pushed). server/workers.js sends these through the same check as finished work
// (leadCheck.js, then araGrade.js), and one that really can't go further alone reaches him as NOT ready, with what is still broken.
// Pure text, no AI, no state. node server/scripts/test-unfinished-jobs.js
const clean = (t) => String(t || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim();
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const NOTHING = /^\W*(?:nothing|none|no(?:ne)?\b(?: new| more| other)?(?: (?:risks?|flaws?|problems?|issues?))?|zero|0)\b/i;

// What its own ASKED AND DONE list says isn't done. A line's verdict is the last one behind a dash or a table bar ("x — DONE (test)"); with
// none, the first one behind a colon or bracket or at the start; with none of those, a NOT DONE anywhere in it.
const VERDICTS = '(NOT DONE|PARTLY DONE|DONE)\\b';
function verdictAt(line) {
  const strong = [...line.matchAll(new RegExp(`(?:[—–|]|\\s-|-\\s)[^\\w—–|]*${VERDICTS}`, 'g'))].pop();
  const m = strong || new RegExp(`(?:^|[:(])[^\\w]*${VERDICTS}`).exec(line) || /\b(NOT DONE|PARTLY DONE)\b/.exec(line);
  if (!m || m[1] === 'DONE') return null;
  const at = m.index + m[0].length;
  return { what: line.slice(0, m.index), why: line.slice(at) };
}
// Not live yet is not unfinished: builds wait for his push, and some things can only be looked at after it. Only when that is the whole reason
// ("waits for your push", "can't be checked until it ships", "built, but can't be seen until this is live").
const AFTER_SHIP = /\b(?:until|once|when|after|needs?|wait(?:s|ing)? (?:on|for)|has to|have to|pending|held for)\b[^;.]{0,30}?\b(?:ships?|shipped|live|push(?:es|ed)?|redeploy(?:ed)?|restart(?:ed)?|released)["”’']?(?: (?:it|this|first|(?:and|with) (?:a |the |your )?(?:server )?(?:restart|redeploy|push)))*\W*$/i;
const PROBLEM = /\b(?:crash\w*|fail\w*|broken?|breaks?|bugs?|left|missing|ran out|not (?:built|made|tested|finished|done)|untested|half|still (?!wait))\b|;/i;
const onlyShip = (what, why) => !PROBLEM.test(why) && (AFTER_SHIP.test(why) || (/\btap\b\W*$/i.test(why) && /\b(?:ship|push|merge|redeploy|publish|(?:go|put it) live)\b/i.test(what)));
function notDone(text) {
  const out = []; let on = 0; // 0 = outside the list, else the heading's level (9 = not a # heading)
  for (const raw of String(text || '').split('\n')) {
    const level = (/^\s*(#+)/.exec(raw) || ['', '#########'])[1].length, t = clean(raw.replace(/^[\s#>]+/, ''));
    if (/^[^A-Za-z]*ASKED AND DONE\b/.test(t) || /\bASKED AND DONE\b[^—–]*:$/.test(t)) { on = level; continue; }
    if (!on) continue;
    if ((/^\s*#/.test(raw) && level <= on) || (!/^\s*[-*•|]\s/.test(raw) && /^(?:\d+[.)]\s*)?[A-Z][A-Z' ]{6,}:?$/.test(t) && !/\bDONE\b/.test(t))) { on = 0; continue; }
    const item = /^\s*(?:[-*•]|\d+[.)]|\|)\s*(.+)$/.exec(raw.replace(/"[^"]*"|“[^”]*”/g, (q) => q.replace(/DONE/g, 'done'))); // quotes only talk about the words
    const v = item && verdictAt(item[1].replace(/[*_`]+/g, ''));
    if (!v) continue;
    const why = clean(v.why).replace(/^[|:\s—–-]+|[|\s]+$/g, '');
    if (onlyShip(v.what, why.replace(/[()]+/g, ' ').trim())) continue;
    out.push(`${clean(v.what).replace(/[\s(]+$/, '')} ${why}`.trim().replace(/^[^()]*\)$/, (x) => x.slice(0, -1)) || 'one of the things asked for');
  }
  return out.slice(0, 10);
}
// A thing its own line says is his to give, or nobody else's.
const HIS = /\b(?:needs?|waiting (?:on|for)|waits? (?:on|for)) (?:you|your|his|him|mr\.? burrus)\b|\bonly (?:you|he|mr\.? burrus) (?:can|has|have|holds?|knows?)\b|NEEDS YOUR OK/i;
// "Rounds run: 4; round 4 still found: …" (fixVerify.js WHAT CAN GO WRONG). Only that report line itself, never words about the rule, and only
// when it is about the LAST round: a clean round after it means it was fixed. What is his to give is not an open flaw.
// It fixed what that round found but never looked again: that is not "still broken", it is a clean round still owed.
const NO_CLEAN_ROUND = 'Its last round of checks found something. That was fixed, but no clean round has run since.';
const FIXED = /(?<!\bnot |n[’']t |\bnever |\bbe )\b(?:fixed|repaired|corrected)\b/i;
function stillFound(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/[*_`]+/g, ''), ran = /^[\s>#•-]*Rounds run\b\D{0,3}(\d+)?/i.exec(line);
    if (!ran || /\b(?:found|finds) (?:nothing|no\b)|\b(?:was|came back) clean\b/i.test(line)) continue;
    // "round 4 still found: x", "the last one found three small things", "the last fresh review found x": the last such words on the line
    const m = [...line.matchAll(/\b(?:round\s+(\d+)|last|final)\b[^.;]{0,40}?\b(?:found|finds)\b\s*:?\s*/gi)].pop();
    if (!m || (ran[1] && m[1] && Number(m[1]) < Number(ran[1]))) continue;
    const rest = line.slice(m.index + m[0].length);
    if (FIXED.test(rest)) { out.push(NO_CLEAN_ROUND); continue; }
    for (const x of clean(rest).split(/\s*;\s*/)) if (/[a-z0-9]{2}/i.test(x) && !/^<[^>]*>\.?$/.test(x) && !NOTHING.test(x) && !HIS.test(x)) out.push(x);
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
const ASKS_PUSH = /^\W*(?:(?:your|his|an?|the) )?(?:ok|okay|go-ahead|go ahead|approval|permission|word) (?:to|for) (?:push|ship|merge|deploy|go live|a push)\b[^,;]*$|^\W*(?:ship|push|merge|deploy) (?:it|this|live|to main|the (?:branch|fix|work))\b|^\W*(?:(?:just|only|needs?|waiting (?:on|for)) )*(?:(?:your|his|a|the) (?:push|yes|go|tap)(?: (?:to|for) (?:push|ship|merge|go live|it)\b.*)?|say ["“'‘]?(?:push|go|yes).*)\W*$/i;
const shown = (l) => [...new Set(l.map((x) => String(x || '').replace(/\s*\([^()]*\b(?:says? ["“'‘]?push|(?:your|his) (?:push|tap))\b[^()]*\)/gi, '').replace(/\b(?:all )?(?:built|tested) and (?:tested|built|working)\b[;,]?\s*/gi, '').trim()).filter((x) => x && !ASKS_PUSH.test(x) && !/\btap the (?:redeploy|ship|push|merge) card\b/i.test(x) && !/^\W*(?:it )?needs? (?:a|the|your) push\b[^;,]*$/i.test(x)))];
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
// A newer job took this one's branch over, so that one is what counts. The server's own conflict fixes and checks are no such job, and neither
// is one that failed or was stopped: then this one is still where the work stands.
const tookOver = (all, w) => !!w.branch && all.some((x) => x.id !== w.id && x.branch === w.branch && !['rebase', 'integration'].includes(x.purpose) && !['failed', 'stopped'].includes(x.status) && Number(x.createdAt || 0) > Number(w.createdAt || 0));
// Finished, but a newer job has put unfinished work on the same branch since: pushing it would take that in too.
const openOnTop = (all, w) => !!w.branch && all.some((x) => x.id !== w.id && !['rebase', 'integration'].includes(x.purpose) && x.partial && !x.shipped && x.status !== 'stopped' && x.branch === w.branch && Number(x.createdAt || 0) > Number(w.createdAt || 0));
module.exports = { openOnTop, tookOver, left, notDone, stillFound, needsOk, open, noPushTalk, lists, block, spoken, LIVE };
