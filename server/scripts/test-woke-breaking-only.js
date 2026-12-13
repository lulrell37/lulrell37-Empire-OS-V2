// W.O.K.E. reads only W.I.R.E.'s scheduled morning/evening briefs and breaking ones, and X stories
// only when they meet the breaking bar, never twice with W.I.R.E. No network.
// node server/scripts/test-woke-breaking-only.js
const assert = require('assert');
const store = require('../syncStore');
const llm = require('../llm');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
const sent = [];
const alerts = require('../talonAlerts');
alerts.sendFromAra = async (text, spoken) => { sent.push({ text, spoken }); return true; };
let xImpl = async () => '';
llm.xSearch = (...a) => xImpl(...a);
const nw = require('../newsWire');
const woke = require('../wokeRead');
const fs = require('fs');

(async () => {
  // 1. which briefs W.O.K.E. reads
  assert.strictEqual(nw.wokeReads('scheduled', ''), true, 'morning/evening slot');
  assert.strictEqual(nw.wokeReads('poll', 'Shooting in DC — confirmed'), true, 'breaking brief');
  assert.strictEqual(nw.wokeReads('manual', ''), false, '[NEWS_NOW] on demand');
  assert.strictEqual(nw.wokeReads('manual', 'x'), false, 'manual never');
  assert.strictEqual(nw.wokeReads('break', ''), false, 'no breaking text, no read');
  assert.strictEqual(nw.wokeReads('poll', '   '), false);
  // the call site is gated and no cron runs the X scan
  const src = fs.readFileSync(require('path').join(__dirname, '../newsWire.js'), 'utf8');
  assert(/if \(wokeReads\(trigger, breaking\)\) ifOn\('woke_read'/.test(src), 'newsWire gates woke');
  const idx = fs.readFileSync(require('path').join(__dirname, '../index.js'), 'utf8');
  assert(!/startWokeXCron|runXStories/.test(idx), 'no X stories cron');

  // 2. breakingStories filter (pure)
  const fp = nw.fingerprint;
  const d = [{ name: 'Viral meme war', severity: 'notable' }, { name: 'Gunman at DC mall', severity: 'major' }];
  assert.deepStrictEqual(woke.breakingStories(d, { fingerprint: fp, hour: 12 }).map((x) => x.name), ['Viral meme war', 'Gunman at DC mall']);
  assert.deepStrictEqual(woke.breakingStories(d, { fingerprint: fp, hour: 3 }).map((x) => x.name), ['Gunman at DC mall'], 'overnight major only');
  assert.deepStrictEqual(woke.breakingStories(d, { fingerprint: fp, hour: 3, force: true }).length, 2, 'his own ask skips the overnight rule');
  assert.deepStrictEqual(woke.breakingStories(d, { fingerprint: fp, seenKeys: [fp('Gunman at DC mall')], hour: 12 }).map((x) => x.name), ['Viral meme war'], 'W.I.R.E. already sent it');
  assert.deepStrictEqual(woke.breakingStories(null, {}), []);

  // 3. runXStories end to end
  let reply = 'NONE';
  xImpl = async (sys) => (/BREAKING news only/.test(sys) ? reply : 'NOTHING_TO_FLAG');
  // trending, non-breaking: the scan says NONE -> nothing sent
  let r = await woke.runXStories();
  assert.deepStrictEqual(r, { quiet: true }); assert.strictEqual(sent.length, 0);
  // a scan that returns a story marked notable overnight is dropped; hour is real clock so test via force=false only for content
  reply = 'Gunman at DC mall confirmed by police.\nSTORIES: [{"name":"Gunman at DC mall","severity":"major"}]';
  xImpl = async (sys, user) => (/BREAKING news only/.test(sys) ? reply : 'Bottom line: confirmed. Police say so.');
  r = await woke.runXStories({ force: true });
  assert(r.text, 'a breaking story sends'); assert.strictEqual(sent.length, 1);
  assert(JSON.parse(settings.breaking_seen).includes(fp('Gunman at DC mall')), 'shared with W.I.R.E.');
  // again: seen on both lists -> nothing more
  r = await woke.runXStories({ force: true });
  assert.strictEqual(sent.length, 1, 'no duplicate'); assert(r.skipped);
  // W.I.R.E. sent it first: X read stays quiet
  settings.breaking_seen = JSON.stringify([fp('Bridge collapse in Ohio')]); settings.woke_x_seen = '[]';
  reply = 'Bridge collapse\nSTORIES: [{"name":"Bridge collapse in Ohio","severity":"major"}]';
  r = await woke.runXStories({ force: true });
  assert.strictEqual(sent.length, 1, 'W.I.R.E. already sent it'); assert(r.skipped);
  // switch and env still work
  settings.switch_woke_x = '0';
  const sw = require('../switches');
  const was = sw.isOn; sw.isOn = async (k) => k !== 'woke_x';
  assert.deepStrictEqual(Object.keys(await woke.runXStories()), ['skipped'], 'woke_x switch off');
  sw.isOn = was;
  process.env.WOKE_X = 'off';
  assert((await woke.runXStories({ force: true })).skipped, 'WOKE_X=off');
  delete process.env.WOKE_X;
  console.log('woke breaking-only: ok');
})().catch((e) => { console.error(e); process.exit(1); });
