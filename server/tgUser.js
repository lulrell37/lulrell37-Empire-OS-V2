// His personal Telegram account in Empire City (owner, 2026-12-12: "Bots and personal, I want
// to be in game and actually doing things irl. So any notification I get irl should come in
// game"). A user client (MTProto, GramJS `telegram`), not a bot: it sees every chat he has.
//
// Credentials: TG_API_ID / TG_API_HASH, else app_settings `tg_user_api` ({ id, hash }) set by
// [TG_USER_API: id | hash] (J.A.R.V.I.S., A.R.A., his own message). He gets them once at
// my.telegram.org › API development tools. Login from the game's phone: POST /game/tg/login
// { phone } sends Telegram's code to his Telegram app, POST /game/tg/code { code, password? }
// signs in (password = his two-step password, if he has one).
//
// The session is full access to his account, so it is stored only in `tg_user_session`
// (a plain table, NOT sync_rows: never synced to the phone, never logged, never in a prompt).
// No persona reads or sends through this account; only his own taps in the game do.
//
// One client for the whole server. Media: voice / audio messages can be played in the game (`media`,
// converted to MP3 so every WebView plays them), and profile photos are shown (`photo`, small size,
// cached); photos, videos and files are still just "[photo]" etc. He can send voice messages from the
// game (`sendVoice`: recorded in the page, made into an OGG/Opus voice note, sent from HIS account, so a
// persona bot gets it exactly like a voice note from his phone: Whisper, the turn, its voice reply). Incoming
// messages (private chats and groups) go to `tg_user_msgs` for the game's notifications,
// muted chats flagged. It reconnects on its own; a dead connection is retried every 5 min,
// failures log `tg user failed: …`, a session he ended from Telegram's Devices screen is
// dropped and A.R.A. tells him. Off: TG_USER=off, or the spoken switch `tg_user`.
// node server/scripts/test-tg-user.js
const TICK_MS = 5 * 60e3;
const VOICE_MAX_BYTES = 15 * 1024 * 1024;   // one-request upload (older pages); the game now uploads in parts (voiceUpload.js), no length limit
const MEDIA_MAX_BYTES = 15 * 1024 * 1024;   // a voice / audio message the game may play
const MEDIA_CACHE_BYTES = 30 * 1024 * 1024; // converted audio kept in memory (the VM has 2 GB): oldest dropped first
const MEDIA_CACHE_ONE = 3 * 1024 * 1024;    // anything bigger is converted each time, never kept
const PHOTO_TTL_MS = 6 * 3600e3;
const CACHE_MAX = 200;
const DIALOG_REFRESH_MS = 10 * 60e3;

let deps = null;
const d = () => deps || {
  query: (...a) => require('./db').query(...a),
  getSetting: (k) => require('./syncStore').getSetting(k),
  setSetting: (k, v) => require('./syncStore').setSetting(k, v),
  isOn: (k) => require('./switches').isOn(k),
  tellAra: (key, text) => require('./loud').tellAra(key, text),
  lib: () => ({
    TelegramClient: require('telegram').TelegramClient,
    Api: require('telegram').Api,
    StringSession: require('telegram/sessions').StringSession,
    NewMessage: require('telegram/events').NewMessage,
    computeCheck: require('telegram/Password').computeCheck,
    getPeerId: require('telegram/Utils').getPeerId,
    CustomFile: require('telegram/client/uploads').CustomFile,
  }),
  ffmpeg: (args, input, opts) => ffmpegRun(args, input, opts),
};

