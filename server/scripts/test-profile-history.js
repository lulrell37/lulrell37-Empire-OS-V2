// node server/scripts/test-profile-history.js — learned profiles keep earlier versions; [STYLE_HISTORY] / [STYLE_RESTORE].
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const path = require('path');
const inject = (rel, exp) => { const f = require.resolve(path.join('..', rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
const store = {}; let failKey = null;
inject('syncStore', { getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { if (k === failKey) throw new Error('db down'); store[k] = String(v); } });
const H = require('../profileHistory');
const ASK = 'restore my old editing style';
// Whether it's an order to restore is judged by meaning (server/intentJudge.js, 2026-12-11); the model is faked.
require('./fake-intent').install({ 'style restore': { [ASK]: 'YES', '*': 'NO' } });
(async () => {
  // first write: nothing to keep
  await H.replace('rogue_style', JSON.stringify({ summary: 'his fast captions', notes: ['no zooms'] }), 'test 1');
  assert.strictEqual(store.rogue_style_history, undefined, 'empty before = no history');
  // the Tate overwrite
  await H.replace('rogue_style', JSON.stringify({ summary: 'tate trailer look' }), '[STYLE_LEARN] misread');
  const h = JSON.parse(store.rogue_style_history);
  assert.strictEqual(h.length, 1); assert.ok(h[0].value.includes('his fast captions')); assert.ok(h[0].at && h[0].source.includes('misread') && h[0].replacedBy.includes('tate'));
  // identical write adds nothing
  await H.replace('rogue_style', store.rogue_style, 'same');
  assert.strictEqual(JSON.parse(store.rogue_style_history).length, 1);
  // list
  const l = await H.tag('STYLE_HISTORY', '');
  assert.ok(/1\. .*his fast captions \[\+1 correction\]/.test(l), l);
  assert.ok(/no profile called/.test(await H.tag('STYLE_HISTORY', 'nobody')));
  // restore refusals: bot-sent, question, not a restore order, pasted doc
  for (const bad of ['[SENT ON YOUR OWN — x]', 'did you restore it?', 'what is the weather', 'x'.repeat(2000) + ' restore', '']) {
    const r = await H.tag('STYLE_RESTORE', '1', { asked: bad });
    assert.ok(/refused/.test(r), bad.slice(0, 30) + ' -> ' + r);
  }
  assert.ok(store.rogue_style.includes('tate trailer'), 'nothing restored by refusals');
  assert.ok(/pick a number 1-1/.test(await H.tag('STYLE_RESTORE', '5', { asked: ASK })));
  assert.ok(/pick a number/.test(await H.tag('STYLE_RESTORE', '0', { asked: ASK })));
  // real restore, and it is itself undoable
  const r = await H.tag('STYLE_RESTORE', '1', { asked: ASK });
  assert.ok(/✓/.test(r) && JSON.parse(store.rogue_style).summary === 'his fast captions', r);
  const h2 = JSON.parse(store.rogue_style_history);
  assert.strictEqual(h2.length, 2); assert.ok(h2[0].value.includes('tate trailer') && /restore/.test(h2[0].source));
  // named profile exists only once saved; unknown name never invented
  assert.ok(/no profile called/.test(await H.tag('STYLE_RESTORE', 'tate | 1', { asked: ASK })));
  await H.replace('rogue_style_tate', JSON.stringify({ summary: 't1' }), 'a'); await H.replace('rogue_style_tate', JSON.stringify({ summary: 't2' }), 'b');
  assert.ok(/t1/.test(await H.tag('STYLE_HISTORY', 'tate')));
  assert.ok(/✓/.test(await H.tag('STYLE_RESTORE', 'tate | 1', { asked: ASK })) && JSON.parse(store.rogue_style_tate).summary === 't1');
  assert.ok(!store.rogue_style_history.includes('t1') , 'his own history untouched by tate');
  // keeps at least 10 and the newest earlier one
  for (let i = 0; i < 40; i++) await H.replace('scribe_voice_learned', JSON.stringify({ summary: `v${i}` }), 'loop');
  const sv = JSON.parse(store.scribe_voice_learned_history);
  assert.ok(sv.length >= 10 && sv.length <= H.KEEP); assert.ok(sv[0].value.includes('v38'), 'newest earlier kept');
  assert.ok(/v38/.test(await H.tag('STYLE_HISTORY', 'voice')));
  // owner profile: restore keeps pinned lines, plain-text summary
  const Q = require('../ownerProfile');
  await H.replace('owner_profile', '- [all] Old rule one (2026-01-01)', 'x'); await H.replace('owner_profile', '- [all] New rule (2026-02-01)', 'y');
  assert.ok(/1 rules/.test(await H.tag('STYLE_HISTORY', 'owner')));
  Q.mirror = async () => {};
  assert.ok(/✓/.test(await H.tag('STYLE_RESTORE', 'owner | 1', { asked: ASK })));
  assert.ok(store.owner_profile.includes('Old rule one') && store.owner_profile.includes(Q.PINNED[0]), 'pinned stay');
  // history can't be saved -> the overwrite is refused, old value intact
  failKey = 'rogue_style_history';
  const before = store.rogue_style;
  await assert.rejects(() => H.replace('rogue_style', JSON.stringify({ summary: 'new' }), 'z'), /nothing was changed/);
  assert.strictEqual(store.rogue_style, before); failKey = null;
  // unreadable history is parked, never thrown away
  store.rogue_style_history = '{broken';
  await H.replace('rogue_style', JSON.stringify({ summary: 'again' }), 'q');
  assert.ok(Object.keys(store).some((k) => k.startsWith('rogue_style_history_unreadable_') && store[k] === '{broken'));
  assert.strictEqual(JSON.parse(store.rogue_style_history).length, 1);
  // concurrent writes both kept
  await Promise.all([1, 2, 3].map((i) => H.replace('rogue_style', JSON.stringify({ summary: `c${i}` }), 'c')));
  assert.strictEqual(JSON.parse(store.rogue_style_history).length, 4);
  for (const [n, k] of [['', 'rogue_style'], ['his style profile', 'rogue_style'], ['the voice profile', 'scribe_voice_learned'], ['Owner Profile', 'owner_profile'], ['tate', 'rogue_style_tate']]) assert.strictEqual((await H.resolve(n)).key, k, n);
  assert.strictEqual(await H.resolve('tarellb01'), null, 'an unknown handle is never a profile');
  assert.strictEqual(await H.resolve('rogue_style_ck_x'), null);
  // wiring: every writer goes through it, tags are exposed
  const fs = require('fs');
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.ok(!/setSetting\(keyFor\(/.test(src('rawEdit.js')), 'rawEdit writes only through history');
  assert.ok(!/setSetting\(KEY,/.test(src('scribeVoice.js')) && !/setSetting\(KEY,/.test(src('ownerProfile.js')));
  assert.ok(/STYLE_RESTORE/.test(require('../profileHistory').TOOLS) && /STYLE_HISTORY/.test(src('personaRuntime.js')));
  // 2026-12-08 replay: "[STYLE_RESTORE: |1]" in a silent replay must show the saved versions, never only the stub
  const rt = src('personaRuntime.js');
  assert.ok(/sink\.replay && name === 'STYLE_RESTORE'[\s\S]{0,400}listTag\(/.test(rt), 'replay lists versions for STYLE_RESTORE');
  assert.ok(rt.indexOf("name === 'STYLE_RESTORE'") < rt.indexOf('!REPLAY_SAFE(name)) return'), 'dry-run branch runs before the generic stub');
  const dry = await H.listTag('|1'.split('|')[0]);
  assert.ok(/Earlier versions|No earlier versions/.test(dry), dry);
  assert.ok(/STYLE_HISTORY\] first/.test(H.TOOLS), 'tool line: list first when no version named');
  console.log('profile history tests passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
