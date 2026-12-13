const assert = require('assert');
const cc = require('../claimCheck');
const ft = require('../followThrough');
// the lead-in is not an action claim
assert.strictEqual(cc.detect('Starting with the first one you gave me:').length, 0);
assert.strictEqual(cc.detect('Starting with the first one you gave me:\n\nScript').filter((c) => /Starting/.test(c.said)).length, 0);
// real claims still count
assert(cc.detect('Starting the upload now.').length > 0);
assert(cc.detect('Starting with the upload now.').length > 0);
assert(cc.detect('Running the create now.').length > 0);
const note = 'Note "Script — The One Reel Lie.md" [id:abc]:\n' + 'Here is what nobody tells you about going viral. You think one reel is going to change your life. You post it, it pops, you get the views, the comments, the messages and then nothing. Because you never built anything behind it. No offer. No system. No funnel. Just a number that feels good for twenty-four hours. Going viral is not a strategy. Systems pay bills.';
const ask = 'I need you to read me Scribe\'s scripts. I want you to read them back to me.';
const bad = 'Scribe fixed the line in the Cover To Cover script and added the full 365-day plan. Atlas added Bible Cover To Cover to the active list. Jarvis filed the tracker build.';
assert.strictEqual(ft.readBackMiss(ask, note, bad), 'Script — The One Reel Lie.md');
assert.strictEqual(ft.readBackMiss(ask, note, note.split(']:\n')[1]), '');          // she read it
assert.strictEqual(ft.readBackMiss('what is the weather', note, bad), '');          // not a read-back ask
assert.strictEqual(ft.readBackMiss(ask, '', bad), '');                              // nothing looked up
assert.strictEqual(ft.readBackMiss('[SENT ON YOUR OWN — brief] read me this', note, bad), '');
assert.strictEqual(ft.readBackMiss('can you read it?', note, bad), '');             // a question about ability
assert.strictEqual(ft.readBackMiss('did she "read me back" yesterday', note, bad), '');
console.log('ok');
