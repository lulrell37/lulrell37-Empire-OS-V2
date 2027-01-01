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
  talon_alerts: ['T.A.L.O.N.\'s alerts and charts (sudden moves, broken calls, chart pictures)', 'talon alerts charts chart sudden move moves heads-up heads up pings notifications'],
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
  book_follow: ['S.T.E.P.H.A.N.I.E.\'s book quiz (two questions the next day) and key ideas note', 'book quiz book quizzes book questions'],
  idea_cards: ['S.T.E.P.H.A.N.I.E.\'s key-idea cards (one short key idea at a time, a few a day)', 'idea cards idea card key ideas key idea cards ideas stephanie cards flash cards'],
  stephanie_quiz: ['S.T.E.P.H.A.N.I.E.\'s multiplication questions', 'quiz multiplication math questions stephanie'],
  instagram_watch: ['S.E.L.E.N.E.\'s Instagram watch', 'instagram watch selene trends'],
  monday_scripts: ['S.C.R.I.B.E.\'s Monday scripts', 'monday scripts scribe scripts'],
  scout_signals: ['S.C.O.U.T.\'s lead finding', 'scout signals leads lead finding'],
  scout_outreach: ['S.C.O.U.T.\'s cold outreach emails', 'outreach cold email scout outreach'],
  site_desk: ['the website desk (S.C.O.U.T. + J.A.R.V.I.S. building sites for local businesses)', 'website desk site desk websites'],
  auto_clip: ['R.O.G.U.E.\'s auto clips', 'auto clips auto clip clips'],
  autos: ['his standing orders (everything he asked to repeat, run at a set time or happen on his phrase)', 'standing orders automations autos routines'],
  morning_brief: ['A.R.A.\'s morning brief', 'morning brief'],
  daily_briefing: ['the 5:10 AM daily briefing', 'daily briefing'],
  exec_team: ['the executive team\'s daily meeting (A.R.A., A.T.L.A.S., S.E.L.E.N.E.)', 'executive team executive meeting exec team exec meeting executives daily meeting'],
  exec_projects: ['the projects the executive team is carrying out', 'executive projects exec projects team projects executive team projects'],
  council: ['the morning council meeting', 'council meeting'],
  server_memory: ['the server pulling facts out of conversations for its own memory', 'server memory fact extraction memory extraction'],
  memory_mirror: ['search vectors for new memories (every 6 h)', 'memory vectors memory mirror'],
  memory_backfill: ['building the server\'s own memory from its saved conversations', 'memory backfill backfill memory build'],
  persona_boards: ['the live progress boards in each persona\'s Telegram chat', 'progress boards persona boards progress bars boards'],
  chat_backup: ['the nightly conversation backup to Drive', 'backup conversation backup chat backup'],
  tg_user: ['his personal Telegram in Empire City (messages coming into the game)', 'personal telegram my telegram telegram in the game telegram account'],
  voice_all: ['voice notes on everything a persona sends (not only replies)', 'voice voices voice notes speech spoken speak audio'],
  chat_logs: ['the daily chat logs in Drive (one note per persona)', 'chat logs chat log daily logs daily log drive logs'],
  auto_builds: ['jobs J.A.R.V.I.S. starts by himself (claim fixes, auto fixes, reruns, reviews, gap audits)', 'auto builds automatic builds automatic jobs own builds claim fixes self started jobs'],
  auto_fix_live: ['auto fixes go live (a persona\'s empty-claim fix merges and redeploys on its own instead of waiting for his push)', 'auto fixes auto fix go live claim fixes repairs live'],

  annoyance_review: ['the live review when he sounds annoyed with a persona', 'annoyance review annoyed review live review frustration review'],
  ara_deep: ['A.R.A.\'s deep mode (deep questions answered on Claude with extended thinking)', 'deep mode ara deep deep thinking deep answers thinking mode'],
  ara_assistant_claude: ['A.R.A.\'s assistant work on Claude (calendar, email, tasks, reminders, notes, orders and lookups answered on Claude instead of Grok)', 'assistant on claude ara assistant assistant work claude assistant assistant mode'],
  fix_verify: ['proving every shipped fix live (a silent replay of what failed)', 'fix verify verification fix verification prove fixes replay'],

  integration_check: ['the integration check before a ship (a worker tests the combined branches)', 'integration check integration ship check combined check'],
  ara_grade: ['A.R.A. grading the team\'s work and sending back anything under an A', 'grading grades ara grade graded work do it over'],
  job_lessons: ['J.A.R.V.I.S. learning from his mistakes (every job gets them)', 'job lessons lessons learned learning from mistakes'],
  worker_auto_rerun: ['failed code jobs rerunning themselves until they are done', 'auto rerun auto re run rerun failed jobs retry failed jobs automatic rerun worker auto rerun'],
  redo_his_orders: ['sending his own orders back until they are an A+ (the hold on automatic builds never stops it)', 'redo redos redo my orders'],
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
const NEEDS_AUTO = new Set(['nightly_review', 'gap_audit', 'annoyance_review', 'worker_auto_rerun', 'auto_fix_live']);
const DEFAULT_OFF = new Set(['auto_fix_live']);
// What T.A.L.O.N. sends on his own follows his trading switch (owner, 2026-12-21/22: "his charts and market updates should only come through
// when he's on"; he had switched him off and got 20 sudden-move alerts overnight). Off = these are quiet too, back by themselves when he's on.
const TALON_FOLLOWS = new Set(['talon_updates', 'talon_alerts', 'trade_recap']);
async function isOn(key) {
  if (TALON_FOLLOWS.has(key) && await require('./talonSwitch').isHalted().catch(() => false)) return false;
  // "Stop all builds, auto fixes, all of it" (2026-12-20) holds everything that starts code jobs without him, by one switch.
  if (NEEDS_AUTO.has(key) && !(await isOn('auto_builds'))) return false;
  // Work HE ordered going back until it is an A+ (owner, 2027-01-01: everything under an A+ goes back before he hears it is done, no
  // exceptions). His "stop all builds" hold is about jobs that start by themselves, so it never stops this: from 2026-12-30 it did, and C and
  // B work came straight to him. Only his own word on it does: "turn off redo my orders", or auto rerun off.
  if (key === 'redo_his_orders') {
    try {
      const own = String(await d().getSetting('switch_redo_his_orders', ''));
      if (own === 'on' || own === 'off') return own === 'on';
      return String(await d().getSetting('switch_worker_auto_rerun', 'on')) !== 'off';
    } catch { return true; }
  }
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
  if (/^(all|everything|every ?thing|all of (it|them)|all loops|all desks)$/.test(p)) return Object.keys(SWITCHES).filter((k) => !NOT_BY_ALL.includes(k));
  if (SWITCHES[p.replace(/ /g, '_')]) return [p.replace(/ /g, '_')];
  const words = p.replace(/\b(the|his|her|my|off|on|switch|turn|stop|start|please)\b/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  // "Everything from Talon", "all of Talon's stuff": his main switch, which quiets all he sends as well.
  if (/\btalon\b/.test(p.replace(/\./g, '')) && !words.map((w) => w.replace(/\./g, '').replace(/'s$/, '')).some((w) => !/^(talon|everything|all|anything|whole|from|stuff|things?|sends?|related|and|that|he)$/.test(w))) return ['trading'];
  let best = []; let bestScore = 0;
  for (const [k, [name, alias]] of Object.entries(SWITCHES)) {
    if (k === 'redo_his_orders' && !/\bredo/.test(p)) continue; // only by its own word: "orders" and "his" name other switches
    const hay = `${k.replace(/_/g, ' ')} ${name} ${alias}`.toLowerCase().replace(/\./g, '');
    const score = words.filter((w) => hay.includes(w.replace(/\./g, ''))).length / Math.max(words.length, 1);
    if (score > bestScore) { best = [k]; bestScore = score; } else if (score === bestScore && score > 0) best.push(k);
  }
  // "Talon" alone is all of his trading, not one market of it.
  if (best.length > 1 && best.includes('trading') && !require('./talonSwitch').marketsIn(p).length) return ['trading'];
  return bestScore >= 0.5 ? best : [];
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
const ALL_SYSTEM = () => `You read ONE message Mr. Burrus sent his AI team. Decide whether what he is telling them to do (stop, switch off, pause, hold, go quiet, or turn on) is meant for EVERYTHING / EVERYONE: every switch, loop and desk, or the whole team. A bare "stop", "stop that", "stop it", or a stop aimed at one thing, one persona or whatever just spoke is NOT everything. "Everything on / in / from <one place>" (a progress board, one desk, one topic) is only that place, NOT everything. ${require('./intentJudge').COMMON}\nAnswer exactly one word: YES (he means everything / everyone) or NO.`;
async function saysAll(asked) {
  const J = require('./intentJudge');
  const t = J.his(asked);
  if (!t) return false;
  const v = await J.choose('all or one', ALL_SYSTEM(), `His message:\n"""${t.slice(0, 1500)}"""\n\nDoes he mean everything / everyone? YES or NO.`, ['YES', 'NO']);
  return v ? v === 'YES' : saysAllLiteral(t);
}
const isAllPhrase = (arg) => /^(all|everything|every ?thing|all of (it|them)|all loops|all desks)$/.test(String(arg || '').toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim());

// How much does he want switched? By meaning (2026-12-19: "stop everything running on your progress board" had turned every desk
// and the trading off). WORK = jobs running now (server/stopWork.js), never a switch.
const SCOPE_SYSTEM = () => `You read ONE message Mr. Burrus sent his AI team about stopping or starting things. His setup has JOBS (work running right now, shown on progress boards) and SWITCHES (desks, alerts, briefs and trading that keep running by themselves). How much did he mean?
WORK: stop the work / jobs / tasks running right now, or whatever is on a progress board.
EVERYTHING: every desk, alert and loop in the whole Empire, on or off, with no limit.
EXCEPT: everything apart from something he names.
PART: one desk, one persona, one topic or a few things; or a bare "stop".
${require('./intentJudge').COMMON}
Answer exactly one word: WORK, EVERYTHING, EXCEPT or PART.`;
const FLAT_ALL = /^\W*(?:(?:please|okay|ok|just|ara|jarvis|a\.r\.a\.|j\.a\.r\.v\.i\.s\.)\W+)*(?:turn|switch|shut|stop)\s+(?:it all|all of it|all|everything|every ?thing)(?:\s+(?:back\s+)?(?:on|off|down))?(?:\s+(?:now|right now|please|again))*\W*$/i;
async function scopeOf(asked) {
  const J = require('./intentJudge');
  const t = J.his(asked);
  if (!t) return 'PART';
  const v = await J.choose('switch scope', SCOPE_SYSTEM(), `His message:\n"""${t.slice(0, 1500)}"""\n\nOne word.`, ['WORK', 'EVERYTHING', 'EXCEPT', 'PART']);
  return v || (FLAT_ALL.test(t) ? 'EVERYTHING' : 'PART'); // model out: only a flat "turn everything off" is everything
}
const NOT_BY_ALL = ['sentinel', 'reminders', 'auto_fix_live', 'redo_his_orders'];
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
      // His newest word wins: auto rerun switched off now covers the redoing he switched on before.
      if (k === 'worker_auto_rerun' && !on && String(await Promise.resolve(d().getSetting('switch_redo_his_orders', '')).catch(() => '')) === 'on') await d().setSetting('switch_redo_his_orders', '');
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
  // Several named at once: "[SWITCH_OFF: stock picks; news briefs]", each on its own.
  const parts = String(arg || '').split(';').map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) { const out = []; for (const x of parts) out.push(await tag(name, x, { asked, persona })); return out.join('\n'); }
  // "charts, market updates and everything from Talon": each one, when every piece names a switch (a full switch name with commas in it is one).
  if (/[,&]|\band\b/i.test(String(arg || '')) && !Object.values(SWITCHES).some(([n]) => n.toLowerCase() === String(arg).trim().toLowerCase())) {
    const bits = String(arg).split(/,|&|\band\b/i).map((x) => x.trim()).filter(Boolean), hits = bits.map(match);
    if (bits.length > 1 && !isAllPhrase(bits[0]) && !/^\s*(?:all|everything)\s+(?:except|but|apart|besides)/i.test(arg) && hits.every((h) => h.length === 1)) {
      const uniq = bits.filter((x, i) => hits.findIndex((h) => h[0] === hits[i][0]) === i);
      if (uniq.length > 1) { const out = []; for (const x of uniq) out.push(await tag(name, x, { asked, persona })); return out.join('\n'); }
    }
  }
  const exc = /^\s*(?:all|everything)\s+(?:except|but|apart from|besides)\s+(.+)$/i.exec(String(arg || ''));
  const keys = exc ? [] : match(arg);
  if (exc || isAllPhrase(arg) || keys.length > 3 || keys.includes('persona_boards')) {
    const scope = await scopeOf(asked);
    if (scope === 'WORK') return `${name}: nothing was switched. He means the jobs RUNNING right now, not the switches. ${on ? 'A stopped job is started again by name.' : 'Emit [STOP_JOBS: his words] now: it stops exactly those.'} Every desk, brief, alert and the trading are as they were.`;
    if (exc) {
      if (scope !== 'EXCEPT') return `${name}: refused, his words don't say everything except "${exc[1]}". Nothing changed. Switch only what he named.`;
      const spare = new Set();
      for (const x of exc[1].split(/,|\band\b/i).map((y) => y.trim()).filter(Boolean)) {
        const k = match(x); if (!k.length || k.length > 3) return `${name}: I can't tell which switch "${x}" is, so nothing changed. Ask him. ${k.length ? `It could be ${k.map((z) => SWITCHES[z][0]).join('; ')}.` : ''}`;
        for (const z of k) spare.add(z);
      }
      if (spare.has('trading')) Object.keys(MARKET_KEYS).forEach((z) => spare.add(z));
      let todo = Object.keys(SWITCHES).filter((k) => !NOT_BY_ALL.includes(k) && !spare.has(k)), note = '';
      const gated = (k) => k === 'trading' || MARKET_KEYS[k];
      if (Object.keys(MARKET_KEYS).some((k) => spare.has(k))) todo = todo.filter((k) => k !== 'trading'); // sparing one market: the main switch stays
      if (on && todo.some(gated) && (await require('./talonSwitch').ownerIntent(asked, 'on')) !== 'yes') { todo = todo.filter((k) => !gated(k)); note = ' T.A.L.O.N.\'s trading was left alone: it needs his own clear word.'; }
      const did = await set(todo, on, { by: persona });
      return `${name}: ✓ ${on ? 'ON' : 'OFF'} — ${did.join('; ')}. Left as they were: ${[...spare].map((k) => SWITCHES[k][0]).join('; ')}; the sentinel, reminders and auto fixes going live.${note}`;
    }
    if (scope !== 'EVERYTHING' && (isAllPhrase(arg) || keys.length > 3)) return scope === 'EXCEPT'
      ? `${name}: nothing changed yet. He said everything EXCEPT something: emit [${name}: all except <what he named>].`
      : `${name} refused: his words didn't say "all" / "everything" for the whole Empire, so only what he meant changes. Nothing changed. Think about which he means: work running now = [STOP_JOBS: his words]; the desk or alert he named or that just spoke = that one switch (several: "a; b"). If you can't tell which, ask him which one.`;
  }
  if (!keys.length) return `${name}: no switch called "${arg}". ${await list()}`;
  const allPhrase = isAllPhrase(arg);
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
  if (on && todo.includes('redo_his_orders')) {
    const back = await require('./workers').redoHeld().catch((e) => { console.error(`workers failed: sending back what the hold kept: ${e.message}`); return null; });
    out += back === null ? ' But the unfinished jobs already waiting could NOT be sent back: say so.' : back.length ? ` Sent back to be fixed now: ${back.map((t) => `"${t}"`).join(', ')}.` 
      : ' No unfinished job was waiting to be sent back.';
    const old = await Promise.resolve().then(() => require('./theLead').lost()).catch(() => []);
    if (old.length) out += ` Still on his list but too old to go back by themselves: ${old.map((i) => `#${i.n} "${i.title}"`).join(', ')}. Tell him, and pick them up with [WORK_RESUME: number] if he wants them.`;
  }
  if (todo.includes('trading')) out += ` ${on ? await require('./talonSwitch').stillQuiet() : require('./talonSwitch').ALSO_QUIET}`;
  if (everything) out += ` Trading and every market are ON too: ${tradingNote.replace(/^TRADING_ON: ✓ /, '')}`;
  if (on && todo.some((k) => TALON_FOLLOWS.has(k)) && await require('./talonSwitch').isHalted().catch(() => false)) out += ' But T.A.L.O.N. himself is switched off, and this only comes while he is on: say so.';
  if (skipped.length) out += ` SKIPPED (still off): ${skipped.join('; ')}.`;
  if (allPhrase && on) out += ' Not touched by "all": the sentinel, reminders and auto fixes going live (name them to change those).';
  return out;
}

async function list() {
  const off = [];
  for (const k of Object.keys(SWITCHES)) if (!(await isOn(k))) off.push(SWITCHES[k][0]);
  const skips = await require('./cronWatch').summary().catch(() => '');
  return `SWITCHES — OFF now: ${off.length ? off.join('; ') : 'nothing, everything is on'}.${skips ? `\n${skips}` : ''}\nEvery one he can switch: ${Object.entries(SWITCHES).map(([k, [n]]) => n).join('; ')}.`;
}

const SWITCH_TOOLS = ` - [SWITCH_OFF: what he named] / [SWITCH_ON: what he named] — every loop and desk has a spoken on/off switch (his rule, 2026-11-26): STOP MEANS ONE THING (his rule, 2026-12-04): a bare "stop" / "stop that" / "stop it" stops only what is running or what just spoke (that job: [STOP_JOBS: his words]; the desk or loop behind the last message; your own current action), never every switch. [SWITCH_OFF: all] and [AWAY: all] only when he means the whole Empire, every desk and the trading too; everything but something = [SWITCH_OFF: all except <what he named>]; several = [SWITCH_OFF: a; b]. WORK RUNNING NOW, or anything on a progress board, is [STOP_JOBS: his words], never a switch. Never say a switch is on or off, or that "everything is back on", without a [SWITCHES] or [SWITCH_ON] receipt in that turn. When Mr. Burrus says "stop the stock picks", "turn off the quiz", "switch the breaking news back on", "turn everything off", emit it with his words (e.g. [SWITCH_OFF: stock picks], [SWITCH_OFF: all]). It stays where he puts it, restarts included. Only on his own message. It hasn't happened unless the tag ran — report its receipt.
 - "REDO MY ORDERS" (or "keep fixing my jobs until they're right", "send the unfinished ones back") = [SWITCH_ON: redo my orders]: unfinished and failed work he ordered goes back to be fixed until it is right. It is ON by default, and his hold on automatic jobs never stops it; saying it again also sends back older ones that stopped. To stop it: [SWITCH_OFF: redo my orders].
 - [SWITCHES] — what's switched off right now, and every switch there is.`;

const SWITCH_ASK = ` - ON / OFF: only A.R.A. and J.A.R.V.I.S. switch things on or off. When Mr. Burrus tells you to stop or start something, pass his words on with [RELAY_TO: ara | Mr. Burrus says: <his exact words>] and tell him you've handed it to her. [SWITCHES] shows what's off.`;

module.exports = { TALON_FOLLOWS, scopeOf, saysAll, saysAllLiteral, isAllPhrase, SWITCHERS, SWITCH_ASK, SWITCHES, isOn, match, tag, list, set, SWITCH_TOOLS, _setDeps: (x) => { deps = x; } };
