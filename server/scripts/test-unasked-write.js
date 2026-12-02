// node server/scripts/test-unasked-write.js — 2026-12-02: a plain question became 3 tasks + a Drive note.
const assert = require('assert');
const ft = require('../followThrough');
for (const t of ['What are the top businesses to start in 2027?', 'If someone was to start a hardware repair company, what does profit look like?', 'Can we do anything digital-wise, but still dealing with hardware?', 'Give me a few assets.?'])
  assert.ok(ft.unaskedWrite(t), t);
for (const t of ['Add a task to call the bank', 'What are the top businesses? Save that as a note', 'remind me tomorrow', 'Can you put that in a note?', 'yes do it', 'Make a list of assets', '', 'Can you add that to my tasks?'])
  assert.ok(!ft.unaskedWrite(t), t);
(async () => {
  const rt = require('../personaRuntime');
  const fx = await rt.applyEffects('[ADD_TASK: Map HaaS | x | 2027-01-01]\n[SAVE_NOTE: 2027 Ideas | stuff]', async () => {}, 'ara', { ownerText: 'What are the top businesses to start in 2027?' });
  assert.ok(!fx.notes.length && fx.warnings.length === 1 && /only asked a question/.test(fx.warnings[0]), JSON.stringify(fx));
  console.log('ok'); process.exit(0);
})();
