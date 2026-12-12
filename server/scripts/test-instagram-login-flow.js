// Instagram downloads (2026-12-12): public reels go logged out first, the saved login only when Instagram asks for one,
// "too many requests" pauses Instagram for 15 min instead of signing in again. A fake yt-dlp stands in for the real one.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'igflow-'));
const log = path.join(dir, 'calls.txt'), mode = path.join(dir, 'mode.txt'), bin = path.join(dir, 'yt-dlp');
// mode: ok | ratelimit | wall-then-login (logged out needs login; with --cookies works)
fs.writeFileSync(bin, `#!/bin/sh
echo "$@" >> ${log}
M=$(cat ${mode})
case "$M" in
  ok) echo "12.5"; echo "A reel"; exit 0;;
  ratelimit) echo "ERROR: [Instagram] abc: rate-limit reached or login required" >&2; exit 1;;
  wall) case "$*" in *--cookies*) echo "12.5"; echo "A reel"; exit 0;; *) echo "ERROR: [Instagram] abc: Requested content is not available, login required" >&2; exit 1;; esac;;
esac`, { mode: 0o755 });
process.env.YTDLP_PATH = bin; process.env.IG_GAP_MS = '0';
const cookies = path.join(dir, 'ig.txt'); fs.writeFileSync(cookies, '# Netscape HTTP Cookie File\n.instagram.com\tTRUE\t/\tTRUE\t0\tsessionid\tx\n');
const C = require('../clipScan');
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []);
const reset = (m) => { fs.writeFileSync(mode, m); fs.rmSync(log, { force: true }); C._ig.pauseUntil = 0; };
const reel = 'https://www.instagram.com/reel/Dg01YGsOdmx/';
(async () => {
  // 1. a public reel works logged out, even with a saved login: the login isn't sent
  process.env.INSTAGRAM_COOKIES_FILE = cookies; reset('ok');
  await C._ig.igYtdlp(['--skip-download', '--print', '%(duration)s', reel], reel);
  assert.strictEqual(calls().length, 1); assert.ok(!/--cookies/.test(calls()[0]), 'public reel goes logged out');
  // 2. Instagram wants a login: logged out first, then the saved login
  reset('wall');
  await C._ig.igYtdlp(['--skip-download', reel], reel);
  assert.strictEqual(calls().length, 2); assert.ok(/--cookies/.test(calls()[1]), 'login only when asked');
  // 3. "rate-limit reached": paused, no new sign-in, and the next request doesn't even reach Instagram
  reset('ratelimit');
  await assert.rejects(C._ig.igYtdlp(['--skip-download', reel], reel), /rate-limit/);
  assert.ok(C._ig.pauseUntil > Date.now(), 'paused');
  const n = calls().length;
  await assert.rejects(C._ig.igYtdlp(['--skip-download', reel], reel), /holding off until/);
  assert.strictEqual(calls().length, n, 'nothing sent while paused');
  assert.strictEqual(C._ig.isIgLoginWall('rate-limit reached or login required'), false, 'a rate limit is not a login wall');
  // 4. a share link is resolved to the reel before yt-dlp sees it
  reset('ok'); const realFetch = global.fetch; global.fetch = async () => ({ url: 'https://www.instagram.com/reel/Dg01YGsOdmx/?lqvp=x' });
  const share = 'https://www.instagram.com/share/BAFQhN_Wwu';
  await C._ig.igYtdlp(['--skip-download', share], share); global.fetch = realFetch;
  assert.ok(/instagram\.com\/reel\/Dg01YGsOdmx\/(\s|$)/.test(calls()[0]) && !/share/.test(calls()[0]), 'share link resolved');
  // 5. the Instagram browser runs on the server's own Chrome and its cookies stay out of the shared jar
  const B = require('../browserAgent'); assert.ok(B.INSTAGRAM_TASK.test('scroll my Instagram feed and save Sims builds')); assert.ok(!B.INSTAGRAM_TASK.test('check the gold price'));
  const L = require('../siteLogins'); assert.strictEqual(L.who('instagram'), 'site-instagram'); assert.strictEqual(L.who('youtube'), 'jarvis');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('instagram login flow: ok');
})().catch((e) => { console.error(e); process.exit(1); });
