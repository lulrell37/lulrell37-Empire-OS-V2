// node server/scripts/test-relay-lanes.js
// Since 2026-12-11 (owner: "a persona no longer pulls teammates in on its own. The conversation stays in that chat unless he
// makes clear he wants the team involved"): a lane keyword never lets a relay through. The code passes only the plain cases
// (he named them, asked for a hand-off or the team, or asked for what only one persona can do); the rest is his meaning
// (relayNeedsJudgment -> server/teamIntent.js). BATMAN and DOOM only when named. The two copies behave the same.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const P = require('../personas');
const { relayAllowed, relayNeedsJudgment } = P;

// lane words alone: no relay (his example from 2026-11-23 used to pull S.A.G.E. and A.T.L.A.S. in)
const said = 'I decided to start new YouTube channels to make money';
assert.ok(!relayAllowed(said, 'sage', 'jarvis'), 'no lane pull-in to S.A.G.E.');
assert.ok(!relayAllowed(said, 'atlas', 'sage'), 'no lane pull-in to A.T.L.A.S.');
assert.ok(relayNeedsJudgment(said, 'sage', 'jarvis'), '...his meaning decides');
assert.ok(!relayAllowed('how is it going', 'rogue', 'jarvis', 'cut the clips from that stream'), 'relay text in a lane is no reason');
assert.ok(!relayAllowed('is the contract fine', 'aisha', 'atlas'), 'a legal topic alone does not bring A.I.S.H.A. in');
assert.ok(!relayAllowed('anything', 'atlas', 'ara'), 'A.R.A. keeps the gate too');
assert.ok(!relayAllowed('', 'atlas', 'jarvis'));

// he asked for them: through
assert.ok(relayAllowed('ask Atlas what I should charge', 'atlas', 'scribe'), 'named');
assert.ok(relayAllowed('what does A.T.L.A.S. think?', 'atlas', 'ara'), 'named with dots');
assert.ok(relayAllowed('run this by the team', 'selene', 'scribe'), 'team ask');
assert.ok(relayAllowed('loop in whoever handles legal', 'aisha', 'ara'), 'hand-off ask');
assert.ok(relayAllowed('have the team weigh in, scribe starts', 'atlas', 'scribe'), 'whole team');
// what only one persona can do
assert.ok(relayAllowed('close the gold trade', 'talon', 'ara'), 'a trade order is T.A.L.O.N.\'s');
assert.ok(relayAllowed('put the meeting on my calendar', 'ara', 'scribe'), 'calendar is A.R.A.\'s');
assert.ok(relayAllowed('', 'ara', 'jarvis', 'Groq emailed a sign-in code, fetch it from his inbox'), 'J.A.R.V.I.S. inside a job: emailed code');
// he named who does it: nobody else
const m = 'Have Sage research how I can drop my phone carrier. Tell her I need to be fully mobile.';
assert.ok(relayAllowed(m, 'sage', 'ara', 'research it'), 'the named persona');
assert.ok(!relayAllowed(m, 'woke', 'ara', 'x') && !relayNeedsJudgment(m, 'woke', 'ara'), 'nobody he didn\'t name, and no model call');
assert.ok(relayAllowed('ask Sage, and get the team\'s take on the cost', 'atlas', 'ara', 'x'), 'a team ask lets more in');
// "keep it between us": never, not even judged
for (const t of ["don't loop anyone in, just tell me", 'keep this between us: what should I charge?', 'no need to ask anyone, you decide'])
  assert.ok(!relayAllowed(t, 'atlas', 'scribe') && !relayNeedsJudgment(t, 'atlas', 'scribe'), t);
// BATMAN and DOOM: only when he names them
for (const id of ['batman', 'doom']) {
  assert.ok(!relayAllowed('what strategy should I use against my competitor?', id, 'ara', 'tactics'), `${id}: no lane`);
  assert.ok(!relayAllowed('get the whole team on this', id, 'ara'), `${id}: not even a team ask`);
  assert.ok(!relayNeedsJudgment('get everyone\'s take', id, 'ara'), `${id}: never judged in`);
  assert.ok(relayAllowed(`ask ${id} what he thinks`, id, 'ara'), `${id}: named`);
}
assert.ok(!P.LANES.batman && !/batman/.test(P.ARA_ROUTE), 'BATMAN is out of the lanes and the routing map');
assert.ok(/BATMAN.*speaks only when/.test(P.rosterLines()) && /DOOM.*speaks only when/.test(P.rosterLines()));

