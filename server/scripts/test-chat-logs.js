// node server/scripts/test-chat-logs.js — daily Drive chat logs (server/chatLogs.js).
const assert = require('assert');
const cb = require('../chatBackup');
const cl = require('../chatLogs');

const at = (iso, h, m = 0) => Date.parse(`${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`);
const rows = [];
let id = 0;
const add = (persona, role, content, ts) => rows.push({ id: ++id, persona, role, content, ts });
add('ara', 'user', 'what time is dinner?', at('2026-11-25', 18, 41));
add('ara', 'assistant', '[softly] Six. [SAVE_NOTE: Dinner | six [pm] sharp]', at('2026-11-25', 18, 42));
add('ara', 'assistant', '[SENT ON YOUR OWN, Wed — not a reply]\nalert', at('2026-11-25', 19));
add('talon', 'assistant', "[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A., Wed — it's yours]\nGold", at('2026-11-25', 20));
add('ara', 'user', 'thanks', at('2026-11-26', 9));
add('jarvis', 'user', 'push it', at('2026-11-26', 23, 30));
add('ara', 'user', 'today, not logged yet', at('2026-11-27', 8));

let settings = {};
const docs = {}; let docSeq = 0; const calls = { create: 0, append: 0 };
const db = { query: async (sql, p) => {
  if (/SELECT DISTINCT persona/.test(sql)) return { rows: [...new Set(rows.map((r) => r.persona))].map((persona) => ({ persona })) };
  if (/MAX\(id\)/.test(sql)) return { rows: [{ m: String(id) }] };
  if (/ORDER BY id ASC LIMIT/.test(sql)) return { rows: rows.filter((r) => r.persona === p[0] && r.id > p[1]).sort((a, b) => a.id - b.id).slice(0, p[2]) };
  if (/GROUP BY 1/.test(sql)) {
    const out = {};
    for (const r of rows.filter((r) => r.persona === p[0] && r.ts > p[1] && r.ts < p[2] && !cb.isAlert(r.content))) { const day = cb.etDay(r.ts); out[day] = (out[day] || 0) + 1; }
    return { rows: Object.keys(out).sort().map((day) => ({ day, n: out[day] })) };
  }
  if (/^SELECT id, persona, role, content, ts FROM tg_messages WHERE persona/.test(sql)) return { rows: rows.filter((r) => r.persona === p[0] && r.ts >= p[1] && r.ts < p[2] && r.id > p[3]).sort((a, b) => a.ts - b.ts || a.id - b.id) };
  throw new Error(`unexpected sql ${sql}`);
} };
const google = {
  gapi: async (path, { query: q = {}, method, json } = {}) => {
    if (path === '/drive/v3/files/root') return { id: 'root' };
    if (/mimeType='application\/vnd.google-apps.folder'/.test(q.q || '')) return { files: [{ id: 'folder' }] };
    if (path === '/drive/v3/files' && method === 'POST') { calls.create++; const n = `doc${++docSeq}`; docs[n] = { name: json.name, text: '' }; return { id: n }; }
    if (path === '/drive/v3/files') { const m = (q.q || '').match(/name='([^']+)'/); const f = Object.entries(docs).find(([, v]) => m && v.name === m[1].replace(/\\'/g, "'")); return { files: f ? [{ id: f[0] }] : [] }; }
    const dm = path.match(/documents\/(doc\d+)(:batchUpdate)?$/);
    if (dm && method === 'POST') { calls.append++; docs[dm[1]].text += json.requests[0].insertText.text; return {}; }
    if (dm) return { body: { content: [{ endIndex: docs[dm[1]].text.length + 1 }] } };
    throw new Error(`unexpected ${path}`);
  },
};
const store = { getSetting: async (k) => settings[k] || null, setSetting: async (k, v) => { settings[k] = v; } };
const roster = () => require('../personas').ROSTER;
const stripCues = (t) => require('../voiceCues').stripCues(t);
cb._set({ db, google, store, accessToken: async () => 'tok' });
cl._set({ db, google, store, backup: cb, roster, stripCues });

