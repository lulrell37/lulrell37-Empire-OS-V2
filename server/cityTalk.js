// What a persona brings to a face-to-face talk in Empire City (owner, 2026-12-19: "if i talk to ara on telegram then go to the
// office and chat with her the pie menu should have stuff that we talked about, maybe give it its own section"; "include stuff i
// would get from her like news updates, my morning brief"; "messages should trigger their in game form").
//   menu(persona)  -> { topics: [{ label, say }], items: [{ id, label, text, t }] }
//       topics = what he and they have really been talking about, from their one thread (tg_messages: Telegram, the app, the
//       game, calls); ONE small Haiku call, asked again only when the conversation has moved on. items = what they already
//       sent him in the last 36 h (brief, news, alerts), whole, read from the same table with no AI.
//   reacts(after)  -> { last, acts: [{ persona, act }] }
//       he wrote to a persona, anywhere, since row `after`: their figure answers on its phone, and does what he told it to do
//       with its body (come, follow, stop, break, desk), judged by meaning (intentJudge). after < 0 = only where we are now.
// Failures log `city talk failed: …`. node server/scripts/test-city-talk.js
const OWN = /^\[(SENT ON YOUR OWN|YOU SENT THIS TO MR\. BURRUS THROUGH A\.R\.A\.)[^\]]*\]\s*/;
const ITEM_MS = 36 * 3600e3, FRESH_MS = 10 * 60e3, MAX_ITEMS = 6;
let deps = null;
const q = (...a) => (deps && deps.query ? deps.query(...a) : require('./db').query(...a));
const judge = () => (deps && deps.judge) || require('./intentJudge');

