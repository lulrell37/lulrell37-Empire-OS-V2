// node server/scripts/test-scribe-real-story.js — S.C.R.I.B.E. writes only from his real story note.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const path = require('path');
const inject = (rel, exp) => { const f = require.resolve(path.join('..', rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
const store = {};
let noteText = null, noteErr = null, noteCalls = 0, lastOpts = null;
const NOTE = `=== SECTION 1: Early life ===
He grew up in Waldorf, MD. In 2019 he started learning to code. He had $40 in his account at the time. John 3:16 is his verse.
KEY FACTS FOR S.C.R.I.B.E.:
- Grew up in Waldorf, MD
- Started coding in 2019
=== SECTION 2: Now ===
He built Empire OS himself. He trains every morning.
KEY FACTS FOR S.C.R.I.B.E.:
- Built Empire OS himself`;
inject('syncStore', { getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { store[k] = v; }, saveMemory: async () => {}, todayET: () => '2026-12-14' });
inject('google', { readDriveNote: async (t, o) => { noteCalls++; lastOpts = o; if (noteErr) throw new Error(noteErr); return noteText == null ? null : { name: t, text: noteText }; } });
inject('personaTools', { saveNote: async () => ({ ok: 'x' }) });
inject('talonAlerts', { sendFromAra: async () => true });
const calls = [];
let script = (n) => `=== SCRIPT 1: Test ===\nAREA: Talking heads\nTYPE: talking head\nIDEA: x\n${n}`;
let replies = [];
inject('llm', { chatAs: async (a, m, sys, msgs) => { calls.push({ sys, user: msgs[0].content }); return replies.shift() || ''; }, webResearch: async () => '' });
const rs = require('../scribeRealStory');
const sm = require('../scribeMonday');
const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.join(' '));

(async () => {
  // invented history is rejected
  const bad = ['In 2019 I was making $10,000 a month.', 'From 2019-2024 I grinded.', 'My first real check hit and I knew.', 'My first small win came quick.', 'I quit my job and went all in.', 'I made $5,000 in a week.', 'Ten years ago I started.', 'When I was 17 I left home.'];
  for (const b of bad) assert(!rs.inventedHistory(b, '').ok, `should reject: ${b}`);
  // false positives
  const good = ['Read John 3:16 and Proverbs 22:6 daily.', 'Do 2000 push-ups this year.', 'Psalm 23:4 says fear no evil.', 'By 2030 I will have it built.', '(your story here: a hard day)', 'Pay $20 for a coffee and you lost nothing.', 'Nobody is coming to save you.'];
  for (const g of good) assert(rs.inventedHistory(g, '').ok, `should pass: ${g}`);
  // his real facts pass: years and figures that are in the note
  assert(rs.inventedHistory('In 2019 I started coding.', NOTE).ok);
  assert(rs.inventedHistory('I had $40 in my account.', NOTE).ok === true);
  assert(!rs.inventedHistory('In 2021 I started coding.', NOTE).ok, 'other year not in the note');
  assert(rs.inventedHistory('I built Empire OS myself.', NOTE).ok);
  assert(rs.inventedHistory('I grew up in Waldorf.', NOTE).ok);

  // key facts
  const kf = rs.keyFacts(NOTE);
  assert(kf.includes('Started coding in 2019') && kf.includes('Built Empire OS himself') && !kf.includes('Early life'));
  assert.strictEqual(rs.keyFacts('plain note no markers'), 'plain note no markers');

  // load: live read, cached, big cap, errors
  noteText = NOTE; rs.resetCache();
  assert.strictEqual(await rs.load(), NOTE); await rs.load(); assert.strictEqual(noteCalls, 1, 'cached'); assert(lastOpts.cap >= 50000);
  const b = await rs.block(); assert(b.includes('REAL STORY') && b.includes('Started coding in 2019') && /NEVER INVENT/.test(b) && /Andrew Tate/.test(b) && /no copying Tate/.test(b));
  rs.resetCache(); noteText = null; await assert.rejects(rs.load(), /wasn't found/);
  const mb = await rs.block(); assert(/Write NO personal-story beats/.test(mb));
  rs.resetCache(); noteText = 'x'.repeat(50) + '\n[brief truncated at 8000 chars]'; await assert.rejects(rs.load(), /cut short/);

  // Monday prompt: note injected, invented script gets one rewrite
  rs.resetCache(); noteText = NOTE; noteErr = null; errs.length = 0;
  const hasInv = script('In 2019 I made $9,000 a month and my first real check changed me.');
  const clean = script('Nobody is coming to save you. Build.');
  const st = { text: NOTE, why: '' };
  // run the whole thing
  replies = Array(10).fill(0).map((_, i) => i === 0 ? hasInv : (i === 1 ? clean : ''));
  let r; try { r = await sm.runMondayScripts({ force: true }); } catch (e) { r = { err: e.message }; }
  assert(calls.length >= 2, 'prompt + rewrite round');
  assert(calls[0].sys.includes('Started coding in 2019') && calls[0].sys.includes('ONLY source') && calls[0].sys.includes('Andrew Tate'), 'note in the script prompt');
  assert(/rewriting "Test" — invents his past/.test(errs.join('\n')), 'rejection logged');
  assert(calls[1].user.includes('invents parts of his life'), 'rewrite round asked');
  assert(!calls.some((c) => c.sys.includes('your story here: <what kind>')), 'old placeholder instruction gone');

  // a rewrite that still invents is dropped
  rs.resetCache(); calls.length = 0; errs.length = 0; store.scribe_monday_date = '';
  replies = Array(12).fill(hasInv);
  try { await sm.runMondayScripts({ force: true }); } catch (e) { assert(/no scripts came back/.test(e.message)); }

  // missing note: logged, no personal beats
  rs.resetCache(); calls.length = 0; errs.length = 0; noteText = null; store.scribe_monday_date = '';
  replies = Array(10).fill('');
  try { await sm.runMondayScripts({ force: true }); } catch {}
  assert(errs.some((e) => e.includes('monday scripts failed: real story note:')), errs.join('|'));
  assert(calls[0].sys.includes('Write NO personal-story beats'));

  // persona wiring present
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert((src.match(/scribeRealStory/g) || []).length >= 2, 'turns and relays both carry the block');
  console.error = oe;
  console.log('ok');
  process.exit(0);
})().catch((e) => { console.error = oe; console.error(e); process.exit(1); });
