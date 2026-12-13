// A hold: "I won't do the drill until our lesson is finished" (owner, 2026-12-07: "I don't want
// everything to be code-based… I want the A.I. to be adaptive"). The code used to know only on / off
// (QUIZ_OFF) or a clock (AWAY). A hold is a condition in HIS words, kept as text, that the persona
// itself judges every turn:
//   [HOLD: who | what is held | until his condition, free text]   (persona sets it from what he said)
//   [HOLD_END: id | who]   (the persona, when the condition is met from the conversation, or he says so)
//   [HOLDS]                (read)
// While a hold is on, everything that persona sends on its own is skipped (drill, reminders, the angry
// A.R.A. hand-off, check-ins, nudges): `isAway` / `keyAway` in away.js and `escalate` in araEscalate.js
// ask `isHeld`. He talking to the persona does NOT end it (that's the point: the lesson IS the talk);
// the persona is shown the condition each turn and ends it itself, or asks him one short question when
// unsure. A time in the condition ("for an hour", "until 3pm") is an expiry. A condition with no time
// lapses after HOLD_MAX_H (24 h) and A.R.A. says so, so a hold never silently stays forever.
// State app_settings.owner_holds = [{ id, persona|'all', what, until, since, expires, byTime }].
// node server/scripts/test-holds.js
const { getSetting, setSetting } = require('./syncStore');

let deps = null;
const d = () => deps || { getSetting, setSetting, now: () => Date.now() };
const MAX_H = () => Math.max(1, Number(process.env.HOLD_MAX_H) || 24);
const NAMES = new Set(['HOLD', 'HOLD_END', 'HOLDS']);

