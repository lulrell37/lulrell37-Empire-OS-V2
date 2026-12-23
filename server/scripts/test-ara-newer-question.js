// A.R.A. never answers an older question over the top of a newer one, and the reply check's backup model really gets its turn
// (owner, 2026-12-22). No network, no database.
const assert = require('assert'); const Module = require('module'); process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
process.env.TELEGRAM_BOT_TOKEN = 'x:y'; process.env.TELEGRAM_OWNER_ID = '5';
const sent = []; const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  if (/personaVoice$/.test(req)) return { voiceNote: async () => ({ error: 'off' }) };
  return load.call(this, req, parent, ...rest);
};
const tg = require('../telegram'), bot = tg.botFor('ara');
bot.sendMessage = async (c, t) => { sent.push(String(t)); return { ids: [1] }; }; bot.sendVoice = async () => {}; bot.tg = async () => ({});
const ft = require('../followThrough'), AD = require('../araDesk'), TG = require('../routes/telegram'), RC = require('../replyCheck'), J = require('../intentJudge');
AD._setDeps({ store: { get: async () => '[]', set: async () => {} }, tell: async () => {} });
const sleep = (n) => new Promise((r) => setTimeout(r, n)), wait = { stepMs: 5 };
(async () => {
  // 7:47 a follow-up is due, 7:49 he asks for more, and that turn is still running when the follow-up comes due
  const got = []; let free; const gate = new Promise((r) => { free = r; });
  assert.ok(ft.scheduleFollowUp('ara', 'I am going at it again', 'is there a picture in Drive?', { delayMs: 20, wait, run: (p, m) => got.push(m) }));
  await sleep(5);
  const newer = AD.converse({ text: 'find me the old one and the new one', late: async () => {}, turn: async () => { await gate; return { text: 'J.A.R.V.I.S. is making it' }; } });
  await sleep(60);
  assert.strictEqual(got.length, 0, 'nothing goes out while his newer question is still being worked on');
  free(); await newer; await sleep(30);
  assert.ok(got.length === 1 && /HE HAS WRITTEN TO YOU SINCE/.test(got[0]) && /answer exactly NOTHING/.test(got[0]), 'then it knows about the newer one');
  // nobody wrote: as before
  ft.scheduleFollowUp('ara', 'b', 'what time is the party?', { delayMs: 5, wait, run: (p, m) => got.push(m) }); await sleep(30);
  assert.ok(got.length === 2 && !/WRITTEN TO YOU SINCE/.test(got[1]), 'a promise he is still waiting on comes back as before');
  // another persona is not held by her work
  let hold; const g2 = new Promise((r) => { hold = r; }); const run2 = AD.converse({ text: 'long thing', late: async () => {}, turn: async () => { await g2; return { text: 'ok' }; } });
  ft.scheduleFollowUp('haven', 'c', 'my sleep?', { delayMs: 5, wait, run: (p, m) => got.push(m) }); await sleep(30);
  assert.strictEqual(got.length, 3); assert.ok(!/SINCE, and/.test(got[2])); hold(); await run2;

  // the send: NOTHING is never sent, and one he talked over is looked at again first
  const F = `${ft.FOLLOW_PREFIX}. He asked: "x"]`, asks = [];
  TG._setTurnFn(async (id, text, d, o) => { asks.push({ text, o }); return { text: 'NOTHING', spoken: '', footer: '', confirms: [], media: [] }; });
  assert.strictEqual(await TG.personaOutOfBand('ara', F), true); assert.ok(asks[0].o.quiet.test('NOTHING.')); assert.strictEqual(sent.length, 0, 'NOTHING is never sent');
  asks.length = 0;
  TG._setTurnFn(async (id, text, d, o) => { asks.push({ text, o }); if (asks.length === 1) { ft.heard('ara'); return { text: 'No, Mr. Burrus. There are no old screenshots in Drive.', spoken: '', footer: '', confirms: [], media: [] }; } await sleep(2); return { text: 'NOTHING', silent: true }; });
  await sleep(3); await TG.personaOutOfBand('ara', F);
  assert.ok(asks.length === 2 && /There are no old screenshots/.test(asks[1].text) && sent.length === 0, 'the stale "no" stays unsent');
  // an ordinary follow-up still reaches him; a non follow-up is untouched
  await sleep(3); asks.length = 0; TG._setTurnFn(async (id, text, d, o) => { asks.push({ text, o }); return { text: 'The party is at 6 PM on Friday.', spoken: '', footer: '', confirms: [], media: [] }; });
  await TG.personaOutOfBand('ara', F); assert.ok(sent.some((t) => /6 PM on Friday/.test(t)), 'a real answer goes out');
  await TG.personaOutOfBand('ara', 'plain wake up'); assert.strictEqual(asks[1].o.quiet, null);

  // the check waits for the backup model
  process.env.REPLY_CHECK_TIMEOUT_MS = '30'; process.env.REPLY_CHECK_BACKUP_MS = '300';
  J._setAsk(async () => { await sleep(80); return '{"verdict":"UNTRUE","quote":"it is there","why":"x","truth":"y"}'; });
  const v = await RC.judge({ persona: 'ara', asked: 'q', reply: 'Yes, it is there for you.', rec: '' });
  assert.ok(v && v.verdict === 'UNTRUE', 'Claude slow: the backup still checks the reply');
  // never cut mid-word
  const long = `The files are in the folder. ${'That link is the only one there is. '.repeat(20)}and it was not in anything I got back`;
  const s = RC.parse(JSON.stringify({ verdict: 'UNTRUE', truth: long })).truth; assert.ok(/\.$/.test(s) && s.length <= 600 && s.length > 300);
  assert.strictEqual(RC.sentences('word '.repeat(300)), '', 'no whole sentence: the plain line is used instead');
  console.log('ALL PASS'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
