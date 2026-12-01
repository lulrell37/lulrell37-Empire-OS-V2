// Security gate for code-worker plugins (owner, 2026-11-30: "scan each plugin BEFORE it is enabled;
// a high-severity or malicious finding = NOT installed; any plugin added later gets scanned first").
//
//   PLUGINS=ponytail,unslop node scripts/worker-plugins.js     (worker.yml runs this before Claude Code)
//
// Reads scripts/worker-plugins.json (the only plugins that can ever be installed), asks for the
// requested ones, clones each source (a plugin repo, or a subfolder of a marketplace repo), scans it
// with NVIDIA SkillSpector (static analyzers, no LLM, `--no-llm`), and lets a plugin through only when
// the scan finished and found nothing HIGH or CRITICAL — or Mr. Burrus approved that exact commit in
// scripts/worker-plugins-approved.json. Fails CLOSED: no scanner, a crashed scan, an unreadable report,
// an unknown key or a clone failure all mean "not installed". Writes to $GITHUB_OUTPUT:
//   plugins=<newline list of name@marketplace>  marketplaces=<newline list of git URLs>
//   on=<comma list of keys that passed>         note=<one line for the worker's prompt>
// and the human report to $PLUGIN_REPORT (default /tmp/plugin-scan-report.md), which worker.yml posts
// on the issue. Never throws out: a gate that cannot run installs nothing and exits 0.
// node server/scripts/test-worker-usage.js covers decide() and the whole flow with a fake scanner.
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');

const BAD = new Set(['HIGH', 'CRITICAL']);
const SCANNER = { repo: 'https://github.com/NVIDIA/skillspector.git', ref: 'aadffa3c4284877924df1b63e559ec3e8318281c' }; // v2.13.7, the version the first scans used

// Pure: one scan report (SkillSpector JSON) + an approval entry → a verdict.
function decide(report, commit, approval) {
  if (!report || typeof report !== 'object' || !Array.isArray(report.issues)) return { ok: false, why: 'the scan report could not be read', bad: [], counts: {} };
  if (report.execution_successful === false) return { ok: false, why: 'the scan itself did not complete', bad: [], counts: {} };
  const counts = {};
  const bad = [];
  for (const i of report.issues) {
    const s = String(i.severity || '').toUpperCase();
    counts[s] = (counts[s] || 0) + 1;
    if (BAD.has(s)) bad.push({ severity: s, id: i.id, file: i.location && i.location.file, line: i.location && i.location.start_line, what: String(i.pattern || i.finding || '').replace(/\s+/g, ' ').slice(0, 110) });
  }
  if (!bad.length) return { ok: true, why: 'no HIGH or CRITICAL findings', bad, counts };
  if (approval && approval.commit && commit && approval.commit === commit) return { ok: true, approved: true, why: `${bad.length} HIGH/CRITICAL finding(s), approved by ${approval.by || 'the owner'} for this exact commit`, bad, counts };
  return { ok: false, why: `${bad.length} HIGH/CRITICAL finding(s)`, bad, counts };
}

const sh = (cmd, args, o = {}) => spawnSync(cmd, args, { encoding: 'utf8', timeout: o.timeout || 600000, cwd: o.cwd, env: { ...process.env, NO_COLOR: '1', ...(o.env || {}) } });

function ensureScanner() {
  if (process.env.SKILLSPECTOR_BIN) return process.env.SKILLSPECTOR_BIN;
  const have = sh('skillspector', ['--version'], { timeout: 30000 });
  if (have.status === 0) return 'skillspector';
  sh('python3', ['-m', 'pip', 'install', '--user', '-q', 'uv'], { timeout: 300000 });
  const home = process.env.HOME || os.homedir();
  const uv = path.join(home, '.local', 'bin', 'uv');
  const r = sh(fs.existsSync(uv) ? uv : 'uv', ['tool', 'install', '--python', '3.13', `git+${SCANNER.repo}@${SCANNER.ref}`], { timeout: 600000 });
  if (r.status !== 0) { console.error(`SkillSpector install failed: ${String(r.stderr || r.stdout).slice(-300)}`); return null; }
  return path.join(home, '.local', 'bin', 'skillspector');
}