// ffmpeg-static on a Buffer. The input goes through a temp file, not a pipe: a phone's MP4/AAC recording keeps its
// index at the end, which ffmpeg can't read from a pipe. Rejects with ffmpeg's own words; the temp file is always removed.
// input: a Buffer, or { file } (a recording already on disk: read in place, left alone). opts.timeoutMs (default 90 s).
function ffmpegRun(args, input, opts = {}) {
  const { spawn } = require('child_process');
  const fs = require('fs'), path = require('path'), os = require('os');
  const onDisk = input && !Buffer.isBuffer(input) && typeof input.file === 'string';
  const file = onDisk ? input.file : path.join(os.tmpdir(), `tg-audio-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  if (!onDisk) fs.writeFileSync(file, input);
  const done = () => { if (!onDisk) fs.unlink(file, () => {}); };
  return new Promise((resolve, reject) => {
    const ff = spawn(require('ffmpeg-static'), ['-hide_banner', '-loglevel', 'info', '-nostdin', '-i', file, ...args, 'pipe:1']);
    const out = []; let err = '';
    const kill = setTimeout(() => { ff.kill('SIGKILL'); }, Math.max(1000, Number(opts.timeoutMs) || 90e3));
    ff.stdout.on('data', (d) => out.push(d));
    ff.stderr.on('data', (d) => { err += d.toString(); if (err.length > 20000) err = err.slice(-10000); });
    ff.on('error', (e) => { clearTimeout(kill); done(); reject(e); });
    ff.on('close', (code) => { clearTimeout(kill); done(); code === 0 ? resolve({ out: Buffer.concat(out), log: err }) : reject(new Error(`ffmpeg ${code}: ${err.trim().split('\n').slice(-2).join(' ').slice(0, 200)}`)); });
  });
}
// the last "time=00:00:03.45" ffmpeg printed = how long the output is
const durationOf = (log) => { const all = [...String(log || '').matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)]; const m = all[all.length - 1]; return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0; };

// small LRU caches (photos and converted voice messages), never more than CACHE_MAX entries
// sizeOf / budget: a byte limit on top of the entry limit (converted audio)
function lru(budget = Infinity, sizeOf = () => 0) {
  const m = new Map(); let bytes = 0;
  const drop = (k) => { const v = m.get(k); if (v) { bytes -= v.size; m.delete(k); } };
  return {
    get(k) { const v = m.get(k); if (!v) return undefined; if (v.exp && v.exp < Date.now()) { drop(k); return undefined; } m.delete(k); m.set(k, v); return v.val; },
    set(k, val, ttl) { drop(k); const size = sizeOf(val) || 0; if (size > budget) return; m.set(k, { val, size, exp: ttl ? Date.now() + ttl : 0 }); bytes += size; while (m.size > CACHE_MAX || bytes > budget) drop(m.keys().next().value); },
    clear() { m.clear(); bytes = 0; },
    get bytes() { return bytes; }, get size() { return m.size; },
  };
}
const photoCache = lru();
const mediaCache = lru(MEDIA_CACHE_BYTES, (r) => (r && r.buf ? r.buf.length : 0));

let client = null;       // the signed-in client
let pending = null;      // { client, phone, phoneCodeHash, at } between login and code
let state = { status: 'off', error: '', me: null };
let muted = new Map();   // peerId -> true
let mutedAt = 0;
let timer = null;

const enabled = async () => process.env.TG_USER !== 'off' && (await d().isOn('tg_user').catch(() => true));

async function creds() {
  const id = Number(process.env.TG_API_ID), hash = process.env.TG_API_HASH;
  if (id && hash) return { id, hash };
  let v = await d().getSetting('tg_user_api').catch(() => null);
  try { v = typeof v === 'string' ? JSON.parse(v) : v; } catch { v = null; }
  return v && Number(v.id) && v.hash ? { id: Number(v.id), hash: String(v.hash) } : null;
}

async function loadSession() {
  const { rows } = await d().query('SELECT session FROM tg_user_session WHERE id = 1');
  return rows[0] ? rows[0].session : '';
}
async function saveSession(str, phone) {
  const hint = phone ? `…${String(phone).replace(/\D/g, '').slice(-2)}` : null;
  await d().query(
    `INSERT INTO tg_user_session (id, session, phone_hint, updated_at) VALUES (1, $1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET session = EXCLUDED.session, phone_hint = COALESCE(EXCLUDED.phone_hint, tg_user_session.phone_hint), updated_at = EXCLUDED.updated_at`,
    [str, hint, Date.now()],
  );
}
// only: delete it only while it is still that one (a look at an old sign-in never deletes the one he just made)
async function dropSession(only) { await d().query(`DELETE FROM tg_user_session WHERE id = 1${only ? ' AND session = $1' : ''}`, only ? [only] : []); }

function newClient(sessionStr, c) {
  const L = d().lib();
  const cl = new L.TelegramClient(new L.StringSession(sessionStr || ''), c.id, c.hash, {
    connectionRetries: 5, autoReconnect: true, retryDelay: 3000, deviceModel: 'Empire City', appVersion: '1.0',
  });
  if (typeof cl.setLogLevel === 'function') cl.setLogLevel('error');
  return cl;
}

const name = (e) => (e ? (e.title || [e.firstName, e.lastName].filter(Boolean).join(' ') || (e.username ? `@${e.username}` : '')) : '') || 'Someone';
function bodyOf(m) {
  const text = String((m && m.message) || '').trim();
  if (text) return text;
  const media = m && m.media && m.media.className ? m.media.className : '';
  if (/Photo/.test(media)) return '[photo]';
  if (/Document/.test(media)) {
    const doc = m.media.document || {};
    const attrs = (doc.attributes || []).map((a) => a.className || '');
    if (attrs.some((a) => /Sticker/.test(a))) return '[sticker]';
    const audio = (doc.attributes || []).find((a) => a.className === 'DocumentAttributeAudio');
    if (audio) return audio.voice ? '[voice message]' : '[audio]';
    if (attrs.some((a) => /Video/.test(a))) return '[video]';
    return '[file]';
  }
  if (/Geo|Venue/.test(media)) return '[location]';
  if (/Contact/.test(media)) return '[contact]';
  if (/Poll/.test(media)) return '[poll]';
  return media ? '[message]' : '';
}

// a voice or audio message's playable details, else null
function audioOf(m) {
  const doc = m && m.media && m.media.document;
  if (!doc || !/Document/.test((m.media && m.media.className) || '')) return null;
  const a = (doc.attributes || []).find((x) => x.className === 'DocumentAttributeAudio');
  if (!a) return null;
  return { voice: !!a.voice, duration: Math.max(0, Number(a.duration) || 0), size: Number(doc.size) || 0 };
}

async function refreshMuted(force = false) {
  if (!client || (!force && Date.now() - mutedAt < DIALOG_REFRESH_MS)) return;
  mutedAt = Date.now();
  try {
    const now = Math.floor(Date.now() / 1000);
    const dialogs = await client.getDialogs({ limit: 100 });
    muted = new Map(dialogs.map((g) => {
      const ns = g.dialog && g.dialog.notifySettings;
      return [String(g.id), !!(ns && Number(ns.muteUntil) > now)];
    }));
  } catch (e) { console.error(`tg user failed: dialogs: ${e.message}`); }
}

async function onMessage(event) {
  try {
    const m = event.message;
    if (!m || m.out) return;
    const L = d().lib();
    const peerId = String(L.getPeerId(m.peerId));
    const body = bodyOf(m);
    if (!body) return;
    const [sender, chat] = await Promise.all([m.getSender().catch(() => null), m.getChat().catch(() => null)]);
    const isGroup = !!(m.isGroup || m.isChannel);
    await refreshMuted();
    await d().query(
      `INSERT INTO tg_user_msgs (msg_key, peer_id, chat_title, sender, body, is_group, muted, out, ts)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8) ON CONFLICT (msg_key) DO NOTHING`,
      [`${peerId}:${m.id}`, peerId, isGroup ? name(chat) : null, name(sender), body, isGroup, !!muted.get(peerId), (Number(m.date) || Math.floor(Date.now() / 1000)) * 1000],
    );
  } catch (e) { console.error(`tg user failed: message: ${e.message}`); }
}

async function attach(cl) {
  const L = d().lib();
  client = cl;
  cl.addEventHandler(onMessage, new L.NewMessage({}));
  const me = await cl.getMe();
  state = { status: 'connected', error: '', me: { name: name(me), username: me && me.username ? `@${me.username}` : '' } };
  await refreshMuted(true); // also fills the entity cache, so peer ids resolve after a restart
}

// INPUT_USER_DEACTIVATED is somebody else's deleted account (he wrote to them), never his own sign-in.
const dead = (e) => /AUTH_KEY_UNREGISTERED|AUTH_KEY_INVALID|SESSION_REVOKED|SESSION_EXPIRED|(?<!INPUT_)USER_DEACTIVATED|AUTH_KEY_DUPLICATED/.test(String(e && (e.errorMessage || e.message) || ''));

// Hanging up leaves whatever that connection was still waiting for without an answer, ever: every tap waits through `orGone`, so it is answered the moment that connection is let go (signed out, switched off, a new sign-in).
const GONE = Symbol('signed out');
const waiting = new Set();
const orGone = (cl, p) => new Promise((resolve, reject) => {
  const w = { cl, go: () => { waiting.delete(w); resolve(GONE); } };
  waiting.add(w);
  p.then((v) => { waiting.delete(w); resolve(v); }, (e) => { waiting.delete(w); reject(e); });
});
const savedAs = new WeakMap(); // each connection's own saved sign-in: when one dies, only that one is deleted
async function ended(only) {
  const cl = client;
  // the sign-in page is shown from here on even when the saved session can't be deleted right now (the next 5-min look deletes it), and a slow hang-up can't delete a sign-in he makes meanwhile
  const off = stop();
  state = { status: 'needs_login', error: 'Telegram ended this session (logged out from Devices?)', me: null };
  await dropSession(only || savedAs.get(cl)).catch((e) => console.error(`tg user failed: the ended session isn't deleted yet: ${e.message}`)); await off;
  console.error('tg user failed: session ended by Telegram; he has to sign in again from the game');
  d().tellAra('tg-user-ended', 'Your personal Telegram stopped coming into Empire City: Telegram ended its session. Sign in again from the game\'s phone (Telegram › Sign in).');
}
// Telegram can end the sign-in while we are connected. Only its own "this sign-in is dead" answer counts, never a bad network: then the game gets the sign-in page, not the raw error
// (owner, 2026-12-31: "401: AUTH_KEY_UNREGISTERED (caused by messages.GetDialogs)"). Photos and voice messages can come from another of Telegram's computers with its own key, so his sign-in
// is dropped only when his main line says the same; otherwise only that one tap failed.
const within = (p, ms) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(r, ms); })]).finally(() => clearTimeout(t)); };
const reallyDead = (cl) => within(cl.getDialogs({ limit: 1 }).then(() => false, dead), 6000);
const signedOut = () => new Error('not signed in to your Telegram yet: Telegram signed you out. Open Telegram again to sign in');
const cutOff = () => (state.status === 'needs_login' ? signedOut() : new Error("your Telegram isn't connected right now. Try that again"));
const alive = (fn) => async (...a) => {
  const cl = client;
  let r;
  try { r = await (cl ? orGone(cl, fn(...a)) : fn(...a)); } catch (e) {
    if (!dead(e)) throw e;
    if (cl && cl === client) {
      if (!(await orGone(cl, reallyDead(cl))) && cl === client) throw e;
      if (cl === client) await ended();
    }
    throw cutOff();
  }
  if (r === GONE) throw cutOff();
  return r;
};
let checkedAt = 0;
async function check() {
  if (client && client.connected && Date.now() - checkedAt > 60e3) {
    checkedAt = Date.now();
    await within(alive(() => need().getDialogs({ limit: 1 }))().catch(() => {}), 6000);
  }
  return status();
}
async function connect() {
  if (!(await enabled())) { await stop(); state = { status: 'off', error: 'switched off', me: null }; return state; }
  if (client && client.connected) return state;
  const c = await creds();
  if (!c) { state = { status: 'needs_api', error: 'no API id/hash yet (my.telegram.org)', me: null }; return state; }
  const s = await loadSession();
  if (!s) { state = { status: 'needs_login', error: '', me: null }; return state; }
  const had = client; let cl = null;
  const newer = () => client && client !== had && client !== cl; // he signed in again while this look at the old sign-in was running: his new one stays
  try {
    if (client) { await client.connect(); state.status = 'connected'; return state; }
    cl = newClient(s, c);
    await cl.connect();
    if (!(await cl.checkAuthorization())) throw Object.assign(new Error('AUTH_KEY_UNREGISTERED'), { errorMessage: 'AUTH_KEY_UNREGISTERED' });
    if (newer()) { await hangUp(cl); return state; }
    savedAs.set(cl, s);
    await attach(cl);
  } catch (e) {
    const old = newer(), off = cl && cl !== client ? hangUp(cl) : null; // this look's own connection never stays open behind his back
    if (dead(e)) {
      if (!old) await ended(s);
      await off;
    } else {
      if (!old) state = { status: 'error', error: e.message, me: state.me };
      await off;
      console.error(`tg user failed: connect: ${e.message}`);
    }
  }
  return state;
}

