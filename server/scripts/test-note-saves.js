// A short edit to a long note SAVES, with everything else in the note kept, for every persona (server/noteMerge.js). Whole turns, model and Drive stubbed.
const Module = require('module'); process.env.ARA_DEEP = 'off'; process.env.ARA_ASSISTANT = 'off'; process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const S = { script: [] }; const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => (k === 'chatAs' ? async () => S.script.shift() || 'NOTHING' : k === 'claudeText' ? async () => 'NO' : t[k]) });
  if (req === './claimCheck') return new Proxy(m, { get: (t, k) => (k === 'file' ? async () => '' : t[k]) });
  return m;
};
const T = require('../personaTools'), g = require('../google'), rt = require('../personaRuntime'), { ROSTER } = require('../personas');
let how = '{"how":"add"}', seen = ''; require('../intentJudge')._setAsk(async (sys, user, { spot }) => { if (spot !== 'note edit') return spot === 'reply check' ? JSON.stringify({ verdict: 'OK' }) : 'NO'; seen = user; if (how instanceof Error) throw how; return how; });
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
const base = `# Zero to One\n\n## Big ideas\n- Monopoly beats competition.\n- Start small and own it.\n\n${'A line of the report he wants kept. '.repeat(60)}\n\n## Status\nReading: chapter 3`;
const file = { id: 'z', name: 'Zero to One.md', mimeType: 'text/markdown', text: base }; let writes = 0;
g.driveFindByName = async (n) => (/zero/i.test(n) ? file : null); g.driveFile = async () => file; g.driveRawText = async () => file.text; g.driveUpdate = async ({ content }) => { writes++; file.text = content; }; g.saveDriveNote = async (t, c) => { file.text = c; return { name: file.name, id: 'z' }; };
const run = async (tag, ask, h) => { how = h; file.text = base; writes = 0; const i = tag.indexOf(':'); return T.writeTag({ name: tag.slice(0, i), arg: tag.slice(i + 1).trim() }, 'stephanie', { ask }); };
(async () => {
  let r = await run('EDIT_NOTE: Zero to One | - Secrets are still out there.', 'add that secrets are still out there', '{"how":"add"}');
  ok(r.ok && file.text === `${base}\n\n- Secrets are still out there.`, `added: ${r.ok}`); ok(/add that secrets/.test(seen) && /chapter 3/.test(seen), 'his words and the note are what it is decided on');
  r = await run('SAVE_NOTE: Zero to One | # Zero to One\n\n- Secrets are still out there.', 'add it', '{"how":"add"}');
  ok(r.ok && file.text === `${base}\n\n- Secrets are still out there.`, 'a title written again is not doubled');
  r = await run('EDIT_NOTE: Zero to One | Reading: chapter 4', 'I am on chapter 4 now', '```json\n{"how":"change","old":"Reading: chapter 3","new":"Reading: chapter 4"}\n```');
  ok(r.ok && file.text === base.replace('chapter 3', 'chapter 4'), `changed: ${r.ok}`);
  r = await run('EDIT_NOTE: Zero to One | x costs $& $1', 'fix', '{"how":"change","old":"Reading: chapter 3","new":"costs $& $1"}'); ok(file.text.endsWith('costs $& $1'), 'signs in his text are kept as typed');
  r = await run('EDIT_NOTE: Zero to One | gone', 'x', JSON.stringify({ how: 'change', old: base.slice(0, 1800), new: 'gone' })); ok(r.ok && file.text.startsWith(base), 'a change that would take out most of the note is added instead');
  r = await run('EDIT_NOTE: Zero to One | new bit', 'x', '{"how":"change","old":"not in there","new":"y"}'); ok(r.ok && file.text === `${base}\n\nnew bit`, 'a part it cannot find: added, nothing lost');
  r = await run('EDIT_NOTE: Zero to One | new bit', 'add it', new Error('model unavailable (test)')); ok(r.ok && file.text === `${base}\n\nnew bit`, 'the model down: it still saves');
  r = await run('EDIT_NOTE: Zero to One | short version', 'replace the whole note with this', '{"how":"whole"}'); ok(r.ok && file.text === 'short version', 'his own word replaces the whole note');
  r = await run('EDIT_NOTE: Zero to One | short version', '', '{"how":"whole"}'); ok(r.ok && file.text.startsWith(base), 'without his words it never does');
  r = await run('EDIT_NOTE: Zero to One | - Start small and own it.', 'add it', '{"how":"add"}'); ok(r.ok && !writes && /already/.test(r.ok), 'something already in it is not written twice');
  r = await run('NOTE_REPLACE: Zero to One | on chapter three ==> on chapter 4', 'chapter 4 now', '{"how":"change","old":"Reading: chapter 3","new":"Reading: chapter 4"}'); ok(r.ok && file.text === base.replace('chapter 3', 'chapter 4'), 'a part quoted loosely is found and changed');
  const read = g.driveRawText; g.driveRawText = async () => { throw new Error('503'); };
  how = '{"how":"add"}'; file.text = base; r = await T.writeTag({ name: 'EDIT_NOTE', arg: 'Zero to One | x' }, 'ara').catch((e) => ({ warn: e.message })); ok(r.warn && /left as it was/.test(r.warn) && file.text === base, 'a note Drive will not hand over is never written over'); g.driveRawText = read;
  for (const id of Object.keys(ROSTER)) {
    how = '{"how":"add"}'; file.text = base; S.script = ['Done. [EDIT_NOTE: Zero to One | - The new line.]'];
    let out; try { out = await rt.runPersonaTurn(id, 'add the new line to my Zero to One note', async () => {}); } catch (e) { out = { footer: e.message }; }
    ok(file.text === `${base}\n\n- The new line.` && /✓ saved in your note/.test(out.footer) && !/⚠️/.test(out.footer), `${id}: ${String(out.footer).replace(/\n/g, ' / ').slice(0, 140)}`);
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
