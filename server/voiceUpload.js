// Long voice notes from the game's Telegram (owner, 2026-12-13: "it sent before I was finished... it didn't even send...
// There should be no limit to how long I talk, and it should go through either way").
// Before: the page stopped recording by itself at 5 minutes and the server refused any upload over 16 MB in one request,
// and the page only flashed a toast. Now the page uploads a recording in parts (PART_MAX each, any number of them, each part
// retried), then asks for it to be sent (`finish`). Parts land on disk, never all in memory; `finish` joins them into one
// file and hands it to tgUser.sendVoice, which converts it to a small OGG/Opus voice note (32 kb/s: an hour is ~14 MB).
// Safe to repeat: a part sent twice overwrites itself; `finish` asked twice (a timeout on the phone, then a retry) waits for
// the same send instead of sending twice, and a finished upload answers with its first result for RESULT_MS. A failed send
// keeps its parts so the retry button doesn't upload again. Old uploads are swept after KEEP_MS.
// node server/scripts/test-game-voice-long.js
const fs = require('fs');
const path = require('path');
const os = require('os');

const PART_MAX = 8 * 1024 * 1024;          // one request (the page sends 2 MB parts)
const TOTAL_MAX = 1024 * 1024 * 1024;      // a sanity ceiling (~4+ hours of the phone's recording), never reached by talk
const PARTS_MAX = 5000;
const KEEP_MS = 6 * 3600e3;                // a failed upload stays retryable this long
const RESULT_MS = 3600e3;
const ID_RE = /^[a-z0-9]{8,40}$/i;

const root = () => process.env.TG_VOICE_UP_DIR || path.join(os.tmpdir(), 'tg-voice-up');
const inflight = new Map();   // up -> promise
const results = new Map();    // up -> { at, result }

function userErr(msg) { const e = new Error(msg); e.user = true; return e; }
function checkId(up) { if (!ID_RE.test(String(up || ''))) throw userErr('bad voice upload id'); return String(up); }
function intIn(v, lo, hi, what) { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw userErr(`bad voice upload ${what}`); return n; }
const dirOf = (up) => path.join(root(), up);

function sweep(now = Date.now()) {
  let names = [];
  try { names = fs.readdirSync(root()); } catch { return; }
  for (const n of names) {
    if (inflight.has(n)) continue;
    const p = path.join(root(), n);
    try { if (now - fs.statSync(p).mtimeMs > KEEP_MS) fs.rmSync(p, { recursive: true, force: true }); } catch { /* gone */ }
  }
  for (const [k, v] of results) if (now - v.at > RESULT_MS) results.delete(k);
}

function bytesIn(dir) {
  let t = 0;
  try { for (const f of fs.readdirSync(dir)) if (/^\d+$/.test(f)) t += fs.statSync(path.join(dir, f)).size; } catch { /* none */ }
  return t;
}

// one part: written to <dir>/<i> (a repeat overwrites it)
function savePart(upId, iv, nv, buf) {
  const up = checkId(upId);
  const n = intIn(nv, 1, PARTS_MAX, 'part count');
  const i = intIn(iv, 0, n - 1, 'part number');
  if (!Buffer.isBuffer(buf) || !buf.length) throw userErr('empty voice upload part');
  if (buf.length > PART_MAX) throw userErr('voice upload part too big');
  if (results.has(up)) return { ok: true, done: true };
  const dir = dirOf(up);
  fs.mkdirSync(dir, { recursive: true });
  const old = (() => { try { return fs.statSync(path.join(dir, String(i))).size; } catch { return 0; } })();
  if (bytesIn(dir) - old + buf.length > TOTAL_MAX) throw userErr('voice message too big');
  const tmp = path.join(dir, `.${i}.${process.pid}.${Math.random().toString(36).slice(2)}`);
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, path.join(dir, String(i)));   // a part is either all there or not there
  if (Math.random() < 0.05) sweep();
  return { ok: true, i, n };
}

function missingParts(up, n) {
  const dir = dirOf(up), miss = [];
  for (let i = 0; i < n; i++) if (!fs.existsSync(path.join(dir, String(i)))) miss.push(i);
  return miss;
}

// join the parts into one file, one after another (streams: never the whole recording in memory)
async function join(up, n) {
  const dir = dirOf(up), out = path.join(dir, `all-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);   // unique: a late delete of an earlier try never hits this one
  await new Promise((resolve, reject) => {
    const w = fs.createWriteStream(out);
    w.on('error', reject);
    let i = 0;
    const next = () => {
      if (i >= n) return w.end(resolve);
      const r = fs.createReadStream(path.join(dir, String(i++)));
      r.on('error', (e) => { w.destroy(); reject(e); });
      r.on('end', next);
      r.pipe(w, { end: false });
    };
    next();
  });
  return out;
}

// send(file, seconds) -> result. Same `up` twice waits for the same send.
async function finish(upId, nv, seconds, send) {
  const up = checkId(upId);
  const n = intIn(nv, 1, PARTS_MAX, 'part count');
  const had = results.get(up);
  if (had) return had.result;
  if (inflight.has(up)) return inflight.get(up);
  const miss = missingParts(up, n);
  if (miss.length) { const e = userErr(`voice upload is missing part${miss.length > 1 ? 's' : ''} ${miss.slice(0, 20).join(', ')}`); e.missing = miss; throw e; }
  const p = (async () => {
    const file = await join(up, n);
    try {
      const result = await send(file, Number(seconds) || 0);
      results.set(up, { at: Date.now(), result });
      fs.rm(dirOf(up), { recursive: true, force: true }, () => {});
      return result;
    } finally { fs.rm(file, { force: true }, () => {}); }   // a failed send keeps its parts for the retry
  })();
  inflight.set(up, p);
  try { return await p; } finally { inflight.delete(up); }
}

module.exports = { savePart, finish, sweep, missingParts, PART_MAX, TOTAL_MAX, PARTS_MAX, KEEP_MS, _reset: () => { inflight.clear(); results.clear(); } };
