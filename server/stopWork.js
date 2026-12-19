// "Stop that" / "stop everything on your progress board" / "stop the clip scan but keep the research", said to ANY persona (owner,
// 2026-12-19: "every persona's Telegram board should have a stop task button like J.A.R.V.I.S., I should also be able to say stop
// something. If I say stop everything on progress board she should do just that, not stop every single thing we have running").
// 2026-12-18 A.R.A. answered that with [SWITCH_OFF: all] and every desk, brief and T.A.L.O.N.'s trading went off.
//
// [STOP_JOBS: what he wants stopped] shows one cheap model call HIS message and the list of what is running (id, whose, title) and
// it picks exactly the ones he means. Code stops those ids and nothing else: no switch, desk, brief or trade is ever touched here.
// Unsure = nothing stops and he is asked. Model out = only a job whose title the tag names outright.
// Failures log `stop jobs failed: …`. node server/scripts/test-stop-work.js
const TOOLS = ` - [STOP_JOBS: what he wants stopped, in his words] — he tells you to stop, cancel or kill WORK that is running: one job ("stop the clip scan"), several, or everything on a progress board ("stop everything you're running"). Yours or a teammate's. It stops exactly the running jobs he means and nothing else. A progress board is the list of running jobs: "everything on the board" is those jobs, NEVER every switch. Switches are for a desk or alert that keeps coming back by itself. Report exactly what the receipt says stopped.
 - [JOBS] — every job running right now, read live. Never guess what is running. Restarting one that was cut off: redo it from HIS request shown under it, never from the job's title. A new clip scan while one runs is refused: ask whether to stop that one.`;
const NAMES = new Set(['STOP_JOBS', 'JOBS']);
let deps = null; // tests: { items, stop }

const SYSTEM = `Mr. Burrus told one of his AI assistants to stop some running work. You see his message, which assistant he was talking to, the last few messages, and the list of everything running. Pick EXACTLY the jobs he means. ${require('./intentJudge').COMMON}
"Everything on your board" / "everything you're doing" = the jobs whose board is the assistant he is talking to. Everything on a named assistant's board = that one's. Every job on the list only when he clearly means everyone's work. A bare "stop" / "stop that" = the one job it is plainly about; with several it could be, ask. Never pick a job he didn't mean.
Answer JSON only: {"stop":["id", …]} with ids from the list; {"stop":[],"ask":"one short question, by the jobs' names, never their ids"} when you can't tell which; {"stop":[]} when he isn't telling them to stop work.`;

// What is running: persona jobs, and J.A.R.V.I.S.'s own background jobs. `exclude`: the turn that is answering him right now.
async function items(persona, exclude = null) {
  const J = require('./jobProgress'), W = require('./workers');
  await J.load();
  const out = J.live().filter((j) => j.id !== String(exclude || '')).map((j) => ({ id: `j${j.id}`, board: j.persona, from: j.from || '', title: j.title, step: j.current || j.progress || '', mins: Math.round((Date.now() - j.startedAt) / 60000) }));
  for (const w of await W.list()) if (!W.isAra(w) && ['running', 'queued'].includes(w.status)) out.push({ id: `w${w.id}`, board: 'jarvis', from: '', title: w.title, step: w.status === 'queued' ? 'waiting in line' : (w.current || ''), mins: Math.round((Date.now() - (w.startedAt || w.createdAt)) / 60000), slot: w.slot });
  return out;
}
async function stopOne(it) {
  const id = it.id.slice(1);
  if (it.id[0] === 'w') { const r = await require('./workers').stopById(id); return r.ok; }
  return !!require('./jobProgress').cancel(id, 'owner');
}

async function tag(name, arg, { asked = '', persona = 'ara', exclude = null, context = '' } = {}) {
  if (name === 'JOBS') return require('./jobProgress').listText();
  const J = require('./intentJudge');
  const his = J.his(asked);
  if (!his) return 'STOP_JOBS refused: only Mr. Burrus\'s own message stops work. Nothing was stopped.';
  const nm = require('./jobProgress').personaName;
  const list = await (deps && deps.items ? deps.items(persona, exclude) : items(persona, exclude));
  if (!list.length) return 'STOP_JOBS: nothing is running, so there was nothing to stop. No switch was changed.';
  const show = (i) => `"${i.title}" (${nm(i.board)})`;
  const user = `He was talking to: ${nm(persona)}\n\nBefore that:\n${String(context || '').slice(-1500) || '(nothing)'}\n\nHis message:\n"""${his.slice(0, 1500)}"""\n\nThe assistant read it as: ${String(arg || '').slice(0, 200) || '(not said)'}\n\nRUNNING NOW:\n${list.map((i) => `${i.id} · board: ${nm(i.board)}${i.from ? ` (handed over by ${nm(i.from)})` : ''} · "${i.title}"${i.slot ? ` · number ${i.slot}` : ''} · ${i.step || 'working'} · ${i.mins} min`).join('\n')}\n\nJSON only.`;
  let pick = null, ask = '';
  try {
    const m = /\{[\s\S]*\}/.exec(String(await J.ask(SYSTEM, user, { spot: 'stop jobs', maxTokens: 300, timeoutMs: 20000 }) || ''));
    const j = m && JSON.parse(m[0]);
    if (!j || !Array.isArray(j.stop)) throw new Error('unreadable answer');
    pick = list.filter((i) => j.stop.map(String).includes(i.id)); ask = String(j.ask || '').slice(0, 300);
  } catch (e) {
    console.error(`stop jobs failed: which one: ${e.message}`);
    const n = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const same = list.filter((i) => n(arg) && (n(i.title) === n(arg) || i.id.slice(1) === n(arg)));
    pick = same.length === 1 ? same : [];
    if (!pick.length) ask = 'Which one should I stop?';
  }
  if (!pick.length) return `STOP_JOBS: nothing was stopped. ${ask ? `Ask him: "${ask}" ` : 'His message doesn\'t say to stop any of these. '}Running now: ${list.map(show).join('; ')}. No switch was changed.`;
  const done = [], gone = [];
  for (const i of pick) { let ok = false; try { ok = await (deps && deps.stop ? deps.stop(i) : stopOne(i)); } catch (e) { console.error(`stop jobs failed: ${i.title}: ${e.message}`); } (ok ? done : gone).push(i); }
  const left = list.filter((i) => !pick.includes(i));
  return `STOP_JOBS: ${done.length ? `✓ stopped ${done.length}: ${done.map(show).join('; ')}.` : 'nothing was stopped.'}${gone.length ? ` NOT stopped (already ended, or it wouldn't stop): ${gone.map(show).join('; ')}.` : ''} ${left.length ? `Still running: ${left.map(show).join('; ')}.` : 'Nothing else is running.'} No switch, desk, brief or trade was touched.`;
}

module.exports = { TOOLS, NAMES, SYSTEM, tag, items, _setDeps: (x) => { deps = x; } };
