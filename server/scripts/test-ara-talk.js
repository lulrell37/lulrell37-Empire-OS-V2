// node server/scripts/test-ara-talk.js — how A.R.A. talks: the block is in her prompt, and a line she already used never comes twice.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), T = require('../araTalk'), a = (content) => ({ role: 'assistant', content });
const h = [a("Cold morning, you're back in motion. That's what counts."), { role: 'user', content: 'you should eat something before the gym' }, a('[SENT ON YOUR OWN] The meeting is over and done now.')];
assert.strictEqual(T.fresh("Cold morning, and you're back in motion! late start my ass lol", h), 'late start my ass lol');
assert.strictEqual(T.fresh('you should eat something before the gym', h), 'you should eat something before the gym', 'his words are not hers');
assert.strictEqual(T.fresh("Cold morning, you're back in motion.", h), "Cold morning, you're back in motion.", 'never left with nothing');
assert.strictEqual(T.fresh("Cold morning, you're back in motion. And so on we go.", h, 'say that again'), "Cold morning, you're back in motion. And so on we go.");
const facts = [a('Gold is up $400 today and holding.\n- Eggs from the store down the road')], r = 'Gold is up $400 today and holding.\n- Eggs from the store down the road\n\nThat is all of it.'; assert.strictEqual(T.fresh(r, facts), r, 'facts and lists may be said again');
const keep = 'First one here.\n\nSecond: v1.5 at https://x.co/a.b?c, ok?\n1. One\n2. Two'; assert.strictEqual(T.fresh(keep, h), keep, 'nothing else is touched');
assert(/DIRTY JOKES[\s\S]*never forced[\s\S]*never in work you hand him/.test(T.block())); assert(/NOT a soft girl/.test(T.block()) && /lazy[\s\S]*be hard on him/.test(T.block())); const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert(/araTalk'\)\.block\(\)/.test(src) && /araTalk'\)\.fresh\(reply/.test(src) && /araList'\)\.after\(/.test(src));
process.env.ARA_TALK = 'off'; assert.strictEqual(T.block(), ''); console.log('ara talk: all pass'); process.exit(0);
