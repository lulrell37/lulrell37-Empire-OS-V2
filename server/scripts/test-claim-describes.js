// A sentence that DESCRIBES something ("it's built on reposting clips") is not a claim that the persona built it.
const assert = require('assert');
const { detect } = require('../claimCheck');
const names = ['ara', 'A.R.A.'];
const no = [
  "**The problem — the reel's actual method doesn't survive:** it's built on reposting other people's \"made me buy it\" clips, and Instagram's April 2026 rule strips reach.",
  "The offer is built around a monthly fee.",
  "Her plan was made of three steps.",
  "That's built on top of Instagram's own program.",
  "The rule is set by Instagram, not by creators.",
];
for (const t of no) assert.strictEqual(detect(t, { names }).length, 0, 'false positive: ' + t);
const yes = ["It's built.", "I've built the page.", "Everything's saved now.", "It's all sent.", "That's made now."];
for (const t of yes) assert.ok(detect(t, { names }).length > 0, 'missed real claim: ' + t);
console.log('claim describes ok');
