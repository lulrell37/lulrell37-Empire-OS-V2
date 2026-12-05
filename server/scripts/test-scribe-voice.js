// node server/scripts/test-scribe-voice.js — S.C.R.I.B.E. learns how he talks from the transcripts STYLE_LEARN already makes.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
process.env.STYLE_LEARN_PAUSE_MS = '0';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const inject = (rel, exp) => { const f = require.resolve(path.join('..', rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
const store = {};
inject('syncStore', { getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { store[k] = v; } });
const downloads = [], claudeCalls = [];
let failVoice = false;
const SPEECH = 'What is pain right. Something you feel when you are hurt right. It is deeper than that. Personal progress over temporary satisfaction always.';
const words = (t) => t.split(/\s+/).filter(Boolean).map((w, i) => ({ word: w, start: i * 0.3, end: i * 0.3 + 0.2 }));
inject('clipScan', {
  ytdlp: async () => 'https://www.instagram.com/reel/a/\nhttps://www.instagram.com/reel/b/\nhttps://www.instagram.com/reel/c/',
  downloadYouTube: async (u) => { downloads.push(u); return { file: '/dev/null' }; },
  duration: async () => 10,
});
const spoken = { a: SPEECH, b: '', c: SPEECH };
let cur = 0;
inject('llm', {
  transcribeWords: async () => words(spoken['abc'[cur++ % 3]]),
  claudeText: async (sys, body) => {
    claudeCalls.push({ sys, body });
    if (/voice profile/i.test(sys) && failVoice) throw new Error('model down');
    return /VOICE profile/.test(sys) ? 'OPENERS: questions. "What is pain right."' : '{"summary":"fast cuts","prefs":{}}';
  },
});
inject('vision', { lookAtImages: async () => 'look' });
// the real ffmpeg step is skipped: fake child_process spawn
const cp = require('child_process'); const origSpawn = cp.spawn;
cp.spawn = () => { const { EventEmitter } = require('events'); const e = new EventEmitter(); e.stderr = new EventEmitter(); setImmediate(() => { try { fs.writeFileSync(arguments_last, 'x'); } catch {} e.emit('close', 0); }); return e; };
let arguments_last = '/tmp/x';
cp.spawn = (bin, args) => { const { EventEmitter } = require('events'); const e = new EventEmitter(); e.stderr = new EventEmitter(); setImmediate(() => { try { fs.writeFileSync(args[args.length - 1], 'x'); } catch {} e.emit('close', 0); }); return e; };
const R = require('../rawEdit');
const SV = require('../scribeVoice');

(async () => {
  // 1. his own profile: voice built from transcripts with speech only, no extra downloads
  let out = await R.learnStyleInner('tarellb01');
  assert.strictEqual(downloads.length, 3, 'one download per reel, none extra');
  const voiceCall = claudeCalls.filter((c) => /VOICE profile/.test(c.sys));
  assert.strictEqual(voiceCall.length, 1);
  assert.ok(!/VIDEO 3 of 3/.test(voiceCall[0].body) && /VIDEO 2 of 2/.test(voiceCall[0].body), 'empty-speech reel skipped');
  assert.ok(voiceCall[0].body.includes('What is pain right'));
  assert.ok(/voice profile was built from 2 transcripts \(2 of 3 reels had speech\)/.test(out), out);
  const saved = JSON.parse(store.scribe_voice_learned);
  assert.ok(saved.summary && saved.from.length === 2 && saved.at);
  assert.strictEqual(store.rogue_style_ck_x, undefined);
  assert.ok(Object.keys(store).filter((k) => k.startsWith('rogue_style_ck_')).every((k) => store[k] === ''), 'checkpoint cleared on success');

  // 2. block + tag
  assert.ok((await SV.block()).includes('OPENERS'));
  assert.ok((await SV.tag()).includes('OPENERS'));

  // 3. tate profile untouched
  delete store.scribe_voice_learned; claudeCalls.length = 0; downloads.length = 0; cur = 0;
  out = await R.learnStyleInner('tate: https://x.com/a/status/1 https://x.com/a/status/2');
  assert.strictEqual(store.scribe_voice_learned, undefined, 'named profile never writes S.C.R.I.B.E.\'s voice');
  assert.ok(!claudeCalls.some((c) => /VOICE profile/.test(c.sys)));
  assert.ok(!/voice profile/i.test(out));

  // 4. voice failure never fails the style profile
  failVoice = true; claudeCalls.length = 0; cur = 0;
  const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.join(' '));
  out = await R.learnStyleInner('tarellb01');
  console.error = oe;
  assert.ok(/Style profile built/.test(out) && /voice profile couldn't be built/.test(out));
  assert.ok(errs.some((e) => /style learn failed: scribe voice: model down/.test(e)));
  assert.ok(JSON.parse(store.rogue_style).summary, 'style profile saved');
  failVoice = false;

  // 5. all silent: skipped with a plain line, nothing saved
  delete store.scribe_voice_learned; spoken.a = spoken.c = ''; cur = 0;
  out = await R.learnStyleInner('tarellb01');
  assert.ok(/none of the 3 reels had speech/.test(out));
  assert.strictEqual(store.scribe_voice_learned, undefined);
  assert.strictEqual(await SV.block(), '', 'no profile = no prompt block');

  // 6. resume: checkpointed reels are not downloaded again (a failure mid-run, then rerun)
  spoken.a = spoken.c = SPEECH; downloads.length = 0; cur = 0;
  const ckKeys = Object.keys(store).filter((k) => k.startsWith('rogue_style_ck_'));
  store[ckKeys[0] || 'x'] = '';
  const urls = ['https://a.co/1', 'https://a.co/2'];
  const ckName = Object.keys(store).find((k) => k.startsWith('rogue_style_ck_')) || '';
  let r1 = await R.learnStyleInner(urls.join(' '));
  assert.strictEqual(downloads.length, 2);
  // seed a checkpoint by hand and rerun with one reel done
  const crypto = require('crypto');
  const k = `rogue_style_ck_${crypto.createHash('sha1').update(` |${urls.join(' ')}`.replace(/^ /, '')).digest('hex').slice(0, 12)}`;
  store[k] = JSON.stringify({ [urls[0]]: { url: urls[0], secs: 9, wps: '2.00', pause: '0.1', look: 'cached look', transcript: SPEECH } });
  downloads.length = 0; claudeCalls.length = 0;
  await R.learnStyleInner(urls.join(' '));
  assert.deepStrictEqual(downloads, [urls[1]], 'only the reel without a checkpoint is downloaded');
  assert.ok(claudeCalls.find((c) => /VOICE profile/.test(c.sys)).body.includes('What is pain'), 'cached transcript used for voice');

  // 6b. replay: empty profile must tell her to say none exists, not claim a build
  const src = fs.readFileSync(path.join(__dirname, '..', 'scribeVoice.js'), 'utf8');
  const none = src.match(/'(No voice profile has been built yet[^']*)'/);
  assert.ok(none, 'empty-profile text exists');
  assert.ok(/NOT building it now/.test(none[1]) && /Do not emit \[STYLE_LEARN\]/.test(none[1]) && /never say it was done/.test(none[1]));

  // 7. prompt injection + tag wiring + mirror drift
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok((rt.match(/scribeVoice'\)\.block\(\)/g) || []).length >= 2, 'Telegram turn and relay both inject it');
  assert.ok(/name === 'VOICE_PROFILE' && \['scribe', 'jarvis', 'ara'\]/.test(rt));
  assert.ok(/scribeVoice'\)\.block\(\)/.test(fs.readFileSync(path.join(__dirname, '..', 'scribeMonday.js'), 'utf8')));
  assert.ok(/\[VOICE_PROFILE\]/.test(SV.VOICE_TOOLS));
  const a = fs.readFileSync(path.join(__dirname, '..', 'personas.js'), 'utf8').match(/const SCRIBE_VOICE = `([\s\S]*?)`;/)[1];
  const b = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'personas', 'personas.js'), 'utf8').match(/const SCRIBE_VOICE\s*=\s*`([\s\S]*?)`;/)[1];
  assert.strictEqual(a, b, 'static SCRIBE_VOICE mirrors still match');
  cp.spawn = origSpawn;
  console.log('scribe voice: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
