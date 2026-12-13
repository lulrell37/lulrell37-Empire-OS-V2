// node server/scripts/test-worker-start-research.js — (1) a long [WORKER_START] task is never cut
// at a "|" (workers #283, #285, #286 saw their task stop partway); (2) a research-only task goes to
// S.A.G.E.'s deep research and comes back as a plain brief, never a build report or a ship candidate.
process.env.WORKER_POLL_MS = '10';
process.env.TELEGRAM_BOT_TOKEN_JARVIS = 'test-token';
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => [] };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdef123456xyz' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the parser ----
const P = W.parseStartArg;
const long = 'Line one: has (parens), "quotes", \'single\' and a | pipe\n| table | row |\n[ ] a checklist [x] done\nhttps://x.y/z?a=1&b=2 — tail END-OF-TASK';
let r = P(`code | My title | ${long}`);
assert.deepStrictEqual([r.kind, r.title, r.task], ['code', 'My title', long], 'pipes and newlines stay in the task');
r = P(`My title | ${long}`);
assert.strictEqual(r.kind, 'code'); assert.strictEqual(r.title, 'My title'); assert.strictEqual(r.task, long, 'no kind given');
r = P('just a task with no pipes');
assert.strictEqual(r.task, 'just a task with no pipes'); assert.strictEqual(r.kind, 'code');
r = P('browse | read pages | go to a | b and read | Canva notes');
assert.strictEqual(r.note, 'Canva notes'); assert.strictEqual(r.task, 'go to a | b and read', 'browse note is the short last field');
r = P('browse | read pages | first | step one\nstep two');
assert.strictEqual(r.note, ''); assert.ok(/step two$/.test(r.task), 'a multi-line last piece is task text, not a note');
r = P('research | affiliate | find the best | affiliate programs');
assert.strictEqual(r.kind, 'research'); assert.strictEqual(r.task, 'find the best | affiliate programs', 'research has no note field');
r = P('code | only title-ish');
assert.strictEqual(r.task, 'only title-ish');
r = P('Research | something'); assert.strictEqual(r.kind, 'research', 'kind is case-insensitive');
r = P('codex | something'); assert.strictEqual(r.kind, 'code'); assert.strictEqual(r.task, 'something'); assert.strictEqual(r.title, 'codex');

// ---- research-only detection (and what must stay code) ----
const R = W.researchOnly;
assert.ok(R('Affiliate research', 'Research the @lexwifihustles method: viral product, affiliate program, five AI ads, three posts a day, link in bio.'));
assert.ok(!R('Fix research route', 'Research route returns 500; fix it in server/routes/x.js and add a test'));
assert.ok(!R('Research tab', 'Build a research tab in the app and commit it'));
assert.ok(!R('Add tag', 'add a tag that does research for S.A.G.E.'));
assert.ok(!R('Look into Steph', 'look into why S.T.E.P.H.A.N.I.E. jumps around in lessons'), 'a bug hunt is not research');
assert.ok(!R('Check the bot', 'investigate why the Telegram bot is failing'));
assert.ok(!R('Do a thing', 'rename the file'), 'no research words = code');
assert.ok(!R('Investigate crash', 'investigate why test-workers.js fails and fix it'));

(async () => {
  const issues = [], told = [], voiced = [], researched = [];
  const gh = async (p, o = {}) => {
    if (/\/issues$/.test(p) && o.method === 'POST') { issues.push(o.body.body); return { number: 7, html_url: 'https://github.com/x/y/issues/7' }; }
    if (/\/dispatches$/.test(p)) return {};
    if (/\/actions\/runs/.test(p)) return { workflow_runs: [] };
    if (/\/comments/.test(p)) return [];
    throw new Error(`unexpected ${p}`);
  };
  W._setDeps({
    gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {},
    research: async (topic, persona) => { researched.push({ topic, persona }); return { brief: '## Summary\nBig findings: $42/day.\n\nSources:\n1. Outlet A', title: 'Research — affiliate', link: 'https://drive.google.com/file/d/ABC/view' }; },
    tell: async (t) => told.push(t), voice: async (t) => voiced.push(t), onDone: () => null,
  });

  // A long task (pipes, quotes, colons, parens, newlines) reaches the issue whole.
  const rec = await W.tag('WORKER_START', `code | Big build | ${long} | second | third (fix server/x.js)`);
  assert.match(rec, /WORKER_START: ✓/);
  await sleep(150);
  assert.ok(issues.length >= 1, 'a code worker opened its issue');
  assert.ok(issues[0].includes(long), 'the whole task, pipes and all, is in the issue');
  assert.ok(issues[0].includes('second | third (fix server/x.js)'), 'text after later pipes too');

  // Too long for an issue: refused loudly, never cut silently.
  await assert.rejects(() => W.tag('WORKER_START', `code | huge | fix server/x.js ${'x'.repeat(70000)}`), /too long/);

  // Research: explicit kind and by detection.
  told.length = 0; voiced.length = 0;
  await W.tag('WORKER_START', 'research | Affiliate method | Research the reel method: viral product | store with affiliate program | five ads');
  await sleep(150);
  assert.strictEqual(researched.length, 1); assert.strictEqual(researched[0].persona, 'sage');
  assert.ok(researched[0].topic.includes('store with affiliate program | five ads'), 'research task is whole');
  assert.strictEqual(issues.length, 1, 'no GitHub issue for research');
  const out = told.join('\n');
  assert.match(out, /Research — affiliate/); assert.match(out, /\$42\/day/); assert.match(out, /Sources/); assert.match(out, /drive\.google\.com/);
  assert.doesNotMatch(out, /branch|commit|no commits|pushed|waiting to ship|Full report|\/runs\//i, 'plain brief, no build wording');
  assert.ok(voiced.length === 1 && !/branch|commit|push/i.test(voiced[0]), 'spoken version is plain too');

  told.length = 0;
  await W.tag('WORKER_START', 'code | Niche look | Research which products go viral on Instagram and compare affiliate programs');
  await sleep(150);
  assert.strictEqual(researched.length, 2, 'research-only task given as code is routed to S.A.G.E.');
  assert.doesNotMatch(told.join('\n'), /branch|commit|pushed|ship/i);

  // Never a ship candidate, never in the waiting-to-ship status.
  const all = Object.values(await W.list());
  assert.ok(all.filter((w) => w.kind === 'research').length === 2);
  for (const w of all.filter((x) => x.kind === 'research')) assert.ok(!W.shippable(w), 'research is never shippable');
  const st = await W.tag('WORKER_STATUS');
  assert.doesNotMatch(st.split('\n').filter((l) => /research/i.test(l)).join('\n'), /waiting to ship|shipped/);

  // A failed research says so plainly, no build wording.
  told.length = 0;
  W._setDeps({ ...{ gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {} }, research: async () => { throw new Error('search down'); }, tell: async (t) => told.push(t), voice: async () => {}, onDone: () => null });
  await W.tag('WORKER_START', 'research | Broken | Research something');
  await sleep(150);
  assert.match(told.join('\n'), /didn't finish/); assert.match(told.join('\n'), /search down/);
  assert.doesNotMatch(told.join('\n'), /branch|commit/i);
  console.log('worker start + research tests passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
