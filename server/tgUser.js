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
// One client for the whole server, no media downloads (a photo is "[photo]"). Incoming
// messages (private chats and groups) go to `tg_user_msgs` for the game's notifications,
// muted chats flagged. It reconnects on its own; a dead connection is retried every 5 min,
// failures log `tg user failed: …`, a session he ended from Telegram's Devices screen is
// dropped and A.R.A. tells him. Off: TG_USER=off, or the spoken switch `tg_user`.
// node server/scripts/test-tg-user.js
const TICK_MS = 5 * 60e3;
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
  }),
};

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
async function dropSession() { await d().query('DELETE FROM tg_user_session WHERE id = 1'); }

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

const dead = (e) => /AUTH_KEY_UNREGISTERED|SESSION_REVOKED|USER_DEACTIVATED|AUTH_KEY_DUPLICATED/.test(String(e && (e.errorMessage || e.message) || ''));

async function connect() {
  if (!(await enabled())) { await stop(); state = { status: 'off', error: 'switched off', me: null }; return state; }
  if (client && client.connected) return state;
  const c = await creds();
  if (!c) { state = { status: 'needs_api', error: 'no API id/hash yet (my.telegram.org)', me: null }; return state; }
  const s = await loadSession();
  if (!s) { state = { status: 'needs_login', error: '', me: null }; return state; }
  try {
    if (client) { await client.connect(); state.status = 'connected'; return state; }
    const cl = newClient(s, c);
    await cl.connect();
    if (!(await cl.checkAuthorization())) throw Object.assign(new Error('AUTH_KEY_UNREGISTERED'), { errorMessage: 'AUTH_KEY_UNREGISTERED' });
    await attach(cl);
  } catch (e) {
    if (dead(e)) {
      await stop(); await dropSession();
      state = { status: 'needs_login', error: 'Telegram ended this session (logged out from Devices?)', me: null };
      console.error('tg user failed: session ended by Telegram; he has to sign in again from the game');
      d().tellAra('tg-user-ended', 'Your personal Telegram stopped coming into Empire City: Telegram ended its session. Sign in again from the game\'s phone (Telegram › Sign in).');
    } else {
      state = { status: 'error', error: e.message, me: state.me };
      console.error(`tg user failed: connect: ${e.message}`);
    }
  }
  return state;
}

async function stop() {
  const cl = client; client = null;
  if (cl) await cl.disconnect().catch(() => {});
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
  if (pending && pending.client !== client) await pending.client.disconnect().catch(() => {});
  const cl = newClient('', c);
  await cl.connect();
  const r = await cl.sendCode({ apiId: c.id, apiHash: c.hash }, p);
  pending = { client: cl, phone: p, phoneCodeHash: r.phoneCodeHash, at: Date.now() };
  return { sent: true, via: r.isCodeViaApp ? 'Telegram app' : 'SMS' };
}

async function code(codeIn, password) {
  if (!pending || Date.now() - pending.at > 10 * 60e3) throw new Error('no login waiting (or it expired): start again with your phone number');
  const L = d().lib();
  const { client: cl, phone, phoneCodeHash } = pending;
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
  await saveSession(cl.session.save(), phone);
  pending = null;
  await stop();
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
  return list.map((g) => ({
    peerId: String(g.id), title: g.title || name(g.entity), unread: g.unreadCount || 0,
    isGroup: !!(g.isGroup || g.isChannel), muted: !!(g.dialog && g.dialog.notifySettings && Number(g.dialog.notifySettings.muteUntil) > now),
    last: g.message ? { text: bodyOf(g.message), out: !!g.message.out, t: (Number(g.message.date) || 0) * 1000 } : null,
  }));
}

async function messages(peerId, limit = 40) {
  const list = await need().getMessages(peerKey(peerId), { limit: Math.min(100, limit) });
  const out = [];
  for (const m of list) {
    const sender = m.out ? null : await m.getSender().catch(() => null);
    out.push({ id: m.id, out: !!m.out, from: m.out ? 'You' : name(sender), text: bodyOf(m), t: (Number(m.date) || 0) * 1000 });
  }
  return out.reverse(); // oldest first
}

const peerKey = (p) => { const s = String(p || ''); if (!/^-?\d+$/.test(s)) throw new Error('bad chat id'); return require('telegram/Helpers').returnBigInt(s); };

async function send(peerId, text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('empty message');
  const m = await need().sendMessage(peerKey(peerId), { message: t.slice(0, 4096) });
  return { ok: true, id: m && m.id };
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

module.exports = { start, stop, connect, login, code, logout, dialogs, messages, send, read, status, feed, bodyOf, NAMES, TOOLS, tag, _setDeps: (x) => { deps = x; }, _reset: () => { client = null; pending = null; state = { status: 'off', error: '', me: null }; muted = new Map(); mutedAt = 0; } };
