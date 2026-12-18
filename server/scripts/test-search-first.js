// A reply that gives up on information ("I don't have the financing details") or announces a pull with no tag
// gets one search round (owner, 2026-12-02). Run: node server/scripts/test-search-first.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const ft = require('../followThrough');
const yes = [
  "I don't have the financing details.",
  "I don't have the full definitions in the data we pulled.",
  "I don't have that specific list in our talks. What list are you thinking of, or where did it come from?",
  "They'd likely use a fintech platform (e.g., Mercury, Relay).\n\nI don't have the exact current options in the live data, so pulling fresh details now.",
  "That's not in our talks, sir.",
];
const no = [
  "Swap based on the hazard.",
  "I don't have your password, so I need you to type it.",
  "Mr. Burrus said \"I don't have the financing details\" earlier.",
  "I don't have time to cover that today.",
  "Do you have the details?",
  "Here's the list of cartridges.",
  "Let me check you on that: what is 7 x 8?",
];
for (const t of yes) assert(ft.givesUpOnInfo(t), `should fire: ${t}`);
for (const t of no) assert(!ft.givesUpOnInfo(t), `must not fire: ${t}`);
assert(/SEARCH_WEB/.test(ft.SEARCH_ROUND('x')) && !/\bflag\b.*\bsay\b/.test(ft.SEARCH_ROUND('x')));
console.log('search-first ok');
// The do-over must not answer the server's own check (J.A.R.V.I.S., 2026-12-02).
assert(ft.arguesFlag('I checked it, sir, and it\'s nothing that affects A.R.A. The "Google" in that server check is the Gemini AI key.'));
assert(ft.arguesFlag('The do-over answered the check, not you.'));
assert(!ft.arguesFlag('Worker 2 is running the A.R.A. fix, sir.'));
assert(!ft.arguesFlag('Let me check you: what is 6 x 7?'));
const op = require('../ownerProfile');
assert(op.PINNED.some((l) => /before you say you don't have something/.test(l)) && op.PINNED.some((l) => /"Every" or "all" means the complete set/.test(l)));
console.log('flag talk + pinned ok');
