// Version history for every learned profile (owner, 2026-12-07 7:01 PM ET): his rogue_style was overwritten by the
// Tate look and the old one was gone. Every write that REPLACES a learned profile goes through `replace`, which first
// saves the old value in app_settings.<key>_history (newest first, `MAX_VERSIONS` kept). If the history can't be
// saved the write is refused, never done blind. [STYLE_HISTORY: profile] lists, [STYLE_RESTORE: profile | n] restores
// (the restore itself is a replace, so it can be undone). Failures log `profile history failed: why`.
const { getSetting, setSetting } = require('./syncStore');

const MAX_VERSIONS = Number(process.env.PROFILE_HISTORY_MAX || 20); // the task asks for at least 10
const KEEP = Math.max(10, MAX_VERSIONS);

// profile words he can use -> setting key
const BUILTIN = [
  { key: 'rogue_style', label: 'his own editing style', words: ['', 'style', 'his', 'mine', 'me', 'my', 'tarell', 'own', 'rogue', 'editing'] },
  { key: 'scribe_voice_learned', label: "S.C.R.I.B.E.'s voice profile", words: ['voice', 'scribe', 'scribe voice', 'scribevoice', 'how i talk'] },
  { key: 'owner_profile', label: 'How Mr. Burrus Works (owner profile)', words: ['owner', 'owner profile', 'ownerprofile', 'rules', 'profile', 'how i work', 'burrus'] },
];
const slug = (n) => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);

const chains = new Map();
function serial(key, fn) {
  const run = (chains.get(key) || Promise.resolve()).catch(() => {}).then(fn);
  chains.set(key, run.catch(() => {}));
  return run;
}

const asString = (v) => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v));

function summaryOf(value) {
  const s = asString(value).trim();
  if (!s) return '(empty)';
  try {
    const o = JSON.parse(s);
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      const t = String(o.summary || '').replace(/\s+/g, ' ').trim();
      const n = Array.isArray(o.notes) ? o.notes.length : 0;
      return `${t.slice(0, 140) || '(no summary)'}${n ? ` [+${n} correction${n === 1 ? '' : 's'}]` : ''}`;
    }
  } catch { /* plain text profile */ }
  const lines = s.split('\n').filter((l) => /^-\s+\S/.test(l.trim()));
  if (lines.length) return `${lines.length} rules; ${lines[0].trim().slice(0, 100)}`;
  return s.replace(/\s+/g, ' ').slice(0, 140);
}

async function readHistory(key) {
  const raw = await getSetting(`${key}_history`, '');
  if (!raw) return [];
  try {
    const a = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(a)) throw new Error('not a list');
    return a.filter((e) => e && typeof e.value === 'string');
  } catch (e) {
    // never throw the old versions away: park the unreadable text and start a fresh list
    const park = `${key}_history_unreadable_${Date.now()}`;
    await setSetting(park, asString(raw));
    console.error(`profile history failed: ${key}_history was unreadable (${e.message}); kept as ${park}`);
    return [];
  }
}

// Save `next` as the new value of `key`, keeping what it replaces. source = what is replacing it.
async function replace(key, next, source = 'write') {
  const nextS = asString(next);
  return serial(key, async () => {
    let prev;
    try { prev = asString(await getSetting(key, '')); } catch (e) { console.error(`profile history failed: ${key}: could not read the current value (${e.message}); nothing written`); throw e; }
    if (prev.trim() && prev !== nextS) {
      try {
        const list = await readHistory(key);
        list.unshift({ at: Date.now(), value: prev, summary: summaryOf(prev), source: String(source).slice(0, 200), replacedBy: summaryOf(nextS) });
        await setSetting(`${key}_history`, JSON.stringify(list.slice(0, KEEP)));
      } catch (e) {
        console.error(`profile history failed: ${key}: ${e.message}; the old version could not be saved, so nothing was overwritten`);
        throw new Error(`could not save the earlier version of ${key} (${e.message}); nothing was changed`);
      }
    }
    await setSetting(key, nextS);
    return { replaced: !!prev.trim() && prev !== nextS };
  });
}

