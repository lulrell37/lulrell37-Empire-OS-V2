// node server/scripts/test-worker-go-memory.js — no second Start card once he has said go on a plan (owner,
// 2026-12-11, build list item 17): a tapped Start card, a start on his go, or his "go" in the chat answering
// J.A.R.V.I.S.'s plan is remembered, and a later [WORKER_START] for the same plan just runs. A different plan, a
// relay, and a bare "yes" to a question that asked him for something still start nothing.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdefabcdefabcdef' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');

(async () => {
  let chat = [];
  const cards = [];
  const query = async (sql, args) => {
    if (/INSERT INTO tg_pending/.test(sql)) { cards.push(args); return { rows: [] }; }
    if (/FROM tg_messages/.test(sql)) {
      if (/ts > \$2/.test(sql)) return { rows: chat.filter((r) => r.ts > args[1]).slice().reverse() }; // newest first, like the real query
      return { rows: chat.filter((r) => r.role === 'assistant').slice(-4).reverse() };
    }
    return { rows: [] };
  };
  // Since the merge with the by-meaning go gate (Build Scope item 7) the model judges his words; faked here per message.
  const VERDICT = { 'go ahead': 'YES', 'yes do it': 'YES', yes: 'ANSWERED' };
  const judge = async (sys, user) => VERDICT[((String(user).match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || [])[1] || '').trim()] || 'NO';
  const deps = (extra = {}) => ({ query, judge, getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, ...extra });
  const log = console.log; console.log = () => {};
  W._setDeps(deps());
  const PLAN = 'code | Fix the group chat double posts | In server/groupChat.js every hand-off is posted twice: remove the second post() call in remember and add a test that one relay posts once.';

  // 1) Not a go: a Start card, as before.
  let g = await W.startGate(PLAN, { asked: 'the group chat keeps posting everything twice', depth: 0 });
  assert.strictEqual(g.run, false); assert.strictEqual(cards.length, 1);
  // He taps Start (runPending worker_start remembers it) …
  await W.rememberGo(PLAN.split('|').slice(0, 2).join('|') + '| ' + PLAN.split('|').slice(2).join('|'), 'card');
  // … and later J.A.R.V.I.S. emits the same plan again on a non-go message: it just runs, no second card.
  g = await W.startGate('code | Fix group chat double posts | remove the extra post() so each relay posts once', { asked: 'did that start? the group chat is still doubling', depth: 0 });
  assert.strictEqual(g.run, true, 'same plan after his tap: runs'); assert.strictEqual(cards.length, 1, 'no second card');
  assert.strictEqual(g.earlier.via, 'card');
  // A different plan still needs his go.
  g = await W.startGate('code | Rebuild the Etsy listing editor | new screens for listings', { asked: 'the etsy thing is weird', depth: 0 });
  assert.strictEqual(g.run, false); assert.strictEqual(cards.length, 2, 'a different plan gets its own card');
  // A relay is never his go, even for an approved plan.
  g = await W.startGate(PLAN, { asked: 'x', depth: 1 });
  assert.strictEqual(g.run, false);

  // 2) A start on his own "go" is remembered too.
  for (const k of Object.keys(settings)) delete settings[k];
  W._setDeps(deps());
  const P2 = 'code | Add stop buttons to the progress board | one inline button per running job on the Telegram board, confirm once, cancel exactly that one';
  assert.strictEqual((await W.startGate(P2, { asked: 'go ahead', depth: 0 })).run, true);
  assert.strictEqual((await W.startGate(P2, { asked: 'how long will the progress board take?', depth: 0 })).run, true, 'remembered from his go');

  // 3) His go said in the chat, answering J.A.R.V.I.S.'s plan, with no start tag that turn.
  for (const k of Object.keys(settings)) delete settings[k];
  W._setDeps(deps());
  const t0 = Date.now() - 20 * 60e3;
  chat = [
    { role: 'user', content: 'the nightly report never says what is waiting to ship', ts: t0 },
    { role: 'assistant', content: "Sir, the 9 PM status report reads only the running jobs. I'd fix the nightly status report so it lists finished jobs, branches waiting to ship and open pull requests. Want me to?", ts: t0 + 1000 },
    { role: 'user', content: 'yes do it', ts: t0 + 2000 },
    { role: 'assistant', content: 'One question first: should it include A.R.A.\'s jobs too?', ts: t0 + 3000 },
  ];
  const P3 = 'code | Fix the nightly status report | list finished jobs, branches waiting to ship and open pull requests in the 9 PM report';
  g = await W.startGate(P3, { asked: 'it should use eastern times', depth: 0 });
  assert.strictEqual(g.run, true, 'his earlier "yes do it" on this plan'); assert.strictEqual(g.earlier.via, 'chat');
  // … but not for a plan that go wasn't about.
  const before = cards.length;
  g = await W.startGate('code | Rewrite the Shopify sync | move the product sync to webhooks', { asked: 'and the shopify thing?', depth: 0 });
  assert.strictEqual(g.run, false); assert.strictEqual(cards.length, before + 1);

  // 4) A bare "yes" that answered a question asking HIM for something is not a go on the older plan.
  for (const k of Object.keys(settings)) delete settings[k];
  W._setDeps(deps());
  chat = [
    { role: 'assistant', content: "I'd fix the nightly status report so it lists finished jobs, branches waiting to ship and open pull requests. Want me to? Also, can you resend the link to the Drive note?", ts: t0 + 1000 },
    { role: 'user', content: 'yes', ts: t0 + 2000 },
  ];
  g = await W.startGate(P3, { asked: 'hmm', depth: 0 });
  assert.strictEqual(g.run, false, 'that yes answered his own question, not the plan');
  // and a bare yes to such a question, right now, still starts nothing even for a remembered plan
  await W.rememberGo(P3, 'card');
  g = await W.startGate(P3, { asked: 'yes', depth: 0 });
  assert.strictEqual(g.run, false); assert.match(g.text, /answered your LAST question/);

  // 5) Already running: no second copy, it says so.
  await W.list();
  W._list()['900'] = { id: '900', kind: 'code', title: 'Fix the nightly status report', task: 'x', status: 'running', slot: 3, createdAt: Date.now() };
  g = await W.startGate(P3, { asked: 'the report is late again', depth: 0 });
  assert.strictEqual(g.run, false); assert.match(g.text, /already running in slot 3/);
  // 6) It runs out after the window.
  delete W._list()['900'];
  settings.worker_approved_plans = JSON.stringify([{ at: Date.now() - 13 * 3600e3, via: 'card', owner: 'jarvis', title: 'Fix the nightly status report', task: '' }]);
  chat = [];
  g = await W.startGate(P3, { asked: 'the report is late again', depth: 0 });
  assert.strictEqual(g.run, false, 'a go from 13 h ago has expired');

  // samePlan / planIn
  assert.ok(W.samePlan({ title: 'Fix the group chat double posts' }, { title: 'Fix group chat double posting' }) || W.samePlan({ title: 'Fix the group chat double posts' }, { title: 'group chat double posts fix' }));
  assert.ok(!W.samePlan({ title: 'Fix the group chat' }, { title: 'Fix the Etsy sync' }));
  // the Start-card tap records his go
  assert.ok(/rememberGo\(pl\.arg, 'card'\)/.test(require('fs').readFileSync(require.resolve('../personaTools'), 'utf8')));
  console.log = log;
  console.log('test-worker-go-memory: ok');
})().catch((e) => { console.log = console.info; console.error(e); process.exit(1); });
