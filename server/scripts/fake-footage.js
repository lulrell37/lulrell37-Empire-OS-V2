// Small made-up recordings for the video tests: a "room" full of detail filmed by a camera whose
// place, zoom, turn and light we choose, with somebody (a coloured block) walking in it. Because
// every take is made to measure, a test can check a join against the truth.
const { spawn, execFileSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// A picture bigger than any take: boxes, stripes and a little grain.
function room(w = 900, h = 1500, s = 7) {
  seed = s; const px = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3; px[i] = 120 + 40 * y / h; px[i + 1] = 115 + 30 * x / w; px[i + 2] = 105; }
  for (let k = 0; k < 260; k++) {
    const bw = 12 + rnd() * 110, bh = 12 + rnd() * 110, x0 = rnd() * w - 20, y0 = rnd() * h - 20, c = [30 + rnd() * 190, 30 + rnd() * 190, 30 + rnd() * 190];
    for (let y = Math.max(0, y0 | 0); y < Math.min(h, y0 + bh); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(w, x0 + bw); x++) { const i = (y * w + x) * 3; for (let q = 0; q < 3; q++) px[i + q] = c[q]; }
  }
  return { px, w, h };
}
// cam: { x, y (its middle in the room), zoom, turn (radians), light: [gain, add] per colour }, who(t) -> { x, y, w, h, rgb } | null
function film(file, r, { w = 360, h = 640, secs = 2, fps = 30, cam = {}, who = () => null, tone = 0, vol = 0.3, args = [], still = false }) {
  const { x = r.w / 2, y = r.h / 2, zoom = 1, turn = 0, light = [[1, 0], [1, 0], [1, 0]] } = cam;
  const c = Math.cos(turn) / zoom, s = Math.sin(turn) / zoom, back = Buffer.alloc(w * h * 3);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = i + 0.5 - w / 2, Y = j + 0.5 - h / 2, u = Math.max(0, Math.min(r.w - 1.001, c * X - s * Y + x)), v = Math.max(0, Math.min(r.h - 1.001, s * X + c * Y + y));
    const a = u | 0, b = v | 0, fu = u - a, fv = v - b;
    for (let q = 0; q < 3; q++) { const g = (p, o) => r.px[(o * r.w + p) * 3 + q]; const val = (g(a, b) * (1 - fu) + g(Math.min(r.w - 1, a + 1), b) * fu) * (1 - fv) + (g(a, Math.min(r.h - 1, b + 1)) * (1 - fu) + g(Math.min(r.w - 1, a + 1), Math.min(r.h - 1, b + 1)) * fu) * fv; back[(j * w + i) * 3 + q] = Math.max(0, Math.min(255, val * light[q][0] + light[q][1])); }
  }
  return new Promise((res, rej) => {
    const p = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', String(fps), '-i', 'pipe:0', ...(tone ? ['-f', 'lavfi', '-i', `sine=frequency=${tone}:duration=${secs},volume=${vol}*8`, '-map', '0:v', '-map', '1:a'] : []), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '8', '-pix_fmt', 'yuv420p', ...args, file]);
    let e = ''; p.stderr.on('data', (d) => { e += d; }); p.stdin.on('error', () => {}); p.on('error', rej); p.on('close', (k) => (k ? rej(new Error(e.slice(-300))) : res(file)));
    for (let f = 0; f < Math.round(secs * fps); f++) {
      const b = Buffer.from(back), m = who(f / fps);
      if (m) for (let j = Math.max(0, m.y | 0); j < Math.min(h, m.y + m.h); j++) for (let i = Math.max(0, m.x | 0); i < Math.min(w, m.x + m.w); i++) { const k = (j * w + i) * 3; b[k] = m.rgb[0]; b[k + 1] = m.rgb[1]; b[k + 2] = m.rgb[2]; }
      p.stdin.write(b);
    }
    p.stdin.end();
  });
}
// One frame of a file as RGB, w x h.
const grab = (file, t, w, h) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 1e9 });
// Every frame's picture as a small grey, for counting and for finding jumps.
const all = (file, w, h) => { const b = execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:v:0', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], { maxBuffer: 1e9 }); const n = w * h; return Array.from({ length: b.length / n }, (_, i) => b.subarray(i * n, i * n + n)); };
// How loud one note is between two times.
function loud(file, hz, from, to) {
  const b = execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:a:0', '-ss', String(from), '-t', String(to - from), '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'], { maxBuffer: 1e9 });
  let c = 0, s = 0; const n = b.length / 2; for (let i = 0; i < n; i++) { const v = b.readInt16LE(i * 2) / 32768, a = 2 * Math.PI * hz * i / 8000; c += v * Math.cos(a); s += v * Math.sin(a); } return n ? 2 * Math.hypot(c, s) / n : 0;
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
module.exports = { room, film, grab, all, loud, diff };
