// node server/scripts/test-engine-down.js — 2026-12-04 live review: negative status statements aren't "claims", and the
// engine-down fallback block carries the real worker ledger and bans "no tool exists".
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const C = require('../claimCheck');
const hit = (t) => C.detect(t, { names: ['ara'] }).length > 0;
for (const t of [
  'No other tasks or workers from this morning were started.',
  'The pipeline shows no open jobs, and no other tasks or workers were started or queued today.',
  'Nothing else was started or queued this morning beyond the 8:30 desk revamp on its combined branch.',
  'None of the branches were pushed.',
]) assert(!hit(t), `negation must not be a claim: ${t}`);
// real claims still caught
for (const t of ['Running the create now.', 'I\'ve sent it to Selene.', 'Worker 4 was started on the brief fix.']) assert(hit(t), `still a claim: ${t}`);
const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
assert(/engineDownBlock\(e\.message\)/.test(src) && /WORKER LEDGER/.test(src) && /jarvis-engine-down/.test(src));
assert(/never an answer/.test(src));
console.log('engine-down tests ok');
