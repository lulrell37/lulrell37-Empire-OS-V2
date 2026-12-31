// node server/scripts/test-raw-edit-fx.js — [RAW_EDIT] with a join and handwriting, end to end: the tag
// goes in, the real editor makes the real video, and only Drive, Whisper, Claude and Telegram are stood in for.
const assert = require('assert');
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
mock('llm', { transcribeWords: async () => { world.heard++; return world.words; }, claudeText: async () => { world.asked++; return world.plan; } });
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
for (const s of ['as is, but keep the captions', 'as is, no sound', 'as is, no cuts, captions stay']) assert.throws(() => fx(`write: "Hi" at 1s | ${s}`, 1), /no cuts, captions, hook or music at all/, `never half followed: ${s}`);
for (const s of ['as is, but keep the captions', 'as is, no sound']) assert.strictEqual(fx(s, 1).rest, s, 'in an ordinary edit it is a note, as it always was');
assert.ok(/notes not used: "no sound"/.test(E.fxLine(fx('write: "Hi" at 1s | as is | no sound', 1))) && !/not used/.test(E.fxLine(fx('write: "Hi" at 1s | as is | no captions, no music', 1))), 'an order "as is" does not cover is said');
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
  const long = [['over 3s', { over: 3 }], ['over 2-4s', { over: 3 }], ['over 2 to 4 seconds', { over: 3 }], ['over 2s to 4s', { over: 3 }], ['over 2s-4s', { over: 3 }], ['over about 3 seconds', { over: 3 }], ['taking 3s', { over: 3 }], ['over three seconds', { over: 3 }], ['over two to four seconds', { over: 3 }], ['over 2 to four seconds', { over: 3 }], ['over two-four seconds', { over: 3 }], ['over 1.5s', { over: 1.5 }], ['', {}], ['', {}]];
  const gone = [['until 90s', { until: 90 }], ['gone at 90s', { until: 90 }], ['fades out at 90s', { until: 90 }], ['gone by 1:30', { until: 90 }], ['for 4s', { hold: 4 }], ['stays for 4 seconds', { hold: 4 }], ['for about 4 seconds', { hold: 4 }], ['for 3-5s', { hold: 4 }], ['for 3s to 5s', { hold: 4 }], ['for four seconds', { hold: 4 }], ['for three to five seconds', { hold: 4 }], ['for four more seconds', { hold: 4 }], ['gone after 4s', { hold: 4 }], ['disappears in 4s', { hold: 4 }], ['fades out 4s later', { hold: 4 }], ['until the end', {}], ['stays till the end', {}], ['fades out 2s before the end', { gone: 2 }], ['', {}], ['', {}]];
  const look = [['top', { y: 'top' }], ['at the bottom', { y: 'bottom' }], ['in the middle', { y: 'middle' }], ['centered', { y: 'middle' }], ['50% 30%', { x: 0.5, y: 0.3 }], ['', {}]], ink = [['gold', { c: 1 }], ['in white', { c: 1 }], ['#ff8800', { c: 1 }], ['', {}]], big = [['big', { size: 1.35 }], ['small', { size: 0.7 }], ['', {}]], hand = [['with pen', { pen: true }], ['no pen', { pen: false }], ['print', { style: 'print' }], ['in cursive', { style: 'script' }], ['', {}]];
  const beside = ['no captions', 'cut the first 3 seconds', 'trim from 10s to 15s', 'zoom in at 5s', 'speed it up after 6s', 'captions at the bottom', 'start with the laugh at 3s', '', '', ''];
  for (let i = 0; i < 6000; i++) {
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
  for (let i = 0; i < 6000; i++) {
    const [w, mode, parts] = pick(how)(), [snd, whose] = pick(sound), cut = mode === 'after' && rnd() < 0.3, fill = rnd() < 0.2, note = pick(beside);
    const said = [w, snd, cut ? pick(['cut', 'tighten', 'cut the dead air']) : '', fill ? pick(['fill', 'fill the frame']) : '', note].filter(Boolean);
    const s = rnd() < 0.5 ? `${pick(['join', 'stitch', 'composite', 'Join them'])}${said.length ? `${pick([': ', ', '])}${said.join(', ')}` : ''}` : ['join', ...said].join(' | '), q = fx(s);
    assert.ok(q.join, s); assert.deepStrictEqual([q.join.mode, q.join.parts.map((p) => [p.area, p.take]), q.join.sound, q.join.cut, q.join.fill, q.rest], [mode, parts, whose, cut, fill, note], s);
    const again = fx(q.parts.join(' | ')).join; assert.deepStrictEqual([again.mode, again.parts, again.sound, again.cut], [q.join.mode, q.join.parts, q.join.sound, q.join.cut], `the same after a restart: ${s}`);
  }
}
// Captions, hook, zooms, titles, music: off only when that is the whole of what he says about them.
for (const [s, off] of [['no captions', 'c'], ["don't add captions", 'c'], ["don't add captions, hook or music", 'chm'], ['captions off', 'c'], ['captions and hook off', 'ch'], ['turn off the captions', 'c'], ['turn the hook off', 'h'], ['no zooms or captions', 'cz'], ['no captions, no hook', 'ch'], ['style: tate|no captions', 'c'], ['no captions at all, no music please', 'cm'], ['without any captions', 'c'], ['keep it dark and no captions', 'c'], ['no title cards', 't'], ['please don’t use music', 'm'], ['no captions on it', 'c'], ['no captions but keep the hook', 'c'],
  ["don't put the captions over the writing", ''], ["don't show the hook until 3 seconds", ''], ['kick the hook off with a question', ''], ['no captions over the writing', ''], ['no music under the intro', ''], ['no hook until 3s', ''], ['start the captions off small', ''], ["don't make the captions big", ''], ['no captions or graphics', 'c'], ['no graphics or captions', 'c'], ['no captions and the hook at the top', 'c'], ["don't show captions or the hook until 3s", ''], ['no captions in this one', 'c'], ['no captions just the writing', 'c'], ['no captions so the writing stands out', 'c'], ['no captions only the handwriting', 'c'], ['no captions since nobody talks', 'c'], ['no captions needed', 'c'], ['no captions & no hook', 'ch'], ['no captions + no hook', 'ch'], ['no captions/hook/music', 'chm'], ['no captions/no hook', 'ch'], ['no music just his voice', 'm'], ['no music under it', 'm'], ['no hook text', 'h'], ['no captions for this one', 'c'], ['no captions on this video, keep it dark', 'c'], ['captions off so it is clean', 'c'], ["don't add captions because the writing is enough", 'c'],
  ['no title cards at the top', ''], ['no captions at the bottom', ''], ['no captions on take 2', ''], ['no captions in caps', ''], ['no captions while he writes', ''], ['no captions for the first 3 seconds', ''], ['no captions that cover his face', ''], ['no caption background', ''], ['no captions on screen', 'c'], ['no captions as usual', 'c'], ['no music like last time', 'm'], ['no captions from now on', 'c'], ['no captions with the handwriting', 'c'], ['no captions to keep it clean', 'c'], ['no music other than Rise', ''], ['no captions except at the end', ''], ['no captions too close to the writing', ''], ['no music so loud', ''], ['no zoom out', 'z'], ['captions off to the side', ''], ['take the hook off the top', ''], ["don't put the captions over it", ''], ["don't use captions with emojis", ''], ["don't show the captions so big", ''], ['no captions/hook over the writing', ''], ['no music under his voice', 'm'], ['no music behind him', 'm'], ["don't add captions to the reel", 'c'], ['no captions on the silent take', ''], ['no music in the quiet part', ''], ['no captions throughout the intro', ''], ['no captions throughout', 'c'], ['no captions with the hook', 'c'], ['no captions except the hook', 'c'], ['no music with the captions', 'm'], ['not without captions', ''], ['no captions & hook', 'c'], ['no captions - hook stays', 'c'], ['no captions so the hook stands out', 'c'], ['no captions because the hook is there', 'c'], ['no captions, let the hook carry it', 'c'], ['no captions while the hook plays', ''], ['captions but no hook', 'h'], ['captions, hook, no music', 'm'], ['just captions, no hook or music', 'hm'], ['nothing but captions', ''], ['no cuts but captions', ''], ['no graphics except captions', ''], ['no effects, just captions', ''], ["don't forget the captions", ''], ["don't cut the music", ''], ['I don’t want captions or a hook', 'ch'], ['captions off but the hook on', 'c'], ['turn off the captions and turn up the music', 'c'], ['turn captions off and keep the hook', 'c'], ['leave captions on', ''], ['leave the captions in', ''], ['leave out captions but keep the hook', 'c'], ['skip captions and hook', 'c'], ['skip to the captions', ''], ['without the captions', 'c'], ['without captions but with a hook', 'c'], ['no captions no hook yes music', 'ch'], ['no music but captions', 'm'], ['no hook but captions', 'h'], ['no music, captions please', 'm'], ['no zooms or music, captions please', 'mz'], ['no captions, hook and music stay', 'c'], ['no captions, hook and music are fine', 'c'], ['no captions, hook and music only', 'c'], ['no zooms, captions and music as usual', 'z'], ["don't turn off the captions", ''], ['do not turn off the music', ''], ["don't leave out the hook", ''], ["don't skip the captions", ''], ['no captions or music, hook as usual', 'cm'], ['no captions, hook, music', 'c'], ['no music and captions', 'm'], ['no captions + hook', 'c'], ['no captions, hook or music please', 'chm'], ['no subtitles', 'c'], ['no background music', 'm'], ['no on-screen captions', 'c'], ['captions: off, hook: none', 'ch'], ['no cuts, captions or music', 'cm'], ['no cuts, captions, hook or music', 'chm'], ['no cuts, captions', ''], ['no cuts, captions stay', ''], ['no sad music', ''], ['no big captions', ''], ['music: off the wall', ''], ['no cuts, captions or music over the intro', ''], ['no captions on the screen recording', ''], ['no captions, hook on the reel', 'c'], ['no captions or hook on the reel', 'ch'], ['no captions under it', ''], ["don't put captions on the reel", 'c'], ["don't put the captions on his face", ''], ['captions off for the reel', 'c'], ['captions off for the first 3s', ''], ['no captions for the first take', ''], ['no captions on either take', 'c'], ['no captions on any of them', 'c'], ['no captions or hook over the writing', ''], ['no captions or hook until 3s', ''], ['no captions or graphics in this one', 'c'], ['no captions or hook on the video', 'ch'], ['no captions over it', ''], ['captions on', ''],
  ['no music, hook about the keyboard', 'm'], ['no music, captions white', 'm'], ['no captions, hook "The keyboard I built"', 'c'], ['no music and captions yellow', 'm'], ['no hook, captions gold', 'h'], ['no captions, music low', 'c'], ['no zooms, hook strong', 'z'], ['no music, the captions stay on', 'm'], ['no captions and a hook about money', 'c'], ['no captions, music: Rise', 'c'], ['no music but keep the captions', 'm'], ['no captions, hook on', 'c'], ['captions on, hook off', 'h'], ['no swearing, captions white', ''], ['no swearing, captions', ''], ['no emojis or captions', 'c'], ['no captions, hook, zooms or music', 'chmz'], ['no captions and hook', 'c'], ['no captions no hook', 'ch'], ['no captions, no music, hook about money', 'cm'], ['hook "no captions needed"', ''], ['captions, hook off', 'h'], ['3.5s of silence, no captions', 'c'], ['I want no captions', 'c'], ['no captions, and no hook, and gold ink', 'ch'], ['no captions nor hook', 'ch'], ["don't use music or captions", 'cm'], ["don't add captions, make the hook strong", 'c'], ['no captions, hook at the top', 'c'], ['add captions', ''], ['no capital letters in the captions', ''], ["I don't mind the music", ''], ['take the edge off the music', ''], ['', '']]) {
  const got = [['c', 'captions?'], ['h', 'hooks?'], ['m', 'music'], ['t', 'title(?:s| cards?)?'], ['z', '(?:zooms?|punch-?ins?)']].filter(([, w]) => E.saysOff(s, w)).map((x) => x[0]).join('');
  assert.strictEqual(got, off, s);
}
{ // the same from pieces with a known meaning, in every mix: what is switched off, and nothing he describes goes with it
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)];
  const W = { captions: 'captions?', hook: 'hooks?', music: 'music', zooms: '(?:zooms?|punch-?ins?)', 'title cards': 'title(?:s| cards?)?' }, names = Object.keys(W);
  const why = ['', '', ' at all', ' please', ' in this one', ' so it is clean', ' because it is short', ' for the reel', ' on both takes', ' for Instagram', ' through the whole video', ' on his video', ' for the joined shot', ' in the final cut'], limit = [' over the writing', ' until 5s', ' at the top', ' in caps', ' while he talks', ' bigger than the words', ' on take 2', ' on the first take', ' in yellow', ' for the first 3 seconds', ' for 3 seconds', ' in the intro', ' over his face', ' at the end'], said = [' about money', ' white', ' strong', ' on', ' please', ' as usual', ' stays', ' only', '', ': "No captions, ever"', ' "It works"', ' stays'];
  for (let i = 0; i < 8000; i++) {
    const left = names.slice().sort(() => rnd() - 0.5), off = new Set(), bits = [];
    while (left.length > 1 && bits.length < 4) {
      const [a, b, c] = left, t = Math.floor(rnd() * 9);
      if (t === 0) { bits.push(`no ${a}${pick(why)}`); off.add(a); left.splice(0, 1); }
      else if (t === 1) { bits.push(`${pick(['no', "don't add", 'without', "don't use any"])} ${a} or ${b}${pick(['', ' please', ' in this one', ' on the reel', ' for TikTok'])}`); off.add(a); off.add(b); left.splice(0, 2); }
      else if (t === 2 && c) { bits.push(`no ${a}, ${b} or ${c}`); [a, b, c].forEach((x) => off.add(x)); left.splice(0, 3); }
      else if (t === 3) { bits.push(`${a} off`); off.add(a); left.splice(0, 1); }
      else if (t === 4) { bits.push(`${pick(['no', "don't put", "don't show the"])} ${a}${pick(limit)}`); left.splice(0, 1); }
      else if (t === 5) { bits.push(`${pick(['', 'the ', 'make the '])}${a}${pick(said)}`); left.splice(0, 1); }
      else if (t === 6) { bits.push(`${pick(['turn off the', 'turn off', 'skip the'])} ${a}`); off.add(a); left.splice(0, 1); }
      else if (t === 7) { bits.push(`no ${a}${pick([', ', ' and ', ' but ', ', just ', ', keep the '])}${b}${pick(said)}`); off.add(a); left.splice(0, 2); }
      else bits.push(pick([`don't turn off the ${a}`, `don't leave out the ${a}`, 'keep it dark', 'style: tate', 'end on the last word', 'cut it at 3.5s', 'he says no twice']));
    }
    const s = bits.reduce((x, y) => x + pick([', ', '. ', '; ', '|', ' | ']) + y);
    // "x, captions off": a bare name right before is switched off with it, so none is left bare above.
    assert.deepStrictEqual(names.filter((n) => E.saysOff(s, W[n])), names.filter((n) => off.has(n)), s);
  }
}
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
  ['no hook at the start', { rest: 1 }], ['no captions until 5s', { rest: 1 }], ['captions off', { rest: 1 }], ['turn the music down after 9s', { rest: 1 }], ["don't use music", { rest: 1 }], ["don't put the captions over it", { rest: 1 }], ['and cut the first 3 seconds', { rest: 'cut the first 3 seconds' }], ['with captions at the bottom', { rest: 'captions at the bottom' }], ['with the hook at the top', { rest: 'the hook at the top' }], ['. Zoom in at 5s', { rest: 'Zoom in at 5s' }]]) for (const sep of s[0] === '.' ? [''] : [', ', ' ']) {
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
