// node server/scripts/test-drive-read-types.js — driveRead / driveRawText / driveStream read every Drive type (mocked Google, no network).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const dbPath = require.resolve('../db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: async () => ({ rows: [{ refresh_token: 'rt' }] }), pool: {} } };
const M = (t) => `application/vnd.google-apps.${t}`;

// id -> { meta, body } ; export bodies keyed `${id}|${mime}`
let files, exports_, calls; const forms = {};
function reset() { files = {}; exports_ = {}; calls = []; }
const res = (status, body) => ({ ok: status < 400, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), json: async () => body, body: 'STREAM:' + JSON.stringify(body) });
global.fetch = async (url) => {
  url = new URL(String(url));
  calls.push(url.pathname + url.search);
  if (url.hostname === 'oauth2.googleapis.com') return res(200, { access_token: 'tok', expires_in: 3600 });
  const m = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)(\/export)?$/);
  if (url.hostname === 'forms.googleapis.com') { const fm = url.pathname.match(/^\/v1\/forms\/([^/]+)$/); return fm && forms[fm[1]] ? res(200, forms[fm[1]]) : res(403, 'forms api refused'); }
  if (!m) return res(404, 'nope');
  const f = files[m[1]];
  if (!f) return res(404, 'not found');
  if (m[2]) {
    const want = url.searchParams.get('mimeType');
    const b = exports_[`${m[1]}|${want}`];
    return b == null ? res(400, 'The requested conversion is not supported.') : res(200, b);
  }
  if (url.searchParams.get('alt') === 'media') {
    if (/^application\/vnd\.google-apps\./.test(f.mimeType)) return res(403, 'Only files with binary content can be downloaded. Use Export with Docs Editors files.');
    return res(200, f.content);
  }
  return res(200, f);
};
const G = require('../google');

