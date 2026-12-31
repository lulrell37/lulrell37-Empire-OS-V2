require('dotenv').config();
require('./serverLog').install(); // keeps recent log lines + failed AI calls for [SERVER_LOGS] / [AI_ERRORS] / GET /diag
const express = require('express');
const cron = require('node-cron');
// Every scheduled loop runs behind his spoken on/off switch (server/switches.js):
// switched off, the run is skipped until he says to turn it back on.
// Each slot runs once (claimSlot): a second server process, or a stalled one firing
// late, finds the slot taken and skips; a database it can't reach means skip too,
// never run blind (2026-11-27: two quiz sets at once during the crash loop).
// A run skipped because its switch is off or he said he's busy is recorded (cronWatch):
// the sentinel tells him a loop is still off, and [SWITCHES] says what was skipped.
const guarded = (key, slot, fn) => async () => {
  const cw = require('./cronWatch');
  if (!(await require('./switches').isOn(key).catch(() => true))) return cw.skipped(key, 'switch');
  if (await require('./away').keyAway(key).catch(() => false)) return cw.skipped(key, 'away'); // he told that persona he's busy
  if (!(await claimSlot(`${key}|${slot}`))) return;
  try { return await fn(); } catch (e) { console.error(`${key.replace(/_/g, ' ')} failed: ${e && e.message}`); } // a job that throws is never an unhandled rejection
};
const schedule = (key, spec, fn, opts) => cron.schedule(spec, guarded(key, spec, fn), opts);
// Runs at the times he set by saying so (server/knobs.js), read again every minute: changing one needs no restart.
const knobs = require('./knobs');
knobs.start();
const timed = (key, knob, fn, days = '*') => { const go = guarded(key, knob, fn); return cron.schedule(`* * * * ${days}`, () => { if (knobs.isTime(knob)) return go(); }, { timezone: 'America/New_York' }); };
const { claimSlot } = require('./cronClaims');
const db = require('./db');
const auth = require('./auth');
const { runNudgeCycle } = require('./pushSender');
const { runDailyBriefing } = require('./dailyBriefing');
const morningBrief = require('./morningBrief');
const { runCouncilMeeting, endCouncilLive } = require('./councilMeeting');
const { runScoutSignalCycle } = require('./autoScout');
const telegram = require('./telegram');
const talonAutoTrade = require('./talonAutoTrade');
const newsWire = require('./newsWire');
const scoutOutreach = require('./scoutOutreach');
const autoAtlas = require('./autoAtlas');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// blessedvisionary.com, once its domain points here, is Blessed Visionary's website at its root
// (routes/blessedSite.js); every other host goes on to the routes below untouched.
app.use(require('./routes/blessedSite').byHost);

// Replit's deployment healthcheck hits / — answer it, or the deployment is
// reported unhealthy (it was getting a 500).
app.get('/', (req, res) => res.status(200).send('ok'));

app.get('/health', (req, res) => {
  const { subscriptionStatus, creditStatus } = require('./llm');
  res.json({ ok: true, service: 'empire-os-backend', ts: Date.now(), code: require('./redeploy').codeInfo(), ai: { claudeSubscription: subscriptionStatus(), credits: creditStatus() }, jarvisEngine: require('./jarvisEngine').status() });
});

