// H.A.V.E.N.'s daily checkup (owner's go, 2026-12-05: "I think I want to go with all six").
//
// On her own Telegram bot, no AI in the schedule: a MORNING check-in (default 7:00 AM ET,
// app_settings.haven_checkup_time, [HAVEN_CHECKUP_TIME: 7:30]) that asks ONLY hours slept,
// energy 1-10 and anything sore or off (his standing rule: no mood / stress / mental-health
// questions), a protein and water target, and on outdoor Batman days the Waldorf weather and
// air quality with plain warnings; an EVENING check (8 PM) on whether he hit them; a SUNDAY
// REVIEW (7 PM) built in code from what was logged. Her prompt carries a CHECKUP block while
// a check-in is open; she records answers with [CHECKUP_LOG: sleep=6.5; energy=7; sore=left
// knee; protein=yes; water=no; trained=yes] into app_settings.haven_checkups (by ET date, only
// those fields). Today's Batman day is read live from hud_state, never hard-coded.
// One gentle reminder per check-in, then quiet; a new check-in never stacks on an unanswered
// one the same day. No wearables. The AI call routing is untouched (this module makes none).
// The cron (index.js, key haven_checkup, every 10 min) is idempotent: state in
// app_settings.haven_checkup_state. HAVEN_CHECKUP=off stops it. node server/scripts/test-haven-checkup.js.
const { getSetting, setSetting, syncedRows } = require('./syncStore');

const TZ = 'America/New_York';
const DEFAULT_TIME = '07:00';
const EVENING = { h: 20, m: 0 };
const SUNDAY = { h: 19, m: 0 };
const MORNING_WINDOW_H = 6;   // a morning check-in is never sent more than 6 h after its time
const LATE_WINDOW_H = 3;      // evening / Sunday: up to 3 h after their time
const REMIND_AFTER_MIN = 90;
const DAYS_KEPT = 120;
const DEFAULT_TARGETS = { protein_g: 150, water_oz: 100 };
const OUTDOOR = /\b(run|running|ruck|rucking|swim|swimming|parkour|conditioning|sprint|sprints|hike|outdoor|outside)\b/i;

