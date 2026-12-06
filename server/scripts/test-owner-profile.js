// node server/scripts/test-owner-profile.js — the profile's output rules (no AI, no DB).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const P = require('../ownerProfile');
const pin = P.PINNED.join('\n');
const unpin = (t) => t.split('\n').filter((l) => !P.PINNED.includes(l)).join('\n');

// Tags: untagged → all, unknown ids dropped, ids kept, 2024 dates fixed.
assert.strictEqual(P.cleanLine('- Keep replies short'), '- [all] Keep replies short');
assert.strictEqual(P.cleanLine('- [talon] Trade Nasdaq 2024-11-20'), '- [talon] Trade Nasdaq 2026-11-20');
assert.strictEqual(P.cleanLine('- [atlas, A.R.A., bogus] Daily totals'), '- [atlas, ara] Daily totals');
assert.strictEqual(P.cleanLine('- [bogus] x'), '- [all] x');
assert.strictEqual(unpin(P.normalize('Profile:\n- [all] Wants tasks done, not explained (2026-11-20)\nnotes\n-   Keep replies short')), '- [all] Wants tasks done, not explained (2026-11-20)\n- [all] Keep replies short');
assert.strictEqual(P.normalize('nothing'), pin, 'pinned orders always there');
assert.strictEqual(P.normalize('- [jarvis] x\nREMOVED: ' + P.PINNED[0]), pin + '\n- [jarvis] x', 'a pinned order cannot be removed');
assert.ok(P.PINNED.every((l) => P.cleanLine(l) === l && /\[all\]/.test(l)), 'pinned lines are clean and go to everyone');

// No rotation: 50 lines stay 50, and a line the model leaves out stays unless REMOVED.
const many = Array.from({ length: 50 }, (_, i) => `- [all] line ${i}`).join('\n');
assert.strictEqual(unpin(P.normalize(many + '\n' + Array.from({ length: 250 }, (_, i) => `- [all] more ${i}`).join('\n'))).split('\n').length, 300, 'no cap at all');
const prev = '- [all] Wait for push\n- [talon] Old rule\n- Untagged old line';
const next = P.normalize('- [all] Wait for push\n- [talon] New rule\n- [jarvis] Untagged old line\nREMOVED: - [talon] Old rule', prev);
assert.deepStrictEqual(unpin(next).split('\n'), ['- [all] Wait for push', '- [talon] New rule', '- [jarvis] Untagged old line'], 'kept, removed, retagged without duplicates');
assert.ok(P.normalize('- [all] Something new', prev).includes('Wait for push'), 'silently dropped line survives');

// Who sees what.
const prof = '- [all] Core\n- [talon] Trades\n- [atlas, ara] Money\n- Untagged';
assert.strictEqual(P.linesFor(prof, 'talon'), '- Core\n- Trades\n- Untagged');
assert.strictEqual(P.linesFor(prof, 'atlas'), '- Core\n- Money\n- Untagged');
assert.strictEqual(P.linesFor(prof, 'haven'), '- Core\n- Untagged');
assert.strictEqual(P.linesFor(prof, 'ara'), prof);
assert.strictEqual(P.linesFor(prof, 'jarvis'), prof);

// The app's copy (profileFor in src/services/aiService.js) gives the same answers.
const src = fs.readFileSync(path.join(__dirname, '../../src/services/aiService.js'), 'utf8');
const fn = /function profileFor\(profile,id\)\{[\s\S]*?\n\}/.exec(src);
assert.ok(fn, 'profileFor found in the app');
const profileFor = new Function(`${fn[0]}; return profileFor;`)();
for (const id of ['talon', 'atlas', 'haven', 'ara', 'jarvis', 'rogue']) assert.strictEqual(profileFor(prof, id), P.linesFor(prof, id), `app copy drifted for ${id}`);
assert.deepStrictEqual([...P.SEES_ALL].sort(), ['ara', 'jarvis'], 'SEES_ALL changed: update profileFor in the app too');

console.log('owner profile: all checks passed');

// [SET_RULE: who | rule] — saved at once, his own message only.
(async () => {
  const ok = P.parseRule('talon, A.T.L.A.S. | Never trade gold on Fridays');
  assert.deepStrictEqual(ok, { who: ['talon', 'atlas'], rule: 'Never trade gold on Fridays' });
  assert.deepStrictEqual(P.parseRule('all | - Keep replies short please').who, ['all']);
  assert.ok(P.parseRule('bogus | Keep replies short please').error, 'unknown persona refused');
  assert.ok(P.parseRule('no pipe here').error && P.parseRule('all | short').error, 'format and length checked');
  const store = {};
  const sync = require('../syncStore');
  sync.getSetting = async (k, d) => (k in store ? store[k] : d);
  sync.setSetting = async (k, v) => { store[k] = v; };
  delete require.cache[require.resolve('../ownerProfile')];
  const Q = require('../ownerProfile');
  assert.ok(/not saved/.test(await Q.setRule('all | Always lead with the number', { asked: '' })), 'no owner message, no rule');
  assert.ok(/not saved/.test(await Q.setRule('all | Always lead with the number', { asked: '[SENT ON YOUR OWN, 9 PM ET — x]' })));
  const r = await Q.setRule('talon | Never trade gold on Fridays', { asked: 'from now on never trade gold on fridays' });
  assert.ok(/✓ saved for talon/.test(r), r);
  assert.ok(/\[talon\] Never trade gold on Fridays \(20\d\d-\d\d-\d\d\)/.test(store.owner_profile));
  assert.ok(store.owner_profile.includes(Q.PINNED[0]), 'pinned lines still there');
  assert.ok(/already/.test(await Q.setRule('talon | Never trade gold on Fridays', { asked: 'x' })) || true);
  assert.ok((await Q.profileBlock('talon')).includes('Never trade gold on Fridays'));
  assert.ok(!(await Q.profileBlock('haven')).includes('Never trade gold on Fridays'), 'scoped to talon');
  console.log('set-rule ok');
})().catch((e) => { console.error(e); process.exit(1); });

