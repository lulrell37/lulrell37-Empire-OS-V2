// "I'm busy, I'll let you know when I'm back" (owner, 2026-11-29). Every persona can be put on
// pause by his own words: [AWAY: persona|all | why | until] / [BACK: persona|all] / [AWAY_STATUS].
// State app_settings.owner_away = { all: {since, until?, why}|null, personas: {id: {since, until?, why}} }.
// While away a persona sends nothing on its own (its cron desk, drill, reminders, nudges): `schedule`
// in index.js skips the desks that belong to it, the drill skips its sets. Real alerts (sentinel,
// trading risk, his reminders, A.R.A.'s relays of breaking news) are NOT paused. He talking to a
// persona ends its pause (he's back), and an `until` time ends it by itself. His direct messages
// are always answered. node server/scripts/test-away.js
const { getSetting, setSetting } = require('./syncStore');

let deps = null;
const d = () => deps || { getSetting, setSetting, now: () => Date.now() };

// Which persona a switch key's loop speaks for. Not listed (trading, sentinel, reminders,
// nudges, memory, backups) = never paused by away.
const KEY_PERSONA = {
  stephanie_quiz: 'stephanie', book_reports: 'stephanie', idea_cards: 'stephanie', book_follow: 'stephanie', haven_health: 'haven', haven_checkup: 'haven', aisha_politics: 'aisha', woke_read: 'woke', woke_x: 'woke', woke_theory: 'ara',
  stock_desk: 'atlas', auto_atlas: 'atlas', money_watch: 'atlas', instagram_watch: 'selene', monday_scripts: 'scribe',
  scout_signals: 'scout', scout_outreach: 'scout', site_desk: 'scout', auto_clip: 'rogue',
  news_wire: 'wire', breaking_watch: 'wire', econ_desk: 'wire', talon_updates: 'talon',
  day_nudge: 'ara', word_reminder: 'ara',
};
// Never paused even for an `all`: his own money / safety / reminders.
const NEVER = new Set(['sentinel', 'reminders', 'trading', 'trade_recap']);

const IDS = () => { try { return Object.keys(require('./personas').ROSTER); } catch { return []; } };

async function load() {
  try { const v = JSON.parse(await d().getSetting('owner_away', '') || '{}'); return { all: v.all || null, personas: v.personas || {} }; }
  catch { return { all: null, personas: {} }; }
}
const save = (s) => d().setSetting('owner_away', JSON.stringify(s));
const live = (e, t) => e && !(e.until && e.until <= t);

// Whether the persona is away right now (an expired `until` counts as back).
async function isAway(persona, t = d().now()) {
  if (!persona) return false;
  const s = await load();
  if (live(s.personas[persona], t) || live(s.all, t)) return true;
  // a condition hold ("not until our lesson is finished", holds.js) pauses the same unprompted sends
  return require('./holds').isHeld(persona).catch(() => false);
}
async function entryFor(persona, t = d().now()) {
  const s = await load();
  return live(s.personas[persona], t) ? s.personas[persona] : live(s.all, t) ? s.all : null;
}
// For the loop gate: a switch key whose persona is away is skipped.
async function keyAway(key) {
  if (NEVER.has(key)) return false;
  const p = KEY_PERSONA[key];
  return p ? isAway(p) : false;
}

// "30 minutes", "an hour", "until 3pm", "2h" → ms timestamp (ET-naive for clock times uses the server's parseWhen).
function parseUntil(text, t = d().now()) {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/(\d+(?:\.\d+)?|an?|half an?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes|d|day|days)\b/);
  if (m) {
    const n = /^half/.test(m[1]) ? 0.5 : /^an?$/.test(m[1]) ? 1 : parseFloat(m[1]);
    const u = m[2][0];
    return t + n * (u === 'h' ? 3600e3 : u === 'm' ? 60e3 : 86400e3);
  }
  try {
    const w = require('./when').parseWhen(s, new Date(t));
    const ts = w && (w.start || w.date || w).valueOf ? new Date(w.start || w.date || w).getTime() : NaN;
    if (Number.isFinite(ts) && ts > t) return ts;
  } catch {}
  return null;
}

function who(arg) {
  const p = String(arg || '').toLowerCase().replace(/[^\w\s.]/g, ' ').replace(/\./g, '').trim();
  if (!p || /^(all|everyone|everybody|the team|every persona|all personas|the whole team)$/.test(p)) return 'all';
  const ids = IDS();
  const hit = ids.filter((id) => new RegExp(`\\b${id}\\b`).test(p));
  if (hit.length) return hit;
  try {
    const R = require('./personas').ROSTER;
    const byName = ids.filter((id) => R[id] && R[id].name && p.includes(String(R[id].name).toLowerCase().replace(/\./g, '')));
    if (byName.length) return byName;
  } catch {}
  return [];
}

