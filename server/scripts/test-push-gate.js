// node server/scripts/test-push-gate.js — "push it" ships (owner, 2026-12-19: "if a push is the only thing in the way, then push
// it" and nothing went out). The real runInjections gate; the model and the ship itself are faked. No network, no database.
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const J = require('../intentJudge'), W = require('../workers'), R = require('../personaRuntime');
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  let shipped = 0; W.tag = async () => { shipped++; return 'WORKER_SHIP: ✓ merged'; };
  let down = false, seen = '';
  J._setAsk(async (sys, user, { spot }) => { if (down) throw new Error('model unavailable (test)'); seen = user;
    if (spot !== 'push') return 'NO';
    return /push it|go ahead|"""yes/i.test(user.split('His message:')[1] || '') ? 'YES' : 'NO'; });
  const run = (asked, o = {}) => R.runInjections('[WORKER_SHIP: 496]', 'jarvis', { asked, depth: o.depth ?? 0, convo: o.convo || '', sink: { notes: [], warnings: [], confirms: [], media: [] } }).then(String);
  const offer = "J.A.R.V.I.S.: Say push and I'll merge it into main and redeploy.";
  shipped = 0; await run("J.A.R.V.I.S., if I'm saying give me the link and a push is the only thing in the way, then push it.", { convo: offer });
  ok(shipped === 1, '"then push it" ships');
  ok(/Say push and I'll merge/.test(seen), 'the judge sees his offer just before');
  shipped = 0; J._clear(); await run('yes', { convo: offer }); ok(shipped === 1, 'a yes to "want me to push?" ships');
  shipped = 0; J._clear(); await run('Ara, tell Jarvis to push it.', { depth: 1 }); ok(shipped === 1, 'his push passed on by A.R.A. ships');
  shipped = 0; J._clear(); await run('push it', { depth: 2 }); ok(shipped === 0, 'a hand-off of a hand-off never ships');
  shipped = 0; J._clear(); const r = await run('what is ready to push?'); ok(shipped === 0 && /refused|NOT RUN/.test(r), 'a question about pushing ships nothing');
  down = true; J._clear(); shipped = 0; await run('Push it.'); ok(shipped === 1, 'the judge is down: a plain "push it" still ships');
  shipped = 0; J._clear(); await run("don't push yet"); ok(shipped === 0, "the judge is down: \"don't push\" never ships");
  // A question starts nothing; an order does (code, no AI).
  const OW = require('../ownerWords');
  for (const q of ['What is ready to push?', 'why is the link broken', 'Did you fix it?', 'Is the site up? Where is my link?', 'How did the code have a fixed list of four?']) ok(OW.onlyQuestion(q), `question: "${q}"`);
  for (const o of ['Fix it.', 'Why is it broken? Fix it.', 'Can you fix the site?', 'Please push it', 'Jarvis, figure it out. I need my site now.', 'push it']) ok(!OW.onlyQuestion(o), `not only a question: "${o}"`);
  down = false; J._clear(); shipped = 0;
  const qr = await run('Did you push it?'); ok(shipped === 0 && /question/.test(qr), 'a question never ships, whatever the model says');
  const sr = await R.runInjections('[WORKER_START: code | fix site | fix the shirts]', 'jarvis', { asked: 'why are only four shirts showing?', sink: { notes: [], warnings: [], confirms: [], media: [] } });
  ok(/NOT RUN — his message is a question/.test(String(sr)), 'a question never starts a job');

  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