// Hung up for good: `destroy` stops the library's pings, and a reconnect it had already started (the network was down) finds nothing to connect with.
async function hangUp(cl) {
  if (cl._sender) cl._sender._connect = async () => {};
  await Promise.resolve(cl.destroy ? cl.destroy() : cl.disconnect()).catch(() => {});
}
async function stop() {
  const cl = client; client = null;
  for (const w of [...waiting]) if (w.cl === cl) w.go();
  if (cl) await hangUp(cl);
}

function start() {
  if (timer) return;
  connect().catch((e) => console.error(`tg user failed: ${e.message}`));
  timer = setInterval(() => connect().catch((e) => console.error(`tg user failed: ${e.message}`)), TICK_MS);
  if (timer.unref) timer.unref();
}

// --- login (his taps in the game) ---------------------------------------
async function login(phone) {
  const p = String(phone || '').replace(/[^\d+]/g, '');
  if (!/^\+?\d{7,15}$/.test(p)) throw new Error('phone number with country code, e.g. +12405551234');
  const c = await creds();
  if (!c) throw new Error('no Telegram API id/hash yet: get them at my.telegram.org › API development tools, then tell J.A.R.V.I.S. [TG_USER_API: id | hash] or set TG_API_ID / TG_API_HASH');
  const instead = async (next) => { const was = pending; pending = next; if (was && was.client !== client) await hangUp(was.client); };
  await instead(null);
  const cl = newClient('', c);
  await cl.connect();
  const r = await cl.sendCode({ apiId: c.id, apiHash: c.hash }, p).catch(async (e) => { await hangUp(cl); throw e; });
  await instead({ client: cl, phone: p, phoneCodeHash: r.phoneCodeHash, at: Date.now() }); // two taps on "send me the code": the last one counts
  return { sent: true, via: r.isCodeViaApp ? 'Telegram app' : 'SMS' };
}

