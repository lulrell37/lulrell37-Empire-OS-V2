// /city — Empire City, the game (and, since 2026-12-13, Empire OS itself: the app opens it full screen, src/screens/GameScreen.js).
// Served from his server so it can reach his real data (same origin as /game, /chat, /sync: the app hands the page the server
// key in the link's #hash, never in the file). Public page; every data call still needs the key.
//
// The build is the streamed one (scratch/office-look3: `node build.mjs` -> dist/city): index.html (the page + asset manifest)
// and a/<hash> files (the game's code and every model, texture and sky). The page loads what's near him first and the rest as
// he walks, so nothing ever downloads the whole ~120 MB at once. It is too big for the repo and boot's tarball, so it lives in
// the GitHub release `empire-city` as `empire-city.tar.gz` (server/scripts/publish-city.sh builds and uploads it). The server
// downloads it once, unpacks it into ~/.empire-bin/city/<version>, and serves it from disk: index.html never cached (so a new
// version shows on the next open), a/* cached for good (hashed names never change). Every 10 min at most a request checks the
// release; a newer upload is fetched in the background while the old copy keeps serving.
// GitHub refuses a file over 2 GB and the game packs to more than that (2026-12-23), so a publish is now several pieces plus
// `empire-city.json` ({ version, unpacked, parts: [{ name, size, sha256 }] }), uploaded last: the pieces are fetched one at a time, checked, and
// fed straight into tar, so the packed game never sits on the disk whole. A release without that list is the old single file.
// A code-only update (J.A.R.V.I.S.'s game jobs, scratch/office-look3/jarvis-game.mjs) is one more small piece on the end of the same list: a whole
// little .tar.gz of its own with only what changed. When every piece before it is the one already unpacked here, the copy being served is
// taken as it is (hard links, no room and no time) and only the new piece is fetched and laid over it.
// CITY_DIR=/path/to/dist/city serves a local build instead (testing).
// Failures log `city failed: …` for the sentinel. node server/scripts/test-city-route.js
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

const own = require('../ownRepo'); // works on a private project too
const TAG = 'empire-city';
const ASSET = 'empire-city.tar.gz';
const LIST = 'empire-city.json';
const CHECK_MS = 10 * 60e3;
const CACHE = () => process.env.CITY_CACHE || path.join(os.homedir(), '.empire-bin', 'city');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.hdr': 'application/octet-stream', '.obj': 'text/plain', '.mtl': 'text/plain', '.ktx2': 'image/ktx2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
// text files worth gzipping on the fly (photos and models are already compressed or binary)
const ZIP = new Set(['.html', '.js', '.json', '.gltf', '.obj', '.mtl', '.bin', '.hdr']);

let deps = null;
const d = () => deps || { fetch: (...a) => fetch(...a), untar: (file, dir) => new Promise((res, rej) => execFile('tar', ['-xzf', file, '-C', dir], (e) => e ? rej(e) : res())) };

let checkedAt = 0;
let current = null; // { dir, version }
let refreshing = null;
let lastError = null;

function metaFile() { return path.join(CACHE(), 'version.json'); }
function loadMeta() {
  try {
    const m = JSON.parse(fs.readFileSync(metaFile(), 'utf8'));
    if (m && fs.existsSync(path.join(m.dir, 'index.html'))) return m;
  } catch { /* none yet */ }
  return null;
}

