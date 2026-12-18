// A standing rule he states is saved by the code, not left to the persona to remember to emit [SET_RULE] (`STANDING_RULE=off` to stop).
// Review 2026-12-09 (worker #332): "keep it exactly like this from now on" (S.T.E.P.H.A.N.I.E., Dec 8 8:31-8:36 AM and again Dec 9 7:46 AM),
// "don't let that happen again" (A.R.A. 2:48 PM, answered "Won't happen again" with nothing saved), "anything you give me from now on needs
// to be the healthiest option" (H.A.V.E.N. Dec 9 5:17 PM), "anytime I ask for something I need a direct link" (J.A.R.V.I.S. Dec 8 4:38 PM):
// each was said, promised, and forgotten, so he said it again. `detect` is code; one cheap Claude call words the rule as a standalone line;
// `setRule` (ownerProfile) saves it with his own message as proof. Failures log `standing rule failed: why` and never block the reply.
const TRIGGER = /\b(?:from now on|every (?:single )?time|each time|every day|always|never (?:again|use|say|do|give|send|call)|ever again|do(?:n'?t| not) (?:ever|let that|do that|do it|say|use|give me|send me|call)\b[^.!?\n]{0,25}|stop (?:separating|saying|using|sending|calling|doing)|(?:anytime|any time|whenever|anything) (?:i|you)\b|keep (?:it|this|them) (?:exactly |just )?(?:like|the same|as)\b)/i;
const HEDGE = /\b(?:if|unless|when i say|i said|he said|she said|you said|they said|told you|asked you|what if|suppose|imagine|for example|e\.g\.|why (?:did|do|would|are|is)|how (?:do|did|would)|should i|do you (?:want|think)|can you|could you|would you)\b/i;
const STRONG = /\b(?:from now on|ever again|happen again|do that again|every time i|anytime i|any time i|whenever i)\b/i;
const AIMED = /\b(?:you|y'all|stephanie|ara|a\.r\.a|jarvis|j\.a\.r\.v\.i\.s|haven|atlas|sage|selene|scribe|rogue|talon|aisha|wire|woke|scout|persona|team)\b|^\s*(?:always|never|stop|keep|don'?t|do not)\b/i;
const enabled = () => process.env.STANDING_RULE !== 'off';

function detect(text) {
  const raw = require('./ownerWords').own(text);
  if (!raw || raw.length < 15 || raw.length > 1500 || /^\[/.test(raw)) return '';
  // quoted words are not his order
  const body = raw.replace(/["“”][^"“”]*["“”]/g, ' ');
  for (const s of body.split(/(?<=[.!?\n])\s+/)) {
    const x = s.trim();
    if (x.length < 12 || /\?\s*$/.test(x) || !TRIGGER.test(x) || HEDGE.test(x)) continue;
    // a long message is usually an answer or a lesson reply ("each time a process enters…"): only an unmistakable rule phrase counts
    if (raw.length > 400 && !STRONG.test(x)) continue;
    // otherwise it must be aimed at someone: "you", a persona's name, or open with an imperative
    if (!STRONG.test(x) && (!AIMED.test(x) || raw.length > 220)) continue;
    return x.slice(0, 300);
  }
  return '';
}

const SYS = 'You turn one thing a user said into ONE standing rule for his AI assistant, or NONE. A standing rule is a lasting instruction about how the assistant must behave from now on (format, wording, what to include or never do). NONE when it is only about the current task, a one-off, a question, a joke, or too vague to follow without the conversation. NONE for a direction about how to say or act one line, one take or one scene ("say it again, sound annoyed", "do not say anything other than here we go"): that is directing a take, not a rule. Output JSON only: {"rule":"<one sentence, imperative, standalone, in his words\' meaning, under 300 characters>"} or {"rule":"NONE"}. The rule must make sense to someone who never saw the chat: name the thing (the lesson layout, the grocery list, links, hand-offs), never "it" or "this".';
async function extract(userText, lastReply, call) {
  const claude = call || ((sys, user, o) => require('./llm').claudeText(sys, user, o));
  const out = await claude(SYS, `He said: ${String(userText).slice(0, 900)}\n\nThe assistant's reply he was reacting to / answering:\n${String(lastReply || '').slice(0, 900)}`, { maxTokens: 160, timeoutMs: 20000 });
  const m = /\{[\s\S]*\}/.exec(String(out || ''));
  if (!m) return '';
  let j; try { j = JSON.parse(m[0]); } catch { return ''; }
  const rule = String((j && j.rule) || '').replace(/\s+/g, ' ').trim();
  if (!rule || /^none\b/i.test(rule) || rule.length < 12 || rule.length > 400) return '';
  return rule;
}

// Returns a receipt line for the reply, or ''. `emittedSetRule`: the persona already wrote a [SET_RULE] this turn (nothing to add).
async function maybeSave({ persona, userText, reply, emittedSetRule = false, eligible = true, call, save } = {}) {
  if (!enabled() || !eligible || emittedSetRule) return '';
  try {
    const hit = detect(userText);
    if (!hit) return '';
    const rule = await extract(userText, reply, call);
    if (!rule) return '';
    // It goes in the note of the persona he said it to; everyone's only when he says everyone (owner, 2026-12-18: each persona has its own note).
    const who = persona && !/\b(every ?(one|body|persona)|all (of you|personas)|y'?all|you guys|the (whole )?team)\b/i.test(userText) ? persona : 'all';
    const doSave = save || ((arg, o) => require('./ownerProfile').setRule(arg, o));
    const r = await doSave(`${who} | ${rule}`, { asked: userText, persona });
    if (/not saved/i.test(String(r))) { console.error(`standing rule failed: ${String(r).slice(0, 160)}`); return ''; }
    return /already in his profile/i.test(String(r)) ? '' : `standing rule saved for ${who === 'all' ? 'the whole team' : who}: ${rule}`;
  } catch (e) { console.error(`standing rule failed: ${e.message}`); return ''; }
}

module.exports = { detect, extract, maybeSave, enabled, TRIGGER, HEDGE };
