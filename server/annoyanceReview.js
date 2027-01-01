// A live review when he is annoyed (owner, 2026-11-29, approved 10:40 AM ET: today he had to ask
// twice for A.R.A.'s chat to be reviewed — "she's pissing me off").
//
// `detect` is code, no AI: it reads his own direct message to a persona for frustration: swearing at
// or about the persona, "stop saying", "you're not listening", "I already told you", "again?",
// "pissing me off", "wasting credits", and him repeating himself (the message is a near-copy of one
// of his last few to the same persona). When it fires, `consider` starts a code worker on its own,
// with no go from him, that reviews that persona's chat from the last fix or the last 3 hours up to
// now (nightlyReview.js's reader, finder and task text, focused on one persona). One per persona per
// 90 minutes (`GAP_MS`); the next one covers from the previous one's end. The worker's report comes
// to him from J.A.R.V.I.S.'s bot as the rundown (what was seen with the time and his words, the root
// cause file:line, the fix, what changes, waiting on his push). Nothing ships on its own, and the fix
// is replayed live once it ships (server/fixVerify.js).
//
// ANNOYANCE_REVIEW=off stops it, spoken switch `annoyance_review`. Failures log
// `annoyance review failed: why` (sentinel). node server/scripts/test-annoyance-review.js.
const KEY = 'annoyance_review';
const GAP_MS = () => (Number(process.env.ANNOYANCE_GAP_MIN) || 90) * 60000;
const MAX_BACK_MS = 3 * 3600000;
const MAX_TEXT = 1500; // a message longer than this is a pasted document, not frustration

const enabled = () => String(process.env.ANNOYANCE_REVIEW || '').toLowerCase() !== 'off';

let deps = null;
const d = () => deps || {
  store: require('./syncStore'), db: require('./db'),
  nr: () => require('./nightlyReview'),
  workers: () => require('./workers'),
  on: () => require('./switches').isOn('annoyance_review'),
  send: (t) => require('./autoFix').send(t),
  now: () => Date.now(),
};

// ---- the detector ----------------------------------------------------------------------