async function load() {
  try { const v = JSON.parse(await d().getSetting('owner_holds', '') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
const save = (l) => d().setSetting('owner_holds', JSON.stringify(l));

// Drops expired holds, tells A.R.A. about each (nothing lapses in silence), returns what's live.
async function live(t = d().now()) {
  const all = await load();
  const keep = all.filter((h) => !h.expires || h.expires > t);
  if (keep.length !== all.length) {
    await save(keep).catch(() => {});
    for (const h of all.filter((x) => x.expires && x.expires <= t)) {
      afterRelease(h).catch(() => {});
      if (!deps) require('./loud').tellAra(`hold-lapse-${h.id}`, `⏱ The hold on ${h.persona} (${h.what || 'its own messages'}, until "${h.until || '—'}") ran out ${h.byTime ? 'at the time he gave' : `after ${MAX_H()} h with nobody ending it`}, so ${h.persona} carries on by itself again. Tell it to hold again if that's wrong.`).catch(() => {});
    }
  }
  return keep;
}

const covers = (h, persona) => h.persona === 'all' || h.persona === persona;
async function isHeld(persona) { if (!persona) return false; return (await live()).some((h) => covers(h, persona)); }

// The drill's unanswered set must not turn into reminders and a telling-off because of the time he
// spent on the lesson: the counters start over once the hold ends.
async function afterRelease(h) {
  if (h.persona !== 'stephanie' && h.persona !== 'all') return;
  try {
    const raw = JSON.parse(await d().getSetting('steph_quiz', '{}') || '{}');
    if (raw && raw.questions && raw.graded == null && (raw.reminders || raw.escalated)) {
      await d().setSetting('steph_quiz', JSON.stringify({ ...raw, reminders: 0, escalated: undefined, remindedAt: d().now() }));
    }
  } catch {}
}

const ownerOnly = (asked) => !!require('./ownerWords').own(asked);
function who(arg, persona) {
  const p = String(arg || '').trim();
  if (!p) return persona ? [persona] : [];
  return require('./away').who(p);
}

function parseExpiry(text, t) {
  try { return require('./away').parseUntil(text, t); } catch { return null; }
}

async function tag(name, arg, { asked = '', persona = '' } = {}) {
  if (name === 'HOLDS') return statusText();
  if (!ownerOnly(asked)) return `${name} refused: only Mr. Burrus's own words set or end a hold. Nothing changed.`;
  const t = d().now();
  const parts = String(arg || '').split('|').map((x) => x.trim());
  const boss = ['ara', 'jarvis'].includes(persona);
  if (name === 'HOLD_END') {
    // HOLD_END: id-or-who  (one arg is enough)
    const key = (parts[0] || '').replace(/^#/, '').toLowerCase();
    const list = await live(t);
    let hit = list.filter((h) => String(h.id) === key);
    if (!hit.length && key) { const w = who(key); hit = w === 'all' ? list : list.filter((h) => Array.isArray(w) && w.includes(h.persona)); }
    if (!hit.length && !key) hit = list.filter((h) => covers(h, persona));
    if (!boss) hit = hit.filter((h) => h.persona === persona);
    if (!hit.length) return `HOLD_END: no hold of yours matched "${parts[0] || ''}". ${await statusText()}`;
    await save((await load()).filter((h) => !hit.some((x) => x.id === h.id)));
    for (const h of hit) await afterRelease(h);
    return `HOLD_END: ✓ ended ${hit.map((h) => `#${h.id} (${h.persona}: ${h.what || 'its own messages'})`).join('; ')}. Their unprompted messages run again from the next tick; any unanswered set starts its reminders over.`;
  }
  // HOLD: who | what | until
  let targets = who(parts[0], persona);
  if (Array.isArray(targets) && !targets.length) return `HOLD: no persona called "${parts[0]}". Nothing changed.`;
  if (targets === 'all' && !boss) return `HOLD: only A.R.A. or J.A.R.V.I.S. hold the whole team. Pass it on: [RELAY_TO: ara | Mr. Burrus says: ${String(asked).slice(0, 200)}]. Nothing changed.`;
  if (targets === 'all' && !(await require('./switches').saysAll(asked))) return `HOLD refused: his words didn't say everyone / all / the whole team. Hold just the one he meant. Nothing changed.`;
  if (Array.isArray(targets) && !boss) targets = [persona];
  const what = parts[1] || '';
  const until = parts[2] || '';
  if (!until) return `HOLD: say what he's waiting for, in his words ([HOLD: who | what | until our lesson is finished]). Nothing changed.`;
  const ts = parseExpiry(until, t);
  const expires = ts || t + MAX_H() * 3600e3;
  const list = await load();
  const out = [];
  for (const p of (targets === 'all' ? ['all'] : targets)) {
    const seq = Number(await d().getSetting('owner_holds_seq', '0')) + 1; await d().setSetting('owner_holds_seq', String(seq));
    const h = { id: seq, persona: p, what: what.slice(0, 200), until: until.slice(0, 200), since: t, expires, byTime: !!ts };
    // the same persona holding again replaces its older hold
    for (let i = list.length - 1; i >= 0; i--) if (list[i].persona === p) list.splice(i, 1);
    list.push(h); out.push(h);
  }
  await save(list);
  return `HOLD: ✓ ${out.map((h) => `#${h.id} ${h.persona}`).join(', ')} holding${what ? ` (${what})` : ''} until "${until}". Nothing they'd send on their own goes out meanwhile (drill, reminders, hand-offs to A.R.A., check-ins, nudges); his messages are answered as always. ${ts ? 'It ends by itself at the time he gave.' : `You judge the condition each turn and end it with [HOLD_END: ${out[0].id}] when it's met; if nobody does it lapses in ${MAX_H()} h and A.R.A. says so.`}`;
}

async function statusText() {
  const l = await live();
  if (!l.length) return 'HOLDS: none. Everyone sends on their own schedule.';
  return `HOLDS: ${l.map((h) => `#${h.id} ${h.persona} — ${h.what || 'its own messages'}, until "${h.until}"${h.byTime ? ` (ends ${new Date(h.expires).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })} ET)` : ''}`).join('; ')}.`;
}

// Shown in the persona's prompt every turn it is held (A.R.A. and J.A.R.V.I.S. see everyone's).
async function block(persona) {
  const l = (await live()).filter((h) => covers(h, persona) || ['ara', 'jarvis'].includes(persona));
  if (!l.length) return '';
  const mine = l.filter((h) => covers(h, persona));
  const rest = l.filter((h) => !covers(h, persona));
  let out = '';
  if (mine.length) out += `[A HOLD IS ON YOU — he told you: ${mine.map((h) => `#${h.id} "${h.what || 'hold what you send on your own'}" until "${h.until}"`).join('; ')}. While it is on, the code sends nothing from you on its own (no drill, reminders, check-ins, nudges, hand-offs to A.R.A.). Use your judgment each turn on whether HIS condition is now true from the conversation (he finished the lesson, said he's ready, the thing he named happened). If it is, emit [HOLD_END: ${mine[0].id}] and tell him in a line that you're picking things back up; if he says to resume, same. If you can't tell, ask ONE short question, never guess and never end it just because he wrote to you. Don't mention this block.]`;
  if (rest.length) out += `${out ? '\n' : ''}[HOLDS ON OTHERS: ${rest.map((h) => `${h.persona} (${h.what || 'its own messages'}, until "${h.until}")`).join('; ')}. So you don't treat their silence as a failure.]`;
  return out;
}

const HOLD_TOOLS = ` - [HOLD: who | what is held | until his condition] / [HOLD_END: id] / [HOLDS] — when Mr. Burrus says he won't do, or doesn't want, something of yours until something else happens ("I won't do the drill until our lesson is done", "don't nag me about check-ins till I'm off work", "hold the nudges until tomorrow"), emit [HOLD: you | the thing | his condition in his own words] and answer him like a person. Unlike [AWAY] it is tied to a condition and keeps holding while you talk to him. Judge the condition yourself every turn and emit [HOLD_END: id] when it is met (the block in your prompt shows it). Hold only the person's own request: never hold trading, money, safety or reminders he set. Only on his own message; report the receipt, never claim it without it.`;

module.exports = { isHeld, tag, block, live, statusText, NAMES, HOLD_TOOLS, afterRelease, _setDeps: (x) => { deps = x; } };
