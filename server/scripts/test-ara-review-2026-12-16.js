// node server/scripts/test-ara-review-2026-12-16.js — worker #465: A.R.A.'s chats Dec 13-16, every fix proven on the real lines.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';

const store = {};
require('../syncStore').getSetting = async (k, d) => (k in store ? store[k] : d);
require('../syncStore').setSetting = async (k, v) => { store[k] = v; };

(async () => {
  // ---- 1. Transcripts: same-creator videos no longer overwrite one note; [TRANSCRIBE: link | note] appends in order ----
  const T = require('../transcribe');
  assert.strictEqual(T.linkId('https://www.instagram.com/share/DkGZBC47h'), 'DkGZBC47h');
  assert.strictEqual(T.linkId('https://www.instagram.com/reel/ABC123xyz/?igsh=zz'), 'ABC123xyz');
  assert.strictEqual(T.linkId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), 'dQw4w9WgXcQ');
  const a = T.noteTitle('Video by 3ddamien', 'https://www.instagram.com/share/DkGZBC47h', 'instagram');
  const b = T.noteTitle('Video by 3ddamien', 'https://www.instagram.com/share/HvSDywj1u', 'instagram');
  assert.notStrictEqual(a, b, 'two videos by one creator get two notes');
  assert.strictEqual(T.noteTitle('My Talk', 'https://youtu.be/dQw4w9WgXcQ', 'youtube'), 'My Talk', 'YouTube titles unchanged');
  assert.strictEqual(T.noteTitle('Clip', 'https://drive.google.com/file/d/abc123456/view', 'drive'), 'Clip', 'Drive titles unchanged');
  const appended = [];
  let slowFirst = true;
  const fakeAppend = async (n, t) => { if (slowFirst) { slowFirst = false; await new Promise((r) => setTimeout(r, 30)); } appended.push(t.split('\n')[0]); return { ok: `added to Drive note: ${n}` }; };
  const fakeRun = (title) => async () => ({ title, kind: 'instagram', total: 30, segments: [{}], text: `[0:00] words of ${title}`, note: { link: 'x' } });
  const [o1, o2] = await Promise.all([
    T.transcribeTag('https://www.instagram.com/share/AAAAA1 | PS2 Style Transcripts', 'ara', { transcribeLink: fakeRun('one'), appendNote: fakeAppend }),
    T.transcribeTag('https://www.instagram.com/share/BBBBB2 | PS2 Style Transcripts', 'ara', { transcribeLink: fakeRun('two'), appendNote: fakeAppend }),
  ]);
  assert.deepStrictEqual(appended.map((l) => /=== (\w+)/.exec(l)[1]), ['one', 'two'], 'appends to one note run one at a time, in order');
  assert(/Also added to the end of the note "PS2 Style Transcripts"/.test(o1) && /Also added/.test(o2));
  const bad = await T.transcribeTag('https://www.instagram.com/share/CCCCC3 | Some Note', 'ara', { transcribeLink: fakeRun('three'), appendNote: async () => { throw new Error('drive down'); } });
  assert(/⚠️ NOT added to "Some Note": drive down/.test(bad), 'a failed append says so');
  const plain = await T.transcribeTag('https://www.instagram.com/share/DDDDD4', 'ara', { transcribeLink: fakeRun('four'), appendNote: async () => { throw new Error('must not be called'); } });
  assert(!/Also added|NOT added/.test(plain), 'no note named = no append');
  assert(/\| note title\]/.test(T.TRANSCRIBE_TOOLS));
  // a batch waits for a free slot instead of failing "two transcriptions are already running"
  T._setRunning(2);
  let freed = false;
  setTimeout(() => { T._setRunning(1); freed = true; }, 60);
  await T.slot(5000, 10);
  assert(freed, 'waited for a slot');
  T._setRunning(2);
  await assert.rejects(T.slot(50, 10), /still running after/, 'a wait that never ends says so');
  T._setRunning(0);

  // ---- 2. Scene mode ----
  const AS = require('../araScene');
  const { scanTags } = (() => { // the runtime's own scanner (not exported): a balanced-bracket copy is enough here
    const TAG_HEAD = /\[([A-Z][A-Z0-9_]*)\s*(:)?/g;
    return { scanTags: (s) => { const out = []; TAG_HEAD.lastIndex = 0; let m; while ((m = TAG_HEAD.exec(s))) { const from = TAG_HEAD.lastIndex; if (!m[2]) { if (s[from] === ']') { out.push({ name: m[1], arg: '', start: m.index, end: from + 1 }); TAG_HEAD.lastIndex = from + 1; } continue; } let d = 0, end = -1; for (let j = from; j < s.length; j++) { if (s[j] === '[') d++; else if (s[j] === ']') { if (!d) { end = j; break; } d--; } } if (end < 0) break; out.push({ name: m[1], arg: s.slice(from, end).trim(), start: m.index, end: end + 1 }); TAG_HEAD.lastIndex = end + 1; } return out; } };
  })();
  const r1 = AS.filterReply('Got it, everything is staged. [RELAY_TO: jarvis | fix the app] [RELAY_TO: rogue | clips] [SAVE_NOTE: X | y]', true, scanTags);
  assert.deepStrictEqual(r1.blocked, ['RELAY_TO', 'RELAY_TO', 'SAVE_NOTE']);
  assert.strictEqual(r1.text, 'Got it, everything is staged.');
  const r2 = AS.filterReply('[SCENE: on | the office scene] Here\'s your coffee. [RELAY_TO: haven | log this]', false, scanTags);
  assert(r2.on && r2.blocked.join() === 'RELAY_TO' && /\[SCENE: on/.test(r2.text), 'turning the scene on drops the rest of that same reply');
  const r3 = AS.filterReply('Back to normal. [SCENE: off] [SAVE_NOTE: A | b]', true, scanTags);
  assert(r3.off && !r3.blocked.length, 'turning it off lets that reply\'s tags run');
  const r4 = AS.filterReply('Saved. [SAVE_NOTE: A | b]', false, scanTags);
  assert(!r4.blocked.length && r4.text === 'Saved. [SAVE_NOTE: A | b]', 'no scene: untouched');
  AS._setDeps({ store: require('../syncStore') });
  assert(/not changed/.test(await AS.tag('on | x', { own: false })), 'only his own message starts a scene');
  assert(/SCENE ON/.test(await AS.tag('on | recording the conquest scene', { own: true, now: 1000 })));
  assert(await AS.active(1000 + 60e3), 'on');
  assert.strictEqual(await AS.active(1000 + AS.IDLE_MS + 1), null, 'quiet 45 min = over');
  assert(/SCENE OFF/.test(await AS.tag('off', { own: true })));
  assert.strictEqual(await AS.active(), null);
  assert(/no mood or drills/.test(AS.BLOCK({ what: 'x' })) && /\[SCENE: on/.test(AS.TOOLS));
  // personaVoice: her own turn reply in a scene skips the script pass
  const pv = require('fs').readFileSync(require('path').join(__dirname, '../personaVoice.js'), 'utf8');
  assert(/const scene = !scripted && !relay && ownTurn \? await require\('\.\/araScene'\)\.active\(\)/.test(pv) && /if \(!scripted && !scene\) text = speakNames\(await araScript/.test(pv));
  const rt = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert(/let owed = inScene\(\) \? \[\]/.test(rt) && /ft\.enabled\(\) && !inScene\(\)/.test(rt) && /eligible: cantEligible && !inScene\(\)/.test(rt), 'scene skips the hand-off, follow-through and rule checks');
  assert(/name === 'SCENE' && persona === 'ara'/.test(rt) && /require\('\.\/araScene'\)\.TOOLS/.test(rt));

  // ---- 3. Her lines that repeat his script are not her promise; a pasted script is never his order ----
  const dg = require('../delegation');
  const { promisedHandoffs, handoffNames } = require('../personas');
  const names = handoffNames();
  const script = '(Mr. Burrus stands at the window.)\nA.R.A.: Here\'s your coffee. The numbers came in.\nMr. Burrus: Look at it.\nA.R.A.: Conquest. Sure, boss. I\'m going to let Haven know you\'re seeing things (As she walks out)\n\nLets record this script, just say all your lines so i can use them in the edit';
  // 3:13 PM her take was "I'm gonna let Haven know you're seeing things." (warned "nothing was sent to H.A.V.E.N."): the scene
  // covers that; a take that repeats his script word for word is dropped by the echo filter even with no scene on.
  assert(promisedHandoffs("Conquest. Sure, boss. I'm gonna let Haven know you're seeing things.", names, 'ara').includes('haven'), 'the 3:13 PM take read as a promise');
  const herLine = "Conquest. Sure, boss. I'm going to let Haven know you're seeing things.";
  assert(promisedHandoffs(herLine, names, 'ara').includes('haven'), 'the old reading: a promise to H.A.V.E.N.');
  assert.deepStrictEqual(promisedHandoffs(dg.withoutEcho(herLine, [script]), names, 'ara'), [], 'her line from his script is not her promise');
  const real = "I'll send it to Haven now so she logs it.";
  assert(promisedHandoffs(dg.withoutEcho(real, [script]), names, 'ara').includes('haven'), 'her own new promise still counts');
  assert.strictEqual(dg.withoutEcho('Ok.', [script]), 'Ok.', 'short lines untouched');
  assert.deepStrictEqual(dg.orderedTo(dg.withoutScript('A.R.A.: Tell Scribe the numbers are in.\nMr. Burrus: Fine.\nJust say your lines.'), names, 'ara').ids, [], 'script dialogue is not his order');
  assert.deepStrictEqual(dg.orderedTo(dg.withoutScript('Tell Scribe to do a different one.'), names, 'ara').ids, ['scribe'], 'a real order still counts');
  assert.deepStrictEqual(dg.orderedTo(dg.withoutScript('Note: tell Scribe to redo it.'), names, 'ara').ids.length, 0 + dg.orderedTo('Note: tell Scribe to redo it.', names, 'ara').ids.length, 'one "Note:" line is not a script');

  // ---- 4. "tell him": the message he replied to names who ----
  const reply = '[HE IS REPLYING TO YOUR MESSAGE from Mon 2:56 PM ET (telegram message 14144): "Scribe wrote a new version modeled from the 3ddamien transcripts". What he says next is about THAT message, not whatever came in after it.]\nNo more numbers. Tell him to do a different one.';
  assert.strictEqual(dg.pronounTarget(reply, '', names, 'ara'), 'scribe');
  assert.strictEqual(dg.pronounTarget('Tell him to do it.', 'S.A.G.E. found it and Scribe wrote it.', names, 'ara'), '', 'two named = unsure');
  assert.strictEqual(dg.pronounTarget('Tell him to do it.', 'Scribe has it.', names, 'ara'), 'scribe', 'her last reply when no reply-to');
  assert.strictEqual(dg.pronounTarget('Tell him to do it.', 'Here you go.', names, 'ara'), '', 'none named → caller falls back');
  assert(/o\.pronoun && !\(sink\.relayed && sink\.relayed\.size\)/.test(rt) && /dg\.pronounTarget\(userText/.test(rt));

  // ---- 5. Claim check: "already saved" is state; an honest "no note was saved" gets no warning ----
  const cc = require('../claimCheck');
  assert.deepStrictEqual(cc.detect("No. Sage's full research on the Instagram algorithm from today is already saved in Drive under those two note titles."), []);
  assert.deepStrictEqual(cc.detect("It's already saved in your notes."), []);
  assert.strictEqual(cc.detect("I've saved it to your Drive.").length, 1, 'a first-person save is still a claim');
  assert.strictEqual(cc.detect('I already saved it in Drive.').length, 1);
  assert.strictEqual(cc.detect("I'm saving it to Drive right now.").length, 1);
  assert.strictEqual(cc.detect('That fix is already live.').length, 0, 'old state rule kept');
  assert.strictEqual(cc.claimsNoteSaved('Scribe wrote a new version with your line included. No Drive note was actually saved.'), false);
  assert.strictEqual(cc.claimsNoteSaved("Sage's research is already saved in Drive under those two note titles."), false);
  assert.strictEqual(cc.claimsNoteSaved('Saved it as a note: Script v3.'), true);
  assert.strictEqual(cc.claimsNoteSaved('Created the note for you.'), true);
  assert.strictEqual(cc.claimsNoteSaved('Want me to save it as a note?'), false);
  assert.strictEqual(cc.claimsNoteSaved('He said "I saved the note" earlier.'), false, 'quoted words are not her claim');
  assert.strictEqual(cc.claimsNoteSaved('Saved the note, no changes needed.'), true, 'a "no" after the save does not cancel it');
  assert.strictEqual(cc.detect("It's already saved.").length, 1, 'a bare "already saved" with no place named is still a claim');
  assert(/scene mode: nothing was sent or saved/.test(rt), 'held actions are told, never silent');
  assert(/const ventureOut = replay \|\| sceneNow \? ''/.test(rt), 'no venture card from a scene line');

  // ---- 6. Rules: take-backs, junk, and what A.R.A. carries ----
  const P = require('../ownerProfile');
  const hereWeGo = "- [ara] When saying 'here we go', sound sarcastic and annoyed and say nothing else. (2026-12-15)";
  const prof = [hereWeGo, '- [all] Say exactly what', '- [all] [scribe]', '- [jarvis] Empire City phone Contacts only include personas (2026-12-13)', '- [all] Keep it short (2026-11-26)', '- [ara] Check his calendar first (2026-11-21)', '- [all] Session resets every night at midnight Eastern, and also after an hour of no talking 2026-11-21'].join('\n');
  const n = P.normalize('', prof);
  assert(!n.includes('here we go') && !/Say exactly what$/m.test(n) && !/\[scribe\]$/m.test(n) && !/after an hour of no talking/.test(n), 'taken back / junk lines dropped');
  const ara = P.linesFor(n, 'ara');
  assert(/Keep it short/.test(ara) && /Check his calendar/.test(ara) && !/Empire City/.test(ara), "A.R.A. gets [all] + her own, not J.A.R.V.I.S.'s");
  assert(/Empire City/.test(P.linesFor(n, 'jarvis')));
  const m1 = P.matchRules('here we go sound sarcastic annoyed', [hereWeGo, '- [all] Keep it short'].join('\n'));
  assert.strictEqual(m1.length, 1);
  assert.strictEqual(P.matchRules('short', '- [all] Keep it short\n- [all] Short answers first').length, 0, 'one word never picks a rule');
  assert.strictEqual(P.matchRules('keep answers short', '- [all] Keep answers short (2026-11-26)\n- [all] Keep answers short and plain').length, 2, 'two equal matches are both returned (dropRule then removes nothing)');
  assert.strictEqual(P.matchRules(P.PINNED[0], P.PINNED.join('\n')).length, 0, 'pinned lines are never matched for removal');
  assert(/nothing removed — only his own message/.test(await P.dropRule('here we go', { asked: '[SENT ON YOUR OWN — x] hi' })));
  assert(/name === 'DROP_RULE' && arg/.test(rt) && /\[DROP_RULE: words from the rule\]/.test(P.SET_RULE_TOOLS));
  // the app's copy keeps A.R.A. to [all] + her own too
  const app = require('fs').readFileSync(require('path').join(__dirname, '../../src/services/aiService.js'), 'utf8');
  assert(/if\(!id\|\|id==='jarvis'\)return all/.test(app));
  // the standing-rule saver knows a take direction is not a rule
  assert(/directing a take, not a rule/.test(require('fs').readFileSync(require('path').join(__dirname, '../standingRule.js'), 'utf8')));

  // ---- 7. Drill: no reminder / telling-off while he is talking with S.T.E.P.H.A.N.I.E. ----
  const q = require('../stephanieQuiz');
  const qs = [{ a: 14, b: 4, answer: 56 }, { a: 17, b: 9, answer: 153 }, { a: 16, b: 7, answer: 112 }, { a: 11, b: 4, answer: 44 }, { a: 9, b: 44, answer: 396 }];
  const setAt = Date.parse('2026-12-15T13:00:00Z'); // 8 AM ET
  const now = new Date('2026-12-15T15:30:00Z'); // 10:30 AM ET
  let escalated = 0, sentN = 0;
  store.steph_quiz_on = '1';
  store.steph_quiz = JSON.stringify({ at: setAt, level: 1, questions: qs, graded: null, reminders: 3 });
  q._setDeps({ send: async () => { sentN++; }, escalate: async () => { escalated++; }, lesson: async () => null, lastHeard: async () => now.getTime() - 5 * 60e3 });
  const out = await q.tick({ now });
  assert(/he is in her chat right now/.test(out.skipped || ''), JSON.stringify(out));
  assert.strictEqual(escalated, 0);
  q._setDeps({ send: async () => { sentN++; }, escalate: async () => { escalated++; }, lesson: async () => null, lastHeard: async () => now.getTime() - 3 * 3600e3 });
  assert.deepStrictEqual(await q.tick({ now }), { escalated: true }, 'quiet for hours: the hand-off still happens');
  store.steph_quiz = JSON.stringify({ at: setAt, level: 1, questions: qs, graded: null, reminders: 0 });
  q._setDeps({ send: async () => { sentN++; }, escalate: async () => { escalated++; }, lesson: async () => null, lastHeard: async () => setAt - 60e3 });
  assert.deepStrictEqual(await q.tick({ now }), { reminded: 1 }, 'a message from BEFORE the set does not hold the reminder');

  console.log('ara review 2026-12-16: all passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
