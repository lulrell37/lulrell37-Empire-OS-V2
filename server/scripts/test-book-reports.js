// node server/scripts/test-book-reports.js — S.T.E.P.H.A.N.I.E.'s daily book report.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const store = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
const away = require('../away');
const sw = require('../switches');
const br = require('../bookReports');

const sent = [], saved = [], told = [], gen = [];
let genImpl, sendFails = false, awayNow = false, saveFails = false;
const body = (t) => `BOOK: ${t}\nTHE CORE THESIS: ${'a big idea. '.repeat(20)}\nTHE WHOLE BOOK, PART BY PART: ${'part says this. Apply it: do that. '.repeat(60)}\nHOW IT APPLIES TO YOU, MR. BURRUS: ${'use it. '.repeat(20)}`;
genImpl = async (sys, prompt) => body(/"([^"]+)"/.exec(prompt)[1]);
br._setDeps({
  send: async (t) => { if (sendFails) throw new Error('telegram down'); sent.push(t); },
  generate: async (sys, p) => { gen.push(p); return genImpl(sys, p); },
  save: async (title, c) => { if (saveFails) throw new Error('drive down'); saved.push({ title, c }); return { link: 'https://drive/x' }; },
  away: async () => awayNow,
  tell: async (k, t) => { told.push([k, t]); },
  now: () => new Date('2026-12-10T00:30:00Z'),
});
const at = (iso) => new Date(iso);   // Dec = EST (UTC-5): 19:30 ET = 00:30Z next day
const D1 = '2026-12-10T00:30:00Z', D1late = '2026-12-10T02:00:00Z', D1after = '2026-12-10T03:45:00Z', D2 = '2026-12-11T00:30:00Z';
const HIS = 'add the book Antifragile to the list';