(async () => {
  // tag + cue stripping
  assert.strictEqual(cl.clean('[softly] Six. [SAVE_NOTE: Dinner | six [pm] sharp]'), 'Six.');
  assert.strictEqual(cl.clean('Hello [laughs] there'), 'Hello there');

  const now = at('2026-11-27', 12);
  let r = await cl.tick({ now });
  assert.strictEqual(r.days, 4); // ara 25th, 26th, 27th + jarvis 26th (talon's only row is passed-on)
  const ara = Object.values(docs).find((x) => x.name === 'Chat Log — A.R.A.');
  assert(ara, 'A.R.A. note made');
  assert(/=== Wednesday, November 25, 2026 ===\n\n6:41 PM — Mr\. Burrus: what time is dinner\?\n\n6:42 PM — A\.R\.A\.: Six\.\n/.test(ara.text), ara.text);
  assert(/=== Thursday, November 26, 2026 ===/.test(ara.text));
  assert(!/alert/.test(ara.text), 'alerts left out');
  assert(/=== Friday, November 27, 2026 ===\n\n8:00 AM — Mr\. Burrus: today, not logged yet/.test(ara.text), 'first message of a day has the heading');
  assert(Object.values(docs).find((x) => x.name === 'Chat Log — J.A.R.V.I.S.'));
  assert(!Object.values(docs).find((x) => /T\.A\.L\.O\.N\./.test(x.name)), 'passed-on only → no note');

  // never twice
  const before = ara.text;
  r = await cl.tick({ now });
  assert.strictEqual(r.days, 0); assert.strictEqual(ara.text, before);

  // live: a burst is one write, the same day continues without a new heading, a new day gets one
  process.env.CHAT_LOG_DEBOUNCE_S = '0.05'; process.env.CHAT_LOG_RETRY_S = '0.05';
  const sleep = (ms) => new Promise((x) => setTimeout(x, ms));
  const t = Date.parse('2026-11-27T20:00:00-05:00');
  add('ara', 'user', 'one', t); cl.notify('ara');
  add('ara', 'assistant', 'two', t + 1000); cl.notify('ara'); cl.notify('ara');
  const appends0 = calls.append;
  await sleep(300);
  assert.strictEqual(calls.append - appends0, 1, 'burst = one Drive write');
  assert(/8:00 AM — Mr\. Burrus: today, not logged yet\n{2,3}8:00 PM — Mr\. Burrus: one\n\n8:00 PM — A\.R\.A\.: two\n\n/.test(ara.text), ara.text.slice(-200));
  assert.strictEqual((ara.text.match(/November 27, 2026 ===/g) || []).length, 1, 'no second heading for the same day');
  add('ara', 'user', 'new day', Date.parse('2026-11-28T09:00:00-05:00')); cl.notify('ara');
  await sleep(300);
  assert(/=== Saturday, November 28, 2026 ===\n\n9:00 AM — Mr\. Burrus: new day/.test(ara.text));

  // nightly catch-up never repeats what live wrote
  const snap = ara.text;
  r = await cl.tick();
  assert.strictEqual(ara.text, snap); assert.strictEqual(r.days, 0);

  // a failed write is retried, logged, and loses nothing
  let fail = 2; const realGapi = google.gapi; const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.join(' '));
  google.gapi = async (path, o = {}) => { if (/:batchUpdate/.test(path) && fail-- > 0) throw new Error('drive 503'); return realGapi(path, o); };
  add('ara', 'user', 'after failure', Date.parse('2026-11-28T10:00:00-05:00')); cl.notify('ara');
  await sleep(700);
  console.error = oe; google.gapi = realGapi;
  assert(errs.some((e) => /chat logs failed: live ara: .*drive 503/.test(e)), errs.join('|'));
  assert.strictEqual((ara.text.match(/after failure/g) || []).length, 1, 'written once after retry');

  // switched off: live does nothing
    // imported history for a past day → late additions, once
  add('ara', 'user', 'imported from the phone', at('2026-11-25', 7));
  await cb.redoDays(['2026-11-25']);
  const sizeBefore = ara.text.length;
  r = await cl.tick();
  assert(/=== Wednesday, November 25, 2026 \(late additions\) ===\n\n7:00 AM — Mr\. Burrus: imported from the phone/.test(ara.text));
  assert(!/dinner/.test(ara.text.slice(sizeBefore)), 'only the new message');
  const after = ara.text;
  await cl.tick();
  assert.strictEqual(ara.text, after, 'late additions written once');

  // rolling into a second part
  const big = 'x'.repeat(3000);
  const ps = { parts: [] };
  const mk = (n) => `=== d${n} ===\n\n${big}\n\n\n`;
  const old = cl.PART_CHARS;
  const text = Array.from({ length: 400 }, (_, i) => mk(i)).join(''); // ~1.2M chars
  await cl.appendLog('folder', 'scout', ps, text);
  assert(ps.parts.length >= 2 && /\(Part 2\)$/.test(ps.parts[1].name));
  assert(ps.parts.every((p) => p.chars <= old));
  assert.strictEqual(Object.values(docs).filter((x) => /S\.C\.O\.U\.T\./.test(x.name)).map((x) => x.text).join(''), text);

  // tag
  assert(/A\.R\.A\.: through/.test(await cl.chatLogTag('')));
  assert(/no persona/.test(await cl.chatLogTag('nobody')));
  console.log('chat logs: ok');
})().catch((e) => { console.error(e); process.exit(1); });
