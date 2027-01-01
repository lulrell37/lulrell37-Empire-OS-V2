// The app gets the same behavior as Telegram from the same code (owner, 2026-11-26:
// "both Telegram and the app should have the matching changes"). Like
// routes/stephanie.js, nothing here is copied into the app: it asks the server.
//
//   GET  /shared/context?persona=id  -> { block }  prompt lines for that persona: the
//        on/off switches (A.R.A. and J.A.R.V.I.S.; everyone else is told to pass it to
//        A.R.A.), T.A.L.O.N.'s trading switch, A.R.A.'s W.I.R.E. brief + news tags,
//        S.T.E.P.H.A.N.I.E.'s multiplication drill, the follow-through rules.
//   POST /shared/tags { persona, text, asked } -> { results: [..] }  runs only SHARED tags.
//   POST /shared/follow { persona, reply, asked, final } -> { check, ask, scheduled }
//        the follow-through checks (server/followThrough.js): the notes for one more
//        round; with final, a still-promised check is scheduled to come back to him
//        on that persona's Telegram bot.
// node server/scripts/test-shared-route.js.
const express = require('express');

const SHARED = new Set(['AUTO_SET', 'AUTOS', 'AUTO_CHANGE', 'AUTO_STOP', 'AUTO_RUN', 'SETTING', 'SETTINGS', 'DESK_NOTE', 'LOGIN_LINK', 'LOGINS', 'MONEY_SOURCE', 'MONEY_SOURCES', 'MONEY_LOG', 'MONEY_FIX', 'MONEY_UNDO', 'MONEY_FIXES', 'EXEC_START', 'EXEC_MEET', 'EXEC_TIME', 'EXEC_LAST', 'EXEC_SAY', 'EXEC_PROJECTS', 'EXEC_TELL', 'EXEC_STOP', 'SWITCH_OFF', 'SWITCH_ON', 'SWITCHES', 'TRADING_OFF', 'TRADING_ON', 'TRADING_STATUS', 'BREAKING_NOW', 'NEWS_NOW', 'MORNING_BRIEF', 'AWAY', 'BACK', 'AWAY_STATUS', 'QUIZ_SCORE', 'QUIZ_OFF', 'QUIZ_ON', 'QUIZ_NOW', 'ARA_JOB_START', 'ARA_JOB_STATUS', 'ARA_JOB_STOP', 'ARA_JOB_MESSAGE', 'SET_MONEY', 'MONEY_STATUS', 'STOP_JOBS', 'JOBS']);
const FOLLOW_RULES = '[FOLLOW-THROUGH (his rules, 2026-11-26): if you say you\'ll check something, check it in this reply and give him the answer — never leave him to ask again. And never ask him for something the team has or can get (A.R.A.: email, calendar, notes, codes, links; S.E.L.E.N.E.: designs; S.C.R.I.B.E.: copy; J.A.R.V.I.S.: code, logins): get it with [RELAY_TO] and carry on. He is asked only for a code texted to his phone, a phone approval, his ID or card, his OK to send / post / buy / delete, or a decision that is his.]';

let deps = null;
const d = () => deps || { runtime: require('../personaRuntime'), ft: require('../followThrough') };