async function releaseAsset() {
  const r = await d().fetch(`${own.API}/releases/tags/${TAG}`, { headers: own.headers() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`release check ${r.status}`);
  const rel = await r.json();
  const list = (rel.assets || []).find((x) => x.name === LIST);
  if (list) {
    const version = String(list.updated_at || list.id);
    // the copy a server from before small updates unpacked doesn't say what it was made of: it is read once, or the first small update would fetch the whole game again
    if (current && current.version === version && current.pieces) return { version };
    const lf = own.asset(list), l = await d().fetch(lf.url, { redirect: 'follow', headers: lf.headers });
    if (!l.ok) throw new Error(`the list of the game's pieces: ${l.status}`);
    const m = await l.json();
    const parts = (m.parts || []).map((x) => { const a = rel.assets.find((y) => y.name === x.name); if (!a) throw new Error(`piece ${x.name} isn't in the release`); return { ...x, ...own.asset(a) }; });
    if (!parts.length) throw new Error('the list of the game\'s pieces is empty');
    if (current && current.version === version) { current = { ...current, pieces: namesOf(parts) }; fs.writeFileSync(metaFile(), JSON.stringify(current)); return { version }; }
    return { version, parts, unpacked: Number(m.unpacked) || 0 };
  }
  const a = (rel.assets || []).find((x) => x.name === ASSET);
  return a ? { ...own.asset(a), version: String(a.updated_at || a.id), size: a.size } : null;
}

const safe = (v) => String(v).replace(/[^\w.-]+/g, '_');
// Everything in the cache but what is being served (an older copy, a download a restart cut off).
function clear(keep) {
  for (const n of fs.readdirSync(CACHE())) { const p = path.join(CACHE(), n); if (!keep.has(p) && p !== metaFile()) fs.rmSync(p, { recursive: true, force: true }); }
}
async function piece(x, file) {
  for (let go = 1; ; go++) {
    try {
      const r = await d().fetch(x.url, { redirect: 'follow', headers: x.headers });
      if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
      const h = crypto.createHash('sha256');
      await pipeline(Readable.fromWeb(r.body), async function* (src) { for await (const b of src) { h.update(b); yield b; } }, fs.createWriteStream(file));
      if (h.digest('hex') !== x.sha256) throw new Error('arrived damaged');
      return;
    } catch (e) {
      fs.rmSync(file, { force: true });
      if (go >= 3) throw new Error(`piece ${x.name}: ${e.message}`);
      await new Promise((ok) => setTimeout(ok, (d().waitMs || 5000) * go));
    }
  }
}
const namesOf = (parts) => parts.map((x) => `${x.name}:${x.sha256}`);
// the pieces that are new, when all the ones before them are what `current` was made of; null = start from nothing
function added(asset) {
  const had = (current && current.pieces) || [], now = namesOf(asset.parts);
  return had.length && had.length < now.length && had.every((n, i) => n === now[i]) && fs.existsSync(path.join(current.dir, 'index.html')) ? asset.parts.slice(had.length) : null;
}
async function unpackParts(asset, tmpDir) {
  const more = added(asset), parts = more || asset.parts;
  const big = Math.max(...parts.map((x) => x.size)), need = (more ? more.reduce((n, x) => n + x.size * 5, 0) : asset.unpacked) + big + 300e6;
  const st = fs.statfsSync(CACHE()), free = d().free != null ? d().free : st.bavail * st.bsize;
  if (free < need) throw new Error(`not enough disk for the new game: ${(free / 1e9).toFixed(1)} GB free, ${(need / 1e9).toFixed(1)} GB needed`);
  // tar removes a file before it writes it, so the copy being served keeps its own index.html
  if (more) await new Promise((ok, no) => execFile('cp', ['-al', `${current.dir}/.`, tmpDir], (e) => (e ? no(new Error(`copying the game he has: ${e.message}`)) : ok())));
  const tar = spawn('tar', ['-x', '-z', '-i', '-f', '-', '-C', tmpDir], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; tar.stderr.on('data', (b) => { err = (err + b).slice(-300); });
  const done = new Promise((ok, no) => { tar.on('error', no); tar.on('close', (c) => (c === 0 ? ok() : no(new Error(`unpacking stopped (${c}): ${err.trim()}`)))); });
  done.catch(() => {});
  const file = path.join(CACHE(), `piece.${process.pid}.tmp`);
  try {
    for (const x of parts) {
      await piece(x, file);
      await Promise.race([done.then(() => { throw new Error('unpacking ended early'); }), pipeline(fs.createReadStream(file), tar.stdin, { end: false })]);
      fs.rmSync(file, { force: true });
    }
    tar.stdin.end();
    await done;
  } catch (e) { tar.kill('SIGKILL'); throw e; } finally { fs.rmSync(file, { force: true }); }
}

async function download(asset) {
  fs.mkdirSync(CACHE(), { recursive: true });
  if (asset.parts) {
    clear(new Set([current && current.dir].filter(Boolean)));
    const dir = path.join(CACHE(), safe(asset.version)), tmpDir = `${dir}.${process.pid}.tmp`;
    fs.mkdirSync(tmpDir, { recursive: true });
    try {
      await unpackParts(asset, tmpDir);
      if (!fs.existsSync(path.join(tmpDir, 'index.html'))) throw new Error('the release archive has no index.html');
      fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmpDir, dir);
    } catch (e) { fs.rmSync(tmpDir, { recursive: true, force: true }); throw e; }
    const meta = { dir, version: asset.version, pieces: namesOf(asset.parts) };
    fs.writeFileSync(metaFile(), JSON.stringify(meta));
    current = meta; // the copy before stays until the next publish: a page opened on it may still be fetching its files
    console.log(`city: new game unpacked (${asset.parts.length} pieces)`);
    return meta;
  }
  const tgz = path.join(CACHE(), `${ASSET}.${process.pid}.tmp`);
  const dir = path.join(CACHE(), safe(asset.version));
  const r = await d().fetch(asset.url, { redirect: 'follow', headers: asset.headers });
  if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
  try {
    await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tgz));
    const size = fs.statSync(tgz).size;
    if (asset.size && size !== asset.size) throw new Error(`download cut short (${size} of ${asset.size} bytes)`);
    const tmpDir = `${dir}.${process.pid}.tmp`;
    fs.rmSync(tmpDir, { recursive: true, force: true }); fs.mkdirSync(tmpDir, { recursive: true });
    await d().untar(tgz, tmpDir);
    if (!fs.existsSync(path.join(tmpDir, 'index.html'))) { fs.rmSync(tmpDir, { recursive: true, force: true }); throw new Error('the release archive has no index.html'); }
    fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmpDir, dir);
  } finally { fs.rmSync(tgz, { force: true }); }
  const meta = { dir, version: asset.version };
  const prev = current;
  fs.writeFileSync(metaFile(), JSON.stringify(meta));
  current = meta;
  // keep the copy before this one (a page opened on it may still be fetching its files); remove anything older
  const keep = new Set([dir, prev && prev.dir].filter(Boolean));
  for (const n of fs.readdirSync(CACHE())) { const p = path.join(CACHE(), n); if (!keep.has(p) && fs.statSync(p).isDirectory()) fs.rmSync(p, { recursive: true, force: true }); }
  return meta;
}

