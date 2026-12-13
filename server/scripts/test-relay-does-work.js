// node server/scripts/test-relay-does-work.js — 2026-11-29: A.R.A. handed S.E.L.E.N.E. the Mark 11:24
// mockup job and she answered "let me proceed" with no tags; relayToPersona accepted that. Now a
// relayed reply that promises work with no tag gets ONE do-it-now round, and her relay toolset
// carries ARTWORK, DESIGN and the Printify tags.
const assert = require('assert');
const ft = require('../followThrough');

assert.ok(ft.promisedWork("I'll promptly generate the mockups. Let me proceed with this now."), 'her real reply');
assert.ok(ft.promisedWork("Let me proceed with this now."));
assert.ok(ft.promisedWork("I'll correct the gpt-image-1 model issue."));
assert.ok(ft.promisedWork('On it.'));
assert.ok(!ft.promisedWork('Want me to generate the mockups?'), 'offer');
assert.ok(!ft.promisedWork('The mockups are done and sent.'), 'report');
assert.ok(!ft.promisedWork('Atlas says gold is up.'), 'report');

// Stub the model before the runtime loads it.
const llm = require('../llm');
const calls = [];
llm.chatAs = async (api, model, sys, messages) => {
  calls.push({ sys, last: messages[messages.length - 1].content });
  if (calls.length === 1) return "I'll promptly generate the mockups… Let me proceed with this now.";
  return 'Making it. [ARTWORK: mountain scene, Mark 11:24, portrait 1024x1536]';
};
const rt = require('../personaRuntime');

const tools = rt.genericTools('selene');
for (const t of ['[ARTWORK', '[DESIGN', '[PRINTIFY_PRODUCT', '[PRINTIFY_CATALOG']) assert.ok(tools.includes(t), `selene's toolset lists ${t}`);

(async () => {
  const sink = { notes: [], warnings: [], confirms: [], media: [], relayed: new Set() };
  const out = await Promise.race([
    rt.relayToPersona('selene', 'Make the Mark 11:24 mountain artwork and Printify mockups', { from: 'ara', sink }),
    new Promise((_, r) => setTimeout(() => r(new Error('relay timed out (db?)')), 20000)),
  ]);
  assert.ok(calls.length >= 2, `do-it-now round ran (calls: ${calls.length})`);
  assert.ok(calls[1].last.includes('NOTHING was done'), 'second call is the do-it-now round');
  assert.ok(calls.length <= 3, 'never more than one extra round');
  assert.ok(sink.media.some((m) => m.name === 'ARTWORK'), 'artwork reaches the sink for his bot');
  console.log('relay does work: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

// worker #123: present-progressive "doing it now" lines with no tag count as promised work
{
  const ft = require('../followThrough');
  const yes = ['Pulling print providers for the phone case blueprints (268, 269) right now so I can upload.', 'Got the return policy ID: 1489656956809. Running the create now with that.', 'Pulling the taxonomy for phone cases.'];
  const no = ['Pulling that up would take a while, so here is the answer.', 'Shop Manager → Listings → Drafts.', 'Want me to run it now?'];
  for (const t of yes) if (!ft.promisedWork(t)) { console.error('FAIL should be promised work:', t); process.exit(1); }
  for (const t of no) if (ft.promisedWork(t)) { console.error('FAIL should not be promised work:', t); process.exit(1); }
  console.log('present-progressive promises ok');
}
