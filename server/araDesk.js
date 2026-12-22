// A.R.A. is always free to talk (owner, 2026-12-07 7:55 PM ET: "I can't wait for her to do something. I need her
// here at all times"). The same three things J.A.R.V.I.S. has, adapted to her:
//   1. FRONT DESK: while one of her Telegram turns is running (relays, research, browsing, venture steps),
//      a new message from him is NOT queued behind it (turnQueue exempts her) and NOT cancelling it: it is answered
//      at once, a short reply that knows what she is already working on. begin / end / current track the running turn.
//   2. BACKGROUND JOBS: [ARA_JOB_START / STATUS / STOP / MESSAGE / SHIP] (server/workers.js owner 'ara'): the same
//      machinery, the same 5-slot hard cap and queue as J.A.R.V.I.S., reports from HER bot, shown on her own
//      persona board and GET /jobs. Same agree-first gate as his (workers.startGate): a clear order starts it, a
//      question or a problem report does not; she has no Confirm cards (araConfirm.js), so there is no Start card.
//   3. THE DOING GOES TO HER BACKGROUND SELF AT ONCE, no time limit (owner, 2026-12-19: "take off the time limit, then she passes
//      it to her worker… the main ara is for talking, her workers are for doing. main ara is always free. but to her and everyone
//      else she's one person doing it"). `converse` runs her turn; the moment it needs real work (`needsDoing`: a hand-off, the
//      browser, research, several searches, a second round of lookups) he gets "I'm on it" and THAT SAME turn carries on in the
//      background with everything it already knows, on her board with a Stop button, as many side by side as he gives her. Its
//      answer goes to him when it's ready. Never a second copy of the work. What he adds meanwhile reaches it ([ARA_TASK_NOTE]);
//      a restart picks it back up once (`recover`). Telegram, the game, its calls and the app all come through here.
//   4. BUILDS ARE J.A.R.V.I.S.'S (sheBuilds): a code job of hers starts as his unless he told HER to build it.
// Everything he reads or hears is first person ("I'm on it"), never "worker" (workers.FIRST_PERSON).
// ARA_FRONT_DESK=off puts her back in the one-at-a-time queue. node server/scripts/test-ara-desk.js
const enabled = () => process.env.ARA_FRONT_DESK !== 'off';
let deps = null;

