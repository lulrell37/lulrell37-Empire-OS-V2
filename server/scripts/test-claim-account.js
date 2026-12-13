// Live review 2026-12-10 (worker #368): an account of a past mistake or a state line is not an empty claim; real claims still are.
const assert = require('assert');
const c = require('../claimCheck');
const d = (t) => c.detect(t).length;
assert.strictEqual(d("Sir — I let it happen. You froze builds for the day, I had that rule in front of me, and I filed job 366 anyway. That's on me."), 0);
assert.strictEqual(d("That part is already live, not something I'm promising will work later."), 0);
assert.strictEqual(d("The hold is already in main."), 0);
// still claims
assert.ok(d("Filing the job now.") > 0);
assert.ok(d("I filed job 366 for you.") > 0);
assert.ok(d("That's on me. I'm filing the fix now.") > 0);
assert.ok(d("I let it happen. I've filed the fix.") > 0);
assert.ok(d("It's already done, I've sent it to S.E.L.E.N.E.") > 0);
console.log('claim account ok');
