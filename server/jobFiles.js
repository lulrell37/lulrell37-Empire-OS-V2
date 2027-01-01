// A running code job uploads images / video / any file into Mr. Burrus's Google Drive
// (owner, 2026-12-11 4:02 PM ET: "they can't send them to me because the repo might be open. Put them in Drive").
// POST /worker-upload/:id?name=<file name> with the file as the raw body; header x-worker-token = the job's own
// token (same grant as /worker-tools: tools token, or its Drive-files token). The body is streamed to a temp file
// (never held in memory), then driveUploadFile puts it in My Drive › Empire OS Job Files › <job title>. Nothing
// is shared: no permission is ever added, so only his own account can open it. Answers each file's webViewLink.
// Never throws to the caller; failures log `job files failed: why` for the sentinel.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');

const ROOT = 'Empire OS Job Files';
const MAX_BYTES = () => (Number(process.env.JOB_UPLOAD_MAX_GB) || 20) * 1024 ** 3; // a sanity ceiling against a full disk, not a size cut
const NOTE_MS = () => Number(process.env.JOB_UPLOAD_NOTE_S || 45) * 1000;       // one Telegram message per burst of uploads
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', pdf: 'application/pdf', json: 'application/json', txt: 'text/plain', md: 'text/markdown', zip: 'application/zip', glb: 'model/gltf-binary', html: 'text/html' };

let deps = null;
const d = () => deps || (deps = {
  google: () => require('./google'),
  workers: () => require('./workers'),
  tools: () => require('./workerTools'),
  sync: () => require('./syncStore'),
  tell: (text, w) => require('./workers').tellFor(w, text),
});

// A name that is only a file name: no path parts, no control characters, never hidden / empty.
function cleanName(raw) {
  let n = String(raw == null ? '' : raw);
  try { n = decodeURIComponent(n); } catch { /* keep as sent */ }
  n = n.replace(/[\u0000-\u001f\u007f]/g, '').split(/[\\/]/).pop().replace(/^\.+/, '').replace(/\s+/g, ' ').trim();
  if (n.length > 120) { const ext = (n.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0]; n = n.slice(0, 120 - ext.length) + ext; }
  return n;
}
// The Drive folder for a job is named after its title; the same title as a path piece or an odd character can't escape it.
function cleanTitle(raw, id) {
  const t = String(raw || '').replace(/[\u0000-\u001f\u007f\\/]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 80).trim();
  return t || `Job ${id}`;
}
function mimeFor(name, header) {
  const h = String(header || '').split(';')[0].trim().toLowerCase();
  const ext = (String(name).match(/\.([A-Za-z0-9]{1,8})$/) || [])[1];
  if (ext && MIME[ext.toLowerCase()]) return MIME[ext.toLowerCase()];
  if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(h) && h !== 'application/x-www-form-urlencoded' && h !== 'text/plain') return h;
  return 'application/octet-stream';
}

// The job's own token (tools token or Drive-files token), and the job must still exist and be running.
async function authorize(token, id) {
  if (!token || !id) return null;
  const w = await d().workers().get(id).catch(() => null);
  if (!w || w.kind !== 'code' || !/^(running|queued)$/.test(String(w.status))) return null;
  let ok = !!(await d().tools().toolGrant(token, id).catch(() => null));
  if (!ok) {
    try { const g = (JSON.parse(await d().sync().getSetting('worker_file_grants', '{}')) || {})[token]; ok = !!(g && g.exp > Date.now() && String(g.worker) === String(id)); } catch { ok = false; }
  }
  return ok ? w : null;
}

const folderCache = new Map(); // job id + title -> Promise<{root, folder}>
async function ensureFolders(title) {
  const { gapi } = d().google();
  let parent = (await gapi('/drive/v3/files/root', { query: { fields: 'id' } })).id;
  const ids = [];
  for (const name of [ROOT, title]) {
    const q = `trashed=false and mimeType='application/vnd.google-apps.folder' and name='${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and '${parent}' in parents`;
    const hit = await gapi('/drive/v3/files', { query: { q, pageSize: 1, fields: 'files(id)' } });
    parent = (hit && hit.files && hit.files[0] && hit.files[0].id)
      || (await gapi('/drive/v3/files', { method: 'POST', json: { name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }, query: { fields: 'id' } })).id;
    ids.push(parent);
  }
  return { root: ids[0], folder: ids[1] };
}
function foldersFor(w, title) {
  const k = `${w.id}|${title}`;
  if (!folderCache.has(k)) {
    const p = ensureFolders(title).catch((e) => { folderCache.delete(k); throw e; }); // a failure is retried by the next upload
    folderCache.set(k, p);
    if (folderCache.size > 50) folderCache.delete(folderCache.keys().next().value);
  }
  return folderCache.get(k);
}
const folderLink = (id) => `https://drive.google.com/drive/folders/${id}`;

