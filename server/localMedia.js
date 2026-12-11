// Saved-media files on the server's disk (photos he sent on Telegram, generated media) that a
// code job may download through GET /worker-files/<id>, the same way it downloads Drive files.
// Only files directly under the ALLOWED folders, only media extensions, never a link out of them.
// A file's grant id is "local-" + base64url(real path); the id is decoded and RE-CHECKED on every
// download, so a forged id can only ever reach an allowed file.
const fs = require('fs');
const path = require('path');
const os = require('os');

const EXT = /\.(?:jpe?g|png|webp|gif|heic|mp4|mov|mp3|wav|m4a|ogg|pdf)$/i;
const MAX_BYTES = 200 * 1024 * 1024;
const bin = () => process.env.EMPIRE_BIN || path.join(os.homedir(), '.empire-bin');
// Folder names under the bin dir that hold saved media.
const FOLDERS = ['tg-photos', 'eleven-creative'];
function roots() {
  const out = [];
  for (const f of FOLDERS) {
    const dirs = [path.join(bin(), f)];
    if (f === 'eleven-creative' && process.env.ELEVEN_OUT_DIR) dirs.push(process.env.ELEVEN_OUT_DIR);
    for (const d of dirs) { try { out.push(fs.realpathSync(d)); } catch { /* folder not there yet */ } }
  }
  return out;
}
// The real path of `p` when it is a regular media file inside an allowed folder, else null.
function safe(p) {
  try {
    p = String(p || '');
    if (!p || p.includes('\0') || !path.isAbsolute(p) || !EXT.test(p)) return null;
    const real = fs.realpathSync(p); // resolves ../ and symlinks
    if (!EXT.test(real)) return null;
    const st = fs.statSync(real);
    if (!st.isFile() || st.size > MAX_BYTES) return null;
    for (const r of roots()) if (path.dirname(real) === r) return real;
    return null;
  } catch { return null; }
}
const idOf = (real) => 'local-' + Buffer.from(real, 'utf8').toString('base64url');
const isLocalId = (id) => /^local-[A-Za-z0-9_-]{8,1500}$/.test(String(id || ''));
function pathOf(id) {
  if (!isLocalId(id)) return null;
  try { return safe(Buffer.from(String(id).slice(6), 'base64url').toString('utf8')); } catch { return null; }
}
// Absolute paths in free text that are real allowed files -> [{ path, id }].
function pathsIn(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(/(?<![\w.-])\/[^\s"'`<>|*?\[\]()]{2,400}/g)) {
    const raw = m[0].replace(/[.,;:!)\]]+$/, '');
    if (!/\/(?:tg-photos|eleven-creative)\//.test(raw) && !roots().some((r) => raw.startsWith(r + path.sep))) continue;
    const real = safe(raw);
    if (real) out.set(real, idOf(real));
    if (out.size >= 20) break;
  }
  return [...out].map(([p, id]) => ({ path: p, id }));
}
function stream(id) {
  const real = pathOf(id);
  if (!real) return null;
  const st = fs.statSync(real);
  const ext = path.extname(real).slice(1).toLowerCase();
  const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', pdf: 'application/pdf' }[ext] || 'application/octet-stream';
  return { stream: fs.createReadStream(real), name: path.basename(real), size: st.size, mime };
}
module.exports = { safe, idOf, isLocalId, pathOf, pathsIn, stream, roots };
