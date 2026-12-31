// node server/scripts/test-raw-edit-fx.js — [RAW_EDIT] with a join and handwriting, end to end: the tag
// goes in, the real editor makes the real video, and only Drive, Whisper, Claude and Telegram are stood in for.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const F = require('./fake-footage');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-fx-')), at = (n) => path.join(dir, n);
process.env.RAW_EDIT_JOBS_DIR = at('jobs');
const mock = (m, o) => { const p = require.resolve(`../${m}`); require.cache[p] = { id: p, filename: p, loaded: true, exports: o }; };
const world = { files: {}, down: [], up: [], sent: [], words: [], heard: 0, plan: '{}', asked: 0, read: 0, notes: '{"alone":false,"on":[],"off":[],"other":""}', songs: [], failUp: false };
mock('syncStore', { getSetting: async (k, d) => d, setSetting: async () => {} });
mock('google', {
  driveDownloadTo: async (id, to) => { world.down.push(id); if (!world.files[id]) throw new Error('google 404: no such file'); fs.copyFileSync(world.files[id], to); return `${id.slice(0, 5)}.mp4`; },
  driveUploadFile: async (f, name) => { if (world.failUp) { world.failUp = false; throw new Error('google 500: try later'); } const to = at(`up-${world.up.length}.mp4`); fs.copyFileSync(f, to); world.up.push({ to, name }); return { link: 'https://drive.google.com/file/d/done/view' }; },
  driveFolderAudio: async () => world.songs,
});
mock('llm', { transcribeWords: async () => { world.heard++; return world.words; }, claudeText: async (sys) => { if (/^You read the notes/.test(sys)) { world.read++; if (world.notes === null) throw new Error('model out'); return world.notes; } world.asked++; return world.plan; } });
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
for (const s of ['keep the footage as is', 'everything as is', 'keep the video as it is', 'leave it exactly as it is', 'leave the rest of the video as is']) assert.ok(fx(`join, ${s}`).asIs && fx(`join and ${s}`).asIs && fx(`join | ${s}`).asIs && fx(`write: "Hi" at 0s, ${s}`, 1).asIs, s);
for (const s of ['keep the pace as is', 'leave the sound as is', 'not as is', 'as is but add captions']) { const v = fx(`join | ${s}`); assert.ok(!v.asIs && v.rest === s, `one thing kept is not everything kept: ${s}`); }
assert.strictEqual(fx('write: "Hi" at 2s, leave everything else alone', 1).rest, 'leave everything else alone', 'a wish beside the words is passed on, not dropped');
assert.deepStrictEqual(fx('join and write "Go" at 1s').writes.length, 1);
assert.deepStrictEqual([fx('join | cut').join.cut, fx('join | sound from 1').join.sound, fx('join | mute | keep it dark').join.sound, fx('join | mute | keep it dark').rest, fx('join | top from 1, bottom from 2').join.mode, fx('side by side | join').join.mode], [true, 0, 'none', 'keep it dark', 'area', 'area'], 'told in a part of its own is told all the same');
for (const [s, why] of [['top from 1, bottom from 3', /no take 3/], ['bottom from 3', /no take 3/], ['top from 1', /other take too/], ['sound from 5', /no take 5/], ['take 2 first', /order of their links/], ['2 then 1', /order of their links/]]) assert.throws(() => fx(`join | ${s}`), why, `meant for the join and can't be done, so it comes back: ${s}`);
assert.deepStrictEqual(fx(fx('join | cut | write: "x"').parts.join(' | ')).join, fx('join: cut').join, 'and it survives a restart');
for (const s of ['captions at the bottom from 2 on', 'put my name at the bottom from 2', 'logo top from 3s', 'the title in the middle from 1.5', 'bottom text from 2s, top text from 5s', 'mute the music in the middle', 'left side of the frame darker from 2 to 5', 'put the title at the top from 2 seconds', 'put the hook at the top, from 0 to 3s', 'captions in the middle from 2s on', 'cut out the middle part from 3s to 5s', 'top 3 moments from 2025', 'make the first line the hook', 'end on the last word', 'style: tate, no captions']) assert.strictEqual(fx(`join | ${s}`).rest, s, 'notes stay notes');
assert.ok(/retakes and dead air cut/.test(E.fxLine(fx('join, cut'))) && /"keep it dark"/.test(E.fxLine(fx('join | keep it dark'))), 'the receipt says all of it');
for (const [s, n, why] of [['join', 1, /two or more/], ['join', 7, /6 takes at most/], ['join | one shot', 2, /two join parts/], ['join: cut | as is', 2, /against each other/], ['write: no quotes here', 1, /quotation marks/], [Array(7).fill('write: "x"').join('|'), 1, /at most/]]) assert.throws(() => fx(s, n), why, s);
assert.ok(/\| join/.test(E.RAW_EDIT_TOOLS) && /write: "/.test(E.RAW_EDIT_TOOLS), 'she is told she can');

// --- the pieces
assert.deepStrictEqual(E.keepSilent([{ start: 0.5, end: 2, zoom: true }], [{ start: 0, end: 3 }, { start: 2.9, end: 6 }], [{ start: 0.6, end: 1.9 }]), [{ start: 0.5, end: 2, zoom: true }, { start: 2.9, end: 6, zoom: false }], 'a take nobody talks in is not cut away as dead air');
const W = (list) => list.map(([start, end]) => ({ start, end })), two = [{ start: 0, end: 4 }, { start: 3.93, end: 12 }], ends = (segs) => segs.map((s) => [+s.start.toFixed(2), +s.end.toFixed(2)]);
for (const last of [3.85, 4.0, 4.15, 4.4]) { const k = E.keepSilent([{ start: 0.3, end: last + 0.08 }], two, W([[0.3, 0.8], [3.4, last]])); assert.ok(k[k.length - 1].end === 12 && k[k.length - 1].start <= 4, `a word heard late (${last}) never costs him the recording after it: ${ends(k)}`); }
assert.deepStrictEqual(ends(E.keepSilent([{ start: 7.87, end: 10 }], [{ start: 0, end: 8 }, { start: 7.93, end: 12 }], W([[7.93, 8.2], [8.3, 9.9]]))), [[0, 8], [8, 10]], 'nor the one before it');
const three = [{ start: 0, end: 4 }, { start: 3.9, end: 6.9, heard: false }, { start: 6.8, end: 11.8 }];
assert.deepStrictEqual(ends(E.keepSilent([{ start: 0.24, end: 10.68 }], three, W([[0.3, 2], [2.1, 3.7], [3.8, 7.4], [7.5, 8.5], [8.6, 9.6], [9.7, 10.6]]))), [[0.24, 3.9], [3.9, 6.9], [6.9, 10.68]], 'one stretch of talk running across a silent take keeps both its sides');
assert.deepStrictEqual(ends(E.keepSilent([{ start: 0.3, end: 2 }, { start: 5, end: 6 }], two, W([[0.3, 1.1], [1.2, 2], [5, 5.4], [5.4, 5.8], [5.8, 6.2], [6.2, 6.6]]))), [[0.3, 2], [5, 6]], 'a take he does talk in is cut to his words');
// A noise written down as words, or words from the take beside it, never cost him a whole recording.
{
  const spans = [{ start: 0, end: 4 }, { start: 3.9, end: 12 }, { start: 11.9, end: 16 }], talk = [[0.3, 1], [1.1, 2]], after = [[12.2, 13]];
  const kept = (own, sp = spans) => { const w = [...talk, ...own, ...after].map(([start, end]) => ({ word: 'a', start, end })); return { segs: ends(E.keepSilent(E.segments(E.lines(w), [...Array(20).keys()]), sp, w)), who: E.whoTalks(sp, w) }; };
  for (const [why, own] of [['nothing', []], ['one made-up word', [[5.5, 5.8]]], ['"thank you"', [[5.5, 5.8], [5.8, 6.1]]], ['"thanks for watching, please subscribe"', [[7, 7.2], [7.2, 7.4], [7.4, 7.7], [7.8, 8], [8, 8.3]]], ['one word written down as 4 seconds', [[6, 10]]], ['two words spilling in', [[3.95, 4.2], [4.2, 4.35]]], ['the next take\'s words early', [[11.3, 11.6], [11.6, 11.9]]]]) {
    const k = kept(own); assert.ok(k.segs.some(([a, b]) => a <= 3.95 && b >= 11.95), `${why}: the whole recording is there: ${JSON.stringify(k.segs)}`); assert.ok(!k.who[1].talk && k.segs[0][0] < 0.3 && k.segs[k.segs.length - 1][1] > 13, `${why}: and so is the talk on both sides`);
  }
  const real = Array.from({ length: 10 }, (_, n) => [5 + n * 0.3, 5.28 + n * 0.3]); assert.ok(kept(real).who[1].talk && !kept(real).segs.some(([a, b]) => b - a > 6), 'a take he does talk in is still cut to his words');
  assert.deepStrictEqual(kept([[5.5, 5.8]]).who[1].few, 1, 'and a take kept that way is told');
}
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
    // A screen recorder writes a picture only when something changes: white for 5 s, then black. The ink is picked from what is on
    // the screen while the words are up (white), not from the next picture in the file.
    const sparse = at('sparse.mp4'); await T.ff(['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=white:s=360x640:r=30:d=0.1', '-f', 'lavfi', '-i', 'color=black:s=360x640:r=30:d=0.1', '-filter_complex', "[0:v]trim=end_frame=1[a];[1:v]trim=end_frame=2[b];[a][b]concat=n=2:v=1:a=0,setpts='if(eq(N,0),0,(5+(N-1)/30)/TB)'[v]", '-map', '[v]', '-fps_mode', 'vfr', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', sparse]);
    const lit = async (t) => (await T.pictureAt(sparse, t, 'scale=1:1,format=gray'))[0]; assert.ok(await lit(0) > 200 && await lit(1) > 200 && await lit(4.9) > 200 && await lit(5.02) < 40 && await lit(99) < 40, 'the picture on the screen, not the next one');
    world.files[id('SPARSE')] = sparse; o = await edit(`${url('SPARSE')} | as is | write: "Built" at 1s, over 0.5s, until 4s`);
    const w5 = F.grab(o.file, 3, 270, 480); let d5 = 0; for (let k = 0; k < w5.length; k += 3) if (w5[k] < 80) d5++; assert.ok(d5 > 400, `dark ink on the white screen: ${d5}`);
    o = await edit(`${url('STILL')}, ${url('ONE')} | join | as is`); i = await T.probe(o.file);
    assert.ok(i.dur > 4.7 && F.loud(o.file, 600, 2.2, 2.8) > 0.05 && /picture in take 1 stops 2\.0s before its sound/.test(o.text), `${i.dur} ${o.text}`);
    // "No captions" said beside a join is followed.
    world.words = [['So', 0.3, 0.5], ['this', 0.5, 0.8], ['is', 0.8, 1], ['it.', 1, 1.3]].map(([word, start, end]) => ({ word, start, end })); world.plan = '{"keep":[0],"hook":"Big hook"}';
    const quiet = world.notes;
    for (const said of ['{"alone":false,"on":[],"off":["captions","hook"],"other":""}', null]) { world.notes = said; o = await edit(`${url('TALK')}, ${url('ONE')} | join | no captions or hook`); assert.ok(!/captions|hook "/.test(o.text), `${said ? 'read by meaning' : 'the model out, by the plain words'}: ${o.text}`); }
    world.notes = quiet;
    // Sound turned off: said as it is, never as "nobody talks".
    o = await edit(`${url('TALK')}, ${url('ONE')} | join, sound none`);
    assert.ok(/no sound on it, as asked/.test(o.text) && /its sound is off, so there are no captions/.test(o.text) && !/nobody talks/.test(o.text), o.text);

    // A silent recording joined to talking, tightened: the silent one stays, the pause in the talk goes.
    world.words = [['This', 0.3, 0.5], ['is', 0.5, 0.8], ['it.', 0.8, 1.1]].map(([word, start, end]) => ({ word, start, end })); world.plan = '{"keep":[0]}';
    o = await edit(`${url('TALK')}, ${url('ONE')} | join | cut`);
    i = await T.probe(o.file); assert.ok(i.dur > 2.6 && i.dur < 3.1, `talk cut to its words, then the whole recording: ${i.dur}`); assert.ok(red(F.grab(o.file, 2, 270, 480)) > 1000);

    // The notes beside a join, read by meaning (the model's answer stands in here): what is settled is done, kept for a restart, and said.
    const read = async (n, a, c = 2) => { world.notes = a && JSON.stringify(a); return E.readNotes(fx(n, c)); };
    let v = await read('join | leave everything else alone', { alone: true, on: [], off: [], other: '' }); assert.ok(v.asIs && !v.rest && fx(v.parts.join(' | ')).asIs && /nothing else changed$/.test(E.fxLine(v)), E.fxLine(v));
    v = await read('join | all of it alone, name it Day One', { alone: true, on: [], off: [], other: 'name it Day One' }); assert.ok(v.asIs && /NOT done: "name it Day One"/.test(E.fxLine(v)), E.fxLine(v));
    v = await read('join | hands off apart from the writing', { alone: true, on: [], off: [], other: 'the handwriting' }); assert.ok(!/NOT done/.test(E.fxLine(v)), 'never says the handwriting is not done');
    v = await read('join | as is but add captions', { alone: true, on: ['captions'], off: [], other: '' }); assert.ok(!v.asIs && v.off.includes('hook') && v.off.includes('music') && !v.off.includes('captions')); assert.deepStrictEqual(fx(v.parts.join(' | ')).off, v.off, 'the same after a restart');
    v = await read('join | leave it alone, just cut the pauses', { alone: true, on: ['cuts'], off: [], other: '' }); assert.ok(v.join.cut && !v.asIs && fx(v.parts.join(' | ')).join.cut);
    assert.throws(() => fx('join: left from 1, right from 2 | cut the pauses'), /one after the other/, 'said plainly, it comes straight back');
    v = await read('join: left from 1, right from 2 | take out where he goes quiet', { alone: false, on: ['cuts'], off: [], other: '' }); assert.ok(!v.join.cut && /NOT done: pauses/.test(E.fxLine(v)), E.fxLine(v));
    v = await read('join | leave everything else alone', null); assert.ok(!v.asIs && /could not be checked/.test(E.fxLine(v)), 'the model being out is said, never hidden');
    for (const junk of ['no idea', '{"alone":"yes"}', '[]']) { world.notes = junk; assert.ok((await E.readNotes(fx('join | keep it dark'))).unread, junk); }
    world.read = 0; await E.readNotes(fx('join')); await E.readNotes(fx('keep it dark', 1)); await E.readNotes(fx('join | style: tate')); assert.strictEqual(world.read, 0, 'nothing to read, or an ordinary edit: nothing asked');
    // And in the finished video: no words on it but his, although the profile has captions on.
    world.words = [['So', 0.3, 0.5], ['this', 0.5, 0.8], ['is', 0.8, 1], ['it.', 1, 1.3]].map(([word, start, end]) => ({ word, start, end })); world.plan = '{"keep":[0],"hook":"Big hook"}';
    world.notes = '{"alone":true,"on":[],"off":[],"other":""}'; o = await edit(`${url('TALK')}, ${url('ONE')} | join, leave everything else alone`); assert.ok(/nothing else changed/.test(o.said) && !/captions|hook "/.test(o.text), o.text);
    world.notes = '{"alone":false,"on":[],"off":["captions","hook","titles"],"other":""}'; o = await edit(`${url('TALK')}, ${url('ONE')} | join | no text on it`); assert.ok(/without captions, hook, titles/.test(o.said) && !/captions,|hook "/.test(o.text), o.text);
    world.notes = '{"alone":false,"on":[],"off":[],"other":""}';
    // Two edits sent together: the second waits its turn, even while the first is still reading its notes.
    world.sent = []; const both = await Promise.allSettled([E.tag('RAW_EDIT', `${url('ONE')}, ${url('TWO')} | join | keep it dark`), E.tag('RAW_EDIT', `${url('ONE')}, ${url('TWO')} | join | keep it dark`)]); assert.deepStrictEqual(both.map((x) => x.status), ['fulfilled', 'rejected']); await wait(2);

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