const plain = (s) => String(s || '').replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '').trim();
const short = (s, n) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
function itemOf(r) {
  const text = plain(String(r.content).replace(OWN, ''));
  if (!text || /^\[sent him a /.test(text)) return null;
  const brief = /here's your brief|^\W*morning brief/i.test(text.slice(0, 200));
  return { id: Number(r.id), t: Number(r.ts), brief, label: brief ? '☀️ Morning brief' : short(text.split('\n').find((l) => /\w/.test(l)) || text, 38), text };
}
// The brief first, then news, then the newest of the rest; the same headline once.
async function items(persona, now = Date.now()) {
  const { rows } = await q(`SELECT id, content, ts FROM tg_messages WHERE persona = $1 AND ts > $2 AND (content LIKE '[SENT ON YOUR OWN%' OR content LIKE '[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A.%') ORDER BY ts DESC, id DESC LIMIT 80`, [persona, now - ITEM_MS]);
  const seen = new Set(), all = [];
  for (const r of rows) { const i = itemOf(r); if (!i || seen.has(i.label)) continue; seen.add(i.label); all.push(i); }
  const rank = (i) => (i.brief ? 0 : /news brief|breaking/i.test(i.label) ? 1 : 2);
  const top = all.filter((i) => rank(i) < 2).sort((a, b) => rank(a) - rank(b)).slice(0, 3);
  return [...top, ...all.filter((i) => !top.includes(i))].slice(0, MAX_ITEMS).map(({ brief, ...i }) => i);
}

const SYSTEM = `You read the recent conversation between Mr. Burrus and one member of his AI team. List the 2 to 5 things they were really talking about, newest first, that he might pick back up in person: plans, decisions, open questions, jobs, things he is waiting on. Leave out greetings, small talk and anything finished with nothing left to say. Never invent one.
Answer with ONLY a JSON array: [{"label":"2 to 5 plain words naming it","say":"one short natural sentence he would say to them to pick it back up"}]. Nothing worth picking up = [].`;
const cache = new Map(); // persona -> { key, topics }
function parseTopics(raw) {
  const m = String(raw || '').match(/\[[\s\S]*\]/); if (!m) throw new Error('no list in the answer');
  const ok = (s) => typeof s === 'string' && s.trim() && !/\[[A-Z_]{3,}/.test(s); // never a command tag
  return JSON.parse(m[0]).filter((x) => x && ok(x.label) && ok(x.say)).slice(0, 5).map((x) => ({ label: short(x.label, 34), say: short(x.say, 220) }));
}
async function topics(persona) {
  const { rows } = await q(`SELECT id, role, content, ts FROM tg_messages WHERE persona = $1 AND content NOT LIKE '[%' ORDER BY ts DESC, id DESC LIMIT 40`, [persona]);
  const talk = require('./chatFilter').conversation(rows.slice().reverse()).kept;
  if (!talk.some((r) => r.role === 'user')) return [];
  const key = String(talk[talk.length - 1].id), hit = cache.get(persona);
  if (hit && hit.key === key) return hit.topics;
  const run = (async () => {
    const lines = talk.map((r) => `${r.role === 'user' ? 'Mr. Burrus' : 'Them'}: ${short(plain(r.content), 400)}`).join('\n');
    return parseTopics(await judge().ask(SYSTEM, `The conversation, oldest first:\n"""\n${lines}\n"""`, { spot: 'city topics', maxTokens: 500 }));
  })();
  cache.set(persona, { key, topics: run }); // two taps at once ask once
  try { const t = await run; cache.set(persona, { key, topics: t }); return t; }
  catch (e) {
    cache.delete(persona); console.error(`city talk failed: topics ${persona}: ${e.message}`);
    // his own last few messages still say what it was about
    return talk.filter((r) => r.role === 'user' && r.content.split(/\s+/).length > 3).slice(-3).reverse()
      .map((r) => ({ label: short(plain(r.content), 34), say: `Back to what I said earlier: "${short(plain(r.content), 160)}"` }));
  }
}
async function menu(persona) {
  const [t, i] = await Promise.all([topics(persona), items(persona).catch((e) => { console.error(`city talk failed: items ${persona}: ${e.message}`); return []; })]);
  return { topics: t, items: i };
}

const ACTS = ['COME', 'FOLLOW', 'STOP', 'BREAK', 'DESK', 'NONE'];
const ACT_SYSTEM = `Mr. Burrus has an AI team whose characters live in his video-game office. You read ONE message he sent one of them and say what he is telling that character to physically do right now:
COME = come to where he is / meet him now. FOLLOW = follow him around. STOP = stop following, or leave him. BREAK = take a break. DESK = go back to their desk / back to work.
NONE = anything else: work orders, questions, talk, figures of speech ("come up with ideas", "follow up on that", "stop trading", "break it down"), a message about somebody else, or unsure.
Judge by meaning. Answer exactly one word.`;
const judged = new Map(); // row id -> act
async function actOf(r) {
  if (judged.has(r.id)) return judged.get(r.id);
  const t = judge().his(String(r.content));
  const p = !t || t.length > 400 ? Promise.resolve('NONE') : judge().choose('city act', ACT_SYSTEM, `His message:\n"""${t}"""`, ACTS, { fallback: 'NONE' });
  judged.set(r.id, p); if (judged.size > 300) judged.delete(judged.keys().next().value);
  return p;
}
async function reacts(after, now = Date.now()) {
  if (!(after >= 0)) { const { rows } = await q('SELECT COALESCE(MAX(id), 0) AS last FROM tg_messages'); return { last: Number(rows[0].last) || 0, acts: [] }; }
  const { rows } = await q(`SELECT id, persona, role, content, ts FROM tg_messages WHERE id > $1 ORDER BY id LIMIT 100`, [after]);
  const last = rows.length ? Number(rows[rows.length - 1].id) : after, newest = new Map();
  for (const r of rows) if (r.role === 'user' && Number(r.ts) > now - FRESH_MS && !/^\[/.test(String(r.content))) newest.set(r.persona, { ...r, content: require('./chatFilter').cleanUser(r.content) });
  const acts = await Promise.all([...newest.values()].map(async (r) => ({ persona: r.persona, act: String(await actOf(r)).toLowerCase() })));
  return { last, acts };
}
module.exports = { menu, reacts, topics, items, parseTopics, _setDeps: (x) => { deps = x; cache.clear(); judged.clear(); } };
