// "Stop that" / "stop everything on your progress board" / "stop the clip scan but keep the research", said to ANY persona (owner,
// 2026-12-19: "every persona's Telegram board should have a stop task button like J.A.R.V.I.S., I should also be able to say stop
// something. If I say stop everything on progress board she should do just that, not stop every single thing we have running").
// 2026-12-18 A.R.A. answered that with [SWITCH_OFF: all] and every desk, brief and T.A.L.O.N.'s trading went off.
//
// [STOP_JOBS: what he wants stopped] shows one cheap model call HIS message and the list of what is running (id, whose, title) and
// it picks exactly the ones he means. Code stops those ids and nothing else: no desk, brief or trade is ever touched here. "No new ones until further notice" also
// switches `auto_builds` off (jobs that start by themselves).
// Unsure = nothing stops and he is asked. Model out = only a job whose title the tag names outright.
// Failures log `stop jobs failed: …`. node server/scripts/test-stop-work.js
const TOOLS = ` - [STOP_JOBS: what he wants stopped, in his words] — he tells you to stop, cancel or kill WORK that is running: one job ("stop the clip scan"), several, or everything on a progress board ("stop everything you're running"). Yours or a teammate's. It stops exactly the running jobs he means and nothing else. "Pause", "pause all work", "stop everything" = [STOP_JOBS: pause everything]: everyone's work stops, the team's projects too, and nothing starts until he says keep going ([WORK_GO]). "No new builds / stop all auto fixes / until further notice" uses this same tag: it also holds every job that starts by itself. A progress board is the list of running jobs: "everything on the board" is those jobs, NEVER every switch. Switches are for a desk or alert that keeps coming back by itself. Report exactly what the receipt says stopped.
 - [JOBS] — every job running right now, read live. Never guess what is running. Restarting one that was cut off: redo it from HIS request shown under it, never from the job's title. A new clip scan while one runs is refused: ask whether to stop that one.`;
const NAMES = new Set(['STOP_JOBS', 'JOBS']);
let deps = null; // tests: { items, stop }

const SYSTEM = `Mr. Burrus told one of his AI assistants to stop some running work. You see his message, which assistant he was talking to, the last few messages, and the list of everything running. Pick EXACTLY the jobs he means. ${require('./intentJudge').COMMON}
"Everything on your board" / "everything you're doing" = the jobs whose board is the assistant he is talking to. Everything on a named assistant's board = that one's. Every job on the list only when he clearly means everyone's work. A bare "stop" / "stop that" = the one job it is plainly about; with several it could be, ask. Never pick a job he didn't mean.
Add "hold":true ONLY when he also wants no new ones started: "no new builds", "until further notice", "stop all builds and auto fixes", "stop that stuff" about jobs that start by themselves. Stopping one job, or everything running right now, is not a hold.
Add "pause":true when he tells them to pause or stop ALL work, everyone's: "pause", "pause all work", "pause everything", "stop everything, clear the queue, nothing else gets worked on"; or when ALREADY PAUSED is yes and he says or complains that something is still running. Then every job on the list stops and nothing starts until he says keep going. One job, one board, or one named project is never a pause.
Answer JSON only: {"stop":["id", …],"hold":false,"pause":false} with ids from the list; {"stop":[],"ask":"one short question, by the jobs' names, never their ids"} when you can't tell which; {"stop":[]} when he isn't telling them to stop work.`;

// What is running: persona jobs, and J.A.R.V.I.S.'s own background jobs. `exclude`: the turn that is answering him right now.
async function items(persona, exclude = null) {
  const J = require('./jobProgress'), W = require('./workers');
  await J.load();
  const out = J.live().filter((j) => !j.via && j.id !== String(exclude || '')).map((j) => ({ id: `j${j.id}`, board: j.root || (j.kind === 'handoff' && j.from) || j.persona, from: j.from || '', title: j.title, step: j.current || j.progress || '', mins: Math.round((Date.now() - j.startedAt) / 60000) }));
  for (const w of Object.values(await W.list() || {})) if (!W.isAra(w) && ['running', 'queued'].includes(w.status)) out.push({ id: `w${w.id}`, board: w.askedBy || 'jarvis', from: w.askedBy ? 'jarvis' : '', title: w.title, step: w.status === 'queued' ? 'waiting in line' : (w.current || ''), mins: Math.round((Date.now() - (w.startedAt || w.createdAt)) / 60000), slot: w.slot });
  return out;
}
async function stopOne(it) {
  const id = it.id.slice(1);
  if (it.id[0] === 'w') { const r = await require('./workers').stopById(id); return r.ok; }
  return !!require('./jobProgress').cancel(id, 'owner');
}

// Pause: saved first, so nothing can start behind it; then what is running stops. The receipt says only what is true.
async function pauseAll(list, show, lead) {
  let p;
  try { p = (await lead.pause()) || {}; }
  catch (e) { console.error(`stop jobs failed: pause: ${e.message}`); return `STOP_JOBS: the pause did NOT save (${e.message}). Tell him it is not paused yet, and emit [STOP_JOBS: pause everything] again.`; }
  const kept = new Set([...(p.saving || []), ...(p.left || [])].map((w) => `w${w.id}`)), done = [], still = [];
  for (const i of list.filter((x) => !kept.has(x.id))) { let ok = false; try { ok = await (deps && deps.stop ? deps.stop(i) : stopOne(i)); } catch (e) { console.error(`stop jobs failed: ${i.title}: ${e.message}`); } (ok ? done : still).push(i); }
  const names = (l) => l.map((w) => `"${w.title}"`).join(', ');
  return `STOP_JOBS: ✓ PAUSED. Nothing starts until he says "keep going": not the team's projects, not the jobs, not automatic fixes.${done.length ? ` Stopped: ${done.map(show).join('; ')}.` : ' Nothing was running.'}${(p.saving || []).length ? ` Saving their work, then they wait: ${names(p.saving)}.` : ''}${(p.left || []).length ? ` Can't be saved halfway, so it finishes and then nothing follows: ${names(p.left)}.` : ''}${still.length ? ` Already ending: ${still.map(show).join('; ')}.` : ''} Briefs, reminders and trading were not touched.`;
}

