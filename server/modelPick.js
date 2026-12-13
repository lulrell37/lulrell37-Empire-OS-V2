'use strict';
// Sonnet or Opus, per message, for the personas that already run on Claude (owner, 2026-12-11, from his "Empire OS — Build
// List"). Mirrored in src/services/modelPick.js (test-model-pick.js fails if the two drift).
//
// Who: every persona whose ROSTER `api` is 'anthropic' on its direct turns and relays, and A.R.A. when her router moves a
// message to Claude (assistant work or deep mode, server/araDeep.js). Personas on another engine (A.R.A.'s casual Grok
// turns, W.O.K.E., ANDREW, …) are untouched, and so is J.A.R.V.I.S. (his engine has its own model rule; his plain fallback
// stays as it was).
//
// How hard a message is: code only, no model call, a point score on HIS message (a relay: the teammate's ask):
//   +2 long (150+ words) · +1 medium (60+ words)
//   +2 code (a fence, a stack trace, code-looking lines, file paths)
//   +1 numbers to work with (4+ figures, or arithmetic / percent / money math)
//   +1 several asks in one (2+ questions, a list of 3+ items, "step by step")
//   +1 asks for reasoning (why, compare, trade-offs, analyze, plan, strategy, debug, should I…)
//   +1 an image or file with it
//   +2 A.R.A.'s deep mode (her router already judged it needs real thinking)
//   +2 a tool-heavy round (8,000+ characters of tool results to work through)
// 3 or more = Opus, else Sonnet. A short message (under 6 words, no code) is always Sonnet. MODEL_PICK=off pins Sonnet
// (the old behavior); MODEL_PICK_SONNET / MODEL_PICK_OPUS / MODEL_PICK_THRESHOLD override. node server/scripts/test-model-pick.js

const SONNET_DEFAULT = 'claude-sonnet-5';   // CLAUDE in server/personas.js, CLAUDE_MODEL in server/llm.js
const OPUS_DEFAULT = 'claude-opus-5-5';     // JARVIS_MODEL in server/personas.js, araDeep's deep model
const sonnet = () => process.env.MODEL_PICK_SONNET || SONNET_DEFAULT;
const opus = () => process.env.MODEL_PICK_OPUS || OPUS_DEFAULT;
const threshold = () => Number(process.env.MODEL_PICK_THRESHOLD) || 3;
const enabled = () => String(process.env.MODEL_PICK || '').toLowerCase() !== 'off';

const CODE = /```|\bat \S+ \(\S+:\d+:\d+\)|\b(?:TypeError|ReferenceError|SyntaxError|Traceback|Exception|stack trace)\b|(?:^|\n)\s*(?:const|let|var|function|def|class|import|export|return|if \(|for \()\b|=>|\b\w+\.(?:js|ts|py|json|sql|sh|yml|yaml)\b|\bSELECT\b.+\bFROM\b|[{};]\s*\n/;
const MATH = /\d\s*[-+*/x×÷^]\s*\d|\d\s*%|\$\s?\d[\d,]*(?:\.\d+)?\s*(?:[-+*/x×]|per|a (?:month|week|year)|each)|\b(?:calculate|compute|how much|how many|average|percent|ratio|margin|roi|break[- ]?even|compound)\b/i;
const REASON = /\b(?:why|analy[sz]e|analysis|compare|comparison|trade-?offs?|pros and cons|evaluate|weigh|strategy|strategic|plan(?:ning)? (?:out|for)|design|architect\w*|debug|diagnos\w*|root cause|prove|derive|forecast|critique|review|should i|which is better|best way to|walk me through|explain how|break (?:it )?down)\b/i;

const strip = (t) => String(t || '')
  .replace(/^\s*\[HE IS REPLYING TO[\s\S]*?\]\s*/i, '')
  .replace(/^\s*\[[^\]]{0,60}\]\s*/, '')
  .trim();

// -> { score, why: [..] }
function difficulty(text, { attachments = 0, deep = false, toolChars = 0 } = {}) {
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
function pickModel(text, opts = {}) {
  if (!enabled()) return { model: sonnet(), hard: false, score: 0, why: ['MODEL_PICK=off'] };
  const { score, why } = difficulty(text, opts);
  const hard = score >= threshold();
  return { model: hard ? opus() : sonnet(), hard, score, why };
}

// The model for one persona's turn, or undefined (= leave the call exactly as it was): only Claude personas, never J.A.R.V.I.S.
function forPersona(id, text, opts = {}) {
  if (!id || id === 'jarvis') return undefined;
  const p = require('./personas').ROSTER[id];
  if (!p || p.api !== 'anthropic') return undefined;
  return pickModel(text, opts).model;
}

// Characters of tool results in the newest message of a round ("[tool results …" messages only).
function toolCharsOf(msgs) {
  const last = Array.isArray(msgs) && msgs.length ? msgs[msgs.length - 1] : null;
  const c = last && typeof last.content === 'string' ? last.content : '';
  return /^\s*\[tool results/i.test(c) ? c.length : 0;
}

module.exports = { difficulty, pickModel, forPersona, toolCharsOf, enabled, SONNET_DEFAULT, OPUS_DEFAULT, CODE, MATH, REASON };
