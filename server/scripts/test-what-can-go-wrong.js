// Every fix-type code worker's task carries WHAT CAN GO WRONG, and the report keeps that section.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const fv = require('../fixVerify');
const MARK = /WHAT CAN GO WRONG \(Mr\. Burrus/;
assert(MARK.test(fv.WHAT_CAN_GO_WRONG));
assert(/false-positive/.test(fv.WHAT_CAN_GO_WRONG) && /every persona/.test(fv.WHAT_CAN_GO_WRONG));
// 2026-12-07: fix until nothing is left, not just list
const W = fv.WHAT_CAN_GO_WRONG;
assert(/don't just tell me what can go wrong/.test(W));
assert(/FIXED in code and covered by a test/.test(W) && /false-positive/.test(W));
assert(/run the what-can-go-wrong pass again/.test(W) && /nothing new/.test(W));
assert.strictEqual(fv.MAX_WRONG_ROUNDS, 4);
assert(/At most 4 rounds/.test(W) && /PARTLY DONE/.test(W), 'round cap and PARTLY DONE');
assert(/trading, money or auth/.test(W) && /NEEDS YOUR OK/.test(W) && /outside the code/.test(W));
assert(/may not report DONE while one exists/.test(W));
assert(/FIXED \(<what you did>; test: <test name>\)/.test(W) && /Rounds run: N/.test(W));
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
  assert(/up to 4 rounds, until a pass finds nothing new/.test(src) && /NEEDS YOUR OK with the reason/.test(src), 'integration task: fix until clean');
  assert(/max 4 rounds/.test(require('fs').readFileSync(require('path').join(__dirname, '../gapAudit.js'), 'utf8')), 'gap audit task: fix until clean');
  // every purpose gets it through start(): the wrap does not depend on purpose
  assert(!/purpose[^\n]{0,60}withWrongCheck|withWrongCheck[^\n]{0,60}purpose/.test(src), 'wrap is not purpose-gated');
  for (const p of ['review', 'annoyance', 'claimfix', 'feature', 'fixverify', 'rebase', 'integration', 'gapaudit']) assert(/WHAT CAN GO WRONG \(Mr\. Burrus/.test(fv.withWrongCheck('task for ' + p)), p);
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
  // new report format: risk first, marker at the end; the section survives wrongSection / keepSection
  const nsec = 'WHAT CAN GO WRONG\n- quiz lines flagged as promises — FIXED (QUIZ skip; test: test-follow-through)\n- FIXED-looking text in a quote — FIXED (stripQuoted; test: test-claim-check)\n- Tests of the live feed — NEEDS YOUR OK (trading logic)\nRounds run: 2; the final round found nothing new.';
  const nlong = `DONE\n${'x'.repeat(5000)}\n\n${nsec}\n\nREPLAY: ara | hi | ok`;
  assert.strictEqual(fv.wrongSection(nlong), nsec);
  const ncut = fv.keepSection(nlong, 3000, 2000);
  assert(ncut.includes('Rounds run: 2') && ncut.includes('NEEDS YOUR OK (trading logic)') && !ncut.includes('REPLAY:'));
  assert.strictEqual(fv.wrongSection(`${nsec}\n\nROOT CAUSE: x`), nsec);
  assert.strictEqual(fv.wrongSection(`${nsec}\nFIXED: other`), nsec); // a real heading still ends it
  assert.strictEqual(fv.wrongSection(nsec), nsec); // section at the very end
  console.log('what-can-go-wrong: all ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