// AI proxy: no body parser — the request body is streamed straight through.
app.use('/ai', auth, require('./routes/ai'));
app.get('/diag', auth, (req, res) => res.json(require('./serverLog').diagJson()));
// The app's [REDEPLOY], after his tap on its confirm dialog (Telegram's is a Confirm card).
app.post('/redeploy', auth, (req, res) => require('./redeploy').requestRedeploy('app').then((text) => res.json({ text })).catch((e) => res.status(500).json({ error: e.message })));
// What's broken right now (server/sentinel.js) — the app's top strip reads it.
app.get('/weather/live', auth, (req, res) => require('./morningBrief').weatherLive(req.query.place).then((text) => res.json({ text })).catch((e) => res.status(502).json({ error: e.message })));
app.post('/features/request', auth, express.json(), (req, res) => require('./featureRequests').request(String(req.body.persona || 'ara'), String(req.body.need || ''), { asked: String(req.body.asked || ''), from: 'app' }).then((text) => res.json({ text })).catch((e) => res.status(500).json({ error: e.message })));
app.get('/workers/history', auth, (req, res) => require('./workers').history(String(req.query.q || ''), Math.min(20, Number(req.query.limit) || 6)).then((items) => res.json({ items })).catch((e) => res.status(500).json({ error: e.message })));
app.get('/workers', auth, (req, res) => require('./workers').forApp().then((items) => res.json({ items })).catch((e) => res.status(500).json({ error: e.message })));
// The app strip's Stop (owner, 2026-12-11): exactly the one tapped, by id.
app.post('/workers/:id/stop', auth, (req, res) => require('./workers').stopById(String(req.params.id)).then((r) => res.json({ ok: r.ok, text: r.text })).catch((e) => res.status(500).json({ error: e.message })));
app.post('/jobs/:id/cancel', auth, async (req, res) => {
  try {
    const J = require('./jobProgress'); await J.load();
    const id = String(req.params.id).replace(/^job-/, '');
    const j = J.cancel(id, 'owner (app)');
    res.json(j ? { ok: true, text: `Cancelled ${J.personaName(j.persona)}'s job "${j.title}". Nothing else was touched.` } : { ok: false, text: 'That job already ended.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/jobs', auth, (req, res) => require('./jobProgress').forApp().then((items) => res.json({ items })).catch((e) => res.status(500).json({ error: e.message })));
app.get('/sentinel', auth, (req, res) => require('./sentinel').status().then((items) => res.json({ items })).catch((e) => res.status(500).json({ error: e.message })));

// JSON APIs.
const json = express.json({ limit: '25mb' });
app.use('/sync', auth, json, require('./routes/sync'));
app.use('/push', auth, json, require('./routes/push'));
app.use('/google', auth, json, require('./routes/google'));
app.use('/trade', auth, json, require('./routes/trade'));
app.use('/osapp', auth, require('./routes/osapp').router()); // the app's screens in a browser: a short-lived Google key, and calls to services that refuse web pages
app.use('/health', auth, json, require('./routes/health')); // the watch's daily summaries (Health Connect, from the app)
app.use('/council', auth, json, require('./routes/council'));
app.use('/stephanie', auth, json, require('./routes/stephanie'));
app.use('/shared', auth, json, require('./routes/shared')); // the app's copy of Telegram's switches, news, quiz and follow-through
app.use('/memory', auth, json, require('./routes/memory')); // the app's way to the server's own memory (step 2)
app.use('/chat', auth, json, require('./routes/chat'));
app.use('/game', auth, json, require('./routes/game')); // Empire City: save, money, talk, feed, HUD, phone notifications, his personal Telegram // one thread per persona, app + Telegram; desk alerts split out for the activity tab
app.use('/jarvis', auth, json, require('./routes/jarvis'));
app.use('/clips', auth, json, require('./routes/clips'));
app.use('/browse', auth, json, require('./routes/browse'));
app.use('/logins', require('./liveLogin').router(auth)); // he signs the personas' browser in himself, live
// Is the server's memory answering — a live probe, plus how many facts each persona has (?counts=ara,jarvis).
const memoryStatus = async (req, res) => {
  const { memorySearch, memoryAll, memoryHealth } = require('./memory');
  await memorySearch('ara', 'status check', { topK: 1 });
  const health = memoryHealth();
  const counts = {};
  if (req.query.counts) {
    for (const id of String(req.query.counts).split(',').slice(0, 20)) {
      const all = await memoryAll(id.trim(), { max: 5000 });
      counts[id.trim()] = { memories: all.length, newest: all[0] ? require('./memory').memoryLine(all[0]).slice(1, 11) : null, oldest: all.length ? require('./memory').memoryLine(all[all.length - 1]).slice(1, 11) : null };
    }
  }
  res.json({ engine: 'server', ...health, counts });
};
app.get('/memory-status', auth, memoryStatus);


// Telegram bots — one headless front door per persona. Each webhook is guarded
// by its own persona-namespaced secret path + header + owner-id check (no bearer).
app.use('/telegram', express.json({ limit: '1mb' }), require('./routes/telegram'));
// The website desk's pages (server/siteDesk.js): public, since the business owners open them.
app.use('/sites', require('./routes/sites'));
// Printify's order webhooks (server/printify.js): raw body for the X-Pfy-Signature check, no bearer.
app.post('/printify/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => require('./printify').webhook(req).then((s) => res.sendStatus(s)).catch((e) => { console.error(`printify failed: webhook: ${e.message}`); res.sendStatus(500); }));
// Shopify's order webhooks (server/shopify.js): raw body for the X-Shopify-Hmac-Sha256 check, no bearer.
app.post('/shopify/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => require('./shopify').webhook(req).then((s) => res.sendStatus(s)).catch((e) => { console.error(`shopify failed: webhook: ${e.message}`); res.sendStatus(500); }));
// A code worker (on its GitHub runner) downloading a Drive file its task names:
// token from workers.fileGrant (only that worker, only those files, hours not days).
app.get('/worker-files/:id', async (req, res) => {
  const id = String(req.params.id || '');
  try {
    // Any file in his Drive for a running worker (its tools token + x-worker), or the files its task named (files token).
    const tok = String(req.get('x-worker-token') || '');
    const ok = await require('./workers').fileGrant(tok, id) || (req.get('x-worker') && await require('./workerTools').toolGrant(tok, String(req.get('x-worker'))));
    if (!/^[\w-]{20,}$/.test(id) || !ok) return res.status(403).json({ error: 'no access to that file' });
    if (id.startsWith('local-')) {
      const lf = require('./localMedia').stream(id); // re-checked: still inside an allowed saved-media folder
      if (!lf) return res.status(403).json({ error: 'no access to that file' });
      res.set({ 'Content-Type': lf.mime, 'Content-Disposition': `attachment; filename="${String(lf.name).replace(/[^\w. -]/g, '_')}"`, 'Cache-Control': 'no-store', 'Content-Length': String(lf.size) });
      return lf.stream.on('error', (e) => { console.error(`workers failed: local file: ${e.message}`); res.destroy(e); }).pipe(res);
    }
    const f = await require('./google').driveStream(id, { format: String(req.query.format || '') });
    res.set({ 'Content-Type': f.mime, 'Content-Disposition': `attachment; filename="${String(f.name).replace(/[^\w. -]/g, '_')}"`, 'Cache-Control': 'no-store' });
    if (f.size) res.set('Content-Length', String(f.size));
    const { Readable } = require('stream');
    Readable.fromWeb(f.body).on('error', (e) => { console.error(`workers failed: file ${id}: ${e.message}`); res.destroy(e); }).pipe(res);
  } catch (e) {
    console.error(`workers failed: file ${id}: ${e.message}`);
    if (!res.headersSent) res.status(502).json({ error: e.message });
  }
});
// A code worker downloading one of his Telegram photos its task / a message named (workers.photoGrant).
app.get('/worker-photos/:name', async (req, res) => {
  try {
    const f = await require('./workers').photoGrant(String(req.get('x-worker-token') || ''), String(req.get('x-worker') || ''), String(req.params.name || ''));
    if (!f) return res.status(403).json({ error: 'no access to that photo' });
    res.set({ 'Cache-Control': 'no-store' });
    res.sendFile(f);
  } catch (e) {
    console.error(`workers failed: photo ${req.params.name}: ${e.message}`);
    if (!res.headersSent) res.status(502).json({ error: e.message });
  }
});
// A code worker uploading images / video / any file to his Drive (server/jobFiles.js): the job's own token,
// raw body streamed to disk, nothing shared publicly.
app.get('/drive-files', auth, (req, res) => require('./jobFiles').hisFiles(req, res)); // his own big files (the game's models) into his Drive, never shared
app.post('/drive-files', auth, (req, res) => require('./jobFiles').hisFiles(req, res));
app.post('/worker-upload/:id', (req, res) => require('./jobFiles').handler(req, res));
// A code worker running J.A.R.V.I.S.'s command tags (server/workerTools.js): per-worker token;
// anything that acts in the world waits for his Confirm tap.
app.post('/worker-tools/:id', express.text({ type: '*/*', limit: '400kb' }), (req, res, next) => {
  if (typeof req.body === 'string' && /^\s*\{/.test(req.body)) { try { req.body = JSON.parse(req.body); } catch { /* raw text */ } }
  next();
}, require('./workerTools').handler);
// A running worker's inbox, polled every ~20 s by its job (worker.yml) so J.A.R.V.I.S.'s [WORKER_MESSAGE] reaches it
// within seconds (a Claude Code hook puts it in front of the job after its next action), not only between plan steps.
app.get('/worker-inbox/:id', (req, res) => require('./workerTools').inboxHandler(req, res));
// The whole server API for a running worker (server/workerApi.js): his workers are him, no limits; acting-in-the-world
// writes still go through the tags' Confirm cards.
require('./workerApi').mount(app);
// His own website, "Welcome to The Empire" (server/site-empire, rebuilt from his Canva design): public.
app.use('/etsy', require('./routes/etsy'));
app.use('/elevencreative', require('./routes/elevenCreative'));
app.use('/empire', require('./routes/empireSite').router);
// Blessed Visionary's website (server/site-blessed): public, also at the root of blessedvisionary.com.
app.use('/blessed', require('./routes/blessedSite').router);
// Either site while it is still on a branch: /preview/empire/<job number>/ (server/sitePreview.js).
app.use('/preview', require('./sitePreview').router);
// Empire City, the game and the app's home screen (routes/city.js): public page + its streamed files, from the `empire-city`
// release; its data calls need the key.
app.use('/city', require('./routes/city').router);
setTimeout(() => require('./routes/city').prewarm(), 4 * 60e3).unref();
setTimeout(() => require('./routes/empireSite').prewarm(), 3 * 60e3).unref();

app.use((req, res) => res.status(404).json({ error: 'not found' }));
app.use((err, req, res, next) => {
  console.error('unhandled', err);
  if (!res.headersSent) res.status(500).json({ error: 'internal error' });
});

// One stray rejection (e.g. the app dropping a request mid-upload) used to exit
// the process — every bot, cron and app call down until Replit restarted it.
process.on('unhandledRejection', (e) => console.error('unhandled rejection', e));

// Stall monitor: when the server bogs down (memory filling up, or something
// hogging the event loop), say so in the log, so boot.js's freeze report (which
// carries the last log lines) and [SERVER_LOGS] show which one it was.
{
  const v8 = require('v8');
  let last = Date.now();
  setInterval(() => {
    const lag = Date.now() - last - 30000;
    last = Date.now();
    const h = v8.getHeapStatistics();
    const heapPct = Math.round((h.used_heap_size / h.heap_size_limit) * 100);
    const rss = Math.round(process.memoryUsage().rss / 1048576);
    if (lag > 5000 || heapPct > 80) console.warn(`server stalled: event loop ${Math.round(lag / 1000)}s late, heap ${heapPct}% of limit, rss ${rss} MB`);
  }, 30000).unref();
}

const PORT = process.env.PORT || 3000;
db.init()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => console.log(`Empire OS backend listening on :${PORT}`));
    // After a redeploy (or a fall back), A.R.A. says so — once the bots are up.
    setTimeout(() => require('./redeploy').onBoot().catch((e) => console.error('redeploy report failed:', e.message)).finally(() => require('./redeploy').heartbeat()), 15000);
    require('./redeploy').guardReports();
    // A J.A.R.V.I.S. turn the restart cut off: he says so on Telegram and picks it back up.
    setTimeout(() => require('./jarvisEngine').recover().catch((e) => console.error('jarvis recover failed:', e.message)), 25000);
    setTimeout(() => require('./workers').seedLessons().catch((e) => console.error('job lessons failed:', e.message)), 240000);
    setTimeout(() => require('./workers').recover().catch((e) => console.error('workers failed: recover:', e.message)), 30000);
    setTimeout(() => require('./tradeJournal').fixBadFills().catch((e) => console.error('trade journal failed: bad-fill fix:', e.message)), 45000);
    // Persona jobs the restart cut off (clip scans, edits, transcripts, research): A.R.A. says so and each restarts once. Waits for a healthy server.
    setTimeout(() => require('./araDesk').recover().catch((e) => console.error('ara desk failed: recover:', e.message)), 50000); // what A.R.A. was doing when the server restarted
    setTimeout(() => require('./jobProgress').recover().catch((e) => console.error('jobs failed: recover:', e.message)), 60000);
    // A build a persona asked J.A.R.V.I.S. for just went live: she comes back to him with the answer.
    // Fixes this restart put live are replayed on the live server (server/fixVerify.js).
    setTimeout(() => require('./fixVerify').afterBoot().catch((e) => console.error('fix verify failed: after boot:', e.message)), 90000);
    setTimeout(() => require('./featureRequests').followUps().catch((e) => console.error('feature requests failed:', e.message)), 40000);
    // His personal Telegram in Empire City (server/tgUser.js): connects only once he has signed in from the game; TG_USER=off / switch tg_user.
    setTimeout(() => { try { require('./tgUser').start(); } catch (e) { console.error(`tg user failed: ${e.message}`); } }, 50000);
    setTimeout(() => require('./claimCheck').followUps().catch((e) => console.error('claim check failed: follow-ups:', e.message)), 42000);
    startNudgeCron();
    startReminderCron();
    startDailyBriefingCron();
    startMorningBriefCron();
    startWordReminderCron();
    startCouncilCron();
    startExecTeamCron();
    startScoutSignalCron();
    startTalonAutoTradeCron();
    startBuildPollCron();
    startNewsWireCron();
    startAutoClipCron();
    startSiteDeskCron();
    startOpenThreadsCron();
    startOwnerProfileCron();
    startChatBackupCron();
    startChatLogsCron();
    startNightlyReviewCron();
    startJarvisNightlyCron();
    startLeadCron();
    startGapAuditCron();
    startMemoryMirrorCron();
    startDayNudgeCron();
    startMoneyWatchCron();
    startScoutOutreachCron();
    startAutoAtlasCron();
    startSentinelCron();
    startAtlasInvestCron();
    startSeleneTrendsCron();
    startWokeTheoryCron();
    startStephanieQuizCron();
    startHavenCheckupCron();
    startBookReportsCron();
    startIdeaCardsCron();
    startBookFollowCron();
    startMondayScriptsCron();
    registerTelegramWebhook();
  })
  .catch((e) => {
    console.error('DB init failed:', e.message);
    process.exit(1);
  });

// The scheduled nudge sender. Ticks every 30 minutes; each nudge's own time
// window + push_log keep it to one send per occurrence. Set NUDGES=off to
// disable (e.g. for a second instance or local dev).
// R.O.G.U.E.'s auto clips: watched channels' new uploads, every 20 min.
function startAutoClipCron() {
  if (String(process.env.AUTO_CLIP || '').toLowerCase() === 'off') return console.log('auto clip cron disabled (AUTO_CLIP=off)');
  const autoClip = require('./autoClip');
  schedule('auto_clip', '*/20 * * * *', () => autoClip.tick().catch((e) => console.error('auto clip failed:', e.message)));
  console.log('auto clip cron scheduled (every 20m)');
}

// The website desk: S.C.O.U.T. finds businesses, J.A.R.V.I.S. builds their sites, S.C.O.U.T. emails them.
function startSiteDeskCron() {
  if (String(process.env.SITE_DESK || '').toLowerCase() === 'off') return console.log('site desk cron disabled (SITE_DESK=off)');
  const desk = require('./siteDesk');
  schedule('site_desk', '10,40 * * * *', () => desk.tick().then((r) => r && !r.skipped && console.log('site desk:', JSON.stringify(r))).catch((e) => console.error('site desk failed:', e.message)));
  console.log('site desk cron scheduled (every 30m, 9 AM-6 PM ET)');
}

// Open threads: topics he started and set aside, kept in the Drive note "Open Threads".
function startOpenThreadsCron() {
  if (String(process.env.OPEN_THREADS || '').toLowerCase() === 'off') return console.log('open threads cron disabled (OPEN_THREADS=off)');
  const ot = require('./openThreads');
  schedule('open_threads', '15 */3 * * *', () => ot.tick().catch((e) => console.error('open threads failed:', e.message)));
  console.log('open threads cron scheduled (every 3h)');
}

// Every persona's memory, on the server (server/memoryStore.js; Mem0 removed 2026-12-17).
function startMemoryMirrorCron() {
  const ms = require('./memoryStore');
  // Every 6 h: search vectors for any fact still without one.
  const run = () => ms.tick().then((r) => r.embedded && console.log('server memory: vectors', JSON.stringify(r))).catch((e) => console.error('server memory failed:', e.message));
  schedule('memory_mirror', '20 */6 * * *', run);
  // Pull facts out of new exchanges (also kicked on each add).
  schedule('server_memory', '*/2 * * * *', () => ms.extractTick().then((r) => (r.done || r.failed) && console.log('server memory:', JSON.stringify(r))).catch((e) => console.error('server memory failed:', e.message)));
  // The backfill: the server's own memory from its saved inputs and conversations.
  // Every 5 min, a bounded batch, until complete (then each run returns at once).
  // Only 12:00-4:59 AM ET (what's happening now comes first; the ET hour is checked in
  // scheduledBackfill, DST-safe). Not started in the first 3 minutes after boot.
  schedule('memory_backfill', '*/5 * * * *', async () => {
    if (!ms.inBackfillWindow()) return;
    if (process.uptime() < 180) return;
    const r = await ms.scheduledBackfill().catch((e) => { console.error('memory backfill failed:', e.message); return {}; });
    if (r.units || r.embedded) console.log('memory backfill:', JSON.stringify(r));
  });
  // A job the crash guard gave up on stays off, and he's reminded once a day (not gated by that job's own switch).
  schedule('memory_guard', '5 * * * *', () => ms.guardReminders().catch((e) => console.error('memory backfill failed: guard reminder:', e.message)));
  // A backfill running when the server last went down is paused (resumes by itself, memoryStore's crash guard) and he's told.
  setTimeout(() => ms.bootCheck().catch((e) => console.error('memory backfill failed: boot check:', e.message)), 60 * 1000).unref();
  console.log('server memory crons scheduled');
}

// Every conversation, backed up to his Drive nightly (server/chatBackup.js).
function startChatBackupCron() {
  if (String(process.env.CHAT_BACKUP || '').toLowerCase() === 'off') return console.log('chat backup cron disabled (CHAT_BACKUP=off)');
  const cb = require('./chatBackup');
  schedule('chat_backup', '10 3 * * *', () => cb.tick().then((r) => r.backedUp && console.log('chat backup:', JSON.stringify(r))).catch((e) => console.error('chat backup failed:', e.message)), { timezone: 'America/New_York' });
  console.log('chat backup cron scheduled (3:10 AM ET)');
}

// Readable daily chat logs per persona, appended to Drive notes (server/chatLogs.js).
function startChatLogsCron() {
  if (String(process.env.CHAT_LOGS || '').toLowerCase() === 'off') return console.log('chat logs cron disabled (CHAT_LOGS=off)');
  const cl = require('./chatLogs');
  // Messages are appended live (debounced, chatLogs.notify); this is the catch-up.
  schedule('chat_logs', '25 3 * * *', () => cl.tick().then((r) => r.days && console.log('chat logs:', JSON.stringify(r))).catch((e) => console.error('chat logs failed:', e.message)), { timezone: 'America/New_York' });
  // Backfill of all past days (and anything a restart missed) shortly after boot; an id mark makes it a no-op once caught up.
  setTimeout(() => cl.tick().then((r) => r.days && console.log('chat logs:', JSON.stringify(r))).catch((e) => console.error('chat logs failed:', e.message)), 3 * 60 * 1000).unref();
  console.log('chat logs: live append on, 3:25 AM ET catch-up scheduled');
}

// Nightly review of every chat: friction found, one worker fixes the roots (server/nightlyReview.js).
function startNightlyReviewCron() {
  if (String(process.env.NIGHTLY_REVIEW || '').toLowerCase() === 'off') return console.log('nightly review cron disabled (NIGHTLY_REVIEW=off)');
  const nr = require('./nightlyReview');
  schedule('nightly_review', '0 4 * * *', () => nr.tick().then((r) => r.findings !== undefined && console.log('nightly review:', JSON.stringify(r))).catch((e) => console.error('nightly review failed:', e.message)), { timezone: 'America/New_York' });
  console.log('nightly review cron scheduled (4:00 AM ET)');
}

// J.A.R.V.I.S.'s 9 PM ET status report: finished today, waiting to ship, running (server/jarvisNightly.js).
function startJarvisNightlyCron() {
  const jn = require('./jarvisNightly');
  if (!jn.enabled()) return console.log('jarvis nightly report disabled (JARVIS_NIGHTLY=off)');
  timed('jarvis_nightly', 'times_jarvis_nightly', () => jn.tick().catch((e) => console.error('jarvis nightly failed:', e.message)));
  console.log('jarvis nightly report scheduled (9:00 PM ET)');
}

// J.A.R.V.I.S. looks in on everything on his list every half hour and starts the next one (server/theLead.js).
function startLeadCron() {
  const L = require('./theLead');
  if (!L.enabled()) return console.log('jarvis lead disabled (JARVIS_LEAD=off)');
  schedule('jarvis_lead', '12,42 * * * *', () => L.tick().then((r) => { if (r && (r.started || r.told)) console.log('jarvis lead:', JSON.stringify(r)); }).catch((e) => console.error('jarvis lead failed:', e.message)));
}

// Weekly code gap audit: Sundays 12-5 AM ET, four code workers, nothing ships on its own (server/gapAudit.js).
function startGapAuditCron() {
  if (String(process.env.GAP_AUDIT || '').toLowerCase() === 'off') return console.log('gap audit cron disabled (GAP_AUDIT=off)');
  const ga = require('./gapAudit');
  // Every 30 min through the window on Sundays: the code runs once per ET date; the extra ticks only retry a worker that couldn't start.
  schedule('gap_audit', '10,40 0-4 * * 0', () => ga.tick().then((r) => r.started && r.started.length && console.log('gap audit:', JSON.stringify(r))).catch((e) => console.error('gap audit failed:', e.message)), { timezone: 'America/New_York' });
  console.log('gap audit cron scheduled (Sundays 12-5 AM ET)');
}

// How Mr. Burrus works: preferences and corrections learned for every persona.
function startOwnerProfileCron() {
  if (String(process.env.OWNER_PROFILE || '').toLowerCase() === 'off') return console.log('owner profile cron disabled (OWNER_PROFILE=off)');
  const op = require('./ownerProfile');
  schedule('owner_profile', '45 */6 * * *', () => op.tick().catch((e) => console.error('owner profile failed:', e.message)));
  setTimeout(() => op.tidy().then((r) => (r.tidied || r.wrote) && console.log('owner profile tidy:', JSON.stringify(r))).catch((e) => console.error('owner profile failed: tidy:', e.message)), 4 * 60000).unref();
  console.log('owner profile cron scheduled (every 6h)');
}

// Thinking ahead during the day: A.R.A. nudges only when something needs him.
function startDayNudgeCron() {
  if (String(process.env.DAY_NUDGE || '').toLowerCase() === 'off') return console.log('day nudge cron disabled (DAY_NUDGE=off)');
  const dn = require('./dayNudge');
  timed('day_nudge', 'times_day_nudge', () => dn.tick().catch((e) => console.error('day nudge failed:', e.message)));
  console.log('day nudge cron scheduled (11 AM, 3 PM, 7 PM ET)');
}

// A.T.L.A.S.'s money watch: money in/out logged from his email every 2h.
function startMoneyWatchCron() {
  if (String(process.env.MONEY_WATCH || '').toLowerCase() === 'off') return console.log('money watch cron disabled (MONEY_WATCH=off)');
  schedule('etsy', '*/15 * * * *', () => require('./etsy').tick().catch((e) => console.error('etsy failed:', require('./etsy').scrub(e.message))));
  const mw = require('./moneyWatch');
  schedule('money_watch', '30 */2 * * *', () => mw.tick().catch((e) => console.error('money watch failed:', e.message)));
  schedule('money_watch', '45 21 * * *', () => mw.dailyReport().catch((e) => console.error('money watch failed:', e.message)), { timezone: 'America/New_York' });
  schedule('money_watch', '50 21 * * *', () => mw.monthReport().catch((e) => console.error('money watch failed:', e.message)), { timezone: 'America/New_York' });
  console.log('money watch cron scheduled (every 2h, day report 9:45 PM ET)');
}

function startNudgeCron() {
  if (process.env.NUDGES === 'off') return console.log('nudge cron disabled (NUDGES=off)');
  schedule('nudges', '*/30 * * * *', () => {
    runNudgeCycle()
      .then((r) => { if (r.sent.length) console.log('nudges sent:', r.sent.join(', ')); })
      .catch((e) => console.error('nudge cycle failed:', e.message));
  });
  console.log('nudge cron scheduled (every 30m)');
}

// A.R.A.'s timed reminders ([REMIND_ME]) — every minute, push whatever's due.
function startReminderCron() {
  if (process.env.REMINDERS === 'off') return console.log('reminder cron disabled (REMINDERS=off)');
  const reminders = require('./reminders');
  schedule('autos', '* * * * *', () => require('./autos').tick().then((r) => { if (r && r.ran) console.log('automations: ran', r.ran); }).catch((e) => console.error('automations failed:', e.message))); // his standing orders
  schedule('reminders', '* * * * *', () => reminders.tick().catch((e) => console.error('reminder cron failed:', e.message)));
  console.log('reminder cron scheduled (every minute)');
}

// Daily HUD content — Word + Fact (S.T.E.P.H.A.N.I.E.) and Verse (Abraham).
// 05:10 ET so it's ready before the owner's morning. Idempotent per day.
function startDailyBriefingCron() {
  if (process.env.DAILY_BRIEFING === 'off') return console.log('daily briefing cron disabled (DAILY_BRIEFING=off)');
  // The briefing runs on claudeText's chain (his Claude subscription, then Grok).
  // Idempotent per day, so 5:10 plus hourly retries until it's done (a missed or failed 5:10 no longer waits for the app).
  const go = (label) => () => runDailyBriefing()
    .then((r) => { console.log(`daily briefing${label}:`, JSON.stringify(r)); if (r && r.skipped && r.skipped !== 'disabled') console.error(`daily briefing failed: skipped (${r.skipped})`); })
    .catch((e) => console.error('daily briefing failed:', e.message));
  schedule('daily_briefing', '10 5 * * *', go(''), { timezone: 'America/New_York' });
  schedule('daily_briefing', '40 5-10 * * *', go(' (retry)'), { timezone: 'America/New_York' });
  go(' (startup)')();
  console.log('daily briefing cron scheduled (05:10 ET)');
}

// A.R.A.'s morning brief to the owner on Telegram — date, hourly weather,
// today's calendar, unread mail, news, then the HUD's Word / Verse / Fact.
// 06:00 ET, once a day; a boot between 6 and 11 sends a missed one.
// MORNING_BRIEF=off disables this instance's cron.
function startMorningBriefCron() {
  if (process.env.MORNING_BRIEF === 'off') return console.log('morning brief cron disabled (MORNING_BRIEF=off)');
  if (!telegram.botFor('ara') || !telegram.botFor('ara').isConfigured()) return require('./cronWatch').notScheduled('morning_brief', "morning brief cron off (A.R.A.'s Telegram bot not configured)");
  const report = (label) => (r) => { console.log(`morning brief${label}:`, JSON.stringify(r)); if (r && r.skipped && !/already sent|outside catch-up/.test(r.skipped)) console.error(`morning brief failed: skipped${label} (${r.skipped})`); };
  timed('morning_brief', 'times_morning_brief', () => {
    morningBrief.runMorningBrief()
      .then(report(''))
      .catch((e) => console.error('morning brief failed:', e.message));
  });
  // A 6:00 run that failed, was skipped or lost its slot is retried every 20 min until 11 AM (not at :00, so it never races the main run).
  schedule('morning_brief', '10,30,50 4-15 * * *', () => morningBrief.catchUp().then((r) => (r && /outside catch-up/.test(r.skipped || '') ? null : report(' (retry)')(r))).catch((e) => console.error('morning brief failed:', e.message)), { timezone: 'America/New_York' });
  morningBrief.catchUp().then(report(' (startup)')).catch((e) => console.error('morning brief failed: startup catch-up:', e.message));
  console.log('morning brief cron scheduled (06:00 ET)');
}

// A.R.A. re-sends the Word of the Day (definition + used in a sentence) every
// 3 hours after the brief: 9 AM, noon, 3, 6 and 9 PM ET. WORD_REMINDER=off stops it.
function startWordReminderCron() {
  if (process.env.WORD_REMINDER === 'off') return console.log('word reminder cron disabled (WORD_REMINDER=off)');
  if (!telegram.botFor('ara') || !telegram.botFor('ara').isConfigured()) return require('./cronWatch').notScheduled('word_reminder', "word reminder cron off (A.R.A.'s Telegram bot not configured)");
  timed('word_reminder', 'times_word_reminder', () => {
    morningBrief.runWordReminder()
      .then((r) => console.log('word reminder:', JSON.stringify(r)))
      .catch((e) => console.error('word reminder failed:', e.message));
  });
  console.log('word reminder cron scheduled (9a/12p/3p/6p/9p ET)');
}

// The nightly Empire Council — A.R.A. + the council discuss the businesses (with
// live web research) and set next steps. 05:00 ET, idempotent per day. No startup
// run: it's ~20+ Claude calls, the daily cron is enough.
// OFF by default (it's the biggest recurring spend on the account, and it needs
// the app synced to the backend to have anything to discuss). Set COUNCIL=on to
// bring it back.
function startCouncilCron() {
  if (process.env.COUNCIL !== 'on') return console.log('council cron disabled (set COUNCIL=on to enable)');
  if (!require('./llm').brainReady()) return require('./cronWatch').notScheduled('council', 'council cron off (no Claude or Grok subscription)');
  schedule('council', '0 5 * * *', () => {
    runCouncilMeeting()
      .then((r) => console.log('council meeting:', JSON.stringify(r)))
      .catch((e) => { console.error('council meeting failed:', e.message); endCouncilLive(e.message).catch(() => {}); });
  }, { timezone: 'America/New_York' });
  console.log('council cron scheduled (05:00 ET)');
}

// Server-side S.C.O.U.T. — buying-intent signal discovery. Walks one grid cell
// every SCOUT_INTERVAL_MIN minutes (default 30), writes warm leads into the sync
// store. OFF by default; set SCOUT_CRON=on. Needs his Claude or Grok subscription (qualify)
// and at least one source key (ADZUNA_APP_ID/KEY, YELP_API_KEY).
function startScoutSignalCron() {
  if (process.env.SCOUT_CRON !== 'on') return console.log('scout signal cron disabled (set SCOUT_CRON=on to enable)');
  if (!require('./llm').brainReady()) return require('./cronWatch').notScheduled('scout_signals', 'scout signal cron off (no Claude or Grok subscription)');
  const mins = Math.min(55, Math.max(10, parseInt(process.env.SCOUT_INTERVAL_MIN || '30', 10) || 30));
  schedule('scout_signals', `*/${mins} * * * *`, () => {
    runScoutSignalCycle()
      .then((r) => console.log('scout signal cycle:', JSON.stringify(r)))
      .catch((e) => console.error('scout signal cycle failed:', e.message));
  });
  console.log(`scout signal cron scheduled (every ${mins}m)`);
}

// T.A.L.O.N. auto-trade — the loop that used to run only while the app was
// foregrounded (src/services/autoTrader.js). Ticks 20s past every 5-min mark;
// scans once per `auto_trade_interval_min` slot on the clock (the app's own
// setting) — right after each candle close — and the whole
// thing is a no-op unless the app's `auto_trade` toggle (Settings › Trading) is
// on — no separate on/off surface needed. TALON_AUTOTRADE=off kills this
// instance's cron outright (e.g. running two backend instances).
// J.A.R.V.I.S.'s build loop over Telegram: follow open Claude Code builds and
// tell him when one asks a question, opens a PR, fails or ships. Needs
// GITHUB_TOKEN (server/buildAgent.js); BUILD_POLL=off to stop.
function startBuildPollCron() {
  if (process.env.BUILD_POLL === 'off') return console.log('build poll cron disabled (BUILD_POLL=off)');
  if (!require('./buildAgent').configured()) return console.log('build poll cron off (no GITHUB_TOKEN) — J.A.R.V.I.S. saves build specs as notes instead');
  schedule('build_poll', '*/3 * * * *', () => require('./buildAgent').pollAndNotify().catch((e) => console.error('build poll failed:', e.message)));
  console.log('build poll cron scheduled (every 3m)');
}

function startTalonAutoTradeCron() {
  if (process.env.TALON_AUTOTRADE === 'off') return console.log('T.A.L.O.N. auto-trade cron disabled (TALON_AUTOTRADE=off)');
  if (!talonAutoTrade.cronEnabled()) return require('./cronWatch').notScheduled('talon_autotrade', 'T.A.L.O.N. auto-trade cron off (no Claude or Grok subscription)');
  talonAutoTrade.enableOnce().catch((e) => console.error('talon switch-on failed:', e.message));
  // T.A.L.O.N.'s old Nasdaq desk (1m triggers, server/talonNasdaq.js): retired 2026-11-26,
  // Nasdaq now trades on the gold/Bitcoin playbook. TALON_NASDAQ=on brings the desk back.
  if (process.env.TALON_NASDAQ === 'on') schedule('nasdaq', '5 * 9-15 * * 1-5', () => require('./talonNasdaq').tick().catch((e) => console.error('talon nasdaq failed:', e.message)), { timezone: 'America/New_York' });
  cron.schedule('20 */5 * * * *', async () => { if (await claimSlot('talon_autotrade|*/5')) return talonAutoTrade.tick().catch((e) => console.error('talon auto-trade cron failed:', e.message)); });
  // The paper test's strategy (server/talonPaper.js) looks a few seconds after every 5-minute candle of the New York session.
  require('./talonPaper').seed().catch((e) => console.error('talon paper failed: setting it up:', e.message));
  cron.schedule('7 */5 9-15 * * 1-5', async () => { if (await claimSlot('talon_paper|*/5')) return require('./talonPaper').tick(); }, { timezone: 'America/New_York' });
  console.log('T.A.L.O.N. auto-trade cron scheduled (every 5m, scans on each auto_trade_interval_min candle close)');
  // Nightly trading recap from A.R.A. on Telegram. TRADE_RECAP=off to stop.
  if (process.env.TRADE_RECAP !== 'off') {
    timed('trade_recap', 'times_trade_recap', () => {
      require('./talonAlerts').runDailyRecap()
        .then((r) => console.log('trade recap:', JSON.stringify(r)))
        .catch((e) => console.error('trade recap failed:', e.message));
    });
  }
  // T.A.L.O.N.'s market update relayed through A.R.A. (read, prediction,
  // positions). TALON_UPDATES=off to stop; TALON_UPDATE_HOURS=9,12,15,18 (ET, on the half hour).
  if (process.env.TALON_UPDATES !== 'off') {
    timed('talon_updates', 'times_talon_updates', () => {
      require('./talonUpdate').runMarketUpdate()
        .then((r) => console.log('talon market update:', JSON.stringify(r)))
        .catch((e) => console.error('talon market update failed:', e.message));
    });
    console.log(`T.A.L.O.N. market update cron scheduled (${knobs.get('times_talon_updates')} ET)`);
  }
}

// W.I.R.E. news desk — ports src/services/newsWire.js's setInterval(10min).
// Its own poll-window/dedup logic decides whether there's actually anything to
// do on a given tick. NEWS_WIRE=off disables this instance's cron.
function startNewsWireCron() {
  if (process.env.NEWS_WIRE === 'off') return console.log('W.I.R.E. news desk cron disabled (NEWS_WIRE=off)');
  if (!require('./llm').brainReady()) return require('./cronWatch').notScheduled('news_wire', 'W.I.R.E. news desk cron off (no Claude or Grok subscription)');
  schedule('news_wire', '*/5 * * * *', () => newsWire.tick().catch((e) => console.error('news wire cron failed:', e.message)));
  // 8:30 AM ET data desk (CPI, jobs, claims…) -> a call on every market the numbers move, through
  // T.A.L.O.N. First read at 8:30:00 sharp, then every 30 s until a result or 8:40:00
  // (newsWire.runEconWindow). Forecasts are cached at 8:20. A restart inside the window resumes it.
  // ECON_DESK=off to stop.
  if (process.env.ECON_DESK !== 'off') {
    schedule('econ_desk', '0 20 8 * * 1-5', () => { newsWire.prefetchEconForecasts().then((r) => console.log('econ desk forecasts:', JSON.stringify(r))); }, { timezone: 'America/New_York' });
    schedule('econ_desk', '30 29 8 * * 1-5', () => { newsWire.recordEconBaseline().then((r) => console.log('econ desk baseline:', JSON.stringify({ recorded: r.recorded, failed: r.failed, skipped: r.skipped }))).catch((e) => console.error('econ desk failed: baseline:', e.message)); }, { timezone: 'America/New_York' });
    schedule('econ_desk', '0 30 8 * * 1-5', () => { newsWire.runEconWindow().catch((e) => console.error('econ desk failed:', e.message)); }, { timezone: 'America/New_York' });
    setTimeout(async () => { try { if (!(await require('./switches').isOn('econ_desk').catch(() => true))) return; if (newsWire.resumeEconWindow()) console.log('econ desk: resumed inside the 8:30-8:40 window'); } catch (e) { console.error('econ desk failed:', e.message); } }, 20000);
  }
  console.log('W.I.R.E. news desk cron scheduled (every 10m)');
  // Breaking watch: every few minutes, around the clock (server/newsWire.js).
  if (process.env.BREAKING_WATCH !== 'off') {
    const every = newsWire.everyMin();
    schedule('breaking_watch', '*/5 * * * *', () => newsWire.breakingWatch()
      .then((r) => { if (r && r.sent) console.log('breaking watch: sent —', r.headline.slice(0, 100)); })
      .catch((e) => console.error('breaking watch failed:', e.message)));
    console.log(`W.I.R.E. breaking watch scheduled (every ${every}m)`);
  }
}

// S.C.O.U.T. cold outreach — the outreach half of src/services/autoScout.js
// (distinct from startScoutSignalCron's signal *discovery* above). Ticks every
// 5 min; self-paces to `auto_scout_interval_min`. SCOUT_OUTREACH=off disables
// this instance's cron. Needs Google linked (gmail.send) to actually send.
function startScoutOutreachCron() {
  if (process.env.SCOUT_OUTREACH === 'off') return console.log('S.C.O.U.T. outreach cron disabled (SCOUT_OUTREACH=off)');
  if (!require('./llm').brainReady()) return require('./cronWatch').notScheduled('scout_outreach', 'S.C.O.U.T. outreach cron off (no Claude or Grok subscription)');
  schedule('scout_outreach', '*/5 * * * *', () => scoutOutreach.tick().catch((e) => console.error('scout outreach cron failed:', e.message)));
  console.log('S.C.O.U.T. outreach cron scheduled (every 5m, self-paced to auto_scout_interval_min)');
}

// A.T.L.A.S. unprompted money review — ports src/services/autoAtlas.js. Ticks
// every 30 min; self-paces to `auto_atlas_interval_hours`. AUTO_ATLAS=off
// disables this instance's cron.
// A.T.L.A.S.'s stock desk (server/atlasInvest.js): four reads through the trading
// day, plus a no-AI watch on open calls through market hours. ATLAS_PICKS=off stops it.
function startAtlasInvestCron() {
  if (process.env.ATLAS_PICKS === 'off') return console.log('A.T.L.A.S. stock desk cron disabled (ATLAS_PICKS=off)');
  const desk = require('./atlasInvest');
  const ET = { timezone: 'America/New_York' };
  const run = (trigger) => () => desk.runDesk({ trigger }).then((r) => console.log(`stock desk (${trigger}):`, r.text ? 'sent' : JSON.stringify(r))).catch((e) => console.error('stock desk failed:', e.message));
  schedule('stock_desk', '5 9 * * 1-5', run('morning'), ET);
  schedule('stock_desk', '30 11,13,15 * * 1-5', run('midday'), ET);
  schedule('stock_desk', '*/15 9-16 * * 1-5', () => desk.watchPicks().catch((e) => console.error('stock watch failed:', e.message)), ET);
  console.log('A.T.L.A.S. stock desk cron scheduled (09:05, 11:30, 13:30, 15:30 ET weekdays, watch every 15m)');
}

// S.T.E.P.H.A.N.I.E.'s multiplication drill (server/stephanieQuiz.js): 5 questions
// every 30 min, 8 AM-10 PM ET, on her own bot. STEPH_QUIZ=off stops it.
function startStephanieQuizCron() {
  if (process.env.STEPH_QUIZ === 'off') return console.log('Stephanie quiz cron disabled (STEPH_QUIZ=off)');
  schedule('stephanie_quiz', '*/5 * * * *', () => (require('./stephanieQuiz').dueNow() ? require('./stephanieQuiz').tick() : Promise.resolve(null))
    .then((r) => { if (r && r.sent) console.log('stephanie quiz: sent, level', r.level); })
    .catch((e) => console.error('stephanie quiz failed:', e.message)), { timezone: 'America/New_York' });
  console.log('Stephanie quiz cron scheduled (every 30m, 8 AM-10 PM ET)');
}

// H.A.V.E.N.'s daily checkup (server/havenCheckup.js): every 10 min the tick sends whichever
// check-in is due (morning at haven_checkup_time, evening 8 PM, Sunday review 7 PM ET). HAVEN_CHECKUP=off stops it.
function startHavenCheckupCron() {
  if (process.env.HAVEN_CHECKUP === 'off') return console.log('H.A.V.E.N. checkup cron disabled (HAVEN_CHECKUP=off)');
  schedule('haven_checkup', '*/10 * * * *', () => require('./havenCheckup').tick()
    .then((r) => { if (r && (r.sent || r.reminded)) console.log('haven checkup:', r.sent || `reminded ${r.reminded}`); }), { timezone: 'America/New_York' });
  console.log('H.A.V.E.N. checkup cron scheduled (checks every 10m; morning 7:00 AM ET by default)');
}

// S.T.E.P.H.A.N.I.E.'s daily book report (server/bookReports.js): every 10 min the tick sends today's report once the
// report time (default 7:30 PM ET) has come. BOOK_REPORTS=off stops it.
function startBookReportsCron() {
  if (process.env.BOOK_REPORTS === 'off') return console.log('Book reports cron disabled (BOOK_REPORTS=off)');
  schedule('book_reports', '*/10 * * * *', () => require('./bookReports').tick()
    .then((r) => { if (r && r.sent) console.log('book reports: sent', r.sent); }), { timezone: 'America/New_York' });
  console.log('Book reports cron scheduled (checks every 10m; 7:30 PM ET by default)');
}

// The executive team (server/execTeam.js): A.R.A. COO, A.T.L.A.S. CFO, S.E.L.E.N.E. CMO meet once a day (default 10:00 ET) and
// server/execProjects.js carries out what they started, a step per project every 10 min. EXEC_TEAM=off stops both; spoken
// switches exec_team and exec_projects.
function startExecTeamCron() {
  if (process.env.EXEC_TEAM === 'off') return console.log('Executive team cron disabled (EXEC_TEAM=off)');
  const log = (e) => console.error(`exec team failed: ${e.message}`);
  schedule('exec_team', '*/5 * * * *', () => require('./execTeam').tick().then((r) => { if (r && r.met) console.log('exec team: met,', r.headline); }).catch(log), { timezone: 'America/New_York' });
  schedule('exec_projects', '3-59/10 * * * *', () => require('./execProjects').tick().then((r) => { if (r && r.steps) console.log('exec team: project steps', r.steps); }).catch(log), { timezone: 'America/New_York' });
  console.log('Executive team cron scheduled (daily meeting, projects every 10m)');
}

// S.T.E.P.H.A.N.I.E.'s idea cards (server/ideaCards.js): every 5 min the tick sends a key-idea card when one of
// today's random times (about 5, 9 AM-9 PM ET, an hour apart at least) has come. IDEA_CARDS=off stops it;
// spoken switch idea_cards; away / holds skip a card without using up the idea.
function startIdeaCardsCron() {
  if (process.env.IDEA_CARDS === 'off') return console.log('Idea cards cron disabled (IDEA_CARDS=off)');
  schedule('idea_cards', '*/5 * * * *', () => require('./ideaCards').tick()
    .then((r) => { if (r && r.sent) console.log('idea cards: sent', r.sent); }), { timezone: 'America/New_York' });
  console.log('Idea cards cron scheduled (checks every 5m; about 5 a day, 9 AM-9 PM ET)');
}

// After a book report (server/bookFollow.js): its key ideas into one Drive note, two questions and "how will you use it" the next
// day. BOOK_FOLLOW=off / spoken switch book_follow.
function startBookFollowCron() {
  if (process.env.BOOK_FOLLOW === 'off') return console.log('Book follow-up cron disabled (BOOK_FOLLOW=off)');
  schedule('book_follow', '7-59/10 * * * *', () => require('./bookFollow').tick()
    .then((r) => { if (r && (r.sent || r.noted)) console.log('book follow:', r.sent ? `quiz sent on ${r.sent}` : `key ideas saved from ${r.noted}`); }), { timezone: 'America/New_York' });
  console.log('Book follow-up cron scheduled (every 10m; quiz 12:30-5 PM ET the day after a report)');
}

// S.E.L.E.N.E.'s Instagram watch (server/seleneTrends.js). SELENE_TRENDS=off stops it.
function startSeleneTrendsCron() {
  if (process.env.SELENE_TRENDS === 'off') return console.log('S.E.L.E.N.E. Instagram watch cron disabled (SELENE_TRENDS=off)');
  timed('instagram_watch', 'times_instagram_watch', () => require('./seleneTrends').runInstagramWatch().then((r) => console.log('instagram watch:', r.text ? 'sent' : JSON.stringify(r))).catch((e) => console.error('instagram watch failed:', e.message)), '1,4');
  console.log('S.E.L.E.N.E. Instagram watch cron scheduled (07:00 ET Mon + Thu)');
}

// W.O.K.E.'s conspiracy theory of the day (server/wokeTheory.js): a 10-min tick sends it once a day from
// 6 PM ET (changeable by [THEORY_TIME]), delivered by S.T.E.P.H.A.N.I.E.'s bot. WOKE_THEORY=off stops it; spoken switch woke_theory; away skips it.
function startWokeTheoryCron() {
  if (process.env.WOKE_THEORY === 'off') return console.log('W.O.K.E. theory of the day cron disabled (WOKE_THEORY=off)');
  schedule('woke_theory', '*/10 * * * *', () => require('./wokeTheory').tick().then((r) => r && (r.sent || r.failed) && console.log('woke theory:', JSON.stringify(r))).catch((e) => console.error('woke theory failed:', e.message)));
  console.log('W.O.K.E. theory of the day cron scheduled (18:00 ET by default, from A.R.A.)');
}

// W.O.K.E.'s X stories cron is gone (owner, 2026-12-07): X breaking news reaches him through W.I.R.E.'s hourly
// X breaking search -> breaking brief -> W.O.K.E. [X_STORIES] is the direct ask only. WOKE_X=off still stops X reads.

// S.C.R.I.B.E.'s 7 Monday videos (server/scribeMonday.js). The later slots are
// retries: one successful run a Monday, so a failed call doesn't cost him the week.
function startMondayScriptsCron() {
  if (process.env.MONDAY_SCRIPTS === 'off') return console.log('S.C.R.I.B.E. Monday scripts cron disabled (MONDAY_SCRIPTS=off)');
  schedule('monday_scripts', '0 8,10,12,14 * * 1', () => require('./scribeMonday').runMondayScripts().then((r) => console.log('monday scripts:', JSON.stringify(r))).catch((e) => console.error('monday scripts failed:', e.message)), { timezone: 'America/New_York' });
  console.log('S.C.R.I.B.E. Monday scripts cron scheduled (08:00 ET Mondays, retries to 14:00)');
}

// The sentinel — anything that breaks or switches off tells him (server/sentinel.js).
function startSentinelCron() {
  if (process.env.SENTINEL === 'off') return console.log('sentinel disabled (SENTINEL=off)');
  schedule('sentinel', '*/10 * * * *', () => require('./sentinel').safeTick());
  setTimeout(() => require('./sentinel').tick().catch((e) => console.error('sentinel tick error:', e.message)), 90000);
  console.log('sentinel scheduled (every 10m)');
}

function startAutoAtlasCron() {
  if (process.env.AUTO_ATLAS === 'off') return console.log('A.T.L.A.S. auto-review cron disabled (AUTO_ATLAS=off)');
  if (!require('./llm').brainReady()) return require('./cronWatch').notScheduled('auto_atlas', 'A.T.L.A.S. auto-review cron off (no Claude or Grok subscription)');
  schedule('auto_atlas', '*/30 * * * *', () => autoAtlas.tick().catch((e) => console.error('auto-atlas cron failed:', e.message)));
  console.log('A.T.L.A.S. auto-review cron scheduled (every 30m, self-paced to auto_atlas_interval_hours)');
}

// Point every configured Telegram bot's webhook at this deployment on boot, so
// the bots keep working across redeploys without a manual step. Needs
// TELEGRAM_OWNER_ID + at least one TELEGRAM_BOT_TOKEN[_PERSONA] + PUBLIC_URL (the
// deployment's public https origin). Without PUBLIC_URL, register once by hand:
// POST /telegram/set-webhook { url }.
async function registerTelegramWebhook() {
  await telegram.loadSavedTokens().catch((e) => console.error('telegram failed: saved tokens:', e.message));
  if (!telegram.isConfigured()) return console.log('telegram bots disabled (set TELEGRAM_OWNER_ID + a TELEGRAM_BOT_TOKEN[_PERSONA])');
  const live = telegram.configuredBots().map((b) => b.personaId).join(', ');
  if (!process.env.PUBLIC_URL) return console.log(`telegram bots on (${live}) — set PUBLIC_URL to auto-register webhooks, or POST /telegram/set-webhook`);
  telegram.setWebhook(process.env.PUBLIC_URL)
    .then((rs) => console.log('telegram webhooks set:', rs.map((r) => r.error ? `${r.persona}:ERR ${r.error}` : r.persona).join(', ')))
    .catch((e) => console.error('telegram webhook registration failed:', e.message));
}
