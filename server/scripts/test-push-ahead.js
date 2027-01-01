// node server/scripts/test-push-ahead.js — "push it when it's done" holds on the one job he said it about (server/pushAhead.js, workers.js settleAhead).
// The whole way: his message -> saved on the job -> the job finishes -> pushed with no new word -> told which words did it and when. And everything that
// must NOT push: a job he never said it about, another job finishing first, a take-back, a question, a guess. GitHub, the database and the model are stand-ins.
const Module = require('module');
const assert = require('assert');
const settings = {};
let rows = [], dbSays = []; // tg_messages; what the "already told?" look finds
const fakeQuery = async (sql, p = []) => {
  if (/SELECT 1 FROM tg_messages/.test(sql)) return { rows: dbSays };
  if (!/FROM tg_messages/.test(sql)) return { rows: [] };
  let r = rows.slice();
  if (/persona = \$1 AND ts > \$2/.test(sql)) r = r.filter((m) => m.persona === p[0] && m.ts > p[1]).sort((a, b) => b.ts - a.ts);
  else if (/role = 'user' AND ts > \$1 ORDER BY ts ASC/.test(sql)) r = r.filter((m) => m.role === 'user' && m.ts > p[0]).sort((a, b) => a.ts - b.ts);
  else if (/ts > \$1/.test(sql)) r = r.filter((m) => m.ts > p[0] && (!/role = 'user'/.test(sql) || m.role === 'user')).sort((a, b) => b.ts - a.ts);
  return { rows: r };
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (/(^|\/)db$/.test(req)) return { query: fakeQuery };
  if (/(^|\/)syncStore$/.test(req)) return { newId: () => `id${Math.random()}`, getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
delete process.env.INTEGRATION_CHECK;
const W = require('../workers'), PA = require('../pushAhead'), NW = require('../newestWord'), R = require('../personaRuntime'), J = require('../intentJudge');
Object.assign(W, PA._engine());
const realTimeout = global.setTimeout;
let redeployed = 0;
global.setTimeout = (fn, ms, ...a) => { if (ms === 60000) { redeployed++; return { unref() {} }; } return realTimeout(fn, ms, ...a); };
const errors = []; const realErr = console.error; console.error = (...a) => { errors.push(a.join(' ')); };

const AT = Date.parse('2027-01-01T18:40:00Z'); // Fri Jan 1, 1:40 PM ET
const NOW = Date.now();
const job = (id, title, x = {}) => ({ id, kind: 'code', title, task: `do ${title}`, status: 'running', branch: `worker/${id}-x`, createdAt: NOW - 3600e3, startedAt: NOW - 3600e3, slot: 1, percent: 78, ...x });
let calls, told, commits, refs, now, model, asked;
async function setup(jobs, { behave, answers = {}, reads = false } = {}) {
  for (const k of Object.keys(settings)) delete settings[k];
  settings.workers = JSON.stringify(Object.fromEntries(jobs.map((j) => [j.id, j])));
  rows = []; calls = []; told = []; asked = []; redeployed = 0; errors.length = 0; commits = {}; refs = []; now = NOW; NW._reset(); J._clear();
  const dp = { reads, lead: { started: async () => null, landed: async () => {}, held: async () => {}, read: async () => null }, repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async (t, who) => { told.push({ t, who }); }, keep: async () => {},
    gh: async (p, o = {}) => {
      calls.push({ p, o });
      if (/\/issues$/.test(p) && o.method === 'POST') return new Promise(() => {}); // a check job's issue: it stays running
      const x = behave && behave(p, o); if (x instanceof Error) throw x; if (x !== undefined) return x;
      const c = /\/compare\/main\.\.\.([^?]+)/.exec(p);
      if (c) { const b = decodeURIComponent(c[1]), l = commits[b] || [`only-${b}`]; return { ahead_by: l.length, files: [{ filename: 'server/x.js' }], commits: /page=([2-9])/.test(p) ? [] : l.map((x) => (typeof x === 'string' ? { sha: x } : { sha: x.sha, commit: { message: x.m || '', committer: { date: new Date(x.at || Date.now()).toISOString() } } })) }; }
      if (/matching-refs\/heads\/worker/.test(p)) return refs.map(([br, sha]) => ({ ref: `refs/heads/${br}`, object: { sha } }));
      if (/\/git\/ref\/heads\/main$/.test(p)) return { object: { sha: 'm0' } };
      if (/\/git\/ref\/heads\//.test(p)) return { object: { sha: 'combined' } };
      if (/\/merges$/.test(p)) return { sha: `sha-${o.body.head}` };
      return {};
    } };
  W._setDeps(dp); W.deps_ = (x) => Object.assign(dp, x);
  // the model, as a table: what it would say about each message
  model = { [PA.SYSTEM]: () => '{"which":"none","when_done":[],"now":false,"take_back":[]}', [PA.SYSTEM_STANDS]: () => 'KEPT', [PA.SYSTEM_NEW]: () => '{"push":false,"message":0}', ...answers };
  PA._set({ W, query: fakeQuery, now: () => now, ask: async (system, user) => { asked.push({ system, user }); const a = model[system](user); if (a instanceof Error) throw a; return a; } });
  await W.list();
}
const named = (...ids) => () => JSON.stringify({ which: 'named', when_done: ids, now: false, take_back: [] });
const merged = () => calls.filter((c) => /\/merges$/.test(c.p)).map((c) => c.o.body.head);
const main = () => calls.filter((c) => /heads\/main$/.test(c.p) && c.o.method === 'PATCH').length;
const checks = () => Object.values(W._list()).filter((w) => w.purpose === 'integration');
const until = async (fn, what = '') => { for (let i = 0; i < 400 && !fn(); i++) await new Promise((r) => realTimeout(r, 5)); assert.ok(fn(), `timed out: ${what}\n${errors.join('\n')}\n${JSON.stringify(told)}`); };
const still = () => new Promise((r) => realTimeout(r, 60));
const finish = (w, x = {}) => { Object.assign(w, { status: 'done', endedAt: Date.now(), result: 'DONE\nIt works.', pushed: 'pushed worker/x', percent: 100, ...x }); W._report(w); };
const say = async (text, persona = 'jarvis', at = AT) => { now = at; const out = await PA.turn(text, persona); now = NOW; rows.push({ persona, role: 'user', content: text, ts: at + 15000 }); return out; };
const all = () => told.map((x) => x.t).join('\n=====\n');
let n = 0; const ok = (what) => { n++; if (process.env.VERBOSE) console.log(`ok ${what}`); };

(async () => {
  // ── HIS TEST 1: early word on job A, A finishes, it goes out with no new word and says which words did it, with the date and time.
  await setup([job('584', 'Half done fix'), job('573', 'Basketball courts')], { answers: { [PA.SYSTEM]: named('584') } });
  let out = await say('Okay. When that one finishes, push it.');
  assert.match(out.note, /SAVED on "Half done fix" and on nothing else/); assert.strictEqual(out.only, true);
  assert.deepStrictEqual([W._list()[584].ahead.state, W._list()[573].ahead], ['waiting', undefined], 'kept on that one job only');
  assert.match(settings.workers, /When that one finishes, push it/, 'saved, so a restart keeps it');
  assert.match(await W.statusText(), /"Half done fix".*HE ALREADY SAID TO PUSH THIS ONE WHEN IT IS DONE: "Okay\. When that one finishes, push it\." \(Fri, Jan 1, 1:40 PM ET\)/);
  assert.match(await W.jobRecord(), /Half done fix.*never ask him to say push for it/);
  await still(); assert.strictEqual(merged().length + told.length, 0, 'nothing happens before it is finished');
  rows.push({ persona: 'jarvis', role: 'user', content: 'How are the courts coming?', ts: AT + 60e3 }); // a new message with no "push" in it
  finish(W._list()[584]);
  await until(() => told.length && checks().length, 'A is reported and its check started');
  assert.deepStrictEqual(merged(), ['worker/584-x'], 'exactly that branch');
  assert.match(all(), /I've finished — "Half done fix"/); assert.match(all(), /It is being pushed now, because you already said to: "Okay\. When that one finishes, push it\." \(Fri, Jan 1, 1:40 PM ET\)/);
  assert.doesNotMatch(all(), /Say "push"|say push to ship/i, 'never asks for his word again');
  assert.strictEqual(main(), 0, 'not in main before the check passed');
  told = []; await until(() => checks()[0].status === 'running'); finish(checks()[0]);
  await until(() => told.length, 'the rundown');
  assert.strictEqual(main(), 1); assert.strictEqual(redeployed, 1); assert.ok(W._list()[584].shipped);
  assert.match(told[0].t, /passed — it's live/); assert.match(told[0].t, /I pushed "Half done fix" because you already said to: "Okay\. When that one finishes, push it\." \(Fri, Jan 1, 1:40 PM ET\)/);
  assert.ok(!W._list()[573].shipped, 'the other job is untouched');
  ok('1: A goes out on his early word and says so');

  // ── HIS TEST 2: no early word on job B: it does not go out, and his literal word is still needed in a fresh message.
  await setup([job('7', 'Job B')]);
  finish(W._list()[7]); await until(() => told.length);
  assert.match(all(), /Is it live\? Not yet\. Say "push" and I'll ship it\./); await still();
  assert.strictEqual(merged().length + checks().length, 0); assert.ok(!W._list()[7].shipped);
  const sink = () => ({ notes: [], warnings: [], confirms: [], media: [] });
  J._setAsk(async (s, u) => (/His message:\n"""(?:push it|ship everything)/i.test(u) ? 'YES' : 'NO'));
  assert.match(await R.runInjections('[WORKER_SHIP: 7]', 'jarvis', { asked: 'Nice work on that.', sink: sink() }), /WORKER_SHIP refused: it only runs when his own message says push, ship or merge/);
  assert.strictEqual(merged().length, 0);
  assert.match(await R.runInjections('[WORKER_SHIP: 7]', 'jarvis', { asked: 'push it', sink: sink() }), /INTEGRATION CHECK running/, 'his word now still ships');
  assert.deepStrictEqual(merged(), ['worker/7-x']);
  ok('2: no early word, nothing changes');

  // ── HIS TEST 3: early word for A, C finishes first: C does not go out on it. Then A does, alone.
  await setup([job('10', 'Job A'), job('11', 'Job C, like 10 but newer')], { answers: { [PA.SYSTEM]: named('10') } });
  await say("push job A when it's done");
  finish(W._list()[11]); await until(() => told.length); await still();
  assert.strictEqual(merged().length + checks().length, 0, 'C stays'); assert.match(all(), /Job C[\s\S]*Say "push"/); assert.strictEqual(W._list()[10].ahead.state, 'waiting');
  told = []; finish(W._list()[10]); await until(() => checks().length && told.length);
  assert.deepStrictEqual(merged(), ['worker/10-x'], "only A's branch, though C's title holds A's number");
  await until(() => checks()[0].status === 'running'); told = []; finish(checks()[0]); await until(() => told.length);
  assert.ok(W._list()[10].shipped && !W._list()[11].shipped); assert.doesNotMatch(told[0].t, /Job C/);
  ok('3: C never rides on the word for A');
  // both at the same moment
  await setup([job('10', 'Job A'), job('11', 'Job C')], { answers: { [PA.SYSTEM]: named('10') } });
  await say("push job A when it's done"); finish(W._list()[11]); finish(W._list()[10]);
  await until(() => checks().length && told.length === 2); await still(); assert.deepStrictEqual(merged(), ['worker/10-x']); ok('3b: finishing together');

  // ── the push tag in the same turn: "when it's done" never ships something else that is finished now, not even with "all".
  await setup([job('10', 'Job A'), job('12', 'Finished one', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: named('10') } });
  J._setAsk(async () => 'YES'); // even when the other check misreads it as "push now"
  await say('When A finishes, push it', 'jarvis', NOW);
  const before = asked.length;
  let t = await R.runInjections('[WORKER_SHIP: all]', 'jarvis', { asked: 'When A finishes, push it', sink: sink() });
  assert.match(t, /WORKER_SHIP: ✓ SAVED on "Job A"/); assert.strictEqual(merged().length, 0); assert.strictEqual(asked.length, before, 'read once per message');
  // passed on by A.R.A.: his words are still his
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  t = await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: "Tell him to push it when it's done", depth: 1, sink: sink() });
  assert.match(t, /SAVED on "Job A"/); assert.strictEqual(W._list()[10].ahead.state, 'waiting');
  // deeper than that, and in a silent replay: never
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); J._setAsk(async () => 'NO');
  assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: "push it when it's done", depth: 2, sink: sink() }), /refused/); assert.ok(!W._list()[10].ahead);
  ok('the push tag');
  // both in one message: the finished one now, the other later
  await setup([job('10', 'Job A'), job('12', 'Finished one', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: () => '{"which":"named","when_done":["10"],"now":true,"take_back":[]}' } });
  J._setAsk(async () => 'YES');
  t = await R.runInjections('[WORKER_SHIP: 12]', 'jarvis', { asked: 'Push the finished one, and push A when it is done', sink: sink() });
  assert.match(t, /INTEGRATION CHECK running[\s\S]*SAVED on "Job A"/); assert.deepStrictEqual(merged(), ['worker/12-x']); ok('now and later in one message');
  // "When it's done, can you push it?" is an order; a plain question starts nothing (code, no model)
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); J._setAsk(async () => 'NO');
  assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: "When it's done, can you push it?", sink: sink() }), /SAVED/);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  for (const q of ["Did it get pushed when it finished?", "Why didn't you push it when it was done?"]) { assert.strictEqual(await PA.turn(q, 'jarvis'), null, q); assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: q, sink: sink() }), /refused/); }
  for (const q of ['When will it be pushed', "When's it getting pushed", 'When is that one going live', 'When it is done does it get pushed?']) assert.strictEqual(await PA.turn(q, 'jarvis'), null, q);
  assert.strictEqual(asked.length, 0); assert.ok(!W._list()[10].ahead);
  for (const q of ['When that one finishes, push it', "Jarvis, when it's done push it", 'when it finishes ship it']) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: q, sink: sink() }), /SAVED on "Job A"/, q); } // opens with "when": an order, not a question
  for (const q of ["How's the map fix coming? When it finishes, push it.", "Is the map fix still running? When it's done push it."]) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); assert.match((await PA.turn(q, 'jarvis')).note, /SAVED/, q); assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: q, sink: sink() }), /SAVED/); }
  for (const q of ['When the map fix is done, put it live.', "When that one's done send it live", 'When the map is done, deploy it', 'That one can go out as soon as it is done', 'Is the map still going? When it is done make it live.']) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); assert.match((await PA.turn(q, 'jarvis') || {}).note || '', /SAVED/, q); }
  for (const q of ["Why not, push it when it's done.", "Who cares, just push it when it's done.", "What I want is for you to push that one when it's done.", 'What I need you to do is push that one as soon as it finishes']) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: q, sink: sink() }), /SAVED/, q); }
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); for (const q of ["Why didn't you push it when it was done", 'Did you push it when it finished', "What's the plan when it is done, do I push", 'When is it going to push', 'Is it going to push when it is done']) assert.strictEqual(await PA.turn(q, 'jarvis'), null, q); assert.strictEqual(asked.length, 0);
  for (const q of ['When that one finishes, push it, okay?', "Push it when it's done, got it?", "I told you to push it when it's done, why are you asking me again?"]) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); const o = await PA.turn(q, 'jarvis'); assert.match((o || {}).note || '', /SAVED/, q); assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: q, sink: sink() }), /SAVED/, q); }
  ok('questions');

  // ── typed in the app: the reply is written on the phone, so the server reads it when the message is saved, and answers him itself
  const chat = require('../routes/chat'), route = chat.stack.find((l) => l.route && l.route.path === '/:persona' && l.route.methods.post).route.stack[0].handle; chat._test.setDb({ query: async (s) => ({ rows: /INSERT/.test(s) ? [{ id: 1 }] : [] }) });
  const post = async (persona, role, content) => { await route({ params: { persona }, body: { role, content } }, { status() { return this; }, json() {} }); await still(); };
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await post('jarvis', 'user', "Push it when it's done"); assert.strictEqual(W._list()[10].ahead.state, 'waiting'); assert.match(all(), /Got it: "Job A" goes live by itself once it is finished and checked/);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await post('jarvis', 'assistant', "I'll push it when it's done"); await post('selene', 'user', "push it when it's done"); await post('jarvis', 'user', 'Good morning'); assert.ok(!W._list()[10].ahead); assert.strictEqual(told.length + asked.length, 0);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: () => '{"which":"unclear","when_done":[],"now":false,"take_back":[]}' } }); await post('ara', 'user', "Push it when it's done"); assert.match(all(), /can't tell which job you mean/); ok('typed in the app');

  // ── which job? Not clear, all of them, a made-up id: nothing is saved, they ask him by name.
  for (const [a, re] of [['{"which":"unclear","when_done":[],"now":false,"take_back":[]}', /isn't clear which one.*"Job A", "Job C"/], ['{"which":"general","when_done":["10","11"],"now":false,"take_back":[]}', /only counts for a job he points at/], ['{"which":"named","when_done":["999"],"now":false,"take_back":[]}', /isn't clear which one/]]) {
    await setup([job('10', 'Job A'), job('11', 'Job C')], { answers: { [PA.SYSTEM]: () => a } });
    out = await say('push it when it finishes'); assert.match(out.note, re); assert.match(out.note, /NOTHING SAVED/); assert.ok(!W._list()[10].ahead && !W._list()[11].ahead);
    finish(W._list()[10]); finish(W._list()[11]); await until(() => told.length === 2); await still(); assert.strictEqual(merged().length, 0);
  }
  ok('unclear / everything / made-up id');

  // ── what never reaches it: nothing running, other talk (no model call), bot-sent turns, quoted words, pasted text, other personas, a re-sent message.
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  for (const x of ['How are you today?', 'What is the weather', '366, 418, 52', 'Make the sky bluer.', '[SENT ON YOUR OWN — a follow-up] push it when it is done', '[A HAND-OFF from A.R.A.] push it when it is done', "[The server restarted while you were answering. His message was:]\npush it when it's done",
    `[HE IS REPLYING TO YOUR MESSAGE from 1 PM ET: "Say push it when it's done and I will." What he says next is about THAT message, not whatever came in after it.]\nNo idea what you mean.`]) assert.strictEqual(await PA.turn(x, 'jarvis'), null, x);
  assert.strictEqual(asked.length, 0, 'no model call for any of them');
  for (const p of ['selene', 'talon', 'stephanie', 'scribe']) assert.strictEqual(await PA.turn("push it when it's done", p), null, p);
  assert.ok(!W._list()[10].ahead);
  await setup([], { answers: { [PA.SYSTEM]: named('10') } }); assert.strictEqual(await PA.turn("push it when it's done", 'jarvis'), null); assert.strictEqual(asked.length, 0);
  out = null; await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  out = await PA.turn(`${'I want the map bigger and the roads wider. '.repeat(45)} And push it when it's done.`, 'jarvis');
  assert.match(out.note, /NOT saved/); assert.ok(!W._list()[10].ahead); assert.strictEqual(asked.length, 0); // a very long message never counts as his push, and he is asked instead of it being dropped
  ok('what never reaches it');
  // the jobs it can be said about: never a check, a conflict fix, or something that isn't code
  await setup([job('1', 'x', { purpose: 'integration' }), job('2', 'x', { purpose: 'rebase' }), job('3', 'x', { kind: 'browse' }), job('4', 'x', { shipped: 1, status: 'done' }), job('5', 'x', { purpose: 'feature' }), job('6', 'x', { status: 'stopped' })]);
  assert.deepStrictEqual(await PA.openJobs(), []);

  // ── "yes" to an offer, and the reply he used: both are in front of the model.
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  rows = [{ persona: 'jarvis', role: 'assistant', content: 'Want me to push it the moment it is finished?', ts: NOW - 60e3 }];
  out = await PA.turn('Yes', 'jarvis'); assert.match(out.note, /SAVED/); assert.match(asked[0].user, /Want me to push it the moment/); assert.match(asked[0].user, /\[id 10\] "Job A" — running, 78%/);
  ok('a yes to the offer');

  // ── the model is out: nothing guessed, nothing pushed, said plainly; a plain push still goes the old way.
  await setup([job('10', 'Job A'), job('12', 'Finished', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: () => new Error('limit') } });
  J._setAsk(async () => { throw new Error('limit'); });
  t = await R.runInjections('[WORKER_SHIP: all]', 'jarvis', { asked: 'When that one finishes, push it', sink: sink() });
  assert.match(t, /did not answer, so nothing was saved and nothing was pushed/); assert.strictEqual(merged().length, 0); assert.ok(!W._list()[10].ahead); assert.ok(errors.some((e) => /push ahead failed/.test(e)));
  assert.match(await R.runInjections('[WORKER_SHIP: 12]', 'jarvis', { asked: 'then push it', sink: sink() }), /INTEGRATION CHECK running/); assert.match((await PA.turn('Whenever it finishes, push it', 'jarvis')).note, /did not answer/); ok('model out');

  // ── he takes it back: in words, right before it goes, and while it is being checked.
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  await say('push A when it is done'); model[PA.SYSTEM] = () => '{"which":"none","when_done":[],"now":false,"take_back":["10"]}';
  out = await say("Actually don't push that one, let me see it first", 'jarvis', AT + 60e3); assert.match(out.note, /TAKEN BACK: "Job A" will NOT be pushed/); assert.strictEqual(W._list()[10].ahead, null);
  finish(W._list()[10]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /Say "push"/);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: (u) => (/hold off on everything/.test(u) ? 'TAKEN_BACK' : 'KEPT') } });
  await say('push A when it is done'); rows.push({ persona: 'ara', role: 'user', content: 'Ara, hold off on everything going out today', ts: AT + 90e3 }); // told to someone else
  finish(W._list()[10]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /It was NOT pushed, because you took that back after\. Say "push"/);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: (u) => (/wait, not yet/.test(u) ? 'TAKEN_BACK' : 'KEPT') } });
  await say('push A when it is done'); finish(W._list()[10]); await until(() => checks().length && told.length); await until(() => checks()[0].status === 'running');
  NW.hear('wait, not yet on that push', 'jarvis'); told = []; finish(checks()[0]); await until(() => told.length); // still being answered: not in the thread yet, heard all the same
  assert.strictEqual(main(), 0); assert.match(told[0].t, /I did NOT push "Job A"\. Nothing went live\./); assert.ok(!W._list()[10].shipped); assert.strictEqual(W._list()[10].ahead.state, 'held');
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: () => new Error('limit') } });
  await say('push A when it is done'); rows.push({ persona: 'jarvis', role: 'user', content: 'ok cool', ts: AT + 90e3 });
  finish(W._list()[10]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /it couldn't be checked whether you changed your mind since/);
  // a question never takes it back, whatever the model says; asking them to hold off does
  for (const [q, gone] of [['Wait, what is that job again?', false], ['Hold on, which one is that?', false], ['Can you hold off on pushing that?', true], ['Can you not push that one?', true]]) { await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); model[PA.SYSTEM] = () => '{"which":"none","when_done":[],"now":false,"take_back":["10"]}'; await PA.turn(q, 'jarvis', { force: true }); assert.strictEqual(!W._list()[10].ahead, gone, q); }
  ok('taken back');
  // he calls it back while it is being checked, then says push after all: that word counts
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); finish(W._list()[10]); await until(() => checks().length && told.length); await until(() => checks()[0].status === 'running');
  await W.setAhead('10', null); assert.strictEqual(W._list()[10].ahead.recall, true); assert.match(await W.ship('10'), /ALREADY ON ITS WAY/); told = []; finish(checks()[0]); await until(() => told.length); assert.strictEqual(main(), 1); assert.match(told[0].t, /it's live/); assert.doesNotMatch(told[0].t, /did NOT push|took that back/);
  // so many messages since that they can't all be read: not pushed, never guessed
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); rows = Array.from({ length: 6000 }, (_, i) => ({ persona: 'ara', role: 'user', content: `m${i} ok`, ts: AT + 90e3 + i })); assert.strictEqual(await PA.stands(W._list()[10]), 'unknown');
  // a very long talk since: a take-back early in it is not washed out by the rest
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: (u) => (/let me see it first/.test(u) || (/HE TOOK IT BACK/.test(u) && !/push it after all/.test(u)) ? 'TAKEN_BACK' : 'KEPT') } }); await say('push A when it is done');
  rows.push({ persona: 'jarvis', role: 'user', content: 'let me see it first', ts: AT + 90e3 }); for (let i = 0; i < 30; i++) rows.push({ persona: 'ara', role: 'user', content: `${i} ${'talk about other things '.repeat(50)}`, ts: AT + 100e3 + i });
  assert.strictEqual(await PA.stands(W._list()[10]), 'taken'); rows.push({ persona: 'ara', role: 'user', content: 'ok push it after all', ts: AT + 200e3 }); assert.strictEqual(await PA.stands(W._list()[10]), 'kept');
  // a message he sent BEFORE it, answered (and saved in the thread) only after: never taken for a change of mind
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: (u) => (/not ready to push/.test(u) ? 'TAKEN_BACK' : 'KEPT') } }); NW.hear("I'm not ready to push the map, what's different in it?", 'jarvis'); await still(); NW.hear('Okay, when the map is done push it', 'jarvis'); await PA.turn('Okay, when the map is done push it', 'jarvis');
  rows = [{ persona: 'jarvis', role: 'user', content: "I'm not ready to push the map, what's different in it?", ts: Date.now() + 20e3 }, { persona: 'jarvis', role: 'user', content: 'ok', ts: Date.now() + 30e3 }]; assert.strictEqual(await PA.stands(W._list()[10]), 'kept');
  rows.push({ persona: 'jarvis', role: 'user', content: "I'm not ready to push the map, what's different in it?", ts: Date.now() + 40e3 }); assert.strictEqual(await PA.stands(W._list()[10]), 'taken', 'the same words said again after it are new');
  await setup([job('10', 'Job A', { ahead: { at: AT, said: 'x', to: 'jarvis', state: 'waiting' } })], { answers: { [PA.SYSTEM]: () => new Error('limit') } }); out = await PA.turn("Don't push it", 'jarvis'); assert.match(out.note, /could not confirm it/); assert.strictEqual(out.only, false);
  // "don't push it yet" that was already answered before the go-ahead, and then said again after it: heard
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: (u) => (/Don't push it yet/.test(u) ? 'TAKEN_BACK' : 'KEPT') } }); NW.hear("Don't push it yet.", 'jarvis'); rows = [{ persona: 'jarvis', role: 'user', content: "Don't push it yet.", ts: Date.now() }]; await still(); NW.hear("Okay, when it's done push it", 'jarvis'); await PA.turn("Okay, when it's done push it", 'jarvis');
  assert.strictEqual(await PA.stands(W._list()[10]), 'kept'); rows.push({ persona: 'jarvis', role: 'user', content: "Don't push it yet.", ts: Date.now() + 60e3 }); assert.strictEqual(await PA.stands(W._list()[10]), 'taken');
  // two that clash are joined with the checks switched off: one he calls back meanwhile still stops it
  { process.env.INTEGRATION_CHECK = 'off'; let hit = true; const d2 = (id, t, x) => job(id, t, { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed', ...x });
    await setup([d2('10', 'Job A', { ahead: { at: AT, said: 'push A when done', to: 'jarvis', state: 'held', why: 'x' } }), d2('11', 'Job B')], { behave: (p, o) => (hit && /\/merges$/.test(p) && o.body.head === 'worker/11-x' ? Object.assign(new Error('409 conflict'), { status: 409 }) : undefined) });
    await W.ship('10, 11'); const fx = () => Object.values(W._list()).find((w) => w.purpose === 'rebase'); await until(() => fx() && fx().status === 'running'); hit = false; await W.setAhead('10', null); told = []; finish(fx(), { pushed: 'pushed x' }); await until(() => told.length); assert.strictEqual(main(), 0); assert.match(all(), /I did NOT push "Job A"/); assert.ok(!W._list()[10].shipped && !W._list()[11].shipped); delete process.env.INTEGRATION_CHECK; }
  // his own "push" took a job he had also OK'd early (it ended unfinished, or was still being checked): taking it back during the check still stops it, and a report says the truth
  for (const by of ['', 'ara']) {
    await setup([job('10', 'Map', { status: 'needs_you', partial: true, endedAt: NOW, reportedAt: NOW, pushed: 'pushed', ...(by ? { askedBy: by } : {}), ahead: { at: AT, said: 'push the map when done', to: 'jarvis', state: 'waiting' } })]);
    assert.match(await W.ship('10'), /INTEGRATION CHECK running/); assert.match(await W.ship('10'), /ALREADY ON ITS WAY/); assert.strictEqual(checks().length, 1);
    Object.assign(W._list()[10], { status: 'done', partial: false, result: 'DONE\nok' }); W._report(W._list()[10]); await until(() => told.length); assert.match(all(), /being checked and pushed right now, on your word/); assert.doesNotMatch(all(), /Say "push"/);
    await W.setAhead('10', null); await until(() => checks()[0].status === 'running'); told = []; finish(checks()[0]); await until(() => told.length); assert.strictEqual(main(), 0); assert.match(told[0].t, /I did NOT push "Map"/);
  }
  await setup([job('10', 'Map', { status: 'needs_you', partial: true, endedAt: NOW, reportedAt: NOW, pushed: 'pushed', ahead: { at: AT, said: 'push the map when done', to: 'jarvis', state: 'waiting' } })]); await W.ship('10'); await until(() => checks()[0].status === 'running'); finish(checks()[0]); await until(() => told.length); assert.strictEqual(main(), 1); assert.doesNotMatch(all(), /already said/, 'pushed on his word just now, not the early one');
  // he stops its check while that still waits in line: told, nothing stays "going out", and push works again
  for (const tap of ['stop', 'stopById']) {
    await setup([job('10', 'Job A'), ...Array.from({ length: 8 }, (_, i) => job(String(30 + i), `Busy ${i}`, { slot: i + 1 }))], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); finish(W._list()[10]); await until(() => checks().length && told.length); assert.strictEqual(checks()[0].status, 'queued');
    told = []; await W[tap](checks()[0].id); await until(() => told.length); assert.match(told[0].t, /NOTHING was merged into main/); assert.strictEqual(W._list()[10].ahead.state, 'failed'); assert.match(await W.ship('10'), /INTEGRATION CHECK running/);
  }
  // he says push for two that clash, they are joined, and the check on that fails for good: nothing of it is ever pushed later by itself
  { process.env.INTEGRATION_MAX_ROUNDS = '1'; let hit = true; const done2 = (id, t, x) => job(id, t, { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed', ...x });
    await setup([done2('10', 'Job A', { ahead: { at: AT, said: 'push A when done', to: 'jarvis', state: 'held', why: 'x' } }), done2('11', 'Job B')], { behave: (p, o) => (hit && /\/merges$/.test(p) && o.body.head === 'worker/11-x' ? Object.assign(new Error('409 conflict'), { status: 409 }) : undefined) });
    await W.ship('10, 11'); const fx = () => Object.values(W._list()).find((w) => w.purpose === 'rebase'); await until(() => fx() && fx().status === 'running'); hit = false; finish(fx(), { pushed: 'pushed x' }); await until(() => checks().length && checks()[0].status === 'running');
    told = []; finish(checks()[0], { status: 'failed', result: 'FAILED\nno' }); await until(() => told.length); delete process.env.INTEGRATION_MAX_ROUNDS; await still(); assert.ok(!W._list()[10].ahead, 'not "being pushed" any more'); await W.resumeAhead(); await still(); assert.strictEqual(main(), 0); assert.ok(!W._list()[10].shipped); }
  // said again after that = a new word
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  await say('push A when it is done'); await W.setAhead('10', null); await say('no, go ahead and push A when it is done', 'jarvis', AT + 300e3);
  finish(W._list()[10]); await until(() => checks().length); ok('said again');

  // ── finished is finished: partly done, failed, a weak check, no check, nothing to push, a week old, another job's work on the branch.
  const held = async (x, re, patch = {}) => { await setup([job('10', 'Job A', patch), job('11', 'Other job', { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); if (x.commits) commits = x.commits; if (x.refs) refs = x.refs; delete x.refs; if (x.at) W._list()[10].ahead.at = x.at; delete x.commits; finish(W._list()[10], x); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0, String(re)); assert.match(all(), re); assert.ok(!W._list()[10].shipped); };
  await held({ status: 'needs_you', partial: true, result: 'PARTLY DONE\nHalf.' }, /It isn't done, so it was NOT pushed/); assert.strictEqual(W._list()[10].ahead.state, 'waiting');
  await held({ status: 'failed', result: 'FAILED\nNo.' }, /It isn't done, so it was NOT pushed/);
  await held({ result: 'CONTINUE\nHalf is left.' }, /its own report says there is work left/);
  await held({ checks: ['A+', 'B'] }, /the last check on it said B, not A\+/);
  await held({ grades: ['C'] }, /the last grade A\.R\.A\. gave it was C, not A\+/);
  await held({ checkNote: 'not checked' }, /could not be checked/);
  await setup([job('10', 'Fix failed voice notes', { branch: 'worker/10-fix-failed-voice-notes' })], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); finish(W._list()[10], { pushed: 'pushed `worker/10-fix-failed-voice-notes` (3 commit(s) ahead of main)' }); await until(() => checks().length); assert.deepStrictEqual(merged(), ['worker/10-fix-failed-voice-notes'], 'a name with "failed" in it is no failure');
  await held({ pushed: 'push of `worker/10-x` FAILED after 5 tries; saved as the run\'s artifact' }, /could not be saved to GitHub/);
  await held({ pushed: 'no commits' }, /There is nothing to push/);
  await held({ at: NOW - 8 * 24 * 3600e3 }, /more than a week ago/);
  // another job's work on the branch: an older job's newest commit, a merge of its branch, or commits from before this job began (that job left the list long ago)
  await held({ commits: { 'worker/10-x': ['b1', 'a1'], 'worker/9-old': ['b1'] }, refs: [['worker/9-old', 'b1']] }, /built on top of "old", which isn't live and which you haven't said to push/);
  await held({ commits: { 'worker/10-x': ['a1', { sha: 'm1', m: "Merge remote-tracking branch 'origin/worker/11-x' into worker/10-x" }] } }, /built on top of "Other job", which isn't live/);
  await held({ commits: { 'worker/10-x': [{ sha: 'z1', m: 'Old work', at: NOW - 30 * 3600e3 }, 'a1'] } }, /built on top of earlier work, which isn't live/);
  ok('not ready, not pushed');
  // not another job's work: main merged in, a newer job built on THIS one, a merged branch that is already live
  for (const [c, r, live] of [[['a1', { sha: 'm', m: "Merge remote-tracking branch 'origin/main' into worker/10-x" }], []], [[{ sha: 'a1', at: NOW - 90 * 60e3 }].concat('a2'), [['worker/11-x', 'a1']]], [['a1', { sha: 'm', m: "Merge branch 'worker/9-old' into worker/10-x" }], [], ['worker/9-old']]]) {
    await setup([job('10', 'Job A', { createdAt: NOW - 3 * 3600e3 }), job('11', 'Newer, on top of A', { createdAt: NOW - 30 * 60e3 })], { answers: { [PA.SYSTEM]: named('10') }, behave: (p) => (live && p.includes(encodeURIComponent(live[0])) ? { ahead_by: 0, commits: [] } : undefined) });
    await say('push A when it is done'); commits = { 'worker/10-x': c, 'worker/11-x': ['a1', 'n1'] }; refs = r; finish(W._list()[10]); await until(() => told.length && checks().length, 'it goes'); assert.deepStrictEqual(merged(), ['worker/10-x']);
  }
  ok("another job's work on the branch");

  // ── he OK'd two that are stacked, and they finish together: the lower one first, then the other by itself. He calls the lower one back: neither goes.
  for (const back of [false, true]) {
    await setup([job('10', 'Lower'), job('11', 'Upper')], { answers: { [PA.SYSTEM]: named('10', '11') } }); await say('push those two when they are done');
    commits = { 'worker/10-x': ['a1'], 'worker/11-x': ['a1', 'b1'] }; refs = [['worker/10-x', 'a1'], ['worker/11-x', 'b1']];
    finish(W._list()[11]); finish(W._list()[10]); await until(() => checks().length === 1 && told.length === 2); await still(); assert.deepStrictEqual(merged(), ['worker/10-x']); assert.match(all(), /Upper[\s\S]*goes in right after that one/); assert.doesNotMatch(all(), /Say "push"/);
    await until(() => checks()[0].status === 'running');
    if (back) { model[PA.SYSTEM] = () => '{"which":"none","when_done":[],"now":false,"take_back":["10"]}'; const o = await PA.turn("don't push the lower one", 'jarvis'); assert.match(o.note, /TAKEN BACK: "Lower".*stopped before it gets there/); }
    told = []; commits['worker/11-x'] = back ? ['a1', 'b1'] : ['b1']; finish(checks()[0]); await until(() => told.length >= (back ? 2 : 1)); await still();
    if (back) { assert.strictEqual(main(), 0); assert.match(all(), /I did NOT push "Lower"/); assert.match(all(), /"Upper"[\s\S]*built on top of "Lower", which isn't live/); assert.deepStrictEqual(merged(), ['worker/10-x']); }
    else { await until(() => checks().length === 2, 'the upper one follows'); assert.deepStrictEqual(merged(), ['worker/10-x', 'worker/11-x']); await until(() => checks()[1].status === 'running'); finish(checks()[1]); await until(() => W._list()[11].shipped); assert.strictEqual(main(), 2); }
  }
  // the lower one went on after the upper one started from it: still known for what it is, so the upper one waits for it
  await setup([job('10', 'Lower'), job('11', 'Upper')], { answers: { [PA.SYSTEM]: named('10', '11') } }); await say('push those two when they are done');
  commits = { 'worker/10-x': [{ sha: 'a1', at: NOW - 9 * 3600e3 }, 'a2'], 'worker/11-x': [{ sha: 'a1', at: NOW - 9 * 3600e3 }, 'b1'] }; refs = [['worker/10-x', 'a2'], ['worker/11-x', 'b1']];
  finish(W._list()[11]); await until(() => told.length); await still(); assert.match(all(), /goes in right after that one/); assert.strictEqual(merged().length, 0); assert.strictEqual(W._list()[11].ahead.after, '10');
  // a NEWER job's own work on the branch counts too
  await setup([job('10', 'Job A', { createdAt: NOW - 9 * 3600e3 }), job('11', 'Newer one', { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed', createdAt: NOW - 2 * 3600e3 })], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done');
  commits = { 'worker/10-x': [{ sha: 'n1', at: NOW - 3600e3 }, 'a1'] }; refs = [['worker/11-x', 'n1']]; finish(W._list()[10]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /built on top of "Newer one"/);
  // the lower one is going out on a push he just said: the upper one waits for it, and follows
  await setup([job('10', 'Lower', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW - 3500e3, pushed: 'pushed' }), job('11', 'Upper')], { answers: { [PA.SYSTEM]: named('11') } }); await say('push the upper one when it is done'); commits = { 'worker/10-x': ['a1'], 'worker/11-x': ['a1', 'b1'] }; refs = [['worker/10-x', 'a1']];
  assert.match(await W.ship('10'), /INTEGRATION CHECK running/); finish(W._list()[11]); await until(() => told.length); assert.match(all(), /Upper[\s\S]*goes in right after that one/); assert.doesNotMatch(all(), /haven't said/); told = []; await W.resumeAhead(); await still(); assert.strictEqual(told.length, 0, 'not said again every half hour');
  commits['worker/11-x'] = ['b1']; await until(() => checks()[0].status === 'running'); finish(checks()[0]); await until(() => merged().length === 2); assert.deepStrictEqual(merged(), ['worker/10-x', 'worker/11-x']);
  // that takes longer than a day: the upper one is still there, and follows
  await setup([job('10', 'Lower'), job('11', 'Upper', { status: 'done', endedAt: NOW - 25 * 3600e3, reportedAt: NOW - 25 * 3600e3, pushed: 'pushed', ahead: { at: NOW - 26 * 3600e3, said: 'push both when done', to: 'jarvis', state: 'waiting', after: '10' } }), job('12', 'Old', { status: 'done', endedAt: NOW - 25 * 3600e3 })], { answers: { [PA.SYSTEM]: named('10') } });
  await say('push the lower one when it is done'); assert.ok(W._list()[11] && !W._list()[12]); assert.ok(JSON.parse(settings.workers)[11]); commits = { 'worker/10-x': ['a1'], 'worker/11-x': ['b1'] }; finish(W._list()[10]); await until(() => checks().length && checks()[0].status === 'running'); finish(checks()[0]); await until(() => merged().length === 2); assert.deepStrictEqual(merged(), ['worker/10-x', 'worker/11-x']);
  // the lower one he OK'd did not go out: the upper one says that, never that he hadn't said so
  await setup([job('10', 'Lower', { status: 'done', endedAt: NOW, pushed: 'pushed', ahead: { at: AT, said: 'x', state: 'failed', why: 'y' } }), job('11', 'Upper')], { answers: { [PA.SYSTEM]: named('11') } }); await say('push the upper one when it is done');
  commits = { 'worker/11-x': ['a1', 'b1'] }; refs = [['worker/10-x', 'a1']]; finish(W._list()[11]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /built on top of "Lower", which isn't live \(that one did not go out\)/); assert.doesNotMatch(all(), /haven't said/);
  ok('two that are stacked');

  // ── never pushed twice: he repeats himself while his own push is going, and he says push while the early word is being decided.
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW - 600e3, reportedAt: NOW - 500e3, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: named('10') } });
  assert.match(await W.ship('10'), /INTEGRATION CHECK running/); await say("I already told you to push it when it's done"); await still(); await still(); assert.strictEqual(merged().length, 1); assert.strictEqual(checks().length, 1);
  let open; const gate = new Promise((r) => { open = r; });
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: () => gate.then(() => 'KEPT') } }); await say('push A when it is done'); rows.push({ persona: 'jarvis', role: 'user', content: 'hm', ts: AT + 90e3 });
  finish(W._list()[10]); await until(() => W._list()[10].ahead.state === 'checking'); const lit = W.ship('10'); await still(); open(); assert.match(await lit, /ALREADY ON ITS WAY/); await until(() => told.length); assert.strictEqual(merged().length, 1);
  // ...and in the very first moment of it, while GitHub is asked whether it is in main already
  let go0; const slow0 = new Promise((r) => { go0 = r; }); let first = true; await setup([job('10', 'Job A', { ahead: { at: AT, said: 'push A when it is done', to: 'jarvis', state: 'waiting' } })], { behave: (p) => (first && /compare\/main/.test(p) ? (first = false, slow0.then(() => ({ ahead_by: 1, files: [], commits: [{ sha: 'a' }] }))) : undefined) });
  Object.assign(W._list()[10], { status: 'done', endedAt: Date.now(), result: 'DONE\nok', pushed: 'pushed' }); const l0 = W.ship('10'); await still(); W._report(W._list()[10]); await still(); go0(); await l0; await until(() => told.length); await still(); assert.strictEqual(merged().length, 1); assert.strictEqual(checks().length, 1);
  // he says push while it is still being checked, and the report lands in the middle of that push
  let go; const slow = new Promise((r) => { go = r; }); await setup([job('10', 'Job A', { ahead: { at: AT, said: 'push A when it is done', to: 'jarvis', state: 'waiting' } })], { behave: (p, o) => (/\/merges$/.test(p) ? slow.then(() => ({ sha: 's' })) : undefined) });
  Object.assign(W._list()[10], { status: 'done', endedAt: Date.now(), result: 'DONE\nok', pushed: 'pushed' }); const l2 = W.ship('10'); await until(() => merged().length); W._report(W._list()[10]); await still(); go(); await l2; await until(() => told.length); await still(); assert.match(all(), /being checked and pushed right now, on your word/); assert.doesNotMatch(all(), /Say "push"/); assert.ok(!W._list()[10].going); assert.strictEqual(merged().length, 1); assert.strictEqual(checks().length, 1);
  ok('never twice');

  // ── the same words again: read again. After a take-back they save it again, after a failed read they are read.
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } });
  await PA.turn("push it when it's done", 'jarvis'); await W.setAhead('10', null); out = await PA.turn("push it when it's done", 'jarvis'); assert.match(out.note, /SAVED/); assert.strictEqual(W._list()[10].ahead.state, 'waiting');
  const c1 = asked.length; await PA.turn("push it when it's done", 'jarvis', { again: true }); assert.strictEqual(asked.length, c1, 'the app builds its prompt twice: read once');
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: () => new Error('limit') } }); await PA.turn("push it when it's done", 'jarvis', { again: true }); model[PA.SYSTEM] = named('10'); out = await PA.turn("push it when it's done", 'jarvis', { again: true }); assert.match(out.note, /SAVED/); ok('the same words again');
  // ordering new work that should go out when it is done: nobody asks him which job he means
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: () => '{"which":"new","when_done":[],"now":false,"take_back":[]}' } }); out = await PA.turn("Build a snow resort and push it when it's done", 'jarvis'); assert.match(out.note, /the new work he is ordering/); assert.doesNotMatch(out.note, /NOTHING SAVED|Ask him in/); assert.ok(!W._list()[10].ahead);

  // ── it ends unfinished and is picked back up on its own branch as a new job: his word goes with it. One he stopped: it doesn't.
  for (const [st, keeps] of [['failed', true], ['needs_you', true], ['stopped', false]]) {
    await setup([job('10', 'Job A', { status: st, endedAt: NOW, ahead: { at: AT, said: "push it when it's done", to: 'jarvis', state: 'waiting' } }), job('11', 'Job C')]); settings.workers_seq = '50';
    assert.doesNotMatch(PA.tagText(W._list()[10]), /goes out by itself;/); const nw2 = await W.start({ kind: 'code', title: 'Job A', task: 'go on', branch: 'worker/10-x' }); assert.strictEqual(!!nw2.ahead, keeps, st); if (keeps) assert.ok(!W._list()[10].ahead);
    assert.ok(!(await W.start({ kind: 'code', title: 'Something else', task: 'x' })).ahead);
  }
  ok('picked back up');
  // held back over its grade, sent back, finished as an A+: his word still stands. Taken back: it doesn't.
  for (const [taken, goes] of [[false, 1], [true, 0]]) {
    await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10'), [PA.SYSTEM_STANDS]: () => (taken ? 'TAKEN_BACK' : 'KEPT') } }); await say('push A when it is done'); rows.push({ persona: 'jarvis', role: 'user', content: 'hm', ts: AT + 90e3 });
    finish(W._list()[10], { checks: taken ? ['A+'] : ['B'] }); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); told = []; model[PA.SYSTEM_STANDS] = () => 'KEPT';
    finish(W._list()[10], { checks: ['A+'], endedAt: Date.now() + 5 }); await until(() => told.length); await still(); assert.strictEqual(merged().length, goes);
  }
  // a plain "push it" is never held up by a guess that it was about later
  await setup([job('10', 'Job A'), job('12', 'Finished one', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: () => '{"which":"unclear","when_done":[],"now":false,"take_back":[]}' } }); J._setAsk(async () => 'YES');
  assert.match(await R.runInjections('[WORKER_SHIP: 12]', 'jarvis', { asked: 'Push it.', sink: sink() }), /INTEGRATION CHECK running/);
  await setup([job('10', 'Job A'), job('12', 'Finished one', { status: 'done', endedAt: NOW - 3600e3, reportedAt: NOW, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: () => '{"which":"general","when_done":[],"now":true,"take_back":[]}' } }); J._setAsk(async () => 'YES');
  t = await R.runInjections('[WORKER_SHIP: all]', 'jarvis', { asked: "Everything that's finished, push it", sink: sink() }); assert.match(t, /INTEGRATION CHECK running/); assert.doesNotMatch(t, /NOTHING SAVED|nothing pushed/); assert.strictEqual(await PA.turn("Push everything that's ready to go", 'jarvis'), null);
  await held({ checks: ['B'] }, /said B/);
  // ...and it still takes his word afterwards
  model[PA.SYSTEM] = () => '{"which":"named","when_done":["10"],"now":true,"take_back":[]}'; J._setAsk(async () => 'YES');
  assert.match(await R.runInjections('[WORKER_SHIP: 10]', 'jarvis', { asked: 'push it', sink: sink() }), /INTEGRATION CHECK running/);

  // ── the check on the joined code fails / the check is off / GitHub refuses: told plainly, never "pushed".
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); process.env.INTEGRATION_MAX_ROUNDS = '1';
  await say('push A when it is done'); finish(W._list()[10]); await until(() => checks().length && told.length); await until(() => checks()[0].status === 'running');
  assert.strictEqual(await W.ship('10'), 'ALREADY ON ITS WAY — "Job A" is being checked and pushed right now. Nothing more to do; he hears when it is in.');
  told = []; finish(checks()[0], { status: 'failed', result: 'FAILED\nclash' }); await until(() => told.length); delete process.env.INTEGRATION_MAX_ROUNDS;
  assert.match(told[0].t, /NOTHING was merged/); assert.match(told[0].t, /It did not go in\./); assert.doesNotMatch(told[0].t, /I pushed "Job A"/); assert.strictEqual(W._list()[10].ahead.state, 'failed'); assert.strictEqual(main(), 0);
  process.env.INTEGRATION_CHECK = 'off';
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); await say('push A when it is done'); finish(W._list()[10]); await until(() => told.length);
  assert.ok(W._list()[10].shipped); assert.match(all(), /Is it live\? Yes, it is in main\. It went out because you already said to: "push A when it is done" \(Fri, Jan 1, 1:40 PM ET\)/); assert.strictEqual(redeployed, 1);
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') }, behave: (p) => (/\/merges$/.test(p) ? Object.assign(new Error('GitHub 403 no'), { status: 403 }) : undefined) }); await say('push A when it is done'); finish(W._list()[10]); await until(() => told.length);
  assert.match(all(), /the push didn't go through/); assert.ok(!W._list()[10].shipped);
  delete process.env.INTEGRATION_CHECK; ok('a push that fails');
  // a clash with main: the same fixer as any push, then it goes, and the message still says whose word it was
  let clash = true; await setup([job('10', 'Job A', { branch: 'worker/10-snow-and-ice' }), job('11', 'Fixes worker/10-snow-and-ice and 10')], { answers: { [PA.SYSTEM]: named('10') }, behave: (p, o) => (clash && /\/merges$/.test(p) && o.body.head === 'worker/10-snow-and-ice' ? Object.assign(new Error('409 conflict'), { status: 409 }) : undefined) });
  await say('push A when it is done'); finish(W._list()[10]); const fixer = () => Object.values(W._list()).find((w) => w.purpose === 'rebase');
  await until(() => fixer() && fixer().status === 'running' && told.length); clash = false; told = []; finish(fixer()); await until(() => checks().length && told.length);
  assert.match(all(), /"Job A" is going out because you already said to/); await until(() => checks()[0].status === 'running'); told = []; finish(checks()[0]); await until(() => told.length);
  assert.match(told[0].t, /I pushed "Job A" because you already said to/); assert.ok(W._list()[10].shipped && !W._list()[11].shipped); assert.ok(merged().every((x) => x === 'worker/10-snow-and-ice'), 'a name with "and" in it is one branch'); ok('a clash with main');

  // ── he says it just after it finished: it goes now, and he is told. While it is still being checked: it waits for that.
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW - 120e3, reportedAt: NOW - 60e3, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: named('10') } });
  await say("when it's done push it"); await until(() => told.length); assert.deepStrictEqual(merged(), ['worker/10-x']); assert.match(told[0].t, /"Job A"[\s\S]*It is being pushed now/);
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW, grading: true, pushed: 'pushed' })], { answers: { [PA.SYSTEM]: named('10') } });
  await say("when it's done push it"); await still(); assert.strictEqual(merged().length, 0); assert.strictEqual(W._list()[10].ahead.state, 'waiting'); ok('said after it finished');

  // ── a restart: kept, picked up once, never twice.
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW - 600e3, reportedAt: NOW - 600e3, pushed: 'pushed', ahead: { at: AT, said: "push it when it's done", to: 'jarvis', state: 'shipping' } })]);
  await W.list(); await W.resumeAhead(); await until(() => checks().length); assert.deepStrictEqual(merged(), ['worker/10-x']);
  await W.resumeAhead(); await still(); assert.strictEqual(merged().length, 1, 'its check is still going: not pushed again');
  // cut off while its report was being written: the report still comes, with the push in it
  await setup([job('10', 'Job A', { status: 'done', reporting: true, endedAt: NOW - 60e3, result: 'DONE\nThe map is bigger.', pushed: 'pushed', ahead: { at: AT, said: "push it when it's done", to: 'jarvis', state: 'checking' } })]);
  await W.recover(); await until(() => told.length); assert.match(all(), /The map is bigger\.[\s\S]*It is being pushed now/); assert.strictEqual(merged().length, 1); assert.ok(!W._list()[10].reporting);
  // told before the restart, his word not acted on yet: it is now
  await setup([job('10', 'Job A', { recovered: true, issueUrl: 'https://x/10', ahead: { at: AT, said: "push it when it's done", to: 'jarvis', state: 'waiting' } })]); dbSays = [{ n: 1 }]; let looked = 0; W.deps_({ checkJob: async () => { looked++; return { grade: 'A+', grades: ['A+'], line: '', note: '', redo: '' }; } });
  finish(W._list()[10]); await until(() => told.length); assert.deepStrictEqual(merged(), ['worker/10-x']); assert.match(all(), /"Job A"[\s\S]*It is being pushed now/); assert.strictEqual(looked, 1, 'checked first, like any other'); dbSays = [];
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW - 600e3, reportedAt: NOW, pushed: 'pushed' })]); await W.list(); await W.resumeAhead(); await still(); assert.strictEqual(merged().length, 0);
  // it ended before this was live, or its "told him" time was never saved: the half-hour look still settles it
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW - 3600e3, pushed: 'pushed', ahead: { at: AT, said: "push it when it's done", to: 'jarvis', state: 'waiting' } })]); await W.resumeAhead(); await until(() => told.length); assert.deepStrictEqual(merged(), ['worker/10-x']);
  // two pushes at once: neither record is lost or comes back
  await setup([job('10', 'Alpha'), job('11', 'Beta')], { answers: { [PA.SYSTEM]: named('10', '11'), [PA.SYSTEM_STANDS]: () => new Promise((r) => realTimeout(() => r('KEPT'), 25)) } }); await say('push Alpha and Beta when they are done'); rows.push({ persona: 'jarvis', role: 'user', content: 'hm', ts: AT + 90e3 });
  finish(W._list()[10]); await until(() => checks().length === 1 && checks()[0].status === 'running'); finish(W._list()[11]); finish(checks()[0]); await until(() => checks().length === 2 && W._list()[10].shipped); await until(() => checks()[1].status === 'running'); finish(checks()[1]); await until(() => W._list()[11].shipped, 'Beta too'); await still();
  assert.ok(Object.values(JSON.parse(settings.integration_pending)).every((b) => b.state === 'closed')); assert.strictEqual(Object.keys(JSON.parse(settings.integration_pending)).length, 2); ok('restart');

  // ── work A.R.A. handed him comes back through her, her own job from her, a review after its own report; none of them without his word.
  await setup([job('10', 'Job A', { askedBy: 'ara' }), job('11', 'Her job', { owner: 'ara' }), job('12', 'Review', { purpose: 'review' })], { answers: { [PA.SYSTEM]: named('10', '11', '12') } });
  await say("push those three when they're done", 'ara');
  finish(W._list()[10]); await until(() => told.length); assert.ok(told.every((x) => x.who === 'ara')); assert.match(all(), /It is being pushed now, because you already said to/);
  told = []; finish(W._list()[11]); await until(() => told.length); assert.ok(told.every((x) => x.who === 'ara')); ok('A.R.A.');

  // ── "build it and push it when it's done": kept on the job that order starts, never on another one.
  await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM_NEW]: (u) => (/NEW JOB: "Snow resort"/.test(u) ? '{"push":true,"message":1}' : '{"push":false,"message":0}') } });
  const nw = { ...job('20', 'Snow resort', { status: 'queued' }) }; W._list() || await W.list(); W._list()[20] = nw;
  NW.hear("Build a snow resort and push it when it's done", 'jarvis');
  let f = await PA.forNew(nw, "Build a snow resort and push it when it's done"); assert.match(f.text, /SAVED on this job only/); assert.strictEqual(W._list()[20].ahead.said, "Build a snow resort and push it when it's done"); assert.ok(!W._list()[10].ahead);
  assert.strictEqual(await PA.forNew(job('21', 'Plain'), 'Build me a plain thing'), null); const c0 = asked.length; await PA.forNew(job('22', 'Plain'), 'Make the roads wider'); assert.strictEqual(asked.length, c0);
  f = await PA.forNew(W._list()[20], `${'Lots of detail about it. '.repeat(80)} and push it when it's done`); assert.match(f.text, /NOT saved/);
  // "yes" to their own offer to build it and push it when it is done; a yes to an offer only to build it says nothing about pushing
  for (const [offer, asks1] of [[`${'The walk looks stiff because the hips never turn. '.repeat(12)}Want me to fix it and push it live by itself the moment it's done?`, 1], ['Want me to fix it?', 0]]) {
    await setup([job('20', 'Walk fix', { status: 'queued' })], { answers: { [PA.SYSTEM_NEW]: (u) => { const m = /(\d+)\. """Yes\./.exec(u); return JSON.stringify({ push: !!m && /push it live by itself/.test(u), message: m ? Number(m[1]) : 0 }); } } });
    rows = [{ persona: 'jarvis', role: 'assistant', content: offer, ts: NOW - 60e3 }]; NW.hear('Yes.', 'jarvis'); f = await PA.forNew(W._list()[20], 'Yes.'); assert.strictEqual(asked.length, asks1); assert.strictEqual(!!W._list()[20].ahead, !!asks1);
    if (asks1) assert.match(PA.quote(W._list()[20].ahead), /^"Yes\." \(your answer to "Want me to fix it and push it live by itself the moment it's done\?", /);
  }
  // picked back up hours later: it keeps the time he really said it, so a take-back since is seen; a time that can't be found saves nothing
  await setup([job('20', 'Snow resort', { status: 'queued' })], { answers: { [PA.SYSTEM_NEW]: () => '{"push":true,"message":1}' } }); const SAID = "Build a snow resort and push it when it's done";
  f = await PA.forNew(W._list()[20], SAID); assert.match(f.text, /did NOT save/); assert.ok(!W._list()[20].ahead);
  rows = [{ persona: 'jarvis', role: 'user', content: SAID, ts: NOW - 20 * 3600e3 }, { persona: 'jarvis', role: 'user', content: "Don't push the snow resort, I want to see it first", ts: NOW - 19 * 3600e3 }];
  f = await PA.forNew(W._list()[20], SAID); assert.strictEqual(W._list()[20].ahead.at, NOW - 20 * 3600e3); model[PA.SYSTEM_STANDS] = (u) => (/want to see it first/.test(u) ? 'TAKEN_BACK' : 'KEPT');
  finish(W._list()[20]); await until(() => told.length); await still(); assert.strictEqual(merged().length, 0); assert.match(all(), /you took that back after/);
  // started on a short yes, or a tap on the card: what he said before it, to either of them, is part of the order
  for (const s0 of ['Yes, go ahead', '']) {
    await setup([job('20', 'Snow resort', { status: 'queued' })], { answers: { [PA.SYSTEM_NEW]: (u) => { const m = /(\d+)\. """Build a snow resort/.exec(u); return JSON.stringify({ push: !!m, message: m ? Number(m[1]) : 0 }); } } });
    rows = [{ persona: 'ara', role: 'user', content: 'Morning', ts: NOW - 400e3 }, { persona: 'ara', role: 'user', content: `${SAID}\n\n[NOT Mr. Burrus's words — x]`, ts: NOW - 300e3 }]; f = await PA.forNew(W._list()[20], s0); assert.match(f.text, /SAVED/, s0); assert.deepStrictEqual([W._list()[20].ahead.said, W._list()[20].ahead.at], [SAID, NOW - 300e3]);
  }
  // a job of hers, and a turn of his that ran long and became a job: the same words are read there too
  await setup([job('10', 'Job A')], { reads: true, answers: { [PA.SYSTEM_NEW]: () => '{"push":true,"message":1}' } }); settings.workers_seq = '70'; NW.hear(SAID, 'ara');
  t = await W.tag('ARA_JOB_START', 'code | Snow resort | build it', { owner: 'ara', heard: SAID }); assert.match(t, /SAVED on this job only/); assert.strictEqual(Object.values(W._list()).find((w) => w.title === 'Snow resort').ahead.said, SAID);
  const src0 = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'), src1 = require('fs').readFileSync(require('path').join(__dirname, '../jarvisEngine.js'), 'utf8');
  assert.match(src0, /owner: 'ara', heard: name === 'ARA_JOB_START' \? asked/); assert.match(src1, /task, heard: go \? ownerText : ''/); assert.match(src1, /w\.pushLost \?/);
  ok('a new job');

  // a word already used on one job never lands on the next one he orders, whatever the model says: saved and live, taken back, or a plain "push it"
  for (const how of ['live', 'back', 'now']) {
    await setup([job('10', 'Job A', how === 'now' ? { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed' } : {})], { answers: { [PA.SYSTEM]: how === 'now' ? () => '{"which":"none","when_done":[],"now":true,"take_back":[]}' : named('10'), [PA.SYSTEM_NEW]: () => '{"push":true,"message":1}' } });
    const W0 = how === 'now' ? 'Push it.' : 'When that one finishes, push it.'; await say(W0, 'jarvis', NOW - 60 * 60e3); if (how === 'live') W._list()[10].shipped = NOW; if (how === 'back') await W.setAhead('10', null);
    rows.push({ persona: 'jarvis', role: 'assistant', content: 'The walk looks stiff. Want me to fix it?', ts: NOW - 60e3 }); W._list()[20] = job('20', 'Walk fix', { status: 'queued' });
    for (const s0 of ['yes, go', '', `${W0}\n---\nyes, go`]) { assert.strictEqual(await PA.forNew(W._list()[20], s0), null, `${how} ${s0}`); assert.ok(!W._list()[20].ahead); }
    if (how !== 'now') { const keepRows = rows; PA._set({ W, query: fakeQuery, now: () => now, ask: async (s, u) => model[s](u) }); assert.strictEqual(await PA.forNew(W._list()[20], 'yes, go'), null, 'after a restart too'); rows = keepRows; }
    // the same words hours later are a new order
    rows = [{ persona: 'jarvis', role: 'user', content: W0, ts: NOW - 5e3 }]; if (how === 'live') { f = await PA.forNew(W._list()[20], 'yes, go'); assert.match(f.text, /SAVED/); }
  }
  ok('a used word');

  // ── it is only on his list, with no job yet (every place is taken): his word is kept there and the job it starts carries it
  const L2 = require('../theLead'); await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: (u) => JSON.stringify({ which: 'named', when_done: [/\[id (\d+)\] "Map fix"/.exec(u)[1]], now: false, take_back: [] }) } });
  settings.jarvis_lead = JSON.stringify({ seq: 2, only: null, items: [{ n: 2, pos: 1, title: 'Map fix', task: 'fix the map', kind: 'code', status: 'next', jobs: [], project: '', note: '', addedAt: NOW, said: 'Fix the map, the rivers are in the wrong place and the bridges are missing on the east side' }] });
  PA._set({ W, lead: PA._lead(), query: fakeQuery, now: Date.now, ask: async (s, u) => model[s](u) });
  out = await PA.turn('When the map fix is done, push it', 'jarvis'); assert.match(out.note, /SAVED on "Map fix"/); assert.match(await L2.block(), /Map fix.*HE ALREADY SAID TO PUSH THIS ONE/); assert.ok(!W._list()[10].ahead);
  W.deps_({ lead: L2 }); settings.workers_seq = '60'; const bg = await require('../pressing')._lead().begin(2); assert.ok(bg.ok, JSON.stringify(bg)); assert.strictEqual(W._list()[bg.job].ahead.said, 'When the map fix is done, push it'); assert.strictEqual(W._list()[bg.job].ahead.state, 'waiting'); assert.ok(!(await L2.read()).items[0].ahead);
  // he says it in the very moment its job begins: it lands on the job
  { const st = JSON.parse(settings.jarvis_lead); st.items.push({ n: 3, pos: 3, title: 'Hats', task: 'hats', kind: 'code', status: 'working', jobs: [bg.job], project: '', note: '', addedAt: NOW }); settings.jarvis_lead = JSON.stringify(st); } await PA._lead().sayAhead(3, { at: AT, said: 'push the hats when done', to: 'jarvis' }); assert.strictEqual(W._list()[bg.job].ahead.said, 'push the hats when done');
  finish(W._list()[bg.job], { branch: 'worker/61-map' }); await until(() => merged().length); assert.deepStrictEqual(merged(), ['worker/61-map']); ok('only on his list');
  // ...and when it is started some other way than from the list (the start tag), his word still goes with it
  await setup([job('10', 'Job A')]); PA._set({ W, lead: PA._lead(), query: fakeQuery, now: Date.now, ask: async (s, u) => model[s](u) }); W.deps_({ lead: L2 }); settings.workers_seq = '80';
  settings.jarvis_lead = JSON.stringify({ seq: 2, only: null, items: [{ n: 2, pos: 1, title: 'Map fix', task: 'fix the map', kind: 'code', status: 'hold', jobs: [], project: '', note: '', addedAt: NOW, ahead: { at: AT, said: 'push the map fix when done', to: 'jarvis', state: 'waiting' } }] });
  const mf = await W.start({ kind: 'code', title: 'Map fix', task: 'fix the map' }); assert.strictEqual(mf.ahead.said, 'push the map fix when done'); assert.ok(!(await L2.read()).items[0].ahead); ok('started some other way');
  // a job that only sounds like it, or is no code job: his word stays where he put it, and they ask
  for (const [kind, title] of [['code', 'Basketball court lights'], ['browse', 'Basketball court floor']]) {
    await setup([job('10', 'Job A')], { reads: true }); PA._set({ W, lead: PA._lead(), query: fakeQuery, now: Date.now, ask: async (s, u) => model[s](u) }); W.deps_({ lead: L2 }); settings.workers_seq = '90'; W.deps_({ slot: () => new Promise(() => {}) });
    settings.jarvis_lead = JSON.stringify({ seq: 2, only: null, items: [{ n: 2, pos: 1, title: 'Basketball court floor', task: 'new floor', kind: 'code', status: 'next', jobs: [], project: '', note: '', addedAt: NOW, ahead: { at: AT, said: 'When the court floor is done, push it', to: 'jarvis', state: 'waiting' } }] });
    t = await W.tag('WORKER_START', `${kind} | ${title} | do it, and show me before anything goes live`, { asked: 'Do that, and show me before anything goes live' }); const jb = Object.values(W._list()).find((w) => w.title === title);
    assert.ok(!jb.ahead, title); assert.match(t, /saved on that one on his list, NOT on this job/); assert.match(t, /\[WORK_DROP: 2\]/); const it2 = (await L2.read()).items.find((x) => x.n === 2); assert.ok(it2.ahead && !it2.jobs.length);
  }
  ok('sounds like it');

  // ── one message about a job going on AND new work: both are kept. Said right after the order: it is read with it.
  const BOTH = "Push the map fix when it's done, and build a snow resort by the mountains with two ski lifts and push that when it's done too";
  await setup([job('10', 'Map fix')], { answers: { [PA.SYSTEM]: () => '{"which":"named","when_done":["10"],"new":true,"now":false,"take_back":[]}', [PA.SYSTEM_NEW]: () => '{"push":true,"message":1}' } }); NW.hear(BOTH, 'jarvis');
  out = await PA.turn(BOTH, 'jarvis'); assert.match(out.note, /SAVED on "Map fix"/); assert.match(out.note, /new work he is ordering/); W._list()[20] = job('20', 'Snow resort', { status: 'queued' });
  assert.match((await PA.forNew(W._list()[20], BOTH)).text, /SAVED/); W._list()[21] = job('21', 'Third', { status: 'queued' }); assert.match((await PA.forNew(W._list()[21], BOTH)).text, /SAVED/, 'two new jobs ordered in one message: both'); // what it says about each is the model's to read
  W._list()[20].spoke[0].order = W._list()[21].spoke[0].order = Date.now() - 20 * 60e3; W._list()[22] = job('22', 'Later one', { status: 'queued' }); rows = [{ persona: 'jarvis', role: 'user', content: BOTH, ts: Date.now() - 5e3 }]; assert.strictEqual(await PA.forNew(W._list()[22], 'yes, go'), null, 'a later order never picks it up');
  // an old message gone over again after he took it back: left alone
  await setup([job('10', 'Map fix')], { answers: { [PA.SYSTEM]: named('10') } }); await say('When the map job is done push it', 'ara', NOW - 20 * 60e3); await W.setAhead('10', null); assert.strictEqual(await PA.turn('When the map job is done push it', 'ara'), null); assert.ok(!W._list()[10].ahead);
  assert.match(require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'), /!resumes && !savedAsk;/);
  await setup([], { answers: { [PA.SYSTEM_NEW]: (u) => { const m = /(\d+)\. """And push it when/.exec(u); return JSON.stringify({ push: !!m, message: m ? Number(m[1]) : 0 }); } } });
  const LO = 'Build me a snow resort by the mountains with two ski lifts, a lodge and real snow on everything'; NW.hear(LO, 'jarvis'); await still(); NW.hear("And push it when it's done", 'jarvis'); W._list()[20] = job('20', 'Snow resort', { status: 'queued' });
  assert.match((await PA.forNew(W._list()[20], LO)).text, /SAVED/); assert.strictEqual(W._list()[20].ahead.said, "And push it when it's done"); ok('both in one message, and right after the order');

  // ── his 9 PM report: a job he puts off there never goes out by itself, not even one already being checked for it.
  const JN = require('../jarvisNightly');
  await setup([job('10', 'Job A', { status: 'done', endedAt: NOW, reportedAt: NOW, pushed: 'pushed', ahead: { at: AT, said: 'push A when it is done', to: 'jarvis', state: 'shipping' } }), job('11', 'Job C', { ahead: { at: AT, said: 'push C when it is done', to: 'jarvis', state: 'waiting' } })]);
  settings.jarvis_nightly_last = JSON.stringify({ at: Date.now(), day: 'x', items: [{ n: 1, kind: 'ship', id: '10', title: 'Job A', label: 'Job A' }, { n: 2, kind: 'running', id: '11', title: 'Job C', label: 'Job C' }] });
  J._setAsk(async () => '{"answering":true,"keep":[],"later":[1,2]}'); const nr = await JN.answer('Push both of those off');
  if (nr) { assert.strictEqual(W._list()[10].ahead.recall, true); assert.strictEqual(W._list()[11].ahead, null); { const sentN = []; JN._setDeps({ workers: [job('10', 'Going out', { status: 'done', endedAt: NOW, pushed: 'pushed', ahead: { at: AT, said: 'x', state: 'shipping' } }), job('11', 'Waits for him', { status: 'done', endedAt: NOW, pushed: 'pushed' })], jobs: [], prs: [], merged: async () => false, tell: async (x) => { sentN.push(x); }, now: NOW, getSetting: async () => '', setSetting: async () => {} }); await JN.tick(); JN._setDeps(null);
    const ship = sentN.join('').split('📦')[1] || ''; assert.match(ship, /Waits for him/); assert.doesNotMatch(ship, /Going out/, 'one on its way is not asked about'); } ok('put off at 9 PM'); } else throw new Error('the 9 PM answer was not read: ' + errors.slice(-3).join(' | '));

  // ── only ever pushing: nothing else in the server reads it.
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
  const files = ['', 'routes'].flatMap((x) => fs.readdirSync(path.join(dir, x)).filter((y) => /\.js$/.test(y)).map((y) => path.join(x, y)));
  assert.deepStrictEqual(files.filter((y) => /\.ahead\b|pushAhead'/.test(fs.readFileSync(path.join(dir, y), 'utf8'))).sort(), ['jarvisEngine.js', 'jarvisNightly.js', 'personaRuntime.js', 'pushAhead.js', path.join('routes', 'chat.js'), path.join('routes', 'shared.js'), 'theLead.js', 'workers.js'].sort(), 'a new place that uses his early word has to be looked at');
  const src = fs.readFileSync(path.join(dir, 'personaRuntime.js'), 'utf8'); assert.strictEqual((src.match(/pushAhead'\)\.fromTag/g) || []).length, 3, 'only the two ship tags and the question rule in front of them');
  // off switch
  process.env.PUSH_AHEAD = 'off'; await setup([job('10', 'Job A')], { answers: { [PA.SYSTEM]: named('10') } }); assert.strictEqual(await PA.turn("push it when it's done", 'jarvis'), null); delete process.env.PUSH_AHEAD;
  assert.match(src, /results: \[early && `DONE BY THE CODE/, 'the truth check sees it, so a true "it goes out by itself" is never rewritten');
  ok('only pushing');
  // a job with a report of its own, and his word a minute after it
  await setup([job('12', 'Review', { purpose: 'review' })], { answers: { [PA.SYSTEM]: named('12') } }); { const d0 = W._list()[12]; d0.status = 'done'; d0.pushed = 'pushed'; d0.endedAt = Date.now(); d0.result = 'DONE\nok'; await W.aheadAfter(d0); }
  await say("when it's done push that", 'jarvis', Date.now()); await until(() => told.length); assert.deepStrictEqual(merged(), ['worker/12-x']); ok('a job with its own report');
  console.log(`test-push-ahead: all ${n} groups passed`);
  process.exit(0);
})().catch((e) => { realErr(e); realErr(errors.slice(-8).join('\n')); process.exit(1); });
