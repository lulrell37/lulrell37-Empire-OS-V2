// A code worker on its GitHub runner using J.A.R.V.I.S.'s command tags (owner, 2026-11-23:
// "workers are him with no limitations"). POST /worker-tools/:id takes the text of one or
// more tags and runs them through the same code his Telegram turn uses (runInjections and
// applyEffects in personaRuntime.js) as persona `jarvis`, returning the receipts as text.
//
// Auth: a per-worker token (app_settings.worker_tool_grants, the same shape as the Drive
// file grants in workers.js) handed out in the worker-run dispatch payload, masked in the
// job, never in the public issue, expiring after WORKER_TOOLS_H (12) hours or when the
// worker ends (revoke).
//
// Safety: a tag that sends, posts, buys, deletes, trades, merges, ships or redeploys never
// runs directly. It becomes a tg_pending Confirm card on J.A.R.V.I.S.'s bot (the tags whose
// own code already proposes one, like SEND_EMAIL / DELETE_FILE / BUILD_MERGE / REDEPLOY, use
// that card; the rest use the generic `worker_tag` kind, run by runConfirmed on his tap).
// Everything else runs at once. Every call is logged with the worker id.
const crypto = require('crypto');

let deps = null;
const d = () => deps || {};
const sync = () => d().sync || require('./syncStore');
const TTL_MS = () => (Number(process.env.WORKER_TOOLS_H) || 12) * 3600e3;
const GRANTS = 'worker_tool_grants';
const LOG = 'worker_tool_log';

// Tags that act in the world and have no confirm of their own: they get the generic card.
const GATED = new Set([
  'WORKER_SHIP', 'SITE_APPROVE', 'SITE_DROP', 'SITE_REVISE', 'SITE_DESK',
  'TRADE_ENTER', 'TRADE_RETEST', 'TRADE_RETEST_CANCEL', 'TRADE_CLOSE', 'MOVE_STOP', 'MOVE_TP', 'TRADE_ACCOUNT',
  'SEND_PHOTO', 'SEND_IMAGE', 'SEND_FILE', 'SEND_DOCUMENT', 'SEND_VIDEO', 'SEND_AUDIO', 'SEND_LOCATION',
  'GENERATE_IMAGE', 'ARTWORK', 'DESIGN', 'DIAGRAM', 'CHART', 'TRADE_CHART',
  'AUTO_CLIP', 'AUTO_CLIP_OFF', 'AUTO_CLIP_TOPIC',
]);
// Tags whose own code already creates a Confirm card (writeTag's propose); they run as-is.
const SELF_CONFIRMED = new Set(['SEND_EMAIL', 'LEAD_EMAIL', 'DELETE_EVENT', 'DELETE_FILE', 'PRINTIFY_PUBLISH', 'SHOPIFY_PRODUCT_EDIT', 'SHOPIFY_PUBLISH', 'BUILD_REQUEST', 'BUILD_MERGE', 'REDEPLOY', ...require('./etsyEdit').NAMES].filter((n) => !/^ETSY_(SHOP|SECTIONS|SHIPPING_PROFILES|RETURN_POLICIES|PROCESSING_LIST|TAXONOMY|LISTING|ORDERS|SCOPES)$/.test(n)));

const tagText = ({ name, arg }) => `[${name}${arg ? `: ${arg}` : ''}]`;