// What this persona passed on to him or sent him on its own (owner, 2026-11-27: "I need
// A.R.A. to be able to read the pass-offs in the app"): on Telegram they sit in her chat
// history; the app's chat keeps them out of the thread (they're in the activity tab), so
// they come into her prompt here. Last 36 h, newest last, the newest ones in full.
const PASSOFF_HOURS = 36, PASSOFF_MAX = 25, PASSOFF_CHARS = 14000;
async function passoffs(persona) {
  const list = (await require('./chat')._test.alerts(persona, PASSOFF_MAX).catch(() => []))
    .filter((a) => Date.now() - a.ts < PASSOFF_HOURS * 3600e3).reverse();
  if (!list.length) return '';
  const when = (ms) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  let used = 0;
  const lines = [];
  for (let i = list.length - 1; i >= 0; i--) { // newest first, so they get the room
    const a = list[i];
    const full = list.length - i <= 4;
    const text = String(a.content).replace(/\*\*/g, '').replace(/\s+\n/g, '\n').slice(0, full ? 3000 : 500);
    if (used + text.length > PASSOFF_CHARS) break;
    used += text.length;
    lines.unshift(`(${when(a.ts)} ET${a.from ? `, from ${a.from}` : ''}) ${text}${!full && a.content.length > 500 ? '…' : ''}`);
  }
  const who = persona === 'ara' ? 'what you passed on to him from the team, and what you sent him on your own' : 'what you sent him (on your own or through A.R.A.)';
  return `[PASS-OFFS — ${who} in the last ${PASSOFF_HOURS} hours, on Telegram and in his app's activity tab, oldest first. They're not in this chat thread, but you sent them and you remember them: when he asks what a teammate said, what happened with a trade, the news, or "read me that", answer from these with their exact numbers and names, and say whose it was ("Talon says…"). Don't recite them unprompted.\n${lines.join('\n\n')}\n]`;
}

