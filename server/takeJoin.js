// Several separate recordings -> one continuous shot, for R.O.G.U.E.'s editor
// (server/rawEdit.js), asked for with a `| join` or `| join: …` part. Two ways:
//   one after the other  the takes play in the order of their links, as if the camera
//                        never stopped: the next take is moved, turned and sized to sit
//                        exactly where the last one did, its light and colour matched, the
//                        cut put on the two frames that look most alike, a short blend over it
//   in one picture       "top from 1, bottom from 2": both play at the same time and each
//                        gives its part of the frame; the seam is led through where the two
//                        takes already agree and nothing moves, and softened
// Everything is measured from the pictures (no AI). Takes that don't show the same scene
// can't be lined up, and then nothing is forced: they are blended as they are and the
// notes say so. node server/scripts/test-take-join.js.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const FPS = 30, MAX_TAKES = 6, LONG = 1920;
const EDGE = 1.5;          // seconds at each side of a join that may be looked at (and trimmed when quiet)
const MIN_KEEP = 0.86;     // lining up may cost this much of the frame's edge at most
const even = (n) => Math.max(2, Math.round(n / 2) * 2);

// --- what he asked for -----------------------------------------------------------------

const AREA = 'top|bottom|left|right|middle|cent(?:er|re)';
// "top from 1, bottom 40% from 2 at 3s, sound from 1" | "" | "one after the other, cut" -> a spec
function parseJoin(arg, count) {
  const o = { mode: 'after', parts: [], sound: 'all', cut: false, fill: false, raw: String(arg || '').trim(), extra: '' };
  const take = (n) => { const k = Number(n); if (!(k >= 1 && k <= count)) throw new Error(`join: there is no take ${n}; ${count} link${count === 1 ? ' was' : 's were'} given (they are numbered in the order of the links)`); return k - 1; };
  const extra = [];
  // "side by side", "take 1 on the left", "from the second": the same thing in other words.
  const nth = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };
  // Said on its own, that is left and right. Beside named parts it only describes them ("split screen, top from 1, bottom from 2").
  const SPLIT = /\b(?:side[- ]by[- ]side|split[- ]?screen)\b/i, others = o.raw.replace(SPLIT, ' ').split(/[,;\n]+|\band\b/i);
  const named = SPLIT.test(o.raw) && others.some((c) => new RegExp(`\\b(?:${AREA})\\b.*(?:\\d|\\b(?:${Object.keys(nth).join('|')})\\b)|(?:\\d|\\b(?:${Object.keys(nth).join('|')})\\b).*\\b(?:${AREA})\\b`, 'i').test(c));
  if (named && /side by side/i.test(o.raw) && /\b(?:top|bottom)\b/i.test(others.join(','))) throw new Error('join: side by side is left and right; for one above the other write join: top from 1, bottom from 2');
  const said = (named ? o.raw.replace(SPLIT, ',') : o.raw).replace(SPLIT, count === 2 ? 'left from 1, right from 2' : count === 3 ? 'left from 1, middle from 2, right from 3' : '$&')
    .replace(new RegExp(`\\b(?:from|with) (?:the )?(${Object.keys(nth).join('|')})\\b(?: (?:one|take|clip|video|link))?`, 'gi'), (_, w) => `from ${nth[w.toLowerCase()]}`)
    .replace(new RegExp(`\\b(of|mute) (?:the )?(${Object.keys(nth).join('|')})\\b(?: (?:one|take|clip|video|link))?`, 'gi'), (_, a, w) => `${a} ${nth[w.toLowerCase()]}`)
    .replace(new RegExp(`(^|[,;\\n]|\\band\\b)\\s*(?:the )?(?:take |clip |video |link |#)?(\\d+) (?:is |goes |sits )?(?:on|at|in) (?:the )?(${AREA})(?: half| side| part)?(?=\\s*(?:$|[,;\\n]|and\\b))`, 'gi'), (_, a, n, w) => `${a} ${w} from ${n}`);
  for (const c of said.split(/[,;\n]+|\band\b/i).map((x) => x.trim()).filter(Boolean)) {
    let m;
    if ((m = c.match(new RegExp(`^(?:the )?(${AREA})(?: (half|third|quarter)| part| side)?\\s*(?:(\\d{1,2})\\s*(?:%|percent\\b|(?=\\s+from\\b)))?\\s*(?:is |comes? |of the (?:frame|screen|picture) )?(?:from|=|:|is)?\\s*(?:the )?(?:take|clip|video|link|#)?\\s*(\\d+)(?:\\s*(?:starting |starts )?(?:at|from)\\s*(\\d+(?:\\.\\d+)?)\\s*(?:s|secs?|seconds?)?)?$`, 'i')))) {
      const area = m[1].toLowerCase().replace(/^cent(er|re)$/, 'middle');
      o.parts.push({ area, pct: m[3] ? Math.min(90, Math.max(5, Number(m[3]))) / 100 : m[2] ? { half: 1 / 2, third: 1 / 3, quarter: 1 / 4 }[m[2].toLowerCase()] : null, take: take(m[4]), at: m[5] ? Number(m[5]) : 0 });
    } else if ((m = c.match(/^(?:an? |the )?box\s+(\d{1,3})%?\s+(\d{1,3})%?\s+(\d{1,3})%?\s+(\d{1,3})%?\s*(?:from|=|:)\s*(?:the )?(?:take|clip|video|link|#)?\s*(\d+)(?:\s*at\s*(\d+(?:\.\d+)?)\s*s?)?$/i))) {
      const [x, y, w, h] = m.slice(1, 5).map((v) => Number(v) / 100);
      if (!(w > 0.02 && h > 0.02 && x + w <= 1.001 && y + h <= 1.001)) throw new Error('join: a box is left% top% width% height%, inside the frame, e.g. box 10 55 80 40 from 2');
      o.parts.push({ area: 'box', box: [x, y, w, h], take: take(m[5]), at: m[6] ? Number(m[6]) : 0 });
    } else if ((m = c.match(/^(?:(?:use|keep|take|play|with|have|only|just) )*(?:the |his )?(?:sound|audio|voice)(?: only)?\s*(?:from|of|=|:|is)?\s*(?:the )?(?:take|clip|video|link|#)?\s*(\d+|all|both|none|off)(?: only)?$/i))) o.sound = /^\d/.test(m[1]) ? take(m[1]) : /none|off/i.test(m[1]) ? 'none' : 'all';
    else if ((m = c.match(/^(?:(?:use|keep|only|just) )*(?:take |clip |video )?(\d+)['’]?s (?:sound|audio|voice)(?: only)?$/i))) o.sound = take(m[1]);
    else if (/^(?:keep |use )?(?:all|both)(?: the)? (?:sounds?|audios?|voices)$/i.test(c)) o.sound = 'all';
    else if (/^(?:silent|silence|mute(?:d| it| all| both)?|no (?:sound|audio)|without (?:sound|audio))$/i.test(c)) o.sound = 'none';
    else if ((m = c.match(/^mute (?:the )?(?:take |clip |video |link |#)?(\d+)$/i)) && count === 2) o.sound = 1 - take(m[1]);
    else if (/^(?:one after (?:the other|another)|in (?:the |this |that )?(?:same |given )?order|back to back|end to end|in sequence|one (?:continuous |single )?shot|a single shot|as one(?: shot)?)$/i.test(c)) o.after = true;
    else if (/^(?:cut|tighten|(?:cut|remove|trim|take)(?: out)? (?:the |all |any )?(?:dead air|pauses|silences?|retakes))$/i.test(c)) o.cut = true;
    else if (o.cut && /^(?:the )?(?:dead air|pauses|silences?|retakes)$/i.test(c)) { /* "cut the pauses and the retakes" */ }
    else if (/^(?:(?:crop to )?fill(?: the)?(?: frame| screen)?|full ?screen|no (?:black )?bars)$/i.test(c)) o.fill = true;
    else extra.push(c);
  }
  if (count > 2 && (extra.some((c) => /^mute\b.*\d/i.test(c)) || (typeof o.sound === 'number' && extra.some((c) => /^(?:take |clip |video |link )?\d$/i.test(c))))) throw new Error(`join: with ${count} takes the sound is all of them (say nothing), one of them (sound from 2) or none (sound none); some on and some off can't be done`);
  // Words that name a part of the frame but don't say which take: never guessed.
  if (!o.parts.length && extra.some((c) => new RegExp(`\\b(?:${AREA}|box|over(?:lay)?|on top|behind|side by side)\\b`, 'i').test(c))) throw new Error('join: say which take each part of the picture comes from, e.g. join: top from 1, bottom from 2  (or left / right / middle, or box left% top% width% height% from 2). For one after the other, just join');
  // An order said in words is not followed quietly the other way round.
  if (extra.some((c) => /^(?:take |clip |video |link )?\d+$/i.test(c) || /\d\s*(?:then|before|after|->|>)\s*(?:take |clip |video |link )?\d/i.test(c) || /\b\d+\s+(?:is |goes |comes |plays )?(?:first|last|second)\b/i.test(c))) throw new Error('join: the takes play in the order of their links; put the links in the order you want and write just join');
  // Anything else that sounds like an order (where, whose sound, which first) is never let slip into the notes.
  const lost = extra.filter((c) => /\d|\b(?:first|second|third|last|reversed?|order|start|begin|split|corner|background|foreground|front|behind|inset|pip|swap(?:ped)?|stack(?:ed)?|halves|half|picture in picture|side|sound|audio|voice|silent|mute|from)\b/i.test(c));
  if (lost.length) throw new Error(`join: "${lost.join(', ')}" isn't something a join can follow. The takes play in the order of their links (just join), or share one picture (join: top from 1, bottom from 2; left / right / middle; a size like bottom 40% from 2; box left% top% width% height% from 2; bottom from 2 at 3s, to bring it in later), with sound from 1, or sound none`);
  o.extra = extra.join(', ');
  if (o.parts.length) {
    if (o.after) throw new Error('join: either one after the other, or parts of one picture, not both');
    if (o.cut) throw new Error('join: "cut" only works for takes that play one after the other');
    o.mode = 'area';
    const base = o.parts.find((p) => p.take === 0); // take 1's own part only says how the frame is shared; it is the picture underneath
    if (base && base.at) throw new Error('join: take 1 is the picture underneath and starts at 0; give the later start to the other take');
    share(o.parts);
    o.parts = o.parts.filter((p) => p.take !== 0).sort((x, y) => (y.name === 'mid') - (x.name === 'mid')); // a middle goes in first, so its neighbours meet it
    if (!o.parts.length) throw new Error('join: say what comes from the other take too, e.g. join: top from 1, bottom from 2');
    const missing = Array.from({ length: count }, (_, i) => i).filter((i) => i && !o.parts.some((p) => p.take === i));
    if (missing.length) throw new Error(`join: nothing is taken from take ${missing.map((i) => i + 1).join(' or ')}; say which part it gives`);
  }
  return o;
}

// How the parts share the frame. Rows are top / middle / bottom, columns left / middle / right (a middle
// goes with whichever the others are). Each part gets lo..hi along its way, the room its line may move to
// find a clean place, and whether a neighbour that is laid over it needs it to run on underneath.
function share(parts) {
  const rows = parts.some((p) => /top|bottom/.test(p.area)) && !parts.some((p) => /left|right/.test(p.area));
  for (const p of parts) { p.flat = p.area === 'middle' ? rows : /top|bottom/.test(p.area); p.name = p.area === 'box' ? 'box' : { top: 'start', left: 'start', middle: 'mid', bottom: 'end', right: 'end' }[p.area]; }
  for (const flat of [true, false]) {
    const g = parts.filter((p) => p.name !== 'box' && p.flat === flat);
    if (!g.length) continue;
    for (const n of ['start', 'mid', 'end']) if (g.filter((p) => p.name === n).length > 1) throw new Error(`join: the ${g.find((p) => p.name === n).area} can't come from two takes`);
    const of = (n) => g.find((p) => p.name === n), size = (n) => (of(n) || {}).pct || null, both = of('start') && of('end');
    let a = size('start'), m = size('mid'), c = size('end');
    const given = { a, m, c }, sum = (a || 0) + (m || 0) + (c || 0);
    if (sum > 1.001) throw new Error(`join: those parts add up to ${Math.round(sum * 100)}% of the picture`);
    if (of('mid') || (both && !g.some((p) => p.take === 0))) { // three across, a named middle or take 1 showing between
      const open = [a, m, c].filter((v) => !v).length, each = open ? (1 - sum) / open : 0;
      if (open && each < 0.05) throw new Error('join: the sizes given leave no room for the other part');
      a = a || each; c = c || each; m = 1 - a - c;
    } else { a = a || (c ? 1 - c : 0.5); c = c || 1 - a; m = 1 - a - c; }
    const three = m > 0.01, tight = three ? Math.min(0.1, Math.min(a, m, c) / 3) : 0.25;
    for (const p of g) {
      [p.lo, p.hi] = p.name === 'start' ? [0, a] : p.name === 'end' ? [1 - c, 1] : [a, 1 - c];
      p.free = !given.a && !given.c && !given.m;
      p.room = p.free ? tight : Math.min(0.04, tight);
      p.under = p.name === 'mid' ? [!!of('start') && of('start').take !== 0, !!of('end') && of('end').take !== 0] : [false, false];
    }
  }
}

// --- ffmpeg helpers ----------------------------------------------------------------------

function ff(args, { out = false, signal = null } = {}) {
  return new Promise((resolve, reject) => {
    if (signal) signal();
    const p = spawn(ffmpegPath, ['-hide_banner', ...args]);
    let err = ''; const bufs = [];
    p.stdin.on('error', () => {}); p.stdin.end();
    p.stdout.on('data', (c) => { if (out) bufs.push(c); });
    p.stderr.on('data', (c) => { err = (err + c).slice(-12000); });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out ? Buffer.concat(bufs) : err) : reject(new Error(`ffmpeg ${code}: ${err.slice(-300)}`))));
  });
}

// What a file really shows: the size after phone rotation and odd pixels, how long its
// picture runs (a sound track can be longer), and whether it has sound.
async function probe(file) {
  const e = await ff(['-i', file, '-map', '0:v:0', '-frames:v', '1', '-vf', "scale='trunc(iw*if(gt(sar,0),sar,1)/2)*2':'trunc(ih/2)*2',setsar=1", '-f', 'null', '-']).catch((x) => { throw new Error(/matches no streams/i.test(x.message) ? 'there is no picture in that file' : x.message); });
  const input = e.split(/Output #0/)[0], outp = e.split(/Output #0/)[1] || '';
  const m = /Video: wrapped_avframe[^\n]*?\b(\d{2,5})x(\d{2,5})\b/.exec(outp);
  if (!m) throw new Error("couldn't read a picture in that file");
  const ends = async (track) => [...(await ff(['-i', file, '-map', track, '-c', 'copy', '-f', 'null', '-'])).matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].pop();
  const all = await ends('0:v:0'), audio = /Stream #[^\n]*Audio:/.test(input);
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(input);
  const s = (x) => (x ? Number(x[1]) * 3600 + Number(x[2]) * 60 + Number(x[3]) : 0);
  const pic = s(all), box = s(d), tick = 1 / (Number((/, (\d+(?:\.\d+)?) fps/.exec(input) || [])[1]) || FPS); // the last picture stays up for one tick
  const seen = pic > 0 && box > 0 && box - pic - tick > 0.15 ? pic + tick : box || pic; // how long there is a picture
  // A screen recorder stops writing pictures while nothing moves on the screen; the talking goes on. The
  // last picture is held as long as there is sound, so not a word is lost.
  const heard = audio && box - seen > 0.15 ? s(await ends('0:a:0').catch(() => null)) : 0, dur = Math.max(seen, heard);
  return { w: Number(m[1]), h: Number(m[2]), dur, hold: dur - seen > 0.3 ? dur - seen : 0, audio };
}

// Frames as raw pixels, small: [{ t, px }]. Shaped like the canvas first (norm).
async function frames(file, norm, { from = 0, secs, fps, w, h, rgb = false }) {
  const n = w * h * (rgb ? 3 : 1);
  const b = await ff(['-loglevel', 'error', '-ss', Math.max(0, from).toFixed(3), '-i', file, '-map', '0:v:0', '-t', secs.toFixed(3), '-vf', `fps=${fps},${norm},scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', rgb ? 'rgb24' : 'gray', 'pipe:1'], { out: true });
  return Array.from({ length: Math.floor(b.length / n) }, (_, i) => ({ t: from + i / fps, px: b.subarray(i * n, (i + 1) * n) }));
}
const toGray = (px) => { const g = new Uint8Array(px.length / 3); for (let i = 0, j = 0; i < g.length; i++, j += 3) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8; return g; };

// The quiet stretch at one side of a cut: seconds from the edge with nothing to hear.
async function quiet(file, info, side) {
  const span = Math.min(EDGE, info.dur * 0.2);
  if (!info.audio) return span;
  const from = side === 'end' ? Math.max(0, info.dur - span) : 0;
  const b = await ff(['-loglevel', 'error', '-ss', from.toFixed(3), '-i', file, '-map', '0:a:0', '-t', span.toFixed(3), '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'], { out: true }).catch(() => null);
  if (!b) return 0;
  const win = 400, levels = []; // 50 ms
  for (let i = 0; i + win * 2 <= b.length; i += win * 2) { let e = 0; for (let j = 0; j < win; j++) { const v = b.readInt16LE(i + j * 2) / 32768; e += v * v; } levels.push(Math.sqrt(e / win)); }
  const hush = levels.map((l) => l < 0.012); // about -38 dB
  if (side === 'end') { let n = 0; for (let i = hush.length - 1; i >= 0 && hush[i]; i--) n++; return n >= levels.length ? span : Math.max(0, n * 0.05 - 0.12); }
  let n = 0; while (n < hush.length && hush[n]) n++;
  return n >= levels.length ? span : Math.max(0, n * 0.05 - 0.12);
}

// --- lining two pictures up (pure) -----------------------------------------------------------

// Shape without light: each pixel against its own neighbourhood.
function shape(g, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1)), Q = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let a = 0, b = 0; for (let x = 0; x < w; x++) { const v = g[y * w + x]; a += v; b += v * v; const k = (y + 1) * (w + 1) + x + 1; S[k] = S[k - w - 1] + a; Q[k] = Q[k - w - 1] + b; } }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), n = (x1 - x0) * (y1 - y0);
    const sum = (T) => T[y1 * (w + 1) + x1] - T[y0 * (w + 1) + x1] - T[y1 * (w + 1) + x0] + T[y0 * (w + 1) + x0];
    const m = sum(S) / n, sd = Math.sqrt(Math.max(0, sum(Q) / n - m * m));
    out[y * w + x] = (g[y * w + x] - m) / (sd + 6);
  }
  return out;
}
function halve(g, w, h) {
  const W2 = w >> 1, H2 = h >> 1, o = new Uint8Array(W2 * H2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const i = y * 2 * w + x * 2; o[y * W2 + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1] + 2) >> 2; }
  return { g: o, w: W2, h: H2 };
}
// How far apart two shapes are with b moved by p = [scale, turn, dx, dy] (dx, dy as parts of the
// width): 0 = the same, 1 = nothing in common. A person who moved only counts so much.
function apart(A, B, w, h, p, skip = 1) {
  const c = Math.cos(p[1]) * p[0], s = Math.sin(p[1]) * p[0], cx = w / 2, cy = h / 2, tx = p[2] * w + cx, ty = p[3] * w + cy;
  let sum = 0, n = 0, seen = 0;
  for (let y = skip >> 1; y < h; y += skip) for (let x = skip >> 1; x < w; x += skip) {
    seen++;
    const X = x - cx, Y = y - cy, u = c * X - s * Y + tx, v = s * X + c * Y + ty;
    if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) continue;
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * w + i;
    const b = (B[k] * (1 - fu) + B[k + 1] * fu) * (1 - fv) + (B[k + w] * (1 - fu) + B[k + w + 1] * fu) * fv;
    const a = A[y * w + x], d = Math.abs(a - b), m = Math.max(Math.abs(a), Math.abs(b));
    if (m < 0.25) continue; // blank wall against blank wall says nothing
    sum += Math.min(1, d); n++;
  }
  return n < seen * 0.04 ? 1 : sum / n;
}
// Where take b's picture sits against take a's. -> { p, fit (0 the same … 1 unrelated), before, sure }
function align(ga, gb, w, h) {
  const lv = [{ a: ga, b: gb, w, h }];
  while (Math.min(lv[0].w, lv[0].h) > 56) { const q = lv[0], x = halve(q.a, q.w, q.h), y = halve(q.b, q.w, q.h); lv.unshift({ a: x.g, b: y.g, w: x.w, h: x.h }); }
  for (const l of lv) { const r = Math.max(3, Math.round(Math.min(l.w, l.h) / 14)); l.A = shape(l.a, l.w, l.h, r); l.B = shape(l.b, l.w, l.h, r); }
  const q = lv[0], one = 1 / q.w, found = [];
  let wide = 0, count = 0;
  for (const s of [1, 0.95, 1.05, 0.9, 1.1]) for (const r of [0, -0.035, 0.035]) for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
    const p = [s, r, i * one * 1.3, j * one * 1.3], d = apart(q.A, q.B, q.w, q.h, p, 2);
    wide += d; count++;
    found.push([d, p]);
  }
  wide /= count;
  found.sort((x, y) => x[0] - y[0]);
  let set = found.slice(0, 6);
  if (!set.some((x) => x[1].every((v, i) => v === [1, 0, 0, 0][i]))) set.push([0, [1, 0, 0, 0]]);
  lv.forEach((l, n) => {
    const skip = l.w * l.h > 90000 ? 2 : 1;
    set = set.map(([, p0]) => {
      let p = p0.slice(), d = apart(l.A, l.B, l.w, l.h, p, skip);
      let st = [1.2 / l.w, 1.2 / l.w, 0.7 / l.w, 0.7 / l.w];
      for (let k = 0; k < 5; k++) {
        let better = true;
        for (let turns = 0; better && turns < 12; turns++) {
          better = false;
          for (let i = 0; i < 4; i++) for (const sg of [1, -1]) { const t = p.slice(); t[i] += sg * st[i]; const e = apart(l.A, l.B, l.w, l.h, t, skip); if (e < d - 1e-6) { d = e; p = t; better = true; } }
        }
        st = st.map((x) => x / 2);
      }
      return [d, p];
    }).sort((x, y) => x[0] - y[0]).slice(0, Math.max(1, 3 - n));
  });
  const L = lv[lv.length - 1], [fit, p] = set[0], before = apart(L.A, L.B, L.w, L.h, [1, 0, 0, 0]);
  return before <= fit * 1.08 + 0.01 ? { p: [1, 0, 0, 0], fit: before, before, wide } : { p, fit, before, wide }; // already in place: left exactly there
}
const SAME = [1, 0, 0, 0];
// Good enough to believe: clearly closer than chance.
const believes = (r) => r.fit < 0.5 && r.fit < r.wide * 0.72;
// Follow p from a point of the first picture to the same point of the second (canvas w x h).
const go = (p, x, y, w, h) => { const c = Math.cos(p[1]) * p[0], s = Math.sin(p[1]) * p[0], X = x - w / 2, Y = y - h / 2; return [c * X - s * Y + w / 2 + p[2] * w, s * X + c * Y + h / 2 + p[3] * w]; };
// a -> b then b -> c, as one move.
function chain(p, q, w, h) {
  const o = go(q, ...go(p, w / 2, h / 2, w, h), w, h);
  return [p[0] * q[0], p[1] + q[1], (o[0] - w / 2) / w, (o[1] - h / 2) / w];
}
// The biggest picture of the canvas's shape that every take can fill once moved. need(p) can
// limit a take to the part it gives. -> { x, y, w, h } or null when too much edge is lost.
function common(list, w, h) {
  const ok = (r) => list.every(({ p, part }) => {
    const [x0, y0, x1, y1] = part ? [r.x + part[0] * r.w, r.y + part[1] * r.h, r.x + part[2] * r.w, r.y + part[3] * r.h] : [r.x, r.y, r.x + r.w, r.y + r.h];
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(([x, y]) => { const [u, v] = go(p, x, y, w, h); return u >= -0.75 && v >= -0.75 && u <= w + 0.75 && v <= h + 0.75; });
  });
  for (let z = 1; z >= MIN_KEEP - 1e-9; z -= 0.004) {
    const rw = w * z, rh = h * z, sx = w - rw, sy = h - rh;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      const a = [0.5, 0.375, 0.625, 0.25, 0.75, 0.125, 0.875, 0, 1], r = { x: sx * a[i], y: sy * a[j], w: rw, h: rh };
      if (ok(r)) return r;
      if (z === 1) { i = 9; break; }
    }
  }
  return null;
}

// Take b's colours -> take a's, from the pixels that show the same thing (people who moved and
// blown-out white are left out). -> { gain: [r,g,b], add: [r,g,b] } or null when they already match
// or too little is the same to tell.
function colourMatch(a, b, w, h, p) {
  const pairs = [], every = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const [u, v] = go(p, x, y, w, h), i = Math.round(u), j = Math.round(v);
    if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const k = (y * w + x) * 3, l = (j * w + i) * 3, A = [a[k], a[k + 1], a[k + 2]], B = [b[l], b[l + 1], b[l + 2]];
    every.push([A, B]);
    if ([...A, ...B].every((q) => q > 5 && q < 250)) pairs.push([A, B]);
  }
  if (pairs.length < 150) return null;
  const mid = (arr) => { const s = arr.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  let gain = [1, 1, 1], add = [0, 1, 2].map((c) => mid(pairs.map(([A, B]) => A[c] - B[c])));
  let used = pairs;
  for (const near of [60, 40, 26, 20, 16]) {
    used = pairs.filter(([A, B]) => [0, 1, 2].every((c) => Math.abs(B[c] * gain[c] + add[c] - A[c]) < near));
    if (used.length < pairs.length * 0.3) return null;
    for (let c = 0; c < 3; c++) {
      let ma = 0, mb = 0, ab = 0, bb = 0;
      for (const [A, B] of used) { ma += A[c]; mb += B[c]; } ma /= used.length; mb /= used.length;
      for (const [A, B] of used) { ab += (A[c] - ma) * (B[c] - mb); bb += (B[c] - mb) ** 2; }
      gain[c] = Math.min(1.8, Math.max(0.55, (ab / used.length + 25) / (bb / used.length + 25)));
      add[c] = Math.min(80, Math.max(-80, ma - gain[c] * mb));
    }
  }
  // It has to be a real improvement over the whole picture, blacks and whites included: two
  // screen recordings already agree, and a change there would only grey them.
  const err = (g, o) => { const e = every.map(([A, B]) => (Math.abs(Math.min(255, Math.max(0, B[0] * g[0] + o[0])) - A[0]) + Math.abs(Math.min(255, Math.max(0, B[1] * g[1] + o[1])) - A[1]) + Math.abs(Math.min(255, Math.max(0, B[2] * g[2] + o[2])) - A[2])) / 3).sort((x, y) => x - y); const n = Math.ceil(e.length * 0.6); return e.slice(0, n).reduce((x, y) => x + y, 0) / n; };
  const was = err([1, 1, 1], [0, 0, 0]), now = err(gain, add);
  return was > 1.5 && now < was * 0.7 ? { gain, add, was, now } : null;
}

// --- the filters --------------------------------------------------------------------------------

// A take as the finished shot sees it: moved so `rect` of the canvas fills the frame, colours matched.
function fitChain(p, rect, colour, w, h) {
  const out = [];
  const c = [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h], [rect.x + rect.w, rect.y + rect.h]].map(([x, y]) => go(p, x, y, w, h));
  const still = c.every(([x, y], i) => Math.abs(x - (i % 2 ? w : 0)) < 0.3 && Math.abs(y - (i > 1 ? h : 0)) < 0.3);
  if (!still) out.push(`perspective=${c.map(([x, y], i) => `x${i}=${x.toFixed(3)}:y${i}=${y.toFixed(3)}`).join(':')}:interpolation=cubic:sense=source`);
  if (colour) out.push(`lutrgb=${['r', 'g', 'b'].map((n, i) => `${n}='clip(val*${colour.gain[i].toFixed(4)}+(${colour.add[i].toFixed(3)}),0,255)'`).join(':')}`);
  out.push('format=yuv420p');
  return out.join(',');
}
const moved = (p, w) => { const d = Math.hypot(p[2], p[3]) * w, z = Math.round((1 / p[0] - 1) * 1000) / 10, r = Math.abs(p[1]) * 180 / Math.PI; return [d >= 1 ? `moved ${Math.round(d)} pixels` : '', Math.abs(z) >= 0.4 ? `${Math.abs(z)}% ${z > 0 ? 'bigger' : 'smaller'}` : '', r >= 0.2 ? `turned ${r.toFixed(1)}°` : ''].filter(Boolean).join(', '); };

// --- the join -----------------------------------------------------------------------------------

// files: the takes in order. -> { file, w, h, dur, spans: [{ start, end }], notes }
async function join(files, spec, out, { signal = null, step = () => {} } = {}) {
  if (files.length < 2) throw new Error('joining needs two or more takes');
  if (files.length > MAX_TAKES) throw new Error(`that's ${files.length} takes; one shot can join ${MAX_TAKES} at most`);
  const info = [];
  for (const [i, f] of files.entries()) { info.push(await probe(f).catch((e) => { throw new Error(`take ${i + 1}: ${e.message}`); })); if (!(info[i].dur > 0.2)) throw new Error(`take ${i + 1} is only ${info[i].dur.toFixed(1)}s long`); }
  const k = Math.min(1, LONG / Math.max(info[0].w, info[0].h)), w = even(info[0].w * k), h = even(info[0].h * k);
  const notes = [];
  info.forEach((t, i) => { const r = (t.w / t.h) / (w / h); if (r > 1.03 || r < 0.97) notes.push(`take ${i + 1} is a different shape from take 1 (${t.w}x${t.h}), so only the middle ${Math.round(100 * Math.min(r, 1 / r))}% of its ${r > 1 ? 'width' : 'height'} is in the shot`); });
  info.forEach((t, i) => { if (t.hold) notes.push(`the picture in take ${i + 1} stops ${t.hold.toFixed(1)}s before its sound does, so its last picture holds till the sound ends`); });
  for (const p of spec.parts) if (p.at > info[0].dur) throw new Error(`join: take ${p.take + 1} is to come in at ${p.at}s, but take 1 is only ${info[0].dur.toFixed(1)}s long`);
  if (typeof spec.sound === 'number' && !info[spec.sound].audio) notes.push(`take ${spec.sound + 1} has no sound of its own, so there is none on it`);
  // Every take on take 1's canvas, square pixels, 30 a second, one file at a time: a 4K take is opened
  // once here, and the rest of the work never holds several of them in the server's memory together.
  const small = [], norm = info.map(() => 'null');
  try {
    for (const [i, f] of files.entries()) {
      step('Match the takes');
      const to = `${out}.take${i + 1}.mkv`; small.push(to);
      await ff(['-loglevel', 'error', '-y', '-threads', '2', '-i', f, '-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale='iw*if(gt(sar,0),sar,1)':ih,setsar=1,scale=${w}:${h}:force_original_aspect_ratio=increase:flags=bicubic,crop=${w}:${h},setsar=1,fps=${FPS}:start_time=0,tpad=stop_mode=clone:stop_duration=${(info[i].hold + 0.2).toFixed(3)}`,
        '-af', 'aresample=48000:async=1:first_pts=0', '-c:v', 'libx264', '-threads', '2', '-preset', 'ultrafast', '-crf', '16', '-g', '15', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', '-ac', '2', to], { signal });
    }
    const q = 320 / Math.max(w, h), aw = Math.max(48, Math.round(w * q / 8) * 8), ah = Math.max(48, Math.round(h * q / 8) * 8); // the small size everything is measured at
    const ctx = { files: small, info, norm, w, h, aw, ah, notes, signal, step, spec, out };
    const r = await (spec.mode === 'area' ? inOnePicture(ctx) : oneAfterAnother(ctx));
    return { ...r, audio: info.some((t, i) => t.audio && (spec.sound === 'all' || spec.sound === i)) };
  } finally { for (const f of small) fs.rmSync(f, { force: true }); }
}

const gap = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 2) s += Math.abs(a[i] - b[i]); return s / (a.length / 2); };
// b's small frame as a sees it, blank where b has nothing (then a's own pixel, so it doesn't count).
function warp(b, p, w, h, a) { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = go(p, x, y, w, h), i = Math.round(u), j = Math.round(v); o[y * w + x] = i < 0 || j < 0 || i >= w || j >= h ? a[y * w + x] : b[j * w + i]; } return o; }

async function oneAfterAnother({ files, info, norm, w, h, aw, ah, notes, signal, step, spec, out }) {
  const n = files.length, cutEnd = info.map((t) => t.dur), cutStart = info.map(() => 0), moves = [SAME], colours = [null], blend = [];
  for (let i = 0; i + 1 < n; i++) {
    step(`Match take ${i + 2} to take ${i + 1}`);
    if (signal) signal();
    const [qa, qb] = [await quiet(files[i], info[i], 'end'), await quiet(files[i + 1], info[i + 1], 'start')];
    const ta = Math.min(EDGE, info[i].dur * 0.2), tb = Math.min(EDGE, info[i + 1].dur * 0.2);
    const tail = await frames(files[i], norm[i], { from: Math.max(0, info[i].dur - ta - 0.1), secs: ta + 0.1, fps: 10, w: aw, h: ah, rgb: true });
    const head = await frames(files[i + 1], norm[i + 1], { from: 0, secs: tb + 0.1, fps: 10, w: aw, h: ah, rgb: true });
    if (!tail.length || !head.length) throw new Error(`couldn't read the pictures where take ${i + 1} meets take ${i + 2}`);
    for (const f of [...tail, ...head]) f.g = toGray(f.px);
    let a = tail[tail.length - 1], b = head[0];
    let r = align(a.g, b.g, aw, ah);
    let same = believes(r), p = same ? r.p : SAME;
    // The two frames most alike, inside the stretch where nothing is being said.
    const start = gap(a.g, warp(b.g, p, aw, ah, a.g));
    let best = { d: start, a, b };
    if (same) for (const x of tail.filter((f) => f.t >= info[i].dur - qa - 0.05)) for (const y of head.filter((f) => f.t <= qb + 0.05)) {
      const d = gap(x.g, warp(y.g, p, aw, ah, x.g)) + 0.6 * ((info[i].dur - x.t) + y.t); // a longer trim has to earn it
      if (d < best.d * 0.8 - 0.3) best = { d, a: x, b: y };
    }
    if (best.a !== a || best.b !== b) {
      a = best.a; b = best.b;
      const r2 = align(a.g, b.g, aw, ah);
      if (believes(r2)) { r = r2; p = r2.p; }
      const cut = (a === tail[tail.length - 1] ? 0 : info[i].dur - a.t - 0.1) + b.t;
      if (a !== tail[tail.length - 1]) cutEnd[i] = Math.min(info[i].dur, a.t + 0.1);
      cutStart[i + 1] = b.t;
      if (cut > 0.15) notes.push(`${cut.toFixed(1)}s of silence trimmed where take ${i + 1} meets take ${i + 2}, so the cut lands on matching frames`);
    }
    const c = same ? colourMatch(a.px, b.px, aw, ah, p) : null;
    const left = gap(a.g, warp(b.g, p, aw, ah, a.g));
    moves.push(p); colours.push(c); blend.push({ same, left, talk: qa < 0.12 || qb < 0.12 });
  }
  // Each take against the first: the moves and the colours add up along the chain. Takes that drift
  // too far for one frame to hold them all are let go at the join with the biggest move, one at a time.
  let total, tint, rect;
  for (;;) {
    total = [SAME]; tint = [null];
    for (let i = 1; i < n; i++) {
      const c = colours[i], t = tint[i - 1], b = blend[i - 1];
      total.push(!b.same || b.far ? SAME : chain(total[i - 1], moves[i], w, h));
      tint.push(!b.same ? null : !t ? c : !c ? t : { gain: c.gain.map((g, j) => g * t.gain[j]), add: c.add.map((o, j) => o * t.gain[j] + t.add[j]) });
    }
    rect = common(total.map((p) => ({ p })), w, h);
    const left = blend.filter((b) => b.same && !b.far);
    if (rect || !left.length) break;
    const size = (b) => { const p = moves[blend.indexOf(b) + 1]; return Math.hypot(p[2], p[3]) + Math.abs(p[0] - 1) + Math.abs(p[1]); };
    left.reduce((x, y) => (size(y) > size(x) ? y : x)).far = true;
  }
  if (!rect) rect = { x: 0, y: 0, w, h };
  // From here on in whole frames, so the pieces meet exactly.
  const fr = (x) => Math.round(x * FPS), A0 = cutStart.map(fr), len = cutEnd.map((e, i) => Math.max(3, fr(e) - A0[i]));
  // How long each blend is: nearly nothing on matching frames, a little more when something moved.
  const D = blend.map((b, i) => {
    let d = b.same && !b.far ? (b.left < 6 ? 0.1 : 0.2) : 0.24;
    if (b.talk) d = Math.min(d, 0.08);
    return Math.max(1, Math.min(fr(d), Math.floor(len[i] * 0.2), Math.floor(len[i + 1] * 0.2)));
  });
  blend.forEach((b, i) => {
    const m = moved(moves[i + 1], w), c = colours[i + 1];
    notes.push(b.far ? `take ${i + 2} is framed too differently from take ${i + 1} to line up without losing a big piece of the picture, so it blends in as it is`
      : b.same ? `take ${i + 2} lined up with take ${i + 1}${m ? ` (${m})` : ' (already in place)'}${c ? ', its light and colour matched' : ''}`
        : `takes ${i + 1} and ${i + 2} don't show the same picture where they meet, so there is nothing to line up: a quick blend`);
  });
  // The picture is made in pieces (a take on its own, then the blend into the next) and put together
  // without coding it again: two takes at most are ever open at once, however many there are.
  step('Join the takes');
  const bits = [], bit = async (inputs, graph, frames_) => {
    const f = `${out}.bit${bits.length}.mkv`; bits.push(f);
    await ff(['-loglevel', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[v]', '-an', '-frames:v', String(frames_), '-c:v', 'libx264', '-threads', '3', '-preset', 'veryfast', '-crf', '15', '-bf', '0', '-pix_fmt', 'yuv420p', '-r', String(FPS), f], { signal });
  };
  const from = (i, f) => ['-threads', '2', '-ss', (Math.max(0, f - 0.4) / FPS).toFixed(4), '-i', files[i]];
  const seen = (k, i, n_) => `[${k}:v:0]setpts=PTS-STARTPTS,fps=${FPS},tpad=stop_mode=clone:stop_duration=1.5,trim=end_frame=${n_},${fitChain(total[i], rect, tint[i], w, h)},setpts=N/${FPS}/TB,fps=${FPS},settb=AVTB`;
  const spans = [];
  let at = 0;
  try {
    for (let i = 0; i < n; i++) {
      const head = i ? D[i - 1] : 0, tail = i < n - 1 ? D[i] : 0, body = len[i] - head - tail;
      if (body > 0) await bit(from(i, A0[i] + head), `${seen(0, i, body)}[v]`, body);
      if (tail) await bit([...from(i, A0[i] + len[i] - tail), ...from(i + 1, A0[i + 1])], `${seen(0, i, tail)}[p];${seen(1, i + 1, tail)}[q];[p][q]blend=all_expr='A*(1-(N+1)/${tail + 1})+B*(N+1)/${tail + 1}'[v]`, tail);
      spans.push({ start: at / FPS, end: (at + len[i]) / FPS, heard: info[i].audio && spec.sound !== 'none' && (spec.sound === 'all' || spec.sound === i) });
      at += len[i] - tail;
    }
    const dur = at / FPS, list = `${out}.txt`; bits.push(list);
    fs.writeFileSync(list, bits.slice(0, -1).map((f) => `file '${path.basename(f)}'\n`).join(''));
    // The sound on its own: light work, so every take at once.
    const parts = [];
    let a = 'a0';
    for (let i = 0; i < n; i++) {
      const hear = info[i].audio && spec.sound !== 'none' && (spec.sound === 'all' || spec.sound === i), l = (len[i] / FPS).toFixed(4);
      parts.push(`${hear ? `[${i}:a:0]aformat=channel_layouts=stereo:sample_fmts=fltp,apad,atrim=${(A0[i] / FPS).toFixed(4)}:${((A0[i] + len[i]) / FPS).toFixed(4)},asetpts=N/SR/TB` : `anullsrc=r=48000:cl=stereo,atrim=0:${l},aformat=sample_fmts=fltp,asetpts=N/SR/TB`}[a${i}]`);
      if (i) { parts.push(`[${a}][a${i}]acrossfade=d=${(D[i - 1] / FPS).toFixed(4)}:c1=tri:c2=tri[y${i}]`); a = `y${i}`; }
    }
    const wav = `${out}.wav`; bits.push(wav);
    await ff(['-loglevel', 'error', '-y', ...files.flatMap((f) => ['-vn', '-i', f]), '-filter_complex', parts.join(';'), '-map', `[${a}]`, '-t', dur.toFixed(4), wav], { signal });
    await ff(['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { signal });
    return { file: out, w, h, dur, spans, notes, joins: blend.map((b, i) => ({ ...b, move: moves[i + 1], colour: colours[i + 1], at: spans[i + 1].start, secs: D[i] / FPS })) };
  } finally { for (const f of bits) fs.rmSync(f, { force: true }); }
}

// The middle value of each pixel over a take (whoever walks through is gone), and how much it moves.
function still(fs_) {
  const n = fs_[0].px.length, m = new Uint8Array(n), mv = new Uint8Array(n / 3), v = [];
  for (let i = 0; i < n; i++) { for (let k = 0; k < fs_.length; k++) v[k] = fs_[k].px[i]; v.length = fs_.length; v.sort((x, y) => x - y); m[i] = v[v.length >> 1]; const d = v[v.length - 1] - v[0], j = (i / 3) | 0; if (d > mv[j]) mv[j] = d; }
  return { px: m, move: mv };
}

// The seam: a line across the picture near where he asked, through the cheapest places. cost is
// along (n) x across (m); lo..hi the band it may use. -> the across position for every step along.
function seam(cost, n, m, lo, hi, want) {
  const INF = 1e15, back = new Int16Array(n * m), pull = 30 / Math.max(1, (hi - lo) / 2);
  let prev = new Float64Array(m).fill(INF);
  for (let i = 0; i < n; i++) {
    const cur = new Float64Array(m).fill(INF);
    for (let j = lo; j <= hi; j++) {
      const c = cost[i * m + j] + pull * Math.abs(j - want) * 0.12;
      if (!i) { cur[j] = c; continue; }
      for (let d = -1; d <= 1; d++) { const k = j + d; if (k < lo || k > hi) continue; const e = prev[k] + c + (d ? 3 : 0); if (e < cur[j]) { cur[j] = e; back[i * m + j] = k; } }
    }
    prev = cur;
  }
  let j = lo; for (let k = lo; k <= hi; k++) if (prev[k] < prev[j]) j = k;
  const path_ = new Array(n);
  for (let i = n - 1; i >= 0; i--) { path_[i] = j; if (i) j = back[i * m + j]; }
  return { path: path_, cost: prev[path_[n - 1]] / n };
}

async function inOnePicture({ files, info, norm, w, h, aw, ah, notes, signal, step, spec, out }) {
  const look = async (i) => { const N = 9, d = info[i].dur; const f = await frames(files[i], norm[i], { from: 0, secs: d, fps: Math.min(FPS, N / Math.max(0.3, d)), w: aw, h: ah, rgb: true }); if (!f.length) throw new Error(`couldn't read the picture of take ${i + 1}`); return { all: f, ...still(f.slice(0, 15)) }; };
  step('Match the takes');
  const base = await look(0), bg = toGray(base.px), pieces = [];
  const drift = (t, i) => { if (t.all.length < 3) return; const r = align(toGray(t.all[0].px), toGray(t.all[t.all.length - 1].px), aw, ah); if (believes(r) && Math.hypot(r.p[2], r.p[3]) > 0.02) notes.push(`the camera moved during take ${i + 1}, so the line between the takes can show`); };
  drift(base, 0);
  for (const part of spec.parts) {
    if (signal) signal();
    const i = part.take, t = await look(i);
    drift(t, i);
    const r = align(bg, toGray(t.px), aw, ah), same = believes(r);
    pieces.push({ ...part, i, t, same, p: same ? r.p : SAME, colour: same ? colourMatch(base.px, t.px, aw, ah, r.p) : null });
  }
  // The part of the frame each one gives, with room for the seam to wander.
  for (const x of pieces) {
    if (x.area === 'box') { const [a, b, c, d] = x.box; x.part = [a, b, a + c, b + d]; continue; }
    const lo = Math.max(0, x.lo - x.room - 0.03), hi = Math.min(1, x.hi + x.room + 0.03);
    x.part = x.flat ? [0, lo, 1, hi] : [lo, 0, hi, 1];
  }
  let rect = common([{ p: SAME }, ...pieces.map((x) => ({ p: x.p, part: x.part }))], w, h);
  if (!rect) { rect = { x: 0, y: 0, w, h }; for (const x of pieces) if (x.p !== SAME) { x.p = SAME; x.colour = null; x.far = true; x.same = false; } }
  const total = Math.max(info[0].dur, ...pieces.map((x) => x.at + info[x.i].dur));
  const masks = [];
  let below = null; // the picture so far, small: each part is fitted to what is really next to it
  for (const [n, x] of pieces.entries()) {
    // What each side looks like on the finished frame, small.
    const onto = (px, p) => { const o = new Uint8Array(aw * ah * 3), sx = w / aw; for (let yy = 0; yy < ah; yy++) for (let xx = 0; xx < aw; xx++) { const [u, v] = go(p, rect.x + (xx + 0.5) / aw * rect.w, rect.y + (yy + 0.5) / ah * rect.h, w, h), i = Math.min(aw - 1, Math.max(0, Math.floor(u / sx))), j = Math.min(ah - 1, Math.max(0, Math.floor(v / (h / ah)))); for (let c = 0; c < 3; c++) o[(yy * aw + xx) * 3 + c] = px[(j * aw + i) * 3 + c]; } return o; };
    const A = below ? below.px : onto(base.px, SAME), B0 = onto(x.t.px, x.p), B = x.colour ? B0.map((v, i) => Math.min(255, Math.max(0, v * x.colour.gain[i % 3] + x.colour.add[i % 3]))) : B0;
    const mono = (m) => { const o = new Uint8Array(aw * ah * 3); for (let i = 0; i < m.length; i++) o[i * 3] = o[i * 3 + 1] = o[i * 3 + 2] = m[i]; return o; };
    const MA = below ? below.move : onto(mono(base.move), SAME), MB = onto(mono(x.t.move), x.p);
    const cost = (xx, yy) => { const k = (yy * aw + xx) * 3; return Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) + 0.8 * (Math.max(0, MA[k] - 10) + Math.max(0, MB[k] - 10)); };
    const m = Buffer.alloc(w * h);
    let agree;
    const lines = [];
    if (x.area === 'box') agree = 0;
    else {
      const flat = x.flat, N = flat ? aw : ah, M = flat ? ah : aw, C = new Float64Array(N * M);
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) C[i * M + j] = flat ? cost(i, j) : cost(j, i);
      // The blend is as wide as SOFT, so a place only counts as clear when all of that width is.
      const SOFT = 0.022, R = Math.max(1, Math.ceil(SOFT / 2 * M)), D = new Float64Array(N * M);
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { let v = 0; for (let k = Math.max(0, j - R); k <= Math.min(M - 1, j + R); k++) v = Math.max(v, C[i * M + k]); D[i * M + j] = v; }
      const cut = (frac) => { const mid = frac * M, r = x.room * M; return seam(D, N, M, Math.max(1, Math.round(mid - r)), Math.min(M - 2, Math.round(mid + r)), mid); };
      const flatLine = (frac) => ({ path: new Array(N).fill(Math.min(M - 1, Math.max(0, frac * M))), cost: 0 }); // it runs on underneath the part next to it
      if (x.lo > 0.001) lines.push({ ...(x.under[0] ? flatLine(x.lo - x.room - 0.03) : cut(x.lo)), keep: 1 });
      if (x.hi < 0.999) lines.push({ ...(x.under[1] ? flatLine(x.hi + x.room + 0.03) : cut(x.hi)), keep: -1 });
      agree = Math.max(...lines.map((l) => l.cost));
      // Two different scenes, or no clean place to be found: a dead straight line where he asked for it,
      // never one that wanders through both pictures.
      if (!x.same || agree >= 45) lines.forEach((l, q) => { const at = q || !(x.lo > 0.001) ? x.hi : x.lo; if (!x.under[at === x.lo ? 0 : 1]) l.path.fill(at * M - 0.5); });
      x.at0 = lines.map((l) => l.path.reduce((s, v) => s + v, 0) / N / M);
      const len = flat ? w : h, across = flat ? h : w, F = agree < 20 ? Math.round(across * SOFT) : agree < 45 ? Math.round(across * SOFT / 3) : 2; // soft where they agree, clean where they don't
      for (let i = 0; i < len; i++) {
        const lim = lines.map((l) => { const g = Math.min(N - 1, Math.max(0, (i + 0.5) / len * N - 0.5)), g0 = Math.floor(g), g1 = Math.min(N - 1, g0 + 1); return { v: (l.path[g0] * (1 - g + g0) + l.path[g1] * (g - g0) + 0.5) / M * across, keep: l.keep }; });
        for (let j = 0; j < across; j++) { let v = 1; for (const l of lim) v = Math.min(v, Math.max(0, Math.min(1, 0.5 + l.keep * (j + 0.5 - l.v) / F))); if (v > 0) m[flat ? j * w + i : i * w + j] = Math.round(255 * v * v * (3 - 2 * v)); }
      }
    }
    if (x.area === 'box') {
      const [a, b, c, d] = x.box, F = Math.round(Math.min(w, h) * 0.02), ex = [a, a + c, b, b + d].map((v) => v <= 0.001 || v >= 0.999);
      for (let j = Math.floor(b * h); j < Math.min(h, Math.ceil((b + d) * h)); j++) for (let i = Math.floor(a * w); i < Math.min(w, Math.ceil((a + c) * w)); i++) {
        const e = Math.min(ex[0] ? F : i + 0.5 - a * w, ex[1] ? F : (a + c) * w - i - 0.5, ex[2] ? F : j + 0.5 - b * h, ex[3] ? F : (b + d) * h - j - 0.5), v = Math.min(1, Math.max(0, e / F));
        m[j * w + i] = Math.round(255 * v * v * (3 - 2 * v));
      }
    }
    const f = path.join(path.dirname(out), `mask-${n}.pgm`);
    fs.writeFileSync(f, Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), m]));
    masks.push(f);
    below = { px: Float64Array.from(A), move: Float64Array.from(MA) };
    for (let yy = 0; yy < ah; yy++) for (let xx = 0; xx < aw; xx++) { const v = m[Math.min(h - 1, Math.floor((yy + 0.5) / ah * h)) * w + Math.min(w - 1, Math.floor((xx + 0.5) / aw * w))] / 255; if (v) for (let q = 0; q < 3; q++) { const k = (yy * aw + xx) * 3 + q; below.px[k] += (B[k] - below.px[k]) * v; below.move[k] += (MB[k] - below.move[k]) * v; } }
    x.agree = agree;
    const mv = moved(x.p, w);
    notes.push(`the ${x.area === 'box' ? 'boxed part' : x.area} comes from take ${x.i + 1}${x.same ? `, lined up with take 1${mv ? ` (${mv})` : ' (already in place)'}${x.colour ? ', light and colour matched' : ''}` : x.far ? '; it is framed too differently from take 1 to line up, so it goes in as it is' : "; the two takes don't show the same scene, so there was nothing to line up"}${agree >= 45 ? '; the pictures differ along the line between them, so the straight line can be seen' : agree >= 20 ? '; something moves across the line between the takes, so look at that spot' : ''}`);
  }
  const held = [...new Map([[0, info[0].dur], ...pieces.map((x) => [x.i, x.at + info[x.i].dur])])].filter(([, e]) => total - e > 0.1);
  for (const [i, e] of held) notes.push(`take ${i + 1} is ${(total - e).toFixed(1)}s shorter, so its last picture holds for that long`);
  // One take is laid in at a time, so however many there are, two at most are open at once.
  step('Join the takes');
  const T = Math.round(total * FPS), dur = T / FPS, bits = [];
  const run = (last, extra, graph, sound) => {
    const f = last ? out : `${out}.bit${bits.length}.mkv`; if (!last) bits.push(f);
    return ff(['-loglevel', 'error', '-y', ...extra, '-filter_complex', graph, '-map', '[v]', ...(sound ? ['-map', sound, '-c:a', 'aac', '-b:a', '192k'] : ['-an']), '-frames:v', String(T), '-c:v', 'libx264', '-threads', '3', '-preset', 'veryfast', '-crf', last ? '15' : '12', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', f], { signal }).then(() => f);
  };
  const whole = (k, at) => `[${k}:v:0]setpts=PTS-STARTPTS,fps=${FPS},tpad=stop_mode=clone:stop_duration=${(dur + 1).toFixed(3)},trim=end_frame=${Math.max(1, T + 3 - Math.round(at * FPS))}`;
  try {
    const wav = `${out}.wav`; bits.push(wav);
    const parts = [], on = [];
    info.forEach((t, i) => {
      if (!t.audio || !(spec.sound === 'all' || spec.sound === i)) return;
      const at = (pieces.find((x) => x.i === i) || { at: 0 }).at;
      parts.push(`[${i}:a:0]aformat=channel_layouts=stereo:sample_fmts=fltp,atrim=0:${t.dur.toFixed(3)},adelay=${Math.round(at * 1000)}:all=1,apad,atrim=0:${dur.toFixed(4)}[s${i}]`); on.push(`[s${i}]`);
    });
    parts.push(!on.length ? `anullsrc=r=48000:cl=stereo,atrim=0:${dur.toFixed(4)}[a]` : on.length === 1 ? `${on[0]}anull[a]` : `${on.join('')}amix=inputs=${on.length}:duration=longest:normalize=0,alimiter=limit=0.95:level=0[a]`);
    await ff(['-loglevel', 'error', '-y', ...files.flatMap((f) => ['-vn', '-i', f]), '-filter_complex', parts.join(';'), '-map', '[a]', wav], { signal });
    let cur = files[0];
    for (const [j, x] of pieces.entries()) {
      const last = j === pieces.length - 1;
      const under = j ? `[0:v]setpts=PTS-STARTPTS,fps=${FPS},tpad=stop_mode=clone:stop_duration=0.2[b]` : `${whole(0, 0)},${fitChain(SAME, rect, null, w, h)},setpts=N/${FPS}/TB[b]`;
      const over = `${whole(1, x.at)},${fitChain(x.p, rect, x.colour, w, h)}[p];[2:v]format=gray[m];[p][m]alphamerge${x.at > 0 ? ',fade=t=in:st=0:d=0.25:alpha=1' : ''},setpts=N/${FPS}/TB+${(Math.round(x.at * FPS) / FPS).toFixed(4)}/TB[q]`;
      cur = await run(last, ['-threads', '2', '-i', cur, '-threads', '2', '-i', files[x.i], '-i', masks[j], ...(last ? ['-i', wav] : [])], `${under};${over};[b][q]overlay=0:0:eof_action=repeat,fps=${FPS}[v]`, last ? '3:a' : '');
    }
  } finally { for (const f of [...bits, ...masks]) fs.rmSync(f, { force: true }); }
  return { file: out, w, h, dur, spans: [{ start: 0, end: dur }], notes, pieces: pieces.map((x) => ({ take: x.i, area: x.area, same: x.same, move: x.p, colour: x.colour, agree: x.agree, seam: x.at0 })) };
}

module.exports = { MAX_TAKES, FPS, parseJoin, probe, frames, align, believes, go, chain, common, colourMatch, seam, shape, join, ff };
