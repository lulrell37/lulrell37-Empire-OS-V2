// What every code worker run costs, measured (owner, 2026-11-30: deciding whether to stay on Claude
// Max, "the usage numbers must be real"), and which plugins each run had on.
//
//  1. worker.yml takes the numbers from Claude Code's own JSON result (usage, total_cost_usd,
//     duration_ms, num_turns, modelUsage) and posts them in a hidden <!-- worker-usage --> issue
//     comment (one per run) next to <!-- worker-plan -->. runCode (workers.js) calls `fromComments`
//     in its poll; each run is appended once to app_settings.worker_usage, kept 90 days.
//  2. The persona subscription calls (claudeSub.js) report their result event to `recordCli`:
//     a daily total in app_settings.claude_cli_usage (calls, tokens, cost), flushed every 30 s.
//  3. [WORKER_USAGE] / [WORKER_USAGE: days] (J.A.R.V.I.S., A.R.A.) reads both.
//  4. `plugins(w)` decides which plugins a run asks for (worker-run payload); the runner's scan gate
//     (scripts/worker-plugins.sh) still decides what is actually installed.
// Cost is the CLI's own estimate at API list prices; on a Max login it is what the run WOULD cost,
// not a bill — it is the right number to compare runs and to see what uses the weekly limit.
// Failures log "worker usage failed: …" for the sentinel. node server/scripts/test-worker-usage.js.
const KEY = 'worker_usage';
const CLI_KEY = 'claude_cli_usage';
const KEEP_DAYS = 90;
const MIN_SAMPLE = 5; // runs on EACH side before a with / without comparison is shown
const PLUGIN_KEYS = ['ponytail', 'unslop', 'egm', 'setup'];
const PURPOSES = ['owner', 'feature', 'claimfix', 'annoyance', 'review', 'gapaudit', 'fixverify', 'autofix', 'rebase', 'integration'];
// A worker he ordered has no purpose on the server ('' → owner); anything unknown is kept as "other".
const purposeOf = (x) => { const p = String(x || '').toLowerCase().replace(/[^a-z]/g, ''); return !p ? 'owner' : PURPOSES.includes(p) ? p : 'other'; };
const RESULTS = ['DONE', 'PARTLY DONE', 'FAILED', 'CONTINUE'];
// Big build = the design-then-review flow pays off. Characters of task text; a later leg is always big.
const EGM_MIN_CHARS = () => Number(process.env.WORKER_EGM_MIN_CHARS) || 2500;
// Front-end / HTML work only (Unslop restyles UI, so it must not touch a server fix).
const FRONT_END = /\b(html|css|front-?end|landing page|web ?site|webpage|web page|site-empire|site desk|siteDesk|ui|ux|stylesheet|tailwind|react native screen|hero section)\b/i;

const store = () => require('./syncStore');
const etDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms));
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const round = (x, n = 4) => Math.round(num(x) * 10 ** n) / 10 ** n;
const usd = (x) => `$${num(x).toFixed(2)}`;
const fmtN = (x) => (num(x) >= 1e6 ? `${(num(x) / 1e6).toFixed(2)}M` : num(x) >= 1e3 ? `${(num(x) / 1e3).toFixed(1)}k` : String(Math.round(num(x))));

// ── one run's comment ────────────────────────────────────────────────────────────────────────
// "<!-- worker-usage -->\n{json}" → a clean entry, or null (never throws).
function parseUsageComment(body) {
  const s = String(body || '');
  if (!/<!-- worker-usage/.test(s)) return null;
  const m = /\{[\s\S]*\}/.exec(s.replace(/<!--[\s\S]*?-->/g, ''));
  if (!m) return null;
  let j; try { j = JSON.parse(m[0]); } catch { return null; }
  if (!j || typeof j !== 'object') return null;
  const res = String(j.result || '').toUpperCase();
  return {
    worker: num(j.worker), leg: num(j.leg) || 1,
    model: String(j.model || '').slice(0, 120),
    input: num(j.input), output: num(j.output), cache_read: num(j.cache_read), cache_creation: num(j.cache_creation),
    cost_usd: round(j.cost_usd), duration_s: num(j.duration_s), turns: num(j.turns),
    result: RESULTS.includes(res) ? res : 'FAILED',
    purpose: j.purpose ? purposeOf(j.purpose) : undefined,
    plugins: (Array.isArray(j.plugins) ? j.plugins : []).map((p) => String(p).toLowerCase()).filter((p) => PLUGIN_KEYS.includes(p)),
  };
}

