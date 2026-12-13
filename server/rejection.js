// "That's not what I want" is remembered (owner, 2026-11-30, 11:49 AM ET): "nobody should do the same
// thing over and over again if I specifically say that's not what I want. Then that's when they realize
// that they can't do something, and then they go to you. You make them able to do it."
//
// 1. `detect` is code, no AI: his own direct message rejecting the persona's previous reply ("that's
//    not what I want", "no, you misunderstood", "that's not it", "not like that", "I didn't say that",
//    "wrong"). Quoted text, bot-sent turns, pasted documents, questions about something else and
//    teaching / quiz talk don't fire.
// 2. `record` stores the rejected approach per persona in app_settings.rejected_approaches: time, his
//    words, a short summary of the reply he rejected. Kept 24 h, or until the topic changes (two
//    messages in a row that share nothing with it), or until it's cleared.
// 3. `block` goes in every turn of that persona (direct, relay, and /shared/context for the app): what he
//    rejected and why in his words, never repeat it, try a genuinely different way, and when no tag or
//    tool can do what he wants, emit [NEED_FEATURE: what you couldn't do | what he asked] so J.A.R.V.I.S.
//    builds the ability.
//
// REJECTION=off stops it. Failures log `rejection failed: why` (sentinel). node server/scripts/test-rejection.js.
const KEY = 'rejected_approaches';
const TTL_MS = 24 * 3600000;
const MAX_TEXT = 400;       // a longer message is a document or a new task, not a rejection
const OFF_TOPIC_MAX = 2;    // messages in a row that share nothing with the rejection

const enabled = () => String(process.env.REJECTION || '').toLowerCase() !== 'off';