const enabled = () => process.env.HAVEN_CHECKUP !== 'off';
const fmt = (now, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(now);
const dayET = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
const minutesET = (now = new Date()) => (parseInt(fmt(now, { hour: '2-digit', hour12: false }), 10) % 24) * 60 + parseInt(fmt(now, { minute: '2-digit' }), 10);
const weekdayET = (now = new Date()) => fmt(now, { weekday: 'long' });
const clock = (mins) => { const h = Math.floor(mins / 60), m = mins % 60; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// "7:30", "7", "7:30 pm", "730am", "19:15" -> "HH:MM", else null.
function parseTime(text) {
  const m = String(text || '').trim().toLowerCase().match(/^(\d{1,2})(?::?(\d{2}))?\s*(a\.?m?\.?|p\.?m?\.?)?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10); const min = m[2] ? parseInt(m[2], 10) : 0;
  const ap = m[3] ? m[3][0] : '';
  if (min > 59 || h > 23) return null;
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  if (ap && (h === 0 && m[1] !== '12')) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
const toMinutes = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };

async function jget(key, fallback) {
  const raw = await getSetting(key, null);
  if (raw == null || raw === '') return fallback;
  try { const v = typeof raw === 'string' ? JSON.parse(raw) : raw; return v == null ? fallback : v; } catch { return fallback; }
}
const checkupTime = async () => { const t = parseTime(await getSetting('haven_checkup_time', DEFAULT_TIME)); return t || DEFAULT_TIME; };
const loadState = async () => { const s = await jget('haven_checkup_state', {}); return s && typeof s === 'object' ? s : {}; };
const saveState = (s) => setSetting('haven_checkup_state', JSON.stringify(s));
const loadLogs = async () => { const l = await jget('haven_checkups', {}); return l && typeof l === 'object' && !Array.isArray(l) ? l : {}; };

// ---- what he logged: only these fields -------------------------------------------------
const YN = { yes: 'yes', y: 'yes', true: 'yes', hit: 'yes', no: 'no', n: 'no', false: 'no', missed: 'no', partly: 'partly', partial: 'partly', some: 'partly', half: 'partly' };
function parseLog(arg) {
  const out = {};
  for (const part of String(arg || '').split(/;|\n/)) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase(), v = part.slice(i + 1).trim();
    if (!v) continue;
    if (k === 'sleep') { const n = parseFloat(v); if (Number.isFinite(n) && n >= 0 && n <= 24) out.sleep = Math.round(n * 10) / 10; }
    else if (k === 'energy') { const n = Math.round(parseFloat(v)); if (Number.isFinite(n) && n >= 1 && n <= 10) out.energy = n; }
    else if (k === 'sore') out.sore = /^(none|nothing|no|n\/a|-)$/i.test(v) ? 'none' : v.replace(/\s+/g, ' ').slice(0, 80);
    else if (k === 'protein' || k === 'water' || k === 'trained') { const y = YN[v.toLowerCase()]; if (y) out[k] = y; }
  }
  return out;
}
const MORNING_FIELDS = ['sleep', 'energy', 'sore'];
const EVENING_FIELDS = ['protein', 'water'];

async function logTag(arg, asked, now = new Date()) {
  if (!String(asked || '').trim() || /^\[(SENT ON YOUR OWN|The server restarted)/.test(String(asked))) return 'not recorded — only from his own message';
  const f = parseLog(arg);
  if (!Object.keys(f).length) return 'nothing recorded — give at least one of sleep=hours; energy=1-10; sore=text; protein=yes|no|partly; water=yes|no|partly; trained=yes|no';
  const day = dayET(now);
  const logs = await loadLogs();
  logs[day] = { ...(logs[day] || {}), ...f };
  for (const k of Object.keys(logs).sort().slice(0, Math.max(0, Object.keys(logs).length - DAYS_KEPT))) delete logs[k];
  await setSetting('haven_checkups', JSON.stringify(logs));
  const st = await loadState();
  const s = st.days && st.days[day];
  if (s) {
    if (MORNING_FIELDS.some((k) => k in f)) s.morningAnswered = true;
    if (EVENING_FIELDS.some((k) => k in f)) s.eveningAnswered = true;
    await saveState(st);
  }
  return `✓ recorded for ${day}: ${Object.entries(f).map(([k, v]) => `${k}=${v}`).join('; ')}`;
}

// ---- Batman day, live from the HUD -----------------------------------------------------
const asArr = (v) => { if (Array.isArray(v)) return v; try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; } };
async function readHud() { return (await syncedRows('hud_state').catch(() => []))[0] || {}; }
// today's entry from batman_template (day names matched; never a fixed schedule), or null.
function batmanToday(hud, now = new Date()) {
  const t = asArr(hud && hud.batman_template);
  if (!t.length) return null;
  const wd = weekdayET(now).toLowerCase();
  const hit = t.find((d) => { const k = String(d.day || d.label || '').toLowerCase().trim(); return /^[a-z]{3,}/.test(k) && k.slice(0, 3) === wd.slice(0, 3); });
  if (!hit) return null;
  const text = `${hit.label || ''}${hit.desc ? ` — ${hit.desc}` : ''}`.trim();
  return { day: hit.day || wd, label: hit.label || '', desc: hit.desc || '', text, outdoor: OUTDOOR.test(text), rest: /\b(rest|off|recovery)\b/i.test(hit.label || '') && !hit.desc };
}

// ---- outdoor conditions ----------------------------------------------------------------
function outdoorWarnings(w) {
  const out = [];
  if (!w) return out;
  if (w.feelsMax >= 95) out.push(`🥵 Dangerous heat: feels like ${Math.round(w.feelsMax)}°F. Move it early or indoors, extra water and salt.`);
  else if (w.feelsMax >= 85) out.push(`☀️ Hot: feels like ${Math.round(w.feelsMax)}°F. Hydrate more than usual and go early.`);
  if (w.feelsMin <= 20) out.push(`🥶 Bitter cold: feels like ${Math.round(w.feelsMin)}°F. Layers, cover hands and ears, longer warm-up.`);
  else if (w.feelsMin <= 35) out.push(`🧥 Cold: feels like ${Math.round(w.feelsMin)}°F. Layer up and warm up longer.`);
  if (w.windMax >= 25) out.push(`💨 Very windy: gusts to ${Math.round(w.windMax)} mph.`);
  else if (w.windMax >= 18) out.push(`💨 Windy: up to ${Math.round(w.windMax)} mph.`);
  if (w.rainProb >= 50) out.push(`🌧️ Rain likely (${Math.round(w.rainProb)}%). Plan a dry window or take it inside.`);
  if (w.aqi != null) {
    if (w.aqi >= 151) out.push(`😷 Poor air (AQI ${Math.round(w.aqi)}). Skip hard outdoor work; do it indoors.`);
    else if (w.aqi >= 101) out.push(`😷 Air is unhealthy for sensitive groups (AQI ${Math.round(w.aqi)}). Keep it easier outside.`);
  }
  return out;
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'EmpireOS H.A.V.E.N. checkup' }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}
// Default readers; both replaceable (_setDeps) and both allowed to throw.
async function readWeather() {
  const mb = require('./morningBrief');
  const place = String((await getSetting('weather_place', '')) || 'Waldorf, MD').trim() || 'Waldorf, MD';
  const g = await mb.geocode(place);
  const d = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,wind_gusts_10m_max&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${encodeURIComponent(TZ)}&forecast_days=1`);
  const x = d.daily || {};
  return { place: g.label, hi: x.temperature_2m_max[0], lo: x.temperature_2m_min[0], feelsMax: x.apparent_temperature_max[0], feelsMin: x.apparent_temperature_min[0], rainProb: x.precipitation_probability_max[0] || 0, windMax: x.wind_gusts_10m_max[0] || 0 };
}
async function readAir() {
  const mb = require('./morningBrief');
  const place = String((await getSetting('weather_place', '')) || 'Waldorf, MD').trim() || 'Waldorf, MD';
  const g = await mb.geocode(place);
  const d = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.lat}&longitude=${g.lon}&hourly=us_aqi&timezone=${encodeURIComponent(TZ)}&forecast_days=1`);
  const vals = ((d.hourly || {}).us_aqi || []).filter((v) => v != null);
  if (!vals.length) throw new Error('no air-quality values');
  return { aqi: Math.max(...vals) };
}

