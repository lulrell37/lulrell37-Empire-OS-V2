// parseOps: clean JSON, fenced, truncated mid-fact, broken op, empty, garbage.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const { parseOps } = require('../memoryStore');
const warn = console.warn; let warns = 0; console.warn = () => { warns++; };
const clean = '{"ops":[{"op":"add","fact":"He likes tea."},{"op":"remove","id":3}]}';
assert.strictEqual(parseOps(clean).length, 2);
assert.strictEqual(parseOps('```json\n' + clean + '\n```').length, 2);
assert.strictEqual(parseOps('{"ops":[]}').length, 0);
assert.strictEqual(warns, 0);
// cut off mid-fact (token limit): keeps the complete ones
const cut = '{"ops":[{"op":"add","fact":"He has a {brace} in text, \\"quoted\\"."},{"op":"add","fact":"Second."},{"op":"add","fact":"Thi';
const r = parseOps(cut);
assert.deepStrictEqual(r.map((o) => o.fact), ['He has a {brace} in text, "quoted".', 'Second.']);
// missing comma between ops
const nc = '{"ops":[{"op":"add","fact":"A."} {"op":"add","fact":"B."}]}';
assert.strictEqual(parseOps(nc).length, 2);
// unknown ops dropped
assert.strictEqual(parseOps('{"ops":[{"op":"zap"},{"op":"add","fact":"x"}]}').length, 1);
// garbage still throws
assert.throws(() => parseOps('sorry, no'));
assert.throws(() => parseOps('{"foo": nope}'));
console.warn = warn;
console.log('parse-ops ok');
