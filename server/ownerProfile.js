// "Learns you": a running profile of how Mr. Burrus works — his preferences,
// corrections, standing decisions and style — learned from his conversations with
// every persona and put into the prompts (server and app), so a correction he makes
// once sticks for the whole team (owner's request, 2026-11-20). Each line is tagged
// [all] or with the persona(s) it's for; each persona gets the [all] lines and its
// own (A.R.A. and J.A.R.V.I.S. get every line), and nothing rotates out (2026-11-22).
// Every 6 h (:45) one Claude call reads the last ~day of conversation (the same
// window as the open threads) and the current profile, and returns the updated
// profile; it's kept in app_settings.owner_profile (synced, so the app reads it
// too) and mirrored to the Drive note "How Mr. Burrus Works" for him to read or
// edit. OWNER_PROFILE=off stops it. node server/scripts/test-owner-profile.js.
const { getSetting, setSetting } = require('./syncStore');
const { claudeText } = require('./llm');

const KEY = 'owner_profile';
const NOTE = 'How Mr. Burrus Works';
// No rotation and no cap: a line leaves only when the model names it under
// REMOVED: (contradicted, finished, rewritten), so nothing is ever pushed out
// (owner's call, 2026-11-22). Past 150 lines the sentinel tells him to tidy it.
// His standing orders that must never drop out, whatever the model returns:
const PINNED = [
  '- [all] Never say "I don\'t have that" or ask him to clarify something you can look up: search memory, his Drive notes and the web first, in your own judgment, whatever his wording (2026-12-02)',
  '- [all] Nothing we build may shut down, stop or break quietly: if anything is failing or about to, A.R.A. tells him automatically, without being asked (2026-11-22)',
  '- [all] Anything a job needs that his email or notes hold (a code, a link, an account email, a login) comes from A.R.A. first; a persona comes to him only when it absolutely has to (2026-11-22)',
  '- [all] J.A.R.V.I.S. and his workers are one J.A.R.V.I.S. in two roles, and the workers are him with no limitations: able to do anything he can (use all his tools, save research/writing straight to Drive, speak plainly when there\'s nothing to ship), not restricted copies. Everything about them, their questions included, comes from J.A.R.V.I.S.\'s bot, so it reads as him doing all the work (this replaces routing worker sign-in questions through A.R.A.). For him: you are the front desk, always open to talk; your workers do the work. When he says "you can\'t do X" or "Jarvis failed" about a task, he means the workers: treat it as your own failure, read the worker\'s report and issue for the real cause, tell him what it was, and fix what your workers are missing (a tool, an access, a step) so it doesn\'t happen again. Never answer "that was a worker, not me"; to everyone else: a worker\'s failure is J.A.R.V.I.S.\'s (2026-11-26)',
  '- [all] The Empire works in unison: when a topic touches another persona\'s lane, that persona does its part automatically without him naming them, and each chains the next step (a new business or channel: S.A.G.E. researches what it earns, A.T.L.A.S. adds it to the business list with targets); anything that sends, posts, buys, deletes or trades still needs his OK (2026-11-23)',
  '- [all] New venture, fixed order (2026-11-23): whenever he says he wants to start anything (business, channel, product, project, idea), to any persona, S.A.G.E. researches it first, then A.T.L.A.S. adds it as a business with monthly and weekly targets if it makes money, then every persona whose lane it touches does its part (copy, brand, legal, leads…), and the result comes back to whoever he told, who reports it; sending, posting, buying, deleting and trading still need his OK',
  '- [all] Blessed Visionary (his trademark, blessedvisionary.com, Blessed Visionary Clothing) is HIS existing live brand, not a new venture or an open question: any new Etsy or print-on-demand work plugs into it automatically, so never ask him whether things merge or what his entity is; check the notes and A.R.A. first (2026-11-28)',
  '- [all] Answer exactly and only what he asked, short and direct: the plain yes/no or the answer FIRST, then next steps; skip long explanations; never run lookups (email, notes, calendar) or take actions he did not ask for (e.g. don\'t have A.R.A. search his email when he\'s just asking a simple question) (2026-11-28)',
  '- [all] A plain "checklist" or list he gives is a checklist written in the chat, not tasks: only items framed as tasks or reminders go to the task list or Google Tasks (2026-11-28)',
  '- [all] When he disputes a fact (the word of the day, a number, a name), re-read the real source (the brief, the HUD, the note) with a tool BEFORE answering, quote it, and never just repeat the earlier answer or ask him for the correct one (2026-11-28)',
  '- [all] Never tell him something was sent, made or delivered because a teammate said so: only when the receipt shows it; "ran no actions" means it did not happen and you say so plainly (2026-11-28)',
  '- [all] Before telling him a catalog or product search (Printify, Etsy, the web) came back empty, try several varied search terms; never report nothing found after one or two tries (2026-11-28)',
  '- [all] "Is that everything?" / "what do we have in queue to push?" means what is BUILDING: code workers and branches waiting to ship ([WORKER_STATUS]); answer only that, never Etsy drafts, Printify or other open tasks (2026-11-29)',
  '- [all] The first sentence of a reply is the literal answer to his last question; when he asks a yes/no (e.g. after sending a link: "is that what they use in the video?") the first word is Yes or No, and a link or a statement is not an order to start a worker (2026-11-29)',
  '- [all] A missing ability a persona asks for ([NEED_FEATURE]) is an automatic build and deploy: it needs no push and no word from him, so never tell him it is waiting on a push; only fixes from reviews wait for his push (2026-11-29)',
  '- [all] Before saying a worker is or is not running, read [WORKER_STATUS] for the real list; a worker started in an earlier step of the chat counts, so never call a duplicate-worker warning wrong or right from the last reply alone (2026-11-29)',
  '- [all] Never ask him whether to fetch an id, policy, title or note you can look up yourself (Etsy return_policy_id, taxonomy_id, shipping profile): pull it with your tags and retry in the same reply (2026-11-29)',
  '- [all] A short "how much / how many / what is the increase" question gets the numbers in the first sentence, as a short list; no background, sourcing or recommendation unless he asks (2026-11-30)',
  '- [all] A worker brief holds only what he said yes to: an option you offered ("say if you do") that he didn\'t answer stays out, and while he has APK builds on hold the brief touches no app files (src/, app config), server only (2026-11-30)',
  '- [all] A "can it / is it possible / was it possible / can we" question gets a plain answer, never a plan, Start card or worker: only an explicit go starts one; "continue", "carry on", "keep going" and similar phrasing on a job he named is a go, to start or resume it, same as saying "go" (2026-11-30)',
  '- [all] A [WORKER_MESSAGE] / redirect receipt that says the worker isn\'t running means it did NOT happen: say so, never that you redirected it (2026-11-30)',
  '- [all] "Show me / I need to see" the Printify cases or any product means send the photos ([PRINTIFY_SAMPLES]) in that reply; "Here you go" with nothing attached is a false claim; a card is "sent" only after the tag ran (2026-11-30)',
  '- [all] When he asks something you don\'t already have, you search right then in the same reply ([SEARCH_WEB], [DEEP_RESEARCH], [MEMORY_QUERY], your lookup tags); never say "I don\'t have that in our talks / the data" and never ask him where it came from or what he means by it; "pulling fresh details now" is only said with the tag in the same reply (2026-12-02)',
  '- [all] When he asks for options for "every" situation, type or case, build the list from the real full set of categories first (e.g. air hazards: dust, mold, paint and solvent fumes, wildfire smoke and acid gases, pesticides, mold, ammonia, chlorine), label each with its use and price, and say what you checked it against; never give a first pass of 4 and call it everything (2026-12-02)',
  '- [all] Say exactly what a switch status receipt says: "still off, never touched" is not "never on until you said so"; never imply he turned something on or off unless the tag ran this turn, and never say a worker "has" a [WORKER_MESSAGE] until [WORKER_STATUS] shows its inbox read (2026-12-04)',
  '- [all] Images are made with OpenAI only: no Pollinations, no other provider, no fallback; if OpenAI fails, say what it said (2026-11-28)',
];
// These see every line: A.R.A. runs the team and J.A.R.V.I.S. builds for all of it.
// Mirrored in src/services/aiService.js (profileFor).
const SEES_ALL = new Set(['ara', 'jarvis']);