function refresh() {
  if (refreshing) return refreshing;
  checkedAt = Date.now();
  refreshing = (async () => {
    const asset = await releaseAsset();
    if (!asset) throw new Error(`no ${ASSET} in the ${TAG} release yet (server/scripts/publish-city.sh uploads it)`);
    if (current && current.version === asset.version) return current;
    return download(asset);
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// The copy to serve now. With a cached copy it never waits on GitHub.
async function ensure() {
  if (process.env.CITY_DIR) return { dir: process.env.CITY_DIR, version: `local-${Math.round(fs.statSync(path.join(process.env.CITY_DIR, 'index.html')).mtimeMs)}` };
  if (!current) current = loadMeta();
  if (current) {
    if (Date.now() - checkedAt > CHECK_MS) refresh().catch((e) => console.error(`city failed: ${e.message}`));
    return current;
  }
  // Nothing cached and the last try failed: don't ask GitHub again on every request.
  if (lastError && Date.now() - checkedAt < 60e3) throw lastError;
  try { return await refresh(); } catch (e) { lastError = e; throw e; }
}

function send(req, res, file, cache) {
  const ext = path.extname(file).toLowerCase();
  res.set({ 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache, Vary: 'Accept-Encoding' });
  const gz = ZIP.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
  if (gz) res.set('Content-Encoding', 'gzip'); else res.set('Content-Length', String(fs.statSync(file).size));
  if (req.method === 'HEAD') return res.end();
  const src = fs.createReadStream(file);
  src.on('error', (e) => { console.error(`city failed: read: ${e.message}`); res.destroy(e); });
  // pipeline, not pipe: a page that stops a download half way would leave the file open here for good
  if (gz) pipeline(src, zlib.createGzip({ level: 6 }), res).catch(() => {}); else pipeline(src, res).catch(() => {});
}

const router = express.Router();
async function withCity(res) {
  try { return await ensure(); }
  catch (e) {
    console.error(`city failed: ${e.message}`);
    res.status(503).type('text/plain').send(`Empire City isn't available on the server yet: ${e.message}`);
    return null;
  }
}
// The page: relative asset URLs need /city/ with the slash.
router.get(['/', '/index.html'], async (req, res) => {
  if (req.originalUrl.split('?')[0] === req.baseUrl) return res.redirect(301, req.baseUrl + '/' + (req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : ''));
  const c = await withCity(res); if (!c) return;
  const etag = `"${c.version}"`;
  res.set('ETag', etag);
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  send(req, res, path.join(c.dir, 'index.html'), 'no-cache');
});
// The game's files: hashed names, cached for good.
router.get('/a/:file', async (req, res) => {
  const name = String(req.params.file || '');
  if (!/^[\w.-]+$/.test(name) || name.startsWith('.')) return res.status(404).end();
  const c = await withCity(res); if (!c) return;
  let file = path.join(c.dir, 'a', name);
  // a page from the version before may still ask for a file the new one dropped
  if (!fs.existsSync(file)) {
    const other = fs.existsSync(CACHE()) ? fs.readdirSync(CACHE()).map((n) => path.join(CACHE(), n, 'a', name)).find((p) => fs.existsSync(p)) : null;
    if (!other) return res.status(404).end();
    file = other;
  }
  send(req, res, file, 'public, max-age=31536000, immutable');
});

// Fetch it a few minutes after boot so his first open isn't the one waiting.
function prewarm() { if (!process.env.CITY_DIR) ensure().catch((e) => console.error(`city failed: ${e.message}`)); }

module.exports = { router, prewarm, ensure, _setDeps: (x) => { deps = x; }, _reset: () => { current = null; checkedAt = 0; refreshing = null; lastError = null; } };
