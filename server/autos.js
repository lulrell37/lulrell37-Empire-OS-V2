// Standing orders (owner, 2026-12-23: "I want more of what I say to happen rather than having to recode everything… not
// just Ara, every persona. If I say something it should actually work instead of having to go back to code").
//
// "Every Friday at 6 tell me what sold", "check the Etsy orders every two hours and only tell me if there's a new one",
// "when I say good night, turn the news off and read me tomorrow": each used to be a new cron and a code job. Now he says it
// to any persona and it is saved here. At its time that persona gets a real turn with his order and ALL of its tags, so
// anything a persona can do when he asks, it can do by itself on a schedule, or whenever he says his phrase.
//
//   [AUTO_SET: title | when | what to do | persona?]   when = "every day 8am", "weekdays 7:30am and 5pm", "mon, thu 9am",
//        "every 2 hours 9am-9pm", "monthly on the 1st 9am", "once tomorrow 3pm", "when I say good night"
//   [AUTOS]  [AUTO_CHANGE: number or title | when/what=...]  [AUTO_STOP: number or title]  [AUTO_RUN: number or title]
//
// It is HIS order, so the gates that act only on his words let it through (ownerWords can't see that; `hisOrder` hands them his
// words), except what must never happen while he isn't there (BLOCK): a trade or trading switch, shipping or restarting code,
// and making more standing orders. Email, posts, purchases and deletes still stop at his OK like any turn that isn't his
// direct message. A run whose condition isn't met answers NOTHING and he hears nothing. Each time runs once (saved before it
// starts), a failed run is tried once more, then A.R.A. tells him. Switch `autos`; AUTOS=off. Failures log "automations
// failed: why". State app_settings.autos. node server/scripts/test-say-it.js
const { AsyncLocalStorage } = require('async_hooks');
const K = require('./knobs');
const als = new AsyncLocalStorage();
const TZ = 'America/New_York', KEY = 'autos', MAX = 60, MIN_EVERY = 10, LATE = 30, MAX_TEXT = 1200, MAX_FAILS = 2;
const enabled = () => process.env.AUTOS !== 'off';
let deps = null;
const D = () => deps || {
  now: () => Date.now(),
  getSetting: (...a) => require('./syncStore').getSetting(...a), setSetting: (...a) => require('./syncStore').setSetting(...a),
  run: (persona, text) => require('./routes/telegram').personaOutOfBand(persona, text, { quiet: QUIET }),
  isAway: (p) => require('./away').isAway(p),
  tell: (key, t) => require('./loud').tellAra(key, t),
  wants: (asked, context) => require('./intentJudge').orders('automation', asked, 'set up or change something that repeats, runs by itself at a set time, or happens whenever he says a certain phrase', { fallback: true, context }),
};
const QUIET = /^\W*NOTHING\W*$/i;
const NAMES = () => require('./personas').ROSTER;

// ---- when ---------------------------------------------------------------------------------------------------------
const DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function et(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, y: +p.year, m: +p.month, d: +p.day, wd: DAY.indexOf(p.weekday.toLowerCase()), min: +p.hour * 60 + +p.minute };
}
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
const TIME = /\b(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|\d{1,2}:\d{2}|noon|midnight)(?![\w:])/gi;