async function code(codeIn, password) {
  if (!pending || Date.now() - pending.at > 10 * 60e3) throw new Error('no login waiting (or it expired): start again with your phone number');
  // Two quick taps on Sign in are one sign-in: both get the same answer.
  const mine = pending, key = JSON.stringify([String(codeIn || ''), String(password || '')]);
  if (mine.run && mine.key === key) return mine.run;
  mine.key = key; const run = mine.run = signIn(mine, codeIn, password);
  try { return await run; } finally { if (mine.run === run) mine.run = null; }
}
async function signIn({ client: cl, phone, phoneCodeHash }, codeIn, password) {
  const L = d().lib();
  const phoneCode = String(codeIn || '').replace(/\D/g, '');
  try {
    if (phoneCode) await cl.invoke(new L.Api.auth.SignIn({ phoneNumber: phone, phoneCodeHash, phoneCode }));
    else if (!password) throw new Error('the code from your Telegram app');
  } catch (e) {
    const msg = String(e.errorMessage || e.message || '');
    if (!/SESSION_PASSWORD_NEEDED/.test(msg)) throw new Error(/PHONE_CODE_INVALID/.test(msg) ? 'that code is wrong' : /PHONE_CODE_EXPIRED/.test(msg) ? 'that code expired: start again' : msg);
    if (!password) return { needsPassword: true };
  }
  if (password) {
    const pwd = await cl.invoke(new L.Api.account.GetPassword());
    try { await cl.invoke(new L.Api.auth.CheckPassword({ password: await L.computeCheck(pwd, String(password)) })); }
    catch (e) { throw new Error(/PASSWORD_HASH_INVALID/.test(String(e.errorMessage || e.message)) ? 'that two-step password is wrong' : (e.errorMessage || e.message)); }
  }
  const saved = cl.session.save();
  await saveSession(saved, phone); savedAs.set(cl, saved);
  if (pending && pending.client === cl) pending = null;
  if (client !== cl) await stop();
  await attach(cl);
  return { ok: true, me: state.me };
}