let deps = null;
const D = () => ({
  send: async (text) => {
    const bot = require('./telegram').botFor('haven');
    if (!bot || !bot.isConfigured()) throw new Error("H.A.V.E.N.'s Telegram bot isn't set up (TELEGRAM_BOT_TOKEN_HAVEN)");
    await bot.sendMessage(require('./telegram').OWNER_ID, text);
  },
  hud: readHud, weather: readWeather, air: readAir,
  ...(deps || {}),
});

async function targets() {
  const t = await jget('haven_targets', {});
  return { protein_g: Number(t.protein_g) > 0 ? Number(t.protein_g) : DEFAULT_TARGETS.protein_g, water_oz: Number(t.water_oz) > 0 ? Number(t.water_oz) : DEFAULT_TARGETS.water_oz };
}

async function outdoorBlock() {
  const [w, a] = await Promise.allSettled([D().weather(), D().air()]);
  const lines = [];
  let data = null;
  if (w.status === 'fulfilled' && w.value) {
    data = { ...w.value };
    lines.push(`🌦 ${w.value.place || 'Waldorf, MD'} today: high ${Math.round(w.value.hi)}° / low ${Math.round(w.value.lo)}°, feels ${Math.round(w.value.feelsMin)}–${Math.round(w.value.feelsMax)}°, wind to ${Math.round(w.value.windMax)} mph, rain up to ${Math.round(w.value.rainProb)}%.`);
  } else lines.push("🌦 I couldn't read the weather this morning, so check outside before you head out.");
  if (a.status === 'fulfilled' && a.value && a.value.aqi != null) { data = { ...(data || {}), aqi: a.value.aqi }; lines.push(`🌫 Air quality (US AQI) peaks around ${Math.round(a.value.aqi)} today.`); }
  else lines.push("🌫 I couldn't read the air quality today.");
  const warn = outdoorWarnings(data);
  lines.push(warn.length ? warn.join('\n') : (data ? '✅ Nothing in the weather or air to worry about for outdoor work.' : ''));
  return lines.filter(Boolean).join('\n');
}

