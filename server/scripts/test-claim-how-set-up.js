// A.R.A., 2026-12-18 6:59 PM ET: explaining why S.C.O.U.T. misses ("She's aimed wrong, and that's on how she was set up, not on
// her.") was flagged as an empty claim and filed a repair. How something was set up / built, or that it was set up wrong, describes
// it; it is no action this turn. Real done-claims next to such a clause still count.
const assert = require('assert');
const { detect } = require('../claimCheck');
const names = ['ara', 'A.R.A.', 'scout', 'S.C.O.U.T.'];
const no = [
  "She's aimed wrong, and that's on how she was set up, not on her.",
  "That's how it was set up.",
  "It was set up wrong.",
  "The bot was built badly.",
  "Her search was set up incorrectly from the start.",
  "That's the way they were built.",
  "That's why it was made like this.",
  "It's not her fault, it's how S.C.O.U.T. was set up.",
  "Here's the way the outreach is set up: she pulls businesses off Google Maps and emails them a site.",
];
for (const t of no) assert.strictEqual(detect(t, { names }).length, 0, 'false positive: ' + t);
const yes = [
  "That's on how she was set up, and I've fixed it now.",
  "It's all set up now.",
  "I've set up the watch.",
  "Everything's built.",
  "It's set up and running.",
  "I've relayed it to S.C.O.U.T. now.",
  "It was set up wrong, so I rebuilt it and it's saved now.",
];
for (const t of yes) assert.ok(detect(t, { names }).length > 0, 'missed real claim: ' + t);
console.log('claim how-set-up ok');
// Dotted names and "Mr." don't cut a sentence in half; a real new sentence after one still splits.
assert.ok(detect("Nothing ran for A.R.A. I've saved the note now.", { names }).length >= 1, "acronym then new sentence");
assert.strictEqual(detect("Mr. Burrus was told about it.", { names }).filter((c) => c.strong).length <= 1, true);
console.log('claim split ok');
