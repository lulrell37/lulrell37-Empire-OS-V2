// WHAT HE KEEPS PUSHING ON GOES FIRST (owner, 2027-01-01: they should read the situation, and a gap they see is theirs to fix). After more than an
// hour of him on one subject, more and more annoyed, the job for it was filed as the ninth in line behind eight running ones, like any new request.
//
// Now the line is read next to the conversation: when a job of his is filed, and when he writes while something of his is waiting, one
// model call says which waiting job (if any) is the thing he is on right now. That one is marked `w.front`: first in line, and if every place is taken the
// job that started last saves its work, gives up its place and picks back up by itself (workers.pumpFor; the same "save and wait" as a hold,
// never a stop). An ordinary new request still waits its turn. The model not answering = the line stays as it was.
// PRESSING=off. Failures log `pressing failed: why`. node server/scripts/test-pressing.js
const enabled = () => process.env.PRESSING !== 'off';
const MODEL = () => process.env.PRESSING_MODEL || 'claude-sonnet-5-5';
const WINDOW_MS = 2 * 3600e3;
const WHO = new Set(['jarvis', 'ara']);
let deps = null, E = {}, LEAD = null; // E: what workers.js lends this file, LEAD: what theLead.js does (each registers on load)
const leadOf = () => { if (deps) return deps.lead; require('./theLead'); return LEAD; };
const D = () => deps || {
  W: Object.assign({}, require('./workers'), E), query: (...a) => require('./db').query(...a), now: () => Date.now(),
  ask: (system, user) => require('./intentJudge').ask(system, user, { spot: 'what he keeps pushing on', model: MODEL(), maxTokens: 120, timeoutMs: 15000 }),
};
const short = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
const mine = (t) => require('./ownerWords').dictated(t).replace(/^\[[^\]]{0,40}\]\s*/, '').trim(); // only ever moves a job he already ordered
const clock = (t) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });

const SYSTEM = `Mr. Burrus's assistants run jobs for him. Every place is taken, so some jobs wait in line. You read his recent conversation and the WAITING jobs, and say which waiting job, if any, he needs NOW, so it should go to the front without him having to ask for that.
Judge by MEANING. A waiting job goes to the front when it is plainly the thing he is on at this moment, which shows as at least one of:
- he has come back to the same problem more than once in this conversation and this job is the answer to it, more so when he is getting frustrated about it;
- he says he needs it now, asks why it is waiting, or tells them to put it first.
It stays in line when it is an ordinary new request he mentioned once, however strongly worded; when what he is upset about is a different job or subject; when he has calmly moved on to something else since; or when he said later, no rush, or after the others. He swears and talks bluntly as a habit: that alone means nothing. Usually the answer is no job at all, and almost never more than one.
Answer with JSON only: {"front":["<id>"]} or {"front":[]}`;

async function talk(now) {
  const { rows } = await D().query("SELECT persona, role, content, ts FROM tg_messages WHERE persona IN ('jarvis','ara') AND ts > $1 ORDER BY ts DESC, id DESC LIMIT 60", [now - WINDOW_MS]);
  return (rows || []).slice().reverse().map((r) => ({ ts: Number(r.ts), role: r.role, text: r.role === 'user' ? mine(r.content) : /^\[/.test(String(r.content || '')) ? '' : String(r.content || '').trim() })).filter((r) => r.text);
}
// jobs: the waiting ones to look at. said: what he is saying right now (not in the thread yet). Returns the ids that go first.
async function which(jobs, said = '') {
  const now = D().now(), rows = await talk(now), t = mine(said);
  if (t && !rows.some((r) => r.role === 'user' && norm(r.text) === norm(t))) rows.push({ ts: now, role: 'user', text: t });
  if (!rows.some((r) => r.role === 'user')) return [];
  const user = `THE CONVERSATION, oldest first (the last line is the newest):\n${rows.map((r) => `${clock(r.ts)} ${r.role === 'user' ? `MR. BURRUS: ${short(r.text, 700)}` : `ASSISTANT: ${short(r.text, 220)}`}`).join('\n').slice(-22000)}\n\nTHE WAITING JOBS:\n${jobs.map((w) => `[id ${w.id}] "${w.title}" — filed ${clock(w.createdAt || now)}. What it is: ${short(w.task, 400)}`).join('\n')}`;
  const m = /\{[\s\S]*\}/.exec(String(await D().ask(SYSTEM, user) || ''));
  if (!m) throw new Error('no answer');
  const ids = new Set(jobs.map((w) => w.id)), f = JSON.parse(m[0]).front;
  return (Array.isArray(f) ? f : []).map((x) => String(x).replace(/\D/g, '')).filter((x) => ids.has(x)).slice(0, 2);
}
// His own, waiting, free to start. What he put off, a rerun waiting for its time and what J.A.R.V.I.S. began by himself stay where they are.
const waiting = (w, now) => w.status === 'queued' && !w.purpose && !w.front && !(w.holdUntil > now) && !(w.rerunAt > now) && !(D().W.may && !D().W.may(w)); // nor what waits because he said to work on something else only, or paused

// A job of his was just filed. Returns the receipt's extra words, or ''.
async function filed(w, said) {
  if (!enabled() || !w || !waiting(w, D().now())) return '';
  try { return (await which([w], said)).length ? await D().W.toFront(w.id) : ''; }
  catch (e) { console.error(`pressing failed: "${w.title}": ${e.message}`); return ''; }
}
// On his list, not started because every place is taken: it gets its job now, at the front of the line. { n } numbers can't meet job ids: LIST is added.
const LIST = 900000;
const asJob = (i) => ({ id: String(LIST + i.n), title: i.title, task: i.task || i.title, createdAt: i.addedAt });
const listed = async () => (!leadOf() ? [] : (await leadOf().waitingItems().catch((e) => { console.error(`pressing failed: reading the list: ${e.message}`); return []; })).map(asJob));
async function move(id) {
  if (Number(id) < LIST) return D().W.toFront(id);
  const r = await leadOf().begin(Number(id) - LIST);
  return r.ok && r.job ? (await D().W.toFront(r.job)) || ' It has a free place and is under way now.' : '';
}
async function item(n, said) {
  if (!enabled()) return '';
  try { const j = (await listed()).filter((x) => x.id === String(LIST + n)); return j.length && (await which(j, said)).length ? await move(j[0].id) : ''; }
  catch (e) { console.error(`pressing failed: #${n} on the list: ${e.message}`); return ''; }
}
// He wrote while something of his waits: the note for that persona's prompt, or ''.
async function turn(asked, persona, { save = true } = {}) {
  if (!enabled() || !WHO.has(persona) || !mine(asked)) return '';
  try {
    const now = D().now(), jobs = Object.values(await D().W.list() || {}).filter((w) => waiting(w, now) && (persona === 'ara' || w.owner !== 'ara')).slice(0, 12);
    jobs.push(...(await listed()).slice(0, 12));
    if (!jobs.length) return '';
    const out = [];
    for (const id of await which(jobs, asked)) out.push(save ? await move(id) : `"${jobs.find((w) => w.id === id).title}" would go first.`);
    return out.some(Boolean) ? `[MOVED TO THE FRONT — the code read in the conversation that he needs this now and already did it, no tag needed:${out.join('')} Tell him so in a few words. Never stop a job to make room: that ends it for good.]` : '';
  } catch (e) { console.error(`pressing failed: ${e.message}`); return ''; }
}
module.exports = { lead: (x) => { LEAD = x; }, _lead: () => LEAD, item, engine: (x) => { E = x; }, _engine: () => E, enabled, filed, turn, which, SYSTEM, _set: (x) => { deps = x; } };