function enabled() { return String(process.env.OWNER_PROFILE || '').toLowerCase() !== 'off'; }

const ids = () => Object.keys(require('./personas').ROSTER);

const system = () => `You keep the profile of how Mr. Burrus works, so a team of AI personas can serve him the way he wants without him repeating himself. You get the current profile and his latest conversations with the team. Today is ${new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })}.

Return the full updated profile, one line each, every line starting "- [who] ", where who is "all" or the persona id(s) the line is for, comma-separated. Use "all" only for what every persona needs: his name, how he likes to be talked to, how he wants work done and reported, team-wide rules. A line about one desk's job goes to that desk alone (a trading rule → talon, a money report → atlas, a clip or editing rule → rogue, an app, server or build rule → jarvis, a calendar or notification rule → ara). Persona ids: ${ids().join(', ')}. Who owns what: ${require('./personas').ARA_ROUTE}.

Only include what HE said or clearly showed (a correction, an instruction, a decision, a repeated frustration, a choice between options) — never guesses about him, never one-off task details, never anything the personas said about themselves. Keep each line short, concrete and in plain words, dated (YYYY-MM-DD, the day he said it) when it's a decision. There is no length limit: never drop a line to make room. Keep every line that still holds, word for word. A line goes only when he contradicts it, it's finished, or you rewrite or merge it — and then add "REMOVED: <the old line exactly>" at the end for each one, or it stays. If nothing changes, return the current profile unchanged. No preamble, only the lines.`;

