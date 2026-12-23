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
  console.log('ok: his message goes first and always has a place');
  const Q = require('../stephanieQuiz'), K = require('../knobs'); await K.tag('SETTING', 'minutes between multiplication sets | 60', { asked: 'every hour', persona: 'stephanie' });
  const at = (h) => Date.parse(`2026-12-23T${h}:00-05:00`); store.steph_quiz = JSON.stringify({ at: at('11:30'), level: 0, questions: [{ a: 2, b: 13 }], graded: 4, word: 'customer' });
  let r = await Q.tick({ now: new Date(at('12:00')) }); assert(/30 minutes ago/.test(r.skipped), JSON.stringify(r));
  r = await Q.tick({ now: new Date(at('13:00')) }).catch((e) => ({ err: e.message })); assert(!/minutes ago; he wants/.test(r.skipped || ''), JSON.stringify(r));
  console.log('ok: every hour means an hour after the last one');
  const F = require('../followThrough'); assert(/coming back to you by about 12:07 PM/.test(F.backLine(at('12:02')))); let went = '';
  F.scheduleFollowUp('stephanie', 'Let me check it properly', '[HE IS REPLYING TO YOUR MESSAGE from Wed: "x". What he says next is about THAT message, not whatever came in after it.]\nStephanie, why did you just send me this?', { delayMs: 1, wait: { maxMs: 0 }, run: async (p, m) => { went = m; } });
  await new Promise((q) => setTimeout(q, 60)); assert(/^↩️ \*\*Back on:\*\* ".*why did you just send me this\?"$/.test(F.backOn(went)), F.backOn(went));
  console.log('ok: he is told she is coming back, and the answer says what it is about'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
