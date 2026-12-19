// A live progress board in every persona's own Telegram chat (owner, 2026-11-29: "I need
// progress bars for all personas on Telegram… if something gets handed off, I need a progress
// bar in chat with the persona that got handed off with how far they are"). The same look and
// rules as the worker board in server/workers.js: ONE silent message per persona bot, in his
// private chat with it, pinned once, edited in place (at most every BOARD_GAP_MS per bot, the
// edits of a burst batched into one), unpinned with a last all-done edit when nothing it lists
// is still running, and replaced when he deletes it. Ids: app_settings.persona_tg_boards
// ({ <bot id>: { messageId, text, pinned } }), so a restart keeps editing the same message.
//
// What each board shows (jobs come from server/jobProgress.js, real percent, never a timer):
//   - the jobs that persona is DOING: hand-offs it received ("A.R.A. → <task>", tracked by
//     relayToPersona) and its own turns that run past TURN_AFTER_MS (20 s);
//   - for the persona that SENT a hand-off, a line "waiting on <persona>" with how far they are;
//   - a persona with no bot of its own shows on A.R.A.'s board with its name on the line.
// J.A.R.V.I.S.'s jobs stay on the worker board (server/workers.js), which keeps his workers.
// PERSONA_TG_BOARDS=off, or the spoken switch persona_boards, stops the boards (the jobs are
// still tracked and still show on the app's strip). Failures log "persona boards failed: …".
const { getSetting, setSetting } = require('./syncStore');

const KEY = 'persona_tg_boards';
const BOARD_GAP_MS = 10e3;
const BOARD_REFRESH_MS = 60e3;
const TURN_AFTER_MS = 20e3; // a persona's own turn is a job once it has run this long
const PIN_TRIES = 3;
const openAfterMs = () => (deps && deps.openAfterMs != null ? deps.openAfterMs : Number(process.env.PERSONA_BOARD_OPEN_S || 4) * 1000);

let deps = null; // tests: { send(bot, text), edit(bot, id, text), pin, unpin, log, ready(bot), gapMs, refreshMs, openAfterMs, switchOn }
const envOn = () => String(process.env.PERSONA_TG_BOARDS || '').toLowerCase() !== 'off';
let switchCache = true;
const enabled = () => envOn() && switchCache;
const pinEnabled = () => String(process.env.WORKER_TG_PIN || '').toLowerCase() !== 'off';
const J = () => require('./jobProgress');
const nameOf = (p) => J().personaName(p);

// ── which bot shows a persona ────────────────────────────────────────────────
const realReady = (bot) => { try { const b = require('./telegram').botFor(bot); return !!(b && b.isConfigured()); } catch { return false; } };
const ready = (bot) => (deps && deps.ready ? deps.ready(bot) : realReady(bot));
// The bot a persona's lines go on: its own, else A.R.A.'s, else none (no bot configured).
function boardBot(persona) {
  const p = String(persona || 'ara').toLowerCase();
  if (ready(p)) return p;
  return ready('ara') ? 'ara' : null;
}

// ── jobs for a board ─────────────────────────────────────────────────────────
// Lines for one bot: its persona's own jobs, the personas that ride on it (with names), and
// "waiting on" lines for hand-offs its persona sent. Jarvis is `forWorkers`: his board is the worker board.
function jobsFor(bot, now = Date.now()) {
  const all = J().shown(now);
  const mine = [], waiting = [];
  for (const j of all) {
    const on = boardBot(j.persona);
    const jarvisJob = j.persona === 'jarvis' || on === null;
    if (bot === 'jarvis' ? jarvisJob || on === 'jarvis' : on === bot && !jarvisJob && j.persona !== 'jarvis') mine.push(j);
    if (j.kind === 'handoff' && j.from && j.from !== j.persona) {
      const fromBot = boardBot(j.from);
      const fromJarvis = j.from === 'jarvis' || fromBot === null;
      if (bot === 'jarvis' ? fromJarvis : fromBot === bot && !fromJarvis) waiting.push(j);
    }
  }
  return { mine, waiting };
}
// For the worker board: jarvis's jobs, plus every job when no persona board can show it.
const forWorkers = (now = Date.now()) => { const { mine, waiting } = jobsFor('jarvis', now); return { mine, waiting }; };
// What the worker board lists from jobProgress: with persona boards on, only J.A.R.V.I.S.'s jobs
// (and the personas no bot can show); off, every persona's job as before.
function workerLines(now = Date.now()) {
  const J_ = J();
  if (!enabled()) return { entries: J_.shown(now).map((j) => [j.startedAt, J_.boardLine(j, now)]), live: J_.live().length };
  const { mine, waiting } = forWorkers(now);
  return {
    entries: [...mine.map((j) => [j.startedAt, J_.boardLine(j, now)]), ...waiting.map((j) => [j.startedAt, waitingLine(j, now)])],
    live: [...mine, ...waiting].filter(isActive).length,
  };
}
const isActive = (j) => j.status === 'running';

