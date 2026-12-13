// node server/scripts/test-engine-looks-count.js — 2026-12-11 claim fix (#383): J.A.R.V.I.S.'s engine reads files itself (Read/Grep, no tag),
// so "I checked where my videos get uploaded" was flagged as an empty claim. Its own tool calls now count as a check receipt;
// they never back a write claim ("I've sent it").
const Module = require('module');
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const S = { engine: [], plain: [], tools: 0, script: [] };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  if (req === './jarvisEngine') return { enabled: () => true, current: () => null, turn: async (t, o) => { S.engine.push(t); for (let i = 0; i < S.tools; i++) o && o.onTool && o.onTool({ type: 'tool_use', name: 'Read' }); return S.script[0] || 'ok'; } };
  if (req === './workers') {
    const real = load.call(this, req, parent, ...rest);
    return new Proxy(real, { get: (t, k) => k === 'list' ? async () => [] : k === 'start' ? async () => ({ id: '90' }) : t[k] });
  }
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => k === 'chatAs' ? async () => { S.plain.push(1); return 'plain reply'; } : k === 'claudeText' ? async () => 'YES' : t[k] });
  return m;
};
const rt = require('../personaRuntime');
const turn = (text) => rt.runPersonaTurn('jarvis', text, async () => {}, {});
(async () => {
  const CHECK = 'Clip two is the second preview. I checked where my finished videos get uploaded, and nothing from this test is there.';
  // 1. engine looked itself -> no claim round, no warning
  S.engine = []; S.plain = []; S.tools = 3; S.script = [CHECK];
  let r = await turn('So, it said waiting on clip two recording. What is that?');
  assert.strictEqual(S.engine.length + S.plain.length, 1, 'no extra round when the engine really looked');
  assert.ok(!/did NOT happen|did not happen/i.test(String(r.footer || '') + String(r.text || '')), 'no warning');
  // 2. engine made no tool calls -> still an empty claim (round runs)
  S.engine = []; S.plain = []; S.tools = 0; S.script = [CHECK];
  await turn('Where do the clip two recordings go when they finish up?');
  assert.ok(S.engine.length + S.plain.length >= 2, 'a check claimed with no tool call behind it still gets a round');
  // 3. tool calls never back a write claim
  S.engine = []; S.plain = []; S.tools = 3; S.script = ["I've sent it to S.E.L.E.N.E."];
  await turn('tell selene hi');
  assert.ok(S.engine.length + S.plain.length >= 2, 'a write/hand-off claim is not covered by reads');
  console.log('engine looks count: ok');
})().catch((e) => { console.error(e); process.exit(1); });
