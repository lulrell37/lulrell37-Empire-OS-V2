// "…phones handle that look well when it's done right" is a description, not an empty claim (2026-12-11, J.A.R.V.I.S.).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const real = "Our office is built from plain boxes and flat colours, while his uses proper 3D models, real materials and good lighting, and phones handle that look well when it's done right.\n\nHere's how I'd get us there:\n1. **Lighting worked out ahead of time.** The light and shadows are calculated once and saved into the models.\nNothing has started, sir.";
assert.strictEqual(detect(real, { jobs: true }).length, 0, 'description is not a claim');
for (const t of ['Phones handle it well if it\'s done properly.', 'It looks good once it\'s built, sir.', 'That works when it\'s done right.', 'Make sure it\'s done right.'])
  assert.strictEqual(detect(t).length, 0, 'not a claim: ' + t);
// Real claims, including ones next to a subordinate clause, still count.
for (const t of ["I've saved the note.", 'The note is saved.', "Done, saved it, and it's all in place.", "If it's raining, I've saved the note.", "I've sent it when it's ready.", 'The email is sent.', "It's done.", 'Done.'])
  assert.ok(detect(t).length > 0, 'still a claim: ' + t);
console.log('ok claim subordinate');
