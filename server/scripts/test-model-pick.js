// node server/scripts/test-model-pick.js — Sonnet or Opus per message for the personas on Claude (owner, 2026-12-11).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
for (const k of ['MODEL_PICK', 'MODEL_PICK_SONNET', 'MODEL_PICK_OPUS', 'MODEL_PICK_THRESHOLD']) delete process.env[k];
const M = require('../modelPick');
const P = require('../personas');

// the ids are the ones the codebase already uses
assert.strictEqual(M.SONNET_DEFAULT, P.ROSTER.scribe.model, 'Sonnet = the roster\'s Claude model');
assert.strictEqual(M.OPUS_DEFAULT, P.ROSTER.jarvis.model, 'Opus = J.A.R.V.I.S.\'s model id');

const easy = ['hey', 'thanks!', 'What time is it in Tokyo?', 'Give me a hook for my gym reel.', 'Write a short caption for the new hoodie drop.'];
for (const t of easy) assert.strictEqual(M.pickModel(t).model, 'claude-sonnet-5', `easy: ${t}`);
const hard = [
  'Why does this crash?\n```js\nconst x = items.map((i) => i.price * qty);\n```\nTypeError: Cannot read properties of undefined',
  'Compare these two offers step by step: A is $497 setup + $347/mo, B is $995 + $199/mo over 18 months. Which is better and why?',
  'I need a full strategy for the next quarter. ' + 'We have three businesses, each with different margins and different time demands on me, and I want to know where to put my hours. '.repeat(6),
  '1. Review the contract terms\n2. Tell me what could bite later\n3. Compare it with the last one\nWhy is clause 4 different?',
];
for (const t of hard) assert.strictEqual(M.pickModel(t).model, 'claude-opus-5-6', `hard: ${t.slice(0, 50)} (${JSON.stringify(M.difficulty(t))})`);
// deep mode counts, but a short deep question alone still needs one more sign
assert.strictEqual(M.pickModel('What is the meaning of a good life for a builder?', { deep: true }).model, 'claude-sonnet-5');
assert.strictEqual(M.pickModel('Why do I keep starting things and not finishing them?', { deep: true }).model, 'claude-opus-5-6');
// tool-heavy round and attachments
assert.strictEqual(M.pickModel('Summarize what came back for me please', { toolChars: 9000 }).model, 'claude-sonnet-5', '+2 alone is not enough');
assert.strictEqual(M.pickModel('Summarize and compare what came back for me please', { toolChars: 9000 }).model, 'claude-opus-5-6');
assert.ok(M.difficulty('Look at this and tell me what you see in it', { attachments: 1 }).why.includes('attachment'));
// the leading reply / moment markers don't count as his words
assert.strictEqual(M.pickModel('[HE IS REPLYING TO J.A.R.V.I.S. from 9:01 PM ET: "' + 'x '.repeat(400) + '"] ok').model, 'claude-sonnet-5');

// who gets it: Claude personas only, never J.A.R.V.I.S. or a Grok persona
assert.strictEqual(M.forPersona('jarvis', hard[0]), undefined, 'J.A.R.V.I.S. keeps his own rule');
assert.strictEqual(M.forPersona('woke', hard[0]), undefined, 'W.O.K.E. is on Grok');
assert.strictEqual(M.forPersona('ara', hard[0]), undefined, 'A.R.A.\'s casual turn stays on Grok (her Claude lanes pick through araDeep)');
assert.strictEqual(M.forPersona('atlas', hard[1]), 'claude-opus-5-6');
assert.strictEqual(M.forPersona('atlas', 'thanks'), 'claude-sonnet-5');
assert.strictEqual(M.toolCharsOf([{ role: 'user', content: '[tool results — x]\n' + 'y'.repeat(9000) }]) > 8000, true);
assert.strictEqual(M.toolCharsOf([{ role: 'user', content: 'y'.repeat(9000) }]), 0, 'only tool-result messages count');

// switches
process.env.MODEL_PICK = 'off';
assert.strictEqual(M.pickModel(hard[0]).model, 'claude-sonnet-5', 'MODEL_PICK=off = Sonnet, as before');
delete process.env.MODEL_PICK;
process.env.MODEL_PICK_OPUS = 'claude-opus-x';
assert.strictEqual(M.pickModel(hard[0]).model, 'claude-opus-x');
delete process.env.MODEL_PICK_OPUS;

