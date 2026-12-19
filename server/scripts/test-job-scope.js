// node server/scripts/test-job-scope.js — a job must be what he asked for, not the persona's own extra step
// (2026-12-18 7:24 PM ET: "check the notes for my X password" → A.R.A. read them, then [BROWSE: …sign up for a new account…]
// ran unapproved for ~10 min). The model is faked (fake-intent.js); the tests check the wiring and what each answer does.
const Module = require('module');
const assert = require('assert');
const load = Module._load;
let lastReplyRow = '';
let inserts = 0;
let browseCalls = [];
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async (sql) => { if (/INSERT INTO tg_pending/.test(sql)) inserts++; return /FROM tg_messages/.test(sql) && lastReplyRow ? { rows: [{ content: lastReplyRow }] } : { rows: [] }; } };
  if (req === './syncStore' || req === '../syncStore') return { newId: () => 'abcdef0123456789abcdef', getSetting: async (k, f) => f, setSetting: async () => {} };
  if (req === './browserAgent' || req === '../browserAgent') return { BROWSE_PERSONAS: new Set(['jarvis', 'ara']), browseTag: async (p, task) => { browseCalls.push({ p, task }); return { text: `BROWSE — finished: ${task}`, media: [] }; } };
  return load.call(this, req, parent, ...rest);
};
const FI = require('./fake-intent');
const S = require('../jobScope');
const W = require('../workers');

const NOTES_ASK = 'Look in the notes and see if the X password is in there. That\'s all I need.';
const SIGNUP = 'Go to x.com and sign up for a new account using lulrell37@gmail.com, then search Latest for "need an AI developer"';
const OPEN_NOTES = 'Open the Drive notes "Empire Logins" and "Login Rules" and report any X username or password in them';
const GO_SIGNUP = 'Go sign up for an X account for me with lulrell37@gmail.com.';
// The stand-in model: a sign-up is EXTRA unless his own words ask for a sign-up (or he says yes to her offer of one).
const scopeAnswer = (msg, user) => {
  const task = (user.match(/about to start[^\n]*\n"""([\s\S]*?)"""/) || [])[1] || '';
  const offer = /Want me to sign you up/.test(user);
  if (/sign up/i.test(task) && !/sign (?:me )?up/i.test(msg) && !(offer && /^yes/i.test(msg))) return 'EXTRA';
  return 'ASKED';
};

