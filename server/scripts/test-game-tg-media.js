// node server/scripts/test-game-tg-media.js — the game's Telegram works like real Telegram (owner, 2026-12-13):
// voice messages from the game (sent from HIS account), voice bubbles that play, and profile photos (his contacts
// through his account, persona bots through the Bot API with the token kept on the server). Fake GramJS + fake ffmpeg.
const assert = require('assert');
const express = require('express');
const t = require('../tgUser');
const game = require('../routes/game');

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const BOT_TOKEN = '777001:SECRET-token_value';
let sentFiles = [];
let ffCalls = [];
let ffFail = null;
let downloads = 0;
let photoCalls = 0;
const voiceMsg = { id: 10, out: false, message: '', date: 1700000300, media: { className: 'MessageMediaDocument', document: { size: 9000, attributes: [{ className: 'DocumentAttributeAudio', voice: true, duration: 4 }] } }, getSender: async () => ({ firstName: 'Ara', bot: true }) };

class FakeClient {
  constructor() { this.session = { save: () => 'S' }; this.connected = false; }
  setLogLevel() {}
  async connect() { this.connected = true; }
  async disconnect() { this.connected = false; }
  async checkAuthorization() { return true; }
  addEventHandler() {}
  async getMe() { return { firstName: 'Tarell' }; }
  async getDialogs() {
    return [
      { id: 777001, title: 'Ara', unreadCount: 0, entity: { bot: true, photo: { className: 'UserProfilePhoto' } }, dialog: { notifySettings: {} }, message: voiceMsg },
      { id: 55, title: 'Mom', unreadCount: 1, entity: { photo: { className: 'UserProfilePhotoEmpty' } }, dialog: { notifySettings: {} }, message: { message: 'hi', date: 1700000000 } },
      { id: 56, title: 'Dion', unreadCount: 0, entity: { firstName: 'Dion' }, dialog: { notifySettings: {} } },
      { id: -100777, title: 'Family', isGroup: true, entity: { photo: { className: 'ChatPhoto' } }, dialog: { notifySettings: {} } },
      { id: 57, title: 'Unknown', dialog: { notifySettings: {} } },
    ];
  }
  async getMessages(peer, o) {
    if (o && o.ids) return o.ids[0] === 10 ? [voiceMsg] : o.ids[0] === 11 ? [{ id: 11, message: 'just text' }] : [];
    return [voiceMsg, { id: 9, out: true, message: 'hello', date: 1700000200 }];
  }
  async downloadMedia() { downloads++; return Buffer.from('OGGDATA'); }
  async downloadProfilePhoto(peer) { photoCalls++; if (String(peer) === '55' || String(peer) === '777003') return Buffer.alloc(0); if (String(peer) === '66') throw new Error('Could not get photo from UserEmpty'); if (String(peer) === '67') throw new Error('FLOOD_WAIT_30'); return JPEG; }
  async sendFile(peer, o) { sentFiles.push({ peer: String(peer), o }); return { id: 99 }; }
}
const Api = { DocumentAttributeAudio: function (o) { Object.assign(this, o, { className: 'DocumentAttributeAudio' }); } };
const CustomFile = function (name, size, path, buffer) { Object.assign(this, { name, size, path, buffer }); };

t._setDeps({
  query: async (sql) => (/SELECT session/.test(sql) ? { rows: [{ session: 'S' }] } : { rows: [] }),
  getSetting: async () => JSON.stringify({ id: 12345, hash: 'a'.repeat(32) }),
  setSetting: async () => {},
  isOn: async () => true,
  tellAra: () => {},
  bots: () => ({ ara: { token: BOT_TOKEN }, haven: { token: '' }, junk: { token: 'nope' } }),
  ffmpeg: async (args, input) => {
    ffCalls.push(args.join(' '));
    if (ffFail) throw new Error(ffFail);
    if (args.includes('libopus')) return { out: Buffer.alloc(500, 1), log: 'size= 5kB time=00:00:01.00 ...\nsize= 9kB time=00:00:03.48 bitrate' };
    return { out: Buffer.from('MP3:' + input.toString()), log: '' };
  },
  lib: () => ({ TelegramClient: FakeClient, Api, StringSession: function () {}, NewMessage: function () {}, computeCheck: async () => '', getPeerId: (p) => p, CustomFile }),
});

