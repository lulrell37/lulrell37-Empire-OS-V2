// Mem0 over its free limits (429) pauses that kind of call instead of failing every time (2026-12-12).
const assert = require('assert');
process.env.MEM0_API_KEY = 'test';
let calls = 0;
global.fetch = async () => { calls++; return { ok: false, status: 429, text: async () => 'Monthly retrieval limit reached (1000 of 1000)' }; };
const warn = console.warn; const lines = []; console.warn = (m) => lines.push(String(m));
(async () => {
  const m = require('../mem0');
  assert.deepStrictEqual(await m.apiSearch('ara', 'gold'), []);
  assert.deepStrictEqual(await m.apiSearch('ara', 'gold again'), []);
  assert.deepStrictEqual(await m.apiAll('ara'), []);
  assert.strictEqual(calls, 1, 'one call, then paused');
  assert.strictEqual(lines.filter((l) => /paused until/.test(l)).length, 1, 'one log line');
  m._paused.read = 0; global.fetch = async () => { calls++; return { ok: true, status: 200, json: async () => ({ results: [{ id: 'x', memory: 'he likes gold' }] }) }; };
  assert.strictEqual((await m.apiSearch('ara', 'gold')).length, 1, 'resumes after the pause');
  console.warn = warn; console.log('mem0 pause: ok');
})().catch((e) => { console.warn = warn; console.error(e); process.exit(1); });