async function morningText(now) {
  const tg = await targets();
  let hud = {}, bat = null;
  try { hud = await D().hud(); bat = batmanToday(hud, now); } catch { /* the check-in never waits on the HUD */ }
  let text = `🌅 Good morning, Mr. Burrus. Quick check-in, three things only:\n\n1. Hours slept?\n2. Energy, 1-10?\n3. Anything sore or off?\n\nToday's targets: protein ~${tg.protein_g} g, water ~${tg.water_oz} oz.`;
  if (bat && bat.text) text += `\nOn the Batman Protocol today: ${bat.text}. Answer and I'll adjust it.`;
  if (bat && bat.outdoor) text += `\n\n${await outdoorBlock()}`;
  return text;
}
const eveningText = (tg) => `🌙 Evening check, Mr. Burrus:\n\n1. Did you hit your protein (~${tg.protein_g} g)?\n2. Did you hit your water (~${tg.water_oz} oz)?\n3. Did you do today's training?\n\nYes, no or partly is plenty.`;

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r1 = (n) => Math.round(n * 10) / 10;
function trend(vals) { // vals oldest first
  if (vals.length < 4) return vals.length ? 'not enough days for a trend' : '';
  const h = Math.floor(vals.length / 2);
  const a = mean(vals.slice(0, h)), b = mean(vals.slice(vals.length - h));
  const d = b - a;
  return Math.abs(d) < 0.4 ? 'steady' : d > 0 ? `up (${r1(a)} → ${r1(b)})` : `down (${r1(a)} → ${r1(b)})`;
}
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z ]+/g, '').replace(/\b(a|the|my|is|and|still|some|bit|little|sore|tight|ache|aching|hurts?)\b/g, '').replace(/\s+/g, ' ').trim();

// Built only from the logs of the 7 days ending `now`; never invented.
function weeklySummary(logs, now = new Date()) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(dayET(new Date(now.getTime() - i * 86400000)));
  const rows = days.map((d) => ({ d, ...(logs[d] || {}) })).filter((r) => Object.keys(r).length > 1);
  if (!rows.length) return '📋 Sunday review: nothing was logged this week, so I have nothing to review. Answer the morning check-ins and next Sunday I will have a real read for you.';
  const sleep = rows.filter((r) => r.sleep != null).map((r) => r.sleep);
  const energy = rows.filter((r) => r.energy != null).map((r) => r.energy);
  const L = [`📋 Sunday review — ${rows.length} day${rows.length === 1 ? '' : 's'} logged of the last 7:`];
  L.push(sleep.length ? `• Sleep: avg ${r1(mean(sleep))} h over ${sleep.length} night${sleep.length === 1 ? '' : 's'} (${sleep.join(', ')}); ${trend(sleep)}.` : '• Sleep: nothing logged.');
  L.push(energy.length ? `• Energy: avg ${r1(mean(energy))}/10 (${energy.join(', ')}); ${trend(energy)}.` : '• Energy: nothing logged.');
  const trained = rows.filter((r) => r.trained === 'yes').length, skipped = rows.filter((r) => r.trained === 'no').length;
  L.push(trained || skipped ? `• Batman days you reported: ${trained} done${skipped ? `, ${skipped} not done` : ''}.` : '• Batman days: nothing reported.');
  const fuel = rows.filter((r) => r.protein || r.water);
  if (fuel.length) L.push(`• Protein target hit ${rows.filter((r) => r.protein === 'yes').length}/${rows.filter((r) => r.protein).length} logged days; water ${rows.filter((r) => r.water === 'yes').length}/${rows.filter((r) => r.water).length}.`);
  const reps = [];
  const low = rows.filter((r) => r.energy != null && r.energy <= 4).length;
  if (low >= 3) reps.push(`low energy (4 or under) on ${low} days`);
  const sore = {};
  for (const r of rows) if (r.sore && r.sore !== 'none') { const k = norm(r.sore) || r.sore.toLowerCase(); (sore[k] = sore[k] || { n: 0, t: r.sore }).n++; }
  for (const v of Object.values(sore)) if (v.n >= 2) reps.push(`"${v.t}" came up ${v.n} days`);
  const short = rows.filter((r) => r.sleep != null && r.sleep < 6).length;
  if (short >= 3) reps.push(`under 6 h of sleep on ${short} nights`);
  L.push(reps.length ? `• Repeating: ${reps.join('; ')}.` : '• Repeating: nothing repeated enough to flag.');
  return L.join('\n');
}

