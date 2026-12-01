const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1/x';
const { shipGo } = require('../workers');
for (const t of ['Push.', 'Do it again. Don\'t come back until it\'s fixed.', 'try again', 'retry', 'Run it again', 'ship them', 'carry on', '[HE IS REPLYING TO x: "y"] do it again'])
  assert(shipGo(t), t);
for (const t of ['What do we have waiting?', 'Is everything ready?', 'Why did it fail?', '', '[SENT ON YOUR OWN, 9 AM] push again', 'Let\'s talk about the lesson', 'tell me again what 7x8 is'])
  assert(!shipGo(t), t);
console.log('ship go ok');
