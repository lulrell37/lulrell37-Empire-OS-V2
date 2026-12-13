// "Starting with the first one…" is a lead-in to content, not a claim of an action.
const assert = require('assert');
const C = require('../claimCheck');
for (const t of ['Starting with the first one you gave me:', 'Starting from the top, here is the script.', "Starting off, here's the plan.", 'Starting at 7 PM, you are free.', 'Okay, starting with Monday: gym.', "Here's the thing. Starting here:", 'Starting with the first one now:']) {
  assert.strictEqual(C.detect(t).length, 0, `lead-in is not a claim: ${t}`);
}
for (const t of ['Starting the scan now.', "I'm starting the build.", 'Starting it now.', 'Okay, starting the render now.', 'Starting with the upload now.']) {
  assert.ok(C.detect(t).length, `real claim still caught: ${t}`);
}
console.log('claim lead-in: all passed');