async function logout() {
  if (client) await client.invoke(new (d().lib().Api.auth.LogOut)()).catch(() => {});
  await stop(); await dropSession();
  state = { status: 'needs_login', error: '', me: null };
  return { ok: true };
}

// --- reading and writing (his own taps) ----------------------------------
function need() {
  if (!client || !client.connected) throw new Error(state.status === 'needs_login' ? 'not signed in to your Telegram yet' : state.status === 'needs_api' ? state.error : `your Telegram isn't connected (${state.error || state.status})`);
  return client;
}

async function dialogs(limit = 30) {
  const now = Math.floor(Date.now() / 1000);
  const list = await need().getDialogs({ limit: Math.min(100, limit) });
  const bots = personaBotIds();
  return list.map((g) => ({
    peerId: String(g.id), title: g.title || name(g.entity), unread: g.unreadCount || 0,
    // true / false when Telegram says; null when the chat's details aren't loaded (the game asks anyway)
    photo: g.entity ? !!(g.entity.photo && !/Empty/.test(g.entity.photo.className || '')) : null,
    persona: bots[String(g.id)] || null, bot: !!(g.entity && g.entity.bot),
    isGroup: !!(g.isGroup || g.isChannel), muted: !!(g.dialog && g.dialog.notifySettings && Number(g.dialog.notifySettings.muteUntil) > now),
    last: g.message ? { text: bodyOf(g.message), out: !!g.message.out, t: (Number(g.message.date) || 0) * 1000 } : null,
  }));
}

