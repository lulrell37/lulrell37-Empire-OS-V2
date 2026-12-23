// Sonnet or Opus, per message, for the app's Claude personas (owner, 2026-12-11). Mirror of server/modelPick.js (the
// scoring is the same; server/scripts/test-model-pick.js fails if the two drift). J.A.R.V.I.S. and non-Claude personas are
// left alone by the caller (aiService.callAI). App changes ship in the next APK.
export const SONNET='claude-sonnet-5';
export const OPUS='claude-opus-5-6';
const THRESHOLD=3;

const CODE = /```|\bat \S+ \(\S+:\d+:\d+\)|\b(?:TypeError|ReferenceError|SyntaxError|Traceback|Exception|stack trace)\b|(?:^|\n)\s*(?:const|let|var|function|def|class|import|export|return|if \(|for \()\b|=>|\b\w+\.(?:js|ts|py|json|sql|sh|yml|yaml)\b|\bSELECT\b.+\bFROM\b|[{};]\s*\n/;
const MATH = /\d\s*[-+*/x×÷^]\s*\d|\d\s*%|\$\s?\d[\d,]*(?:\.\d+)?\s*(?:[-+*/x×]|per|a (?:month|week|year)|each)|\b(?:calculate|compute|how much|how many|average|percent|ratio|margin|roi|break[- ]?even|compound)\b/i;
const REASON = /\b(?:why|analy[sz]e|analysis|compare|comparison|trade-?offs?|pros and cons|evaluate|weigh|strategy|strategic|plan(?:ning)? (?:out|for)|design|architect\w*|debug|diagnos\w*|root cause|prove|derive|forecast|critique|review|should i|which is better|best way to|walk me through|explain how|break (?:it )?down)\b/i;

const strip = (t) => String(t || '')
  .replace(/^\s*\[HE IS REPLYING TO[\s\S]*?\]\s*/i, '')
  .replace(/^\s*\[[^\]]{0,60}\]\s*/, '')
  .trim();

// -> { score, why: [..] }
export function difficulty(text, { attachments = 0, deep = false, toolChars = 0 } = {}) {
  const t = strip(text);
  const why = [];
  let score = 0;
  const words = (t.match(/\S+/g) || []).length;
  const code = CODE.test(t);
  if (words < 6 && !code && !deep && toolChars < 8000) return { score: 0, why: ['short'] };
  if (words >= 150) { score += 2; why.push('long'); } else if (words >= 60) { score += 1; why.push('medium length'); }
  if (code) { score += 2; why.push('code'); }
  const figures = (t.match(/\d[\d,.]*/g) || []).length;
  if (figures >= 4 || MATH.test(t)) { score += 1; why.push('numbers'); }
  const questions = (t.match(/\?/g) || []).length;
  const listItems = (t.match(/(?:^|\n)\s*(?:\d+[.)]|[-*•])\s+\S/g) || []).length;
  if (questions >= 2 || listItems >= 3 || /\bstep[- ]by[- ]step\b/i.test(t)) { score += 1; why.push('several asks'); }
  if (REASON.test(t)) { score += 1; why.push('reasoning'); }
  if (attachments > 0) { score += 1; why.push('attachment'); }
  if (deep) { score += 2; why.push('deep mode'); }
  if (toolChars >= 8000) { score += 2; why.push('tool-heavy'); }
  return { score, why };
}

// -> { model, hard, score, why }
export function pickModel(text, opts = {}) {
  const { score, why } = difficulty(text, opts);
  const hard = score >= THRESHOLD;
  return { model: hard ? OPUS : SONNET, hard, score, why };
}

// The model for one app persona's Claude call, or null (leave it as it was): never J.A.R.V.I.S.
export function modelFor(persona,text,opts={}){
  if(!persona||persona.id==='jarvis'||persona.api!=='claude')return null;
  return pickModel(text,opts).model;
}
