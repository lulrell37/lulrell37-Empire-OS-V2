// Nightly review 2026-12-07: venture trigger reads intent, pinned rules, contradictory report status.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { detectVenture } = require('../personas');
const no = (t) => assert.strictEqual(detectVenture(t), false, 'must not fire: ' + t);
const yes = (t) => assert.strictEqual(detectVenture(t), true, 'should fire: ' + t);
no('J.A.R.V.I.S., why are we starting a new venture? It\'s not what I told you to do at all.');
no('Nowhere did I say start a new business, start a new venture.');
no("I didn't even tell you to start a new business. I asked a question.");
no('Do you know what the blueprint is? Should I start a new business?');
yes('I want to start a dog-walking business.');
yes('Okay. I want to start a podcast, and it is not about money.');
yes('We talked. Now I want to start a new YouTube channel.');
// mirrored copy in the app has the same logic
const grab = (f) => { const s = fs.readFileSync(path.join(__dirname, f), 'utf8'); const i = s.indexOf('const VENTURE_HEDGE'); return s.slice(i, s.indexOf('function detectVenture', i)).replace(/export /g, ''); };
assert.strictEqual(grab('../personas.js'), grab('../../src/personas/personas.js'), 'venture helpers drifted');
// report status
const W = require('../workers');
assert.strictEqual(W.contradictory('DONE — integration FAILED but it is live'), true);
assert.strictEqual(W.contradictory('DONE\nFixed the failed test'), false);
assert.strictEqual(W.codeStatus({ status: 'done', result: 'DONE — check FAILED, live' }).partial, true);
assert.notStrictEqual(W.codeStatus({ status: 'done', result: 'DONE\nall good' }).partial, true);
// pinned rules
const { PINNED } = require('../ownerProfile');
for (const k of ['never on a word like start', 'every other question he asked', 'two meanings', 'the complete set', 'No pet names', 'WORKER_STATUS', 'one status that matches', 'filmable']) assert.ok(PINNED.some((l) => l.includes(k)), 'pinned: ' + k);
console.log('ok');
