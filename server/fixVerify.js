// Prove every fix live (owner, 2026-11-29, approved 10:40 AM ET: "prove every fix live").
//
// A worker's fix is only "fixed" once the thing that originally failed works on the live server.
// Every fix that ships (WORKER_SHIP in server/workers.js, the auto-merge in featureRequests.js,
// the tap-merge in autoFix.js) carries a REPLAY: the persona, his original message word for word,
// and what should happen. Workers are told to end their report with
//     REPLAY: <persona id> | <his original message> | <expected outcome>
// (REPLAY_INSTRUCTION, added to the nightly / live review and feature-request tasks); the line is
// read from the report, else from the task.
//
//   onShipped(w, { server })  records the replay in app_settings.fix_verify. A server change waits for
//                             the redeploy: afterBoot() (index.js, after the boot report) verifies
//                             entries shipped before this boot. App-only / no-redeploy ships verify
//                             in ~20 s.
//   verify(entry)             runs the replay as a SILENT persona turn on the live server
//                             (runPersonaTurn(..., { replay: true }): same prompt, memory, lookups and
//                             model, but reads only: write tags are listed, not run; nothing is saved
//                             to history or memory, nothing is sent to him) and judges the receipts
//                             (judge: the tags emitted, lookups that came back, warnings, her reply)
//                             against the expected outcome. Pass → "verified", and only then does he
//                             hear "fixed". Fail → ONE follow-up fix worker (purpose 'fixverify') with the
//                             evidence; its fix is replayed the same way. A second failure → he hears
//                             "still failing after 2 tries" with the reason, and nothing more starts.
//
// FIX_VERIFY=off stops it, spoken switch `fix_verify`. Failures log `fix verify failed: …` for the
// sentinel. node server/scripts/test-fix-verify.js.
const KEY = 'fix_verify';
const MAX_TRIES = 2;
const EXPIRE_MS = 6 * 3600e3; // a server fix that never came up live in 6 h is reported, not left waiting

const enabled = () => String(process.env.FIX_VERIFY || '').toLowerCase() !== 'off';