async function readGrants() {
  try { return JSON.parse(await sync().getSetting(GRANTS, '{}')) || {}; } catch { return {}; }
}
// Every change to the grants is one read-modify-write of one setting. Two at once (a job ending while another
// starts) used to wipe each other's token, and a failed read wrote back an empty list: the auto-fix jobs of
// 2026-12-13 got "403 bad or expired token" from their first call. Changes now run one at a time, and a read
// that fails throws instead of being treated as "no grants".
let grantChain = Promise.resolve();
function changeGrants(fn) {
  const run = grantChain.then(async () => {
    const raw = await sync().getSetting(GRANTS, '{}');
    let grants = {};
    try { grants = JSON.parse(raw) || {}; } catch { grants = {}; } // unreadable JSON: nothing worth keeping
    const out = await fn(grants);
    if (out && out.write) await sync().setSetting(GRANTS, JSON.stringify(grants));
    return out && out.value;
  });
  grantChain = run.catch(() => {});
  return run;
}
async function grantTools(w) {
  const token = crypto.randomBytes(24).toString('hex');
  await changeGrants((grants) => {
    const now = Date.now();
    for (const [k, g] of Object.entries(grants)) if (!g || g.exp < now) delete grants[k];
    grants[token] = { worker: String(w.id), exp: now + TTL_MS() };
    return { write: true };
  });
  return token;
}
async function toolGrant(token, id) {
  if (!token || id == null) return null;
  const g = (await readGrants())[token];
  return g && g.exp > Date.now() && String(g.worker) === String(id) ? g : null;
}
// Drive files a running job may download beyond the ones its task linked: names resolved at
// dispatch and files its own [SEARCH_DRIVE] found. Per worker, same expiry, cleared at revoke.
const EXTRA = 'worker_file_extra';
const EXTRA_MAX = 60;
async function readExtra() { try { return JSON.parse(await sync().getSetting(EXTRA, '{}')) || {}; } catch { return {}; } }
async function addFiles(id, ids) {
  const LM = require('./localMedia');
  const clean = [...new Set((ids || []).map(String).filter((x) => /^[\w-]{20,}$/.test(x) && (!x.startsWith('local-') || LM.pathOf(x))))];
  if (!id || !clean.length) return [];
  const all = await readExtra();
  const now = Date.now();
  for (const [k, g] of Object.entries(all)) if (!g || g.exp < now) delete all[k];
  const cur = all[String(id)] || { ids: [], exp: now + TTL_MS() };
  const room = EXTRA_MAX - cur.ids.length;
  const added = clean.filter((x) => !cur.ids.includes(x)).slice(0, Math.max(0, room));
  cur.ids = [...cur.ids, ...added];
  all[String(id)] = cur;
  await sync().setSetting(EXTRA, JSON.stringify(all));
  return added;
}
async function extraFor(id) {
  const g = (await readExtra())[String(id)];
  return g && g.exp > Date.now() ? g.ids : [];
}
// Which worker a tools token belongs to (null when unknown / expired).
async function workerOfToken(token) {
  if (!token) return null;
  const g = (await readGrants())[token];
  return g && g.exp > Date.now() ? String(g.worker) : null;
}
const DRIVE_ID_LINES = /\[id:([\w-]{20,})\]/g;
const idsFromReceipt = (t) => [...String(t || '').matchAll(DRIVE_ID_LINES)].map((m) => m[1]);

async function revoke(id) {
  try { const all = await readExtra(); if (all[String(id)]) { delete all[String(id)]; await sync().setSetting(EXTRA, JSON.stringify(all)); } } catch { /* expiry clears it */ }
  await changeGrants((grants) => {
    let n = 0;
    for (const [k, g] of Object.entries(grants)) if (!g || String(g.worker) === String(id) || g.exp < Date.now()) { delete grants[k]; n++; }
    return { write: n > 0 };
  });
}

async function logCall(id, tags, outcome) {
  const line = `${new Date().toISOString()} worker #${id}: ${tags.map((t) => t.name).join(', ') || '(none)'} — ${outcome}`;
  console.log(`worker-tools: ${line}`);
  try {
    let list = [];
    try { list = JSON.parse(await sync().getSetting(LOG, '[]')) || []; } catch { list = []; }
    list.push(line);
    await sync().setSetting(LOG, JSON.stringify(list.slice(-200)));
  } catch (e) { console.error(`workers failed: tool log: ${e.message}`); }
}

// The Confirm card, on J.A.R.V.I.S.'s bot (A.R.A.'s if his isn't set up).
// A job A.R.A. handed over asks through her chat (owner, 2026-12-22), like everything else from it.
async function botId(workerId) {
  const tg = require('./telegram'), w = workerId ? await require('./workers').get(workerId).catch(() => null) : null;
  const id = w && (w.owner === 'ara' ? 'ara' : w.askedBy), ready = (x) => !!(x && tg.botFor(x) && tg.botFor(x).isConfigured());
  return ready(id) ? id : id && id !== 'jarvis' && ready('ara') ? 'ara' : ready('jarvis') ? 'jarvis' : 'ara';
}
async function sendCard(c, workerId) {
  if (d().sendCard) return d().sendCard(c);
  const tg = require('./telegram');
  const bot = tg.botFor(await botId(workerId));
  if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error('no Telegram bot to send the Confirm card on');
  await bot.sendMessage(tg.OWNER_ID, `${c.label}?\n\n${c.detail}`, {
    log: false,
    reply_markup: { inline_keyboard: [[{ text: '✅ Confirm', callback_data: `ok:${c.id}` }, { text: '✖ Cancel', callback_data: `no:${c.id}` }]] },
  });
}