let chain = Promise.resolve();
// Append one run; the same worker + leg + comment id is never counted twice. Never throws.
function record(entry, { id, now = Date.now(), title = '' } = {}) {
  chain = chain.then(async () => {
    const data = roll(await load(), now);
    const key = `${entry.worker}:${entry.leg}:${id || ''}`;
    if (data.entries.some((e) => e.key === key)) return;
    data.entries.push({ ...entry, key, t: now, title: String(title).slice(0, 80) });
    await store().setSetting(KEY, JSON.stringify(data));
  }).catch((e) => console.error(`worker usage failed: ${e && e.message ? e.message : e}`));
  return chain;
}

// Called from runCode's poll with the issue's comments. Marks each comment seen on the worker.
function fromComments(w, comments, { update } = {}) {
  try {
    const seen = new Set(w.usageSeen || []);
    for (const c of comments || []) {
      if (!c || !/<!-- worker-usage/.test(c.body || '') || seen.has(c.id)) continue;
      const e = parseUsageComment(c.body);
      seen.add(c.id);
      if (!e) { console.error(`worker usage failed: #${w.id} comment ${c.id} wasn't readable`); continue; }
      record({ ...e, worker: e.worker || w.id, purpose: purposeOf(w.purpose || e.purpose) }, { id: c.id, title: w.title });
    }
    if (update && seen.size !== (w.usageSeen || []).length) update(w, { usageSeen: [...seen] });
  } catch (e) { console.error(`worker usage failed: ${e.message}`); }
}

// ── storage ──────────────────────────────────────────────────────────────────────────────────
async function load() {
  try {
    const d = JSON.parse((await store().getSetting(KEY, '{}')) || '{}');
    return { entries: Array.isArray(d.entries) ? d.entries : [], days: d.days && typeof d.days === 'object' ? d.days : {} };
  } catch { return { entries: [], days: {} }; }
}
// Older than KEEP_DAYS rolls into per-day totals, so history never vanishes silently.
function roll(data, now = Date.now()) {
  const out = { entries: [], days: { ...(data.days || {}) } };
  const cutoff = now - KEEP_DAYS * 86400000;
  for (const e of data.entries || []) {
    if (e.t >= cutoff) { out.entries.push(e); continue; }
    const d = etDay(e.t), day = out.days[d] || { runs: 0, cost_usd: 0, input: 0, output: 0, cache_read: 0, cache_creation: 0 };
    out.days[d] = { runs: day.runs + 1, cost_usd: round(day.cost_usd + e.cost_usd), input: day.input + e.input, output: day.output + e.output, cache_read: day.cache_read + e.cache_read, cache_creation: day.cache_creation + e.cache_creation };
  }
  return out;
}