// Persona bots for the route: A.R.A.'s bot has a photo, H.A.V.E.N.'s has none, T.A.L.O.N. has no bot.
const botCalls = [];
const fakeBot = (id, photos) => ({
  token: `${{ ara: '777001', haven: '777002', broken: '777003' }[id]}:SECRET-${id}`,
  getMe: async () => ({ id: id === 'ara' ? 777001 : 777002 }),
  tg: async (m, p) => { botCalls.push([id, m, p.user_id]); if (id === 'broken') throw new Error(`telegram ${m}: fetch https://api.telegram.org/bot777003:SECRET-broken/x failed`); return { photos }; },
  downloadFile: async (fid) => { botCalls.push([id, 'download', fid]); return JPEG; },
});
const bots = { ara: fakeBot('ara', [[{ file_id: 'small', width: 90 }, { file_id: 'mid', width: 160 }, { file_id: 'big', width: 640 }]]), haven: fakeBot('haven', []), broken: fakeBot('broken', []) };
game._setDeps({
  roster: () => ({ ara: {}, haven: {}, talon: {}, broken: {} }),
  tg: () => ({ botFor: (id) => bots[id] || null }),
  tgUser: () => t,
});

const app = express();
app.use(express.json({ limit: '25mb' })); // index.js mounts /game behind the JSON parser
app.use('/game', game);
const srv = app.listen(0);
const origErr = console.error;
const base = `http://127.0.0.1:${srv.address().port}/game`;