async function propose(workerId, tag) {
  const id = sync().newId().slice(0, 12);
  const persona = /^(TRADE_|MOVE_STOP|MOVE_TP)/.test(tag.name) ? 'talon' : 'jarvis';
  const label = `Job #${workerId} wants to run ${tag.name}`;
  const detail = `${tagText(tag).slice(0, 1500)}\n\nAsked by J.A.R.V.I.S. (job #${workerId}). Nothing happens until you tap Confirm.`;
  await (d().query || require('./db').query)(
    'INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, persona, 'worker_tag', label, detail, JSON.stringify({ name: tag.name, arg: tag.arg, persona, worker: workerId }), Date.now()],
  );
  return { id, label, detail };
}

// Run tag text for worker `id`. Returns the receipts as one string.
async function run(id, text) {
  const pr = d().runtime || require('./personaRuntime');
  const tags = pr.findTags(String(text || ''));
  if (!tags.length) {
    await logCall(id, tags, 'no tags');
    return 'No command tags found. Write them like [SAVE_NOTE: title | content] or [SEARCH_WEB: query].';
  }
  const out = [];
  const confirms = [];
  const direct = [];
  for (const t of tags) {
    // The phone line (owner, 2026-11-26): a worker asks J.A.R.V.I.S. mid-job, or reads
    // what he sent it, instead of guessing or stopping for Mr. Burrus.
    if (t.name === 'ASK_JARVIS') { out.push(await askJarvis(id, t.arg).catch((e) => `ASK_JARVIS failed: ${e.message}. Carry on with your best judgment.`)); continue; }
    if (t.name === 'JOB_UPDATE') { out.push(await jobUpdate(id, t.arg).catch((e) => { console.error(`workers failed: #${id} update to him: ${e.message}`); return `JOB_UPDATE was NOT sent: ${e.message}. Carry on.`; })); continue; }
    if (t.name === 'WORKER_INBOX') { out.push(await readInbox(id).catch((e) => `WORKER_INBOX failed: ${e.message}`)); continue; }
    if (GATED.has(t.name)) {
      try {
        const c = await propose(id, t);
        confirms.push(c);
        out.push(`⏳ ${t.name}: waiting on Mr. Burrus's Confirm tap (the card is in his chat). It has NOT run.`);
      } catch (e) { out.push(`⚠️ ${t.name}: could not create the Confirm card — ${e.message}. Not run.`); }
    } else direct.push(t);
  }
  // A job's own [SEARCH_DRIVE]: each runs alone so only ITS matches join the job's file grant.
  const searches = direct.filter((t) => t.name === 'SEARCH_DRIVE');
  for (const t of searches) {
    const sk = { notes: [], warnings: [], confirms: [], media: [], deliver: async () => {} };
    const r = await pr.runInjections(tagText(t), 'jarvis', { depth: 1, sink: sk, asked: '', chain: ['jarvis'], worker: true }).catch((e) => `lookup failed: ${e.message}`);
    let note = '';
    try {
      const added = await addFiles(id, idsFromReceipt(r));
      if (added.length) note = `\n(${added.length} of these can be downloaded: curl -fsSL -H "x-worker-token: $WORKER_TOOLS_TOKEN" "$EMPIRE_URL/worker-files/<id>" -o <file>.)`;
    } catch (e) { console.error(`workers failed: #${id} file grant from search: ${e.message}`); }
    out.push(`${r || ''}${note}`.trim());
  }
  direct.splice(0, direct.length, ...direct.filter((t) => t.name !== 'SEARCH_DRIVE'));
  if (direct.length) {
    const body = direct.map(tagText).join('\n');
    const sink = { notes: [], warnings: [], confirms: [], media: [], deliver: async () => {} };
    // Inside a job (depth 1): hand-offs go through without the top-level gate, as KEEP MOVING says.
    const looked = await pr.runInjections(body, 'jarvis', { depth: 1, sink, asked: '', chain: ['jarvis'], worker: true }).catch((e) => `lookup failed: ${e.message}`);
    if (looked) out.push(looked);
    const fx = await pr.applyEffects(body, sink.deliver, 'jarvis', { ownerText: '' }).catch((e) => ({ notes: [], warnings: [`actions failed: ${e.message}`], confirms: [] }));
    for (const n of [...fx.notes, ...sink.notes]) out.push(`✓ ${n}`);
    for (const w of [...fx.warnings, ...sink.warnings]) out.push(`⚠️ ${w}`);
    for (const c of [...fx.confirms, ...sink.confirms]) { confirms.push(c); out.push(`⏳ waiting on Mr. Burrus's Confirm tap: ${c.label} (the card is in his chat). It has NOT run.`); }
  }
  for (const c of confirms) {
    try { await sendCard(c, id); } catch (e) {
      console.error(`workers failed: tool confirm card for #${id}: ${e.message}`);
      require('./loud').tellAra(`worker-tool-card-${id}`, `Job #${id} asked for something that needs your tap (${c.label}), but I couldn't send the card: ${e.message}`);
      out.push(`⚠️ the Confirm card for "${c.label}" could not be sent: ${e.message}`);
    }
  }
  // Server-disk media paths (his Telegram photos) that any receipt names are granted and get a download line.
  try {
    const found = require('./localMedia').pathsIn(out.join('\n'));
    if (found.length) {
      await addFiles(id, found.map((f) => f.id));
      const have = await extraFor(id);
      const ok = found.filter((f) => have.includes(f.id)); // only what the job's cap really granted
      if (ok.length) out.push(`Server files you can download (curl -fsSL -H "x-worker-token: $WORKER_TOOLS_TOKEN" "$EMPIRE_URL/worker-files/<id>" -o <file>):\n` + ok.map((f) => `• ${f.path}  [id:${f.id}]`).join('\n'));
    }
  } catch (e) { console.error(`workers failed: #${id} local media grant: ${e.message}`); }
  await logCall(id, tags, `${direct.length} ran, ${confirms.length} waiting on a tap`);
  return out.join('\n\n') || '(nothing to report)';
}

