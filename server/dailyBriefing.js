// Daily HUD content, server side — Word + Fact of the Day (S.T.E.P.H.A.N.I.E.)
// and Verse of the Day (Abraham). Runs on a cron so the HUD is fresh before the
// app is even opened, and days where the app never opens still get covered.
//
// Writes straight into the sync store (sync_rows): the hud_state singleton for
// the live values, and app_settings rows for the per-item date stamp + rolling
// no-repeat history — the exact same storage the client uses, so whichever side
// runs first that day wins and the other no-ops.
//
// Runs on claudeText's chain (subscription, Anthropic, Grok), so no single key is required
// (2026-12-04: it used to be skipped silently without ANTHROPIC_API_KEY). DAILY_BRIEFING=off forces off.
// Every failure logs "daily briefing failed: <kind>: why" so the sentinel sees it.
const { query } = require('./db');

const TZ = 'America/New_York';
const HISTORY_MAX = 400;

function todayET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

async function syncedRow(table, syncId) {
  const { rows } = await query(
    'SELECT data FROM sync_rows WHERE table_name = $1 AND sync_id = $2 AND deleted = false',
    [table, syncId],
  );
  return rows[0] ? rows[0].data || {} : null;
}

async function upsertSyncRow(table, syncId, data) {
  await query(
    `INSERT INTO sync_rows (table_name, sync_id, data, updated_at, deleted, server_seq)
       VALUES ($1, $2, $3, $4, false, nextval('sync_seq'))
     ON CONFLICT (table_name, sync_id) DO UPDATE
       SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at,
           deleted = false, server_seq = nextval('sync_seq')`,
    [table, syncId, JSON.stringify(data), Date.now()],
  );
}

async function getSetting(key) {
  const d = await syncedRow('app_settings', key);
  return d ? d.value : undefined;
}
async function setSetting(key, value) {
  await upsertSyncRow('app_settings', key, { key, value: String(value) });
}
async function history(kind) {
  try { const h = JSON.parse((await getSetting(`daily_${kind}_history`)) || '[]'); return Array.isArray(h) ? h : []; }
  catch { return []; }
}
async function remember(kind, value) {
  const v = String(value || '').trim();
  if (!v) return;
  const h = await history(kind);
  const next = [v, ...h.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, HISTORY_MAX);
  await setSetting(`daily_${kind}_history`, JSON.stringify(next));
}

async function claude(system, user) {
  // Via llm.js so it shares the Grok fallback when Anthropic is out of credits.
  const raw = await require('./llm').claudeText(system, user, { maxTokens: 300 });
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no JSON in reply');
  return JSON.parse(m[0]);
}

const PROMPTS = {
  word: (seen) => [
    `You are S.T.E.P.H.A.N.I.E., Mr. Burrus's personal educator, choosing the HUD "Word of the Day". Pick ONE word that sharpens a sharp mind — precise, genuinely useful, a notch above everyday speech, not obscure trivia. Reply with ONLY a JSON object: {"word":"...","phonetic":"/.../","definition":"one clear sentence"}`,
    `Do NOT repeat any of these already-used words: ${seen || '(none yet)'}`,
  ],
  fact: (seen) => [
    `You are S.T.E.P.H.A.N.I.E., Mr. Burrus's personal educator, choosing the HUD "Fact of the Day". Pick ONE true, genuinely interesting fact — science, history, systems, money, the natural world — the kind that makes you stop and think. One or two sentences. Reply with ONLY a JSON object: {"fact":"..."}`,
    `Do NOT repeat any of these already-used facts: ${seen || '(none yet)'}`,
  ],
  verse: (seen) => [
    `You are Abraham, Mr. Burrus's pastor, choosing the HUD "Verse of the Day" from the Holy Bible. Pick ONE verse that speaks to a man building an empire on faith — strength, wisdom, diligence, purpose, covenant, perseverance. Quote it faithfully. Reply with ONLY a JSON object: {"text":"the verse text","ref":"Book Chapter:Verse"}`,
    `Do NOT repeat any of these already-used references: ${seen || '(none yet)'}`,
  ],
};

