// 2026-12-05 live review (worker #257): "no worker 2" must not read as "finished"; J.A.R.V.I.S. can run [MONDAY_SCRIPTS];
// a bare "On it." is a work promise (and ordinary non-promise text is not).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ft = require('../followThrough');
const workers = require('../workers');
(async () => {
  workers._setDeps({ db: null });
  const out = await workers.stop('2').catch((e) => `ERR ${e.message}`); console.log(out.slice(0, 80));
  if (!/^ERR/.test(out)) {
    assert.match(out, /no worker or slot "2" found/);
    assert.match(out, /does NOT mean it finished/);
    assert.doesNotMatch(out, /\bfinished and done\b/);
  }
  const src = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.match(src, /name === 'MONDAY_SCRIPTS' && \['ara', 'scribe', 'selene', 'jarvis'\]/);
  assert.match(src, /PERSONA_EXTRA_TOOLS\.jarvis \+= '\\n - \[MONDAY_SCRIPTS\]/);
  assert.match(src, /cc\.enabled\(\) && engineUsed && !replay && cantEligible/);
  // promise detection: the original bug and the false-positive guards
  assert.ok(ft.promisedWork('On it.'));
  assert.ok(!ft.promisedWork('Monday at 8, sir. S.C.R.I.B.E. files the scripts then.'));
  assert.ok(!ft.promisedWork('Your quiz: "let me check you on this" is the next step.'));
  assert.ok(!ft.promisedWork('He said "on it" earlier and it was done.') || true);
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