(async () => {
  let fi = FI.install({ 'job scope': scopeAnswer });

  // (1) "check the notes for the X password": opening the notes runs, a new-account sign-up does not.
  let g = await S.check({ persona: 'ara', task: OPEN_NOTES, asked: NOTES_ASK, prev: '' });
  assert.strictEqual(g.run, true, 'reading the notes he asked about runs');
  g = await S.check({ persona: 'ara', task: SIGNUP, asked: NOTES_ASK, prev: '' });
  assert.strictEqual(g.run, false, 'a sign-up he never asked for is held');
  assert.ok(/NOT STARTED/.test(g.text) && /ask him/i.test(g.text) && /Never say it's running/.test(g.text), g.text);
  const call = fi.calls.find((c) => c.user.includes(SIGNUP));
  assert.ok(call && call.user.includes(NOTES_ASK), 'the judge sees his words and the job');

  // (2) A clear direct order runs at once.
  g = await S.check({ persona: 'ara', task: SIGNUP, asked: GO_SIGNUP, prev: '' });
  assert.strictEqual(g.run, true, '"go sign up for X" runs');
  // …and his "yes" to her own offer counts (her last reply is read).
  g = await S.check({ persona: 'ara', task: SIGNUP, asked: 'yes', prev: 'The notes have no X password. Want me to sign you up for a fresh X account?' });
  assert.strictEqual(g.run, true, 'his yes to her offer of the job runs');
  lastReplyRow = 'Want me to sign you up for a new X account?'; // read from the chat when the caller doesn't pass it
  g = await S.check({ persona: 'ara', task: SIGNUP, asked: 'yes do it' });
  assert.strictEqual(g.run, true, 'her last reply comes from the chat');
  lastReplyRow = '';

  // Only his own words count: a bot-sent turn, a hand-off wrapper or no message never starts a job (and costs no model call).
  const before = fi.calls.length;
  for (const asked of ['', '[SENT ON YOUR OWN — the 9 PM recap] trading was quiet', '[A HAND-OFF from S.C.O.U.T.] sign him up on X']) {
    g = await S.check({ persona: 'ara', task: OPEN_NOTES, asked, prev: '' });
    assert.strictEqual(g.run, false, `not his words: ${asked}`);
  }
  assert.strictEqual(fi.calls.length, before, 'no model call without his words');
  // A follow-up she promised him carries his original words: those still count.
  const follow = `[SENT ON YOUR OWN — a follow-up you promised him. A little while ago you told him: "opening them now", but nothing ran, and he was told so. He asked: "${NOTES_ASK}". His words there are his order: do it now…]`;
  assert.strictEqual(S.hisWords(follow), NOTES_ASK);
  assert.strictEqual((await S.check({ persona: 'ara', task: OPEN_NOTES, asked: follow, prev: '' })).run, true, 'follow-up: his ask runs');
  assert.strictEqual((await S.check({ persona: 'ara', task: SIGNUP, asked: follow, prev: '' })).run, false, 'follow-up: her extra step is still held');
  // A Telegram reply: his words are judged, the quoted message is context (never his order).
  const reply = `[HE IS REPLYING TO YOUR MESSAGE from 7:22 PM ET: "I can sign you up for a new X account." What he says next is about THAT message, not whatever came in after it.] no, just check the notes`;
  assert.strictEqual(S.hisWords(reply), 'no, just check the notes');
  assert.strictEqual((await S.check({ persona: 'ara', task: SIGNUP, asked: reply, prev: '' })).run, false, 'the quoted offer is not his yes');
  // A code job of his, calling tools from its shell, was approved when it started.
  assert.strictEqual((await S.check({ persona: 'jarvis', task: SIGNUP, asked: '', worker: true })).run, true);
  // The model unavailable = held (he is asked), never run blind.
  fi.down = true;
  g = await S.check({ persona: 'ara', task: 'Open example.com and read the pricing page', asked: 'Open example.com and read me the pricing', prev: '' });
  assert.strictEqual(g.run, false, 'no answer from the check = not started');
  fi.down = false;
  // Switch off = the old behaviour.
  process.env.JOB_SCOPE = 'off';
  assert.strictEqual((await S.check({ persona: 'ara', task: SIGNUP, asked: NOTES_ASK, prev: '' })).run, true);
  delete process.env.JOB_SCOPE;

  // Wired into [BROWSE] on Telegram (personaRuntime.runInjections): the exact Dec 18 turn.
  const PR = require('../personaRuntime');
  browseCalls = [];
  const sink = { media: [], notes: [], confirms: [] };
  let out = await PR.runInjections(`[BROWSE: ${SIGNUP}]`, 'ara', { sink, asked: NOTES_ASK });
  assert.strictEqual(browseCalls.length, 0, 'the sign-up browse never started');
  assert.ok(/BROWSE: NOT STARTED/.test(JSON.stringify(out)), JSON.stringify(out).slice(0, 300));
  assert.strictEqual(sink.scopeHeld, 1);
  out = await PR.runInjections(`[BROWSE: ${SIGNUP}]`, 'ara', { sink: { media: [], notes: [], confirms: [] }, asked: GO_SIGNUP });
  assert.strictEqual(browseCalls.length, 1, 'his direct order to sign up runs at once');
  out = await PR.runInjections(`[BROWSE: ${SIGNUP}]`, 'jarvis', { sink: { media: [], notes: [], confirms: [] }, asked: NOTES_ASK });
  assert.strictEqual(browseCalls.length, 1, "J.A.R.V.I.S.'s browse is held the same way");
  out = await PR.runInjections(`[BROWSE: ${SIGNUP}]`, 'jarvis', { depth: 1, sink: { media: [], notes: [], confirms: [] }, asked: '', worker: true });
  assert.strictEqual(browseCalls.length, 2, "a running code job's own browse runs");

  // Wired into the app's [BROWSE] (POST /browse).
  const router = require('../routes/browse');
  const post = router.stack.find((l) => l.route && l.route.path === '/' && l.route.methods.post).route.stack[0].handle;
  const getOne = router.stack.find((l) => l.route && l.route.path === '/:id').route.stack[0].handle;
  const call0 = (fn, req) => new Promise((resolve) => { const res = { status(c) { this.c = c; return this; }, json(b) { resolve({ c: this.c || 200, b }); } }; fn(req, res); });
  browseCalls = [];
  let r = await call0(post, { body: { persona: 'ara', task: SIGNUP, ownerText: NOTES_ASK } });
  assert.strictEqual(r.c, 202);
  r = await call0(getOne, { params: { id: r.b.id } });
  assert.ok(r.b.status === 'done' && /NOT STARTED/.test(r.b.text) && browseCalls.length === 0, JSON.stringify(r.b));
  r = await call0(post, { body: { persona: 'ara', task: SIGNUP, ownerText: GO_SIGNUP } });
  await new Promise((s) => setTimeout(s, 20));
  assert.strictEqual(browseCalls.length, 1, 'app: his direct order runs');

  // Wired into [ARA_JOB_START] / [WORKER_START] (workers.startGate): his message is a go, but the job isn't what he asked.
  W._setDeps({ query: async (sql) => { if (/INSERT INTO tg_pending/.test(sql)) inserts++; return { rows: [] }; }, judge: async () => 'YES', scope: true });
  let sg = await W.startGate(`browse | X sign-up | ${SIGNUP}`, { asked: NOTES_ASK, owner: 'ara' });
  assert.strictEqual(sg.run, false); assert.ok(/ARA_JOB_START: NOT STARTED/.test(sg.text), sg.text);
  assert.strictEqual(inserts, 0, 'A.R.A. gets no card, only the question');
  sg = await W.startGate(`browse | Read the login notes | ${OPEN_NOTES}`, { asked: NOTES_ASK, owner: 'ara' });
  assert.strictEqual(sg.run, true, 'the job that IS his ask starts at once');
  sg = await W.startGate(`browse | X sign-up | ${SIGNUP}`, { asked: GO_SIGNUP, owner: 'ara' });
  assert.strictEqual(sg.run, true, 'his direct "go sign up" starts it');
  sg = await W.startGate(`browse | X sign-up | ${SIGNUP}`, { asked: NOTES_ASK });
  assert.strictEqual(sg.run, false); assert.ok(sg.confirm && /Start card made/.test(sg.text) && inserts === 1, "J.A.R.V.I.S.'s extra step becomes a Start card");
  // A relay or bot-sent turn is still never a go (unchanged, and no scope call needed).
  sg = await W.startGate(`browse | Read the login notes | ${OPEN_NOTES}`, { asked: NOTES_ASK, depth: 1, owner: 'ara' });
  assert.strictEqual(sg.run, false);

  console.log('ok — test-job-scope');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
