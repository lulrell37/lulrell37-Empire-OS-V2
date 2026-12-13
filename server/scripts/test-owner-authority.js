// Owner, 2026-12-13: "i also want you to add for me to have authority over code. For example the build lock, i set it, yes,
// however if i say build something jarvis can ask am i sure but never deny me because of a rule i put in place".
const assert = require('assert');
const fs = require('fs'), path = require('path');
const prof = fs.readFileSync(path.join(__dirname, '..', 'ownerProfile.js'), 'utf8');
assert.ok(/HIS AUTHORITY OVER HIS OWN RULES/.test(prof), 'the rule is pinned for every persona');
assert.ok(/Never refuse him/.test(prof) && /Are you sure\?/.test(prof), 'may ask, never deny');
assert.ok(/unless he asks for the app change himself/.test(prof), 'his own app ask lifts the APK hold for that change');
const W = require('../workers');
// Since 2026-12-11 a bare yes is read by meaning (W.intentVerdict); the judgment is told a yes to "are you sure" is a go
// and a yes to a resend question is not.
assert.ok(/"Are you sure\?"[^\n]*IS a go: his rules never overrule him/.test(W.INTENT_SYSTEM), 'a yes to "are you sure" is a go');
assert.ok(/ANSWERED — a bare yes[^\n]*resend a link/.test(W.INTENT_SYSTEM), 'a yes to a resend question is still not a go');
const src = fs.readFileSync(path.join(__dirname, '..', 'workers.js'), 'utf8');
assert.ok(!/no builds? today/i.test(src.replace(/\/\/[^\n]*/g, '')), 'no build-hold phrase gate in the code');
console.log('owner authority: ok');
