// What the executive meeting knows about its own numbers (owner, 2026-12-23: the regroup called figures "corrected" while every wrong
// entry was still in the log, and called $124 a mystery charge after A.R.A. had told him it was Replit and Grok). Pure code:
// the real entries behind each total, which look logged twice, and whether anything was really changed.
// node server/scripts/test-exec-breakdown.js
const DAY = 86400e3;
const $ = (n) => `$${Number(n || 0).toFixed(2)}`;
const day = (s) => Date.parse(`${String(s || '').slice(0, 10)}T12:00:00Z`);

// rows: [{ data, deleted, updated_at }] straight from the log; names: his active businesses; month: 'YYYY-MM'
function books(rows, names, month, now) {
  const live = rows.filter((r) => !r.deleted && r.data).map((r) => r.data);
  const L = [], doubt = [];
  for (const name of names) {
    const mine = live.filter((d) => String(d.business || '').toLowerCase() === name.toLowerCase() && String(d.date || '').startsWith(month)).sort((a, b) => Number(b.amount) - Number(a.amount));
    if (!mine.length) continue;
    const show = (d) => `${String(d.date).slice(5, 10)} ${String(d.type).toLowerCase() === 'expense' ? 'OUT' : 'IN'} ${$(d.amount)} ${String(d.note || 'no note').replace(/^auto · /, '').slice(0, 90)}`;
    L.push(`- ${name}: ${mine.slice(0, 14).map(show).join('; ')}${mine.length > 14 ? `; and ${mine.length - 14} smaller ones` : ''}`);
    const left = [...mine];
    while (left.length) {
      const a = left.shift(), same = left.filter((b) => Number(b.amount) === Number(a.amount) && String(b.type) === String(a.type) && Math.abs(day(b.date) - day(a.date)) <= 2 * DAY);
      if (!same.length) continue;
      for (const b of same) left.splice(left.indexOf(b), 1);
      doubt.push(`${name}: ${$(a.amount)} logged ${same.length + 1} times around ${String(a.date).slice(5, 10)}`);
    }
  }
  const changed = rows.filter((r) => now - Number(r.updated_at) < 3 * DAY && (r.deleted || (r.data && Number(r.data.created_at) && Number(r.updated_at) - Number(r.data.created_at) > 60e3))).length;
  const settled = changed > 0 && !doubt.length;
  const text = [`THE ENTRIES BEHIND THIS MONTH'S TOTALS (what each charge is; never call one of these unidentified):`, L.join('\n') || 'none logged',
    doubt.length ? `MAY BE LOGGED TWICE (nobody has settled these): ${doubt.join('; ')}.` : '',
    settled ? `CORRECTIONS: ${changed} entries were changed in the last 3 days and nothing looks doubled.` : `CORRECTIONS: ${changed ? `${changed} entries were changed in the last 3 days, but the doubled ones above are still there` : 'no entry has been changed or removed in the last 3 days'}. So the totals are NOT corrected. Nobody in this meeting may call them corrected, cleaned up or settled; say what is still wrong in them.`].filter(Boolean).join('\n');
  return { text, settled, changed, doubt };
}

const WHAT = "(?:numbers|figures|books|totals|entries|records|ledger)", DONE = '(?:corrected|cleaned[- ]up|clean|fixed|settled|verified|accurate|right now|sorted)';
const BEFORE = new RegExp(`\\b(?:corrected|cleaned[- ]up|fixed|settled|verified|accurate)\\s+(?:\\w+\\s+)?${WHAT}\\b(?:\\s+stand)?`, 'i');
const AFTER = new RegExp(`\\b${WHAT}\\s+(?:(?:are|is|were|have been|has been|got|get|stand|now|all|finally)\\s+){1,3}${DONE}\\b`, 'i');
const OPEN = /\b(?:not|never|no|until|once|pending|need|needs|wait|waiting|before|after|when|if|without|want|get|getting|isn't|aren't|haven't)\b[^.!?;:]{0,40}$/i;
// "the numbers are corrected", said of a log nobody corrected. Returns the words, or ''.
function falselyFixed(text) {
  for (const re of [BEFORE, AFTER]) {
    const g = new RegExp(re.source, 'gi'); let m;
    while ((m = g.exec(String(text || '')))) if (!OPEN.test(String(text).slice(Math.max(0, m.index - 60), m.index))) return m[0];
  }
  return '';
}
function honest(text, settled) {
  let t = String(text || '');
  if (settled) return t;
  for (let i = 0, x; i < 6 && (x = falselyFixed(t)); i++) t = t.replace(x, (w) => (BEFORE.test(w) ? 'numbers as logged (not corrected yet)' : 'numbers are not corrected yet'));
  return t;
}
module.exports = { books, falselyFixed, honest };