async function context(persona, asked = '', { says = false } = {}) {
  const parts = [];
  if (says) parts.push(await require('../autos').block(persona).catch(() => '')); // his standing orders and settings: only an app that runs those tags asks
  parts.push(await passoffs(persona).catch(() => ''));
  parts.push(await require('./chat')._test.handed(persona).then((L) => (L.length ? `[WORK TEAMMATES HANDED YOU, last 36 hours, oldest first. Not shown in this chat, but you did it; the answer went back to whoever asked.\n${L.map((x) => x.slice(0, 1500)).join('\n\n').slice(-7000)}]` : '')).catch(() => ''));
  const sw = require('../switches');
  const ts = require('../talonSwitch');
  if (persona === 'ara' || persona === 'jarvis') parts.push(sw.SWITCH_TOOLS, ts.SWITCH_TOOLS);
  else parts.push(sw.SWITCH_ASK);
  parts.push(require('../stopWork').TOOLS);
  if (persona === 'ara') {
    parts.push(require('../araEscalate').ONE_MESSAGE);
    parts.push(require('../briefIntent').TOOL);
    parts.push(' - [NEWS_NOW] — have W.I.R.E. pull a fresh news brief right now (it goes to him in full on Telegram; answer his question from it in a few lines).\n - [BREAKING_NOW] — only when he asks about breaking news: W.I.R.E. checks X and the web live for the last hour.');
    parts.push(await d().runtime.newsBlock().catch((e) => `[W.I.R.E.'s latest brief couldn't be read: ${e.message}. For news questions emit [NEWS_NOW].]`));
  }
  // A.R.A.'s own background jobs (server/araDesk.js): same machinery and cap as J.A.R.V.I.S.'s, reports from her bot.
  if (persona === 'ara') parts.push(await require('../workers').jobRecord().catch((e) => `[THE JOB RECORD couldn't be read (${e.message}): emit [ARA_JOB_STATUS] before saying anything was or wasn't started or built.]`)); // same record as Telegram
  if (['ara', 'jarvis'].includes(persona)) { const l = await require('../theLead').block(); if (l) parts.push(l); } // his one list, same as Telegram
  if (persona === 'ara') parts.push(require('../delegation').HIM_HER);
  if (persona === 'ara') parts.push(require('../workers').ARA_JOB_TOOLS + '\n - If a job tag in the app gets no receipt back, it did NOT start: say so plainly and offer to start it from Telegram.');
  if (persona === 'ara') parts.push(await require('../araNotes').block());
  if (persona === 'ara') parts.push(await Promise.resolve().then(() => d().runtime.etsyBlock()).catch((e) => `[HIS ETSY SHOP couldn't be read: ${e.message}. Emit [ETSY_LISTINGS] before answering shop questions.]`));
  if (persona === 'stephanie') {
    const q = require('../stephanieQuiz');
    parts.push(q.QUIZ_TOOLS, await q.quizBlock(asked).catch(() => ''));
  }
  if (asked) require('../newestWord').hear(asked, persona); // typed in the app
  { const rj = require('../rejection'); if (asked) { require('../qualityEye').heard(persona, asked).catch(() => {}); await rj.record(persona, asked).catch(() => {}); } parts.push(await rj.block(persona).catch(() => '')); } // "that's not what I want" is remembered
  if (asked && persona && !/^\[/.test(String(asked))) { const qn = await require('../away').applyQuiet(persona, asked).catch(() => ''); if (qn) parts.push(qn); } // "stay quiet for the rest of the day"
  if (persona === 'ara' || persona === 'atlas') parts.push(require('../cityGame').MONEY_TOOLS, await require('../cityGame').walletLine()); // his pocket + bank, same as Telegram
  parts.push(require('../away').AWAY_TOOLS); // "I'm busy" works from the app too, same state as Telegram
  if (persona === 'ara') parts.push(require('../araVoice').HIS_NAME);
  if (persona === 'ara') parts.push(require('../araTalk').block(), await require('../araList').block()); // same way of talking and same running list as on Telegram
  parts.push(await require('../execTeam').block(persona).catch(() => ''));
  parts.push(FOLLOW_RULES);
  return parts.filter(Boolean).join('\n');
}

async function tags(persona, text, asked) {
  const rt = d().runtime;
  const found = rt.findTags(String(text || '')).filter((t) => SHARED.has(t.name));
  if (!found.length) return [];
  const body = found.map((t) => `[${t.name}${t.arg ? `: ${t.arg}` : ''}]`).join('\n');
  const out = await rt.runInjections(body, persona, { depth: 0, asked: String(asked || ''), sink: { notes: [], warnings: [], confirms: [], media: [] } });
  return out ? [out] : [];
}

function follow(persona, reply, asked, final = false, tags = null) {
  const ft = d().ft;
  if (!ft.enabled()) return { check: '', ask: '', scheduled: false };
  const chk = ft.checkFor(reply, asked);
  const said = chk.said; // a promise about something he never raised is neither forced nor followed up
  if (final) return { check: '', ask: '', scheduled: said ? ft.scheduleFollowUp(persona, said, asked) : false };
  const asks = ft.asksOwner(reply);
  // A reply that gives up on information ("not in memory", "no record of…") gets the search round (Drive and the web too, naming
  // what the app's reply already tried). The app runs `check` as one more round, so it rides there when no promise is pending.
  const gave = ft.deadEnd(reply) || ft.givesUpOnInfo(reply);
  const left = Array.isArray(tags) ? ft.untriedSources(tags.map(String)) : null;
  const search = gave && (!left || left.length) ? (left ? ft.REMAINING_ROUND(gave, left, asked) : ft.SEARCH_ROUND(gave, asked)) : '';
  const out = { check: said ? ft.CHECK_ROUND(said) : search, ask: asks ? ft.ASK_ROUND(asks) : '', scheduled: false };
  if (search) out.search = search;
  return out;
}

// Empty claims for the app (server/claimCheck.js). `tags`: the tag names the app's reply carried (its receipts).
// Not final -> `claim` is the CLAIM_ROUND to run; final -> `notice` says plainly it did not happen, and a
// repair worker is filed (his own words only). Old APKs send no tags and skip it.
// The lane check for the app's reply (server/laneCheck.js): the reply answers another persona's lane and nobody from
// it was consulted. The app sends tag NAMES only, so a reply that carries any RELAY_TO is trusted (we can't tell whom
// it went to, and a false flag is worse than a miss). Reuses the claim fields the app already acts on.
async function followLane(out, persona, reply, asked, final, tags) {
  try {
    const lc = require('../laneCheck');
    const text = String(reply || '');
    if (!lc.eligible({ persona, userText: String(asked || ''), reply: text }) || tags.map(String).includes('RELAY_TO')) return;
    const lanes = await lc.judge({ persona, userText: String(asked || ''), reply: text, consulted: [] });
    if (!lanes.length) return;
    const names = Object.fromEntries(Object.entries(require('../personas').ROSTER).map(([k, v]) => [k, v.name]));
    if (!final) out.claim = lc.LANE_ROUND(lanes, names); else out.notice = lc.noticeLine(lanes, names);
  } catch (e) { console.error(`lane check failed: app follow: ${e.message}`); }
}

// The app's final reply says something that isn't so: the same rewrite as Telegram, and the app shows this text instead.
async function truthText({ persona, name, asked, reply, v, rec }) {
  const RC = require('../replyCheck');
  return RC.makeTrue({ asked, reply, v, rec, look: (t) => RC.judge({ persona, name, asked, reply: t, rec }),
    write: (note, cur) => require('../intentJudge').ask(`You are ${name}, writing to Mr. Burrus in your own voice. Fix your reply so every word is true. Answer with the new reply only, no tags.`, `He asked: "${String(asked).slice(0, 2000)}"\n\nYour reply:\n<<${cur}>>\n\n${note}`, { spot: 'true reply', maxTokens: 700, timeoutMs: 12000 }) });
}

async function followClaims(persona, reply, asked, final, tags) {
  const out = { claim: '', notice: '' };
  const cc = require('../claimCheck');
  if (!cc.enabled() || !Array.isArray(tags) || !d().ft.enabled()) return out;
  try {
    const jobsToo = persona === 'jarvis' || persona === 'ara';
    // By meaning first (server/replyCheck.js); the app sends tag names only, so the live job list is the rest of the record.
    const RC = require('../replyCheck');
    const running = await require('../workers').jobRecord().catch(() => '');
    const AN = require('../araNotes'), notes = persona === 'ara' ? await AN.open() : [];
    const v = await RC.judge({ persona, name: (require('../personas').ROSTER[persona] || {}).name, asked, reply, rec: `${RC.record({ tags, running })}\n(Only the names of what ran reached this check, not the results: a claim that matches one of them is fine.)`, notes });
    if (v && v.settled && require('../ownerWords').own(asked)) await AN.settle(v.settled);
    if (final && (!v || v.verdict === 'OK')) { let t = v && v.extra ? RC.trimExtra(reply, v.extra) : reply; if (persona === 'ara') t = await AN.finish(t); if (t !== reply) out.replace = t; }
    if (v && v.verdict !== 'UNTRUE') { if (v.verdict === 'OK') await followLane(out, persona, reply, asked, final, tags); else if (!final) out.claim = RC.ROUND(v); return out; }
    if (v && !final) { out.claim = RC.ROUND(v); return out; }
    if (v) { out.replace = await truthText({ persona, name: (require('../personas').ROSTER[persona] || {}).name, asked, reply, v, rec: `${RC.record({ tags, running, after: true })}` }); out.notice = v.truth || 'That has not been done yet.'; return out; } // notice: an older app can't swap the text
    const aud = await cc.audit(String(reply || ''), cc.receiptsOf({ tags: tags.map(String), workerRecent: jobsToo ? await Promise.resolve().then(() => d().runtime.recentWorker()).catch(() => false) : false }), { jobs: jobsToo });
    if (!aud.empty.length) { await followLane(out, persona, reply, asked, final, tags); return out; }
    if (!final) { out.claim = cc.CLAIM_ROUND(aud.empty[0].said); return out; }
    const dx = cc.diagnose({ emitted: tags.map(String), finalReply: String(reply || '') });
    const name = (require('../personas').ROSTER[persona] || {}).name || persona;
    const filed = await cc.file({ persona, name, kind: aud.empty[0].kind, said: aud.empty[0].said, cause: dx.cause, detail: dx.detail, asked, reply, at: Date.now(), tags: tags.map(String), relayed: '', notes: '', warnings: '' });
    if (filed) console.log(`reply check: ${persona}: ${filed}`);
    out.replace = await truthText({ persona, name, asked, reply, v: { verdict: 'UNTRUE', quote: aud.empty[0].said, why: 'nothing in the record shows it ran', truth: '' }, rec: RC.record({ tags, running, after: true }) });
    out.notice = 'That has not been done yet.';
  } catch (e) { console.error(`claim check failed: app follow: ${e.message}`); }
  return out;
}

// GO LIVE's run_command (owner, 2026-11-27: "all functionalities and capabilities?"):
// the command tag(s) she'd write in chat run exactly as on her Telegram turn: lookups
// come back as results, writes run with their receipts, Confirm cards and media go to
// him on her Telegram bot. `asked` is his last words on the call (the same gate as a
// turn: writes that need his own message get it only from what he said).
async function runLive(persona, command, asked) {
  if (asked) require('../newestWord').hear(asked, persona);
  const text = String(command || '').slice(0, 20000);
  const AD = require('../araDesk');
  const names = d().runtime.findTags(text).map((t) => t.name);
  if (persona !== 'ara' || !AD.enabled() || !AD.needsDoing(names)) return liveRun(persona, text, asked);
  // Real work on a call: she keeps talking, her background self does it, and the answer comes as her own message (the call picks
  // it up within seconds as a note, and it's on Telegram if he has hung up).
  const what = AD.short(asked || text);
  const T = require('../personaBoards').track('ara', `On the call: ${what}`, { kind: 'turn', first: 'Starting' });
  (async () => {
    let said;
    try {
      const out = await liveRun(persona, text, asked, T);
      T.done('answer sent');
      said = await require('../intentJudge').ask('You are A.R.A., Mr. Burrus\'s assistant, texting him the result of something he asked for while you two were on a call. Use ONLY what the results say. Open with what it is about, then the answer. Anything that failed, say so and the real reason. Never say something was done unless a ✓ line or the result shows it. Short, natural, no tags.',
        `He said: "${String(asked || '').slice(0, 1500)}"\n\nWhat ran and what came back:\n${out}`, { spot: 'call result', maxTokens: 900, timeoutMs: 30000 }).catch(() => out);
    } catch (e) {
      if (require('../jobProgress').isCancel(e)) return; // he stopped it
      T.fail(e); console.error(`ara desk failed: on a call: ${e.message}`); said = `I couldn't finish "${what}". What stopped it: ${e.message}`;
    }
    const tg = require('../telegram'), bot = tg.botFor('ara');
    if (bot && bot.isConfigured()) await bot.sendMessage(tg.OWNER_ID, said, { asked: true });
    else throw new Error('her bot is not set up');
  })().catch((e) => { console.error(`ara desk failed: the call's result: ${e.message}`); return require('../loud').tellAra('ara-call-result', `I finished "${what}" but couldn't send you the answer: ${e.message}`).catch(() => {}); });
  return 'STARTED, NOT DONE, AND NOTHING HAS REACHED ANYONE YET: never say it went to J.A.R.V.I.S. or that he has it; say you\'re getting it to him now. You are doing this in the background now, so stay with him and keep talking. Tell him in a few words that you\'re on it. The result comes to you as a note during this call and to him as your message; never say it is done before then.';
}
// His command list for the call, the same one his Telegram turns get, and the record of what is really running.
async function liveTools(persona) {
  const jobs = await Promise.race([require('../workers').statusText(), new Promise((_, no) => { const t = setTimeout(() => no(new Error('it took too long')), 6000); if (t.unref) t.unref(); })])
    .catch((e) => `couldn't be read (${e.message}): run [WORKER_STATUS] before saying anything was or wasn't started or built`);
  return `[YOUR COMMANDS ON THIS CALL. Every tag below runs for real through run_command, and ONLY through it: never say a tag out loud, and never say something is done, started, saved or passed on unless run_command's result shows it. Where this list and an older instruction above differ, this list is right: on a call there is no screen to tap, so nothing opens a board, a panel or an app. A direct order from him is the go: start it, then tell him what the receipt says. Something long goes to the background with [WORKER_START] so you keep talking.\n${d().runtime.genericTools(persona)}\n]\n[WHAT YOU HAVE GOING as the call starts. It moves while you talk: run [WORKER_STATUS] for how it stands now.\n${jobs}\n]`;
}
async function liveRun(persona, command, asked, T = null) {
  const rt = d().runtime;
  const tg = require('../telegram');
  const bot = tg.botFor(persona) && tg.botFor(persona).isConfigured() ? tg.botFor(persona) : tg.botFor('ara');
  const deliver = async (t, o) => { if (bot && bot.isConfigured()) await bot.sendMessage(tg.OWNER_ID, t, o).catch(() => {}); };
  const sink = { notes: [], warnings: [], confirms: [], media: [], deliver };
  const text = String(command || '').slice(0, 20000);
  // A.R.A. has no Confirm cards (server/araConfirm.js): his plain yes to her one question runs what was waiting.
  const AC = require('../araConfirm');
  const acx = { persona, userText: String(asked || '') };
  const yes = await AC.takeYes(acx.userText, acx).catch(() => ({ notes: [], warnings: [], ran: [] }));
  const yesLines = [...yes.notes.map((n) => `✓ ${n}`), ...yes.warnings.map((w) => `⚠️ ${w}`)];
  if (!rt.findTags(text).length) {
    if (yes.ran.length) return `WHAT RAN (authoritative):\n${yesLines.join('\n')}`;
    return 'No command tag in that. Put the exact tag you would write in chat, e.g. [READ_CALENDAR] or [ADD_TASK: title | notes].';
  }
  // what they said on this call and before it, so a hand-off ("tell him to take his time") carries who and what it is about
  const said = await require('../db').query('SELECT role, content FROM tg_messages WHERE persona = $1 ORDER BY ts DESC, id DESC LIMIT 14', [persona]).then((x) => (x.rows || []).reverse()).catch(() => []);
  const convo = said.map((m) => `${m.role === 'user' ? 'Mr. Burrus' : ((require('../personas').ROSTER[persona] || {}).name || 'A.R.A.')}: ${String(m.content || '').replace(/\s+/g, ' ').slice(0, 700)}`).join('\n');
  if (rt.findTags(text).some((t) => t.name === 'RELAY_TO')) sink.meant = require('../delegation').whoFor(String(asked || ''), said).catch(() => null);
  const lookups = await rt.runInjections(text, persona, { depth: 0, asked: String(asked || ''), sink, track: T, convo: `${convo}\nMr. Burrus: ${String(asked || '')}` }).catch((e) => `lookups failed: ${e.message}`);
  if (T) T.check();
  const fx = await rt.applyEffects(text, deliver, persona, { ownerText: String(asked || '') })
    .catch((e) => ({ notes: [], warnings: [`actions failed: ${e.message}`], confirms: [] }));
  const st = await AC.settle([...(fx.confirms || []), ...sink.confirms], acx).catch((e) => ({ notes: [], warnings: [`couldn't settle her actions: ${e.message}`], confirms: [...(fx.confirms || []), ...sink.confirms], ask: '' }));
  const confirms = st.confirms;
  for (const c of confirms) {
    if (!bot || !bot.isConfigured()) break;
    await bot.sendMessage(tg.OWNER_ID, `${c.label}?\n\n${c.detail}`, { log: false, reply_markup: { inline_keyboard: [(c.buttons && c.buttons.length ? c.buttons.map((b) => [{ text: b.text, callback_data: b.data }]).flat() : [{ text: '✅ Confirm', callback_data: `ok:${c.id}` }, { text: '✖ Cancel', callback_data: `no:${c.id}` }])] } }).catch(() => {});
  }
  const media = [...require('../telegramMedia').mediaFromTags(rt.findTags(text)), ...sink.media];
  if (media.length && bot && bot.isConfigured()) await require('../telegramMedia').sendMedia(bot, tg.OWNER_ID, media).catch(() => {});
  const receipts = [...yesLines, ...st.notes.map((n) => `✓ ${n}`), ...st.warnings.map((w) => `⚠️ ${w}`), ...(st.ask ? [`NOT RUN — ask him this, in your own words, and run nothing until he says yes: ${st.ask}`] : []), ...fx.notes.map((n) => `✓ ${n}`), ...sink.notes.map((n) => `✓ ${n}`), ...fx.warnings.map((w) => `⚠️ ${w}`), ...sink.warnings.map((w) => `⚠️ ${w}`),
    ...confirms.map((c) => `⏳ waiting on his Confirm tap on Telegram: ${c.label}`), ...media.map((m) => `✓ ${String(m.name || 'media').toLowerCase().replace(/_/g, ' ')} sent to him on Telegram`)];
  return [lookups ? `RESULTS:\n${String(lookups).slice(0, 12000)}` : '', receipts.length ? `WHAT RAN (authoritative):\n${receipts.join('\n')}` : (lookups ? '' : 'Nothing ran.')].filter(Boolean).join('\n\n');
}

const r = express.Router();
// Her mood line alone, for the app's voice script (araSpokenScript).
r.get('/mood', async (req, res) => { res.json({ line: '' }); // no mood any more (2026-12-21); kept so older apps get an empty one
 });
// A live voice call from the phone runs on his Grok subscription (owner, 2026-12-21: "take out the grok api"). The phone used to open the
// socket with the metered key saved in its Settings. Behind the server key like every route here; the token is short-lived, sent to his
// own phone only, never logged.
r.get('/grok-live', async (req, res) => {
  const G = require('../grokSub');
  res.set('cache-control', 'no-store');
  try {
    const token = G.enabled() ? await G.accessToken() : null;
    if (!token) return res.status(503).json({ error: 'the Grok subscription is not logged in: say "log in to Grok" to A.R.A.' });
    G.record({ path: 'subscription', ok: true, status: 200, model: 'grok-voice-latest', job: 'live call' });
    res.json({ token });
  } catch (e) { console.error(`grok sub failed: live call: ${G.scrub(e.message)}`); res.status(502).json({ error: `the Grok subscription refused: ${G.scrub(e.message).slice(0, 200)}` }); }
});
r.post('/run', async (req, res) => {
  const { persona = 'ara', command, asked } = req.body || {};
  if (!['ara', 'jarvis'].includes(persona)) return res.status(400).json({ error: 'live commands are A.R.A.\'s and J.A.R.V.I.S.\'s' }); // his own calls were refused, so nothing he was told on one ever ran (2026-12-30)
  try { res.json({ result: await runLive(persona, command, asked) }); }
  catch (e) { console.error('shared failed: live command:', e.message); res.status(500).json({ error: e.message }); }
});
// His camera on a live call with J.A.R.V.I.S. (server/liveEyes.js): what is in view, or the answer to one question about it.
r.post('/see', async (req, res) => {
  res.set('cache-control', 'no-store');
  try { res.json(await require('../liveEyes').see(req.body || {})); }
  catch (e) { res.status(e.code === 400 ? 400 : 503).json({ error: e.message }); }
});
// His hands on the phone on that call (server/phoneHands.js): the next thing to do on the screen, or what his answer to "Send it?" means.
r.post('/hands', async (req, res) => {
  res.set('cache-control', 'no-store');
  const H = require('../phoneHands'), b = req.body || {};
  try { res.json(b.judge ? await H.answer(b.judge) : b.planning ? await H.plan(b) : await H.step(b)); }
  catch (e) { res.status(e.code === 400 ? 400 : 503).json({ error: e.message }); }
});
// What J.A.R.V.I.S. can do on a live call: run_command (/run) runs his Telegram tags, and the app's own prompt only knows the app's.
r.get('/live-tools', async (req, res) => {
  const persona = String(req.query.persona || '');
  if (persona !== 'jarvis') return res.json({ block: '' });
  try { res.json({ block: await liveTools(persona) }); }
  catch (e) { console.error(`shared route failed: live tools: ${e.message}`); res.status(500).json({ error: e.message }); }
});
r.get('/context', async (req, res) => {
  try { res.json({ block: await context(String(req.query.persona || ''), String(req.query.asked || '').slice(0, 1500), { says: req.query.says === '1' }) }); }
  catch (e) { console.error(`shared route failed: context: ${e.message}`); res.status(500).json({ error: e.message }); }
});
r.post('/tags', async (req, res) => {
  const { persona = '', text = '', asked = '' } = req.body || {};
  try { res.json({ results: await tags(String(persona), String(text), String(asked)) }); }
  catch (e) { console.error(`shared route failed: tags: ${e.message}`); res.status(500).json({ error: e.message }); }
});
// The app's A.R.A. chat: her reply turned out to be real work. The server does it (the same background turn as Telegram's,
// server/araDesk.js), she tells him she's on it, and the answer lands in their thread and on her bot.
r.post('/doing', async (req, res) => {
  const text = String((req.body || {}).asked || '').trim(), tags = (req.body || {}).tags;
  const AD = require('../araDesk');
  if (!text || !Array.isArray(tags) || !AD.enabled() || !AD.needsDoing(tags.map(String))) return res.json({ said: '' });
  try { res.json({ said: (await require('./telegram').araFromApp(text)) || '' }); }
  catch (e) { console.error(`ara desk failed: from the app: ${e.message}`); res.status(500).json({ error: e.message }); }
});
r.post('/follow', async (req, res) => {
  const { persona = '', reply = '', asked = '', final = false, tags } = req.body || {};
  try { res.json({ ...follow(String(persona), String(reply), String(asked), !!final, Array.isArray(tags) ? tags : null), ...(await followClaims(String(persona), String(reply), String(asked), !!final, tags)) }); }
  catch (e) { console.error(`shared route failed: follow: ${e.message}`); res.status(500).json({ error: e.message }); }
  if (final && persona === 'ara') require('../araList').after({ asked: String(asked), reply: String(reply), receipts: Array.isArray(tags) ? tags.map((t) => `${t} ran (only its name reached this check)`) : [], running: require('../araDesk').knows() }); // the app's chat keeps the same list
});

// Did he mean to bring the team in? (owner, 2026-12-11; server/teamIntent.js). The app asks this when its own relay gate
// (relayAllowed) said no and relayNeedsJudgment said the call is his meaning to read. `yes` only on a clear YES.
r.post('/team-intent', async (req, res) => {
  const { persona = '', target = '', asked = '', lastReply = '' } = req.body || {};
  try {
    const P = require('../personas');
    const ok = P.relayAllowed(String(asked), String(target), String(persona), '') ? 'yes'
      : (P.relayNeedsJudgment(String(asked), String(target), String(persona))
        && await require('../teamIntent').verdict({ userText: String(asked), persona: String(persona), target: String(target), lastReply: String(lastReply).slice(-1500) }));
    res.json({ yes: ok === 'yes', unsure: ok === 'unsure' }); // wantsTeam's answer, plus "ask him"
  } catch (e) { console.error(`team intent failed: app route: ${e.message}`); res.json({ yes: false }); }
});

// The one word / verse / fact of the day (owner, 2026-11-28: "Ara brief and HUD don't show
// matching word of day, verse or fact"). GET generates today's set if missing and returns the
// server's hud_state values; POST changes them ([SET_WORD] etc. from the app).
r.get('/daily', async (req, res) => {
  try { res.json(await require('../dailyBriefing').readDaily()); }
  catch (e) { console.error(`shared route failed: daily: ${e.message}`); res.status(500).json({ error: e.message }); }
});
r.post('/daily', async (req, res) => {
  try { res.json(await require('../dailyBriefing').setDaily(req.body || {})); }
  catch (e) { console.error(`shared route failed: daily set: ${e.message}`); res.status(500).json({ error: e.message }); }
});

module.exports = r;
module.exports.context = context;
module.exports.tags = tags;
module.exports.follow = follow;
module.exports.followClaims = followClaims;
module.exports.runLive = runLive;
module.exports.SHARED = SHARED;
module.exports._setDeps = (x) => { deps = x; };
