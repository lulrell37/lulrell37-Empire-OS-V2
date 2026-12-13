// Pure maths for the watch sync (no React Native imports, so server/scripts/test-health-data.js
// runs it in Node): turns one ET day's Health Connect records into the DAILY SUMMARY the server
// keeps (server/healthData.js). Raw samples never leave this file. CommonJS on purpose.
const TZ = 'America/New_York';

// ET calendar date (YYYY-MM-DD) of an instant; falls back to the device's own date if Intl can't.
function etDate(ms) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms)); }
  catch { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
}
function etClock(ms) {
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).replace(/^24:/, '00:'); }
  catch { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
}
// The instant ET midnight starts `date` (handles the DST days).
function etMidnight(date) {
  const [y, m, d] = date.split('-').map(Number);
  let guess = Date.UTC(y, m - 1, d, 5);
  for (let i = 0; i < 3; i++) {
    const got = etDate(guess), clock = etClock(guess);
    if (got === date && clock === '00:00') return guess;
    const [h, mi] = clock.split(':').map(Number);
    guess += got === date ? -(h * 60 + mi) * 60000 : got < date ? 3600000 : -3600000;
  }
  return guess;
}
const dayWindow = (date) => { const s = etMidnight(date); const n = new Date(s + 36 * 3600000); return { start: s, end: etMidnight(etDate(n.getTime())) }; };
const ms = (iso) => new Date(iso).getTime();
const inRange = (t, w) => t >= w.start && t < w.end;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const r1 = (n) => Math.round(n * 10) / 10;

// Health Connect sleep stage numbers: 1 awake, 3 out of bed = awake; 4 light, 5 deep, 6 REM.
function sleepSummary(sessions) {
  if (!sessions || !sessions.length) return {};
  let inBed = 0, awake = 0, deep = 0, rem = 0, light = 0, staged = false;
  for (const s of sessions) {
    const a = ms(s.startTime), b = ms(s.endTime);
    if (!(b > a)) continue;
    inBed += (b - a) / 60000;
    for (const g of s.stages || []) {
      const m = Math.max(0, (ms(g.endTime) - ms(g.startTime)) / 60000);
      staged = true;
      if (g.stage === 1 || g.stage === 3) awake += m; else if (g.stage === 5) deep += m; else if (g.stage === 6) rem += m; else if (g.stage === 4) light += m;
    }
  }
  if (!inBed) return {};
  const first = sessions.reduce((x, y) => (ms(y.startTime) < ms(x.startTime) ? y : x));
  const last = sessions.reduce((x, y) => (ms(y.endTime) > ms(x.endTime) ? y : x));
  const out = { sleep_in_bed_min: Math.round(inBed), sleep_min: Math.round(Math.max(0, inBed - awake)), sleep_start: etClock(ms(first.startTime)), sleep_end: etClock(ms(last.endTime)) };
  if (staged) Object.assign(out, { deep_min: Math.round(deep), rem_min: Math.round(rem), light_min: Math.round(light), awake_min: Math.round(awake) });
  return out;
}

// Lowest heart rate while asleep (10-minute averages, so one bad reading can't set it): a stand-in
// only when Samsung Health writes no RestingHeartRate record. Labelled as that on the server.
function lowestSleepHr(samples, sessions) {
  const buckets = new Map();
  for (const s of samples || []) {
    const t = ms(s.time), bpm = num(s.beatsPerMinute);
    if (bpm == null || bpm < 25 || bpm > 250) continue;
    if (!(sessions || []).some((x) => t >= ms(x.startTime) && t <= ms(x.endTime))) continue;
    const k = Math.floor(t / 600000);
    const b = buckets.get(k) || { sum: 0, n: 0 };
    b.sum += bpm; b.n++; buckets.set(k, b);
  }
  const avgs = [...buckets.values()].filter((b) => b.n >= 2).map((b) => b.sum / b.n);
  return avgs.length ? Math.round(Math.min(...avgs)) : null;
}

// recs: { steps, activeKcal, sleepSessions, hrSamples, restingHr: [bpm], exercise: [{type, startTime, endTime}], spo2: [pct] }
function summarizeDay(recs) {
  const out = {};
  const steps = num(recs.steps); if (steps != null) out.steps = Math.round(steps);
  const kc = num(recs.activeKcal); if (kc != null) out.active_kcal = Math.round(kc);
  Object.assign(out, sleepSummary(recs.sleepSessions));
  const hr = (recs.hrSamples || []).map((s) => num(s.beatsPerMinute)).filter((b) => b != null && b >= 25 && b <= 250);
  if (hr.length) Object.assign(out, { hr_min: Math.min(...hr), hr_avg: r1(hr.reduce((s, x) => s + x, 0) / hr.length), hr_max: Math.max(...hr) });
  const rhr = (recs.restingHr || []).map(num).filter((b) => b != null && b >= 25 && b <= 200);
  if (rhr.length) out.resting_hr = Math.round(rhr.reduce((s, x) => s + x, 0) / rhr.length);
  else if (recs.sleepHrLow != null) out.sleep_hr_min = recs.sleepHrLow;
  const ex = (recs.exercise || []).map((e) => ({ type: e.type || 'workout', minutes: Math.round((ms(e.endTime) - ms(e.startTime)) / 60000) })).filter((e) => e.minutes > 0);
  if (ex.length) out.exercise = ex.slice(0, 10);
  const sp = (recs.spo2 || []).map(num).filter((p) => p != null && p >= 50 && p <= 100);
  if (sp.length) Object.assign(out, { spo2_min: Math.min(...sp), spo2_avg: r1(sp.reduce((s, x) => s + x, 0) / sp.length) });
  return out;
}

module.exports = { etDate, etClock, etMidnight, dayWindow, summarizeDay, sleepSummary, lowestSleepHr, inRange };