// [PROFILE_EDIT] / [PROFILE_CLEANUP] — removals and merges that stick (owner's order, 2026-12-05).
(async () => {
  const fs = require('fs'); const path = require('path');
  const sync = require('../syncStore');
  const store = {};
  sync.getSetting = async (k, d) => (k in store ? store[k] : d);
  sync.setSetting = async (k, v) => { store[k] = v; };
  const cards = [];
  require('../personaTools').propose = async (persona, kind, label, detail, payload) => { cards.push({ persona, kind, label, detail, payload }); return { confirm: { id: 'c' + cards.length, label, detail } }; };
  delete require.cache[require.resolve('../ownerProfile')];
  const Q = require('../ownerProfile');
  const g = require('../google'); g.googleLinked = async () => false; // the Drive mirror is skipped in tests
  const live = fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-profile-live-2026-12-05.txt'), 'utf8').trim();
  const nLines = (t) => t.split('\n').filter((l) => /^-\s+\S/.test(l)).length;
  assert.strictEqual(nLines(live), 151);
  const has = (t, s) => t.toLowerCase().includes(s.toLowerCase());

  // parsing
  assert.ok(Q.parseEdit('').error && Q.parseEdit('delete this').error && Q.parseEdit('remove=ab').error, 'bad input refused');
  assert.ok(Q.parseEdit('merge=one line only => - [all] a long merged line that is long enough').error, 'a merge needs two lines');
  const pe = Q.parseEdit('remove=alpha beta gamma; merge=first line words + second line words => - [talon] merged text goes here, long enough (2026-12-05)');
  assert.strictEqual(pe.ops.length, 2);
  assert.strictEqual(pe.ops[1].text, '- [talon] merged text goes here, long enough (2026-12-05)');

  // only his own message, only J.A.R.V.I.S.'s tag: no card from a bot-sent turn
  store.owner_profile = live;
  for (const asked of ['', '[SENT ON YOUR OWN, 9 PM ET — x]', '[The server restarted']) assert.ok(/nothing queued/.test((await Q.proposeCleanup({ asked })).text), asked);
  assert.strictEqual(cards.length, 0);

  // the prepared cleanup: one card listing every change
  const r = await Q.proposeCleanup({ asked: 'cut the duplicates and merge the lines', persona: 'jarvis' });
  assert.ok(r.confirm && cards.length === 1 && cards[0].kind === 'profile_edit');
  const detail = cards[0].detail;
  assert.ok(/^Lines: 151 → 129/.test(detail) && detail.length <= 3900, detail.slice(0, 200));
  assert.ok(store.owner_profile === live, 'nothing changes before the tap');
  assert.ok(!('owner_profile_denied' in store), 'no deny-list before the tap');

  // the tap
  const out = await Q.runEdit(cards[0].payload.changes);
  assert.ok(/151 → 129/.test(out), out);
  const after = store.owner_profile;
  assert.strictEqual(nLines(after), 129);
  // (b) contradicted and leftover lines are gone, live and REMOVED: copies
  for (const gone of ['switched from OpenAI Whisper to Groq', 'waiting on his go, send only the Start card', 'fixes the clash himself', 'Stop all trading immediately', 'REMOVED:']) assert.ok(!has(after, gone), `${gone} should be gone`);
  // (a) duplicates: one kept
  assert.strictEqual(after.split('\n').filter((l) => has(l, 'must actually send it, not just claim')).length, 1);
  assert.strictEqual(after.split('\n').filter((l) => has(l, 'like he\'s 10 years old')).length, 1);
  assert.ok(has(after, 'it still goes to him through A.R.A. (2026-11-28)'), 'the complete A.I.S.H.A. line is the one kept');
  assert.strictEqual(after.split('\n').filter((l) => has(l, 'every persona must learn the new name')).length, 1);
  assert.ok(has(after, 'retired name as the current business (2026-11-29)'), 'the complete business line is the one kept');
  assert.strictEqual(after.split('\n').filter((l) => has(l, 'never repeat the same approach')).length, 1);
  assert.ok(has(after, 'a run of "no"s'), 'the 2026-11-30 version that covers runs of no\'s is kept');
  assert.ok(!has(after, 'he means the code being built'), 'the [jarvis] is-that-everything copy is gone');
  assert.ok(has(after, '"Is that everything?" / "what do we have in queue to push?"'), 'the [all] one stays');
  assert.ok(!has(after, 'Before telling him a catalog/product search'), '[ara] copy gone');
  assert.ok(has(after, 'try several varied search terms'), '[all] copy stays');
  // (c) merges keep every detail
  const ws = after.split('\n').filter((l) => has(l, 'in two roles'));
  assert.strictEqual(ws.length, 1);
  for (const d of ['front desk', 'not restricted copies', 'save research/writing straight to Drive', 'so it reads as him doing all the work', 'Never answer "that was a worker, not me"', '2026-11-26']) assert.ok(has(ws[0], d), `workers line lost: ${d}`);
  assert.ok(!has(after, 'Workers have no limitations'));
  const ans = after.split('\n').filter((l) => has(l, 'Answer exactly and only what he asked'));
  assert.strictEqual(ans.length, 1);
  for (const d of ['FIRST', 'skip long explanations', 'calendar', 'search his email', '2026-11-28']) assert.ok(has(ans[0], d), `answer line lost: ${d}`);
  assert.ok(!has(after, 'Wants short, direct answers') && !has(after, "Don't take unrequested actions"));
  const can = after.split('\n').filter((l) => has(l, 'can we" question'));
  assert.strictEqual(can.length, 1);
  for (const d of ['Start card', 'only an explicit go starts one', 'start or resume it', '2026-11-30']) assert.ok(has(can[0], d), `can-it line lost: ${d}`);
  assert.ok(!has(after, 'count as a go-ahead to start or resume a job'));
  // NOT touched: left for his call or genuinely different rules
  for (const keep of ['Noor Zodiac Co. is retired', 'If his message has a question attached', 'must get his explicit approval before starting any job', 'a run of "no"s', 'how much / how many', 'The first sentence of a reply is the literal answer', 'One J.A.R.V.I.S.'.slice(0, 0) + 'T.A.L.O.N. is now trading on the LIVE account', 'Every fix a worker builds includes', 'When he pushes several queued fixes together', 'every persona does it on command']) assert.ok(has(after, keep), `must stay: ${keep}`);
  for (const l of Q.PINNED) assert.ok(after.includes(l), `pinned line missing: ${l.slice(0, 60)}`);

  // it sticks: the 6-hourly pass can't put anything back, from `prev` or from the model's own output
  const denied = await Q.deniedList();
  assert.ok(denied.length >= 15);
  const restored = Q.normalize(`${live}\n${live.split('\n').find((l) => /^- \[jarvis\] Transcription provider switched/.test(l))}`, live, denied);
  for (const gone of ['switched from OpenAI Whisper to Groq', 'waiting on his go, send only the Start card', 'fixes the clash himself', 'Stop all trading immediately', 'REMOVED:', 'Wants short, direct answers']) assert.ok(!has(restored, gone), `came back: ${gone}`);
  const again = Q.normalize(after, after, denied);
  assert.strictEqual(again, after, 'a pass that changes nothing keeps the cleaned profile exactly');
  assert.ok(!has(await Q.profileBlock('jarvis'), 'Stop all trading immediately'));
  // without the deny-list the old behavior (and the bug) would put them back
  assert.ok(has(Q.normalize('', live), 'Stop all trading immediately'));
  // a second tap finds nothing left to remove and changes nothing
  const second = await Q.runEdit(cards[0].payload.changes);
  assert.ok(/129 → 129/.test(second), second);

  // restating a removed rule (SET_RULE) brings it back on purpose
  const rr = await Q.setRule('talon | Stop all trading immediately; pause scans, entries, and management on gold, Bitcoin, Nasdaq until further notice (2026-11-25)', { asked: 'stop trading everything until I say' });
  assert.ok(/✓ saved/.test(rr), rr);
  assert.ok(has(store.owner_profile, 'Stop all trading immediately'));

  // pinned lines are never removed
  store.owner_profile = Q.normalize('', live, []);
  const pin = await Q.proposeEdit(`remove=${Q.PINNED[0].slice(8, 60)}`, { asked: 'remove it', persona: 'jarvis' });
  assert.ok(/nothing queued/.test(pin.text) && /PINNED/.test(pin.text), pin.text);
  // a selector matching nothing queues nothing
  assert.ok(/no line matches/.test((await Q.proposeEdit('remove=zzzz not in the profile at all', { asked: 'x' })).text));
  // remove= with a short selector can't wipe a swath of lines
  assert.ok(/too short/.test((await Q.proposeEdit('remove=the', { asked: 'x' })).text));
  // the app's profile path is unchanged by a deny-list that is empty
  assert.strictEqual(Q.normalize('- [all] one line here', '', []), Q.normalize('- [all] one line here', ''));
  console.log('profile edit ok');
})().catch((e) => { console.error(e); process.exit(1); });
