// "Things to note" (owner, 2026-12-22): "ara can say those things but just not like she has. If it's things she needs to bring to my
// attention, at the end of the response she can say 'things to note xy and z'. Don't repeat it after every response, but if she feels it's
// important bring it up here and there. If I address it I don't want to hear about it again."
// One short line at the end of a reply. The code holds the rules, not only her prompt: at most one line every GAP, the same point not
// again within AGAIN, and never once he has addressed it (the reply check reads his message against the open points, no extra AI call).
// Failures log "things to note failed: why" and never hold up a reply. ARA_NOTES=off.
const KEY = 'ara_things_to_note';
const HOUR = 3600 * 1000;
const GAP = () => Number(process.env.ARA_NOTES_GAP_H || 3) * HOUR; // between two lines
const AGAIN = () => Number(process.env.ARA_NOTES_AGAIN_H || 20) * HOUR; // before the same point comes back
const KEEP = 30 * 24 * HOUR;
const MAX = 3; // points in one line
const enabled = () => process.env.ARA_NOTES !== 'off';
const S = () => require('./syncStore');

async function load() {
  const a = JSON.parse((await S().getSetting(KEY, '[]')) || '[]');
  return (Array.isArray(a) ? a : []).filter((n) => n && n.text && Date.now() - n.at < KEEP);
}
let chain = Promise.resolve();
const locked = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
const save = (list) => S().setSetting(KEY, JSON.stringify(list.slice(-80)));

const STOP = new Set('the a an and or of to in on for is are was were be been it its this that your you his her he she has have had not no due yet still at by with from will today tonight tomorrow now'.split(' '));
const words = (t) => [...new Set(String(t || '').toLowerCase().replace(/[^a-z0-9$%]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, '')))];
function same(a, b) { // the same point in other words
  const x = words(a), y = words(b); if (!x.length || !y.length) return false;
  const hit = x.filter((w) => y.includes(w)).length, least = Math.min(x.length, y.length);
  return hit / least >= 0.5 && (hit > 1 || least === 1);
}

// The line itself, always the last paragraph: "Things to note: x; y; z."
const LINE = /(?:^|\n)[ \t]*(?:\*\*|__)?things? to note(?:\*\*|__)?[ \t]*[:\-–—][ \t]*(?:\*\*|__)?([\s\S]*)$/i;
function split(reply) {
  const m = LINE.exec(String(reply || '')); if (!m) return { body: String(reply || ''), points: [] };
  return { body: String(reply).slice(0, m.index).trimEnd(), points: m[1].split(/\n+|;\s+/).map((x) => x.replace(/^[\s\-•*\d.)]+(?=\D)/, '').trim().replace(/[.;]+$/, '')).filter((x) => /[a-z0-9]/i.test(x)) };
}
const join = (body, points) => (points.length ? `${body}\n\nThings to note: ${points.join('; ')}.`.trim() : body);

const openOf = (list) => list.filter((n) => !n.settled).slice(-8);
// For the reply check: the points he may have just dealt with.
async function open() { if (!enabled()) return []; try { return openOf(await load()).map((n) => n.text); } catch (e) { console.error(`things to note failed: ${e.message}`); return []; } }

// Her prompt. She is only offered the line when it's time for one.
async function block() {
  if (!enabled()) return '';
  try {
    const list = await load(), last = Math.max(0, ...list.map((n) => n.at));
    const held = list.filter((n) => n.settled || Date.now() - n.at < AGAIN()).slice(-12).map((n) => `- ${n.text}${n.settled ? ' (he dealt with it)' : ''}`);
    const no = held.length ? `\nHe has already heard these. Don't bring them up unless he does:\n${held.join('\n')}` : '';
    if (Date.now() - last < GAP()) return `[THINGS TO NOTE — none on this reply: you gave him some a little while ago. Answer what he said and stop.${no}]`;
    return `[THINGS TO NOTE — anything he didn't ask about stays out of your answer. If something truly matters for him right now (a deadline, money, a promise he made, something of his that broke), you may put it in ONE last line, a few words each, ${MAX} at most:\nThings to note: x; y; z.\nMost replies need none. Never his score or routine to fill space, never job numbers or how your tools work, never a question.${no}]`;
  } catch (e) { console.error(`things to note failed: ${e.message}`); return ''; }
}

// Points he just dealt with (their words, as open() listed them) are closed for good.
function settle(texts = []) {
  if (!enabled() || !texts.length) return Promise.resolve();
  return locked(async () => {
    const list = await load(); let hit = false;
    for (const n of list) if (!n.settled && texts.includes(n.text)) { n.settled = Date.now(); hit = true; }
    if (hit) await save(list);
  }).catch((e) => console.error(`things to note failed: ${e.message}`));
}

// The finished reply: points too soon, already heard or dealt with come out; what stays is remembered.
function finish(reply) {
  const s = split(reply); if (!s.points.length) return Promise.resolve(reply);
  if (!enabled()) return Promise.resolve(reply);
  return locked(async () => {
    const list = await load(), now = Date.now(), last = Math.max(0, ...list.map((n) => n.at)), keep = [];
    if (now - last >= GAP()) for (const p of s.points) {
      if (keep.length >= MAX || keep.some((k) => same(k, p))) continue;
      const old = list.filter((n) => same(n.text, p));
      if (old.some((n) => n.settled || now - n.at < AGAIN())) continue;
      keep.push(p);
      if (old.length) { old[old.length - 1].at = now; old[old.length - 1].text = p; } else list.push({ text: p, at: now });
    }
    if (keep.length) await save(list);
    return s.body.trim() ? join(s.body, keep) : reply;
  }).catch((e) => { console.error(`things to note failed: ${e.message}`); return s.body.trim() ? s.body : reply; });
}

module.exports = { block, open, settle, finish, split, same, KEY };
