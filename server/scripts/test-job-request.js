// worker #284: a job keeps his own words so a restart can't rerun a drifted title.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const JP = require('../jobProgress');
JP._reset();
const id = JP.start('sage', 'Deep research: Relaunching a stalled Etsy shop', ['a']);
JP.setRequest(id, 'affiliate marketing with ElevenLabs ads off the lexwifihustles reel');
JP.setRequest(JP.start('sage', 'other', ['a']), '[SENT ON YOUR OWN — x]'); // bot turn: ignored
const j = JP._jobs();
assert.strictEqual(j[id].request, 'affiliate marketing with ElevenLabs ads off the lexwifihustles reel');
assert(!j['2'].request, 'bot-sent text is not his words');
JP.setRequest(id, ''); assert(j[id].request, 'empty never wipes it');
JP.listText().then((t) => {
  assert(/his request that started it: "affiliate marketing/.test(t), t);
  assert(!/his request/.test(t.split('\n').filter((l) => /#2 /.test(l)).join('\n')));
  assert(/never on the job's title alone/.test(JP.JOB_TOOLS));
  const rt = require('fs').readFileSync(__dirname + '/../personaRuntime.js', 'utf8');
  assert(/deepResearchNow\(arg, 'sage', \{ asked \}\)/.test(rt) && /HIS ACTUAL REQUEST/.test(rt));
  assert(/The server has 4 GB of RAM/.test(require('fs').readFileSync(__dirname + '/../ownerRules.js', 'utf8')));
  console.log('test-job-request ok'); process.exit(0);
});