// ---- the cron --------------------------------------------------------------------------
async function tick({ now = new Date(), force = false } = {}) {
  if (!enabled()) return { skipped: 'HAVEN_CHECKUP=off' };
  if (!force && await require('./away').isAway('haven').catch(() => false)) return { skipped: 'he told her he is busy (away)' };
  const day = dayET(now), nowM = minutesET(now), t = now.getTime();
  const st = await loadState();
  st.days = st.days || {};
  for (const k of Object.keys(st.days).sort().slice(0, Math.max(0, Object.keys(st.days).length - 14))) delete st.days[k];
  const s = st.days[day] = st.days[day] || {};
  const send = (text) => D().send(text);
  const open = (kind) => (kind === 'morning' ? s.morningAt && !s.morningAnswered : s.eveningAt && !s.eveningAnswered);

  // Morning: send once, then at most one reminder, then quiet.
  const mt = toMinutes(await checkupTime());
  if (!s.morningAt) {
    if (nowM >= mt && nowM < mt + MORNING_WINDOW_H * 60) {
      await send(await morningText(now));
      s.morningAt = t; await saveState(st);
      return { sent: 'morning' };
    }
  } else if (!s.morningAnswered && !s.morningReminded && t - s.morningAt >= REMIND_AFTER_MIN * 60000 && nowM < mt + MORNING_WINDOW_H * 60 + 120) {
    await send("⏰ Gentle nudge, Mr. Burrus: the morning check-in is still open. Hours slept, energy 1-10, anything sore. That's all I need, then I'll sort today's training.");
    s.morningReminded = t; await saveState(st);
    return { reminded: 'morning' };
  }

  // Sunday review (a summary, not a question, so it can go while another is open).
  const sundayM = SUNDAY.h * 60 + SUNDAY.m;
  if (weekdayET(now) === 'Sunday' && !s.sundayAt && nowM >= sundayM && nowM < sundayM + LATE_WINDOW_H * 60) {
    await send(weeklySummary(await loadLogs(), now));
    s.sundayAt = t; await saveState(st);
    return { sent: 'sunday' };
  }

  // Evening: never on top of an unanswered check-in the same day.
  const em = EVENING.h * 60 + EVENING.m;
  if (!s.eveningAt) {
    if (nowM >= em && nowM < em + LATE_WINDOW_H * 60) {
      if (open('morning')) return { skipped: 'the morning check-in is still unanswered' };
      await send(eveningText(await targets()));
      s.eveningAt = t; await saveState(st);
      return { sent: 'evening' };
    }
  } else if (!s.eveningAnswered && !s.eveningReminded && t - s.eveningAt >= REMIND_AFTER_MIN * 60000 && nowM < em + LATE_WINDOW_H * 60 + 90) {
    await send('⏰ One nudge: did you hit your protein and water today? Yes, no or partly.');
    s.eveningReminded = t; await saveState(st);
    return { reminded: 'evening' };
  }
  await saveState(st);
  return { skipped: 'nothing due' };
}