(async () => {
  // Docs, Slides -> text/plain; Sheets -> csv; Drawings -> svg text
  for (const [type, mime] of [['document', 'text/plain'], ['presentation', 'text/plain'], ['spreadsheet', 'text/csv'], ['drawing', 'image/svg+xml']]) {
    reset();
    files.F1 = { id: 'F1', name: `The ${type}`, mimeType: M(type) };
    exports_[`F1|${mime}`] = `text of ${type}`;
    assert.strictEqual(await G.driveRawText(files.F1), `text of ${type}`, `rawText ${type}`);
    assert.ok(/text of/.test(await G.driveRead({ fileId: 'F1' })), `driveRead ${type}`);
    assert.ok(calls.every((c) => !/alt=media/.test(c)), `${type}: never alt=media`);
  }
  // plain and markdown files unchanged: alt=media, no export
  for (const mt of ['text/plain', 'text/markdown']) {
    reset();
    files.P = { id: 'P', name: 'note.md', mimeType: mt, content: '# hello' };
    assert.strictEqual(await G.driveRawText(files.P), '# hello');
    assert.ok(/# hello/.test(await G.driveRead({ fileId: 'P' })));
    assert.ok(calls.every((c) => !/\/export/.test(c)), 'plain: no export');
  }
  // shortcut -> target (Doc), with details present and fetched lazily; also via name lookup shape
  reset();
  files.S = { id: 'S', name: 'The Blueprint', mimeType: M('shortcut'), shortcutDetails: { targetId: 'D', targetMimeType: M('document') } };
  files.D = { id: 'D', name: 'Real doc', mimeType: M('document') };
  exports_['D|text/plain'] = 'blueprint text';
  assert.strictEqual(await G.driveRawText(files.S), 'blueprint text');
  const r = await G.driveRead({ fileId: 'S' });
  assert.ok(r.includes('The Blueprint') && r.includes('blueprint text'), r);
  assert.strictEqual((await G.driveRead({ fileId: 'S' })).includes('403'), false);
  // shortcut without details in the passed object -> looked up
  assert.strictEqual(await G.driveRawText({ id: 'S', name: 'x', mimeType: M('shortcut') }), 'blueprint text');
  // shortcut to a plain file, shortcut to a Sheet, shortcut chain
  reset();
  files.S1 = { id: 'S1', name: 's1', mimeType: M('shortcut'), shortcutDetails: { targetId: 'S2' } };
  files.S2 = { id: 'S2', name: 's2', mimeType: M('shortcut'), shortcutDetails: { targetId: 'T' } };
  files.T = { id: 'T', name: 't.md', mimeType: 'text/markdown', content: 'plain via chain' };
  assert.strictEqual(await G.driveRawText(files.S1), 'plain via chain');
  reset();
  files.S = { id: 'S', name: 's', mimeType: M('shortcut'), shortcutDetails: { targetId: 'SH' } };
  files.SH = { id: 'SH', name: 'sheet', mimeType: M('spreadsheet') };
  exports_['SH|text/csv'] = 'a,b\n1,2';
  assert.strictEqual(await G.driveRawText(files.S), 'a,b\n1,2');
  // loop of shortcuts ends with a clear error, not forever
  reset();
  files.A = { id: 'A', name: 'a', mimeType: M('shortcut'), shortcutDetails: { targetId: 'B' } };
  files.B = { id: 'B', name: 'b', mimeType: M('shortcut'), shortcutDetails: { targetId: 'A' } };
  await assert.rejects(() => G.driveRawText(files.A), /chain of Drive shortcuts/);
  // shortcut with no target
  reset();
  files.N = { id: 'N', name: 'n', mimeType: M('shortcut') };
  await assert.rejects(() => G.driveRawText(files.N), /no target/);
  // broken target (deleted) -> google error, not a hang
  reset();
  files.Z = { id: 'Z', name: 'z', mimeType: M('shortcut'), shortcutDetails: { targetId: 'GONE' } };
  await assert.rejects(() => G.driveRawText(files.Z), /google 404/);
  // types Drive can't give as text: clear message naming the type, never a 403 / blank
  for (const t of ['site', 'script', 'map']) {
    reset();
    files.X = { id: 'X', name: 'x', mimeType: M(t) };
    await assert.rejects(() => G.driveRawText(files.X), new RegExp(`Google ${t} file`));
    await assert.rejects(() => G.driveRead({ fileId: 'X' }), /can't give as text/);
  }
  // Google Form (the Blueprint replay): read through the Forms API, never "can't give as text"
  reset();
  files.FB = { id: 'FB', name: 'The Blueprint', mimeType: M('form') };
  forms.FB = { info: { title: 'The Blueprint', description: 'Intake' }, items: [
    { title: 'Your goal', questionItem: { question: { required: true } } },
    { title: 'Pick one', questionItem: { question: { choiceQuestion: { options: [{ value: 'A' }, { value: 'B' }] } } } },
    { title: 'Section 2' }] };
  const ft = await G.driveRead({ fileId: 'FB' });
  assert.ok(/The Blueprint/.test(ft) && /1\. Your goal \(required\)/.test(ft) && /2\. Pick one/.test(ft) && /- B/.test(ft) && /## Section 2/.test(ft), ft);
  assert.strictEqual(G.formText({}, 'x'), 'x'); // empty form: no crash
  files.FS = { id: 'FS', name: 'sc', mimeType: M('shortcut'), shortcutDetails: { targetId: 'FB' } };
  assert.ok(/Your goal/.test(await G.driveRead({ fileId: 'FS' })), 'shortcut to a form');
  // Forms API refusing says why, not a blank
  files.FN = { id: 'FN', name: 'n', mimeType: M('form') };
  await assert.rejects(() => G.driveRead({ fileId: 'FN' }), /google 403|forms api/i);
  // empty Doc gives an empty string, not "undefined"
  reset();
  files.E = { id: 'E', name: 'e', mimeType: M('document') };
  exports_['E|text/plain'] = '';
  assert.strictEqual(await G.driveRawText(files.E), '');
  // worker-files stream: shortcut resolved, text format by type, pdf default, form refused clearly
  reset();
  files.S = { id: 'S', name: 'The Blueprint', mimeType: M('shortcut'), shortcutDetails: { targetId: 'P' } };
  files.P = { id: 'P', name: 'Deck', mimeType: M('presentation') };
  exports_['P|text/plain'] = 'slide text';
  exports_['P|application/pdf'] = 'pdfbytes';
  let st = await G.driveStream('S', { format: 'text' });
  assert.strictEqual(st.mime, 'text/plain'); assert.strictEqual(st.name, 'Deck');
  st = await G.driveStream('S');
  assert.strictEqual(st.mime, 'application/pdf');
  reset();
  files.SH = { id: 'SH', name: 'sheet', mimeType: M('spreadsheet') };
  exports_['SH|text/csv'] = 'a,b';
  assert.strictEqual((await G.driveStream('SH', { format: 'text' })).mime, 'text/csv');
  reset();
  files.B = { id: 'B', name: 'bin.pdf', mimeType: 'application/pdf', size: '12' };
  const bs = await G.driveStream('B', { format: 'text' });
  assert.strictEqual(bs.mime, 'application/pdf'); assert.strictEqual(bs.size, 12);
  reset();
  files.FM = { id: 'FM', name: 'form', mimeType: M('form') };
  await assert.rejects(() => G.driveStream('FM', { format: 'text' }), /can't give as text/);
  // driveFile carries shortcut details for callers that pass it on
  reset();
  files.S = { id: 'S', name: 'sc', mimeType: M('shortcut'), shortcutDetails: { targetId: 'D' } };
  assert.ok(calls.length === 0);
  await G.driveFile('S');
  assert.ok(calls.some((c) => /shortcutDetails/.test(decodeURIComponent(c))), 'driveFile asks for shortcutDetails');
  // writes: text is never written over a Sheet / Slides / shortcut, a Doc and a plain note still work
  const PT = require('../personaTools');
  const ID = (c) => c.repeat(33);
  const writes = [];
  const origFile = G.driveFile, origUpd = G.driveUpdate;
  G.driveUpdate = async (a) => { writes.push(a); return 'ok'; };
  for (const t of ['spreadsheet', 'presentation', 'shortcut', 'drawing']) {
    G.driveFile = async () => ({ id: ID('a'), name: 'n', mimeType: M(t) });
    writes.length = 0;
    const a = await PT.appendNote(ID('a'), 'more', 'jarvis');
    const e = await PT.editNote(ID('a'), 'new', 'jarvis');
    assert.ok(a.warn && /can read it but not write/.test(a.warn), `append ${t} refused`);
    assert.ok(e.warn && /can read it but not write/.test(e.warn), `edit ${t} refused`);
    assert.strictEqual(writes.length, 0, `${t}: nothing written`);
  }
  reset();
  files[ID('d')] = { id: ID('d'), name: 'doc', mimeType: M('document') };
  exports_[`${ID('d')}|text/plain`] = 'old';
  G.driveFile = async () => files[ID('d')];
  writes.length = 0;
  const ok = await PT.appendNote(ID('d'), 'more', 'jarvis');
  assert.ok(ok.ok && writes[0].content === 'old\n\nmore', JSON.stringify([ok, writes]));
  G.driveFile = origFile; G.driveUpdate = origUpd;
  console.log('drive read types: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
