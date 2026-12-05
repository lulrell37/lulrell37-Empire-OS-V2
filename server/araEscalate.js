// "He ignored it" hand-offs to A.R.A. (owner, 2026-12-05: "A.R.A. should always be angry if
// one of the bots have to come to her with something like that"). One shared path for
// S.T.E.P.H.A.N.I.E.'s unanswered drill, H.A.V.E.N.'s unanswered check-in and any future
// persona that escalates something he ignored:
//   1. the hand-off is posted in the Empire group (relayAsked),
//   2. A.R.A.'s mood is bumped to angry 7 (stacks, fades by araMood's HALF_LIFE),
//   3. A.R.A. writes the telling-off herself (araScold: angry, not cruel, her voice; she never
//      takes it out on teammates, ARA_TEAM_TONE) and it goes out as a pass-off through
//      sendFromAra with { from: persona, ownVoice: true } (voice is hers; saved in her and the
//      persona's memory and in the persona's chat history),
//   4. no words / failed send: loud.tellAra plain text so it still reaches him.
// node server/scripts/test-ara-escalate.js
const MOOD = 'angry';
const LEVEL = 7;

// A.R.A.'s telling-off, in her own words: her voice direction plus the persona's brief.
async function araScold(brief) {
  const { ARA_VOICE } = require('./araVoice');
  const sys = `${ARA_VOICE}\n\nYou are A.R.A., Mr. Burrus's personal assistant, writing him a short Telegram message (under 120 words). Plain text, no command tags, no lists except the five questions.\n\n${await require('./araMood').moodLine().catch(() => '')}`;
  const prompt = String(brief).replace(/^\[SENT ON YOUR OWN — /, '[').slice(0, 3000);
  const llm = require('./llm');
  const out = await llm.chatAs('xai', 'grok-4', sys, [{ role: 'user', content: prompt }], { maxTokens: 500, fallback: true, sub: true, job: 'ara scold' })
    .catch(() => llm.claudeText(sys, prompt, { maxTokens: 500 }));
  return String(out || '').replace(/\[[A-Z][A-Z0-9_]*(?::[^\]]*)?\]/g, '').trim();
}

// opts: persona (id), brief (text for her to write from), plain (fallback text), why (mood
// reason), heading (first line of the pass-off), failName (log prefix), tellKey (loud key).
async function escalate({ persona, brief, plain, why, heading, failName, tellKey }) {
  require('./groupChat').relayAsked(persona, 'ara', String(plain).replace(/^.*?→ A\.R\.A\.:\s*/, '')).catch(() => {});
  // It gets to her: angry, and it lingers and fades (server/araMood.js).
  await require('./araMood').bump(MOOD, LEVEL, why).catch(() => {});
  let words = '';
  try { words = await araScold(brief); } catch (e) { console.error(`${failName} failed: A.R.A.'s words: ${e.message}`); }
  const sent = words
    ? await require('./talonAlerts').sendFromAra(`${heading}\n\n${words}`, words, { from: persona, ownVoice: true })
      .catch((e) => { console.error(`${failName} failed: A.R.A. send: ${e.message}`); return false; })
    : false;
  if (!sent) await require('./loud').tellAra(tellKey, `😤 ${plain}`);
  return !!sent;
}

module.exports = { escalate, araScold, MOOD, LEVEL };