// ---- her prompt, her tags ---------------------------------------------------------------
async function checkupBlock(asked = '', now = new Date()) {
  const st = await loadState();
  const day = dayET(now), s = (st.days || {})[day] || {};
  const logs = await loadLogs();
  const today = logs[day] || {};
  const tg = await targets();
  let bat = null;
  try { bat = batmanToday(await D().hud(), now); } catch { /* she re-reads with [READ_HUD] */ }
  const batLine = bat ? `Today's Batman Protocol entry (live from the HUD): ${bat.text || '(blank)'}` : "Today's Batman Protocol entry couldn't be matched from the HUD: emit [READ_HUD] and read it before advising; never assume a schedule.";
  const openMorning = s.morningAt && !s.morningAnswered, openEvening = s.eveningAt && !s.eveningAnswered;
  const state = [openMorning ? `the MORNING check-in you sent at ${clock(minutesET(new Date(s.morningAt)))} ET is still open` : '', openEvening ? 'the EVENING check is still open' : ''].filter(Boolean).join('; ') || 'no check-in is waiting on him';
  return `[YOUR DAILY CHECKUP — ${state}. Morning questions (ONLY these): hours slept, energy 1-10, anything sore or off. Evening: did he hit protein (~${tg.protein_g} g) and water (~${tg.water_oz} oz), and did he do today's training. NEVER ask about mood, stress, anxiety or mental health: that is his standing rule.
Logged today: ${Object.keys(today).length ? Object.entries(today).map(([k, v]) => `${k}=${v}`).join('; ') : 'nothing yet'}.
${batLine}
When his message answers the check-in, record it right away with [CHECKUP_LOG: sleep=6.5; energy=7; sore=left knee; protein=yes; water=no; trained=yes] (only the fields he gave; sore=none if nothing), then give a SHORT adjusted plan for today's Batman entry from his answers: scale back around a sore joint, a lighter day on low sleep or energy, fuel and water advice on hard days. Use only what he told you and the HUD entry; never invent numbers. If the weather was in your check-in, mention what matters. [CHECKUPS] shows the last 7 days.]`;
}

async function checkupsText(now = new Date()) {
  const logs = await loadLogs();
  const L = [];
  for (let i = 0; i < 7; i++) {
    const d = dayET(new Date(now.getTime() - i * 86400000));
    const r = logs[d];
    L.push(`${d}: ${r && Object.keys(r).length ? Object.entries(r).map(([k, v]) => `${k}=${v}`).join('; ') : 'nothing logged'}`);
  }
  return `Last 7 days of check-ins (newest first; check-in time ${clock(toMinutes(await checkupTime()))} ET):\n${L.join('\n')}`;
}

async function timeTag(arg, asked) {
  if (!String(asked || '').trim() || /^\[(SENT ON YOUR OWN|The server restarted)/.test(String(asked))) return 'not changed — only on his own message';
  const t = parseTime(arg);
  if (!t) return `couldn't read "${arg}" as a time — use something like 7:30 or 6:45 AM`;
  await setSetting('haven_checkup_time', t);
  return `✓ morning check-in is now at ${clock(toMinutes(t))} ET every day (a check-in already sent today isn't repeated)`;
}

async function tag(name, arg, { asked = '', now = new Date() } = {}) {
  if (name === 'CHECKUP_LOG') return logTag(arg, asked, now);
  if (name === 'CHECKUPS') return checkupsText(now);
  if (name === 'HAVEN_CHECKUP_TIME') return timeTag(arg, asked);
  return '';
}

const CHECKUP_TAGS = new Set(['CHECKUP_LOG', 'CHECKUPS', 'HAVEN_CHECKUP_TIME']);
const CHECKUP_TOOLS = ` - YOUR DAILY CHECKUP — runs itself on your own bot: a morning check-in (default 7:00 AM ET) that asks ONLY hours slept, energy 1-10 and anything sore or off (never mood, stress or mental health), a protein and water target, and the weather and air quality on outdoor Batman days; an evening check (8 PM) on protein, water and training; a Sunday review (7 PM) from what he logged. One reminder, then quiet.
 - [CHECKUP_LOG: sleep=6.5; energy=7; sore=left knee; protein=yes; water=no; trained=yes] — record what he just told you (only those fields; only on his own message).
 - [CHECKUPS] — the last 7 days of check-ins (A.R.A. can read it too).
 - [HAVEN_CHECKUP_TIME: 7:30] — change the morning check-in time, only when he asks (A.R.A. can too).`;

module.exports = { tick, checkupBlock, tag, CHECKUP_TAGS, CHECKUP_TOOLS, parseTime, parseLog, batmanToday, outdoorWarnings, weeklySummary, morningText, enabled, _setDeps: (x) => { deps = x; } };