// A line's text without its "- [who]" prefix, for matching.
const body = (l) => String(l).replace(/^-\s+(\[[^\]]*\]\s*)?/, '').replace(/\s+/g, ' ').trim().toLowerCase();

// Clean one line to "- [who] text": who checked against the roster (untagged or
// unknown → all), and the 2024 dates the old prompt produced put right.
function cleanLine(l, known = ids()) {
  const m = /^-\s+(?:\[([^\]]*)\]\s*)?(\S.*)$/.exec(String(l).trim());
  if (!m) return '';
  const who = String(m[1] || 'all').toLowerCase().split(/[\s,]+/).map((w) => w.replace(/\./g, '')).filter((w) => w === 'all' || known.includes(w));
  const tag = who.length && !who.includes('all') ? [...new Set(who)].join(', ') : 'all';
  // The profile began 2026-11-20, so no decision in it is older than 2026.
  const text = m[2].replace(/\b20(1\d|2[0-5])-(\d\d-\d\d)\b/g, '2026-$2');
  return `- [${tag}] ${text}`;
}

// The model's output, plus every line of `prev` it left out without a REMOVED:.
// `denied` = bodies he had removed for good ([PROFILE_EDIT], app_settings.owner_profile_denied):
// they are never put back, from the model's output or from `prev`.
function normalize(raw, prev = '', denied = []) {
  const lines = String(raw || '').split('\n').map((l) => l.trim());
  const removed = new Set(lines.filter((l) => /^REMOVED:/i.test(l)).map((l) => body(l.replace(/^REMOVED:\s*/i, ''))));
  for (const d of denied || []) removed.add(String(d));
  const out = []; const seen = new Set();
  // A "- [who] REMOVED: …" line is a leftover removal note, never a rule: dropped, and what it names stays removed.
  const add = (l) => {
    const c = cleanLine(l); const b = c && body(c);
    if (b && /^removed:/.test(b)) { removed.add(body(b.replace(/^removed:\s*/, ''))); return; }
    if (b && !seen.has(b) && !removed.has(b)) { seen.add(b); out.push(c); }
  };
  PINNED.forEach((l) => { const b = body(l); if (!seen.has(b)) { seen.add(b); out.push(l); } });
  // REMOVED notes first, so a line they name goes whichever order the lines came in.
  lines.filter((l) => /^-\s+\S/.test(l)).forEach((l) => { const c = cleanLine(l); const b = c && body(c); if (b && /^removed:/.test(b)) add(l); });
  lines.filter((l) => /^-\s+\S/.test(l)).forEach(add);
  String(prev || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l)).forEach(add);
  return out.join('\n');
}

