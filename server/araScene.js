// A.R.A.'s SCENE mode: he records a scene with her, and nothing she says is sent anywhere or run (`ARA_SCENE=off` to stop).
//
// Seen 2026-12-15 (worker #465, A.R.A.'s review of Dec 13-16):
//  - 2:21 PM he pasted the "Conquest" script and said "Lets record this script, just say all your lines". Her line "Im going to let
//    Haven know your seeing things" read as her promise to hand off (promisedHandoffs), the hand-off round forced a [RELAY_TO], and
//    H.A.V.E.N. got the script and saved a note. 2:23 PM: "I don't need you to send anything to anyone. I just need you to say your lines".
//  - 2:24-3:13 PM he asked her to say ONE line, again and again ("Here we go", "See what!?"). Her text was the line, but her voice note
//    went through the Grok script pass (araScript), which rewrites "notes, not a script" with her mood: she was still furious over the
//    drill telling-off from 10:30, so the voice added "cool" and talk about the drills every take ("shut the fuck up about the drills").
//  - 2:28 PM a take direction ("do not say anything other than here we go and sound sarcastic") was saved as a standing rule for her.
//  - 3:13 PM her line "I'm gonna let Haven know you're seeing things" got "⚠️ nothing was actually sent to H.A.V.E.N.".
//  - 4:25 PM "we're going to record a scene. I don't want you to send anything to anybody… respond as if things are in motion"; she
//    said "no actual sends or tags", and at 4:30 relayed to J.A.R.V.I.S., R.O.G.U.E., S.E.L.E.N.E. and S.A.G.E. anyway.
//
// So: when he says they're recording / acting / doing a scene, she emits [SCENE: on | what it is] (his own message, his meaning —
// the model judges it, not a phrase list) and the CODE holds the rest until [SCENE: off] or 45 quiet minutes:
//   - every other tag she writes is dropped before it can run (relays, notes, tasks, anything): `filterReply`;
//   - the follow-through, hand-off, delegation, empty-claim and note checks and the standing-rule saver don't read her lines;
//   - her voice says her words as written (her cues kept), no script pass and no mood: `active()` in personaVoice.voiceNote.
// Desk alerts passed through her still come in as usual.
const KEY = 'ara_scene';
const IDLE_MS = (Number(process.env.ARA_SCENE_IDLE_MIN) || 45) * 60e3;
const enabled = () => process.env.ARA_SCENE !== 'off';

let deps = {};
const store = () => deps.store || require('./syncStore');
async function load() {
  try { const v = await store().getSetting(KEY, ''); return v ? (typeof v === 'string' ? JSON.parse(v) : v) : null; }
  catch (e) { console.error(`ara scene failed: read: ${e.message}`); return null; }
}
async function save(v) { await store().setSetting(KEY, JSON.stringify(v)); }

// The live scene, or null (off, switched off, or quiet past IDLE_MS).
async function active(now = Date.now()) {
  if (!enabled()) return null;
  const s = await load();
  if (!s || !s.on) return null;
  if (now - (Number(s.last) || Number(s.since) || 0) > IDLE_MS) return null;
  return s;
}
async function touch(now = Date.now()) {
  const s = await load();
  if (s && s.on) await save({ ...s, last: now }).catch((e) => console.error(`ara scene failed: touch: ${e.message}`));
}

// [SCENE: on | what] / [SCENE: off] / [SCENE] (status). `own` = his own top-level message this turn (depth 0, not bot-sent).
async function tag(arg, { own = false, now = Date.now() } = {}) {
  const [a, ...rest] = String(arg || '').split('|').map((x) => x.trim());
  const want = a.toLowerCase();
  if (!want || want === 'status') {
    const s = await active(now);
    return s ? `SCENE: ON since ${new Date(s.since).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })} ET (${s.what || 'a scene'}). Nothing you write is sent or run.` : 'SCENE: off.';
  }
  if (!own) return 'SCENE: not changed — only his own message starts or ends a scene.';
  if (/^(?:on|start|begin|yes)$/.test(want)) {
    await save({ on: true, since: now, last: now, what: rest.join(' | ').slice(0, 200) });
    return '✓ SCENE ON: until [SCENE: off] (or 45 quiet minutes), nothing you write is sent or run — no relays, notes or tasks — and your voice says your lines exactly as written.';
  }
  if (/^(?:off|end|stop|done|no)$/.test(want)) {
    await save({ on: false, since: 0, last: now, what: '' });
    return '✓ SCENE OFF: you are back to normal — tags and hand-offs run again.';
  }
  return 'SCENE: use [SCENE: on | what you are recording] or [SCENE: off].';
}

// Pure. While a scene is on (or this reply turns one on), every tag but [SCENE…] is taken out before it can run.
// `scan` = personaRuntime's scanTags (balanced brackets). Returns { text, blocked: [names], on, off }.
function filterReply(reply, sceneOn, scan) {
  const s = String(reply || '');
  const tags = scan(s);
  const sceneTags = tags.filter((t) => t.name === 'SCENE');
  const turnsOn = sceneTags.some((t) => /^\s*(?:on|start|begin|yes)\b/i.test(t.arg || ''));
  const turnsOff = sceneTags.some((t) => /^\s*(?:off|end|stop|done|no)\b/i.test(t.arg || ''));
  const holding = (sceneOn && !turnsOff) || turnsOn;
  if (!holding) return { text: s, blocked: [], on: turnsOn, off: turnsOff };
  let out = ''; let at = 0; const blocked = [];
  for (const t of tags) {
    if (t.name === 'SCENE') continue;
    out += s.slice(at, t.start); at = t.end; blocked.push(t.name);
  }
  out += s.slice(at);
  return { text: blocked.length ? out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : s, blocked, on: turnsOn, off: turnsOff };
}

const BLOCK = (s) => `[SCENE MODE IS ON — he is recording a scene with you (${s.what || 'a scene'}). Say exactly the lines he asks for, as written, acted naturally, and nothing else: no commentary, no "cool", no mood or drills, no updates. Pretend things are in motion when the scene calls for it, but nothing is real: no tag you write runs (the code drops them), so never write any except [SCENE: off] when he says the scene is over or he wants you back to normal.]`;
const TOOLS = ' - [SCENE: on | what he is recording] — when he says you two are recording / acting / doing a scene or a script and nothing should really be sent or done (judge what he means). While it is on, the code runs none of your tags, and your voice says your lines exactly as written. [SCENE: off] when he says the scene is done or to go back to normal; [SCENE] shows the state. Only on his own message.';

module.exports = { KEY, IDLE_MS, enabled, active, touch, tag, filterReply, BLOCK, TOOLS, _setDeps: (x) => { deps = x || {}; } };
