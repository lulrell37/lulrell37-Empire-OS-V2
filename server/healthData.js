// His Galaxy Watch Ultra's numbers, summarised per day (owner's go, 2026-12-05).
// Chain: watch -> Samsung Health -> Android Health Connect -> the Empire OS app reads it
// (src/services/healthConnect.js) -> POST /health/daily (routes/health.js) -> here ->
// H.A.V.E.N.'s checkup (havenCheckup.js) and the [HEALTH_DATA] tag (H.A.V.E.N., A.R.A.).
// Only DAILY SUMMARY fields are kept (no minute-by-minute samples). Stored per ET date in
// app_settings.watch_health = { last_sync_at, granted, days: { 'YYYY-MM-DD': {...} } }.
// Nothing is invented: no data, or a sync older than STALE_H (36 h), is said plainly.
// Failures log "haven health sync failed: why" (sentinel). No AI call is made here.
const store = require('./syncStore'); // called through the module so a test can stand in for the database

const TZ = 'America/New_York';
const STALE_H = 36;
const DAYS_KEPT = 120;
const MAX_BATCH_DAYS = 14;
const dayET = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);

// field -> [min, max] sanity range; anything else in a posted day is dropped.
const NUM = {
  steps: [0, 200000], active_kcal: [0, 20000],
  sleep_min: [0, 1440], sleep_in_bed_min: [0, 1440], deep_min: [0, 1440], rem_min: [0, 1440], light_min: [0, 1440], awake_min: [0, 1440],
  hr_min: [20, 260], hr_avg: [20, 260], hr_max: [20, 260], resting_hr: [20, 200], sleep_hr_min: [20, 200],
  spo2_min: [50, 100], spo2_avg: [50, 100],
  exercise_min: [0, 1440],
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function cleanDay(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, [lo, hi]] of Object.entries(NUM)) {
    const v = Number(raw[k]);
    if (raw[k] != null && raw[k] !== '' && Number.isFinite(v) && v >= lo && v <= hi) out[k] = Math.round(v * 10) / 10;
  }
  for (const k of ['sleep_start', 'sleep_end']) if (TIME.test(String(raw[k] || ''))) out[k] = raw[k]; // ET clock times
  if (Array.isArray(raw.exercise)) {
    out.exercise = raw.exercise.slice(0, 10).map((e) => ({
      type: String((e && e.type) || 'workout').replace(/[^\w \-/]/g, '').slice(0, 30) || 'workout',
      minutes: Math.max(0, Math.min(1440, Math.round(Number(e && e.minutes) || 0))),
    })).filter((e) => e.minutes > 0);
    if (!out.exercise.length) delete out.exercise;
    else if (out.exercise_min == null) out.exercise_min = out.exercise.reduce((s, e) => s + e.minutes, 0);
  }
  return out;
}

async function load() {
  const raw = await store.getSetting('watch_health', null);
  let v = null;
  if (raw != null && raw !== '') { try { v = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { v = null; } }
  return v && typeof v === 'object' && v.days && typeof v.days === 'object' ? v : { last_sync_at: null, granted: [], days: {} };
}

// body: { days: [{ date, ...fields }], granted: ['steps', ...] }. Returns what was kept.
async function ingest(body, now = new Date()) {
  const list = Array.isArray(body && body.days) ? body.days.slice(0, MAX_BATCH_DAYS) : null;
  if (!list) throw new Error('days must be a list of daily summaries');
  const today = dayET(now);
  const st = await load();
  const kept = [], dropped = [];
  for (const d of list) {
    const date = String((d && d.date) || '');
    if (!DATE.test(date) || date > today || date < dayET(new Date(now.getTime() - 400 * 86400000))) { dropped.push(date || '(no date)'); continue; }
    const clean = cleanDay(d);
    if (!Object.keys(clean).length) { dropped.push(`${date} (no usable numbers)`); continue; }
    st.days[date] = { ...(st.days[date] || {}), ...clean, synced_at: now.getTime() }; // a later sync replaces the same field
    kept.push(date);
  }
  for (const k of Object.keys(st.days).sort().slice(0, Math.max(0, Object.keys(st.days).length - DAYS_KEPT))) delete st.days[k];
  st.last_sync_at = now.getTime();
  if (Array.isArray(body.granted)) st.granted = body.granted.map((x) => String(x).replace(/[^\w]/g, '').slice(0, 40)).slice(0, 20);
  await store.setSetting('watch_health', JSON.stringify(st));
  return { kept, dropped };
}

const ageH = (st, now = new Date()) => (st.last_sync_at ? (now.getTime() - st.last_sync_at) / 3600e3 : null);
const fresh = (st, now = new Date()) => { const a = ageH(st, now); return a != null && a <= STALE_H; };
const hm = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`;
const ago = (h) => (h < 1 ? 'under an hour ago' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`);

