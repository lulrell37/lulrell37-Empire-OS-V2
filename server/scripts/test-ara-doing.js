// A.R.A.'s real turn going to the background (server/araDesk.js converse + personaRuntime): the thread, the answer, no double. Model, tools
// and database stubbed.
const Module = require('module'); process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x'; process.env.REPLY_CHECK = 'off'; process.env.CLAIM_CHECK = 'off'; process.env.FOLLOW_THROUGH = 'off'; process.env.ARA_DEEP = 'off';
const S = { script: [], prompts: [], rows: [], id: 0 }; const load = Module._load;
const query = async (q, v = []) => {
  if (/^INSERT INTO tg_messages/.test(q)) { S.rows.push({ id: ++S.id, persona: v[0], role: v[1], content: v[2], ts: Number(v[3]) }); return { rows: [] }; }
  if (/^UPDATE tg_messages SET content/.test(q)) { const r = S.rows.filter((x) => x.role === 'user' && x.content === v[2]).pop(); if (r) r.content = v[0]; return { rows: [] }; }
  if (/FROM tg_messages/.test(q)) return { rows: S.rows.slice().reverse() };
  return { rows: [] };
};
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query, pool: { query }, init: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => k === 'chatAs' ? async (a, b, c, msgs) => { const last = String(msgs[msgs.length - 1].content); S.prompts.push(last); for (const f of S.script) { const r = f(last, msgs); if (r) return r; } return 'ok'; } : k === 'claudeText' ? async (c, msgs) => { const last = String(Array.isArray(msgs) ? msgs[msgs.length - 1].content : msgs); for (const f of S.script) { const r = f(last); if (r) return r; } return 'NO'; } : t[k] });
  return m;
};
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
require('../intentJudge')._setAsk(async () => 'NO');
const rt = require('../personaRuntime'), AD = require('../araDesk');
let db = '[]'; AD._setDeps({ store: { get: async () => db, set: async (v) => { db = v; } } });
(async () => {
  S.script = [
    (l) => (/hey there/.test(l) ? 'Hey yourself.' : ''),
    (l) => (/two searches/.test(l) && !/tool results|RESULTS/i.test(l) ? 'Let me look. [SEARCH_WEB: a] [SEARCH_WEB: b]' : ''),
    (l) => (/kept talking/.test(l) ? 'The two searches: here is what I found.' : ''),
  ];
  const lt = [];
  const real = rt.runPersonaTurn;
  const ask = (text, late = (r) => lt.push(r)) => AD.converse({ text, late: async (r) => late(r), turn: (o) => real('ara', text, async () => {}, o) });
  const q = await ask('hey there'); ok(q.text === 'Hey yourself.' && !q.passed && S.rows.map((r) => r.role).join() === 'user,assistant', 'talk is just talk: answered, saved once');
  S.rows = [];
  const a = await ask('do the two searches for me'); ok(a.passed, 'work goes to the background at once: ' + a.text);
  await sleep(60);
  ok(S.rows[0] && S.rows[0].role === 'user' && S.rows[0].content.startsWith('do the two searches') && S.rows[1].content === a.text, 'his ask and her word are in the thread right away, in order');
  for (let i = 0; i < 200 && !lt.length; i++) await sleep(50);
  ok(lt.length === 1 && /The two searches/.test(lt[0].text), 'one answer, when ready, saying what it is about: ' + (lt[0] && lt[0].text));
  ok(S.rows.filter((r) => r.role === 'user').length === 1 && S.rows.filter((r) => r.role === 'assistant').length === 2, 'no second copy of his message');
  S.rows = [{ id: 900, persona: 'ara', role: 'user', content: 'do the two searches for me', ts: Date.now() - 500 }]; S.id = 900; lt.length = 0;
  const f = await AD.converse({ text: 'do the two searches for me', savedAsk: true, doingNow: true, late: async (r) => lt.push(r), turn: (o) => real('ara', 'do the two searches for me', async () => {}, o) });
  for (let i = 0; i < 200 && !lt.length; i++) await sleep(50);
  ok(f.passed && lt.length === 1 && S.rows.filter((r) => r.role === 'user').length === 1, 'from the app: his message is not saved twice');
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
