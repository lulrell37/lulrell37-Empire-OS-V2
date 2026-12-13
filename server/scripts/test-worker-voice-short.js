// node server/scripts/test-worker-voice-short.js — the voice note on a finished job says only the essentials
// (owner, 2026-12-13 1:49 PM ET: "cut the voice down to only the important stuff. What you did, what was wrong,
// what was fixed… we wasting credits, you reading the whole thing"). It replaces the 2026-12-05 whole-report voicing:
// lead line, what was wrong, what I did, what's needed from him, live or push — about a minute (VOICE_MAX), never
// test counts, files, branches, commits, links, Drive folders or the what-can-go-wrong list. The text is unchanged.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LONG = `DONE
ROOT CAUSE
The group chat sent every hand-off twice because server/groupChat.js called post() in both relayToPersona and remember (line 212), see commit abcdef1234.

WHAT I DID
- Removed the second post() call so each hand-off goes out once.
- Added a guard so a retry can't double-post.

TESTED
- node server/scripts/test-group-chat.js: 41 of 41 pass.
- All 212 tests pass on the combined branch worker/7-group.

FILES CHANGED
- server/groupChat.js
- server/scripts/test-group-chat.js

WHAT CAN GO WRONG
- ${'A long explanation of edge cases that nobody needs read aloud. '.repeat(30)}
Rounds run: 2; the final round found nothing new.

NEEDS YOUR OK
- Nothing.