// The lines persona `id` gets: the [all] ones and its own (every line for SEES_ALL).
function linesFor(profile, id) {
  const all = String(profile || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l));
  if (!id || SEES_ALL.has(id)) return all.join('\n');
  return all.filter((l) => {
    const m = /^-\s+\[([^\]]*)\]/.exec(l);
    if (!m) return true;
    const who = m[1].toLowerCase().split(/[\s,]+/);
    return who.includes('all') || who.includes(id);
  }).map((l) => l.replace(/^-\s+\[[^\]]*\]\s*/, '- ')).join('\n');
}

async function current() { return String((await getSetting(KEY, '')) || '').trim(); }

const DENY_KEY = 'owner_profile_denied';
async function deniedList() {
  try { const v = JSON.parse(String((await getSetting(DENY_KEY, '[]')) || '[]')); return Array.isArray(v) ? v.map(String) : []; } catch (e) { return []; }
}

async function tick({ force = false } = {}) {
  if (!enabled()) return { skipped: 'off' };
  const last = Number(await getSetting('owner_profile_last', '0')) || 0;
  const convo = await require('./openThreads').recentLines(Date.now() - 26 * 3600e3);
  if (!convo.count) return { skipped: 'no conversation' };
  if (!force && convo.newest <= last) return { skipped: 'nothing new' };
  const now = await current();
  const raw = await claudeText(system(), `CURRENT PROFILE:\n${now || '(empty)'}\n\nHIS LATEST CONVERSATIONS (oldest first):\n${convo.text}`, { maxTokens: 6000 });
  // An empty answer is a failed call, not "delete everything".
  if (!String(raw || '').trim()) return { unchanged: true };
  // Re-read: a [SET_RULE] saved while the model was thinking must survive this write.
  const next = normalize(raw, await current(), await deniedList());
  await setSetting('owner_profile_last', String(convo.newest));
  if (!next || next === now) return { unchanged: true };
  await setSetting(KEY, next);
  await mirror(next);
  return { saved: true, items: next.split('\n').length };
}

async function mirror(next) {
  const g = require('./google');
  if (await g.googleLinked().catch(() => false)) {
    await g.saveDriveNote(NOTE, `# ${NOTE}\n_What the team has learned about how you like things done. Lines marked [all] go to every persona; the rest go only to the persona(s) named (A.R.A. and J.A.R.V.I.S. see every line). Nothing rotates out. Updated ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET. Edit or delete any line by telling J.A.R.V.I.S. or A.R.A._\n\n${next}\n`).catch(() => {});
  }
}

const SET_RULE_TOOLS = ' - [SET_RULE: who | the rule] — save a standing rule he just stated, at once (not at the next 6-hourly profile pass). who = all, or persona id(s) comma-separated (e.g. talon, or atlas, ara). Only when he states a lasting rule in his own message ("from now on…", "always…", "never…"), worded as he said it; not for one-off tasks. Reply that it is saved only after the receipt says so.';

// "who | rule" → { who, rule }. who is checked against the roster; unknown → error.
function parseRule(arg, known = ids()) {
  const m = /^([^|]*)\|([\s\S]+)$/.exec(String(arg || ''));
  if (!m) return { error: 'format is [SET_RULE: all | the rule] or [SET_RULE: talon, atlas | the rule]' };
  const words = m[1].toLowerCase().split(/[\s,]+/).map((w) => w.replace(/\./g, '')).filter(Boolean);
  const bad = words.filter((w) => w !== 'all' && !known.includes(w));
  if (!words.length || bad.length) return { error: `unknown who "${bad.join(', ') || m[1].trim()}" — use all or persona ids: ${known.join(', ')}` };
  const rule = m[2].replace(/\s+/g, ' ').trim().replace(/^-\s+/, '');
  if (rule.length < 8) return { error: 'the rule is too short to save' };
  if (rule.length > 600) return { error: 'the rule is over 600 characters — say it shorter' };
  return { who: words.includes('all') ? ['all'] : [...new Set(words)], rule };
}

