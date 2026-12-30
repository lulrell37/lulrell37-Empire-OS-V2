// What A.R.A. opens before she grades (owner, 2026-12-23: "is she grading the actual quality of the work?"). A teammate is told to answer
// "Saved that as …" and leave the work in the Drive note, and pictures were only made as they were being sent, so she was grading a receipt
// and a description. Now the notes and files named in the work are read, and every picture is made first, looked at, and that same picture is
// what goes to him (sendMedia sends `buffer`, so nothing is made twice). What can't be opened is said to be unopened, never guessed at.
const fs = require('fs'), os = require('os'), path = require('path');
const MAX_PAGES = 5, PAGE_CHARS = 9000; // the web pages the work names as its source (owner, 2026-12-30)
const MAX_NOTES = 4, MAX_PICS = 4, NOTE_CHARS = 14000, MAX_PIC = 12e6;
const PICTURE = new Set(['ARTWORK', 'GENERATE_IMAGE', 'DESIGN', 'DIAGRAM', 'CHART', 'SEND_PHOTO', 'SEND_IMAGE']);
let deps = null;
const D = () => deps || {
  file: (id) => require('./google').driveFile(id), text: async (f) => require('./google').driveRawText(f),
  bytes: async (id) => { const p = path.join(os.tmpdir(), `grade-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`); try { await require('./google').driveDownloadTo(id, p, MAX_PIC); return await fs.promises.readFile(p); } finally { fs.promises.unlink(p).catch(() => {}); } },
  page: (u) => require('./pageText').pageText(u),
  make: (it) => require('./telegramMedia').renderPicture(it), look: (imgs, p) => require('./vision').lookAtImages(imgs, p),
};
const ids = (t) => [...new Set([...String(t || '').matchAll(/https:\/\/(?:docs|drive)\.google\.com\/(?:[a-z]+\/d\/|file\/d\/|open\?id=)([\w-]{20,})/g)].map((m) => m[1]))];
const mimeOf = (b) => (b[0] === 0x89 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.slice(0, 3).toString() === 'GIF' ? 'image/gif' : b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : '');
const limit = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('took too long')), ms); })]).finally(() => clearTimeout(t)); };
const PROMPT = (ask, brief) => `This picture was made for an order and is being checked before he sees it.\nTHE ORDER: ${String(ask).slice(0, 1500)}\nWHAT IT WAS MEANT TO SHOW: ${String(brief).slice(0, 1000)}\n\nSay exactly what is really in it. Copy every word of text letter for letter and name any misspelled, cut off or unreadable text. Then list the real faults a professional would fix: wrong or missing things from the order, bad hands or faces, warped objects, clutter, low contrast, bad cropping, blurry or generic work. If there are none, say NO FAULTS. Facts only, never a grade.`;
async function picture(buf, ask, brief) { const mime = mimeOf(buf); if (!mime) throw new Error('not a picture'); return limit(D().look([{ data: buf, mime }], PROMPT(ask, brief)), 90e3); }

// { text: for the grader, unopened: names }. `media` items are changed in place: a made picture rides along on `buffer`.
async function open({ work = '', ask = '', media = [] }) {
  const out = [], unopened = [];
  const miss = (what, e) => { unopened.push(what); console.error(`ara grade failed: opening ${what}: ${e.message}`); };
  const all = ids(work), notes = all.slice(0, MAX_NOTES).map(async (id) => {
    let name = `file ${id.slice(0, 6)}`;
    try {
      const f = await limit(D().file(id), 20e3); name = f.name || name;
      if (/^image\//.test(f.mimeType || '')) { out.push(`PICTURE "${name}", LOOKED AT:\n${await picture(await limit(D().bytes(id), 60e3), ask, name)}`); return; }
      if (/^(?:video|audio)\/|zip|octet-stream|\/pdf$|\.folder$/.test(f.mimeType || '')) { unopened.push(name); return; }
      const t = String(await limit(D().text(f), 30e3)).trim();
      out.push(`FILE "${name}", OPENED AND READ:\n${!t ? '(it is EMPTY)' : t.length > NOTE_CHARS ? `${t.slice(0, NOTE_CHARS * 0.7)}\n[… ${t.length - NOTE_CHARS} characters left out of this view; not a fault in the work …]\n${t.slice(-NOTE_CHARS * 0.3)}` : t}`);
    } catch (e) { miss(`"${name}"`, e); }
  });
  if (all.length > MAX_NOTES) unopened.push(`${all.length - MAX_NOTES} more linked files`);
  const list = media.filter((m) => m && PICTURE.has(m.name)), pics = list.slice(0, MAX_PICS).map(async (m) => {
    const brief = m.arg || m.caption || m.url || '', what = `the ${m.name.toLowerCase().replace(/_/g, ' ')} "${String(brief).slice(0, 60)}"`;
    try {
      const r = m.buffer ? { png: m.buffer } : await limit(D().make(m), 270e3);
      if (!m.buffer) { Object.assign(m, { filename: r.filename || m.filename, caption: r.caption || m.caption }); Object.defineProperty(m, 'buffer', { value: r.png, writable: true, configurable: true, enumerable: false }); } // never written into a saved list
      out.push(`PICTURE (${m.name.toLowerCase().replace(/_/g, ' ')}), LOOKED AT:\n${await picture(r.png, ask, brief)}`);
    } catch (e) { miss(what, e); }
  });
  if (list.length > MAX_PICS) unopened.push(`${list.length - MAX_PICS} more pictures`);
  // The pages it cites, wherever they stand: in the answer or in the note it was saved to.
  await Promise.all([...notes, ...pics]);
  const links = [...new Set((`${work}\n${out.join('\n')}`.match(/https?:\/\/[^\s<>"'`)\]|]+/g) || []).map((u) => u.replace(/[.,;:!?…*]+$/, '')))].filter((u) => !/^https?:\/\/(?:[\w-]+\.)?google\.com\//.test(u)), read = D().page ? links.slice(0, MAX_PAGES) : [];
  await Promise.all(read.map(async (u) => {
    try { const t = await limit(D().page(u), 25e3); out.push(`WEB PAGE ${u}, OPENED:\n${t.length > PAGE_CHARS ? `${t.slice(0, PAGE_CHARS)}\n[… the rest of the page was not read]` : t}`); }
    catch (e) { miss(`the page ${u}`, e); }
  }));
  if (read.length && links.length > read.length) unopened.push(`${links.length - read.length} more linked pages`);
  return { text: out.join('\n\n'), unopened };
}
module.exports = { open, ids, _set: (x) => { deps = x; } };