// --- The phone line between J.A.R.V.I.S. and his workers --------------------------
// A worker's question goes to J.A.R.V.I.S.'s front desk (his plain model with all his
// tags, not the engine, so he's never tied up); he answers from what he knows, his
// tools, or by pulling in A.R.A. / another persona ([RELAY_TO], KEEP MOVING). Only
// what nobody on the team can give reaches Mr. Burrus. The exchange is posted in the
// Empire group and saved in J.A.R.V.I.S.'s memory like any relay.
const ASK_TIMEOUT_MS = 4 * 60e3;
async function askJarvis(id, question, { relay = null } = {}) {
  const q = String(question || '').trim();
  if (!q) return 'ASK_JARVIS: give the question, e.g. [ASK_JARVIS: which email should the Groq account use?]';
  const w = (await workerRow(id)) || {};
  const who = `worker ${w.slot || '?'} of 5 ("${w.title || `#${id}`}")`;
  const post = (from, text) => require('./groupChat').post(from, text).catch(() => {});
  post('jarvis', `🔧 ${who} → J.A.R.V.I.S.: ${q.slice(0, 400)}`);
  const msg = `[ONE OF YOUR OWN WORKERS — ${who} — IS ASKING YOU MID-JOB. You and your workers are one J.A.R.V.I.S.; answer it so it can carry on. Its task: ${String(w.task || '').slice(0, 1500)}]\n\nIts question: ${q}\n\nAnswer it directly and specifically. If the answer is in his email, notes or calendar, get it from A.R.A. with [RELAY_TO: ara | …]; if another persona owns it, ask them. Decide ordinary choices yourself (names, settings, defaults) the way he'd want. Only if it truly needs Mr. Burrus (a code texted to his phone, a phone approval, his ID or card, his OK to send / post / buy / delete) say exactly NEEDS_HIM: and what — never for anything else.`;
  const ask = relay || ((m) => (d().runtime || require('./personaRuntime')).relayToPersona('jarvis', m, { from: 'jarvis', depth: 1, chain: ['jarvis'] }));
  const answer = await Promise.race([
    ask(msg),
    new Promise((_, rej) => setTimeout(() => rej(new Error('J.A.R.V.I.S. took over 4 minutes')), ASK_TIMEOUT_MS)),
  ]);
  const text = String(answer || '').trim() || '(no answer)';
  post('jarvis', `🔧 J.A.R.V.I.S. → ${who}: ${text.slice(0, 600)}`);
  return `J.A.R.V.I.S. ANSWERS:\n${text}\n\n(Carry on with this. If it says NEEDS_HIM, finish everything else first, then end your report with that one question.)`;
}

