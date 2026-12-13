// Test helper (not a test): stands in for the intent model (server/intentJudge.js) with a per-spot answer table, so the
// tests run with no network. `install({ 'go gate': { 'All four.': 'YES' }, 'talon switch': (msg) => '{"intent":"on"}' })`.
// A message the table doesn't list gets `fallbackLabel` (default NO; JSON "other" for the T.A.L.O.N. switch) and is
// recorded in `unknown` so a test can check it listed every case. `down = true` makes every call fail (model unavailable).
const J = require('../intentJudge');

function messageOf(user) {
  const s = String(user || '');
  let m = s.match(/His message:\n"""([\s\S]*?)"""/) || s.match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || s.match(/His message:\n([\s\S]*)$/);
  return m ? m[1].trim() : s.trim();
}

function install(table = {}, { fallbackLabel = 'NO' } = {}) {
  const state = { calls: [], unknown: [], down: false };
  J._setAsk(async (system, user, { spot }) => {
    const msg = messageOf(user);
    state.calls.push({ spot, msg, user, system });
    if (state.down) throw new Error('model unavailable (test)');
    const t = table[spot];
    let out = typeof t === 'function' ? t(msg, user) : t && Object.prototype.hasOwnProperty.call(t, msg) ? t[msg] : t && t['*'] !== undefined ? t['*'] : undefined; // '*' = that spot's answer for anything else
    if (out === undefined) {
      state.unknown.push(`${spot}: ${msg}`);
      out = spot === 'talon switch' ? '{"intent":"other","sure":true}' : fallbackLabel;
    }
    return out;
  });
  return state;
}

module.exports = { install, messageOf };