const STRONG = [
  ['swearing', /\b(?:f+u+c+k+(?:ing|ed)?|sh[i!]+t+(?:ty)?|bullshit|bitch(?:es)?|asshole|dumbass|motherf\w+|wtf|wth)\b/i],
  ['annoyed', /\b(?:piss(?:ing|ed)?(?:\s+me)?\s+off|pisses\s+me\s+off|p[i!]ss(?:ed|ing)?\s+off|annoy(?:ing|ed)|so\s+(?:damn\s+)?frustrat\w+|fed\s+up|sick\s+of|driving\s+me\s+(?:crazy|nuts|insane)|losing\s+my\s+(?:mind|patience)|getting\s+on\s+my\s+nerves)\b/i],
  ['wasting', /\bwast(?:ing|ed|e)\s+(?:my\s+|the\s+|all\s+my\s+)?(?:credits?|money|time|tokens?|api)\b/i],
  ['not listening', /\b(?:you(?:'|’)?re|you\s+are|she(?:'|’)?s|he(?:'|’)?s|they(?:'|’)?re)\s+(?:still\s+)?not\s+(?:even\s+)?(?:listening|hearing|reading|getting\s+it|understanding)|\b(?:not|never|don(?:'|’)?t|won(?:'|’)?t)\s+(?:even\s+)?listen(?:ing)?\b|\blisten\s+to\s+(?:me|what\s+i)/i],
  ['already told', /\b(?:i\s+(?:already|just|literally|clearly|keep|have)\s+(?:told|said|asked|typed|wrote|sent|explained|mentioned)|i\s+told\s+you|i\s+said\s+(?:it\s+)?(?:already|twice|before)|didn(?:'|’)?t\s+i\s+(?:just\s+)?(?:say|tell|ask)|how\s+many\s+times|for\s+the\s+(?:last|\w+th)\s+time|read\s+what\s+i\s+(?:said|wrote|typed)|i\s+keep\s+(?:telling|saying|asking))\b/i],
  ['stop saying', /\bstop\s+(?:saying|telling\s+me|doing|asking|repeating|making|being|acting|talking|lying|pretending|claiming|guessing)\b/i],
  ['useless', /\b(?:useless|worthless|stupid|idiot(?:ic)?|dumb|incompetent|garbage|trash|pathetic|ridiculous|unbelievable)\b/i],
];
// Weak: not enough alone ("damn, nice"), but with a second signal or aimed at the persona.
const WEAK = [
  ['mild swearing', /\b(?:damn(?:it)?|dammit|hell|crap|ugh+|jeez|seriously|come\s+on)\b/i],
  ['again', /\bagain\s*[?!]|\b(?:again|still)\b[^.?!\n]{0,20}\b(?:not|wrong|didn(?:'|’)?t|doesn(?:'|’)?t)\b|\bwhy\s+(?:do|did|would|are|is)\s+(?:i|you|she|he)\b[^.?!\n]{0,40}\b(?:again|keep|have\s+to)\b/i],
  ['wrong again', /\b(?:that(?:'|’)?s\s+(?:not\s+what|wrong)|no[,!.]?\s+i\s+(?:said|meant|asked|wanted)|that(?:'|’)?s\s+not\s+what\s+i)\b/i],
  ['aimed', /\b(?:you|your|she|her|he|him|they|it)\b/i],
];

const STOP = new Set('the and for that this with have your what just from they them then than were been will would could should about there their which into over when where while because also like want need make sure please thanks thank okay yeah more some any can cant dont didnt its you are not but was out get got one all how now too let our him her his she'.split(' '));
const words = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
function similar(a, b) {
  const A = new Set(words(a)), B = new Set(words(b));
  if (A.size < 4 || B.size < 4) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size); // a re-send that adds or drops a few words still counts
}

// text: his new message. recent: his last few messages to this persona (strings, newest last, within ~20 min).
function detect(text, recent = []) {
  const t = String(text || '').trim();
  if (!t || t.length > MAX_TEXT) return { hit: false, reasons: [] };
  if (/^\[/.test(t)) return { hit: false, reasons: [] }; // a bot-sent / follow-up turn, never his words
  const reasons = [];
  for (const [name, re] of STRONG) if (re.test(t)) reasons.push(name);
  const weak = WEAK.filter(([n, re]) => n !== 'aimed' && re.test(t)).map(([n]) => n);
  const aimed = WEAK.find(([n]) => n === 'aimed')[1].test(t);
  let repeat = 0;
  for (const r of recent.slice(-4)) repeat = Math.max(repeat, similar(t, r));
  const repeated = repeat >= 0.6;
  if (repeated) reasons.push('repeating himself');
  if (weak.length && (aimed || reasons.length || weak.length > 1)) reasons.push(...weak);
  // One strong signal fires. A weak one needs company (aimed at the persona, or a repeat).
  const strong = reasons.some((r) => STRONG.some(([n]) => n === r));
  const hit = strong || (repeated && (weak.length > 0 || repeat >= 0.8)) || (weak.length > 1 && aimed);
  return { hit, reasons: hit ? [...new Set(reasons)] : [], repeat: Math.round(repeat * 100) / 100 };
}

// ---- state -----------------------------------------------------------------------------

async function readState() {
  try { const raw = await d().store.getSetting(KEY, '{}'); const s = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw; return { personas: {}, runs: [], ...(s || {}) }; } catch { return { personas: {}, runs: [] }; }
}
const saveState = (s) => d().store.setSetting(KEY, JSON.stringify(s));

// His last few direct messages to the persona (for the repeat check), newest last.
async function recentOfHis(persona, now, minutes = 20) {
  try {
    const { rows } = await d().db.query("SELECT content FROM tg_messages WHERE persona = $1 AND role = 'user' AND ts >= $2 ORDER BY ts DESC, id DESC LIMIT 5", [persona, now - minutes * 60000]);
    return rows.map((r) => String(r.content || '').replace(/\n\n\[NOT Mr\. Burrus's words[\s\S]*$/, '')).reverse();
  } catch { return []; }
}

// When the last fix for this persona went live (a shipped worker whose title or task names them).
async function lastFixAt(persona, now) {
  try {
    const list = Object.values(await d().workers().list());
    const nm = String((require('./personas').ROSTER[persona] || {}).name || persona).toLowerCase();
    const at = list.filter((w) => w.shipped && (w.purpose === 'review' || w.purpose === 'annoyance' || w.purpose === 'claimfix' || w.purpose === 'feature' || w.purpose === 'fixverify' || `${w.title} ${w.task}`.toLowerCase().includes(nm)))
      .map((w) => Number(w.shipped)).filter((x) => x && x <= now);
    return at.length ? Math.max(...at) : 0;
  } catch { return 0; }
}

// When does the review start? After the previous one's end, or the last fix, never more than 3 hours back.
function windowStart(now, prevEnd, fixAt) {
  return Math.max(now - MAX_BACK_MS, Number(prevEnd) || 0, Number(fixAt) || 0);
}

const spanText = (lo, hi) => {
  const f = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
  return `${f(lo)} to ${f(hi)} ET`;
};

// ---- the review ------------------------------------------------------------------------

// Called for every direct message he sends a persona (not awaited by the turn). Returns what it did.
async function consider(persona, text, { now = d().now() } = {}) {
  try {
    if (!enabled() || !persona || !text) return { skipped: 'off' };
    const recent = await recentOfHis(persona, now);
    // consider() runs before the turn saves his message, so `recent` is only what he sent before it.
    const det = detect(text, recent);
    if (!det.hit) return { hit: false };
    if (!(await d().on())) return { skipped: 'switch off', reasons: det.reasons };
    const state = await readState();
    const ps = state.personas[persona] || {};
    if (ps.last_at && now - ps.last_at < GAP_MS()) {
      ps.suppressed = (ps.suppressed || 0) + 1;
      state.personas[persona] = ps; await saveState(state);
      return { skipped: 'one per persona per 90 minutes', reasons: det.reasons, until: ps.last_at + GAP_MS() };
    }
    // Claim the slot before the slow part, so a burst of angry messages starts one review, not five.
    ps.last_at = now; state.personas[persona] = ps; await saveState(state);
    try { return await run(persona, text, det.reasons, now, state); } catch (e) {
      ps.last_at = 0; // the review didn't start: the next angry message can try again
      state.personas[persona] = ps; await saveState(state).catch(() => {});
      throw e;
    }
  } catch (e) { console.error(`annoyance review failed: ${persona}: ${e.message}`); return { error: e.message }; }
}

async function run(persona, trigger, reasons, now, state) {
  const nr = d().nr();
  const ps = state.personas[persona];
  const lo = windowStart(now, ps.covered_to, await lastFixAt(persona, now));
  const hi = now + 1; // includes the message that set it off
  const nstate = await nr.readState();
  const label = `live review ${spanText(lo, hi)}`;
  const r = await nr.reviewRange(persona, lo, hi, label, nstate);
  const name = nr.nameOf(persona);
  const live = { persona, name, trigger, reasons, span: spanText(lo, hi), transcript: String(r.text || '').slice(-14000) };
  const task = nr.taskText(label, r.findings, live);
  const w = await d().workers().start({ kind: 'code', title: `Live review: ${name}`.slice(0, 80), task, purpose: 'annoyance' });
  // Only once the worker started: what it covers is marked seen (the nightly review won't repeat it), and the next one starts here.
  const cutoff = now - 120 * 86400000;
  for (const f of r.findings) nstate.seen[f.fp] = { day: label, worker: w.id, at: now, summary: `${f.kind}: ${f.quotes[0]}`.slice(0, 160) };
  for (const [k, v] of Object.entries(nstate.seen)) if (v.at < cutoff) delete nstate.seen[k];
  if (r.findings.length) await nr.saveState(nstate);
  ps.covered_to = hi; ps.worker = w.id; ps.reasons = reasons;
  state.runs = [...(state.runs || []), { persona, at: now, worker: w.id, from: lo, to: hi, reasons, findings: r.findings.length, cost: Math.round((r.cost || 0) * 10000) / 10000 }].slice(-60);
  await saveState(state);
  console.log(`annoyance review: ${persona} (${reasons.join(', ')}), job #${w.id}, ${r.findings.length} findings, ${spanText(lo, hi)}`);
  return { hit: true, started: true, worker: w.id, reasons, findings: r.findings.length, from: lo, to: hi };
}

// The worker reported: the rundown goes to him on J.A.R.V.I.S.'s bot.
async function finish(w) {
  const body = require('./fixVerify').keepSection(String(w.result || '').replace(/^\s*REPLAY\s*:.*$/gim, '').trim(), 3400);
  const who = String(w.title).replace(/^Live review:\s*/, '');
  const head = `🔎 ${who}: you sounded annoyed, so I reviewed the chat (job #${w.id})`;
  const link = w.issueUrl ? `\n\nFull report: ${w.issueUrl}` : '';
  let text;
  if (w.status !== 'done') text = `${head}\n\n${require('./unfinished').notReady(w) || `⚠️ I didn't finish (${w.status}). Nothing was changed.`}${link}`;
  else if (!/pushed/.test(w.pushed || '')) text = `${head}\n\n${body}\n\nNo code change, so there's nothing to ship.${link}`;
  else text = `${head}\n\n${body}${link}\n\nNothing is live. Say "push" to ship #${w.id}; I'll replay it on the live server after that and tell you when it's proven.`;
  await d().send(text);
  return true;
}

module.exports = { detect, similar, consider, finish, windowStart, enabled, KEY, GAP_MS, _set: (x) => { deps = x; } };
