// A failed journal write after a filled order is logged and reported, never swallowed,
// and never turned into a false "order rejected". node server/scripts/test-journal-failed.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const tj = require('../tradeJournal');
assert.strictEqual(typeof tj.journalFailed, 'function');
const errs = []; const orig = console.error; console.error = (...a) => errs.push(a.join(' '));
assert.doesNotThrow(() => tj.journalFailed(new Error('db down')));
assert.doesNotThrow(() => tj.journalFailed(undefined));
console.error = orig;
assert(errs[0].includes('trade journal failed') && errs[0].includes('db down'));
// every recordTradeOpen call site must end in .catch(journalFailed) (or be awaited inside its own try for the retired Nasdaq desk)
const files = ['talonAutoTrade', 'talonQuick', 'talonReentry', 'talonRetest', 'talonCommands', 'newsWire'];
for (const f of files) {
  const src = fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8');
  const calls = src.split('recordTradeOpen(').slice(1);
  for (const c of calls) {
    const stmt = c.slice(0, c.indexOf(';'));
    assert(/journalFailed\)?\s*$/.test(stmt) || stmt.includes('.catch(journalFailed'), `${f}: a recordTradeOpen call has no journalFailed handler: ${stmt.slice(-80)}`);
  }
  assert(!/recordTradeOpen\([^;]*\.catch\(\(\) => \{\}\)/s.test(src), `${f}: silent journal swallow`);
}
console.log('PASS test-journal-failed.js');
process.exit(0);