// wiring: chatAs passes the pick to Claude; persona turns, relays and A.R.A.'s Claude lanes use it
(async () => {
  const llm = require('../llm');
  const src = fs.readFileSync(path.join(__dirname, '..', 'llm.js'), 'utf8');
  assert.ok(/claudeModel \? \{ maxTokens, model: claudeModel \} : \{ maxTokens \}/.test(src), 'chatAs hands claudeModel to claudeText');
  assert.ok(typeof llm.chatAs === 'function');
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/claudeModel: MP\.forPersona\(persona, userText/.test(rt), 'direct turns');
  assert.ok(/const relayModel = require\('\.\/modelPick'\)\.forPersona\(id, message\)/.test(rt) && (rt.match(/claudeModel: relayModel/g) || []).length >= 4 && !/await chatAs\(p\.api, p\.model, sys, messages, \{(?![^}]*claudeModel)/.test(rt), 'every relay call');
  assert.ok(/AD_DEEP\.answer\(sys, msgs, \{ model: MP\.pickModel\(userText, \{ deep: true/.test(rt) && /AD_DEEP\.answerAssistant\(sys, msgs, \{ model: MP\.pickModel\(userText/.test(rt), 'A.R.A.\'s Claude lanes');
  // araDeep uses the model it is handed; its env pins still win
  const D = require('../araDeep');
  const calls = [];
  D._setDeps({ claudeText: async (s, m, o) => { calls.push(o); return 'ok'; }, getSetting: async () => 'on', setSetting: async () => {}, isOn: async () => true });
  await D.answer('sys', [{ role: 'user', content: 'x' }], { model: 'claude-sonnet-5' });
  await D.answerAssistant('sys', [{ role: 'user', content: 'x' }], { model: 'claude-opus-5-6' });
  assert.strictEqual(calls[0].model, 'claude-sonnet-5-5'); assert.strictEqual(calls[1].model, 'claude-opus-5-6'); // her Sonnet is 5.5 (araDeep.js)
  process.env.ARA_DEEP_MODEL = 'pinned-deep';
  await D.answer('sys', [{ role: 'user', content: 'x' }], { model: 'claude-sonnet-5' });
  assert.strictEqual(calls[2].model, 'pinned-deep'); delete process.env.ARA_DEEP_MODEL;
  await D.answer('sys', [{ role: 'user', content: 'x' }]);
  assert.strictEqual(calls[3].model, 'claude-opus-5-6', 'no pick handed = the old deep model');

  // the app copy scores the same
  let app = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'modelPick.js'), 'utf8');
  for (const k of ['CODE', 'MATH', 'REASON']) {
    const re = new RegExp(`const ${k} = (\\/.*\\/[a-z]*);`);
    assert.strictEqual(re.exec(app)[1], re.exec(fs.readFileSync(path.join(__dirname, '..', 'modelPick.js'), 'utf8'))[1], `${k} drifted`);
  }
  app = app.replace(/^export (const|function)/gm, '$1') + '\nmodule.exports={pickModel,difficulty,modelFor};';
  const mod = new Module('app-modelpick'); mod._compile(app, path.join(__dirname, 'app-modelpick-virtual.js'));
  const A = mod.exports;
  for (const t of [...easy, ...hard, 'Why do I keep starting things?', 'Compare the two quotes: 1200, 1450, 990 and 1100.'])
    for (const o of [{}, { deep: true }, { attachments: 1 }, { toolChars: 9000 }]) assert.deepStrictEqual(A.difficulty(t, o), M.difficulty(t, o), `app difficulty drifted: ${t.slice(0, 40)}`);
  assert.strictEqual(A.modelFor({ id: 'jarvis', api: 'claude' }, hard[0]), null);
  assert.strictEqual(A.modelFor({ id: 'ara', api: 'grok' }, hard[0]), null);
  assert.strictEqual(A.modelFor({ id: 'atlas', api: 'claude' }, hard[1]), 'claude-opus-5-6');
  const ai = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'aiService.js'), 'utf8');
  assert.ok(/modelFor\(persona,lt,\{attachments:hasVision\?1:0\}\)/.test(ai) && /opts\.model\|\|pickedModel\|\|persona\.model/.test(ai), 'the app picks per message, an explicit model still wins');
  console.log('model pick: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
