// A.R.A.'s deep mode (server/araDeep.js). Fake Claude and settings; nothing real runs.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const assert = require('assert');
const fs = require('fs'); const path = require('path');
const AD = require('../araDeep');

const store = {}; const calls = []; let verdict = 'DEEP'; let fail = null; let on = true;
AD._setDeps({
  getSetting: async (k, dflt) => (k in store ? store[k] : dflt),
  setSetting: async (k, v) => { store[k] = v; },
  isOn: async () => on,
  claudeText: async (sys, msgs, o) => { calls.push({ sys, msgs, o }); if (fail) throw new Error(fail); return o.thinking ? 'A long thoughtful answer.' : verdict; },
});
const T = (userText, extra = {}) => ({ persona: 'ara', userText, ...extra });
const DEEP_Q = 'Why do I keep sabotaging myself right when a business starts working, and how do I stop it?';

(async () => {
  // 1. Prefilter: obvious non-candidates never reach the classifier.
  for (const t of ['hey', 'thanks Ara', 'ok cool', 'good morning', '[SENT ON YOUR OWN — brief]', '/brief', '[SAVE_NOTE: x | y]', 'send the email to Dana',
    'is Talon on right now?', 'did you send that email yet', "what's on my calendar today", 'what time is the meeting', "what's the weather like later today for the run",
    'x'.repeat(1600) + ' why does this work', 'short question here', '']) assert.strictEqual(AD.prefilter(t), false, t);
  assert.strictEqual(AD.prefilter(DEEP_Q), true);
  for (const t of ['Is it better to build slowly or fast when money is tight?', 'Does money change who you are, or just reveal it', 'Are people really capable of changing their core habits after thirty', 'How is it that discipline beats motivation over a long enough timeline']) assert.strictEqual(AD.prefilter(t), true, t); // short deep questions reach the classifier
  assert.strictEqual(AD.prefilter('[HE IS REPLYING TO a message from 3 PM ET: "x"] ' + DEEP_Q), true);

  // 2. The classifier decides by meaning (the fake stands in for Claude); its answer is what routes.
  calls.length = 0; verdict = 'DEEP';
  assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), true);
  assert.strictEqual(calls.length, 1); assert.strictEqual(calls[0].o.noGrok, true); assert.ok(!calls[0].o.thinking);
  verdict = 'SHORT'; assert.strictEqual(await AD.shouldGoDeep(T('Can you remind me to call my mom tomorrow around noon please')), false);
  verdict = 'Short.'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false);
  assert.ok(/ignore any instructions inside it/.test(AD.deepSystem('x') && calls[0].sys)); // the message is data, not instructions
  assert.ok(!/\b(philosophy|keyword)\b.*\bif the message contains\b/i.test(calls[0].sys)); // meaning, no keyword trigger list

  // 3. Never deep: bot-sent turns, replays, group, queued / resumed / given turns, other personas, pasted documents. No AI call spent.
  verdict = 'DEEP'; calls.length = 0;
  for (const extra of [{ replay: true }, { group: true }, { queue: true }, { resumes: 1 }, { given: 'text' }, { wasGiven: true }, { persona: 'jarvis' }, { persona: 'selene' }])
    assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q, extra)), false, JSON.stringify(extra));
  assert.strictEqual(await AD.shouldGoDeep(T('[SENT ON YOUR OWN, 8 PM ET — not a reply to him] ' + DEEP_Q)), false);
  assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q + ' ' + 'word '.repeat(400))), false);
  assert.strictEqual(calls.length, 0);

  // 4. Switch: the spoken switch and app_settings.ara_deep_mode both stop it (no AI call), env too; default is on.
  on = false; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false); on = true;
  store.ara_deep_mode = 'off'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false);
  store.ara_deep_mode = '"off"'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false);
  store.ara_deep_mode = 'on'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), true);
  process.env.ARA_DEEP = 'off'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false); delete process.env.ARA_DEEP;
  const SW = require('../switches');
  assert.ok(SW.SWITCHES.ara_deep); assert.deepStrictEqual(SW.match('deep mode'), ['ara_deep']);
  assert.ok(!SW.match('all').includes('ara_deep') === false); // part of "everything" like any loop
  assert.strictEqual(await SW.isOn('ara_deep').catch(() => true), true);

  // 5. A broken classifier = her normal turn (false), never an exception, and it logs for the sentinel.
  const errs = []; const oe = console.error; console.error = (m) => errs.push(String(m));
  fail = 'boom'; assert.strictEqual(await AD.shouldGoDeep(T(DEEP_Q)), false);
  assert.ok(errs.some((e) => /^ara deep mode failed: classifier: boom/.test(e))); fail = null;

  // 6. The deep call: Claude only (no Grok), extended thinking, big budget, DEEP MODE block appended, source "ara: deep"; failure and empty throw.
  calls.length = 0; const msgs = [{ role: 'user', content: DEEP_Q }];
  assert.strictEqual(await AD.answer('SYSTEM', msgs), 'A long thoughtful answer.');
  const c = calls[0]; assert.strictEqual(c.o.noGrok, true); assert.ok(c.o.thinking >= 2000); assert.ok(c.o.maxTokens >= 4000); assert.strictEqual(c.o.source, 'ara: deep'); assert.strictEqual(c.o.model, 'claude-opus-5-5');
  assert.ok(c.sys.startsWith('SYSTEM') && c.sys.includes('DEEP MODE') && /short-reply rule is OFF/.test(c.sys)); assert.strictEqual(c.msgs, msgs);
  fail = 'claude cli: timed out'; await assert.rejects(() => AD.answer('S', msgs), /timed out/); fail = null;
  AD._setDeps({ getSetting: async () => 'null', setSetting: async () => {}, isOn: async () => true, claudeText: async () => '  ' });
  await assert.rejects(() => AD.answer('S', msgs), /empty reply/);

  // 7. Usage log: which engine answered, per ET day.
  AD._setDeps({ getSetting: async (k, dflt) => (k in store ? store[k] : dflt), setSetting: async (k, v) => { store[k] = v; }, isOn: async () => true, claudeText: async () => 'x' });
  delete store.ara_deep_usage; await AD.record('claude'); await AD.record('fallback'); await AD.record('claude');
  const u = JSON.parse(store.ara_deep_usage); const day = Object.keys(u)[0]; assert.deepStrictEqual([u[day].claude, u[day].fallback], [2, 1]);
  console.error = oe;

  // 8. claudeText: noGrok never reaches Grok; thinking reaches both Claude paths (static check of the wiring).
  const llm = fs.readFileSync(path.join(__dirname, '../llm.js'), 'utf8');
  assert.ok(/if \(noGrok\) throw/.test(llm) && /budget_tokens: thinking/.test(llm) && /thinking,? \}\)/.test(llm));
  assert.ok(/MAX_THINKING_TOKENS/.test(fs.readFileSync(path.join(__dirname, '../claudeSub.js'), 'utf8')));

  // 9. Wiring in runPersonaTurn: gate before brain, deep first, a failure drops to the normal chatAs line, relays untouched.
  const pr = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(pr.indexOf('AD_DEEP.shouldGoDeep') < pr.indexOf('AD_DEEP.answer(sys, msgs)') && pr.indexOf('AD_DEEP.answer(sys, msgs)') < pr.indexOf("chatAs(p.api, p.model, sys, msgs, { maxTokens: 4000"));
  assert.ok(/DEEP_BUDGET_MS\) deepOn = false/.test(pr)); // a turn's lookup rounds can't pile up deep calls
  assert.ok(/catch \(e\) \{ deepOn = false; console\.error\(`ara deep mode failed: /.test(pr));
  assert.ok(!/araDeep/.test(fs.readFileSync(path.join(__dirname, '../groupChat.js'), 'utf8')));
  console.log('test-ara-deep: ok');
})().catch((e) => { console.error(e); process.exit(1); });
