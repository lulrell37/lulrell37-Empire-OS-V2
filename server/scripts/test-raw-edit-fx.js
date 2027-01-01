// node server/scripts/test-raw-edit-fx.js — [RAW_EDIT] with a join and handwriting, end to end: the tag
// goes in, the real editor makes the real video, and only Drive, Whisper, Claude and Telegram are stood in for.
const assert = require('assert');
const MORE = Number(process.env.FX_MORE || 1); // FX_MORE=8: eight times the made-up orders, before changing how the notes are read
const fs = require('fs'), os = require('os'), path = require('path');
const F = require('./fake-footage');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-fx-')), at = (n) => path.join(dir, n);
process.env.RAW_EDIT_JOBS_DIR = at('jobs');
const mock = (m, o) => { const p = require.resolve(`../${m}`); require.cache[p] = { id: p, filename: p, loaded: true, exports: o }; };
const world = { files: {}, down: [], up: [], sent: [], words: [], heard: 0, plan: '{}', asked: 0, songs: [], failUp: false };
mock('syncStore', { getSetting: async (k, d) => d, setSetting: async () => {} });
mock('google', {
  driveDownloadTo: async (id, to) => { world.down.push(id); if (!world.files[id]) throw new Error('google 404: no such file'); fs.copyFileSync(world.files[id], to); return `${id.slice(0, 5)}.mp4`; },
  driveUploadFile: async (f, name) => { if (world.failUp) { world.failUp = false; throw new Error('google 500: try later'); } const to = at(`up-${world.up.length}.mp4`); fs.copyFileSync(f, to); world.up.push({ to, name }); return { link: 'https://drive.google.com/file/d/done/view' }; },
  driveFolderAudio: async () => world.songs,
});
mock('llm', { transcribeWords: async () => { world.heard++; return world.words; }, claudeText: async (sys) => { world.asked++; world.sys = sys; return world.plan; } });
mock('telegram', { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (o, t) => { world.sent.push(t); }, sendFile: async (o, k, b) => { world.sent.push(b.length); } }) });
const E = require('../rawEdit');
const T = require('../takeJoin');
const id = (n) => `${n}${'x'.repeat(28 - n.length)}`, url = (n) => `https://drive.google.com/file/d/${id(n)}/view?usp=sharing`;
const wait = async (n) => { for (let i = 0; i < 1200 && world.sent.length < n; i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 50)); };
const edit = async (arg) => { world.sent = []; const said = await E.tag('RAW_EDIT', arg); await wait(1); await new Promise((r) => setTimeout(r, 150)); return { said, text: world.sent.find((x) => typeof x === 'string') || '', file: (world.up[world.up.length - 1] || {}).to }; };