(async () => {
  // the list: his three first, no duplicates by key
  assert.deepStrictEqual(br.SEED.slice(0, 3).map((b) => b.title), ['The Art of War', 'Atomic Habits', 'The 48 Laws of Power']);
  const keys = br.SEED.map((b) => br.keyOf(b.title)); assert.strictEqual(new Set(keys).size, keys.length, 'seed has a repeated book');
  assert(br.SEED.length >= 50);
  assert.strictEqual(br.keyOf('The Art of War'), br.keyOf('art of war — Sun Tzu'));
  assert.strictEqual(br.keyOf('Influence: The Psychology of Persuasion'), br.keyOf('Influence'));

  // not due before the time, due in the window, not after it
  assert.strictEqual((await br.tick({ now: at('2026-12-09T23:00:00Z') })).skipped, 'not due');
  assert.strictEqual((await br.tick({ now: at(D1after) })).skipped, 'not due');
  const r1 = await br.tick({ now: at(D1) });
  assert.strictEqual(r1.sent, 'The Art of War');
  assert(sent[0].includes('The Art of War') && sent[0].includes('Sun Tzu') && sent[0].includes('Saved: https://drive/x'));
  assert.strictEqual(saved[0].title, 'Book Report — The Art of War');
  // once a day
  assert.strictEqual((await br.tick({ now: at(D1late) })).skipped, 'already sent today');
  assert.strictEqual(sent.length, 1);
  // next day: the next book, never a repeat
  assert.strictEqual((await br.tick({ now: at(D2) })).sent, 'Atomic Habits');

  // AWAY: nothing sent, and the book isn't consumed
  awayNow = true;
  const d3 = '2026-12-12T00:30:00Z';
  assert.strictEqual((await br.tick({ now: at(d3) })).skipped, 'away');
  assert.strictEqual(sent.length, 2);
  awayNow = false;
  assert.strictEqual((await br.tick({ now: at('2026-12-12T01:00:00Z') })).sent, 'The 48 Laws of Power', 'back inside the window: the book was kept');
  // the cron wrapper's away key
  assert.strictEqual(away.KEY_PERSONA.book_reports, 'stephanie');
  // spoken switch
  assert.deepStrictEqual(sw.match('the daily book report'), ['book_reports']);

  // tags: reads work for anyone; writes only on his own words
  assert(/DONE \(3\)/.test(await br.tag('BOOKS', '', {})));
  assert(/only on his own message/.test(await br.tag('BOOK_ADD', 'Antifragile', { asked: '' })));
  assert(/only on his own message/.test(await br.tag('BOOK_ADD', 'Foo | Bar', { asked: '[SENT ON YOUR OWN, 7 PM ET — not a reply to him]' })));
  assert(/already got its report/.test(await br.tag('BOOK_ADD', 'Atomic Habits | James Clear', { asked: HIS })), 'a done book is never re-added');
  assert(/already got its report/.test(await br.tag('BOOK_ADD', 'the art of war', { asked: HIS })));
  assert(/already on the list/.test(await br.tag('BOOK_ADD', 'Zero to One', { asked: HIS })));
  assert(/added "The Wealth of Nations"/.test(await br.tag('BOOK_ADD', 'The Wealth of Nations | Adam Smith | next', { asked: HIS })));
  assert(/added/.test(await br.tag('BOOK_ADD', 'Fooled by Randomness | Nassim Taleb', { asked: `[HE IS REPLYING TO your message from Tue: "x"]\n${HIS}` })), 'reply prefix is still his');
  const up = br.upcoming(JSON.parse(store.book_reports));
  assert.strictEqual(up[0].title, 'The Wealth of Nations');
  // skip: unique match only
  assert(/which one/.test(await br.tag('BOOK_SKIP', 'nassim', { asked: HIS })), 'ambiguous words skip nothing');
  assert(/no book on the up-next list/.test(await br.tag('BOOK_SKIP', 'zzzz', { asked: HIS })));
  assert(/no book on the up-next list/.test(await br.tag('BOOK_SKIP', 'Atomic Habits', { asked: HIS })), 'a done book is not skippable');
  assert(/skipped "Meditations"/.test(await br.tag('BOOK_SKIP', 'meditations', { asked: HIS })));
  assert(/only on his own message/.test(await br.tag('BOOK_SKIP', 'Mastery', { asked: '' })));
  assert(!br.upcoming(JSON.parse(store.book_reports)).some((b) => b.title === 'Meditations'));
  // a skipped book can be added back deliberately
  assert(/added/.test(await br.tag('BOOK_ADD', 'Meditations | Marcus Aurelius', { asked: HIS })));
  // time
  assert(/7:30 PM/.test(await br.tag('BOOKS', '', {})));
  assert(/couldn't read/.test(await br.tag('BOOK_REPORT_TIME', 'banana', { asked: HIS })));
  assert(/only on his own/.test(await br.tag('BOOK_REPORT_TIME', '8pm', { asked: '' })));
  assert(/8:00 PM/.test(await br.tag('BOOK_REPORT_TIME', '8pm', { asked: 'move the book report to 8pm' })));
  assert.strictEqual((await br.tick({ now: at('2026-12-13T00:30:00Z') })).skipped, 'not due', '7:30 is before the new 8:00');
  assert.strictEqual((await br.tick({ now: at('2026-12-13T01:05:00Z') })).sent, 'The Wealth of Nations');

  // report now: today's already out -> says so; next -> one more
  assert(/already went out/.test(await br.tag('BOOK_REPORT', '', { asked: 'send the report now', now: at('2026-12-13T01:10:00Z') })));
  assert(/sent to him/.test(await br.tag('BOOK_REPORT', 'next', { asked: 'one more book now', now: at('2026-12-13T01:10:00Z') })));
  assert(!/sent to him/.test(await br.tag('BOOK_REPORT', 'next', { asked: '', now: at('2026-12-13T01:10:00Z') })));

  // quotes: unsourced quotes are rewritten, then stripped; sourced ones stay
  assert.deepStrictEqual(br.unsourcedQuotes('He says "the supreme art of war is to subdue the enemy" and "short one" ok'), ['the supreme art of war is to subdue the enemy']);
  assert.deepStrictEqual(br.unsourcedQuotes('"the supreme art of war is to subdue the enemy" (source: Sun Tzu, ch. 3)'), []);
  assert(!br.stripUnsourcedQuotes('He says "the supreme art of war is to subdue the enemy" fine').includes('"'));
  assert(br.stripUnsourcedQuotes('the word "habit" and "short one"').includes('"habit"'), 'short quoted terms stay');
  assert(br.stripUnsourcedQuotes('"the supreme art of war is to subdue the enemy" (source: x)').includes('"'));

  // a report with an invented quote never goes out with quote marks
  const before = sent.length;
  genImpl = async (sys, p) => body('Mastery') + ' He wrote "this line was never in any book at all" here.';
  const rq = await br.runReport({ now: at('2026-12-14T00:30:00Z') });
  assert(rq.sent && !sent[before].includes('"this line was never'), 'unsourced quote reached him');
  assert(sent[before].includes('this line was never in any book at all'), 'the content is kept as a paraphrase');

  // too-short / tagged output: one retry, then a failure that is logged and retried next tick, never marked done
  genImpl = async () => 'Sorry, I could not find it.';
  const errs = []; const oe = console.error; console.error = (m) => errs.push(m);
  const fresh = '2026-12-15T00:30:00Z', nowDone = JSON.parse(store.book_reports).done.length;
  const rf = await br.runReport({ now: at(fresh) });
  console.error = oe;
  assert(rf.failed && /too short/.test(rf.failed), JSON.stringify(rf));
  assert(errs.some((e) => /^book reports failed: /.test(e)), 'sentinel line');
  assert.strictEqual(JSON.parse(store.book_reports).done.length, nowDone, 'a failed report does not use up the book');
  genImpl = async (s, p) => body(/"([^"]+)"/.exec(p)[1]) + ' [SEND_EMAIL: x | y | z] **bold**';
  const rt = await br.runReport({ now: at('2026-12-15T00:50:00Z') });
  assert(rt.sent && !/\[SEND_EMAIL/.test(sent[sent.length - 1]) && !sent[sent.length - 1].includes('**'), 'no command tags or markdown ride out');

  // three failures in a day = stop and tell A.R.A., no endless spend
  genImpl = async () => 'no';
  console.error = () => {};
  const d17 = '2026-12-17T00:30:00Z';
  for (let i = 0; i < 4; i++) await br.runReport({ now: at(`2026-12-17T00:${30 + i * 5}:00Z`) });
  console.error = oe;
  assert(told.some(([k]) => k === 'book-reports-failed'));
  assert.strictEqual((await br.runReport({ now: at('2026-12-17T01:30:00Z') })).skipped, 'gave up for today after 3 tries');
  genImpl = async (s, p) => body(/"([^"]+)"/.exec(p)[1]);

  // Telegram down: the finished text is kept and sent next time, never rewritten, book not counted
  sendFails = true; console.error = () => {};
  const d18 = '2026-12-18T00:30:00Z', g0 = gen.length;
  const rs = await br.runReport({ now: at(d18) });
  assert(/send/.test(rs.failed)); const g1 = gen.length;
  sendFails = false; console.error = oe;
  const rs2 = await br.runReport({ now: at('2026-12-18T00:40:00Z') });
  assert(rs2.sent); assert.strictEqual(gen.length, g1, 'rewritten instead of re-sent');
  assert.strictEqual(new Set(JSON.parse(store.book_reports).done.map((b) => br.keyOf(b.title))).size, JSON.parse(store.book_reports).done.length, 'a book was counted twice');

  // Drive down: the report still goes, with a plain note
  saveFails = true; console.error = () => {};
  const rd = await br.runReport({ now: at('2026-12-19T00:30:00Z') });
  saveFails = false; console.error = oe;
  assert(rd.sent && /could not save this to Drive/.test(sent[sent.length - 1]));

  // concurrency: two ticks at once send one book
  let release; genImpl = (s, p) => new Promise((res) => { release = () => res(body(/"([^"]+)"/.exec(p)[1])); });
  const n = sent.length;
  const a = br.runReport({ now: at('2026-12-20T00:30:00Z') }); await new Promise((r) => setTimeout(r, 20));
  const b = await br.runReport({ now: at('2026-12-20T00:30:30Z') });
  assert(/already being written/.test(b.skipped)); release(); await a;
  assert.strictEqual(sent.length, n + 1);
  genImpl = async (s, p) => body(/"([^"]+)"/.exec(p)[1]);

  // BOOK_REPORTS=off, and an unreadable state never wipes the list
  process.env.BOOK_REPORTS = 'off'; assert.strictEqual((await br.tick({ now: at('2026-12-21T00:30:00Z') })).skipped, 'off'); delete process.env.BOOK_REPORTS;
  store.book_reports = '{broken';
  await assert.rejects(() => br.runReport({ now: at('2026-12-21T00:30:00Z'), force: true }).then((r) => { if (r.failed) throw new Error(r.failed); }), /unreadable/);
  assert.strictEqual(store.book_reports, '{broken', 'state overwritten after a read failure');

  // wiring: only S.T.E.P.H.A.N.I.E. gets the write tags; A.R.A. reads and sets the time
  assert(br.BOOK_TAGS.has('BOOK_ADD') && !br.ARA_CAN.has('BOOK_ADD') && !br.ARA_CAN.has('BOOK_SKIP') && !br.ARA_CAN.has('BOOK_REPORT') && br.ARA_CAN.has('BOOKS'));
  const fs = require('fs'), src = (f) => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  assert(/schedule\('book_reports'/.test(src('index.js')) && /startBookReportsCron\(\);/.test(src('index.js')));
  assert(/BOOK_TAGS\.has\(name\)/.test(src('personaRuntime.js')) && /require\('\.\/bookReports'\)\.BOOK_TOOLS/.test(src('personaRuntime.js')));
  assert(/'book reports'/.test(src('sentinel.js')));
  assert(/book reports failed/.test(src('bookReports.js')));
  console.log('book reports: ok');
})().catch((e) => { console.error(e); process.exit(1); });
