// node server/scripts/test-tg-user.js — his personal Telegram in Empire City (server/tgUser.js), fake GramJS.
const assert = require('assert');
const t = require('../tgUser');

const db = { session: null, msgs: [] };
const settings = {};
const told = [];
let handler = null;
let authorized = true;
let invoked = [];

class FakeClient {
  constructor(session, id, hash) { this.session = { save: () => 'SESSION-SECRET', value: session.value }; this.creds = [id, hash]; this.connected = false; }
  setLogLevel() {}
  async connect() { this.connected = true; }
  async disconnect() { this.connected = false; }
  async destroy() { this.destroyed = true; await this.disconnect(); }
  async checkAuthorization() { return authorized; }
  async sendCode(api, phone) { assert.deepStrictEqual([api.apiId, api.apiHash], [12345, 'a'.repeat(32)]); this.phone = phone; return { phoneCodeHash: 'H', isCodeViaApp: true }; }
  async invoke(req) {
    invoked.push(req.kind);
    if (req.kind === 'SignIn') { if (req.phoneCode === '11111') throw Object.assign(new Error('x'), { errorMessage: 'PHONE_CODE_INVALID' }); throw Object.assign(new Error('x'), { errorMessage: 'SESSION_PASSWORD_NEEDED' }); }
    if (req.kind === 'SendReaction') { const e = (req.reaction[0] || {}).emoticon; if (e === '🦖') throw Object.assign(new Error('x'), { errorMessage: 'REACTION_INVALID' }); this.rx = e ? [{ reaction: { emoticon: e }, count: 1, chosenOrder: 0 }] : []; return {}; }
    if (req.kind === 'GetPassword') return { srp: 1 };
    if (req.kind === 'CheckPassword') { if (req.password !== 'hashed:right') throw Object.assign(new Error('x'), { errorMessage: 'PASSWORD_HASH_INVALID' }); return {}; }
    return {};
  }
  addEventHandler(fn) { handler = fn; }
  async getMe() { return { firstName: 'Tarell', lastName: 'Burrus', username: 'tb' }; }
  async getDialogs() {
    return [
      { id: 55, title: 'Mom', unreadCount: 2, dialog: { notifySettings: {} }, message: { message: 'Call me', date: 1700000000 } },
      { id: -100777, title: 'Family', isGroup: true, unreadCount: 0, dialog: { notifySettings: { muteUntil: 2147483647 } }, message: { out: true, media: { className: 'MessageMediaPhoto' }, date: 1700000100 } },
    ];
  }
  async getMessages(peer, { limit, ids }) { if (ids) return [{ id: ids[0], reactions: { results: this.rx || [] } }]; this.peer = String(peer); return [{ id: 2, out: true, message: 'ok', date: 1700000200 }, { id: 1, out: false, message: 'hey', date: 1700000100, getSender: async () => ({ firstName: 'Mom' }) }].slice(0, limit); }
  async sendMessage(peer, { message }) { this.sentTo = [String(peer), message]; return { id: 3 }; }
  async getInputEntity(p) { return p; }
  async markAsRead(peer) { this.read = String(peer); }
}
const Api = { messages: { SendReaction: function (o) { Object.assign(this, o, { kind: 'SendReaction' }); } }, ReactionEmoji: function (o) { Object.assign(this, o); }, auth: { SignIn: function (o) { Object.assign(this, o, { kind: 'SignIn' }); }, CheckPassword: function (o) { Object.assign(this, o, { kind: 'CheckPassword' }); }, LogOut: function () { this.kind = 'LogOut'; } }, account: { GetPassword: function () { this.kind = 'GetPassword'; } } };

t._setDeps({
  query: async (sql, p) => {
    if (/SELECT session/.test(sql)) return { rows: db.session ? [{ session: db.session }] : [] };
    if (/INSERT INTO tg_user_session/.test(sql)) { db.session = p[0]; db.hint = p[1]; if (db.hold) await db.hold; return { rows: [] }; }
    if (/DELETE FROM tg_user_session/.test(sql)) { if (db.down) throw new Error('database down'); if (!p || !p.length || p[0] === db.session) db.session = null; return { rows: [] }; }
    if (/INSERT INTO tg_user_msgs/.test(sql)) { if (!db.msgs.some((m) => m.msg_key === p[0])) db.msgs.push({ id: db.msgs.length + 1, msg_key: p[0], peer_id: p[1], chat_title: p[2], sender: p[3], body: p[4], is_group: p[5], muted: p[6], ts: p[7] }); return { rows: [] }; }
    if (/FROM tg_user_msgs/.test(sql)) return { rows: db.msgs.filter((m) => m.ts > p[0]) };
    throw new Error(sql);
  },
  getSetting: async (k) => settings[k],
  setSetting: async (k, v) => { settings[k] = v; },
  isOn: async () => true,
  tellAra: (k, text) => told.push(text),
  lib: () => ({ TelegramClient: FakeClient, Api, StringSession: function (v) { this.value = v; }, NewMessage: function () {}, computeCheck: async (pwd, p) => `hashed:${p}`, getPeerId: (p) => p }),
});

