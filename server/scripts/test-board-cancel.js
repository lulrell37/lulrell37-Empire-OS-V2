// node server/scripts/test-board-cancel.js — Stop buttons on J.A.R.V.I.S.'s live progress board (owner, 2026-12-11,
// build list item 15): one button per running or waiting thing, each naming what it stops; a tap asks once; Yes stops
// exactly that one, by its id (never by slot); the board's buttons go when it's all done; the app's Stop endpoints.
process.env.TELEGRAM_OWNER_ID = '1';
process.env.PERSONA_TG_BOARDS = 'off';
const Module = require('module');
const assert = require('assert');
const settings = { switch_worker_auto_rerun: 'off' };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const J = require('../jobProgress');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const calls = [];
  const board = {
    ready: () => true,
    send: async (text, markup) => { calls.push({ op: 'send', text, markup }); return 77; },
    edit: async (id, text, markup) => { calls.push({ op: 'edit', id, text, markup }); },
    pin: async () => {}, unpin: async () => {}, log: async () => {},
  };
  const told = [];
  const browse = (persona, name, task, { signal }) => new Promise((resolve) => signal.addEventListener('abort', () => resolve({ status: 'stopped', text: 'stopped' })));
  W._setDeps({ gh: async () => ({}), repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse, tell: async (t) => told.push(t), saveNote: async () => {}, onDone: () => null, board, boardGapMs: 5, boardRefreshMs: 60e3 });
  const a = await W.start({ kind: 'browse', title: 'Sign up for Groq', task: 'open groq.com and sign up' });
  const b = await W.start({ kind: 'browse', title: 'Check the Etsy shop', task: 'open etsy.com' }); // one browse at a time: b waits
  const jid = J.start('rogue', 'Clip scan: Kai stream', ['download', 'transcribe']);
  await sleep(60);
  let last = calls[calls.length - 1];
  const rows = last.markup.inline_keyboard;
  const labels = rows.map((r) => r[0].text);
  assert.strictEqual(rows.length, 3, 'one button per running / waiting thing: ' + JSON.stringify(labels));
  assert.ok(rows.every((r) => r.length === 1), 'one per line');
  assert.match(labels[0], /^✖ Stop 1: Sign up for Groq$/);
  assert.match(labels[1], /^✖ Stop waiting: Check the Etsy shop$/);
  assert.match(labels[2], /^✖ Stop R\.O\.G\.U\.E\.: Clip scan: Kai stream$|^✖ Stop ROGUE: Clip scan: Kai stream$/);
  assert.deepStrictEqual(rows.map((r) => r[0].callback_data), [`bx:w:${a.id}`, `bx:w:${b.id}`, `bx:j:${jid}`], 'by id, never by slot');

  // first tap asks; nothing is stopped yet
  let r = await W.boardTap(`bx:w:${a.id}`);
  assert.match(r.ask.text, /^Stop "Sign up for Groq" \(number 1\)\? Only this one stops/);
  assert.deepStrictEqual(r.ask.buttons.map((x) => x.data), [`by:w:${a.id}`, `bn:w:${a.id}`]);
  assert.strictEqual((await W.get(a.id)).status, 'running');
  // "keep it" stops nothing
  r = await W.boardTap(`bn:w:${a.id}`);
  assert.match(r.edit, /Kept "Sign up for Groq" running/);
  assert.strictEqual((await W.get(a.id)).status, 'running');
  // yes stops exactly that one
  r = await W.boardTap(`by:w:${b.id}`);
  assert.match(r.edit, /Took "Check the Etsy shop" out of the line\. Nothing else was touched\./);
  assert.strictEqual((await W.get(b.id)).status, 'stopped');
  assert.strictEqual((await W.get(a.id)).status, 'running', 'the other worker untouched');
  assert.strictEqual(J.get(jid).status, 'running', 'the job untouched');
  r = await W.boardTap(`by:w:${a.id}`);
  assert.match(r.edit, /Stopping "Sign up for Groq" \(number 1\)/);
  await sleep(40);
  assert.strictEqual((await W.get(a.id)).status, 'stopped');
  assert.strictEqual(J.get(jid).status, 'running', 'the job still untouched');
  // a second Yes on something already ended stops nothing
  r = await W.boardTap(`by:w:${a.id}`);
  assert.match(r.edit, /had already ended; nothing was stopped/);
  // the job: ask, then cancel exactly it
  r = await W.boardTap(`bx:j:${jid}`);
  assert.match(r.ask.text, /job "Clip scan: Kai stream"\? Only this one stops/);
  r = await W.boardTap(`by:j:${jid}`);
  assert.match(r.edit, /^⏹ Cancelled .*"Clip scan: Kai stream"\. Nothing else was touched\./);
  assert.strictEqual(J.get(jid).status, 'cancelled');
  await sleep(60);
  last = calls[calls.length - 1];
  assert.strictEqual(last.op, 'edit');
  assert.deepStrictEqual(last.markup.inline_keyboard, [], 'all done: the buttons go');
  assert.deepStrictEqual((await W.boardTap('bx:w:nope')), { answer: 'Already ended', edit: undefined });
  assert.strictEqual((await W.boardTap('garbage')).answer, 'Unknown button.');

  // the Telegram route sends board taps to boardTap, not to the Confirm-card handler
  const src = require('fs').readFileSync(require.resolve('../routes/telegram'), 'utf8');
  assert.ok(/\^b\[xyn\]:/.test(src) && src.indexOf('handleBoardTap(personaId, bot, cb)') < src.indexOf('return handleConfirmTap(personaId, bot, cb)'), 'routed before the Confirm-card handler');
  assert.ok(src.indexOf('handleBoardTap(personaId, bot, cb)') > src.indexOf("tg.isOwner(from && from.id)"), 'only his taps reach it');
  // the app's Stop endpoints
  const idx = require('fs').readFileSync(require.resolve('../index'), 'utf8');
  assert.ok(/app\.post\('\/workers\/:id\/stop', auth/.test(idx) && /app\.post\('\/jobs\/:id\/cancel', auth/.test(idx));
  console.log('test-board-cancel: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