async function messages(peerId, limit = 40) {
  const list = await need().getMessages(peerKey(peerId), { limit: Math.min(100, limit) });
  const out = [];
  for (const m of list) {
    const sender = m.out ? null : await m.getSender().catch(() => null);
    const audio = audioOf(m);
    const text = String((m && m.message) || '').trim();
    out.push({ id: m.id, out: !!m.out, from: m.out ? 'You' : name(sender), text: audio ? text : bodyOf(m), t: (Number(m.date) || 0) * 1000, ...(audio ? { audio } : {}), reactions: reactionsOf(m) });
  }
  return out.reverse(); // oldest first
}
// The emoji on a message: [{ emoji, count, mine }]. (A custom sticker reaction has no plain emoji: shown as ⭐.)
function reactionsOf(m) {
  const rs = (m && m.reactions && m.reactions.results) || [];
  return rs.map((r) => ({ emoji: (r.reaction && r.reaction.emoticon) || '⭐', count: Number(r.count) || 0, mine: r.chosenOrder != null || !!r.chosen })).filter((r) => r.count > 0);
}
// React from HIS account, his own tap in the game only. emoji '' takes his reaction off.
async function react(peerId, msgId, emoji) {
  const id = Number(msgId), e = String(emoji || '').replace(/\uFE0F/g, '').trim();
  if (!Number.isInteger(id) || id <= 0) throw new Error('no such message');
  if (e.length > 12) throw new Error('not an emoji');
  const cl = need(), { Api } = d().lib(), peer = peerKey(peerId);
  try { await cl.invoke(new Api.messages.SendReaction({ peer: await cl.getInputEntity(peer), msgId: id, reaction: e ? [new Api.ReactionEmoji({ emoticon: e })] : [] })); }
  catch (err) {
    const why = String(err.errorMessage || err.message || err);
    if (!/MESSAGE_NOT_MODIFIED/.test(why)) throw new Error(/REACTION_INVALID|REACTIONS?_(TOO_MANY|NOT_ALLOWED)|REACTION_EMPTY/.test(why) ? "this chat doesn't allow that reaction" : why);
  }
  const [m] = await cl.getMessages(peer, { ids: [id] }).catch(() => []);
  return { ok: true, ...(m ? { reactions: reactionsOf(m) } : {}) };
}