(async () => {
  // Nothing set up yet.
  assert.strictEqual((await t.connect()).status, 'needs_api');
  await assert.rejects(t.login('+12405551234'), /my\.telegram\.org/);
  await assert.rejects(t.dialogs(), /API|connected/);

  // The tag: only J.A.R.V.I.S. / A.R.A., his own words, hash never echoed.
  assert(/J\.A\.R\.V\.I\.S/.test(await t.tag('TG_USER_API', `12345 | ${'a'.repeat(32)}`, { asked: 'x', persona: 'talon' })));
  assert(/refused/.test(await t.tag('TG_USER_API', `12345 | ${'a'.repeat(32)}`, { asked: '', persona: 'jarvis' })));
  assert(/needs the numeric/.test(await t.tag('TG_USER_API', '12345 | short', { asked: 'x', persona: 'jarvis' })));
  const r = await t.tag('TG_USER_API', `12345 | ${'a'.repeat(32)}`, { asked: 'here are my telegram api keys', persona: 'jarvis' });
  assert(/✓ Saved/.test(r) && !r.includes('a'.repeat(32)), 'receipt never shows the hash');
  assert.strictEqual((await t.connect()).status, 'needs_login');

  // Login from the game: code, then the two-step password.
  await assert.rejects(t.login('call me'), /country code/);
  assert.deepStrictEqual(await t.login('+1 (240) 555-1234'), { sent: true, via: 'Telegram app' });
  await assert.rejects(t.code('11111'), /code is wrong/);
  assert.deepStrictEqual(await t.code('22222'), { needsPassword: true });
  await assert.rejects(t.code('', 'wrong'), /two-step password is wrong/);
  const ok = await t.code('', 'right');
  assert(ok.ok && ok.me.name === 'Tarell Burrus');
  assert.strictEqual(db.session, 'SESSION-SECRET', 'session saved in its own table');
  assert.strictEqual(db.hint, '…34', 'only the last two digits of the number are kept');
  assert.strictEqual(t.status().status, 'connected');

  // Incoming messages land in the feed table; his own and empty ones don't.
  const now = Math.floor(Date.now() / 1000);
  await handler({ message: { id: 7, out: false, peerId: '55', message: 'Dinner at 6?', date: now, getSender: async () => ({ firstName: 'Mom' }), getChat: async () => null } });
  await handler({ message: { id: 8, out: false, peerId: '-100777', isGroup: true, media: { className: 'MessageMediaPhoto' }, date: now, getSender: async () => ({ firstName: 'Dion' }), getChat: async () => ({ title: 'Family' }) } });
  await handler({ message: { id: 9, out: true, peerId: '55', message: 'yes', date: now } });
  await handler({ message: { id: 7, out: false, peerId: '55', message: 'Dinner at 6?', date: now, getSender: async () => ({ firstName: 'Mom' }), getChat: async () => null } });
  assert.strictEqual(db.msgs.length, 2, 'his own messages and repeats are left out');
  assert.deepStrictEqual([db.msgs[1].body, db.msgs[1].chat_title, db.msgs[1].sender, db.msgs[1].muted], ['[photo]', 'Family', 'Dion', true]);
  const feed = await t.feed(0);
  assert.strictEqual(feed.length, 2);

  // His taps: chats, a thread, send, read.
  const ds = await t.dialogs();
  assert.deepStrictEqual(ds.map((x) => [x.title, x.unread, x.muted, x.isGroup]), [['Mom', 2, false, false], ['Family', 0, true, true]]);
  assert.strictEqual(ds[1].last.text, '[photo]');
  const ms = await t.messages('55');
  assert.deepStrictEqual(ms.map((m) => [m.from, m.text]), [['Mom', 'hey'], ['You', 'ok']], 'oldest first');
  await assert.rejects(t.messages('drop table'), /bad chat id/);
  assert.deepStrictEqual(await t.send('55', 'On my way'), { ok: true, id: 3 });
  await assert.rejects(t.send('55', '  '), /empty/);
  // reactions: his one emoji on a message, changed, taken off, and read back
  assert.deepStrictEqual(ms[0].reactions, []);
  assert.deepStrictEqual(await t.react('55', 2, '❤\uFE0F'), { ok: true, reactions: [{ emoji: '❤', count: 1, mine: true }] });
  assert.deepStrictEqual((await t.react('55', 2, '')).reactions, [], 'taken off');
  await assert.rejects(t.react('55', 2, '🦖'), /doesn't allow that reaction/);
  await assert.rejects(t.react('55', 'x', '👍'), /no such message/);
  assert.deepStrictEqual(await t.read('55'), { ok: true });

  // Telegram ends the sign-in while we are connected: the sign-in page, never the raw error; a bad network changes nothing.
  const P = t._client().constructor.prototype, was = P.getDialogs, kept = db.session;
  P.getDialogs = async () => { throw new Error('Not connected: network'); };
  assert.strictEqual((await t.check()).status, 'connected'); await assert.rejects(t.dialogs(), /network/); assert.strictEqual(db.session, kept);
  P.getDialogs = async () => { throw Object.assign(new Error('401: AUTH_KEY_UNREGISTERED (caused by messages.GetDialogs)'), { errorMessage: 'AUTH_KEY_UNREGISTERED' }); };
  await assert.rejects(t.dialogs(), /signed you out/); assert.strictEqual(t.status().status, 'needs_login'); assert.strictEqual(db.session, null); assert.strictEqual(told.filter((x) => /Sign in again/.test(x)).length, 1);
  await assert.rejects(t.dialogs(), /not signed in/);
  t._reset(); db.session = kept; assert.strictEqual((await t.connect()).status, 'connected'); assert.strictEqual((await t.check()).status, 'needs_login', 'opening Telegram finds it out by itself');
  // Two taps failing at once: dropped once, he is told once.
  t._reset(); P.getDialogs = was; db.session = kept; told.length = 0; await t.connect();
  P.getDialogs = async () => { throw Object.assign(new Error('401: AUTH_KEY_UNREGISTERED'), { errorMessage: 'AUTH_KEY_UNREGISTERED' }); };
  const both = await Promise.allSettled([t.dialogs(), t.messages('55'), t.dialogs()]);
  assert(both.filter((x) => x.status === 'rejected').every((x) => /signed you out/.test(x.reason.message))); assert.strictEqual(told.length, 1); assert.strictEqual(db.session, null);

  // Writing to somebody who deleted their Telegram account, or one photo / voice message another Telegram computer refuses, never signs HIM out.
  t._reset(); P.getDialogs = was; db.session = kept; told.length = 0; await t.connect();
  const { RPCMessageToError } = require('telegram/errors'), rpc = (errorMessage, errorCode) => RPCMessageToError({ errorMessage, errorCode }, { className: 'messages.SendMessage' }); // the library's real errors
  const wasSend = P.sendMessage; P.sendMessage = async () => { throw rpc('INPUT_USER_DEACTIVATED', 400); };
  await assert.rejects(t.send('55', 'hi'), /INPUT_USER_DEACTIVATED/); P.sendMessage = wasSend;
  P.downloadProfilePhoto = async () => { throw rpc('AUTH_KEY_UNREGISTERED', 401); }; await assert.rejects(t.photo('55'), /AUTH_KEY_UNREGISTERED/); delete P.downloadProfilePhoto;
  assert.strictEqual(t.status().status, 'connected'); assert.strictEqual(db.session, kept); assert.strictEqual(told.length, 0);
  assert.strictEqual((await t.send('55', 'still here')).ok, true);
  // His own account closed by Telegram still counts.
  P.getDialogs = async () => { throw rpc('USER_DEACTIVATED_BAN', 401); };
  await assert.rejects(t.dialogs(), /signed you out/); assert.strictEqual(t.status().status, 'needs_login');
  P.getDialogs = was; told.length = 0; db.session = kept;

  // The database is down at that moment: still the sign-in page and one message, never a database error; the next look deletes the session.
  t._reset(); told.length = 0; db.session = kept; await t.connect();
  P.getDialogs = async () => { throw rpc('AUTH_KEY_UNREGISTERED', 401); }; db.down = true;
  await assert.rejects(t.dialogs(), /signed you out/); assert.strictEqual(t.status().status, 'needs_login'); assert.strictEqual(told.length, 1); assert.strictEqual(db.session, kept);
  db.down = false; authorized = false; assert.strictEqual((await t.connect()).status, 'needs_login'); assert.strictEqual(db.session, null);
  // A slow hang-up never deletes a sign-in he makes while it is still hanging up.
  t._reset(); authorized = true; P.getDialogs = was; db.session = kept; await t.connect();
  let hungUp; const wasOff = P.disconnect; P.disconnect = () => new Promise((r) => { hungUp = r; }); P.getDialogs = async () => { throw rpc('SESSION_REVOKED', 401); };
  const tap = assert.rejects(t.dialogs(), /signed you out/); while (!hungUp) await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r)); assert.strictEqual(t.status().status, 'needs_login'); db.session = 'NEW-SIGN-IN'; hungUp(); await tap; assert.strictEqual(db.session, 'NEW-SIGN-IN');
  P.disconnect = wasOff; P.getDialogs = was; told.length = 0; db.session = kept;
  // The real library never answers what was still on its way when it hangs up: a second tap is told he is signed out at once, not the raw error 6 s later, and never left without an answer.
  const slow = (ms, e) => function () { const cl = this; return new Promise((res, rej) => setTimeout(() => { if (cl.connected) rej(e()); }, ms)); };
  const lost = () => rpc('AUTH_KEY_UNREGISTERED', 401), wasMsgs = P.getMessages;
  for (const late of [0, 15, 50]) {
    t._reset(); P.getDialogs = was; db.session = kept; told.length = 0; await t.connect();
    P.getDialogs = slow(40, lost); P.getMessages = slow(40, lost); P.downloadProfilePhoto = slow(40, lost);
    const from = Date.now(), one = t.photo('55').catch((e) => e.message);
    await new Promise((r) => setTimeout(r, late));
    const all = await Promise.race([Promise.all([one, t.messages('55').catch((e) => e.message), t.check().then((x) => x.status)]), new Promise((r) => setTimeout(r, 3000, 'no answer'))]);
    assert(Array.isArray(all) && /signed you out/.test(all[0]) && /signed you out/.test(all[1]) && all[2] === 'needs_login', `second tap ${late} ms later: ${JSON.stringify(all)}`);
    assert(Date.now() - from < 2000); assert.strictEqual(told.length, 1); assert.strictEqual(t._waiting(), 0, 'nothing is kept waiting');
  }
  P.getMessages = wasMsgs; delete P.downloadProfilePhoto; P.getDialogs = was;
  // The 5-minute look is still asking about the old sign-in when he signs in again: the new one stays, in every order.
  for (const where of ['signed in', 'reading who he is', 'saved, not connected yet']) {
    t._reset(); told.length = 0; db.session = 'OLD'; const wasCheck = P.checkAuthorization, wasMe = P.getMe; let answer, go; P.checkAuthorization = () => new Promise((r) => { answer = r; });
    const look = t.connect(); while (!answer) await new Promise((r) => setImmediate(r));
    await t.login('+12405551234');
    if (where === 'reading who he is') P.getMe = () => new Promise((r) => { go = () => r({ firstName: 'Tarell' }); });
    if (where === 'saved, not connected yet') db.hold = new Promise((r) => { go = r; });
    const sign = t.code('', 'right'); if (where === 'signed in') await sign; else while (!go || db.session === 'OLD') await new Promise((r) => setImmediate(r));
    answer(false); await look; if (go) go(); await sign; db.hold = null; P.getMe = wasMe; P.checkAuthorization = wasCheck;
    assert.strictEqual(db.session, 'SESSION-SECRET', where); assert.strictEqual(t.status().status, 'connected', where); assert.strictEqual((await t.dialogs()).length, 2);
  }
  // The same look finds the old sign-in still good: his new one is used, and the old one dying later costs him nothing.
  {
    t._reset(); told.length = 0; db.session = 'OLD'; const wasCheck = P.checkAuthorization; let answer; P.checkAuthorization = () => new Promise((r) => { answer = r; });
    const look = t.connect(); while (!answer) await new Promise((r) => setImmediate(r));
    await t.login('+12405551234'); await t.code('', 'right'); const mine = t._client(); answer(true); await look; P.checkAuthorization = wasCheck;
    assert.strictEqual(t._client(), mine); assert(mine.connected); assert.strictEqual(t.status().status, 'connected');
    // A connection that dies deletes its own sign-in only.
    db.session = 'NEWER'; P.getDialogs = async () => { throw lost(); }; await assert.rejects(t.dialogs(), /signed you out/); assert.strictEqual(db.session, 'NEWER'); assert(mine.destroyed, 'a dropped connection never connects again by itself');
    P.getDialogs = was;
  }
  // Nothing that is let go stays connected: a saved sign-in found dead at start, the first of two "send me the code", and a reconnect already on its way.
  { const made = [], wasConnect = P.connect, wasCode = P.sendCode; P.connect = async function () { made.push(this); await wasConnect.call(this); };
    t._reset(); db.session = 'OLD'; authorized = false; assert.strictEqual((await t.connect()).status, 'needs_login'); authorized = true; assert(made[0].destroyed && !made[0].connected);
    await t.login('+12405551234'); made[1]._sender = { _connect: async () => { throw new Error('connected again'); } }; await t.login('+12405551234'); assert(made[1].destroyed && !made[1].connected); await made[1]._sender._connect();
    P.sendCode = async () => { throw new Error('PHONE_NUMBER_BANNED'); }; await assert.rejects(t.login('+12405551234'), /BANNED/); P.sendCode = wasCode; assert(made[3].destroyed); await assert.rejects(t.code('22222'), /no login waiting/);
    await Promise.all([t.login('+12405551234'), t.login('+12405551234')]); assert.strictEqual(made.slice(0, 6).filter((c) => c.connected).length, 1); const open = made.find((c) => c.connected);
    // Two quick taps on Sign in: one sign-in, the same answer twice, one connection, still alive.
    invoked = []; told.length = 0; const two = await Promise.all([t.code('22222', 'right'), t.code('22222', 'right')]);
    assert(two[0].ok && two[1].ok); assert.strictEqual(invoked.filter((x) => x === 'CheckPassword').length, 1); assert.strictEqual(t._client(), open); assert(open.connected && !open.destroyed);
    // A wrong code can be tried again, and two different tries at once never hang up the one that got in.
    await t.login('+12405551234'); await assert.rejects(t.code('11111'), /code is wrong/); await assert.rejects(t.code('11111'), /code is wrong/); assert.deepStrictEqual(await t.code('22222'), { needsPassword: true });
    const both2 = await Promise.allSettled([t.code('22222', 'right'), t.code('33333', 'right')]); assert(both2.some((x) => x.status === 'fulfilled')); assert(t._client().connected && !t._client().destroyed); assert.strictEqual(t.status().status, 'connected');
    // The look at the old sign-in only hits a bad network after he signed in again: his new one still reads as connected.
    t._reset(); db.session = 'OLD'; let fail; P.connect = function () { return new Promise((_, no) => { fail = no; }); }; const look = t.connect(); while (!fail) await new Promise((r) => setImmediate(r));
    P.connect = wasConnect; await t.login('+12405551234'); await t.code('22222', 'right'); fail(new Error('network')); assert.strictEqual((await look).status, 'connected'); assert.strictEqual((await t.dialogs()).length, 2); }
  // Every answer Telegram has for a dead sign-in; anything else keeps him signed in.
  for (const [why, out] of [['SESSION_EXPIRED', true], ['AUTH_KEY_INVALID', true], ['AUTH_KEY_DUPLICATED', true], ['SESSION_PASSWORD_NEEDED', false], ['AUTH_KEY_PERM_EMPTY', false], ['FLOOD_WAIT_30', false], ['PEER_ID_INVALID', false]]) {
    t._reset(); db.session = kept; told.length = 0; await t.connect(); P.getDialogs = async () => { throw Object.assign(new Error(why), { errorMessage: why }); };
    await assert.rejects(t.dialogs(), out ? /signed you out/ : new RegExp(why)); assert.strictEqual(t.status().status, out ? 'needs_login' : 'connected', why); assert.strictEqual(db.session, out ? null : kept, why); P.getDialogs = was;
  }
  // Switched off or hung up for another reason while a tap waits: the tap is answered, and never says he was signed out.
  t._reset(); db.session = kept; told.length = 0; await t.connect(); P.getMessages = slow(40, lost);
  const cut = assert.rejects(t.messages('55'), /isn't connected right now/); await t.stop(); await cut; assert.strictEqual(t._waiting(), 0); assert.strictEqual(db.session, kept); assert.strictEqual(told.length, 0); P.getMessages = wasMsgs;
  told.length = 0; db.session = kept;

  // He ended the session from Telegram's Devices screen: dropped, A.R.A. tells him.
  t._reset();
  authorized = false;
  assert.strictEqual((await t.connect()).status, 'needs_login');
  assert.strictEqual(db.session, null);
  assert(told.some((x) => /Sign in again/.test(x)));
  console.log('tg user ok');
})().catch((e) => { console.error(e); process.exit(1); });
