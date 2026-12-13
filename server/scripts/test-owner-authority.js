// Owner, 2026-12-13: "i also want you to add for me to have authority over code. For example the build lock, i set it, yes,
// however if i say build something jarvis can ask am i sure but never deny me because of a rule i put in place".
const assert = require('assert');
const fs = require('fs'), path = require('path');
const prof = fs.readFileSync(path.join(__dirname, '..', 'ownerProfile.js'), 'utf8');
assert.ok(/HIS AUTHORITY OVER HIS OWN RULES/.test(prof), 'the rule is pinned for every persona');
assert.ok(/Never refuse him/.test(prof) && /Are you sure\?/.test(prof), 'may ask, never deny');
assert.ok(/unless he asks for the app change himself/.test(prof), 'his own app ask lifts the APK hold for that change');
const W = require('../workers');
const yesTo = (q) => W.bareYesToHisQuestion('yes', q);
assert.strictEqual(yesTo('Are you sure? You set a build hold on Dec 10.'), false, 'his yes to "are you sure" is a go');
assert.strictEqual(yesTo('You sure you want me to build it with the APK hold on?'), false);
assert.strictEqual(yesTo('Can you resend the link?'), true, 'a yes to a resend question is still not a go');
const src = fs.readFileSync(path.join(__dirname, '..', 'workers.js'), 'utf8');
assert.ok(!/no builds? today/i.test(src.replace(/\/\/[^\n]*/g, '')), 'no build-hold phrase gate in the code');
console.log('owner authority: ok');