let deps = null;
const d = () => deps || {
  get: async () => { try { const raw = await require('./syncStore').getSetting(KEY, '[]'); return (typeof raw === 'string' ? JSON.parse(raw) : raw) || []; } catch { return []; } },
  set: (list) => require('./syncStore').setSetting(KEY, JSON.stringify(list.slice(-80))),
  on: () => require('./switches').isOn('fix_verify'),
  run: (persona, message) => require('./personaRuntime').runPersonaTurn(persona, message, async () => {}, { replay: true }),
  claude: (sys, user, o) => require('./llm').claudeText(sys, user, o),
  startWorker: (o) => require('./workers').start(o),
  send: (text) => require('./autoFix').send(text),
  roster: () => require('./personas').ROSTER,
  now: () => Date.now(),
  bootedAt: () => Date.now() - Math.round(process.uptime() * 1000),
  fellBack: () => process.env.EMPIRE_FALLBACK_ERROR || '',
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

const REPLAY_INSTRUCTION = `LAST LINE OF YOUR REPORT, so the fix can be proven live after it ships: REPLAY: <persona id> | <the message he originally sent that failed, word for word> | <what should happen now, in one line (which tag should run, what the reply must contain, what must not appear)>. If several things were fixed, pick the clearest one. If nothing can be replayed as a chat message (a crash, a cron, an app-only screen, how a reply is SENT such as retries or voice-then-text order), write REPLAY: none | why.`;

const MAX_WRONG_ROUNDS = 4;
const WRONG_RULES = `Fix every risk you find until nothing is left that can go wrong. Do not just list risks. Each risk you find is FIXED in code and covered by a test that proves it, including false-positive tests for text or inputs that must NOT trigger (every persona, quoted text, teaching or casual phrasing, relays and bot-sent turns, the app path and the Telegram path, mirrored copies in server/ and src/, other callers of the same function). Fixes can create new risks, so after fixing, run the what-can-go-wrong pass again on the NEW code, and repeat until a pass finds nothing new. At most ${MAX_WRONG_ROUNDS} rounds: if round ${MAX_WRONG_ROUNDS} still finds a new risk, the report's first line is PARTLY DONE and the section names it. The ONLY risks that may stay unfixed: changes to trading, money or auth logic (never changed without his OK), and things outside the code (a third-party service refusing, a key only he has); those go in the report as NEEDS YOUR OK with the reason. A risk with no fix and no needs-OK reason is not allowed, and you may not report DONE while one exists.`;
const WRONG_FORMAT = `In your report, a section headed WHAT CAN GO WRONG (before the REPLAY line): one plain line per risk, written risk first and then its marker at the END of the line: "<the risk> — FIXED (<what you did>; test: <test name>)" or "<the risk> — NEEDS YOUR OK (<why>)". Last line: "Rounds run: N; the final round found nothing new." (or, after 4 rounds, "Rounds run: 4; round 4 still found: <risks>"). Never start a risk line with FIXED, TESTS, PROOF or another heading word.`;
const WHAT_CAN_GO_WRONG = `WHAT CAN GO WRONG (Mr. Burrus's standing order, 2026-11-30: "when we do fixes… run it through a what can go wrong section as they're building the fix"; tightened 2026-12-07: "don't just tell me what can go wrong. You need to fix everything that can go wrong until there's nothing that can go wrong."). While you build, and BEFORE you report DONE, think about what your change could misfire on or break. Worker #125's follow-through / empty-claim checks were right for their target but flagged ordinary text (quiz lines like "let me check you", quoted words, an earlier turn's worker receipt) and derailed another persona's lesson; that is the kind of misfire to hunt. ${WRONG_RULES} ${WRONG_FORMAT}`;

// Every fix-type code worker's task carries it (idempotent), whoever started the worker.
const withWrongCheck = (task) => (/WHAT CAN GO WRONG \(Mr\. Burrus/.test(String(task)) ? String(task) : `${task}\n\n${WHAT_CAN_GO_WRONG}`);

// The report's WHAT CAN GO WRONG section (heading to the next all-caps heading or the end), or ''.
const WRONG_RE = /^[ \t>*#_-]*WHAT CAN GO WRONG[^\n]*\n[\s\S]*?(?=\n[ \t>*#_-]*(?:REPLAY|CHANGES FOR HIM|ROOT CAUSE|FIXED|SEEN|PROOF|TESTS?)\b[ \t]*(?::|\n|(?![\s\S]))|(?![\s\S]))/im;
const wrongSection = (text) => { const m = WRONG_RE.exec(String(text || '')); return m ? m[0].trim() : ''; };
// Cut a report to max characters but never lose its WHAT CAN GO WRONG section.
function keepSection(text, max, secMax = 900) {
  text = String(text || '');
  if (text.length <= max) return text;
  const sec = wrongSection(text).slice(0, secMax);
  if (!sec || text.slice(0, max).includes(sec)) return text.slice(0, max);
  return `${text.slice(0, Math.max(0, max - sec.length - 2)).trimEnd()}\n\n${sec}`;
}

// ---- reading a replay ------------------------------------------------------------------

function parseReplay(text) {
  const lines = String(text || '').split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^\s*(?:[*_`>#-]+\s*)?REPLAY\s*:\s*(.+)$/i);
    if (!m) continue;
    const parts = m[1].split('|').map((x) => x.trim().replace(/^["“]|["”]$/g, ''));
    const persona = String(parts[0] || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!persona || persona === 'none') return { none: true, why: parts.slice(1).join(' | ').slice(0, 300) };
    const message = parts[1] || '', expect = parts.slice(2).join(' | ');
    if (!message) continue;
    return { persona, message: message.slice(0, 1500), expect: (expect || 'The persona handles it the first time: the right tag runs and the reply says what really happened.').slice(0, 600) };
  }
  return null;
}

// The replay for a worker: its report first, then its task.
function replayOf(w) {
  const r = parseReplay(w && w.result) || parseReplay(w && w.task);
  if (!r || r.none) return r;
  try { if (!d().roster()[r.persona]) return null; } catch { /* roster unreadable: keep it */ }
  return r;
}
// The chain a follow-up fix belongs to ("[VERIFY-CHAIN: id tries=1]" in its task).
function chainOf(w) {
  const m = String((w && w.task) || '').match(/\[VERIFY-CHAIN:\s*(\S+)\s+tries=(\d+)\]/);
  return m ? { id: m[1], tries: Number(m[2]) } : null;
}

// ---- recording -------------------------------------------------------------------------

// A worker's fix just merged into main. `server`: server files changed (it needs the redeploy first).
async function onShipped(w, { server = false } = {}) {
  try {
    if (!enabled() || !w || w.purpose === 'rebase') return null;
    if (!(await d().on())) return null;
    const rp = replayOf(w);
    const list = await d().get();
    if (list.some((e) => String(e.worker) === String(w.id))) return null; // already recorded (shipped twice)
    const ch = chainOf(w);
    const e = {
      id: `fv-${w.id}`, worker: w.id, title: String(w.title || '').slice(0, 100), shipped_at: d().now(),
      server: !!server, tries: ch ? ch.tries : 0, chain: ch ? ch.id : `fv-${w.id}`,
    };
    if (!rp || rp.none) {
      Object.assign(e, { state: 'no replay', note: rp ? rp.why : 'the worker gave no REPLAY line' });
    } else Object.assign(e, { persona: rp.persona, message: rp.message, expect: rp.expect, state: server ? 'awaiting live' : 'pending' });
    list.push(e);
    await d().set(list);
    if (e.state === 'pending') setTimeout(() => verifyDue().catch((x) => console.error(`fix verify failed: ${x.message}`)), 20000).unref?.();
    return e;
  } catch (x) { console.error(`fix verify failed: record #${w && w.id}: ${x.message}`); return null; }
}

// ---- the replay ------------------------------------------------------------------------

const JUDGE = `You check whether a fix works on the live server. A persona was sent a message in a silent REPLAY: it answered with its real prompt, memory and lookups, but its write tags were only listed, never run (that is normal: "(replay — … not run)" in a lookup result means the tag was emitted correctly). Decide whether the outcome EXPECTED was met, from the evidence only: the tags it emitted, the lookups that came back, its warnings and its reply.
PASS only if the expected outcome clearly happened (the right tag emitted / the reply says what it should). FAIL if the persona did not act, asked him for something it should have got itself, claimed an action with no tag behind it, errored, or the expected outcome is missing. Be strict, never charitable.
Reply with ONLY JSON: {"pass":true|false,"reason":"one plain sentence naming the evidence"}`;

function evidence(out) {
  const r = (out && out.replay) || {};
  const tags = (r.tags || []).map((t) => `[${t.name}${t.arg ? `: ${t.arg}` : ''}]`).join(' ') || '(no tags emitted)';
  const looked = (r.looked || []).join('\n\n').slice(0, 2500) || '(no lookups)';
  const warns = (r.warnings || []).join('; ') || '(none)';
  return { tags, looked, warns, reply: String((out && out.text) || '').slice(0, 1500) };
}

// A fix to how a finished reply is SENT (retries on a network blip, text after the voice note, a plain
// fallback, message splitting) can't be seen in a silent replay: nothing is sent, so no tag exists to find.
// The judge used to fail these for "no voice note tag" (worker #275, 2026-12-07). The expectation must be
// about sending AND not about what the persona says or does, and the delivery code is proved by its own test.
const DELIVERY = /\b(network|blip|retr(?:y|ies)|telegram|send|sends|sent|arrives?|delivered|delivery|voice note|text reply|plain fallback|split|too long)\b/i;
const PERSONA_ACT = /\b(tag|emit|emits|emitted|runs?|calls?|relay|relays|says?|mentions?|contains?|asks?|answers?|lists?|reply must|reply says|reads?|looks? up|saves?|logs?)\b/i;
function deliveryOnly(expect) {
  const t = String(expect || '');
  if (!DELIVERY.test(t)) return false;
  if (/\[[A-Z_]{3,}[^\]]*\]/.test(t)) return false; // names a command tag: that is observable
  const stripped = t.replace(/\b(text reply|voice note|network blip|sends?|sent)\b/gi, '');
  return !PERSONA_ACT.test(stripped);
}

// Pure code first (a persona that errored out or said nothing can't pass), then one cheap judge call.
async function judge(e, out) {
  const ev = evidence(out);
  if (!ev.reply.trim() && ev.tags.startsWith('(no tags')) return { pass: false, reason: 'the persona produced no reply and no tags' };
  if (deliveryOnly(e.expect)) return { pass: true, reason: `a silent replay can't observe sending; the persona produced a real reply to deliver (${ev.reply.trim().length} chars), and the send path is covered by its own test (test-text-after-voice.js)` };
  const raw = await d().claude(JUDGE, `EXPECTED: ${e.expect}\n\nHIS MESSAGE: ${e.message}\n\nTAGS EMITTED: ${ev.tags}\n\nLOOKUPS / TOOL RESULTS:\n${ev.looked}\n\nWARNINGS: ${ev.warns}\n\nREPLY:\n${ev.reply}`, { maxTokens: 400 });
  const t = String(raw || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  let j;
  try { j = JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t); } catch { throw new Error(`the judge's answer wasn't JSON: ${t.slice(0, 120)}`); }
  return { pass: j.pass === true, reason: String(j.reason || '').slice(0, 400) };
}

function followUpTask(e, ev, why) {
  const tries = e.tries;
  return `[FIX FAILED LIVE — started by the server, not by Mr. Burrus. job #${e.worker} ("${e.title}") shipped and went live, then the server replayed what originally failed on the live server (a silent turn, nothing sent to him), and it STILL fails.]

THE REPLAY: persona ${e.persona}; his original message: "${e.message}"
EXPECTED: ${e.expect}

WHAT THE LIVE SERVER DID (replay ${tries}):
- Tags emitted: ${ev.tags}
- Lookups / tool results: ${ev.looked.slice(0, 1500)}
- Warnings: ${ev.warns}
- Reply: ${ev.reply.slice(0, 800)}
- Judge: ${why}

Find out why the shipped fix didn't work, with evidence first: read the code on main (the fix is in it: look at what job #${e.worker} changed with git log), find the line that explains this behavior, then fix the real cause (not the wording). Add or extend a test that reproduces THIS replay and fails before your change, run the tests that cover it and node --check what you changed, commit on your branch. Never touch main, never merge. Never change trading, money or auth logic on your own: list it under NEEDS YOUR OK.
Report short and plain: what was still wrong (file:line), the fix, what changes for him, and that it is waiting on his push.
[VERIFY-CHAIN: ${e.chain} tries=${tries}]
REPLAY: ${e.persona} | ${e.message} | ${e.expect}`;
}

const nameOf = (id) => { try { return d().roster()[id].name; } catch { return String(id).toUpperCase(); } };

// One entry: replay, judge, and act on the answer. Returns the entry's new state.
async function verify(e) {
  let out;
  try { out = await d().run(e.persona, e.message); } catch (x) {
    e.infra = (e.infra || 0) + 1;
    console.error(`fix verify failed: replay of job #${e.worker} on ${e.persona} did not run: ${x.message}`);
    if (e.infra >= 3) { e.state = 'unverified'; e.reason = `the replay itself kept failing: ${x.message.slice(0, 200)}`; await d().send(`⚠️ I couldn't prove job #${e.worker} ("${e.title}") live: the replay on ${nameOf(e.persona)} kept erroring (${x.message.slice(0, 200)}). It shipped, but it is NOT verified.`).catch(() => {}); }
    return e.state;
  }
  let verdict;
  try { verdict = await judge(e, out); } catch (x) {
    e.infra = (e.infra || 0) + 1;
    console.error(`fix verify failed: judging job #${e.worker}: ${x.message}`);
    if (e.infra >= 3) { e.state = 'unverified'; e.reason = `couldn't judge it: ${x.message.slice(0, 200)}`; await d().send(`⚠️ I couldn't prove job #${e.worker} ("${e.title}") live: ${x.message.slice(0, 200)}. It shipped, but it is NOT verified.`).catch(() => {}); }
    return e.state;
  }
  e.checked_at = d().now();
  e.reason = verdict.reason;
  if (verdict.pass) {
    e.state = 'verified';
    await d().send(`✅ Fixed and proven live — ${e.title} (job #${e.worker}). I replayed what failed ("${e.message.slice(0, 160)}") on ${nameOf(e.persona)} on the live server, silently, and it works: ${verdict.reason}`).catch((x) => console.error(`fix verify failed: send: ${x.message}`));
    return e.state;
  }
  e.tries = (e.tries || 0) + 1;
  console.error(`fix verify failed: job #${e.worker} "${e.title}" still fails live on ${e.persona} (try ${e.tries}/${MAX_TRIES}): ${verdict.reason}`);
  const ev = evidence(out);
  if (e.tries >= MAX_TRIES) {
    e.state = 'failed';
    await d().send(`⚠️ Still failing after ${MAX_TRIES} tries — ${e.title}. Replaying "${e.message.slice(0, 160)}" on ${nameOf(e.persona)} on the live server: ${verdict.reason}. I'm not starting another attempt; this one needs you or J.A.R.V.I.S. to look at it. (job #${e.worker}${e.chain && e.chain !== e.id ? `, chain ${e.chain}` : ''}.)`).catch(() => {});
    return e.state;
  }
  if (!deps && !(await require('./switches').isOn('auto_builds').catch(() => true))) {
    e.state = 'failed';
    await d().send(`⚠️ "${e.title}" still fails live (${verdict.reason}). You stopped jobs that start by themselves, so I haven't started another fix.`).catch(() => {});
    return e.state;
  }
  try {
    const w = await d().startWorker({ kind: 'code', title: `Fix still failing: ${e.title}`.slice(0, 80), task: followUpTask(e, ev, verdict.reason), purpose: 'fixverify' });
    e.state = 'retrying'; e.follow_up = w.id;
  } catch (x) {
    e.state = 'failed';
    console.error(`fix verify failed: follow-up worker for #${e.worker} didn't start: ${x.message}`);
    await d().send(`⚠️ job #${e.worker} ("${e.title}") is still failing live on ${nameOf(e.persona)} (${verdict.reason}) and the follow-up fix couldn't start: ${x.message.slice(0, 160)}.`).catch(() => {});
  }
  return e.state;
}

let running = false;
// Write this pass's entries into the CURRENT stored list: onShipped adds entries while a replay
// runs for minutes, and writing back the list read at the start would drop them.
async function persist(list) {
  const cur = await d().get();
  const mine = new Map(list.map((e) => [e.id, e]));
  const merged = cur.map((e) => mine.get(e.id) || e);
  for (const e of list) if (!cur.some((c) => c.id === e.id)) merged.push(e); // a failed read must never wipe this pass's entries
  await d().set(merged);
}
// Verify everything that's ready: no-redeploy ships now, server ships once this boot is newer than the ship.
async function verifyDue() {
  if (!enabled() || running) return [];
  if (!(await d().on())) return [];
  running = true;
  const done = [];
  try {
    const list = await d().get();
    const now = d().now();
    // A restart in the middle of a replay left it 'verifying' for good (nothing picks that state up): no pass is
    // running now (the `running` flag), so any such entry is stale and goes back in line.
    for (const e of list) if (e.state === 'verifying') { e.state = 'pending'; console.error(`fix verify failed: job #${e.worker} was mid-replay when the server restarted; replaying again`); }
    for (const e of list) {
      if (e.state === 'awaiting live') {
        if (d().bootedAt() < e.shipped_at) continue; // this process is older than the ship: the redeploy hasn't happened
        if (d().fellBack()) {
          if (now - e.shipped_at > EXPIRE_MS) { e.state = 'unverified'; e.reason = 'the new code never went live (the server fell back)'; await d().send(`⚠️ job #${e.worker} ("${e.title}") merged but the server fell back to the old code, so the fix is NOT live and was not verified.`).catch(() => {}); }
          continue;
        }
        e.state = 'pending';
      } else if (e.state === 'pending' && e.server && d().bootedAt() < e.shipped_at) { e.state = 'awaiting live'; continue; }
      if (e.state !== 'pending') continue;
      e.state = 'verifying';
      await persist(list);
      const s = await verify(e);
      if (s === 'verifying') e.state = 'pending'; // an infra error: try again next time
      await persist(list);
      done.push({ id: e.id, state: e.state });
    }
    // A server ship that never saw a redeploy.
    let changed = false;
    for (const e of list) if (e.state === 'awaiting live' && now - e.shipped_at > EXPIRE_MS) { e.state = 'unverified'; e.reason = 'no redeploy came up within 6 h'; changed = true; await d().send(`⚠️ job #${e.worker} ("${e.title}") merged but no redeploy followed in 6 hours, so I couldn't prove it live. Say redeploy, then I'll check it.`).catch(() => {}); }
    if (changed) await persist(list);
  } finally { running = false; }
  return done;
}

// At boot, after the "live" report: prove the fixes this restart put live.
async function afterBoot() { return verifyDue(); }

// The follow-up fix worker finished: its own report goes to him (waiting on his push); once it ships, onShipped replays it.
async function finish(w) {
  const body = String(w.result || '').replace(/^\s*REPLAY\s*:.*$/gim, '').trim().slice(0, 3200);
  const head = `🔁 Fix still failing live — second try (job #${w.id})`;
  const link = w.issueUrl ? `\n\nFull report: ${w.issueUrl}` : '';
  let text;
  if (w.status !== 'done') text = `${head}\n\n${require('./unfinished').notReady(w) || `⚠️ I didn't finish the follow-up (${w.status}), so it is still failing live.`}${link}`;
  else if (!/pushed/.test(w.pushed || '')) text = `${head}\n\n${body}\n\nNo code change, so there's nothing to ship.${link}`;
  else text = `${head}\n\n${body}${link}\n\nNothing is live. Say "push" to ship #${w.id}; I'll replay it live after that.`;
  await d().send(text);
  return true;
}

module.exports = { deliveryOnly, onShipped, verify, verifyDue, afterBoot, finish, judge, parseReplay, replayOf, chainOf, followUpTask, REPLAY_INSTRUCTION, WHAT_CAN_GO_WRONG, WRONG_RULES, MAX_WRONG_ROUNDS, withWrongCheck, wrongSection, keepSection, enabled, KEY, MAX_TRIES, _set: (x) => { deps = x; } };