// --- which notes are orders and which are only notes
const fx = (s, n = 2) => E.parseFx(s, n);
for (const s of ['', 'join the two halves of the story', 'he wants one shot of the car at the end', 'keep the write up short', 'as is typical, keep it tight', 'style: tate, no captions', 'he says "write: this down" at the start', 'use the "join | us" line as the hook', 'writing: small captions', 'as is', 'this is a composite of ideas', 'write it off as a lesson', 'written by him']) {
  const r = fx(s); assert.ok(!r.join && !r.writes.length && !r.asIs && !r.parts.length, `only a note: ${s}`); assert.strictEqual(r.rest, s.trim(), 'and it reaches the editor word for word');
}
let r = fx('join | style: tate, keep it dark | write: "a | b" at 1s | as is');
assert.ok(r.join && r.writes[0].text === 'a | b', 'a bar inside the quotes is his'); assert.strictEqual(r.rest, 'style: tate, keep it dark'); assert.ok(r.asIs);
assert.deepStrictEqual(fx(r.parts.join(' | ')).parts, r.parts, 'the same order again after a restart');
r = fx('join, write: "one, write: two" at 2s; write: "three" at 4s'); assert.deepStrictEqual([!!r.join, r.writes.map((w) => w.text)], [true, ['one, write: two', 'three']], 'orders run together with commas are still separate, and the words in quotes are his');
for (const s of ['join, cut', 'Join.', 'join these', 'stitch them together', 'join top from 1, bottom from 2', 'join: side by side', 'one shot']) assert.ok(fx(s).join, s);
assert.strictEqual(fx('join, cut').join.cut, true, 'the way the tool text says it');
assert.strictEqual(fx('write "Day one" at 1s', 1).writes.length, 1, 'no colon needed before the words');
assert.ok(!fx('join: the newsletter call to action goes last', 1).join && fx('join: the newsletter call to action goes last', 1).rest);
assert.ok(!fx('one shot', 1).join, 'a note about a single video stays a note');
for (const s of ['as is.', 'as is, no captions', 'leave the rest as is', 'leave it as is', 'As is, no cuts, no music']) assert.ok(fx(`write: "Hi" at 0s | ${s}`, 1).asIs && fx(`join | ${s}`).asIs, s);
assert.ok(fx('join, as is, no captions').asIs && fx('join, keep everything as is').asIs && fx('join, leave the rest as is').asIs);
assert.deepStrictEqual([fx('join | cut').join.cut, fx('join | sound from 1').join.sound, fx('join | mute | keep it dark').join.sound, fx('join | mute | keep it dark').rest, fx('join | top from 1, bottom from 2').join.mode, fx('side by side | join').join.mode], [true, 0, 'none', 'keep it dark', 'area', 'area'], 'told in a part of its own is told all the same');
assert.throws(() => fx('join | top from 1, bottom from 3'), /no take 3/);
assert.deepStrictEqual(fx(fx('join | cut | write: "x"').parts.join(' | ')).join, fx('join: cut').join, 'and it survives a restart');
for (const s of ['put the title at the top from 2 seconds', 'put the hook at the top, from 0 to 3s', 'captions in the middle from 2s on', 'cut out the middle part from 3s to 5s', 'top 3 moments from 2025', 'make the first line the hook', 'end on the last word', 'style: tate, no captions']) assert.strictEqual(fx(`join | ${s}`).rest, s, 'notes stay notes');
assert.ok(/retakes and dead air cut/.test(E.fxLine(fx('join, cut'))) && /"keep it dark"/.test(E.fxLine(fx('join | keep it dark'))), 'the receipt says all of it');
for (const [s, n, why] of [['join', 1, /two or more/], ['join', 7, /6 takes at most/], ['join | one shot', 2, /two join parts/], ['join: cut | as is', 2, /against each other/], ['write: no quotes here', 1, /quotation marks/], [Array(7).fill('write: "x"').join('|'), 1, /at most/]]) assert.throws(() => fx(s, n), why, s);
// Notes that only sound like orders stay notes; an order is one wherever the comma puts it; "no music" beside the words still counts.
for (const n of [1, 2]) for (const s of ['join top creators as the hook', 'join top 5 creators', 'join left-handed people in the hook', 'handwriting: clean captions', 'write "Day one" as the hook, no music, no captions', 'write “Day one” on the cover', 'make it tight, write: the hook slowly', 'he says "a, write: b" twice']) { r = fx(s, n); assert.ok(!r.join && !r.writes.length && r.rest === s, `only a note: ${s}`); }
for (const s of ['join top 1, bottom 2', 'join side by side, fill', 'join left from the first, right from the second', 'join box 10 55 80 40 from 2', 'join bottom 40% from 2 at 3s, sound from 1']) assert.strictEqual(fx(s).join.mode, 'area', s);
assert.throws(() => fx('join top and bottom'), /which take/);
for (const s of ['style: tate, write: "Built" at 2s', 'handwriting: "Built" at 2s', "write: 'Built' at 2s"]) assert.deepStrictEqual(fx(s, 1).writes.map((w) => [w.text, w.at]), [['Built', 2]], s);
assert.strictEqual(fx('style: tate, write: "Built" at 2s', 1).rest, 'style: tate');
r = fx('write: "Built" at 2s, gold, no pen, no captions, no music', 1); assert.deepStrictEqual([r.rest, r.writes[0].ignored, r.writes[0].pen, r.parts], ['no captions, no music', [], false, ['write: "Built" at 2s, gold, no pen']], 'what is said about the edit beside the words reaches the edit');
r = fx('write: "no captions, no music" at 2s', 1); assert.deepStrictEqual([r.writes[0].text, r.rest], ['no captions, no music', ''], 'inside the quotes they are his words');
assert.deepStrictEqual(fx(fx('write: "Built" at 2s, no captions', 1).parts.join(' | '), 1).writes.length, 1, 'and it survives a restart');
for (const [s, left] of [['join side by side, no captions', 'no captions'], ['join side by side, keep it dark', 'keep it dark'], ['join top 1, bottom 2, keep it dark', 'keep it dark'], ['join split screen, no music', 'no music'], ['join left 1 and right 2, tighten it up', 'tighten it up']]) { r = fx(s); assert.deepStrictEqual([r.join && r.join.mode, r.rest], ['area', left], `a note beside a join never costs the join: ${s}`); }
assert.strictEqual(fx('write: "Built" at 2s, no music | style: tate', 1).rest, 'style: tate|no music', 'the style stays first, where the editor looks for it');
for (const s of ['write "As the hook says" at 2s', 'write "In the title"', 'write "Built" on "in the title he says"', 'handwrite "Built" as a title', 'write "Built" on the cover of the book at 2s']) assert.strictEqual(fx(s, 1).writes.length, 1, s);
for (const w of ['Day 1, no cuts, just work', 'no captions, no music', "don't stop, no music"]) { r = fx(`write: '${w}' at 2s`, 1); assert.deepStrictEqual([r.writes[0].text, r.rest], [w, ''], 'words in single quotes are his too'); }
r = fx('style: tate, write: "Built" at 2s, gold, keep it dark, end on the last word', 1); assert.deepStrictEqual([r.writes[0].at, !!r.writes[0].color, r.writes[0].ignored, r.rest], [2, true, [], 'style: tate|keep it dark|end on the last word']);
r = fx('make it tight, write: "Built" at 2s, use the song Rise, title card "Day 1"', 1); assert.deepStrictEqual([r.writes.length, r.rest], [1, 'make it tight|use the song Rise|title card "Day 1"']);
r = fx('write: "Built" at 2s, 50%, 30%, over 3s, big, with pen, until 9s', 1).writes[0]; assert.deepStrictEqual([r.x, r.y, r.over, r.pen, r.until, r.ignored], [0.5, 0.3, 3, true, 9, []], 'what the pen is told stays with the pen');
r = fx('cut the pauses, leave the rest as is, write: "Built" at 2s', 1); assert.deepStrictEqual([r.asIs, r.rest, r.writes.length], [false, 'cut the pauses, leave the rest as is', 1], 'a note is not turned into "as is"');
assert.ok(/notes not used: "keep it dark"/.test(E.fxLine(fx('join | as is | keep it dark'))) && !/not used/.test(E.fxLine(fx('join | as is | no music'))), 'a note "as is" overrules is said');
for (const [s, n] of [['style: tate, write: "Built" at 2s, leave the rest as is', 1], ['join them, write: "Built" at 2s, leave the rest as is', 2], ['no zooms, write: "Built" at 2s, as is', 1], ['join top from 1, bottom from 2, write: "Built" at 2s, as is', 2]]) { r = fx(s, n); assert.ok(r.asIs && r.writes.length === 1 && !!r.join === (n === 2), `"as is" said last is followed: ${s}`); assert.deepStrictEqual(fx(r.parts.join(' | '), n).parts, r.parts); }
for (const s of ['join top from one, bottom from two', 'join top 60% from the screen recording, bottom 40% from the talking head', 'join left from the interview, right from the b-roll', 'join top and bottom, no captions']) assert.throws(() => fx(s), /which take|can follow/, `never two separate videos by surprise: ${s}`);
r = fx('style: tate | write: "Built" at 2s, teal, right after he says "go"', 1); assert.ok(/not something the pen does[^"]*"teal, right after he says "go""/.test(E.fxLine(r)) && /the rest are notes for the edit: "style: tate"/.test(E.fxLine(r)), 'the receipt says what the pen could not do');
r = fx('write: "Built" at 2s, gold, captions at the bottom, hook at the top', 1); assert.deepStrictEqual([r.writes[0].y, r.rest], [null, 'captions at the bottom|hook at the top'], 'where the captions go does not move the writing');
for (const s of ['as is, no cuts, captions, hook or music', 'as is — no cuts, no captions', 'as is: no cuts, no captions', 'as is (no cuts, no captions)', 'as is, no cuts or captions', 'leave the rest of the footage as is', 'leave the video as is', 'everything else as is', 'the rest as is', 'as-is']) for (const o of ['write: "Hi" at 1s', 'join']) for (const sep of [' | ', ', ']) { r = fx(o + sep + s); assert.ok(r.asIs && !r.rest, `"as is", the way it is really said: ${o}${sep}${s}`); }
for (const s of ['as is typical, keep it tight', 'leave the pauses as is']) { r = fx(`write: "Hi" at 1s | ${s}`, 1); assert.ok(!r.asIs && r.rest === s, s); }
for (const s of ['as is, no sound until he talks', 'as is, with all the sound taken off']) assert.throws(() => fx(`write: "Hi" at 1s | ${s}`, 1), /either left as it is or off/, s);
for (const s of ['as is, keep his sound on', 'leave the rest as is with the original audio']) { r = fx(`write: "Hi" at 1s | ${s}`, 1); assert.ok(r.asIs && !r.rest, s); }
for (const s of ['as is, but keep the captions', 'as is, no cuts, captions stay']) assert.throws(() => fx(`write: "Hi" at 1s | ${s}`, 1), /no cuts, captions, hook or music at all/, `never half followed: ${s}`);
for (const s of ['as is, but keep the captions', 'as is, no sound']) assert.strictEqual(fx(s, 1).rest, s, 'in an ordinary edit it is a note, as it always was');
for (const s of ['no sound until he talks', 'lower the sound', 'his voice only']) assert.throws(() => fx(`write: "Hi" at 1s | as is | ${s}`, 1), /either left as it is or off/, `nothing reads notes beside "as is": ${s}`);
assert.ok(fx('write: "Hi" at 1s | as is | keep the sound', 1).asIs && /notes not used: "make it dark"/.test(E.fxLine(fx('write: "Hi" at 1s | as is | make it dark', 1))) && !/not used/.test(E.fxLine(fx('write: "Hi" at 1s | as is | no captions, no music', 1))), 'an order "as is" does not cover is said');
// A sound order beside "as is" is followed, whichever is said first, in one part or two, with a join or without.
for (const s of ['as is, no sound', 'no sound, as is', 'as is | no sound', 'mute | as is', 'as is, mute it', 'as is and no audio', 'as is without sound', 'as is, no cuts, no sound', 'leave the rest as is, muted', 'silent, as is', 'as is (no sound)']) {
  r = fx(`write: "Hi" at 1s | ${s}`, 1); assert.ok(r.asIs && E.bareOff(r.rest).includes('sound') && /; no sound; nothing else changed$/.test(E.fxLine(r)), `one video: ${s}: ${E.fxLine(r)}`);
  r = fx(`join | ${s}`); assert.ok(r.asIs && r.join.sound === 'none' && !r.rest && /; no sound; nothing else changed$/.test(E.fxLine(r)), `a join: ${s}: ${E.fxLine(r)}`); assert.deepStrictEqual([fx(r.parts.join(' | ')).asIs, fx(r.parts.join(' | ')).join.sound], [true, 'none'], 'the same after a restart');
}
for (const s of ['sound from 2, as is', 'as is, sound from 2', 'as is | sound from 2', 'mute take 1, leave the rest as is', 'as is, no captions, sound from 2']) { r = fx(`join | ${s}`); assert.ok(r.asIs && r.join.sound === 1 && !r.rest && !/note/.test(E.fxLine(r)), `${s}: ${E.fxLine(r)}`); }
for (const s of ['no sound effects', 'no sound for the first 3 seconds', 'at the end, no sound', 'a silent film look', 'mute the background a little', 'no music']) assert.ok(!E.bareOff(s).includes('sound'), `not a silent video: ${s}`);
for (const s of ['no sound', 'no audio', 'mute', 'mute it', 'muted', 'sound off', 'no captions, no sound', 'no music or sound', 'mute the video', 'sound: none', 'sound none', 'sound: off', 'no sound at all', 'take out the sound', 'sound off please']) assert.ok(E.bareOff(s).includes('sound'), s);
for (const s of ['no cuts', 'no cuts, no captions', 'without cuts', 'no zooms or cuts']) { assert.ok(E.bareOff(s).includes('cuts'), s); assert.throws(() => fx(`join, cut | ${s}`), /against each other/, s); }
// Said straight on, with no comma: an order is followed and a note reaches the edit whole; nothing is dropped as "not understood".
for (const s of ['as is', 'and leave the rest as is', 'and keep everything else as is', 'as is no captions', 'big and leave it as is']) { r = fx(`write: "Built" at 1s ${s}`, 1); assert.deepStrictEqual([r.asIs, r.writes[0].ignored, r.writes[0].at], [true, [], 1], s); assert.ok(fx(r.parts.join(' | '), 1).asIs); }
for (const s of ['leave the rest alone', "don't touch anything else", 'keep everything else the same', 'nothing on the screen but the handwriting', 'leave it as it is']) for (const [base, n] of [['write: "Built" at 1s', 1], ['write: "Built" at 1s, big', 1], ['join', 2], ['join | write: "Built" at 1s', 2]]) for (const tie of [' and ', ', ', ' | ', ...(n === 1 ? [' '] : [])]) { if (/^join/.test(base) && !/write/.test(base) && tie === ' and ' && /^nothing/.test(s)) continue; r = fx(base + tie + s, n); assert.deepStrictEqual([r.rest, r.asIs, !!r.join, r.writes.flatMap((w) => w.ignored)], [s, false, n === 2, []], base + tie + s); }
r = fx('write: "Built" at 1s as is, but keep the captions', 1); assert.deepStrictEqual([r.asIs, r.rest], [false, 'as is|keep the captions'], 'half of it is never followed by code: it is read by meaning'); assert.deepStrictEqual(E.leftOff(r.rest).includes('captions') || E.leftOff(r.rest).length, 5);
for (const s of ['join as is', 'join them as is', 'join and leave the rest as is', 'join side by side as is', 'join them into one shot as is', 'join them and keep it as is, no sound']) { r = fx(s); assert.ok(r.join && r.asIs, s); assert.ok(fx(s, 1).rest === s && !fx(s, 1).join, `one link: a note: ${s}`); }
for (const s of ['join top creators as is', 'join top creators, as is', 'join and subscribe at the end', 'join and subscribe at the end, as is', 'join and subscribe at the end and leave the rest alone', 'join us and leave the comments on', 'merge the hook and the title', 'one shot and he leaves']) { r = fx(s); assert.ok(!r.join && r.rest === s, `only a note: ${s}`); }
r = fx('join | cut the pauses, leave the rest as is'); assert.deepStrictEqual([r.join.cut, r.asIs, E.bareOff(r.rest)], [true, false, ['captions', 'hook', 'zooms', 'titles', 'music']], 'the pauses go, the rest is left'); assert.ok(fx(r.parts.join(' | ')).join.cut);
assert.ok(!/not something the pen does/.test(E.fxLine(fx('write: "Built" at 1s, mute it, no captions', 1))), 'what is followed is never called "only a note"');
// The join's own order and a note in one part, with no colon: both are followed.
for (const [s, mode, snd, cut, left] of [['top from 1, bottom from 2, no captions', 'area', 'all', false, 'no captions'], ['side by side, no captions', 'area', 'all', false, 'no captions'], ['top from 1, bottom from 2, leave the rest alone', 'area', 'all', false, 'leave the rest alone'], ['sound from 2, leave the rest alone', 'after', 1, false, 'leave the rest alone'], ['sound from 2, no captions', 'after', 1, false, 'no captions'], ['cut, no captions', 'after', 'all', true, 'no captions'], ['top from 1, bottom from 2, keep it dark', 'area', 'all', false, 'keep it dark']]) { r = fx(`join | ${s}`); assert.deepStrictEqual([r.join.mode, r.join.sound, r.join.cut, r.rest, r.asIs], [mode, snd, cut, left, false], s); const a = fx(r.parts.join(' | ')).join; assert.deepStrictEqual([a.mode, a.sound, a.cut], [mode, snd, cut], 'the same after a restart'); }
for (const s of ['sound from 2 as is', 'sound from 2 and leave the rest as is']) { r = fx(`join | ${s}`); assert.deepStrictEqual([r.asIs, r.join.sound, r.rest], [true, 1, ''], s); }
for (const s of ['at the end, no sound', 'mute the drill, keep it dark', 'cut to the hook, no captions', 'end on the pause and leave the ending as is']) { r = fx(`join | ${s}`); assert.deepStrictEqual([r.rest, r.join.sound, r.join.cut, r.asIs], [s, 'all', false, false], `still a note: ${s}`); }
for (const [s, left] of [['join them with no sound', ''], ['join them but mute the sound', ''], ['join them without sound', ''], ['join with no captions', 'no captions']]) { r = fx(s); assert.deepStrictEqual([!!r.join, left ? 'none' : r.join.sound, r.join.mode], [true, 'none', 'after'], s); assert.strictEqual(left ? r.rest : '', left, s); }
for (const s of ['turn the sound off', 'take the sound off', 'remove the audio', 'kill the sound', 'turn off the audio', 'take the audio out']) for (const tie of [' | ', ', ']) { r = fx(`write: "Hi" at 1s | as is${tie}${s}`, 1); assert.ok(r.asIs && /; no sound; nothing else changed$/.test(E.fxLine(r)), `${tie}${s}: ${E.fxLine(r)}`); }
for (const s of ['turn the sound down', 'cut the sound effects', 'take the sound off at 3s', 'remove the sound of the drill', 'kill the lights']) assert.ok(!E.bareOff(s).includes('sound'), `not a silent video: ${s}`);
// With the reading down, a stretch of it is not all of it.
for (const [s, off] of [['no sound for the first second', ''], ['no captions until 3s', ''], ['for the first 3 seconds, no captions', ''], ['no captions, no zooms', 'captions zooms'], ['no music at the start', ''], ['keep it dark, no captions for the reel', 'captions']]) assert.strictEqual(E.leftOff(s).join(' '), off, s);
// Orders and notes put together every way: what is saved for a restart reads exactly the same again, and no note is left to the pen as "not understood".
{
  let seed = 23; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const note = ['leave the rest as is', 'leave the rest alone', 'as is', 'no sound', 'mute it', 'with subtitles', 'subtitles at the top', 'captions at the bottom', 'no captions', 'the logo in gold', 'keep the captions', "don't touch anything else", 'above the yellow captions', 'on a black background', 'keep everything else the same'], pen = ['gold', 'at the top', 'big', 'until 9s', 'over 2s'], tie = [', ', ' ', ' and ', ' with ', ', but ', ' | ', '; '];
  for (let i = 0; i < 2500 * MORE; i++) {
    const join = rnd() < 0.3, n = join ? 2 : 1; let s = `${join ? pick(['join | ', 'join, ', 'join: top from 1, bottom from 2 | ']) : ''}write: "Built" at 1s`; const used = [];
    for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) { const x = pick((rnd() < 0.7 ? note : pen).filter((y) => !used.includes(y))), t = note.includes(used[k - 1]) ? pick([', ', ' | ', '; ', ', but ', ', and ']) : pick(tie); used.push(x); s += t + x; }
    let q; try { q = fx(s, n); } catch (e) { assert.ok(/^(?:join|write)\b|^"/.test(e.message), `${s} -> ${e.message}`); continue; }
    const a = fx(q.parts.join(' | '), n); assert.deepStrictEqual([a.asIs, a.writes.map((w) => ({ ...w, ignored: 0 })), a.join && [a.join.mode, a.join.sound, a.join.cut]], [q.asIs, q.writes.map((w) => ({ ...w, ignored: 0 })), q.join && [q.join.mode, q.join.sound, q.join.cut]], `read again: ${s}\n${q.parts.join(' | ')}`);
    assert.ok(!q.writes.some((w) => /leave|sound|mute|subtitles|captions|touch|same|as is/.test(w.ignored.join(' '))), `left to the pen: ${s}: ${q.writes[0].ignored}`);
    const seen = `${E.fxLine(q)}|${q.rest}`; for (const x of used) if (!(q.asIs && /^(?:no captions|don't touch anything else)$/.test(x))) /* "as is" is exactly that */ for (const w of x.match(/subtitles|captions|logo|touch|same|alone|background/g) || []) assert.ok(seen.includes(w), `"${w}" was lost: ${s}\n${seen}`);
  }
}
// Real pen orders and notes about anything else, in every order, joined by a comma or "and": the writing is exactly what the pen was told, every note reaches the edit whole.
{
  let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const notes = ['title at the top', 'subtitles at the bottom', 'cut the last 3 seconds', 'put my logo at the end', 'cut the first 3 seconds', 'blur the background', 'music starts at 3s', 'zoom in at 4s', 'fade the music out at the end', 'no zooms after 5s', 'song from 5s', 'leave room at the bottom for the captions', 'keep the bottom clear for captions', 'leave the top for the hook', 'keep it clear of the captions at the bottom', 'bottom captions in white', 'auto-captions at the bottom', 'black box behind the captions', 'yellow highlight on the captions', 'white outline on the captions', 'use yellow for the captions', 'small text captions at the bottom', "don't cover the white captions", 'add a red arrow at 4s', 'color grade it gold', 'white border', 'fade to black at the end', 'yellow captions in the lower third', 'black and white captions', 'captions off at the end', 'turn off the captions at 5s', 'hide the captions until 5s', 'hide captions from 2s to 5s', 'switch off the subtitles for 4s', 'leave off the captions until 5s', 'captions must not cover the logo at the top', 'no sound until 5s', 'slow zoom on his face until 6s', 'lose the first 3 seconds', 'for the first 5 seconds no captions', 'hide the logo in the bottom corner', 'keywords in green', 'highlight keywords in yellow', 'while the captions are at the bottom', 'not at the bottom where the captions are', 'no cuts until 6s', 'black bars at the top and bottom', 'put his name at the bottom', 'keep his face in the middle', 'the video should end at 20s', 'white text for the subtitles', 'white color for the captions', 'big font on the captions', 'big white text for the hook', 'yellow highlights on the captions', 'important words in yellow on the captions', 'white text with a black outline for the captions', 'yellow text on black background for the captions', 'white text at the bottom for the captions', 'blue tint on the background', 'black bar behind the captions', 'highlight the important words in yellow', 'color the numbers green', 'QR code at the bottom', 'until 9s captions off', 'for the first 3 seconds show the hook', 'move the captions to the top', 'big subtitles', 'the logo in the middle'];
  const pen = [[['gold', { c: 'gold' }], ['in white', { c: 'white' }], ['make it gold', { c: 'gold' }]], [['at the top', { y: 'top' }], ['put it at the bottom', { y: 'bottom' }], ['at the top above the captions', { y: 'top' }], ['in the middle', { y: 'middle' }]], [['big', { size: 1.35 }], ['small', { size: 0.7 }]], [['until 9s', { until: 9 }], ['for 4s', { hold: 4 }]], [['over 2s', { over: 2 }]]];
  const H = require('../handwriting'), C = (c) => Object.keys(H.COLORS).find((k) => H.COLORS[k] === c) || null;
  let asked = 0;
  for (let i = 0; i < 2500 * MORE; i++) {
    const told = pen.filter(() => rnd() < 0.45).map(pick), a = pick(notes), b = pick(notes.filter((x) => x !== a)), other = rnd() < 0.5 ? [`${a} and ${b}`] : rnd() < 0.5 ? [a] : [a, b], all = [...told.map((x) => x[0]), ...other];
    for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [all[k], all[j]] = [all[j], all[k]]; }
    const s = `write: "Built" at 1s, ${all.join(', ')}`; let q; try { q = fx(s, 1); } catch (e) { assert.ok(/is that for the writing or not/.test(e.message) && /(?:top|bottom|middle|captions in white|green|yellow|gold), (?:gold|big|small)\b/.test(s), `${s}: ${e.message}`); asked++; continue; } // "subtitles at the bottom, small": nobody could say whose, so it is asked
    const w = q.writes[0], want = Object.assign({ at: 1, y: null, c: null, size: 1, until: null, hold: null, over: null, last: null }, ...told.map((x) => x[1]));
    assert.deepStrictEqual({ at: w.at, y: w.y, c: C(w.color), size: w.size, until: w.until, hold: w.hold, over: w.over, last: w.last }, want, s);
    for (const x of [a, ...(other.length > 1 || / and /.test(other[0].replace(a, '')) ? [b] : [])]) assert.ok(q.rest.includes(x), `"${x}" did not reach the edit whole: ${s} -> ${q.rest}`);
    assert.deepStrictEqual(fx(q.parts.join(' | '), 1).writes.map((x) => ({ ...x, ignored: 0 })), q.writes.map((x) => ({ ...x, ignored: 0 })), `read again: ${s}`);
  }
}
for (const tie of [' — ', ' (', ' - ', ' + ', ' & ', ' / ']) for (const x of ['captions in white', 'no captions', 'captions at the bottom']) { r = fx(`write: "Built" at 2s, top, gold${tie}${x}${tie === ' (' ? ')' : ''}`, 1); assert.deepStrictEqual([r.writes[0].y, !!r.writes[0].color && r.writes[0].color[2], r.rest], ['top', 120, x], `a dash or a bracket is a comma: ${tie}${x}`); }
assert.throws(() => fx('write: "Built" at 2s, captions big, yellow, bottom', 1), /part of its own/);
for (const [s, y, c, size] of [['like a big gold banner at the top', 'top', 1, 1.35], ['as a big title card in gold at the top', 'top', 1, 1.35], ['as a small gold watermark at the bottom', 'bottom', 1, 0.7], ['as a red sticker at the top', 'top', 1, 1], ['in a box at the top', 'top', 0, 1], ['right under the hook at the top in gold', 'top', 1, 1], ['make it gold with a white outline', null, 1, 1], ['write it big above the captions', null, 0, 1.35]]) { const w = fx(`write: "Built" at 2s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y, w.color ? 1 : 0, w.size], [2, y, c, size], `how the writing looks: ${s}`); }
for (const s of ['once the hook is gone at 3s', 'when the hook ends at 3s', 'after the title card disappears at 3s']) { const w = fx(`write: "Built" ${s}, gold`, 1).writes[0]; assert.deepStrictEqual([w.at, w.until, !!w.color], [3, null, true], `it starts then: ${s}`); }
for (const [s, y, c] of [['big, gold, at the top for the hook', 'top', 1], ['big and gold at the top for the hook', 'top', 1], ['gold for the captions', null, 0], ['leave the top for the captions', null, 0]]) { const w = fx(`write: "Built" at 2s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.y, w.color ? 1 : 0], [y, c], s); }
// 497 orders written the way a persona writes them, by three writers who never saw this code, each with what a careful editor would do
// (sent: rightly sent back; read: left to the planning call, which reads it by meaning).
{
  const H = require('../handwriting'), size = { small: 0.7, big: 1.35, large: 1.35, huge: 1.8 };
  for (const t of require('./fixtures/raw-edit-orders.json')) {
    if (t.sent) { assert.throws(() => fx(t.text, t.links), t.text); continue; }
    r = fx(t.text, t.links);
    assert.deepStrictEqual(r.writes.map((w) => w.text), t.writes.map((w) => w.text), t.text); assert.strictEqual(r.join ? (r.join.mode === 'after' ? 'after' : 'picture') : null, t.join, t.text);
    r.writes.forEach((w, i) => { const x = t.writes[i]; if (!w.cue && w.last == null) assert.strictEqual(w.at, x.at ?? null, `at: ${t.text}`); assert.deepStrictEqual([w.until, w.hold, w.over, w.x == null ? w.y : null, w.size, w.color], [x.until ?? null, x.hold ?? null, x.over ?? null, x.place ?? null, size[x.size] || 1, H.COLORS[x.colour] || null], t.text); });
    if (t.sound !== undefined) assert.strictEqual(E.bareOff(r.rest).includes('sound') || (r.join && r.join.sound === 'none') ? 'none' : r.join && r.join.sound !== 'all' ? r.join.sound + 1 : 'all', t.sound, t.text);
    assert.strictEqual(r.asIs, t.alone === 'code', t.text); if (t.alone === 'read' || t.read) assert.ok(r.rest, `it reaches the reading: ${t.text}`);
    for (const k of t.notes || []) for (const w of k.toLowerCase().match(/[a-z]{4,}/g) || []) assert.ok(r.rest.toLowerCase().includes(w), `"${k}" did not reach the edit: ${t.text} -> ${r.rest}`);
  }
}
// How the writing should look never costs it its time or place; a border round the video is the video's.
for (const [s, at, y, until, hold, over] of [['in white with a black outline at 3s', 3], ['at 3s, white with a black outline at the bottom', 3, 'bottom'], ['gold with a dark box behind it at 3s, top', 3, 'top'], ['with a circle around it at 3s for 4s', 3, null, null, 4], ['at 2s, gold with a black outline until 6s', 2, null, 6], ['in big white letters with a black outline over 3s at 2s', 2, null, null, null, 3], ['big, white with a black background at 2s', 2], ['with an arrow at 3s, top', 3, 'top'], ['at 6s, white, then lose it at 9s', 6, null, 9], ['at 2s, low on the screen, 3 seconds to write', 2, 'bottom', null, null, 3]]) { const w = fx(`write: "Built" ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y, w.until, w.hold, w.over], [at, y || null, until || null, hold || null, over || null], s); }
for (const s of ['captions white with a black outline at the bottom', 'a border around the video at 3s', 'gold text with a white outline for the captions']) { const w = fx(`write: "Built" at 1s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y, w.color], [1, null, null], s); }
for (const s of ['write in purple "Built" at 2s', 'write, big and purple, "Built" at 2s']) assert.deepStrictEqual(fx(s, 1).writes.map((w) => [w.text, w.at, !!w.color]), [['Built', 2, true]], s);
// "Leave the sound as is" is only the sound. A take's sound in words no join can follow comes back; both takes' sound is how it is anyway.
for (const s of ['no captions, leave the sound as is', 'no music, keep the audio as is', 'captions in white, leave his audio as is', 'hook: "Sound from 2 takes"']) assert.deepStrictEqual([fx(`join | ${s}`).rest, fx(`join | ${s}`).asIs, fx(`join | ${s}`).join.sound], [s, false, 'all'], s);
for (const [s, who] of [['take 2 muted', 0], ['second clip has no sound', 0], ['only hear take 1', 0], ["use the first one's audio", 0], ['take the sound off the second clip', 0], ['mute both clips', 'none'], ['strip the audio off everything', 'none'], ['totally silent', 'none'], ['original sound on both', 'all'], ['both sounds together', 'all']]) assert.deepStrictEqual([fx(`join | ${s}`).join.sound, fx(`join | ${s}`).rest], [who, ''], s);
for (const s of ['the talking on video 2 is what we want to hear', 'hear the person on the right', 'the sound of the bottom one']) assert.throws(() => fx(`join | ${s}`), /^Error: join: .*say whose sound/, s);
for (const s of ['as is, no music or sound', 'as is, no sound or captions', 'as is, no sound either']) { r = fx(`write: "Hi" at 1s | ${s}`, 1); assert.ok(r.asIs && E.bareOff(r.rest).join() === 'sound', s); }
for (const [s, snd, cut, left] of [['one shot, captions at the bottom', 'all', false, 'captions at the bottom'], ['join, cut, and turn the sound off', 'none', true, ''], ['join, cut, logo at the top, no sound', 'none', true, 'logo at the top']]) { r = fx(s); assert.deepStrictEqual([r.join.sound, r.join.cut, r.rest], [snd, cut, left], s); }
r = fx('join them into one shot, as is and turn the sound off'); assert.deepStrictEqual([r.asIs, r.join.sound], [true, 'none']);
// Something he still wants beside "leave the rest as is" and whose sound: all three are kept, first time and read again.
for (const [s, snd, mode, left] of [['sound from 1, keep the captions, leave the rest as is', 0, 'after', /captions.*as is/], ['sound from 2, captions on, everything else as is', 1, 'after', /captions on.*as is/], ['sound from 1, add music, leave the rest as is', 0, 'after', /music.*as is/], ['no sound, add music, leave the rest as is', null, 'after', /music.*as is/], ['top from 1, bottom from 2, yellow captions, leave the rest as is', 'all', 'area', /yellow captions.*as is/], ['mute 2, captions at the bottom, nothing else', 0, 'after', /captions at the bottom, nothing else/]]) { r = fx(`join | ${s}`); assert.deepStrictEqual([r.asIs, r.join.mode], [false, mode], s); if (snd !== null) assert.strictEqual(r.join.sound, snd, s); assert.ok(left.test(r.rest), `${s}: ${r.rest}`); assert.strictEqual(fx(r.parts.join(' | ')).asIs, false, s); }
for (const s of ["no captions, they're already burned in at the bottom", 'no captions, the clip has white ones at the bottom', "no hook, it's already at the top"]) for (const t of [`, ${s}`, `. ${s[0].toUpperCase()}${s.slice(1)}`]) { const w = fx(`write: "Built" at 2s, gold${t}`, 1).writes[0]; assert.deepStrictEqual([w.y, w.color[2]], [null, 120], `a reason is not the pen's: ${t}`); }
for (const s of ['no captions, big and in the middle', 'no captions, just the writing in the middle']) assert.strictEqual(fx(`write: "Built" at 2s, ${s}`, 1).writes[0].y, 'middle', s);
// Whose sound, in other words and before or after "as is": followed, or sent back; never a note nobody can act on.
for (const s of ['remove the sound from take 1', 'turn off the sound of take 1', "turn off take 1's sound", 'no sound on take 1', 'drop the audio from take 1', 'cut the audio on the first clip', 'no audio from the first one', 'silence take 1', 'sound from take two', 'sound from the last one', 'take 2 sound only', 'sound from take 2 please', 'mute the first one']) {
  for (const t of [`${s}, as is`, `${s}, leave the rest as is`, `as is, ${s}`, `${s}. As is.`, `${s} - as is`, `as is | ${s}`]) { r = fx(`join | ${t}`); assert.deepStrictEqual([r.join.sound, r.asIs, r.rest], [1, true, ''], t); }
  r = fx(`join | ${s}, leave the rest alone`); assert.deepStrictEqual([r.join.sound, r.rest], [1, 'leave the rest alone'], s);
}
for (const s of ['sound from 3, as is', 'sound from 3, leave the rest alone', 'as is, sound from 3', 'lower the sound, as is', 'lower the sound of take 2', 'sound from 1 at 3s']) assert.throws(() => fx(`join | ${s}`), /^Error: (?:join|")/, s);
for (const s of ['mute take 2, as is', 'sound from 1 and 3, as is']) assert.throws(() => fx(`join | ${s}`, 3), /^Error: (?:join|")/, s);
for (const s of ['lower the sound, as is', 'mute the first 2 seconds, as is', 'sound from 2, as is']) assert.throws(() => fx(`write: "B" at 1s | ${s}`, 1), /either left as it is or off/, s);
for (const s of ['as is, without the sound', 'as is, sound muted']) assert.strictEqual(fx(`join | ${s}`).join.sound, 'none', s);
for (const s of ['the sound of the drill opens it', 'the sound of the first hit matters', 'sound effects from 2000s movies', 'mute the first 2 seconds']) assert.strictEqual(fx(`join | ${s}`).rest, s, `only a note: ${s}`);
assert.ok(fx('join the two takes').join && fx('join the two takes, leave the footage as it is').join);
for (const [s, y, c] of [['white over the black background', null, 1], ['white text on the wall at the top', 'top', 1], ['in gold on the logo', null, 1], ['gold letters at the top', 'top', 1], ['color it gold', null, 1], ["in the captions' style at the top", 'top', 0], ['words in white', null, 1]]) { const w = fx(`write: "Built" at 2s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.y, w.color ? 1 : 0], [y, c], `the pen's: ${s}`); }
// Whose sound, said among the handwriting's words: the join's.
for (const s of ['gold, sound from 2 | as is', 'gold, sound from 2, as is', 'gold, sound from take 2, leave the rest as is', 'gold, as is, sound from 2', 'gold, mute take 1 | as is', 'gold, sound from 2']) for (const j of ['join | ', 'join, ']) { r = fx(`${j}write: "Built" at 2s, ${s}`); assert.deepStrictEqual([r.join.sound, r.asIs, r.rest, r.writes[0].at, !!r.writes[0].color], [1, /as is/.test(s), '', 2, true], j + s); assert.strictEqual(fx(r.parts.join(' | ')).join.sound, 1); }
r = fx('join | cut, music low'); assert.deepStrictEqual([r.join.cut, r.rest], [true, 'music low']);
assert.strictEqual(fx('write: "Built" at 2s, centered, leave room at the bottom for the captions', 1).writes[0].y, 'middle');
for (const s of ['cut the sound', 'cut the audio out', 'no music, cut the audio']) assert.ok(E.bareOff(s).includes('sound') && !E.bareOff(s).includes('cuts') && !E.leftOff(s).includes('cuts'), `no sound, and still cut: ${s}`);
assert.deepStrictEqual(E.bareOff('no cuts, cut the sound'), ['cuts', 'sound']); r = fx('join, cut | write: "B" at 1s, cut the sound'); assert.ok(r.join.cut && r.join.sound === 'none' && !r.rest);
for (const [s, snd, asIs, left] of [['join | sound from 2, hook at the top', 1, false, 'hook at the top'], ['join | captions at the bottom, sound from 2', 1, false, 'captions at the bottom'], ['join them as is, sound from 2', 1, true, ''], ['join them into one shot, leave the rest alone', 'all', false, 'leave the rest alone'], ['combine them into one, no sound', 'none', false, ''], ['combine them into one shot, captions at the top', 'all', false, 'captions at the top']]) { r = fx(s); assert.deepStrictEqual([r.join.mode, r.join.sound, r.asIs, r.rest], ['after', snd, asIs, left], s); }
// Whatever else is on the screen, a clause about it never moves, colours, sizes or times the writing; placed BY it, the writing still is.
{
  const thing = ['captions', 'the captions', 'subtitles', 'his subtitles', 'the hook', 'title cards', 'the logo', 'a watermark', 'big captions', 'yellow subtitles', 'word by word captions', 'the caption font'], does = ['at the bottom', 'at the top', 'in the middle', 'in gold', 'in yellow', 'big', 'huge', 'at 50% 80%', 'from 3s', 'until 8s', 'in print', 'go at the bottom', 'should be gold', 'stay at the top', 'a bit bigger and white'], doing = ['move the captions to the top', 'put the subtitles in the middle', 'highlight captions in yellow', 'make the subtitles huge', 'make the captions white and big', 'raise the captions to the middle', 'use a black background', 'keep the logo at the bottom'];
  const plain = fx('write: "Built" at 1s, teal', 1).writes[0], all = [...thing.flatMap((a) => does.map((b) => `${a} ${b}`)), ...doing];
  for (const c of all) for (const tie of [', ', ' ', '; ', ' and ', ', and ', ' with ', ', but ', ' then ']) {
    const s = `write: "Built" at 1s${tie}${c}`; r = fx(s, 1); const w = r.writes[0];
    assert.deepStrictEqual([w.at, w.y, w.x, w.color, w.size, w.until, w.style], [1, null, null, plain.color, 1, null, 'script'], s);
    for (const x of c.match(/[a-z]{4,}|\d+/g)) assert.ok(`${E.fxLine(r)}|${r.rest}`.includes(x), `"${x}" was lost: ${s}`);
    if (tie === ' ') continue; // "gold, top captions" are the top captions
    const g = fx(`write: "Built" at 1s, gold, top${tie}${c}`, 1).writes[0]; assert.deepStrictEqual([!!g.color, g.y, g.size], [true, 'top', 1], `what the pen was told stands: ${s}`);
    if (!/^ /.test(tie)) { const h = fx(`write: "Built"${tie}${c}, until 9s, bottom`, 1).writes[0]; assert.deepStrictEqual([h.until, h.y, h.color], [9, 'bottom', null], `said after it, too: ${s}`); }
  }
  for (const [s, y] of [['at the top, above the captions', 'top'], ['at the bottom under the captions', 'bottom'], ['at the top so it doesn’t cover the captions', 'top'], ['bottom, clear of the captions', 'bottom'], ['in the middle between the hook and the captions', 'middle'], ['at the bottom after the hook', 'bottom'], ['top, same gold as the captions', 'top'], ['at the top while the captions are up', 'top'], ['at the bottom instead of the captions', 'bottom'], ['captions at the bottom and the writing at the top', 'top'], ['banner style at the top', 'top'], ['subtitle style at the bottom', 'bottom'], ['replaces the hook at the top', 'top'], ['white against the dark background at the top', 'top'], ['above the bottom captions', null], ['captions at the bottom, the handwriting at the top', 'top']]) assert.strictEqual(fx(`write: "Built" at 1s, ${s}`, 1).writes[0].y, y, `about the writing: ${s}`);
  for (const s of ['captions at the bottom, make them gold', 'big subtitles, keep them in the middle']) { const w = fx(`write: "Built" at 1s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.y, w.color], [null, null], `"them" are the captions: ${s}`); }
  for (const s of ['above the yellow captions, top', 'at the top on a black background', 'top, clear of the big white captions']) { const w = fx(`write: "Built" at 1s, ${s}`, 1); assert.deepStrictEqual([w.writes[0].y, w.writes[0].color, w.writes[0].size], ['top', null, 1], `the colour is the captions’: ${s}`); assert.ok(/yellow|black|big white/.test(w.rest), s); }
  for (const s of ['gold over the dark background at 3s', 'in gold on the darkened background at 3s', 'once the intro title card clears at 3s', 'after the opening hook at 3s', 'over the first hook line at 3s', 'beside the spinning logo at 3s', 'in the middle of the blurred background at 3s']) assert.strictEqual(fx(`write: "Built" ${s}`, 1).writes[0].at, 3, `its own time stands: ${s}`);
  assert.ok(fx('write: "Built" at 1s, at the bottom under the animated captions in gold', 1).writes[0].color);
  for (const s of ['no big captions', 'make the first line the hook', 'teal underlined captions at the bottom']) for (const tie of [' ', ', ']) assert.deepStrictEqual([fx(`write: "Built" at 1s${tie}${s}`, 1).rest, fx(`write: "Built" at 1s${tie}${s}`, 1).writes[0].ignored], [s, []], `whole, never half of it: ${s}`);
  assert.deepStrictEqual([fx('write: "Built" at 50% 30% captions at the bottom', 1).writes[0].x, fx('write: "Built" at 1s, top, fade in', 1).writes[0].y], [0.5, 'top']);
  assert.strictEqual(!!fx('write: "Built" at 1s, make it gold', 1).writes[0].color, true);
  for (const s of ['captions at the bottom, gold, until 9s', 'subtitles on the bottom, white', 'captions big, yellow']) assert.throws(() => fx(`write: "Built" at 1s, ${s}`, 1), /is that for the writing or not/, `whose, nobody could say: ${s}`);
  assert.ok(fx('write: "Built" at 1s, red; subtitles on the bottom, white', 1).writes[0].color[0] === 226, 'told red already: the white is theirs');
  for (const [s, want] of [['gold, put the hook at the top, from 0 to 3s', [1, null, null, true]], ['top, captions at the bottom, middle on the second line', [1, 'top', null, false]], ['gold, big subtitles, white', [1, null, null, true]]]) { const w = fx(`write: "Built" at 1s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y, w.until, !!w.color && w.color[2] === 120], want, `what the pen was already told stands: ${s}`); }
  for (const s of ['captions: bottom, gold', 'subtitles: small, until 9s']) assert.throws(() => fx(`write: "Built" at 1s, ${s}`, 1), /part of its own/, `never guessed: ${s}`);
  for (const s of ['captions: off, gold', 'gold, captions: bottom']) assert.ok(fx(`write: "Built" at 1s, ${s}`, 1).writes[0].color, s);
  assert.strictEqual(fx('write: "captions at the bottom" at 1s, gold', 1).writes[0].text, 'captions at the bottom', 'inside the quotes they are his words');
}
for (const [s, y] of [['top, yellow captions', 'top'], ['top, big captions', 'top'], ['gold, with captions at the bottom', null], ['put the captions at the bottom', null]]) { r = fx(`write: "Built" at 1s, ${s}`, 1); assert.deepStrictEqual([r.writes[0].y, r.writes[0].size, !!r.writes[0].color, /captions/.test(r.rest)], [y, 1, /^gold/.test(s), true], `a word about the captions never changes the writing: ${s}`); }
assert.strictEqual(fx('write: "Built" at 1s, at the top above the captions', 1).writes[0].y, 'top');
// The same orders in other words, the way a persona really writes them.
for (const s of ['join as one shot', 'join them into one continuous shot', 'join both into one video', 'join them in order', 'merge the clips into one video', 'combine both takes into one shot.', 'stitch the two clips together into one', 'join, in that order']) { r = fx(s); assert.ok(r.join && r.join.mode === 'after' && !r.rest, s); assert.deepStrictEqual(fx(r.parts.join(' | ')).parts, r.parts); assert.ok(!/^(?:join|merge|combine|stitch)/.test(s) || !fx(s, 1).join || /^join, in/.test(s), 'one link: a note'); }
for (const s of ['join the two halves of the story', 'join in on the joke', 'combine the hook with the title', 'merge the first two lines', 'join one of the biggest trends', 'combine the best lines into one hook']) { r = fx(s); assert.ok(!r.join && r.rest === s, `only a note: ${s}`); }
for (const [s, who] of [['use the audio from the first one', 0], ['sound only from take 2', 1], ['keep the sound of take 1', 0], ['mute the second', 0], ['mute take 1', 1], ['only the sound from the second clip', 1]]) for (const sep of [' | ', ': ']) assert.deepStrictEqual([fx(`join${sep}${s}`).join.sound, fx(`join${sep}${s}`).rest], [who, ''], `whose sound: ${s}`);
for (const s of ['the sound of the drill opens it', 'make the music sound big', 'mute the background a little']) assert.strictEqual(fx(`join | ${s}`).join.sound, 'all', s);
for (const s of ['write by hand: "Built" at 2s', 'write in print: "Built" at 2s', 'write this on the screen: "Built" at 2s', 'write the words "Built" at 2s', 'handwritten: "Built" at 2s', 'handwritten "Built" at 2s', 'add handwriting: "Built" at 2s', 'and then write "Built" across the video at 2s', "write 'Built' at 2s", "write by hand 'Built' at 2s", 'write ‘Built’ at 2s', "handwrite 'Built' at 2s", 'write across the screen: "Built" at 2s', 'add some handwriting "Built" at 2s']) { r = fx(s, 1); assert.deepStrictEqual(r.writes.map((w) => [w.text, w.at, w.style]), [['Built', 2, /print/.test(s) ? 'print' : 'script']], s); assert.deepStrictEqual(fx(r.parts.join(' | '), 1).writes, r.writes, 'the same after a restart'); }
for (const s of ['write the words "Day one" as the hook', 'write this: "Day 1" as the hook', "write 'Day one' as the hook", "write 'em off early", "write what he's saying, don't rush", 'write this "Day one" in the description', 'handwriting font for the captions', 'add handwriting style captions', 'write down what he says "live"', 'writing "x" is not needed', 'he wrote "Built" on the wall']) { r = fx(s, 1); assert.ok(!r.writes.length && r.rest === s, `only a note: ${s}`); }
for (const s of ['write: "A" at 2s and write: "B" at 4s', 'write "A" at 2s, write "B" at 4s', 'write: "A" at 2s, then write: "B" at 4s', 'write "A" at 2s; and write "B" at 4s', 'join, write: "A" at 2s, write "B" at 4s', "write 'A' at 2s, write 'B' at 4s", "write: 'A' at 2s and write 'B' at 4s", 'style: tate, write: "A" at 2s, write "B" at 4s']) assert.deepStrictEqual(fx(s).writes.map((w) => [w.text, w.at, w.ignored]), [['A', 2, []], ['B', 4, []]], s);
for (const s of ['write: "A" and "B" at 2s', 'write: "A" at 2s, "B" at 4s', 'write "A", "B"', "write: 'A' at 2s; 'B' at 4s", 'write: "A" at 2s then "B" at 4s']) assert.throws(() => fx(s, 1), /one piece of words in each part/, s);
assert.deepStrictEqual(fx('write: "salt and write: more, write x" at 2s', 1).writes.map((w) => w.text), ['salt and write: more, write x'], 'inside the quotes they are his words');
for (const s of ['as he says "go"', 'while he says "go"', 'when he’s saying "go"', 'when he says "go"', 'on "go"', 'once you say "go"']) assert.strictEqual(fx(`write: "Built" ${s}, gold`, 1).writes[0].cue, 'go', s);
assert.strictEqual(fx('write: "Built" at 2s, centered', 1).writes[0].y, 'middle');
// "split screen" beside named parts only describes them; alone it is left and right.
for (const [s, want] of [['join: split screen, top from 1, bottom from 2', 'bottom'], ['join: split screen, 1 on top, 2 on the bottom', 'bottom'], ['join: top from 1, bottom from 2, split screen', 'bottom'], ['join: split screen, top 60% from 1, bottom 40% from 2', 'bottom'], ['join | split screen top from 1, bottom from 2', 'bottom'], ['join: side by side, left from 1, right from 2', 'right'], ['join: split screen, left from the first, right from the second', 'right'], ['join: split screen', 'right'], ['join: side by side, no captions', 'right'], ['join: split screen, sound from 1', 'right'], ['join: side by side, 2 on the left, 1 on the right', 'left']]) assert.deepStrictEqual(fx(s).join.parts.map((p) => [p.area, p.take]), [[want, 1]], s);
assert.throws(() => fx('join: side by side, top from 1, bottom from 2'), /left and right/);
// "gone after 2s" counts from when the writing starts; "gone at 9s" is the clock.
for (const s of ['gone after 2s', 'fades out after 2s', 'disappears in 2 seconds', 'gone 2s later', 'fades 2 seconds after']) for (const start of ['on "scratch"', 'at 10s']) { const w = fx(`write: "Built" ${start}, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.hold, w.until, w.at, w.ignored], [2, null, start === 'at 10s' ? 10 : null, []], `${start}, ${s}`); }
for (const s of ['gone at 9s', 'gone by 9s', 'until 9s', 'fades out at 9s']) assert.deepStrictEqual([fx(`write: "Built" at 2s, ${s}`, 1).writes[0].until, fx(`write: "Built" at 2s, ${s}`, 1).writes[0].hold], [9, null], s);
{
  const H = require('../handwriting'), say = [{ word: 'scratch', start: 5.4, end: 5.9 }];
  let p = H.place([H.parseWrite('"Built" on "scratch", gone after 3s')], 12, { words: say }); assert.ok(Math.abs(p.items[0].start - 5.4) < 0.01 && Math.abs(p.items[0].end - 8.4) < 0.01 && !p.notes.length, 'up for the three seconds he asked for');
  p = H.place([H.parseWrite('"Built" on "scratch", until 4s')], 12, { words: say }); assert.ok(/can't be gone by 4.0s/.test(p.notes.join()), 'a time that had already passed is said');
}
// Orders put together from pieces whose meaning is known, in every mix and order: each one is read exactly.
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const from = [['at 2s', { at: 2 }], ['at 2 seconds', { at: 2 }], ['at 0:02', { at: 2 }], ['from 2s', { at: 2 }], ['starting at 2s', { at: 2 }], ['at about 2s', { at: 2 }], ['at 2.5s', { at: 2.5 }], ['at the start', { at: 0 }], ['on "go now"', { cue: 'go now' }], ['when he says "go now"', { cue: 'go now' }], ['right when he says "go now"', { cue: 'go now' }], ['at 1m5s', { at: 65 }], ['', {}]];
  const long = [['over 3s', { over: 3 }], ['over 2-4s', { over: 3 }], ['over 2 to 4 seconds', { over: 3 }], ['over 2s to 4s', { over: 3 }], ['over 2s-4s', { over: 3 }], ['over about 3 seconds', { over: 3 }], ['taking 3s', { over: 3 }], ['writing takes 3s', { over: 3 }], ['takes 2-4 seconds to write', { over: 3 }], ['over three seconds', { over: 3 }], ['over two to four seconds', { over: 3 }], ['over 2 to four seconds', { over: 3 }], ['over two-four seconds', { over: 3 }], ['over 1.5s', { over: 1.5 }], ['', {}], ['', {}]];
  const gone = [['until 90s', { until: 90 }], ['gone at 90s', { until: 90 }], ['fades out at 90s', { until: 90 }], ['gone by 1:30', { until: 90 }], ['for 4s', { hold: 4 }], ['stays for 4 seconds', { hold: 4 }], ['for about 4 seconds', { hold: 4 }], ['for 3-5s', { hold: 4 }], ['for 3s to 5s', { hold: 4 }], ['for four seconds', { hold: 4 }], ['for three to five seconds', { hold: 4 }], ['for four more seconds', { hold: 4 }], ['gone after 4s', { hold: 4 }], ['disappears in 4s', { hold: 4 }], ['fades out 4s later', { hold: 4 }], ['until the end', {}], ['stays till the end', {}], ['fades out 2s before the end', { gone: 2 }], ['', {}], ['', {}]];
  const look = [['top', { y: 'top' }], ['at the bottom', { y: 'bottom' }], ['in the middle', { y: 'middle' }], ['centered', { y: 'middle' }], ['50% 30%', { x: 0.5, y: 0.3 }], ['', {}]], ink = [['gold', { c: 1 }], ['in white', { c: 1 }], ['#ff8800', { c: 1 }], ['', {}]], big = [['big', { size: 1.35 }], ['small', { size: 0.7 }], ['', {}]], hand = [['with pen', { pen: true }], ['no pen', { pen: false }], ['print', { style: 'print' }], ['in cursive', { style: 'script' }], ['', {}]];
  const beside = ['no captions', 'cut the first 3 seconds', 'trim from 10s to 15s', 'zoom in at 5s', 'speed it up after 6s', 'captions at the bottom of it', 'start with the laugh at 3s', '', '', ''];
  for (let i = 0; i < 2500 * MORE; i++) {
    const got = [from, long, gone, look, ink, big, hand].map(pick), note = pick(beside), want = Object.assign({ at: null, cue: '', over: null, until: null, hold: null, gone: null, x: null, y: null, size: 1, pen: false, style: 'script', c: 0 }, ...got.map((g) => g[1]));
    const said = got.map((g) => g[0]).filter(Boolean); for (let k = said.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [said[k], said[j]] = [said[j], said[k]]; }
    const tie = note && pick([',', ',', ' and', ' then', '.', ' with']);
    if (note) said.splice(Math.floor(rnd() * (said.length + 1)), 0, note);
    const s = `${pick(['write: ', 'write ', 'handwrite '])}"Built 2 to 9s at the top"${said.map((x, k) => `${x === note ? tie : (k && said[k - 1] === note) || rnd() < 0.6 ? ',' : ''} ${x}`).join('')}`, q = fx(s, 1), w = q.writes[0];
    assert.deepStrictEqual({ at: w.at, cue: w.cue, over: w.over, until: w.until, hold: w.hold, gone: w.gone, x: w.x, y: w.y, size: w.size, pen: w.pen, style: w.style, c: w.color ? 1 : 0 }, want, s);
    assert.deepStrictEqual([w.text, w.ignored, q.rest], ['Built 2 to 9s at the top', [], note], s);
    assert.deepStrictEqual(fx(q.parts.join(' | '), 1).writes, q.writes, `the same after a restart: ${s}`);
  }
}
for (const s of ['fade in 1s', 'fades in over 1s', 'fading in for 2 seconds', '1s fade-in', 'fade in']) { r = fx(`write: "Built" at 2s, ${s}, gold`, 1); const w = r.writes[0]; assert.deepStrictEqual([w.at, w.hold, w.until, w.over], [2, null, null, null], `a fade in never says when it goes: ${s}`); assert.ok(/fad/.test(E.fxLine(r)), 'and the receipt says it is not done'); }
// And the same for joins: which take gives which part, whose sound, cut or not, however it is put.
{
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const T1 = ['1', 'take 1', 'clip 1', 'the first', 'the first one', '#1', 'video 1'], T2 = ['2', 'take 2', 'clip 2', 'the second', 'the second one', '#2', 'video 2'];
  const pair = (a, b) => pick([() => `${a} from ${pick(T1)}, ${b} from ${pick(T2)}`, () => `${b} from ${pick(T2)}, ${a} from ${pick(T1)}`, () => `${a} from ${pick(T1)} and ${b} from ${pick(T2)}`, () => `the ${a} from ${pick(T1)}, the ${b} from ${pick(T2)}`, () => `${a} half from ${pick(T1)}, ${b} half from ${pick(T2)}`, () => `${pick(['1', 'take 1'])} on ${/top|bottom/.test(a) ? pick(['', 'the ']) : 'the '}${a}, ${pick(['2', 'take 2'])} on the ${b}`, () => `${a}: 1, ${b}: 2`, () => `${a} 1, ${b} 2`, () => `split screen, ${a} from 1, ${b} from 2`])();
  const how = [() => ['', 'after', []], () => [pick(['one after the other', 'in order', 'back to back', 'in that order']), 'after', []], () => [pair('top', 'bottom'), 'area', [['bottom', 1]]], () => [pair('left', 'right'), 'area', [['right', 1]]], () => [pair('bottom', 'top'), 'area', [['top', 1]]], () => [pick(['side by side', 'split screen']), 'area', [['right', 1]]], () => ['box 10 55 80 40 from 2', 'area', [['box', 1]]]];
  const sound = [['sound from 1', 0], ['sound from take 2', 1], ['audio from the second one', 1], ['only the sound of take 1', 0], ['use the audio from 2', 1], ['mute 1', 1], ['mute the second one', 0], ['no sound', 'none'], ['sound off', 'none'], ['sound from both', 'all'], ['', 'all'], ['', 'all']];
  const beside = ['no captions', 'keep it dark', 'style: tate', 'no music', 'tighten it up', '', '', ''];
  for (let i = 0; i < 2500 * MORE; i++) {
    const [w, mode, parts] = pick(how)(), [snd, whose] = pick(sound), cut = mode === 'after' && rnd() < 0.3, fill = rnd() < 0.2, note = pick(beside);
    const said = [w, snd, cut ? pick(['cut', 'tighten', 'cut the dead air']) : '', fill ? pick(['fill', 'fill the frame']) : '', note].filter(Boolean);
    const s = rnd() < 0.5 ? `${pick(['join', 'stitch', 'composite', 'Join them'])}${said.length ? `${pick([': ', ', '])}${said.join(', ')}` : ''}` : ['join', ...said].join(' | '), q = fx(s);
    assert.ok(q.join, s); assert.deepStrictEqual([q.join.mode, q.join.parts.map((p) => [p.area, p.take]), q.join.sound, q.join.cut, q.join.fill, q.rest], [mode, parts, whose, cut, fill, note], s);
    const again = fx(q.parts.join(' | ')).join; assert.deepStrictEqual([again.mode, again.parts, again.sound, again.cut], [q.join.mode, q.join.parts, q.join.sound, q.join.cut], `the same after a restart: ${s}`);
  }
}
// Captions, hook, zooms, title cards, music: a bare "no" is followed by code; anything longer is read by the planning call; the old word check stands in when that is down.
for (const [s, off] of [['no captions', 'captions'], ['No captions, no hook.', 'captions hook'], ['style: tate|no captions', 'captions'], ['no zooms or captions', 'captions zooms'], ['no captions and no music', 'captions music'], ['no captions, no hook, no music', 'captions hook music'], ['no captions; without music.|gold', 'captions music'], ['without music', 'music'], ['no subtitles', 'captions'],
  ['keep it dark, no title cards', ''], ['no captions, hook about the keyboard', ''], ['for the first 3 seconds, no captions', ''], ['once the music starts, no captions', ''], ['at the end, no music', ''], ['hook "No phone, no music, no excuses"', ''], ["hook 'no music'", ''], ['no captions over his face', ''], ['no captions for the reel', ''], ['no music but captions', ''], ["don't turn off the captions", ''], ['keep the captions off his face', ''], ['captions off-white', ''], ['no captions until 3s', ''], ['captions on', ''], ['no big captions', ''], ['', '']]) assert.strictEqual(E.bareOff(s).join(' '), off, s);
assert.deepStrictEqual([E.leftOff('no captions for the reel', ['captions']), E.leftOff('no captions over his face', []), E.leftOff('no captions, no zooms', []), E.leftOff('no captions for the reel'), E.leftOff('keep it dark')], [['captions'], [], ['captions', 'zooms'], ['captions'], []], 'read by meaning; bare always; the word check only when the reading is down');
assert.deepStrictEqual(E.parsePlan('{"keep":[0],"off":["Captions","HOOK","colour",7]}', 1).off, ['captions', 'hook']); assert.ok(!('off' in E.parsePlan('{"keep":[0]}', 1)));
// "Leave it alone", however it is said, is read by meaning; with the reading down, the plain ways still count, less what he still names.
const LOOK = ['captions', 'hook', 'zooms', 'titles', 'music', 'cuts'];
for (const s of ['leave the rest alone', 'leave everything else alone', 'leave it as it is', "don't touch anything else", 'do not change the rest', 'nothing else', 'no other changes', 'keep the rest untouched', 'leave it how it is', 'keep everything else the same', 'leave all of the rest alone', 'keep it dark and leave the rest of the video alone']) assert.deepStrictEqual(E.leftOff(s).sort(), LOOK.slice().sort(), s);
assert.deepStrictEqual([E.leftOff('leave the rest alone but add captions').includes('captions'), E.leftOff('leave the rest alone but add captions').length], [false, 5]);
for (const s of ['leave the pauses alone', 'leave me alone at the end', 'keep the same energy', 'keep the colours the same', "don't touch the ending", 'he says leave it to me', 'hook "leave it alone"', 'end on the line about being left alone', 'keep it raw and honest', 'nothing else matters to him', "don't edit it too fast"]) assert.deepStrictEqual(E.leftOff(s), [], s);
assert.deepStrictEqual(E.leftOff('leave the rest alone', []), [], 'the reading decides when there is one');
assert.deepStrictEqual(E.allOfIt([{ id: 0, start: 1, end: 2 }, { id: 1, start: 3, end: 4 }], [1], 6).map((x) => [+x.start.toFixed(2), +x.end.toFixed(2), x.zoom]), [[0, 2.94, false], [2.94, 4.08, true], [4.08, 6, false]]);
assert.deepStrictEqual(E.allOfIt([{ id: 0, start: 0, end: 5.99 }], [0], 6).map((x) => [x.start, x.end]), [[0, 6]]); assert.deepStrictEqual(E.allOfIt([], [], 6), [{ start: 0, end: 6, zoom: false }]);

// An order or a number of takes the join can't follow is sent back, never made another way.
for (const s of ['join 2 and 1 in that order', 'join take 2 and take 1 in that order', 'combine 2 and 1 into one video']) assert.throws(() => fx(s), /in the order of the links/, s);
for (const s of ['join 1 and 3 together', 'join the two clips together', 'join two clips together', 'join both', 'merge both into one video']) assert.throws(() => fx(s, 3), /links/, s);
for (const [s, n] of [['join 1 and 2 together', 2], ['join take 1 and take 2 into one shot', 2], ['join the two clips together', 2], ['join all three together', 3], ['join three clips into one', 3], ['join both', 2]]) assert.ok(fx(s, n).join && !fx(s, n).rest, s);
assert.strictEqual(fx('join | cut the two pauses', 3).rest, 'cut the two pauses');
r = fx('write: "Built", fade in at 2s', 1); assert.deepStrictEqual([r.writes[0].at, r.writes[0].ignored], [2, ['fade in']]);
r = fx('write: "Built", start on "go"', 1); assert.deepStrictEqual([r.writes[0].cue, r.rest], ['go', '']);
{ const H = require('../handwriting'), at = (t) => { const i = H.place([H.parseWrite(t)], 20).items[0]; return [+i.start.toFixed(1), +i.end.toFixed(1)]; }; assert.deepStrictEqual([at('"Built" at the end, for 4s'), at('"Built from scratch" at the end, over 1s, for 4s'), at('"Built" in the last 5s, for 3s'), at('"Built" at 2s, over two to three seconds')], [[16, 20], [16, 20], [15, 18], [2, 20]], 'at the end for 4s is the last four seconds'); }
// Said with or without a comma, the same words mean the same.
for (const [s, want] of [['centered at the top', { y: 'top' }], ['top center', { y: 'top' }], ['stop at 8s', { until: 8 }], ['remove it at 8s', { until: 8 }], ['finish by 6s', { over: 5 }], ['done writing by 6s', { over: 5 }], ['until the last 3 seconds', { gone: 3 }], ['every 5 seconds', { ignored: 'every 5 seconds' }], ['at the end', { ignored: 'at the end' }],
  ['no hook at the start', { rest: 1 }], ['no captions until 5s', { rest: 1 }], ['captions off', { rest: 1 }], ['turn the music down after 9s', { rest: 1 }], ['lower the music', { rest: 1 }], ['fade the music out at 9s', { rest: 1 }], ["don't use music", { rest: 1 }], ["don't put the captions over it", { rest: 1 }], ['and cut the first 3 seconds', { rest: 'cut the first 3 seconds' }], ['with captions at the bottom', { rest: 'captions at the bottom' }], ['with the hook at the top', { rest: 'the hook at the top' }], ['. Zoom in at 5s', { rest: 'Zoom in at 5s' }]]) for (const sep of s[0] === '.' ? [''] : [', ', ' ']) {
  r = fx(`write: "Built" at 1s${sep}${s}`, 1); const w = r.writes[0];
  assert.deepStrictEqual([w.at, w.y, w.over, w.until, w.gone, w.last, w.hold, w.ignored, r.rest], [1, want.y || null, want.over || null, want.until || null, want.gone || null, null, null, want.ignored ? [want.ignored] : [], want.rest === 1 ? s : want.rest || ''], `${sep}${s}`);
}
assert.deepStrictEqual([fx('write: "Built" after 2s', 1).writes[0].at, fx('write: "Built" at 2s and 6s', 1).writes[0].until, fx('write: "Built" between 2 and 6s', 1).writes[0].until], [2, null, 6]);
// About which take goes where and nothing else: followed, or sent back; never made the other way with only a note to say so.
for (const s of ['take 2 first', 'use take 2 first', 'swap them', 'reverse', 'start with 2', '1 then 2', 'picture in picture', '2 in the corner', '50/50', 'stacked', 'mute 1 and 2', 'top 1/3 from 1, bottom 2/3 from 2']) for (const sep of [' | ', ': ']) assert.throws(() => fx(`join${sep}${s}`), /^Error: join/, `join${sep}${s}`);
for (const s of ['captions on top, hook on the bottom', 'the first take is the intro', 'hard cut', 'top 3 moments first', 'keep the second half slower', 'cut on the word go', 'zoom in on 2', 'start with the hook', 'no transition', 'make it 30 seconds', 'put the hook over the first take']) assert.strictEqual(fx(`join | ${s}`).rest, s, 'a note is still a note');
for (const s of ['cut out the pauses', 'remove dead air', 'cut the dead air and the retakes', 'cut the silence']) for (const sep of [' | ', ': ']) assert.deepStrictEqual([fx(`join${sep}${s}`).join.cut, fx(`join${sep}${s}`).rest], [true, ''], s);
for (const s of ['as is', 'leave as is', 'as is, no captions']) for (const sep of [' | ', ': ', ', ']) { r = fx(`join${sep}${s}`); assert.ok(r.asIs && !r.rest, `join${sep}${s}`); assert.deepStrictEqual(fx(r.parts.join(' | ')).asIs, true); }
for (const [s, who] of [["only 1's sound", 0], ["take 2's audio", 1], ['his voice from 1', 0], ['keep both sounds', 'all']]) assert.deepStrictEqual([fx(`join | ${s}`).join.sound, fx(`join | ${s}`).rest], [who, ''], s);
for (const s of ['side-by-side', 'splitscreen', 'split-screen']) assert.deepStrictEqual([fx(`join: ${s}`).join.mode, fx(`join | ${s}`).join.mode, fx(`join ${s}`).join.mode], ['area', 'area', 'area'], s);
for (const s of ['no bars', 'full screen', 'crop to fill']) assert.ok(fx(`join | ${s}`).join.fill, s);
// The receipt says how the order was read, so a misreading is seen before there is a video.
for (const [s, n, want] of [['write: "Built" at 2s, over 3s, until 9s, top, gold, big, print, with pen', 1, '"Built" handwritten on it at 2s, written over 3s, gone at 9s, top, gold, big, print, with the pen'], ['write: "Built" on "go", for 4s, #ff8800, 50% 30% | no captions, no music', 1, '"Built" handwritten on it when he says "go", up for 4s, 50% across, 30% down, #ff8800; no captions, no music; the rest are notes for the edit: "no captions, no music"'],
  ['write: "Built" at 2s | no captions over the writing', 1, '"Built" handwritten on it at 2s; the rest are notes for the edit: "no captions over the writing"'], ['join: top 60% from 1, bottom 40% from 2 at 3s', 2, 'one picture made of the takes: the bottom 40% from take 2 at 3s, the rest from take 1'], ['write: "Built" at 2s | as is', 1, '"Built" handwritten on it at 2s; nothing else changed']]) assert.strictEqual(E.fxLine(fx(s, n)), want);
// Nothing he asks for is ever lost without a word: followed, sent back, or named in the receipt.
{
  const words = (s) => s.toLowerCase().match(/[a-z]{4,}/g) || [];
  const odd = ['picture in picture', 'reverse the order', 'crossfade slowly', 'make it dreamy', 'in the left corner', 'underline them twice', 'teal and thick', 'when he picks up the hammer', 'right after he says "stop"', 'halfway through', 'behind his head', 'three times', 'use the song Rise', 'title card "Day 1"', 'speed it up double', 'put him over the background', 'start with the second take', 'mute the drill noise', 'zoom into the keyboard', 'split evenly'];
  let n = 0;
  for (const base of ['join', 'join, cut', 'join: top from 1, bottom from 2', 'write: "Built" at 2s', 'write "Built" on "go", gold', 'join | write: "Built" at 2s, top', 'write: "Built" at 2s | as is', 'join | as is']) for (const a of odd) for (const b of ['', ...odd]) for (const sep of [' | ', ', ', '; ']) {
    if (a === b) continue;
    let q; const s = [base, a, b].filter(Boolean).join(sep); n++;
    try { q = fx(s); } catch (e) { assert.ok(/^(?:join|write)\b|^two|^"/.test(e.message), `${s} -> ${e.message}`); continue; }
    const seen = `${E.fxLine(q)} ${q.rest}`.toLowerCase();
    for (const w of [...words(a), ...words(b)]) if (!['with', 'them', 'into', 'over'].includes(w)) assert.ok(seen.includes(w), `"${w}" was lost: ${s}\n${seen}`);
  }
  assert.ok(n > 5000);
}
{ const t0 = Date.now(); fx(`write: "x" at 2s, ${'no music, a b '.repeat(600)}`, 1); fx(' '.repeat(5000) + 'join top ' + 'a, '.repeat(1500)); fx(`write: "x" | as is${', no cuts'.repeat(900)} or`, 1); assert.ok(Date.now() - t0 < 3000, 'long notes are quick'); }
assert.ok(/\| join/.test(E.RAW_EDIT_TOOLS) && /write: "/.test(E.RAW_EDIT_TOOLS), 'she is told she can');

// --- the pieces
assert.deepStrictEqual(E.keepSilent([{ start: 0.5, end: 2, zoom: true }], [{ start: 0, end: 3 }, { start: 2.9, end: 6 }], [{ start: 0.6, end: 1.9 }]), [{ start: 0.5, end: 2, zoom: true }, { start: 2.9, end: 6, zoom: false }], 'a take nobody talks in is not cut away as dead air');
const W = (list) => list.map(([start, end]) => ({ start, end })), two = [{ start: 0, end: 4 }, { start: 3.93, end: 12 }], ends = (segs) => segs.map((s) => [+s.start.toFixed(2), +s.end.toFixed(2)]);
for (const last of [3.85, 4.0, 4.15, 4.4]) { const k = E.keepSilent([{ start: 0.3, end: last + 0.08 }], two, W([[0.3, 0.8], [3.4, last]])); assert.ok(k[k.length - 1].end === 12 && k[k.length - 1].start <= 4, `a word heard late (${last}) never costs him the recording after it: ${ends(k)}`); }
assert.deepStrictEqual(ends(E.keepSilent([{ start: 7.87, end: 10 }], [{ start: 0, end: 8 }, { start: 7.93, end: 12 }], W([[7.93, 8.2], [8.3, 9.9]]))), [[0, 8], [8, 10]], 'nor the one before it');
const three = [{ start: 0, end: 4 }, { start: 3.9, end: 6.9, heard: false }, { start: 6.8, end: 11.8 }];
assert.deepStrictEqual(ends(E.keepSilent([{ start: 0.24, end: 10.68 }], three, W([[0.3, 3.7], [3.8, 7.4], [7.5, 10.6]]))), [[0.24, 3.9], [3.9, 6.9], [6.9, 10.68]], 'one stretch of talk running across a silent take keeps both its sides');
assert.deepStrictEqual(ends(E.keepSilent([{ start: 0.3, end: 2 }, { start: 5, end: 6 }], two, W([[0.3, 2], [5, 5.4], [5.4, 6]]))), [[0.3, 2], [5, 6]], 'a take he does talk in is cut to his words');
assert.strictEqual(E.unmap(2.5, [{ start: 1, end: 3 }, { start: 10, end: 12 }]), 10.5);
assert.ok(!/split/.test(E.wholeFit({ w: 1080, h: 1920 })) && /gblur/.test(E.wholeFit({ w: 1440, h: 3120 })) && !/gblur/.test(E.wholeFit({ w: 1440, h: 3120 }, true)));

// Found by the eighth review: a place and a pen that only sound like a graphic, a take's voice, "volume", the sound staying as it is, over the original.
for (const [s, y, rest] of [['gold, lower third with the pen showing', 'bottom', ''], ['gold, lower third with pen', 'bottom', ''], ['gold, lower third with a pen', 'bottom', ''], ['lower third with gold ink', 'bottom', ''], ['gold, lower third with my name on it', null, 'lower third with my name on it'], ['gold, lower third with a black bar', null, 'lower third with a black bar'],
  ['gold, bottom, just that on top of the original', 'bottom', 'just that on top of the original'], ['gold, on top of his original video', null, 'on top of his original video'], ['gold, on top of everything', null, 'on top of everything'], ['gold, on top', 'top', ''], ['gold, on top of the screen', 'top', '']]) {
  const q = fx(`write: "Built" at 2s, ${s}`, 1); assert.deepStrictEqual([q.writes[0].at, q.writes[0].y || null, !!q.writes[0].color, q.rest], [2, y, true, rest], s); if (/pen/.test(s)) assert.ok(q.writes[0].pen, s);
}
assert.strictEqual(fx('write: "Built" at 2s, lower third with white text', 1).writes[0].y, 'bottom');
for (const s of ['his voice from the top video', 'use his voice from the top video', 'use the top video for the voice', 'the voice on the left one', 'the talking on video 2 is what we want', 'lower the volume of the first one']) assert.throws(() => fx(`join | ${s}`), /whose sound/, s);
for (const s of ['start when he starts talking in the first clip', 'he stops talking at the end of the first clip, cut it there', "don't touch the audio", 'zoom in when his voice gets loud in the last clip', 'captions follow his voice', 'keep only his voice', 'make his voice clear', 'music volume down in the last clip']) assert.deepStrictEqual([fx(`join | ${s}`).join.sound, fx(`join | ${s}`).rest], ['all', s], s);
for (const s of ['turn the volume off', 'no volume', 'volume off', 'keep the sound off']) {
  for (const k of [` | as is | ${s}`, ` | as is, ${s}`, ` | ${s}, as is`]) { const q = fx(`write: "Built" at 2s${k}`, 1); assert.deepStrictEqual([q.asIs, E.bareOff(q.rest)], [true, ['sound']], k); }
  assert.deepStrictEqual(E.bareOff(fx(`write: "Built" at 2s | ${s}`, 1).rest), ['sound'], s); assert.strictEqual(fx(`join | ${s}`).join.sound, 'none', s);
}
for (const s of ['original audio', 'sound on', 'natural sound', 'his voice stays', 'with my voice still on it', "don't touch the audio", 'keep the original sound']) for (const k of [` | as is | ${s}`, ` | as is, ${s}`]) { const q = fx(`write: "Built" at 2s${k}`, 1); assert.deepStrictEqual([q.asIs, E.bareOff(q.rest)], [true, []], k); }
for (const s of ["don't add anything", 'do not change anything else', "and don't touch anything"]) assert.ok(fx(`write: "Built" at 2s | as is, ${s}`, 1).asIs, s);
for (const s of ['as is, turn the volume up', 'as is | turn the sound down', 'as is | sound', "as is, don't add captions"]) assert.throws(() => fx(`write: "Built" at 2s | ${s}`, 1), /"as is"/, s);
assert.deepStrictEqual(E.bareOff('music volume off'), [], 'the music is not the sound');

// The ninth review: "no sound on" is no sound; one take's sound is followed or sent back wherever it is said; the same on both is no order about one.
for (const s of ['as is, no sound on', 'as is, without the sound on', 'as is with no sound on', 'as is, no music, no sound on', 'as is, no sound on it']) { r = fx(`write: "Built" at 2s | ${s}`, 1); assert.deepStrictEqual([r.asIs, E.bareOff(r.rest)], [true, ['sound']], s); r = fx(`join | ${s}`); assert.ok(r.asIs && (r.join.sound === 'none' || E.bareOff(r.rest).includes('sound')), s); }
for (const [s, who] of [['I want to hear the first one', 0], ['he wants to hear the first take, not the second', 0], ['turn the sound off on the second clip', 0], ['we only need to hear clip 1, turn the other one off', 0], ['sound off on both', 'none'], ['no sound on either', 'none'], ['mute either one', 'none'], ['keep the volume the same on both', 'all'], ['match the audio levels of both clips', 'all'], ['clean up the sound on both clips', 'all'], ['I want to hear him talking in both', 'all']]) assert.strictEqual(fx(`join | ${s}`).join.sound, who, s);
for (const s of ['captions at the bottom and sound from take 2', 'captions at the bottom with the sound from take 2', "zoom in on take 1 and use take 2's audio", 'zoom in on the first take and mute the second']) assert.throws(() => fx(`join | ${s}`), /^Error: join:/, s);
// The tenth review: the writing's own clause begins again after something else's; a take named by what is in it is asked about; three takes' sound.
for (const [s, y, c] of [['captions at the bottom and put the writing at the top', 'top', null], ['captions in white but the writing in gold', null, 240], ['captions stay white but make the writing gold', null, 240], ['hook is at the top so put it at the bottom', 'bottom', null], ['gold, move captions up so it fits at the bottom', 'bottom', 240], ['keep the bottom clear and put it at the top', 'top', null], ["he's wearing black so make it white", null, 250], ['in the white ink', null, 250], ['in a big white font', null, 250]]) { const w = fx(`write: "Built" at 2s, ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y || null, w.color ? w.color[0] : null], [2, y, c], s); }
for (const [s, n, who] of [['use my voice from take 2 over the whole thing', 2, 1], ['use my voice from take 2', 3, 1], ['only my voice from the second video', 2, 1], ['my voice from the first clip, nothing from the second', 2, 0], ['sound from 1, not 2', 2, 0], ['keep the sound on the whole video', 2, 'all'], ['not the second half', 2, 'all']]) assert.strictEqual(fx(`join | ${s}`, n).join.sound, who, s);
for (const s of ['the sound should come from the keyboard one', 'use the sound from the talking one']) assert.throws(() => fx(`join | ${s}`), /say whose sound/, s);
for (const s of ['take the sound off the second one', 'mute 2', 'sound from 1 and 3']) assert.throws(() => fx(`join | ${s}`, 3), /with 3 takes the sound is/, s);
// The eleventh review: what the words are is no thing beside them, clothes keep their colour, and a sound that stays is never in the way.
for (const [s, at, y, c] of [['his name "Tarell" at 2s in gold at the bottom', 2, 'bottom', 240], ['the price "$497" at 3 seconds in gold', 3, null, 240], ['my phone number "301" at the bottom at 5s', 5, 'bottom', null], ['the hook "Stop" at 1s, top', 1, 'top', null], ['"$497" price in gold at 3s', 3, null, 240], ['"Tarell" his name at the bottom, gold, at 2s', 2, 'bottom', 240], ['"x.com" website at the bottom, white', null, 'bottom', 250], ['"Stop" for the hook at 1s, top, gold', 1, 'top', 240], ['"Day one" title card at 2s', 2, null, null], ['"Tarell" (his name) at the bottom', null, 'bottom', null],
  ['"Built" at 2s, he\'s wearing a white shirt', 2, null, null], ['"Built" at 2s, my shirt is white', 2, null, null], ['"Built" at 2s, gold, my shirt is white', 2, null, 240], ['"Built" at 2s, the writing is white', 2, null, 250], ['"Built" at 2s, gold, his voice is low in the mix', 2, null, 240], ['"Built" at 2s, low on the screen', 2, 'bottom', null], ['"Built" at 2s, low in the frame', 2, 'bottom', null]]) { const w = fx(`write: ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.y || null, w.color ? w.color[0] : null, w.hold, w.until], [at, y, c, null, null], s); }
for (const [s, want] of [['at 2s on the screen, gold', [2, null, null, null]], ['from 2s to 9s on the screen', [2, 9, null, null]], ['at 2s on the screen for 4s', [2, null, 4, null]], ['over 3 seconds on the screen', [null, null, null, 3]], ['until 9s on the screen', [null, 9, null, null]], ['at 1.5s on screen', [1.5, null, null, null]], ['2 seconds on screen', [null, null, 2, null]], ['at 3s, 2 seconds on the screen', [3, null, 2, null]]]) { const w = fx(`write: "Built" ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.until, w.hold, w.over], want, s); }
for (const s of ['no music, keep the original sound', 'original audio, no music', 'original sound only', 'just his voice, no music', 'no sound effects', 'the video has no sound']) { r = fx(`write: "Built" at 2s | as is | ${s}`, 1); assert.deepStrictEqual([r.asIs, E.bareOff(r.rest).includes('sound')], [true, false], s); }
for (const s of ['original sound only', 'just the sound of the video, no music', 'just his voice', 'keep that vibe']) assert.deepStrictEqual([fx(`join | ${s}`).join.sound, fx(`join | ${s}`).rest], ['all', s], s);
for (const s of ['take the sound off both of them', 'turn the sound off on both', 'mute the whole video', 'mute it all', 'but make the video silent', 'mute the whole thing']) assert.strictEqual(fx(`join | ${s}`).join.sound, 'none', s);
for (const s of ['mute the whole video', 'mute it all', 'make the video silent', 'silence the original', 'but make the video silent']) { r = fx(`write: "Built" at 2s | as is | ${s}`, 1); assert.deepStrictEqual([r.asIs, E.bareOff(r.rest)], [true, ['sound']], s); }
for (const s of ['captions big and mute it', 'keep it dark, no sound', 'yellow captions but mute it']) assert.throws(() => fx(`write: "Built" at 2s | as is | ${s}`, 1), /no sound/, `never just left out: ${s}`);
for (const s of ['slow music, real low under his voice', "he'll add a trending sound on Instagram", 'captions big, sound normal']) assert.ok(fx(`write: "Built" at 2s | as is | ${s}`, 1).asIs, `no order about his sound: ${s}`);
for (const [s, who] of [['use my voice from clip 2 over both', 1], ["that's sound from 1", 0], ['only my voice and the keyboard sounds', 'all']]) assert.strictEqual(fx(`join | ${s}`).join.sound, who, s);
for (const s of ["I'm talking in the second one, use that sound", "use the sound where I'm talking", 'the second one has the good sound', "use the sound from the one where I'm talking"]) assert.throws(() => fx(`join | ${s}`), /say whose sound/, s);
// Whose sound, in every way of saying it: followed right or sent back, never left at both takes' sound; and a word about the sound that picks no take never stops a join.
{
  const ref = [['take 2',1],['clip 2',1],['video 2',1],['the second one',1],['the second clip',1],['the second video',1],['the last one',1],['take one',0],['the first one',0],['the first take',0],['the first video',0],['number 2',1],['the left one',null],['the one on the right',null],['the top video',null],['the bottom one',null],['the keyboard one',null],['the talking clip',null],["the one where I'm talking",null],['the other one',null]];
  const sounds = ['the sound','his sound','the audio','his voice','my voice','the sound only','sound'];
  const orders = [];for(const [f,w] of ref){for(const s of sounds)for(const v of ['use ','keep ','only ','just ','only use ','take ','go with ','I want ','we need ','play ',''])for(const p of ['from','of','on','in'])orders.push([`${v}${s} ${p} ${f}`,w]);
  for(const v of ['mute ','silence ','no sound on ','no sound from ','turn off the sound on ','turn the sound off on ','kill the audio on ','drop the sound from ','take the sound off ','remove the audio from ','cut the sound on '])orders.push([v+f,w==null?null:1-w]);
  orders.push([`I only want to hear ${f}`,w],[`only hear ${f}`,w],[`I want to hear him from ${f}`,w],[`let me hear ${f}`,w]);}
  for(const [f,w] of [["take 2's",1],["the second one's",1],["the second clip's",1],["the first one's",0],["the talking clip's",null]])for(const v of ['use ','keep ','only ','just ',''])for(const s of ['sound','audio','voice'])orders.push([`${v}${f} ${s}`,w]);
  const all = ['make it sound like one take','make it look and sound like one video','make the sound smooth','the sound should be clean',"don't cut off the audio","don't let the sound jump between clips","don't mute anything",'keep the sound','keep all the sound','leave the sound alone','I want to hear everything','hear both of them','the sound is fine','both voices','keep his voice','his voice is the main thing','clean up the audio','match the sound levels','louder voice','captions follow his voice','the first thing he says is the hook','zoom in when he talks','no weird sound at the cut','the sound has to line up with the picture','sync the audio','keep the typing sounds','I like the keyboard sounds','let the keyboard sound play','end when the sound ends','music under his voice','the audio on both is good','fade the sound at the end','smooth out the sound between takes','keep the sound in both clips','natural sound the whole way','same sound the whole way through','the last word is the hook','the voice should be clear'];
  let followed = 0, back = 0;
  for (const pre of ['join | ', 'join, ', 'join: top from 1, bottom from 2 | ']) for (const [x, who] of orders) { let q; try { q = fx(pre + x, 2); } catch (e) { assert.ok(/^(?:join|"join)/.test(e.message), `${pre}${x}: ${e.message}`); back++; continue; } assert.strictEqual(q.join && q.join.sound, who, `${pre}${x}`); followed++; }
  assert.ok(followed > back, `${followed} followed, ${back} sent back`);
  for (const pre of ['join | ', 'join: top from 1, bottom from 2 | ']) for (const x of all) assert.strictEqual(fx(pre + x, 2).join.sound, 'all', `${pre}${x}`);
}
// The twelfth review: a title card after a comma is a card, and what stays or is only a moment stops nothing.
for (const s of ['title card at 5s', 'title card in white', 'title at the top', 'his name at the bottom']) { r = fx(`write: "Built", ${s}`, 1); const w = r.writes[0]; assert.deepStrictEqual([w.at, w.y || null, w.color || null, r.rest], [null, null, null, s], s); }
for (const s of [' | as is | sound stays the same', " | as is | don't mute it", ' | as is | no changes to the sound', ' when the typing sound starts | as is']) { r = fx(`write: "Built" at 2s${s}`, 1); assert.deepStrictEqual([r.asIs, r.writes[0].at, E.bareOff(r.rest)], [true, 2, []], s); }
r = fx('join | write: "Built" at 2s, gold, sound from both | as is'); assert.deepStrictEqual([r.asIs, r.join.sound, r.writes[0].at], [true, 'all', 2]);
r = fx('write: "Built" at 2s, lower third with captions off', 1); assert.deepStrictEqual([r.writes[0].y, E.bareOff(r.rest).length + /captions off/.test(r.rest)], ['bottom', 1]);
for (const [s, at, y] of [['write his name, "Tarell Burrus", at 2s, gold, bottom', 2, 'bottom'], ['write the website: "x.com" at 3s, top', 3, 'top']]) { const w = fx(s, 1).writes[0]; assert.deepStrictEqual([w.at, w.y], [at, y], s); }
for (const s of ['take 1 is him talking to the camera, take 2 is just typing sounds', 'keep the sound on the second clip too']) assert.strictEqual(fx(`join | ${s}`).join.sound, 'all', s);
// The thirteenth review: a box is a part of the picture wherever it stands; a reason in front never hides whose sound.
for (const [s, n, kept] of [['join: box 5 5 40 40 from 2, box 55 5 40 40 from 3', 3, 2], ['join: top from 1, bottom from 2, box 30 30 40 40 from 3', 3, 2], ['join: top from 1, box 10 55 80 40 from 2, bottom from 3', 3, 2], ['join: bottom from 2 at 3s, box 5 5 30 20 from 3 at 6s', 3, 2], ['join: box 0 0 50 50 from 1, box 50 50 50 50 from 2', 2, 1], ['join | box 5 5 40 40 from 2, box 55 5 40 40 from 3', 3, 2], ['join: box 10 55 80 40 from 2, captions at the top', 2, 1], ['join | a box 5 5 40 40 from take 2, sound from 1', 2, 1]]) { r = fx(s, n); assert.deepStrictEqual([r.join.mode, r.join.parts.length], ['area', kept], s); assert.deepStrictEqual(fx(r.parts.join(' | '), n).join.parts, r.join.parts, `the same after a restart: ${s}`); }
for (const s of ['join: box 10 55 80 40 from 2 until 8s', 'join: box 10 55 80 40 from 2 at the end', 'join: photo from 2 at the top', 'join: background from 2', 'join: circle in the corner from 2']) assert.throws(() => fx(s), /join/, `never made another way: ${s}`);
for (const [s, who] of [["take 2 has wind noise so just use take 1's sound", 0], ['the second one is windy so use the sound from the first', 0], ['take 2 has wind noise, mute it', 0], ['take 2 is windy so use the sound from take 1', 0], ["take 2 has bad sound so use take 1's sound", 0], ['take 2 has an echo so sound from take 1', 0], ['take 2 is loud so mute it', 0], ['the first one is noisy, mute it', 1], ['take 2 is just typing sounds', 'all'], ['take 1 is him talking, so zoom in', 'all']]) for (const pre of ['join | ', 'join: top from 1, bottom from 2 | ']) assert.strictEqual(fx(pre + s).join.sound, who, pre + s);
// "from 2 at 3s" names no part of the picture: sent back with one that does, wherever it is said; what the reason teaches works as written.
for (const s of ['join: from 2 at 3s', 'join | from 2 at 3s', 'join | take 2 at 5s']) assert.throws(() => fx(s), /bottom from 2 at 3s/, s);
assert.deepStrictEqual(fx('join: bottom from 2 at 3s').join.parts.map((p) => [p.area, p.take, p.at]), [['bottom', 1, 3]]);
// The last review: a style named beside a join still counts, "for the hook" in one breath leaves the pen its own, a box "from the second one and mute" is both.
for (const s of ['join, cut, no music | style: tate', 'join, style: tate, no captions', 'join, no captions, tate style', 'join: top from 1, bottom from 2, no captions | style: tate']) assert.ok(/^\s*(?:style: tate|tate style)/.test(fx(s).rest), `${s} -> ${fx(s).rest}`);
assert.ok(!/^same style/.test(fx('join, no captions, same style as before').rest), 'only a style he has');
for (const [s, at, c, size] of [['big gold for the hook at 1s', 1, 240, 1.35], ['for the hook in gold at 1s', 1, 240, 1], ['at 1s for the hook in big white letters', 1, 250, 1.35], ['from 0 to 3s for the hook in gold', 0, 240, 1], ['big and gold for the hook', null, 240, 1.35], ['at 2s, gold for the hook', 2, null, 1]]) { const w = fx(`write: "Stop" ${s}`, 1).writes[0]; assert.deepStrictEqual([w.at, w.color ? w.color[0] : null, w.size], [at, c, size], s); }
for (const s of ['join, box 55 5 40 40 from the second one and mute', 'join: box 55 5 40 40 from the second one and no sound', 'join box 5 5 40 40 from 2 and no sound and keep it dark']) assert.deepStrictEqual([fx(s).join.parts.length, fx(s).join.sound], [1, 'none'], s);
assert.throws(() => fx("write: \"L\" at 3s | as is, there's wind in the audio so cut the sound", 1), /as is, no sound/);
// Whose place, colour and time it is, checked against orders put together from pieces with a known meaning: the writing keeps every one that is its
// own, takes none that is something else's, and what is said of the other thing is always named. What nobody could say for sure comes back.
{
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const own = {
    time: [['at 2s', (w) => w.at === 2], ['at 3 seconds', (w) => w.at === 3], ['in the last 3 seconds', (w) => w.last === 3], ['on "day one"', (w) => w.cue === 'day one']],
    end: [['until 9s', (w) => w.until === 9], ['gone at 8s', (w) => w.until === 8], ['for 4s', (w) => w.hold === 4], ['for three seconds', (w) => w.hold === 3]],
    over: [['over 3s', (w) => w.over === 3], ['over two seconds', (w) => w.over === 2], ['over about 3 seconds', (w) => w.over === 3]],
    place: [['at the top', (w) => w.y === 'top'], ['top', (w) => w.y === 'top'], ['in the lower third', (w) => w.y === 'bottom'], ['at the bottom', (w) => w.y === 'bottom'], ['in the middle', (w) => w.y === 'middle']],
    colour: [['gold', (w) => !!w.color && w.color[2] === 120], ['in white', (w) => !!w.color && w.color[0] === 250], ['red', (w) => !!w.color && w.color[0] === 226]],
    size: [['big', (w) => w.size === 1.35], ['small', (w) => w.size === 0.7], ['big letters', (w) => w.size === 1.35]],
    pen: [['with pen', (w) => w.pen === true], ['with the pen showing', (w) => w.pen === true]],
  };
  // Said of the writing itself, or of where it stands to something else.
  const beside = ['under his face', 'above his face', 'beside his name', 'over the dark background', 'above the captions', 'below the hook', 'under the title card', 'with a black outline', 'with a white border', 'with a circle around it', 'and a circle around it', 'with a box behind it', "so it doesn't cover the captions", 'clear of the captions', 'as the hook', 'after the hook', 'above the yellow captions', 'once the title is gone', 'not too big', 'not white', 'on top of the original', 'like a banner', 'next to his face', 'right above his head', 'behind his shoulder', 'over the logo', 'with a thick white outline', 'with a drop shadow', 'with a glow', 'with an arrow pointing at it', 'underlined', 'but not at the top', 'without covering his face', 'away from the subtitles', 'while the captions are at the bottom', 'matching the captions', 'before the hook', 'in front of the background', 'to the left of the logo', 'nothing too big', 'not in red', 'just that on top of the original', 'in his own handwriting', 'like he is writing it', 'nice and neat', 'lower than the hook', 'instead of the captions', 'as a title', 'on his black shirt', 'over the white wall', 'next to a red car', 'on the big blue door'];
  // Said of something else.
  const note = ['yellow captions at the bottom', 'subtitles at the top in white', 'captions big and yellow', 'the logo in the top corner', 'hook at the top until 3s', 'white text for the subtitles', 'no captions', 'move the captions to the middle', 'keep the captions small', 'small gold watermark at the bottom', 'music from 5s', 'zoom in at 4s', 'title card at 6s in red', 'leave the rest alone', 'blue hook at the top', 'no captions while it is up', 'keep the subtitles white', 'put the logo bottom right', 'captions in yellow', 'the captions should be big', 'bold white captions', 'hide the captions until 5s', 'a red arrow on the door', 'price tag in gold at 3s', 'countdown at the top', 'his name in the lower third in white', 'slow zoom for the last 3 seconds', 'fade to black at the end', 'cut the first 2 seconds', 'keep the music low', 'black bar at the bottom for the captions', 'subtitles on the bottom, white', 'captions stay small and white', 'the title card at the top is red', 'turn the captions off after 6s', 'no hook', 'highlight the key words in gold', 'make the music louder at 5s', 'blur the background', 'emoji at the end', 'the text in the captions should be red', 'captions under it in white', 'use the white logo', 'website at the bottom in white', 'phone number at the top', 'what he says in white at the bottom', 'keep the bottom clear', 'stay off the bottom', 'nothing at the top', 'anywhere but the middle', 'leave room at the bottom', 'the bottom is for captions', 'top is taken by the hook'];
  let asked = 0, done = 0;
  for (let i = 0; i < 8000 * MORE; i++) {
    const kinds = Object.keys(own).filter(() => rnd() < 0.3); if (!kinds.length) continue;
    const told = kinds.map((k) => pick(own[k])), mine = rnd() < 0.55, x = pick(mine ? beside : note), bits = told.map((t) => t[0]).sort(() => rnd() - 0.5);
    if (mine) bits.splice(Math.floor(rnd() * (bits.length + 1)), 0, x);
    for (const [k, b] of bits.entries()) if (rnd() < 0.15 && /^(?:at \d|until|over \w+ (?:s|sec)|at the (?:top|bottom)|in the (?:middle|last))/.test(b)) bits[k] = `${b} on the screen`; // "at 2s on the screen" is when, not how long
    let s = pick(['write: "Built"', 'write: "Built"', 'write: "Built"', /^as /.test(x) ? 'write: "Built"' : 'write "Built"', 'write: his name "Built"', 'write: the price "Built"', 'write: my website "Built"']); for (const [k, b] of bits.entries()) s += (k ? pick([', ', ', ', ' ', ' ', ' and ']) : pick([' ', ' ', ', '])) + b;
    if (!mine) s += pick([', ', ' | ', '; ', ', and ']) + x;
    if (/(?:cover the captions|clear of the captions|away from the subtitles|lower than the hook) (?:at the|in the|top)|(?:title is gone|hook) (?:at \d|gone|over|in the last|on )/.test(s)) continue; // nobody could say whose that is
    let q; try { q = fx(s, 1); } catch (e) { assert.ok(/is that for the writing or not/.test(e.message), `${s}: ${e.message}`); asked++; continue; }
    assert.ok(q.writes.length, `not read as writing at all: ${s}`);
    const w = q.writes[0], has = { time: w.at != null || !!w.cue || w.last != null, end: w.until != null || w.hold != null || w.gone != null, over: w.over != null, place: !!w.y || w.x != null, colour: !!w.color, size: w.size !== 1, pen: !!w.pen }; done++;
    assert.deepStrictEqual(told.filter((t) => !t[1](w)).map((t) => t[0]), [], `its own, lost: ${s}`);
    assert.deepStrictEqual(Object.keys(has).filter((k) => has[k] && !kinds.includes(k)), [], `not its own, taken: ${s}`);
    const word = /captions|hook|title|face|name|background|outline|border|circle|box|logo|subtitles|watermark|music|zoom|alone|original|shadow|glow|arrow|head|shoulder|tag|countdown|emoji|neat|banner|shirt|wall|car\b|door|website|phone|says|bottom|middle/.exec(x);
    if (word) assert.ok(`${E.fxLine(q)}|${q.rest}`.includes(word[0]), `never named: ${s}`);
  }
  assert.ok(done > 5000 * MORE && asked < done * 0.02, `${done} read, ${asked} asked about`);
}

(async () => {
  try {
    const room = F.room();
    world.files[id('ONE')] = await F.film(at('1.mp4'), room, { secs: 2, who: (t) => ({ x: 30 + t * 20, y: 380, w: 50, h: 120, rgb: [230, 30, 30] }) });
    world.files[id('TWO')] = await F.film(at('2.mp4'), room, { secs: 2, cam: { x: 458, y: 744, zoom: 1.03 }, who: () => ({ x: 260, y: 380, w: 50, h: 120, rgb: [30, 60, 230] }) });
    world.files[id('TALK')] = await F.film(at('3.mp4'), room, { secs: 4, tone: 300, who: () => ({ x: 100, y: 380, w: 50, h: 120, rgb: [40, 200, 60] }) });

    // Two silent recordings, one shot, two pieces of handwriting.
    let o = await edit(`${url('ONE')}, ${url('TWO')} | join | write: "Built from scratch" at 0.5s, over 1s, top, gold, until 2.5s | write: "by hand" at 2.6s, bottom`);
    assert.ok(/1 video now/.test(o.said) && /one after the other in the order of the links/.test(o.said) && /"Built from scratch" handwritten/.test(o.said), o.said);
    assert.ok(/2 takes joined into one shot/.test(o.text) && /take 2 lined up with take 1/.test(o.text) && /handwritten on it: "Built from scratch"/.test(o.text) && /nobody talks in it/.test(o.text), o.text);
    assert.strictEqual(world.sent.length, 2, 'one message and one video');
    assert.deepStrictEqual([world.heard, world.asked], [0, 0], 'nothing to hear: no transcript or plan paid for');
    const rate = (file) => { const e = require('child_process').spawnSync(require('ffmpeg-static'), ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr; return Number((/, ([\d.]+) fps/.exec(e) || [])[1]); };
    assert.strictEqual(rate(o.file), 30, 'as smooth as it was filmed');
    let i = await T.probe(o.file); assert.deepStrictEqual([i.w, i.h, i.audio], [1080, 1920, true]); assert.ok(Math.abs(i.dur - 3.85) < 0.12, `both takes, whole: ${i.dur}`);
    const red = (px) => { let n = 0; for (let k = 0; k < px.length; k += 3) if (px[k] > 180 && px[k + 1] < 90 && px[k + 2] < 90) n++; return n; }, blue = (px) => { let n = 0; for (let k = 0; k < px.length; k += 3) if (px[k + 2] > 160 && px[k] < 90 && px[k + 1] < 110) n++; return n; };
    assert.ok(red(F.grab(o.file, 0.2, 270, 480)) > 1000 && blue(F.grab(o.file, 3.2, 270, 480)) > 1000, 'take 1, then take 2');
    const pic = (file, t) => { const p = F.grab(file, t, 270, 480), g = Buffer.alloc(p.length / 3); for (let k = 0; k < g.length; k++) g[k] = (p[k * 3] + p[k * 3 + 1] + p[k * 3 + 2]) / 3; return g.subarray(0, 270 * 170); };
    assert.ok(F.diff(pic(o.file, 0.3), pic(o.file, 2.2)) > 1.5 && F.diff(pic(o.file, 0.3), pic(o.file, 2.7)) < 1.5, 'the words are on it, then gone when he said');
    if (process.env.SAMPLES) fs.copyFileSync(o.file, path.join(process.env.SAMPLES, 'edit-joined-written.mp4'));
    assert.deepStrictEqual(fs.readdirSync(at('jobs')), [], 'the working folder goes when it is done');

    // Silent footage with something asked for in the notes: done, and what can't be is said.
    world.songs = [{ id: id('SONG'), name: 'dark.mp3' }]; world.files[id('SONG')] = at('song.mp3');
    await T.ff(['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=700:d=2', world.files[id('SONG')]]);
    world.plan = '{"hook":"Watch this","music":"dark.mp3","title":"","left":"a slow zoom"}';
    o = await edit(`${url('ONE')}, ${url('TWO')} | join | put "Watch this" on top, dark music, a slow zoom`);
    assert.ok(/hook "Watch this"/.test(o.text) && /music: dark\.mp3/.test(o.text) && /not done: a slow zoom/.test(o.text), o.text); assert.ok(F.loud(o.file, 700, 0.5, 2) > 0.005, 'the song is on it');
    const top = F.grab(o.file, 1, 270, 480); let white = 0; for (let y = 50; y < 90; y++) for (let x = 60; x < 210; x++) if (top[(y * 270 + x) * 3] > 235) white++; assert.ok(white > 600, `the line is on top: ${white}`);
    world.songs = []; world.plan = '{}'; world.heard = 0; world.asked = 0;

    // Side by side in one picture, left alone otherwise.
    o = await edit(`${url('ONE')}, ${url('TWO')} | join: left from 1, right from 2 | as is`);
    const p = F.grab(o.file, 1, 270, 480); assert.ok(red(p) > 1000 && blue(p) > 1000, 'both people in the same picture');
    assert.ok(/the right comes from take 2/.test(o.text) && !/captions|hook|music/.test(o.text), o.text);

    // Talking footage: the usual cut and captions, and the words written as he says them.
    world.words = [['So', 0.3, 0.5], ['this', 0.5, 0.8], ['is', 0.8, 1], ['day', 1, 1.3], ['one.', 1.3, 1.6], ['Right', 3, 3.3], ['here.', 3.3, 3.7]].map(([word, start, end]) => ({ word, start, end }));
    world.plan = '{"keep":[0,1],"zoom":[1],"hook":"Where it began","keywords":["day"],"titles":[{"id":0,"text":"Day one"}],"title":"Day one"}';
    o = await edit(`${url('TALK')} | keep it tight | write: "Day one" on "day one", over 0.6s, middle, white`);
    assert.ok(/dead air cut/.test(o.text) && /captions, hook "Where it began", 1 punch-ins/.test(o.text) && /"Day one" \(written from 0\.8s/.test(o.text), o.text);
    assert.strictEqual(rate(o.file), 30);
    i = await T.probe(o.file); assert.ok(i.dur > 1.9 && i.dur < 2.6, `cut as always: ${i.dur}`);
    // The same footage as is: whole, nothing added, and no transcript.
    world.heard = 0; world.asked = 0;
    o = await edit(`${url('TALK')} | as is | write: "Day one" at 1s`);
    i = await T.probe(o.file); assert.ok(Math.abs(i.dur - 4) < 0.1 && i.audio && !world.heard && !world.asked, 'whole, with its sound'); assert.ok(F.loud(o.file, 300, 0.5, 3.5) > 0.05);

    // Sound that starts late, or has a hole in it, stays with its picture.
    const late = at('late.mp4'); await T.ff(['-loglevel', 'error', '-y', '-i', world.files[id('ONE')], '-itsoffset', '1', '-f', 'lavfi', '-i', 'sine=900:d=1', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', late]);
    world.files[id('LATE')] = late;
    { const w = world.words; world.words = [{ word: 'Hm.', start: 1.2, end: 1.6 }]; world.plan = '{"keep":[0]}'; o = await edit(`${url('LATE')} | no cuts | write: "Hi" at 0s`); assert.ok(F.loud(o.file, 900, 0.1, 0.8) < 0.01 && F.loud(o.file, 900, 1.2, 1.9) > 0.04, 'nor does "no cuts" move it'); world.words = w; }
    // A picture that starts after its sound: "no cuts" keeps the two together.
    { const shifted = at('shift.mp4'); await T.ff(['-loglevel', 'error', '-y', '-itsoffset', '0.8', '-i', world.files[id('ONE')], '-f', 'lavfi', '-i', 'sine=900:d=2.8', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', shifted]); world.files[id('SHIFT')] = shifted;
      const w = world.words; world.words = [{ word: 'Hm.', start: 1.2, end: 1.6 }]; world.plan = '{"keep":[0]}';
      const where = (f, t) => { const p = F.grab(f, t, 270, 480); let n = 0, sum = 0; for (let k = 0; k < p.length; k += 3) if (p[k] > 180 && p[k + 1] < 90 && p[k + 2] < 90) { n++; sum += (k / 3) % 270; } return sum / n; };
      const whole = (await edit(`${url('SHIFT')} | as is | write: "Hi" at 0s, top`)).file, uncut = (await edit(`${url('SHIFT')} | no cuts, no captions, no hook | write: "Hi" at 0s, top`)).file; assert.ok(Math.abs(where(whole, 2.2) - where(uncut, 2.2)) < 1, `the same moment in both: ${where(whole, 2.2)} ${where(uncut, 2.2)}`); world.words = w; }
    o = await edit(`${url('LATE')} | as is | write: "Hi" at 0s`);
    assert.ok(F.loud(o.file, 900, 0.1, 0.8) < 0.01 && F.loud(o.file, 900, 1.2, 1.9) > 0.04, 'a sound that starts at 1s still starts at 1s');
    // A screen recorder that stops writing pictures while he keeps talking: not a word is lost, and it is said.
    const still = at('still.mp4'); await T.ff(['-loglevel', 'error', '-y', '-t', '1', '-i', world.files[id('ONE')], '-f', 'lavfi', '-i', 'sine=600:d=3', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', still]);
    world.files[id('STILL')] = still;
    o = await edit(`${url('STILL')} | as is | write: "Hi" at 0.2s`); i = await T.probe(o.file);
    assert.ok(Math.abs(i.dur - 3) < 0.1 && F.loud(o.file, 600, 2.2, 2.9) > 0.05 && /last picture holds till the sound ends/.test(o.text), `${i.dur} ${o.text}`);
    // Ink for a held picture is picked from that picture: dark on a white screen.
    const paper = at('paper.mp4'); await T.ff(['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=white:s=360x640:r=30:d=1', '-f', 'lavfi', '-i', 'sine=600:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', paper]); world.files[id('PAPER')] = paper;
    o = await edit(`${url('PAPER')} | as is | write: "Built" at 2s, over 0.5s`);
    const ink = F.grab(o.file, 3.5, 270, 480); let dark = 0; for (let k = 0; k < ink.length; k += 3) if (ink[k] < 80) dark++; assert.ok(dark > 400, `it can be read: ${dark}`);
    o = await edit(`${url('STILL')}, ${url('ONE')} | join | as is`); i = await T.probe(o.file);
    assert.ok(i.dur > 4.7 && F.loud(o.file, 600, 2.2, 2.8) > 0.05 && /picture in take 1 stops 2\.0s before its sound/.test(o.text), `${i.dur} ${o.text}`);
    // "No captions" said beside a join is followed.
    world.words = [['So', 0.3, 0.5], ['this', 0.5, 0.8], ['is', 0.8, 1], ['it.', 1, 1.3]].map(([word, start, end]) => ({ word, start, end })); world.plan = '{"keep":[0],"hook":"Big hook"}';
    o = await edit(`${url('TALK')}, ${url('ONE')} | join | no captions or hook`); assert.ok(!/captions|hook "/.test(o.text), o.text);
    {
      const was = world.plan, on = (t) => /\bcaptions(?:,|\n|$)/.test(t.split(/left out|left alone/)[0]), hook = (t) => /hook "/.test(t);
      for (const [note, off, caps, hk, said] of [['no captions over his face', '[]', true, true, ''], ['no captions for the reel', '["captions"]', false, true, 'captions'], ['no music, hook about the keyboard', '["music"]', true, true, 'music'], ['for the first 3 seconds, no captions', '[]', true, true, ''], ['hook "No phone, no music", keep it dark', '[]', true, true, ''], ['keep the captions off his face', '[]', true, true, ''], ['nothing on the screen but the handwriting', '["captions","hook","zooms","titles"]', false, false, 'captions, hook, zooms, title cards'], ['no captions for the reel', null, false, true, 'captions']]) {
        world.plan = JSON.stringify({ keep: [0], hook: 'Big hook', ...(off ? { off: JSON.parse(off) } : {}) });
        o = await edit(`${url('TALK')} | write: "Built" at 1s | ${note}`);
        assert.deepStrictEqual([on(o.text), hook(o.text), (/left out, the way his notes read: ([^\n]*)/.exec(o.text) || ['', ''])[1]], [caps, hk, said], `${note}: ${o.text}`);
        assert.ok(/"off":\[which of/.test(world.sys), 'the planning call is asked');
      }
      // "Leave the rest alone", read by meaning or (the call down) by the plain words: whole, nothing on it but the writing.
      const long = async () => Math.abs((await T.probe(o.file)).dur - 4) < 0.1;
      // The call that reads his notes is down: said, and what is plain in them is followed.
      world.plan = ''; o = await edit(`${url('TALK')} | write: "Built" at 1s | everything else untouched, captions in yellow`); assert.ok(await long() && on(o.text) && !hook(o.text) && /couldn't be read just now/.test(o.text), o.text);
      for (const note of ['keep everything else exactly how I shot it', 'everything else stays the same', 'no edits']) assert.strictEqual(E.leftOff(note).filter((k) => k !== 'sound').length, 6, note);
      for (const off of ['["captions","hook","zooms","titles","music","cuts"]', null]) {
        world.plan = off ? `{"keep":[0],"hook":"Big hook","zoom":[0],"titles":[{"id":0,"text":"Card"}],"off":${off}}` : '';
        o = await edit(`${url('TALK')} | write: "Built" at 1s | leave the rest alone`);
        assert.ok(await long() && /kept whole/.test(o.text) && /left alone, the way his notes read/.test(o.text) && !on(o.text) && !hook(o.text) && !/punch-ins|title card|music:|dead air/.test(o.text) && F.loud(o.file, 300, 0.5, 3.5) > 0.05, o.text);
      }
      // All but the captions: still not a second cut out.
      world.plan = '{"keep":[0],"hook":"Big hook","off":["hook","zooms","titles","music","cuts"]}';
      o = await edit(`${url('TALK')} | write: "Built" at 1s | leave the rest alone but add captions`); assert.ok(await long() && on(o.text) && !hook(o.text) && /kept whole/.test(o.text) && !/dead air|dropped/.test(o.text), o.text);
      world.plan = '{"keep":[0],"hook":"Big hook","zoom":[0],"off":[]}';
      o = await edit(`${url('TALK')} | write: "Built" at 1s | no cuts`); assert.ok(await long() && on(o.text) && hook(o.text) && /1 punch-ins/.test(o.text), `no cuts, all the rest: ${o.text}`);
      // No sound: silent, the picture and the captions stay. With "as is" too, and nothing is paid for.
      o = await edit(`${url('TALK')} | write: "Built" at 1s | no sound`); assert.ok(/no sound on it, as asked/.test(o.text) && on(o.text) && F.loud(o.file, 300, 0.2, 1) < 0.001, o.text);
      world.asked = 0; o = await edit(`${url('TALK')} | write: "Built" at 1s | as is, no sound`); assert.ok(await long() && /no sound on it, as asked/.test(o.text) && !world.asked && F.loud(o.file, 300, 0.5, 3.5) < 0.001, o.text);
      // No sound is no song either, unless he asks for one; and its words, however put, where nobody talks.
      world.songs = [{ id: id('SONG'), name: 'dark.mp3' }]; world.plan = '{"keep":[0],"music":"dark.mp3","off":["sound"]}';
      o = await edit(`${url('TALK')} | write: "Built" at 1s | no sound`); assert.ok(!/music:/.test(o.text) && F.loud(o.file, 700, 0.2, 1) < 0.001, o.text);
      o = await edit(`${url('TALK')} | write: "Built" at 1s | take his voice off and put the song on`); assert.ok(/music: dark\.mp3/.test(o.text) && F.loud(o.file, 700, 0.2, 1) > 0.005 && F.loud(o.file, 300, 0.2, 1) < 0.005, o.text);
      const talk = world.words; world.words = []; world.songs = []; world.plan = '{"hook":"","music":"","title":"","left":"","mute":true}';
      o = await edit(`${url('TALK')} | write: "Built" at 1s | lose the noise it was filmed with`); assert.ok(/no sound on it, as asked/.test(o.text) && F.loud(o.file, 300, 0.5, 3.5) < 0.001, o.text);
      world.plan = '{"hook":"","music":"","title":"","left":""}'; o = await edit(`${url('TALK')} | write: "Built" at 1s | keep it dark`); assert.ok(!/no sound/.test(o.text) && F.loud(o.file, 300, 0.5, 3.5) > 0.05, o.text);
      world.words = talk;
      o = await edit(`${url('TALK')}, ${url('ONE')} | join | no sound, as is`); assert.ok((o.text.match(/no sound on it, as asked/g) || []).length === 1 && !on(o.text) && F.loud(o.file, 300, 0.5, 3.5) < 0.001, o.text);
      o = await edit(`${url('TALK')} | no captions over his face`); assert.ok(!/"off"/.test(world.sys) && on(o.text), 'an ordinary edit is asked exactly what it always was');
      // What his notes ask for and nobody can do is said, never just passed over.
      world.plan = '{"keep":[0],"hook":"Big hook","off":[],"left":"his voice louder"}'; o = await edit(`${url('TALK')} | write: "Built" at 1s | make my voice louder`); assert.ok(/from his notes, not done: his voice louder/.test(o.text) && /"left":"what his notes/.test(world.sys), o.text);
      o = await edit(`${url('TALK')} | make my voice louder`); assert.ok(!/"left"/.test(world.sys), 'an ordinary edit is asked what it always was');
      world.plan = was;
    }
    // On the finished picture itself, over black: a note about the captions never colours or moves the writing, and "leave the rest alone" puts nothing else on it.
    {
      const black = at('black.mp4'), was = world.plan; world.files[id('BLACK')] = black;
      await T.ff(['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=black:s=360x640:r=30:d=4', '-f', 'lavfi', '-i', 'sine=300:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', black]);
      const seen = (file, t) => { const p = F.grab(file, t, 270, 480), n = { top: 0, low: 0, red: 0, yellow: 0 }; for (let k = 0; k < p.length; k += 3) { const [R, G, B] = [p[k], p[k + 1], p[k + 2]]; if (Math.max(R, G, B) < 70) continue; n[k / 3 < 270 * 200 ? 'top' : 'low']++; if (R > 110 && G < R * 0.6) n.red++; if (G > 110 && R > 110 && B < G * 0.7) n.yellow++; } return n; };
      for (const note of [', yellow captions at the bottom', ' | yellow subtitles at the bottom', ', make the captions yellow and put them at the bottom from 2s']) {
        world.plan = '{"keep":[0],"off":["cuts"]}';
        o = await edit(`${url('BLACK')} | write: "Built" at 0.3s, over 0.4s, top, red${note}`);
        const n = seen(o.file, 3); assert.ok(n.top > 150 && !n.low && n.red > 100 && !n.yellow, `${note}: ${JSON.stringify(n)}`); // 3s: the captions have gone, the writing is there
      }
      // With no colour or place of its own the writing used to take the captions': yellow, at the bottom.
      const plain = await edit(`${url('BLACK')} | write: "Built" at 0.3s, over 0.4s | as is`), noted = await edit(`${url('BLACK')} | write: "Built" at 0.3s, over 0.4s, yellow subtitles at the bottom | as is`);
      assert.ok(F.diff(F.grab(plain.file, 3, 270, 480), F.grab(noted.file, 3, 270, 480)) < 0.3 && !seen(noted.file, 3).yellow && seen(noted.file, 3).low + seen(noted.file, 3).top > 150, `the writing is the same with and without the note: ${JSON.stringify(seen(noted.file, 3))}`);
      for (const [note, off, clean] of [['leave the rest alone', '["captions","hook","zooms","titles","music","cuts"]', true], ["don't touch anything else", null, true], ['as is', null, true], ['keep it dark', '[]', false]]) {
        world.plan = off ? `{"keep":[0],"hook":"Big hook","off":${off}}` : '';
        o = await edit(`${url('BLACK')} | write: "Built" at 2s, top | ${note}`);
        const before = seen(o.file, 0.6), after = seen(o.file, clean ? 3.6 : 0.6); // the captions and the hook would be up at 0.6s
        assert.strictEqual(before.top + before.low === 0, clean, `${note}: ${JSON.stringify(before)}`); if (clean) assert.ok(after.top > 150 && !after.low, `${note}: ${JSON.stringify(after)}`);
      }
      world.plan = was;
    }
    // Sound turned off: said as it is, never as "nobody talks".
    o = await edit(`${url('TALK')}, ${url('ONE')} | join, sound none`);
    assert.ok(/no sound on it, as asked/.test(o.text) && /its sound is off, so there are no captions/.test(o.text) && !/nobody talks/.test(o.text), o.text);

    // A silent recording joined to talking, tightened: the silent one stays, the pause in the talk goes.
    world.words = [['This', 0.3, 0.5], ['is', 0.5, 0.8], ['it.', 0.8, 1.1]].map(([word, start, end]) => ({ word, start, end })); world.plan = '{"keep":[0]}';
    o = await edit(`${url('TALK')}, ${url('ONE')} | join | cut`);
    i = await T.probe(o.file); assert.ok(i.dur > 2.6 && i.dur < 3.1, `talk cut to its words, then the whole recording: ${i.dur}`); assert.ok(red(F.grab(o.file, 2, 270, 480)) > 1000);

    // Several links without a join are still separate videos, and she is told why.
    world.words = [['Hi.', 0.3, 0.8]].map(([word, start, end]) => ({ word, start, end }));
    world.sent = []; const before = world.up.length;
    let said = await E.tag('RAW_EDIT', `${url('TALK')}, ${url('ONE')} | make it one shot`);
    assert.ok(/2 videos now/.test(said) && /"\| join" part/.test(said), said);
    await assert.rejects(E.tag('RAW_EDIT', url('TALK')), /already running/);
    await wait(3); assert.ok(world.sent.length >= 3, 'both came back');
    // A mistake in the parts comes back at once: nothing starts, and the next edit is not blocked.
    for (const bad of [`${url('ONE')} | join`, `${url('ONE')}, ${url('TWO')} | join: the pen over the arrows`, `${url('ONE')} | write: hello`]) await assert.rejects(E.tag('RAW_EDIT', bad));

    // Cut off or failed half way: the takes and the join are there for the next go.
    world.failUp = true; world.down = [];
    const again = `${url('ONE')}, ${url('TWO')} | join | write: "Go" at 0.5s`;
    o = await edit(again); assert.ok(/didn't work: google 500/.test(o.text), o.text); assert.strictEqual(world.down.length, 2);
    o = await edit(again); assert.ok(/2 takes joined/.test(o.text) && world.down.length === 2, 'nothing is downloaded or joined twice');
    // A take that can't be fetched is named.
    o = await edit(`${url('ONE')}, ${url('GONE')} | join`); assert.ok(/take 2: google 404/.test(o.text), o.text);
    // A restart carries the parts with it.
    world.sent = []; await E.resumeEdit({ link: `${url('ONE')}, ${url('TWO')}`, fx: 'join: top from 1, bottom from 2' }); assert.ok(/resumed after the restart/.test(world.sent[0]) && /the bottom comes from take 2/.test(world.sent[0]), world.sent[0]);
    console.log('raw edit, joined and handwritten: all checks passed');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
