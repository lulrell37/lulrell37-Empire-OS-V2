// Every loop has a spoken on/off switch (owner, 2026-11-26: "everything should have a
// verbal on or off switch if I say"). Each desk, cron and fan-out has a name here;
// [SWITCH_OFF: name] / [SWITCH_ON: name] (A.R.A. and J.A.R.V.I.S. only, on his own message) flip
// app_settings `switch_<key>` and the loop checks isOn(key) before every run
// (`schedule` in index.js, the W.I.R.E. fan-out in newsWire.js). It stays where he put
// it, restarts included, until he says otherwise. T.A.L.O.N.'s trading switch is the
// same one (server/talonSwitch.js: it also blocks every automatic order).
// The env kill switches (`NEWS_WIRE=off` …) are still there for the deployment;
// this is his. Switching something off is never silent: the receipt names it, and
// [SWITCHES] lists what's off. node server/scripts/test-switches.js.
const { getSetting, setSetting } = require('./syncStore');

// key: [what he'd call it, words he might use]
const SWITCHES = {
  trading: ['T.A.L.O.N.\'s trading (all of it: setups, add-ons, quick scalps, re-entries, news trades, Nasdaq)', 'talon trading trades auto-trade autotrade'],
  gold: ['T.A.L.O.N.\'s gold trading (XAUUSD only)', 'gold xau xauusd trading'],
  bitcoin: ['T.A.L.O.N.\'s Bitcoin trading (BTCUSD only)', 'bitcoin btc btcusd crypto trading'],
  nasdaq: ['T.A.L.O.N.\'s Nasdaq trading (NAS100 only)', 'nasdaq nas100 us100 index trading'],
  eurusd: ['T.A.L.O.N.\'s EUR/USD trading', 'eurusd eur/usd euro fiber trading'],
  gbpusd: ['T.A.L.O.N.\'s GBP/USD trading', 'gbpusd gbp/usd pound cable sterling trading'],
  usdjpy: ['T.A.L.O.N.\'s USD/JPY trading', 'usdjpy usd/jpy yen trading'],
  talon_updates: ['T.A.L.O.N.\'s market updates (9:30, 12:30, 3:30, 6:30)', 'market updates talon updates'],
  trade_recap: ['the 9 PM trading recap', 'recap trade recap nightly recap'],
  news_wire: ['W.I.R.E.\'s news briefs', 'wire news briefs news desk'],
  breaking_x: ['W.I.R.E.\'s hourly X search', 'x search twitter grok hourly x check'],
  breaking_watch: ['W.I.R.E.\'s breaking-news alerts', 'breaking news alerts breaking watch'],
  econ_desk: ['W.I.R.E.\'s 8:30 economic data desk', 'econ economic data cpi jobs desk'],
  woke_read: ['W.O.K.E.\'s reads of the news', 'woke reads woke read'],
  woke_theory: ['W.O.K.E.\'s conspiracy theory of the day', 'conspiracy theory of the day daily theory woke theory theories'],
  woke_x: ['W.O.K.E.\'s X stories', 'x stories twitter woke x'],
  haven_checkup: ['H.A.V.E.N.\'s daily checkup (morning, evening and Sunday review)', 'haven checkup check in checkin daily checkup health checkup'],
  haven_health: ['H.A.V.E.N.\'s health news', 'haven health news health alerts'],
  aisha_politics: ['A.I.S.H.A.\'s politics breakdowns', 'aisha politics political breakdown politics news'],
  stock_desk: ['A.T.L.A.S.\'s stock picks', 'atlas stocks stock picks stock desk'],
  auto_atlas: ['A.T.L.A.S.\'s money review', 'atlas review money review auto atlas'],
  etsy: ['Etsy shop sync (Noir Zodiac Co. sales and token refresh)', 'etsy shop noir zodiac sales'],
  money_watch: ['A.T.L.A.S.\'s money watch (Gmail money in/out and the daily report)', 'money watch money report spending'],
  book_reports: ['S.T.E.P.H.A.N.I.E.\'s daily book report', 'book report book reports daily book books reading stephanie book'],
  idea_cards: ['S.T.E.P.H.A.N.I.E.\'s key-idea cards (one short key idea at a time, a few a day)', 'idea cards idea card key ideas key idea cards ideas stephanie cards flash cards'],
  stephanie_quiz: ['S.T.E.P.H.A.N.I.E.\'s multiplication questions', 'quiz multiplication math questions stephanie'],
  instagram_watch: ['S.E.L.E.N.E.\'s Instagram watch', 'instagram watch selene trends'],
  monday_scripts: ['S.C.R.I.B.E.\'s Monday scripts', 'monday scripts scribe scripts'],
  scout_signals: ['S.C.O.U.T.\'s lead finding', 'scout signals leads lead finding'],
  scout_outreach: ['S.C.O.U.T.\'s cold outreach emails', 'outreach cold email scout outreach'],
  site_desk: ['the website desk (S.C.O.U.T. + J.A.R.V.I.S. building sites for local businesses)', 'website desk site desk websites'],
  auto_clip: ['R.O.G.U.E.\'s auto clips', 'auto clips auto clip clips'],
  morning_brief: ['A.R.A.\'s morning brief', 'morning brief'],
  daily_briefing: ['the 5:10 AM daily briefing', 'daily briefing'],
  council: ['the morning council meeting', 'council meeting'],
  server_memory: ['the server pulling facts out of conversations for its own memory', 'server memory fact extraction memory extraction'],
  memory_mirror: ['search vectors for new memories (every 6 h)', 'memory vectors memory mirror'],
  memory_backfill: ['building the server\'s own memory from its saved conversations', 'memory backfill backfill memory build'],
  persona_boards: ['the live progress boards in each persona\'s Telegram chat', 'progress boards persona boards progress bars boards'],
  chat_backup: ['the nightly conversation backup to Drive', 'backup conversation backup chat backup'],
  tg_user: ['his personal Telegram in Empire City (messages coming into the game)', 'personal telegram my telegram telegram in the game telegram account'],
  voice_all: ['voice notes on everything a persona sends (not only replies)', 'voice voices voice notes speech spoken speak audio'],
  chat_logs: ['the daily chat logs in Drive (one note per persona)', 'chat logs chat log daily logs daily log drive logs'],
  auto_fix_live: ['auto fixes go live (a persona\'s empty-claim fix merges and redeploys on its own instead of waiting for his push)', 'auto fixes auto fix go live claim fixes repairs live'],

  annoyance_review: ['the live review when he sounds annoyed with a persona', 'annoyance review annoyed review live review frustration review'],
  ara_deep: ['A.R.A.\'s deep mode (deep questions answered on Claude with extended thinking)', 'deep mode ara deep deep thinking deep answers thinking mode'],
  ara_assistant_claude: ['A.R.A.\'s assistant work on Claude (calendar, email, tasks, reminders, notes, orders and lookups answered on Claude instead of Grok)', 'assistant on claude ara assistant assistant work claude assistant assistant mode'],
  fix_verify: ['proving every shipped fix live (a silent replay of what failed)', 'fix verify verification fix verification prove fixes replay'],

  integration_check: ['the integration check before a ship (a worker tests the combined branches)', 'integration check integration ship check combined check'],
  worker_auto_rerun: ['failed code jobs rerunning themselves until they are done', 'auto rerun auto re run rerun failed jobs retry failed jobs automatic rerun worker auto rerun'],
  worker_ponytail: ['the Ponytail plugin on code workers (writes less code; only runs if it passed the security scan)', 'ponytail worker ponytail plugin ponytail'],
  worker_unslop: ['the Unslop plugin on front-end / website code workers (only runs if it passed the security scan)', 'unslop worker unslop plugin unslop'],
  worker_egm: ['the Elephant-Goldfish design-then-review flow on big code workers (only runs if it passed the security scan)', 'egm elephant goldfish worker egm plugin egm'],
  gap_audit: ['the weekly Sunday code gap audit', 'gap audit code audit weekly audit sunday audit code gaps'],
  jarvis_nightly: ['J.A.R.V.I.S.\'s 9 PM status report (what finished, what\'s waiting to ship, what\'s running)', 'jarvis report status report build report 9 pm report jarvis nightly'],
  nightly_review: ['the nightly review of every chat (fixes what he had to repeat)', 'nightly review chat review nightly fixes'],
  day_nudge: ['A.R.A.\'s day nudges (11, 3, 7)', 'day nudges nudge'],
  nudges: ['the 30-minute nudges', 'nudges reminders nudge cycle'],
  word_reminder: ['the word / verse reminders', 'word of the day verse word reminder'],
  reminders: ['his reminders', 'reminders'],
  open_threads: ['the Open Threads tracker', 'open threads'],
  owner_profile: ['the "How Mr. Burrus works" profile updates', 'profile owner profile'],
  build_poll: ['build-job alerts', 'build poll build alerts'],
  sentinel: ['the sentinel (alerts when something breaks)', 'sentinel health alerts'],
};

