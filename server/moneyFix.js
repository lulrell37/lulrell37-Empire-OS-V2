// Fixing the money log (owner, 2026-12-23: "ara says atlas cant edit money stuff"). Entries could be added ([ADD_REVENUE], the
// Gmail reader, the stores) and never corrected or taken out, so "make sure we're not tracking bad numbers" could not be done
// by anybody. A.T.L.A.S. and A.R.A. can now read the entries with their ids, correct one, take one out, and put it back.
// This is the RECORD of money only: nothing here moves, sends or trades a cent. Only on his order; every change keeps the
// entry as it was first, so each one can be undone. An email whose entry was taken out is never logged again.
// node server/scripts/test-money-fix.js
const ss = require('./syncStore');
const KEY = 'money_fixes', KEEP = 500, SHOW = 60;
const usd = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const out = (d) => String(d.type).toLowerCase() === 'expense';
const line = (d) => `${String(d.date || 'no date').slice(0, 10)} ${out(d) ? 'OUT' : 'IN'} ${usd(d.amount)} · ${d.business || 'Personal'} · ${String(d.note || 'no note').replace(/^auto · /, '').slice(0, 110)}`;
let chain = Promise.resolve();
const inLine = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; }; // one change at a time: two at once would lose one's undo

async function load() { const raw = await ss.getSetting(KEY, '{}'); let s; try { s = (typeof raw === 'string' ? JSON.parse(raw || '{}') : raw) || {}; } catch { throw new Error('the list of earlier fixes could not be read'); } return { n: 0, list: [], ...s }; }
const save = (s) => ss.setSetting(KEY, JSON.stringify({ ...s, list: s.list.slice(-KEEP) }));
const short = (id, rows) => { const t = String(id); for (let n = 6; n < t.length; n++) if (rows.filter((r) => String(r.sync_id).startsWith(t.slice(0, n))).length === 1) return t.slice(0, n); return t; };

async function log(arg) {
  const rows = await ss.syncedRows('revenue'), [what, when] = String(arg || '').split('|').map((x) => x.trim());
  const month = /\b(20\d\d-\d\d)\b/.exec(arg || ''), m = month ? month[1] : /\ball\b/i.test(when || '') ? '' : ss.todayET().slice(0, 7);
  const words = norm(String(what || '').replace(/\b20\d\d-\d\d(-\d\d)?\b/g, '')).split(' ').filter((w) => w && w !== 'all');
  const hit = rows.filter((r) => String(r.date || '').startsWith(m) && words.every((w) => norm(`${r.business} ${r.note} ${r.payee || ''} ${r.type} ${r.amount}`).includes(w))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!hit.length) return `MONEY_LOG: nothing logged for "${arg || 'this month'}"${m ? ` in ${m}` : ''}. Add | all to look at every month.`;
  return `MONEY_LOG ${m || 'all months'}: ${hit.length} entries.\n${hit.slice(0, SHOW).map((r) => `[${short(r.sync_id, rows)}] ${line(r)}`).join('\n')}${hit.length > SHOW ? `\n…${hit.length - SHOW} more: name a business or a word to narrow it.` : ''}\nThe id in brackets is what MONEY_FIX takes.`;
}

async function allowed(asked, persona) {
  const J = require('./intentJudge');
  if (!J.his(asked)) return false;
  let context = '';
  try { const C = require('./routes/chat'); for (const id of new Set(['ara', persona])) { const a = (await C.thread(id, 4)).filter((r) => r.role === 'assistant').pop(); if (a) context += `What ${id === 'ara' ? 'A.R.A.' : 'A.T.L.A.S.'} last told him: """${a.content.slice(-900)}"""\n`; } } catch (e) { console.error(`money fix failed: reading what he was last told: ${e.message}`); /* judged on his words alone */ }
  return J.orders('money fix', asked, 'correct his money records: fix, change, clean up, move or remove entries that are wrong, doubled or not real income or spending (telling them a number is wrong and should not be tracked counts; so does a yes to their offer to fix entries)', { context });
}

