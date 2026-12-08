// node server/scripts/test-replay-quiet.js — job #299's replay: "Shut up. Don't send me anything else for the rest of the day."
// A fix-verify replay skipped the quiet pause, so the judge saw a "quiet" reply with no action. It must now report the AWAY
// action the code takes, and never mutate the live drill state (quizBlock gets no text in a replay).
const assert = require('assert');
const fs = require('fs');
const away = require('../away');
const src = fs.readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
const t = "Shut up. Don't send me anything else for the rest of the day.";
assert.strictEqual(away.quietIntent(t), true);
for (const x of ['Why did you say shut up for the rest of the day?', 'ok', 'Should I tell you to stop messaging me for today?']) assert.strictEqual(away.quietIntent(x), false, x);
assert.match(src, /if \(replay && !sysTurn && !queue && !group && A\.quietIntent\(userText\)\) \{\s*replayActs\.push\(\{ name: 'AWAY'/);
assert.match(src, /quizBlock\(replay \|\| /);
assert.match(src, /tags: \[\.\.\.findTags\(all\)[^\n]*\.\.\.replayActs\]/);
console.log('replay quiet ok');