// Text -> { when } or { err }.
function parseWhen(input, now = Date.now()) {
  const raw = String(input || '').trim(), s = raw.toLowerCase().replace(/\s+/g, ' ');
  if (!s) return { err: 'no time or phrase was given' };
  let m = /^(?:when(?:ever)?|if|any ?time|every time) i(?: say| tell you| text| type)\s+(.+)$/.exec(s) || /^(?:phrase|say):\s*(.+)$/.exec(s);
  if (m) {
    const ph = [...new Set(m[1].split(/\s+or\s+|\//).map(norm).filter(Boolean))];
    if (!ph.length || ph.some((p) => p.length < 4)) return { err: 'that phrase is too short, it would go off by accident' };
    if (ph.some((p) => /^(yes|yeah|yep|okay|sure|stop|thanks|thank you|hello|what|please|do it|go ahead|send it|push it|cancel)$/.test(p))) return { err: 'that is something he says all the time, so it would go off by accident' };
    return { when: { kind: 'phrase', phrases: ph } };
  }
  const times = [...s.matchAll(TIME)].map((x) => K.readTime(x[1].replace(/\s+/g, '')));
  if (times.some((t) => !t)) return { err: `couldn't read the time in "${raw}"` };
  let days = null;
  if (/\bweekdays?\b|\bmonday (?:to|through|-) friday\b|\bmon-fri\b/.test(s)) days = [1, 2, 3, 4, 5];
  else if (/\bweekends?\b/.test(s)) days = [0, 6];
  else { const d = DAY.map((x, i) => (new RegExp(`\\b${x}(?:s|day|days|sday|sdays|nesday|nesdays|rsday|rsdays|urday|urdays|r|rs)?\\b`).test(s) ? i : -1)).filter((i) => i >= 0); if (d.length) days = d; }
  // "every 2 hours 9am-9pm"
  m = /\bevery\s+(?:(\d+|other|half)\s*(?:an\s+)?)?(minutes?|mins?|hours?|hrs?)\b/.exec(s);
  if (m || /\bhourly\b/.test(s)) {
    const n = !m || !m[1] ? 1 : m[1] === 'other' ? 2 : m[1] === 'half' ? 0.5 : +m[1], min = m && /^m/.test(m[2]) ? n : n * 60;
    if (min < MIN_EVERY) return { err: `the shortest is every ${MIN_EVERY} minutes` };
    if (min > 720) return { err: 'for longer than every 12 hours, use a time of day' };
    if (times.length && times.length !== 2) return { err: 'give the hours it runs as two times, like 9 AM to 9 PM' };
    const [a, b] = times.length ? times.map(K.toMin) : [8 * 60, 22 * 60], end = b === 0 ? 1440 : b;
    if (end <= a) return { err: 'the end of the window has to be later the same day' };
    return { when: { kind: 'every', min, from: a, to: end, days } };
  }
  const uniq = [...new Set(times)].sort();
  // "once tomorrow 3pm", "on Dec 28 at noon"
  const dated = /\b(once|tomorrow|today|tonight|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2})\b/.test(s) && !/\b(every|each|daily|weekly|monthly)\b/.test(s);
  if (dated) {
    if (uniq.length !== 1) return { err: 'a one-time order needs a day and one time, like "once tomorrow 3 PM"' };
    const t = et(now), w = require('./when').parseWhen(s.replace(/\bonce\b/, ''), t);
    const day = w ? `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}` : K.toMin(uniq[0]) > t.min ? t.date : null;
    const at = day && require('./reminders').parseWhen(`${day} ${uniq[0]}`);
    if (!at) return { err: `couldn't read the day in "${raw}"` };
    if (at <= now) return { err: 'that time has already passed' };
    return { when: { kind: 'once', at } };
  }
  if (!uniq.length) return { err: 'it needs a time of day with AM or PM' };
  if (uniq.length > 8) return { err: 'at most 8 times a day' };
  m = /\b(?:monthly|every month|each month|of (?:the|every|each) month|the (?:last day|\d{1,2}(?:st|nd|rd|th)))\b/.test(s);
  if (m) {
    const n = /\blast day\b/.test(s) ? 31 : +((/\b(\d{1,2})(?:st|nd|rd|th)\b/.exec(s) || [])[1] || 1);
    if (n < 1 || n > 31) return { err: 'the day of the month has to be 1 to 31' };
    return { when: { kind: 'times', times: uniq, dom: n } };
  }
  if (!days && !/\b(every ?day|each day|daily|every|nightly|morning|night|evening)\b/.test(s)) return { err: 'say how often: every day, weekdays, Fridays, or once with a day' };
  return { when: { kind: 'times', times: uniq, days } };
}
const dayWords = (d) => (!d || d.length === 7 ? 'every day' : d.join() === '1,2,3,4,5' ? 'every weekday' : d.join() === '0,6' ? 'every weekend day' : `every ${d.map((i) => DAY_NAME[i]).join(' and ')}`);
const hm = (n) => (n >= 1440 ? 'midnight' : K.clock(`${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`));
function whenText(w) {
  if (w.kind === 'phrase') return `whenever he says "${w.phrases.join('" or "')}"`;
  if (w.kind === 'once') return `once, ${require('./reminders').whenLabel(w.at)} ET`;
  if (w.kind === 'every') return `every ${w.min % 60 ? `${w.min} minutes` : w.min === 60 ? 'hour' : `${w.min / 60} hours`}, ${hm(w.from)} to ${hm(w.to)} ET${w.days ? `, ${dayWords(w.days)}` : ''}`;
  return `${w.dom ? (w.dom >= 31 ? 'the last day of every month' : `day ${w.dom} of every month`) : dayWords(w.days)} at ${w.times.map(K.clock).join(', ')} ET`;
}
// The slot that is due now and hasn't run, else null. A slot missed by more than LATE minutes (the server was down) lapses.
function due(a, now = Date.now()) {
  const w = a.when; if (a.off || w.kind === 'phrase') return null;
  if (w.kind === 'once') return now >= w.at && !a.slot ? `once ${w.at}` : null;
  const t = et(now);
  if (w.days && !w.days.includes(t.wd)) return null;
  if (w.dom && t.d !== Math.min(w.dom, lastDay(t.y, t.m))) return null;
  const starts = w.kind === 'every' ? (t.min >= w.from && t.min <= w.to ? [w.from + Math.floor((t.min - w.from) / w.min) * w.min] : []) : w.times.map(K.toMin);
  const at = starts.filter((x) => t.min >= x && t.min - x < Math.min(LATE, w.min || LATE)).pop(); if (at == null) return null;
  if (now - (t.min - at) * 60000 < a.since - 59000) return null; // set or changed after this slot: it starts with the next one
  const slot = `${t.date} ${at}`; return slot === a.slot ? null : slot;
}

// ---- state --------------------------------------------------------------------------------------------------------
async function load() { const raw = await D().getSetting(KEY, ''); const v = raw ? JSON.parse(raw) : {}; return { seq: v.seq || 0, list: Array.isArray(v.list) ? v.list : [] }; }
let chain = Promise.resolve();
function update(fn) { const p = chain.then(async () => { const s = await load(), out = await fn(s); await D().setSetting(KEY, JSON.stringify(s)); return out; }); chain = p.catch(() => {}); return p; }
const patch = (id, o) => update((s) => { const a = s.list.find((x) => x.id === id); if (a) Object.assign(a, typeof o === 'function' ? o(a) : o); return a; });
function findOne(list, words) {
  const q = norm(String(words || '').replace(/^#/, '')); if (!q) return { err: 'say which one, by number or title' };
  const n = /^(?:number |no )?(\d+)$/.exec(q); if (n) { const a = list.find((x) => x.id === +n[1]); return a ? { a } : { err: `there is no number ${n[1]}` }; }
  const w = q.split(' ').filter((x) => !['the', 'my', 'a'].includes(x)), hit = list.filter((x) => { const b = ` ${norm(x.title)} `; return w.every((y) => b.includes(` ${y} `)); });
  return hit.length === 1 ? { a: hit[0] } : { err: hit.length ? `that fits ${hit.map((x) => `#${x.id} "${x.title}"`).join(' and ')}` : `nothing is called "${words}"` };
}
const line = (a) => `#${a.id} "${a.title}" (${(NAMES()[a.persona] || {}).name || a.persona}): ${whenText(a.when)}: ${a.what}${a.last ? ` [last ran ${require('./reminders').whenLabel(a.last)}${a.lastErr ? `, FAILED: ${a.lastErr}` : ''}]` : ''}`;

// ---- running ------------------------------------------------------------------------------------------------------
const HEAD = '[SENT ON YOUR OWN — his standing order';
const prompt = (a) => `${HEAD} #${a.id} "${a.title}", which he set for ${whenText(a.when)}. He did not just write to you. Do it now, for real, with your tags, and send him the result itself: no "on it", no mention of a schedule. If it says to tell him only when something is so, look first, and if it isn't so reply with exactly NOTHING. If you could not do it, say what stopped you. His order:]\n${a.what}`;
const running = () => { const a = als.getStore(); return a && Date.now() - a.at < 60 * 60000 ? a : null; }; // a timer started inside a run isn't "inside" it for good
// The gates ask "what did he say?". Inside one of his standing orders the answer is the order.
const hisOrder = (asked) => { const a = running(); return a && String(asked || '').startsWith(HEAD) ? a.what : asked; };
const BLOCK = /^(TRADE_(?!POSITIONS|CHART|STATS|SCAN|RETESTS$).*|TRADING_ON|TRADING_OFF|MOVE_STOP|MOVE_TP|TALON_RUN|TALON_STRATEGY|PAPER_TEST_START|PAPER_TEST_END|WORKER_SHIP|ARA_JOB_SHIP|BUILD_MERGE|BUILD_REQUEST|NEED_FEATURE|REDEPLOY|AUTO_SET|AUTO_CHANGE|AUTO_STOP|AUTO_RUN|SET_RULE|DROP_RULE|SET_MONEY|BLESSED_SHOP|GROK_LOGIN|ETSY_KEY|PRINTIFY_KEY|SHOPIFY_KEY|BOT_TOKEN)$/;
const TALK = /^(SWITCH_ON)$/;
function blocked(name, arg = '') {
  const a = running(); if (!a) return '';
  if (BLOCK.test(name) || (TALK.test(name) && /\b(trad|talon|gold|bitcoin|btc|nasdaq|forex|euro?|pound|yen|gbp|usd|xau|all|everything)/i.test(arg))) return `${name}: NOT run. This is his standing order #${a.id} going off by itself, and trades, turning trading on or off, shipping code and new standing orders only happen when he is there to say it. Tell him that part needs him.`;
  return '';
}
async function runOne(a, slot) {
  try {
    if (a.when.kind !== 'once' && await D().isAway(a.persona).catch(() => false)) return { skipped: 'away' };
    const ok = await als.run({ id: a.id, what: a.what, at: Date.now() }, () => D().run(a.persona, prompt(a)));
    if (ok === false) throw new Error('no Telegram bot could send it');
    await patch(a.id, { last: D().now(), fails: 0, lastErr: '' });
    if (a.when.kind === 'once') await update((s) => { s.list = s.list.filter((x) => x.id !== a.id); });
    return { ran: true };
  } catch (e) {
    const why = String(e.message || e).slice(0, 200), fails = (a.fails || 0) + 1; console.error(`automations failed: #${a.id} ${a.title}: ${why}`);
    if (fails < MAX_FAILS) { await patch(a.id, (x) => ({ fails, lastErr: why, slot: x.slot === slot ? a.slot || '' : x.slot })); return { retry: true }; } // the slot is given back: once more on the next minute
    await patch(a.id, { fails: 0, lastErr: why, last: D().now(), ...(a.when.kind === 'once' ? { off: true } : {}) });
    await D().tell(`auto-${a.id}`, `Your standing order "${a.title}" didn't run (${why}). ${a.when.kind === 'once' ? 'It was a one-time order: tell me and I\'ll run it again.' : 'It goes again at its next time.'}`);
    return { failed: why };
  }
}
async function tick(now = D().now()) {
  if (!enabled()) return { skipped: 'AUTOS=off' };
  const list = (await load()).list.map((a) => [a, due(a, now)]).filter((x) => x[1]); if (!list.length) return { ran: 0 };
  // Saved as run before anything starts, so a restart or a late tick never does one twice.
  const mine = await update((s) => list.filter(([a, slot]) => { const x = s.list.find((y) => y.id === a.id); if (!x || x.slot === slot || x.off) return false; x.slot = slot; return true; }));
  let ran = 0; for (const [a, slot] of mine) if ((await runOne(a, slot)).ran) ran++; // one after another: a small machine
  return { ran };
}

// ---- his phrases ------------------------------------------------------------------------------------------------------
// He said one of his phrases to the persona he taught it to: the message now carries what he said it means.
async function expand(persona, userText) {
  if (!enabled() || running()) return userText;
  const said = require('./ownerWords').own(userText); if (!said || said.length > 200) return userText;
  const names = Object.entries(NAMES()).flatMap(([id, r]) => [id, norm(r.name).replace(/ /g, '')]);
  const words = norm(said.replace(/\b((?:[A-Za-z]\.){2,})/g, (x) => x.replace(/\./g, ''))).split(' ').filter((w) => !names.includes(w)).join(' ').replace(/^(?:hey|ok|okay|yo)\s+/, '').replace(/\s+(?:please|now)$/, '');
  let list; try { if (!(await require('./switches').isOn('autos').catch(() => true))) return userText; list = (await load()).list; } catch (e) { console.error(`automations failed: phrases: ${e.message}`); return userText; }
  const a = list.find((x) => !x.off && x.persona === persona && x.when.kind === 'phrase' && x.when.phrases.includes(words)); if (!a) return userText;
  patch(a.id, { last: D().now() }).catch(() => {});
  return `${userText}\n(By that I mean, as I told you before: ${a.what})`;
}

// ---- the tags ---------------------------------------------------------------------------------------------------------
const TAGS = new Set(['AUTO_SET', 'AUTOS', 'AUTO_CHANGE', 'AUTO_STOP', 'AUTO_RUN']);
const who = (x) => { const q = norm(x).replace(/ /g, ''); return Object.keys(NAMES()).find((id) => id === q || norm(NAMES()[id].name).replace(/ /g, '') === q) || null; };
const clean = (x) => String(x || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
async function tag(name, arg, { asked = '', persona = 'ara', convo = '' } = {}) {
  if (name === 'AUTOS') { const { list } = await load(); return `AUTOS: ${list.length ? `his standing orders:\n${list.map(line).join('\n')}` : 'he has no standing orders yet.'}${(await require('./switches').isOn('autos').catch(() => true)) ? '' : '\nThey are all switched OFF right now ([SWITCH_ON: standing orders]).'}`; }
  if (!enabled()) return `${name}: standing orders are turned off on the server (AUTOS=off). NOTHING was saved.`;
  if (!require('./ownerWords').own(asked)) return `${name}: NOTHING was saved, only his own message sets or changes a standing order.`;
  const p = String(arg || '').split('|').map(clean);
  if (name === 'AUTO_SET') {
    const [title, when, what, to] = p, id = to ? who(to) : persona;
    if (!title || !when || !what) return 'AUTO_SET: NOT saved. It needs [AUTO_SET: title | when | what to do].';
    if (!id) return `AUTO_SET: NOT saved, no persona called "${to}".`;
    if (what.length > MAX_TEXT) return `AUTO_SET: NOT saved, the order is ${what.length} characters (${MAX_TEXT} at most).`;
    const w = parseWhen(when, D().now()); if (w.err) return `AUTO_SET: NOT saved: ${w.err}. Fix the "when" and emit it again; ask him only if he didn't say.`;
    if (!(await D().wants(asked, String(convo).split('\n').slice(-6).join('\n').slice(-1500)))) return 'AUTO_SET: NOT saved, he did not ask for something that repeats or runs by itself. Do what he asked now. If you think he would want it regularly, offer it in one line.';
    return update((s) => {
      const same = s.list.find((x) => norm(x.title) === norm(title) && x.persona === id), taken = w.when.kind === 'phrase' && s.list.find((x) => x !== same && x.persona === id && x.when.kind === 'phrase' && x.when.phrases.some((y) => w.when.phrases.includes(y)));
      if (taken) return `AUTO_SET: NOT saved, that phrase already means #${taken.id} "${taken.title}". Change that one with [AUTO_CHANGE].`;
      if (!same && s.list.length >= MAX) return `AUTO_SET: NOT saved, he already has ${MAX}. [AUTO_STOP] one first.`;
      const a = same || { id: ++s.seq }; Object.assign(a, { persona: id, title, when: w.when, what, since: D().now(), slot: '', fails: 0, off: false }); if (!same) s.list.push(a);
      return `AUTO_SET: ✓ ${same ? 'changed' : 'saved'}, ${line(a)}\nIt is live now, no code needed. Tell him when it runs and what it will do, in your own words.${/\b(buy|sell|trade|trading on|email|send .* to|post|publish|order|delete)\b/i.test(what) ? ' If it emails, posts, buys or deletes, he still gets asked each time; trades never run from it.' : ''}`;
    });
  }
  const f = findOne((await load()).list, p[0]); if (f.err) return `${name}: ${f.err}. NOTHING changed.\n${await tag('AUTOS')}`;
  if (name === 'AUTO_STOP') { await update((s) => { s.list = s.list.filter((x) => x.id !== f.a.id); }); return `AUTO_STOP: ✓ gone for good: ${line(f.a)}`; }
  if (name === 'AUTO_RUN') { runOne({ ...f.a, when: f.a.when.kind === 'once' ? { kind: 'times', times: [] } : f.a.when }, 'now').catch((e) => console.error(`automations failed: run now: ${e.message}`)); return `AUTO_RUN: ✓ "${f.a.title}" is running now; its result comes as its own message from ${(NAMES()[f.a.persona] || {}).name}.`; }
  const o = {}; for (const x of p.slice(1)) { const m = /^(when|what|title|persona)\s*=\s*(.+)$/i.exec(x); if (!m) return `AUTO_CHANGE: couldn't read "${x}". NOTHING changed. Use [AUTO_CHANGE: ${f.a.id} | when=... | what=...].`; o[m[1].toLowerCase()] = m[2].trim(); }
  if (!Object.keys(o).length) return 'AUTO_CHANGE: say what changes: when=, what=, title= or persona=. NOTHING changed.';
  if (o.when) { const w = parseWhen(o.when, D().now()); if (w.err) return `AUTO_CHANGE: ${w.err}. NOTHING changed.`; o.when = w.when; o.since = D().now(); o.slot = ''; o.off = false; }
  if (o.persona && !(o.persona = who(o.persona))) return 'AUTO_CHANGE: no such persona. NOTHING changed.';
  if (o.what && o.what.length > MAX_TEXT) return `AUTO_CHANGE: too long (${MAX_TEXT} characters at most). NOTHING changed.`;
  return `AUTO_CHANGE: ✓ ${line(await patch(f.a.id, o))}`;
}

// ---- what every persona is told ---------------------------------------------------------------------------------------------
const TOOLS = `[HE SAYS IT, IT HAPPENS: Mr. Burrus should never need new code for how things run. When he wants something different, use the first of these that fits, in this same reply:
 1. A tag you already have that does it.
 2. [SETTING: name | new value] for how many, how often, what time, how fast or which place ("two idea cards a day", "night report at 10 PM", "talk faster"). These are the settings, use the name as written: ${K.names()}. A rule or note never changes one of these numbers or times, only this tag does. [SETTINGS] shows what each is now; "default" puts it back.
 3. [DESK_NOTE: desk | how he wants it, his words] for how something that comes on its own is written: the news briefs, morning brief, book reports, scripts, stock picks, market updates, outreach emails and the rest ("the news should only be markets and Maryland"). "clear" undoes it.
 4. [AUTO_SET: title | when | what to do | persona] for anything that repeats, runs at a set time, or happens when he says a phrase. when: "every day 8am", "weekdays 7:30am", "mon, thu 9am", "every 2 hours 9am-9pm", "monthly on the 1st 9am", "once tomorrow 3pm", "when I say good night". what to do = the full order with everything it needs, as if he were saying it to that persona then; for "only tell me if", write that in. Persona only when it isn't you. [AUTOS] lists them, [AUTO_CHANGE: number | when=... | what=...], [AUTO_STOP: number], [AUTO_RUN: number]. A plain "remind me" stays a reminder.
 5. [SET_RULE] for how you or the team talk and behave.
 6. Only when none of those can do it: [NEED_FEATURE]. Never tell him something needs code, or that you can't, before you've been through 1 to 5.
All of these are only on his own message, and it is only done when the receipt has a ✓.]`;
async function block(persona) {
  if (!enabled()) return '';
  await K.load().catch(() => {});
  let list = []; try { list = (await load()).list; } catch (e) { return `${TOOLS}\n(His standing orders couldn't be read just now: ${e.message}.)`; }
  const mine = ['ara', 'jarvis'].includes(persona) ? list : list.filter((a) => a.persona === persona);
  return `${TOOLS}\n${K.changedLine()}${mine.length ? `\nHIS STANDING ORDERS ${mine === list ? '(everyone\'s)' : 'WITH YOU'}, they run by themselves:\n${mine.map((a) => line(a).slice(0, 260)).join('\n')}` : ''}`;
}

module.exports = { TAGS, tag, tick, due, parseWhen, whenText, expand, hisOrder, blocked, running, block, TOOLS, prompt, HEAD, QUIET, enabled, _setDeps: (x) => { deps = x; } };
