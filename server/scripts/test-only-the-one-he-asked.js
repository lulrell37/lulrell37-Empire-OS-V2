// node server/scripts/test-only-the-one-he-asked.js — work one persona hands another shows and reports only where he asked (owner,
// 2026-12-22: "if ara delegates something i dont want the other persona to say anything in their chat it should just go back the deligator").
const Module = require('module'), assert = require('assert'), load = Module._load, settings = {};
let rows = [];
Module._load = function (req, parent, ...rest) {
  if (/(^|\/)db$/.test(req)) return { query: async (sql) => ({ rows: /LIKE '\[IN THE EMPIRE GROUP CHAT%' OR/.test(sql) ? rows.filter((r) => /GROUP CHAT|HAND-OFF/.test(r.content)) : rows }) };
  if (/syncStore$/.test(req)) return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const J = require('../jobProgress'), PB = require('../personaBoards');
(async () => {
  await J.load(); PB._setDeps({ ready: () => true, send: async () => 1, edit: async () => {}, pin: async () => {}, unpin: async () => {} });
  const on = (bot) => { const { mine, waiting } = PB.jobsFor(bot); return [...mine, ...waiting].map((j) => j.title).join('|'); };
  // A.R.A. asks S.C.R.I.B.E., who asks S.A.G.E., whose own long job starts inside: all of it on A.R.A.'s board, none on theirs
  await J.withBoss('ara', async () => {
    PB.handoff('scribe', 'ara', 'write the copy');
    await J.withBoss('scribe', async () => { PB.handoff('sage', 'scribe', 'find the numbers'); J.start('sage', 'Deep research: tees', ['a'], null, { kind: 'x', noEnter: true }); });
  });
  for (const p of ['scribe', 'sage', 'jarvis']) assert.strictEqual(on(p), '', `${p}'s chat stays quiet`);
  for (const t of [/write the copy/, /find the numbers/, /Deep research: tees/]) assert.match(on('ara'), t);
  assert.strictEqual(PB.markupFor('ara').inline_keyboard.length, 3, 'he can stop each from her board');
  // J.A.R.V.I.S. asking someone: on his board, with nothing on theirs; a persona's own job stays on its own
  PB.handoff('selene', 'jarvis', 'a logo'); assert.strictEqual(on('selene'), ''); assert.match(on('jarvis'), /a logo/);
  J.start('rogue', 'Clip scan', ['a'], null, { kind: 'x', noEnter: true }); assert.match(on('rogue'), /Clip scan/); assert.ok(!/Clip scan/.test(on('ara')));
  // a failed hand-off is named to him once, on the asker's bot
  const bad = Object.values(J._jobs()).find((j) => /write the copy/.test(j.title)); J.fail(bad.id, 'no words came back');
  assert.strictEqual(PB.failuresFor('scribe', Date.now(), new Set()).length, 0); assert.strictEqual(PB.failuresFor('ara', Date.now(), new Set()).length, 1);
  // the app's chat: the hand-off isn't shown as talk, but the persona still knows it did it
  rows = [{ id: 3, role: 'assistant', content: '[IN THE EMPIRE GROUP CHAT, Tue 3:46 PM ET — A.R.A. asked you this in front of Mr. Burrus, not in this chat]\nA.R.A.: x\nYou answered: y', ts: 3 }, { id: 2, role: 'user', content: 'hello', ts: 2 }, { id: 1, role: 'assistant', content: '[YOU SENT THIS TO MR. BURRUS THROUGH S.E.L.E.N.E., Tue]\nz', ts: 1 }];
  const C = require('../routes/chat')._test; assert.deepStrictEqual((await C.thread('jarvis')).map((m) => m.content), ['hello']); assert.strictEqual((await C.handed('jarvis')).length, 1);
  assert.strictEqual(C.unmark(rows[2].content), 'z');
  console.log('only the one he asked: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