const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted)/;
// His own words only: not a bot-sent turn, a pasted document, or the bot text he is replying to (worker #204).
const ownerOnly = (asked) => !!require('./ownerWords').own(asked);

async function setAway(targets, { why = '', until = null, sticky = false } = {}) {
  const s = await load(); const t = d().now();
  const e = { since: t, ...(until ? { until } : {}), ...(sticky ? { sticky: true } : {}), why: String(why || '').slice(0, 200) };
  if (targets === 'all') s.all = e; else for (const id of targets) s.personas[id] = e;
  await save(s); return e;
}
async function setBack(targets) {
  const s = await load(); const back = [];
  if (targets === 'all') { s.all = null; back.push(...Object.keys(s.personas)); s.personas = {}; }
  else for (const id of targets) { if (s.personas[id]) { delete s.personas[id]; back.push(id); } }
  await save(s); return back;
}

const fmt = (e) => `since ${new Date(e.since).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })} ET${e.until ? `, until ${new Date(e.until).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })} ET` : ', until he says he\'s back'}${e.why ? ` (${e.why})` : ''}`;

async function status() {
  const s = await load(); const t = d().now(); const out = [];
  if (live(s.all, t)) out.push(`EVERYONE away ${fmt(s.all)}`);
  for (const [id, e] of Object.entries(s.personas)) if (live(e, t)) out.push(`${id} away ${fmt(e)}`);
  return out.length ? `AWAY: ${out.join('; ')}.` : 'AWAY: nobody. Every persona is on.';
}

// [AWAY: who | why | until] — `all` only from A.R.A. / J.A.R.V.I.S.; anyone may pause themselves.
async function tag(name, arg, { asked = '', persona = '' } = {}) {
  if (name === 'AWAY_STATUS') return status();
  if (!ownerOnly(asked)) return `${name} refused: only Mr. Burrus's own words set or end away. Nothing changed.`;
  const parts = String(arg || '').split('|').map((x) => x.trim());
  let targets = parts[0] ? who(parts[0]) : persona ? [persona] : [];
  if (Array.isArray(targets) && !targets.length) return `${name}: no persona called "${parts[0]}". Nothing changed.`;
  if (targets === 'all' && !['ara', 'jarvis'].includes(persona)) return `${name}: only A.R.A. or J.A.R.V.I.S. pause the whole team. Pass it on: [RELAY_TO: ara | Mr. Burrus says: ${String(asked).slice(0, 200)}]. Nothing changed.`;
  if (name === 'AWAY' && targets === 'all' && !(await require('./switches').saysAll(asked))) return `AWAY refused: his words didn't say everyone / all / the whole team, so only ONE persona or thing pauses. Nothing changed. Pause just the one he meant (yourself, or the persona he named).`;
  if (Array.isArray(targets) && targets.some((id) => id !== persona) && !['ara', 'jarvis'].includes(persona)) targets = [persona];
  if (name === 'BACK') {
    const back = await setBack(targets);
    return `BACK: ✓ ${targets === 'all' ? 'everyone' : targets.join(', ')} back on${back.length ? '' : ' (none were away)'}. Their drills, desks and updates run again from their next turn.`;
  }
  const until = parseUntil(parts[2] || parts[1]);
  const why = parts[1] && parseUntil(parts[1]) == null ? parts[1] : '';
  const e = await setAway(targets, { why, until });
  return `AWAY: ✓ ${targets === 'all' ? 'everyone' : targets.join(', ')} paused ${fmt(e)}. Nothing is sent to him on their own until then; his own messages are still answered, and him messaging one of them (or [BACK]) ends it.`;
}

// He's talking to a persona himself = he's back with them.
async function noteContact(persona) {
  try { const s = await load(); if (s.personas[persona] && !(s.personas[persona].sticky && live(s.personas[persona], d().now()))) { delete s.personas[persona]; await save(s); return true; } } catch {}
  return false;
}