(async () => {
  const errs = [];
  console.error = (...a) => errs.push(a.join(' '));
  await t.connect();
  assert.strictEqual(t.status().status, 'connected');

  // Chats know their photo and which are persona bots (token's id, never the token).
  const ds = await t.dialogs();
  assert.deepStrictEqual(ds.map((d) => [d.title, d.photo, d.persona, d.bot]), [['Ara', true, 'ara', true], ['Mom', false, null, false], ['Dion', false, null, false], ['Family', true, null, false], ['Unknown', null, null, false]]);
  assert(!JSON.stringify(ds).includes('SECRET'), 'bot tokens never reach the page');
  assert.strictEqual(ds[0].last.text, '[voice message]', 'chat list still says voice message');
  assert.deepStrictEqual(t.personaBotIds(), { 777001: 'ara' }, 'bots with no or bad tokens are skipped');

  // A thread shows a voice message as playable audio.
  const ms = await t.messages('777001');
  assert.deepStrictEqual(ms[1].audio, { voice: true, duration: 4, size: 9000 });
  assert.strictEqual(ms[1].text, '', 'voice bubble with no caption has no "[voice message]" text');
  assert.strictEqual(ms[0].audio, undefined);

  // Sending a voice message: converted to OGG/Opus, sent from his account as a voice note with its length.
  let r = await fetch(`${base}/tg/voice/777001?seconds=3`, { method: 'POST', headers: { 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(4000, 7) });
  let j = await r.json();
  assert.strictEqual(r.status, 200, JSON.stringify(j));
  assert.deepStrictEqual(j, { ok: true, id: 99, duration: 3 });
  assert.strictEqual(sentFiles.length, 1);
  assert.strictEqual(sentFiles[0].peer, '777001');
  assert.strictEqual(sentFiles[0].o.voiceNote, true);
  assert.strictEqual(sentFiles[0].o.file.name, 'voice.ogg');
  assert.strictEqual(sentFiles[0].o.attributes[0].voice, true);
  assert.strictEqual(sentFiles[0].o.attributes[0].duration, 3, 'length from ffmpeg (3.48 s), not the page');
  assert(/libopus/.test(ffCalls[0]) && /-f ogg/.test(ffCalls[0]));

  // Bad uploads: nothing is sent.
  const before = sentFiles.length;
  r = await fetch(`${base}/tg/voice/777001`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(10) });
  assert.strictEqual(r.status, 400); assert(/empty voice/.test((await r.json()).error));
  r = await fetch(`${base}/tg/voice/777001`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 1 }) });
  assert.strictEqual(r.status, 400, 'a JSON body is not a recording');
  r = await fetch(`${base}/tg/voice/drop%20table`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(4000) });
  assert.strictEqual(r.status, 400); assert(/bad chat id/.test((await r.json()).error));
  r = await fetch(`${base}/tg/voice/777001`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(17 * 1024 * 1024) });
  assert.strictEqual(r.status, 413); assert(/too long/.test((await r.json()).error));
  ffFail = 'ffmpeg 1: Invalid data found when processing input';
  r = await fetch(`${base}/tg/voice/777001`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(4000) });
  assert.strictEqual(r.status, 400); assert(/couldn't read that recording/.test((await r.json()).error));
  ffFail = null;
  assert.strictEqual(sentFiles.length, before, 'no bad upload was sent');

  // Playing a voice message: MP3, cached (downloaded once).
  r = await fetch(`${base}/tg/media/777001/10`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('content-type'), 'audio/mpeg');
  assert.strictEqual(Buffer.from(await r.arrayBuffer()).toString(), 'MP3:OGGDATA');
  await fetch(`${base}/tg/media/777001/10`);
  assert.strictEqual(downloads, 1, 'cached');
  r = await fetch(`${base}/tg/media/777001/11`);
  assert.strictEqual(r.status, 400, 'a text message is not audio');
  r = await fetch(`${base}/tg/media/777001/abc`);
  assert.strictEqual(r.status, 400);

  // Profile photos through his account; none = 404 so the page draws initials; cached.
  r = await fetch(`${base}/tg/photo/777001`);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.headers.get('content-type'), 'image/jpeg');
  r = await fetch(`${base}/tg/photo/55`);
  assert.strictEqual(r.status, 404);
  r = await fetch(`${base}/tg/photo/66`);
  assert.strictEqual(r.status, 404, 'an entity with no photo is a 404, not an error');
  r = await fetch(`${base}/tg/photo/67`);
  assert.strictEqual(r.status, 502, 'a real failure is reported');
  const pc = photoCalls; await fetch(`${base}/tg/photo/55`); await fetch(`${base}/tg/photo/777001`);
  assert.strictEqual(photoCalls, pc, 'photos (and "none") are cached');

  // Persona bots' own photos via the Bot API: the smallest size at least 150 wide.
  r = await fetch(`${base}/persona-photo/ara`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(botCalls.filter((c) => c[0] === 'ara'), [['ara', 'getUserProfilePhotos', 777001], ['ara', 'download', 'mid']]);
  r = await fetch(`${base}/persona-photo/haven`);
  assert.strictEqual(r.status, 200, 'the bot has no photo set through the Bot API: the one his account sees is used');
  r = await fetch(`${base}/persona-photo/talon`);
  assert.strictEqual(r.status, 404, 'no bot: the game uses its own badge');
  r = await fetch(`${base}/persona-photo/nobody`);
  assert.strictEqual(r.status, 404);
  r = await fetch(`${base}/persona-photo/__proto__`);
  assert.strictEqual(r.status, 404);
  r = await fetch(`${base}/persona-photo/broken`);
  assert.strictEqual(r.status, 404, 'Bot API failed and his account has no photo: the game badge');
  assert(!errs.join('\n').includes('SECRET'), 'a bot token never reaches the logs');
  const n = botCalls.length; await fetch(`${base}/persona-photo/ara`);
  assert.strictEqual(botCalls.length, n, 'cached');

  // Converted audio is kept within a byte budget (the VM has 2 GB), never by count alone.
  const c = t._lru(1000, (v) => v.length);
  c.set('a', Buffer.alloc(400)); c.set('b', Buffer.alloc(400)); c.set('c', Buffer.alloc(400));
  assert.strictEqual(c.get('a'), undefined, 'oldest dropped once over budget');
  assert(c.bytes <= 1000 && c.size === 2);
  c.set('huge', Buffer.alloc(5000));
  assert.strictEqual(c.get('huge'), undefined, 'one too big for the whole budget is never kept');
  assert(c.get('b') && c.get('c'), 'and pushes nothing out');
  assert(t._mediaCache().bytes <= 30 * 1024 * 1024);

  // Not signed in: a clear 400, nothing crashes.
  t._reset();
  r = await fetch(`${base}/tg/photo/777001`);
  assert.strictEqual(r.status, 400);
  console.error = origErr;
  srv.close();

  // The real converter on real recordings (a phone's MP4/AAC and Chrome's WebM/Opus), when an ffmpeg is on this machine.
  const fs = require('fs'), { spawnSync } = require('child_process');
  let ff = null; try { ff = require('ffmpeg-static'); } catch { /* not installed */ }
  if (!ff || !fs.existsSync(ff)) ff = ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((x) => fs.existsSync(x)) || null;
  if (ff) {
    const Module = require('module'); const load = Module._load;
    Module._load = function (req, ...a) { return req === 'ffmpeg-static' ? ff : load.call(this, req, ...a); };
    for (const [codec, fmt] of [['aac', 'mp4'], ['libopus', 'webm']]) {
      const f = `${require('os').tmpdir()}/rec-test.${fmt}`;
      assert.strictEqual(spawnSync(ff, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=48000', '-t', '2.5', '-c:a', codec, '-f', fmt, f]).status, 0);
      const ogg = await t.ffmpegRun(['-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', '-f', 'ogg'], fs.readFileSync(f));
      assert(ogg.out.slice(0, 4).toString() === 'OggS', `${fmt} -> ogg`);
      assert(Math.abs(t.durationOf(ogg.log) - 2.5) < 0.2, `${fmt} length read from ffmpeg`);
      const mp3 = await t.ffmpegRun(['-vn', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3'], ogg.out);
      assert(mp3.out.length > 1000, 'ogg -> mp3');
      fs.unlinkSync(f);
    }
    await assert.rejects(t.ffmpegRun(['-f', 'ogg'], Buffer.from('not audio at all')), /ffmpeg/);
    Module._load = load;
  } else console.log('(no ffmpeg here: real conversion skipped)');
  console.log('game tg media ok');
})().catch((e) => { console.error = origErr; console.error(e); srv.close(); process.exit(1); });