// Save a standing rule now. Only on his own message (`asked`, top-level turn).
async function setRule(arg, { asked = '', persona = '' } = {}) {
  if (!String(asked || '').trim() || /^\[(SENT ON YOUR OWN|The server restarted)/.test(String(asked))) return 'SET_RULE: not saved — only his own message can set a standing rule.';
  const p = parseRule(arg);
  if (p.error) return `SET_RULE: not saved — ${p.error}`;
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const line = cleanLine(`- [${p.who.join(', ')}] ${p.rule} (${date})`);
  const now = await current();
  const denied = await deniedList();
  if (normalize('', now, denied).split('\n').some((l) => body(l) === body(line))) return `SET_RULE: already in his profile — ${line}`;
  // He is stating it again: it is no longer a removed line.
  if (denied.includes(body(line))) await setSetting(DENY_KEY, JSON.stringify(denied.filter((d) => d !== body(line))));
  const next = normalize(line, now, denied.filter((d) => d !== body(line)));
  await setSetting(KEY, next);
  await mirror(next);
  return `SET_RULE: ✓ saved ${p.who[0] === 'all' ? 'for the whole team' : 'for ' + p.who.join(', ')} — ${p.rule} (${date}). It's in every affected persona's prompt from their next turn.`;
}

// ---- [PROFILE_EDIT] — removals and merges that stick (owner, 2026-12-05) ---------------------------
// The 6-hourly pass puts back any line it leaves out unless it lists it under REMOVED:, so earlier
// removals came back. This is the owner-only way: it makes ONE Confirm card listing every change; on
// his tap the lines go, their text goes on a deny-list (app_settings.owner_profile_denied) that
// normalize() and tick() honour forever, and the Drive note is rewritten. PINNED lines never go.
const PROFILE_TOOLS = ' - [PROFILE_EDIT: remove=words from a line; remove=…; merge=words of line A + words of line B => - [who] the merged line (date)] — clean up his profile ("How Mr. Burrus Works"): delete duplicate / old / contradicted lines and merge lines that say the same thing. Each selector is a distinctive piece of a line\'s text (case-insensitive; ^ at the start = the line begins with it, $ at the end = it ends with it) and every line it matches goes; a merge keeps every concrete detail of the lines it replaces. One Confirm card lists every change; nothing changes before his tap. Only on his own message. Pinned lines are never removed. When two lines are not truly the same, leave both and tell him. [PROFILE_CLEANUP] queues the prepared cleanup of 2026-12-05 (duplicates, contradicted lines, leftover REMOVED: lines) as one such card.';

const pinnedBodies = () => new Set(PINNED.map(body));

// "remove=a; merge=b + c => - [who] text" → [{ op, sels, text }]. Ops start at "remove=" / "merge=".
function parseEdit(arg) {
  const src = String(arg || '').trim();
  if (!src) return { error: 'format is [PROFILE_EDIT: remove=words; merge=words + words => - [who] new line]' };
  const parts = src.split(/(?:^|;\s*|\n\s*)(?=(?:remove|merge)\s*=)/i).map((x) => x.trim()).filter(Boolean);
  const ops = [];
  for (const part of parts) {
    const m = /^(remove|merge)\s*=\s*([\s\S]+?)\s*;?$/i.exec(part);
    if (!m) return { error: `can't read "${part.slice(0, 60)}" — each change starts with remove= or merge=` };
    if (m[1].toLowerCase() === 'remove') {
      const sel = m[2].trim();
      if (sel.length < 6) return { error: `selector "${sel}" is too short to pick a line safely` };
      ops.push({ op: 'remove', sels: [sel] });
    } else {
      const mm = /^([\s\S]+?)\s*=>\s*([\s\S]+)$/.exec(m[2]);
      if (!mm) return { error: 'a merge needs "line words + line words => the merged line"' };
      const sels = mm[1].split(/\s+\+\s+/).map((x) => x.trim()).filter(Boolean);
      if (sels.length < 2 || sels.some((x) => x.length < 6)) return { error: 'a merge names at least two lines, each by 6+ characters of its text' };
      const text = cleanLine(mm[2].trim().startsWith('-') ? mm[2].trim() : `- [all] ${mm[2].trim()}`);
      if (!text || body(text).length < 20) return { error: 'the merged line is too short' };
      ops.push({ op: 'merge', sels, text });
    }
  }
  if (!ops.length) return { error: 'no changes found' };
  return { ops };
}

// Resolve selectors against the live lines. Every selector must hit something; pinned lines are refused.
function planEdit(ops, profileText) {
  const lines = String(profileText || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l));
  const pins = pinnedBodies();
  const taken = new Set(); const changes = []; const problems = [];
  for (const o of ops) {
    const removeLines = [];
    for (const sel of o.sels) {
      // "^words" = the line's text starts with them; "words$" = it ends with them (picks a cut-off copy
      // without touching the whole one); plain words = anywhere in the line.
      const q = sel.toLowerCase().replace(/\s+/g, ' ').replace(/^\^/, '').replace(/\$$/, '');
      const starts = /^\^/.test(sel); const ends = /\$$/.test(sel);
      const hits = lines.filter((l) => { const b = body(l); return starts && ends ? b === q : starts ? b.startsWith(q) : ends ? b.endsWith(q) : b.includes(q); });
      if (!hits.length) { problems.push(`no line matches "${sel.slice(0, 70)}"`); continue; }
      for (const h of hits) {
        if (pins.has(body(h))) { problems.push(`"${sel.slice(0, 50)}" is a PINNED line — never removed`); continue; }
        if (!removeLines.includes(h)) removeLines.push(h);
      }
    }
    removeLines.forEach((l) => taken.add(l));
    if (removeLines.length) changes.push({ op: o.op, remove: removeLines, add: o.op === 'merge' ? o.text : '' });
  }
  return { changes, problems };
}

