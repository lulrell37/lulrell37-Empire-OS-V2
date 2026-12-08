// A venture keeps his own words: topic rule in every step, resume saved with the words, no other-business folding.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const V = require('../venture');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

(async () => {
  const calls = [];
  const said = 'I want to start an affiliate marketing page with an AI influencer';
  await V.runVenture(said, { asker: 'jarvis', relay: async (id, m) => { calls.push({ id, m }); return id === 'sage' ? 'research\nMONEY: yes' : 'ok'; }, businesses: async () => 'Affiliate' });
  assert.ok(calls.length >= 3);
  for (const c of calls) {
    assert.ok(c.m.includes('affiliate marketing page'), 'his words in every step: ' + c.id);
    assert.ok(/TOPIC RULE/.test(c.m) && /never swap in or fold in another business/i.test(c.m), 'topic rule in every step: ' + c.id);
  }
  assert.ok(/never edit, rename or fold anything into another business/.test(calls.find((c) => c.id === 'atlas').m));
  // the same for a persona other than A.R.A. asking, and a different topic (no hard-coded topic)
  const c2 = [];
  await V.runVenture('start a car detailing business', { asker: 'ara', relay: async (id, m) => { c2.push(m); return 'MONEY: no'; } });
  assert.ok(c2.every((m) => m.includes('car detailing') && !/affiliate/i.test(m)));
  // restart: the job saves his words and the boot resumer exists
  assert.ok(/kind: 'venture', args: \{ text: text\.slice/.test(src('personaRuntime.js')), 'job saves a resume');
  assert.ok(/venture: \(a\) =>/.test(src('jobProgress.js')), 'RESUMERS.venture');
  assert.strictEqual(typeof require('../personaRuntime').resumeVenture, 'function');
  console.log('venture topic tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
