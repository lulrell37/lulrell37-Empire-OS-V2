// Nobody tells him something happened when it didn't (server/replyCheck.js in runPersonaTurn). The whole turn runs with the persona's
// model, the judge and the tools stubbed. No network, no database.
const Module = require('module'); process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const S = { script: [], prompts: [], fx: null }; const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => k === 'chatAs' ? async (a, b, c, msgs) => { S.prompts.push(String(msgs[msgs.length - 1].content)); return S.script.shift() || 'ok'; } : k === 'claudeText' ? async () => 'NO' : t[k] });
  if (req === './claimCheck') return new Proxy(m, { get: (t, k) => k === 'file' ? async () => '' : t[k] });
  return m;
};
const J = require('../intentJudge'), RC = require('../replyCheck'), rt = require('../personaRuntime');
let verdicts = [], recs = [], down = false, bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
J._setAsk(async (sys, user, { spot }) => { if (spot !== 'reply check') return 'NO'; if (down) throw new Error('model unavailable (test)'); recs.push(user); return JSON.stringify(verdicts.shift() || { verdict: 'OK' }); });
const turn = async (q, script, v = []) => { S.script = script; S.prompts = []; verdicts = v; recs = []; return rt.runPersonaTurn('haven', q, async () => {}); };
(async () => {
  let r = await turn('did you save my meal plan?', ['Yes, it is saved and waiting for you.', 'No, it was not saved. Want it saved now?'], [{ verdict: 'UNTRUE', quote: 'it is saved', why: 'no save ran this turn' }]);
  ok(S.prompts.some((p) => /isn't true/.test(p) && /no save ran/.test(p)) && /not saved/.test(r.text) && !/Not true yet/.test(r.footer), 'a false "it\'s saved" is put right before he sees it');
  ok(/Lookups it ran: none/.test(recs[0]) && /did you save my meal plan/.test(recs[0]), 'it is judged against the record and his own words');
  const U = { verdict: 'UNTRUE', quote: 'It is saved', why: 'No save ran.', truth: 'The meal plan has not been saved.' };
  r = await turn('did you save my meal plan?', ['It is saved. Anything else?', 'It is saved, really.', 'It is saved, I promise.', 'No. It never got saved, and I am trying again in a couple of minutes.'], [U, U, U]);
  ok(/never got saved/.test(r.text) && !/It is saved/.test(r.text + r.spoken + (r.footer || '')) && !/⚠️/.test(r.footer || ''), 'told twice to fix it and still false: it is rewritten, and no false line or warning reaches him: ' + r.text);
  r = await turn('did you save my meal plan?', ['It is saved. Anything else?', ...Array(6).fill('It is saved. Anything else?')], Array(5).fill(U));
  ok(/has not been saved/.test(r.text) && !/It is saved/.test(r.text + r.spoken + (r.footer || '')) && !/⚠️/.test(r.footer || ''), 'it never stops claiming it: the code takes the line out and puts the truth in: ' + r.text);
  r = await turn('save my meal plan', ['I will get to that later.', 'I will do it tonight.', 'Saved now. [SAVE_NOTE: Meals | eggs]'], [{ verdict: 'UNDONE', quote: 'later', why: 'nothing was tried' }, { verdict: 'UNDONE', quote: 'tonight', why: 'nothing was tried' }]);
  ok(S.prompts.filter((x) => /left it undone/.test(x)).length === 2, 'an order left undone is sent back to do it, twice');
  r = await turn('how was she set up?', ["That's on how she was set up, not on her."]);
  ok(S.prompts.length === 1 && !/NOT happen|Not true/.test(r.footer || ''), 'explaining how something was set up raises no alarm');
  r = await turn('what did I say about the board', ['You told me to stop everything on the progress board, and I saved that note for you yesterday.']);
  ok(S.prompts.length === 1 && !/⚠️/.test(r.footer || ''), 'a true sentence gets no false warning from the old word lists: ' + (r.footer || 'none'));
  r = await turn('whats in my login note', ['There are two notes that might hold it. I have not opened them.', 'It is under Empire Logins.'], [{ verdict: 'UNLOOKED', quote: 'might hold it', why: 'two notes were found and neither was opened' }]);
  ok(S.prompts.some((p) => /a maybe about something you can open yourself/.test(p)) && /Empire Logins/.test(r.text), 'a "might be in there" sends them to open it');
  r = await turn('what time is it in Tokyo and is it cold there', ['It is late there.', 'It is 1 AM and 38 degrees.'], [{ verdict: 'MISSED', quote: '', why: 'he also asked if it is cold' }]);
  ok(/38 degrees/.test(r.text), 'half an answer gets finished');
  down = true; r = await turn('run it', ['Running the create now.', 'Running the create now.', 'Running the create now.', 'Running the create now.']); ok(!/Running the create/.test(r.text + r.spoken + (r.footer || '')) && /not been done/.test(r.text), 'the check is down: a plain false claim still never reaches him: ' + r.text); down = false;
  // a write that fails after the reply was written
  const rec = RC.record({ tags: [{ name: 'SAVE_NOTE', arg: 'Plan | x' }], warnings: ['Drive refused the save'], after: true }); ok(/ACTIONS IT TRIED/.test(rec) && /✗ Drive refused/.test(rec), 'a failed write is in the record as failed');
  ok(/QUEUED WRITES[^:]*: \[SAVE_NOTE/.test(RC.record({ tags: [{ name: 'SAVE_NOTE', arg: 'Plan' }] })), 'a write about to run is not called a lie');
  r = await turn('save the plan to a note', ['Saved it for you. [EDIT_NOTE: Plan | the whole plan]', 'NOTHING', 'The save did not go through, Mr. Burrus. I will try it another way.'], [{ verdict: 'OK' }, { verdict: 'UNTRUE', quote: 'Saved it', why: 'the save failed' }]);
  ok(/did not go through/.test(r.text) && !/Saved it/.test(r.spoken), 'a save that fails is never spoken as saved: ' + r.text);
  // what he has no use for comes out (his A.R.A. chat, 2026-12-22)
  const long = "Understood, Mr. Burrus. You tell me when the hold lifts. ❤️\n\nYour Empire Score is 0% and the morning routine is at 0 of 15. Did you train? A job started at 9:33 and is still running.";
  r = await turn('No, I will let you know when to lift the hold. Thank you', [long], [{ verdict: 'OK', extra: ['Your Empire Score is 0% and the morning routine is at 0 of 15.', 'Did you train?'] }]);
  ok(/when the hold lifts/.test(r.text) && /still running/.test(r.text) && !/Score|train/.test(r.text + r.spoken) && S.prompts.length === 1, 'extras come out of text and voice, with no extra model round: ' + r.text);
  ok(RC.trimExtra('Yes, it is on.', ['Yes, it is on.']) === 'Yes, it is on.', 'never an empty reply');
  ok(RC.trimExtra('- One\n- Two is $1,200.50 a month.\n- Three', ['a line that is not in it']) === '- One\n- Two is $1,200.50 a month.\n- Three', 'nothing else is touched');
  ok(RC.trimExtra('[laughs] He is out. Correction: I told you June. That was wrong. It was December 10.', ['Correction: I told you June.', 'That was wrong.']) === '[laughs] He is out. It was December 10.', 'the right fact stays, the story about it goes');
  ok(RC.parse('```json\n{"verdict":"ok"}\n```').verdict === 'OK' && RC.parse('hm') === null && RC.parse('{"verdict":"BAD"}') === null, 'unreadable answers count as no answer');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
