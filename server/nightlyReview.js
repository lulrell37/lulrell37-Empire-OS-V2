// Nightly review of every chat (owner, 2026-11-28: "once a night, every night, go through
// each chat log, look at how me and the persona talk to each other, and see where you can
// fix anything that should have went through the first time. If I have to repeatedly say
// something but in a different way to a persona when they should have got it the first
// time, then you fix that.").
//
// About 4:00 AM ET (after the chat backup and chat logs) `tick` takes the ET day that just
// finished. For each persona with messages he sent that day (tg_messages, desk alerts and
// passed-on messages left out, the same filter as chatLogs) ONE Claude call finds friction:
// he repeated or rephrased an ask, corrected the persona, got frustrated, the persona
// misread him, asked him for something it should have got itself, claimed something that
// did not happen, ignored a standing rule from his profile, or a tag / tool failed. Each
// finding has the quoted lines, what he wanted, what went wrong and the likely root cause.
// New findings (never one already in app_settings.nightly_review) go to ONE code worker
// (workers.start, purpose 'review', no Start card, like autoFix) that reads the evidence
// and the code, fixes the root causes on its branch with tests, and reports. It never
// changes trading, money or auth logic without listing it as needing his OK. NOTHING SHIPS
// ON ITS OWN: `finish` sends one short report from J.A.R.V.I.S.'s bot ending "say push to
// ship". A clean night is one line ("Nothing to fix from last night"), no conversation at
// all is quiet. Each run logs its estimated cost.
//
// NIGHTLY_REVIEW=off stops it, spoken switch `nightly_review`. Failures log
// `nightly review failed: why` (sentinel SCHEDULED). node server/scripts/test-nightly-review.js.
const KEY = 'nightly_review';
const TZ = 'America/New_York';
const MAX_TRANSCRIPT = Number(process.env.NIGHTLY_REVIEW_CHARS) || 60000;
const MSG_CAP = 1500;
const MAX_FINDINGS = 8; // per persona
const SEEN_DAYS = 120;
const KINDS = ['repeat', 'correction', 'frustration', 'misread', 'asked-owner', 'false-claim', 'ignored-rule', 'tool-failed'];
// Rough prices for the estimate only ($ per million tokens, input / output).
const PRICE_IN = 3, PRICE_OUT = 15;

let deps = null;
const d = () => deps || {
  db: require('./db'), store: require('./syncStore'), backup: require('./chatBackup'),
  claude: (sys, user, o) => require('./llm').claudeText(sys, user, o),
  workers: require('./workers'), profile: () => require('./ownerProfile'),
  roster: () => require('./personas').ROSTER, chatLogs: () => require('./chatLogs'),
  send: (text) => require('./autoFix').send(text),
  now: () => Date.now(),
};
const enabled = () => String(process.env.NIGHTLY_REVIEW || '').toLowerCase() !== 'off';

const nameOf = (id) => { const r = d().roster()[id]; return (r && r.name) || String(id).toUpperCase(); };
const cost = (inChars, outChars) => (inChars / 4) * PRICE_IN / 1e6 + (outChars / 4) * PRICE_OUT / 1e6;

async function readState() {
  try { const s = JSON.parse((await d().store.getSetting(KEY)) || '{}') || {}; return { last_day: '', seen: {}, runs: [], ...s }; } catch { return { last_day: '', seen: {}, runs: [] }; }
}
const saveState = (s) => d().store.setSetting(KEY, JSON.stringify(s));

// The same friction found again on another night (or another run) has the same fingerprint.
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function fingerprint(persona, f) {
  const q = (f.quotes && f.quotes[0]) || f.wanted || '';
  return `${persona}|${f.kind}|${norm(q).slice(0, 80)}`;
}

// The model's reply → findings. Tolerant of fences / prose around the JSON.
function parseFindings(raw) {
  const t = String(raw || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  let j;
  try { j = JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t); } catch { return []; }
  const list = Array.isArray(j) ? j : Array.isArray(j && j.findings) ? j.findings : [];
  return list.map((f) => ({
    kind: KINDS.includes(f && f.kind) ? f.kind : 'misread',
    quotes: (Array.isArray(f && f.quotes) ? f.quotes : [f && f.quote]).filter(Boolean).map((q) => String(q).slice(0, 400)).slice(0, 6),
    wanted: String((f && f.wanted) || '').slice(0, 400),
    wrong: String((f && f.wrong) || '').slice(0, 500),
    cause: String((f && f.cause) || '').slice(0, 500),
  })).filter((f) => f.quotes.length && (f.wanted || f.wrong)).slice(0, MAX_FINDINGS);
}

