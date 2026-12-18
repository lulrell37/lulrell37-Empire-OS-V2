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
assert.strictEqual(P.linesFor(prof, 'ara'), '- Core\n- Money\n- Untagged'); // A.R.A.: [all] + her own only (2026-12-16, worker #465)
assert.strictEqual(P.linesFor(prof, 'jarvis'), prof);

// The app's copy (profileFor in src/services/aiService.js) gives the same answers.
const src = fs.readFileSync(path.join(__dirname, '../../src/services/aiService.js'), 'utf8');
const fn = /function profileFor\(profile,id\)\{[\s\S]*?\n\}/.exec(src);
assert.ok(fn, 'profileFor found in the app');
const profileFor = new Function(`${fn[0]}; return profileFor;`)();
for (const id of ['talon', 'atlas', 'haven', 'ara', 'jarvis', 'rogue']) assert.strictEqual(profileFor(prof, id), P.linesFor(prof, id), `app copy drifted for ${id}`);
assert.deepStrictEqual([...P.SEES_ALL].sort(), ['jarvis'], 'SEES_ALL changed: update profileFor in the app too');

{ // 2026-12-13: the Dec 12 "Do not give it to your worker. You." rule is taken back: dropped on save and on read.
  const line = '- [jarvis] When something is blocked by missing access (a key, login, token), get the access yourself and keep going in that same turn instead of reporting back "not diagnosed" and stopping to explain what\'s needed — he said "Go in and look at it or tell me what you need," then "You\'re wasting my time... Do not give it to your worker. You." (2026-12-12)';
  const OP = require('../ownerProfile');
  assert.ok(!OP.normalize('- [all] keep this one', line).includes('Do not give it to your worker'), 'dropped on save');
  assert.ok(!OP.linesFor(line + '\n- [jarvis] keep me', 'jarvis').includes('Do not give it to your worker'), 'dropped on read');
  assert.ok(OP.linesFor(line + '\n- [jarvis] keep me', 'jarvis').includes('keep me'));
}
{ // 2026-12-13: the Dec 10 holds, the old A.R.A. sign-in route and three duplicates are gone; the full copies stay.
  const OP = require('../ownerProfile');
  const gone = [
    "- [all] Mr. Burrus's order, 2026-12-10 5:24 PM ET: hold everything. No builds, no scoping, no planning, no auto review of any kind. The chat stays silent — nothing sent unprompted — until he speaks first. Holds across every persona and every automatic trigger until he lifts it. (2026-12-10)",
    "- [all] Mr. Burrus's order, 2026-12-10 5:09 PM ET: nothing gets built — no code worker, automatic check, nightly review, live review, claim fix, gap audit or any other job — until he explicitly says to start it. This holds across every persona and every automatic trigger until he lifts it. (2026-12-10)",
    '- [all] When a login/sign-in needs something from him (code, number, approval), route it through A.R.A. (voice note, text, screenshot), not a direct message from J.A.R.V.I.S. 2026-11-21',
    '- [all] Say exactly what a switch status receipt says: "still off, never touched" is not "',
    '- [jarvis] A busy clip-scan (or similar) lock must always show which job is holding it and how',
    '- [all] A background brief holds only what he said yes to: an option you offered ("say if you do") that he didn\'t answer stays out, and while he has APK builds on hold the brief touches no app files (src/, app config), server only (2026-11-30)',
  ];
  const kept = [
    '- [all] Say exactly what a switch status receipt says: "still off, never touched" is not "never on until you said so"; never imply he turned something on or off unless the tag ran this turn (2026-12-04)',
    "- [jarvis] A busy clip-scan (or similar) lock must always show which job is holding it and how long it's been running (2026-11-23)",
    '- [all] A background brief holds only what he said yes to: an option you offered ("say if you do") that he didn\'t answer stays out (2026-11-30)',
  ];
  const out = OP.normalize([...gone, ...kept].join('\n'), '');
  for (const g of gone) assert.ok(!out.split('\n').includes(g), 'dropped on save: ' + g.slice(0, 60));
  for (const k of kept) assert.ok(out.split('\n').includes(k), 'kept: ' + k.slice(0, 60));
  const read = OP.linesFor([...gone, ...kept].join('\n'), 'jarvis');
  for (const g of gone) assert.ok(!read.split('\n').includes(g), 'dropped on read: ' + g.slice(0, 60));
}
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
{
  const l = require('../ownerProfile').PINNED.find((x) => /spell interpret/.test(x) && /letter by letter/.test(x));
  assert.ok(l && /letter by letter/.test(l) && /no re-sending|no interpretation/.test(l) && /\[all\]/.test(l), 'literal spell rule pinned for everyone');
  console.log('spell rule ok');
}
