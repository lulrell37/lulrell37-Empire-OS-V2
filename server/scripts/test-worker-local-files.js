// node server/scripts/test-worker-local-files.js — server saved-media files (tg-photos) named in a
// code job's task or in a note it reads are granted like Drive files; traversal, symlinks, other
// folders and other file types are refused. All stubbed.
process.env.WORKER_POLL_MS = '10';
const Module = require('module'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'empbin-'));
process.env.EMPIRE_BIN = bin;
const settings = { switch_worker_auto_rerun: 'off' };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { newId: () => 'abcdef0123456789abcdef', getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './redeploy') return { publicUrl: () => 'https://srv.example' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers'), WT = require('../workerTools'), LM = require('../localMedia');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(path.join(bin, 'tg-photos')); fs.mkdirSync(path.join(bin, 'cookies')); fs.mkdirSync(path.join(bin, 'tg-photos', 'sub'));
const photo = path.join(bin, 'tg-photos', 'photo-1-abcd.jpg'); fs.writeFileSync(photo, 'JPEGDATA');
const photo2 = path.join(bin, 'tg-photos', 'photo-2-efgh.png'); fs.writeFileSync(photo2, 'PNGDATA');
const secret = path.join(bin, 'cookies', 'youtube.txt'); fs.writeFileSync(secret, 'secret');
const outside = path.join(bin, 'outside.jpg'); fs.writeFileSync(outside, 'x');
const nested = path.join(bin, 'tg-photos', 'sub', 'n.jpg'); fs.writeFileSync(nested, 'x');
const txt = path.join(bin, 'tg-photos', 'notes.txt'); fs.writeFileSync(txt, 'x');
const link = path.join(bin, 'tg-photos', 'evil.jpg'); fs.symlinkSync(outside, link);
const real = (p) => fs.realpathSync(p);

(async () => {
  // allowed
  assert.strictEqual(LM.safe(photo), real(photo));
  assert.strictEqual(LM.pathOf(LM.idOf(real(photo))), real(photo), 'id round-trips');
  // refused: traversal, other folder, secrets, nested, wrong type, symlink out, relative, null byte, junk
  assert.strictEqual(LM.safe(path.join(bin, 'tg-photos', '..', 'outside.jpg')), null, 'traversal');
  assert.strictEqual(LM.safe(path.join(bin, 'tg-photos', '..', 'cookies', 'youtube.txt')), null, 'traversal to secrets');
  assert.strictEqual(LM.safe(outside), null, 'outside the folder');
  assert.strictEqual(LM.safe(secret), null);
  assert.strictEqual(LM.safe('/etc/passwd'), null);
  assert.strictEqual(LM.safe(nested), null, 'subfolders not allowed');
  assert.strictEqual(LM.safe(txt), null, 'non-media type');
  assert.strictEqual(LM.safe(link), null, 'symlink pointing out');
  assert.strictEqual(LM.safe('tg-photos/photo-1-abcd.jpg'), null, 'relative');
  assert.strictEqual(LM.safe(photo + '\0.jpg'), null);
  assert.strictEqual(LM.safe(path.join(bin, 'tg-photos')), null, 'the folder itself');
  // a forged id for a forbidden file decodes to nothing
  assert.strictEqual(LM.pathOf('local-' + Buffer.from(outside).toString('base64url')), null, 'forged id for outside file');
  assert.strictEqual(LM.pathOf('local-' + Buffer.from(path.join(bin, 'tg-photos', '..', 'outside.jpg')).toString('base64url')), null, 'forged traversal id');
  assert.strictEqual(LM.pathOf('local-!!!'), null);
  assert.strictEqual(LM.stream('local-' + Buffer.from(outside).toString('base64url')), null);
  assert.ok(LM.stream(LM.idOf(real(photo))), 'allowed file streams');
  // text extraction
  const found = LM.pathsIn(`Use ${photo}, and ${photo2}. Also ${outside} and ${secret} and /etc/passwd and ${path.join(bin, 'tg-photos', '..', 'outside.jpg')}`);
  assert.deepStrictEqual(found.map((f) => f.path).sort(), [real(photo), real(photo2)].sort());
  assert.deepStrictEqual(LM.pathsIn('no paths, just server/workers.js and https://x.com/tg-photos/a.jpg'), []);
  assert.deepStrictEqual(LM.pathsIn(`${path.join(bin, 'tg-photos', 'gone.jpg')}`), [], 'missing file grants nothing');

  const dispatched = [], issues = {}; let n = 70, runId = 900; const runs = [];
  W._setDeps({
    driveFindExact: async () => [],
    repo: () => ({ owner: 'o', repo: 'r' }), tell: async () => {},
    gh: async (p, o = {}) => {
      if (/\/issues$/.test(p) && o.method === 'POST') { const k = ++n; issues[k] = []; return { number: k, html_url: `https://gh/i/${k}` }; }
      if (/\/dispatches$/.test(p)) { const c = o.body.client_payload; dispatched.push(c); runs.push({ id: ++runId, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'https://gh/run' }); return {}; }
      if (/\/actions\/runs\?/.test(p)) return { workflow_runs: runs };
      const m = /\/issues\/(\d+)\/comments/.exec(p); if (m) return issues[m[1]] || [];
      return {};
    },
  });
  await W.start({ kind: 'code', title: 'Look refs', task: `Use the photo at ${photo} and try ${outside} and ${path.join(bin, 'tg-photos', '..', 'cookies', 'youtube.txt')}` });
  for (let i = 0; i < 100 && !dispatched.length; i++) await sleep(10);
  const first = dispatched[0];
  assert.match(first.files_token, /^[0-9a-f]{48}$/, 'path in task produces a files token');
  assert.ok(await W.fileGrant(first.files_token, LM.idOf(real(photo))), 'tg-photos path granted');
  assert.strictEqual(await W.fileGrant(first.files_token, LM.idOf(real(photo2))), null, 'unnamed photo not granted');
  assert.strictEqual(await W.fileGrant(first.files_token, LM.idOf(real(outside))), null, 'outside file not granted');
  assert.strictEqual(await W.fileGrant('wrong', LM.idOf(real(photo))), null);

  // A task naming only forbidden paths gets no token
  await W.start({ kind: 'code', title: 'Bad', task: `Read ${outside} and ${secret} and /etc/passwd` });
  for (let i = 0; i < 100 && dispatched.length < 2; i++) await sleep(10);
  assert.ok(!dispatched[1].files_token, 'forbidden paths only = no token');

  // A note the job reads names the photos: they are granted to that job, with a download line
  const wid = String(first.worker), toolsToken = first.tools_token;
  assert.strictEqual(await W.fileGrant(toolsToken, LM.idOf(real(photo2))), null, 'not before reading the note');
  WT._setDeps({ runtime: {
    findTags: (t) => [...String(t).matchAll(/\[(\w+): ([^\]]*)\]/g)].map((m) => ({ name: m[1], arg: m[2] })),
    runInjections: async () => `Persona Look References\n1. A.R.A. — ${photo2}\n2. Spy — ${outside}\n3. Other — ${secret}`,
    applyEffects: async () => ({ notes: [], warnings: [], confirms: [] }),
  } });
  const rec = await WT.run(wid, '[READ_NOTE: Persona Look References]');
  assert.ok(rec.includes(`[id:${LM.idOf(real(photo2))}]`), 'download id shown');
  assert.ok(!rec.includes(`[id:${LM.idOf(real(outside))}]`) && !rec.includes(LM.idOf(real(secret)) || 'zz'), 'forbidden paths get no id');
  assert.ok(await W.fileGrant(toolsToken, LM.idOf(real(photo2))), 'note path granted via tools token');
  assert.ok(await W.fileGrant(first.files_token, LM.idOf(real(photo2))), 'and via files token');
  assert.strictEqual(await W.fileGrant(toolsToken, LM.idOf(real(outside))), null);
  // another job can't use it
  const other = await WT.grantTools({ id: 999 });
  assert.strictEqual(await W.fileGrant(other, LM.idOf(real(photo2))), null, 'another job cannot use it');
  // a forged local id can't be added through the tools path either
  const forged = 'local-' + Buffer.from(real(outside)).toString('base64url');
  assert.deepStrictEqual(await WT.addFiles(wid, [forged]), [], 'forged id never granted');
  // revoke ends it
  await WT.revoke(wid);
  assert.strictEqual(await W.fileGrant(first.files_token, LM.idOf(real(photo2))), null, 'revoked after the job ends');
  console.log('ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
