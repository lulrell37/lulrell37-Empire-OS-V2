// Relaxed stand for the photo-built characters (src/screens/command/relaxedStand.js), wired into officeCharacter.js.
// Structural checks only: the render proof (all ten characters, turned, and a stand->sit fade that must end exactly on the
// plain clip) runs in a browser: tools/characters/viewer (README, "Relaxed stand").
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../../src/screens/command/officeCharacter.js'), 'utf8');
const rs = fs.readFileSync(path.join(__dirname, '../../src/screens/command/relaxedStand.js'), 'utf8');
const upd = src.slice(src.indexOf('function update(dt){'));
assert.ok(/makeRelaxedStand\(root\)/.test(src), 'char bodies build a relaxed stand');
assert.ok(src.indexOf('makeRelaxedStand(root)') < src.indexOf('TORSO_BONES.forEach'), 'joint fit runs in the bind pose, before the body-type scale');
assert.ok(upd.indexOf('relax.reset()') > -1 && upd.indexOf('relax.reset()') < upd.indexOf('mixer.update(dt)'), 'reset before the mixer (unkeyed bones never keep the stand)');
assert.ok(upd.indexOf('relax.apply(') > upd.indexOf('mixer.update(dt)'), 'stand applied after the mixer');
assert.ok(/STAND_IDLE/.test(upd) && /STAND_TALK/.test(upd), 'weighted by the standing clips only');
assert.ok(!/from ['"]react-native|expo-/.test(rs), 'relaxedStand stays pure three.js (the render harness imports it)');
assert.ok(/bindMatrix\.clone\(\)\.invert\(\)/.test(rs), 'bone inverses use inverse(bindMatrix), not the attached-mode bindMatrixInverse');
assert.ok(/o\.name === 'body'/.test(rs), 'arm joints are fitted from the body skin only (sleeves put the shoulder in the wrong place)');
assert.ok(/relax\.lift\(1-seated\)/.test(upd) && /relax\.sit\(seated\)/.test(upd) && /relax\.walk\(standW\(actions\.WALK\)\)/.test(upd), 'app: walk arms, sit legs and the shoe lift follow the clips');
assert.ok(/function reset\(\) \{\s*if \(armRest\) armRest\(\);/.test(rs), 'reset clears the lift before the stand measures the feet');
const rg = fs.readFileSync(path.join(__dirname, '../../scratch/office-look3/src/rigged.js'), 'utf8');
assert.ok(/m\.relax\.reset\(\);m\.mixer\.update\(dt\)/.test(rg) && /m\.relax\.lift\(1-seated\)/.test(rg) && /m\.relax\.walk\(/.test(rg) && /m\.relax\.sit\(seated\)/.test(rg), 'the preview uses the same stand and lift as the app');
assert.ok(/m\.mixer\.update\(dt\);if\(!m\.relax\)return;m\.relax\.keep\(m\.mixer\)/.test(rg), 'a held pose keeps its own legs (keep() right after the mixer), or seated people hang through the floor');
console.log('relaxed stand: ok');
