// J.A.R.V.I.S. and S.E.L.E.N.E. speak flat: STEADY prompt block, no cues, flat TTS settings.
const fs = require('fs'), path = require('path'), assert = require('assert');
const vc = require('../voiceCues');
const root = path.join(__dirname, '..', '..');
for (const id of ['jarvis', 'selene', 'S.E.L.E.N.E.', 'Selene', 'J.A.R.V.I.S.']) assert(vc.isFlat(id), id + ' flat (server)');
for (const id of ['ara', 'haven', 'stephanie']) assert(!vc.isFlat(id), id + ' not flat');
assert.strictEqual(vc.emotionFor('selene'), vc.emotionFor('jarvis'));
assert.notStrictEqual(vc.emotionFor('selene'), vc.EMOTION);
assert.strictEqual(vc.emotionFor('haven'), vc.EMOTION);
// app copy: same set, and the prompt/settings wiring is the shared flat path
const app = fs.readFileSync(path.join(root, 'src/services/voiceCues.js'), 'utf8');
assert(/FLAT=new Set\(\['jarvis','selene'\]\)/.test(app), 'app FLAT has selene');
assert(/isFlat=idOrName=>FLAT\.has/.test(app));
const srvFlat = fs.readFileSync(path.join(root, 'server/voiceCues.js'), 'utf8').match(/FLAT = new Set\(\[(.*?)\]\)/)[1].replace(/[' ]/g, '');
assert.strictEqual(srvFlat, 'jarvis,selene');
const ai = fs.readFileSync(path.join(root, 'src/services/aiService.js'), 'utf8');
assert(/flat\?\{\.\.\.t,cues:false,settings:FLAT_SETTINGS\}/.test(ai), 'app TTS uses flat settings');
assert(/FLAT_SETTINGS=\{stability:0\.8,similarity_boost:0\.8,style:0/.test(ai));
const pv = fs.readFileSync(path.join(root, 'server/personaVoice.js'), 'utf8');
assert(/flat: isFlat\(personaId\)/.test(pv) && /cues: false, settings: FLAT_SETTINGS/.test(pv));
assert(/FLAT_SETTINGS = \{ stability: 0\.8, similarity_boost: 0\.8, style: 0/.test(pv));
assert.strictEqual(vc.stripCues('Hello [softly] there [laughs]').replace(/\s+/g, ' ').trim(), 'Hello there');
console.log('test-flat-voices: ok');
