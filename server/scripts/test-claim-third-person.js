const assert = require('assert');
const { detect } = require('../claimCheck');
const no = ["Stephanie already confirmed it, so yes — we're good on the drill. Don't drag it out next time.", 'Talon just sent the update, so you are covered.', 'He already saved it earlier.'];
for (const t of no) assert.strictEqual(detect(t).length, 0, t);
const yes = ["I already sent it to Stephanie.", "Done, and already saved.", "Okay, just sent it over.", "I've saved the note."];
for (const t of yes) assert.ok(detect(t).length > 0, t);
console.log('claim third person ok');