const SYSTEM = (persona, profile, past) => `You review one day of conversation between Mr. Burrus (the owner) and his AI persona ${nameOf(persona)} (id "${persona}") in the Empire OS project. Your job: find places where something should have gone through the FIRST time and didn't, so the system can be fixed.

Look for:
- repeat: he asked for the same thing again, rephrased, because the first ask wasn't understood or done
- correction: he corrected the persona ("no, I meant…", "I said…")
- frustration: he's annoyed (no, stop, I said, swearing, "again?")
- misread: the persona misread what he wanted or answered a different question
- asked-owner: the persona asked HIM for something it should have got itself (from a teammate, its tools, memory)
- false-claim: the persona claimed something happened (saved, sent, relayed, checked) with no sign it did
- ignored-rule: the persona broke a standing rule from his profile (below)
- tool-failed: a tag or tool visibly failed (⚠️, "couldn't", an error) and he had to work around it

NOT friction: a normal follow-up question, new instructions, a joke, him thinking out loud, a persona that got it right the first time. A clean day returns an empty list. Be strict: only real, evidenced friction, never padding.

Each finding: quote his lines (and the persona's reply when it matters) word for word, say what he wanted, what went wrong, and the likely root cause in the system: a prompt line, a missing tool, a gate or regex that treated a clear order as not one, a bug. Plain words.

${profile ? `HIS STANDING RULES FOR THIS PERSONA:\n${profile}\n` : ''}${past ? `ALREADY REPORTED (do not report these again):\n${past}\n` : ''}
Reply with ONLY JSON: {"findings":[{"kind":"repeat|correction|frustration|misread|asked-owner|false-claim|ignored-rule|tool-failed","quotes":["his exact words","…"],"wanted":"…","wrong":"…","cause":"…"}]}`;

// The day's readable messages for a persona, as a time-ordered transcript.
async function transcript(persona, day) { return transcriptRange(persona, ...d().backup.dayBounds(day)); }
// The same reader for any time range (ms): the live annoyance review (server/annoyanceReview.js) uses it.
async function transcriptRange(persona, lo, hi) {
  const lg = d().chatLogs();
  const { rows } = await d().db.query('SELECT id, persona, role, content, ts FROM tg_messages WHERE persona = $1 AND ts >= $2 AND ts < $3 ORDER BY ts ASC, id ASC', [persona, lo, hi]);
  const out = [];
  let users = 0;
  for (const r of rows) {
    if (d().backup.isAlert(r.content)) continue;
    const text = lg.clean ? lg.clean(r.content) : String(r.content || '');
    if (!text) continue;
    if (r.role === 'user') users++;
    const t = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(Number(r.ts))).replace(/ /g, ' ');
    out.push(`${t} — ${r.role === 'user' ? 'Mr. Burrus' : nameOf(persona)}: ${text.length > MSG_CAP ? `${text.slice(0, MSG_CAP)}…` : text}`);
  }
  let body = out.join('\n\n');
  if (body.length > MAX_TRANSCRIPT) body = `[earlier part of the day left out]\n${body.slice(-MAX_TRANSCRIPT)}`;
  return { users, text: body, messages: out.length };
}

async function personasThatDay(day) {
  const [lo, hi] = d().backup.dayBounds(day);
  const { rows } = await d().db.query("SELECT DISTINCT persona FROM tg_messages WHERE ts >= $1 AND ts < $2 AND role = 'user' ORDER BY persona", [lo, hi]);
  return rows.map((r) => r.persona);
}

// Review one persona's day. Returns { findings (new only), cost, skipped }.
async function reviewPersona(persona, day, state) {
  const tr = await transcript(persona, day);
  if (!tr.users) return { findings: [], cost: 0, skipped: true };
  let profile = '';
  try { const P = d().profile(); profile = P.linesFor(await P.current(), persona); } catch { /* the review still runs */ }
  const past = Object.entries(state.seen).filter(([fp]) => fp.startsWith(`${persona}|`)).slice(-15).map(([, v]) => `- ${v.summary}`).join('\n');
  const sys = SYSTEM(persona, profile, past);
  const raw = await d().claude(sys, `${day}\n\n${tr.text}`, { maxTokens: 2500 });
  const found = parseFindings(raw);
  const fresh = [];
  const taken = new Set();
  for (const f of found) {
    const fp = fingerprint(persona, f);
    if (state.seen[fp] || taken.has(fp)) continue;
    taken.add(fp);
    fresh.push({ ...f, persona, fp });
  }
  return { findings: fresh, cost: cost(sys.length + tr.text.length, String(raw || '').length), skipped: false };
}

