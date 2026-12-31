// node server/scripts/test-take-join.js — several recordings made into one shot (server/takeJoin.js):
// what the words ask for, then real joins of made-to-measure footage, checked in the finished file.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const J = require('../takeJoin');
const F = require('./fake-footage');

// --- the words
const P = (s, n = 2) => J.parseJoin(s, n);
assert.strictEqual(P('').mode, 'after');
assert.strictEqual(P('one after the other').mode, 'after');
assert.strictEqual(P('one shot, cut').cut, true);
assert.strictEqual(P('fill the frame').fill, true);
let p = P('top from 1, bottom from 2');
assert.deepStrictEqual([p.mode, p.parts.length, p.parts[0].area, p.parts[0].take, p.parts[0].lo, p.parts[0].free], ['area', 1, 'bottom', 1, 0.5, true]);
assert.deepStrictEqual(P('top 60% from 1 and bottom from 2').parts.map((x) => [x.lo.toFixed(1), x.free]), [['0.6', false]], 'the line he gave for one side is the line for the other');
assert.deepStrictEqual(P('left from 1, middle from 2, right from 3', 3).parts.map((x) => [x.area, x.flat]), [['middle', false], ['right', false]]);
assert.deepStrictEqual(P('top from 1, middle from 2, bottom from 3', 3).parts.map((x) => [x.area, x.flat]), [['middle', true], ['bottom', true]], 'the middle of top and bottom is a row');
assert.deepStrictEqual(P('box 10 55 80 40 from 2 at 1.5s').parts[0].box, [0.1, 0.55, 0.8, 0.4]);
assert.strictEqual(P('right from take 2 at 3s, sound from 1').parts[0].at, 3);
assert.strictEqual(P('right from take 2, sound from 2').sound, 1);
const share = (s, n) => P(s, n).parts.map((x) => [x.take + 1, +x.lo.toFixed(2), +x.hi.toFixed(2)]);
assert.deepStrictEqual(share('top from 1, middle from 2, bottom from 3', 3), [[2, 0.33, 0.67], [3, 0.67, 1]], 'three parts: a third each');
assert.deepStrictEqual(share('top 30% from 1, middle from 2, bottom from 3', 3), [[2, 0.3, 0.65], [3, 0.65, 1]], 'one size given: the others share the rest, nobody is covered');
assert.deepStrictEqual(share('bottom from 3, top from 2, middle from 1', 3).sort(), [[2, 0, 0.33], [3, 0.67, 1]]);
assert.deepStrictEqual(share('left from 2, right from 3', 3), [[2, 0, 0.33], [3, 0.67, 1]], 'take 1 shows between them');
assert.deepStrictEqual([share('bottom third from 2')[0], share('right quarter from 2')[0], share('top 60 from 1, bottom 40 from 2')[0]], [[2, 0.67, 1], [2, 0.75, 1], [2, 0.6, 1]], 'a size said in words, or without its %');
for (const quiet of ['no sound', 'silent', 'mute', 'sound none']) assert.strictEqual(P(quiet).sound, 'none', quiet);
assert.strictEqual(P('mute 2').sound, 0);
for (const s of ['picture in picture, 2 in the corner', 'background from 1, phone from 2', 'hand from 2, screen from 1', 'reverse order', 'second one first', 'start with the second', 'top from 1 at 3s, bottom from 2', 'loud sound please']) assert.throws(() => P(s), /join:/, `an order that can't be followed is never let slip: ${s}`);
assert.throws(() => P('top 60% from 1, middle 50% from 2, bottom from 3', 3), /110%/);
for (const same of ['split screen','take 1 on the left, take 2 on the right', 'left side from the first, right side from the second one', '1 on the left and 2 on the right', 'side by side']) assert.deepStrictEqual(P(same).parts.map((x) => [x.area, x.take]), [['right', 1]], same);
assert.strictEqual(P('right from clip 2, no idea what this is').extra, 'no idea what this is');
assert.strictEqual(P('make it feel like one long night').extra, 'make it feel like one long night', 'a wish is a note, not an error');
for (const [s, n, why] of [['top from 3', 2, /no take 3/], ['the pen over the arrows', 2, /which take/], ['top from 1', 2, /other take too/], ['left from 2', 3, /nothing is taken from take 3/], ['top from 1, top from 2', 2, /can't come from two/], ['2, 1', 2, /order of their links/], ['2 then 1', 2, /order of their links/], ['take 2 first', 2, /order of their links/], ['left from 1, right from 2, cut', 2, /one after the other/], ['box 50 50 80 80 from 2', 2, /inside the frame/]]) assert.throws(() => P(s, n), why, s);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'join-test-')), f = (n) => path.join(dir, n);
  const keep = process.env.SAMPLES; // SAMPLES=dir keeps the finished files to look at
  try {
    const r = F.room();
    // Take 1; and take 2 filmed later: the camera knocked (moved, closer, turned) and the light warmer.
    const cam2 = { x: 450 + 11, y: 750 - 8, zoom: 1.05, turn: 0.022, light: [[1.12, 10], [1, 4], [0.85, 0]] };
    const A = await F.film(f('a.mp4'), r, { secs: 2, tone: 440, who: (t) => ({ x: 20 + t * 20, y: 300, w: 50, h: 120, rgb: [230, 30, 30] }) });
    const B = await F.film(f('b.mp4'), r, { secs: 2.5, tone: 1000, cam: cam2, who: (t) => ({ x: 270, y: 280 + t * 10, w: 50, h: 120, rgb: [30, 60, 230] }) });

    // One after the other.
    const o = await J.join([A, B], P(''), f('ab.mp4'));
    const m = o.joins[0];
    assert.ok(m.same, 'the takes show the same room');
    const want = [1.05, -0.022];
    assert.ok(Math.abs(m.move[0] - want[0]) < 0.006 && Math.abs(m.move[1] - want[1]) < 0.006, `zoom and turn found: ${m.move}`);
    assert.ok(m.colour, 'the light was matched');
    const len = F.all(o.file, 36, 64).length;
    assert.strictEqual(len, Math.round(o.dur * 30), 'every frame is there');
    assert.ok(Math.abs(o.dur - (4.5 - m.secs)) < 0.05, `nothing lost but the blend: ${o.dur}`);
    // The room holds still across the join: compare away from both people.
    const quietPart = (b, w) => { const out = []; for (let y = 0; y < 200; y++) for (let x = 0; x < w; x++) out.push(b[(y * w + x) * 3], b[(y * w + x) * 3 + 1], b[(y * w + x) * 3 + 2]); return out; };
    const before = quietPart(F.grab(o.file, o.joins[0].at - 0.2, 360, 640), 360), after = quietPart(F.grab(o.file, o.joins[0].at + 0.6, 360, 640), 360);
    const raw = F.diff(quietPart(F.grab(A, 1.8, 360, 640), 360), quietPart(F.grab(B, 0.6, 360, 640), 360)), now = F.diff(before, after);
    assert.ok(now < 5 && now < raw * 0.35, `the picture stays put over the join: ${now.toFixed(1)} apart, ${raw.toFixed(1)} before the join`);
    // Sound: each take's own, at its own time.
    assert.ok(F.loud(o.file, 440, 0.3, 1.5) > 0.05 && F.loud(o.file, 1000, 0.3, 1.5) < 0.01 && F.loud(o.file, 1000, 2.4, 4) > 0.05 && F.loud(o.file, 440, 2.4, 4) < 0.01, 'each take keeps its sound');
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['a.mp4', 'ab.mp4', 'b.mp4'], 'no working files left');
    if (keep) fs.copyFileSync(o.file, path.join(keep, 'joined.mp4'));

    // Both at once: the red one from take 1 on the left, the blue one from take 2 on the right.
    const q = await J.join([A, B], P('left from 1, right from 2'), f('lr.mp4'));
    const px = F.grab(q.file, 1, q.w, q.h), has = (x0, x1, t) => { let n = 0; for (let y = 240; y < 440; y++) for (let x = x0; x < x1; x++) { const i = (y * q.w + x) * 3; if (t(px[i], px[i + 1], px[i + 2])) n++; } return n; };
    assert.ok(has(0, 180, (R, G, B_) => R > 180 && G < 90 && B_ < 90) > 2500, 'the red one is on the left');
    assert.ok(has(180, 360, (R, G, B_) => B_ > 150 && R < 110 && G < 120) > 2500, 'the blue one is on the right, in the same picture');
    assert.ok(q.pieces[0].agree < 20, `the line between them can't be seen: ${q.pieces[0].agree.toFixed(1)}`);
    assert.ok(Math.abs(q.dur - 2.5) < 0.05 && q.notes.some((n) => /last picture holds/.test(n)), 'as long as the longer take, and it says the other one holds');
    assert.ok(F.loud(q.file, 440, 0.3, 1.5) > 0.05 && F.loud(q.file, 1000, 0.3, 1.5) > 0.05, 'both are heard');
    if (keep) fs.copyFileSync(q.file, path.join(keep, 'one-picture.mp4'));

    // Two screen recordings with the same colours: nothing is recoloured or moved.
    const S1 = await F.film(f('s1.mp4'), r, { secs: 1, who: () => ({ x: 0, y: 360, w: 360, h: 280, rgb: [0, 0, 0] }) }), S2 = await F.film(f('s2.mp4'), r, { secs: 1, who: (t) => ({ x: 0, y: 360, w: 360, h: 280, rgb: t > 0.4 ? [255, 255, 255] : [0, 0, 0] }) });
    const s = await J.join([S1, S2], P('top from 1, bottom from 2'), f('s.mp4'));
    assert.deepStrictEqual([s.pieces[0].move, s.pieces[0].colour], [[1, 0, 0, 0], null], 'already in place: untouched');
    assert.ok(F.grab(s.file, 0.9, 360, 640)[(600 * 360 + 180) * 3] > 245 && F.grab(s.file, 0.1, 360, 640)[(600 * 360 + 180) * 3] < 10, 'white stays white and black stays black');
    assert.strictEqual(s.audio, false, 'no sound in either, and it says so');

    // Takes of two different places: nothing is forced, and the notes say it.
    const C = await F.film(f('c.mp4'), F.room(900, 1500, 99), { secs: 1 });
    const d = await J.join([A, C], P(''), f('ac.mp4'));
    assert.ok(!d.joins[0].same && d.joins[0].move.join() === '1,0,0,0' && !d.joins[0].colour && d.notes.some((n) => /nothing to line up/.test(n)), d.notes.join('; '));

    // Two different places in one picture: the line between them is dead straight, where he asked.
    const split = await J.join([A, C], P('top from 1, bottom from 2'), f('split.mp4'));
    assert.ok(!split.pieces[0].same && split.notes.some((n) => /straight line can be seen/.test(n)), split.notes.join('; '));
    const S = F.grab(split.file, 0.5, 360, 640), a1 = F.grab(A, 0.5, 360, 640), c1 = F.grab(C, 0.5, 360, 640), row = (P1, P2, y) => { let d = 0; for (let k = y * 1080; k < (y + 1) * 1080; k++) d = Math.max(d, Math.abs(P1[k] - P2[k])); return d; };
    for (let y = 250; y < 316; y += 5) assert.ok(row(S, a1, y) < 70 && F.diff(S.subarray(y * 1080, y * 1080 + 1080), a1.subarray(y * 1080, y * 1080 + 1080)) < 6, `above the line it is all take 1 (row ${y})`);
    for (let y = 325; y < 400; y += 5) assert.ok(F.diff(S.subarray(y * 1080, y * 1080 + 1080), c1.subarray(y * 1080, y * 1080 + 1080)) < 6, `below it, all take 2 (row ${y})`);

    await assert.rejects(J.join([A, B], P('left from 1, right from 2 at 600s'), f('x.mp4')), /take 1 is only 2\.0s long/);
    const twice = await J.join([B, A], P('left from 2, right from 2'), f('tw.mp4')); assert.strictEqual(twice.notes.filter((n) => /last picture holds/.test(n)).length, 1, 'said once');

    // Odd files: another shape and speed, sideways like a phone's, no sound beside sound; three takes, the middle one brief.
    const W = await F.film(f('w.mp4'), r, { w: 640, h: 360, fps: 24, secs: 1 });
    const phone = f('phone.mp4');
    await J.ff(['-loglevel', 'error', '-y', '-display_rotation', '90', '-i', W, '-c', 'copy', phone]);
    const info = await J.probe(phone);
    assert.deepStrictEqual([info.w, info.h, info.audio], [360, 640, false], 'a sideways phone file is read the way it is shown');
    const short = await F.film(f('short.mp4'), r, { secs: 0.4, fps: 60 });
    const three = await J.join([A, short, W], P(''), f('three.mp4'));
    assert.strictEqual(F.all(three.file, 36, 64).length, Math.round(three.dur * 30));
    assert.ok(three.notes.some((n) => /take 3 is a different shape.*only the middle 32% of its width/.test(n)) && three.spans.length === 3, 'said, not hidden');
    // Three in one picture, the last one coming in later.
    const tri = await J.join([A, B, C], P('left from 1, middle from 2, right from 3 at 0.5s, sound none', 3), f('tri.mp4'));
    assert.strictEqual(F.all(tri.file, 36, 64).length, Math.round(tri.dur * 30));
    assert.ok(F.loud(tri.file, 440, 0.3, 1) < 0.001, 'sound none is silent');

    // Three rows: each person really is in their own third, however the sizes were given.
    const who = (y, rgb) => () => ({ x: 150, y, w: 60, h: 90, rgb });
    const R1 = await F.film(f('r1.mp4'), r, { secs: 1, who: who(50, [230, 30, 30]) }), R2 = await F.film(f('r2.mp4'), r, { secs: 1, who: who(270, [40, 220, 60]) }), R3 = await F.film(f('r3.mp4'), r, { secs: 1, who: who(500, [30, 60, 230]) });
    const count = (file, t) => { const px = F.grab(file, 0.5, 360, 640); let n = 0; for (let k = 0; k < px.length; k += 3) if (t(px[k], px[k + 1], px[k + 2])) n++; return n; };
    for (const how of ['top from 1, middle from 2, bottom from 3', 'top 30% from 1, middle from 2, bottom from 3', 'bottom from 3, middle from 2, top from 1']) {
      const t3 = await J.join([R1, R2, R3], P(how, 3), f('t3.mp4'));
      const seen = [count(t3.file, (R, G, B_) => R > 190 && G < 80 && B_ < 80), count(t3.file, (R, G, B_) => G > 180 && R < 90 && B_ < 110), count(t3.file, (R, G, B_) => B_ > 190 && R < 80 && G < 110)];
      assert.ok(seen.every((n) => n > 4300), `${how}: all three whole: ${seen}`);
    }
    // Talking right up to the cut is never trimmed; and a mistake names the take.
    await assert.rejects(J.join([A, f('c2.mp4')], P(''), f('x.mp4')), /take 2/);
    fs.writeFileSync(f('not.mp4'), 'this is not a video');
    await assert.rejects(J.join([A, f('not.mp4')], P(''), f('x.mp4')), /take 2/);
    assert.ok(!fs.readdirSync(dir).some((x) => /\.take|\.bit|mask|\.wav|\.txt/.test(x)), 'a failure leaves nothing behind');

    // Silence round the cut may go, so the cut lands on matching frames; talk never does.
    const hush = await F.film(f('hush.mp4'), r, { secs: 3, who: (t) => ({ x: t < 2.4 ? 60 : 60 + (t - 2.4) * 300, y: 200, w: 120, h: 300, rgb: [240, 240, 40] }) });
    const hush2 = await F.film(f('hush2.mp4'), r, { secs: 3, who: () => ({ x: 60, y: 200, w: 120, h: 300, rgb: [240, 240, 40] }) });
    const t1 = await J.join([hush, hush2], P(''), f('h.mp4'));
    assert.ok(t1.spans[0].end < 2.65 && t1.notes.some((n) => /of silence trimmed/.test(n)), `cut where they match: ${t1.spans[0].end}`);
    const loudA = f('loud.mp4'); await J.ff(['-loglevel', 'error', '-y', '-i', hush, '-f', 'lavfi', '-i', 'sine=500:d=3', '-shortest', '-c:v', 'copy', loudA]);
    const t2 = await J.join([loudA, hush2], P(''), f('h2.mp4'));
    assert.ok(t2.spans[0].end > 2.95 && t2.joins[0].secs < 0.1, 'somebody is heard to the end: nothing trimmed, and the blend is short');
    console.log('take join: all checks passed');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