async function ensureKind(kind, today, hudPatch) {
  if ((await getSetting(`daily_${kind}_date`)) === today) return false;
  const seen = (await history(kind)).slice(0, 320).join(' | ');
  const [sys, user] = PROMPTS[kind](seen);
  const r = await claude(sys, user);
  if (kind === 'word' && r.word) {
    hudPatch.word_of_day = String(r.word).trim();
    hudPatch.word_phonetic = String(r.phonetic || '').trim();
    hudPatch.word_def = String(r.definition || '').trim();
    await remember('word', r.word);
  } else if (kind === 'fact' && r.fact) {
    hudPatch.fact_of_day = String(r.fact).trim();
    await remember('fact', r.fact);
  } else if (kind === 'verse' && r.text) {
    hudPatch.verse_of_day = String(r.text).trim();
    hudPatch.verse_ref = String(r.ref || '').trim();
    await remember('verse', r.ref || r.text);
  } else {
    throw new Error(`the ${kind} reply had no usable ${kind}`);
  }
  await setSetting(`daily_${kind}_date`, today);
  return true;
}

async function runDailyBriefing() {
  if (process.env.DAILY_BRIEFING === 'off') return { skipped: 'disabled' };
  const today = todayET();
  const hud = (await syncedRow('hud_state', 'singleton')) || {};
  const patch = {};
  const done = [];
  const failed = [];
  for (const kind of ['word', 'fact', 'verse']) {
    try { if (await ensureKind(kind, today, patch)) done.push(kind); }
    catch (e) { failed.push(kind); console.error(`daily briefing failed: ${kind}: ${e.message}`); }
  }
  if (Object.keys(patch).length) {
    await upsertSyncRow('hud_state', 'singleton', { ...hud, ...patch });
  }
  return { today, generated: done, ...(failed.length ? { failed } : {}) };
}

// ---- one source for the word, verse and fact (owner, 2026-11-28) -------------
// The hud_state singleton here is the only copy. The app reads it through
// GET /shared/daily and never pushes these fields (keepDaily in the sync push).
const DAILY_FIELDS = ['word_of_day', 'word_phonetic', 'word_def', 'verse_of_day', 'verse_ref', 'fact_of_day'];

function pickDaily(hud) {
  const o = {};
  for (const k of DAILY_FIELDS) o[k] = (hud && hud[k]) || '';
  return o;
}

// A pushed hud_state row keeps the server's daily fields, whatever the phone says.
function keepDaily(incoming, existing) {
  const out = { ...(incoming || {}) };
  for (const k of DAILY_FIELDS) {
    if (existing && existing[k] != null && existing[k] !== '') out[k] = existing[k];
    else if (!(existing && k in existing)) delete out[k];
  }
  return out;
}

// Today's set, generated first when it is missing (so the app never fills its own).
async function readDaily({ generate = true } = {}) {
  let generated = null;
  if (generate) { try { generated = await runDailyBriefing(); } catch (e) { console.error('daily briefing failed:', e.message); } }
  const hud = (await syncedRow('hud_state', 'singleton')) || {};
  return { today: todayET(), ...pickDaily(hud), generated };
}

// [SET_WORD] / [SET_VERSE] / [SET_FACT] from the app: changes the shared row.
async function setDaily(patch) {
  const clean = {};
  for (const k of DAILY_FIELDS) if (patch && typeof patch[k] === 'string') clean[k] = patch[k].trim();
  if (!Object.keys(clean).length) return pickDaily(await syncedRow('hud_state', 'singleton'));
  const hud = (await syncedRow('hud_state', 'singleton')) || {};
  const next = { ...hud, ...clean, updated_at: Date.now() };
  await upsertSyncRow('hud_state', 'singleton', next);
  return pickDaily(next);
}

module.exports = { runDailyBriefing, DAILY_FIELDS, keepDaily, readDaily, setDaily };
