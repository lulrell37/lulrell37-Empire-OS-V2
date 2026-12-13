// "Empire Fixes for Next Engine Reset" (worker #343, 2026-12-10): no "not in memory" until memory, Drive and the web were all
// tried; a reply that is only a receipt carries the conversation on. Run: node server/scripts/test-empire-fixes-engine-reset.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const fs = require('fs');
const ft = require('../followThrough');
(async () => {
  // coverage by the tags that really ran
  assert.deepStrictEqual(ft.untriedSources([]).length, 3);
  assert.strictEqual(ft.untriedSources(['MEMORY_QUERY']).length, 2); // the Big Papa case: memory only
  assert(!ft.untriedSources(['MEMORY_QUERY']).join(' ').includes('MEMORY_QUERY'));
  assert.strictEqual(ft.untriedSources(['MEMORY_QUERY', 'SEARCH_DRIVE', 'SEARCH_WEB']).length, 0);
  assert.strictEqual(ft.untriedSources(['memory_query', 'read_note', 'relay_to']).length, 0); // a teammate who owns it counts as the third
  assert.strictEqual(ft.untriedSources(['READ_CALENDAR']).length, 3); // a calendar read is not an information search
  const R = ft.REMAINING_ROUND('No record of "Big Papa"', ft.untriedSources(['MEMORY_QUERY']), 'who is Big Papa');
  assert(/SEARCH_DRIVE/.test(R) && /SEARCH_WEB/.test(R) && /Big Papa/.test(R) && !/\[MEMORY_QUERY/.test(R) && /Never mention this note/.test(R));
  // the exact reply from Dec 8, 3:40 PM, is caught by the existing regex
  assert(ft.deadEnd('No record of "Big Papa" anywhere in our conversations, notes, or memory.'));
  // the model check is by meaning: any wording, and a real answer / a code request are NO
  const yes = async () => 'YES', nope = async () => 'NO';
  assert(await ft.classifyNoInfo('Nothing on that name, sir.', 'who is big papa', yes));
  assert(!(await ft.classifyNoInfo('Big Papa is your nickname for Marcus.', 'who is big papa', nope)));
  // an empty memory result sends the persona on to Drive and the web
  assert(ft.memoryEmpty('NOT_FOUND: nothing about that.') && ft.memoryEmpty('No stored memories yet.'));
  assert(!ft.memoryEmpty('On Nov 3 you said Marcus is Big Papa.') && !ft.memoryEmpty(''));
  assert(/SEARCH_DRIVE/.test(ft.MEMORY_EMPTY_NOTE) && /SEARCH_WEB/.test(ft.MEMORY_EMPTY_NOTE));
  // receipt-only replies
  const notes = ['Drive note created: Script — I DIDN\'T FOLD'];
  assert(ft.receiptOnly('', notes, 'why is it not saved?'));
  assert(ft.receiptOnly('Done.', notes, 'save it'));
  assert(!ft.receiptOnly('Saved it, and here is why it was missed: the first tag never ran.', notes, 'why'), 'a real sentence is her own answer');
  assert(ft.receiptOnly('', [], 'hi'), 'no words and nothing ran: the "On it." fallback claimed work');
  assert(!ft.receiptOnly('', [], 'send the chart', true), 'media went out: "Here you go." stays');
  assert(!ft.receiptOnly('Gold is up 2%.', [], 'gold?'), 'a real answer with no writes is left alone');
  assert(/Nothing ran/.test(ft.CONTINUE_ROUND([], 'hi')));
  assert(!ft.receiptOnly('', notes, '[SENT ON YOUR OWN — a follow-up you promised him]'), 'bot-sent turns never get a round');
  const C = ft.CONTINUE_ROUND(notes, 'why is it not saved?');
  assert(/No tags, no new actions/.test(C) && /why is it not saved/.test(C) && /Never mention this note/.test(C));
  // the app path: /shared/follow
  const sh = require('../routes/shared');
  const g = sh.follow('ara', 'No record of "Big Papa" anywhere in our conversations, notes, or memory.', 'who is big papa', false, ['MEMORY_QUERY']);
  assert(/SEARCH_DRIVE/.test(g.search) && g.check === g.search);
  assert(!sh.follow('ara', 'No record of "Big Papa" anywhere.', 'who', false, ['MEMORY_QUERY', 'SEARCH_DRIVE', 'SEARCH_WEB']).search, 'all three tried: no round');
  assert(sh.follow('ara', 'I don\'t have the financing details.', 'x').search, 'old app, no tags: full search round');
  assert.deepStrictEqual(sh.follow('ara', 'The party is at 7 PM.', 'when'), { check: '', ask: '', scheduled: false });
  assert(!sh.follow('ara', 'Mr. Burrus said "I don\'t have the details" earlier.', 'x', false, []).search, 'quoted text never fires');
  assert(!sh.follow('stephanie', 'Let me check you on that: what is 7 x 8?', 'next', false, []).search, 'teaching line never fires');
  assert.strictEqual(sh.follow('ara', 'No record of it in memory.', 'x', true).search, undefined, 'the final pass never starts a search round');
  // wiring in the runtime
  const rt = fs.readFileSync(require.resolve('../personaRuntime'), 'utf8');
  assert(/ft\.untriedSources/.test(rt) && /ft\.REMAINING_ROUND/.test(rt) && /ft\.receiptOnly/.test(rt) && /MEMORY_EMPTY_NOTE/.test(rt) && /begin your answer with the exact word NOT_FOUND/.test(rt));
  console.log('empire fixes (engine reset) ok');
})().catch((e) => { console.error(e); process.exit(1); });
