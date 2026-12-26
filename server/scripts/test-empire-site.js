// node server/scripts/test-empire-site.js — his website (server/site-empire): every link
// between pages lands on a page, every media file a page uses is in the release list
// (server/site-empire/media.json), the form endpoint takes good input and refuses bad, and the temporary lockdown
// (`empire_forms_open`, 2026-12-25): closed unless the setting is exactly true, nothing read, saved or sent, no form on any
// page; true brings it all back.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', 'site-empire');
const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'media.json'), 'utf8'));
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
assert.ok(pages.length >= 30, 'the pages are there');
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
    if (/^(https?:|tel:|mailto:|\/\/)/.test(href) || /fonts\.g/.test(href) || /^media\/|\.css$/.test(href)) continue;
    const target = href === './' ? 'index.html' : href;
    assert.ok(fs.existsSync(path.join(ROOT, target)), `${f} links to ${href}, which isn't a page`);
  }
  for (const [, m] of html.matchAll(/media\/([A-Za-z0-9_.-]+)/g)) assert.ok(media[m], `${f} uses media/${m}, which isn't in media.json (upload it to the release)`);
  assert.ok(html.includes('id="formdlg"') && html.includes('app.js'), `${f} has the form`);
}
const sent = [];
let setting; // app_settings.empire_forms_open as stored: undefined = no such row, a function = what the database does instead
const logs = [];
let reads = 0, ahead = 0; // reads of the setting; how far the clock has been moved on
const now = Date.now; Date.now = () => now() + ahead;
const later = (ms) => { ahead += ms; };
for (const k of ['log', 'warn', 'error']) { const o = console[k]; console[k] = (...a) => { logs.push(a.join(' ')); if (!/^empire site: /.test(a[0])) o(...a); }; }
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  const from = path.basename((parent && parent.filename) || '');
  if (req === './db' && from === 'syncStore.js') return { query: async (sql, args) => {
    assert.deepStrictEqual([/^\s*SELECT/.test(sql), ...args], [true, 'app_settings', 'empire_forms_open'], 'the only thing read is the setting');
    reads++;
    if (typeof setting === 'function') return setting();
    return { rows: setting === undefined ? [] : [{ data: { key: 'empire_forms_open', value: setting } }] };
  } };
  // The real getSetting, so "no such setting" is what a fresh server really answers.
  if (req === '../syncStore' && from === 'empireSite.js') return { getSetting: load.call(this, req, parent, ...rest).getSetting, upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  if (req === '../loud') return { tellAra: (k, t) => { sent.push({ t }); } };
  return load.call(this, req, parent, ...rest);
};
const { router, SAFE, closeForms, _forgetGate } = require('../routes/empireSite');
assert.ok(SAFE.test('MAG_nndPcYQ.webp') && !SAFE.test('../x.webp') && !SAFE.test('a.html'));
const express = require('express');
const app = express();
app.use('/empire', router);
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/empire`;
  const post = (b) => fetch(`${base}/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const set = (v) => { setting = v; _forgetGate(); };
  const CLOSED = 'Submissions are temporarily closed.';
  const refused = async (r, why) => { assert.strictEqual(r.status, 503, why); assert.deepStrictEqual(await r.json(), { ok: false, message: CLOSED, error: CLOSED }, why); assert.strictEqual(sent.length, 0, `${why}: nothing saved, nobody told`); };
  const good = { kind: 'contact', topic: 'Contact me', name: 'Jay', email: 'jay@x.co', message: 'hi' };
  try {
    // CLOSED. No setting at all, as on the day this ships:
    set(undefined);
    await refused(await post(good), 'a good contact form');
    await refused(await post({ kind: 'newsletter', email: 'a@x.co' }), 'a newsletter sign-up');
    await refused(await post({ kind: 'contact', name: 'Probe; sleep 5; #', topic: '$(sleep 5)', email: 'a@x.co' }), 'a probe');
    await refused(await post({ website: 'spam' }), 'a bot in the hidden field');
    // Turned away before the body is looked at: broken JSON and an oversized body are answered the same, not 400 / 413.
    const raw = (body, type, p = '/api/form', method = 'POST') => fetch(`${base}${p}`, { method, headers: { 'Content-Type': type }, body });
    await refused(await raw('{not json', 'application/json'), 'broken JSON');
    await refused(await raw('x'.repeat(300e3), 'application/json'), 'an oversized body');
    await refused(await raw('name=a&email=a@x.co', 'application/x-www-form-urlencoded'), 'a plain browser form');
    for (const [p, m] of [['/api/form/', 'POST'], ['/API/FORM', 'POST'], ['/api/form', 'PUT'], ['/prb498a.txt', 'PUT'], ['/', 'POST'], ['/menu', 'POST'], ['/index.html', 'DELETE']]) await refused(await raw('{}', 'application/json', p, m), `${m} ${p}`);
    assert.notStrictEqual((await fetch(`${base}/api/form?name=a&email=a@x.co`)).status, 200, 'a GET sends nothing either');
    assert.ok(!logs.some((l) => /sleep|Jay|x\.co/.test(l)), 'what was sent is never logged');
    const lines = () => logs.filter((l) => /submissions? rejected/.test(l));
    assert.deepStrictEqual(lines(), ['empire site: submission rejected (forms closed)'], 'the first leaves a plain line at once');
    for (let i = 0; i < 60; i++) await post(good);
    assert.strictEqual(lines().length, 1, 'a flood does not fill the log');
    later(10 * 60e3); await post(good); await post(good);
    assert.strictEqual(lines().length, 2); assert.match(lines()[1], /^empire site: 7\d submissions rejected \(forms closed\)$/, 'ten minutes on, one line says how many');
    assert.ok(!logs.some((l) => /^empire site[^:]*failed/.test(l)), 'nothing the sentinel would tell him about');
    // Only exactly true opens it; a database that errors or hangs keeps it closed.
    for (const v of ['false', '', '0', '1', 'yes', 'on', 'open', 'truee', 'TRUE ', 'not true', ['true'], null, false, {}, ['x'], () => { throw new Error('db down'); }, () => new Promise(() => {})]) { set(v); await refused(await post(good), `setting ${typeof v === 'function' ? v : JSON.stringify(v)}`); }
    assert.ok(logs.some((l) => /could not be read, so the forms stay closed: db down/.test(l)) && logs.some((l) => /took too long/.test(l)));
    // Every page, by each address it answers to: the closed line, and nothing to fill in or send.
    set(undefined);
    for (const f of pages) {
      const at = [`/${f}`, `/${f.replace('.html', '')}`, `/%${f.charCodeAt(0).toString(16)}${f.slice(1)}`, ...(f === 'index.html' ? ['/', '/?a=1'] : [])];
      for (const u of at) {
        const r = await fetch(`${base}${u}`), html = await r.text(), was = fs.readFileSync(path.join(ROOT, f), 'utf8');
        assert.strictEqual(r.status, 200, u); assert.match(r.headers.get('content-type'), /text\/html/); assert.strictEqual(r.headers.get('cache-control'), 'no-cache', u);
        assert.ok(!/<form|<input|<textarea|type="submit"|typeform|Subscribe<\/button>/i.test(html), `${u} still has something to submit`);
        assert.strictEqual(html.split(CLOSED).length - 1, f === 'index.html' ? 3 : 2, `${u} says it's closed`);
        for (const need of ['id="formdlg"', 'class="ftitle"', 'name="topic"', 'class="msg"', 'app.js', '</html>']) assert.ok(html.includes(need), `${u} keeps ${need}`);
        const count = (h, re) => (h.match(re) || []).length;
        for (const re of [/<a /g, /<img/g, /<video/g, /<section/g, /data-form=/g, /<footer/g, /<iframe(?![^>]*typeform)/g]) assert.strictEqual(count(html, re), count(was, re), `${u} lost some ${re}`);
        assert.strictEqual(count(html, /<div/g), count(html, /<\/div>/g), `${u} is still well formed`);
      }
    }
    // Roundabout addresses the static files answer to as well, sent raw (fetch would tidy them up first).
    const rawGet = (u) => new Promise((ok, no) => require('http').get({ port: srv.address().port, path: `/empire${u}` }, (r) => { let t = ''; r.on('data', (d) => { t += d; }).on('end', () => ok({ status: r.statusCode, t })); }).on('error', no));
    const around = ['/#?', '/#/gym?', '/#a?b', '/gym.html#?', '/x%2f..%2findex.html', '/x/..%2fgym.html', '/x%2F..%2Fgym', '/x/%2e%2e/gym.html', '/media/../gym.html', '/x/../', '/x/..', '//gym', '/./gym.html', '/%2e/gym', '/gym.html?x=1', '/x/../../gym', '/..%2fsite-empire%2fgym.html', '/gym.html%00', '/gym.html/', '/GYM.HTML', '\\?#', '\\?a#', '\\#?', '\\#', '/\\?#', '/\\gym?#', '\\gym?#', '/x\\..\\gym.html#', '#', '?#', '?a#/'];
    let shown = 0;
    for (const u of around) { const { status, t } = await rawGet(u); assert.ok(!/<form|typeform/i.test(t), `${u} still shows a form`); if (status === 200) { shown++; assert.ok(t.includes(CLOSED), u); } }
    assert.ok(shown >= 9, 'those really open a page');
    for (const u of ['/style.css', '/app.js']) { const r = await fetch(`${base}${u}`); assert.strictEqual(await r.text(), fs.readFileSync(path.join(ROOT, u), 'utf8')); }
    for (const u of ['/nope', '/%2e%2e%2froutes%2fempireSite.js', '/%', '/gym/x']) assert.ok((await fetch(`${base}${u}`)).status >= 400, u);
    for (const v of [undefined, 'true']) { // the same closed or open
      set(v);
      for (const u of ['/%', '/%zz', '/%c0%ae']) assert.ok([400, 404].includes((await rawGet(u)).status), `${u} is a plain "not here", not a server error`);
      const r = await fetch(`${base}?fbclid=a`, { redirect: 'manual' }); assert.strictEqual(r.status, 301); assert.match(r.headers.get('location'), /\/empire\/\?fbclid=a$/, 'a link with tracking on it still lands on the styled page');
    }
    set(undefined);
    assert.strictEqual(closeForms('<p>Fill in the form, or read our <b>typeform</b> notes</p>'), '<p>Fill in the form, or read our <b>typeform</b> notes</p>', 'words about forms are left alone');
    assert.strictEqual(sent.length, 0);

    // OPEN: that one setting brings back everything, exactly as it was. The rest of this file is the forms' own behaviour.
    set(true); assert.ok((await (await fetch(`${base}/`)).text()).includes('<form'), 'a real true counts');
    set('true');
    for (const f of pages) assert.strictEqual(await (await fetch(`${base}/${f}`)).text(), fs.readFileSync(path.join(ROOT, f), 'utf8'), `${f} is back as it was`);
    let r = await fetch(`${base}/motivation`); assert.strictEqual(r.status, 200);
    r = await fetch(base, { redirect: 'manual' }); assert.strictEqual(r.status, 301);
    r = await post({ kind: 'contact', topic: 'RSVP — Financial Literacy', name: 'Jay', phone: '240-555-0100', message: 'Two seats' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(sent[0].t, 'site_leads');
    assert.match(sent[1].t, /RSVP — Financial Literacy[\s\S]*Jay[\s\S]*240-555-0100[\s\S]*Two seats/);
    assert.strictEqual((await post({ kind: 'contact', name: 'No way to reach' })).status, 400);
    assert.strictEqual((await post({ kind: 'newsletter', email: 'bad' })).status, 400);
    const n = sent.length;
    assert.strictEqual((await post({ kind: 'contact', name: 'bot', email: 'b@x.co', website: 'spam' })).status, 200);
    assert.strictEqual(sent.length, n, 'the hidden field drops bots quietly');
    for (let i = 0; i < 6; i++) await post({ kind: 'newsletter', email: `a${i}@x.co` });
    assert.strictEqual((await post({ kind: 'newsletter', email: 'z@x.co' })).status, 429, 'rate limited');
    // The gate over time, with nothing wiped in between (set() forgets the last answer; `setting =` does not).
    const status = async () => (await fetch(`${base}/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"website":"x"}' })).status;
    const told = () => logs.filter((l) => /^([\w .'\-/]{3,60}?)\s+(?:cron\s+)?failed\b[:\s-]*(.*)/i.test(l) && /forms setting/.test(l)).length; // the sentinel's own pattern
    set(() => new Promise((ok) => setTimeout(ok, 300, { rows: [{ data: { value: 'true' } }] }))); reads = 0; // slow, so they really overlap
    assert.deepStrictEqual([...new Set(await Promise.all(Array.from({ length: 40 }, status)))], [200]); assert.strictEqual(reads, 1, '40 at once are one read of the setting');
    setting = 'false'; later(5e3); assert.strictEqual(await status(), 200, 'one read is good for 10 seconds');
    later(6e3); assert.strictEqual(await status(), 503, 'then he sees it closed');
    setting = 'true'; later(11e3); assert.strictEqual(await status(), 200, 'and open again');
    const before = told();
    for (let i = 1; i <= 2; i++) { setting = () => { throw new Error('db down'); }; later(11e3); assert.strictEqual(await status(), 503, 'open, then the database is down: shut, never the old answer'); assert.strictEqual(told(), before + i, 'each failed read is one the sentinel hears (it tells him at two)'); }
    setting = 'true'; later(11e3); assert.strictEqual(await status(), 200, 'the database is back, and so are the forms');
    // And closed again the moment it isn't true any more.
    set('false'); sent.length = 0; await refused(await post(good), 'closed again');
    process.stdout.write('empire site: all checks passed\n'); // console.log is being listened to above
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});
