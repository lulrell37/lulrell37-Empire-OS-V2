// node server/scripts/test-browse-secrets.js — a run holding saved logins: the brain is told the
// {{NAME}}s are saved values, a first "give me the real username" ask is re-prompted ONCE, real
// values are typed but never appear in a prompt, owner-only stops are untouched. (fake browser)
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
process.env.BROWSER_PROFILES = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-'));
process.env.EMPIRE_BIN = process.env.BROWSER_PROFILES;
const B = require('../browserAgent');
const L = require('../siteLogins');

const REAL = { USER: 'realuser_9f3', PASSWORD: 'Sup3rS3cret!x' };
assert.deepStrictEqual(B.secretKeys({ USER: 'a', PASSWORD: 'b', CODE: '' }), ['USER', 'PASSWORD'], 'keys only, empties skipped');
const sys = B.AGENT_SYSTEM('J.A.R.V.I.S.', false, ['USER', 'PASSWORD']);
assert.ok(/\{\{USER\}\}, \{\{PASSWORD\}\}/.test(sys) && /never ask for the real value/i.test(sys), 'system prompt names the keys');
assert.ok(!/SAVED VALUES/.test(B.AGENT_SYSTEM('X')), 'no secrets: system prompt unchanged');
for (const t of Object.values(L.SITES)) assert.ok(/saved login/.test(t.task), 'site tasks say they are saved');

// asksForCredentials: yes for credential asks, no for owner-only stops, no without secrets
const S = REAL;
assert.ok(B.asksForCredentials('The task gives me placeholders {{USER}} and {{PASSWORD}}. Could you provide the real username and password?', S));
assert.ok(B.asksForCredentials('What is the password?', S));
assert.ok(!B.asksForCredentials('Instagram sent a code by text message to his phone', S), 'texted code is his');
assert.ok(!B.asksForCredentials('Instagram wants a phone approval; what is the password you set on the phone?', S), 'phone approval is his');
assert.ok(!B.asksForCredentials('It shows a checkpoint asking to confirm your username', S), 'checkpoint is his');
assert.ok(!B.asksForCredentials('give me the real username and password', {}), 'no secrets: unchanged');
assert.ok(!B.asksForCredentials('give me the code', { CODE: '1234' }), 'only login asks');
assert.ok(!B.asksForCredentials('Should I click Post?', S));

function fake() {
  const typed = [];
  const snap = { url: 'https://www.instagram.com/accounts/login/', title: 'Login', elements: ['[1] <input> Username', '[2] <input> Password'], text: 'Log in', scroll: 0, height: 100, more: false, x: 5, y: 5, tag: 'input', type: 'text' };
  const cdp = { send: async (m, p) => {
    if (m === 'Runtime.evaluate') return { result: { value: snap } };
    if (m === 'Input.insertText') typed.push(p.text);
    if (m === 'Storage.getCookies') return { cookies: [] };
    if (m === 'Page.captureScreenshot') return { data: '' };
    return {};
  }, close() {} };
  const b = { cdp, session: 's', persona: 'jarvis', kind: 'steel', lastUsed: Date.now(), idleTimer: setTimeout(() => {}, 0) };
  B._browsers.set('jarvis', b);
  return typed;
}
const act = (o) => JSON.stringify({ thought: 't', action: o });
async function run(replies, secrets) {
  const typed = fake(), prompts = [];
  let i = 0;
  const brain = async (s, p) => { prompts.push(s, p); return replies[Math.min(i++, replies.length - 1)]; };
  const warns = []; const w = console.warn; console.warn = (m) => warns.push(String(m));
  let r; try { r = await B.runTask({ persona: 'jarvis', task: L.SITES.instagram.task, brain, secrets, allow: L.ALLOW }); } finally { console.warn = w; B._browsers.delete('jarvis'); }
  return { r, typed, prompts, calls: i, warns };
}
(async () => {
  // 1. asks first, gets one re-prompt, then types the placeholders -> real values typed
  let o = await run([
    act({ type: 'ask', question: 'The task gives me placeholders {{USER}} and {{PASSWORD}}. Could you provide the real username and password?' }),
    act({ type: 'type', id: 1, text: '{{USER}}' }), act({ type: 'type', id: 2, text: '{{PASSWORD}}' }),
    act({ type: 'done', success: true, result: 'signed in' }),
  ], REAL);
  assert.strictEqual(o.r.status, 'done');
  assert.deepStrictEqual(o.typed, [REAL.USER, REAL.PASSWORD], 'the real values were typed');
  assert.ok(o.prompts.every((p) => !p.includes(REAL.USER) && !p.includes(REAL.PASSWORD)), 'no prompt holds a real value');
  assert.ok(o.prompts.some((p) => /YOU ASKED FOR A LOGIN/.test(p)), 're-prompted');
  assert.ok(o.warns.some((m) => m === 'browse: jarvis using steel'), 'browser kind logged: ' + o.warns);
  assert.ok(!o.r.steps.join('\n').includes(REAL.PASSWORD), 'steps hold no secret');
  // 2. asks again after the re-prompt: not looped, it stops as an ask
  o = await run([act({ type: 'ask', question: 'please provide the password' })], REAL);
  assert.strictEqual(o.r.status, 'ask'); assert.strictEqual(o.calls, 2, 'exactly one re-prompt');
  // 3. owner-only stop: not re-prompted
  o = await run([act({ type: 'ask', question: 'Instagram texted a security code to his phone' })], REAL);
  assert.strictEqual(o.r.status, 'ask'); assert.strictEqual(o.calls, 1);
  // 4. no secrets: an ask about a password stops at once, no re-prompt, system prompt unchanged
  o = await run([act({ type: 'ask', question: 'What is the password?' })], {});
  assert.strictEqual(o.r.status, 'ask'); assert.strictEqual(o.calls, 1);
  assert.ok(!o.prompts[0].includes('SAVED VALUES'));
  // 5. other secrets (CODE / LINK / INFO) keep their placeholder text and a non-credential ask is untouched
  o = await run([act({ type: 'ask', question: 'Which plan should I pick?' })], { CODE: '123456', INFO: 'x' });
  assert.strictEqual(o.calls, 1); assert.ok(/\{\{CODE\}\}, \{\{INFO\}\}/.test(o.prompts[0]));
  console.log('browse secrets: all checks passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