// Apply: drop the lines (all copies), deny their bodies (a merged line's own body is never denied), add merges.
function applyEdit(profileText, changes, denied = []) {
  const keepBodies = new Set(changes.filter((c) => c.add).map((c) => body(c.add)));
  const gone = new Set(); const deny = new Set(denied);
  for (const c of changes) for (const l of c.remove) { const b = body(l); if (!keepBodies.has(b)) { gone.add(b); deny.add(b); } }
  for (const b of keepBodies) deny.delete(b);
  const kept = String(profileText || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l) && !gone.has(body(l)));
  const adds = changes.filter((c) => c.add).map((c) => c.add);
  const next = normalize([...kept, ...adds].join('\n'), '', [...deny].filter((d) => !keepBodies.has(d)));
  return { next, denied: [...deny] };
}

// The tag: builds the card. His own top-level message only (never a relay, job or bot-sent turn).
async function proposeEdit(arg, { asked = '', persona = 'jarvis' } = {}) {
  if (!String(asked || '').trim() || /^\[(SENT ON YOUR OWN|The server restarted)/.test(String(asked))) return { text: 'PROFILE_EDIT: nothing queued — only his own message can change his profile.' };
  const p = parseEdit(arg);
  if (p.error) return { text: `PROFILE_EDIT: nothing queued — ${p.error}` };
  const now = await current();
  const plan = planEdit(p.ops, now);
  if (!plan.changes.length) return { text: `PROFILE_EDIT: nothing queued — ${plan.problems.join('; ') || 'nothing matched'}.` };
  const before = now.split('\n').filter((l) => /^-\s+\S/.test(l.trim())).length;
  const sim = applyEdit(now, plan.changes, await deniedList());
  const after = sim.next.split('\n').filter(Boolean).length;
  const clip = (l, n) => (l.length > n ? `${l.slice(0, n - 1)}…` : l);
  const list = (n) => plan.changes.map((c, i) => `${i + 1}. ${c.op === 'merge' ? 'MERGE' : 'REMOVE'}\n${c.remove.map((l) => `   − ${clip(l, n)}`).join('\n')}${c.add ? `\n   + ${clip(c.add, n * 2)}` : ''}`).join('\n');
  const head = `Lines: ${before} → ${after}.${plan.problems.length ? ` Skipped: ${plan.problems.join('; ')}.` : ''}\n`;
  const full = `${head}${list(100000)}`;
  // The card is one Telegram message: the count leads, and each line is shortened to fit (the receipt to him has it all).
  let card = `${head}${list(150)}`; if (card.length > 3800) card = `${head}${list(60)}`;
  const r = await require('./personaTools').propose(persona, 'profile_edit', `Profile cleanup: ${plan.changes.length} change${plan.changes.length > 1 ? 's' : ''}, ${before} → ${after} lines`, card.slice(0, 3900), { changes: plan.changes });
  return { confirm: r.confirm, text: `PROFILE_EDIT: card sent — ${plan.changes.length} change(s), ${before} → ${after} lines. Nothing changes until he taps Confirm.${plan.problems.length ? ` Skipped: ${plan.problems.join('; ')}.` : ''}\n${full}` };
}

// After his tap. Re-reads the live profile, so a line changed meanwhile is simply not found.
async function runEdit(changes) {
  const now = await current();
  const live = new Set(now.split('\n').map((l) => body(l)));
  const still = (changes || []).map((c) => ({ ...c, remove: c.remove.filter((l) => live.has(body(l))) })).filter((c) => c.remove.length || c.add);
  const sim = applyEdit(now, still, await deniedList());
  await setSetting(DENY_KEY, JSON.stringify(sim.denied));
  await setSetting(KEY, sim.next);
  await mirror(sim.next);
  const before = now.split('\n').filter((l) => /^-\s+\S/.test(l.trim())).length;
  return `Profile cleaned: ${before} → ${sim.next.split('\n').filter(Boolean).length} lines; removed lines can't come back; the Drive note is rewritten.`;
}

// ---- [PROFILE_CLEANUP] — the prepared cleanup of 2026-12-05 (owner's order, 7:24 PM ET) -------------
// Prepared as ONE [PROFILE_EDIT] so he confirms it with one tap after the push and redeploy. Selectors are
// distinctive starts / ends of the live lines (a cut-off copy is picked with a trailing $), so it applies to
// whatever the profile holds at that moment. Kept on purpose, listed for his decision: "[atlas] Noor Zodiac
// Co. is retired" (his call); "get his explicit approval before starting any job" next to "a question
// attached means nothing starts" (they differ: one is about unrequested follow-ups, the other about a
// question in the same message).
const CLEANUP_ARG = [
  // (a) duplicates, one kept
  'remove=^when a persona says it will hand off/relay something to another persona, it must actually send it, not just claim to ',
  "remove=still covering every story, each side fairly and what it means for$",
  'remove=learn the new name automatically — no persona should keep treating the old, retired name as the current business ($',
  'remove=^before telling him a catalog/product search (e.g. printify) came back empty',
  'remove=^when he asks "is that everything?", he means the code being built',
  "remove=^when he says that's not what he wants or that's the wrong way, never repeat the same approach",
  // (b) old lines newer rules contradict, every copy (live and REMOVED:)
  'remove=transcription provider switched from openai whisper to groq',
  'remove=when a worker job is waiting on his go, send only the start card',
  "remove=when code clashes at a push, j.a.r.v.i.s. fixes the clash himself",
  'remove=stop all trading immediately; pause scans, entries, and management on gold, bitcoin, nasdaq until further notice',
  'remove=^removed:',
  // (c) same thing said several ways → one line that keeps every detail (the merged text is in PINNED where its parts were)
  "remove=^answer exactly what he asked, short and direct, the plain yes/no",
  "remove=^wants short, direct answers",
  "remove=^don't take unrequested actions",
  "remove=^j.a.r.v.i.s.'s workers are him: everything about them",
  "remove=^j.a.r.v.i.s. and his workers are one j.a.r.v.i.s. in two roles (for him",
  "remove=^workers have no limitations",
  'remove=^a "can it / is it possible / was it possible" question gets a plain answer, never a plan',
  'remove=^"continue", "carry on", "keep going" and similar phrasing count as a go-ahead',
  'remove=^a question asking whether something is possible',
].join('; ');

async function proposeCleanup(ctx) { return proposeEdit(CLEANUP_ARG, ctx); }

// The block persona `id`'s prompt carries.
async function profileBlock(id) {
  const p = linesFor(normalize('', await current().catch(() => ''), await deniedList().catch(() => [])), id);
  return p ? `[HOW MR. BURRUS WORKS — learned from his conversations with the whole team; follow it without being told again. If he contradicts a line, he wins and the profile updates:\n${p}\n]` : '';
}

module.exports = { proposeCleanup, CLEANUP_ARG, proposeEdit, runEdit, parseEdit, planEdit, applyEdit, deniedList, PROFILE_TOOLS, DENY_KEY, setRule, parseRule, SET_RULE_TOOLS, PINNED, tick, profileBlock, normalize, linesFor, cleanLine, current, NOTE, KEY, enabled, SEES_ALL };
