// Telegram photos reach a code job only when its task or a [WORKER_MESSAGE] names them (worker #387).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'tgp-'));
process.env.EMPIRE_BIN = bin;
const dir = path.join(bin, 'tg-photos'); fs.mkdirSync(dir);
const A = 'photo-1797005999759-t64m.jpg', B = 'photo-1797006077720-80x0.jpg';
fs.writeFileSync(path.join(dir, A), 'a'); fs.writeFileSync(path.join(dir, B), 'b');
fs.writeFileSync(path.join(bin, 'secret.jpg'), 's');
fs.symlinkSync(path.join(bin, 'secret.jpg'), path.join(dir, 'photo-1797000000000-link.jpg'));
const store = {};
require.cache[require.resolve('../syncStore')] = { id: 'x', filename: 'x', loaded: true, exports: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } } };
const W = require('../workers');
const T = require('../workerTools');
(async () => {
  // Parsing: full path, tg-photo: form, basename only, no lookalikes.
  assert.deepStrictEqual(W.photosIn(`use /home/runner/.empire-bin/tg-photos/${A} and tg-photo: ${B}`), [A, B]);
  assert.deepStrictEqual(W.photosIn(`tg-photos/${A}.exe`), []);
  assert.deepStrictEqual(W.photosIn('tg-photos/../../etc/passwd'), []);
  assert.deepStrictEqual(W.photosIn(`photo-1797005999759-t64m.jpg alone, no marker`), [], 'a bare name in chat text grants nothing');
  assert.deepStrictEqual(W.photosIn(`tg-photos/${A.toUpperCase()}`).length, 1);
  assert.deepStrictEqual(W.photosIn(''), []); assert.deepStrictEqual(W.photosIn(null), []);

  const tools = await T.grantTools({ id: 7 }); const other = await T.grantTools({ id: 8 });
  assert.deepStrictEqual(await W.grantPhotos(7, [A, '../x.jpg', 'secret.jpg']), [A]);
  assert.strictEqual(await W.photoGrant(tools, 7, A), path.join(dir, A), 'granted file is served');
  assert.strictEqual(await W.photoGrant(tools, 7, B), null, 'ungranted file refused');
  assert.strictEqual(await W.photoGrant(other, 8, A), null, 'another worker has no grant');
  assert.strictEqual(await W.photoGrant(other, 7, A), null, "another worker's token can't use 7's grant");
  assert.strictEqual(await W.photoGrant('wrong', 7, A), null);
  assert.strictEqual(await W.photoGrant('', 7, A), null);
  for (const bad of ['../secret.jpg', '..%2Fsecret.jpg', `../tg-photos/${A}`, `${A}/..`, '/etc/passwd', 'secret.jpg']) assert.strictEqual(await W.photoGrant(tools, 7, bad), null, bad);
  // Symlink out of the dir refused even when "granted".
  await W.grantPhotos(7, ['photo-1797000000000-link.jpg']);
  assert.strictEqual(await W.photoGrant(tools, 7, 'photo-1797000000000-link.jpg'), null);
  // Missing file.
  await W.grantPhotos(7, ['photo-1797000000001-gone.jpg']);
  assert.strictEqual(await W.photoGrant(tools, 7, 'photo-1797000000001-gone.jpg'), null);
  // Expiry.
  const g = JSON.parse(store.worker_photo_grants); g['7'].exp = Date.now() - 1; store.worker_photo_grants = JSON.stringify(g);
  assert.strictEqual(await W.photoGrant(tools, 7, A), null, 'expired');

  // A message grants without restarting: a running job's [WORKER_MESSAGE] names a photo.
  const sent = [];
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), tell: async () => {}, gh: async () => ({}) });
  const list = W._list() || {};
  (W._list() || (() => ({})))();
  // Drive the real message(): needs a running code worker in the list.
  const w = { id: 9, kind: 'code', status: 'running', slot: 1, title: 'chars', task: 't' };
  await W.list(); W._list()[9] = w;
  const tk = await T.grantTools({ id: 9 });
  const r = await W.message(`1 | open tg-photo: ${B} for the A.R.A. look`);
  assert.match(r, /Photo access granted now/);
  assert.strictEqual(await W.photoGrant(tk, 9, B), path.join(dir, B));
  assert.strictEqual(await W.photoGrant(tk, 9, A), null, 'only what the message named');
  const inbox = JSON.parse(store.worker_inbox || '{}');
  // A message with no photo grants nothing and doesn't mention photos.
  const r2 = await W.message('1 | just use the Google sign-in');
  assert.doesNotMatch(r2, /Photo access/);
  assert.strictEqual(await W.photoGrant(tk, 9, A), null);
  // Quoted bare names in ordinary chat text never grant.
  assert.doesNotMatch(await W.message(`1 | the file ${A} was blurry`), /Photo access/);
  console.log('test-worker-photos: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
