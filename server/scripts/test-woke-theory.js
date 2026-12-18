// W.O.K.E.'s theory of the day: never repeats, graded, group-blame refused, time tag, away, switch, failures. No network.
// node server/scripts/test-woke-theory.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const store = require('../syncStore');
const llm = require('../llm');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = String(v); };
const mem = [];
store.saveMemory = async (p, t) => { mem.push([p, t]); };
const sent = [];
let sendOk = true;
let replies = [];
let calls = [];
llm.xSearch = async (sys, user, o) => { calls.push({ sys, user, o }); const r = replies.shift(); if (r instanceof Error) throw r; return r; };
// Claude is the backup brain when Grok fails or comes back empty.
let claudeReplies = []; const claudeCalls = [];
llm.claudeText = async (sys, user, o) => { claudeCalls.push({ sys, user, o }); const r = claudeReplies.shift(); if (r instanceof Error) throw r; return r; };
const W = require('../wokeTheory');
// A.R.A. delivers it from her bot as W.O.K.E.'s pass-off (owner, 2026-12-17; S.T.E.P.H.A.N.I.E. did 2026-12-11 to 12-17).
const wokeLog = [];
W._setDeps({ send: async (text, spoken) => { sent.push({ text, spoken }); return sendOk; }, logWoke: async (t) => { wokeLog.push(t); } });
const away = require('../away');

const good = (name, extra = '') => `THEORY OF THE DAY: ${name}
**What it claims:** ${'The government hid it. '.repeat(3)}
**Where it came from:** A 1962 memo and later reporting.
**Evidence for:** Declassified file https://archive.gov/doc1 — REAL. ${extra}
**Evidence against:** Independent review https://example.org/review — REAL, found no link.
**Who gains:** The agency, DOCUMENTED in its own funding records https://example.gov/f.
**On X:** People are sharing the memo.
**Verdict:** UNSUPPORTED as claimed, but it leans fake. Gut odds 15%.
**Bottom line:** The memo is real, the leap isn't. ${'x'.repeat(200)}`;

// ET clock for the pure due()
const at = (hhmm, date = '2026-12-10') => { const [y, mo, d] = date.split('-').map(Number); const [h, m] = hhmm.split(':').map(Number); return Date.UTC(y, mo - 1, d, h + 5, m); }; // EST in Dec

