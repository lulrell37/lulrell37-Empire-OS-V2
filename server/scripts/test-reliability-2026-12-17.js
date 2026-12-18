// node server/scripts/test-reliability-2026-12-17.js — the J.A.R.V.I.S. / A.R.A. fixes from the owner's 2026-12-17 review.
// No network, no Drive, no database: everything outside is stubbed.
//  1. A.R.A.'s voice says her own words exactly (cues only); relays are still retold.
//  2. Notes: an edit can't wipe a note; [NOTE_REPLACE] changes one part; fast appends never lose text; a fresh note
//     is found again before Drive's search can see it (no second copy); [SEARCH_DRIVE] reads the newest notes.
//  3. [TRANSCRIBE]: links sent fast wait their turn; "| into: Note" puts every video in one note.
//  4. "tell him / have him …" reaches the teammate she was just talking about.
//  5. An empty claim brings the persona back on its own (follow-up with "do it now").
//  6. J.A.R.V.I.S.: stays the always-free front desk, never pushes main, reads job branches; workers run their tests;
//     job reports answer his exact ask first.
const Module = require('module');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const settings = {};
const rows = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore' || req === '../syncStore') {
    return {
      getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); },
      syncedRows: async () => rows, syncedRow: async () => null, upsertSyncRow: async () => {}, newId: () => 'id', todayET: () => '2026-12-17',
    };
  }
  return load.call(this, req, parent, ...rest);
};

const g = require('../google');
const llm = require('../llm');

