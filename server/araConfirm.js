// A.R.A. has no Confirm cards (owner, 2026-12-03 ~1 PM ET: "I dint want confirm cards for ara… If shes
// curious or wants to know if im serious she can just ask to make sure that's what I want").
//
// The tg_pending row a card would have been is still made (the action code is unchanged), but for her it is
// settled in code instead of sent as a card:
//   * his own direct message clearly asks for it  -> runPending(id) now, the same call a Confirm tap makes,
//     and the receipt is a normal ✓ / ⚠️ line;
//   * anything less sure (a question, a hedge, a voice note on something that can't be undone, a relay, a
//     bot-sent or replayed turn)                 -> ONE short question in plain words, no card, no buttons;
//     the row waits in `app_settings.ara_confirm_pending` for ~10 minutes. His plain "yes" on his next
//     message runs it (`takeYes`); a no, a new subject or the clock drops it (rows marked cancelled).
// Only for A.R.A. Other personas, J.A.R.V.I.S. and code workers' worker_tag / worker_start cards are untouched.
// ARA_CONFIRM=off puts her cards back.

const PENDING_MS = 10 * 60 * 1000;
const KEY = 'ara_confirm_pending';

// Cards that are never hers to settle: a worker's cards, the auto-fix merge, and J.A.R.V.I.S.'s own Start card.
const SKIP_KINDS = new Set(['worker_tag', 'worker_start', 'autofix_merge', 'venture_start']); // venture_start: his 2026-12-10 order, always a real tappable card

let deps = null;
const base = () => ({
  query: (...a) => require('./db').query(...a),
  getSetting: (k) => require('./syncStore').getSetting(k, 'null'),
  setSetting: (k, v) => require('./syncStore').setSetting(k, v),
  runPending: (id) => require('./personaTools').runPending(id),
});
const d = () => (deps ? { ...base(), ...deps } : base());
function _setDeps(x) { deps = x; }

const enabled = () => process.env.ARA_CONFIRM !== 'off';

