// A code job uploads files to his Drive through POST /worker-upload/:id (server/jobFiles.js).
const assert = require('assert'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
process.env.TMPDIR = fs.mkdtempSync(path.join(os.tmpdir(), 'test-job-files-')); process.on('exit', () => fs.rmSync(process.env.TMPDIR, { recursive: true, force: true })); // its own folder: it counts what is left behind
process.env.JOB_UPLOAD_NOTE_S = '60'; // the burst stays one burst however slow this machine is; its last upload shortens it
const store = {};
require.cache[require.resolve('../syncStore')] = { id: 'x', filename: 'x', loaded: true, exports: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } } };
const express = require('express');
const JF = require('../jobFiles');
const W = require('../workers');
const T = require('../workerTools');

const calls = { folders: [], uploads: [], told: [], perms: 0 };
let failUpload = false;
const google = {
  gapi: async (url, o = {}) => {
    if (url.endsWith('/root')) return { id: 'ROOT' };
    if (o.method === 'POST') { const id = `F${calls.folders.length + 1}`; calls.folders.push({ name: o.json.name, parent: o.json.parents[0], id }); return { id }; }
    const m = /name='((?:\\.|[^'\\])*)' and '([^']+)' in parents/.exec(o.query.q);
    const hit = calls.folders.find((f) => f.name === m[1].replace(/\\(.)/g, '$1') && f.parent === m[2]);
    return { files: hit ? [{ id: hit.id }] : [] };
  },
  driveUploadFile: async (file, name, mime, parent) => {
    if (failUpload) throw new Error('google 500: nope');
    const bytes = fs.statSync(file).size;
    calls.uploads.push({ name, mime, parent, bytes, exists: fs.existsSync(file), file });
    return { id: `ID${calls.uploads.length}`, name, link: `https://drive.google.com/file/d/ID${calls.uploads.length}/view` };
  },
};
JF._set({ google: () => google, workers: () => W, tools: () => T, sync: () => require('../syncStore'), tell: async (t) => { calls.told.push(t); } });