const turns = new Map(); // id -> { what, startedAt }
let seq = 0;
function begin(text, now = Date.now()) {
  const id = ++seq;
  turns.set(id, { id, what: short(text), startedAt: now, doing: false, notes: [], did: [], said: [] });
  return id;
}
const recent = []; // what finished in the last 20 minutes, with what it did
const end = (id) => { const t = turns.get(id); turns.delete(id); if (t && t.did.length) { recent.push({ ...t, endedAt: Date.now() }); if (recent.length > 6) recent.shift(); } };
// What the turn carrying on in the background has really sent, run and found so far. The one talking to him never saw it (owner,
// 2026-12-22: she had sent him the GoDaddy sign-in link from the background, and told him from the front it was "a mistake").
function did(id, out) {
  const t = turns.get(id); if (!t) return;
  for (const x of String(out || '').split(/\n\n+/)) { const s = x.replace(/\s+/g, ' ').trim(); if (s && !/^\[/.test(s)) t.did.push(s.length > 420 ? `${s.slice(0, 419)}…` : s); }
  t.did = t.did.slice(-12);
}
// He kept talking while it worked. Before it acts: does anything he said since change it? One Haiku call, only when he did say
// something; no answer = treated as a change, which costs one more round and never a wrong order. '' = carry on.
const CHANGE_SYSTEM = `An assistant is part way through something Mr. Burrus asked for, and he has said more since. Judge by meaning. CHANGES: something he said since takes back, corrects, narrows, adds to, pauses or stops what he asked for or what the assistant is about to do, or makes part of it wrong. SAME: what he said since is about something else, or only a comment, thanks or a question that changes nothing. Answer with one word: CHANGES or SAME.`;
async function changed(id, asked, about) {
  const t = turns.get(id); if (!t || !t.said.length) return '';
  const said = t.said.splice(0), l = said.map((x) => `"${short(x, 600)}"`).join('\n');
  const v = await ((deps && deps.choose) || require('./intentJudge').choose)('he changed it', CHANGE_SYSTEM, `HE ASKED: "${short(asked || t.what, 1500)}"\nHE SAID SINCE:\n${l}\nABOUT TO RUN:\n${String(about).slice(0, 3000)}`, ['CHANGES', 'SAME'], { fallback: 'CHANGES' });
  if (v === 'SAME') return '';
  return `[HOLD: NOTHING IN THAT REPLY RAN. Mr. Burrus said this after he asked, and his newest word wins:\n${l}\nDecide again with it. Still right = send the same tags again now. Changed = send what fits what he says now. Taken back = send nothing for that part and tell him so in a few words. If an older version was already passed on or started, send the correction.]`;
}
const trail = (t) => (t.did.length ? `\n"${t.what}", so far:\n${t.did.map((x) => `- ${x}`).join('\n')}` : '');
// '' when nothing of hers is running or just ran
function knows(skip = 0, now = Date.now()) {
  const l = [...others(skip), ...recent.filter((t) => now - t.endedAt < 20 * 60e3)].map(trail).filter(Boolean).join('\n').slice(0, 5000);
  return l ? `[WHAT YOU YOURSELF DID IN THE BACKGROUND JUST NOW: you did this, on purpose, for what he asked. If he asks what something is or why you sent it, the reason is here: tell him what it's for. Never call it a mistake, and never say something isn't confirmed or ask him for it when it is here.${l}]` : '';
}
// The oldest running full turn, or null.
// A turn that has been "running" for over STALE_MS is a hung one: it no longer makes every later message a front-desk reply.
const STALE_MS = 30 * 60e3;
function current(now = Date.now()) {
  let best = null;
  for (const [id, t] of turns) {
    if (now - t.startedAt > STALE_MS) { turns.delete(id); continue; }
    if (!best || t.startedAt < best.startedAt) best = t;
  }
  return best;
}
function short(t, n = 90) {
  const w = String(t || '').replace(/^\[[^\]]{0,60}\]\s*/, '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  return w.length > n ? `${w.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : w;
}

const others = (not) => [...turns.values()].filter((t) => t.id !== not && Date.now() - t.startedAt <= STALE_MS);

// The block a turn carries while other things of hers are running.
function frontDeskBlock(onJob, now = Date.now()) {
  const all = (onJob.all && onJob.all.length ? onJob.all : [onJob]).map((t) => `${t.doing ? `#${t.id} ` : ''}"${t.what}" (${Math.max(1, Math.round((now - t.startedAt) / 60000))} min in)`);
  return `[FRONT DESK — you are already doing this for him in the background: ${all.join('; ')}. It keeps going by itself and its answer goes to him when it's ready: you do NOT stop it, redo it, or answer it now. This new message is the one you answer, right now. Something new he wants done → do it as you always would, with its real tag: it runs alongside and you stay free. He adds to or changes something you're already doing → [ARA_TASK_NOTE: number | what he said], and say it's in. He wants it stopped → [STOP_JOBS: his words]. You are one person doing several things at once: never say you're unavailable, stuck behind anything, or that someone else is doing it.]`;
}

// What counts as doing, not talking.
const DOING = new Set(['RELAY_TO', 'BROWSE', 'DEEP_RESEARCH', 'TRANSCRIBE', 'CLIP_SCAN', 'RAW_EDIT', 'STYLE_LEARN', 'NEWS_NOW', 'BREAKING_NOW', 'WOKE_READ', 'THEORY_NOW', 'TALON_RUN', 'TALON_UPDATE', 'STOCK_DESK', 'MORNING_BRIEF', 'MONDAY_SCRIPTS', 'DELEGATE', 'PROJECT_START', 'SITE_LOGIN', 'ARTWORK', 'DESIGN', 'PRINTIFY_PRODUCT', 'PRINTIFY_SAMPLES', 'PRINTIFY_MOCKUPS']);
const FREE = new Set(['TOOLS', 'ARA_TASK_NOTE', 'STOP_JOBS', 'JOBS']); // opening a tool list or steering work isn't a round of work
// names: the tags of this round; round: how many rounds of lookups this turn has had, this one included.
function needsDoing(names, round = 1) {
  const real = names.filter((n) => !FREE.has(n));
  if (!real.length) return false;
  return real.some((n) => DOING.has(n)) || real.filter((n) => n === 'SEARCH_WEB').length > 1 || real.length > 3 || round > 1;
}

// Only what is true at that second: it has started and the answer will come.
// Short, and she says it out loud (owner, 2026-12-22: "ara doesn't speak on her message where I delegate something anymore").
const ON_IT = ["I'm on it.", 'On it now.', 'Working on it.', "I'm on it, one sec.", 'Doing it now.'];
let lastLine = -1;
function onIt() { let i; do i = Math.floor(Math.random() * ON_IT.length); while (i === lastLine); lastLine = i; return ON_IT[i]; }

// ── what is being done, saved so a restart can't lose it ──────────────────
const KEY = 'ara_doing';
const store = () => (deps && deps.store) || { get: () => require('./syncStore').getSetting(KEY, '[]'), set: (v) => require('./syncStore').setSetting(KEY, v) };
let chain = Promise.resolve();
function saved(fn) { // one write at a time
  chain = chain.then(async () => { const l = JSON.parse((await store().get()) || '[]') || []; await store().set(JSON.stringify(fn(l).slice(-30))); }).catch((e) => console.error(`ara desk failed: saving what she's on: ${e.message}`));
  return chain;
}
const BOOT = `${Date.now()}`;

// Her turn, for every place he talks to her.
//   turn(opts)  runs it: opts = { frontDesk, onDoing, savedAsk, doingNow }
//   late(result) sends the answer of work that went to the background
// Returns the turn's own result, or { text: "I'm on it…", passed: id } the moment it became work.
async function converse({ text, turn, late, doingNow = false, savedAsk = false }) {
  const busy = others(0);
  if (!savedAsk && !doingNow) for (const t of busy) t.said.push(String(text)); // what is already running hears it before it acts
  const id = begin(text), me = turns.get(id);
  let pass; const passed = new Promise((r) => { pass = r; });
  const onDoing = () => {
    if (me.doing) return null;
    me.doing = true;
    const said = onIt();
    saved((l) => [...l, { id, boot: BOOT, text: String(text), at: me.startedAt }]);
    pass(said);
    return { said, id };
  };
  const p = Promise.resolve().then(() => turn({ frontDesk: busy.length ? { ...busy[0], all: busy } : null, onDoing, savedAsk, doingNow }));
  const first = await Promise.race([p.then((r) => ({ r })), passed.then((said) => ({ said }))]).catch((e) => { end(id); throw e; });
  if (first.r && !me.doing) { end(id); return first.r; }
  (async () => {
    let r;
    try { r = await p; } catch (e) { console.error(`ara turn failed: in the background: ${e.message}`); r = { text: `I couldn't finish "${me.what}", Mr. Burrus. What stopped it: ${e.message}`, spoken: '', footer: '', confirms: [], media: [] }; }
    const notes = me.notes.splice(0);
    end(id);
    // He stopped it: he was already told so, nothing else goes out.
    if (!r.stopped) {
      try { await late(r); }
      catch (e) { console.error(`ara desk failed: sending the answer: ${e.message}`); await require('./loud').tellAra(`ara-late-${id}`, `I finished "${me.what}" but couldn't send you the answer: ${e.message}`).catch(() => {}); }
    }
    await saved((l) => l.filter((x) => !(x.id === id && x.boot === BOOT)));
    // Something he added after its last step: done now, on his own words.
    if (notes.length && !r.stopped) await converse({ text: notes.join('\n'), turn, late, savedAsk: true, doingNow: true }).catch((e) => console.error(`ara desk failed: what he added: ${e.message}`));
  })().catch((e) => console.error(`ara desk failed: ${e.message}`));
  const said = first.said || onIt();
  return { text: said, spoken: said, footer: '', confirms: [], media: [], passed: id };
}

// [ARA_TASK_NOTE: number | what he said]: his own words go to the work that is running.
function note(arg, asked) {
  const t = /^\s*#?(\d+)?\s*\|?\s*([\s\S]*)$/.exec(String(arg || '')) || [];
  const doing = [...turns.values()].filter((x) => x.doing);
  const it = t[1] ? doing.find((x) => x.id === Number(t[1])) : doing.length === 1 ? doing[0] : null;
  if (!it) return `ARA_TASK_NOTE: NOT passed on. ${doing.length ? `Which one? Running: ${doing.map((x) => `#${x.id} "${x.what}"`).join('; ')}` : 'Nothing of yours is running, so it already finished: do what he wants now, yourself, with the tag that does it'}.`;
  it.notes.push(String(asked || t[2] || '').trim());
  return `ARA_TASK_NOTE: ✓ it's in: "${it.what}" picks it up at its next step.`;
}
const takeNotes = (id) => { const t = turns.get(id); return t ? t.notes.splice(0) : []; };

// After a restart: what was cut off is picked back up once, told to check first what already went through.
async function recover({ run = (text) => require('./routes/telegram').personaOutOfBand('ara', text), now = Date.now() } = {}) {
  let list = [];
  try { list = JSON.parse((await store().get()) || '[]') || []; } catch (e) { console.error(`ara desk failed: reading what she was on: ${e.message}`); return 0; }
  const cut = list.filter((x) => x && x.text && x.boot !== BOOT);
  if (!cut.length) return 0;
  await saved((l) => l.filter((x) => x.boot === BOOT)); // taken before it runs: never twice
  let n = 0;
  for (const x of cut) {
    const what = short(x.text);
    try {
      if (now - x.at > 6 * 3600e3) throw new Error('it was cut off more than 6 hours ago');
      const ok = await run(`[The server restarted while you were in the middle of this for him, and you told him you were on it. First check what already went through (the job record, your sent mail, the note or calendar itself) and do only what is left; then give him the answer, opening with what it's about. His message was:]\n${x.text}`);
      if (ok === false) throw new Error('her Telegram bot isn\'t set up');
      n++;
    } catch (e) { console.error(`ara desk failed: picking up "${what}": ${e.message}`); await ((deps && deps.tell) || require('./loud').tellAra)(`ara-cut-${x.id}-${x.boot}`, `The server restarted while I was on "${what}" and I couldn't pick it back up: ${e.message}. Tell me again and I'll do it.`).catch(() => {}); }
  }
  return n;
}

// She delegates, J.A.R.V.I.S. builds (owner, 2026-12-19: "I tell ara to build something she is to go to jarvis always unless i
// tell her i need her to build something"). True only when his own message tells HER to do the building herself.
const HER_SYSTEM = `Mr. Burrus is talking to A.R.A., his assistant and delegator. Building work (websites, code, app changes, fixes) goes to J.A.R.V.I.S. by default, even when he says it to her as "build me…" or "fix…". Decide whether in THIS message he clearly wants A.R.A. HERSELF to do the building, not J.A.R.V.I.S. or anyone else: "you build it", "A.R.A., I need YOU to build this", "do it yourself, don't give it to Jarvis". A plain order to build, or telling her to have someone else do it, is NOT that. Judge by meaning. Answer exactly one word: HER or JARVIS.`;
async function sheBuilds(asked) {
  const IJ = require('./intentJudge'), t = IJ.his(asked);
  if (!t) return false;
  return (await IJ.choose('who builds', HER_SYSTEM, `His message:\n"${t.slice(0, 1500)}"\n\nHER or JARVIS?`, ['HER', 'JARVIS'], { fallback: 'JARVIS' })) === 'HER';
}

// Her tag names → workers.tag with owner 'ara'.
const NAMES = new Set(['ARA_JOB_START', 'ARA_JOB_STATUS', 'ARA_JOB_STOP', 'ARA_JOB_MESSAGE', 'ARA_JOB_SHIP']);

module.exports = { changed, did, knows, STALE_MS, enabled, begin, end, current, frontDeskBlock, converse, needsDoing, DOING, onIt, note, takeNotes, recover, KEY, _saved: () => chain, sheBuilds, short, NAMES, _reset: () => { turns.clear(); recent.length = 0; }, _setDeps: (d) => { deps = d; } };
