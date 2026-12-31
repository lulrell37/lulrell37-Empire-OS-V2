// node server/scripts/test-handwriting.js — words that write themselves (server/handwriting.js): what the
// part asks for, where and when it goes, and a real piece of handwriting laid over real frames and measured.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');
const H = require('../handwriting');
const F = require('./fake-footage');

// --- the words
const W = H.parseWrite;
let w = W('"Built from scratch" at 2s, over 3s, until 9s, middle, gold, big, with pen');
assert.deepStrictEqual([w.text, w.at, w.over, w.until, w.y, w.color, w.size, w.pen, w.style, w.ignored.length], ['Built from scratch', 2, 3, 9, 'middle', H.COLORS.gold, 1.35, true, 'script', 0]);
w = W('“Day one” on "we started", bottom, #ff8800, print, for 4s, small');
assert.deepStrictEqual([w.text, w.cue, w.y, w.color, w.style, w.hold, w.size, w.at], ['Day one', 'we started', 'bottom', [255, 136, 0], 'print', 4, 0.7, null]);
w = W('"at the top in 5s, gold with pen"');
assert.deepStrictEqual([w.at, w.y, w.color, w.pen], [null, null, null, false], 'his words are written, not obeyed');
assert.strictEqual(W('"x" at 1:05').at, 65);
assert.deepStrictEqual([W('"x" 50% 30%').x, W('"x" 50% 30%').y, W('"x" at 30%').at], [0.5, 0.3, null], 'a percent is a place, not a time');
assert.strictEqual(W('"x" with pen, no pen').pen, true);
assert.strictEqual(W('"x" without a pen').pen, false);
assert.deepStrictEqual([W('"x", at=2s, over=3s, color=gold, position=top').over, W('"x", 2s').at, W('"x" pen=no').pen, W('"x" starting at 2 seconds, taking 3 seconds, stays until 8 seconds').until], [3, 2, false, 8]);
assert.deepStrictEqual(W('"x" wobbly at 2s').ignored, ['wobbly'], 'what it does not understand is reported');
assert.strictEqual(W('"José’s café — 24/7"').text, "José's café - 24/7".normalize('NFD').replace(/\p{M}/gu, ''));
assert.deepStrictEqual([W('"Let\'s go 🔥"').text, W('"Let\'s go 🔥"').left.join('')], ["Let's go", '🔥']);
assert.strictEqual(W('"$1,997 / month?"').text, '$1,997 / month?', 'a slash he wrote is a slash');
assert.strictEqual(W('"one\ntwo"').text, 'one\ntwo');
assert.deepStrictEqual([W("'Don't stop' when he says 'day one'").text, W("'Don't stop' when he says 'day one'").cue], ["Don't stop", 'day one'], 'single quotes work, apostrophes are letters');
assert.deepStrictEqual([W('"x" at 1.5 minutes').at, W('"x" at 1m30s').at, W('"x" in the last 3 seconds').last, W('"x" 5 seconds from the end').last, W('"x" at the end').last, W('"x" at 2s, top').at], [90, 90, 3, 5, 0, 2]);
assert.deepStrictEqual(['until 1s before the end', 'gone 1 second before the end', 'at 0.5s, ends at 1s before the end'].map((s) => [W(`"x" ${s}`).gone, W(`"x" ${s}`).last, W(`"x" ${s}`).ignored.length]), [[1, null, 0], [1, null, 0], [1, null, 0]]);
assert.strictEqual(H.place([W('"x" at 0.5s until 1s before the end')], 8).items[0].end, 7);
// Every way of saying when it goes, or when it starts, counted back from the end.
for (const [n, list] of [[1, ['until 1s before the end', 'vanishes 1s before the end', 'remove it 1s before the end', 'clears a second before the end', 'at 1s, stops 1s before the video ends', 'until the last second', 'stop 1s early', 'hidden 1s before it ends', 'to 1s before the finish', 'off by 1s before the end', 'fades out 1 sec from the end']], [0.5, ['until just before the end', 'gone before the end']]]) for (const s of list) { const v = W(`"x" ${s}, top`), p = H.place([v], 10).items[0]; assert.deepStrictEqual([v.gone, v.last, v.y, v.ignored, p.end], [n, null, 'top', [], 10 - n], s); }
for (const s of ['at 3s before the end', 'start 3s before the end', 'written 3s before the end', 'in the last 3 seconds', 'for the final 3 seconds', '3s from the end', 'appears 3s before the video ends', 'fade in 3s before the end']) { const v = W(`"x" ${s}`); assert.deepStrictEqual([v.last, v.gone, H.place([v], 10).items[0].start], [3, null, 7], s); }
assert.deepStrictEqual([W('"x" from 4s before the end to 1s before the end').last, W('"x" from 4s before the end to 1s before the end').gone], [4, 1]);
for (const [s, want] of [['from 2 to 5', [2, 5, null, null]], ['fade in at 2s, fade out at 6s', [2, 6, null, null]], ['at 2s for 4s', [2, null, 4, null]], ['at 2s, gone after 4s', [2, null, 4, null]], ['3 seconds long', [null, null, 3, null]], ['at two seconds over a couple of seconds', [2, null, null, 2]], ['written in 3s', [null, null, null, 3]], ['after the first 3 seconds', [3, null, null, null]], ['start time 2s, end time 6s', [2, 6, null, null]], ['3s into the video', [3, null, null, null]], ['for the whole video', [0, null, null, null]]]) { const v = W(`"x" ${s}`); assert.deepStrictEqual([v.at, v.until, v.hold, v.over], want, s); }
assert.strictEqual(H.place([W('"x" halfway through')], 10).items[0].start, 5);
// A time that can't be placed comes back with why; it is never guessed or quietly left out.
for (const s of ['done 1s before the end', 'by 5s', 'at 2s and 5s', 'at 2s, at 5s', 'at 2 seconds before the phone rings', 'until he stops talking', 'at 5s, leaves 2s later', '2s after he says go', 'from 1s before the end to 3s before the end']) assert.throws(() => W(`"x" ${s}`), /write:/, s);
assert.ok(H.place([W('"x" at 4s until 3s before the end')], 5).notes.some((n) => /only starts at/.test(n)), 'no room to go when he said: it is told');
assert.strictEqual(H.when(W('"x" at 2s, over 3s, until 1s before the end')), 'at 2s, written over 3s, gone 1s before the end', 'the receipt says all of it');
assert.deepStrictEqual([W('"x" at 2s, leave everything else alone').extra, W('"x" at 2s, leave everything else alone').ignored], ['leave everything else alone', []], 'a whole wish is a note');
assert.deepStrictEqual([W('"x" size 2').at, W('"x" size 2').ignored], [null, ['2']], 'a bare number is not a time');
for (const [s, a, u] of [['for the first 3 seconds', 0, 3], ['between 2s and 5s', 2, 5], ['2s-5s', 2, 5], ['from 2s to 5s', 2, 5], ['at 2s, gone by 5s', 2, 5], ['at 2s, disappears at 5s', 2, 5], ['at 2s until the end', 2, null]]) { const v = W(`"x" ${s}, top`); assert.deepStrictEqual([v.at, v.until, v.y, v.ignored], [a, u, 'top', []], s); }
for (const s of ["don't show the pen", 'hide the pen', 'without the pen', 'pen off']) assert.strictEqual(W(`"x" ${s}`).pen, false, s);
for (const [s, why] of [['Built from scratch at 2s', /quotation marks/], ['"🔥🔥"', /nothing in those/], ['"Привет"', /can't write/], [`"${'a'.repeat(95)}"`, /under 90/], ['"x" at 5s until 3s', /before it starts/], ['', /quotation marks/]]) assert.throws(() => W(s), why, s);
// Every ordinary character can be written, in both hands.
for (const style of ['script', 'print']) for (let c = 33; c < 127; c++) { const l = H.layout({ text: String.fromCharCode(c), style, size: 1 }); assert.ok(l.pts.length && l.pts.every((q) => Number.isFinite(q.x + q.y + q.t + q.r)), `${style} ${String.fromCharCode(c)}`); }

// --- the shape of it
const lay = H.layout({ text: 'Built from scratch', style: 'script', size: 1 });
assert.ok(lay.pts.every((q, i) => !i || q.t >= lay.pts[i - 1].t) && Math.abs(lay.pts[lay.pts.length - 1].t - 1) < 1e-9, 'time only goes forward');
const jumps = lay.pts.filter((q, i) => i && !lay.hand[i].first && Math.hypot(q.x - lay.pts[i - 1].x, q.y - lay.pts[i - 1].y) > 4).length;
assert.strictEqual(jumps, 0, 'a line has no gaps in it');
const st = H.lineStrokes('minimum', 'script').strokes;
assert.ok(st.length <= 5, `joined letters are one stroke, the dots come after: ${st.length}`);
assert.ok(H.layout({ text: 'a much longer thing he wants written right across the screen of a phone', style: 'script', size: 1 }).lines.length > 1, 'long words wrap');
assert.ok(H.layout({ text: 'Supercalifragilisticexpialidocious!!', style: 'script', size: 1.8 }).box.x1 - H.layout({ text: 'Supercalifragilisticexpialidocious!!', style: 'script', size: 1.8 }).box.x0 <= 920, 'one long word still fits');

// --- where and when
const said = [{ word: 'So', start: 1, end: 1.2 }, { word: 'we', start: 3, end: 3.2 }, { word: 'started.', start: 3.2, end: 3.6 }];
let q = H.place([W('"Day one" on "we started"')], 10, { words: said });
assert.strictEqual(q.items[0].start, 3, 'written as he says it');
q = H.place([W('"Day one" on "never said"')], 10, { words: said });
assert.ok(/never says/.test(q.notes[0]), 'a cue he never says is reported');
q = H.place([W('"Day one" at 20s over 2s')], 5);
assert.ok(q.items[0].start + q.items[0].over <= 5 && /5\.0s long/.test(q.notes[0]), 'past the end: moved, and said');
q = H.place([W('"Day one" in the last 3 seconds'), W('"Bye" at the end, top')], 10);
assert.ok(q.items[0].start === 7 && q.items[1].start > 7 && q.items[1].start + q.items[1].over < 9.6, 'the end is the end');
q = H.place([W('"Day one"')], 0.6);
assert.ok(q.items[0].over > 0.1 && q.items[0].end <= 0.6, 'even a very short clip works');
q = H.place([W('"One" top'), W('"Two" top'), W('"Three" bottom')], 10, { busy: () => [[200, 350], [1370, 1530]] });
const bands = [[200, 350], [1370, 1530], ...q.items.map((i) => [i.y, i.y + i.h])];
for (let i = 0; i < bands.length; i++) for (let j = i + 1; j < bands.length; j++) assert.ok(bands[i][1] <= bands[j][0] || bands[j][1] <= bands[i][0], `nothing lands on anything else: ${bands[i]} / ${bands[j]}`);
assert.ok(q.items.every((i) => i.x >= 0 && i.x + i.w <= 1080 && i.y >= 0 && i.y + i.h <= 1920), 'all of it on the screen');
q = H.place([W('"Way over in the corner" 100% 100%')], 5);
assert.ok(q.items[0].x + q.items[0].w <= 1080 && q.items[0].y + q.items[0].h <= 1920, 'a corner is as far as it goes');

// --- the ink
assert.deepStrictEqual(H.inkFor(null, { mean: 240, spread: 5 }).ink, H.COLORS.black, 'dark ink on a light screen');
assert.deepStrictEqual(H.inkFor(null, { mean: 40, spread: 5 }).ink, H.COLORS.white, 'light ink on a dark one');
const deep = H.inkFor(H.COLORS.gold, { mean: 240, spread: 5 }).ink; assert.ok(deep[0] > deep[1] && deep[1] > deep[2] && deep[0] < 200, 'gold on white goes deeper but stays gold');
assert.deepStrictEqual(H.inkFor(H.COLORS.gold, { mean: 30, spread: 5 }).ink, H.COLORS.gold, 'gold on dark is his gold');
for (const b of [20, 60, 90, 120, 145]) for (const c of ['red', 'blue', 'gold', 'green']) { const k = H.inkFor(H.COLORS[c], { mean: b, spread: 5 }).ink, o = H.COLORS[c], hue = (v) => { const m = Math.max(...v), n = Math.min(...v); return (m - n) / m; }; assert.ok(hue(k) > hue(o) - 0.05, `${c} stays ${c} on a background of ${b}: ${k.map(Math.round)}`); }
assert.deepStrictEqual(H.inkFor([200, 60, 60], { mean: 230, spread: 5 }, true).ink, [200, 60, 60], 'an exact colour is used exactly');
assert.ok(H.inkFor(H.COLORS.white, { mean: 240, spread: 5 }).hard > 0.5, 'white on white gets an edge so it can be read');

// --- for real
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hand-test-')), f = (n) => path.join(dir, n);
  try {
    const bg = await F.film(f('bg.mp4'), F.room(1080, 1920, 5), { w: 540, h: 960, secs: 6, cam: { light: [[0.2, 0], [0.2, 0], [0.25, 6]] } });
    const { items } = H.place([W('"Built from scratch" at 1s over 2s until 5s white'), W('"by hand" at 0.5s over 1s, bottom, gold')], 6);
    for (const [i, it] of items.entries()) { it.fades = it.end < 5.95; it.drawn = await H.draw(it, f(`${i}.mov`), { behind: { mean: 30, spread: 10 } }); }
    const g = `[0:v]scale=1080:1920,setsar=1[p];${H.overlayChain(items, 1, 'p', 'v')}`;
    const make = (graph, inputs, to) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', bg, ...inputs, '-filter_complex', graph, '-map', '[v]', '-t', '6', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '6', '-pix_fmt', 'yuv420p', to]);
    make(g, items.flatMap((i) => ['-i', i.drawn.file]), f('out.mp4'));
    make('[0:v]scale=1080:1920,setsar=1[v]', [], f('plain.mp4'));
    const A = F.all(f('out.mp4'), 540, 960), B = F.all(f('plain.mp4'), 540, 960);
    assert.strictEqual(A.length, B.length, 'the video is as long as it was');
    // Ink on the first piece, frame by frame.
    const it = items[0], box = [it.x, it.y, it.x + it.w, it.y + it.h].map((v) => Math.round(v / 2));
    const ink = (n) => { let c = 0; for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) if (A[n][y * 540 + x] - B[n][y * 540 + x] > 90) c++; return c; };
    assert.strictEqual(ink(25), 0, 'nothing before it starts');
    const grow = [32, 40, 48, 56, 64, 72, 80, 90].map(ink);
    assert.ok(grow.every((v, i) => !i || v > grow[i - 1]), `it grows as it is written: ${grow}`);
    const big = Math.max(...grow.map((v, i) => (i ? v - grow[i - 1] : 0))); assert.ok(big < grow[7] * 0.3, `at a hand's pace, never all at once: ${grow}`);
    assert.ok(Math.abs(ink(130) - ink(100)) < ink(100) * 0.02, 'then it stays');
    assert.strictEqual(ink(155), 0, 'and goes when he said');
    // The first letters are written first.
    const right = (n) => { let m = 0; for (let y = box[1]; y < (box[1] + box[3]) / 2; y++) for (let x = box[0]; x < box[2]; x++) if (A[n][y * 540 + x] - B[n][y * 540 + x] > 90) m = Math.max(m, x); return m; };
    assert.ok(right(40) < right(56) && right(40) < 540 * 0.6, 'from left to right');
    // Away from both, the footage is untouched.
    let off = 0; for (let y = 10; y < 60; y++) for (let x = 5; x < 200; x++) off = Math.max(off, Math.abs(A[100][y * 540 + x] - B[100][y * 540 + x])); assert.ok(off <= 6, `the rest of the picture is left alone: ${off}`);
    // The pen: there while it writes, gone after, and the ink under it is the same ink.
    const pen = H.place([W('"by hand" at 0s over 1s, gold, with pen')], 6).items[0], dry = H.place([W('"by hand" at 0s over 1s, gold')], 6).items[0];
    for (const [k, i] of [['pen', pen], ['dry', dry]]) { i.fades = false; i.drawn = await H.draw(i, f(`${k}.mov`), { behind: { mean: 30, spread: 10 } }); make(`[0:v]scale=1080:1920,setsar=1[p];${H.overlayChain([i], 1, 'p', 'v')}`, ['-i', i.drawn.file], f(`${k}.mp4`)); }
    const N = F.all(f('pen.mp4'), 270, 480), M = F.all(f('dry.mp4'), 270, 480);
    assert.ok(F.diff(N[15], M[15]) > 0.2 && F.diff(N[60], M[60]) < 0.05, 'the pen is seen writing, then lifts away');
    if (process.env.SAMPLES) fs.copyFileSync(f('out.mp4'), path.join(process.env.SAMPLES, 'handwriting.mp4'));
    await assert.rejects(H.draw(items[0], f('no/such/dir/x.mov')), /handwriting/, 'a drawing that fails says so instead of hanging');
    let n = 0; await assert.rejects(H.draw(items[0], f('stop.mov'), { signal: () => { if (++n > 3) throw new Error('stopped'); } }), /stopped/); await new Promise((r) => setTimeout(r, 300));
    assert.ok(!process.getActiveResourcesInfo().includes('ProcessWrap'), 'a drawing that is stopped leaves nothing running');
    console.log('handwriting: all checks passed');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
