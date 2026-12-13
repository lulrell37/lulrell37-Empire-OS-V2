// Build List #8 / #9 (owner, 2026-12-11/12): W.I.R.E.'s briefs and alerts and W.O.K.E.'s reads are short and only what
// matters; a repeat story stays quiet even worded differently (judged by meaning in the same model call); a real
// development goes out as only the new part. A.I.S.H.A. and H.A.V.E.N. are untouched. No network.
// node server/scripts/test-news-repeats.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const store = require('../syncStore');
const llm = require('../llm');

const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
let hud = {};
store.syncedRow = async () => hud;
store.upsertSyncRow = async (t, id, row) => { hud = row; };
const sent = [];
require('../telegram').botFor = (id) => ({ isConfigured: () => true, sendMessage: async (chat, text) => { sent.push({ bot: id, text }); } });
const alerts = require('../talonAlerts');
alerts.sendFromAra = async (text, spoken) => { sent.push({ bot: 'ara', text, spoken }); return true; };
require('../pushSender').pushAlert = async () => {};
llm.webResearch = async () => 'wires';
let briefAsks = []; let briefOut = '';
llm.chatAs = async (p, m, sys, msgs) => { briefAsks.push({ sys, ask: msgs[0].content }); return briefOut; };
let xReply = async () => '';
llm.xSearch = async (...a) => xReply(...a); // wokeRead destructures it at require time
llm.claudeText = async () => 'NOTHING';
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

