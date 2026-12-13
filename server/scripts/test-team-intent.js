// node server/scripts/test-team-intent.js — does he want the team brought in? Judged by meaning, one cheap call (owner, 2026-12-11).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
delete process.env.TEAM_INTENT;
const TI = require('../teamIntent');

(async () => {
  let calls = [];
  let answer = 'NO';
  TI._setDeps({ claudeText: async (sys, msgs, o) => { calls.push({ sys, msgs, o }); if (answer instanceof Error) throw answer; return answer; } });

  // YES only on a clear YES; NO / UNSURE / junk / failure keep it in the chat
  answer = 'YES';
  assert.strictEqual(await TI.wantsTeam({ userText: 'get whoever handles money on this', persona: 'scribe', target: 'atlas' }), true);
  assert.strictEqual(calls.length, 1);
  const c = calls[0];
  assert.strictEqual(c.o.model, 'claude-haiku-5-5'); assert.ok(c.o.maxTokens <= 8); assert.strictEqual(c.o.noGrok, true);
  assert.ok(/S\.C\.R\.I\.B\.E\./.test(c.msgs[0].content) && /A\.T\.L\.A\.S\./.test(c.msgs[0].content), 'the judge knows who is talking and who would be brought in');
  assert.ok(/never particular words/.test(TI.SYSTEM) && /never by itself a request/.test(TI.SYSTEM), 'meaning, and a topic alone is not a yes');
  // cached: the same message, another hand-off in the same reply, costs no second call
  assert.strictEqual(await TI.wantsTeam({ userText: 'get whoever handles money on this', persona: 'scribe', target: 'selene' }), true);
  assert.strictEqual(calls.length, 1, 'one verdict per message');

  for (const a of ['NO', 'UNSURE', 'maybe', '']) {
    answer = a;
    assert.strictEqual(await TI.wantsTeam({ userText: `what should I charge for this? (${a})`, persona: 'scribe', target: 'atlas' }), false, a);
  }
  answer = new Error('rate limited');
  const errs = []; const ce = console.error; console.error = (m) => errs.push(String(m));
  assert.strictEqual(await TI.wantsTeam({ userText: 'bring in the others', persona: 'ara', target: 'sage' }), false, 'failure = no');
  console.error = ce;
  assert.ok(errs.some((e) => /^team intent failed: rate limited/.test(e)), 'logged for the sentinel');

  // bot-sent turns and empty text never call
  calls = [];
  assert.strictEqual(await TI.wantsTeam({ userText: '[SENT ON YOUR OWN — x]', persona: 'ara', target: 'atlas' }), false);
  assert.strictEqual(await TI.wantsTeam({ userText: '  ', persona: 'ara', target: 'atlas' }), false);
  assert.strictEqual(calls.length, 0);
  // a short "yes" after her offer: the judge sees her last reply
  answer = 'YES';
  assert.strictEqual(await TI.wantsTeam({ userText: 'yes do that', persona: 'ara', target: 'atlas', lastReply: 'Want me to ask A.T.L.A.S. for the numbers?' }), true);
  assert.ok(/Want me to ask A\.T\.L\.A\.S\./.test(calls[0].msgs[0].content));
  assert.strictEqual(TI.parse('Yes.'), 'yes'); assert.strictEqual(TI.parse('UNSURE'), 'unsure'); assert.strictEqual(TI.parse('nope'), 'no');
  process.env.TEAM_INTENT = 'off'; calls = [];
  assert.strictEqual(await TI.wantsTeam({ userText: 'get the whole team on it now please', persona: 'ara', target: 'sage' }), false, 'TEAM_INTENT=off');
  assert.strictEqual(calls.length, 0); delete process.env.TEAM_INTENT;

  // the app route: code cases first, then the judge; any failure = no
  const P = require('../personas');
  const shared = fs.readFileSync(path.join(__dirname, '..', 'routes', 'shared.js'), 'utf8');
  assert.ok(/r\.post\('\/team-intent'/.test(shared) && /relayNeedsJudgment/.test(shared) && /wantsTeam/.test(shared));
  const desk = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'sharedDesk.js'), 'utf8');
  assert.ok(/export async function teamIntent/.test(desk) && /catch\{return false;\}/.test(desk), 'app: unreachable = no');
  const cs = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'screens', 'CommandScreen.js'), 'utf8');
  assert.ok(/!relayAllowed\(text,targetId,pid,ask\)&&!\(relayNeedsJudgment\(text,targetId,pid\)&&await teamIntent\(/.test(cs), 'app gate asks only when its code says no');
  // the judge is never asked for BATMAN / DOOM, a persona he didn't pick, or "keep it between us"
  assert.ok(!P.relayNeedsJudgment('what should my strategy be?', 'batman', 'ara'));
  assert.ok(!P.relayNeedsJudgment('Have Sage research it', 'woke', 'ara'));
  assert.ok(!P.relayNeedsJudgment('just you, no one else: what do I charge?', 'atlas', 'scribe'));
  assert.ok(P.relayNeedsJudgment('what do I charge for this?', 'atlas', 'scribe'));
  console.log('team intent: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