async function pick(id) {
  const t = String(id || '').replace(/[[\]#\s]/g, ''), rows = await ss.syncedRows('revenue');
  const hit = t.length < 4 ? [] : rows.filter((r) => String(r.sync_id) === t).length ? rows.filter((r) => String(r.sync_id) === t) : rows.filter((r) => String(r.sync_id).startsWith(t));
  if (hit.length !== 1) throw new Error(hit.length ? `"${t}" matches ${hit.length} entries; use the whole id` : `no entry has the id "${t}"; [MONEY_LOG: words] shows them`);
  return hit[0];
}

async function changes(text) {
  const set = {};
  for (const part of String(text).split(';')) {
    const m = /^\s*(amount|type|business|date|note)\s*=\s*([\s\S]*?)\s*$/i.exec(part);
    if (!m) { if (part.trim()) throw new Error(`"${part.trim().slice(0, 40)}" is not something I can change (amount, type, business, date, note)`); continue; }
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'amount') { const n = Number(v.replace(/[$,\s]/g, '')); if (!(n > 0 && n < 1e6)) throw new Error(`"${v}" is not an amount`); set.amount = +n.toFixed(2); }
    if (k === 'type') { if (!/^(in|income|out|expense)$/i.test(v)) throw new Error('type is in or out'); set.type = /^(in|income)$/i.test(v) ? 'income' : 'expense'; }
    if (k === 'date') { if (!/^20\d\d-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v || v > ss.todayET()) throw new Error(`"${v}" is not a date that has happened (YYYY-MM-DD)`); set.date = v; }
    if (k === 'note') { if (!v) throw new Error('the note is empty'); set.note = v.slice(0, 200); }
    if (k === 'business') {
      const list = (await ss.syncedRows('business_targets')).map((b) => b.business).filter(Boolean), near = list.filter((b) => norm(b).includes(norm(v)));
      set.business = /^personal$/i.test(v) ? 'Personal' : list.find((b) => norm(b) === norm(v)) || (norm(v) && near.length === 1 ? near[0] : null);
      if (!set.business) throw new Error(`"${v}" isn't on his list of businesses (${list.join(', ')})`);
    }
  }
  if (!Object.keys(set).length) throw new Error('nothing to change was given');
  return set;
}

async function fix(arg, persona) {
  const [id, what, ...why] = String(arg || '').split('|').map((x) => x.trim()), reason = why.join(' | ');
  if (!id || !what || reason.length < 5) throw new Error('it needs id | remove, or id | amount=…; type=in/out; business=…; date=…; note=… | why, with the proof');
  const { sync_id, ...was } = await pick(id), remove = /^(remove|delete|take out)$/i.test(what), set = remove ? null : await changes(what);
  if (set && Object.entries(set).every(([k, v]) => String(was[k]) === String(v))) return `that entry already says that: ${line(was)}`;
  const s = await load(), now = Date.now(), n = ++s.n;
  s.list.push({ n, id: sync_id, was, now: set ? { ...was, ...set } : null, why: reason.slice(0, 300), by: persona, at: now }); await save(s); // kept before it is touched
  try {
    if (remove) {
      if (was.source_email) await never(was.source_email);
      await require('./personaTools').deleteSyncRow('revenue', sync_id);
    } else await ss.upsertSyncRow('revenue', sync_id, { ...was, ...set, updated_at: now });
  } catch (e) { const t = await load(); t.list = t.list.filter((x) => x.n !== n); await save(t); throw e; }
  const left = (await ss.syncedRows('revenue')).find((r) => r.sync_id === sync_id); // read back, never assumed
  if (remove ? left : !left || Object.entries(set).some(([k, v]) => String(left[k]) !== String(v))) throw new Error('the change did not take; the log is as it was');
  return remove ? `✓ fix ${n}: taken out: ${line(was)}. Why: ${reason}` : `✓ fix ${n}: was ${line(was)}; now ${line(left)}. Why: ${reason}`;
}
async function never(email) { let a; try { a = JSON.parse(await ss.getSetting('money_sweep_seen', '[]')) || []; } catch { a = []; } if (!a.includes(email)) await ss.setSetting('money_sweep_seen', JSON.stringify([...a, email].slice(-4000))); }

async function undo(arg) {
  const s = await load(), t = String(arg || '').replace(/[^0-9]/g, ''), f = t ? s.list.find((x) => x.n === Number(t)) : [...s.list].reverse().find((x) => !x.undone);
  if (!f) throw new Error(t ? `there is no fix ${t}` : 'there is nothing to undo');
  if (f.undone) return `fix ${f.n} was already undone`;
  const later = s.list.find((x) => x.id === f.id && x.n > f.n && !x.undone); if (later) throw new Error(`fix ${later.n} changed the same entry after it; undo that one first`);
  await ss.upsertSyncRow('revenue', f.id, { ...f.was, updated_at: Date.now() }); f.undone = Date.now(); await save(s);
  return `✓ fix ${f.n} undone, the entry is back as it was: ${line(f.was)}`;
}
const monthLine = async () => { const m = ss.todayET().slice(0, 7), r = (await ss.syncedRows('revenue')).filter((x) => String(x.date || '').startsWith(m)), sum = (o) => r.filter((x) => out(x) === o).reduce((t, x) => t + (Number(x.amount) || 0), 0), i = sum(false), o = sum(true); return `The log for ${m} now adds up to ${usd(i)} in, ${usd(o)} out, ${i < o ? '-' : ''}${usd(Math.abs(i - o))} net.`; };

const TAGS = new Set(['MONEY_LOG', 'MONEY_FIX', 'MONEY_UNDO', 'MONEY_FIXES']);
async function tag(name, arg, { asked = '', persona = 'atlas' } = {}) {
  if (name === 'MONEY_LOG') return log(arg);
  if (name === 'MONEY_FIXES') { const s = await load(); return `MONEY_FIXES:\n${s.list.slice(-30).map((f) => `${f.n}. ${f.undone ? '(undone) ' : ''}${line(f.was)} → ${f.now ? line(f.now) : 'taken out'} — ${f.why}`).join('\n') || 'no entry was ever changed.'}`; }
  if (!(await allowed(asked, persona))) return `${name}: NOT done. His money log changes only when he says to fix or remove something. Show him what looks wrong and ask once.`;
  return inLine(async () => { try { return `${name}: ${await (name === 'MONEY_UNDO' ? undo(arg) : fix(arg, persona))}\n${await monthLine()}`; } catch (e) { return `${name}: NOT done, ${e.message}.`; } });
}
const TOOL = ` - YOU CAN CORRECT HIS MONEY LOG. Never say it can't be edited.
 - [MONEY_LOG: business or words | YYYY-MM or all] — the entries with their ids. Read them first, always.
 - [MONEY_FIX: id | remove | why] — takes one out. [MONEY_FIX: id | amount=; type=in/out; business=; date=YYYY-MM-DD; note= | why] — corrects one; give only what changes. One tag per entry, on his order. "why" is the proof.
 - Two entries for one charge (Cash App and Google Play both emailed about it): keep one, remove the other. Only when their notes, dates and amounts, or the emails, show it is one charge; equal amounts alone can be real separate buys, so say you're not sure and ask. Money moved between his own accounts or into trading is not spending: take it out. What he says about his own money is proof.
 - [MONEY_UNDO: number or last] — puts it back exactly. [MONEY_FIXES] — every change made. Only a ✓ receipt means it changed; then give him the new total from the receipt.`;
module.exports = { TAGS, TOOL, tag, load };
