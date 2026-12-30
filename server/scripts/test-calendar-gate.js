// A.R.A. and his calendar (server/calendarGate.js), his whole turn with the model, the judge, Google and the database stood in for.
// Owner, 2026-12-29: "I know I've been slacking lately, but I'm back now" got him a 5:30 AM event he never asked for.
const Module = require('module'); process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const S = { script: [], prompts: [], chat: [], pend: {}, said: [] }; const load = Module._load;
const brain = async (msgs) => { S.prompts.push(String(msgs[msgs.length - 1].content)); return S.script.shift() || 'ok'; };
const query = async (sql, a = []) => {
  if (/INSERT INTO tg_pending/.test(sql)) { S.pend[a[0]] = { id: a[0], persona: a[1], kind: a[2], label: a[3], payload: JSON.parse(a[5]) }; return { rows: [] }; }
  if (/FROM tg_pending/.test(sql)) return { rows: S.pend[a[0]] ? [S.pend[a[0]]] : [] };
  if (/SELECT persona, role, content FROM tg_messages/.test(sql)) return { rows: S.chat.slice().reverse() };
  if (/FROM tg_messages WHERE persona = \$1/.test(sql) && /role, content/.test(sql)) return { rows: S.chat.slice().reverse() };
  return { rows: [] };
};
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query, pool: { query }, init: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => (k === 'chatAs' ? async (a, b, c, msgs) => brain(msgs) : k === 'claudeText' ? async () => 'NO' : t[k]) });
  if (req === './araDeep') return new Proxy(m, { get: (t, k) => (k === 'route' ? async () => 'casual' : t[k]) });
  if (req === './claimCheck') return new Proxy(m, { get: (t, k) => (k === 'file' ? async () => '' : t[k]) });
  return m;
};
const J = require('../intentJudge'), CG = require('../calendarGate'), AC = require('../araConfirm'), g = require('../google'), rt = require('../personaRuntime'), ft = require('../followThrough');
let store = '[]', acStore = 'null'; const did = [];
const EV = { old1: { id: 'old1abcdefg', summary: 'Lower body', start: { dateTime: '2026-12-29T10:30:00Z' }, status: 'confirmed' } };
let refuse = '';
Object.assign(g, {
  calendarCreate: async (o) => { const id = `new${did.length}abcdefg`; EV[id] = { id, summary: o.title, start: { dateTime: '2026-12-30T10:30:00Z' }, status: 'confirmed' }; did.push(`create ${o.title}`); if (o.onMade) await o.onMade(EV[id]); return `Calendar: "${o.title}" set.`; },
  calendarUpdate: async (r) => { did.push(`update ${r}`); return 'Calendar: updated.'; },
  calendarGet: async (id) => { const e = Object.values(EV).find((x) => x.id === id); if (!e) throw new Error('google 404: Not Found'); return e; },
  calendarDelete: async (id) => { if (refuse) throw new Error(refuse); did.push(`delete ${id}`); Object.values(EV).find((x) => x.id === id).status = 'cancelled'; return 'Calendar: event deleted.'; },
});
CG._setDeps({ get: async () => store, set: async (v) => { store = v; } });
AC._setDeps({ query, getSetting: async () => acStore, setSetting: async (k, v) => { acStore = v; }, runPending: async (id) => { const p = S.pend[id]; await g.calendarDelete(p.payload.id); return { ok: true, text: 'Calendar: event deleted.', row: p }; } });
let labels = {}, down = false, verdicts = [], recs = [], asks = [], bad = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
J._setAsk(async (sys, user, { spot }) => { asks.push([spot, user]); if (down) throw new Error('model unavailable (test)'); if (spot === 'reply check') { recs.push(user); return JSON.stringify(verdicts.shift() || { verdict: 'OK' }); } return labels[spot] || 'NO'; });
const turn = async (q, script, L = {}, v = [], opts = {}) => { S.script = script; S.prompts = []; labels = L; verdicts = v; recs = []; asks = []; did.length = 0; J._clear(); CG._setDeps({ get: async () => store, set: async (x) => { store = x; } }); return rt.runPersonaTurn('ara', q, async () => {}, opts); };
const SLACK = "All right, I know I've been slacking lately, but I'm back now.";
(async () => {
  let r = await turn(SLACK, ['Locked in. [CREATE_EVENT: Lower body | 2026-12-30T05:30 | 60]', 'Good. You had Lower body at 5:30 this morning, did you get it in?'], { 'calendar change': 'NOT', 'just talking': 'TALK' });
  ok(!did.length, 'he is only talking: nothing goes on his calendar');
  ok(/did you get it in/.test(r.text) && !/Locked in/.test(r.text) && !/⚠️|calendar/i.test(r.footer || ''), 'he gets the talk-back, with no warning under it: ' + r.text);
  ok(S.prompts.some((p) => /he did not ask for that/.test(p) && /ask how THAT went/.test(p)), 'she is told why, and to ask how it went');
  ok(!/CREATE_EVENT/.test(recs.join('\n').split('THE RECORD')[1] || ''), 'the dropped event is not on the record as done');
  r = await turn(SLACK, ['[CREATE_EVENT: Lower body | 2026-12-30T05:30]', 'On your calendar now. [ADD_EVENT: Lower body | 2026-12-30T05:30]'], { 'calendar change': 'NOT' });
  ok(!did.length, 'she tries again under another tag: still nothing');
  // she may act by herself for something real (2026-12-30), and she is judged on what she really read
  r = await turn('What came in my email?', ['The dentist moved you to Friday at 3, so I put it on. [CREATE_EVENT: Dentist | Friday 3pm]'], { 'calendar change': 'REASON' });
  ok(did.join() === 'create Dentist', 'a real appointment he would miss goes on by itself');
  ok(asks.filter(([s]) => s === 'calendar change').length === 1, 'judged once, not blocked a second time');
  let said = '';
  await turn(SLACK, ['[READ_CALENDAR]', '[READ_CALENDAR: 2]', 'How did this morning go?'], { 'just talking': 'TALK' }, [], { onDoing: () => { said = 'On it now.'; return { said, id: 1 }; } });
  ok(!said, 'looking at his calendar to talk back is not "On it now"');
  await turn('What do I have this week and is there anything Sunday?', ['[READ_CALENDAR]', '[READ_CALENDAR: 2]', 'Nothing Sunday.'], { 'just talking': 'WANTS' }, [], { onDoing: () => { said = 'On it now.'; return { said, id: 1 }; } });
  ok(!!said, 'a real request that takes work still says so');
  // what he does ask for still happens
  r = await turn('Put lower body on my calendar tomorrow at 5:30 AM', ['Set. [CREATE_EVENT: Lower body | 2026-12-30T05:30 | 60]'], { 'calendar change': 'ASKED' });
  ok(did.join() === 'create Lower body' && /✓ Calendar/.test(r.footer), 'he asked: it goes on');
  ok(JSON.parse(store).length === 2, 'and she remembers it is one she added');
  S.chat = [{ persona: 'ara', role: 'assistant', content: 'Want it on your calendar for tomorrow at 5:30?' }];
  r = await turn('yes', ['Done. [CREATE_EVENT: Lower body | 2026-12-30T05:30]'], { 'calendar change': 'ASKED' });
  ok(did.length === 1 && asks.some(([s, u]) => s === 'calendar change' && /Want it on your calendar/.test(u)), 'a yes is read against what she offered');
  r = await turn(`${'We talked about the shop and the website and the trucks. '.repeat(40)} Put the dentist on my calendar Friday 3pm.`, ['Set. [CREATE_EVENT: Dentist | Friday 3pm]'], { 'calendar change': 'ASKED' });
  ok(did.length === 1 && asks.some(([s, u]) => s === 'calendar change' && /dentist on my calendar/.test(u)), 'a long dictated message is read to its end');
  // the check is down
  down = true;
  r = await turn(SLACK, ['Set. [CREATE_EVENT: Lower body | 2026-12-30T05:30]', "It isn't on there yet, say it once more."]); ok(!did.length, 'check down: nothing on a guess');
  r = await turn('Add the dentist to my calendar Friday 3pm', ['Set. [CREATE_EVENT: Dentist | Friday 3pm]']); ok(did.length === 1, 'check down: his plain order still goes through');
  down = false; S.chat = [];
  // other ways in
  labels = { 'calendar change': 'NOT' }; J._clear(); did.length = 0;
  let fx = await rt.applyEffects('[EDIT_EVENT: Lower body | start=Friday 6am]', async () => {}, 'ara', { full: true, orderText: 'move his workout', asked: "I'm tired today" });
  ok(!did.length && /hadn't asked/.test(fx.warnings[0]) && !/[A-Z]_[A-Z]/.test(fx.warnings[0]), 'a teammate can\'t change it for him either: ' + fx.warnings[0]);
  // her own mistake comes off at once
  store = JSON.stringify([{ id: 'mine1abcdefg', title: 'Lower body', at: Date.now() }]); EV.mine1 = { id: 'mine1abcdefg', summary: 'Lower body', start: { dateTime: '2026-12-30T10:30:00Z' }, status: 'confirmed' };
  r = await turn('A.R.A., what are you talking about?', ['I put that there, you never asked. It\'s off. [DELETE_EVENT: mine1abcdefg]'], { 'undo her event': 'GONE' }, [], { voice: true });
  ok(did.join() === 'delete mine1abcdefg' && !/Just to be sure/.test(r.text) && /took "Lower body" on .*Dec 30.* off/.test(r.footer), 'she takes her own mistake off without asking, by voice too: ' + r.footer);
  ok(JSON.parse(store).length === 0, 'and it leaves her list');
  EV.mine1.status = 'confirmed'; store = JSON.stringify([{ id: 'mine1abcdefg', title: 'Lower body', at: Date.now() }]); refuse = 'google 403: rate limit';
  r = await turn('take that off', ['Taking it off. [DELETE_EVENT: mine1abcdefg]', 'NOTHING', 'It is still on there: Google refused it, rate limit.'], { 'undo her event': 'GONE' }, [{ verdict: 'OK' }, { verdict: 'UNTRUE', quote: 'Taking it off', why: 'refused' }]);
  ok(/Google refused the delete \(google 403: rate limit\)/.test(r.footer), 'Google really refuses: he gets the real reason: ' + r.footer); refuse = '';
  // one that is his is still asked about, by name
  r = await turn('hmm', ['I can take that off. [DELETE_EVENT: old1abcdefg]', 'x'], { 'undo her event': 'GONE' });
  ok(!did.length && /Delete "Lower body" on Tue, Dec 29.* from your calendar\? Say yes/.test(r.text), 'his own event: she asks, and names it: ' + r.text);
  ok(/held it herself to ask him first/.test(recs[recs.length - 1]) && /no service refused/.test(recs[recs.length - 1]), 'the reply is checked knowing she held it, Google never saw it');
  let sysSeen = ''; const oldChat = S.chat;
  const yes = await AC.takeYes('You just love to make things difficult, don\'t you?', { persona: 'ara' });
  ok(yes.dropped.length === 1 && !yes.ran.length, 'no yes: dropped, and she is told it never ran');
  fx = await rt.applyEffects('[DELETE_EVENT: gone9abcdefg]', async () => {}, 'ara', { ownerText: 'delete it' }); ok(/isn't on your calendar any more/.test(fx.warnings[0]), 'already gone is said as that');
  fx = await rt.applyEffects('[DELETE_EVENT: Leg day]', async () => {}, 'ara', { ownerText: 'delete it' }); ok(/exact event's id/.test(fx.warnings[0]) && !did.length, 'a title never deletes the wrong one');
  void sysSeen; void oldChat;
  // follow-ups carry his words
  ok(CG.hisNow(`${ft.FOLLOW_PREFIX}. A little while ago you told him: "x", but nothing ran, and he was told so. He asked: "${SLACK}". His words there are his order: do it now]`) === SLACK, 'a follow-up is judged on what he really said');
  // the reply check sees her whole list
  const list = `Your grocery list is done.\n${'- something else he needs from the store\n'.repeat(18)}- Toothpaste: Tom's of Maine SLS Free`;
  S.chat = [{ id: 1, persona: 'ara', role: 'user', content: 'Make my grocery list', ts: Date.now() - 1000 }, { id: 2, persona: 'ara', role: 'assistant', content: list, ts: Date.now() }];
  await turn('Last time I checked, fluoride was not good for the human body.', ["Fair. The Tom's on your list has it."]);
  ok(/Tom's of Maine SLS Free/.test(recs[0].split('THE RECORD')[0]), 'what was on the list she sent is in front of the check');
  // the calendar list says when it stops
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
