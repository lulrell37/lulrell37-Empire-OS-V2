// node server/scripts/test-brief-on-demand.js — the morning brief by meaning, not exact phrasing.
const assert = require('assert');
const bi = require('../briefIntent');
let calls = 0, aiCalls = 0, aiAnswer = { intent: 'no', sure: true };
let sentResult = { sent: true };
bi._setDeps({
  morningBrief: { runMorningBrief: async (o) => { calls++; assert.strictEqual(o.force, true); return sentResult; } },
  intent: async () => { aiCalls++; if (aiAnswer instanceof Error) throw aiAnswer; return aiAnswer; },
});
const YES = [
  'give me the brief', 'Give me my brief.', 'give me my morning brief', 'Now give me my brief.', 'brief me', 'Ara, brief me',
  'run the brief', 'run my morning brief please', "where's my brief", 'Where is my morning brief?', 'my morning brief', 'the brief',
  'morning brief', 'morning briefing', 'can you give me the brief?', 'could you send me my brief', 'Aura give me the brief',
  'hey ara, give me my brief', 'I want my brief', 'I need the morning brief', 'let me hear the brief', 'gimme the brief',
  'read me the brief', 'send me my morning brief', 'give me my breif', 'do the brief', 'get me the morning brief',
  '[HE IS REPLYING TO a message from 7:00 AM ET: "x"] give me the brief',
];
const NO_NOAI = [
  "don't send the brief", 'do not give me the brief tomorrow', 'stop sending the brief', 'skip the brief today',
  'he said "give me my brief"', 'you told me to give me the brief', '[SENT ON YOUR OWN, 6:00 AM ET — not a reply to him] give me the brief',
  'give me a brief answer', 'keep it brief', 'give me a brief summary of gold', 'weather today',
  'x'.repeat(1600) + ' give me the brief', 'I want the creative brief for the website done',
];
(async () => {
  for (const t of YES) { assert.strictEqual(bi.fast(t), 'yes', `fast yes: ${t}`); assert.strictEqual(await bi.wants(t), 'yes', t); }
  assert.strictEqual(aiCalls, 0, 'clear requests never call the AI');
  for (const t of NO_NOAI) { const w = await bi.wants(t); assert.notStrictEqual(w, 'yes', `not a request: ${t}`); }
  // "brief" alone / a "brief answer" etc. never run, and the ones with no brief noun don't ask the AI
  assert.strictEqual(bi.fast('weather today'), 'no');
  assert.strictEqual(bi.fast('x'.repeat(1600) + ' give me the brief'), 'no');
  // questions about the brief go to the AI, which says no
  aiCalls = 0; aiAnswer = { intent: 'no', sure: true };
  for (const t of ["why didn't I get a brief?", 'what time is the brief?', 'what was in the brief today', 'is my brief ready']) assert.strictEqual(await bi.wants(t), 'no', t);
  assert.strictEqual(aiCalls, 4);
  // an unclear one the AI reads as a request
  aiAnswer = { intent: 'yes', sure: true };
  assert.strictEqual(await bi.wants("I didn't get my brief this morning"), 'yes');
  aiAnswer = { intent: 'yes', sure: false };
  assert.strictEqual(await bi.wants("I didn't get my brief this morning"), 'unsure');
  aiAnswer = new Error('boom');
  assert.strictEqual(await bi.wants('is my brief ready'), 'unsure'); // fails soft: ordinary turn, which has the tag
  // handle(): runs the brief directly, skipping the once-a-day guard (force) — works with the switch off (the runner never reads it)
  const said = []; const deliver = async (m) => said.push(m);
  calls = 0;
  assert.strictEqual(await bi.handle('give me my morning brief', { deliver }), true);
  assert.strictEqual(await bi.handle('/brief', { deliver }), true);
  assert.strictEqual(calls, 2); assert.strictEqual(said.length, 0, 'the brief is the reply; no improvised summary from her');
  assert.strictEqual(await bi.handle("what time is the brief?", { deliver }), false); // AI says no → ordinary turn
  assert.strictEqual(await bi.handle('hello', { deliver }), false);
  assert.strictEqual(calls, 2);
  // already sent today: runMorningBrief({force:true}) is the path that ignores the guard; a skip is said plainly
  sentResult = { skipped: "A.R.A.'s Telegram bot isn't configured" };
  await bi.handle('give me the brief', { deliver });
  assert.ok(/Couldn't send the brief/.test(said[0]) && /isn't configured/.test(said[0]), said[0]);
  sentResult = { sent: true };
  // the tag
  assert.ok(/ONE short line/.test(await bi.tag('MORNING_BRIEF', '', { asked: 'give me the brief', persona: 'ara' })));
  assert.ok(/ONE short line/.test(await bi.tag('MORNING_BRIEF', '', { asked: 'give me the brief', persona: 'jarvis' })));
  const n = calls;
  assert.ok(/only A\.R\.A\./.test(await bi.tag('MORNING_BRIEF', '', { asked: 'brief', persona: 'haven' })));
  assert.ok(/refused/.test(await bi.tag('MORNING_BRIEF', '', { asked: '', persona: 'ara' })), 'relay / no words of his');
  assert.ok(/refused/.test(await bi.tag('MORNING_BRIEF', '', { asked: '[SENT ON YOUR OWN — x]', persona: 'ara' })));
  assert.strictEqual(calls, n);
  sentResult = { skipped: 'no bot' };
  assert.ok(/did NOT go out/.test(await bi.tag('MORNING_BRIEF', '', { asked: 'brief me', persona: 'ara' })));
  // wiring: her tool line, /shared tags + context, the lookup set, the telegram path
  const fs = require('fs'); const src = (f) => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  assert.ok(/briefIntent'\)\.TOOL/.test(src('personaRuntime.js')) && /name === 'MORNING_BRIEF'/.test(src('personaRuntime.js')));
  assert.ok(/'MORNING_BRIEF'/.test(src('routes/shared.js')) && /briefIntent/.test(src('routes/shared.js')));
  assert.ok(/briefIntent/.test(src('routes/telegram.js')));
  assert.ok(/MORNING_BRIEF\]/.test(bi.TOOL) && /NEVER improvise/.test(bi.TOOL));
  // the switch and once-a-day guard live only in the cron: runMorningBrief(force) and briefIntent never read them
  assert.ok(!/morning_brief['\]]|switches/.test(src('briefIntent.js').replace(/\/\/.*$/gm, '')));
  console.log('brief on demand ok');
})().catch((e) => { console.error(e); process.exit(1); });