const sp = (cmd, args, o) => new Promise((ok) => { const c = require('child_process').spawn(cmd, args, o); let out = '', err = ''; c.stdout.on('data', (b) => { out += b; }); c.stderr.on('data', (b) => { err += b; }); c.on('close', (status) => ok({ status, stdout: out, stderr: err })); });
(async () => {
  // name / title / mime cleaning
  assert.strictEqual(JF.cleanName('../../etc/passwd'), 'passwd');
  assert.strictEqual(JF.cleanName('a\\b\\c.png'), 'c.png');
  assert.strictEqual(JF.cleanName('.hidden.png'), 'hidden.png');
  assert.strictEqual(JF.cleanName('%2e%2e%2fx.mp4'), 'x.mp4');
  assert.strictEqual(JF.cleanName('..'), '');
  assert.strictEqual(JF.cleanName(''), '');
  assert.ok(JF.cleanName('x'.repeat(300) + '.png').endsWith('.png') && JF.cleanName('x'.repeat(300) + '.png').length <= 120);
  assert.strictEqual(JF.cleanTitle('a/b\\c', 1), 'a b c');
  assert.strictEqual(JF.cleanTitle('  ', 9), 'Job 9');
  assert.strictEqual(JF.mimeFor('a.PNG', 'application/octet-stream'), 'image/png');
  assert.strictEqual(JF.mimeFor('a.bin', 'text/html; charset=x'), 'text/html');
  assert.strictEqual(JF.mimeFor('a.bin', 'bogus'), 'application/octet-stream');

  // a running job + a finished one
  const list = await W.list();
  list['7'] = { id: 7, kind: 'code', status: 'running', title: "Empire City office round: 'renders'", task: 't', createdAt: Date.now() };
  list['8'] = { id: 8, kind: 'code', status: 'done', title: 'old', task: 't', createdAt: Date.now() };
  list['9'] = { id: 9, kind: 'browse', status: 'running', title: 'b', task: 't', createdAt: Date.now() };
  const tok7 = await T.grantTools({ id: 7 }), tok8 = await T.grantTools({ id: 8 }), tok9 = await T.grantTools({ id: 9 });

  const app = express();
  app.post('/worker-upload/:id', (req, res) => JF.handler(req, res));
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (id, q, body, headers = {}) => fetch(`${base}/worker-upload/${id}${q}`, { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', ...headers } });
  const tmpBefore = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('job-upload-')).length;
  const t0 = tmpBefore();

  // refusals: no token, wrong token, other job's token, finished job, browse job, bad id, no name
  for (const [id, h] of [[7, {}], [7, { 'x-worker-token': 'nope' }], [7, { 'x-worker-token': tok8 }], [8, { 'x-worker-token': tok8 }], [9, { 'x-worker-token': tok9 }], ['x', { 'x-worker-token': tok7 }], ['../7', { 'x-worker-token': tok7 }]]) {
    const r = await post(id, '?name=a.png', Buffer.from('abc'), h);
    assert.ok([403, 404].includes(r.status), `refused: ${id} ${JSON.stringify(h).slice(0, 30)} -> ${r.status}`);
  }
  assert.strictEqual(calls.uploads.length, 0, 'nothing uploaded by refused calls');
  assert.strictEqual((await post(7, '', Buffer.from('abc'), { 'x-worker-token': tok7 })).status, 400, 'no name');
  assert.strictEqual((await post(7, '?name=..', Buffer.from('abc'), { 'x-worker-token': tok7 })).status, 400, 'name that is only dots');

  // good upload: bytes arrive, folder tree made once, parent passed, temp removed, link returned
  const big = Buffer.alloc(3 * 1024 * 1024, 7);
  let r = await post(7, '?name=' + encodeURIComponent('../../shot one.png'), big, { 'x-worker-token': tok7 });
  let j = await r.json();
  assert.strictEqual(r.status, 200, JSON.stringify(j));
  assert.ok(/drive\.google\.com\/file\/d\/ID1/.test(j.link) && j.bytes === big.length && j.name === 'shot one.png');
  assert.deepStrictEqual(calls.folders.map((f) => f.name), ['Empire OS Job Files', "Empire City office round: 'renders'"], 'root then job folder');
  assert.strictEqual(calls.folders[0].parent, 'ROOT');
  assert.strictEqual(calls.uploads[0].parent, 'F2'); assert.strictEqual(calls.uploads[0].mime, 'image/png'); assert.strictEqual(calls.uploads[0].bytes, big.length);
  assert.ok(calls.uploads[0].exists && !fs.existsSync(calls.uploads[0].file), 'temp file removed after upload');
  assert.ok(/folders\/F2$/.test(j.folderLink));
  // a second, concurrent pair of uploads reuses the folders (no duplicates)
  const [a, b] = await Promise.all([post(7, '?name=a.mp4', Buffer.from('video'), { 'x-worker-token': tok7 }), post(7, '?name=b.mp4', Buffer.from('video2'), { 'x-worker-token': tok7 })]);
  assert.strictEqual(a.status, 200); assert.strictEqual(b.status, 200);
  assert.strictEqual(calls.folders.length, 2, 'folders created once');
  assert.strictEqual(calls.uploads.filter((u) => u.mime === 'video/mp4').length, 2);
  // files-token also works for that job only
  store.worker_file_grants = JSON.stringify({ FT: { worker: 7, ids: [], exp: Date.now() + 1e6 }, FO: { worker: 8, ids: [], exp: Date.now() + 1e6 } });
  process.env.JOB_UPLOAD_NOTE_S = '0.05';
  assert.strictEqual((await post(7, '?name=c.png', Buffer.from('c'), { 'x-worker-token': 'FT' })).status, 200);
  assert.strictEqual((await post(7, '?name=d.png', Buffer.from('c'), { 'x-worker-token': 'FO' })).status, 403, "another job's files token refused");

  // nothing public: no permission call exists on the google dependency, and none was made
  assert.strictEqual(calls.perms, 0);
  assert.ok(!/permissions|anyone/i.test(fs.readFileSync(path.join(__dirname, '..', 'jobFiles.js'), 'utf8').replace(/\/\/.*$/gm, '')), 'jobFiles never sets sharing');

  // report lists the links; the record keeps them
  const w = await W.get(7);
  assert.strictEqual(w.uploads.files.length, 4);
  const lines = W.uploadLines(w);
  assert.ok(/Files in your Drive \(4\)/.test(lines) && lines.includes('shot one.png: https://drive.google.com/file/d/ID1/view') && lines.includes(w.uploads.folder));
  assert.strictEqual(W.uploadLines({ title: 'x' }), '', 'no uploads, no section');
  assert.strictEqual(W.uploadLines(null), '');

  // one Telegram message for the burst, with the folder link
  for (let i = 0; i < 100 && !calls.told.length; i++) await new Promise((ok) => setTimeout(ok, 50));
  await new Promise((ok) => setTimeout(ok, 200));
  assert.strictEqual(calls.told.length, 1, `one note, got ${calls.told.length}`);
  assert.ok(/4 files/.test(calls.told[0]) && /drive\.google\.com\/drive\/folders\/F2/.test(calls.told[0]));
  assert.ok(/shot one\.png: https:\/\/drive\.google\.com\/file\/d\/ID1\/view/.test(calls.told[0]) && /^📁 I put/.test(calls.told[0]), 'each file has its own link');

  // a failed upload: error returned, temp removed, nothing recorded, folder cache survives
  failUpload = true;
  r = await post(7, '?name=fail.png', Buffer.from('zzz'), { 'x-worker-token': tok7 });
  assert.strictEqual(r.status, 502);
  // the code a game job hands over for its grade: a refusal is kept with the job (its grade waits), and he isn't told about the file
  assert.strictEqual((await post(7, '?name=code-changes.txt', Buffer.from('zzz'), { 'x-worker-token': tok7 })).status, 502); assert.match((await W.get(7)).handFail.why, /google 500/); assert.strictEqual((await W.get(7)).handFail.run, '1:0');
  failUpload = false;
  const before = calls.folders.length;
  assert.strictEqual((await post(7, '?name=after.png', Buffer.from('zz'), { 'x-worker-token': tok7 })).status, 200);
  assert.strictEqual(calls.folders.length, before, 'folders re-found after a failure, not duplicated');
  assert.strictEqual((await W.get(7)).uploads.files.length, 5);
  { const jl = (await W.get(7)), had = calls.told.length; assert.strictEqual((await post(7, '?name=code-changes.txt', Buffer.from('+x'), { 'x-worker-token': tok7 })).status, 200); assert.ok(jl.uploads.files.some((x) => x.name === 'code-changes.txt' && x.run === '1:0')); assert.ok(!/code-changes/.test(W.uploadLines(jl)) && /after\.png/.test(W.uploadLines(jl))); await new Promise((ok) => setTimeout(ok, 120)); assert.ok(!calls.told.slice(had).some((t) => /code-changes/.test(t))); jl.uploads.files = jl.uploads.files.filter((x) => x.name !== 'code-changes.txt'); }

  // client cuts the upload short: nothing is uploaded, nothing left on disk
  const n = calls.uploads.length;
  await new Promise((ok) => {
    const req = http.request({ host: '127.0.0.1', port: srv.address().port, path: '/worker-upload/7?name=cut.mp4', method: 'POST', headers: { 'x-worker-token': tok7, 'content-length': '1000000' } });
    req.on('error', () => ok()); req.write(Buffer.alloc(1000)); setTimeout(() => { req.destroy(); setTimeout(ok, 200); }, 150);
  });
  assert.strictEqual(calls.uploads.length, n, 'a cut-off upload is never sent to Drive');
  // body shorter than its declared length through a raw socket
  await new Promise((ok) => {
    const net = require('net'); const s = net.connect(srv.address().port, '127.0.0.1', () => {
      s.write(`POST /worker-upload/7?name=short.mp4 HTTP/1.1\r\nHost: x\r\nx-worker-token: ${tok7}\r\ncontent-length: 5000\r\n\r\nabc`); s.end();
    }); s.on('close', () => setTimeout(ok, 200)); s.on('error', () => {}); s.resume();
  });
  assert.strictEqual(calls.uploads.length, n, 'short body never uploaded');
  // empty body
  assert.strictEqual((await post(7, '?name=e.png', Buffer.alloc(0), { 'x-worker-token': tok7 })).status, 400);
  // too large (ceiling)
  process.env.JOB_UPLOAD_MAX_GB = '0.000001';
  assert.strictEqual((await post(7, '?name=huge.png', Buffer.alloc(5000), { 'x-worker-token': tok7 })).status, 413);
  delete process.env.JOB_UPLOAD_MAX_GB;
  await new Promise((ok) => setTimeout(ok, 100));
  assert.strictEqual(tmpBefore(), t0, 'no temp files left behind');

  // the job's prompt tells it to use Drive, never GitHub, for media; big tasks still fit
  assert.ok(/job-upload\.js/.test(W.JOB_FILES_HOW) && /never to GitHub/.test(W.JOB_FILES_HOW) && /overrides/.test(W.JOB_FILES_HOW));
  assert.ok(W.JOB_FILES_HOW.length < 4500);
  assert.ok(!/\$\{?WORKER_TOOLS_TOKEN[^"]*[a-f0-9]{20}/.test(W.JOB_FILES_HOW), 'prompt holds no token value');
  // the helper script: needs its env, never prints the token
  const sc = fs.readFileSync(path.join(__dirname, '..', '..', 'scripts', 'job-upload.js'), 'utf8');
  assert.ok(!/console\.(log|error)\([^)]*\$\{token\}/.test(sc));
  const out = await sp('node', ['scripts/job-upload.js', 'x.png'], { cwd: path.join(__dirname, '..', '..'), env: { PATH: process.env.PATH } });
  assert.strictEqual(out.status, 1); assert.ok(/must be set/.test(out.stderr));
  // helper end to end against the test server
  const f = path.join(os.tmpdir(), 'helper-test.png'); fs.writeFileSync(f, 'pngbytes');
  const run = await sp('node', ['scripts/job-upload.js', f], { cwd: path.join(__dirname, '..', '..'), env: { PATH: process.env.PATH, EMPIRE_URL: base, WORKER: '7', WORKER_TOOLS_TOKEN: tok7 } });
  assert.strictEqual(run.status, 0, run.stderr);
  assert.ok(/helper-test\.png: https:\/\/drive\.google\.com/.test(run.stdout) && /Folder: https:\/\/drive\.google\.com\/drive\/folders\//.test(run.stdout) && !run.stdout.includes(tok7));
  const bad = await sp('node', ['scripts/job-upload.js', f], { cwd: path.join(__dirname, '..', '..'), env: { PATH: process.env.PATH, EMPIRE_URL: base, WORKER: '7', WORKER_TOOLS_TOKEN: 'wrong' } });
  assert.strictEqual(bad.status, 1); assert.ok(/403/.test(bad.stderr) && !bad.stderr.includes('wrong'));
  fs.rmSync(f, { force: true });
  srv.close();
  console.log('job files ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
