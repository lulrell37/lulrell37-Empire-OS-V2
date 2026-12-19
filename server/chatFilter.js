// What counts as "his conversation" in a persona's tg_messages (owner, 2026-11-28:
// "leave out briefs and anything passed on in A.R.A.'s chat, only my conversation with
// her"). tg_messages is a persona's whole working history, not just the chat: it also
// holds everything the bot sent on its own, hand-offs, group-chat exchanges, Confirm
// receipts and the lookup blocks riding under his messages. The Drive chat logs keep ONLY
// his direct messages to the persona and that persona's direct replies (Telegram and app),
// so every writer's marker is listed here. node server/scripts/test-chat-logs.js.
//
// Markers (who writes them):
//   [SENT ON YOUR OWN …]            telegram.js ownLine: alerts, briefs, reports, reminders,
//                                   sentinel, worker reports, follow-ups, wake-ups
//   [YOU SENT THIS TO MR. BURRUS THROUGH A.R.A. …]   talonAlerts.passedOn (pass-offs)
//   [IN THE EMPIRE GROUP CHAT …] / [A HAND-OFF …]    groupChat.groupLine (relay exchanges)
//   [sent him a <kind>…]            telegram.js media sends
//   [<label> — confirmed and done|confirmed but failed: …]   routes/telegram.js Confirm taps
//   [NOT SENT TO HIM …]             personaRuntime.unsentNote: a capped A.R.A. turn's reply he never got
//   [The server restarted …], [Sent by the Empire OS persona …], other bracketed system
//   notes in capitals = out-of-band turns; the persona's reply to one is dropped too.
// Appended inside a real exchange and stripped, not dropped:
//   "\n\n[NOT Mr. Burrus's words — …]" lookup block under his message (personaRuntime),
//   ✓ / ⚠️ receipt lines under a reply.
const SYSTEM_HEAD = /^\[(SENT ON YOUR OWN|YOU SENT THIS TO MR\. BURRUS THROUGH A\.R\.A\.|IN THE EMPIRE GROUP CHAT|A HAND-OFF|sent him a |The server restarted|Sent by the Empire OS persona|NEW VENTURE RESULT|NOT Mr\. Burrus|NOT SENT TO HIM)/;
const CONFIRM_RECEIPT = /^\[[^\]\n]{1,120} — (confirmed and done|confirmed but failed)/;
const LOOKUP = /\n*\[NOT Mr\. Burrus's words[\s\S]*$/;

const isSystem = (c) => { const t = String(c || '').trim(); return SYSTEM_HEAD.test(t) || CONFIRM_RECEIPT.test(t); };

// His line without the lookup block; a reply without its receipt lines.
function cleanUser(c) { return String(c || '').replace(LOOKUP, '').trim(); }
function cleanAssistant(c) {
  const lines = String(c || '').trimEnd().split('\n');
  while (lines.length && /^\s*(✓|⚠️)/.test(lines[lines.length - 1])) lines.pop();
  return lines.join('\n').trim();
}

// rows: one persona's rows in id order. carry: true when the previous row was an
// out-of-band user turn whose reply is still to come (kept across pages / runs).
// Returns { kept: [{...row, content}], carry }.
function conversation(rows, carry = false) {
  const kept = [];
  for (const r of rows) {
    const user = r.role === 'user';
    if (isSystem(r.content)) { if (user) carry = true; continue; } // an out-of-band ask: its reply goes too
    if (user) {
      carry = false;
      const content = cleanUser(r.content);
      if (content) kept.push({ ...r, content });
    } else {
      if (carry) { carry = false; continue; }
      const content = cleanAssistant(r.content);
      if (content) kept.push({ ...r, content });
    }
  }
  return { kept, carry };
}

module.exports = { conversation, isSystem, cleanUser, cleanAssistant };
