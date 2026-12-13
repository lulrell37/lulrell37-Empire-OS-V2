// A.R.A. in the group answers the teammate who replied, by name (2026-12-07).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const { teammateReplyNote } = require('../personaRuntime');
const grp = { group: true };
const n = teammateReplyNote('ara', 'talon', 'give me the gold read', grp);
assert(/Your reply is to T\.A\.L\.O\.N\./.test(n), 'group, her own ask -> answer them');
assert.strictEqual(teammateReplyNote('ara', 'talon', 'Mr. Burrus asks you: gold?', grp), '', 'his question passed on: unchanged');
assert.strictEqual(teammateReplyNote('ara', 'talon', 'gold read', {}), '', 'not in the group: unchanged');
assert.strictEqual(teammateReplyNote('ara', 'talon', 'gold read', null), '', 'no sink');
for (const p of ['jarvis', 'selene', 'stephanie', 'talon']) assert.strictEqual(teammateReplyNote(p, 'ara', 'x', grp), '', p + ' unchanged');
assert(require('../groupChat').GROUP_FRAME.includes('to THAT teammate'));
console.log('ok');
