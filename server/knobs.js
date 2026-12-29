// His settings, changed by saying so (owner, 2026-12-23: "I want more of what I say to happen rather than having to
// recode everything… not just Ara, every persona. If I say something it should actually work instead of having to go
// back to code"). How many, how often and what time used to be numbers in the code or in the deployment's secrets, so
// "send me two cards a day" or "make the night report 10" meant a code job.
//
//   KNOBS      every number, time and place he can change. [SETTINGS: words] shows them, [SETTING: name | value] changes one.
//              Code reads them with get(key) (no await: kept in memory, re-read from app_settings every minute).
//   DESK NOTES [DESK_NOTE: desk | how he wants it]: his words on HOW a desk writes ("news only about markets and Maryland",
//              "shorter"). A rule he set used to reach only chat; no desk ever read it. Now llm.js adds his note to that
//              desk's own AI calls. Never on trade decisions.
//
// Only his own words change anything, every change shows the old and new value, and [SETTING: name | default] undoes it.
// Money at risk per trade, live trading and stops are not here on purpose: a misheard number there costs him real money.
// Failures log "settings failed: why". node server/scripts/test-say-it.js
let deps = null;
const D = () => deps || require('./syncStore');

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function readTime(text) {
  const s = String(text || '').trim().toLowerCase().replace(/\s*(et|est|edt|eastern)$/, '').replace(/^at\s+/, '');
  if (s === 'noon') return '12:00'; if (s === 'midnight') return '00:00';
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/.exec(s); if (!m) return null;
  let h = +m[1]; const min = +(m[2] || 0), ap = m[3] ? m[3][0] : '';
  if (min > 59 || h > 23 || (ap && (h < 1 || h > 12))) return null;
  if (!ap && !m[2] && h < 13) return null; // "8" could be morning or night: ask, never guess
  if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
function readTimes(text) {
  const parts = String(text || '').split(/,|;|\band\b|&/i).map((x) => x.trim()).filter(Boolean).map(readTime);
  return parts.length && parts.every(Boolean) ? [...new Set(parts)].sort() : null;
}

const num = (name, words, def, min, max, o = {}) => ({ kind: 'num', name, words, def, min, max, ...o });
const times = (name, words, def, o = {}) => ({ kind: 'times', name, words, def, max: 6, ...o });
const text = (name, words, def, o = {}) => ({ kind: 'text', name, words, def, ...o });
// Another module already owns it (its own tag, with its own rules about today's run): the change goes through that.
const parts = (name, words, options, def, o = {}) => ({ kind: 'parts', name, words, options, def, ...o });
const via = (name, words, read, write) => ({ kind: 'via', name, words, read, write });

const KNOBS = {
  // when things come
  times_morning_brief: times('A.R.A.\'s morning brief time', 'morning brief time', '06:00', { max: 1, from: '04:00', to: '11:00' }),
  times_day_nudge: times('A.R.A.\'s day nudges times', 'day nudge nudges times', '11:00,15:00,19:00'),
  times_word_reminder: times('word of the day reminder times', 'word of the day reminder times', '09:00,12:00,15:00,18:00,21:00'),
  times_jarvis_nightly: times('J.A.R.V.I.S.\'s nightly report time', 'jarvis nightly night report time', '21:00', { max: 1 }),
  times_trade_recap: times('the trading recap time', 'trade trading recap time', '21:00', { max: 1 }),
  times_talon_updates: times('T.A.L.O.N.\'s market update times', 'talon market update updates times', '09:30,12:30,15:30,18:30', { env: () => (process.env.TALON_UPDATE_HOURS ? process.env.TALON_UPDATE_HOURS.replace(/[^0-9,]/g, '').split(',').filter(Boolean).map((h) => `${h.padStart(2, '0')}:30`).join(',') : '') }),
  times_instagram_watch: times('S.E.L.E.N.E.\'s Instagram watch time (Mondays and Thursdays)', 'selene instagram watch time', '07:00', { max: 1 }),
  book_report_time: via('S.T.E.P.H.A.N.I.E.\'s book report time', 'stephanie book report time', () => D().getSetting('book_report_time', '19:30'), (v, asked) => require('./bookReports').tag('BOOK_REPORT_TIME', v, { asked })),
  woke_theory_time: via('the conspiracy theory of the day time', 'woke conspiracy theory of the day time', () => D().getSetting('woke_theory_time', '18:00'), (v, asked) => require('./wokeTheory').setTimeTag(v, asked)),
  haven_checkup_time: via('H.A.V.E.N.\'s morning check-in time', 'haven morning check in checkin checkup time', () => D().getSetting('haven_checkup_time', '07:00'), (v, asked) => require('./havenCheckup').tag('HAVEN_CHECKUP_TIME', v, { asked })),
  news_brief_times: via('W.I.R.E.\'s news brief times', 'wire news brief briefs times', () => D().getSetting('news_brief_times', '06:15,20:00'), (v, asked) => require('./newsWire').setTimesTag(v, asked)),
  exec_time: via('the executive meeting time', 'executive exec team meeting time', async () => { try { const t = JSON.parse(await D().getSetting('exec_team', '{}')).time; return Number.isFinite(t) ? `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : t || '10:00'; } catch { return '10:00'; } }, (v, asked) => require('./execTeam').tag('EXEC_TIME', v, { asked })),
  // how many, how often
  idea_cards: via('S.T.E.P.H.A.N.I.E.\'s idea cards a day', 'stephanie idea cards card per a day how many', async () => { try { const s = JSON.parse(await D().getSetting('idea_cards', '{}')).settings || {}; return `${s.count || 5} a day, ${s.from || '09:00'}-${s.to || '21:00'}`; } catch { return '5 a day'; } },
    (v, asked) => require('./ideaCards').tag('IDEA_CARDS_SET', /=/.test(v) ? v : `count=${String(v).replace(/[^0-9]/g, '')}`, { asked })),
  quiz_every_min: num('minutes between multiplication sets (math problems)', 'stephanie math problems multiplication drill quiz sets how often minutes between every', 30, 15, 360, { unit: 'minutes', step: 5 }),
  quiz_from_hour: num('the first hour of multiplication sets', 'stephanie multiplication drill quiz start first hour', 8, 5, 20, { hour: true }),
  quiz_to_hour: num('the hour multiplication sets end', 'stephanie multiplication drill quiz end stop last hour', 22, 9, 24, { hour: true }),
  quiz_reminders: num('drill reminders before A.R.A. hears about it', 'stephanie drill quiz reminders before ara', 3, 1, 10, { env: () => process.env.STEPH_QUIZ_REMINDERS }),
  lesson_by_hour: num('the hour the drill starts if no lesson was done', 'stephanie lesson by hour drill waits', 11, 6, 18, { hour: true, env: () => process.env.STEPH_LESSON_BY_HOUR }),
  steph_spelling_level: num('spelling word grade level', 'stephanie spelling word words grade level', 5, 3, 5, { only: [3, 5] }),
  breaking_every_min: num('minutes between breaking-news checks', 'wire breaking news check how often minutes', 30, 10, 240, { unit: 'minutes', env: () => process.env.BREAKING_EVERY_MIN }),
  breaking_x_every_min: num('minutes between X searches for breaking news', 'wire breaking news x twitter search how often minutes', 60, 30, 1440, { unit: 'minutes', env: () => process.env.BREAKING_X_EVERY_MIN }),
  auto_clip_per_day: num('auto clip scans a day', 'rogue auto clip clips scans per a day', 3, 1, 12, { env: () => process.env.AUTO_CLIP_MAX_PER_DAY }),
  site_desk_per_day: num('websites built a day', 'website websites site desk built per a day', 3, 0, 10),
  auto_scout_daily_emails: num('S.C.O.U.T.\'s outreach emails a day', 'scout outreach cold emails per a day', 20, 0, 60),
  auto_scout_daily_leads: num('S.C.O.U.T.\'s new leads a day', 'scout new leads per a day', 20, 1, 60),
  auto_atlas_interval_hours: num('hours between A.T.L.A.S.\'s money reviews', 'atlas money review how often hours', 24, 4, 336, { unit: 'hours' }),
  feature_builds_per_day: num('things personas may have built on their own a day', 'feature builds requests per a day personas build', 5, 0, 20, { env: () => process.env.FEATURE_REQ_PER_DAY }),
  lead_at_once: num('how many things J.A.R.V.I.S. works on at once from the list', 'jarvis lead list how many things jobs builds at once a time', 2, 1, 5),
  jarvis_session_gap_min: num('minutes before J.A.R.V.I.S. starts a fresh session', 'jarvis session gap minutes fresh', 5, 1, 240, { unit: 'minutes' }),
  // what is in things
  brief_parts: parts('the parts of A.R.A.\'s morning brief', 'morning brief parts sections what is in', { weather: 'weather', calendar: 'calendar schedule', money: 'money income sales spending', email: 'email mail inbox', threads: 'threads open started', news: 'news', gold: 'gold watch', talon: 'talon trading trades positions markets', trending: 'trending x twitter trends', course: 'course lesson stephanie school', word: 'word verse fact' },
    'weather,calendar,email,threads,news,gold,talon,trending,course,word'),
  // how things come out
  voice_speed: num('how fast every persona talks', 'voice voices talk talking speech speed fast slow', 1, 0.75, 2, { float: true }),
  rogue_clip_speed: num('how fast finished clips play', 'rogue clip clips video speed', 1.5, 1, 1.5, { float: true, not: [1.1] }),
  printify_markup: num('shirt and case price: times cost', 'printify price pricing markup times cost', 2.5, 1.2, 8, { float: true }),
  weather_place: text('the place the weather is for', 'weather place city town location home', 'Waldorf, MD'),
  rogue_music_folder: text('the Drive folder R.O.G.U.E. takes music from', 'rogue music folder drive', 'R.O.G.U.E. Music'),
  social_niche: text('what S.E.L.E.N.E. watches on Instagram', 'selene instagram niche topic watches', ''),
};

// ---- reading --------------------------------------------------------------------------------------------------
const mem = new Map(); let notes = {}, readAt = 0;
function valid(k, raw) { // the stored text -> a usable value, or null
  if (raw == null || String(raw).trim() === '') return null;
  if (k.kind === 'times') { const t = readTimes(raw); return t && t.length <= k.max ? t.join(',') : null; }
  if (k.kind === 'parts') { const p = String(raw).split(',').filter((x) => k.options[x]); return p.length ? p.join(',') : null; }
  if (k.kind === 'num') { const n = Number(raw); return Number.isFinite(n) ? Math.min(k.max, Math.max(k.min, n)) : null; }
  return String(raw).trim();
}
function get(key) {
  const k = KNOBS[key]; if (!k) throw new Error(`no setting "${key}"`);
  const saved = valid(k, mem.get(key)); if (saved != null) return saved;
  const env = k.env ? valid(k, k.env()) : null; return env != null ? env : k.def;
}
async function load() {
  const own = Object.keys(KNOBS).filter((k) => KNOBS[k].kind !== 'via');
  const got = await Promise.all(own.map((k) => D().getSetting(k, '')));
  own.forEach((k, i) => mem.set(k, got[i]));
  try { notes = JSON.parse(await D().getSetting('desk_notes', '{}')) || {}; } catch { notes = {}; }
  readAt = Date.now();
}
const loaded = async () => { if (!readAt) await load(); };
let timer = null;
function start() { const go = () => load().catch((e) => console.error(`settings failed: ${e.message}`)); go(); if (!timer) { timer = setInterval(go, 60000); timer.unref(); } }

// The ET minute is one of this setting's times. `at` = { hm: 'HH:MM' }.
const etClock = (now = Date.now()) => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now));
const isTime = (key, now) => get(key).split(',').includes(etClock(now));

// ---- finding the one he means -------------------------------------------------------------------------------------
const STOP = new Set(['the', 'a', 'an', 'to', 'of', 'my', 'me', 'for', 's', 'per', 'how', 'time', 'times', 'day', 'minutes', 'hours', 'setting', 'set', 'many', 'often', 'between', 'number']);
const toks = (s) => String(s || '').toLowerCase().replace(/([a-z])\.(?=[a-z]\b|[a-z]\.)/g, '$1').replace(/'s\b/g, '').replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
function find(words) {
  const raw = String(words || '').trim().toLowerCase().replace(/\s+/g, '_'); if (KNOBS[raw]) return [raw];
  const exact = Object.keys(KNOBS).filter((k) => KNOBS[k].name.toLowerCase() === String(words).trim().toLowerCase()); if (exact.length) return exact;
  const w = toks(words), strong = w.filter((x) => !STOP.has(x)); if (!strong.length) return [];
  const score = (k) => { const b = new Set(toks(`${KNOBS[k].name} ${KNOBS[k].words}`)); if (!strong.every((x) => b.has(x) || b.has(x.replace(/s$/, '')) || b.has(`${x}s`))) return 0; return strong.length * 10 + w.filter((x) => STOP.has(x) && b.has(x)).length; };
  const s = Object.keys(KNOBS).map((k) => [k, score(k)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  return s.filter((x) => x[1] === s[0][1]).map((x) => x[0]);
}

const show = (k, v) => { const K = KNOBS[k]; if (v === '' || v == null) return 'not set'; if (K.kind === 'times' || /_time/.test(k) && /^[\d:,\s]+$/.test(String(v))) return String(v).split(',').map((t) => { const r = readTime(t); return r ? clock(r) : t.trim(); }).join(', ') + ' ET'; if (K.hour) return Number(v) >= 24 ? 'midnight' : `${clock(`${v}:00`)} ET`; return `${v}${K.unit ? ` ${K.unit}` : ''}`; };
const now = async (k) => (KNOBS[k].kind === 'via' ? KNOBS[k].read() : get(k));
const range = (k) => (k.only ? `${k.only.join(' or ')}` : k.hour ? `${clock(`${k.min}:00`)} to ${k.max >= 24 ? 'midnight' : clock(`${k.max}:00`)}` : `${k.min} to ${k.max}`);

async function listText(words) {
  await loaded();
  const hits = String(words || '').trim() ? find(words) : Object.keys(KNOBS);
  const ks = hits.length ? hits : Object.keys(KNOBS);
  const rows = await Promise.all(ks.map(async (k) => `- ${KNOBS[k].name}: ${show(k, await now(k))}`));
  const dn = Object.keys(notes).filter((k) => notes[k] && notes[k].length).map((k) => `- ${DESKS[k] ? DESKS[k].name : k}: ${notes[k].map((n) => `"${n.text}"`).join('; ')}`);
  return `${hits.length || !String(words || '').trim() ? '' : `Nothing is called "${words}". All of them:\n`}${rows.join('\n')}${dn.length && !String(words || '').trim() ? `\nHow he wants desks to write:\n${dn.join('\n')}` : ''}`;
}

// ---- his notes to a desk ----------------------------------------------------------------------------------------
const DESKS = {
  news_wire: { name: 'W.I.R.E.\'s news briefs and breaking news', words: 'wire news brief briefs breaking', files: ['newsWire.js'] },
  woke_read: { name: 'W.O.K.E.\'s reads', words: 'woke read reads', files: ['wokeRead.js'] },
  woke_theory: { name: 'the conspiracy theory of the day', words: 'woke conspiracy theory theories', files: ['wokeTheory.js'] },
  haven_health: { name: 'H.A.V.E.N.\'s health news', words: 'haven health news', files: ['havenHealth.js'] },
  aisha_politics: { name: 'A.I.S.H.A.\'s politics breakdowns', words: 'aisha politics political breakdown', files: ['aishaPolitics.js'] },
  book_reports: { name: 'S.T.E.P.H.A.N.I.E.\'s book reports', words: 'stephanie book report reports', files: ['bookReports.js'] },
  idea_cards: { name: 'S.T.E.P.H.A.N.I.E.\'s idea cards', words: 'stephanie idea cards card', files: ['ideaCards.js'] },
  monday_scripts: { name: 'S.C.R.I.B.E.\'s Monday scripts', words: 'scribe monday script scripts videos', files: ['scribeMonday.js'] },
  instagram_watch: { name: 'S.E.L.E.N.E.\'s Instagram watch', words: 'selene instagram watch trends', files: ['seleneTrends.js'] },
  stock_desk: { name: 'A.T.L.A.S.\'s stock picks', words: 'atlas stock stocks picks', files: ['atlasInvest.js'] },
  auto_atlas: { name: 'A.T.L.A.S.\'s money review', words: 'atlas money review', files: ['autoAtlas.js'] },
  morning_brief: { name: 'A.R.A.\'s morning brief', words: 'ara morning brief', also: ' This only changes how the parts are WRITTEN. Which parts are in it (shorter, only some of them) is NOT changed yet: that is [SETTING: morning brief parts | weather, calendar, money], emit it now if that is what he asked.', files: ['morningBrief.js'] },
  day_nudge: { name: 'A.R.A.\'s day nudges', words: 'ara day nudge nudges', files: ['dayNudge.js'] },
  daily_briefing: { name: 'the word, verse and fact of the day', words: 'word verse fact of the day', files: ['dailyBriefing.js'] },
  talon_updates: { name: 'T.A.L.O.N.\'s market updates', words: 'talon market update updates', files: ['talonUpdate.js'] },
  exec_team: { name: 'the executive meeting', words: 'executive exec team meeting', files: ['execTeam.js'] },
  council: { name: 'the council meeting', words: 'council meeting', files: ['councilMeeting.js'] },
  site_desk: { name: 'the websites built for businesses', words: 'website websites site desk', files: ['siteDesk.js'] },
  scout_outreach: { name: 'S.C.O.U.T.\'s outreach emails', words: 'scout outreach cold email emails', files: ['scoutOutreach.js'] },
};
const BY_FILE = Object.fromEntries(Object.entries(DESKS).flatMap(([k, d]) => d.files.map((f) => [f, k])));
const MARK = '[HOW MR. BURRUS WANTS THIS DONE';
const NOTE_MAX = 600, NOTES_MAX = 8;
function findDesk(words) {
  const raw = String(words || '').trim().toLowerCase().replace(/\s+/g, '_'); if (DESKS[raw]) return [raw];
  const w = toks(words).filter((x) => !['the', 's', 'a', 'my', 'of', 'desk'].includes(x)); if (!w.length) return [];
  return Object.keys(DESKS).filter((k) => { const b = new Set(toks(`${DESKS[k].name} ${DESKS[k].words}`)); return w.every((x) => b.has(x) || b.has(x.replace(/s$/, '')) || b.has(`${x}s`)); });
}
// llm.js calls this with each AI call's system prompt and where it came from. `plain` = the call decides a trade: never touched.
function deskSystem(system, file) {
  const n = notes[BY_FILE[file]]; if (!n || !n.length || typeof system !== 'string' || system.includes(MARK)) return system;
  return `${system}\n\n${MARK}, in his own words. The newest wins over an older one, and all of them win over the instructions above on what to cover, tone, length and layout. They never change the output format this task asks for (JSON, labels, last lines), never make you state something you did not find, and never place or size a trade.\n${n.map((x) => `- ${x.text}`).join('\n')}]`;
}

// ---- the tags -----------------------------------------------------------------------------------------------------
const TAGS = new Set(['SETTINGS', 'SETTING', 'DESK_NOTE']);
const own = (asked) => !!require('./ownerWords').own(asked);
let chain = Promise.resolve(); // one write at a time
const queued = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

async function change(words, value, asked) {
  const hits = find(words);
  if (!hits.length) return `SETTING: nothing is called "${words}", so NOTHING changed. The ones there are:\n${await listText('')}\nIf none fits: a thing that repeats or runs at a set time is [AUTO_SET], how a desk writes is [DESK_NOTE], how you behave is [SET_RULE].`;
  if (hits.length > 1) return `SETTING: "${words}" could be ${hits.map((k) => KNOBS[k].name).join('; or ')}. NOTHING changed. Use the one he means; ask him only if you can't tell.`;
  const key = hits[0], k = KNOBS[key], before = await now(key), v = String(value || '').trim();
  if (!v) return `SETTING: ${k.name} is ${show(key, before)}. Nothing changed: no new value was given.`;
  if (k.kind === 'via') return `SETTING: ${k.name}: ${await k.write(v, asked)} (it was ${show(key, before)})`;
  let next;
  if (/^(default|normal|reset|original|back to normal)$/i.test(v)) next = '';
  else if (k.kind === 'times') {
    const t = readTimes(v); if (!t) return `SETTING: couldn't read "${v}" as a time. NOTHING changed. Write it like 7:30 AM${k.max > 1 ? ' or 9 AM, 1 PM, 6 PM' : ''} (say AM or PM).`;
    if (t.length > k.max) return `SETTING: ${k.name} takes ${k.max === 1 ? 'one time' : `at most ${k.max} times`}. NOTHING changed.`;
    if (k.from && t.some((x) => toMin(x) < toMin(k.from) || toMin(x) > toMin(k.to))) return `SETTING: ${k.name} can be from ${clock(k.from)} to ${clock(k.to)}. NOTHING changed.`;
    next = t.join(',');
  } else if (k.kind === 'parts') {
    const read = (x) => { const w = toks(x).filter((y) => !['the', 'my', 'and', 'of', 'day', 'only', 'just', 's', 'a'].includes(y)); return w.length ? Object.keys(k.options).filter((o) => w.every((y) => toks(k.options[o]).some((z) => z === y || `${z}s` === y || z === `${y}s`))) : []; };
    const m = /^(add|with|include|remove|without|drop|no|take out)\s+(.+)$/i.exec(v), bits = (m ? m[2] : v).split(/,|;|&|\band\b/i).map((x) => x.trim()).filter(Boolean), got = bits.map(read), bad = bits.filter((_, i) => got[i].length !== 1);
    if (!bits.length || bad.length) return `SETTING: ${k.name}: there is no part called "${bad.join('", "')}". NOTHING changed. The parts are: ${Object.keys(k.options).join(', ')}.`;
    const pick = got.map((x) => x[0]), cur = get(key).split(','), want = !m ? pick : /^(add|with|include)$/i.test(m[1]) ? [...cur, ...pick] : cur.filter((x) => !pick.includes(x));
    next = Object.keys(k.options).filter((o) => want.includes(o)).join(','); if (!next) return `SETTING: that leaves nothing in ${k.name}. NOTHING changed. To stop it altogether: [SWITCH_OFF: morning brief].`;
  } else if (k.kind === 'num') {
    let n = null; const s = v.toLowerCase();
    if (k.hour) { const t = readTime(v); if (t) { if (!/:00$/.test(t)) return `SETTING: ${k.name} is a whole hour. NOTHING changed.`; n = +t.slice(0, 2); if (n === 0 && k.max >= 24) n = 24; } }
    else { const m = /^(?:every\s+)?(-?\d+(?:\.\d+)?)\s*(x|times|%|hours?|hrs?|h|minutes?|mins?|m|a day|per day)?$/.exec(s); if (m) { n = Number(m[1]); if (/^h/.test(m[2] || '') && k.unit === 'minutes') n *= 60; if (/^m/.test(m[2] || '') && k.unit === 'hours') n /= 60; if (m[2] === '%') n /= 100; } }
    // "a little faster", "a lot less": a step from what it is now. Fast / slow only for a speed; "more often" is a shorter gap.
    const r = n == null && !k.hour && !k.only && /^(?:make it |go )?(a (?:little|bit|tad)(?: bit)? |slightly |a lot |much |way )?(faster|slower|more often|less often|more|less|fewer|higher|lower)$/.exec(s);
    if (r && (/fast|slow/.test(r[2]) ? /speed|how fast/.test(k.name) : /often/.test(r[2]) ? /^minutes|^hours/.test(k.name) : !/^minutes|^hours/.test(k.name))) {
      const up = /faster|^more$|higher|less often/.test(r[2]), by = /lot|much|way/.test(r[1] || '') ? 0.5 : r[1] ? 0.1 : 0.2;
      const c = Number(before), d = k.float ? Math.max(0.05, c * by * (/speed|how fast/.test(k.name) ? 0.8 : 1)) : Math.max(1, Math.round(c * by));
      n = Math.min(k.max, Math.max(k.min, Math.round((up ? c + d : c - d) * 100) / 100)); if (k.not && k.not.includes(n)) n = Math.round((n + (up ? 0.05 : -0.05)) * 100) / 100;
      if (n === c) return `SETTING: ${k.name} is already ${show(key, before)}, as far as it goes. NOTHING changed.`;
    }
    if (n == null || !Number.isFinite(n)) return `SETTING: couldn't read "${v}" as ${k.hour ? 'an hour (write 9 AM or 21:00)' : 'a number'}. NOTHING changed.`;
    if (!k.float && !Number.isInteger(n)) return `SETTING: ${k.name} is a whole number. NOTHING changed.`;
    if (n < k.min || n > k.max || (k.only && !k.only.includes(n)) || (k.not && k.not.includes(n))) return `SETTING: ${k.name} can be ${range(k)}${k.not ? ` (not ${k.not.join(', ')})` : ''}. ${v} is outside that, so NOTHING changed. Tell him the limit.`;
    if (key === 'quiz_from_hour' && n >= get('quiz_to_hour')) return `SETTING: the sets end at ${show('quiz_to_hour', get('quiz_to_hour'))}, so they can't start then. NOTHING changed.`;
    if (key === 'quiz_to_hour' && n <= get('quiz_from_hour')) return `SETTING: the sets start at ${show('quiz_from_hour', get('quiz_from_hour'))}, so they can't end then. NOTHING changed.`;
    next = String(n);
  } else { if (v.length > 200) return 'SETTING: that is too long for this one. NOTHING changed.'; next = v; }
  await D().setSetting(key, next); mem.set(key, next);
  const after = get(key);
  return `SETTING: ✓ ${k.name}: ${show(key, after)} (it was ${show(key, before)}). It is live now, no code and no restart.`;
}

async function note(words, value) {
  const hits = findDesk(words), v = String(value || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
  const names = Object.values(DESKS).map((d) => d.name).join('; ');
  if (!hits.length) return `DESK_NOTE: no desk called "${words}" writes with AI, so NOTHING was saved. The ones that do: ${names}. How you yourself talk or behave is [SET_RULE].`;
  if (hits.length > 1) return `DESK_NOTE: "${words}" could be ${hits.map((k) => DESKS[k].name).join('; or ')}. NOTHING was saved. Name one.`;
  const k = hits[0], cur = notes[k] || [];
  if (!v) return `DESK_NOTE: ${DESKS[k].name}: ${cur.length ? cur.map((n) => `"${n.text}"`).join('; ') : 'no notes from him yet'}.`;
  if (/^(clear|default|reset|normal|back to normal|remove all)$/i.test(v)) { const next = { ...notes }; delete next[k]; await D().setSetting('desk_notes', JSON.stringify(next)); notes = next; return `DESK_NOTE: ✓ ${DESKS[k].name} is back to how it was. Taken off: ${cur.map((n) => `"${n.text}"`).join('; ') || 'nothing was there'}.`; }
  if (v.length > NOTE_MAX) return `DESK_NOTE: ${v.length} characters is too long (${NOTE_MAX} at most). NOTHING was saved. Say it shorter.`;
  if (cur.some((n) => n.text.toLowerCase() === v.toLowerCase())) return `DESK_NOTE: ${DESKS[k].name} already has that note.`;
  if (cur.length >= NOTES_MAX) return `DESK_NOTE: ${DESKS[k].name} already has ${NOTES_MAX} notes, so NOTHING was saved. They are: ${cur.map((n) => `"${n.text}"`).join('; ')}. Clear them with [DESK_NOTE: ${DESKS[k].name} | clear] and save one that says it all.`;
  const next = { ...notes, [k]: [...cur, { at: Date.now(), text: v }] };
  await D().setSetting('desk_notes', JSON.stringify(next)); notes = next;
  return `DESK_NOTE: ✓ ${DESKS[k].name} will be written that way from the next one on: "${v}".${DESKS[k].also || ''} [DESK_NOTE: ${DESKS[k].name} | clear] undoes it.`;
}

async function tag(name, arg, { asked = '' } = {}) {
  await loaded();
  const i = String(arg || '').indexOf('|'), a = (i < 0 ? String(arg || '') : arg.slice(0, i)).trim(), b = i < 0 ? '' : arg.slice(i + 1).trim();
  if (name === 'SETTINGS') return `SETTINGS:\n${await listText(a)}`;
  if (!b) return name === 'SETTING' ? `SETTINGS:\n${await listText(a)}` : note(a, '');
  if (!own(asked)) return `${name}: NOTHING changed, only his own message changes this.`;
  return queued(() => (name === 'SETTING' ? change(a, b, asked) : note(a, b)));
}

// What differs from the built-in value, so no persona quotes an old time or count out of its instructions.
function changedLine() {
  const l = Object.keys(KNOBS).filter((k) => KNOBS[k].kind !== 'via' && String(get(k)) !== String(KNOBS[k].def)).map((k) => `${KNOBS[k].name}: ${show(k, get(k))}`);
  return l.length ? `HE CHANGED THESE (they win over any time or number in your instructions): ${l.join('; ')}.` : '';
}

const names = () => Object.values(KNOBS).map((k) => `${k.name.replace(/^the /, '')}${k.options ? ` (${Object.keys(k.options).join(', ')})` : ''}`).join('; ');
module.exports = { names, KNOBS, DESKS, BY_FILE, TAGS, get, load, start, isTime, etClock, find, findDesk, readTime, readTimes, toMin, clock, deskSystem, tag, changedLine, _setDeps: (x) => { deps = x; mem.clear(); notes = {}; readAt = 0; } };
