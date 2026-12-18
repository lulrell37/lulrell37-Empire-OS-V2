// S.T.E.P.H.A.N.I.E.'s drill, H.A.V.E.N.'s health watch, W.I.R.E.'s breaking watch
// and A.R.A.'s news block, no network: settings, Telegram, Claude and search stubbed.
// node server/scripts/test-news-desks.js
const assert = require('assert');
const store = require('../syncStore');
const llm = require('../llm');

const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
let hud = {};
store.syncedRow = async () => hud;
store.upsertSyncRow = async (t, id, row) => { hud = row; };

// Telegram + A.R.A. delivery stubs.
const sent = [];
const telegram = require('../telegram');
telegram.botFor = (id) => ({ isConfigured: () => true, sendMessage: async (chat, text) => { sent.push({ bot: id, text }); } });
const alerts = require('../talonAlerts');
alerts.sendFromAra = async (text, spoken) => { sent.push({ bot: 'ara', text, spoken }); return true; };
alerts.araNote = (text) => { sent.push({ bot: 'ara', text }); };
require('../pushSender').pushAlert = async () => {};
// newsWire destructures these at require time; the full brief after a break gets nothing back.
llm.webResearch = async () => '';
llm.chatAs = async () => '';

process.env.STEPH_LESSON_BY_HOUR = '8'; // the drill's 11 AM lesson hold (2026-12-17) is tested in test-drill-lesson-hold.js
(async () => {
  // --- Stephanie's drill -----------------------------------------------------
  const q = require('../stephanieQuiz');
  for (let lv = 0; lv < q.LEVELS.length; lv++) {
    const set = q.makeQuiz(lv);
    assert.strictEqual(set.length, 5);
    assert.strictEqual(new Set(set.map((x) => `${Math.min(x.a, x.b)}x${Math.max(x.a, x.b)}`)).size, 5, 'no repeats in a set');
    for (const x of set) { assert.strictEqual(x.answer, x.a * x.b); assert.ok(x.a % 10 && x.b % 10, 'no ×10s'); }
  }
  // Waking hours only: 7 AM ET no, 8 AM yes, 10 PM no.
  const et = (h) => new Date(Date.UTC(2026, 10, 26, h + 5, 5)); // EST = UTC-5
  assert.strictEqual(q.inWindow(et(7)), false);
  assert.strictEqual(q.inWindow(et(8)), true);
  assert.strictEqual(q.inWindow(et(22)), false);
  assert.deepStrictEqual(await q.tick({ now: et(3) }), { skipped: 'outside 8 AM-10 PM ET' });
  const r = await q.tick({ now: et(9) });
  assert.ok(r.sent);
  assert.strictEqual(sent[0].bot, 'stephanie');
  assert.ok(/1\. \d+ × \d+ = \?/.test(sent[0].text) && (sent[0].text.match(/ × /g) || []).length === 5);
  const stored = JSON.parse(settings.steph_quiz);
  assert.strictEqual(stored.questions.length, 5);
  const block = await q.quizBlock();
  assert.ok(block.includes(`${stored.questions[0].a} × ${stored.questions[0].b} = ${stored.questions[0].answer}`), 'answer key in her prompt');
  assert.ok(/NOT answered yet/.test(block));
  // Grading moves the level up on 5/5.
  assert.ok(/scored 5\/5/.test(await q.quizTag('QUIZ_SCORE', '5', '')));
  await q.tick({ now: et(10) });
  assert.strictEqual(JSON.parse(settings.steph_quiz).level, stored.level + 1);
  // Pause needs his own message.
  assert.ok(/only on his own message/.test(await q.quizTag('QUIZ_OFF', '', '')));
  assert.ok(/paused/.test(await q.quizTag('QUIZ_OFF', '', 'stop the quizzes')));
  assert.ok((await q.tick({ now: et(11) })).skipped.includes('paused'));
  await q.quizTag('QUIZ_ON', '', 'start them again');
  // The 10 AM set is still unanswered: she reminds him of it instead of a new set.
  const escalated = [];
  q._setDeps({ escalate: async (text, plain) => { escalated.push({ text, plain }); } });
  const set10 = JSON.parse(settings.steph_quiz).questions;
  sent.length = 0;
  for (let n = 1; n <= q.REMIND_MAX; n++) {
    assert.deepStrictEqual(await q.tick({ now: new Date(et(10).getTime() + n * 30 * 60000) }), { reminded: n });
    assert.deepStrictEqual(JSON.parse(settings.steph_quiz).questions, set10, 'the same set, not a new one');
  }
  assert.strictEqual(sent.length, q.REMIND_MAX);
  assert.match(sent[0].text, /haven't answered the ones I sent at 10:05 AM/);
  assert.match(sent[q.REMIND_MAX - 1].text, /Last reminder[\s\S]*goes to A\.R\.A\./);
  assert.ok(sent.every((m) => m.text.includes(`${set10[0].a} × ${set10[0].b} = ?`)));
  // Then A.R.A. tells him, angry; after that Stephanie waits quietly.
  assert.deepStrictEqual(await q.tick({ now: et(12) }), { escalated: true });
  assert.strictEqual(escalated.length, 1);
  assert.match(escalated[0].plain, /S\.T\.E\.P\.H\.A\.N\.I\.E\. → A\.R\.A\.: Mr\. Burrus hasn't answered/);
  assert.match(escalated[0].text, /You are FURIOUS/);
  assert.match(escalated[0].text, /^\[SENT ON YOUR OWN/);
  assert.match((await q.tick({ now: et(13) })).skipped, /waiting on his answers/);
  assert.strictEqual(sent.length, q.REMIND_MAX, 'quiet after A.R.A.');
  assert.match(await q.quizBlock(), /handed it to A\.R\.A\./);
  // He answers: the next turn is a fresh set again.
  await q.quizTag('QUIZ_SCORE', '4', '');
  assert.ok((await q.tick({ now: et(14) })).sent);
  // A set left unanswered yesterday doesn't block today: a fresh one goes out.
  settings.steph_quiz = JSON.stringify({ ...JSON.parse(settings.steph_quiz), at: et(14).getTime() - 864e5, escalated: Date.now() });
  assert.ok((await q.tick({ now: et(9) })).sent);
  console.log('✓ stephanie drill');

  // --- H.A.V.E.N. -------------------------------------------------------------
  const haven = require('../havenHealth');
  sent.length = 0;
  assert.deepStrictEqual(await haven.onWireBrief('Markets up.', { ask: async () => 'NOTHING' }), { quiet: true });
  assert.strictEqual(sent.length, 0);
  const reply = 'STORIES:\nSalmonella recall — Costco chicken\n---\nCostco recalled rotisserie chicken in MD over salmonella. Check the lot number before eating any.';
  const h1 = await haven.onWireBrief('…recall…', { ask: async () => reply });
  assert.ok(h1.sent);
  assert.ok(/H\.A\.V\.E\.N\. → A\.R\.A\./.test(sent[0].text) && /Costco/.test(sent[0].text));
  // Same story again stays quiet.
  const h2 = await haven.onWireBrief('…recall…', { ask: async () => reply });
  assert.ok(h2.quiet && h2.repeat);
  assert.strictEqual(sent.length, 1);
  console.log('✓ haven health watch');

  // --- A.I.S.H.A.'s politics breakdown -----------------------------------------
  const aisha = require('../aishaPolitics');
  sent.length = 0;
  assert.deepStrictEqual(await aisha.onWireBrief('Markets up.', { ask: async () => 'NOTHING' }), { quiet: true });
  const pol = 'STORIES:\nSenate shutdown vote\n---\n**Senate shutdown vote**\n- What happened: The Senate failed to pass funding.\n- What it means for you: federal offices near you may close.';
  const a1 = await aisha.onWireBrief('…senate…', { ask: async () => pol });
  assert.ok(a1.sent);
  assert.ok(/A\.I\.S\.H\.A\. → A\.R\.A\./.test(sent[0].text) && /shutdown/.test(sent[0].text));
  assert.strictEqual(sent[0].spoken, sent[0].text, 'A.R.A. gets the whole breakdown to voice, not a one-liner');
  assert.ok((await aisha.onWireBrief('…senate…', { ask: async () => pol })).repeat);
  assert.strictEqual(sent.length, 1);
  // Whatever a persona passes through A.R.A. lands in its own chat history.
  const { passedFrom } = require('../talonAlerts');
  assert.strictEqual(passedFrom('⚖️ **A.I.S.H.A. → A.R.A. — the politics**'), 'aisha');
  assert.strictEqual(passedFrom('🩺 **H.A.V.E.N. → A.R.A. — health**'), 'haven');
  assert.strictEqual(passedFrom('📈 **T.A.L.O.N. just opened a trade**'), 'talon');
  assert.strictEqual(passedFrom('Good morning, Mr. Burrus.'), null);
  assert.strictEqual(passedFrom('anything', 'woke'), 'woke');
  console.log('✓ aisha politics breakdown');

  // --- W.I.R.E. breaking watch ------------------------------------------------
  const wire = require('../newsWire');
  assert.deepStrictEqual(wire.parseBreaking('{"breaking": false}'), { breaking: false });
  assert.strictEqual(wire.parseBreaking('no json'), null);
  const p = wire.parseBreaking('ok {"breaking":true,"key":"dc gunman","headline":"Gunman near Union Station, DC","detail":"Police confirm…","source":"Fox 5 DC","severity":"major","dmv":true}');
  assert.ok(p.breaking && p.dmv && p.severity === 'major');
  sent.length = 0;
  const quiet = await wire.breakingWatch({ search: async () => '{"breaking": false}' });
  assert.ok(quiet.quiet);
  const hit = '{"breaking":true,"key":"dc gunman","headline":"Gunman near Union Station, DC","detail":"Police confirm an active shooter; Metro closed.","source":"Fox 5 DC","severity":"major","dmv":true}';
  const b1 = await wire.breakingWatch({ search: async () => hit });
  assert.ok(b1.sent, JSON.stringify(b1));
  await new Promise((res) => setTimeout(res, 20));
  assert.ok(sent.some((m) => /BREAKING/.test(m.text) && /Union Station/.test(m.text)), 'alert went out from A.R.A.');
  const b2 = await wire.breakingWatch({ search: async () => hit });
  assert.ok(b2.quiet && b2.repeat, 'same story never twice');
  assert.ok(JSON.parse(settings.breaking_seen).length >= 1);
  // A confirmed death of a famous person is breaking, and major (never held overnight).
  let askSeen = '';
  const death = '{"breaking":true,"key":"caine death","headline":"Sir Michael Caine, Oscar-winning actor, dies at 93","detail":"Family statement confirms he died at home; reported by NPR and Deadline.","source":"NPR, family statement","severity":"major","dmv":false}';
  const d1 = await wire.breakingWatch({ search: async (ask) => { askSeen = ask; return death; } });
  assert.ok(/death of a famous person/.test(askSeen) && /celebrity/.test(askSeen), 'the ask lists famous deaths and celebrity news');
  assert.ok(/never a rumor/.test(askSeen) && /"major"/.test(askSeen), 'strict confirmation and major rating are in the ask');
  assert.ok(d1.sent && !d1.overnight, 'a celebrity death goes out, even overnight: ' + JSON.stringify(d1));
  assert.ok(wire.parseBreaking(death).severity === 'major');
  // Not breaking: a rumor / hoax is still judged false by the model and stays quiet.
  const hoax = await wire.breakingWatch({ search: async () => '{"breaking": false}' });
  assert.ok(hoax.quiet && !hoax.sent, 'a rumor stays quiet');
  console.log('✓ wire breaking watch');

  // --- A.R.A.'s news block ------------------------------------------------------
  const rt = require('../personaRuntime');
  hud = { news_brief: 'TOP — something happened (Nov 26)', news_updated_at: Date.now() - 10 * 60000 };
  const nb = await rt.newsBlock();
  assert.ok(/W\.I\.R\.E\.'S LATEST BRIEF \(.*10 min ago\)/.test(nb) && /something happened/.test(nb) && !/\[NEWS_NOW\] for a fresh/.test(nb));
  hud.news_updated_at = Date.now() - 3 * 3600e3;
  assert.ok(/over an hour old.*\[NEWS_NOW\]/s.test(await rt.newsBlock()), 'stale brief → fetch a fresh one');
  hud = {};
  assert.ok(/no brief on file.*\[NEWS_NOW\]/.test(await rt.newsBlock()));
  const src = require('fs').readFileSync(require.resolve('../personaRuntime'), 'utf8');
  assert.ok(/toolGroups\.includes\('news'\)\) sys = `\$\{sys\}\\n\\n\$\{await newsBlock\(\)\}`/.test(src), 'A.R.A.\'s turn carries the news block');
  assert.ok(/name === 'NEWS_NOW'/.test(src));
  assert.ok(rt.araTools().includes('[NEWS_NOW]'));
  console.log('✓ ara news block wired');
  console.log('all news-desk tests passed');
  await hourlyX();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

// Grok only when he asks (owner, 2026-11-26): the scheduled watch never calls xSearch.
(async () => {
  const assert = require('assert');
  const llm = require('../llm');
  const realX = llm.xSearch; const realKey = llm.keyFor;
  let xCalls = 0;
  llm.xSearch = async () => { xCalls++; return '{"breaking": false}'; };
  llm.keyFor = (p) => (p === 'xai' ? 'xai-test' : realKey(p));
  const nw = require('../newsWire');
  assert.strictEqual(nw.everyMin(), 30);
  await nw.breakingWatch({ onDemand: true }).catch(() => {});
  assert.strictEqual(xCalls, 1, 'on demand uses Grok');
  llm.xSearch = realX; llm.keyFor = realKey;
  console.log('✓ scheduled breaking watch is Claude-only, Grok on request');
})().catch((e) => { console.error(e); process.exit(1); });

// W.I.R.E. first (owner, 2026-11-27): the desks start only after his brief has gone
// out, and a breaking alert goes out before the full brief that follows it.
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'newsWire.js'), 'utf8');
  const assert = require('assert');
  assert(/const ifOn = \(key, fn\) => sentBrief\.then\(/.test(src), 'desks wait for the brief');
  assert(/sentBrief = Promise\.resolve\(after\)/.test(src), 'the brief waits for the breaking alert');
  assert(/after: alertSent/.test(src), 'breaking passes its alert');
  for (const desk of ['atlasInvest', 'wokeRead', 'havenHealth', 'aishaPolitics']) {
    assert(new RegExp(`ifOn\\('[a-z_]+', \\(\\) => require\\('\\./${desk}'\\)\\.onWireBrief`).test(src), `${desk} goes through ifOn`);
  }
  console.log('✓ W.I.R.E. reaches him before the desks');
}

// Hourly X on one of the 30-min checks (owner, 2026-12-04).
async function hourlyX() {
  const assert = require('assert');
  const llm = require('../llm');
  const realX = llm.xSearch; const realKey = llm.keyFor;
  const sync = require('../syncStore');
  const nw = require('../newsWire');
  const quiet = '{"breaking": false}';
  let xCalls = 0, webCalls = 0, xFail = false;
  llm.xSearch = async () => { xCalls++; if (xFail) throw new Error('boom'); return quiet; };
  llm.keyFor = (p) => (p === 'xai' ? 'xai-test' : realKey(p));
  const web = async () => { webCalls++; return quiet; };
  const errs = []; const realErr = console.error; console.error = (...a) => { errs.push(a.join(' ')); };
  const reset = () => { xCalls = 0; webCalls = 0; };
  const T = Date.now() + 10 * 86400e3; const MIN = 60e3;
  let r;
  await sync.setSetting('breaking_x_last', '0');
  r = await nw.breakingWatch({ now: T, web }); assert.strictEqual(xCalls, 1, 'first check uses X'); assert.strictEqual(r.via, 'grok');
  r = await nw.breakingWatch({ now: T + 30 * MIN, web }); assert.strictEqual(xCalls, 1, '30 min later: web only'); assert.strictEqual(webCalls, 1);
  r = await nw.breakingWatch({ now: T + 60 * MIN, web }); assert.strictEqual(xCalls, 2, 'an hour later: X again');
  // a restart (module state gone, setting kept) doesn't double it
  assert.ok(Number(await sync.getSetting('breaking_x_last', '0')) >= T + 60 * MIN);
  // failure → web fallback, logged for the sentinel, alert path intact, retried next check
  reset(); xFail = true;
  r = await nw.breakingWatch({ now: T + 120 * MIN, web });
  assert.strictEqual(webCalls, 1, 'fell back to web'); assert.ok(!r.error);
  assert.ok(errs.some((e) => /breaking watch failed: x search boom/.test(e)), 'logged');
  xFail = false; reset();
  // switch and env
  await sync.setSetting('switch_breaking_x', 'off');
  await nw.breakingWatch({ now: T + 200 * MIN, web }); assert.strictEqual(xCalls, 0, 'spoken switch off'); await sync.setSetting('switch_breaking_x', 'on');
  process.env.BREAKING_X = 'off';
  await nw.breakingWatch({ now: T + 300 * MIN, web }); assert.strictEqual(xCalls, 0, 'env off'); delete process.env.BREAKING_X;
  llm.keyFor = (p) => (p === 'xai' ? '' : realKey(p));
  await nw.breakingWatch({ now: T + 400 * MIN, web }); assert.strictEqual(xCalls, 0, 'no XAI key → web only');
  llm.keyFor = (p) => (p === 'xai' ? 'xai-test' : realKey(p));
  assert.strictEqual(require('../switches').match('breaking x')[0], 'breaking_x');
  console.error = realErr; llm.xSearch = realX; llm.keyFor = realKey;
  console.log('✓ breaking watch: X once an hour, fallback, switches');
}