// --- is this his own, top-level, direct message? -------------------------------------------------------
const BOT_SENT = /^\s*\[(SENT ON YOUR OWN|The server restarted|A HAND-OFF|IN THE EMPIRE GROUP CHAT|HE IS REPLYING TO\s+YOUR)/i;
function direct(userText, opts = {}) {
  const t = String(userText || '').trim();
  if (!t || opts.replay || opts.queue || opts.relayed || opts.given) return false;
  if (BOT_SENT.test(t)) return false;
  if (t.length > 1500) return false; // a pasted document is data, not an order
  return true;
}

// --- does his message clearly ask for THIS kind of action? --------------------------------------------
const HEDGE = /\b(maybe|might|should (i|we)|what if|thinking (about|of)|not sure|if you want|if i|do you think|would it|could it|how (do|would|about)|can you (draft|show|tell|explain)|draft (an?|the|me|up)\b|prepare|just checking|hypothetically|don'?t|do not|never mind|wait|hold (off|on)|not yet|later|tomorrow)\b/i;
const VERBS = {
  send_email: /\b(send|email|e-mail|mail|shoot|fire off|reply|respond)\b/i,
  lead_email: /\b(send|email|e-mail|mail|shoot|fire off|reach out|follow ?up|pitch)\b/i,
  delete_event: /\b(delete|remove|cancel|clear|drop|take (it )?off|get rid)\b/i,
  delete_file: /\b(delete|remove|trash|get rid|clear)\b/i,
  etsy_listing: /\b(update|change|edit|set|put|make|add|rename|fix|apply|use|go ahead|do it)\b/i,
  etsy_edit: /\b(update|change|edit|set|put|make|add|create|rename|fix|renew|publish|list|activate|deactivate|delete|remove|price|ship|translate|upload|go live|take down|do it|apply)\b/i,
  shopify_edit: /\b(update|change|edit|set|put|make|add|create|rename|fix|publish|list|activate|archive|price|go live|do it|apply)\b/i,
  eleven_create: /\b(make|create|generate|render|produce|build|do it|go ahead)\b/i,
  printify_publish: /\b(publish|list|put|go live|make it live|push|launch|do it)\b/i,
  redeploy: /\b(redeploy|deploy|restart|reboot|go live|ship|push|update the server)\b/i,
  build_request: /\b(build|make|create|add|fix|implement|file|request|do it|have jarvis|get jarvis)\b/i,
  build_merge: /\b(merge|ship|push|approve|go ahead|do it)\b/i,
  talon: /\b(enter|buy|sell|close|move|set|switch|go|jump|take|exit|start|open|trade|stop|target|put|do it)\b/i,
};
function verbFor(kind) {
  if (VERBS[kind]) return VERBS[kind];
  if (String(kind).startsWith('talon_')) return VERBS.talon;
  return null; // an unknown kind: never auto-run, always ask
}
// Things that can't be taken back: a voice note (speech-to-text can mishear) never fires these without a question.
const IRREVERSIBLE = (kind) => /^(send_email|lead_email|delete_event|delete_file|build_merge|redeploy)$/.test(kind) || String(kind).startsWith('talon_');

function clearAsk(userText, kind, { voice = false } = {}) {
  const t = String(userText || '').replace(/\s+/g, ' ').trim();
  if (!t || /\?\s*$/.test(t) || /\?/.test(t.slice(0, -1)) && !VERB_FIRST.test(t)) return false;
  if (HEDGE.test(t)) return false;
  const v = verbFor(kind);
  if (!v || !v.test(t)) return false;
  if (voice && IRREVERSIBLE(kind)) return false;
  return true;
}
const VERB_FIRST = /^(please\s+)?(ara[, ]+)?(send|delete|remove|publish|redeploy|deploy|merge|ship|buy|sell|close|move|enter|update|change|edit|set|make|put|add|create)\b/i;

// --- the one short question -------------------------------------------------------------------------
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
function questionFor(items) {
  const one = (c) => clip(String(c.label || 'do this').replace(/\?\s*$/, ''), 140);
  if (items.length === 1) return `Just to be sure, you want me to do this: ${one(items[0])}? Say yes and I'll run it.`;
  return `Just to be sure, you want me to do these ${items.length} things: ${items.map((c, i) => `${i + 1}) ${one(c)}`).join('; ')}? Say yes and I'll run them.`;
}

async function rowFor(id) {
  const r = await d().query('SELECT id, persona, kind, label, resolved FROM tg_pending WHERE id = $1', [id]).catch(() => ({ rows: [] }));
  return r.rows[0] || null;
}
async function cancelRows(ids) {
  for (const id of ids || []) await d().query("UPDATE tg_pending SET resolved = 'cancelled' WHERE id = $1 AND resolved IS NULL", [id]).catch(() => {});
}
async function load() {
  try { const v = await d().getSetting(KEY); const p = v && v !== 'null' ? (typeof v === 'string' ? JSON.parse(v) : v) : null; return p && Array.isArray(p.ids) ? p : null; } catch { return null; }
}
async function save(p) { await d().setSetting(KEY, p ? JSON.stringify(p) : 'null').catch(() => {}); }

const receiptOf = (c, r) => (r.ok ? { note: `${r.text}` } : { warn: `${clip(c.label, 80)} — ${r.text}` });

// Settle A.R.A.'s cards for one finished turn.
//   confirms: [{ id, label, detail, relayed?, buttons? }]
//   ctx: { persona, userText, voice, replay, queue, group, given }
// Returns { notes, warnings, confirms (the ones left as cards), ask (string, '' when none), ran: [ids] }.
async function settle(confirms, ctx = {}) {
  const out = { notes: [], warnings: [], confirms: [], ask: '', ran: [], held: [] };
  const list = confirms || [];
  if (!enabled() || ctx.persona !== 'ara' || ctx.replay) { out.confirms = list.slice(); return out; }
  const isDirect = direct(ctx.userText, ctx) && !ctx.group;
  const toAsk = [];
  for (const c of list) {
    const row = await rowFor(c.id);
    // Not hers (another persona's row, a worker's card) or a multi-button choice: left exactly as it was.
    if (!row || row.persona !== 'ara' || SKIP_KINDS.has(row.kind) || (c.buttons && c.buttons.length) || row.resolved) { out.confirms.push(c); continue; }
    const kind = row.kind;
    if (isDirect && !c.relayed && clearAsk(ctx.userText, kind, ctx)) {
      let r;
      try { r = await d().runPending(c.id); } catch (e) { r = { ok: false, text: `Failed — ${e.message}` }; }
      const x = receiptOf(c, r);
      if (x.note) out.notes.push(x.note); else out.warnings.push(x.warn);
      out.ran.push(c.id);
    } else toAsk.push({ ...c, kind });
  }
  if (toAsk.length) {
    const old = await load(); // a newer question replaces an older one still waiting
    if (old) await cancelRows(old.ids);
    await save({ at: Date.now(), ids: toAsk.map((c) => c.id), labels: toAsk.map((c) => c.label), asked: clip(ctx.userText, 300) });
    out.ask = questionFor(toAsk);
    out.held = toAsk.map((c) => clip(c.label, 140)); // the reply is checked against this: held by her, never refused by a service
  }
  return out;
}

// His plain yes / no on the next message.
const YES = /^(?:(?:yes|yeah|yep|yup|ya|sure|ok|okay|correct|confirmed?|absolutely|definitely|please)[\s,.!]*)+(?:do it|go ahead|go for it|send it|run it|please|ara)?[\s.!]*$|^(?:do it|go ahead|go for it|send it|run it|yes please|that'?s (right|what i want)|i'?m serious|i am serious|i'?m sure|i am sure)[\s.!]*$/i;
const isYes = (t) => { const s = String(t || '').trim(); return s.length > 0 && s.length <= 60 && YES.test(s); };

// Called at the start of every turn with his message. Returns { notes, warnings, ran } when a yes ran the waiting
// action(s); clears the wait on anything else from him (a no, a new subject, or expiry). A bot-sent turn does neither.
async function takeYes(userText, ctx = {}) {
  const out = { notes: [], warnings: [], ran: [], dropped: [] };
  if (!enabled() || ctx.persona !== 'ara' || ctx.replay || ctx.group) return out;
  const p = await load();
  if (!p) return out;
  if (!direct(userText, ctx)) return out; // bot-sent / relay / replay: leaves it waiting, runs nothing
  if (clip(userText, 300) === p.asked) return out; // the very words that raised the question (a repeat call on the same call line)
  await save(null); // taken first: a double message can't run it twice
  if (Date.now() - Number(p.at) > PENDING_MS || !isYes(userText)) { await cancelRows(p.ids); out.dropped = (p.labels || []).map((l) => clip(l, 140)); return out; }
  for (let i = 0; i < p.ids.length; i++) {
    const c = { id: p.ids[i], label: (p.labels || [])[i] || 'the action' };
    let r;
    try { r = await d().runPending(c.id); } catch (e) { r = { ok: false, text: `Failed — ${e.message}` }; }
    if (r.row === null) continue; // already handled elsewhere: never run twice
    const x = receiptOf(c, r);
    if (x.note) out.notes.push(x.note); else out.warnings.push(x.warn);
    out.ran.push(c.id);
  }
  return out;
}

// What her prompt says (replaces "he taps Confirm" for her).
const ARA_NO_CARDS = `[NO CONFIRM CARDS FOR YOU (owner, 2026-12-03): wherever a tool line above says he gets a Confirm button or taps Confirm, that does not apply to you. You get no cards. When he clearly asks for an action (send it, delete it, publish it, redeploy), emit the tag and it runs at once; the ✓ / ⚠️ receipt under your reply says what really happened, so write the reply as the action being set up ("I've got the email to X ready") and never say it was sent, deleted or published yourself, and never tell him to tap anything. When it isn't clear he means it (a question, a maybe, something a relay passed you), the server asks him ONE short question after your reply and runs it only on his plain yes; do not also ask it yourself, and do not say it is "waiting on a tap". A tool result that says "waiting on his Confirm tap, tell him it's waiting" means, for you, that the server is settling it (runs it or asks him); say nothing about a tap. Never claim something ran without its receipt.]`;

module.exports = { settle, takeYes, isYes, clearAsk, direct, questionFor, ARA_NO_CARDS, PENDING_MS, KEY, enabled, _setDeps };