// Stream the request body to a temp file. Rejects (and removes the file) on a client abort, a short body or the ceiling.
function receive(req, dest) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(dest, { flags: 'wx', mode: 0o600 });
    const expect = Number(req.headers['content-length']) || 0;
    const cap = MAX_BYTES();
    let got = 0, done = false;
    const fail = (e) => { if (done) return; done = true; out.destroy(); fs.rm(dest, { force: true }, () => reject(e)); };
    if (expect > cap) return fail(Object.assign(new Error('file too large'), { status: 413 }));
    req.on('data', (c) => { got += c.length; if (got > cap) { req.unpipe(out); fail(Object.assign(new Error('file too large'), { status: 413 })); } });
    req.on('aborted', () => fail(Object.assign(new Error('upload cut off before it finished'), { status: 400 })));
    req.on('error', fail);
    out.on('error', fail);
    out.on('finish', () => {
      if (done) return;
      if (expect && got !== expect) return fail(Object.assign(new Error(`upload cut short (${got} of ${expect} bytes)`), { status: 400 }));
      if (!got) return fail(Object.assign(new Error('empty upload'), { status: 400 }));
      done = true; resolve(got);
    });
    req.pipe(out);
  });
}

// One Telegram message per burst, from J.A.R.V.I.S.'s bot: the folder link and how many files.
const bursts = new Map(); // worker id -> { timer, files, folder, title }
function noteHim(w, title, folder, file) {
  let b = bursts.get(String(w.id));
  if (!b) { b = { files: 0, list: [], folder, title }; bursts.set(String(w.id), b); }
  b.files++; b.folder = folder; b.list.push(file);
  if (b.timer) clearTimeout(b.timer);
  b.timer = setTimeout(async () => {
    bursts.delete(String(w.id));
    // Each file's own link, and from A.R.A. when she handed the job over (owner, 2026-12-22: "jarvis is saying he put picture in drive but ara isn't telling that and giving me the drive links").
    const links = b.list.slice(0, 12).map((f) => `• ${f.name}: ${f.link}`).join('\n'), more = b.list.length > 12 ? `\n…and ${b.list.length - 12} more in the folder` : '';
    const now = (await Promise.resolve(d().workers().get(w.id)).catch(() => null)) || w, hers = !!now.askedBy && now.askedBy !== 'jarvis' && now.owner !== 'ara';
    try { await d().tell(`📁 ${hers ? 'J.A.R.V.I.S.' : 'I'} put ${b.files} file${b.files === 1 ? '' : 's'} in your Drive for "${b.title}".\n${links}${more}\nFolder: ${folderLink(b.folder)}`, now); }
    catch (e) { console.error(`job files failed: telegram note for #${w.id}: ${e.message}`); }
  }, NOTE_MS());
  if (b.timer.unref) b.timer.unref();
}