async function workerRow(id) {
  try { return (d().workers || require('./workers')).get(id); } catch { return null; }
}

// While a job is being built he hears how it is going, in plain words, as it happens (owner, 2026-12-31: "when jarvus is building something
// i would like hm to give me updates like this duing the buid"): what was found, what is being done about it, what broke. The job writes it
// ([JOB_UPDATE: …], UPDATES_HOW in workers.js); it goes to his chat at once, as text, in the first person. Not the report: that still comes at the end.
const UPDATE_GAP_MS = () => (Number(process.env.JOB_UPDATE_GAP_MIN) || 4) * 60e3;
const sentUpdates = new Map(); // job id -> { at, texts }
async function jobUpdate(id, text) {
  if (process.env.JOB_UPDATES === 'off') return 'JOB_UPDATE: updates are switched off. Carry on.';
  const t = String(text || '').replace(/<!--[^]*?-->/g, '').replace(/https?:\/\/github\.com\/\S+/g, '').replace(/\s+\n/g, '\n').trim();
  if (t.length < 8) return 'JOB_UPDATE: say what happened, e.g. [JOB_UPDATE: Found why the map was blank: the road file never loaded. Fixing it now.]';
  const w = await workerRow(id);
  if (!w || w.status !== 'running') return 'JOB_UPDATE was NOT sent: this job is not running.';
  if (/\bworkers?\b/i.test(t)) return 'JOB_UPDATE was NOT sent: say it as yourself ("I found…"), never "worker". Send it again.';
  const s = sentUpdates.get(String(id)) || { at: 0, texts: [] }, now = Date.now(), key = t.toLowerCase().replace(/\W+/g, ' ').trim();
  if (s.texts.includes(key)) return 'JOB_UPDATE: he already has that one. Carry on.';
  if (now - s.at < UPDATE_GAP_MS()) return 'JOB_UPDATE was NOT sent: the last one was only a few minutes ago. Save it for the next one.';
  sentUpdates.set(String(id), { at: now, texts: [...s.texts, key].slice(-30) });
  const line = `🔧 ${w.title}\n${t.length > 700 ? `${t.slice(0, 700).replace(/\s+\S*$/, '')}…` : t}`;
  try { await (d().workers || require('./workers')).sendUpdate(w, line); }
  catch (e) { sentUpdates.set(String(id), s); throw e; }
  return 'JOB_UPDATE: sent to Mr. Burrus.';
}

// Messages J.A.R.V.I.S. sent a running worker ([WORKER_MESSAGE] in workers.js), unread first.
const INBOX = 'worker_inbox';
async function readInbox(id) {
  let all = {};
  try { all = JSON.parse(await sync().getSetting(INBOX, '{}')) || {}; } catch { all = {}; }
  const box = all[id] || [];
  const unread = box.filter((m) => !m.read);
  if (!unread.length) return 'WORKER_INBOX: nothing new from J.A.R.V.I.S.';
  for (const m of box) m.read = true;
  all[id] = box.slice(-20);
  await sync().setSetting(INBOX, JSON.stringify(all));
  return `WORKER_INBOX — from J.A.R.V.I.S. (follow it; it overrides the original task where they differ):\n${unread.map((m) => `• ${new Date(m.at).toLocaleTimeString('en-US', { timeZone: 'America/New_York' })} ET: ${m.text}`).join('\n')}`;
}
// How many of J.A.R.V.I.S.'s messages to this worker it has read / not yet (for [WORKER_STATUS] and the receipt).
async function inboxState(id) {
  let all = {};
  try { all = JSON.parse(await sync().getSetting(INBOX, '{}')) || {}; } catch { all = {}; }
  const box = all[id] || [];
  return { unread: box.filter((m) => !m.read).length, read: box.filter((m) => m.read).length };
}
async function sendToWorker(id, text) {
  let all = {};
  try { all = JSON.parse(await sync().getSetting(INBOX, '{}')) || {}; } catch { all = {}; }
  (all[id] = all[id] || []).push({ at: Date.now(), text: String(text).slice(0, 4000), read: false });
  all[id] = all[id].slice(-20);
  await sync().setSetting(INBOX, JSON.stringify(all));
}

