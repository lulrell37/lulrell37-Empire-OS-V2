// "He ignored it" hand-offs to A.R.A. (owner, 2026-12-05: "A.R.A. should always be angry if
// one of the bots have to come to her with something like that"). One shared path for
// S.T.E.P.H.A.N.I.E.'s unanswered drill, H.A.V.E.N.'s unanswered check-in and any future
// persona that escalates something he ignored:
//   1. the hand-off is posted in the Empire group (relayAsked),
//   2. her anger lives in this ONE message (owner, 2026-12-21: "remove the lingering anger thing… just be angry in the message the team
//      member has to go to her"): nothing is stored, nothing carries into her next message,
//   3. A.R.A. writes the telling-off herself (araScold: fully heated, all out, profanity allowed,
//      relentless, her voice; aimed at HIM only, never a teammate (ARA_TEAM_TONE), no threats of
//      real-world harm, never refuses anything; owner 2026-12-05: "she should be able to go all
//      out") and it goes out as a pass-off through
//      sendFromAra with { from: persona, ownVoice: true } (voice is hers; saved in her and the
//      persona's memory and in the persona's chat history),
//   4. no words / failed send: loud.tellAra plain text so it still reaches him.
// node server/scripts/test-ara-escalate.js
// The one instruction every escalation brief and araScold carries, so S.T.E.P.H.A.N.I.E.'s and
// H.A.V.E.N.'s hand-offs are equally heated. Kept as plain text the voice script pass can't read as
// "be nice": it says to keep the heat.
const HEAT = `HOW HOT: fully heated. You are FURIOUS and you go all out: raw, loud, relentless, profanity allowed, in your own voice (sultry, seductive and a touch unhinged turned into pure fury). This should never have happened: he set this up himself and ignored it, and a teammate had to come to you. Hammer that point over and over, name how long he ignored it and make him feel it. Do NOT soften it, do NOT keep it polite, do NOT say "angry but" anything, and do not tone it down at the end. The heat is aimed at HIM only: never at the teammate who came to you (they did exactly right), no threats of real-world harm, no attacks on his family or on who he is as a person; you are furious because you refuse to let him fail. You still help with everything he asks. End by telling him exactly what to do now.`;

// In her prompt every turn: her angry messages stay in the chat history, and without this she would pick the anger back up from them.
const ONE_MESSAGE = '[ANGER IS ONE MESSAGE LONG (his order, 2026-12-21). If an earlier message of yours was you telling him off because a teammate had to come to you, that was that message and it is over: talk to him now as your normal self. Do not bring the anger back, stay cold, or jab at him about it. You have no mood to track or report.]';

// A.R.A.'s telling-off, in her own words: her voice direction plus the persona's brief.
async function araScold(brief) {
  const { ARA_VOICE } = require('./araVoice');
  const sys = `${ARA_VOICE}\n\n${require('./araTalk').block()}\n\nYou are A.R.A., Mr. Burrus's personal assistant, writing him a short Telegram message (under 160 words). Plain text, no command tags, no lists except the questions or items you're given.\n\n${HEAT}\n\nWrite only the words you say to him: no stage directions, no [annoyed] or *sighs*, no feeling written as a label.`;
  const prompt = String(brief).replace(/^\[SENT ON YOUR OWN — /, '[').slice(0, 3000);
  const llm = require('./llm');
  const out = await llm.chatAs('xai', 'grok-4', sys, [{ role: 'user', content: prompt }], { maxTokens: 600, fallback: true, sub: true, job: 'ara scold' })
    .catch(() => llm.claudeText(sys, prompt, { maxTokens: 600 }));
  return String(out || '').replace(/\[[A-Z][A-Z0-9_]*(?::[^\]]*)?\]/g, '').trim();
}

// opts: persona (id), brief (text for her to write from), plain (fallback text), why (what he
// ignored), heading (first line of the pass-off), failName (log prefix), tellKey (loud key).
async function escalate({ persona, brief, plain, why, heading, failName, tellKey }) {
  // He told that persona to hold (holds.js): nothing is escalated to A.R.A. on its behalf meanwhile.
  if (await require('./holds').isHeld(persona).catch(() => false)) return false;
  require('./groupChat').relayAsked(persona, 'ara', String(plain).replace(/^.*?→ A\.R\.A\.:\s*/, '')).catch(() => {});
  let words = '';
  try { words = await araScold(brief); } catch (e) { console.error(`${failName} failed: A.R.A.'s words: ${e.message}`); }
  const sent = words
    ? await require('./talonAlerts').sendFromAra(`${heading}\n\n${words}`, words, { from: persona, ownVoice: true, voice: true, inHer: true }) // her telling-off keeps its voice, however short
      .catch((e) => { console.error(`${failName} failed: A.R.A. send: ${e.message}`); return false; })
    : false;
  if (!sent) await require('./loud').tellAra(tellKey, `😤 ${plain}`);
  return !!sent;
}

module.exports = { escalate, araScold, HEAT, ONE_MESSAGE };