// Findings for one persona over a time range (ms) — what a live review runs on. Returns { findings (new only), text, cost }.
async function reviewRange(persona, lo, hi, label, state) {
  const tr = await transcriptRange(persona, lo, hi);
  if (!tr.users) return { findings: [], text: tr.text, cost: 0, users: 0 };
  let profile = '';
  try { const P = d().profile(); profile = P.linesFor(await P.current(), persona); } catch { /* the review still runs */ }
  const past = Object.entries(state.seen).filter(([fp]) => fp.startsWith(`${persona}|`)).slice(-15).map(([, v]) => `- ${v.summary}`).join('\n');
  const sys = SYSTEM(persona, profile, past);
  const raw = await d().claude(sys, `${label}\n\n${tr.text}`, { maxTokens: 2500 });
  const fresh = [], taken = new Set();
  for (const f of parseFindings(raw)) {
    const fp = fingerprint(persona, f);
    if (state.seen[fp] || taken.has(fp)) continue;
    taken.add(fp); fresh.push({ ...f, persona, fp });
  }
  return { findings: fresh, text: tr.text, cost: cost(sys.length + tr.text.length, String(raw || '').length), users: tr.users };
}

function taskText(day, findings, live = null) {
  const block = findings.map((f, i) => `ISSUE ${i + 1} — ${nameOf(f.persona)} (${f.persona}), ${f.kind}
  His words: ${f.quotes.map((q) => `"${q}"`).join(' / ')}
  What he wanted: ${f.wanted}
  What went wrong: ${f.wrong}
  Likely root cause: ${f.cause}`).join('\n\n');
  const head = live
    ? `[LIVE REVIEW — started by the server because Mr. Burrus just showed frustration with ${live.name} (${live.persona}); he did not ask for it. He reads your report on Telegram.]

His order (2026-11-29, approved): when he is annoyed with a persona, that persona's chat is reviewed right away and what went wrong is fixed at the root. He just wrote: "${String(live.trigger).slice(0, 300)}" (${live.reasons.join(', ')}). The chat reviewed runs ${live.span}.
${block ? `\nThe review found these issues:\n\n${block}\n` : '\nThe automatic read found no specific issue in the chat; the chat itself is below. Read it yourself, find what made him annoyed, and fix it. If it was the persona doing its job right, say so and change nothing.\n'}${live.transcript ? `\nTHE CHAT (${live.span}):\n${live.transcript}\n` : ''}`
    : `[NIGHTLY REVIEW — started by the server, not by Mr. Burrus. He is asleep; he reads your report on Telegram.]

His standing order (2026-11-28): every night the chats are reviewed, and anything he had to repeat, rephrase or correct that should have gone through the first time gets fixed at the root. Last night's chats (${day}, ET) turned up these issues:

${block}
`;
  return `${head}
Do this:
1. Evidence first. For each issue read the code that handles it (AGENTS.md has the map: prompts in server/personas.js, server/personaRuntime.js and src/services/aiService.js, gates like ownerGo in server/workers.js and relayAllowed, tag handlers in server/personaTools.js). Find the real cause and name the line. If the quoted exchange doesn't hold up against the code (the model was right, or it's already fixed on main), say so and change nothing for it.
2. Fix the root cause so the same ask works the first time, not just the quoted wording: widen the gate or regex, fix or add the prompt line (keep mirrored copies in sync), add the missing tool, fix the bug. Smallest change that fixes it, no unrelated cleanups. Add or extend a test under server/scripts/ for each fix, run the tests that cover it and node --check on what you changed. Reproduce the whole failing exchange against the code before you report: the chat shows the failure, not the causes. List EVERY distinct cause you find, each with file:line, and never call it "one root cause" unless you checked that nothing else contributed (was his own prior command in the history she reads back? did she read the existing record first? did the empty-claim check fire?). Update AGENTS.md if you change how something works. Commit on your branch. Never touch main, never merge.
   Standing rules (server/ownerRules.js) are NOT where a complaint gets fixed: never add a line there. 60 of them piled up that way and made A.R.A. worse (2026-12-18). Fix the code, or sharpen a line that is already there; the list has a size limit and its test fails past it.
3. NEVER change trading (T.A.L.O.N.), money (A.T.L.A.S., payments, revenue) or auth / login logic on your own. If an issue's fix lives there, don't change it: list it under NEEDS YOUR OK with what you'd change and why.

Your report goes to Mr. Burrus on his phone: short, plain words. ${live ? 'A rundown, one short item per issue: what was seen (the time and his words), the root cause with file:line, the fix, what changes for him, and that it is waiting on his push.' : 'One short item per issue: the quoted line, what went wrong, what you changed (or why nothing).'} Then a NEEDS YOUR OK section only if there is one. Do not say it's live: nothing ships until he says push.
${require('./fixVerify').REPLAY_INSTRUCTION}`;
}

