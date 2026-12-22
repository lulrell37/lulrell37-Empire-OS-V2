// node server/scripts/test-ara-coo.js — A.R.A. runs the ship (owner, 2026-12-21), and who she is does not change.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ss = require('../syncStore'), store = {}; ss.getSetting = async (k, d) => (k in store ? store[k] : d); ss.setSetting = async (k, v) => { store[k] = v; };
const X = require('../execTeam'), P = require('../execProjects'), TI = require('../teamIntent'), PS = require('../personas'), { ARA_VOICE } = require('../araVoice');
(async () => {
  // the prompt: she runs work; her personality is untouched and the old "offer to ask them" is gone
  const held = { ...P, tick: async () => {} }; X._setDeps({ projects: () => held }); P._setDeps({ now: () => Date.UTC(2026, 11, 21, 16), away: async () => false, send: async () => true, think: async () => '{}', relay: async () => 'x' });
  const b = await X.block('ara'); assert(b.includes(X.COO) && /EXEC_START/.test(b)); for (const id of ['atlas', 'selene', 'jarvis']) assert(!(await X.block(id)).includes('YOU RUN THE SHIP') && !/EXEC_START:/.test(await X.block(id)), id);
  assert(/your voice and how you talk to him do not change at all/.test(X.COO)); for (const w of ['spending money', 'signing', 'deleting', 'trades', 'logins', 'code live', 'BATMAN']) assert(X.COO.includes(w), w);
  const rt = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8'); assert(/A\.R\.A\. runs the team: what she asks for is an order/.test(rt));
  assert(/sultry, seductive/.test(ARA_VOICE) && /Warm, sharp, a step ahead/.test(rt));
  // talking to her pulls nobody in: the same gate and judge as before
  assert(/just the two of you: you coordinate the team, but only when he wants it: you never pull a teammate in on your own/.test(rt) && /Never pull another persona into the conversation/.test(X.COO) && !TI.COO_SYSTEM);
  for (const [t, id] of [['the shirts are not selling, fix it', 'selene'], ['just you, keep it between us', 'selene'], ['make me a plan', 'batman'], ['have Sage research it', 'woke']]) assert(!PS.relayAllowed(t, id, 'ara', 'x'), t);
  // talking about a teammate is not asking for them (2026-12-21)
  for (const [t, id] of [['jarvis been slow lately', 'jarvis'], ['i like how selene did the logo', 'selene'], ['what do you think of doom', 'doom'], ['did you ask Atlas already?', 'atlas'], ["don't tell Scribe", 'scribe'], ['Sage is my favorite, she gets it', 'sage'], ["get Selene's logo off my mind", 'selene'], ['i told Jarvis that yesterday', 'jarvis'], ['between us, haven is annoying', 'haven']]) assert(!PS.relayAllowed(t, id, 'ara', 'x'), `talk: ${t}`);
  for (const [t, id] of [['ask Atlas what I should charge', 'atlas'], ['have selene make me a new logo', 'selene'], ['Ara can you tell Jarvis to fix the site', 'jarvis'], ['get Sage and Atlas on it', 'atlas'], ['what does A.T.L.A.S. think?', 'atlas'], ['send it to Scribe', 'scribe'], ['ask doom', 'doom'], ['close the gold trade Talon opened', 'talon'], ['bring in Pulse', 'pulse'], ['i like it but have Scribe redo the ending', 'scribe']]) assert(PS.relayAllowed(t, id, 'ara', 'x'), `ask: ${t}`);
  assert(PS.relayNeedsJudgment('jarvis been slow lately', 'jarvis', 'ara') && !PS.relayNeedsJudgment('between us, haven is annoying', 'haven', 'ara') && !PS.relayAllowed('Atlas', 'atlas', 'scribe', 'x') && PS.relayNeedsJudgment('Atlas', 'atlas', 'scribe'), 'meaning decides the rest, for every persona (2026-12-22)');
  // she knows his first name (his word, 2026-12-21), on Telegram and in the app
  const { HIS_NAME } = require('../araVoice'); assert(/it is what you call him/.test(HIS_NAME) && /close moment.*frustrated.*really hear you/.test(HIS_NAME)); assert(rt.includes("require('./araVoice').HIS_NAME") && /'ara'\) parts\.push\(require\('\.\.\/araVoice'\)\.HIS_NAME/.test(fs.readFileSync(path.join(__dirname, '../routes/shared.js'), 'utf8')));
  assert.strictEqual(require('../voiceCues').speakNames('Tarell, listen'), 'Tah-rell, listen');
  // opening a project
  const go = (a, o = {}) => X.tag('EXEC_START', a, { asked: 'get this going', persona: 'ara', ...o }), ok = 'Shirts | sell 10 | slow | $0, own designs | $300, 10 at $30 | selene: write the plan ;; scribe: write 3 posts | with links';
  assert(/only Mr\. Burrus/.test(await go(ok, { asked: '' }))); assert(/A\.R\.A\. opens/.test(await go(ok, { persona: 'atlas' }))); assert(/no teammate I know/.test(await go('A | b | c | $0 | $5 | bob: do it ;; sage: look'))); assert(/costs/.test(await go('A | b | c | free | lots | sage: look'))); assert(/no steps/.test(await go('A | b | c | $0 | $5')));
  const r = await go(ok); assert(/✓ "Shirts" is open\. 2 steps, first S\.E\.L/.test(r), r); const p = (await P.load()).list[0]; assert.deepStrictEqual(p.steps.map((x) => [x.who, x.build]), [['selene', false], ['scribe', false]]); assert(p.steps[1].what.endsWith('with links')); assert(/already open/.test(await go(ok)));
  // on her own she goes to whoever she needs, step after step, whatever the team's own projects are doing
  assert(p.his); for (let i = 0; i < 4; i++) assert((await P.begin({ name: `Team ${i}`, goal: 'g', money_out: '$0', money_in: '$1', steps: [{ who: 'sage', what: 'x' }] })).ok); assert(!(await P.begin({ name: 'Team 5', goal: 'g', money_out: '$0', money_in: '$1', steps: [{ who: 'sage', what: 'x' }] })).ok); assert(/✓/.test(await go('Second | g | w | $0 | $1 | sage: look')));
  const went = [], told = []; P._setDeps({ now: () => Date.UTC(2026, 11, 21, 16), away: async () => false, send: async (t) => { told.push(t); return true; }, relay: async (id, m, from) => { went.push([id, from]); return 'the finished work'; }, card: async () => null, media: async () => {}, think: async (s2, u) => JSON.stringify({ ok: true, result: 'done well', finished: /Shirts/.test(u) && /scribe|S\.C\.R/i.test(u.split('JUST CAME BACK')[0].slice(-400)) && went.length >= 2 }) });
  await P.tick(); assert.deepStrictEqual(went.slice(0, 2), [['selene', 'ara'], ['scribe', 'ara']], JSON.stringify(went)); assert(told.some((t) => /Shirts/.test(t)), 'she tells him herself');
  for (const f of ['../routes/shared.js', '../../src/services/sharedDesk.js']) assert(/EXEC_START/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')), f);
  console.log('ALL PASS'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.stack); process.exit(1); });
