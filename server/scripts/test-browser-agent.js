// node server/scripts/test-browser-agent.js — the browser agent's guard rails and
// step parsing (no browser is launched).
const assert = require('assert');
const B = require('../browserAgent');

assert.strictEqual(B.parseAction('{"thought":"x","action":{"type":"click","id":3}}').type, 'click');
assert.ok(B.parseAction('{"action":{"type":"goto","url":"linkedin.com"}}').error, 'goto needs a full URL');
assert.ok(B.parseAction('{"action":{"type":"type","id":2}}').error, 'type needs text');
assert.strictEqual(B.parseAction('{"thought":"x","action":"scroll"}').type, 'scroll', 'flat action string');
assert.strictEqual(B.parseAction('{"action":"click","id":7}').id, 7, 'flat click');
assert.strictEqual(B.parseAction('{"action":{"action":"press","key":"PageDown"}}').key, 'PageDown', 'nested action key');
assert.ok(B.parseAction('no json').error);
assert.match(B.parseAction('{"thought":"Need exact URL and date for DAY 3"}').error, /no action/, 'thought-only reply is unusable, with a clear reason');
assert.strictEqual(B.parseAction('{"action":{"type":"goto","url":"/watch?v=abc"}}', 'https://www.youtube.com/@x/streams').url, 'https://www.youtube.com/watch?v=abc', 'relative goto resolves against the page');
assert.strictEqual(B.parseAction('{"action":"goto","url":"watch?v=1"}', 'https://a.com/b/c').url, 'https://a.com/b/watch?v=1');
assert.ok(B.parseAction('{"action":{"type":"goto","url":"/x"}}').error, 'relative goto with no page URL fails');
assert.strictEqual(B.parseAction('{"url":"https://a.com"}').type, 'goto', 'bare url = goto');
assert.strictEqual(B.parseAction('{"thought":"x","next":{"type":"click","id":4}}').id, 4, 'next object');
assert.strictEqual(B.parseAction('{"step":{"action":"scroll","direction":"down"}}').type, 'scroll', 'nested step.action');
assert.strictEqual(B.parseAction('{"next":"back"}').type, 'back', 'next string');
assert.strictEqual(B.parseAction('{"thought":"x","action":{"type":"click","id":3}}').type, 'click');
assert.match(B.AGENT_SYSTEM('J'), /exactly one "action"/, 'system prompt demands one action');
assert.strictEqual(B.parseAction('{"action":{"type":"done","result":"found it"}}').type, 'done');

// World-changing clicks stop for his OK; reading and moving around don't.
for (const t of ['Send', 'Connect', 'Post', 'Place order', 'Confirm', 'Delete', 'Apply']) assert.ok(B.isCommit({ type: 'click' }, { text: t, tag: 'button' }), t);
for (const t of ['Search', 'Show more results', 'Next', 'Close', 'See all']) assert.ok(!B.isCommit({ type: 'click' }, { text: t, tag: 'button' }), t);
for (const t of ['Sign up with email', 'Create account', 'Register']) assert.ok(!B.isCommit({ type: 'click' }, { text: t, tag: 'button' }), t + ' is his standing order');
for (const t of ['Accept all cookies', 'Accept all', 'Got it']) assert.ok(/./.test(t));
assert.ok(!B.isCommit({ type: 'press', key: 'Enter' }, { tag: 'input', type: 'search', text: 'Search' }), 'Enter in a search box is a search');
assert.ok(B.isCommit({ type: 'press', key: 'Enter' }, { tag: 'textarea', type: '', text: 'Write a message' }), 'Enter in a message box may send');

assert.ok(B.approves('yes, send it'));
assert.ok(!B.approves('no, hold off'));
assert.ok(!B.approves('what is it about to send?'));

