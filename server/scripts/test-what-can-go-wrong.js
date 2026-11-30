// Every fix-type code worker's task carries WHAT CAN GO WRONG, and the report keeps that section.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const fv = require('../fixVerify');
const MARK = /WHAT CAN GO WRONG \(Mr\. Burrus/;
assert(MARK.test(fv.WHAT_CAN_GO_WRONG));
assert(/false positives/.test(fv.WHAT_CAN_GO_WRONG) && /every persona/.test(fv.WHAT_CAN_GO_WRONG));
// idempotent
const once = fv.withWrongCheck('fix it');
assert(MARK.test(once) && once.startsWith('fix it'));
assert.strictEqual(fv.withWrongCheck(once), once);

// workers.start adds it to code workers only, for every purpose
(async () => {
  // stub settings through the module's own helpers if exposed; else check source wiring
  const src = require('fs').readFileSync(require('path').join(__dirname, '../workers.js'), 'utf8');
  assert(/kind === 'code' \? require\('\.\/fixVerify'\)\.withWrongCheck\(task\)/.test(src), 'start() wraps code tasks');
  const integ = /ask WHAT THE COMBINED CHANGE COULD BREAK|WHAT THE COMBINED CHANGE COULD BREAK/.test(src);
  assert(integ, 'integration task asks what the combined change could break');
  assert(/WHAT CAN GO WRONG section/.test(src), 'integration report asks for the section');
  // tasks built by the other modules go through start(), so they get it; none of them strip it
  for (const f of ['nightlyReview', 'annoyanceReview', 'claimCheck', 'autoFix', 'featureRequests', 'fixVerify']) {
    const t = require('fs').readFileSync(require('path').join(__dirname, `../${f}.js`), 'utf8');
    assert(/startWorker|workers['"]\)\.start|start\(\{/.test(t), `${f} starts workers through start()`);
  }
  // report keeps the section
  const sec = 'WHAT CAN GO WRONG\n- quiz lines ("let me check you"): tested, no flag\n- quoted words: tested\n- relays: not tested';
  const long = `DONE\n${'x'.repeat(5000)}\n\n${sec}\n\nREPLAY: ara | hi | ok`;
  const cut = fv.keepSection(long, 3000);
  assert(cut.length <= 3000 + 5);
  assert(cut.includes('quiz lines') && cut.includes('relays: not tested'));
  assert(!cut.includes('REPLAY:'));
  assert.strictEqual(fv.keepSection('short', 3000), 'short');
  assert.strictEqual(fv.keepSection('a'.repeat(50), 10), 'a'.repeat(10)); // no section: plain cut
  // section already inside the cut is not duplicated
  const early = `DONE\n${sec}\n\n${'y'.repeat(4000)}`;
  const e = fv.keepSection(early, 3000);
  assert.strictEqual(e.split('WHAT CAN GO WRONG').length, 2);
  // a report that lists the section and then ROOT CAUSE keeps only the section
  assert(!/ROOT CAUSE/.test(fv.wrongSection(`${sec}\n\nROOT CAUSE: x`)));
  assert.strictEqual(fv.wrongSection('nothing here'), '');
  console.log('what-can-go-wrong: all ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