const peerKey = (p) => { const s = String(p || ''); if (!/^-?\d+$/.test(s)) throw new Error('bad chat id'); return require('telegram/Helpers').returnBigInt(s); };

async function send(peerId, text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('empty message');
  const m = await need().sendMessage(peerKey(peerId), { message: t.slice(0, 4096) });
  return { ok: true, id: m && m.id };
}
// Bot user id (the number before ':' in its token) -> persona id, so the game knows which chats are persona bots
// (their in-game badge when the bot has no photo). The tokens never leave the server.
function personaBotIds() {
  const out = {};
  try {
    const bots = (deps && deps.bots) ? deps.bots() : require('./telegram').bots;
    for (const [id, b] of Object.entries(bots || {})) { const n = String((b && b.token) || '').split(':')[0]; if (/^\d+$/.test(n)) out[n] = id; }
  } catch { /* no bots */ }
  return out;
}

// A voice message recorded in the game, sent from HIS account (so a persona bot handles it like one from his phone).
// buf: whatever MediaRecorder made (webm/opus, ogg, mp4/aac); converted to OGG/Opus, the format Telegram plays as voice.
// input: a Buffer (one-request upload, VOICE_MAX_BYTES) or { file } (a long recording joined from its parts, any length).
// No length limit (owner, 2026-12-13: "There should be no limit to how long I talk"): 32 kb/s OGG/Opus is ~14 MB an hour.
async function sendVoice(peerId, input, hintSeconds) {
  const cl = need();
  const peer = peerKey(peerId);
  const fs = require('fs');
  const onDisk = input && !Buffer.isBuffer(input) && typeof input.file === 'string';
  const size = onDisk ? (() => { try { return fs.statSync(input.file).size; } catch { return 0; } })() : (Buffer.isBuffer(input) ? input.length : 0);
  if (size < 200) throw new Error('empty voice message');
  if (!onDisk && size > VOICE_MAX_BYTES) throw new Error('voice message too long');
  // conversion time grows with the recording: 90 s, plus a minute per 5 MB uploaded (an hour of talk is a few minutes)
  const timeoutMs = 90e3 + Math.ceil(size / (5 * 1024 * 1024)) * 60e3;
  let conv;
  try { conv = await d().ffmpeg(['-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', '-f', 'ogg'], input, { timeoutMs }); }
  catch (e) { throw new Error(`couldn't read that recording (${e.message})`); }
  const ogg = conv.out;
  if (!ogg || ogg.length < 100) throw new Error('empty voice message');
  const secs = durationOf(conv.log) || Math.max(0, Number(hintSeconds) || 0);
  if (secs && secs < 0.3) throw new Error('empty voice message');
  const L = d().lib();
  const file = new L.CustomFile('voice.ogg', ogg.length, '', ogg);
  const m = await cl.sendFile(peer, {
    file, voiceNote: true,
    attributes: [new L.Api.DocumentAttributeAudio({ voice: true, duration: Math.max(1, Math.round(secs || 1)) })],
  });
  return { ok: true, id: m && m.id, duration: Math.round(secs) };
}