(async () => {
  // ---------------- 1. her voice ----------------
  const { araScript } = require('../personaVoice');
  const real = llm.chatAs;
  try {
    // The Dec 15 failure: the line is "See what!?" and the script pass talks about drills.
    llm.chatAs = async () => "[annoyed] Ugh, the drills again... fine. See what!?";
    assert.strictEqual(await araScript('See what!?', 'Say it with enthusiasm'), 'See what!?', 'extra words: her text is voiced as written');
    // Cues and pauses only: the performance is kept.
    llm.chatAs = async () => '[shouting] See... what!?';
    assert.strictEqual(await araScript('See what!?', 'Say it with enthusiasm'), '[shouting] See... what!?');
    // A changed word ("cool") is refused too.
    llm.chatAs = async () => '[excited] Cool, see what!?';
    assert.strictEqual(await araScript('See what!?', ''), 'See what!?');
    // Markdown and links never reach her voice; the words stay.
    llm.chatAs = async () => { throw new Error('down'); };
    assert.strictEqual(await araScript('**Saved** it: [the note](https://x.y/z)', ''), 'Saved it: the note');
    // The prompt is the perform direction with her exact words.
    let seen = null;
    llm.chatAs = async (api, model, sys, msgs) => { seen = { sys, user: msgs[0].content }; return 'Here we go.'; };
    await araScript('Here we go.', 'You need to sound annoyed');
    assert.match(seen.sys, /PERFORM YOUR OWN WORDS/);
    assert.match(seen.user, /YOUR EXACT WORDS:\nHere we go\./);
    // A relay is still retold in her words (not verbatim).
    llm.chatAs = async () => '[warmly] Talon just pinged me...';
    assert.strictEqual(await araScript('Talon → Ara: my gold call was wrong.', ''), '[warmly] Talon just pinged me...');
    // Switch back to the old script pass.
    process.env.ARA_VOICE_VERBATIM = 'off';
    llm.chatAs = async () => 'Totally new words.';
    assert.strictEqual(await araScript('See what!?', ''), 'Totally new words.');
    delete process.env.ARA_VOICE_VERBATIM;
  } finally { llm.chatAs = real; }

  // ---------------- 2. notes ----------------
  const files = {}; // id -> { id, name, mimeType, text }
  let made = 0;
  let indexed = true; // Drive's search sees new files
  const byName = (n) => Object.values(files).find((f) => f.name.replace(/\.md$/, '').toLowerCase() === String(n).replace(/\.md$/, '').toLowerCase());
  g.googleLinked = async () => true;
  g.driveFindByName = async (n) => { const f = byName(n); return f && (indexed || !f.fresh) ? f : null; };
  g.driveFile = async (id) => files[id] || null;
  g.driveRawText = async (f) => { await new Promise((r) => setTimeout(r, 5)); return files[f.id].text; };
  g.driveUpdate = async ({ fileId, content }) => { await new Promise((r) => setTimeout(r, 5)); files[fileId].text = content; };
  g.saveDriveNote = async (title, content) => {
    const f = byName(title);
    if (f && (indexed || !f.fresh)) { f.text = content; return { name: f.name, id: f.id, created: false }; }
    const id = `f${++made}`;
    files[id] = { id, name: `${title}.md`, mimeType: 'text/markdown', text: content, fresh: true };
    return { name: files[id].name, id, created: true };
  };
  const T = require('../personaTools');
  const long = 'Scene one. '.repeat(60); // 660 chars
  files.a = { id: 'a', name: 'Office Script.md', mimeType: 'text/markdown', text: long };
  // EDIT_NOTE with just the one change: refused, the note is untouched.
  let r = await T.writeTag({ name: 'EDIT_NOTE', arg: 'Office Script | A.R.A. holds a clipboard.' }, 'ara');
  assert.ok(r.warn && /NOT SAVED/.test(r.warn), JSON.stringify(r));
  assert.strictEqual(files.a.text, long);
  // SAVE_NOTE over it with a stub: refused too.
  r = await T.writeTag({ name: 'SAVE_NOTE', arg: 'Office Script | clipboard' }, 'ara');
  assert.ok(r.warn && /NOT SAVED/.test(r.warn));
  // The whole note with the change: goes through.
  r = await T.writeTag({ name: 'EDIT_NOTE', arg: `Office Script | ${long} Clipboard.` }, 'ara');
  assert.ok(r.ok, JSON.stringify(r));
  // NOTE_REPLACE changes only that part.
  files.b = { id: 'b', name: 'Scene.md', mimeType: 'text/markdown', text: `${'Intro line. '.repeat(30)}\nA.R.A.: Here is your coffee.\n${'Outro line. '.repeat(30)}` };
  r = await T.writeTag({ name: 'NOTE_REPLACE', arg: 'Scene | Here is your coffee. ==> Here\'s your coffee, boss.' }, 'ara');
  assert.ok(r.ok, JSON.stringify(r));
  assert.ok(files.b.text.includes("Here's your coffee, boss.") && files.b.text.startsWith('Intro line.') && files.b.text.endsWith('Outro line. '));
  // Text with different line breaks still matches; text that isn't there changes nothing.
  r = await T.writeTag({ name: 'NOTE_REPLACE', arg: 'Scene | Intro line.\nIntro ==> START Intro' }, 'ara');
  assert.ok(r.ok, JSON.stringify(r));
  const before = files.b.text;
  r = await T.writeTag({ name: 'NOTE_REPLACE', arg: 'Scene | nothing like this ==> x' }, 'ara');
  assert.ok(r.warn && files.b.text === before);
  // REPLACE_NOTE_ALL: his explicit "replace the whole note".
  r = await T.writeTag({ name: 'REPLACE_NOTE_ALL', arg: 'Scene | Short now.' }, 'ara');
  assert.ok(r.ok && files.b.text === 'Short now.');
  // A short note can be rewritten freely.
  files.c = { id: 'c', name: 'Tiny.md', mimeType: 'text/markdown', text: 'two words' };
  r = await T.writeTag({ name: 'EDIT_NOTE', arg: 'Tiny | one' }, 'ara');
  assert.ok(r.ok && files.c.text === 'one');
  // Fast appends to one note (Drive's search can't see it yet): one note, nothing lost.
  indexed = false;
  await Promise.all([1, 2, 3, 4, 5].map((i) => T.appendNote('PS2 Style Transcripts', `video ${i}`, 'ara')));
  const ps2 = Object.values(files).filter((f) => f.name === 'PS2 Style Transcripts.md');
  assert.strictEqual(ps2.length, 1, `one note, not ${ps2.length}`);
  for (let i = 1; i <= 5; i++) assert.ok(ps2[0].text.includes(`video ${i}`), `video ${i} kept: ${ps2[0].text}`);
  indexed = true;
  // SEARCH_DRIVE: Drive's index missed it, the newest notes are read.
  g.driveSearch = async (kw) => `Drive: nothing matches "${kw}".`;
  g.gapi = async () => ({ files: [files.a, ps2[0]] });
  const found = await T.readTag({ name: 'SEARCH_DRIVE', arg: 'video 3' }, 'ara');
  assert.match(String(found), /PS2 Style Transcripts/);
  const none = await T.readTag({ name: 'SEARCH_DRIVE', arg: '3ddamien' }, 'ara');
  assert.match(String(none), /15 newest notes/);

  // ---------------- 3. transcripts ----------------
  const clip = require('../clipScan');
  const tr = require('../transcribe');
  let live = 0, peak = 0;
  Object.assign(clip, {
    isYouTube: () => false, isSocialVideo: () => 'instagram', driveId: () => null, MAX_SEC: 3600, mmss: (s) => `0:${String(Math.round(s)).padStart(2, '0')}`,
    downloadYouTube: async (u) => { live++; peak = Math.max(peak, live); await new Promise((r2) => setTimeout(r2, 30)); live--; return { file: '/tmp/x', name: `Video ${u.slice(-1)}` }; },
    duration: async () => 30,
    transcribeVideo: async () => [{ start: 0, end: 2, text: 'hello' }],
  });
  const links = [1, 2, 3, 4, 5].map((i) => `https://www.instagram.com/share/abc${i}`);
  const outs = await Promise.all(links.map((l) => tr.transcribeTag(`${l} | into: Damien Transcripts`, 'ara')));
  assert.ok(peak <= 2, `two at a time (peak ${peak})`);
  for (const o of outs) assert.match(o, /Added to his Drive note "Damien Transcripts"/);
  const dam = Object.values(files).filter((f) => f.name === 'Damien Transcripts.md');
  assert.strictEqual(dam.length, 1);
  for (let i = 1; i <= 5; i++) assert.ok(dam[0].text.includes(`## Video ${i}`), `video ${i} in the one note`);
  assert.ok((dam[0].text.match(/————————————————————/g) || []).length >= 4, 'a separator between videos');
  assert.match(tr.TRANSCRIBE_TOOLS, /into: Note title/);

  // ---------------- 4. "tell him" ----------------
  const D = require('../delegation');
  const { handoffNames } = require('../personas');
  const names = handoffNames();
  assert.deepStrictEqual(D.orderedTo('have him make another one', names, 'ara'), { ids: [], pronoun: true });
  assert.deepStrictEqual(D.orderedTo('I have him on speed dial', names, 'ara'), { ids: [], pronoun: false });
  assert.deepStrictEqual(D.orderedTo('Have Scribe redo that script we talked about.', names, 'ara').ids, ['scribe']);
  assert.strictEqual(D.lastNamed([{ role: 'assistant', content: 'Scribe wrote a new version from the 3ddamien transcripts.' }], names, 'ara'), 'scribe');
  assert.strictEqual(D.lastNamed([{ role: 'assistant', content: 'Here is your coffee.' }], names, 'ara'), null);

  // ---------------- 5. coming back ----------------
  const ft = require('../followThrough');
  const cc = require('../claimCheck');
  const sent = [];
  assert.ok(ft.scheduleFollowUp('jarvis', 'I\'m recording it now', 'record a video of the character menu', { doIt: true, delayMs: 5, run: (p, m) => sent.push({ p, m }) }));
  await new Promise((r2) => setTimeout(r2, 40));
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0].m, /nothing ran/);
  assert.match(sent[0].m, /do it now, for real/);
  assert.ok(sent[0].m.startsWith('[SENT ON YOUR OWN — a follow-up you promised him'));
  assert.ok(!ft.scheduleFollowUp('jarvis', 'x', sent[0].m, { doIt: true, delayMs: 5, run: () => {} }), 'a follow-up never schedules another');
  assert.ok(cc.CAN_FOLLOW_UP('prompt') && cc.CAN_FOLLOW_UP('bug') && !cc.CAN_FOLLOW_UP('capability'));
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.match(rt, /cc\.CAN_FOLLOW_UP\(dx\.cause\) && ft\.scheduleFollowUp\(persona, aud\.empty\[0\]\.said, userText, \{ doIt: true \}\)/);

  // ---------------- 6. J.A.R.V.I.S. ----------------
  const E = require('../jarvisEngine');
  // He stays the front desk (owner, 2026-12-17: "jarvis workers are jarvis… he is never supposed to be busy").
  const brief = E.engineBrief('P', { readOnly: false, dir: '/r' });
  for (const want of [/READ-ONLY/, /never supposed to be busy/, /full Claude Code toolset/, /\[WORKER_MESSAGE: slot \| his words/, /SAY IT ONLY WHEN IT'S TRUE/, /A direct order IS the go/, /Read the image file yourself/, /NOT IN MAIN/]) assert.match(brief, want);
  assert.doesNotMatch(brief, /you can't change code yourself/);
  assert.ok(E.READ_ONLY_DESK(), 'read-only desk by default');
  process.env.JARVIS_DESK_TOOLS = 'full'; assert.ok(!E.READ_ONLY_DESK()); delete process.env.JARVIS_DESK_TOOLS;
  const wy = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'worker.yml'), 'utf8');
  assert.match(wy, /bash scripts\/install-server-deps\.sh/); assert.match(wy, /tail -c 15000/); assert.match(wy, /TESTS MUST RUN AND PASS/);
  // The pre-push hook: his own branch goes, main is refused.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
  const git = (args, cwd) => execFileSync('git', args, { cwd, stdio: 'pipe', encoding: 'utf8' });
  git(['init', '--bare', '-q', '-b', 'main', 'remote.git'], tmp);
  git(['clone', '-q', path.join(tmp, 'remote.git'), 'repo'], tmp);
  const repo = path.join(tmp, 'repo');
  git(['config', 'user.email', 't@t'], repo); git(['config', 'user.name', 't'], repo);
  git(['checkout', '-q', '-b', 'main'], repo);
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a'); git(['add', '.'], repo); git(['commit', '-qm', 'a'], repo);
  E.guardMain(repo);
  assert.throws(() => git(['push', '-q', 'origin', 'main'], repo), /Refused: main changes only through \[WORKER_SHIP\]/);
  git(['checkout', '-q', '-b', 'jarvis/fix'], repo);
  git(['push', '-q', 'origin', 'jarvis/fix'], repo);
  fs.rmSync(tmp, { recursive: true, force: true });
  // [READ_CODE] falls back to the job branches.
  const BA = require('../buildAgent');
  const realGh = BA.gh;
  BA.gh = async (p) => {
    if (/\/branches\?/.test(p)) return /page=1/.test(p) ? [{ name: 'main' }, { name: 'worker/474-rebuild' }, { name: 'worker/475-waistband' }] : [];
    if (/git\/trees\/worker%2F475/.test(p)) return { tree: [{ type: 'blob', path: 'tools/characters/fix_rig.py' }] };
    if (/git\/trees\/worker%2F474/.test(p)) return { tree: [{ type: 'blob', path: 'tools/characters/fix_rig.py' }] };
    if (/\/contents\/tools\/characters\/fix_rig\.py\?ref=worker%2F475/.test(p)) return { content: Buffer.from('def inset():\n  pass\n').toString('base64') };
    throw new Error(`unexpected ${p}`);
  };
  try {
    const b = await require('../codeAccess').onBranches('fix_rig.py');
    assert.strictEqual(b.branch, 'worker/475-waistband');
    assert.strictEqual(b.rel, 'tools/characters/fix_rig.py');
    assert.match(b.text, /def inset/);
    assert.deepStrictEqual(b.others, ['worker/474-rebuild']);
  } finally { BA.gh = realGh; }
  // Every code job is told to answer his exact ask first.
  const W = require('../workers');
  assert.match(W.JOB_FILES_HOW, /HIS EXACT ASK COMES FIRST/);
  assert.match(W.JOB_FILES_HOW, /never DONE/);

  console.log('reliability 2026-12-17: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
