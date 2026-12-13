// node server/scripts/test-idea-cards.js — S.T.E.P.H.A.N.I.E.'s key-idea cards (server/ideaCards.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const store = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
const sw = require('../switches');
const away = require('../away');
const ic = require('../ideaCards');
const br = require('../bookReports');

// a seeded random so the schedule is reproducible
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const sent = [], claims = new Set(), told = [], gens = [];
let stash = null, stashFails = false, sendFails = false, awayNow = false, genImpl, claimFails = false;
let ideaN = 0;
const IDEAS = ['Win before the battle by choosing fights already decided in your favor through preparation and position.',
  'Small habits compound: one percent better each day adds up to a different person within a year.',
  'Never outshine the master: make the people above you feel comfortable and safe in their position.',
  'Know the enemy and yourself and you need not fear the result of a hundred battles ever again.',
  'Make good habits obvious, attractive, easy and satisfying so they run without willpower each day.',
  'Conceal your intentions so rivals cannot prepare a defense against the moves you are planning.',
  'Speed is the essence of war: strike where the opponent is unprepared and move before they react.'];
genImpl = async () => JSON.stringify({ idea: IDEAS[ideaN++ % IDEAS.length], apply: 'Use it on Empire Digital: pitch local shops only after your demo site is built.' });
ic._setDeps({
  send: async (t) => { if (sendFails) throw new Error('telegram down'); sent.push(t); },
  generate: async (sys, p, o) => { gens.push({ p, o }); return genImpl(sys, p, o); },
  readReport: async (title) => `Report on ${title}: lots of ideas.`,
  stashFind: async () => (stash ? { id: 'f1', name: 'Idea Stash — S.T.E.P.H.A.N.I.E..md' } : null),
  stashRead: async () => stash,
  stashWrite: async (f, c) => { if (stashFails) throw new Error('drive down'); stash = c; },
  stashCreate: async (c) => { if (stashFails) throw new Error('drive down'); stash = c; return { id: 'f1' }; },
  businesses: async () => ['Empire Digital', 'Blessed Visionary Clothing'],
  profile: async () => '',
  away: async () => awayNow,
  claim: async (name) => { if (claimFails) return false; if (claims.has(name)) return false; claims.add(name); return true; },
  tell: async (k, t) => { told.push([k, t]); },
  random: rnd,
  now: () => new Date('2026-12-13T05:00:00Z'),
});
// Dec = EST (UTC-5): local HH:MM on 2026-12-13 → Date
const et = (h, m = 0, d = 13) => new Date(Date.UTC(2026, 11, d, h + 5, m));
const st = () => JSON.parse(store.idea_cards);
const HIS = 'Stephanie, only send me 3 cards a day, from 10am to 8pm';