const stripQuoted = (t) => String(t || '')
  .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
  .replace(/^\s*>.*$/gm, ' ')
  .replace(/"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’/g, ' ');

const REJECT = [
  /\bthat(?:'|’)?s\s+not\s+(?:what\s+i|it\b|right|how\s+i|what\s+i\s+(?:asked|wanted|meant|said))/i,
  /\bthat\s+is\s+not\s+(?:what\s+i|it\b|right)/i,
  /\bnot\s+(?:what\s+i\s+(?:asked|wanted|meant|said|need)|like\s+that|that\s+way|the\s+way\s+i)\b/i,
  /\bthat(?:'|’)?s\s+(?:the\s+)?wrong\s+(?:way|answer|one|thing|approach|file|link)\b/i,
  /\b(?:that(?:'|’)?s|that\s+is|this\s+is|it(?:'|’)?s|you(?:'|’)?re|you\s+are)\s+(?:completely\s+|totally\s+|just\s+)?wrong\b/i,
  /\byou\s+(?:misunderstood|misread|got\s+it\s+wrong|got\s+that\s+wrong|missed\s+the\s+point|didn(?:'|’)?t\s+(?:understand|get\s+it))\b/i,
  /\b(?:i\s+)?(?:didn(?:'|’)?t|did\s+not)\s+(?:say|ask\s+for|ask\s+you\s+(?:to|for)|mean|want)\s+(?:that|this|it)\b/i,
  /\bi\s+(?:never|did\s+not|didn(?:'|’)?t)\s+(?:said|say|asked|ask|wanted|want)\s+(?:for\s+)?(?:that|this|you\s+to)\b/i,
  /\b(?:that|this)\s+(?:isn(?:'|’)?t|is\s+not|ain(?:'|’)?t)\s+(?:it|what|right|working|helping|how)\b/i,
  /\b(?:don(?:'|’)?t|do\s+not|stop)\s+(?:do|doing)\s+(?:it|that|this)\s+(?:like\s+that|that\s+way)\b/i,
  /\bnot\s+(?:this|that)\s+(?:again|way)\b/i,
  // A repeated ask for something she didn't give (2026-11-30: "I need image references", "you sent me 9 printify types, I need to see all 9").
  /\byou\s+(?:only\s+|just\s+)?(?:sent|gave|showed|told|listed)\s+me\s+[^.?!]{0,60}[,.;]\s*(?:i|we)\s+(?:need|want)\s+(?:to\s+(?:see|look|view)|more|all|the|them|it|(?:the\s+)?(?:images?|pictures?|photos?|pics?))\b/i,
  /\bi\s+(?:asked|said)\s+(?:for|to\s+see)\s+(?:the\s+)?(?:images?|pictures?|photos?|pics?)\b/i,
  /\b(?:no|nope|nah)[,.!\s]+(?:that(?:'|’)?s|you|i\s+(?:said|meant|asked|wanted)|not|wrong|don(?:'|’)?t)\b/i,
];
// Bare "wrong." / "no." as the whole message (a short verdict on her last reply).
const BARE = /^\s*(?:no[,.!\s]*)?(?:wrong|incorrect|nope|nah|no)\s*[.!]*\s*$/i;
// His quiz answers, a conditional ("if that's not what you want"), or asking about the persona's own statement.
const NOT_REJECT = /\b(?:if|in case|unless|whether)\s+(?:that(?:'|’)?s|it(?:'|’)?s|this\s+is)\s+not\b|\b(?:is|was|isn(?:'|’)?t|wasn(?:'|’)?t|am\s+i|did\s+i|do\s+i)\s+(?:that|this|it)\s+(?:not|wrong|right)\b|\bwhat(?:'|’)?s\s+(?:not|wrong)\b|\bwhy\s+(?:is|was)\s+(?:that|it)\s+(?:wrong|not)\b|\bhow\s+do\s+(?:i|you)\s+know\b/i;
const TEACH = /\b(?:lesson|quiz|drill|multiplication|grade|answers?\s*:|true\s+or\s+false|which\s+(?:one\s+)?is\s+(?:wrong|right))\b/i;

// text: his new message. Returns { hit, why } where why is the matched phrase.
function detect(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > MAX_TEXT) return { hit: false };
  if (/^\[/.test(raw)) return { hit: false };             // bot-sent / follow-up turn, never his words
  if (TEACH.test(raw)) return { hit: false };
  const t = stripQuoted(raw).trim();
  if (!t) return { hit: false };
  if (BARE.test(t)) return { hit: true, why: t.replace(/[.!]+$/, '') };
  const sentences = t.split(/(?<=[.!?\n])\s+/).map((s) => s.trim()).filter(Boolean);
  for (const s of sentences) {
    if (NOT_REJECT.test(s)) continue;
    const m = REJECT.map((re) => s.match(re)).find(Boolean);
    if (!m) continue;
    // A question is about something else unless the rejection leads it ("no, that's not it, can you…?").
    if (/\?\s*$/.test(s) && m.index > 12) continue;
    return { hit: true, why: s.slice(0, 200) };
  }
  return { hit: false };
}

// ---- store ---------------------------------------------------------------------------------

let deps = null;
const d = () => deps || { store: require('./syncStore'), db: require('./db'), now: () => Date.now() };
const setDeps = (x) => { deps = x; };

async function readAll() {
  try { const raw = await d().store.getSetting(KEY, '{}'); const s = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw; return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
const saveAll = (s) => d().store.setSetting(KEY, JSON.stringify(s));

const STOP = new Set('the and for that this with have your what just from they them then than were been will would could should about there their which into over when where while because also like want need make sure please thanks okay yeah more some any can cant dont didnt its you are not but was out get got one all how now too let our him her his she not wrong'.split(' '));
const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));
const shares = (a, b) => { const A = words(a); for (const w of words(b)) if (A.has(w)) return true; return false; };

// A short summary of the reply he rejected: its first lines with the tags it ran, never cut mid-fact.
function summarize(reply) {
  const tags = [...String(reply || '').matchAll(/\[([A-Z][A-Z0-9_]{2,})(?::[^\]]{0,80})?/g)].map((m) => m[1]);
  const plain = stripTags(reply);
  const head = plain.length > 500 ? `${plain.slice(0, 500).replace(/\s+\S*$/, '')}…` : plain;
  return `${head}${tags.length ? `\n(tags it used: ${[...new Set(tags)].join(', ')})` : ''}`.trim();
}
const stripTags = (t) => String(t || '').replace(/\[[A-Z][A-Z0-9_]{2,}[^\]]*\]/g, ' ').replace(/\[[a-z ]+\]/g, ' ').replace(/\s+/g, ' ').trim();

// The persona's newest real reply to him (not a desk alert or hand-off).
async function lastReply(persona) {
  try {
    const { rows } = await d().db.query("SELECT content FROM tg_messages WHERE persona = $1 AND role = 'assistant' ORDER BY ts DESC, id DESC LIMIT 6", [persona]);
    const r = rows.map((x) => String(x.content || '')).find((c) => !/^\[(SENT ON YOUR OWN|YOU SENT THIS|IN THE EMPIRE GROUP|A HAND-OFF|sent him)/.test(c));
    return r || '';
  } catch { return ''; }
}

// Called for his direct message before the turn. Returns the saved entry, or null.
async function record(persona, text, { reply, now = d().now() } = {}) {
  try {
    if (!enabled() || !persona || !text) return null;
    const all = await readAll();
    const cur = all[persona];
    const det = detect(text);
    if (!det.hit) {
      // Topic change: two messages in a row that share nothing with the rejection end it.
      if (cur) {
        const topic = `${cur.topic || ''} ${cur.words} ${cur.summary}`;
        const off = !shares(topic, text) && words(text).size >= 3;
        cur.off = off ? (cur.off || 0) + 1 : 0;
        if (now - cur.at > TTL_MS || cur.off >= OFF_TOPIC_MAX) delete all[persona];
        else all[persona] = cur;
        await saveAll(all);
      }
      return null;
    }
    if (cur && cur.words === String(text).trim().slice(0, 400) && now - cur.at < 10 * 60000) return cur; // the same message seen twice (the app asks per call)
    const prev = reply != null ? reply : await lastReply(persona);
    const times = cur && now - cur.at <= TTL_MS ? (cur.times || 1) + 1 : 1;
    const entry = { persona, at: now, words: String(text).trim().slice(0, 400), why: det.why, summary: summarize(prev) || '(her last reply was not found)', times, off: 0, topic: `${(cur && now - cur.at <= TTL_MS ? cur.topic || cur.words : '')} ${String(text).trim().slice(0, 400)}`.trim().slice(0, 1200) };
    // Rejected before on the same thing: keep what was rejected earlier, so each way tried is on the list.
    if (cur && now - cur.at <= TTL_MS && cur.summary && cur.summary !== entry.summary) entry.earlier = [cur.summary, ...(cur.earlier || [])].slice(0, 3);
    all[persona] = entry;
    await saveAll(all);
    return entry;
  } catch (e) { console.error(`rejection failed: record: ${e.message}`); return null; }
}

async function current(persona, now = d().now()) {
  const all = await readAll();
  const e = all[persona];
  return e && now - e.at <= TTL_MS ? e : null;
}

async function clear(persona) {
  try { const all = await readAll(); if (all[persona]) { delete all[persona]; await saveAll(all); } } catch (e) { console.error(`rejection failed: clear: ${e.message}`); }
}

const ago = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

// The block every turn of that persona carries ('' when nothing is in force).
async function block(persona, now = d().now()) {
  try {
    if (!enabled()) return '';
    const e = await current(persona, now);
    if (!e) return '';
    return `[REJECTED — ${ago(now - e.at)} Mr. Burrus told you what you did was NOT what he wants${e.times > 1 ? ` (${e.times} times now)` : ''}. His words: "${e.words}"
What he rejected (your reply before that):
${e.summary}${(e.earlier || []).length ? `\nEarlier ways he also rejected on this:\n${e.earlier.map((s) => `- ${s.slice(0, 200)}`).join('\n')}` : ''}
His rule: never do the same thing again. Don't repeat that approach, that answer, those tags or that wording; try a genuinely DIFFERENT way to get him what he asked, starting this turn. If you ran a tag, use another tag, another source or another teammate ([RELAY_TO] whoever owns the lane). If no tag or tool you have can do what he wants, don't keep trying the same thing and don't just say you can't: emit [NEED_FEATURE: what you couldn't do | what he asked] so J.A.R.V.I.S. builds the ability, and tell him in one line that it's being built and you'll come back. If you're not sure what he DID want, ask the one question that settles it. Never mention this note, flags or server notes to him.]`;
  } catch (e) { console.error(`rejection failed: block: ${e.message}`); return ''; }
}

module.exports = { detect, record, block, current, clear, summarize, lastReply, enabled, setDeps, KEY, TTL_MS };
