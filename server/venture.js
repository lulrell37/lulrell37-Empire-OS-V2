'use strict';
// New-venture pipeline (owner's standing order, 2026-11-23): when he says he wants to start anything, the Empire
// runs a fixed order, driven by code so no persona can skip a step:
//   1) S.A.G.E. researches it  2) if it makes money, A.T.L.A.S. adds the business + sets targets
//   3) the lane owners each do their part  4) the combined result goes back into the asking persona's turn.
// Its own bounded run: five hand-offs at depth 1 (they may relay twice more, MAX_RELAY_DEPTH still applies), never
// anything that sends/posts/buys/deletes/trades without his OK (those tags need his Confirm / own message anyway).
// `VENTURE=off` stops it. node server/scripts/test-venture.js
const { detectVenture, LANES_FOR_VENTURE } = require('./personas');

const enabled = () => String(process.env.VENTURE || '').toLowerCase() !== 'off';
const SKIP = new Set(['ara', 'sage', 'atlas']);

// Always asked on a money venture / on any venture; others join when his words fall in their lane.
const CORE_LANES = {
  selene: 'the name, brand, look and pitch',
  scribe: 'the copy: bio, tagline, first posts or scripts, whatever words it needs',
  aisha: 'the legal and policy side: entity, licenses, terms, risks',
  scout: 'the leads: who the first customers or clients are and how to reach them',
};
const MAX_LANES = 6;

// Which lane owners touch this venture, in order (never the asker's own step twice, never S.A.G.E./A.T.L.A.S./A.R.A.).
function laneOwners(text, { money = true, asker = 'ara' } = {}) {
  const said = String(text || '').toLowerCase().replace(/\./g, '');
  const out = [];
  const add = (id, what) => { if (!SKIP.has(id) && id !== asker && !out.some((x) => x.id === id)) out.push({ id, what }); };
  for (const [id, what] of Object.entries(CORE_LANES)) {
    if (!money && (id === 'scout')) continue; // no customers to chase when it isn't a money venture
    add(id, what);
  }
  for (const [id, re] of Object.entries(LANES_FOR_VENTURE)) if (re.test(said)) add(id, 'the part of it in your lane');
  return out.slice(0, MAX_LANES);
}

// S.A.G.E. ends her research with "MONEY: yes|no"; no line means yes (money is the default for a venture).
function makesMoney(research) {
  const m = /MONEY:\s*(yes|no)\b/i.exec(String(research || ''));
  return !m || m[1].toLowerCase() === 'yes';
}
const stripMoney = (s) => String(s || '').replace(/^\s*MONEY:\s*(yes|no)\b.*$/gim, '').trim();

const cut = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

