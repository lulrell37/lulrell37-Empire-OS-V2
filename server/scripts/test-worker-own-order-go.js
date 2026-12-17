// node server/scripts/test-worker-own-order-go.js — his own direct order is remembered as his go (worker #477).
// He gave J.A.R.V.I.S. a detailed order himself (no offer from J.A.R.V.I.S. described the plan first) and the
// [WORKER_START] never ran that turn. A later retry of the same plan, on a different message with no go in it, must
// run off that earlier order (goInChat's own-order path) — unless he took it back, it was a question, it was about
// another plan, it came from a bot-sent turn or a relay, or the words only appear inside a message he quoted.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdefabcdefabcdef' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');

const ORDER = 'Fix the nightly status report so it lists finished jobs, branches waiting to ship and open pull requests, in eastern time, and add a test for it.';
const QUESTION_ORDERISH = 'Could we fix the nightly status report so it lists finished jobs, branches waiting to ship and open pull requests? Just asking if that is possible.';
(async () => {
  let chat = [];
  const cards = [];
  const calls = [];
  const query = async (sql, args) => {
    if (/INSERT INTO tg_pending/.test(sql)) { cards.push(args); return { rows: [] }; }
    if (/FROM tg_messages/.test(sql)) {
      if (/ts > \$2/.test(sql)) return { rows: chat.filter((r) => r.ts > args[1]).slice().reverse() };
      return { rows: chat.filter((r) => r.role === 'assistant').slice(-4).reverse() };
    }
    return { rows: [] };
  };
  let takeBack = 'KEPT';
  const judge = async (sys, user) => {
    calls.push({ sys, user });
    if (/KEPT or TAKEN_BACK/.test(sys)) return /hold off|don't do|cancel/i.test(user) ? 'TAKEN_BACK' : takeBack;
    const msg = ((String(user).match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || [])[1] || '').trim();
    if (msg === ORDER) return 'YES';
    if (msg === QUESTION_ORDERISH) return 'POSSIBLE';
    return 'NO';
  };
  const deps = () => ({ query, judge, getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } });
  const fresh = () => { for (const k of Object.keys(settings)) delete settings[k]; W._setDeps(deps()); calls.length = 0; };
  const log = console.log; console.log = () => {};
  const P = 'code | Fix the nightly status report | list finished jobs, branches waiting to ship and open pull requests in the 9 PM report, eastern time, with a test';
  const t0 = Date.now() - 30 * 60e3;

  // 1) His direct order, no J.A.R.V.I.S. offer before it; J.A.R.V.I.S. answered without starting. Later retry on a question: runs.
  fresh();
  chat = [
    { role: 'user', content: ORDER, ts: t0 },
    { role: 'assistant', content: 'On it, sir. The report reads only running jobs today.', ts: t0 + 1000 },
    { role: 'user', content: 'how long will that take?', ts: t0 + 2000 },
    { role: 'assistant', content: 'About twenty minutes.', ts: t0 + 3000 },
  ];
  let g = await W.startGate(P, { asked: 'is it running yet?', depth: 0 });
  assert.strictEqual(g.run, true, 'his own earlier order is his go'); assert.strictEqual(g.earlier.via, 'chat');
  assert.ok(g.earlier.said.startsWith('Fix the nightly status report'));
  assert.strictEqual(cards.length, 0, 'no Start card');
  // the own-order judgment had no offer in front of it
  const ownCall = calls.find((c) => /Fix the nightly status report so it lists/.test(c.user) && /Mr\. Burrus's message/.test(c.user));
  assert.ok(/Recent replies to him[^\n]*\n\(none\)/.test(ownCall.user), 'judged on its own terms');

  // 2) He took it back after: no go, Start card.
  fresh();
  chat = [
    { role: 'user', content: ORDER, ts: t0 },
    { role: 'assistant', content: 'Understood, sir.', ts: t0 + 1000 },
    { role: 'user', content: "actually hold off on that until tomorrow", ts: t0 + 2000 },
  ];
  g = await W.startGate(P, { asked: 'what else is on the list?', depth: 0 });
  assert.strictEqual(g.run, false, 'taken back'); assert.strictEqual(cards.length, 1);
  // take-back check failing = no go
  fresh();
  chat = [{ role: 'user', content: ORDER, ts: t0 }, { role: 'user', content: 'also check the morning brief', ts: t0 + 2000 }];
  W._setDeps({ ...deps(), judge: async (sys, user) => { if (/KEPT or TAKEN_BACK/.test(sys)) throw new Error('down'); return judge(sys, user); } });
  const err = console.error; console.error = () => {};
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  console.error = err;
  assert.strictEqual(g.run, false, 'take-back check down: no go');
  // a later unrelated message doesn't take it back
  fresh();
  chat = [{ role: 'user', content: ORDER, ts: t0 }, { role: 'user', content: 'also check the morning brief', ts: t0 + 2000 }];
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  assert.strictEqual(g.run, true, 'kept');

  // 3) A question about the same plan (not an order) is not a go.
  fresh();
  chat = [{ role: 'user', content: QUESTION_ORDERISH, ts: t0 }, { role: 'assistant', content: 'Yes, it can be done.', ts: t0 + 1000 }];
  const c0 = cards.length;
  g = await W.startGate(P, { asked: 'ok thanks', depth: 0 });
  assert.strictEqual(g.run, false, 'a possibility question'); assert.strictEqual(cards.length, c0 + 1);

  // 4) His order was about a different plan: not a go on this one.
  fresh();
  chat = [{ role: 'user', content: 'Rewrite the Shopify sync to use webhooks for products and orders, with tests.', ts: t0 }];
  g = await W.startGate(P, { asked: 'and that report?', depth: 0 });
  assert.strictEqual(g.run, false, 'other plan');

  // 5) A relay is never his go, even with the order in the chat.
  fresh();
  chat = [{ role: 'user', content: ORDER, ts: t0 }];
  g = await W.startGate(P, { asked: 'x', depth: 1 });
  assert.strictEqual(g.run, false, 'relay');

  // 6) Bot-sent rows and quoted text don't count as his order.
  fresh();
  chat = [{ role: 'user', content: `[SENT ON YOUR OWN, 3:00 PM ET — not a reply to him] ${ORDER}`, ts: t0 }];
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  assert.strictEqual(g.run, false, 'bot-sent');
  fresh();
  chat = [{ role: 'user', content: `[HE IS REPLYING TO HIS OWN message from 2:00 PM ET: "${ORDER}". What he says next is about THAT message.] why did you not do this?`, ts: t0 }];
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  assert.strictEqual(g.run, false, 'his words only inside the quote');

  // 7) The existing offer path is unchanged: his "yes do it" answering J.A.R.V.I.S.'s offer still counts.
  fresh();
  chat = [
    { role: 'assistant', content: "I'd fix the nightly status report so it lists finished jobs, branches waiting to ship and open pull requests. Want me to?", ts: t0 },
    { role: 'user', content: 'yes do it', ts: t0 + 1000 },
  ];
  W._setDeps({ ...deps(), judge: async (sys, user) => (/Mr\. Burrus's message:\nyes do it\n/.test(user) ? 'YES' : judge(sys, user)) });
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  assert.strictEqual(g.run, true, 'offer path unchanged');

  // 8) Old orders past the 6 h chat window don't count.
  fresh();
  chat = [{ role: 'user', content: ORDER, ts: Date.now() - 7 * 3600e3 }];
  g = await W.startGate(P, { asked: 'status?', depth: 0 });
  assert.strictEqual(g.run, false, 'too old');

  console.log = log;
  console.log('test-worker-own-order-go: ok');
})().catch((e) => { console.log = console.info; console.error(e); process.exit(1); });
