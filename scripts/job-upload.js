#!/usr/bin/env node
// A code job puts files in Mr. Burrus's Google Drive (server/jobFiles.js): My Drive › Empire OS Job Files › <job title>.
//   node scripts/job-upload.js shot.png render.mp4
// Reads EMPIRE_URL, WORKER and WORKER_TOOLS_TOKEN from the job environment. Prints "<file>: <Drive link>" per file and the
// folder link last. Exit 1 if any file failed. Never use GitHub releases or commits for media he should see.
const fs = require('fs'), path = require('path');
async function one(url, id, token, file) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error('not a file');
  const body = require('stream').Readable.toWeb(fs.createReadStream(file));
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${url}/worker-upload/${encodeURIComponent(id)}?name=${encodeURIComponent(path.basename(file))}`, { method: 'POST', headers: { 'x-worker-token': token, 'content-type': 'application/octet-stream', 'content-length': String(st.size) }, body: i ? require('stream').Readable.toWeb(fs.createReadStream(file)) : body, duplex: 'half' });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      lastErr = new Error(`${r.status} ${j.error || 'failed'}`);
      if (r.status < 500) throw lastErr; // a refusal won't change on retry
    } catch (e) { lastErr = e; if (/^4\d\d /.test(e.message)) throw e; }
    await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
  }
  throw lastErr;
}
async function main() {
  const url = String(process.env.EMPIRE_URL || '').replace(/\/+$/, '');
  const token = process.env.WORKER_TOOLS_TOKEN || '';
  const id = process.env.WORKER || process.env.WORKER_ID || '';
  const files = process.argv.slice(2);
  if (!url || !token || !id) { console.error('job-upload: EMPIRE_URL, WORKER and WORKER_TOOLS_TOKEN must be set (the job sets them).'); process.exit(1); }
  if (!files.length) { console.error('job-upload: give one or more files: node scripts/job-upload.js shot.png'); process.exit(1); }
  let bad = 0, folder = '';
  for (const f of files) {
    try { const j = await one(url, id, token, f); folder = j.folderLink || folder; console.log(`${f}: ${j.link}`); }
    catch (e) { bad++; console.error(`job-upload: ${f}: ${e.message}`); }
  }
  if (folder) console.log(`Folder: ${folder}`);
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error(`job-upload: ${e.message}`); process.exit(1); });
