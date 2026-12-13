process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const { detect } = require('../claimCheck');
const n = (t, o) => detect(t, o).filter((c) => c.strong).length;
// Must NOT flag: conditional descriptions of planned behavior (2026-12-11, J.A.R.V.I.S.)
for (const t of [
  'If you go quiet partway through the lesson, she starts them once enough time has passed.',
  'Once the lesson is done, she sends the drills.',
  'When you pause them, the pause is saved until midnight.',
  'Unless you say otherwise, it gets passed to A.R.A. each night.',
  'Whenever W.I.R.E. posts, I relay it to W.O.K.E.',
]) assert.strictEqual(n(t), 0, t);
// Must still flag: real done-claims, including after a conditional lead
for (const t of [
  "I've saved the note.",
  "If it helps, I've saved the note now.",
  'Done, it is saved.',
  "If that's right, I've sent it to S.E.L.E.N.E. now.",
]) assert.ok(detect(t).length > 0, t);
console.log('claim conditional lead ok');
