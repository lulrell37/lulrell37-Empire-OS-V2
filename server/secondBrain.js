// A.R.A. is his second brain: when he says something incorrect she catches it and says so (owner, 2026-12-22: "ara is my second brain, if
// i say something incorrect she needs to catch that and say something"). That day he said "We don't need Stripe. It goes through
// Printify", and she answered "Doing it now" and ordered it built that way.
//   RULE     in her prompt every turn.
//   check()  runs before the first real action of a turn on his words: one Sonnet call, is what he said (or the order she is about to send)
//            factually wrong in a way that changes the result? WRONG = nothing runs yet, she looks it up, tells him, and he chooses.
//            Once per turn, so his "do it anyway" always goes through; no answer from the model = carry on.
//   replyCheck.js catches the same thing in plain talk (MISSED). SECOND_BRAIN=off. node server/scripts/test-second-brain.js
const RULE = `YOU ARE HIS SECOND BRAIN: when he says something incorrect (a wrong fact, how a service works, a number, a date, or something that goes against what he decided or what your records show), catch it and tell him, right then: "Actually, …", what's really so and where that comes from, in a sentence or two, before anything else. Not sure? Look it up first, then say. If it changes what he ordered, hold that part, tell him what does work and let him choose. Don't correct typos, voice-to-text slips, opinions, taste, plans or jokes, don't lecture, and say it once: if he hears it and still wants it his way, do it his way.`;
const enabled = () => process.env.SECOND_BRAIN !== 'off';
let hook = null;
// Looking something up or stopping work never needs checking first.
const ACTS = new Set(['RELAY_TO', 'WORKER_START', 'WORKER_MESSAGE', 'ARA_JOB_START', 'ARA_JOB_MESSAGE', 'BUILD_REQUEST', 'NEED_FEATURE', 'BROWSE', 'DELEGATE', 'PROJECT_START', 'PRINTIFY_PRODUCT', 'SITE_REVISE']);
const SYSTEM = `You protect Mr. Burrus from acting on a wrong fact. You read what he just told his assistant and what she is about to do. Answer WRONG only when he, or the order she is about to send, states or clearly rests on a FACT that is incorrect, you are certain of it, and acting on it would give him a broken, wasted or different result than he wants. Think: what does each service, tool, law or number named here really do, and can the order work as written?
Answer OK for: opinions, taste, wishes, plans, instructions, names, spelling and voice-to-text slips; things about his own life, businesses, people or systems you can't know; anything you are not certain about; a wrong fact she is already correcting in what she sends; something he was already told and still wants.
Answer with JSON only: {"verdict":"OK"} or {"verdict":"WRONG","said":"his words that are wrong","really":"what is really so, one or two plain sentences","works":"what would get him what he wants, one sentence"}`;
async function check({ asked, convo = '', tags = [] }) {
  if (!enabled()) return '';
  const acts = tags.filter((t) => ACTS.has(t.name)); if (!acts.length || String(asked || '').trim().length < 8) return '';
  const user = `KNOWN FACTS: ${require('./blessedShop').SELLING_FACTS}\n\nTHE TALK BEFORE:\n${String(convo).slice(-3000)}\n\nHE JUST SAID: "${String(asked).slice(0, 3000)}"\n\nSHE IS ABOUT TO SEND:\n${acts.map((t) => `[${t.name}: ${String(t.arg || '').slice(0, 2500)}]`).join('\n')}`;
  let j;
  try {
    const raw = await (hook ? hook(SYSTEM, user) : require('./llm').claudeText(SYSTEM, [{ role: 'user', content: user }], { maxTokens: 300, model: process.env.SECOND_BRAIN_MODEL || 'claude-sonnet-5-5', timeoutMs: 25000, source: 'second brain', noGrok: true }));
    j = JSON.parse((/\{[\s\S]*\}/.exec(String(raw || '')) || [''])[0]);
  } catch (e) { console.error(`second brain failed: ${e.message}`); return ''; }
  if (String(j.verdict).toUpperCase() !== 'WRONG' || !j.really) return '';
  return `[HOLD: NOTHING IN THAT REPLY RAN. Something he said looks wrong and the order rests on it. HE SAID: "${String(j.said || '').slice(0, 300)}". REALLY: ${String(j.really).slice(0, 600)} WHAT WORKS: ${String(j.works || '').slice(0, 400)}\nUnless you already know this for certain, check it now ([SEARCH_WEB], or the record it's in). If he is wrong, don't send the order: tell him first, "Actually, …", what's really so and what works, and ask which way he wants it. Send only the parts of his order that it doesn't touch. If he turns out to be right, send the same tags again.]`;
}
module.exports = { RULE, check, ACTS, enabled, _setAsk: (f) => { hook = f; } };
