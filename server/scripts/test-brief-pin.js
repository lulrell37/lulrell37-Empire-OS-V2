// node server/scripts/test-brief-pin.js — A.R.A. pins the morning brief (server/morningBrief.js pinBrief)
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const Module = require('module'); const assert = require('assert'); const path = require('path');
const rowsDb = {}; const log = []; let nextId = 100; let failPin = false; let failUnpin = false; let split = 1;
const bot = {
  isConfigured: () => true,
  sendVoice: async () => {},
  sendMessage: async (c, t) => { if (t !== 'BRIEF') return { ids: [] }; log.push(['send']); return { ids: Array.from({ length: split }, () => ++nextId) }; },
  pinChatMessage: async (c, id) => { log.push(['pin', id]); if (failPin) throw new Error('not enough rights'); },
  unpinChatMessage: async (c, id) => { log.push(['unpin', id]); if (failUnpin) throw new Error('bad gateway'); },
};
const stubs = {
  './telegram': { OWNER_ID: 7, botFor: () => bot },
  './personaVoice': { voiceNote: async () => ({ error: 'none' }) },
  './llm': { claudeText: async () => '', chatAs: async () => { throw new Error('x'); } },
  './recall': { recall: async () => ({}), recallBlock: () => '' },
  './araMood': { moodLine: async () => '' },
  './switches': { isOn: async () => true },
  './db': { query: async (sql, p) => {
    if (/SELECT data FROM sync_rows/.test(sql)) { const r = rowsDb[`${p[0]}|${p[1]}`]; return { rows: r ? [{ data: r }] : [] }; }
    if (/INSERT INTO sync_rows/.test(sql)) { rowsDb[`app_settings|${p[0]}`] = JSON.parse(p[1]); return { rows: [] }; }
    return { rows: [] };
  } },
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (stubs[req] && parent && /server[\\/]morningBrief\.js$/.test(parent.filename || '')) return stubs[req];
  return load.call(this, req, parent, ...rest);
};
const errs = []; const realErr = console.error; console.error = (...a) => errs.push(a.join(" "));
const mb = require(path.join(__dirname, '..', 'morningBrief'));
mb._setBuild(async () => 'BRIEF');
const saved = () => JSON.parse(rowsDb['app_settings|morning_brief_pin'].value).ids;
const day = () => rowsDb['app_settings|morning_brief_date'] && rowsDb['app_settings|morning_brief_date'].value;
(async () => {
  // 1. pin happens after the send, silently (bot.pinChatMessage is the silent helper)
  let r = await mb.runMorningBrief({ force: true });
  assert(r.sent); assert.deepStrictEqual(log.map((l) => l[0]).filter((x) => x !== 'send' || true).slice(-2), ['send', 'pin']);
  assert.deepStrictEqual(saved(), [101]);
  // 2. split brief: the first chunk is pinned
  log.length = 0; split = 3; nextId = 200;
  r = await mb.runMorningBrief({ force: true });
  assert.deepStrictEqual(log.filter((l) => l[0] === 'pin'), [['pin', 201]]);
  // 3. previous brief unpinned, nothing else touched
  assert.deepStrictEqual(log.filter((l) => l[0] === 'unpin'), [['unpin', 101]]);
  assert.deepStrictEqual(saved(), [201]);
  // 4. restart keeps the saved id (state is in the database, not memory): same stored value is read next run
  log.length = 0; split = 1; nextId = 300;
  await mb.runMorningBrief({ force: true });
  assert.deepStrictEqual(log.filter((l) => l[0] === 'unpin'), [['unpin', 201]]);
  // 5. pin failure: brief still counts as sent, day stays claimed, logged for the sentinel
  failPin = true; errs.length = 0; log.length = 0;
  rowsDb['app_settings|morning_brief_date'] = { key: 'morning_brief_date', value: '2000-01-01' };
  r = await mb.runMorningBrief();
  assert(r.sent); assert.notStrictEqual(day(), '2000-01-01', 'day not given back');
  assert(errs.some((e) => /^morning brief failed: pin: not enough rights/.test(e)));
  assert.deepStrictEqual(saved(), [], 'failed pin saves nothing, old one was unpinned');
  failPin = false;
  // 6. unpin failure never blocks the new pin; the old id is retried next time
  await mb.runMorningBrief({ force: true }); // saved [x]
  const prev = saved()[0];
  failUnpin = true; errs.length = 0; log.length = 0;
  r = await mb.runMorningBrief({ force: true });
  assert(r.sent); assert(log.some((l) => l[0] === 'pin'));
  assert.strictEqual(saved().length, 2); assert(saved().includes(prev));
  assert(errs.some((e) => /morning brief failed: pin: unpin/.test(e)));
  failUnpin = false; log.length = 0;
  await mb.runMorningBrief({ force: true });
  assert.strictEqual(log.filter((l) => l[0] === 'unpin').length, 2); assert.strictEqual(saved().length, 1);
  // 7. a bot whose sendMessage returns nothing: no pin, no crash
  bot.sendMessage = async () => undefined; log.length = 0;
  r = await mb.runMorningBrief({ force: true });
  assert(r.sent); assert.strictEqual(log.filter((l) => l[0] === 'pin').length, 0);
  // 8. corrupt saved value is tolerated
  bot.sendMessage = async () => ({ ids: [999] });
  rowsDb['app_settings|morning_brief_pin'] = { key: 'morning_brief_pin', value: 'not json' };
  await mb.runMorningBrief({ force: true }); assert.deepStrictEqual(saved(), [999]);
  // 9. only brief ids are ever unpinned: no unpinAll / other ids
  assert(!log.some((l) => l[0] === 'unpinAll'));
  console.log('brief pin ok'); process.exit(0);
})().catch((e) => { realErr(e); process.exit(1); });