// ── the subscription calls (claudeSub.js) and J.A.R.V.I.S.'s engine turns ────────────────────
// Daily totals PLUS per-source rows: days[day] = { calls, input, output, cache_read, cache_creation,
// cost_usd, seconds, sources: { label: { calls, failed, …same numbers, turns, fresh, resumed } },
// unlabeled_files: { file: calls } }. A source is "persona: round", a desk's name, "jarvis engine",
// or "unlabeled" (its calling file is counted in unlabeled_files and logged once per file).
const MAX_SOURCES = 150; // distinct labels per day; the rest go in "other" so the setting can't grow without bound
const NUMS = ['calls', 'failed', 'input', 'output', 'cache_read', 'cache_creation', 'cost_usd', 'seconds', 'turns', 'fresh', 'resumed'];
const blank = () => Object.fromEntries(NUMS.map((k) => [k, 0]));
const addInto = (o, v) => { for (const k of NUMS) o[k] = k === 'cost_usd' ? round(num(o[k]) + num(v[k])) : num(o[k]) + num(v[k]); return o; };
const warned = new Set();
let pending = null, timer = null;
// `result` is the CLI's stream-json result event. opts: { source, file, ok, turns, fresh } (fresh: true new
// session, false resumed, undefined n/a). Cheap and never throws; flushed every 30 s.
function recordCli(result, opts = {}, now = Date.now()) {
  try {
    if (!result || typeof result !== 'object') return;
    if (typeof opts === 'number') { now = opts; opts = {}; } // old signature recordCli(result, now)
    const u = result.usage || {};
    const day = etDay(now);
    const p = pending || (pending = {});
    const d = (p[day] = p[day] || { ...blank(), sources: {}, unlabeled_files: {} });
    const one = { calls: 1, failed: opts.ok === false ? 1 : 0, input: num(u.input_tokens), output: num(u.output_tokens), cache_read: num(u.cache_read_input_tokens), cache_creation: num(u.cache_creation_input_tokens), cost_usd: num(opts.cost != null ? opts.cost : result.total_cost_usd), seconds: Math.round(num(result.duration_ms) / 1000), turns: num(opts.turns != null ? opts.turns : result.num_turns), fresh: opts.fresh === true ? 1 : 0, resumed: opts.fresh === false ? 1 : 0 };
    addInto(d, one);
    let src = String(opts.source || 'unlabeled').slice(0, 60);
    if (!d.sources[src] && Object.keys(d.sources).length >= MAX_SOURCES) src = 'other';
    addInto(d.sources[src] = d.sources[src] || blank(), one);
    if (src === 'unlabeled') {
      const f = String(opts.file || 'unknown').slice(0, 60);
      d.unlabeled_files[f] = (d.unlabeled_files[f] || 0) + 1;
      if (!warned.has(f)) { warned.add(f); console.warn(`claude usage: unlabeled call from ${f} (add it to FILE_SOURCES in claudeSource.js or pass source:)`); }
    }
    if (!timer) { timer = setTimeout(() => { timer = null; flushCli(); }, 30000); if (timer.unref) timer.unref(); }
  } catch (e) { console.error(`worker usage failed: cli usage: ${e.message}`); }
}
function mergeDay(o, v) {
  addInto(o, v);
  o.sources = o.sources || {}; o.unlabeled_files = o.unlabeled_files || {};
  for (const [k, sv] of Object.entries(v.sources || {})) {
    let key = k;
    if (!o.sources[key] && Object.keys(o.sources).length >= MAX_SOURCES) key = 'other';
    addInto(o.sources[key] = o.sources[key] || blank(), sv);
  }
  for (const [f, n] of Object.entries(v.unlabeled_files || {})) o.unlabeled_files[f] = (o.unlabeled_files[f] || 0) + n;
  return o;
}
function flushCli(now = Date.now()) {
  const p = pending; pending = null;
  if (!p) return chain;
  chain = chain.then(async () => {
    let data = {}; try { data = JSON.parse((await store().getSetting(CLI_KEY, '{}')) || '{}') || {}; } catch { data = {}; }
    const days = data.days && typeof data.days === 'object' ? data.days : {};
    for (const [day, v] of Object.entries(p)) days[day] = mergeDay(days[day] || { ...blank(), sources: {}, unlabeled_files: {} }, v);
    const cutoff = etDay(now - KEEP_DAYS * 86400000);
    for (const day of Object.keys(days)) if (day < cutoff) delete days[day];
    await store().setSetting(CLI_KEY, JSON.stringify({ days }));
  }).catch((e) => {
    console.error(`worker usage failed: cli usage write: ${e && e.message ? e.message : e}`);
    pending = pending || {}; // put it back so the next flush retries, never lost
    for (const [day, v] of Object.entries(p)) pending[day] = pending[day] ? mergeDay(pending[day], v) : v;
  });
  return chain;
}

// ── plugins a run asks for ───────────────────────────────────────────────────────────────────
const defaults = { ponytail: true, unslop: true, egm: true, setup: false };
async function config() {
  let c = {}; try { c = JSON.parse((await store().getSetting('worker_plugins', '{}')) || '{}') || {}; } catch { c = {}; }
  return { ...defaults, ...c };
}
// Which plugins this run asks for. A pure function of the task and the switches, so it is testable;
// the runner's scan gate (scripts/worker-plugins.sh) still decides what is really installed.
// w: { kind, title, task, leg, purpose }.  sw: { ponytail, unslop, egm } spoken switches (true = on).
function choose(w, cfg, sw = {}) {
  const on = (k) => cfg[k] !== false && sw[k] !== false;
  const text = `${w.title || ''}\n${w.task || ''}`;
  const out = [];
  if ((w.kind || 'code') !== 'code') return out;
  if (on('ponytail') && cfg.ponytail !== false) out.push('ponytail');
  // Front-end only: look at the title and the first part of the task, not a stray word in a long brief.
  if (on('unslop') && FRONT_END.test(`${w.title || ''}\n${String(w.task || '').slice(0, 1500)}`)) out.push('unslop');
  if (on('egm') && ((w.leg || 1) > 1 || text.length >= EGM_MIN_CHARS())) out.push('egm');
  if (cfg.setup === true) out.push('setup');
  return out;
}
async function plugins(w) {
  try {
    const cfg = await config();
    const sw = {};
    for (const k of ['ponytail', 'unslop', 'egm']) sw[k] = await require('./switches').isOn(`worker_${k}`);
    return choose(w, cfg, sw);
  } catch (e) { console.error(`worker usage failed: plugin choice: ${e.message}`); return []; }
}