async function handler(req, res) {
  const id = String(req.params.id || '').replace(/^#/, '');
  const token = String(req.get('x-worker-token') || '');
  const refuse = (code, error) => { res.set('Connection', 'close'); if (!res.headersSent) res.status(code).json({ error }); };
  if (!/^\d{1,9}$/.test(id)) return refuse(403, 'bad or expired token');
  let w = null;
  try { w = await authorize(token, id); } catch (e) { console.error(`job files failed: auth for #${id}: ${e.message}`); return refuse(502, 'could not check the token'); }
  if (!w) return refuse(403, 'bad or expired token');
  const name = cleanName(req.query.name);
  if (!name) return refuse(400, 'give the file a name: ?name=picture.png');
  const tmp = path.join(os.tmpdir(), `job-upload-${crypto.randomBytes(8).toString('hex')}`);
  try {
    const bytes = await receive(req, tmp);
    const title = cleanTitle(w.title, w.id);
    const f = await foldersFor(w, title);
    const up = await d().google().driveUploadFile(tmp, name, mimeFor(name, req.headers['content-type']), f.folder);
    fs.rmSync(tmp, { force: true }); // gone before the answer goes out
    const rec = { name: up.name || name, link: up.link, bytes };
    await d().workers().noteUpload(w.id, { folder: folderLink(f.folder), title }, rec).catch((e) => console.error(`job files failed: recording #${id}: ${e.message}`));
    if (!/^code-changes\b/i.test(rec.name)) noteHim(w, title, f.folder, rec); // that one is for the grading (leadCheck.js), not for him to look at
    res.json({ ok: true, name: rec.name, id: up.id, link: up.link, bytes, folder: title, folderLink: folderLink(f.folder) });
  } catch (e) {
    console.error(`job files failed: #${id} ${name}: ${e.message}`);
    if (!e.status && /^code-changes\b/i.test(name)) await Promise.resolve().then(() => d().workers().noteUploadFail(w.id, e.message)).catch(() => {}); // Drive's fault, not the job's: its grade waits
    for (const k of [...folderCache.keys()]) if (k.startsWith(`${id}|`)) folderCache.delete(k); // a trashed / vanished folder is looked up again next time
    if (!res.headersSent) res.status(e.status || 502).json({ error: e.message });
  } finally {
    try { fs.rmSync(tmp, { force: true }); } catch { /* already gone */ }
  }
}

// His own upload, with the server key (index.js puts the lock in front): the game's original models live only on his workspace, are too big for GitHub, and
// the repo is public, so they go to My Drive > Empire OS Job Files > <folder>, never shared (owner, 2026-12-30). Same name = the same file there already: said, not sent twice.
//   GET /drive-files?folder=Game models        -> { room, files: [{ id, name, size, md5 }] }
//   POST /drive-files?folder=Game models&name=x -> the file as the raw body
async function hisFiles(req, res) {
  const title = cleanName(req.query.folder), { gapi } = d().google();
  if (!title) return res.status(400).json({ error: 'which folder? ?folder=Game models' });
  const f = () => foldersFor({ id: 'his' }, title);
  const list = async (folder) => { const out = []; let pageToken; do { const r = await gapi('/drive/v3/files', { query: { q: `trashed=false and '${folder}' in parents`, pageSize: 200, fields: 'nextPageToken,files(id,name,size,md5Checksum)', ...(pageToken ? { pageToken } : {}) } }); out.push(...(r.files || [])); pageToken = r.nextPageToken; } while (pageToken); return out.map((x) => ({ id: x.id, name: x.name, size: Number(x.size) || 0, md5: x.md5Checksum || '' })); };
  if (req.method === 'GET') {
    try {
      const q = ((await gapi('/drive/v3/about', { query: { fields: 'storageQuota' } })) || {}).storageQuota || {}, { folder } = await f();
      return res.json({ room: q.limit ? Number(q.limit) - Number(q.usage || 0) : null, files: await list(folder), link: folderLink(folder) });
    } catch (e) { console.error(`job files failed: his files: ${e.message}`); return res.status(502).json({ error: e.message }); }
  }
  const name = cleanName(req.query.name), tmp = path.join(os.tmpdir(), `his-upload-${crypto.randomBytes(8).toString('hex')}`);
  if (!name) return res.status(400).json({ error: 'give the file a name: ?name=models.tar' });
  try {
    const bytes = await receive(req, tmp), { folder } = await f();
    const sum = crypto.createHash('md5'); for await (const b of fs.createReadStream(tmp)) sum.update(b);
    const md5 = sum.digest('hex'), had = (await list(folder)).find((x) => x.name === name && x.size === bytes && x.md5 === md5);
    if (had) return res.json({ ok: true, had: true, id: had.id, name, bytes });
    const up = await d().google().driveUploadFile(tmp, name, mimeFor(name, req.headers['content-type']), folder);
    return res.json({ ok: true, id: up.id, name: up.name || name, bytes });
  } catch (e) { console.error(`job files failed: his upload ${name}: ${e.message}`); if (!res.headersSent) res.status(e.status || 502).json({ error: e.message }); return null; } finally { fs.rmSync(tmp, { force: true }); }
}

module.exports = { handler, hisFiles, cleanName, cleanTitle, mimeFor, authorize, ROOT, folderLink, _set: (x) => { deps = x; folderCache.clear(); bursts.clear(); } };