// ONE worker for the night's findings. Returns the worker.
async function startWorker(day, findings) {
  return d().workers.start({ kind: 'code', title: `Nightly review: ${day}`, task: taskText(day, findings), purpose: 'review' });
}

async function tick({ now = d().now(), day = null, force = false } = {}) {
  if (!enabled()) return { skipped: 'NIGHTLY_REVIEW=off' };
  const state = await readState();
  const b = d().backup;
  day = day || b.etDay(b.startOfTodayET(now) - 1); // the ET day that just finished
  if (!force && state.last_day >= day) return { skipped: 'already reviewed', day };
  const personas = await personasThatDay(day);
  if (!personas.length) { state.last_day = day; await saveState(state); return { day, quiet: true, personas: 0 }; }
  const all = [];
  let spent = 0, reviewed = 0;
  const errors = [];
  for (const p of personas) {
    try {
      const r = await reviewPersona(p, day, state);
      if (!r.skipped) reviewed++;
      spent += r.cost;
      all.push(...r.findings);
    } catch (e) { errors.push(`${p}: ${e.message}`); console.error(`nightly review failed: ${p}: ${e.message}`); }
  }
  if (errors.length === personas.length) throw new Error(`no persona could be reviewed (${errors[0].slice(0, 160)})`);
  const run = { day, at: now, personas: reviewed, findings: all.length, cost: Math.round(spent * 10000) / 10000, worker: null };
  console.log(`nightly review: ${day}, ${reviewed} personas, ${all.length} new findings, estimated cost $${spent.toFixed(4)}`);
  if (!reviewed) { state.last_day = day; await saveState(state); return { day, quiet: true, personas: personas.length }; }
  if (!all.length) {
    state.last_day = day; state.runs = [...state.runs, run].slice(-60);
    await saveState(state);
    if (!errors.length) await d().send(`Nothing to fix from last night — I went through ${reviewed} chat${reviewed === 1 ? '' : 's'} and everything went through the first time.`).catch((e) => console.error(`nightly review failed: send: ${e.message}`));
    return { day, findings: 0, cost: run.cost, personas: reviewed };
  }
  const w = await startWorker(day, all); // a failed start throws: nothing is marked seen, a re-run tries again
  run.worker = w.id;
  for (const f of all) state.seen[f.fp] = { day, worker: w.id, at: now, summary: `${f.kind}: ${f.quotes[0]}`.slice(0, 160) };
  const cutoff = now - SEEN_DAYS * 86400000;
  for (const [k, v] of Object.entries(state.seen)) if (v.at < cutoff) delete state.seen[k];
  state.last_day = day; state.runs = [...state.runs, run].slice(-60);
  state.pending = { worker: w.id, day, count: all.length };
  await saveState(state);
  return { day, findings: all.length, worker: w.id, cost: run.cost, personas: reviewed };
}

// The review worker reported (workers.report → onDone). Returns true: handled here.
async function finish(w) {
  const body = require('./fixVerify').keepSection(String(w.result || '').trim(), 3200);
  const head = `🔎 Nightly review — ${String(w.title).replace(/^Nightly review:\s*/, '')} (job #${w.id})`;
  const link = w.issueUrl ? `\n\nFull report: ${w.issueUrl}` : '';
  let text;
  if (w.status !== 'done') text = `${head}\n\n${require('./unfinished').notReady(w) || `⚠️ I didn't finish (${w.status}). Nothing was changed.`}${link}`;
  else if (!/pushed/.test(w.pushed || '')) text = `${head}\n\n${body}\n\nNo code change, so there's nothing to ship.${link}`;
  else text = `${head}\n\n${body}${link}\n\nNothing is live. Say "push" to ship #${w.id}.`;
  try { const s = await readState(); if (s.pending && s.pending.worker === w.id) { delete s.pending; await saveState(s); } } catch { /* the report still goes */ }
  await d().send(text);
  return true;
}

module.exports = { tick, finish, parseFindings, fingerprint, taskText, transcript, transcriptRange, reviewRange, saveState, nameOf, enabled, KEY, KINDS, SYSTEM, readState, _set: (x) => { deps = x; } };