// A note that no longer holds ("put on hold", picked back up since) is taken back if the job hasn't read it.
async function unsend(id, text) {
  let all; try { all = JSON.parse(await sync().getSetting(INBOX, '{}')) || {}; } catch { return; }
  const keep = (all[id] || []).filter((m) => m.read || m.text !== String(text).slice(0, 4000));
  if (keep.length !== (all[id] || []).length) { all[id] = keep; await sync().setSetting(INBOX, JSON.stringify(all)); }
}

// His tap on a worker_tag card (called from runPending in personaTools.js).
async function runConfirmed(pl) {
  const pr = d().runtime || require('./personaRuntime');
  const persona = pl.persona || 'jarvis';
  const body = tagText(pl);
  const media = require('./telegramMedia');
  if (media.MEDIA_TAGS.has(pl.name)) {
    const tg = require('./telegram');
    const bot = tg.botFor(await botId(pl.worker));
    const items = media.mediaFromTags([{ name: pl.name, arg: pl.arg }]);
    const failed = await media.sendMedia(bot, tg.OWNER_ID, items);
    return failed.length ? `Not sent: ${failed.join('; ')}` : `${pl.name} sent.`;
  }
  const sink = { notes: [], warnings: [], confirms: [], media: [], deliver: async () => {} };
  // His tap is the owner's own yes, so the tags that need his message to say push/ship get it.
  const asked = 'ship it';
  const looked = await pr.runInjections(body, persona, { depth: 0, sink, asked, chain: [] });
  const fx = await pr.applyEffects(body, sink.deliver, persona, { ownerText: asked });
  return [looked, ...fx.notes, ...fx.warnings, ...sink.notes, ...sink.warnings].filter(Boolean).join('\n') || `${pl.name} ran.`;
}

// Express handler: POST /worker-tools/:id, body = raw text or JSON { tags }.
// GET /worker-inbox/:id — the job's background poll: new messages as plain text ('' when none), marked read. No tool-log
// entry (it runs every ~20 s); his tools token for that job only.
async function inboxHandler(req, res) {
  const id = String(req.params.id || '');
  try {
    if (!(await toolGrant(String(req.get('x-worker-token') || ''), id))) return res.status(403).json({ error: 'bad or expired token' });
    const st = await inboxState(id);
    if (!st.unread) return res.json({ text: '' });
    const text = await readInbox(id);
    console.log(`workers: #${id} picked up ${st.unread} message(s) from J.A.R.V.I.S.`);
    res.json({ text });
  } catch (e) {
    console.error(`workers failed: inbox poll #${id}: ${e.message}`);
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
}

async function handler(req, res) {
  const id = String(req.params.id || '');
  try {
    if (!(await toolGrant(String(req.get('x-worker-token') || ''), id))) return res.status(403).json({ error: 'bad or expired token' });
    const text = typeof req.body === 'string' ? req.body : (req.body && (req.body.tags || req.body.text)) || '';
    if (!String(text).trim()) return res.status(400).json({ error: 'no tag text' });
    const receipts = await run(id, text);
    res.json({ ok: true, receipts });
  } catch (e) {
    console.error(`workers failed: tool call #${id}: ${e.message}`);
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
}

module.exports = { unsend, inboxHandler, askJarvis, jobUpdate, _sentUpdates: sentUpdates, readInbox, inboxState, sendToWorker, grantTools, toolGrant, revoke, addFiles, extraFor, workerOfToken, idsFromReceipt, run, runConfirmed, handler, GATED, SELF_CONFIRMED, tagText, _setDeps: (x) => { deps = x; } };
