// node server/scripts/test-ara-long-orders.js — his orders go through however long they are and whoever her last message named (2026-12-30, 1:59 and
// 2:15 PM: a 3,566-character message was thrown out as "a pasted document", and "Yes, go." never reached J.A.R.V.I.S.). No network.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), O = require('../ownerWords'), P = require('../personas'), ft = require('../followThrough'), { _gate: G } = require('../personaRuntime');
const long = `${'I was thinking about the shop and the trucks and how the week went. '.repeat(50)}Have Scribe write the starter book and have Jarvis extend the backtester.`;
(async () => {
  assert(long.length > 3000); assert.strictEqual(O.dictated(long), long); assert.strictEqual(O.own(long), '', 'money, trading, switches, push and logins keep the short limit');
  for (const bot of ['[SENT ON YOUR OWN, 3 PM] ', '[A HAND-OFF from A.R.A.] ']) assert.strictEqual(O.dictated(bot + long), '', 'never a bot-sent turn');
  assert(!O.says(`${long} push it`, 'push'), 'a long message never pushes by itself');
  for (const f of ['talonSwitch', 'talonPaper', 'talonCommands', 'switches', 'moneyFix', 'moneySources', 'intentJudge', 'liveLogin', 'redeploy', 'blessedShop']) assert(!/dictated/.test(require('fs').readFileSync(require('path').join(__dirname, '..', `${f}.js`), 'utf8')), `${f}: untouched`);
  // "Yes, go." to a message of hers that names other teammates
  const hers = 'S.C.R.I.B.E. writes the book and S.A.G.E. checks it. '.repeat(20) + 'Want me to have J.A.R.V.I.S. extend the backtester? Yes and I hand it over.';
  const reply = `[HE IS REPLYING TO YOUR MESSAGE from Wed 2:12 PM ET (telegram message 1): "${hers.slice(0, 900)}". What he says next is about THAT message, not whatever came in after it.]\nYes, go.`;
  assert.strictEqual(G.hisSaid(reply), 'Yes, go.');
  const hist = [{ role: 'assistant', content: hers }, { role: 'user', content: 'ok' }, { role: 'assistant', content: 'Something else entirely.' }];
  assert.strictEqual(G.answering(hist, reply), hers, 'the whole message he swiped to, its question included');
  assert.strictEqual(G.answering(hist, 'Yes, go.'), 'Something else entirely.');
  assert(P.relayAllowed('Yes, go.', 'jarvis', 'ara', 'extend it') || P.relayNeedsJudgment('Yes, go.', 'jarvis', 'ara'), 'never refused by a word list');
  // named others, or a lot at once: read by meaning, not refused
  assert(G.wideAsk(long, 'sage')); assert(G.wideAsk('Scribe did good. Get that backtester going too.', 'jarvis') || P.relayNeedsJudgment('Scribe did good. Get that backtester going too.', 'jarvis', 'ara') || P.relayAllowed('Scribe did good. Get that backtester going too.', 'jarvis', 'ara', ''));
  assert(!G.wideAsk("don't loop anyone in, just you", 'sage')); assert(!G.wideAsk(long, 'batman'), 'only when he names them');
  // a follow-up she promised carries his order, whole
  let sent = ''; ft._setRunner && ft._setRunner(() => {});
  const fu = `${ft.FOLLOW_PREFIX}: x. He asked: "${long}". His words there are his order]`; sent = G.hisSaid(fu); assert.strictEqual(sent, long.replace(/\s+/g, ' ').trim());
  assert.strictEqual(G.hisSaid('[SENT ON YOUR OWN, 3 PM — a brief] tell Jarvis to build it').startsWith('[SENT'), true); assert.strictEqual(O.dictated(G.hisSaid('[SENT ON YOUR OWN, 3 PM — a brief] tell Jarvis')), '');
  const ET = require('../execTeam'); assert(!/only Mr\. Burrus's own message/.test(await ET.tag('EXEC_START', '', { asked: long }).catch((e) => e.message)), 'projects take a long order');
  assert.strictEqual(await require('../jobScope').hisWords(long), long);
  console.log('ara long orders: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