// One day, in words. Only fields present are mentioned.
function dayLine(date, d) {
  if (!d) return `${date}: no watch data`;
  const p = [];
  if (d.sleep_min != null) {
    const st = [d.deep_min != null && `deep ${hm(d.deep_min)}`, d.rem_min != null && `REM ${hm(d.rem_min)}`, d.light_min != null && `light ${hm(d.light_min)}`, d.awake_min != null && `awake ${Math.round(d.awake_min)} min`].filter(Boolean);
    p.push(`slept ${hm(d.sleep_min)}${d.sleep_start && d.sleep_end ? ` (${d.sleep_start}-${d.sleep_end} ET)` : ''}${st.length ? ` — ${st.join(', ')}` : ''}`);
  }
  if (d.resting_hr != null) p.push(`resting HR ${Math.round(d.resting_hr)}`);
  else if (d.sleep_hr_min != null) p.push(`lowest heart rate while asleep ${Math.round(d.sleep_hr_min)} (the watch sent no resting-HR record, so this stands in)`);
  if (d.hr_avg != null) p.push(`HR ${Math.round(d.hr_min ?? d.hr_avg)}/${Math.round(d.hr_avg)}/${Math.round(d.hr_max ?? d.hr_avg)} (min/avg/max)`);
  if (d.steps != null) p.push(`${Math.round(d.steps).toLocaleString('en-US')} steps`);
  if (d.active_kcal != null) p.push(`${Math.round(d.active_kcal)} active cal`);
  if (d.exercise && d.exercise.length) p.push(`exercise: ${d.exercise.map((e) => `${e.type} ${e.minutes} min`).join(', ')}`);
  if (d.spo2_avg != null) p.push(`SpO2 avg ${Math.round(d.spo2_avg)}%${d.spo2_min != null ? ` (low ${Math.round(d.spo2_min)}%)` : ''}`);
  return `${date}: ${p.length ? p.join('; ') : 'no watch data'}`;
}

// The read tag: [HEALTH_DATA] = today + last night + the week; [HEALTH_DATA: 2026-12-04] = that day.
async function healthText(arg = '', now = new Date()) {
  const st = await load();
  const a = ageH(st, now);
  if (a == null) return 'No watch data has reached the server yet. He needs Samsung Health > Settings > Health Connect (allow) and Empire OS > Settings > Connect Health (Samsung watch). Say that; never guess numbers.';
  const head = `Watch data last synced ${ago(a)}${fresh(st, now) ? '' : ` — STALE (over ${STALE_H} h): say it is out of date, don't present it as today's`}.`;
  const want = String(arg || '').trim();
  if (DATE.test(want)) return `${head}\n${dayLine(want, st.days[want])}`;
  if (want && !/^(today|week)$/i.test(want)) return `${head}\nCouldn't read "${want}" as a date — use YYYY-MM-DD.`;
  const L = [head];
  for (let i = 0; i < 7; i++) { const d = dayET(new Date(now.getTime() - i * 86400000)); L.push(dayLine(d, st.days[d])); }
  L.push('(Sleep is filed under the day he woke up. Today\'s steps and calories are partial until the day ends.)');
  return L.join('\n');
}