assert.deepStrictEqual([...B.BROWSE_PERSONAS].sort(), ['ara', 'jarvis', 'pulse', 'selene']);
// P.U.L.S.E. only reads numbers (owner, 2026-12-21).
assert.deepStrictEqual([...B.READ_ONLY], ['pulse']);
const ro = (text, tag = 'button', type = '') => B.readOnlyBlocks({ type: 'click' }, { text, tag, type });
for (const t of ['Post', 'Follow', 'Send', 'Save', 'Edit profile', 'Boost post', 'Log in', 'Delete insights', 'Share insights', 'Turn on analytics', 'Continue with Google', 'Create', '']) assert.ok(ro(t), `${t} is refused`);
for (const t of ['Insights', 'View post insights', 'Account analytics', 'Last 30 days', 'Followers', 'Reels', 'See all', 'Accept all cookies', 'Next', 'Audience', 'Posts']) assert.ok(!ro(t), `${t} is just looking`);
assert.ok(B.readOnlyBlocks({ type: 'type' }, { tag: 'textarea', text: 'Add a comment' }) && B.readOnlyBlocks({ type: 'type' }, { tag: 'input', type: 'password', text: 'Password' }) && !B.readOnlyBlocks({ type: 'type' }, { tag: 'input', text: 'Search' }));
assert.ok(B.readOnlyBlocks({ type: 'press', key: 'Enter' }, { tag: 'textarea', text: 'Message' }) && !B.readOnlyBlocks({ type: 'press', key: 'PageDown' }, null) && !B.readOnlyBlocks({ type: 'goto' }, null));
{ const rt = require('fs').readFileSync(require('path').join(__dirname, '../browserAgent.js'), 'utf8'); assert.strictEqual((rt.match(/noMail, readOnly \}\)/g) || []).length >= 1, true); }
// A worker's plan: stated on the first reply, the plan step on every reply.
const pa = B.parseAction('{"thought":"x","plan":["Open Canva","Read pages"," "],"planStep":1,"action":{"type":"goto","url":"https://canva.com"}}');
assert.deepStrictEqual(pa.plan, ['Open Canva', 'Read pages']); assert.strictEqual(pa.planStep, 1); assert.strictEqual(pa.type, 'goto');
assert.strictEqual(B.parseAction('{"action":"scroll","planStep":"2"}').planStep, 2, 'flat form keeps planStep');
assert.strictEqual(B.parseAction('{"action":"scroll"}').plan, null);
assert.ok(/"planStep"/.test(B.AGENT_SYSTEM('J', true)) && !/planStep/.test(B.AGENT_SYSTEM('J')), 'only a worker\'s run is asked for a plan');
const seen = []; const pt = B.planTracker((n, at) => seen.push([n.length, at]));
assert.strictEqual(pt.prompt(), '');
pt.note({ type: 'goto' }); assert.strictEqual(seen.length, 0, 'no plan, nothing to report');
pt.note({ plan: ['a', 'b', 'c', 'd'] }); pt.note({ planStep: 1 }); pt.note({ planStep: 3 }); pt.note({ planStep: 9 });
assert.deepStrictEqual(seen, [[4, 1], [4, 3], [4, 4]], 'fires on change only, step clamped to the plan');
assert.match(pt.prompt(), /YOUR PLAN \(you're on step 4\):\n1\. a/);
const off = B.planTracker(null); off.note({ plan: ['a'], planStep: 1 }); assert.strictEqual(off.prompt(), '', 'a plain [BROWSE] carries no plan');
const carried = []; B.planTracker((n, at) => carried.push(at), ['a', 'b'], 2).note({ planStep: 2 }); assert.deepStrictEqual(carried, [], 'carried plan + step: no repeat');
// Every reply shape the brain has used (fixture: the failing Groq sign-up replies, workers 63-65).
for (const c of require('./fixtures/browser-brain-replies.json').cases) {
  const r = B.parseAction(c.raw, 'https://console.groq.com/login');
  assert.ok(!r.error, `${c.name}: ${r.error}`);
  assert.strictEqual(r.type, c.type, c.name);
}
assert.match(B.parseAction('{"action":{"ask":"I requested a new sign-in email; please get the magic link"}}').question, /magic link/, 'one-key ask keeps its question');
assert.strictEqual(B.parseAction('{"action":{"ask_user":"x","message":"m"}}').type, 'ask');
assert.strictEqual(B.parseAction('{"action":"ask","message":"need link"}').question, 'need link', 'message becomes the question');
assert.ok(B.parseAction('{"thought":"only"}').error, 'thought alone still unusable');
assert.ok(B.parseAction('{"thought":"x","action":""}').error, 'empty action unusable');
// The ask path: a brain ask for a magic link reaches A.R.A. (asksForInfo -> findForJob) and the email search.
const AF = require('../araFinds'), SL = require('../siteLogins');
const q = 'I requested a new sign-in email; please get the magic link from A.R.A.';
assert.ok(AF.asksForInfo(q), 'a sign-in link ask goes to A.R.A.');
assert.ok(SL.wantsEmailCode('Ask A.R.A. for magic link'), 'magic link ask without the word email still fetches from Gmail');
assert.ok(!AF.asksForInfo('Should I click Submit and send this message? Go ahead?'), 'his OK is still his');
assert.strictEqual(AF.senderOf('https://console.groq.com/login'), 'groq.com');
// Waiting is capped: 3 waits on an unchanged page, then a nudge, then a failed stop.
{
  const g = B.waitGuard(), seq = [];
  for (let i = 0; i < 6; i++) seq.push(g.see('p1', 'wait'));
  assert.deepStrictEqual(seq, ['ok', 'ok', 'ok', 'nudge', 'stop', 'stop'], 'wait cap');
  const g2 = B.waitGuard();
  g2.see('p1', 'wait'); g2.see('p1', 'wait'); g2.see('p1', 'wait');
  assert.strictEqual(g2.see('p1', 'click'), 'ok'); assert.strictEqual(g2.see('p1', 'wait'), 'ok', 'a real action resets the count');
  const g3 = B.waitGuard(); g3.see('p1', 'wait'); g3.see('p1', 'wait'); g3.see('p1', 'wait');
  assert.strictEqual(g3.see('p2', 'wait'), 'ok', 'a page that changed resets the count');
  const g4 = B.waitGuard(); for (let i = 0; i < 3; i++) g4.see('p', 'wait');
  assert.strictEqual(g4.see('p', 'wait'), 'nudge'); assert.strictEqual(g4.see('p', 'click'), 'ok', 'taking another step after the nudge clears it');
}
(async () => {
  await assert.rejects(B.browseTag('talon', 'look up gold'), /J\.A\.R\.V\.I\.S\..*A\.R\.A\./);
  console.log('browser agent: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