REPLAY: ara | hello | it answers once`;
const BANNED = /https?:|github|docs\.google|server\/|worker\/|abcdef|\.js\b|REPLAY|Rounds run|#\d|41 of 41|212 tests|edge cases|What can go wrong|Files changed|Drive folder|branch|commit/i;

(async () => {
  assert.strictEqual(W.VOICE_MAX, 1000, 'about one minute of speech');

  // ---- 1. a long report through the real report path: voice = the same short parts the text uses ----
  const told = [], voiced = [], notes = [];
  const base = { tell: async (t, o) => told.push({ t, o }), voice: async (s, o) => voiced.push({ s, o }), gh: async () => ({}), repo: () => ({ owner: 'o', repo: 'r' }), saveNote: async (title, body) => { notes.push({ title, body }); return { link: 'https://docs.google.com/d/n1' }; } };
  const summary = 'WRONG: Every hand-off in the group chat showed up twice.\nDID: I made each one go out once and added a check so it can\'t double up. All 41 of 41 tests pass.\nNEEDS: nothing';
  W._setDeps({ ...base, summarize: async () => summary });
  const now = Date.now();
  const w = { id: '7', kind: 'code', title: 'Group chat double posts', status: 'done', createdAt: now - 600e3, startedAt: now - 600e3, endedAt: now, result: LONG, pushed: 'pushed worker/7-group', branch: 'worker/7-group', issueUrl: 'https://github.com/o/r/issues/7', uploads: { folder: 'https://drive.google.com/drive/folders/f1', files: [{ name: 'shot.png', link: 'https://drive.google.com/file/d/1' }] } };
  W._report(w); await sleep(60);
  assert.strictEqual(voiced.length, 1, 'one voice note'); assert.strictEqual(told.length, 1, 'one text');
  const sp = voiced[0].s, t = told[0].t;
  assert.match(sp, /^I've finished Group chat double posts\./);
  assert.match(sp, /What was wrong: Every hand-off in the group chat showed up twice\./);
  assert.match(sp, /What I did: I made each one go out once/);
  assert.match(sp, /It is not live yet\. Say push to ship it\.$/);
  assert.ok(!BANNED.test(sp), 'essentials only: ' + sp);
  assert.ok(!/What I need from you/.test(sp), '"nothing" needed is left out');
  assert.ok(!/The rest is in the written report/.test(sp), 'no padding when nothing was cut');
  assert.ok(sp.length < 400, 'short: ' + sp.length);
  // the written text is exactly as before (plain report, live line, Drive files, full-report link)
  assert.match(t, /^✅ I've finished — "Group chat double posts" \(code, 10 min\)\n\nWhat was wrong: Every hand-off/);
  assert.match(t, /Is it live\? Not yet\. Say "push" and I'll ship it\./);
  assert.match(t, /Files in your Drive \(1\) — folder: https:\/\/drive\.google\.com/);
  assert.match(t, /Full report: https:\/\/github\.com\/o\/r\/issues\/7$/);

  // ---- 2. no model answer: the voice reads the report's own sections, never the raw body ----
  voiced.length = 0; told.length = 0;
  W._setDeps({ ...base, summarize: async () => { throw new Error('down'); } });
  const re = console.error; console.error = () => {};
  W._report({ ...w, id: '8' }); await sleep(60);
  console.error = re;
  const sp2 = voiced[0].s;
  assert.match(sp2, /What was wrong: The group chat sent every hand-off twice/);
  assert.match(sp2, /What I did: Removed the second post/);
  assert.match(sp2, /Say push to ship it\.$/);
  assert.ok(!BANNED.test(sp2), 'fallback is essentials only: ' + sp2);

  // ---- 3. statuses: failed, needs you, partly done, cut off, ARA's own job, research ----
  const R = (x) => W.spokenReport({ id: '1', title: 'Fix thing', kind: 'code', ...x });
  assert.strictEqual(R({ status: 'failed', result: 'FAILED\nIt crashed: no key.' }), "I couldn't finish Fix thing. It crashed: no key. Nothing from it went live. Tell me if you want me to try again.");
  assert.match(R({ status: 'needs_you', result: 'Which account should I use?' }), /^I need you on Fix thing\. Which account should I use\? I am waiting on you\.$/);
  const partly = R({ status: 'done', partial: true, pushed: 'pushed worker/1-x', result: LONG.replace(/^DONE/, 'PARTLY DONE').replace('- Nothing.', '- Your OK on the trading change.') });
  assert.match(partly, /^I'm partly done with Fix thing\./); assert.match(partly, /What I need from you: Your OK on the trading change\./); assert.match(partly, /Say push to ship it\.$/);
  assert.ok(!BANNED.test(partly), partly);
  const cut = R({ status: 'needs_you', partial: true, noVerdict: true, pushed: 'pushed x', result: 'Halfway through the change.' });
  assert.match(cut, /stopped part-way/); assert.match(cut, /cut off before it finished, so it is not live/); assert.ok(!/Say push/.test(cut));
  assert.match(R({ status: 'done', shipped: true, result: 'DONE\nAll good.' }), /It is live\.$/);
  assert.match(R({ status: 'done', pushed: 'no commits', result: 'DONE\nNothing needed changing.' }), /nothing to ship\.$/);
  assert.strictEqual(W.spokenReport({ id: '2', title: 'Look it up', kind: 'browse', status: 'done', result: 'The account email is on the page.' }), "I've finished Look it up. The account email is on the page.");
  assert.match(W.spokenReport({ title: 'J.A.R.V.I.S. fix', kind: 'code', status: 'done', result: 'DONE\nok' }), /Jarvis fix/, 'speakNames');
  // her own job: the voice still goes to her bot
  voiced.length = 0; W._setDeps({ ...base, summarize: async () => summary });
  W._report({ ...w, id: '9', owner: 'ara' }); await sleep(60);
  assert.strictEqual(voiced[0].o, 'ara');

  // ---- 4. the cap: a huge report is cut at a sentence end, the live/push line survives, the note only when cut ----
  const huge = R({ status: 'done', pushed: 'pushed worker/1-x', result: 'DONE\n' + 'I rebuilt another part of the voice path today. '.repeat(400) });
  assert.ok(huge.length <= W.VOICE_MAX, 'capped: ' + huge.length);
  assert.match(huge, /part of the voice path today\.(?: The rest is in the written report\.)? It is not live yet\. Say push to ship it\.$/);
  const bigParts = W.spokenReport({ id: '3', title: 'T', kind: 'code', status: 'done', pushed: 'pushed x', result: 'DONE\nx' }, { wrong: 'A thing broke in a long way. '.repeat(50), did: 'I fixed it in a long way. '.repeat(50), needs: 'Your call on the price. '.repeat(20) });
  assert.ok(bigParts.length <= W.VOICE_MAX, 'model parts capped too: ' + bigParts.length);
  assert.match(bigParts, /What was wrong: .*What I did: .*What I need from you: .*Say push to ship it\.$/);
  const longTitle = R({ title: 'A very long title '.repeat(20), status: 'done', result: 'DONE\nok' });
  assert.ok(longTitle.length < 200, 'a long title never eats the voice: ' + longTitle.length);
  assert.strictEqual(W.fitSpoken('Short one.'), 'Short one.', 'no padding when nothing was cut');
  assert.match(W.fitSpoken('One sentence here. '.repeat(100)), /here\. The rest is in the written report\.$/);
  assert.ok(W.fitSpoken('One sentence here. '.repeat(100)).length <= W.VOICE_MAX);

  // ---- 5. what must NOT be dropped: ordinary prose that only looks like noise ----
  assert.match(R({ status: 'done', result: 'DONE\nI tested the voice on three reports and it sounded right.' }), /tested the voice on three reports/);
  assert.match(R({ status: 'done', result: 'DONE\nPass/fail ratio was 3 to 1, version 2.5.' }), /Pass\/fail ratio was 3 to 1, version 2\.5\./);
  assert.match(R({ status: 'done', result: 'DONE\nGold moved $40 in 10 minutes at 8:30.' }), /Gold moved \$40 in 10 minutes at 8:30\./);
  // a DID that is only noise is still said (names removed), never dropped whole
  const noiseDid = W.spokenReport({ id: '4', title: 'T', kind: 'code', status: 'done', result: 'DONE\nx' }, { wrong: 'It broke.', did: 'Committed the fix on branch worker/4-x.', needs: 'nothing' });
  assert.match(noiseDid, /What I did: Committed the fix on branch\./); assert.ok(!/worker\//.test(noiseDid));
  // heading-like short sentences from the model are kept (they're real content)
  assert.match(W.spokenReport({ id: '5', title: 'T', kind: 'code', status: 'done', result: 'DONE\nx' }, { wrong: 'It broke.', did: 'I fixed it.', needs: 'nothing' }), /What was wrong: It broke\. What I did: I fixed it\./);

  // ---- 6. research: title + 2-3 key findings with their numbers, nothing else ----
  const brief = '# Gold outlook\n\n## Key findings\n- Gold is trading near $3,560 after the Fed held rates.\n- Retail demand is flat this quarter and nobody expects much change.\n- Analysts see a range of $3,400 to $3,800 into January.\n- Central banks bought 290 tonnes in Q3, a record.\n- ' + 'More background detail about the gold market history. '.repeat(30) + '\n\nSources:\n- https://example.com/a';
  const rs = W.spokenResearch({ title: 'Gold outlook', status: 'done', noteLink: 'https://docs.google.com/x', result: brief });
  assert.match(rs, /^Research done: Gold outlook\. Gold is trading near \$3,560/);
  assert.match(rs, /\$3,400 to \$3,800/); assert.match(rs, /290 tonnes/);
  assert.ok(!/Retail demand|background detail|https|Sources|Key findings/.test(rs), 'only the key findings: ' + rs);
  assert.match(rs, /The full brief is saved in your Drive\.$/);
  assert.ok(rs.length <= W.VOICE_MAX, rs.length);
  assert.match(W.spokenResearch({ title: 'Gold', status: 'failed', result: '' }), /didn't finish/);
  const rsHuge = W.spokenResearch({ title: 'X', status: 'done', result: ('A finding with the number 42 that matters a great deal to the outcome here. ').repeat(3).slice(0, -1) + ' ' + 'Long sentence with no stop '.repeat(200) });
  assert.ok(rsHuge.length <= W.VOICE_MAX, 'research capped: ' + rsHuge.length);

  // ---- 7. ship / conflict notes: same cap, no padding when short ----
  const note = W._spokenNote('🔧 Ship stopped.\n\n' + 'Another full sentence here. '.repeat(100) + '\nBatch: worker/1-a');
  assert.ok(note.length <= W.VOICE_MAX && /The rest is in the written report\.$/.test(note) && !/worker\//.test(note), note.length);
  assert.ok(!/The rest/.test(W._spokenNote('✅ Shipped. Redeploying now.')));

  console.log('test-worker-voice-short: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