(async () => {
  const nw = require('../newsWire');
  const MIN = 60e3;
  // --- the shared "already told him" list ---
  const T = Date.now();
  await nw.rememberStories([{ story: 'Gunman near Union Station, DC', gist: 'Police confirm an active shooter; Metro closed.' }], { by: 'wire', now: T - 3 * 3600e3 });
  await nw.rememberStories(['Fed holds rates'], { by: 'woke', now: T - 80 * 3600e3 }); // older than the 72 h kept
  await nw.rememberStories(['Gold hits record'], { by: 'wire', now: T });
  let list = await nw.sentStories({ now: T });
  assert.deepStrictEqual(list.map((x) => x.story), ['Gold hits record', 'Gunman near Union Station, DC']);
  assert.strictEqual(JSON.parse(settings.news_sent_stories).length, 2, 'past 72 h is pruned on the next write');
  assert(/Gunman near Union Station, DC — said: Police confirm .* \(3 h ago\)/.test(nw.storiesBlock(list, T)));
  assert.strictEqual(nw.storiesBlock([]), '(nothing yet)');

  // --- breaking: judged by meaning in the same call ---
  assert.deepStrictEqual(nw.parseBreaking('{"breaking":true,"status":"repeat","headline":"Shooting at DC transit hub"}'), { breaking: false, repeat: true, headline: 'Shooting at DC transit hub' });
  assert.strictEqual(nw.parseBreaking('{"breaking":true,"status":"development","key":"k","headline":"Suspect arrested","detail":"x"}').status, 'development');
  assert.strictEqual(nw.parseBreaking('{"breaking":true,"key":"k","headline":"h"}').status, 'new', 'no status = new (older replies)');
  let ask = '';
  // Same story, other words: the old fingerprint check would have let this through.
  let r = await nw.breakingWatch({ now: T + 31 * MIN, search: async (a) => { ask = a; return '{"breaking":true,"status":"repeat","key":"dc transit shooting","headline":"Shots fired at DC transit hub, Metro shut","detail":"…"}'; } });
  assert(r.quiet && r.repeat && !sent.length, 'a reworded repeat stays quiet');
  assert(/ALREADY TOLD HIM/.test(ask) && /Gunman near Union Station, DC — said: Police confirm/.test(ask), 'the judge sees what he was told, in words');
  assert(/by MEANING/.test(ask) && /"status": "new"\|"repeat"\|"development"/.test(ask));
  assert(/1-2 short sentences/.test(ask), 'alert detail is short (#8)');
  // A development: only the new part, one UPDATE, no full brief re-telling it.
  briefAsks = [];
  r = await nw.breakingWatch({ now: T + 62 * MIN, search: async () => '{"breaking":true,"status":"development","key":"dc shooting arrest","headline":"Union Station gunman arrested","detail":"Police say the suspect is in custody; Metro reopening.","source":"MPD","severity":"major","dmv":true}' });
  await new Promise((res) => setTimeout(res, 30));
  assert(r.sent && r.update, JSON.stringify(r));
  assert.strictEqual(sent.length, 1); assert(/W\.I\.R\.E\. — UPDATE/.test(sent[0].text) && /arrested/.test(sent[0].text) && !/Full brief coming/.test(sent[0].text));
  assert.strictEqual(briefAsks.length, 0, 'no full brief after an update');
  assert((await nw.sentStories()).some((x) => x.story === 'Union Station gunman arrested'), 'the update is remembered too');
  // A new story still alerts and its full brief follows; the brief does not treat its own lead as a repeat.
  sent.length = 0; briefOut = 'NOTHING_NEW';
  r = await nw.breakingWatch({ now: T + 93 * MIN, search: async () => '{"breaking":true,"status":"new","key":"bridge collapse","headline":"Bridge collapse in Baltimore","detail":"Two dead.","source":"AP","severity":"major","dmv":true}' });
  await new Promise((res) => setTimeout(res, 30));
  assert(r.sent && !r.update && /BREAKING/.test(sent[0].text));
  assert.strictEqual(briefAsks.length, 1);
  const told = briefAsks[0].ask.split('ALREADY TOLD HIM')[1].split('REPEATS')[0];
  assert(!/Bridge collapse in Baltimore/.test(told) && /Union Station gunman arrested/.test(told), "the brief's own lead is not listed as a repeat");

  // --- the brief: repeats by meaning, NOTHING_NEW stays quiet, short (#8) ---
  sent.length = 0; briefAsks = []; briefOut = 'NOTHING_NEW';
  r = await nw.refreshNewsBrief({ force: true, trigger: 'scheduled', label: 'evening news brief' });
  assert.deepStrictEqual(r, { skipped: 'nothing new since the last brief' }); assert.strictEqual(sent.length, 0);
  const a = briefAsks[0].ask;
  assert(/REPEATS — judge by MEANING/.test(a) && /ONLY the new part, starting "Update:"/.test(a) && /reply with only NOTHING_NEW/.test(a));
  assert(/under 250 words/.test(a) && /ONLY WHAT MATTERS TO HIM/.test(a) && /leave out any section with nothing that matters/.test(a));
  assert(/only what matters to Mr\. Burrus/.test(briefAsks[0].sys));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  briefOut = `TOP — Senate passes the budget (Dec 12).\n===HEADLINES===\nTOP|${today}|Senate passes the budget\n===MARKETIMPACT===\n`;
  r = await nw.refreshNewsBrief({ force: true, trigger: 'manual' });
  assert(r.ok, JSON.stringify(r)); assert((await nw.sentStories()).some((x) => x.story === 'Senate passes the budget'), "a brief's headlines are remembered");
  // A slot that found nothing new counts as done (no retry loop, nothing sent).
  assert(/r\.skipped === 'busy' \|\| r\.skipped === 'off'/.test(src('newsWire.js')));

  // --- W.O.K.E.: short, only what's off, repeats by meaning, stories recorded ---
  const W = require('../wokeRead');
  assert.deepStrictEqual(W.splitRead('**Story**\n**Bottom line:** spin.\nREAD_STORIES: ["Senate budget", "Gold record"]'), { body: '**Story**\n**Bottom line:** spin.', stories: ['Senate budget', 'Gold record'] });
  assert.deepStrictEqual(W.splitRead('just text').stories, []);
  let wokeSys = '';
  xReply = async (sys) => { wokeSys = sys; return '**Senate budget**\n**How it\'s being sold:** fear.\n**Bottom line:** Same old spin.\nREAD_STORIES: ["Senate budget deal"]'; };
  sent.length = 0;
  await W.onWireBrief('TOP — Senate passes the budget');
  assert(/WHAT HE WAS ALREADY TOLD/.test(wokeSys) && /Senate passes the budget/.test(wokeSys) && /by MEANING/.test(wokeSys), 'W.O.K.E. sees what he was told');
  assert(/under 80 words a story and under 250 words in all/.test(wokeSys) && /At most 3 stories/.test(wokeSys) && /Skip every other story without a line/.test(wokeSys));
  assert(/all of it is a repeat with nothing new, reply with only NOTHING_TO_FLAG/.test(wokeSys));
  assert.strictEqual(sent.length, 1); assert(!/READ_STORIES/.test(sent[0].text), 'the machine line never reaches him');
  const w = (await nw.sentStories()).find((x) => x.story === 'Senate budget deal');
  assert(w && w.by === 'woke' && /Same old spin/.test(w.gist));
  // A read he asks for is answered (no repeat suppression), still short.
  xReply = async (sys) => { wokeSys = sys; return 'Real.\n**Bottom line:** fine.'; };
  await W.readNow('is the budget real');
  assert(!/WHAT HE WAS ALREADY TOLD/.test(wokeSys) && /under 200 words in all/.test(wokeSys));
  // A repeat-only brief stays quiet.
  xReply = async () => 'NOTHING_TO_FLAG'; sent.length = 0;
  await W.onWireBrief('TOP — Senate passes the budget, again'); assert.strictEqual(sent.length, 0);

  // --- A.I.S.H.A. and H.A.V.E.N. untouched ---
  assert(!/sentStories|REPEAT_RULE|news_sent_stories/.test(src('aishaPolitics.js') + src('havenHealth.js')));
  console.log('news repeats ok');
})().catch((e) => { console.error(e); process.exit(1); });
