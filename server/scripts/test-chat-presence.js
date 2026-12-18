// A persona's voiced reply plays the first time when he's in its chat (owner, 2026-12-13: "the reply appears in the chat log,
// but I hear nothing until I close and reopen the app"). src/services/chatPresence.js decides; CommandScreen uses it.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

let src = read('src/services/chatPresence.js').replace(/export function /g, 'function ').replace(/export const /g, 'const ');
const ctx = {}; vm.runInNewContext(src + '\nthis.api={presentFor,OPEN_LEVEL}', ctx);
const { presentFor, OPEN_LEVEL } = ctx.api;
const base = { focused: true, mode: 'direct', active: 'ara', view: 'text', level: OPEN_LEVEL, embedOpen: false };

// the bug: the game's Speak side window and a map landmark open with the opening level: must count as present
assert.strictEqual(presentFor({ ...base, embedOpen: true, view: 'text' }, 'ara'), true, 'game side window');
assert.strictEqual(presentFor({ ...base, embedOpen: true, view: 'activity' }, 'ara'), true, 'side window on the activity tab');
assert.strictEqual(presentFor({ ...base, view: 'viz', level: OPEN_LEVEL }, 'ara'), true, 'opened straight into the 3D desk');
assert.strictEqual(presentFor({ ...base, view: 'viz', level: 'orb' }, 'ara'), true, 'old saved level name still counts');
assert.strictEqual(presentFor({ ...base, view: 'text', level: 'office' }, 'ara'), true, 'text chat on screen');
assert.strictEqual(OPEN_LEVEL, 'desk');

// must NOT play: he left, another persona, group mode, office overview in 3D, side window closed (focused false)
assert.strictEqual(presentFor({ ...base, focused: false, embedOpen: true }, 'ara'), false, 'side window closed');
assert.strictEqual(presentFor({ ...base, active: 'jarvis' }, 'ara'), false, 'another persona open');
assert.strictEqual(presentFor({ ...base, mode: 'group' }, 'ara'), false, 'group mode');
assert.strictEqual(presentFor({ ...base, view: 'viz', level: 'office' }, 'ara'), false, '3D office overview, not at a desk');
assert.strictEqual(presentFor(null, 'ara'), false);
assert.strictEqual(presentFor(base, ''), false);

// CommandScreen really uses it, and nothing still sets the dead 'orb' level or checks 'desk' alone
const cs = read('src/screens/CommandScreen.js');
assert.ok(/import\{presentFor,OPEN_LEVEL\}from '\.\.\/services\/chatPresence'/.test(cs), 'CommandScreen imports it');
assert.ok(!/setOrbLevel\('orb'\)/.test(cs), "nothing sets the old 'orb' level");
assert.ok(!/orbLevelRef\.current==='desk'&&activePersonaRef/.test(cs), 'isPresentFor goes through presentFor');
assert.ok(/function isPresentFor\(pid\)\{\s*return presentFor\(/.test(cs), 'isPresentFor = presentFor');
assert.ok(/if\(!presentFor\(\{focused:isFocused,mode,view,level:orbLevel/.test(cs), 'unread catch-up voice uses the same rule');
console.log('ok test-chat-presence');
