// node server/scripts/test-reply-first.js — his own message goes ahead of background work (claudeSub.cliSlot), and "every hour" is an hour after the last set.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x'; process.env.CLAUDE_CLI_MIN_FREE_MB = '1'; delete process.env.CLAUDE_CLI_MAX;
const assert = require('assert'), ss = require('../syncStore'), store = {}; ss.getSetting = async (k, d) => (k in store ? store[k] : d); ss.setSetting = async (k, v) => { store[k] = v; };
const S = require('../claudeSource'), C = require('../claudeSub');
(async () => {
  const bg = [await C.cliSlot(), await C.cliSlot(), await C.cliSlot()], order = [];
  const b4 = C.cliSlot({ waitMs: 5000 }).then((r) => { order.push('background'); return r; });
  const mine = await S.withLive(true, () => C.cliSlot({ waitMs: 500 })); order.push('his'); // the kept one, though background asked first
  const mine2 = S.withLive(true, () => C.cliSlot({ waitMs: 5000 })).then((r) => { order.push('his 2'); return r; });
  bg[0](); const r2 = await mine2; assert.deepStrictEqual(order, ['his', 'his 2']);
  bg[1](); bg[2](); (await b4)(); mine(); r2(); assert.strictEqual(C.cliLoad().cli.running, 0);
  assert.strictEqual(S.withLive(true, () => S.withLive(false, () => S.isLive())), false);
  // A.R.A. talks while her work runs (2026-12-30): every place taken by her own background work, a new message still starts at once.
  const work = []; for (let i = 0; i < 5; i++) work.push(S.withLive(true, async () => { S.background(); assert(!S.isLive() && !S.isTalk()); return C.cliSlot({ waitMs: 3000 }).catch(() => () => {}); }, { talk: true }));
  await new Promise((q) => setTimeout(q, 50)); assert.strictEqual(C.cliLoad().cli.running, 3, 'work never takes the last place');
  const t0 = Date.now(), t1 = await S.withLive(true, () => C.cliSlot({ waitMs: 500 }), { talk: true }), t2 = await S.withLive(true, () => C.cliSlot({ waitMs: 500 }), { talk: true }); // two messages in a row
  assert(Date.now() - t0 < 200, 'she answers without waiting'); assert.strictEqual(C.cliLoad().talk.running, 1); t1(); t2(); for (const w of work) w.then((r) => r());
  { const D = require('../araDesk'); let live = null, end; const p = D.converse({ text: 'go look', late: async () => {}, turn: ({ onDoing }) => S.withLive(true, async () => { onDoing(); live = S.isLive(); await new Promise((q) => { end = q; }); return { text: 'x' }; }, { talk: true }) }); assert((await p).passed); assert.strictEqual(live, false, 'her turn gives his place up the moment it is work'); end(); }
  console.log('ok: his message goes first and always has a place');
  const Q = require('../stephanieQuiz'), K = require('../knobs'); await K.tag('SETTING', 'minutes between multiplication sets | 60', { asked: 'every hour', persona: 'stephanie' });
  const at = (h) => Date.parse(`2026-12-23T${h}:00-05:00`); store.steph_quiz = JSON.stringify({ at: at('11:30'), level: 0, questions: [{ a: 2, b: 13 }], graded: 4, word: 'customer' });
  let r = await Q.tick({ now: new Date(at('12:00')) }); assert(/30 minutes ago/.test(r.skipped), JSON.stringify(r));
  r = await Q.tick({ now: new Date(at('13:00')) }).catch((e) => ({ err: e.message })); assert(!/minutes ago; he wants/.test(r.skipped || ''), JSON.stringify(r));
  console.log('ok: every hour means an hour after the last one');
  // The work starts right away and says so; nobody reads "I'll come back to you" (his words, 2026-12-23).
  const F = require('../followThrough'); let went = ''; const promise = "Let me check it properly and I'll come back to you in a couple minutes.";
  const out = F.onItNow(`The last set went out at 11:30 AM. ${promise}`, promise); assert(/^The last set went out at 11:30 AM\.\n\n(?:I'm on it|On it|Working on it|Doing it now)/.test(out) && !/come back|coming back/.test(out), out);
  assert(/^(?:I'm on it|On it|Working on it|Doing it now)/.test(F.onItNow(promise, promise)));
  F.scheduleFollowUp('stephanie', 'Let me check it properly', '[HE IS REPLYING TO YOUR MESSAGE from Wed: "x". What he says next is about THAT message, not whatever came in after it.]\nStephanie, why did you just send me this?', { delayMs: 1, wait: { maxMs: 0 }, run: async (p, m) => { went = m; } });
  await new Promise((q) => setTimeout(q, 60)); assert.strictEqual(F.askedIn(went), 'Stephanie, why did you just send me this?');
  // Every persona: "I'm on it" once, the moment it's work, then the answer.
  const A = require('../araDesk'), said = []; const r2_ = await A.held({ say: (t) => said.push(t), turn: async ({ onDoing }) => { const a = onDoing(), b = onDoing(); assert(a.said && b === null); return { text: 'answer' }; } });
  await new Promise((q) => setTimeout(q, 5)); assert.strictEqual(said.length, 1); assert.strictEqual(r2_.text, 'answer');
  assert(!A.needsDoing(['QUIZ_SCORE', 'LESSON_POS', 'LESSON_DONE', 'COURSE_STATUS'], 1), 'grading a drill is talking'); assert(A.needsDoing(['RELAY_TO'], 1));
  // Through Telegram's own path, for a persona that isn't her.
  const TG = require('../routes/telegram'); let opts = null; const says = [];
  TG._setTurnFn(async (p, t, d, o) => { opts = o; o.onDoing && o.onDoing(); return { text: 'done' }; });
  await TG._araAwareTurn('stephanie', 'find me a book', () => {}, { say: (t) => says.push(t) }); await new Promise((q) => setTimeout(q, 5)); assert.strictEqual(says.length, 1);
  await TG._araAwareTurn('stephanie', 'find me a book', () => {}, { inGroupChat: true, say: (t) => says.push(t) }); assert(!opts.onDoing); TG._setTurnFn(null);
  console.log('ok: "I\'m on it" and the bar for every persona, no "coming back"'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
