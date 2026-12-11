// Office / Empire City rules: zoom range, LOD, voices, activities, walls, and wiring.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// personas from the app's own table (id + elevenlabsVoiceId), no transpiler needed
const pSrc = read('src/personas/personas.js');
const PERSONA_LIST = [...pSrc.matchAll(/^  (\w+):\{id:'(\w+)'[^\n]*?elevenlabsVoiceId:(null|'[^']*')/gm)]
  .map(m => ({ id: m[2], elevenlabsVoiceId: m[3] === 'null' ? null : m[3].slice(1, -1) }));
assert.ok(PERSONA_LIST.length >= 18, 'read the persona table: ' + PERSONA_LIST.length);

let src = read('src/screens/command/officeRules.js')
  .replace(/^import[^\n]*\n/gm, '')
  .replace(/export const /g, 'const ').replace(/export function /g, 'function ');
const names = [...src.matchAll(/^(?:const|function) (\w+)/gm)].map(m => m[1]);
const R = new Function('PERSONA_LIST', src + '\nreturn {' + names.join(',') + '};')(PERSONA_LIST);

// zoom: wide range, clamped, junk-proof
assert.ok(R.DOLLY_MIN < -8 && R.DOLLY_MAX > 2, 'range is wider than the old -8..2');
assert.strictEqual(R.clampDolly(-999), R.DOLLY_MIN);
assert.strictEqual(R.clampDolly(999), R.DOLLY_MAX);
assert.strictEqual(R.clampDolly(NaN), 0);
assert.ok(R.pinchDolly(0, 2) < 0 && R.pinchDolly(0, 0.5) > 0, 'pinch out = closer, in = farther');
assert.strictEqual(R.pinchDolly(0, 0), R.pinchDolly(0, 1), 'a zero/garbage scale is ignored');
assert.ok(R.MIN_CAM_HEIGHT > 1, 'camera stays above the floor');

// LOD tiers and strides
assert.deepStrictEqual([R.lodTier(2), R.lodTier(15), R.lodTier(50)], ['near', 'mid', 'far']);
assert.strictEqual(R.lodTier(NaN), 'near', 'unknown distance never drops detail');
assert.ok(R.lodStride('far') > R.lodStride('mid') && R.lodStride('mid') > R.lodStride('near'));
assert.strictEqual(R.lodStride('bogus'), 1);
assert.ok(R.lodShowDetail('near') && !R.lodShowDetail('far'));

// walls: only his own character inside cuts them away, never the camera
assert.strictEqual(R.wallsCutaway({ characterInside: true }), true);
assert.strictEqual(R.wallsCutaway({ characterInside: false }), false);
assert.strictEqual(R.wallsCutaway({ cameraInside: true }), false, 'camera position never cuts a wall');
assert.strictEqual(R.wallsCutaway({}), false);

// voices: exactly the personas with an ElevenLabs voice speak; the rest are text only
for (const p of PERSONA_LIST) {
  assert.strictEqual(R.hasOwnVoice(p.id), !!p.elevenlabsVoiceId, p.id);
  assert.strictEqual(R.replyMode(p.id), p.elevenlabsVoiceId ? 'voice+text' : 'text', p.id);
}
assert.strictEqual(R.hasOwnVoice('ara'), true);
assert.strictEqual(R.hasOwnVoice('woke'), false);
assert.strictEqual(R.hasOwnVoice('nobody'), false, 'unknown persona is text only');
// no system TTS added for text-only personas
for (const f of ['src/screens/command/OfficeScene.js', 'src/screens/command/officeRules.js', 'src/screens/command/officeRoom.js'])
  assert.ok(!/expo-speech|Speech\./.test(read(f)), f + ' adds no phone TTS');

// activities all valid and every wall slot maps to one
for (const a of R.ACTIVITIES) assert.ok(R.activityValid(a), a.id);
assert.ok(!R.activityValid(null) && !R.activityValid({ open: { persona: 'ghost', view: 'text' } }));
assert.ok(!R.activityValid({ open: { persona: 'ara', view: 'bogus' } }));
for (let i = -3; i < 20; i++) assert.ok(R.activityForSlot(i), 'slot ' + i);
const screens = [...read('App.js').matchAll(/Stack\.Screen name="(\w+)"/g)].map(m => m[1]);
for (const a of R.ACTIVITIES) if (a.open.screen) assert.ok(screens.includes(a.open.screen), a.open.screen + ' is a real screen');

// wiring: room makes the catchers, scene taps them, screen opens them; tap on a persona still opens chat
const room = read('src/screens/command/officeRoom.js'), scene = read('src/screens/command/OfficeScene.js'), cs = read('src/screens/CommandScreen.js');
assert.ok(/activityTarget/.test(room) && /activitySpots/.test(room));
assert.ok(/activityTarget/.test(scene) && /onActivityRef\.current\?\.\(af\.act\)/.test(scene) && /pinchDolly/.test(scene) && /lodStride/.test(scene));
assert.ok(/onActivity=\{openActivity\}/.test(cs) && /navigation\.navigate\(o\.screen\)/.test(cs));
assert.ok(/pickPersonaFromOrb=useCallback\(\(id\)=>\{setMode\('direct'\);setActivePersona\(id\);setOrbLevel\('desk'\)/.test(cs), 'persona tap opens the live chat at once');
// room walls are opaque (only windows / dividers are glass)
assert.ok(/const WALL=0x[0-9a-f]+/i.test(room) && !/mat\(WALL[^)]*transparent/.test(room));
console.log('office rules ok');
