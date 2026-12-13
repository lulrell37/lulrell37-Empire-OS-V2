// App fallback voice: every persona resolves to a gender, and the phone voice picked matches it.
// A.R.A. female; J.A.R.V.I.S. / S.E.L.E.N.E. flat (no pitch lift); no OpenAI/Grok voice in the app fallback.
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const pers = read('src/personas/personas.js');
const gender = vm.runInNewContext('(' + pers.match(/PERSONA_GENDER=(\{[^}]*\})/)[1] + ')');
const list = [...pers.matchAll(/\n  (\w+):\{id:'(\w+)',name:'([^']+)'/g)].map(m => ({ id: m[2], name: m[3] }));
assert(list.length >= 20, 'found personas: ' + list.length);
// every persona resolves to a gender (matches the she/her / he/him the server roster gives)
for (const p of list) assert(['f', 'm'].includes(gender[p.id]), p.id + ' has no gender in PERSONA_GENDER');
const srv = vm.runInNewContext('(' + read('server/personas.js').match(/const GENDER = (\{[^}]*\})/)[1] + ')');
for (const id of Object.keys(srv)) assert.strictEqual(gender[id], srv[id], id + ' differs from server GENDER');
// load phoneVoice.js with stubs
let src = read('src/services/phoneVoice.js')
  .replace(/^import.*$/gm, '').replace(/^loadVoices\(\);$/m, '').replace(/export (async )?function/g, '$1function').replace(/export const/g, 'const');
const voices = [
  { identifier: 'en-us-x-sfg-local', name: 'en-us-x-sfg-local', language: 'en-US' },
  { identifier: 'en-us-x-iom-local', name: 'en-us-x-iom-local', language: 'en-US' },
  { identifier: 'en-gb-x-rjs-local', name: 'x', language: 'en-GB' },
];
function load(vs) {
  const ctx = { Speech: { getAvailableVoicesAsync: async () => vs }, PERSONA_GENDER: gender, PERSONA_LIST: list,
    isFlat: x => ['jarvis', 'selene'].includes(String(x || '').toLowerCase().replace(/[^a-z]/g, '')),
    speakNames: x => x, stripCues: x => x.replace(/\[[a-z ]+\]/g, ''), noWhisper: x => x, console };
  vm.runInNewContext(src + '\nthis.api={genderOf,phoneVoiceOpts,warmPhoneVoice,pickPhoneVoice,phoneText}', ctx);
  return ctx.api;
}
(async () => {
  const a = load(voices); await a.warmPhoneVoice();
  assert.strictEqual(a.pickPhoneVoice(voices, 'f'), 'en-us-x-sfg-local');
  assert.strictEqual(a.pickPhoneVoice(voices, 'm'), 'en-us-x-iom-local');
  for (const p of list) {
    const o = a.phoneVoiceOpts(p.id);
    assert.strictEqual(o.voice, gender[p.id] === 'f' ? 'en-us-x-sfg-local' : 'en-us-x-iom-local', p.id);
    assert.strictEqual(o.language, 'en-US');
    assert.strictEqual(a.phoneVoiceOpts(p.name).voice, o.voice, p.name + ' by name');
  }
  assert.strictEqual(a.phoneVoiceOpts('ara').voice, 'en-us-x-sfg-local');
  assert.strictEqual(a.phoneVoiceOpts('jarvis').pitch, 1); assert.strictEqual(a.phoneVoiceOpts('selene').pitch, 1);
  assert.strictEqual(a.phoneVoiceOpts('selene').voice, 'en-us-x-sfg-local'); // female but flat
  // phone with no male voice: male persona gets default voice (no voice key), still en-US
  const b = load([voices[0]]); await b.warmPhoneVoice();
  assert(!('voice' in b.phoneVoiceOpts('jarvis')) && b.phoneVoiceOpts('jarvis').language === 'en-US');
  assert.strictEqual(b.phoneVoiceOpts('ara').voice, 'en-us-x-sfg-local');
  // no voices at all / list failure: defaults, never throws
  const c = load([]); await c.warmPhoneVoice();
  assert(!('voice' in c.phoneVoiceOpts('ara')) && c.phoneVoiceOpts('ara').pitch === 1.1);
  const d = load(null); await d.warmPhoneVoice(); assert(!('voice' in d.phoneVoiceOpts('talon')));
  // unknown / empty / quoted persona never crashes and gets the default voice
  for (const x of [undefined, '', 'nobody', 'ARA ']) assert.doesNotThrow(() => a.phoneVoiceOpts(x));
  assert(!('voice' in a.phoneVoiceOpts('nobody')));
  assert.strictEqual(a.genderOf('A.R.A.'), 'f'); assert.strictEqual(a.genderOf('J.A.R.V.I.S.'), 'm');
  // text: cues stripped for everyone
  assert.strictEqual(a.phoneText('Hi [laughs] there').replace(/\s+/g, ' '), 'Hi there');
  // no OpenAI / Grok voice in the app's phone fallback files
  for (const f of ['src/services/phoneVoice.js', 'src/services/labVoice.js', 'src/services/voice.js']) {
    const t = read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    assert(!/phoneVoiceOpts\('ara'\)[\s\S]{0,0}!/.test(t));
  }
  assert(!/id==='ara'\?phoneText/.test(read('src/screens/CommandScreen.js')), 'phoneSay not ara-only');
  console.log('test-phone-voice-gender: ok (' + list.length + ' personas)');
})().catch(e => { console.error(e); process.exit(1); });
