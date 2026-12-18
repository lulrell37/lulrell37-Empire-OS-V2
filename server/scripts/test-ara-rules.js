// node server/scripts/test-ara-rules.js — the rules stay short, nobody carries another desk's rules, A.R.A. only reads the tools a
// message needs, every tag is still reachable, and each persona has its own How I Work note (owner, 2026-12-18). No AI, no DB, no Drive.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const R = require('../ownerRules');
const P = require('../ownerProfile');
const G = require('../araToolGroups');
const rt = require('../personaRuntime');

// 1. The size limit. If this fails, do NOT raise it: sharpen a line that is already there, or fix the complaint in code.
assert.ok(R.PINNED.length <= R.MAX_LINES, `ownerRules.js has ${R.PINNED.length} lines (max ${R.MAX_LINES})`);
assert.ok(R.PINNED.join('\n').length <= R.MAX_CHARS, 'ownerRules.js is too long');
const ara = P.linesFor(P.PINNED.join('\n'), 'ara');
assert.ok(ara.length < 7500, `A.R.A.'s always-on rules are ${ara.length} characters`);
assert.ok(R.PINNED.every((l) => !R.DROPPED.has(R.key(l))), 'no live line is on the dropped list');

// 2. What must survive any rewrite.
const everyone = P.PINNED.filter((l) => l.startsWith('- [all]')).join('\n');
for (const [k, re] of Object.entries({
  thinks: /THINK FIRST/, dictation: /sounds like/, order: /direct order is done now/, question: /starts nothing/, goal: /his go before any job/, thing: /word for word/, only: /ONLY WHAT HE ASKED/,
  find: /look in this chat, your memory/, truth: /only when it really happened/, ask: /one short question/, wrong: /Don't defend it/, once: /HE SAYS THINGS ONCE/, nag: /no nagging/,
  newest: /HIS NEWEST WORD WINS/, ok: /before anything is sent to other people, posted, bought, deleted or traded/, push: /he says push/, chat: /YOUR CHAT STAYS YOURS/, credit: /never credit a teammate/,
  tool: /NEED_FEATURE/, first: /first person/, quiet: /NOTHING BREAKS QUIETLY/, name: /Mr\. Burrus/, brand: /Blessed Visionary/,
})) assert.ok(re.test(everyone), `a rule for everyone is gone: ${k}`);
for (const [id, re] of [['scribe', /filmable by him alone/], ['jarvis', /New venture/], ['stephanie', /QUIZ_NOW/], ['haven', /healthiest/], ['ara', /Verse of the Day/], ['doom', /own character's story/], ['selene', /OpenAI only/]]) assert.ok(re.test(P.linesFor(P.PINNED.join('\n'), id)), `${id} lost ${re}`);
assert.ok(!/filmable|backstory|4 GB/.test(ara), 'A.R.A. does not carry other desks\' rules');

// 3. Tools: her everyday ones always, the rest only when they matter, and every tag within reach.
const tags = (s) => new Set([...String(s).matchAll(/\[([A-Z][A-Z0-9_]{2,})(?=[:\]])/g)].map((m) => m[1]));
const full = rt.araTools(); const core = rt.araToolsFor([]);
for (const t of ['SAVE_NOTE', 'READ_NOTE', 'READ_CALENDAR', 'CREATE_EVENT', 'READ_EMAIL', 'SEND_EMAIL', 'ADD_TASK', 'REMIND_ME', 'RELAY_TO', 'SEARCH_WEB', 'MEMORY_QUERY', 'TRANSCRIBE', 'ARA_JOB_START', 'JOB_CANCEL', 'MORNING_BRIEF', 'SCENE', 'SET_RULE', 'EXPENSES', 'CHAT_HISTORY', 'BROWSE', 'WEATHER', 'GENERATE_IMAGE']) assert.ok(tags(core).has(t), `everyday tool missing: ${t}`);
assert.ok(core.length < full.length * 0.65, `everyday tools ${core.length} of ${full.length}`);
for (const k of Object.keys(G.GROUPS)) { assert.ok(rt.araGroupText(k).length > 200, `group ${k} is empty`); assert.ok(core.includes(` - ${k}: `), `index lists ${k}`); }
for (const t of tags(full)) assert.ok(tags(core).has(t) || Object.keys(G.GROUPS).some((k) => tags(rt.araGroupText(k)).has(t)), `unreachable: ${t}`);
for (const [say, g] of [['turn talon off', 'trading'], ['Stop trading gold', 'trading'], ["Let's get the correct photo on the case", 'shops'], ['what is woke saying', 'news'], ['how did I sleep', 'reads'], ['what is grok costing me', 'system'], ['have rogue cut that clip', 'video'], ['any update?', 'news']]) assert.ok(G.pick(say).includes(g), `"${say}" loads ${g}`);
assert.deepStrictEqual(G.pick('what time is my dentist appointment'), []);
assert.ok(G.pick('yes do it', [{ role: 'assistant', content: 'Want me to update the Etsy listing title?' }]).includes('shops'), 'a short answer keeps the tools of what they were on');
assert.deepStrictEqual(G.named('etsy, talon, nonsense'), ['shops', 'trading']);
process.env.ARA_TOOL_GROUPS = 'off'; assert.strictEqual(G.pick('hi').length, Object.keys(G.GROUPS).length, 'off = everything, as before'); delete process.env.ARA_TOOL_GROUPS;

(async () => {
  // [TOOLS: shops] hands the instructions back inside the same turn; nobody else has it.
  const out = await rt.runInjections('[TOOLS: ads]', 'ara', { asked: 'make a jingle', sink: { notes: [], warnings: [], confirms: [], media: [] } });
  assert.ok(/ELEVEN_CREATE/.test(out) && /Nothing has been done yet/.test(out), String(out).slice(0, 200));
  assert.ok(/no such group/.test(await rt.runInjections('[TOOLS: banana]', 'ara', { asked: 'x', sink: { notes: [], warnings: [], confirms: [], media: [] } })));

  // 4. Each persona's own note: shared part, own part, nobody else's; written only when it changed; a Drive error is retried, not lost.
  const prof = '- [all] Shared thing\n- [talon] Trade thing\n- [atlas, ara] Money thing';
  const note = P.personaNoteText(prof, 'ara');
  assert.ok(/How I Work — A\.R\.A\./.test(note) && /Money thing/.test(note) && /Shared thing/.test(note) && !/Trade thing/.test(note));
  const g = require('../google'); const S = require('../syncStore'); const store = {}; const wrote = []; const moved = []; let broke = 'How I Work — T.A.L.O.N.';
  const keep = { l: g.googleLinked, s: g.saveDriveNote, m: g.driveMoveNote };
  g.googleLinked = async () => true; g.driveMoveNote = async (id, f) => { moved.push(f); };
  g.saveDriveNote = async (t) => { if (t === broke) throw new Error('drive blip'); wrote.push(t); return { id: 'x', created: true }; };
  if (P._store) P._store({ getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { store[k] = v; } });
  const n = Object.keys(require('../personas').ROSTER).length; const err = console.error; console.error = () => {};
  assert.strictEqual((await P.mirrorPersonas(prof)).wrote, n - 1); assert.ok(moved.every((f) => f === 'How I Work'));
  broke = ''; wrote.length = 0; await P.mirrorPersonas(prof); assert.deepStrictEqual(wrote, ['How I Work — T.A.L.O.N.'], 'only the failed one is written again');
  wrote.length = 0; await P.mirrorPersonas(prof.replace('Money', 'Cash')); assert.deepStrictEqual(wrote.sort(), ['How I Work — A.R.A.', 'How I Work — A.T.L.A.S.'], 'only the notes that changed');
  console.error = err; Object.assign(g, { googleLinked: keep.l, saveDriveNote: keep.s, driveMoveNote: keep.m }); void S;

  // A rule he gives one persona is that persona's; everyone's only when he says everyone.
  const SR = require('../standingRule'); const saved = []; const o = { reply: '', call: async () => '{"rule":"Always put the link first."}', save: async (a) => { saved.push(a.split(' |')[0]); return 'SET_RULE: ✓ saved'; } };
  await SR.maybeSave({ ...o, persona: 'jarvis', userText: 'From now on you always put the link first.' });
  await SR.maybeSave({ ...o, persona: 'ara', userText: 'From now on everyone always puts the link first.' });
  assert.deepStrictEqual(saved, ['jarvis', 'all']);
  console.log('test-ara-rules: ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
