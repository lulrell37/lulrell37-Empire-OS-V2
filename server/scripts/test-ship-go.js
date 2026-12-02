const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const { shipGo } = require('../workers');
for (const t of ['Push', 'push it please', 'ship it', 'Do it again. Don\'t come back until it\'s fixed', 'J.A.R.V.I.S., these rules are pissing me off. Push, please.', 'try again', 'merge them and go live']) assert(shipGo(t), t);
for (const t of ['', 'should we push?', "don't push yet", 'before we push, check the tests', 'when will it ship?', 'what do we have waiting to push?', 'why did it fail', '[SENT ON YOUR OWN — push]', 'hold on, wait to push']) assert(!shipGo(t), t);
const { PINNED } = require('../ownerProfile');
console.log('ship-go ok', PINNED ? PINNED.length : '');