// limits are in code, unchanged; the gate gets the relay text and asks the judge only at the top level
const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
assert.ok(/MAX_RELAY_DEPTH = 3/.test(rt) && /chain\.includes\(id\)/.test(rt), 'depth + chain limits');
assert.ok(/depth === 0 && id !== meant && !relayAllowed\(asked, id, persona, msg\)/.test(rt), 'gate at depth 0 only');
assert.ok(/relayNeedsJudgment\(asked, id, persona\)[\s\S]{0,260}teamIntent'\)\.wantsTeam/.test(rt), 'meaning read only when the code says no');
delete process.env.LANE_CHECK;
assert.ok(!require('../laneCheck').enabled(), 'lane check retired by default');

// the app copy: same LANES, same answers
const app = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'personas', 'personas.js'), 'utf8');
const lanes = (src) => src.slice(src.indexOf('const LANES'), src.indexOf('\n};', src.indexOf('const LANES'))).replace(/\s+/g, '');
assert.strictEqual(lanes(app), lanes(fs.readFileSync(path.join(__dirname, '..', 'personas.js'), 'utf8')), 'LANES drifted');
const noTeam = (src) => /const NO_TEAM ?= ?(\/.*\/);/.exec(src)[1];
assert.strictEqual(noTeam(app), noTeam(fs.readFileSync(path.join(__dirname, '..', 'personas.js'), 'utf8')), 'NO_TEAM drifted');
assert.ok(!P.NO_TEAM.test("i'm not getting anywhere with this, get the team on it"), 'a plain "not" is not a no-team');
const A = (() => {
  let s = app.replace(/^import\{TRADING_KNOWLEDGE\}from '\.\.\/services\/marketStructure';/m, "const TRADING_KNOWLEDGE='';").replace(/^export (const|function|let)/gm, '$1');
  s += '\nmodule.exports={relayAllowed,relayNeedsJudgment,ARA_ROUTE,INITIATIVE};';
  const mod = new Module('app-personas'); mod._compile(s, path.join(__dirname, 'app-personas-virtual.js')); return mod.exports;
})();
const cases = [[said, 'sage', 'jarvis'], ['ask Atlas what I should charge', 'atlas', 'scribe'], ['run this by the team', 'selene', 'scribe'], ['close the gold trade', 'talon', 'ara'],
  ['put the meeting on my calendar', 'ara', 'scribe'], [m, 'woke', 'ara'], [m, 'sage', 'ara'], ["don't loop anyone in, just tell me", 'atlas', 'scribe'],
  ['what strategy should I use?', 'batman', 'ara'], ['ask batman', 'batman', 'ara'], ['ask doom', 'doom', 'jarvis'], ['Tell me about yourself.', 'atlas', 'batman'],
  ['If I wanted to automate this, how would you go about it?', 'jarvis', 'ara'], ['Make the listing for the shop', 'selene', 'ara'], ['', 'ara', 'jarvis'],
  ['jarvis been slow lately', 'jarvis', 'ara'], ['what do you think of doom', 'doom', 'ara'], ['Ara can you tell Jarvis to fix the site', 'jarvis', 'ara'], ['get Sage and Atlas on it', 'atlas', 'ara'], ["don't tell Scribe", 'scribe', 'ara'], ['Atlas', 'atlas', 'scribe']];
for (const [t, id, from] of cases) {
  assert.strictEqual(A.relayAllowed(t, id, from, ''), relayAllowed(t, id, from, ''), `app relayAllowed drifted: ${t} -> ${id}`);
  assert.strictEqual(A.relayNeedsJudgment(t, id, from), relayNeedsJudgment(t, id, from), `app relayNeedsJudgment drifted: ${t} -> ${id}`);
}
// Private chats for every persona (owner, 2026-12-22): talking about a teammate is not asking for them.
for (const from of Object.keys(P.ROSTER)) for (const [t, id, ok] of [
  ['Selene been killing it lately', 'selene', false], ["Sage's research was weak yesterday", 'sage', false], ['I like how Atlas handled the money', 'atlas', false],
  ['did you see what Talon did', 'talon', false], ['I told Scribe that already', 'scribe', false], ['Doom is hilarious', 'doom', false], ['Ara was mad at me today', 'ara', false], ["don't tell Scribe", 'scribe', false],
  ['ask Sage about it', 'sage', true], ['have Selene make the logo', 'selene', true], ['What does Atlas think?', 'atlas', true], ['can you tell Ara to add it to my calendar', 'ara', true],
  [`${P.ROSTER[from].name}, can you ask Scribe to write it`, 'scribe', true], ['ask Doom', 'doom', true], ['close the gold trade, Talon knows which', 'talon', true]]) {
  if (id === from) continue;
  for (const [side, M] of [['server', P], ['app', A]]) assert.strictEqual(M.relayAllowed(t, id, from, ''), ok, `${side}: ${from}: "${t}" -> ${id}`);
  if (!ok && !/don't/.test(t)) assert.ok(relayNeedsJudgment(t, id, from), `${from}: "${t}" is read by meaning`);
}
assert.ok(relayAllowed('', 'ara', 'jarvis', 'Groq emailed a sign-in code, fetch it from his inbox'), 'a job can still get its code');
assert.strictEqual(A.ARA_ROUTE, P.ARA_ROUTE, 'ARA_ROUTE drifted');
assert.strictEqual(A.INITIATIVE, P.INITIATIVE, 'INITIATIVE drifted');
assert.ok(/YOUR CHAT STAYS YOURS/.test(P.INITIATIVE) && !/THE EMPIRE WORKS IN UNISON/.test(P.INITIATIVE), 'INITIATIVE says it');

// ADD_BUSINESS exists server + app (the venture run he taps Yes on still uses it); the new rule is pinned, the old one retired
assert.ok(/case 'ADD_BUSINESS'/.test(fs.readFileSync(path.join(__dirname, '..', 'personaTools.js'), 'utf8')));
assert.ok(/ADD_BUSINESS/.test(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'commandHandler.js'), 'utf8')));
const O = require('../ownerProfile');
assert.ok(O.PINNED.some((l) => /YOUR CHAT STAYS YOURS/.test(l)), 'pinned');
assert.ok(!O.PINNED.some((l) => /works in unison: when a topic/.test(l)), 'old rule unpinned');
assert.ok(!O.normalize('', O.RETIRED[0]).includes('works in unison: when a topic'), 'a stored copy of the old rule is dropped');
// the prompts no longer tell anyone to hand off on a lane
const aiSvc = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'aiService.js'), 'utf8');
for (const [name, src] of [['personaRuntime', rt], ['aiService', aiSvc]]) {
  assert.ok(!/without him naming anyone/.test(src) && !/he never has to name them/.test(src), `${name}: old hand-off text`);
  assert.ok(/YOUR CHAT STAYS YOURS/.test(src) && /you never pull a teammate in on your own/.test(src), `${name}: new text`);
}
console.log('relay lanes: all checks passed');
