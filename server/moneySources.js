// Where his money comes from, put on the right business (owner, 2026-12-21: "atlas needs to monitor where money is coming from to
// put it towards the correct business, she kinda does already but i dont know if she does to that extent"). She didn't: every email
// was guessed fresh, and two months of payments from the same customer sat under "Personal".
//
// app_settings.money_sources remembers who pays (or is paid) and which business that is. A known one is filed by code, never guessed
// again. Money in from someone she can't place ($150+, or 3+ payments, in 60 days) is asked about once, in one short message; his
// answer ([MONEY_SOURCE: who | business]) is remembered and everything already logged from them moves too.
// Money somebody gives him FOR materials, gas, paint or supplies is not income ("if it says for materials how is that business
// income?"): it covers a cost and passes through. It stays out of every business and out of what he earned, and is shown apart.
// Failures log `money watch failed: why`. node server/scripts/test-money-sources.js
const { syncedRows, upsertSyncRow, getSetting, setSetting } = require('./syncStore');
const KEY = 'money_sources';
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function load() { const raw = await getSetting(KEY, '{}'); let s = {}; try { s = (typeof raw === 'string' ? JSON.parse(raw || '{}') : raw) || {}; } catch { s = {}; } return { rules: {}, asked: {}, ...s }; }
const save = (s) => setSetting(KEY, JSON.stringify(s));

// Who the money came from: what she read off the email, else the name in the note ("Payment from Daniel Haynes for materials").
function payer(r) {
  if (norm(r.payee)) return String(r.payee).trim();
  const m = /\b(?:from|by|to)\s+((?:[A-Z][\w'.-]+)(?:\s+[A-Z][\w'.-]+){0,2})/.exec(String(r.note || ''));
  return m ? m[1].trim() : '';
}
const ruleFor = (r, rules) => { const p = norm(payer(r)); return p && Object.prototype.hasOwnProperty.call(rules, p) ? rules[p] : null; };

// For the model: what is already known, as facts.
function known(rules) {
  const l = Object.values(rules).map((x) => `${x.name} = ${x.business}`);
  return l.length ? `\nWHO IS WHO (he told you; use exactly): ${l.slice(-80).join('; ')}.` : '';
}
const COVERS = /\b(?:for|towards?|cover(?:s|ing)?)\s+(?:the\s+|some\s+|more\s+|his\s+|job\s+)*(?:materials?|supplies|gas|fuel|paint|parts|lumber|tools|equipment|expenses?|receipts?)\b|\breimburse(?:d|ment)?\b/i;
const covers = (r) => String(r.type || 'income').toLowerCase() !== 'expense' && COVERS.test(String(r.note || ''));
const income = (r) => String(r.type || 'income').toLowerCase() !== 'expense' && !covers(r);
const since = (days) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(Date.now() - days * 86400e3);
const usd = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Money in she can't put on a business yet, biggest first.
function unplaced(rows, rules, from = since(60)) {
  const by = {};
  for (const r of rows) {
    if (!income(r) || r.transfer_flag || String(r.date || '') < from || norm(r.business || 'Personal') !== 'personal') continue;
    const p = payer(r); if (!p || rules[norm(p)] || require('./moneyWatch').ownName(p)) continue;
    const x = by[norm(p)] = by[norm(p)] || { name: p, total: 0, n: 0, notes: new Set() };
    x.total += Number(r.amount) || 0; x.n++;
    const f = /\bfor\s+(.{3,40})$/i.exec(String(r.note || '')); if (f) x.notes.add(f[1].trim());
  }
  return Object.values(by).map((x) => ({ ...x, notes: [...x.notes].slice(0, 3) })).sort((a, b) => b.total - a.total);
}
const line = (x) => `${x.name}: ${usd(x.total)} in ${x.n} payment${x.n === 1 ? '' : 's'}${x.notes.length ? ` (${x.notes.join(', ')})` : ''}`;

async function askOnce(send) {
  const s = await load(), l = unplaced(await syncedRows('revenue'), s.rules).filter((x) => (x.total >= 150 || x.n >= 3) && !s.asked[norm(x.name)]).slice(0, 4);
  if (!l.length) return 0;
  await send(`💰 A.T.L.A.S. → A.R.A.: money came in that I can't put on a business yet:\n${l.map((x) => `- ${line(x)}`).join('\n')}\nWhich business is each one, or is it personal? Tell me once and I'll file it right from now on, and move what's already logged.`);
  for (const x of l) s.asked[norm(x.name)] = Date.now(); // marked once it really went out
  await save(s); return l.length;
}

