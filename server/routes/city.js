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
// CITY_DIR=/path/to/dist/city serves a local build instead (testing).
// Failures log `city failed: …` for the sentinel. node server/scripts/test-city-route.js
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFile } = require('child_process');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

const REPO = 'lulrell37/lulrell37-Empire-OS-V2';
const TAG = 'empire-city';
const ASSET = 'empire-city.tar.gz';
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
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'empire-os-server' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await d().fetch(`https://api.github.com/repos/${REPO}/releases/tags/${TAG}`, { headers });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`release check ${r.status}`);
  const rel = await r.json();
  const a = (rel.assets || []).find((x) => x.name === ASSET);
  return a ? { url: a.browser_download_url, version: String(a.updated_at || a.id), size: a.size } : null;
}

const safe = (v) => String(v).replace(/[^\w.-]+/g, '_');
async function download(asset) {
  fs.mkdirSync(CACHE(), { recursive: true });
  const tgz = path.join(CACHE(), `${ASSET}.${process.pid}.tmp`);
  const dir = path.join(CACHE(), safe(asset.version));
  const r = await d().fetch(asset.url, { redirect: 'follow' });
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
  if (gz) pipeline(src, zlib.createGzip({ level: 6 }), res).catch(() => {}); else src.pipe(res);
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
