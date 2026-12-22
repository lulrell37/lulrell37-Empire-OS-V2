// node server/scripts/test-job-lessons.js — J.A.R.V.I.S. learns from a mistake once and every later job gets it (owner, 2026-12-22).
const assert = require('assert'), fs = require('fs'), path = require('path');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const L = require('../jobLessons'); const settings = {}; let answer = '[]', asked = [], on = true; const errs = []; console.error = (...a) => errs.push(a.join(' '));
const store = { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = v; } };
L._setDeps({ store, on: async () => on, ask: async (s, u) => { asked.push(u); if (answer instanceof Error) throw answer; return answer; } });
const list = () => JSON.parse(settings.jarvis_lessons || '[]');
(async () => {
  assert.strictEqual(await L.block(), ''); assert.strictEqual(await L.forJob({ title: 'x' }), '');
  // his correction becomes a general rule for websites
  answer = 'Here: [{"area":"site","lesson":"Things he said to keep were removed in a rebuild: list them first and check each is still there."}]';
  await L.learn({ text: 'Why did he take the phone case off? I said we keep the phone case.', title: 'Blessed Visionary site', area: 'site', from: 'what he said about it' });
  assert.strictEqual(list().length, 1); assert.match(asked[0], /Why did he take the phone case off/);
  // the same mistake again raises its count, never a second line; an id that isn't there is ignored
  answer = '[{"same":1},{"same":44}]'; await L.learn({ text: 'He took the hoodie off again, I told him to keep it on there.' }); assert.strictEqual(list().length, 1); assert.strictEqual(list()[0].hits, 2);
  // a website job gets it on its private line; a server job does not; an "all" lesson goes to both
  answer = '[{"area":"all","lesson":"A preview link was given without being opened: open every link before sending it."}]'; await L.learn({ text: 'where is the preview link, the one you gave me does not open' });
  const site = await L.forJob({ title: 'Empire website header', task: '' }), srv = await L.forJob({ title: 'Reminder cron', task: 'server/reminders.js' });
  assert.match(site, /list them first.*happened 2 times[\s\S]*open every link/); assert.match(site, /Before you report DONE/); assert.ok(!/list them first/.test(srv)); assert.match(srv, /open every link/); assert.ok(site.length < 4000);
  assert.match(await L.block(), /WHAT YOU HAVE LEARNED[\s\S]*open every link/);
  // reports: a clean finish teaches nothing; a failure and a LESSON: line do; a stopped job doesn't
  asked = []; answer = '[]'; const w = (o) => ({ kind: 'code', title: 't', status: 'done', result: 'DONE\nall good', ...o });
  await L.fromReport(w({})); await L.fromReport(w({ status: 'stopped' })); await L.fromReport(w({ result: 'DONE\nLESSON: none' })); assert.strictEqual(asked.length, 0);
  await L.fromReport(w({ status: 'failed', result: 'FAILED\nthe build broke on the font path' })); await L.fromReport(w({ result: 'DONE\nLESSON: the logo was redrawn instead of copied; use his own file' })); assert.strictEqual(asked.length, 2); assert.ok(!/all good/.test(asked[1]));
  // trouble: a bad answer or a list that can't be read changes nothing and is logged; two at once both land; off is off
  const n = list().length; answer = new Error('down'); await L.learn({ text: 'something long enough to be judged here' }); answer = 'no idea'; await L.learn({ text: 'something long enough to be judged here' }); assert.strictEqual(list().length, n); assert.strictEqual(errs.filter((e) => /^job lessons failed: /.test(e)).length, 2);
  const good = settings.jarvis_lessons; settings.jarvis_lessons = '{broken'; answer = '[{"area":"all","lesson":"A brand new lesson that is long enough."}]'; await L.learn({ text: 'something long enough to be judged here' }); assert.strictEqual(settings.jarvis_lessons, '{broken', 'never written over'); settings.jarvis_lessons = good;
  await Promise.all(['Adding one lesson here about fonts', 'Adding another lesson here about menus'].map((t) => L.tag('JOB_LESSON_ADD', t, { asked: 'never let that happen again' }))); assert.strictEqual(list().length, n + 2); assert.strictEqual(new Set(list().map((x) => x.id)).size, n + 2);
  on = false; asked = []; await L.learn({ text: 'something long enough to be judged here' }); assert.strictEqual(asked.length, 0); assert.strictEqual(await L.forJob({ title: 'site' }), ''); on = true;
  // tags: anyone can read, only his own words add or drop
  assert.match(await L.tag('JOB_LESSONS'), /#1 \(site, 2 times\)/); assert.match(await L.tag('JOB_LESSON_ADD', 'some long enough rule', { asked: '' }), /only on his own message/); assert.match(await L.tag('JOB_LESSON_DROP', '99', { asked: 'forget it' }), /no lesson #99/); assert.match(await L.tag('JOB_LESSON_DROP', '#1', { asked: 'forget number 1' }), /✓ dropped/); assert.ok(!list().some((x) => x.id === 1));
  // the first time it reads the last day's jobs once, not the automatic ones
  delete settings.jarvis_lessons; asked = []; answer = '[]'; const jobs = [w({ said: 'why does the ticker jump at the end, it should be one smooth cycle' }), w({ purpose: 'review', said: 'x'.repeat(40) })]; await L.seed(jobs); assert.strictEqual(asked.length, 1); await L.seed(jobs); assert.strictEqual(asked.length, 1);
  // the wiring
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.match(src('workers.js'), /jobLessons'\)\.forJob\(w\)/); assert.match(src('workers.js'), /jobLessons'\)\.fromReport\(w\)/); assert.match(src('workers.js'), /LESSON: what went wrong/); assert.match(src('index.js'), /seedLessons/); assert.match(src('switches.js'), /job_lessons:/);
  assert.strictEqual((src('personaRuntime.js').match(/jobLessons'\)\.block\(\)/g) || []).length, 2);
  console.log('job lessons: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });
