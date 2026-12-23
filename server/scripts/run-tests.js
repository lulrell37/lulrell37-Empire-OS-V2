// node server/scripts/run-tests.js [test-name ...] — runs server tests the way a worker must:
// first confirms server/node_modules is complete (pg, ws, express, ffmpeg-static; a half
// install is reported as SETUP FAILED, never skipped), then runs each test with a throwaway
// DATABASE_URL (the pool connects lazily, so tests that mock the database need no real one).
// No names = every test-*.js. Names may omit "test-" and ".js". Exit 1 if any fails.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname;
for (const m of ['pg', 'ws', 'express', 'ffmpeg-static']) {
  try { require(path.join(dir, '..', 'node_modules', m)); } catch (e) {
    console.error(`SETUP FAILED: server/node_modules is incomplete (${m}: ${String(e.message).split('\n')[0]}). Run scripts/install-server-deps.sh; if that fails, report PARTLY DONE with its output.`);
    process.exit(2);
  }
}
const all = fs.readdirSync(dir).filter((f) => /^test-.*\.js$/.test(f));
const want = process.argv.slice(2).map((n) => (/^test-/.test(n) ? n : `test-${n}`).replace(/(\.js)?$/, '.js'));
const files = want.length ? want : all;
const failed = [], notRun = []; // exit 77 = it needs something this machine doesn't have; it says what, and never counts as passed
for (const f of files) {
  if (!fs.existsSync(path.join(dir, f))) { console.error(`NO SUCH TEST: ${f}`); failed.push(f); continue; }
  const longer = (fs.readFileSync(path.join(dir, f), 'utf8').match(/^\/\/ RUNNER LIMIT: (\d+) s$/m) || [])[1]; // a long browser test says so itself
  const r = spawnSync(process.execPath, [path.join(dir, f)], { env: { DATABASE_URL: 'postgres://test:test@127.0.0.1:1/test', ...process.env }, encoding: 'utf8', timeout: (Number(longer) || 180) * 1000 });
  if (r.status === 77) { notRun.push(f); console.log(`NOT RUN ${f}: ${String(r.stdout || '').trim().split('\n').pop()}`); continue; }
  const ok = r.status === 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${f}`);
  for (const l of String(r.stdout || '').split('\n')) if (/^NOT CHECKED HERE/.test(l)) console.log(l); // said out loud, never silent
  if (!ok) { failed.push(f); console.log(String(r.stdout || '').split('\n').slice(-6).join('\n') + String(r.stderr || '').split('\n').slice(-8).join('\n')); }
}
console.log(`\n${files.length - failed.length - notRun.length}/${files.length} passed${notRun.length ? `; NOT RUN here: ${notRun.join(', ')}` : ''}${failed.length ? `; FAILED: ${failed.join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
