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
    if (path === '/drive/v3/files' && !/name='/.test(q.q || '')) return { files: Object.entries(docs).filter(([, v]) => !v.trashed).map(([id, v]) => ({ id, name: v.name })) };
    if (path === '/drive/v3/files') { const m = (q.q || '').match(/name='([^']+)'/); const f = Object.entries(docs).find(([, v]) => !v.trashed && m && v.name === m[1].replace(/\\'/g, "'")); return { files: f ? [{ id: f[0] }] : [] }; }
    const pm = path.match(/files\/(doc\d+)$/);
    if (pm && method === 'PATCH') { docs[pm[1]].trashed = true; return {}; }
    const dm = path.match(/documents\/(doc\d+)(:batchUpdate)?$/);
    if (dm && method === 'POST' && json.requests[0].deleteContentRange) { docs[dm[1]].text = ''; return {}; }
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

  // ---- conversation only: every kind of non-conversation row stays out, a real exchange stays in
  {
    const cf = require('../chatFilter');
    const rs = [];
    let n = 0; const A = (role, content) => rs.push({ id: ++n, persona: 'ara', role, content, ts: n });
    A('assistant', "[SENT ON YOUR OWN, Sat 7:00 AM ET — not a reply to him]\n☀️ Morning brief: gold 4,215…");
    A('assistant', "[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A., Sat 9:00 AM ET — it's yours]\nT.A.L.O.N. update");
    A('assistant', "[IN THE EMPIRE GROUP CHAT, Sat 9:05 AM ET — Ara asked you this in front of Mr. Burrus, not in this chat]\nA.R.A.: x\nYou answered: y");
    A('assistant', "[A HAND-OFF, Sat 9:06 AM ET — Talon asked you this for Mr. Burrus, not in this chat]\nT: x\nYou answered: y");
    A('assistant', "[sent him a photo: chart]");
    A('assistant', "[Send email — confirmed and done: sent]");
    A('assistant', "[SENT ON YOUR OWN, Sat — worker report]\nWorker 2 is done");
    A('user', "[SENT ON YOUR OWN — a follow-up you promised him]\ncheck gold");
    A('assistant', "Gold is 4,215.");
    A('user', "[The server restarted — carry on]");
    A('assistant', "Back up, carrying on.");
    A('user', "what's gold doing?\n\n[NOT Mr. Burrus's words — what you looked up and what other personas told you while answering the line above. Each persona's \"I\"/\"my\" is that persona, never him:\nT.A.L.O.N.: I think it dips\n]");
    A('assistant', "It's at 4,215, a little soft.\n\n✓ Saved note\n⚠️ nothing sent");
    const { kept } = cf.conversation(rs);
    assert.deepStrictEqual(kept.map((k) => k.content), ["what's gold doing?", "It's at 4,215, a little soft."]);
    assert.strictEqual(cf.conversation([{ id: 1, role: 'assistant', content: 'carry reply' }], true).kept.length, 0, 'carry survives a page break');
    // through the writer: the exchange is the whole section
    const sec = cl.section('2026-11-28', cf.conversation(rs).kept, 'ara');
    assert(/what's gold doing\?/.test(sec) && /a little soft/.test(sec) && !/brief|T\.A\.L\.O\.N|worker|photo|restarted|follow-up/i.test(sec), sec);
  }

  // ---- rebuild: old filter's notes are emptied, extra parts trashed, history rewritten clean
  {
    const nameA = 'Chat Log — A.R.A.';
    const part1 = Object.entries(docs).find(([, v]) => v.name === nameA);
    docs.doc99 = { name: `${nameA} (Part 2)`, text: 'old junk' }; part1[1].text += '\nBRIEF JUNK';
    add('ara', 'assistant', "[SENT ON YOUR OWN, Fri]\nsecond brief", at('2026-11-25', 21));
    add('ara', 'user', 'real q\n\n[NOT Mr. Burrus\'s words — x\n]', at('2026-11-25', 22));
    add('ara', 'assistant', 'real a\n\n✓ done', at('2026-11-25', 22, 1));
    const st = JSON.parse(settings.chat_logs); st.filterV = 1; settings.chat_logs = JSON.stringify(st);
    await cl.tick();
    assert(docs.doc99.trashed, 'Part 2 trashed');
    assert(!/BRIEF JUNK|old junk|second brief|NOT Mr/.test(part1[1].text), 'note rewritten clean');
    assert(/real q\n\n10:01 PM — A\.R\.A\.: real a\n/.test(part1[1].text.replace(/10:00 PM — Mr\. Burrus: /, '')) || /10:00 PM — Mr\. Burrus: real q\n\n10:01 PM — A\.R\.A\.: real a/.test(part1[1].text), part1[1].text.slice(0, 600));
    assert(/what time is dinner\?/.test(part1[1].text), 'earlier history is back');
    assert.strictEqual(JSON.parse(settings.chat_logs).filterV, 2);
    assert(JSON.parse(settings.chat_logs).rebuilt.ara.before > 0, 'before size recorded');
  }

  // tag
  assert(/A\.R\.A\.: through/.test(await cl.chatLogTag('')));
  assert(/no persona/.test(await cl.chatLogTag('nobody')));
  console.log('chat logs: ok');
})().catch((e) => { console.error(e); process.exit(1); });