// "tate", "voice", "owner profile", "" -> { key, label } or null
async function resolve(nameIn) {
  const w0 = String(nameIn || '').trim().toLowerCase();
  const stripped = w0.replace(/^(?:the|his|my|mine)\s+/, '').replace(/\s+(?:style\s+)?(?:profile)?$/, '').replace(/\s+style$/, '').trim();
  let w = w0;
  for (const cand of [w0, stripped]) {
    for (const b of BUILTIN) if (b.words.includes(cand) || b.words.includes(slug(cand))) return { key: b.key, label: b.label, builtin: b };
    w = cand;
  }
  const s = slug(w);
  if (!s) return { key: 'rogue_style', label: BUILTIN[0].label, builtin: BUILTIN[0] };
  const key = `rogue_style_${s}`;
  if (s.endsWith('ck') && /^rogue_style_ck/.test(key)) return null;
  const has = asString(await getSetting(key, '').catch(() => '')).trim() || asString(await getSetting(`${key}_history`, '').catch(() => '')).trim();
  return has ? { key, label: `the "${s}" style profile` } : null;
}

const when = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';

async function listTag(arg) {
  const r = await resolve(arg);
  if (!r) return `STYLE_HISTORY: no profile called "${String(arg).trim()}". Profiles: his own style (default), tate or any named style profile that exists, voice (S.C.R.I.B.E.), owner (How Mr. Burrus Works).`;
  const cur = asString(await getSetting(r.key, '')).trim();
  const list = await readHistory(r.key);
  const head = `${r.label}: now = ${cur ? summaryOf(cur) : '(nothing saved)'}`;
  if (!list.length) return `${head}\nNo earlier versions saved yet (history starts the first time it is replaced).`;
  return `${head}\nEarlier versions, newest first (the last ${KEEP} are kept):\n${list.map((e, i) => `${i + 1}. ${when(e.at)} — replaced by ${e.source}: ${e.summary}`).join('\n')}\nRestore one with [STYLE_RESTORE: ${String(arg || '').trim() || 'style'} | N] (only on his own go).`;
}

async function restoreTag(arg, { asked = '' } = {}) {
  const own = require('./ownerWords');
  if (!own.own(asked)) return 'STYLE_RESTORE refused: it only runs on his own message (not a bot-sent turn, pasted document, worker or wake-up). Nothing restored.';
  if (!(await require('./intentJudge').orders('style restore', asked, "restore (roll back to) an earlier saved version of a persona's style, prompt or voice"))) return 'STYLE_RESTORE refused: his message this turn is not an order to restore a version (a question, or about something else). Nothing restored. Ask him which version he wants back.';
  const a = String(arg || '');
  const parts = a.split('|').map((x) => x.trim());
  const nameArg = parts.length > 1 ? parts[0] : (/^\d+$/.test(parts[0]) ? '' : parts[0]);
  const pick = parts.length > 1 ? parts[1] : (/^\d+$/.test(parts[0]) ? parts[0] : '');
  const r = await resolve(nameArg);
  if (!r) return `STYLE_RESTORE: no profile called "${nameArg}". Nothing restored.`;
  const list = await readHistory(r.key);
  if (!list.length) return `STYLE_RESTORE: ${r.label} has no earlier versions saved. Nothing restored.`;
  const n = pick ? Number(pick.replace(/^#/, '')) : 1;
  if (!Number.isInteger(n) || n < 1 || n > list.length) return `STYLE_RESTORE: pick a number 1-${list.length} (see [STYLE_HISTORY]). Nothing restored.`;
  const v = list[n - 1];
  let value = v.value;
  if (r.key === 'owner_profile') value = require('./ownerProfile').normalize('', v.value); // pinned rules stay
  await replace(r.key, value, `restore of version ${n} (${when(v.at)})`);
  if (r.key === 'owner_profile') await require('./ownerProfile').mirror(value).catch((e) => console.error(`profile history failed: owner profile Drive mirror: ${e.message}`));
  return `STYLE_RESTORE: ✓ ${r.label} is back to the version from ${when(v.at)}: ${v.summary}. What it replaced is saved too, so this can be undone.`;
}

async function tag(name, arg, ctx = {}) {
  if (name === 'STYLE_HISTORY') return listTag(arg);
  if (name === 'STYLE_RESTORE') return restoreTag(arg, ctx);
  return '';
}

const TOOLS = ' - [STYLE_HISTORY: profile] — lists the saved earlier versions of a learned profile (date, what replaced it, summary). profile = nothing (his own editing style), tate or another style name, voice (S.C.R.I.B.E.), owner (How Mr. Burrus Works). [STYLE_RESTORE: profile | N] puts version N back (1 = the newest earlier one), only on his own order to restore; the version it replaces is saved too. When he says restore without naming a version, emit [STYLE_HISTORY] first and tell him the saved versions (or that none exist yet), then restore the one he picks (or version 1 if he says the newest). Say it is restored only after the receipt says so, and quote what the receipt says.';

module.exports = { replace, tag, listTag, restoreTag, readHistory, summaryOf, resolve, TOOLS, KEEP, BUILTIN };