// A voice / audio message, as MP3 (every WebView plays MP3; iPhones don't all play OGG/Opus). Cached.
async function media(peerId, msgId) {
  const cl = need();
  const id = Number(msgId);
  if (!Number.isInteger(id) || id <= 0) throw new Error('bad message id');
  const key = `${peerKey(peerId)}:${id}`;
  const hit = mediaCache.get(key);
  if (hit) return hit;
  const list = await cl.getMessages(peerKey(peerId), { ids: [id] });
  const m = list && list[0];
  const audio = audioOf(m);
  if (!audio) throw new Error('no voice message there');
  if (audio.size > MEDIA_MAX_BYTES) throw new Error('that audio is too big to play here');
  const raw = await cl.downloadMedia(m, {});
  if (!raw || !raw.length) throw new Error('no voice message there');
  let out;
  try { out = (await d().ffmpeg(['-vn', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3'], raw)).out; }
  catch (e) { throw new Error(`couldn't convert that voice message (${e.message})`); }
  const r = { buf: out, mime: 'audio/mpeg' };
  if (out.length <= MEDIA_CACHE_ONE) mediaCache.set(key, r, 0);
  return r;
}

// A chat's profile photo (small), or null when it has none. Cached 6 h, "none" too.
async function photo(peerId) {
  const cl = need();
  const key = String(peerKey(peerId));
  const hit = photoCache.get(key);
  if (hit !== undefined) return hit;
  let buf = null;
  try {
    const b = await cl.downloadProfilePhoto(peerKey(peerId), { isBig: false });
    buf = Buffer.isBuffer(b) && b.length ? b : null;
  } catch (e) {
    if (!/Could not get photo|Could not find the input entity|PEER_ID_INVALID/.test(String(e.errorMessage || e.message))) throw e;
  }
  photoCache.set(key, buf, PHOTO_TTL_MS);
  return buf;
}

async function read(peerId) { await need().markAsRead(peerKey(peerId)); return { ok: true }; }

function status() { return { ...state, signingIn: !!pending }; }

// For the game's feed: newest messages that reached his account since `since`.
async function feed(since, limit = 100) {
  const { rows } = await d().query(
    'SELECT id, peer_id, chat_title, sender, body, is_group, muted, ts FROM tg_user_msgs WHERE ts > $1 ORDER BY ts DESC LIMIT $2',
    [Number(since) || 0, limit],
  );
  return rows;
}

// [TG_USER_API: id | hash] — J.A.R.V.I.S. and A.R.A., his own words only. The hash is never echoed.
const NAMES = new Set(['TG_USER_API']);
const TOOLS = ' - [TG_USER_API: api id | api hash] — when Mr. Burrus gives you his Telegram API id and hash from my.telegram.org (for his personal Telegram in Empire City). Only on his own message; the receipt never repeats the hash. You cannot read or send his personal Telegram yourself: that is his, in the game only.';
const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted)/;
async function tag(name, arg, { asked = '', persona = '' } = {}) {
  if (!['jarvis', 'ara'].includes(persona)) return `${name}: that's J.A.R.V.I.S.'s or A.R.A.'s.`;
  if (!String(asked || '').trim() || SYSTEM_TURN.test(String(asked))) return `${name} refused: only his own message sets it. Nothing changed.`;
  const [id, hash] = String(arg || '').split('|').map((s) => s.trim());
  if (!/^\d{3,12}$/.test(id || '') || !/^[a-f0-9]{32}$/i.test(hash || '')) return `${name}: needs the numeric api id and the 32-character api hash from my.telegram.org, e.g. [TG_USER_API: 1234567 | 0123…]. Nothing changed.`;
  await d().setSetting('tg_user_api', JSON.stringify({ id: Number(id), hash }));
  return `✓ Saved his Telegram API id ${id} (hash saved, not shown). Next: in Empire City, open the phone › Telegram › Sign in with his number; Telegram sends him a code.`;
}

module.exports = { ffmpegRun, _lru: lru, _mediaCache: () => mediaCache, _client: () => client, _waiting: () => waiting.size, start, stop, connect, login, code, logout, dialogs: alive(dialogs), messages: alive(messages), send: alive(send), react: alive(react), sendVoice: alive(sendVoice), media: alive(media), photo: alive(photo), read: alive(read), status, check, feed, bodyOf, audioOf, durationOf, personaBotIds, VOICE_MAX_BYTES, NAMES, TOOLS, tag, _setDeps: (x) => { deps = x; }, _reset: () => { checkedAt = 0; waiting.clear(); photoCache.clear(); mediaCache.clear(); client = null; pending = null; state = { status: 'off', error: '', me: null }; muted = new Map(); mutedAt = 0; } };