// deps: { relay(id, message) -> text, hasBusiness(textHint) -> bool|name, progress? }. Returns the ordered steps.
async function runVenture(said, { asker = 'ara', relay, businesses, step = () => {}, decided = '' } = {}) {
  const steps = []; // { id, order, what, text, ok }
  const ask = async (order, id, what, message) => {
    step(order, id);
    try { const text = await relay(id, message); steps.push({ order, id, what, text: String(text || ''), ok: true }); return String(text || ''); }
    catch (e) { console.error(`venture failed: ${id}: ${e.message}`); steps.push({ order, id, what, text: `couldn't do it: ${e.message}`, ok: false }); return ''; }
  };
  const base = `[NEW VENTURE — Mr. Burrus told ${asker === 'ara' ? 'A.R.A.' : asker} his words: "${cut(said, 700)}". The Empire runs this in a fixed order; you are one step of it. Do your part now with your tools. Sending, posting, buying, deleting and trading still need his OK. TOPIC RULE: this is about exactly what his words above say, nothing else. Never swap in or fold in another business of his (Noir Zodiac, Blessed Visionary, Empire Digital…) or an earlier research title; if his words name no clear topic, say so in one line instead of picking one.]${decided ? `\n${decided}` : ''}`;

  const research = await ask(1, 'sage', 'research',
    `${base}\nSTEP 1, YOURS FIRST: research everything you can find about this area: what it is, how it makes money, what people earn, the competition, costs to start, the risks, the first steps. Use web research, save it as a Drive note "Venture — <name>" if you can. Be concrete, with numbers and sources. Give a suggested name for the business line. End with exactly one line "MONEY: yes" or "MONEY: no" (does it make money?).`);
  const money = makesMoney(research);

  let added = null;
  if (money) {
    const msg = `${base}\nSTEP 2, YOURS: S.A.G.E.'s research is below. If this makes money, add it to the business list with [ADD_BUSINESS: name | monthly | weekly | note] and set realistic monthly and weekly targets from her numbers (dollars, plain numbers). Add it as its own line under the venture's own name; never edit, rename or fold anything into another business's existing note. Then say what you set and why, in two or three lines.\n\n[S.A.G.E.'S RESEARCH]\n${stripMoney(research)}`;
    await ask(2, 'atlas', 'business + targets', msg);
    added = businesses ? await businesses().catch(() => null) : null;
    if (businesses && !added) {
      // she answered but nothing landed: one more ask, then say so in the result.
      await ask(2, 'atlas', 'business + targets (retry)', `${msg}\n\n[Nothing was added last time. Emit the [ADD_BUSINESS: …] tag now.]`);
      added = await businesses().catch(() => null);
    }
  }

  // Full texts go on: nothing is cut here. A lane owner gets the whole research (and targets).
  const sage = stripMoney(research);
  const atlas = (steps.filter((s) => s.id === 'atlas').pop() || {}).text || '';
  const lanes = laneOwners(said, { money, asker });
  const ctx = `[S.A.G.E.'S RESEARCH]\n${sage}${atlas ? `\n\n[A.T.L.A.S.'S TARGETS]\n${atlas}` : ''}`;
  const laneRuns = await Promise.all(lanes.map((l) => (async () => {
    const text = await (async () => {
      step(3, l.id);
      try { return String(await relay(l.id, `${base}\nSTEP 3, YOURS: ${l.what}, for this venture, from your lane only. Use S.A.G.E.'s research${money ? " and A.T.L.A.S.'s targets" : ''}. Do the work now and give the finished piece in full; don't wait on anyone else and don't ask him questions. Keep it concrete.\n\n${ctx}`) || ''); }
      catch (e) { console.error(`venture failed: ${l.id}: ${e.message}`); return { fail: e.message }; }
    })();
    return { order: 3, id: l.id, what: l.what, text: text.fail ? `couldn't do it: ${text.fail}` : text, ok: !text.fail };
  })()));
  steps.push(...laneRuns);

  // Promised follow-on work: a lane reply that says "once A.I.S.H.A. finishes, S.C.R.I.B.E. gets her piece" or
  // "I'll check" is run in order (code, not the persona's good intentions), each fed its predecessor's full output.
  const missing = await followOns(steps, { asker, relay, base, ctx, step, money });
  return { money, added, steps, lanes: lanes.map((l) => l.id), missing };
}

const nameOf = (id) => (require('./personas').ROSTER[id] || {}).name || id;
const MAX_FOLLOW_ROUNDS = 2;
const MAX_FOLLOW_CALLS = 6;
// "once X finishes", "after X is done", "waiting on X", "X goes first/next"
const WAIT = /\b(?:once|after|when|as soon as|until|waiting (?:on|for)|pending|depends on)\b[^.!?\n]*|\b(?:goes|comes) (?:next|after)\b/i;

// Who this reply says it is waiting on or handing to, and whether it promised to check something itself.
// -> { waitsOn: [ids], handsTo: [ids], selfCheck: bool }
function promisedWork(text, self, asker) {
  const P = require('./personas');
  const FT = require('./followThrough');
  const names = P.handoffNames();
  const clean = String(text || '');
  const ok = (id) => id && id !== self && id !== asker && id !== 'ara' && P.ROSTER[id];
  const handsTo = P.promisedHandoffs(clean, names, self).filter(ok);
  const waitsOn = [];
  for (const sentence of clean.split(/(?<=[.!?])\s+|\n+/)) {
    if (!WAIT.test(sentence)) continue;
    let s = sentence;
    const found = [];
    for (const [id, name] of Object.entries(names)) {
      const plain = String(name).replace(/\./g, '');
      const word = plain.charAt(0) + plain.slice(1).toLowerCase();
      const dotted = plain.split('').join('\\.?') + '\\.?';
      const re = new RegExp(`\\b(?:${dotted}|${word})(?![A-Za-z])`, 'g');
      if (re.test(s)) found.push({ id, at: s.search(new RegExp(`\\b(?:${dotted}|${word})(?![A-Za-z])`)) });
    }
    found.sort((a, b) => a.at - b.at);
    // The persona named in the wait clause ("once A.I.S.H.A. finishes") is the one awaited; the ones named after
    // the comma ("S.C.R.I.B.E. gets her piece") are waiting. Both are work that has to run, awaited first.
    const comma = s.indexOf(',');
    for (const f of found) {
      if (!ok(f.id)) continue;
      if (comma >= 0 && f.at > comma) { if (!handsTo.includes(f.id)) handsTo.push(f.id); } else if (!waitsOn.includes(f.id)) waitsOn.push(f.id);
    }
  }
  return { waitsOn, handsTo, selfCheck: !!FT.promisedCheck(clean) };
}

async function followOns(steps, { asker, relay, base, ctx, step, money }) {
  const done = () => new Set(steps.filter((s) => s.ok && !s.stub).map((s) => s.id));
  const scanned = new Set();
  const missing = []; // { id, from, why }
  let calls = 0;
  for (let round = 1; round <= MAX_FOLLOW_ROUNDS; round++) {
    const queue = []; // { id, from, kind }
    for (const s of steps.filter((x) => x.ok && !scanned.has(x))) {
      scanned.add(s);
      const w = promisedWork(s.text, s.id, asker);
      for (const id of w.waitsOn) if (!done().has(id) && !queue.some((q) => q.id === id)) queue.push({ id, from: s.id, kind: 'awaited' });
      for (const id of w.handsTo) if (!done().has(id) && !queue.some((q) => q.id === id)) queue.push({ id, from: s.id, kind: 'handed' });
      if (w.waitsOn.length || w.selfCheck) queue.push({ id: s.id, from: s.id, kind: 'rerun', after: w.waitsOn, text: s.text });
    }
    if (!queue.length) break;
    // awaited first, then the persona that was waiting, so each gets its predecessor's output.
    queue.sort((a, b) => (a.kind === 'rerun') - (b.kind === 'rerun'));
    step(4, 'follow-on');
    for (const q of queue) {
      if (calls >= MAX_FOLLOW_CALLS) { missing.push({ id: q.id, from: q.from, why: 'too many follow-on steps for one run' }); continue; }
      calls++;
      const before = steps.filter((s) => s.ok && (q.kind === 'rerun' ? (q.after || []).includes(s.id) : s.id === q.from)).map((s) => `[${nameOf(s.id).toUpperCase()}'S OUTPUT, IN FULL]\n${stripMoney(s.text)}`);
      const what = q.kind === 'rerun' ? 'finishing the piece with what it was waiting on' : `follow-on from ${nameOf(q.from)}`;
      const own = q.kind === 'rerun' ? `\n\n[YOUR EARLIER ANSWER]\n${q.text}` : '';
      const msg = q.kind === 'rerun'
        ? `${base}\nFOLLOW-ON, YOURS: you said you would finish your piece after others or after checking something. What you were waiting on is below. Do it now and give the finished piece in full. No more promises to check back.\n\n${ctx}\n\n${before.join('\n\n')}${own}`
        : `${base}\nFOLLOW-ON, YOURS: ${nameOf(q.from)} said you get a piece of this venture after their part. Their full output is below. Do your part now, from your lane, and give it in full. Don't ask him questions.\n\n${ctx}\n\n${before.join('\n\n')}`;
      step(4, q.id);
      let text, ok = true;
      try { text = String(await relay(q.id, msg) || ''); }
      catch (e) { console.error(`venture failed: ${q.id}: ${e.message}`); text = `couldn't do it: ${e.message}`; ok = false; }
      steps.push({ order: 3 + round, id: q.id, what, text, ok, supersedes: q.kind === 'rerun' });
      if (!ok) missing.push({ id: q.id, from: q.from, why: text });
    }
  }
  // What is still promised after the last round, and didn't land.
  for (const s of steps.filter((x) => x.ok && !scanned.has(x))) {
    const w = promisedWork(s.text, s.id, asker);
    for (const id of [...w.waitsOn, ...w.handsTo]) if (!done().has(id) && !missing.some((m) => m.id === id)) missing.push({ id, from: s.id, why: 'promised but the follow-on limit was reached' });
  }
  for (const s of steps) if (s.ok && s.supersedes === undefined) {
    const w = promisedWork(s.text, s.id, asker);
    if (w.waitsOn.some((id) => !done().has(id)) && !steps.some((x) => x.supersedes && x.id === s.id)) missing.push({ id: s.id, from: s.id, why: 'was still waiting on a teammate' });
  }
  return missing;
}

// The latest ok text per persona is what counts (a follow-on that finishes a piece replaces the earlier answer).
function latestSteps(steps) {
  const out = [];
  for (const s of steps) {
    const i = s.supersedes ? out.findIndex((x) => x.id === s.id && x.ok) : -1;
    if (i >= 0 && s.ok) out[i] = { ...s, what: out[i].what }; else out.push(s);
  }
  return out;
}

// What goes back into the asker's turn (step 4): the combined result, to be reported to him.
// Full texts, never cut. `budget` is how many characters fit in the report call; over it, `summarise(id, text)` (a model
// call, per persona) shortens the longest ones, and without one they still go in whole.
const REPORT_BUDGET = 60000;
async function fitSteps(r, { summarise = null, budget = REPORT_BUDGET } = {}) {
  const list = latestSteps(r.steps).map((s) => ({ ...s, shown: stripMoney(s.text) }));
  let total = list.reduce((n, s) => n + s.shown.length, 0);
  if (summarise && total > budget) {
    for (const s of [...list].sort((a, b) => b.shown.length - a.shown.length)) {
      if (total <= budget) break;
      try {
        const short = await summarise(s.id, s.shown);
        if (short && short.length < s.shown.length) { total -= s.shown.length - short.length; s.shown = `[SUMMARY OF ${nameOf(s.id)}'S FULL PIECE — it is saved in full where they put it]\n${short}`; }
      } catch (e) { console.error(`venture failed: summary ${s.id}: ${e.message}`); }
    }
  }
  return list;
}

function resultBlock(r, asker = 'ara', list = null) {
  const items = list || latestSteps(r.steps).map((s) => ({ ...s, shown: stripMoney(s.text) }));
  const lines = items.map((s) => `${s.order}) ${nameOf(s.id)} (${s.what})${s.ok ? '' : ' ⚠️ FAILED'}:\n${s.shown}`);
  const biz = r.money ? (r.added ? `\nBusiness list: ${r.added} is on it.` : '\n⚠️ A.T.L.A.S. did not get the business onto the list.') : '\nS.A.G.E. says it does not make money, so no business line or targets.';
  const miss = (r.missing || []).length
    ? `\n\nPIECES PROMISED OR EXPECTED THAT DID NOT LAND (tell him each one, whose it was and why):\n${r.missing.map((m) => `- ${nameOf(m.id)}'s piece (${m.from === m.id ? 'said so itself' : `${nameOf(m.from)} said it was coming`}): ${String(m.why).slice(0, 200)}`).join('\n')}`
    : '';
  const me = asker === 'ara' ? 'A.R.A.' : 'yourself';
  return `[NEW VENTURE RESULT — the Empire ran it in the fixed order (S.A.G.E. → A.T.L.A.S. → lane owners → any follow-on pieces they promised). Report it to Mr. Burrus as ${me}. FIRST answer what he actually asked for, in full and in detail (if he asked for a plan, a rundown or a breakdown, write that complete plan now, built from the team's work below: every step, the numbers, the costs, the timeline). THEN say who did what. THEN list plainly any piece that was promised or expected and did not land (below, and anything you notice missing), with whose it is and why. End with the one decision or OK you need from him, if any. Don't redo their work, don't claim anything beyond these receipts, and never say a piece is coming later unless it is listed as running.]\n${lines.join('\n\n')}${biz}${miss}`;
}

// Is his message an order to START something new (a business, channel, product, project, venture)? Judged by MEANING
// (Build Scope, agreed 2026-12-11: no phrase lists for his intent; detectVenture's regexes kept missing "this is a business I
// want to start" and firing on opinion asks, reviews and renames, one exception per Live review). One cheap model call;
// his existing businesses (`known`) are named so a rename, merge or promotion of one is never a new venture. The result is
// only a Confirm card (nothing runs without his tap); model out = no card (he can still ask again).
const VENTURE_SYSTEM = (known) => `You read ONE message Mr. Burrus sent his assistant. Decide whether he is telling them he wants to START something NEW: a new business, channel, product or product line, project, brand, income stream, store, page or idea he wants launched. ${require('./intentJudge').COMMON}
It is NOT a new venture: asking for an opinion, feedback, a review, proofreading or a spell check of something he wrote (his bio, a plan); a hypothetical or a question; talking about a business he already has (renaming, merging, promoting, marketing, fixing, growing or relaunching it); a complaint ("why are we starting a new venture?"); starting a timer, task, scan, job or build; or just mentioning the words.${known && known.length ? `\nHis EXISTING businesses (never new): ${known.slice(0, 30).join('; ')}.` : ''}
Answer exactly one word: YES (he wants to start something new) or NO.`;
async function ventureIntent(text, known = []) {
  const J = require('./intentJudge');
  const t = String(text || '').replace(/https?:\/\/\S+/gi, ' [link] ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 1500 || !J.his(t)) return false;
  const v = await J.choose('venture', VENTURE_SYSTEM(known), `His message:\n"""${t}"""\n\nIs he telling them he wants to start something new? YES or NO.`, ['YES', 'NO'], { fallback: 'NO' });
  return v === 'YES';
}

module.exports = { ventureIntent, enabled, detectVenture, laneOwners, makesMoney, runVenture, resultBlock, fitSteps, latestSteps, promisedWork, CORE_LANES };
