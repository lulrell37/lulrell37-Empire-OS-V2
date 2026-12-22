// A scheduled loop that doesn't run is never silent (owner, 2026-12-04, after his morning
// brief didn't arrive because its desk was switched off and nothing said so; standing rule
// since 2026-11-22: nothing stops quietly).
//
// `schedule` (index.js) and W.I.R.E.'s desk fan-out call `skipped(key, reason)` whenever a run
// is skipped because the switch is off or he told that persona he's busy. Each skip is counted
// in memory and saved to `app_settings.cron_skips` (once per key per ET day or when the reason
// changes, so a per-minute loop never writes every minute). The sentinel reads `findings()`:
// a loop still switched off that has skipped runs is reported to him (once a day when it was
// his own off, every 12 h when something else switched it off), and a loop that didn't start
// at boot for a missing setting (`notScheduled`) is reported too. `summary()` is what
// [SWITCHES] appends, so "why didn't X come?" has an answer. node server/scripts/test-cron-watch.js.
const { getSetting, setSetting } = require('./syncStore');

const DAY = 86400000;
const mem = new Map();          // key -> { reason, first, last, count, saved }
const notStarted = new Map();   // key -> why
let deps = null;
const d = () => deps || { getSetting, setSetting };

const etDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));

async function skipped(key, reason, now = Date.now()) {
  try {
    const prev = mem.get(key);
    const cur = prev && prev.reason === reason ? prev : { reason, first: now, count: 0, saved: '' };
    cur.last = now; cur.count += 1;
    mem.set(key, cur);
    const stamp = `${etDay(now)}|${reason}`;
    if (cur.saved === stamp) return cur;
    cur.saved = stamp;
    let all = {};
    try { all = JSON.parse(await d().getSetting('cron_skips', '{}')) || {}; } catch { all = {}; }
    const old = all[key] && all[key].reason === reason ? all[key] : null;
    all[key] = { reason, first: old ? old.first : cur.first, last: now, count: (old ? old.count : 0) + cur.count };
    cur.count = 0; // what's counted so far is saved
    await d().setSetting('cron_skips', JSON.stringify(all));
    return cur;
  } catch (e) {
    console.error(`cron watch failed: couldn't record a skipped run of ${key}: ${e.message}`);
    return null;
  }
}

function notScheduled(key, why) { notStarted.set(key, String(why)); console.warn(`cron watch: ${key} not scheduled: ${why}`); }

async function load() { try { return JSON.parse(await d().getSetting('cron_skips', '{}')) || {}; } catch { return {}; } }

const when = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// For the sentinel: loops still off with recent skips, and loops that never started.
async function findings(now = Date.now(), isOn) {
  const out = [];
  const sw = isOn ? { isOn } : require('./switches');
  const all = await load();
  for (const [key, s] of Object.entries(all)) {
    if (s.reason !== 'switch' || now - s.last > 36 * 3600e3) continue;
    let on = true;
    try { on = await sw.isOn(key); } catch { /* unreadable: assume on */ }
    if (on) continue;
    // T.A.L.O.N. is switched off and this only follows him: his own order, not something to be reminded of every day.
    if (!isOn && sw.TALON_FOLLOWS && sw.TALON_FOLLOWS.has(key) && await require('./talonSwitch').isHalted().catch(() => false)) continue;
    let by = '';
    try { by = String(await d().getSetting(`switch_${key}_by`, '')); } catch { /* none */ }
    const name = (() => { try { return require('./switches').SWITCHES[key][0]; } catch { return key; } })();
    out.push({ key: `switch:${key}`, label: name, severity: 'warn', remindMs: by === 'owner' ? DAY : 12 * 3600e3,
      msg: `it is switched off${by === 'owner' ? ' (your own off)' : by ? ` (by ${by})` : ''} and its runs are being skipped, last one ${when(s.last)}. Nothing it does will arrive until it's switched back on; say "turn ${name.replace(/^the /, '')} on".` });
  }
  for (const [key, why] of notStarted) out.push({ key: `notscheduled:${key}`, label: `${key} loop`, msg: `didn't start when the server booted: ${why}` });
  return out;
}

// Plain text for [SWITCHES]: what has been skipped lately and why.
async function summary(now = Date.now()) {
  const all = await load();
  const recent = Object.entries(all).filter(([, s]) => now - s.last < 3 * DAY);
  const state = {};
  for (const [k] of recent) state[k] = await require('./switches').isOn(k).then((on) => (on ? 'ON' : 'OFF')).catch(() => 'unknown');
  const lines = recent.map(([k, s]) =>
    `${k} (switch is ${state[k]} right now): ${s.reason === 'switch' ? 'skipped because its switch was off' : s.reason === 'away' ? 'skipped because you told that persona you were busy' : s.reason} — ${s.count}+ run(s), last ${when(s.last)}`);
  const ns = [...notStarted].map(([k, w]) => `${k}: not scheduled at boot (${w})`);
  const all2 = [...lines, ...ns];
  return all2.length ? `PAST SKIPPED RUNS, last 3 days (HISTORY: why something didn't come then; what is on or off NOW is only the OFF now list above): ${all2.join('; ')}.` : '';
}

module.exports = { skipped, notScheduled, findings, summary, _reset: () => { mem.clear(); notStarted.clear(); }, _setDeps: (x) => { deps = x; } };
