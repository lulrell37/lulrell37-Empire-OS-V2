// node server/scripts/test-gap-audit.js — weekly Sunday code gap audit (server/gapAudit.js).
const assert = require('assert');
const ga = require('../gapAudit');
const sw = require('../switches');
const fs = require('fs'), path = require('path');

const et = (iso, h, m = 0) => { // ET wall time -> ms, using the real offset of that date
  for (const off of ['-04:00', '-05:00']) {
    const t = Date.parse(`${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${off}`);
    if (ga.etParts(t).h === h) return t;
  }
};
const SUN = '2026-12-06';

function env(opts = {}) {
  const settings = {}, started = [], sent = [];
  const e = { settings, started, sent, failOn: opts.failOn || new Set() };
  ga._set({
    store: { getSetting: async (k) => settings[k] || null, setSetting: async (k, v) => { settings[k] = v; } },
    workers: { start: async (o) => { if (e.failOn.has(o.title)) throw new Error('no slot'); started.push(o); return { id: 300 + started.length, ...o }; } },
    send: async (t) => { sent.push(t); },
    gh: async () => ({ sha: 'abc123' }),
    now: () => et(SUN, 1),
  });
  return e;
}

(async () => {
  delete process.env.GAP_AUDIT;
  // window: Sundays 12:00-4:59 AM ET only
  assert(ga.inWindow(et(SUN, 0)) && ga.inWindow(et(SUN, 4, 59)), 'Sunday 12-5 AM is in');
  assert(!ga.inWindow(et(SUN, 5)) && !ga.inWindow(et(SUN, 11)), 'Sunday 5 AM+ is out');
  assert(!ga.inWindow(et('2026-12-07', 2)) && !ga.inWindow(et('2026-12-05', 23)), 'Monday 2 AM and Saturday night are out');
  // DST: spring forward 2027-03-14 (2 AM skips), fall back 2026-11-01 (1 AM twice) — still Sunday, still in the window
  assert(ga.inWindow(et('2027-03-14', 3)) && ga.inWindow(Date.parse('2026-11-01T06:30:00Z')), 'DST Sundays stay in the window');

  let e = env();
  let r = await ga.tick({ now: et('2026-12-05', 2) });
  assert(r.outside && !e.started.length, 'a Saturday tick does nothing');
  r = await ga.tick({ now: et(SUN, 1) });
  assert.strictEqual(e.started.length, 4, 'four workers started');
  assert(e.started.every((o) => o.kind === 'code' && o.purpose === 'gapaudit'), 'code workers, purpose gapaudit');
  assert.deepStrictEqual(e.started.map((o) => o.title.slice(0, 11)), ['Gap audit 1', 'Gap audit 2', 'Gap audit 3', 'Gap audit 4']);
  assert(e.started.every((o) => /Never touch main/.test(o.task) && /NEVER change trading/.test(o.task) && /Nothing ships until he says push/.test(o.task) && /FIRST look at|FIRST scheduled/.test(o.task)), 'task limits and the since-last-audit step');
  assert(!e.sent.length, 'nothing is sent at start');
  // once per week, restart or a second tick does not double it
  r = await ga.tick({ now: et(SUN, 1, 40) });
  assert(r.skipped && e.started.length === 4, 'second tick the same day skips');
  const keep = e.settings; e = env(); e.settings.gap_audit = keep.gap_audit; // "restart": fresh process, same stored state
  await ga.tick({ now: et(SUN, 3) });
  assert.strictEqual(e.started.length, 0, 'a restart mid-window does not run it twice');

  // switch / env off
  e = env(); process.env.GAP_AUDIT = 'off';
  assert((await ga.tick({ now: et(SUN, 1) })).skipped && !e.started.length, 'GAP_AUDIT=off skips');
  delete process.env.GAP_AUDIT;
  assert(sw.SWITCHES && sw.SWITCHES.gap_audit || fs.readFileSync(path.join(__dirname, '../switches.js'), 'utf8').includes('gap_audit:'), 'spoken switch key exists');
  const src = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8');
  assert(/schedule\('gap_audit'/.test(src), 'goes through schedule()');
  assert(/'gap audit'/.test(fs.readFileSync(path.join(__dirname, '../sentinel.js'), 'utf8')), 'on the sentinel SCHEDULED list');

  // a worker that fails to start leaves its area open for a retry in the same window (only that one)
  e = env({ failOn: new Set(['Gap audit 3: workers, shipping, redeploys, memory and jobs']) });
  r = await ga.tick({ now: et(SUN, 1) });
  assert.strictEqual(e.started.length, 3); assert(r.retry && !r.complete, 'one failed, week stays open');
  e.failOn.clear();
  r = await ga.tick({ now: et(SUN, 1, 30) });
  assert.strictEqual(e.started.length, 4, 'retry started only the missing one'); assert(r.complete);
  assert.strictEqual(new Set(e.started.map((o) => o.title)).size, 4, 'no area twice');
  // all fail -> throws (logged by the cron as "gap audit failed")
  e = env({ failOn: new Set(ga.AREAS.map((a) => a.title)) });
  await assert.rejects(() => ga.tick({ now: et(SUN, 1) }), /no worker could start/);

  // reports: nothing auto-ships, one summary after all four
  e = env(); await ga.tick({ now: et(SUN, 1) });
  const rep = (i, result, extra = {}) => ({ id: 300 + i, title: ga.AREAS[i - 1].title, status: 'done', purpose: 'gapaudit', result, pushed: 'pushed worker/x', issueUrl: 'https://x/1', ...extra });
  await ga.finish(rep(1, 'Fixed two.\nGAP: switch all hits everything\nGAP: relay gate\nGAPS: found=2 fixed=2 needs_ok=0'));
  assert(/Say "push"/.test(e.sent[0]) && !/Sunday gap audit/.test(e.sent[0]), 'report waits on his push');
  await ga.finish(rep(2, 'GAPS: found=1 fixed=0 needs_ok=1'));
  await ga.finish(rep(2, 'GAPS: found=1 fixed=0 needs_ok=1')); // reported twice after a restart: counted once
  assert(!e.sent.some((t) => /Sunday gap audit/.test(t)), 'no summary before all four');
  await ga.finish(rep(3, 'Clean.\nGAPS: found=0 fixed=0 needs_ok=0', { pushed: '' }));
  assert(/No code change/.test(e.sent[e.sent.length - 1]));
  await ga.finish(rep(4, 'GAPS: found=3 fixed=1 needs_ok=2'));
  const sum = e.sent.filter((t) => /Sunday gap audit/.test(t));
  assert.strictEqual(sum.length, 1); assert(/6 gaps found, 3 fixed and waiting on your push, 3 need your OK/.test(sum[0]), sum[0]);
  const st = JSON.parse(e.settings.gap_audit);
  assert.strictEqual(st.last_sha, 'abc123'); assert(Object.keys(st.seen).length === 2, 'gap fingerprints kept');
  // next week: the old gaps are listed to skip, the log step uses last_sha
  const next = et('2026-12-13', 1);
  ga._set({ store: { getSetting: async () => e.settings.gap_audit, setSetting: async (k, v) => { e.settings[k] = v; } }, workers: { start: async (o) => { e.started.push(o); return { id: 400 + e.started.length }; } }, send: async () => {}, gh: async () => ({ sha: 'def456' }), now: () => next });
  e.started.length = 0; await ga.tick({ now: next });
  assert(e.started.length === 4 && /abc123\.\.origin\/main/.test(e.started[0].task) && /switch all hits everything/.test(e.started[0].task), 'next week looks since last sha and skips seen gaps');
  assert(!/switch all hits everything/.test(e.started[1].task), 'seen gaps are per area');

  // a failed worker: no sha advance, summary says so, unparsed counts don't crash
  e = env(); await ga.tick({ now: et(SUN, 1) });
  await ga.finish(rep(1, 'x', { status: 'failed' })); await ga.finish(rep(2, 'no counts here')); await ga.finish(rep(3, 'GAPS: found=0 fixed=0 needs_ok=0')); await ga.finish(rep(4, 'GAPS: found=0 fixed=0 needs_ok=0'));
  const s2 = e.sent.find((t) => /Sunday gap audit/.test(t));
  assert(/didn't finish/.test(s2) && /no count line/.test(s2), s2);
  assert.strictEqual(JSON.parse(e.settings.gap_audit).last_sha, '', 'a failed area keeps the older sha');
  // parsers tolerate junk
  assert.deepStrictEqual(ga.parseGaps('nothing'), []); assert.strictEqual(ga.parseCounts('').parsed, false);
  console.log('gap audit tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
