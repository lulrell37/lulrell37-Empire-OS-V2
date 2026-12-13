// node server/scripts/test-nightly-1130.js — nightly review fixes 2026-11-30 (worker #177):
// "continue" is a go, a possibility question starts no worker, bare "Card sent" / "Here you go." are claims.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost:1/x';
const assert = require('assert');
const W = require('../workers');
const C = require('../claimCheck');
const NAMES = ['ara', 'selene', 'A.R.A.', 'S.E.L.E.N.E.'];
(async () => {
  // issue 8
  for (const t of ['That worker that was working on the A.R.A. backup, continue that one.', 'Continue the job', 'carry on', 'keep going', 'continue'])
    assert(W.ownerGo(t), `go: ${t}`);
  for (const t of ['Why did it continue to fail?', 'The server will continue to run', 'what is the continuous build?'])
    assert(!W.ownerGo(t), `not a go: ${t}`);
  // issue 11
  for (const t of ['Um, can we use that blender one in the app instead of the meshy thing?', 'was it possible? can it replace M.E.S.H.I.?', 'Is it possible to use Blender instead of Meshy?'])
    assert(W.possibilityQuestion(t), `possible: ${t}`);
  for (const t of ['Can you build the blender thing?', 'could you fix it?', 'go ahead and build it', 'Can we do it? yes do it', 'Why is it broken?'])
    assert(!W.possibilityQuestion(t), `not possible-q: ${t}`);
  const g = await W.startGate('code | t | task', { asked: 'can it replace Meshy?' });
  assert(g.run === false && !g.confirm && /only asked/.test(g.text));
  // issues 2, 4, 6
  const NONE = C.receiptsOf({});
  const empty = async (t, r = NONE, yes = true) => (await C.audit(t, r, { names: NAMES, classify: async () => yes })).empty;
  assert((await empty('Card sent for adding the photo to draft #4628223731.')).length, 'bare card sent');
  assert(!(await empty('Card sent for adding the photo.', C.receiptsOf({ confirms: 1 }))).length, 'card covered by confirm');
  assert((await empty('Here you go.')).length, 'here you go, nothing sent');
  assert(!(await empty('Here you go.', C.receiptsOf({ media: 3 }))).length, 'here you go with media');
  assert(!(await empty('Here you go.', NONE, false)).length, 'classifier says no');
  assert(!(await empty('Here you go: the nine cases are 1. Snap 2. Tough')).length, 'inline content with colon');
  assert((await empty("I've redirected Worker 1 to the sample photos.")).length, 'redirect claim');
  assert(!(await empty("I've redirected Worker 1.", C.receiptsOf({ tags: ['WORKER_MESSAGE'] }))).length, 'redirect with tag');
  // false positives
  for (const t of ['Photo sent? Let me know.', 'The card will be sent once you say go.', 'Lesson 3 is ready. Let me check you on this piece.', 'Say "Card sent" when done.'])
    assert(!(await empty(t, NONE, false)).length, `no claim: ${t}`);
  // issue 7: A.R.A.'s voice failing tells him
  const loud = require('../loud'); const told = []; loud.tellAra = async (k, x) => { told.push(k + x); };
  const pv = require('../personaVoice');
  const r = await pv.voiceNote('ara', 'hello there', { scripted: true }).catch((e) => ({ err: e }));
  if (r && r.ogg === null) assert(told.length === 1 && /no voice/.test(told[0]), 'ara voice loss alert');
  console.log('ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