async function tag(name, arg, { asked = '', persona = 'ara', exclude = null, context = '' } = {}) {
  if (name === 'JOBS') return require('./jobProgress').listText();
  const J = require('./intentJudge');
  const his = J.his(asked);
  if (!his) return 'STOP_JOBS refused: only Mr. Burrus\'s own message stops work. Nothing was stopped.';
  const nm = require('./jobProgress').personaName;
  const list = await (deps && deps.items ? deps.items(persona, exclude) : items(persona, exclude));
  const show = (i) => `"${i.title}" (${nm(i.board)})`;
  const lead = () => (deps && deps.lead) || require('./theLead');
  const was = await lead().stopped().catch(() => false);
  const user = `He was talking to: ${nm(persona)}\n\nBefore that:\n${String(context || '').slice(-1500) || '(nothing)'}\n\nHis message:\n"""${his.slice(0, 1500)}"""\n\nThe assistant read it as: ${String(arg || '').slice(0, 200) || '(not said)'}\n\nALREADY PAUSED: ${was ? 'yes' : 'no'}\n\nRUNNING NOW:\n${list.length ? '' : '(nothing)'}${list.map((i) => `${i.id} · board: ${nm(i.board)}${i.from ? ` (handed over by ${nm(i.from)})` : ''} · "${i.title}"${i.slot ? ` · number ${i.slot}` : ''} · ${i.step || 'working'} · ${i.mins} min`).join('\n')}\n\nJSON only.`;
  let pick = null, ask = '', hold = false, pause = false;
  try {
    const m = /\{[\s\S]*\}/.exec(String(await J.ask(SYSTEM, user, { spot: 'stop jobs', maxTokens: 300, timeoutMs: 20000 }) || ''));
    const j = m && JSON.parse(m[0]);
    if (!j || !Array.isArray(j.stop)) throw new Error('unreadable answer');
    pick = list.filter((i) => j.stop.map(String).includes(i.id)); ask = String(j.ask || '').slice(0, 300); hold = j.hold === true; pause = j.pause === true;
  } catch (e) {
    console.error(`stop jobs failed: which one: ${e.message}`);
    const n = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const same = list.filter((i) => n(arg) && (n(i.title) === n(arg) || i.id.slice(1) === n(arg)));
    pick = same.length === 1 ? same : [];
    if (!pick.length) ask = 'Which one should I stop?';
    if (/^\W*(please |hey |a\.?r\.?a\.?,? )*pause( (it|that|all|everything|all work|all the work|everything))?\W*$/i.test(his)) pause = true; // a flat "pause" never waits on the check
  }
  if (pause) return pauseAll(list, show, lead());
  // "Stop all builds… all auto fixes… until further notice": what is running stops AND nothing starts by itself until he says so
  // (2026-12-20: the three reviews were switched off and claim-fix jobs #509-511 started anyway, minutes later).
  let held = '';
  if (hold) {
    try { await (deps && deps.hold ? deps.hold() : require('./switches').set(['auto_builds'], false, { by: persona })); held = ' HELD: J.A.R.V.I.S. starts nothing by himself any more (no claim fixes, auto fixes, reruns, reviews or audits) until he says "turn auto builds back on". What he orders himself still runs. Trading, briefs and alerts were not touched.'; }
    catch (e) { console.error(`stop jobs failed: hold: ${e.message}`); held = ` The hold on new automatic jobs did NOT save (${e.message}): emit [SWITCH_OFF: auto builds] now.`; }
  }
  if (!list.length) return `STOP_JOBS: nothing is running, so there was nothing to stop.${held || ' No switch was changed.'}`;
  if (!pick.length && held) return `STOP_JOBS: no running job was stopped.${held} Running now: ${list.map(show).join('; ')}.`;
  if (!pick.length) return `STOP_JOBS: nothing was stopped. ${ask ? `Ask him: "${ask}" ` : 'His message doesn\'t say to stop any of these. '}Running now: ${list.map(show).join('; ')}. No switch was changed.`;
  const done = [], gone = [];
  for (const i of pick) { let ok = false; try { ok = await (deps && deps.stop ? deps.stop(i) : stopOne(i)); } catch (e) { console.error(`stop jobs failed: ${i.title}: ${e.message}`); } (ok ? done : gone).push(i); }
  const left = list.filter((i) => !pick.includes(i));
  return `STOP_JOBS: ${done.length ? `✓ stopped ${done.length}: ${done.map(show).join('; ')}.` : 'nothing was stopped.'}${gone.length ? ` NOT stopped (already ended, or it wouldn't stop): ${gone.map(show).join('; ')}.` : ''} ${left.length ? `Still running: ${left.map(show).join('; ')}.` : 'Nothing else is running.'}${held || ' No switch, desk, brief or trade was touched.'}`;
}

module.exports = { TOOLS, NAMES, SYSTEM, tag, items, _setDeps: (x) => { deps = x; } };