async function teach(arg, { asked = '' } = {}) {
  if (!require('./intentJudge').his(asked)) return 'MONEY_SOURCE: only his own message says whose money is whose. Nothing changed.';
  const [who, biz] = String(arg || '').split('|').map((x) => (x || '').trim());
  if (!norm(who) || !biz) return 'MONEY_SOURCE needs who | business (or Personal). Nothing changed.';
  const list = (await syncedRows('business_targets')).map((b) => b.business).filter(Boolean);
  const business = /^personal$/i.test(biz) ? 'Personal' : list.find((b) => norm(b) === norm(biz)) || (list.filter((b) => norm(b).includes(norm(biz))).length === 1 ? list.find((b) => norm(b).includes(norm(biz))) : null);
  if (!business) return `MONEY_SOURCE: "${biz}" isn't on his list of businesses (${list.join(', ')}). If it's a new one, [ADD_BUSINESS: ${biz} | monthly | weekly | note] first, then this again. Nothing changed.`;
  const s = await load(), rows = await syncedRows('revenue');
  // a first name alone only when one payer has it
  const names = [...new Map(rows.map((r) => [norm(payer(r)), payer(r)]).filter(([k]) => k)).entries()];
  const hit = names.filter(([k]) => k === norm(who)), near = hit.length ? hit : names.filter(([k]) => ` ${k} `.includes(` ${norm(who)} `));
  if (near.length > 1) return `MONEY_SOURCE: more than one matches "${who}": ${near.map((x) => x[1]).join(', ')}. Nothing changed; say which.`;
  const name = near.length ? near[0][1] : who;
  s.rules[norm(name)] = { name, business, at: Date.now() }; await save(s);
  let n = 0, total = 0;
  for (const r of rows) { if (norm(payer(r)) !== norm(name) || r.business === business || (covers(r) && business !== 'Personal')) continue; const { sync_id, ...data } = r; await upsertSyncRow('revenue', sync_id, { ...data, business, updated_at: Date.now() }); n++; total += Number(r.amount) || 0; }
  return `MONEY_SOURCE: ✓ ${name} is ${business} from now on.${n ? ` ${n} earlier entr${n === 1 ? 'y' : 'ies'} (${usd(total)}) moved there.` : ''}`;
}

async function text() {
  const s = await load(), from = since(60), rows = (await syncedRows('revenue')).filter((r) => String(r.date || '') >= from && income(r)), by = {};
  for (const r of rows) { const b = r.business || 'Personal'; const x = by[b] = by[b] || {}; const p = payer(r) || String(r.note || '').split('·')[1] || 'unnamed'; x[p.trim()] = (x[p.trim()] || 0) + (Number(r.amount) || 0); }
  const u = unplaced(rows, s.rules), pass = (await syncedRows('revenue')).filter((r) => String(r.date || '') >= from && covers(r)), passed = pass.reduce((t, r) => t + (Number(r.amount) || 0), 0);
  return `Money in, last 60 days, by business and who it came from:\n${Object.entries(by).map(([b, x]) => `- ${b}: ${Object.entries(x).sort((a, c) => c[1] - a[1]).slice(0, 8).map(([p, n]) => `${p} ${usd(n)}`).join(', ')}`).join('\n') || 'nothing logged'}${u.length ? `\nNot on a business yet (counted as Personal until he says):\n${u.slice(0, 10).map((x) => `- ${line(x)}`).join('\n')}` : ''}${pass.length ? `\nNOT income: ${usd(passed)} in ${pass.length} payments given to him for materials, gas and supplies. It covers costs and passes through; never count it as earned.` : ''}`;
}
const TAGS = new Set(['MONEY_SOURCE', 'MONEY_SOURCES']);
const tag = async (name, arg, o) => (name === 'MONEY_SOURCES' ? `MONEY_SOURCES:\n${await text()}` : teach(arg, o));
const TOOL = ' - [MONEY_SOURCES] — where his money comes from: every business and who pays it, and what isn\'t on a business yet. [MONEY_SOURCE: who | business or Personal] — he tells you whose money that is ("Daniel is my painting work"): remembered for good, and what was already logged moves too. One tag per person.';
module.exports = { covers, payer, ruleFor, known, unplaced, askOnce, teach, text, tag, TAGS, TOOL, load };