// ── the report ───────────────────────────────────────────────────────────────────────────────
function agg(rows) {
  const a = { runs: rows.length, cost: 0, input: 0, output: 0, cache_read: 0, cache_creation: 0, secs: 0, turns: 0, done: 0 };
  for (const r of rows) { a.cost += r.cost_usd; a.input += r.input; a.output += r.output; a.cache_read += r.cache_read; a.cache_creation += r.cache_creation; a.secs += r.duration_s; a.turns += r.turns; if (r.result === 'DONE') a.done += 1; }
  return a;
}
const avgLine = (a) => `${a.runs} run${a.runs === 1 ? '' : 's'}, avg ${usd(a.cost / a.runs)}, ${Math.round(a.secs / a.runs / 60)} min, ${Math.round(a.turns / a.runs)} turns, ${fmtN(a.output / a.runs)} output tok; DONE ${a.done}/${a.runs}`;
function report(data, cli, days = 30, now = Date.now()) {
  const since = now - days * 86400000;
  const rows = (data.entries || []).filter((e) => e.t >= since);
  const L = [`WORKER USAGE — last ${days} day${days === 1 ? '' : 's'} (measured by Claude Code itself; cost = its estimate at API list prices, so on Claude Max it is what the runs would cost, not a bill)`];
  if (!rows.length) L.push('No code-worker runs recorded in that window yet (recording starts once worker.yml carries the usage step).');
  else {
    const t = agg(rows);
    L.push(`TOTAL: ${t.runs} runs, ${usd(t.cost)}; input ${fmtN(t.input)}, output ${fmtN(t.output)}, cache read ${fmtN(t.cache_read)}, cache write ${fmtN(t.cache_creation)} tokens; ${(t.secs / 3600).toFixed(1)} h of runtime`);
    L.push(`PER RUN: ${avgLine(t)}`);
    const by = {}; for (const r of rows) { const k = r.result; (by[k] = by[k] || []).push(r); }
    L.push('BY RESULT: ' + Object.keys(by).map((k) => `${k} ${by[k].length} (${usd(agg(by[k]).cost)})`).join(' · '));
    const models = {}; for (const r of rows) { const m = r.model || 'unknown'; models[m] = (models[m] || 0) + r.cost_usd; }
    const bp = {}; for (const r of rows) { const k = r.purpose || 'unrecorded'; (bp[k] = bp[k] || []).push(r); }
    L.push('BY PURPOSE (owner = he ordered it; the rest started themselves; "unrecorded" = run before purposes were kept): ' + Object.entries(bp).sort((a, b) => agg(b[1]).cost - agg(a[1]).cost).map(([k, v]) => `${k} ${v.length} run${v.length === 1 ? '' : 's'} ${usd(agg(v).cost)}`).join(' · '));
    L.push('BY MODEL: ' + Object.entries(models).sort((a, b) => b[1] - a[1]).map(([m, c]) => `${m} ${usd(c)}`).join(' · '));
    L.push('PLUGINS (same-task difficulty is NOT controlled — bigger jobs are more likely to have plugins on, so read this as a hint, not proof):');
    for (const p of PLUGIN_KEYS) {
      const withP = rows.filter((r) => r.plugins.includes(p)), without = rows.filter((r) => !r.plugins.includes(p));
      if (!withP.length && !without.length) continue;
      if (withP.length < MIN_SAMPLE || without.length < MIN_SAMPLE) {
        L.push(`  ${p}: with ${withP.length} run${withP.length === 1 ? '' : 's'}, without ${without.length} — too few runs to compare (need ${MIN_SAMPLE}+ on each side)${withP.length ? `; with: ${avgLine(agg(withP))}` : ''}`);
      } else {
        const a = agg(withP), b = agg(without), d = a.cost / a.runs - b.cost / b.runs;
        L.push(`  ${p}: WITH ${avgLine(a)} | WITHOUT ${avgLine(b)} | ${d <= 0 ? 'cheaper' : 'dearer'} by ${usd(Math.abs(d))} per run`);
      }
    }
    const top = [...rows].sort((a, b) => b.cost_usd - a.cost_usd).slice(0, 3);
    L.push('COSTLIEST: ' + top.map((r) => `#${r.worker}${r.leg > 1 ? ` run ${r.leg}` : ''} ${usd(r.cost_usd)}${r.title ? ` "${r.title}"` : ''}`).join(' · '));
  }
  const cd = Object.entries((cli && cli.days) || {}).filter(([d]) => d >= etDay(since)).sort();
  if (cd.length) {
    const sum = cd.reduce((s, [, v]) => ({ calls: s.calls + num(v.calls), cost: s.cost + num(v.cost_usd), out: s.out + num(v.output), inp: s.inp + num(v.input) }), { calls: 0, cost: 0, out: 0, inp: 0 });
    L.push(`CLAUDE SUBSCRIPTION CALLS (persona calls + J.A.R.V.I.S.'s engine, daily totals): ${sum.calls} calls, ${usd(sum.cost)}, input ${fmtN(sum.inp)}, output ${fmtN(sum.out)} tokens`);
    L.push('  ' + cd.slice(-7).map(([d, v]) => `${d.slice(5)}: ${v.calls} calls ${usd(v.cost_usd)}`).join(' · '));
    const src = {}, files = {};
    for (const [, v] of cd) {
      for (const [k, sv] of Object.entries(v.sources || {})) addInto(src[k] = src[k] || blank(), sv);
      for (const [f, n] of Object.entries(v.unlabeled_files || {})) files[f] = (files[f] || 0) + n;
    }
    const names = Object.keys(src), labeled = names.reduce((n, k) => n + src[k].calls, 0);
    if (!names.length) L.push('  BY SOURCE: not recorded yet (sources are kept from the first call after this version is live; older days only have totals).');
    else {
      const line = ([k, v]) => `${k} ${v.calls} calls ${usd(v.cost_usd)}${v.failed ? ` (${v.failed} failed)` : ''}`;
      const days_ = Math.max(1, cd.length);
      L.push(`  TOP SOURCES BY CALLS (${labeled} calls with a source over ${days_} recorded day${days_ === 1 ? '' : 's'}): ` + Object.entries(src).sort((a, b) => b[1].calls - a[1].calls).slice(0, 12).map(([k, v]) => `${line([k, v])} (~${Math.round(v.calls / days_)}/day)`).join(' · '));
      L.push('  TOP SOURCES BY COST: ' + Object.entries(src).sort((a, b) => b[1].cost_usd - a[1].cost_usd).slice(0, 12).map(line).join(' · '));
      const un = src.unlabeled;
      if (un) L.push(`  UNLABELED: ${un.calls} calls ${usd(un.cost_usd)}; calling files: ${Object.entries(files).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([f, n]) => `${f} ${n}`).join(', ') || 'unknown'}`);
      const eng = Object.entries(src).filter(([k]) => /^jarvis engine/.test(k));
      if (eng.length) {
        const e = eng.reduce((o, [, v]) => addInto(o, v), blank());
        L.push(`  J.A.R.V.I.S.'S ENGINE (claude-opus): ${e.calls} turns, ${usd(e.cost_usd)} (avg ${usd(e.cost_usd / Math.max(1, e.calls))}), ${e.fresh} fresh session${e.fresh === 1 ? '' : 's'} vs ${e.resumed} resumed, ${e.turns} model turns, output ${fmtN(e.output)} tokens${e.failed ? `, ${e.failed} failed` : ''} — ${eng.map(([k, v]) => `${k} ${v.calls}`).join(', ')}`);
      } else L.push("  J.A.R.V.I.S.'S ENGINE: no turns recorded in that window.");
    }
  } else L.push('CLAUDE SUBSCRIPTION CALLS: none recorded in that window.');
  return L.join('\n');
}
async function usageTag(arg) {
  const n = Math.max(1, Math.min(90, parseInt(String(arg || '').replace(/[^\d]/g, ''), 10) || 30));
  await flushCli();
  let cli = {}; try { cli = JSON.parse((await store().getSetting(CLI_KEY, '{}')) || '{}') || {}; } catch { cli = {}; }
  return report(await load(), cli, n);
}

const USAGE_TOOLS = ` - [WORKER_USAGE] / [WORKER_USAGE: days] — what the code workers really cost, measured by Claude Code itself on each run (default 30 days, up to 90): runs, total and per-run dollars, tokens, time, turns, DONE / PARTLY / FAILED counts, per model, with versus without each plugin (Ponytail, Unslop, Elephant-Goldfish), the persona subscription calls and J.A.R.V.I.S.'s engine turns as daily totals with the top sources ranked by calls and by cost, and workers by purpose (ordered by him vs started by themselves). Costs are Claude Code's estimate at API list prices (on Claude Max: what it would cost, not a bill). It says plainly when there are too few runs to compare; never guess a comparison from it.`;

module.exports = { PURPOSES, purposeOf, KEY, CLI_KEY, MIN_SAMPLE, EGM_MIN_CHARS, FRONT_END, parseUsageComment, record, fromComments, recordCli, flushCli, choose, plugins, config, report, usageTag, load, roll, USAGE_TOOLS, _flush: () => chain };