let deps = null;
const d = () => deps || { getSetting, setSetting };

// One market of T.A.L.O.N.'s (server/talonSwitch.js talon_halt_markets).
const MARKET_KEYS = { gold: 'XAUUSD', bitcoin: 'BTCUSD', nasdaq: 'NAS100', eurusd: 'EURUSD', gbpusd: 'GBPUSD', usdjpy: 'USDJPY' };
// Off until he says so (an opt-in, not a loop that runs by default).
const DEFAULT_OFF = new Set(['auto_fix_live']);
async function isOn(key) {
  if (key === 'trading') return !(await require('./talonSwitch').isHalted());
  if (MARKET_KEYS[key]) return !(await require('./talonSwitch').marketHalted(MARKET_KEYS[key]));
  try {
    const v = String(await d().getSetting(`switch_${key}`, DEFAULT_OFF.has(key) ? 'off' : 'on'));
    return DEFAULT_OFF.has(key) ? v === 'on' : v !== 'off';
  } catch { return !DEFAULT_OFF.has(key); } // unreadable → run (an opt-in stays off)
}

// The keys a phrase names ("the stock picks", "atlas", "all"). Exact key/name first.
function match(phrase) {
  const p = String(phrase || '').toLowerCase().replace(/[^\w\s.'-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!p) return [];
  if (/^(all|everything|every ?thing|all of (it|them)|all loops|all desks)$/.test(p)) return Object.keys(SWITCHES).filter((k) => !['sentinel', 'reminders', 'auto_fix_live'].includes(k));
  if (SWITCHES[p.replace(/ /g, '_')]) return [p.replace(/ /g, '_')];
  // "everything on the progress board" / "all the stock picks" names ONE place, not the whole Empire
  // (owner, 2026-12-18). A scope that names a switch narrows to it; anything else matches nothing here,
  // and tag() asks rather than reading the all-word alone as everything.
  const sc = scopeOf(p);
  if (sc) return sc.except ? [] : scopeKeys(sc.target).keys;
  const { keys, score } = scored(p);
  return score >= 0.5 ? keys : [];
}

// Best-scoring switches for a phrase: the share of its words found in a switch's key, name and aliases.
function scored(p, stop = /\b(the|his|her|my|off|on|switch|turn|stop|start|please)\b/g, { talon = true } = {}) {
  const words = p.replace(stop, ' ').split(/\s+/).filter((w) => w.length > 2);
  let best = []; let bestScore = 0;
  for (const [k, [name, alias]] of Object.entries(SWITCHES)) {
    const hay = `${k.replace(/_/g, ' ')} ${name} ${alias}`.toLowerCase().replace(/\./g, '');
    const score = words.filter((w) => hay.includes(w.replace(/\./g, ''))).length / Math.max(words.length, 1);
    if (score > bestScore) { best = [k]; bestScore = score; } else if (score === bestScore && score > 0) best.push(k);
  }
  // "Talon" alone is all of his trading, not one market of it.
  if (talon && best.length > 1 && best.includes('trading') && !require('./talonSwitch').marketsIn(p).length) return { keys: ['trading'], score: bestScore };
  return { keys: best, score: bestScore };
}

// ── "Everything ON / IN <one place>" (owner, 2026-12-18) ─────────────────────
// 7:26 PM ET he said "A.R.A., stop everything running on your progress board." She sent
// [SWITCH_OFF: all], the all-word passed, and every switch went off, T.A.L.O.N.'s trading included.
// An all-word followed by "on / in / from / at / of <place>" (or "all the <place>") is scoped to that
// place; "everything except / but <X>" is everything minus X. A bare "stop everything" / "turn it all
// off" has no place and still means every switch but the sentinel, reminders and auto fixes going live.
const ALLW = '(?:all|everything|every ?thing|every single thing)';
const AFTER = '(?:\\s+(?:that\'?s|that is|which is|currently|still|you(?:\'?ve| have)? got))?(?:\\s+(?:running|going on|going|happening|showing|queued|working|active|live|listed|on there|up))?';
const SCOPE_RE = new RegExp(`\\b${ALLW}${AFTER}(?:\\s+(?:back\\s+)?(?:off|on|down|up))?\\s+(?:on|in|inside|from|at|under|for|of|within)\\s+(.+)`, 'i');
const ALL_THE_RE = new RegExp(`\\b(?:all|every one)\\s+(?:of\\s+)?(?:the|your|his|her|my|our)\\s+(.+)`, 'i');
// "everything T.A.L.O.N. is doing" / "everything you're running": that persona's (or your own) work.
const DOING_RE = new RegExp(`\\b${ALLW}\\s+(?:that\\s+)?((?:[\\w.'-]+\\s+){0,3}?)(?:is|are|has|have|was|were|'s|'re|'ve)?\\s*(?:been\\s+)?(?:doing|running|working on|got going|got running|started|kicked off)\\b`, 'i');
const EXCEPT_RE = new RegExp(`\\b${ALLW}(?:\\s+(?:back\\s+)?(?:off|on|down))?\\s*,?\\s+(?:except(?:\\s+for)?|but not|but (?:leave|keep)|save for|other than|besides|apart from|aside from)\\s+(.+)`, 'i');
// Filler that names no place ("all of it", "everything on now", "everything for me").
const FILLER = /\b(the|a|an|your|my|his|her|our|their|its|it|them|this|that|these|those|of|stuff|things?|everything|all|now|right|again|today|tonight|please|for|me|you|us|him|back|off|on|up|down|just|too|as|well|at|once|currently|running|going|loops?|desks?|switch(?:es)?|ones?|time|way|turn|stop|start|so|then|okay|ok|\d+\w*|minutes?|mins?|hours?|hrs?|seconds?|secs?|a bit|a while|while|tomorrow|week|night|day|moment|second|leave|keep|alone)\b/g;
const cutClause = (t) => String(t || '').split(/[.!?;:](?=\s|$)|\n|,\s*(?:and|but|then|so)\b|\s(?:and|but|then|so|because|until|while|before|after|cause)\s/i)[0].trim();
const hasPlace = (t) => !!String(t || '').toLowerCase().replace(/[^\w\s'-]/g, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
// The place his all-word is limited to, or null when it isn't limited (a true "everything").
function scopeOf(text) {
  const t = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/^\s*>.*$/gm, ' ').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ');
  const ex = EXCEPT_RE.exec(t);
  if (ex) { const target = cutClause(ex[1]); if (hasPlace(target)) return { except: true, target }; }
  for (const re of [SCOPE_RE, ALL_THE_RE]) {
    const m = re.exec(t);
    if (!m) continue;
    const target = cutClause(m[1]);
    if (hasPlace(target)) return { except: false, target, board: BOARD_RE.test(target) };
  }
  const dm = DOING_RE.exec(t);
  if (dm) {
    const who = cutClause(dm[1]).replace(/'(?:s|re|ve)$/i, '').trim();
    // The work itself, on the board of whoever is doing it (him = "you").
    if (!who || /^(?:you|u|ya)$/i.test(who)) return { except: false, target: 'your progress board', board: true, doing: true };
    // Another persona's work is that persona's own switches ("everything T.A.L.O.N. is doing" = his trading).
    if (personaIn(who)) return { except: false, target: who, board: false };
  }
  return null;
}
const personaIn = (text) => {
  try {
    const R = require('./personas').ROSTER;
    const t = ` ${String(text).toLowerCase().replace(/\./g, '').replace(/'s\b/g, '').replace(/[^\w\s]/g, ' ')} `;
    for (const [id, v] of Object.entries(R)) {
      const n = String(v.name || '').toLowerCase().replace(/\./g, '');
      if ((n.length > 2 && t.includes(` ${n} `)) || t.includes(` ${n}s `) || t.includes(` ${id} `) || t.includes(` ${id}s `)) return id;
    }
  } catch { /* no roster */ }
  return '';
};
// A live job board (what is RUNNING on it), not the board's own on/off switch.
const BOARD_RE = /\b(?:progress|job|jobs|status|work|worker|live)\s*(?:boards?|bars?|strip|list)\b|\bboards?\b/i;
// The switch(es) a scope names: every word of it has to fit (a loose half-match is how "group chat"
// would land on the chat logs); 1 = narrow to it, more = ask which, none = ask.
function scopeKeys(target) {
  const p = String(target || '').toLowerCase().replace(/[^\w\s.'-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (SWITCHES[p.replace(/ /g, '_')]) return { keys: [p.replace(/ /g, '_')], score: 1 };
  const words = p.replace(/'s\b/g, '').replace(/[.']/g, '').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  if (!words) return { keys: [], score: 0 };
  const r = scored(words, /$^/g, { talon: !/\bnews\b/.test(words) });
  // Several switches share the place's words: T.A.L.O.N.'s trading only when the place is about trading
  // ("everything in the news" is the news desks, not his news trades).
  if (r.score >= 0.99 && r.keys.length > 1 && !/\b(?:talon|trad\w*|markets?)\b/.test(words)) r.keys = r.keys.filter((x) => x !== 'trading' && !MARKET_KEYS[x]);
  // The sentinel, reminders and auto fixes going live only when the place names that one switch.
  if (r.keys.length > 1) r.keys = r.keys.filter((x) => !['sentinel', 'reminders', 'auto_fix_live'].includes(x));
  return r.score >= 0.99 && r.keys.length ? r : { keys: [], score: r.score, near: r.score >= 0.5 ? r.keys : [] };
}

// The running jobs on a persona's progress board (what he sees there), stopped one by one through the
// same paths as the board's own Stop buttons. J.A.R.V.I.S.'s board is the worker board (his code / browse
// jobs and the persona jobs it carries); anyone else's is their persona board (or, with persona boards
// off, the jobs that persona is doing and the hand-offs it is waiting on).
async function stopBoard(persona, target = '') {
  if (d().stopBoard) return d().stopBoard(persona, target);
  const J = require('./jobProgress');
  await J.load();
  const who = personaIn(target) || String(persona || '').toLowerCase();
  const stopped = [];
  if (who === 'jarvis') {
    const W = require('./workers');
    await W.list();
    for (const b of W.boardButtons()) {
      const [, kind, id] = String(b.data).split(':');
      if (kind === 'w') { const r = await W.stopById(id); if (r.ok) stopped.push(`"${r.w.title}"`); }
      else { const j = J.cancel(id, 'owner (stop everything on the board)'); if (j) stopped.push(`${J.personaName(j.persona)}'s "${j.title}"`); }
    }
    return { who, stopped };
  }
  const PB = require('./personaBoards');
  let shown;
  if (PB.enabled()) { const { mine, waiting } = PB.jobsFor(PB.boardBot(who) || who); shown = [...mine, ...waiting]; }
  else shown = J.shown().filter((j) => j.persona === who || (j.kind === 'handoff' && j.from === who));
  for (const j of shown) {
    const c = J.cancel(j.id, 'owner (stop everything on the board)');
    if (c) stopped.push(`#${c.id} ${J.personaName(c.persona)}'s "${c.title}"`);
  }
  return { who, stopped };
}

// Did HIS own words mean "all"? (owner, 2026-12-04: a bare "stop" had switched everything off.) Judged by meaning
// (2026-12-11, no phrase lists): one cheap model call says whether he meant every switch / everyone / the whole team rather
// than one thing. Used by SWITCH_OFF: all, AWAY: all and HOLD: all. Model out = the old literal check (an all-word that isn't
// negated), so "turn everything off" still stops everything and a bare "stop" still stops one thing.
const ALL_WORDS = /\b(?:all|everything|every ?thing|every single thing|every one|everyone|everybody|the whole (?:team|empire)|the entire (?:team|empire))\b/i;
const NEGATED_ALL = /\b(?:not|don'?t|do not|never|except|but not)\s+(?:(?:turn|switch|stop|shut|turning|switching|stopping)\s+)?(?:off\s+|on\s+)?(?:all|everything|every ?thing)\b/i;
const saysAllLiteral = (asked) => {
  const t = String(asked || '').replace(/```[\s\S]*?```/g, ' ').replace(/^\s*>.*$/gm, ' ').replace(/"[^"\n]*"|“[^”\n]*”/g, ' ');
  return ALL_WORDS.test(t) && !NEGATED_ALL.test(t);
};
const ALL_SYSTEM = () => `You read ONE message Mr. Burrus sent his AI team. Decide whether what he is telling them to do (stop, switch off, pause, hold, go quiet, or turn on) is meant for EVERYTHING / EVERYONE: every switch, loop and desk, or the whole team. A bare "stop", "stop that", "stop it", or a stop aimed at one thing, one persona or whatever just spoke is NOT everything. "Everything on / in / running on <one place>" (a progress board, a desk, a chat, one feature) is that place only, NOT everything. ${require('./intentJudge').COMMON}\nAnswer exactly one word: YES (he means everything / everyone) or NO.`;
async function saysAll(asked) {
  const J = require('./intentJudge');
  const t = J.his(asked);
  if (!t) return false;
  const v = await J.choose('all or one', ALL_SYSTEM(), `His message:\n"""${t.slice(0, 1500)}"""\n\nDoes he mean everything / everyone? YES or NO.`, ['YES', 'NO']);
  return v ? v === 'YES' : saysAllLiteral(t);
}
const isAllPhrase = (arg) => /^(all|everything|every ?thing|all of (it|them)|all loops|all desks)$/.test(String(arg || '').toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim());

const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted)/;

async function set(keys, on, { by = '' } = {}) {
  const done = [];
  for (const k of keys) {
    if (k === 'trading') {
      const t = require('./talonSwitch');
      if (on) await t.on(); else await t.off({ by });
    } else if (MARKET_KEYS[k]) {
      const t = require('./talonSwitch');
      if (on) await t.marketOn([MARKET_KEYS[k]]); else await t.marketOff([MARKET_KEYS[k]], { by });
    } else {
      await d().setSetting(`switch_${k}`, on ? 'on' : 'off');
      // Who switched it off: his own words (owner) always win over a guard (server/memoryStore.js).
      await d().setSetting(`switch_${k}_by`, on ? '' : 'owner').catch(() => {});
    }
    done.push(SWITCHES[k][0]);
  }
  return done;
}

// Only A.R.A. and J.A.R.V.I.S. flip switches (owner, 2026-11-26); everyone else passes it to her.
const SWITCHERS = new Set(['ara', 'jarvis']);
async function tag(name, arg, { asked = '', persona = '' } = {}) {
  if (name === 'SWITCHES') return list();
  if (!SWITCHERS.has(persona)) return `${name}: only A.R.A. and J.A.R.V.I.S. switch things on or off. Pass it on: [RELAY_TO: ara | Mr. Burrus says: ${String(asked || arg).slice(0, 200)}]. Nothing changed.`;
  const on = name === 'SWITCH_ON';
  if (!String(asked || '').trim() || SYSTEM_TURN.test(String(asked))) return `${name} refused: only Mr. Burrus's own words switch things ${on ? 'on' : 'off'}. Nothing changed.`;
  // His own words limit the all-word to one place? ("stop everything running on your progress board")
  // The arg's own scope wins; with a bare "all" from the persona, his message's scope is read.
  const his = require('./intentJudge').his(asked);
  const argAll = isAllPhrase(arg);
  const hisSc = scopeOf(his);
  let sc = scopeOf(arg) || (argAll || !match(arg).length ? hisSc : null);
  // He said "everything running on your progress board" and the persona sent the boards' own switch:
  // he meant the jobs on it, never hiding the board.
  if (!sc && hisSc && hisSc.board && !on && match(arg).join() === 'persona_boards') sc = hisSc;
  if (sc) return scoped(name, on, arg, sc, { his, persona });
  const keys = match(arg);
  if (!keys.length) return `${name}: no switch called "${arg}". ${await list()}`;
  const allPhrase = argAll;
  // A bare "stop" never means everything: "all" / a multi-switch OFF needs his own literal all-words.
  if (!on && (allPhrase || keys.length > 3) && !(await saysAll(asked))) return `SWITCH_OFF refused: his words didn't say "all" / "everything", so ONE thing stops, not the whole Empire. Nothing changed. Stop only what he meant: the job running ([JOB_CANCEL: its id]), the desk or loop that sent the last message, or the one switch he named. If you can't tell which, ask him which one.`;
  if (keys.length > 3 && !allPhrase) return `${name}: "${arg}" could be ${keys.map((k) => SWITCHES[k][0]).join('; ')} — ask him which.`;
  const gated = (k) => k === 'trading' || MARKET_KEYS[k];
  let skipped = [];
  let todo = keys;
  let everything = false;
  if (on && keys.some(gated)) {
    const t = require('./talonSwitch');
    // "Turn everything back on" (owner, 2026-12-05) covers trading and every market too.
    if (allPhrase && await t.ownerEverythingOn(asked)) {
      everything = true;
      todo = keys.filter((k) => !gated(k));
    } else if ((await t.ownerIntent(asked, 'on')) !== 'yes') {
      if (!allPhrase) return 'SWITCH_ON refused for T.A.L.O.N.\'s trading: only his own clear request to switch trading on does that. Nothing changed.';
      // "turn everything on": the gated ones are skipped, everything else still comes on.
      skipped = keys.filter(gated).map((k) => `${SWITCHES[k][0]} (his message wasn't a clear turn-everything-on, so trading stays off; ask him if he wants it on)`);
      todo = keys.filter((k) => !gated(k));
    }
  }
  const done = await set(todo, on, { by: persona });
  let tradingNote = '';
  if (everything) {
    tradingNote = await require('./talonSwitch').startAll();
    done.push('T.A.L.O.N. trading and every market');
  }
  let out = `${name}: ✓ ${on ? 'ON' : 'OFF'} — ${done.join('; ') || 'nothing'}. ${on ? 'It runs again from its next turn.' : 'It stays off, restarts included, until he says to turn it back on.'}`;
  if (everything) out += ` Trading and every market are ON too: ${tradingNote.replace(/^TRADING_ON: ✓ /, '')}`;
  if (skipped.length) out += ` SKIPPED (still off): ${skipped.join('; ')}.`;
  if (allPhrase && on) out += ' Not touched by "all": the sentinel, reminders and auto fixes going live (name them to change those).';
  return out;
}

// SWITCH_OFF / SWITCH_ON when his all-word is limited to one place.
async function scoped(name, on, arg, sc, { his, persona }) {
  const where = sc.target.replace(/\s+/g, ' ').slice(0, 120);
  if (sc.except) {
    const ex = scopeKeys(sc.target).keys;
    if (!ex.length) return `${name}: he said everything except "${where}", and no switch is called that. Nothing changed. Ask him what "${where}" is before switching anything.`;
    if (!on && !(await saysAll(his))) return `SWITCH_OFF refused: his words didn't say "all" / "everything". Nothing changed.`;
    const all = Object.keys(SWITCHES).filter((k) => !['sentinel', 'reminders', 'auto_fix_live'].includes(k));
    // "except trading" spares the markets too; sparing one market spares only it.
    const spare = new Set(ex.includes('trading') ? [...ex, ...Object.keys(MARKET_KEYS)] : ex);
    const keep = all.filter((k) => !spare.has(k));
    const gated = (k) => k === 'trading' || MARKET_KEYS[k];
    let todo = keep; let note = '';
    if (on && keep.some(gated) && (await require('./talonSwitch').ownerIntent(his, 'on')) !== 'yes') {
      todo = keep.filter((k) => !gated(k)); note = ' SKIPPED (still off): T.A.L.O.N.\'s trading (his message wasn\'t a clear turn-trading-on; ask him).';
    }
    const done = await set(todo, on, { by: persona });
    return `${name}: ✓ ${on ? 'ON' : 'OFF'} — everything except ${ex.map((k) => SWITCHES[k][0]).join('; ')} (left as it was): ${done.join('; ') || 'nothing'}.${note} Not touched: the sentinel, reminders and auto fixes going live.`;
  }
  if (sc.board) {
    if (on) return `${name}: "${where}" is a progress board: it shows jobs, it has no switch to turn on. Nothing changed. A job that was stopped has to be started again by name.`;
    if (!sc.doing && !BOARD_RE.test(his)) return `SWITCH_OFF: "${where}" is a progress board, but his own message doesn't mention a board, so nothing was stopped. Ask him which job to stop ([JOBS] lists them).`;
    const r = await stopBoard(persona, sc.target);
    const whose = r.who === persona ? 'your' : `${require('./jobProgress').personaName(r.who)}'s`;
    return `${name} scoped to ${whose} progress board ("${where}"): he meant the jobs RUNNING on it, not every switch. ${r.stopped.length ? `Stopped ${r.stopped.length}: ${r.stopped.join('; ')}.` : 'Nothing was running on it, so nothing was stopped.'} NO switch was changed: trading, the desks, the briefs and the boards themselves are all as they were. Report exactly this.`;
  }
  const k = scopeKeys(sc.target);
  // Every word of the place fits: that switch, or that persona's / topic's few switches ("everything
  // from W.I.R.E."). Too many to be one place = ask.
  if (k.keys.length >= 1 && k.keys.length <= 8) {
    const gated = (x) => x === 'trading' || MARKET_KEYS[x];
    if (on && k.keys.some(gated) && (await require('./talonSwitch').ownerIntent(his, 'on')) !== 'yes') return 'SWITCH_ON refused for T.A.L.O.N.\'s trading: only his own clear request to switch trading on does that. Nothing changed.';
    const done = await set(k.keys, on, { by: persona });
    return `${name}: ✓ ${on ? 'ON' : 'OFF'} — ${done.join('; ')} only. His "all / everything" was about "${where}", so ONLY ${k.keys.length === 1 ? 'that switch' : 'those switches'} changed; every other switch is as it was. ${on ? 'It runs again from its next turn.' : 'It stays off, restarts included, until he says to turn it back on.'}`;
  }
  const near = k.keys.length > 8 ? k.keys : (k.near || []);
  if (near.length) return `${name}: he limited it to "${where}", which could be ${near.map((x) => SWITCHES[x][0]).join('; ')}. Nothing changed: ask him which one. It is NOT everything.`;
  return `${name}: he limited it to "${where}", and no switch is called that. Nothing changed, and it is NOT everything: ask him what he wants stopped there (a running job is [JOB_CANCEL: its id]; [JOBS] lists them).`;
}

async function list() {
  const off = [];
  for (const k of Object.keys(SWITCHES)) if (!(await isOn(k))) off.push(SWITCHES[k][0]);
  const skips = await require('./cronWatch').summary().catch(() => '');
  return `SWITCHES — OFF now: ${off.length ? off.join('; ') : 'nothing, everything is on'}.${skips ? `\n${skips}` : ''}\nEvery one he can switch: ${Object.entries(SWITCHES).map(([k, [n]]) => n).join('; ')}.`;
}

const SWITCH_TOOLS = ` - [SWITCH_OFF: what he named] / [SWITCH_ON: what he named] — every loop and desk has a spoken on/off switch (his rule, 2026-11-26): STOP MEANS ONE THING (his rule, 2026-12-04): a bare "stop" / "stop that" / "stop it" stops only what is running or what just spoke (that job: [JOB_CANCEL: its id]; the desk or loop behind the last message; your own current action), never every switch. [SWITCH_OFF: all] and [AWAY: all] only when his own words say all / everything / every single thing / the whole team; "everything on / in <one place>" is that place only (the code reads his words: "everything running on your progress board" stops the jobs on it, no switch). Never say a switch is on or off, or that "everything is back on", without a [SWITCHES] or [SWITCH_ON] receipt in that turn. When Mr. Burrus says "stop the stock picks", "turn off the quiz", "switch the breaking news back on", "turn everything off", emit it with his words (e.g. [SWITCH_OFF: stock picks], [SWITCH_OFF: all]). It stays where he puts it, restarts included. Only on his own message. It hasn't happened unless the tag ran — report its receipt.
 - [SWITCHES] — what's switched off right now, and every switch there is.`;

const SWITCH_ASK = ` - ON / OFF: only A.R.A. and J.A.R.V.I.S. switch things on or off. When Mr. Burrus tells you to stop or start something, pass his words on with [RELAY_TO: ara | Mr. Burrus says: <his exact words>] and tell him you've handed it to her. [SWITCHES] shows what's off.`;

module.exports = { scopeOf, scopeKeys, stopBoard, saysAll, saysAllLiteral, isAllPhrase, SWITCHERS, SWITCH_ASK, SWITCHES, isOn, match, tag, list, set, SWITCH_TOOLS, _setDeps: (x) => { deps = x; } };
