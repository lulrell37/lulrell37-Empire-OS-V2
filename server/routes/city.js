// /city — Empire City, the game, served from his server so it can reach his real data
// (same origin as /game, /chat, /sync: the page asks for the server key once and keeps it
// in that browser). Public page; every data call still needs the key.
// The built game is one ~106 MB HTML file, too big for the repo (GitHub's 100 MB limit)
// and for boot's tarball, so it lives in the GitHub release `empire-city` as
// `empire-city.html` (server/scripts/publish-city.sh uploads it). It is downloaded once
// into ~/.empire-bin/city, gzipped there (mostly base64, so it shrinks a lot), and served
// gzipped from disk, never held in memory. Every 10 min at most a request checks the
// release; a newer upload is fetched in the background while the old copy keeps serving.
// CITY_HTML=/path/to/file serves a local build instead (testing).
// Failures log `city failed: …` for the sentinel. node server/scripts/test-city-route.js
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

const REPO = 'lulrell37/lulrell37-Empire-OS-V2';
const TAG = 'empire-city';
const ASSET = 'empire-city.html';
const CHECK_MS = 10 * 60e3;
const CACHE = () => process.env.CITY_CACHE || path.join(os.homedir(), '.empire-bin', 'city');

let deps = null;
const d = () => deps || { fetch: (...a) => fetch(...a) };

let checkedAt = 0;
let current = null; // { gz, raw, version }
let refreshing = null;
let lastError = null;

function metaFile() { return path.join(CACHE(), 'version.json'); }
function loadMeta() {
  try {
    const m = JSON.parse(fs.readFileSync(metaFile(), 'utf8'));
    if (m && fs.existsSync(m.gz) && fs.existsSync(m.raw)) return m;
  } catch { /* none yet */ }
  return null;
}

async function gzipFile(raw, gz) {
  const tmp = `${gz}.${process.pid}.tmp`;
  await pipeline(fs.createReadStream(raw), zlib.createGzip({ level: 6 }), fs.createWriteStream(tmp));
  fs.renameSync(tmp, gz);
}

// A local build (CITY_HTML): re-gzipped whenever the file changes.
async function fromLocal(file) {
  const st = fs.statSync(file);
  const version = `local-${st.size}-${Math.round(st.mtimeMs)}`;
  if (current && current.version === version) return current;
  fs.mkdirSync(CACHE(), { recursive: true });
  const gz = path.join(CACHE(), 'local.html.gz');
  await gzipFile(file, gz);
  current = { gz, raw: file, version };
  return current;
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

async function download(asset) {
  fs.mkdirSync(CACHE(), { recursive: true });
  const raw = path.join(CACHE(), ASSET);
  const gz = `${raw}.gz`;
  const tmp = `${raw}.${process.pid}.tmp`;
  const r = await d().fetch(asset.url, { redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  const size = fs.statSync(tmp).size;
  if (asset.size && size !== asset.size) { fs.rmSync(tmp, { force: true }); throw new Error(`download cut short (${size} of ${asset.size} bytes)`); }
  fs.renameSync(tmp, raw);
  await gzipFile(raw, gz);
  const meta = { gz, raw, version: asset.version };
  fs.writeFileSync(metaFile(), JSON.stringify(meta));
  current = meta;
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
  if (process.env.CITY_HTML) return fromLocal(process.env.CITY_HTML);
  if (!current) current = loadMeta();
  if (current) {
    if (Date.now() - checkedAt > CHECK_MS) refresh().catch((e) => console.error(`city failed: ${e.message}`));
    return current;
  }
  // Nothing cached and the last try failed: don't ask GitHub again on every request.
  if (lastError && Date.now() - checkedAt < 60e3) throw lastError;
  try { return await refresh(); } catch (e) { lastError = e; throw e; }
}

const router = express.Router();
async function serve(req, res) {
  let c;
  try { c = await ensure(); }
  catch (e) {
    console.error(`city failed: ${e.message}`);
    return res.status(503).type('text/plain').send(`Empire City isn't available on the server yet: ${e.message}`);
  }
  const etag = `"${c.version}"`;
  res.set({ 'Cache-Control': 'no-cache', ETag: etag, 'Content-Type': 'text/html; charset=utf-8', Vary: 'Accept-Encoding' });
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  const gzipOk = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
  const file = gzipOk ? c.gz : c.raw;
  if (gzipOk) res.set('Content-Encoding', 'gzip');
  res.set('Content-Length', String(fs.statSync(file).size));
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).on('error', (e) => { console.error(`city failed: read: ${e.message}`); res.destroy(e); }).pipe(res);
}
router.get(['/', '/index.html'], serve);

// Fetch it a few minutes after boot so his first open isn't the one waiting.
function prewarm() { if (!process.env.CITY_HTML) ensure().catch((e) => console.error(`city failed: ${e.message}`)); }

module.exports = { router, prewarm, ensure, _setDeps: (x) => { deps = x; }, _reset: () => { current = null; checkedAt = 0; refreshing = null; lastError = null; } };