function main() {
  const dir = __dirname;
  const reg = JSON.parse(fs.readFileSync(path.join(dir, 'worker-plugins.json'), 'utf8')).plugins;
  let approved = {};
  try { approved = JSON.parse(fs.readFileSync(path.join(dir, 'worker-plugins-approved.json'), 'utf8')).approved || {}; } catch { /* none */ }
  const want = [...new Set(String(process.env.PLUGINS || '').split(/[,\s]+/).filter(Boolean))];
  const out = { plugins: [], marketplaces: [], on: [] };
  const lines = [];
  if (!want.length) { finish(out, lines, 'no plugins asked for'); return out; }
  const bin = ensureScanner();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'plugscan-'));
  for (const key of want) {
    const p = reg[key];
    if (!p) { lines.push(`- **${key}**: NOT installed — not in scripts/worker-plugins.json (only listed plugins can be installed)`); continue; }
    if (!bin) { lines.push(`- **${key}**: NOT installed — the scanner (NVIDIA SkillSpector) could not be installed, so nothing was scanned`); continue; }
    const src = path.join(work, key);
    const clone = sh('git', ['clone', '-q', '--depth', '1', `https://github.com/${p.repo}.git`, src], { timeout: 180000 });
    if (clone.status !== 0) { lines.push(`- **${key}**: NOT installed — could not fetch ${p.repo}: ${String(clone.stderr).slice(0, 120)}`); continue; }
    const commit = (sh('git', ['rev-parse', 'HEAD'], { cwd: src }).stdout || '').trim();
    fs.rmSync(path.join(src, '.git'), { recursive: true, force: true }); // VCS metadata is not the plugin
    const target = p.subdir ? path.join(src, p.subdir) : src;
    const rep = path.join(work, `${key}.json`);
    const scan = sh(bin, ['scan', target, '--no-llm', '--format', 'json', '--output', rep], { timeout: 900000 });
    let report = null; try { report = JSON.parse(fs.readFileSync(rep, 'utf8')); } catch { /* fails closed */ }
    const v = decide(report, commit, approved[key]);
    const short = commit.slice(0, 10);
    const cs = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].filter((k) => v.counts[k]).map((k) => `${v.counts[k]} ${k}`).join(', ') || 'none';
    if (v.ok) {
      out.plugins.push(p.install); out.on.push(key);
      if (!out.marketplaces.includes(p.marketplace)) out.marketplaces.push(p.marketplace);
      lines.push(`- **${key}** (${p.repo} @ ${short}): INSTALLED — ${v.why}. Findings: ${cs}.`);
    } else {
      lines.push(`- **${key}** (${p.repo} @ ${short}): NOT installed — ${v.why}${scan.status === null ? ' (scanner timed out)' : ''}. Findings: ${cs}.`);
      for (const b of v.bad.slice(0, 12)) lines.push(`    - ${b.severity} ${b.id} ${b.file || ''}:${b.line || ''} — ${b.what}`);
      if (v.bad.length > 12) lines.push(`    - …and ${v.bad.length - 12} more HIGH/CRITICAL`);
    }
  }
  finish(out, lines);
  return out;
}

function finish(out, lines, empty) {
  const report = ['**Plugin security scan (NVIDIA SkillSpector, static analyzers) — run before any plugin is enabled**', '', ...(lines.length ? lines : [empty || 'nothing to scan'])].join('\n');
  try { fs.writeFileSync(process.env.PLUGIN_REPORT || '/tmp/plugin-scan-report.md', report + '\n'); } catch { /* ignore */ }
  const note = out.on.length ? `PLUGINS ON THIS RUN (scanned clean before install): ${out.on.join(', ')}. They are Claude Code plugins; use their skills where they fit the task.` : '';
  const go = process.env.GITHUB_OUTPUT;
  const kv = { plugins: out.plugins.join('\n'), marketplaces: out.marketplaces.join('\n'), on: out.on.join(','), note };
  if (go) for (const [k, v] of Object.entries(kv)) fs.appendFileSync(go, v.includes('\n') ? `${k}<<PLUGIN_EOF\n${v}\nPLUGIN_EOF\n` : `${k}=${v}\n`);
  console.log(report);
}

module.exports = { decide, main, SCANNER, BAD };
if (require.main === module) { try { main(); } catch (e) { console.error(`worker plugins failed: ${e.message}`); try { finish({ plugins: [], marketplaces: [], on: [] }, [`- the gate crashed (${e.message}), so NO plugin was installed`]); } catch { /* ignore */ } } }