(async () => {
  // ---- the random schedule: in the window, sorted, >= 60 min apart, fresh each day
  for (let k = 0; k < 300; k++) {
    const c = 1 + (k % 8); const t = ic.planTimes(c, 540, 1260, rnd);
    assert.strictEqual(t.length, c);
    assert(t[0] >= 540 && t[t.length - 1] <= 1260, 'inside 9 AM-9 PM');
    for (let i = 1; i < t.length; i++) assert(t[i] - t[i - 1] >= 60, `gap ${t[i] - t[i - 1]}`);
  }
  assert.strictEqual(ic.planTimes(20, 540, 1260, rnd).length, 13, 'never more than fit an hour apart');
  assert.deepStrictEqual(ic.planTimes(3, 600, 500, rnd), [], 'a backwards window plans nothing');
  const a = ic.planTimes(5, 540, 1260, rnd), b = ic.planTimes(5, 540, 1260, rnd);
  assert.notDeepStrictEqual(a, b, 'times are random, not fixed');

  // ---- day 1: planned on the first tick; nothing before the first time
  assert.strictEqual((await ic.tick({ now: et(0, 5) })).skipped, 'not due');
  let s = st(); const slots = s.days['2026-12-13'].slots;
  assert.strictEqual(slots.length, 5);
  for (let i = 1; i < slots.length; i++) assert(slots[i].t - slots[i - 1].t >= 60);
  assert(slots[0].t >= 540 && slots[4].t <= 1260);
  const t0 = slots[0].t;
  assert.strictEqual((await ic.tick({ now: et(Math.floor((t0 - 1) / 60), (t0 - 1) % 60) })).skipped, 'not due');

  // ---- slot 1 due: a card goes out, from a reported book (her report is the source), and is stashed
  store.book_reports = JSON.stringify({ list: br.SEED, done: [{ title: 'The Art of War', author: 'Sun Tzu', day: '2026-12-10' }], skipped: [{ title: 'Atomic Habits' }] });
  const at0 = et(Math.floor(t0 / 60), t0 % 60);
  let r = await ic.tick({ now: at0 });
  assert(r.sent, JSON.stringify(r));
  assert(/^💡 Key idea — .+ \(.+\)\n\n.+\n\nFor you: .+/s.test(sent[0]), sent[0]);
  assert(stash.includes('Idea Stash — S.T.E.P.H.A.N.I.E.') && stash.includes('2026-12-13 — '), 'appended to the Drive note with date and book');
  assert.strictEqual(r.stash, true);
  // the book with no ideas yet is picked first; a reported book's source is her report (no web search)
  assert(!gens.some((g) => /Atomic Habits/.test(g.p)), 'a skipped book is never drawn from');

  // ---- one run per slot: a second tick (same process or another one) doesn't send again
  assert.strictEqual((await ic.tick({ now: at0 })).skipped, 'not due');
  assert.strictEqual(sent.length, 1);
  // another process with the same slot claimed: the claim key blocks it
  const s1 = st(); s1.days['2026-12-13'].slots[0].sent = false; delete s1.days['2026-12-13'].slots[0].sentM; s1.days['2026-12-13'].slots[0].tries = 0; store.idea_cards = JSON.stringify(s1);
  assert.strictEqual((await ic.tick({ now: at0 })).skipped, 'claimed elsewhere');
  assert.strictEqual(sent.length, 1, 'never sent twice for one slot');
  const s2 = st(); s2.days['2026-12-13'].slots[0].sent = true; s2.days['2026-12-13'].slots[0].sentM = t0; store.idea_cards = JSON.stringify(s2);

  // ---- the next slot waits a full hour after the last card actually went out
  const t1 = st().days['2026-12-13'].slots[1].t;
  r = await ic.tick({ now: et(Math.floor(t1 / 60), t1 % 60) });
  assert(r.sent, JSON.stringify(r));
  assert.strictEqual(sent.length, 2);

  // ---- no repeats: the same idea again is refused and a different one asked for
  ideaN = 0;   // the generator offers idea #0 again (already used) → retried, idea #1 is new? #1 was used too, so a 3rd book is tried
  const used = st().used.length;
  const t2 = st().days['2026-12-13'].slots[2].t;
  r = await ic.tick({ now: et(Math.floor(t2 / 60), t2 % 60) });
  assert(r.sent, JSON.stringify(r));
  const u = st().used; assert.strictEqual(u.length, used + 1);
  const pairs = new Set(u.map((x) => `${x.book}|${x.idea}`)); assert.strictEqual(pairs.size, u.length, 'no idea given twice');
  assert(ic.isRepeat(u, { title: u[0].title, idea: `${u[0].idea}` }), 'exact repeat caught');
  assert(ic.isRepeat(u, { title: u[0].title, idea: u[0].idea.replace('Win', 'You win') }), 'a reworded repeat caught');
  assert(!ic.isRepeat(u, { title: 'Some Other Book', idea: u[0].idea }) || u.some((x) => x.book === br.keyOf('Some Other Book')), 'a repeat is per book');

  // the repeat path itself: every book already has idea X → X is refused, a different idea is asked for
  const X = 'Win before the battle by choosing fights already decided in your favor through preparation.';
  const Y = 'Let the opponent make the first mistake, then strike while they are still recovering from it.';
  const sR = { used: br.SEED.map((bk) => ({ book: br.keyOf(bk.title), title: bk.title, idea: X })) };
  let calls = 0, lastP = '';
  const gi = genImpl; genImpl = async (sys, p) => { calls++; lastP = p; return JSON.stringify({ idea: calls === 1 ? X : Y, apply: 'Use it when pricing Empire Digital sites.' }); };
  const card = await ic.makeCard({ ...st(), used: [...st().used, ...sR.used] }, rnd);
  genImpl = gi;
  assert.strictEqual(calls, 2); assert.strictEqual(card.idea, Y); assert(/already given/.test(lastP), 'told to pick a different idea');
  assert(/IDEAS ALREADY GIVEN FROM THIS BOOK/.test(lastP) && lastP.includes(X), 'the used ideas are in the prompt');

  // ---- AWAY / HOLD: the slot is skipped, no idea used, nothing sent
  awayNow = true;
  const t3 = st().days['2026-12-13'].slots[3].t;
  const usedBefore = st().used.length, gensBefore = gens.length;
  r = await ic.tick({ now: et(Math.floor(t3 / 60), t3 % 60) });
  assert.strictEqual(r.skipped, 'away');
  assert.strictEqual(st().used.length, usedBefore); assert.strictEqual(gens.length, gensBefore, 'no AI call while away');
  // still away past the late window → the slot lapses as "he was away"
  r = await ic.tick({ now: et(Math.floor((t3 + 50) / 60), (t3 + 50) % 60) });
  assert.strictEqual(st().days['2026-12-13'].slots[3].missed, 'he was away');
  assert.strictEqual(st().used.length, usedBefore);
  awayNow = false;
  assert.strictEqual(away.KEY_PERSONA.idea_cards, 'stephanie', 'the cron wrapper skips it while she is paused');

  // ---- a failed send keeps the card and retries it (not rewritten, idea not used yet); 3 tries then it gives up loudly
  sendFails = true;
  const t4 = st().days['2026-12-13'].slots[4].t;
  const errs = []; const ce = console.error; console.error = (m) => errs.push(String(m));
  r = await ic.tick({ now: et(Math.floor(t4 / 60), t4 % 60) });
  assert(r.failed && /telegram down/.test(r.failed));
  assert(errs.some((e) => /^idea cards failed: telegram down/.test(e)), 'logs "idea cards failed:" for the sentinel');
  const pend = st().pending; assert(pend && pend.card, 'the written card is kept');
  assert.strictEqual(st().used.length, usedBefore, 'a card that never went out uses no idea');
  const gn = gens.length;
  sendFails = false;
  r = await ic.tick({ now: et(Math.floor((t4 + 5) / 60), (t4 + 5) % 60) });
  console.error = ce;
  assert(r.sent); assert.strictEqual(gens.length, gn, 'the kept card is sent, not rewritten');
  assert(sent[sent.length - 1].includes(pend.card.idea));
  // giving up after 3 tries
  const sx = st(); sx.days['2026-12-14'] = { planned: true, slots: [{ i: 0, t: 600, tries: 0 }] }; store.idea_cards = JSON.stringify(sx);
  sendFails = true; console.error = () => {};
  for (const m of [0, 5, 10]) await ic.tick({ now: et(10, m, 14) });
  console.error = ce; sendFails = false;
  assert.strictEqual(st().days['2026-12-14'].slots[0].missed, 'failed');
  assert(told.some(([k, t]) => k === 'idea-cards-failed' && /gave up after 3 tries/.test(t)), 'A.R.A. is told when a card gives up');

  // ---- the Drive append: a failure queues it, the next tick adds it; nothing is lost or doubled
  stashFails = true; console.error = () => {};
  const sy = st(); sy.days['2026-12-15'] = { planned: true, slots: [{ i: 0, t: 600, tries: 0 }] }; store.idea_cards = JSON.stringify(sy);
  r = await ic.tick({ now: et(10, 0, 15) });
  console.error = ce;
  assert(r.sent && r.stash === false);
  assert.strictEqual(st().stashQueue.length, 1, 'waiting for Drive');
  stashFails = false;
  await ic.tick({ now: et(10, 5, 15) });
  assert.strictEqual(st().stashQueue.length, 0);
  const last = st().used[st().used.length - 1];
  assert.strictEqual(stash.split(last.idea).length - 1, 1, 'appended exactly once');
  // creating the note when it doesn't exist yet
  const keep = stash; stash = null; const sz = st(); sz.stashQueue = ['2026-12-15 — X (Y)\nidea\nFor you: z']; store.idea_cards = JSON.stringify(sz);
  await ic.flushStash(sz); assert(/^Idea Stash — S\.T\.E\.P\.H\.A\.N\.I\.E\./.test(stash)); stash = keep;

  // ---- quotes: paraphrase only (an unsourced quote loses its marks; a sourced one stays)
  genImpl = async () => JSON.stringify({ idea: 'He says "all warfare is based on deception and misdirection always" so plan for it.', apply: 'Keep your launch dates quiet until Blessed Visionary drops.' });
  const sq = st(); sq.days['2026-12-16'] = { planned: true, slots: [{ i: 0, t: 600, tries: 0 }] }; store.idea_cards = JSON.stringify(sq);
  r = await ic.tick({ now: et(10, 0, 16) });
  assert(r.sent); assert(!/"all warfare/.test(sent[sent.length - 1]) && /all warfare is based/.test(sent[sent.length - 1]));
  // command tags never ride out of a card
  assert.strictEqual(ic.parseCard('{"idea":"An idea long enough to be a card [SAVE_NOTE: x | y] here ok.","apply":"Apply it to Empire Digital today."}').idea.includes('['), false);
  assert.strictEqual(ic.parseCard('not json'), null);
  assert.strictEqual(ic.parseCard('{"idea":"short","apply":"x"}'), null, 'a stub reply is no card');

  // ---- settings: his words only, validated, today's open slots re-picked
  assert(/only on his own message/.test(await ic.tag('IDEA_CARDS_SET', 'count=3', { asked: '' })));
  assert(/only on his own message/.test(await ic.tag('IDEA_CARDS_SET', 'count=3', { asked: '[SENT ON YOUR OWN, 1 PM ET — not a reply to him]' })));
  assert(/not changed: count must be/.test(await ic.tag('IDEA_CARDS_SET', 'count=40', { asked: HIS })));
  assert(/don't fit/.test(await ic.tag('IDEA_CARDS_SET', 'count=6; from=9am; to=11am', { asked: HIS })));
  assert(/start before it ends/.test(await ic.tag('IDEA_CARDS_SET', 'from=9pm; to=9am', { asked: HIS })));
  assert(/couldn't read/.test(await ic.tag('IDEA_CARDS_SET', 'from=noonish', { asked: HIS })));
  const now17 = et(8, 0, 17);
  let msg = await ic.tag('IDEA_CARDS_SET', 'count=3; from=10am; to=8pm', { asked: HIS, now: now17 });
  assert(/✓ idea cards: 3 a day between 10:00 AM and 8:00 PM/.test(msg), msg);
  s = st(); assert.deepStrictEqual(s.settings, { count: 3, from: '10:00', to: '20:00' });
  const d17 = s.days['2026-12-17'].slots; assert.strictEqual(d17.length, 3);
  assert(d17.every((x) => x.t >= 600 && x.t <= 1200));
  // a change mid-day: sent cards stay, the rest re-picked after now, the gap kept after the last one sent
  const sm = st(); sm.days['2026-12-17'].slots[0] = { ...sm.days['2026-12-17'].slots[0], t: 620, sent: true, sentM: 620 }; store.idea_cards = JSON.stringify(sm);
  msg = await ic.tag('IDEA_CARDS_SET', 'count=4', { asked: HIS, now: et(10, 30, 17) });
  const d17b = st().days['2026-12-17'].slots;
  assert.strictEqual(d17b.filter((x) => x.sent).length, 1);
  const open = d17b.filter((x) => !x.sent && !x.missed);
  assert.strictEqual(open.length, 3); assert(open.every((x) => x.t >= 680), 'an hour after the last card');
  assert.strictEqual(new Set(d17b.map((x) => x.i)).size, d17b.length, 'new slots get new claim keys');
  // reads work for anyone
  assert(/Idea cards: ON — 4 a day/.test(await ic.tag('IDEA_CARDS', '', {})));
  assert.strictEqual(await ic.tag('BOOKS', '', { asked: HIS }), '', 'not its tag');

  // ---- switches and env
  assert.deepStrictEqual(sw.match('idea cards'), ['idea_cards']);
  assert.deepStrictEqual(sw.match('the daily book report'), ['book_reports'], 'book reports still match on their own');
  process.env.IDEA_CARDS = 'off';
  assert.strictEqual((await ic.tick({ now: et(12) })).skipped, 'off');
  delete process.env.IDEA_CARDS;
  // a busy database claim → skip, never send blind
  claimFails = true;
  const sc = st(); sc.days['2026-12-18'] = { planned: true, slots: [{ i: 0, t: 600, tries: 0 }] }; store.idea_cards = JSON.stringify(sc);
  const before = sent.length;
  assert.strictEqual((await ic.tick({ now: et(10, 0, 18) })).skipped, 'claimed elsewhere'); assert.strictEqual(sent.length, before);
  claimFails = false;

  // ---- the prompt carries the tags; her other desks untouched
  assert(/\[IDEA_CARDS\]/.test(ic.IDEA_TOOLS) && /\[IDEA_CARDS_SET: count=5; from=9am; to=9pm\]/.test(ic.IDEA_TOOLS));
  const fs = require('fs'); const rt = fs.readFileSync(require.resolve('../personaRuntime'), 'utf8');
  assert(/PERSONA_EXTRA_TOOLS\.stephanie = .*require\('\.\/ideaCards'\)\.IDEA_TOOLS/.test(rt), "in S.T.E.P.H.A.N.I.E.'s prompt");
  assert(/require\('\.\/ideaCards'\)\.IDEA_TAGS\.has\(name\) && \(persona === 'stephanie'/.test(rt), 'the tags run for her');
  const idx = fs.readFileSync(require.resolve('../index'), 'utf8');
  assert(/schedule\('idea_cards', '\*\/5 \* \* \* \*'/.test(idx), 'the cron goes through schedule (switch + away + claim)');
  console.log('test-idea-cards: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
