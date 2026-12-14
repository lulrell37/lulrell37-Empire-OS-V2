// The personas' MEMORY line follows the memory engine actually in use (owner, 2026-12-13: "Why are
// you talking about your memory is offline because Mem0 hit its limit? The memory is on the server").
// node server/scripts/test-memory-line-engine.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
process.env.MEM0_API_KEY = 'test';
const { memoryLine } = require('../personaRuntime');
const mem0 = require('../mem0');
const ms = require('../memoryStore');

const mem0Down = { configured: true, ok: false, error: 'Mem0 monthly limit hit' };
const mem0Up = { configured: true, ok: true };
const serverOk = { ok: true, error: '' };
const serverNever = { ok: null, error: '' };
const serverBad = { ok: false, error: 'relation "memories" does not exist' };
const OFFLINE = /offline|MEM0 IS NOT WORKING/;

// 1. Engine server, Mem0 over its limit: no offline line, the server's memory is the memory.
for (const sh of [serverOk, serverNever]) {
  const l = memoryLine('server', sh, mem0Down);
  assert(!/MEM0 IS NOT WORKING/.test(l), 'server engine must not say Mem0 is not working');
  assert(!/tell him plainly your long-term memory is offline/.test(l), 'server engine must not tell him memory is offline');
  assert(/server's own memory/.test(l) && /\[MEMORY_QUERY/.test(l), 'server engine names the server memory and the query tag');
  assert(/never tell him it is/.test(l), 'server engine says Mem0 trouble is not offline');
}
// 2. Engine mem0, Mem0 failing: the warning stays.
const m = memoryLine('mem0', serverNever, mem0Down);
assert(/MEM0 IS NOT WORKING right now \(Mem0 monthly limit hit\)/.test(m) && /long-term memory is offline/.test(m), 'mem0 engine keeps the warning');
// 3. Engine mem0 healthy: no warning.
assert(!OFFLINE.test(memoryLine('mem0', serverNever, mem0Up)), 'healthy mem0: no warning');
// 4. Engine server, server memory failing: says the server memory failed, never "offline because Mem0".
const sb = memoryLine('server', serverBad, mem0Up);
assert(/SERVER'S MEMORY HAD AN ERROR/.test(sb) && sb.includes('relation "memories" does not exist'), 'server failure is reported');
assert(/fell back to Mem0/.test(sb), 'with Mem0 up the read fell back to it');
assert(!/MEM0 IS NOT WORKING/.test(sb), 'no Mem0 line on the server engine');
const sb2 = memoryLine('server', serverBad, mem0Down);
assert(!/fell back to Mem0/.test(sb2) && !/MEM0 IS NOT WORKING/.test(sb2), 'Mem0 down too: no fell-back claim, still no Mem0 line');
// 5. Engine not read yet: never a flat "offline", but trouble is mentioned.
const u = memoryLine(null, serverNever, mem0Down);
assert(!/long-term memory is offline/.test(u) && /reported trouble/.test(u), 'unknown engine: trouble, not offline');
assert(!/trouble/.test(memoryLine(null, serverOk, mem0Up)), 'unknown engine, all well: clean');
// Every line closes its bracket.
for (const l of [m, sb, sb2, u, memoryLine('server', serverOk, mem0Down)]) assert(l.startsWith('[') && l.endsWith(']'), 'bracketed');

(async () => {
  // 6. Default arguments: the cached engine from memoryStore and the live health trackers.
  ms._set({ getSetting: async (k) => (k === 'memory_engine' ? 'server' : null) });
  assert.strictEqual(ms.engineNow(), null, 'not read yet');
  assert.strictEqual(await ms.engine(), 'server');
  assert.strictEqual(ms.engineNow(), 'server', 'engineNow returns the last read');
  global.fetch = async () => ({ ok: false, status: 429, text: async () => 'Monthly retrieval limit reached' });
  const warn = console.warn; console.warn = () => {};
  await mem0.apiSearch('ara', 'gold');
  console.warn = warn;
  assert.strictEqual(mem0.mem0Health().ok, false, 'Mem0 is reported down');
  const live = memoryLine();
  assert(!/MEM0 IS NOT WORKING|long-term memory is offline/.test(live), 'live: server engine with Mem0 at its limit gives no offline line');
  // The server memory's own read is tracked by mem0Search's server path.
  mem0._serverNote(false, 'db down');
  assert(/db down/.test(memoryLine()), 'live: a server memory failure shows');
  mem0._serverNote(true);
  assert(!/HAD AN ERROR/.test(memoryLine()), 'live: a later good read clears it');
  // A database blip keeps the engine last read instead of flipping to Mem0.
  const deps = { getSetting: async (k) => (k === 'memory_engine' ? 'server' : null) };
  ms._set(deps);
  assert.strictEqual(await ms.engine(), 'server');
  deps.getSetting = async () => { throw new Error('db down'); };
  const realNow = Date.now; Date.now = () => realNow() + 60000; // past the 30 s cache
  assert.strictEqual(await ms.engine(), 'server', 'db blip keeps the last engine');
  Date.now = realNow;
  ms._set({ getSetting: async () => { throw new Error('db down'); } });
  assert.strictEqual(await ms.engine(), 'mem0', 'never read + db down = the old default');
  ms._set({ getSetting: async () => 'mem0' });
  await ms.engine();
  assert(/MEM0 IS NOT WORKING/.test(memoryLine()), 'live: mem0 engine keeps the warning');

  // 7. The turn reads the engine before building the prompt, and no other place reports Mem0 as memory being offline.
  const src = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert(/require\('\.\/memoryStore'\)\.engine\(\)\.catch/.test(src), 'runPersonaTurn must read the engine');
  const dir = path.join(__dirname, '..');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    if (f === 'personaRuntime.js') continue;
    assert(!/long-term memory is offline/.test(t), `${f} tells a persona memory is offline outside memoryLine`);
  }
  console.log('memory line engine: ok');
})().catch((e) => { console.error(e); process.exit(1); });
