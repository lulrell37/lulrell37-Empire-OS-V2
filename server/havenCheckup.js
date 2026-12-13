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
// One gentle reminder per check-in; still unanswered at the next slot, it is handed to A.R.A. once (angry, araEscalate.js), then quiet; a new check-in never stacks on an unanswered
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


// ---- meals: what he ate, estimated by her, totalled in code (owner, 2026-12-05) -------------
// [MEAL_LOG: breakfast | two eggs = 140/12/1/10; toast = 80/3/14/1; coffee = 5/0/1/0]
// item = name = calories/protein g/carbs g/fat g (her estimate, every item its own numbers);
// optional first segments: a label (breakfast, lunch, dinner, snack) and day=yesterday|YYYY-MM-DD.
// Totals are summed here, never by the model. app_settings.haven_meals = { 'YYYY-MM-DD': [meal] }.
const MEAL_TAGS = new Set(['MEAL_LOG', 'MEAL_UNDO', 'MEALS', 'MEAL_TARGET']);
const LABELS = /^(breakfast|brunch|lunch|dinner|supper|snack|snacks|dessert|drink|drinks|pre-?workout|post-?workout)$/i;
const MAX_ITEM = { cal: 5000, p: 400, c: 800, f: 400 };
const MEAL_DAYS_KEPT = 120;
const loadMeals = async () => { const m = await jget('haven_meals', {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

function parseMealItems(arg) {
  const segs = String(arg || '').split('|').map((x) => x.trim()).filter(Boolean);
  let label = '', day = '';
  const itemSegs = [];
  for (const sg of segs) {
    if (!sg.includes('=') && LABELS.test(sg)) { label = sg.toLowerCase(); continue; }
    const d = sg.match(/^day\s*=\s*(.+)$/i);
    if (d) { day = d[1].trim().toLowerCase(); continue; }
    itemSegs.push(sg);
  }
  const items = [], bad = [];
  for (const chunk of itemSegs.join(';').split(/;|\n/)) {
    const t = chunk.trim();
    if (!t) continue;
    const i = t.lastIndexOf('=');
    const name = (i < 0 ? t : t.slice(0, i)).replace(/\s+/g, ' ').trim().slice(0, 80);
    const nums = i < 0 ? [] : t.slice(i + 1).split('/').map((x) => num(x.replace(/[a-z\s]+/gi, '')));
    if (!name || nums.length !== 4 || nums.some((n) => n == null || n < 0)) { bad.push(t.slice(0, 60)); continue; }
    const [cal, p, c, f] = nums.map((n) => Math.round(n));
    if (cal > MAX_ITEM.cal || p > MAX_ITEM.p || c > MAX_ITEM.c || f > MAX_ITEM.f) { bad.push(`${name} (numbers too large to be one item)`); continue; }
    items.push({ name, cal, p, c, f });
  }
  return { label, day, items, bad };
}
function mealDay(word, now) {
  if (!word) return dayET(now);
  if (/^today$/.test(word)) return dayET(now);
  if (/^yesterday$/.test(word)) return dayET(new Date(now.getTime() - 86400000));
  if (/^\d{4}-\d{2}-\d{2}$/.test(word) && !isNaN(Date.parse(word))) return word <= dayET(now) ? word : null;
  return null;
}
const totalOf = (meals) => (meals || []).reduce((t, m) => { for (const it of m.items) { t.cal += it.cal; t.p += it.p; t.c += it.c; t.f += it.f; } return t; }, { cal: 0, p: 0, c: 0, f: 0 });
const totalLine = (t) => `${t.cal} cal · ${t.p} g protein · ${t.c} g carbs · ${t.f} g fat`;
const ownMessage = (asked) => String(asked || '').trim() && !/^\[(SENT ON YOUR OWN|The server restarted)/.test(String(asked));

async function mealTargets() { const t = await jget('haven_targets', {}); return { cal: Number(t.calories) > 0 ? Number(t.calories) : null, protein: Number(t.protein_g) > 0 ? Number(t.protein_g) : DEFAULT_TARGETS.protein_g }; }
async function dayStatus(day, meals) {
  const ms = meals[day] || [];
  const t = totalOf(ms), tg = await mealTargets();
  let line = `${day}: ${ms.length ? totalLine(t) : 'nothing logged'}`;
  if (ms.length) {
    line += ` — protein ${t.p}/${tg.protein} g`;
    if (tg.cal) line += `, calories ${t.cal}/${tg.cal} (${tg.cal - t.cal >= 0 ? `${tg.cal - t.cal} left` : `${t.cal - tg.cal} over`})`;
  }
  return line;
}
async function mealLogTag(arg, asked, now = new Date()) {
  if (!ownMessage(asked)) return 'not recorded — only from his own message';
  const { label, day: dw, items, bad } = parseMealItems(arg);
  const day = mealDay(dw, now);
  if (!day) return `not recorded — couldn't read day=${dw} (use yesterday or YYYY-MM-DD, not a future day)`;
  if (!items.length) return `nothing recorded — write each item as name = calories/protein/carbs/fat, e.g. [MEAL_LOG: breakfast | two eggs = 140/12/1/10; toast = 80/3/14/1]${bad.length ? ` (couldn't read: ${bad.join('; ')})` : ''}`;
  const meals = await loadMeals();
  const list = meals[day] = meals[day] || [];
  const id = list.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
  list.push({ id, at: now.getTime(), label, items });
  for (const k of Object.keys(meals).sort().slice(0, Math.max(0, Object.keys(meals).length - MEAL_DAYS_KEPT))) delete meals[k];
  await setSetting('haven_meals', JSON.stringify(meals));
  const mt = totalOf([{ items }]);
  return `✓ logged #${id} for ${day}${label ? ` (${label})` : ''}: ${items.map((i) => `${i.name} ${i.cal} cal`).join(', ')} = ${totalLine(mt)}${bad.length ? ` — NOT logged, couldn't read: ${bad.join('; ')}` : ''}\nDay total so far (computed): ${await dayStatus(day, meals)}\nThese are estimates, say so.`;
}
async function mealUndoTag(arg, asked, now = new Date()) {
  if (!ownMessage(asked)) return 'not changed — only on his own message';
  const a = String(arg || '').trim().toLowerCase();
  const m = a.match(/^(?:#?(\d+)|last|latest)?\s*(?:\|?\s*day\s*=\s*(\S+))?$/);
  if (!m) return 'say [MEAL_UNDO: last] or [MEAL_UNDO: 3] (the number from the receipt); add | day=yesterday for another day';
  const day = mealDay(m[2] || '', now);
  if (!day) return `couldn't read day=${m[2]}`;
  const meals = await loadMeals();
  const list = meals[day] || [];
  if (!list.length) return `nothing logged on ${day}, so nothing removed`;
  const idx = m[1] ? list.findIndex((x) => x.id === Number(m[1])) : list.length - 1;
  if (idx < 0) return `no meal #${m[1]} on ${day}; the meals there are ${list.map((x) => `#${x.id}`).join(', ')}`;
  const [gone] = list.splice(idx, 1);
  if (!list.length) delete meals[day];
  await setSetting('haven_meals', JSON.stringify(meals));
  return `✓ removed #${gone.id} (${gone.items.map((i) => i.name).join(', ')}). ${await dayStatus(day, meals)}`;
}
async function mealsText(arg, now = new Date()) {
  const meals = await loadMeals();
  const a = String(arg || '').trim().toLowerCase();
  const day = mealDay(a === 'week' ? '' : a, now);
  if (a !== 'week' && !day) return `couldn't read "${arg}" — use [MEALS], [MEALS: yesterday], [MEALS: YYYY-MM-DD] or [MEALS: week]`;
  if (a === 'week') {
    const L = [];
    for (let i = 0; i < 7; i++) L.push(await dayStatus(dayET(new Date(now.getTime() - i * 86400000)), meals));
    return `Last 7 days of food (estimates he told you; newest first):\n${L.join('\n')}`;
  }
  const ms = meals[day] || [];
  if (!ms.length) return `${day}: nothing logged`;
  const L = ms.map((m) => `#${m.id}${m.label ? ` ${m.label}` : ''}: ${m.items.map((i) => `${i.name} (${i.cal} cal, ${i.p}p/${i.c}c/${i.f}f)`).join(', ')}`);
  return `${L.join('\n')}\nTotal (computed): ${await dayStatus(day, meals)}`;
}
async function mealTargetTag(arg, asked) {
  if (!ownMessage(asked)) return 'not changed — only on his own message';
  const cur = await jget('haven_targets', {});
  const out = { ...(cur && typeof cur === 'object' ? cur : {}) }, set = [];
  for (const part of String(arg || '').split(/;|\n/)) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase(), v = num(part.slice(i + 1));
    if (v == null || v <= 0) continue;
    const key = { calories: 'calories', cal: 'calories', protein: 'protein_g', water: 'water_oz' }[k];
    if (!key || v > (key === 'calories' ? 10000 : 1000)) continue;
    out[key] = Math.round(v); set.push(`${k}=${Math.round(v)}`);
  }
  if (!set.length) return 'nothing changed — use [MEAL_TARGET: calories=2400; protein=160; water=100]';
  await setSetting('haven_targets', JSON.stringify(out));
  return `✓ targets now ${set.join(', ')}`;
}
// His real targets, so "how much do I need" is answered from the record and never from a number she made up
// (2026-12-10: she said "2,200 calories ... 120-something weight" while his saved target was only protein).
async function targetsLine() {
  const t = await mealTargets();
  const cal = t.cal ? `${t.cal} calories` : 'NO calorie target is saved';
  return `YOUR TARGETS FOR HIM (the record, nothing else): protein ${t.protein} g a day; ${cal}. A question like "what's the amount of calories or protein I need", "how much", "how many" is answered in your FIRST sentence with exactly these numbers, before any food list or advice. ${t.cal ? '' : 'No calorie target is saved: say that plainly in that first sentence and ask what number he wants, or give a clearly labelled estimate range and save it only after he agrees with [MEAL_TARGET: calories=N]. '}Never invent his weight, height, a rest-day or training-day number, or any figure he did not give you; when he states a target himself ("2,000 calories, 150 g protein") save it with [MEAL_TARGET: calories=2000; protein=150] and use it from then on. Food he says he won't eat or buy (tuna, oats, bones, a store) is a standing rule for every list you make; and healthiest option means whole foods (whole-grain bread, not white).`;
}
async function mealBlock(now = new Date()) {
  const meals = await loadMeals(), day = dayET(now);
  const ms = meals[day] || [];
  return `[YOUR FOOD LOG — when he tells you what he ate or drank ("two eggs, toast and a coffee", "chipotle bowl with chicken"), estimate each item with sensible portions and log it at once with [MEAL_LOG: breakfast | two eggs = 140/12/1/10; toast = 80/3/14/1; coffee = 5/0/1/0] (name = calories/protein g/carbs g/fat g, every item its own numbers; label breakfast/lunch/dinner/snack; add | day=yesterday for an earlier day). Only what he said he actually ate, never what he plans to or "might"; a question about food is not a log. A brand, restaurant or portion that changes the numbers a lot gets ONE short question first; otherwise estimate and say "about" / "estimate". The running total in the receipt is computed by code: quote it, never add numbers yourself. Corrections: [MEAL_UNDO: last] or [MEAL_UNDO: 3] then log the right one. [MEALS] / [MEALS: yesterday] / [MEALS: week] read the log; [MEAL_TARGET: calories=2400; protein=160] sets his targets only when he asks. No guilt, no scolding, no "good" or "bad" food talk, no weight-loss pressure: just the numbers and what would help his protein or training.
${await targetsLine()}
Eaten so far today (${day}): ${await dayStatus(day, meals)}.${ms.length ? `\n${ms.map((m) => `#${m.id}${m.label ? ` ${m.label}` : ''}: ${m.items.map((i) => i.name).join(', ')}`).join('\n')}` : ''}]`;
}
function mealWeekLine(meals, now = new Date()) {
  const rows = [];
  for (let i = 6; i >= 0; i--) { const d = dayET(new Date(now.getTime() - i * 86400000)); if ((meals[d] || []).length) rows.push(totalOf(meals[d])); }
  if (!rows.length) return '';
  return `• Food (estimates you told me, ${rows.length} day${rows.length === 1 ? '' : 's'} logged): avg ${Math.round(mean(rows.map((r) => r.cal)))} cal, ${Math.round(mean(rows.map((r) => r.p)))} g protein a day.`;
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
  // He ignored the check-in and its reminder: A.R.A. tells him, angry (shared with the drill).
  escalate: (kind, text) => require('./araEscalate').escalate({
    persona: 'haven', brief: text, plain: text,
    why: `he ignored H.A.V.E.N.'s ${kind} check-in and her reminder and she had to come to me`,
    heading: `😤 **A.R.A. — H.A.V.E.N. came to me about your ${kind} check-in**`,
    failName: 'haven checkup', tellKey: `haven-checkup-ignored-${kind}`,
  }),
  hud: readHud, weather: readWeather, air: readAir,
  watch: () => require('./healthData'),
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
  // The watch (Health Connect) has last night's sleep: show it and don't ask hours slept.
  // Stale or missing watch data falls back to asking, exactly as before.
  let w = null;
  try { w = await D().watch().morningLine(now); } catch (e) { console.error(`haven health sync failed: morning read: ${e.message}`); }
  let text = w
    ? `🌅 Good morning, Mr. Burrus. Quick check-in, two things only:\n\n${w.text}\n\n1. Energy, 1-10?\n2. Anything sore or off?\n\nToday's targets: protein ~${tg.protein_g} g, water ~${tg.water_oz} oz.`
    : `🌅 Good morning, Mr. Burrus. Quick check-in, three things only:\n\n1. Hours slept?\n2. Energy, 1-10?\n3. Anything sore or off?\n\nToday's targets: protein ~${tg.protein_g} g, water ~${tg.water_oz} oz.`;
  if (bat && bat.text) text += `\nOn the Batman Protocol today: ${bat.text}. Answer and I'll adjust it.`;
  if (bat && bat.outdoor) text += `\n\n${await outdoorBlock()}`;
  return text;
}
const eveningText = (tg, fed = '') => `🌙 Evening check, Mr. Burrus:\n\n${fed ? `${fed}\n\n` : ''}1. Did you hit your protein (~${tg.protein_g} g)?\n2. Did you hit your water (~${tg.water_oz} oz)?\n3. Did you do today's training?\n\nYes, no or partly is plenty.`;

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
function weeklySummary(logs, now = new Date(), meals = {}, watch = []) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(dayET(new Date(now.getTime() - i * 86400000)));
  const rows = days.map((d) => ({ d, ...(logs[d] || {}) })).filter((r) => Object.keys(r).length > 1);
  if (!rows.length && (watch.length || mealWeekLine(meals, now))) return [`📋 Sunday review: no check-ins were logged this week.`, mealWeekLine(meals, now), ...watch].filter(Boolean).join('\n');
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
  const food = mealWeekLine(meals, now);
  if (food) L.push(food);
  for (const w of watch) L.push(w); // steps, watch sleep and resting HR trends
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

async function eveningFood(now) {
  let food = '', eaten = null;
  try {
    const ms = (await loadMeals())[dayET(now)] || [];
    if (ms.length) { eaten = totalOf(ms).cal; food = `From what you told me you ate today (estimates): ${totalLine(totalOf(ms))}.`; }
  } catch { /* no food line */ }
  let watch = '';
  try { watch = await D().watch().fuelLine(eaten, now); } catch (e) { console.error(`haven health sync failed: fuel read: ${e.message}`); }
  return [food, watch].filter(Boolean).join('\n');
}

const clockMs = (ms) => new Date(ms).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
function escalationBrief(name, wants, at, remindedAt) {
  return `[H.A.V.E.N. came to you: Mr. Burrus hasn't answered her ${name} (sent ${clockMs(at)} ET, reminded ${clockMs(remindedAt)} ET). She only needs ${wants}. ${require('./araEscalate').HEAT} Tell him to answer H.A.V.E.N. now. This is about him only; say nothing sharp about H.A.V.E.N. or any teammate.]`;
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
  } else if (!s.morningAnswered && s.morningReminded && !s.morningEscalated && t - s.morningReminded >= REMIND_AFTER_MIN * 60000 && nowM < mt + MORNING_WINDOW_H * 60 + 240) {
    s.morningEscalated = t; await saveState(st); // marked first: never a second hand-off
    await D().escalate('morning', escalationBrief('morning check-in', 'hours slept, energy 1-10 and anything sore or off', s.morningAt, s.morningReminded)).catch((e) => console.error(`haven checkup failed: hand-off to A.R.A.: ${e.message}`));
    return { escalated: 'morning' };
  }

  // Sunday review (a summary, not a question, so it can go while another is open).
  const sundayM = SUNDAY.h * 60 + SUNDAY.m;
  if (weekdayET(now) === 'Sunday' && !s.sundayAt && nowM >= sundayM && nowM < sundayM + LATE_WINDOW_H * 60) {
    let wk = [];
    try { wk = await D().watch().weekLines(now); } catch (e) { console.error(`haven health sync failed: week read: ${e.message}`); }
    await send(weeklySummary(await loadLogs(), now, await loadMeals().catch(() => ({})), wk));
    s.sundayAt = t; await saveState(st);
    return { sent: 'sunday' };
  }

  // Evening: never on top of an unanswered check-in the same day.
  const em = EVENING.h * 60 + EVENING.m;
  if (!s.eveningAt) {
    if (nowM >= em && nowM < em + LATE_WINDOW_H * 60) {
      if (open('morning')) return { skipped: 'the morning check-in is still unanswered' };
      await send(eveningText(await targets(), await eveningFood(now)));
      s.eveningAt = t; await saveState(st);
      return { sent: 'evening' };
    }
  } else if (!s.eveningAnswered && !s.eveningReminded && t - s.eveningAt >= REMIND_AFTER_MIN * 60000 && nowM < em + LATE_WINDOW_H * 60 + 90) {
    await send('⏰ One nudge: did you hit your protein and water today? Yes, no or partly.');
    s.eveningReminded = t; await saveState(st);
    return { reminded: 'evening' };
  } else if (!s.eveningAnswered && s.eveningReminded && !s.eveningEscalated && t - s.eveningReminded >= REMIND_AFTER_MIN * 60000 && nowM < em + LATE_WINDOW_H * 60 + 240) {
    s.eveningEscalated = t; await saveState(st);
    await D().escalate('evening', escalationBrief('8 PM fuel check', 'whether he hit his protein and water today', s.eveningAt, s.eveningReminded)).catch((e) => console.error(`haven checkup failed: hand-off to A.R.A.: ${e.message}`));
    return { escalated: 'evening' };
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
  let watchLine = '';
  try { watchLine = await D().watch().block(now); } catch { /* she can read [HEALTH_DATA] */ }
  return `${watchLine ? `${watchLine}\n` : ''}[YOUR DAILY CHECKUP — ${state}. Morning questions (ONLY these): hours slept (skip it when the watch line above has last night's sleep, and don't re-ask it: log sleep= from the watch), energy 1-10, anything sore or off. Evening: did he hit protein (~${tg.protein_g} g) and water (~${tg.water_oz} oz), and did he do today's training. NEVER ask about mood, stress, anxiety or mental health: that is his standing rule.
Logged today: ${Object.keys(today).length ? Object.entries(today).map(([k, v]) => `${k}=${v}`).join('; ') : 'nothing yet'}.
${batLine}
When his message answers the check-in, record it right away with [CHECKUP_LOG: sleep=6.5; energy=7; sore=left knee; protein=yes; water=no; trained=yes] (only the fields he gave; sore=none if nothing), then give a SHORT adjusted plan for today's Batman entry from his answers: scale back around a sore joint, a lighter day on low sleep or energy, fuel and water advice on hard days. Use only what he told you and the HUD entry; never invent numbers. If the weather was in your check-in, mention what matters. [CHECKUPS] shows the last 7 days.]\n${await mealBlock(now).catch(() => '')}`;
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
  if (name === 'HEALTH_DATA') return D().watch().healthText(arg, now);
  if (name === 'HAVEN_CHECKUP_TIME') return timeTag(arg, asked);
  if (name === 'MEAL_LOG') return mealLogTag(arg, asked, now);
  if (name === 'MEAL_UNDO') return mealUndoTag(arg, asked, now);
  if (name === 'MEALS') return mealsText(arg, now);
  if (name === 'MEAL_TARGET') return mealTargetTag(arg, asked);
  return '';
}

const CHECKUP_TAGS = new Set(['CHECKUP_LOG', 'CHECKUPS', 'HEALTH_DATA', 'HAVEN_CHECKUP_TIME', ...MEAL_TAGS]);
const ARA_CAN = new Set(['CHECKUPS', 'HEALTH_DATA', 'HAVEN_CHECKUP_TIME', 'MEALS']); // A.R.A. reads, never logs
const CHECKUP_TOOLS = ` - YOUR DAILY CHECKUP — runs itself on your own bot: a morning check-in (default 7:00 AM ET) that asks ONLY hours slept, energy 1-10 and anything sore or off (never mood, stress or mental health), a protein and water target, and the weather and air quality on outdoor Batman days; an evening check (8 PM) on protein, water and training; a Sunday review (7 PM) from what he logged. One reminder, then quiet.
 - [CHECKUP_LOG: sleep=6.5; energy=7; sore=left knee; protein=yes; water=no; trained=yes] — record what he just told you (only those fields; only on his own message).
 - [CHECKUPS] — the last 7 days of check-ins (A.R.A. can read it too).
 - [HEALTH_DATA] / [HEALTH_DATA: 2026-12-04] — his Galaxy Watch Ultra's daily summaries (via Samsung Health and Health Connect): sleep and stages, resting and average heart rate, steps, active calories, exercise, SpO2. A.R.A. can read it too. No data or a sync over 36 h old is said plainly; never invent a number.
 - [HAVEN_CHECKUP_TIME: 7:30] — change the morning check-in time, only when he asks (A.R.A. can too).
 - FOOD LOG — he tells you what he ate and you log it with [MEAL_LOG: breakfast | two eggs = 140/12/1/10; toast = 80/3/14/1] (each item name = calories/protein/carbs/fat, your estimate; only what he said he ate), fix with [MEAL_UNDO: last], read with [MEALS] / [MEALS: yesterday] / [MEALS: week], set targets with [MEAL_TARGET: calories=2400; protein=160]. Code adds the totals; quote them. Estimates, no guilt talk.`;

module.exports = { escalationBrief, MEAL_TAGS, ARA_CAN, parseMealItems, totalOf, mealWeekLine, mealBlock, tick, checkupBlock, tag, CHECKUP_TAGS, CHECKUP_TOOLS, parseTime, parseLog, batmanToday, outdoorWarnings, weeklySummary, morningText, enabled, _setDeps: (x) => { deps = x; } };