// For the checkups. null = nothing to say (never invent).
async function sleepNight(now = new Date()) {
  const st = await load();
  if (!fresh(st, now)) return null;
  const d = st.days[dayET(now)];
  return d && d.sleep_min != null ? d : null;
}
async function morningLine(now = new Date()) {
  const d = await sleepNight(now);
  if (!d) return null;
  const st = await load();
  const r = d.resting_hr != null ? `, resting heart rate ${Math.round(d.resting_hr)}` : d.sleep_hr_min != null ? `, lowest heart rate while asleep ${Math.round(d.sleep_hr_min)}` : '';
  return { text: `⌚ From your watch: you slept ${hm(d.sleep_min)} last night${r}.`, hasRhr: d.resting_hr != null, synced: ago(ageH(st, now)) };
}
// 8 PM: active calories burned today vs calories he told H.A.V.E.N. he ate. Both must exist.
async function fuelLine(eatenCal, now = new Date()) {
  const st = await load();
  const d = st.days[dayET(now)];
  if (!fresh(st, now) || !d || d.active_kcal == null) return '';
  const burned = Math.round(d.active_kcal);
  if (eatenCal == null) return `⌚ The watch has ${burned} active calories burned today (steps ${d.steps != null ? Math.round(d.steps).toLocaleString('en-US') : 'n/a'}); I have no food logged to weigh it against.`;
  const net = Math.round(eatenCal) - burned;
  return `⌚ Active calories burned today (watch): ${burned}. Logged eaten: ${Math.round(eatenCal)}. That is ${Math.abs(net)} ${net >= 0 ? 'more eaten than burned on top of resting burn' : 'less eaten than the activity burned alone'} (active only: resting burn isn't counted, and both numbers are estimates).`;
}
function trendWord(vals) {
  if (vals.length < 4) return vals.length ? 'not enough days for a trend' : '';
  const h = Math.floor(vals.length / 2);
  const m = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const a = m(vals.slice(0, h)), b = m(vals.slice(vals.length - h)), d = b - a;
  const r = (n) => Math.round(n * 10) / 10;
  return Math.abs(d) < Math.max(0.4, a * 0.03) ? 'steady' : d > 0 ? `up (${r(a)} → ${r(b)})` : `down (${r(a)} → ${r(b)})`;
}
// Sunday: lines for the 7 days ending `now`; [] when there's nothing to say.
async function weekLines(now = new Date()) {
  const st = await load();
  if (!st.last_sync_at) return [];
  const rows = [];
  for (let i = 6; i >= 0; i--) { const d = dayET(new Date(now.getTime() - i * 86400000)); if (st.days[d]) rows.push(st.days[d]); }
  const L = [];
  const col = (k) => rows.filter((r) => r[k] != null).map((r) => r[k]);
  const steps = col('steps'), sl = col('sleep_min'), rhr = col('resting_hr');
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  if (steps.length) L.push(`• Steps (watch): avg ${Math.round(avg(steps)).toLocaleString('en-US')}/day over ${steps.length} day${steps.length === 1 ? '' : 's'}; ${trendWord(steps)}.`);
  if (sl.length) L.push(`• Watch sleep: avg ${hm(avg(sl))} over ${sl.length} night${sl.length === 1 ? '' : 's'}; ${trendWord(sl.map((m) => m / 60))}.`);
  if (rhr.length) L.push(`• Resting heart rate: avg ${Math.round(avg(rhr))} bpm over ${rhr.length} day${rhr.length === 1 ? '' : 's'}; ${trendWord(rhr)}.`);
  if (L.length && !fresh(st, now)) L.push(`• (The watch last synced ${ago(ageH(st, now))}, so the newest days may be missing.)`);
  return L;
}
async function block(now = new Date()) {
  const st = await load();
  if (!st.last_sync_at) return '[HIS WATCH: no data has reached the server (Galaxy Watch Ultra via Samsung Health and Health Connect). Don\'t quote watch numbers; if he asks, tell him the two setup steps.]';
  const d = st.days[dayET(now)];
  return `[HIS WATCH (Galaxy Watch Ultra, synced ${ago(ageH(st, now))}${fresh(st, now) ? '' : '; STALE, say so'}): ${dayLine(dayET(now), d)}. [HEALTH_DATA] reads more; use only these numbers.]`;
}

module.exports = { ingest, load, healthText, morningLine, fuelLine, weekLines, block, cleanDay, dayLine, fresh, STALE_H, dayET };
