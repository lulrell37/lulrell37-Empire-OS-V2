// A named persona's job isn't auto-relayed to other lanes for ANY persona, not just A.R.A. (worker #370).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { relayAllowed } = require('../personas');

const m = 'Have Scribe write a caption about our money budget and pricing for the launch.';
// blocked: he named Scribe; the money words brush Atlas's / Talon's lanes only via the relay text or loosely
assert.ok(!relayAllowed(m, 'talon', 'scribe', 'check the trade and market'), 'talon blocked via relay text');
assert.ok(!relayAllowed('Scribe, write the intro. Add a line about the gold trade.', 'atlas', 'scribe', 'revenue and budget numbers'), 'atlas blocked via relay text');
assert.ok(!relayAllowed(m, 'talon', 'sage', 'trade the market'), 'other senders too');
// the named persona still gets it
assert.ok(relayAllowed(m, 'scribe', 'jarvis', 'write it'), 'named persona gets it');
// his own words touch the lane: allowed
assert.ok(relayAllowed('Have Scribe write a post about my revenue and budget', 'atlas', 'scribe', 'x'), 'his words touch atlas lane');
// explicit hand-off / team asks: allowed
assert.ok(relayAllowed('Scribe, write it and loop in Atlas on the budget', 'atlas', 'scribe', 'x'), 'loop in');
assert.ok(relayAllowed('Scribe, write it, then ask Atlas for the numbers', 'atlas', 'scribe', 'x'), 'naming the target');
assert.ok(relayAllowed('have the team weigh in, scribe starts', 'atlas', 'scribe', 'budget'), 'whole team');
// no one named: unchanged lane routing
assert.ok(relayAllowed('how is it going', 'rogue', 'scribe', 'cut the clips'), 'no name, lane via relay text');
// relays to A.R.A. (calendar/email) not blocked by a named other persona
assert.ok(relayAllowed('Have Scribe write the invite and put it on my calendar', 'ara', 'scribe', 'calendar event'), 'ara target unaffected');
// A.R.A. sender behaviour unchanged
assert.ok(!relayAllowed('Have Sage research phones. Tell her I need to be mobile.', 'woke', 'ara', 'x'), 'ara path still blocks');

// mirror in the app copy
const norm = (s) => s.replace(/\s+/g, '');
const app = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'personas', 'personas.js'), 'utf8');
assert.ok(norm(app).includes(norm("if(araExtraRelay(said,id)&&!HANDOFF_ASK.test(said))return false;")), 'app mirror has the guard');
console.log('universal named-persona relay guard: all checks passed');
