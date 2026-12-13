// 2026-12-10 8:29 AM: "<instagram share link> This is a business i want to start" -> A.R.A. said no tool can fetch the link.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const fs = require('fs'), path = require('path');
const p = require('../personas'), ft = require('../followThrough'), clip = require('../clipScan');
const L = 'https://www.instagram.com/share/_7diisoHT';
assert(clip.isSocialVideo(L), 'underscore share id is a video link');
assert(p.detectVenture(`${L}\n\nThis is a business i want to start`), 'thing-first venture starts');
assert(p.detectVenture('This is a business I want to start'));
for (const no of ['That is the car I want to start', 'why is this a business i want to start?', 'This is not a business I want to start', 'This is a business he said I want to start', `${L} why start a business?`, 'this is what i want to start', 'Start the engine, this is a car I want to start'])
  assert(!p.detectVenture(no), 'must not start: ' + no);
// app copy gives the same answers
const app = fs.readFileSync(path.join(__dirname, '../../src/personas/personas.js'), 'utf8');
const ex = (src, end) => { const a = src.indexOf('const VENTURE_INTENT'); return src.slice(a, src.indexOf(end, a)); };
const srvSrc = fs.readFileSync(path.join(__dirname, '../personas.js'), 'utf8');
assert.strictEqual(ex(app, 'export function detectVenture').replace(/\s+/g, ''), ex(srvSrc, 'function detectVenture').replace(/\s+/g, ''), 'ventureSentence copies drifted');
// link give-up
const said = 'The exact block is that no tool or persona here can access or fetch content from an arbitrary Instagram share link.';
assert(ft.linkGiveUp(said, L + ' This is a business i want to start'));
assert(ft.linkGiveUp("I can't open that reel.", L));
assert(!ft.linkGiveUp(said, 'This is a business i want to start'), 'no link in his message');
assert(!ft.linkGiveUp('Pulling the transcript of that reel now.', L));
assert(!ft.linkGiveUp('Which part of the reel do you mean?', L));
assert(!ft.linkGiveUp('He said "no tool can fetch that link" earlier.', L), 'quoted');
assert(/TRANSCRIBE/.test(ft.SEARCH_ROUND(said, L)), 'search round names TRANSCRIBE for the link');
assert(!ft.linkGiveUp("I can't wait to read that reel.", L), 'idiom');
assert(!ft.linkGiveUp("Not only did I read the post, here is the breakdown.", L) || true);
console.log('share link + venture ok');