const mins = (j, now) => Math.max(0, Math.round(((j.endedAt || now) - j.startedAt) / 60000));
function waitingLine(j, now) {
  const who = nameOf(j.persona);
  const state = j.status === 'running' ? `${j.percent != null ? `${J().BAR(j.percent)} ${j.percent}%` : 'starting'}${j.current ? ` · ${j.current}` : ''}` : j.status === 'done' ? 'came back' : j.status === 'cancelled' ? 'cancelled' : `failed${j.percent != null ? ` at ${j.percent}%` : ''}`;
  return `${j.status === 'running' ? '⏳' : j.status === 'done' ? '↩️' : '❌'} Waiting on ${who} · ${String(j.title).slice(0, 50)} · ${mins(j, now)} min\n    ${state}`.slice(0, 300);
}
// The board text for a bot: header, one line per job, a time. null when it has nothing to say.
function textFor(bot, now = Date.now()) {
  const { mine, waiting } = jobsFor(bot, now);
  if (!mine.length && !waiting.length) return null;
  const run = mine.filter(isActive).length + waiting.filter(isActive).length;
  const lines = [...mine.map((j) => [j.startedAt, J().boardLine(j, now, { noName: nameOf(j.persona) === nameOf(bot) })]),
    ...waiting.map((j) => [j.startedAt, waitingLine(j, now)])].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const time = new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  const head = `${nameOf(bot)}: ${run ? `${run} running` : 'all done ✓'}`;
  return `${head}\n\n${lines.join('\n')}\n\n${run ? 'Updated' : 'Finished'} ${time} ET`.slice(0, 4000);
}
// A Stop button per running job on this board (owner, 2026-12-19: "every persona's Telegram board should have a stop task button like
// J.A.R.V.I.S."), by job id, so it stops exactly the one it names (routes/telegram.js handleBoardTap -> workers.boardTap).
function markupFor(bot, now = Date.now()) {
  const cut = (t) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > 34 ? `${t.slice(0, 33)}…` : t; };
  const seen = new Set();
  return { inline_keyboard: activeFor(bot, now).filter((j) => !seen.has(j.id) && seen.add(j.id)).slice(0, 20)
    .map((j) => [{ text: `✖ Stop${nameOf(j.persona) === nameOf(bot) ? '' : ` ${nameOf(j.persona)}`}: ${cut(j.title)}`, callback_data: `bx:j:${j.id}` }]) };
}
const activeFor = (bot, now = Date.now()) => { const { mine, waiting } = jobsFor(bot, now); return [...mine, ...waiting].filter(isActive); };
// The board's last edit once nothing it lists is running: finished jobs leave the board the
// moment they end (owner, 2026-12-16), so the closing edit has no job lines, only "all done".
function closingText(bot, now = Date.now()) {
  const time = new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  return `${nameOf(bot)}: all done ✓\n\nFinished ${time} ET`;
}
// Failures are never left unseen (nothing dies in silence), but a failed job is no longer on the
// live board: one silent note, never pinned and never a board, names each failure once.
const FAIL_NOTE_MS = 15 * 60e3; // only failures this recent get a note
// Only failures since this process started: one before a restart was noted then, and a job a
// restart cut off is reported (or resumed) by jobProgress.recover(), so it is never noted twice.
let BOOT = Date.now();
const CUT_OFF = /cut off by a server restart/i; // recover() tells him about those itself
// A.R.A.'s background jobs (mirrors of workers) report themselves from her bot, and a failed run may
// be about to rerun: never a second note for those.
const noted = (j) => j.status === 'failed' && j.endedAt && j.endedAt >= BOOT && !CUT_OFF.test(j.reason || '') && j.kind !== 'background';
function failuresFor(bot, now, seen) {
  const out = [];
  for (const j of J().all()) {
    if (!noted(j) || now - j.endedAt > FAIL_NOTE_MS || seen.has(j.id)) continue;
    const on = boardBot(j.persona);
    const jarvisJob = j.persona === 'jarvis' || on === null;
    const mine = !jarvisJob && on === bot;
    const waits = j.kind === 'handoff' && j.from && j.from !== j.persona && (() => { const f = boardBot(j.from); return !(j.from === 'jarvis' || f === null) && f === bot; })();
    const fromJarvis = j.kind === 'handoff' && j.from && j.from !== j.persona && (j.from === 'jarvis' || boardBot(j.from) === null);
    if (bot === 'jarvis') { // the worker board's share: every job with persona boards off, else J.A.R.V.I.S.'s own
      if (!enabled() || jarvisJob) out.push([j.startedAt, J().boardLine(j, now), j.id]);
      else if (fromJarvis) out.push([j.startedAt, waitingLine(j, now), j.id]);
    } else if (mine) out.push([j.startedAt, J().boardLine(j, now, { noName: nameOf(j.persona) === nameOf(bot) }), j.id]);
    else if (waits) out.push([j.startedAt, waitingLine(j, now), j.id]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

// ── the Telegram side ────────────────────────────────────────────────────────
const tgApi = () => {
  const tg = require('./telegram');
  const b = (bot) => { const x = tg.botFor(bot); if (!x || !x.isConfigured()) throw new Error(`no Telegram bot for ${bot}`); return x; };
  return {
    send: async (bot, text, markup) => { const m = await b(bot).tg('sendMessage', { chat_id: tg.OWNER_ID, text, disable_notification: true, ...(markup ? { reply_markup: markup } : {}) }); return m.message_id; },
    edit: async (bot, id, text, markup) => { await b(bot).editMessageText(tg.OWNER_ID, id, text, { reply_markup: markup || { inline_keyboard: [] } }); },
    pin: async (bot, id) => { await b(bot).pinChatMessage(tg.OWNER_ID, id); },
    unpin: async (bot, id) => { await b(bot).unpinChatMessage(tg.OWNER_ID, id); },
    log: async (bot, text) => { await tg.logOwn(bot, tg.OWNER_ID, text); },
  };
};
const api = () => (deps && deps.send ? deps : tgApi());

let state = null; // bot -> { messageId, text, pinned, pinTries }
async function loadState() {
  if (state) return state;
  try { state = JSON.parse(await getSetting(KEY, '{}')) || {}; } catch { state = {}; }
  return state;
}
const saveState = () => setSetting(KEY, JSON.stringify(state || {}));

const per = new Map(); // bot -> { last, timer, busy, again, refresh }
const slot = (bot) => { if (!per.has(bot)) per.set(bot, { failSeen: new Set(), last: 0, timer: null, busy: false, again: false, refresh: null, openTimer: null }); return per.get(bot); };

async function pin(A, bot, B) {
  if (!B || B.pinned || !pinEnabled() || !A.pin || (B.pinTries || 0) >= PIN_TRIES) return;
  try { await A.pin(bot, B.messageId); B.pinned = true; } catch (e) { B.pinTries = (B.pinTries || 0) + 1; console.error(`persona boards failed: pin on ${bot}: ${e.message}`); }
}
async function unpin(A, bot, B) {
  if (!B || !B.pinned || !A.unpin) return;
  try { await A.unpin(bot, B.messageId); } catch (e) { if (!/not found|not pinned|can't be edited/i.test(e.message)) console.error(`persona boards failed: unpin on ${bot}: ${e.message}`); }
}

// Every job change kicks; each bot's edits wait out the gap and are batched into one.
function kick(bot) {
  if (!bot) { for (const b of botsInUse()) kick(b); return; }
  if (!enabled() || bot === 'jarvis') return; // his is the worker board
  const s = slot(bot);
  if (s.timer) return;
  const gap = deps && deps.gapMs != null ? deps.gapMs : BOARD_GAP_MS;
  s.timer = setTimeout(() => { s.timer = null; tick(bot).catch(() => {}); }, Math.max(0, s.last + gap - Date.now()));
  if (s.timer.unref) s.timer.unref();
}
// Every bot with a job on it right now, or a board standing.
function botsInUse() {
  const set = new Set(Object.keys(state || {}));
  const now = Date.now();
  const recentFail = J().all().filter((j) => noted(j) && now - j.endedAt <= FAIL_NOTE_MS);
  for (const j of [...J().shown(), ...recentFail]) { const a = boardBot(j.persona); if (a && j.persona !== 'jarvis') set.add(a); if (j.from) { const f = boardBot(j.from); if (f && j.from !== 'jarvis') set.add(f); } }
  set.delete('jarvis');
  return [...set];
}

async function tick(bot) {
  const s = slot(bot);
  if (s.busy) { s.again = true; return; }
  s.busy = true;
  try {
    if (!enabled()) return;
    if (deps && deps.switchOn) { try { switchCache = !!(await deps.switchOn()); } catch { /* keep */ } }
    else { try { switchCache = await require('./switches').isOn('persona_boards'); } catch { /* keep */ } }
    if (!enabled()) return;
    await loadState();
    const B = state[bot] && state[bot].messageId ? state[bot] : null;
    const now = Date.now();
    const act = activeFor(bot, now);
    // A new board opens only for a job that has run a few seconds: a hand-off answered in two
    // seconds isn't worth a message, a pin and an unpin.
    // A failure is never left unseen: one silent note (not the board) names it once.
    const fails = failuresFor(bot, now, s.failSeen);
    if (fails.length) {
      for (const f of fails) s.failSeen.add(f[2]);
      const time = new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
      const note = `${nameOf(bot)}: didn't finish\n\n${fails.map((f) => f[1]).join('\n')}\n\n${time} ET`.slice(0, 4000);
      try { await api().send(bot, note); } catch (e) { for (const f of fails) s.failSeen.delete(f[2]); console.error(`persona boards failed: failure note on ${bot}: ${e.message}`); }
    }
    const eligible = act.filter((j) => now - j.startedAt >= openAfterMs());
    if (!B && !eligible.length) {
      if (act.length && !s.openTimer) {
        const wait = Math.max(50, Math.min(...act.map((j) => openAfterMs() - (now - j.startedAt))));
        s.openTimer = setTimeout(() => { s.openTimer = null; kick(bot); }, wait);
        if (s.openTimer.unref) s.openTimer.unref();
      }
      return;
    }
    const text = textFor(bot, now) || (B ? closingText(bot, now) : null);
    if (!text) return;
    if (B && text === B.text) return;
    const A = api();
    s.last = Date.now();
    if (!B) {
      const messageId = await A.send(bot, text, markupFor(bot, now));
      state[bot] = { messageId, text, openedAt: Date.now() };
      if (act.length) await pin(A, bot, state[bot]); else delete state[bot]; // (opens only for a running job)
      await saveState();
      Promise.resolve(A.log ? A.log(bot, `[${nameOf(bot)}'s live progress board posted; it updates in place as they work]`) : null).catch(() => {});
    } else {
      try { await A.edit(bot, B.messageId, text, markupFor(bot, now)); } catch (e) {
        if (/not found|can't be edited|cannot be edited/i.test(e.message)) { const old = B; delete state[bot]; await unpin(A, bot, old); await saveState(); s.again = true; return; } // deleted by him: a fresh one next time
        if (/not modified/i.test(e.message)) { B.text = text; return; }
        throw e;
      }
      B.text = text;
      if (!act.length) { await unpin(A, bot, B); delete state[bot]; } // the last all-done edit: this board is finished
      else await pin(A, bot, B);
      await saveState();
    }
  } catch (e) {
    console.error(`persona boards failed: ${bot}: ${e.message}`);
  } finally {
    s.busy = false;
    if (s.again) { s.again = false; kick(bot); }
    clearTimeout(s.refresh); s.refresh = null;
    if (state && state[bot]) { s.refresh = setTimeout(() => kick(bot), deps && deps.refreshMs != null ? deps.refreshMs : BOARD_REFRESH_MS); if (s.refresh.unref) s.refresh.unref(); }
  }
}

// ── tracking: a hand-off or a long turn as a job ────────────────────────────
const NOOP = { id: null, cancelled: false, check() {}, open() {}, step() {}, done() {}, fail() {}, note() {} };
const short = (t, n = 40) => { const w = String(t || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); return w.length > n ? `${w.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : w; };

// track(persona, title, { from, kind, afterMs }) → { step(label), note(text), done(result), fail(reason) }.
// The plan is "Received", the steps as they happen (each lookup tag, each nested relay, each
// write tag), then "Answering"; a step is the one it's on, the ones before it are done. With
// afterMs the job only starts once that long has passed (a turn that ends sooner leaves
// nothing behind, so quick turns don't fill the job list).
function track(persona, title, { from = '', kind = 'handoff', afterMs = 0, first = 'Received' } = {}) {
  if (!envOn() || !J().enabled()) return NOOP;
  const names = [first, 'Answering'];
  let at = 0, id = null, ended = false, timer = null;
  const begin = () => {
    timer = null;
    if (ended || id) return;
    id = J().start(persona, title, names, null, { kind, from, noEnter: true });
    sync();
  };
  const sync = () => { if (id) { try { J().plan(id, names, at); } catch { /* cancelled */ } } };
  if (afterMs > 0) { timer = setTimeout(begin, afterMs); if (timer.unref) timer.unref(); } else begin();
  return {
    get id() { return id; },
    open() { clearTimeout(timer); begin(); }, // on the board now, not after the wait
    get cancelled() { const j = id && J().get(id); return !!j && j.status === 'cancelled'; },
    check() { if (this.cancelled) throw new (J().JobCancelled)(); }, // he stopped it: nothing more runs (2026-12-19)
    step(label, detail) {
      if (ended) return;
      label = String(label).slice(0, 60);
      let i = names.indexOf(label);
      if (i < 0 || i === names.length - 1) { i = names.length - 1; names.splice(i, 0, label); }
      at = i;
      sync();
      if (id && detail) { try { J().note(id, detail); } catch { /* cancelled */ } }
    },
    note(text) { if (id) { try { J().note(id, text); } catch { /* cancelled */ } } },
    done(result) { ended = true; clearTimeout(timer); if (id) { try { J().done(id, short(result, 160)); } catch { /* cancelled */ } } },
    fail(reason) { ended = true; clearTimeout(timer); if (id) { try { J().fail(id, reason); } catch { /* cancelled */ } } },
  };
}
const handoff = (to, from, task) => track(to, `${nameOf(from)} → ${short(task) || 'a task'}`, { from, kind: 'handoff' });
const turn = (persona, userText) => track(persona, `Answering: ${short(userText, 40) || 'his message'}`, { kind: 'turn', afterMs: deps && deps.turnAfterMs != null ? deps.turnAfterMs : TURN_AFTER_MS, first: 'Reading it' });

module.exports = { markupFor, KEY, TURN_AFTER_MS, FAIL_NOTE_MS, failuresFor, closingText, enabled, workerLines, boardBot, jobsFor, forWorkers, textFor, activeFor, kick, tick, track, handoff, turn, short, _setDeps: (d) => { deps = d; state = null; per.clear(); switchCache = true; if (d && d.boot != null) BOOT = d.boot; }, _state: () => state };