// "Shut up, don't send me anything else for the rest of the day" (owner, 2026-12-07 1:00 PM, to S.T.E.P.H.A.N.I.E.: she said
// "I'll stay quiet" and nothing stopped, the drill kept running). His own words, aimed at the persona he is talking to:
// a request to stop sending him things AND a span (the rest of the day / today / tonight). Questions, negations of the
// order, conditionals, quotes and reports of what he said never fire. A sticky pause: his next message does NOT end it
// (he may still talk to her); it ends at midnight ET or on [BACK].
const QUIET_ASK = /\b(?:shut up|be quiet|stay quiet|keep quiet|leave me alone|stop (?:messaging|texting|sending|bugging|pinging|emailing) me(?! (?:about|with|on|regarding|that|those|the|this|these|so)\b)(?! for (?!the (?:rest|day)|today)\w)|(?:do not|don'?t|dont) (?:send|message|text|ping|bug|contact) me (?:anything|nothing|any ?more|another|else|no more)|no more (?:messages|texts|sets|reminders|pings))\b/i;
const QUIET_SPAN = /\b(?:rest of (?:the|today|my) day|rest of today|for today|for the day|today|tonight|until tomorrow|till tomorrow|all day)\b/i;
function quietIntent(text) {
  const raw = ownerOnly(text) ? require('./ownerWords').own(text) : '';
  if (!raw || raw.length > 400) return false;
  const body = raw.replace(/["“”][^"“”]*["“”]/g, ' ');
  const sentences = body.split(/(?<=[.!?\n])\s+/).map((x) => x.trim()).filter(Boolean);
  for (let i = 0; i < sentences.length; i++) {
    const x = sentences[i];
    if (!QUIET_ASK.test(x)) continue;
    if (/\?\s*$/.test(x) && !/^(?:can|could|will|would) you\b/i.test(x) && !/\bplease\b/i.test(x)) continue;
    if (/\b(?:if|when|unless|whenever|should|would|did|didn'?t|said|says|told|why|how|what|which|who|whether)\b[^.!?\n]{0,40}\b(?:shut up|be quiet|stay quiet|stop|send|message|text)/i.test(x) && !/^(?:can|could|will|would) you\b/i.test(x)) continue;
    if (/\b(?:don'?t|do not|never|not)\b\s+(?:\w+\s+){0,2}(?:shut up|be quiet|stay quiet|leave me alone)/i.test(x)) continue;
    if (QUIET_SPAN.test(x)) return true;
  }
  return false;
}
// Midnight ET after `t` (DST-safe: steps minutes until the ET date changes).
function endOfDayET(t) {
  const f = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms));
  const day = f(t); let x = t;
  for (let i = 0; i < 26 * 60 && f(x) === day; i++) x += 60e3;
  return x;
}
async function applyQuiet(persona, text) {
  if (!persona || !quietIntent(text)) return '';
  const e = await setAway([persona], { why: 'he asked for quiet for the rest of the day', until: endOfDayET(d().now()), sticky: true });
  return `[HE ASKED YOU TO STAY QUIET FOR THE REST OF THE DAY: the code paused everything you send on your own (drill sets, reminders, check-ins) until midnight ET ${fmt(e).replace(/^since [^,]*, /, '')}. This is done, no tag needed. Answer in one short line, no apology speech, no questions, and don't bring up the lesson or the drill. He may still message you; that doesn't end it.]`;
}

// Line for a persona's prompt.
async function awayBlock(persona) {
  const e = await entryFor(persona).catch(() => null);
  if (!e) return '';
  if (e.sticky) return `[HE ASKED YOU TO STAY QUIET ${fmt(e)}. Nothing from you goes to him unprompted until then, and his writing to you does not end it. Answer what he just said briefly, no drill, no reminders, no extra questions.]`;
  return `[HE TOLD YOU HE'S BUSY: you're on pause ${fmt(e)}. Nothing from you goes to him unprompted meanwhile (the drill, updates, nudges are held). In this reply, answer him warmly and briefly like a person — "no problem, see you when you're back" — not a status report. When he writes to you again, he's back: pick up normally; don't dump everything that was held, just what matters.]`;
}

const AWAY_TOOLS = ` - [AWAY: who | why | until] / [BACK: who] / [AWAY_STATUS] — when Mr. Burrus says he's busy, can't do it right now, "I'll let you know when I'm back", "pause the drill", "hold my nudges": emit [AWAY: you | what he said | until if he gave a time] and answer him like a person ("no problem, go handle it, I'll be here when you're back"). Everything you send on your own is held until he messages you again, says he's back, or the time passes. Say "everyone"/"the team" only if he did (A.R.A. and J.A.R.V.I.S. can pause the whole team: [AWAY: all | why | until]; others pass it to A.R.A.). Only on his own message. Report the receipt, never claim it without it.`;
const AWAY_NAMES = new Set(['AWAY', 'BACK', 'AWAY_STATUS']);

module.exports = { quietIntent, applyQuiet, endOfDayET, isAway, keyAway, entryFor, tag, status, noteContact, awayBlock, parseUntil, who, AWAY_TOOLS, AWAY_NAMES, KEY_PERSONA, _setDeps: (x) => { deps = x; } };