(async () => {
  // pure helpers
  assert.strictEqual(W.parseTime('1pm'), '13:00'); assert.strictEqual(W.parseTime('noon'), '12:00'); assert.strictEqual(W.parseTime('7:30 AM'), '07:30');
  assert.strictEqual(W.parseTime('25:00'), null); assert.strictEqual(W.parseTime('tomorrow'), null); assert.strictEqual(W.parseTime('1pm and 2pm'), null);
  assert(W.sameTheory('The Moon Landing Hoax', 'moon landing was faked'.replace('faked', 'hoax')));
  assert(W.sameTheory('JFK assassination conspiracy', 'The JFK assassination'));
  assert(!W.sameTheory('Moon landing hoax', 'Operation Northwoods'));
  assert(!W.sameTheory('Flat earth', 'Chemtrails'));
  assert(W.isRepeat('Chemtrails', [{ name: 'chemtrails theory' }]));
  // group blame: refused; power theories and look-alike words are not
  for (const n of ['Jews control the media', 'The Great Replacement', 'Muslims plot to take over', 'Immigrants are being used to replace voters']) assert(W.blamesGroup(n), n);
  for (const n of ['MKUltra', 'Black helicopters and the new world order', 'Chinese lab leak', 'Operation Northwoods', 'Gulf of Tonkin', 'Area 51', 'Moon landing hoax']) assert(!W.blamesGroup(n), n);
  // checkTheory
  const ok = W.parseTheory(good('MKUltra'));
  assert.strictEqual(ok.name, 'MKUltra'); assert.strictEqual(W.checkTheory(ok), '');
  assert(W.checkTheory(W.parseTheory(good('X').replace(/UNSUPPORTED/, 'maybe'))).includes('grade'));
  assert(W.checkTheory(W.parseTheory(good('X').replace(/leans fake/, 'who knows').replace(/Gut odds 15%\./, ''))).includes('leans real or fake'));
  // verdicts the prompt itself allows were refused before (one cause of nothing ever going out)
  for (const v of ['UNSUPPORTED — split, 50%', 'TOO EARLY — leaning fake, 30%', 'FALSE — fake, 5% odds it is real', 'FALSE: 50/50'])
    assert.strictEqual(W.checkTheory(W.parseTheory(good('X').replace(/\*\*Verdict:\*\*[^\n]*/, `**Verdict:** ${v}`))), '', v);
  assert.strictEqual(W.checkTheory(W.parseTheory(good('X').replace(/\*\*Verdict:\*\*[^\n]*/, '**Verdict:**\nFALSE, leans fake, 10%'))), '', 'verdict on the next line');
  assert(W.checkTheory(W.parseTheory(good('X').replace(/https?:\/\/\S+/g, 'nolink'))).includes('source'));
  assert(W.checkTheory(W.parseTheory('just chatting')).includes('no theory'));
  assert(W.checkTheory(W.parseTheory('THEORY OF THE DAY: Short\nVerdict: REAL')).includes('thin'));
  assert(!/\bmoon\b/.test(W.bottom(ok.body)) && !/https?:/.test(W.bottom(ok.body)));
  // due(): time, window, once a day, fail cap
  assert.strictEqual(W.due({ time: '12:00', state: {}, now: at('11:59') }), false);
  assert.strictEqual(W.due({ time: '12:00', state: {}, now: at('12:00') }), true);
  assert.strictEqual(W.due({ time: '12:00', state: {}, now: at('14:59') }), true);
  assert.strictEqual(W.due({ time: '12:00', state: {}, now: at('15:00') }), false, 'catch-up window is 3 h');
  assert.strictEqual(W.due({ time: '12:00', state: { date: '2026-12-10', done: true }, now: at('12:30') }), false);
  assert.strictEqual(W.due({ time: '12:00', state: { date: '2026-12-09', done: true }, now: at('12:30') }), true, 'yesterday does not count');
  assert.strictEqual(W.due({ time: '12:00', state: { date: '2026-12-10', fails: W.MAX_FAILS }, now: at('12:30') }), false);

  // 1. scheduled run: not before time, sends once, records it, never twice
  assert.strictEqual(await W.theoryTime(), '18:00', 'default 6 PM ET (Build List)');
  settings.woke_theory_time = '12:00'; assert.strictEqual(await W.theoryTime(), '18:00', 'the old noon default is read as unset'); delete settings.woke_theory_time;
  assert.deepStrictEqual(await W.tick({ now: at('12:10') }), { quiet: true }, 'not at noon any more');
  assert.deepStrictEqual(await W.tick({ now: at('17:00') }), { quiet: true });
  replies = [good('MKUltra')];
  let r = await W.tick({ now: at('18:10') });
  assert.strictEqual(r.sent, true); assert.strictEqual(sent.length, 1);
  assert(sent[0].text.includes('MKUltra') && /W\.O\.K\.E\. → A\.R\.A\./.test(sent[0].text), 'a pass-off A.R.A. delivers');
  assert(/^W\.O\.K\.E\. passed me today's conspiracy theory/.test(sent[0].spoken), 'her voice catching him up');
  assert(/sendFromAra\(text, spoken, \{ from: 'woke' \}\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'wokeTheory.js'), 'utf8')), "sent as W.O.K.E.'s pass-off, so his and her histories have it");
  assert(JSON.parse(settings.woke_theory_state).done === true);
  assert(calls[0].sys.includes('REAL: primary documents') && calls[0].sys.includes('DOCUMENTED'), 'WOKE_METHOD grades are in the prompt');
  assert(/never a theory about a private person|NEVER a theory about a private person/.test(calls[0].sys));
  assert(calls[0].o.web === true && calls[0].o.x === true);
  assert.deepStrictEqual(JSON.parse(settings.woke_theory_seen).map((x) => x.name), ['MKUltra']);
  assert(mem.some(([p]) => p === 'woke') && !mem.some(([p]) => p === 'stephanie'));
  assert.deepStrictEqual(await W.tick({ now: at('18:20') }), { quiet: true }, 'once a day');
  assert.strictEqual(sent.length, 1);

  // 2. next day: the prompt lists the used theory; a repeat is retried, then a fresh one goes out
  calls = []; replies = [good('MK Ultra'), good('Operation Northwoods')];
  r = await W.tick({ now: at('18:05', '2026-12-11') });
  assert.strictEqual(r.name, 'Operation Northwoods'); assert.strictEqual(calls.length, 2);
  assert(calls[0].sys.includes('- MKUltra'), 'used theories are listed to the model');
  assert(calls[1].sys.includes('- MK Ultra'), 'the repeat is added to the avoid list');
  assert.strictEqual(JSON.parse(settings.woke_theory_seen).length, 2);

  // 3. group-blame pick is refused and repicked
  calls = []; replies = [good('Jews control the media'), good('Gulf of Tonkin')];
  r = await W.runNow();
  assert.strictEqual(r.name, 'Gulf of Tonkin'); assert(!sent.some((s) => s.text.includes('Jews control')));
  assert(r.text.includes('Gulf of Tonkin'));

  // 4. three bad answers in a row = failure, nothing sent or remembered, logged for the sentinel
  const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.join(' '));
  const before = sent.length; const seenBefore = settings.woke_theory_seen;
  replies = ['no format', good('Area 51').replace(/UNSUPPORTED/, 'maybe'), 'nope'];
  r = await W.runNow();
  assert(r.skipped && /couldn't build/.test(r.skipped)); assert.strictEqual(sent.length, before); assert.strictEqual(settings.woke_theory_seen, seenBefore);
  assert(errs.some((e) => /^woke theory failed: /.test(e)), 'sentinel line');
  // Grok down: Claude writes it (the real reason none ever went out: Grok was the only brain)
  replies = [new Error('no XAI_API_KEY')]; claudeReplies = [good('Operation Mockingbird')]; errs.length = 0;
  const ol = console.log; console.log = () => {};
  r = await W.runNow(); console.log = ol;
  assert.strictEqual(r.name, 'Operation Mockingbird'); assert(/backup without live X/.test(r.text));
  assert(!/On X:/.test(claudeCalls[claudeCalls.length - 1].sys) && claudeCalls[claudeCalls.length - 1].o.tools[0].max_uses === 12, 'Claude gets live web search, no X line');
  // Grok empty: Claude too
  replies = ['']; claudeReplies = [good('Operation Paperclip')];
  console.log = () => {}; r = await W.runNow(); console.log = ol; assert.strictEqual(r.name, 'Operation Paperclip');
  // both down: fails loudly, no silent drop
  replies = [new Error('no XAI_API_KEY'), new Error('no XAI_API_KEY'), new Error('no XAI_API_KEY')]; claudeReplies = [new Error('credits out'), new Error('credits out'), new Error('credits out')]; errs.length = 0;
  console.log = () => {}; r = await W.runNow(); console.log = ol;
  assert(/no XAI_API_KEY/.test(r.skipped) && /credits out/.test(r.skipped)); assert(errs.some((e) => /^woke theory failed: Grok: no XAI_API_KEY; Claude: credits out/.test(e)));
  // S.T.E.P.H.A.N.I.E. can't send: not remembered, so the same theory can come again
  const seenNow = settings.woke_theory_seen;
  sendOk = false; replies = [good('Area 51')]; errs.length = 0;
  r = await W.runNow(); assert(r.skipped && /could not send/.test(r.skipped)); assert.strictEqual(settings.woke_theory_seen, seenNow);
  sendOk = true;
  console.error = oe;

  // 5. scheduled failure gives the day back, retries, and stops at the cap
  settings.woke_theory_state = '{}'; console.error = () => {};
  for (let i = 1; i <= W.MAX_FAILS; i++) {
    replies = ['bad', 'bad', 'bad']; claudeReplies = ['bad', 'bad', 'bad'];
    const ol2 = console.log; console.log = () => {};
    const f = await W.tick({ now: at('18:30', '2026-12-12') });
    console.log = ol2;
    assert.strictEqual(f.fails, i);
  }
  assert.deepStrictEqual(await W.tick({ now: at('18:40', '2026-12-12') }), { quiet: true }, 'stops for the day after the cap');
  console.error = oe;

  // 5b. a restart in the middle of a run no longer loses the day: the claim is "running", not "done"
  {
    const errs2 = []; console.error = (...a) => errs2.push(a.join(' '));
    settings.woke_theory_state = JSON.stringify({ date: '2026-12-15', running: at('18:00', '2026-12-15') });
    assert.deepStrictEqual(await W.tick({ now: at('18:20', '2026-12-15') }), { skipped: 'already on one' }, 'a live run is not doubled');
    replies = [good('Project Sunshine')]; const n = sent.length;
    r = await W.tick({ now: at('18:50', '2026-12-15') });
    assert.strictEqual(r.sent, true, 'a cut-off run is retried'); assert.strictEqual(sent.length, n + 1);
    assert(errs2.some((e) => /^woke theory failed: the run started 50 min ago was cut off/.test(e)), 'and said so');
    console.error = oe;
  }

  // 6. away: nothing sent and the day is NOT used up
  settings.woke_theory_state = '{}'; const sentBefore = sent.length;
  settings.owner_away = JSON.stringify({ all: null, personas: { ara: { since: Date.now() } } });
  replies = [good('Roswell')];
  assert.deepStrictEqual(await W.tick({ now: at('18:30', '2026-12-13') }), { skipped: 'away' }); assert.strictEqual(sent.length, sentBefore);
  assert(!settings.woke_theory_state || !JSON.parse(settings.woke_theory_state).done);
  settings.owner_away = '{}';
  r = await W.tick({ now: at('18:40', '2026-12-13') }); assert.strictEqual(r.sent, true, 'sends once he is back, inside the window');
  // env off
  process.env.WOKE_THEORY = 'off'; assert(/WOKE_THEORY/.test((await W.tick({ now: at('18:30', '2026-12-14') })).skipped)); delete process.env.WOKE_THEORY;

  // 7. [THEORY_TIME]: his own message only, parsed, passed time starts tomorrow
  assert(/18:00/.test(await W.setTimeTag('', '')));
  assert(/only on his own message/.test(await W.setTimeTag('3pm', '')));
  assert(/only on his own message/.test(await W.setTimeTag('3pm', '[SENT ON YOUR OWN — x')));
  assert(/couldn't read/.test(await W.setTimeTag('whenever', 'move it')));
  assert.strictEqual(settings.woke_theory_time, undefined);
  assert(/23:59/.test(await W.setTimeTag('11:59pm', 'send it at 11:59pm')));
  assert.strictEqual(await W.theoryTime(), '23:59');
  settings.woke_theory_time = 'garbage'; assert.strictEqual(await W.theoryTime(), '18:00', 'bad saved value falls back');

  // 8. wiring: switch, away, sentinel, tags, cron, no keyword triggers
  const sw = require('../switches');
  assert(sw.SWITCHES ? sw.SWITCHES.woke_theory : true);
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert(/woke_theory: \[/.test(src('switches.js')));
  assert(/woke_theory: 'ara'/.test(src('away.js')), "A.R.A.'s bot delivers it, so 'I'm busy' to her holds it");
  assert(!/wokeTheory|theory of the day|THEORY_NOW/i.test(src('morningBrief.js')), "not part of A.R.A.'s morning brief");
  assert(/'woke theory'/.test(src('sentinel.js')));
  assert(/schedule\('woke_theory'/.test(src('index.js')) && /startWokeTheoryCron\(\);/.test(src('index.js')));
  const pr = src('personaRuntime.js');
  assert(/name === 'THEORY_NOW' && \['ara', 'woke', 'stephanie'\]/.test(pr) && /name === 'THEORY_TIME' && \['ara', 'woke', 'stephanie'\]/.test(pr));
  assert(/'THEORY_NOW'/.test(pr.match(/const LOOK_STEPS[^\n]*/)[0]), 'THEORY_NOW is a lookup step');
  assert(/depth === 0 \? asked : ''/.test(pr.match(/name === 'THEORY_TIME'[^\n]*/)[0]), 'time changes only on his top-level words');
  console.log('test-woke-theory: ok');
})().catch((e) => { console.error(e); process.exit(1); });
