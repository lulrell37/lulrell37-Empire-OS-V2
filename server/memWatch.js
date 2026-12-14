// Memory readings that survive a whole-machine crash, and the memory guard's choice of what to stop.
//
// 2026-12-13: the machine went down twice in one day (9:53 AM and 8:43 PM ET), each time with no evidence left: the
// server's logs live in memory and boot's guard log in /tmp, so the auto-fix could only guess. Two gaps:
// 1. Nothing about memory reached the next server. Now the minute heartbeat (redeploy.js) carries the last few
//    readings (machine MemAvailable, the server's own RSS / heap / buffers, the biggest processes), so "went down
//    without warning" comes with what was filling the RAM.
// 2. boot.js's guard only ever killed a helper (claude CLI, Chrome, ffmpeg) and never the server itself. When the
//    server was the one growing (or Chrome's memory was spread over many small processes), the guard did nothing
//    and the whole VM went down for ~11 min. Now, with no helper of 50 MB+ left to stop and the machine still short
//    for two checks in a row, it restarts the server (its whole process group) once it is past SERVER_MIN_MB: a
//    1-minute restart with a report, instead of the machine going down with nothing said.
// Pure helpers (pick, lines) are tested: node server/scripts/test-mem-watch.js
const fs = require('fs');
const os = require('os');

const MB = (kb) => Math.round(kb / 1024);
const HELPER_MIN_KB = 50 * 1024;
const SERVER_MIN_MB = () => Number(process.env.MEM_GUARD_SERVER_MB || 400);

// What the guard should stop. helpers: processes in the server's group (server left out), biggest first, { kb }.
// serverKb: the server's own RSS. lowCount: checks in a row under the line (this one included).
function pick({ helpers = [], serverKb = 0, lowCount = 1 } = {}) {
  const big = helpers[0];
  if (big && big.kb >= HELPER_MIN_KB) return { kill: 'helper', proc: big };
  if (lowCount >= 2 && serverKb >= SERVER_MIN_MB() * 1024) return { kill: 'server' };
  return null;
}

function availableMb() {
  try { const m = /MemAvailable:\s*(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8')); if (m) return Math.round(Number(m[1]) / 1024); } catch { /* not linux */ }
  return Math.round(os.freemem() / 1048576);
}

// The biggest processes on the machine, short names only (no arguments: they can hold keys).
function topProcs(n = 4) {
  const rows = [];
  let pids = [];
  try { pids = fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x)); } catch { return rows; }
  for (const pid of pids) {
    try {
      const st = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      const kb = Number((/VmRSS:\s*(\d+)/.exec(st) || [])[1] || 0);
      if (!kb) continue;
      const argv = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
      const name = (argv[0] || (/Name:\s*(\S+)/.exec(st) || [])[1] || '?').replace(/^.*\//, '');
      const script = argv.slice(1).find((a) => /\.(m?js)$/.test(a));
      rows.push({ mb: MB(kb), name: (script ? `${name} ${script.replace(/^.*\//, '')}` : name).slice(0, 40) });
    } catch { /* gone */ }
  }
  return rows.sort((a, b) => b.mb - a.mb).slice(0, n);
}

// One reading, small enough to ride in the heartbeat every minute.
function snapshot(now = Date.now()) {
  const u = process.memoryUsage();
  const m = (b) => Math.round(b / 1048576);
  return { t: now, avail: availableMb(), total: Math.round(os.totalmem() / 1048576), rss: m(u.rss), heap: m(u.heapUsed), ext: m(u.external), top: topProcs() };
}

const etClock = (ms) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
// Plain lines for the report, oldest first.
function lines(readings) {
  const list = (Array.isArray(readings) ? readings : []).filter((r) => r && r.t);
  if (!list.length) return '';
  return list.map((r) => `${etClock(r.t)} ET: ${r.avail} MB free of ${r.total} MB; server ${r.rss} MB (heap ${r.heap}, buffers ${r.ext})${(r.top || []).length ? `; biggest: ${r.top.map((p) => `${p.name} ${p.mb} MB`).join(', ')}` : ''}`).join('\n');
}

module.exports = { pick, snapshot, lines, availableMb, topProcs, HELPER_MIN_KB, SERVER_MIN_MB };
