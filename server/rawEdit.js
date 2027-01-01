// R.O.G.U.E.'s raw-footage editor: he records, she edits. A Drive link (or an
// Instagram / TikTok / YouTube link) to his raw talking-head footage comes back
// as a finished 9:16 video:
//   1. the clean cut — Whisper word timestamps, one Claude call keeps the best
//      take of each line (the last full take of anything said twice), drops false
//      starts, stumbles and "let me redo that", and every stretch of dead air is
//      cut TAIL seconds (about 2 frames) after he stops talking
//   2. his style — [STYLE_LEARN: instagram handle or reel links] watches his past
//      edits (frames through the vision chain, pacing off the transcript) and keeps
//      a style profile (app_settings.rogue_style); [STYLE_NOTE: correction] adds to
//      it, and every edit follows it
//   3. motion graphics — word-by-word captions (clipLayout's ASS), punch-in zooms
//      on the lines that land, a hook up top and title cards where he names
//      something
//   4. batches — several links in one [RAW_EDIT] are edited two at a time and each
//      goes out as it finishes
//   Music: a song from the Drive folder MUSIC_FOLDER ("R.O.G.U.E. Music", or
//   app_settings.rogue_music_folder), picked by the plan to fit, mixed low under
//   his voice. No folder yet = no music, and the result says so.
//   5. on request, inside the same edit (`| part` in the tag, parseFx): `| join` makes
//      several takes one continuous shot (server/takeJoin.js), `| write: "words"` has
//      them handwritten on the video, stroke by stroke (server/handwriting.js), and
//      `| as is` leaves the footage whole: no cuts, captions or graphics of its own.
// Results reach him on Telegram from A.R.A. and land in his Drive.
// RAW_EDIT=off stops it. node server/scripts/test-raw-edit.js.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const { getSetting, setSetting } = require('./syncStore');

const W = 1080, H = 1920;
const TAIL = 0.08;      // kept after the last word: ~2 frames at 30fps
const LEAD = 0.06;      // kept before the first word
const GAP_CUT = 0.45;   // a pause longer than this inside a line is cut too
const ZOOM = 1.15;
const MAX_MIN = Number(process.env.RAW_EDIT_MAX_MIN || 20);
const PARALLEL = 2;
const JOIN_MIN = 6;       // minutes of takes one joined shot may hold
const STYLE_KEY = 'rogue_style';
// Named profiles (app_settings.rogue_style_<name>) sit beside his own default one.
// A name alone is only a profile when it's one of these or already saved, so a bare
// Instagram handle still works.
const KNOWN_PROFILES = ['tate'];
const profileSlug = (n) => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
const keyFor = (name) => (profileSlug(name) ? `${STYLE_KEY}_${profileSlug(name)}` : STYLE_KEY);
// "tate: link, link" / "tate | link" -> { name: 'tate', rest: 'link, link' }; no name -> { name: '', rest: arg }.
function splitProfile(arg) {
  const a = String(arg || '').trim();
  // A name is one to four short words ("tate", "gta energy", "my life a movie"), 30 characters at most.
  const m = !/^https?:/i.test(a) && a.match(/^([a-z][a-z0-9_-]*(?:[ \t]+[a-z0-9_-]+){0,3})\s*[:|]\s*([\s\S]*)$/i);
  if (m && m[1].length <= 30 && profileSlug(m[1]).length >= 2) return { name: profileSlug(m[1]), rest: m[2].trim() };
  if (KNOWN_PROFILES.includes(a.toLowerCase())) return { name: a.toLowerCase(), rest: '' };
  return { name: '', rest: a };
}

function enabled() { return String(process.env.RAW_EDIT || '').toLowerCase() !== 'off'; }

function run(args) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegPath, args);
    let err = '';
    ff.stderr.on('data', (c) => { err = (err + c).slice(-4000); });
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error(`ffmpeg ${code}: ${err.slice(-300)}`))));
  });
}

// --- the cut (pure) -------------------------------------------------------------

// Words -> lines: a new line after a sentence end or a pause over 0.7 s.
function lines(words) {
  const out = [];
  let cur = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i], prev = words[i - 1];
    if (cur.length && (/[.!?]$/.test(prev.word) || w.start - prev.end > 0.7)) { out.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) out.push(cur);
  return out.map((ws, id) => ({ id, start: ws[0].start, end: ws[ws.length - 1].end, text: ws.map((w) => w.word).join(' '), words: ws }));
}

// The plan's JSON, cleaned: ids that exist, in order. Nothing usable = keep everything.
function parsePlan(raw, count) {
  let o = null;
  const m = String(raw || '').match(/\{[\s\S]*\}/);
  try { o = m ? JSON.parse(m[0]) : null; } catch { o = null; }
  const ids = (a) => [...new Set((Array.isArray(a) ? a : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < count))].sort((x, y) => x - y);
  const keep = o ? ids(o.keep) : [];
  return {
    keep: keep.length ? keep : [...Array(count).keys()],
    zoom: o ? ids(o.zoom) : [],
    titles: (o && Array.isArray(o.titles) ? o.titles : []).map((t) => ({ id: Number(t.id), text: String(t.text || '').trim().slice(0, 40) })).filter((t) => keep.includes(t.id) && t.text).slice(0, 6),
    hook: String((o && o.hook) || '').replace(/["“”]/g, '').trim().slice(0, 70),
    left: String((o && o.left) || '').replace(/["“”]/g, '').trim().slice(0, 200),
    keywords: (o && Array.isArray(o.keywords) ? o.keywords : []).map((k) => String(k).trim()).filter((k) => k && !/\s/.test(k)).slice(0, 8),
    title: String((o && o.title) || '').trim().slice(0, 60),
    music: String((o && o.music) || '').trim(),
    planned: !!o,
    ...(o && Array.isArray(o.off) ? { off: o.off.map((x) => String(x).toLowerCase().trim()).filter((x) => OFFS[x]) } : {}),
  };
}

// Kept lines -> source segments, dead air cut: each line from just before its
// first word to TAIL after its last, split wherever he paused over GAP_CUT, and
// touching pieces merged. -> [{ start, end, zoom }]
function segments(ls, keep, zoom = []) {
  const keepSet = new Set(keep), zoomSet = new Set(zoom);
  const out = [];
  for (const l of ls) {
    if (!keepSet.has(l.id)) continue;
    let piece = null;
    for (let i = 0; i < l.words.length; i++) {
      const w = l.words[i];
      if (piece && w.start - l.words[i - 1].end > GAP_CUT) { out.push(piece); piece = null; }
      if (!piece) piece = { start: Math.max(0, w.start - LEAD), end: w.end + TAIL, zoom: zoomSet.has(l.id) };
      piece.end = w.end + TAIL;
    }
    if (piece) out.push(piece);
  }
  const merged = [];
  for (const s of out) {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end + 0.02 && s.zoom === last.zoom) last.end = Math.max(last.end, s.end);
    else if (last && s.start < last.end) merged.push({ ...s, start: last.end });
    else merged.push({ ...s });
  }
  return merged.filter((s) => s.end - s.start > 0.05);
}

// "No cuts": all of the footage, in pieces only where a punch-in starts or ends.
function allOfIt(ls, zoom, total) {
  const out = [], on = new Set(zoom); let at = 0;
  const put = (end, z) => { if (end - at > 0.05) { out.push({ start: at, end, zoom: z }); at = end; } };
  for (const l of ls) if (on.has(l.id)) { put(Math.min(total, l.start - LEAD), false); put(Math.min(total, l.end + TAIL), true); }
  put(total, false);
  if (out.length) out[out.length - 1].end = total;
  return out;
}

// Source time -> time in the cut video (null when that moment was cut).
function remap(t, segs) {
  let acc = 0;
  for (const s of segs) {
    if (t >= s.start && t <= s.end) return acc + (t - s.start);
    acc += s.end - s.start;
  }
  return null;
}
const cutLength = (segs) => segs.reduce((n, s) => n + (s.end - s.start), 0);

// The video filter: CFR, keep the segments, fill 9:16, punch-in on zoom lines.
function videoChain(segs, size) {
  const sel = segs.map((s) => `between(t,${s.start.toFixed(3)},${s.end.toFixed(3)})`).join('+');
  const fill = size && size.w > size.h
    ? `crop=ih*${W}/${H}:ih,scale=${W}:${H}` // landscape: the 9:16 middle
    : `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
  let acc = 0;
  const zr = [];
  for (const s of segs) { if (s.zoom) zr.push(`between(it,${acc.toFixed(3)},${(acc + s.end - s.start).toFixed(3)})`); acc += s.end - s.start; }
  const zoom = zr.length ? `,zoompan=z='if(${zr.join('+')},${ZOOM},1)':x='iw/2-(iw/zoom/2)':y='max(0,ih*0.45-(ih/zoom/2))':d=1:s=${W}x${H}:fps=30` : '';
  return `[0:v]fps=30,select='${sel}',setpts=N/30/TB,${fill},setsar=1${zoom}`;
}
function audioChain(segs) {
  const sel = segs.map((s) => `between(t,${s.start.toFixed(3)},${s.end.toFixed(3)})`).join('+');
  return `[0:a]aselect='${sel}',asetpts=N/SR/TB`;
}

// Title cards: an ASS style + events appended to clipLayout's caption file.
function titleAss(ass, titles) {
  if (!titles.length) return ass;
  const style = `Style: Title,Anton,92,&H00FFFFFF&,&H00FFFFFF&,&H00000000&,&HA0000000&,0,0,0,0,100,100,2,0,3,22,0,8,80,80,0,1`;
  const esc = (s) => String(s).replace(/[{}\\]/g, '').toUpperCase();
  const t = (x) => { const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), s = x % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
  const ev = titles.map((x) => `Dialogue: 2,${t(x.at)},${t(x.at + 2.2)},Title,,0,0,0,,{\\pos(${W / 2},620)\\fad(120,160)\\fscx80\\fscy80\\t(0,160,\\fscx100\\fscy100)}${esc(x.text)}`);
  return ass.replace(/(Style: Hook[^\n]*\n)/, `$1${style}\n`).replace(/\n*$/, '\n') + ev.join('\n') + '\n';
}

// --- joining takes and handwriting (on request) --------------------------------------

const HW = require('./handwriting');
const TJ = require('./takeJoin');

// The tag's parts, split at | but never inside quotation marks.
function splitParts(s) {
  const out = ['']; let q = false;
  for (const ch of String(s || '')) { if (/["“”]/.test(ch)) q = !q; if (ch === '|' && !q) out.push(''); else out[out.length - 1] += ch; }
  return q ? String(s || '').split('|') : out;
}
// "join, write: "a" at 2s; write: "b"" -> its orders, never split inside quotation marks.
const AS_LEAD = '(?:(?:please )?(?:leave|keep) )?(?:(?:it|them|everything(?: else)?|(?:the )?rest|the (?:rest|video|footage|clip|shot|takes?)(?: of (?:it|the (?:video|footage|clip|shot|takes)))?) )?(?:all )?(?:just |exactly )?as[- ]is\\b';
const ORDER_AHEAD = new RegExp(`\\s*[,;]\\s*(?:(?:and|then) )?(?=(?:write|hand-?writ(?:e|ing))\\s*[:=]|${AS_LEAD})`, 'i');
// "write "A" at 1s, write "B" at 3s", "… and write: "B"": after a first piece of handwriting the next one needs no colon.
const NEXT_WRITE = /\s*(?:[,;.]\s*(?:(?:and|then) )?|\b(?:and|then) )(?=(?:write|hand-?write)\s*(?:[:=]\s*)?\u0001)/i;
// The front of a write part: "write:", "write "…"", "handwritten:", "write in cursive on the screen: "…"", "add handwriting: "…"".
const WRITE_HEAD = /^\s*(?:(?:and|then|also|please|add|some) )*(?:write|hand-?writ(?:e|ing|ten))((?: (?:by hand|in (?:cursive|print|script)(?: letters)?|this|(?:the )?(?:words?|phrase)|(?:on|across|over) (?:it|(?:the )?(?:screen|video|footage|picture|frame))))*)\s*(?:[:=]\s*|(?=["“\u0001]|['‘](?:[^'‘’]|['’](?=[a-z]))+['’](?=[\s,.;]|$)))/i;
// 'write in purple "…"', 'write, big and white, "…"': how it looks, said before the words.
const LOOK_FIRST = new RegExp(`^(\\s*(?:(?:and|then|also|please)\\s+)*(?:hand-?)?write)\\s*,?\\s+((?:(?:in|with|and|,|letters|${Object.keys(HW.COLORS).join('|')}|tiny|small|big|large|huge)(?:\\s+|(?=,)))+)(["“][^"“”]*["”])`, 'i');
function splitOrders(p, writeOnly = false) {
  const hide = [], put = (q) => `\u0001${hide.push(q) - 1}\u0001`, bare = p.replace(/["“”][^"“”]*["“”]/g, put).replace(SINGLE, (_, a, q) => a + put(q));
  if (writeOnly) return bare.split(/\s*[,;]\s*(?=(?:write|hand-?write)\s*[:=]\s*\u0001)/i).map((x) => x.replace(/\u0001(\d+)\u0001/g, (_, n) => hide[n]));
  return bare.split(ORDER_AHEAD).flatMap((x) => (WRITE_HEAD.test(x) ? x.split(NEXT_WRITE) : [x])).map((x) => x.replace(/\u0001(\d+)\u0001/g, (_, n) => hide[n]));
}
// "style: tate, write: "Built" at 2s": the order is one wherever the comma puts it.
const WRITE_AFTER = /[,;]\s*(?:write|hand-?write)\s*[:=]\s*""/i;
// The parts that are orders to the editor, taken out of the notes. Only these forms
// count (a part that IS "join" / "one shot" / "as is", or starts "join:" / "write:"), so
// ordinary notes that use the words stay notes. count = how many links came with them.
// -> { join, writes, asIs, parts (as written, for a restart), rest (the notes) }
// "join" alone, with a colon or comma and how, "join them / the takes / together", or straight into the parts ("join top from 1, …").
// (JOIN_SAID: the same said in a whole sentence: "join them into one continuous shot", "merge both clips into one video".)
const JOIN_SAID = /^(?:please )?(?:(?:join|stitch|composite)(?= [^]*\b(?:one|single|together|order|up)\b)|(?:combine|merge)(?= [^]*\b(?:one|single|together)\b))(?: (?:these|them|the|both|all|of|two|three|four|five|six|\d|takes?|clips?|videos?|links?|recordings?|in|into|to|as|a|an|one|single|continuous|seamless|long|shot|piece|together|up|order|given|this|that|and|make|it|feel|look|like))+[.!]?$/i;
const JOIN = /^(?:(?:join|stitch|composite)(?:\s+(?:(?:the\s+(?:two|three|four|five|six)|these|them|the|both|all|two|three)(?:\s+(?:takes|clips|videos|links|recordings|two))?(?:\s+together)?|together))?|one (?:continuous |single )?shot|as one shot)\s*(?:[.!]|[:=,;]\s*([\s\S]*)|\s((?=(?:the )?(?:top|bottom|left|right|middle|box|side[- ]by[- ]side|split[- ]?screen)\b)[\s\S]*))?$/i;
// "as is", "leave the rest as is", "as is, no captions, no cuts".
const AS_START = new RegExp(`^${AS_LEAD}([\\s\\S]*)$`, 'i');
const AS_WORDS = /\b(?:and|or|with|no|without|any|nothing|else|changed|otherwise|please|captions?|cuts?|cutting|hooks?|music|titles?|cards?|zooms?|punch-?ins?|graphics|edits?|editing|changes?)\b/gi;
// After "as is" only what it means anyway may follow: "as is — no cuts, captions, hook or music".
function isAsIs(t) {
  const m = t.trim().match(AS_START);
  if (!m) return false;
  const tail = m[1].replace(/[\s,.;:!()–—-]+/g, ' ').trim().replace(/^(?:(?:and|so) )?(?:don['’]?t|do not) (?:add|change|touch|edit|do) (?:anything|a thing)(?: else)?(?: (?:to|on) it)?(?= |$)/i, '').trim(); // "as is, don't add anything"
  return !tail || (/^(?:(?:and |with )?(?:no|without)|nothing else|otherwise|please)\b/i.test(tail) && !/[^\s]/.test(tail.replace(AS_WORDS, '')));
}
// "join top …" with no colon is an order only when it is about takes and the frame: "join top creators as the hook" is a note.
const FRAME_WORDS = /\b(?:join|the|and|with|of|on|in|at|is|goes|from|take|clip|video|link|half|third|quarter|part|side|by|split|screen|frame|picture|top|bottom|left|right|middle|box|first|second|third|fourth|fifth|sixth|percent|s|secs?|seconds?|sound|audio|cent(?:er|re)|fill|cut|mute|silent|silence|no|none|off|only|all|both|one)\b/gi;
const aboutFrame = (t) => /\b(?:from|with) (?:the )?(?:take |clip |video |link |#)?(?:\d|first\b|second\b|third\b|fourth\b|fifth\b|sixth\b)/i.test(t) || !/[a-z]/i.test(t.replace(FRAME_WORDS, ''));
// "no captions, no music" said inside a write part is about the edit, not the pen: [the part without it, the notes].
const NOT_ON_IT = '(?:captions?|music|hooks?|zooms?|punch-?ins?|title cards?|titles?|cuts?)';
const NO_THIS = new RegExp(`[,;.]?\\s*(?:\\b(?:and|with|but)\\s+)?\\b((?:no|without(?: any)?)\\s+${NOT_ON_IT}(?:(?:\\s*,\\s*|\\s+)(?:(?:and|or)\\s+)?(?:no\\s+)?${NOT_ON_IT})*)\\b(?=\\s*(?:$|[,;.]|and\\b))`, 'gi');
// ", until 5s no captions": that is when there are none, not when the writing goes.
const UNTIL_NO = new RegExp(`(?<=(?:[,;]|\\.\\s|\\b(?:and|but|then))\\s*)((?:until|till|before|after|during|(?:for|in) the (?:first|last))\\s(?:(?!\\b(?:and|with|but|then)\\b|\\.\\s)[^,;])*?\\s(?:no|without(?: any)?)\\s+${NOT_ON_IT}[^,;]*)`, 'gi');
const SINGLE = /(^|[\s,:=])(['‘](?:[^'‘’]|['’](?=\p{L}))+['’])(?=[\s,.;]|$)/gu; // his words in single quotes, as handwriting.js reads them
const FEATURE = '(?:captions?|subtitles?|hooks?|zooms?|punch-?ins?|title cards?|titles?|music)';
const SOME = `${FEATURE}(?:(?:\\s*[,/&+]\\s*|\\s+)(?:(?:and|or|nor)\\s+)?(?:the\\s+)?${FEATURE})*`;
// What his notes leave out of a joined or handwritten edit. A part that says only that ("| no captions, no hook") is followed to
// the letter by code; anything longer ("no captions over his face", "leave the rest alone", "don't touch anything else but add a
// hook") is read by meaning, by the planning call that reads his notes anyway ("off" in its JSON); only when that call is down
// does the old word check decide. All of LOOK off = the footage is left alone, exactly like "as is".
const OFFS = { captions: '(?:captions?|subtitles?)', hook: 'hooks?', zooms: '(?:zooms?|punch-?ins?)', titles: 'title(?:s| cards?)?', music: 'music', cuts: '(?:cuts?|cutting)', sound: '(?:sound|audio|muted?|silent)(?! (?:effects?|fx)\\b)' };
const LOOK = ['captions', 'hook', 'zooms', 'titles', 'music', 'cuts'];
const offName = (k) => (k === 'titles' ? 'title cards' : k);
const MUTE = '(?:(?:no|without(?: any| the)?)\\s+(?:sound|audio|volume)(?:\\s+at\\s+all|\\s+(?:on|in)(?:\\s+it)?(?=\\s*(?:$|[,;.)|])))?|(?:the\\s+)?(?:sound|audio|volume)\\s*[:=]?\\s*(?:is\\s+)?(?:off|none|muted)|(?:turn|take|switch|cut|leave|keep)\\s+(?:(?:the|its|all|all the)\\s+)?(?:sound|audio|volume)\\s+(?:off|out)|(?:turn|take|switch)\\s+(?:off|out)\\s+(?:the\\s+|all\\s+(?:the\\s+)?)?(?:sound|audio|volume)|(?:remove|delete|kill|drop|strip|cut)\\s+(?:(?:the|its|all|all the)\\s+)?(?:sound|audio|volume)|mute(?:d|\\s+(?:it|this|everything)(?:\\s+all)?|\\s+(?:the|this)\\s+(?:whole\\s+|entire\\s+)?(?:sound|audio|volume|video|footage|clip|thing))?|(?:make|keep|leave)\\s+(?:it|(?:the|this)\\s+(?:whole\\s+|entire\\s+)?(?:video|footage|thing))\\s+(?:all\\s+)?(?:silent|muted)|silence\\s+(?:it|everything|the\\s+(?:whole\\s+|entire\\s+)?(?:video|footage|thing|original))|silent)(?:\\s+(?:please|altogether|completely))?';
const CAN_GO = `(?:${FEATURE}|cuts?|cutting|sound|audio)`;
const BARE_NO = new RegExp(`^\\s*(?:(?:(?:and|but)\\s+)?(?:(?:no|without)\\s+${CAN_GO}(?:\\s+(?:or|and no)\\s+${CAN_GO})*|${MUTE})\\s*(?:[,;.]\\s*|$))+$`, 'i');
// "as is, no sound", "no sound, as is": both are followed.
const withoutMute = (t) => t.replace(new RegExp(`(?:^|[\\s,;(–—-]+(?:(?:and|but|with)\\s+)?)${MUTE}(?=\\s*(?:$|[,;.)]|and\\b))[\\s,;.]*(?:and\\s+)?`, 'i'), ' ').trim();
const keepsSound = (t) => t.replace(/^([^]*?\bas[- ]is)[\s,;.(–—-]+([^]+)$/i, (all, a, b) => (SOUND_STAYS.test(b) ? a : all)).replace(/[\s,;.(–—-]+(?:(?:and|but|with)\s+)?(?<!\b(?:no|without|any)\s+(?:the\s+)?)(?:(?:the\s+)?sound\s+on|(?:keep(?:ing)?|leave|with)\s+(?:(?:the|his|my|all|its|original)\s+)*(?:sound|audio|voice)(?:\s+(?:on|in|as is))?)[\s).!]*$/i, ''); // "as is, keep his sound on": it is on anyway
const isAsIsMuted = (t) => { // "as is, no sound", "as is, no music or sound either"
  const x = withoutMute(t), m = AS_START.exec(t.trim()), tail = m && m[1].replace(/^[\s,;:.(–—-]+(?:(?:and|with)\s+)?|\s+(?:either|too|as well)(?=[\s.!)]*$)|[\s).!]+$/gi, '');
  return (x !== t.trim() && isAsIs(x)) || (!!tail && BARE_NO.test(tail) && new RegExp(`\\b${OFFS.sound}`, 'i').test(soundSaid(tail)));
};
// "turn the sound off", "remove the sound from take 1", "take two's audio only": in the join's own words, so it can follow them (or say why not).
const NTH = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6 }, A_TAKE = '(?:the\\s+)?(?:take\\s+|clip\\s+|video\\s+|link\\s+|#\\s*)?(\\d+)(?:st|nd|rd|th)?(?:\\s+(?:one|take|clip|video|link|recording))?(?!\\s*(?:s\\b|sec|min|word|line|half|[.:]\\d|\\d))';
const QUIET = "(?:no|without(?:\\s+the)?|remove|drop|cut|kill|lose|delete|strip|mute|silence|take\\s+(?:off|out)|turn\\s+off|switch\\s+off)", SOUND = '(?:the\\s+|all\\s+|all\\s+the\\s+)?(?:sound|audio)';
function asMute(t0, count = 0) {
  // "take 2 has wind noise so use take 1's sound": the reason, then the order. "take 2 has wind noise, mute it": that take.
  const t = !count ? t0 : t0.replace(/(\b(?:(?:take|clip|video)\s+(?:\d|one|two|three)|the\s+(?:first|second|third|last)(?:\s+(?:one|take|clip|video))?))\s+(?:is|has|was|sounds?|had)\b[^,;|]*?(?:\s*[,;]\s*|\s+)(?:(?:so|and|then)\s+)?(?:(?:just|please)\s+)*(?:mute|silence|kill)\s+(?:it|that(?:\s+one)?)\b/gi, 'mute $1')
    .replace(/\s+(?:so|because of that|that['’]s why)\s+(?=(?:(?:just|only|please|I|we|you|can|want|need|to|let['’]?s)\s+)*(?:use|mute|silence|keep|take|sound|kill|drop|turn|go|hear|play)\b)/gi, ', ');
  return t.replace(/\b(?:n?either)(?:\s+(?:one|of\s+(?:them|the\s+(?:takes|clips|videos)))|\s+(?:take|clip|video))?\b/gi, 'both').split(/([,;])/).map((x0) => {
    const x = /\b(?:sound|audio|volume|mute[ds]?|silent)\b/i.test(x0) ? x0.replace(/^(\s*)(?:and|but|then)\s+/i, '$1') : x0;
    if (new RegExp(`^\\s*${MUTE}[\\s.!]*$`, 'i').test(x)) return ' no sound';
    if (!count || !/\b(?:sounds?|audios?|voice|mute[ds]?|silen(?:ce|t)|hear)\b|^\s*(?:and\s+|but\s+)?(?:not|nothing\s+from|none\s+(?:from|of))\s/i.test(unquoted(x))) return x;
    const y = x.replace(/\b(?:number|no\.)\s*(?=\d\b)/gi, 'take ').replace(/\s+please\b/gi, '').replace(/\s+(?:(?:over|for|through|throughout|on|across|under|during)\s+(?:the\s+)?(?:whole|entire|full|all(?:\s+of)?)|(?:over|across)\s+both)(?:\s+(?:the|it|of them|takes|clips|videos|thing|video|shot|clip|way(?:\s+through)?|time|edit))*(?=[\s.!]*$)/i, '').replace(/\bthe\s+last(?:\s+(?:one|take|clip|video|link|recording))?\b/gi, `take ${count}`).replace(new RegExp(`\\b(${Object.keys(NTH).filter((n) => /st$|nd$|rd$|th$/.test(n)).join('|')})(?=\\s+(?:one|take|clip|video|link|recording)\\b)`, 'gi'), (_, n) => NTH[n.toLowerCase()])
      .replace(new RegExp(`\\b(take|clip|video|link|from|on|of|in|mute|silence)\\s+(the\\s+)?(${Object.keys(NTH).join('|')})\\b(?=\\s+(?:one|take|clip|video|link|recording|only|sound|audio|voice|is|muted|silent|has|stays)\\b|['’]s|\\s*(?:$|[.!]))`, 'gi'), (_, a, b, n) => `${a} ${b || ''}${NTH[n.toLowerCase()]}`).replace(/\b(\d+)\s+(?:one|take|clip|video|link|recording)\b/gi, '$1');
    let m;
    if (new RegExp(`^\\s*(?:(?:${QUIET}|take|turn|switch)\\s+(?:${SOUND}\\s+(?:from|on|of|off|out\\s+of|off\\s+(?:of|on))\\s+)(?:both|all|everything)(?:\\s+of\\s+(?:it|them))?(?:\\s+(?:the\\s+)?(?:takes|clips|videos|links))?|${QUIET}\\s+(?:${SOUND}\\s+(?:from|on|of|off)\\s+)?(?:both|all|everything|every\\s+(?:take|clip|video))(?:\\s+of\\s+(?:it|them))?(?:\\s+(?:the\\s+)?(?:takes|clips|videos|links))?|(?:no\\s+)?${SOUND}\\s+(?:off\\s+)?(?:on|from|for|in)\\s+both(?<=\\b(?:no|off)\\b[^]*)(?:\\s+(?:of\\s+them|(?:the\\s+)?(?:takes|clips|videos|links)))?|(?:totally|completely|fully|all)\\s+silent|mute\\s+it\\s+all)[\\s.!]*$`, 'i').test(y)) return ' no sound';
    if (new RegExp(`^\\s*(?:(?:keep|use|leave)\\s+)?(?:${SOUND}|original\\s+(?:sound|audio))\\s+(?:on|from|of|in)\\s+(?:both|all)(?:\\s+of\\s+(?:it|them))?(?:\\s+(?:the\\s+)?(?:takes|clips|videos|links))?[\\s.!]*$`, 'i').test(y)) return ' sound from both';
    if (/^\s*(?:(?:keep|use|leave|with)\s+)?(?:both|all)(?:\s+(?:of\s+)?the)?\s+(?:sounds?|audios?)(?:\s+(?:together|on|in|playing|going))*[\s.!]*$/i.test(y)) return ' sound from both';
    if ((m = new RegExp(`^\\s*(?:take|strip|turn|cut|switch)\\s+${SOUND}\\s+(?:off|out)(?:\\s+(?:of|on|in|for|from))?\\s+${A_TAKE}[\\s.!]*$`, 'i').exec(y))) return ` mute ${m[1]}`;
    if ((m = new RegExp(`^\\s*${QUIET}\\s+${SOUND}\\s+(?:from|on|of|in)\\s+${A_TAKE}[\\s.!]*$`, 'i').exec(y)) || (m = new RegExp(`^\\s*${QUIET}\\s+${A_TAKE}(?:['’]s\\s+(?:sound|audio))?[\\s.!]*$`, 'i').exec(y))) return ` mute ${m[1]}`;
    if ((m = new RegExp(`^\\s*${A_TAKE}\\s+(?:(?:is|stays?|goes|should\\s+be)\\s+)?(?:muted?|silent|has\\s+no\\s+(?:sound|audio)|without\\s+(?:sound|audio))[\\s.!]*$`, 'i').exec(y))) return ` mute ${m[1]}`;
    if ((m = new RegExp(`^\\s*(?:(?:he|she|i|we|let|me|him|us|only|just|wants?|need|to|should|please)\\s+)*hear\\s+(?:(?:him|her|me|us|it|(?:his|my|her)\\s+voice)\\s+(?:from|in|on)\\s+)?${A_TAKE}(?:\\s+only)?[\\s.!]*$`, 'i').exec(y))) return ` sound from ${m[1]}`;
    if ((m = new RegExp(`^\\s*(?:(?:only|just|use|keep|take|play|have|with|and|hear|that['’]s|go|give|me|us|(?:I|we|he|she)(?:\\s+(?:only|just))?\\s+(?:wants?|needs?|like)|to|please)\\s+)*(?:(?:the|his|my|her|all)\\s+)*(?:sound|audio|voice|talking)\\s+(?:only\\s+)?(?:from|of|on|in)\\s+${A_TAKE}(?:\\s+only)?[\\s.!]*$`, 'i').exec(y))) return ` sound from ${m[1]}`;
    if (count === 2 && (m = new RegExp(`^\\s*(?:(?:and|but)\\s+)?(?:not|nothing\\s+from|none\\s+(?:from|of))\\s+${A_TAKE}[\\s.!]*$`, 'i').exec(y))) return ` mute ${m[1]}`;
    if ((m = new RegExp(`^\\s*(?:(?:only|just|use|keep)\\s+)*${A_TAKE}(?:['’]s)?\\s+(?:sound|audio|voice)(?:\\s+(?:only|on))?[\\s.!]*$`, 'i').exec(y))) return ` sound from ${m[1]}`;
    return y;
  }).join('').trim();
}
// A word about one take's sound: nothing but the join can do it, so it is followed there or sent back.
// Said of the sound of the takes in words the join can't follow ("let me hear the left one", "the talking on video 2 is what we want").
const ABOUT_SOUND = /\b(?:sounds?|audio|volume|mute[ds]?|hear|silent|silence|(?:the|his|my) talking)\b/i, WHOSE = /\b(?:other|second|third|last|left|right|top|bottom|first|(?:take|clip|video|link|from|on|of|in|the|mute|silence)\s+#?\d)\b(?!\s*(?:s|secs?|seconds?)\b)|\b(?:both|everything|each|every|either|all)\b|\b(?!(?:the|this|that|whole|entire|full|final|original|same|each|every)\b)[a-z]+\s+(?:clip|take|video|one)['’]s\s+(?:sound|audio|voice)\b/i;
// "his voice from the top video", "use the top video for the voice": the voice of one of the takes is its sound too.
const VOICE_OF = /\bvoice\b[^]*\b(?:from|on|of|in)\s+(?:the\s+)?(?:top|bottom|left|right|other)\b|\b(?:top|bottom|left|right|first|second|third|last|other)\s+(?:one|take|clip|video|link|recording)\b(?:['’]s|\s+for)?\s+(?:(?:the|his|my)\s+)?voice\b/i;
// "the sound should come from the keyboard one": a take named by what is in it; which number that is, is never guessed.
const THAT_SOUND = /\b(?:that|this)\s+(?:one(?:['’]?s)?\s+|take['’]s\s+|clip['’]s\s+)?(?:sound|audio|voice)\b|\b(?:sound|audio|voice)\b[^,;|]*\bwhere\s+(?:I|he|she|we)\b|\b(?:one|take|clip|video|\d)\b[^,;|]*\bhas\s+the\s+(?:good|better|best|right|real|clean)\s+(?:sound|audio)\b/i; // "I'm talking in the third one, use that sound"
const NAMED_TAKE = /(?:\b(?:sounds?|audio|voice|(?:the|his|my) talking)\b[^]*\b(?:from|on|of|in|off)\s+|\b(?:hear|mute|silence)\s+(?:(?:him|her|me|it)\s+(?:from|in|on)\s+)?)the\s+(?:(?!(?:whole|entire|full|joined|finished|final|original|same|first|second|third|last)\b)[a-z]+(?:\s+[a-z]+)?\s+(?:one|take|clip|video|recording|link)\b|(?:one|take|clip|video|recording)\s+(?:where|with|that)\b)/i;
// "sound on", "original audio", "don't touch the audio", "with my voice still on it": the sound stays as it is anyway.
const SOUND_STAYS = /^\s*(?:(?:and|but|please|just|only)\s+)*(?:(?:the|his|my)\s+voice\s+and\s+the\s+[a-z]+\s+(?:sounds?|noises?)|(?:the|his|my)\s+(?:sound|audio|voice)(?<=\b(?:just|only)\s+(?:the|his|my)\s+\w+)(?:\s+(?:of|on|from|in)\s+(?:the|his|my)\s+(?:whole\s+|original\s+)?(?:video|footage|recording))?|(?:don['’]?t|do not|never)\s+(?:touch|change|edit|alter|mess with|mute|cut|lose|drop)\s+(?:off\s+)?(?:(?:the|his|my|any)\s+)*(?:sound|audio|voice|volume|it|anything|any)|no\s+changes?\s+to\s+(?:the|his|my)\s+(?:sound|audio|voice)|(?:(?:keep(?:ing)?|leave|with)\s+)?(?:(?:the|his|my|its|all)\s+)*(?:original|natural|normal|own|real)\s+(?:sound|audio|voice)(?:\s+(?:still|stays?|on|in|as is|only))*|(?:(?:keep(?:ing)?|leave|with)\s+)?(?:(?:the|his|my|its|all)\s+)*(?:sound|audio|voice)\s+(?:still\s+)?(?:normal|stays?(?:\s+(?:on|in|as is|normal|the same))?|from\s+(?:both|all)|on(?:\s+it)?|in(?:\s+it)?|as is|alone|untouched|unchanged|the same))[\s.!)]*$/i;
const PICTURE = /\b(?:when|whenever|while|as|where|every time|each time)\b[^,;|]*\b(?:voice|sound|audio|talking)\b/i; // "zoom in when his voice gets loud in the last clip": a moment, not an order about the sound
// "take 2 is just typing sounds" says what is in it; "on the second clip too" is all of them.
const TELLS_ONLY = (x) => !/\b(?:use|keep only|no|not|never|mute[ds]?|silent|silence|off|only)\b/i.test(x) && (/^\s*(?:the\s+)?(?:(?:take|clip|video)\s+)?\d\s+(?:is|has|was)\b(?!.*\b(?:good|better|best|right|real|clean)\b)/i.test(x) || /\b(?:too|as well|also)\b/i.test(x));
const unheard = (t) => unquoted(t).split(/[,;|]/).find((x) => !TELLS_ONLY(x) && ((ABOUT_SOUND.test(x) && WHOSE.test(x)) || VOICE_OF.test(x) || NAMED_TAKE.test(x) || THAT_SOUND.test(x)) && !SOUND_STAYS.test(x) && (!PICTURE.test(x) || THAT_SOUND.test(x) || NAMED_TAKE.test(x)) && !(/\b(?:both|all|each|every|everything)\b/i.test(x) && !/\b(?:no|not|never|none|without|mute[ds]?|silent|silence|off|out|only|remove|drop|kill|lose|strip|cut|first|second|third|last|other|left|right|top|bottom|\d)\b/i.test(x)) && !BARE_NO.test(x) && !/^\s*sound from (?:both|all)\s*$/i.test(x) && !/\b(?:music|songs?|beat|effects?|fx|captions?|hook)\b|\bsecs?\b|\bseconds\b|\bfirst (?!one\b|take\b|clip\b|video\b|link\b|recording\b)[a-z]/i.test(x));
const TAKE_SOUND = new RegExp(`\\b(?:sound|audio|voice)\\b[^,;|]*\\b(?:from|on|of|in)\\s+(?:${A_TAKE}|(?:the\\s+)?(?:take|clip|video|link|recording)\\s+\\d)|\\b(?:mute|silence|only)\\s+(?:the\\s+)?(?:(?:take|clip|video|link)\\s+)?\\d(?![\\d.:]|\\s*(?:s|secs?|seconds?|min)\\b)|\\b(?:take|clip|video|link)\\s+\\d+(?:['’]s)?\\s+(?:sound|audio|voice|(?:is\\s+)?(?:muted|silent))`, 'i');
// The planning call is down: the plain ways of saying "leave it alone", less whatever he still names.
const ALONE = /\b(?:leave|leaving|keep)\s+(?:all\s+)?(?:it|them|everything(?: else)?|(?:of\s+)?the\s+(?:rest|others?|video|footage|clip|takes?))(?:\s+of\s+\S+(?:\s+\S+)?)?\s+(?:all\s+|just\s+|exactly\s+)?(?:alone|untouched|unchanged|whole|the same|(?:as|how|the way)\s+(?:(?:it|they)(?:\s+(?:is|are|was|were)|['’]s)|(?:I|he|we)\s+(?:shot|filmed|recorded|made)\s+it)|as[- ]is)\b|\b(?:don['’]?t|do not|never)\s+(?:touch|change|edit|alter)\s+(?:anything|the rest|it(?=\s*(?:$|[,.;|]))|the (?:video|footage|clip))|\b(?:(?:change )?nothing else(?=\s*(?:$|[,.;|]|changed\b|done\b|on it\b))|no (?:other )?(?:changes?|edits?)(?=\s*(?:$|[,.;|]))|(?:everything(?: else)?|(?:all )?the rest)\s+(?:stays?\s+)?(?:untouched|unchanged|alone|the same|(?:as|how|the way)\s+(?:it\s+is|(?:I|he|we)\s+(?:shot|filmed|recorded|made)\s+it))|otherwise (?:untouched|unchanged))\b|(?:^|[|,;])\s*as[- ]is(?=\s*(?:$|[|,;]))/i;
const unquoted = (notes) => String(notes || '').replace(/["“”][^"“”]*["“”]/g, '""').replace(SINGLE, (_, a) => `${a}""`); // words for the screen are not orders
const soundSaid = (t) => t.replace(new RegExp(`\\b${MUTE}(?![\\w-])(?! (?:effects?|fx)\\b)`, 'gi'), 'no sound'); // "cut the sound" is not about cuts
const bareOff = (notes) => { const said = soundSaid(unquoted(notes).split('|').filter((x) => BARE_NO.test(x)).join(' ')); return Object.keys(OFFS).filter((k) => new RegExp(`\\b${OFFS[k]}\\b`, 'i').test(said)); };
const A_WHILE = /\b(?:until|till|before|after|during|while|when|once|for the (?:first|last)|(?:at|near) the (?:very )?(?:start|end|beginning))\b|\d/i; // "no sound for the first second" is not no sound
const wordOff = (notes) => {
  const t = unquoted(notes), said = t.split('|').filter((x) => !new RegExp(`^\\s*(?:for|at|until|till|once|when|while|after|before|during)\\b`, 'i').test(x)).flatMap((x) => x.split(/[,;]/).reduce((l, c) => (/^\s*(?:no|without|and|or)\b/i.test(c) && l.length && !A_WHILE.test(c) ? [...l.slice(0, -1), `${l[l.length - 1]},${c}`] : [...l, c]), [])).filter((c) => !A_WHILE.test(c)).join('|');
  const no = (k) => new RegExp(`\\b(?:no|without(?: any)?|skip(?: the)?|leave off(?: the)?)\\s+(?:[a-z]+(?:,? or(?: no)?|,? and no|, no)\\s+)*${OFFS[k]}`, 'i').test(said);
  return Object.keys(OFFS).filter((k) => no(k) || (LOOK.includes(k) && ALONE.test(t) && !new RegExp(`\\b${OFFS[k]}\\b`, 'i').test(t)));
};
const leftOff = (notes, read) => [...new Set([...bareOff(notes), ...(Array.isArray(read) ? read : wordOff(notes))])];
const EDIT_WORD = '(?:(?:please|put|keep|use|make|add|have|show|the|his|my|a|small|big|large|huge|white|black|gold|yellow|red|blue|green|pink|purple|orange|silver|gr[ae]y)\\s+)*(?:captions?|hook|titles?|title cards?|music|song|zooms?)\\b';
const EDIT_OFF = `(?:(?:no|without(?: any)?|don['’]?t [a-z]+(?: in| on)?(?: the| any| a)?|do not [a-z]+(?: the| any| a)?|(?:turn|lower|raise|fade|duck|bring) (?:off |down |up |in |out )?(?:the |his )?)\\s*${FEATURE}\\b|(?:the )?${SOME} off\\b)`;
const EDIT_DO = `(?:(?:please|also)\\s+)*(?:(?:cut|trim|crop|zoom|punch|speed|slow (?:it |the video )?down|no (?:jump )?cuts?|(?:the )?(?:video|clip|reel) (?:should |must |can |has to )?(?:end|start|begin|stop)s?|mute|skip|highlight (?!it\\b|this\\b)|(?:underline|colou?r) (?:the )?(?:numbers?|names?|dates?|prices?|phrases?|important|key|main)|(?:lose|chop|ditch)(?! (?:it|them)\\b)|tighten|shorten|take out)\\b|(?:remove|delete|drop|start|open|end|begin) (?:the (?!words?\\b|writing\\b|handwriting\\b|text\\b|very\\b)|with\\b)|(?:open|end) on\\b|(?:start|begin) on (?!["\u0001])|${EDIT_OFF})`;
// Something else on the screen ("subtitles at the bottom", "move the captions to the top", "highlight captions in yellow"): that
// clause is about it, never about the writing. Where the writing is only placed by it ("at the top, above the captions",
// "so it doesn't cover the captions") it still is about the writing. One rule by what the clause is about, not a list of sayings.
// "lower third with the pen showing", "lower third with gold ink": that is where the writing goes, not a graphic.
const PEN_NEXT = `(?!\\s+with\\s+(?:(?:a|an|the|his|my)\\s+)?(?:(?:${Object.keys(HW.COLORS).join('|')}|tiny|small|big|large|huge|nice|real)\\s+(?:and\\s+)?)*(?:pen|ink|marker|letters|hand)\\b|\\s+with\\s+(?:${Object.keys(HW.COLORS).join('|')}|small|big|large|huge)\\s+text\\s*(?:$|[,;.]))`;
const ON_SCREEN = `(?:(?:closed\\s+)?captions?|web\\s?site|url|phone\\s+number|headline|price|address|e-?mail|tagline|slogan|lyrics|what\\s+(?:he|she|I)\\s+says?|(?:his|her|my)\\s+words|key\\s?words?|bars|price\\s+tag|(?:his|her|my|the)\\s+(?:name|face|handle)|lower\\s+third(?=\\s+with)${PEN_NEXT}|QR\\s+code|photos?|timer|countdown|(?:important|key|main)\\s+(?:words?|phrases?|numbers?|lines?)|sound|audio|music|songs?|zooms?|subtitles?|subs|hooks?|title\\s+cards?|logo|watermark|stickers?|emojis?|progress\\s+bar|banner|background|arrows?|circles?|highlight(?=\\s+(?:on|behind|over|under|around)\\b)|border|outline|box|filter|(?:colou?r\\s+)?grad(?:e|ing)|fad(?:e|es|ing)\\s+(?:to|from)\\s+(?:black|white)|black[- ]and[- ]white|b&w)`;
const LEADS = '(?:word[- ]by[- ]word|please|put|keep|use|make|add|have|show|move|place|set|raise|lower|highlight|leave|turn|bring|shift|drop|remove|hide|the|his|my|your|our|a|an|all|any|some|big|bigger|small|smaller|large|larger|huge|bold|white|black|gold|yellow|red|blue|green|pink|purple|orange|silver|gr[ae]y)';
const PLACED_BY = '(?:above|below|beneath|under(?:neath)?|over|beside|by|near|to|around|between|behind|past|against|opposite|inside|within|along(?:side)?|across|of|from|(?<!\\b(?:turn|turning|switch|take|leave|shut|cut|get|move|bring)\\s+(?:\\w+\\s+){0,2})off|on|onto|like|matching|match(?:es)?|as|than|after|before|until|till|when|while|where|once|if|during|through|instead\\s+of|replac(?:e|es|ing)|cover(?:s|ing)?|hit(?:s|ting)?|touch(?:es|ing)?|block(?:s|ing)?|cross(?:es|ing)?|overlap(?:s|ping)?|clear\\s+of|miss(?:es|ing)?|avoid(?:s|ing)?|follow(?:s|ing)?|in(?=\\s+(?:the|his|my|a|an)\\b))';
// Between the placing word and the thing, any few words that describe it ("over the dark background", "after the opening hook"); not a time or a place of the writing's own.
const DESCRIBES = "(?:(?!(?:it|them|this|that|screen|video|footage|picture|frame|top|bottom|middle|cent(?:er|re)(?:ed)?|start|beginning|end|and|with|but|then|also|plus|for|third|half|seconds?|secs?|letters?|lettering|writing|handwriting|pen|ink|on|in|at|under(?:neath)?|over|above|below|behind|beside|from|until|till|after|before|while|when)\\b)[a-z'’-]+\\s+){0,4}";
const PLACED = `(?:\\b${PLACED_BY}\\s+${DESCRIBES}|\\b(?:above|below|beneath|under(?:neath)?|beside|near|behind|between|like|matching|clear\\s+of)\\s+(?:the|his|my)\\s+(?:top|bottom|upper|lower|middle)\\s+)`;
// "subtitle style at the bottom" says how the writing looks; "the subtitle style" is the subtitles'.
const AS_A_STYLE = "(?!(?:caption|subtitle|banner|sticker|logo|title\\s+card)(?:[- ]styled?|-like)\\b(?<!\\b(?:the|his|my|your)\\s+[\\w -]{0,22}))";
const OTHER = new RegExp(`(?<!${PLACED}|\\b${LEADS}\\s+)(?:\\b${LEADS}\\s+)*(?<!\\w)${AS_A_STYLE}${ON_SCREEN}(?![\\w-])`, 'i');
// Keeping the WRITING out of its way ("so it doesn't cover the white captions", "clear of the captions at the bottom"): that place and
// colour are the thing's. Only when it is said of the writing: "hide the captions until 5s" and "the captions must not cover the logo" are notes.
const KEEP_IT = "(?:(?:keep|keeping|stay|staying|put|leave)\\s+(?:it\\s+)?)", NOT_TO = "(?:(?:so|and)\\s+)?(?:(?:it|that|they)\\s+)?(?:don['’]?t|do(?:es)?\\s*n['’o]?t|won['’]?t|can['’]?t|will\\s+not|must\\s+not|not|never|without)\\s+(?:to\\s+)?";
const AVOID = `(?<!\\b${ON_SCREEN}\\b(?:(?!\\b(?:and|but|then)\\b)[^,;]){0,40})\\b(?:${NOT_TO}(?:cover(?:ing)?|hid(?:e|ing)|hit(?:ting)?|touch(?:ing)?|block(?:ing)?|cross(?:ing)?|overlap(?:ping)?|go(?:ing)?\\s+over)|${KEEP_IT}?(?:clear\\s+of|away\\s+from|out\\s+of\\s+the\\s+way\\s+of)|(?:keep|keeping|stay|staying|put)\\s+(?:it\\s+)?off|avoid(?:ing|s)?|on\\s+top\\s+of)\\s+(?:(?:the|his|my)\\s+(?:top|bottom|upper|lower|middle)\\s+|${DESCRIBES})${ON_SCREEN}(?![\\w-])(?:(?<!\\b(?:face|head))\\s+(?:at|in|on|near)\\s+the\\s+(?:very\\s+)?(?:top|bottom|middle))?`;
// Where the thing is while the writing is there, when the thing has gone, and where the writing is NOT: none of it is the writing's own place or end.
const THE_THING = `(?:while|as|when|where|since|because)\\s+${DESCRIBES}${ON_SCREEN}\\s+(?:is|are|go(?:es)?|stays?|sits?|moves?|comes?)\\s+(?:(?:at|in|on|to|near)\\s+)?(?:the\\s+)?(?:very\\s+)?(?:top|bottom|middle)`;
const THING_GONE = `(?:once|when|after)\\s+${DESCRIBES}${ON_SCREEN}\\s+(?:(?:is|are|has|have)\\s+)?(?:gone|ends?|ended|ending|done|over(?!\\s+(?:\\d|about|around|an?\\b|one|two|three|four|five|six|seven|eight|nine|ten|half))|finish(?:es|ed)?|stops?|stopped|disappears?|fades?(?:\\s+out)?|leaves?|goes(?:\\s+away)?)`;
// "white with a black outline at 3s", "with a circle around it for 4s": how the writing should look (not something the pen does, so a note), and only that: its time and place stay its own.
const ITS_LOOK = `(?<!\\b${ON_SCREEN}\\b(?:(?!\\b(?:and|but|then)\\b)[^,;]){0,40})(?:\\bwith\\s+(?:(?:an?|the|some)\\s+)?(?:(?!(?:and|pen|ink|marker|letters?|writing|handwriting|on|in|at|over|under|behind|above|below|around|for|until|from|to|by)\\b)[a-z]+\\s+){0,3}?(?:outlines?|borders?|box|circle|arrows?|background|edges?|frame)(?:\\s+(?:around|behind|under|over|beside|next\\s+to|on|pointing\\s+(?:at|to))\\s+(?:it|them|this|(?:the|his)\\s+(?:words?|text|writing)))?(?![\\w-])(?!\\s+(?:for|on|around|behind|over|under|of|to|in)\\s+${DESCRIBES}${ON_SCREEN}(?![\\w-]))|\\band\\s+(?:an?|some)\\s+(?:(?!(?:on|in|at|over|under|for|until|from|to)\\b)[a-z]+\\s+){0,3}?(?:outlines?|borders?|box|circle|arrows?|background|edges?|frame)\\s+(?:around|behind|under|over|beside|next\\s+to|on|pointing\\s+(?:at|to))\\s+(?:it|them|this|(?:the|his)\\s+(?:words?|text|writing))(?![\\w-]))`;
// "not too big", "not in red": what the writing is not.
// "keep the bottom clear", "stay off the bottom", "anywhere but the top", "the bottom is taken": where the writing does not go.
const UNTIL_TURN = '(?:(?!\\b(?:and|but|then|so)\\b)[^,;])*', THE_PLACE = '(?:the\\s+)?(?:very\\s+)?(?:top|bottom|middle)(?:\\s+(?:part|half|third|edge))?';
const KEPT_CLEAR = `(?:(?:keep|leave)\\s+${THE_PLACE}\\s+(?:clear|free|empty|open|alone|clean)|(?:(?:stay|staying|keep|keeping|leave|put)\\s+(?:it\\s+)?)?(?:away\\s+from|off(?:\\s+of)?|out\\s+of|clear\\s+of)\\s+${THE_PLACE}|nothing\\s+(?:at|in|on)\\s+${THE_PLACE}|avoid(?:ing)?\\s+${THE_PLACE}|(?:anywhere|anything|everywhere)\\s+(?:but|except)\\s+(?:(?:at|in|on|for)\\s+)?${THE_PLACE}|(?:leave|save|make|keep)\\s+(?:some\\s+|the\\s+)?(?:room|space)\\s+(?:at|in|on)\\s+${THE_PLACE}|(?:the\\s+)?(?:top|bottom|middle)\\s+(?:is|['’]s)\\s+(?:for|taken|busy|where|full|used|already))${UNTIL_TURN}`;
// "on his black shirt", "over the white wall", "next to a red car": the colour is that thing's, not the pen's.
const A_THING = new RegExp(`(?<!\\b(?:like|as|third(?:\\s+with)?)\\s+)\\b(?:(?:with|on|over|across|above|below|under|behind|beside|by|near|next\\s+to|in\\s+front\\s+of)\\s+)?(?:his|her|my|the|our|their|a|an|that|this)\\s+(?:(?:${Object.keys(HW.COLORS).join('|')}|tiny|small|big|large|huge)\\s+(?:and\\s+)?)+([a-z]{3,})\\b`, 'gi');
const THING_IS = new RegExp(`\\b(?:his|her|my|the|our|their|that|this)\\s+([a-z]{3,})(?:\\s+(?:behind|around|next\\s+to|under)\\s+\\w+)?\\s+(?:is|are|was)\\s+(?:all\\s+|so\\s+|very\\s+)?(?:${Object.keys(HW.COLORS).join('|')}|tiny|small|big|large|huge)\\b`, 'gi');
const noPen = (w) => { try { return HW.parseWrite(`"x" ${w}`).ignored.length > 0 && !/^(?:letters?|lettering|pen|ink|marker|chalk|print|cursive|script|font|hand|brush|strokes?|lines?|bold|caps|capitals?|one)$/i.test(w); } catch { return false; } };
const NOT_SO = `(?:but\\s+)?\\b(?:not|nothing)\\s+(?:(?:too|so|that|very|super|in|an?)\\s+)*(?:${Object.keys(HW.COLORS).join('|')}|tiny|small|big|large|huge|thick|thin)\\b`;
const NOT_THERE = '(?:but\\s+)?not\\s+(?:(?:at|on|in|near)\\s+)?(?:the\\s+)?(?:very\\s+)?(?:top|bottom|middle)(?:\\s+(?:where|because|as)\\b(?:(?!\\b(?:and|but|then)\\b)[^,;])*)?';
const ADJ = `(?:${Object.keys(HW.COLORS).join('|')}|small|big|large|huge)`, PLACE = '(?:top|bottom|middle|upper|lower)';
const WRITING = '(?:(?:the|his|my)\\s+)?(?:hand-?)?writing\\b';
const SMALL = new RegExp(`^(?:${HW.SMALL})[,;.]?$`, 'i');
// A piece for the pen without the words at its end that tell the pen nothing: where those begin.
function penEnds(c, back, soFar) {
  if (c.length > 800) return c.length;
  // Only words the pen itself left over, and the small ones between them: "4 seconds" and "no pen" tell it something even where that changes nothing.
  const read = (x) => { try { const r = HW.parseWrite(back(`${soFar}${x}`.replace(/^\s*write:\s*/, ''))); return { n: r.ignored.length, same: JSON.stringify({ ...r, ignored: 0, left: 0 }) }; } catch { return null; } };
  let now = read(c), end = c.length;
  for (let m; now && (m = /^([^]*?)(\s*)([^\s\u0001]+)\s*$/.exec(c.slice(0, end))); ) {
    const less = read(m[1]);
    if (!less || less.same !== now.same || !(less.n < now.n || SMALL.test(m[3]))) break;
    now = less; end = m[1].length;
  }
  return end;
}
// A clause about something else on the screen: only the words in front that are plainly the pen's ("gold, at the top …") are the
// pen's, up to the first one it doesn't know; the clause is a note from there on. -> where that is (0: none of it is the pen's)
function penHead(c, upTo, back, soFar, first) {
  const words = first ? /\u0001\d+\u0001/.exec(c) : null, quote = words ? words.index + words[0].length : 0;
  let from = quote + (JOINERS.exec(c.slice(quote)) || [''])[0].length;
  if (!quote && new RegExp(`^(?:${EDIT_WORD}|${EDIT_DO})`, 'i').test(c.slice(from))) return 0;
  from += (/^(?:please\s+)?(?:put|keep|make|place|have|write|show|move|set|position|draw)\s+(?:it|this|(?:the|his|my)\s+(?:hand-?)?(?:writing|words?))\s+/i.exec(c.slice(from)) || [''])[0].length; // "make it gold"
  const left = (x) => { try { return HW.parseWrite(back(`${soFar}${x}`.replace(/^\s*write:\s*/, ''))).ignored.length; } catch { return Infinity; } };
  const base = left(c.slice(0, from)); let at = from;
  for (const m of c.slice(from, Math.min(upTo, from + 400)).matchAll(/\S+/g)) { const e = from + m.index + m[0].length; if (left(c.slice(0, e)) <= base) at = e; }
  let mine = c.slice(from, at);
  const next = c.slice(at).trim();
  const hook = /^for\s+(?:the\s+|his\s+|my\s+|a\s+)?(?:hook|title)/i.test(next) && (first || new RegExp(`\\b${PLACE}\\b`, 'i').test(mine)); // "at the top for the hook": the writing is the hook
  if (hook) { /* all of it is the pen's */ } else if (/^for\b/i.test(next)) mine = mine.replace(new RegExp(`(?:(?:^|[\\s,])(?:(?:at|in|on|near)\\s+)?(?:the\\s+)?(?:${PLACE}|${ADJ}))+\\s*$`, 'i'), ''); // "gold for the hook"
  else if (at < upTo && c.slice(at, upTo).trim()) { if (/^[a-z]/i.test(next) && !/^(?:so|and|but|with|while|when|because|then|plus|also)\b/i.test(next)) mine = mine.replace(new RegExp(`(?:(?:^|\\s)(?:(?:a|the|in)\\s+)?${ADJ})+\\s*$`, 'i'), ''); } // "black box behind the captions"
  else mine = mine.replace(new RegExp(`(?:(?:^|\\s)${ADJ}\\s+(?:text|and|&))+\\s*$`, 'i'), '').replace(new RegExp(`(?<!\\b(?:at|in|on|near|the|very)\\s*)(?:^|\\s)${PLACE}\\s*$`, 'i'), ''); // "bottom captions in white"
  return mine.trim() ? from + mine.length : quote;
}
const JOINERS = /^(?:\s|[,;.(+&/–—]|-(?=\s)|\b(?:and|with|but|then|also|plus)\b(?=\s))+/i;
// "white text for the subtitles", "big font on the captions", "black bar behind the captions", "until 9s captions off": the whole clause is theirs.
const ON_TEXT = "(?:(?:closed\\s+)?captions?|subtitles?|subs|hooks?|title\\s+cards?|key\\s?words?)", LOOKS = '(?:text|fonts?|letters?|lettering|words?|phrases?|numbers?|colou?rs?|sizes?|outlines?|highlights?|shadows?)';
const THEIRS = [new RegExp(`\\b${LOOKS}\\b[^]*\\b(?:on|in|into|inside|to|for)\\s+(?:(?:the|his|my)\\s+)?${ON_TEXT}(?![\\w’'-])(?!\\s+(?:style|font|area|spot|place|position|colou?r))`, 'i'),
  new RegExp(`^(?:(?:an?|the|put|add|use|with)\\s+)*(?:${ADJ}\\s+)+(?!(?:${HW.SMALL}|${ADJ}|${PLACE}|and|with|but|underlined|bold|slowly|neatly|letters?|lettering|words?|text|writing|handwriting|print|cursive|pen|ink|next|right|just|high|low|up|down|straight|directly|close)\\b)[a-z]+\\s+(?:on|behind|over|under|around|in|for|to)\\s+${DESCRIBES}${ON_SCREEN}(?![\\w-])`, 'i'),
  { test: (x) => /^(?:(?:until|till|before|after|during)\s+|(?:for|in)\s+the\s+(?:first|last)\s+)[^a-z]*\d/i.test(x) && OTHER.test(x) }];
THEIRS.push(/^(?:(?:because|since|as|cause)\s+)?(?:they(?:['’]re|\s+(?:are|were|already|have))|there(?:['’]s|\s+(?:is|are))\s+already|(?:it|that)(?:['’]s|\s+(?:is|was|has))\s+already|(?:the|this|my|his)\s+(?:video|clip|footage|reel|original|recording)\s+(?:(?:already|really)\s+)?(?:has|have|comes|got|shows)|(?:we|he|I)\s+already|already)\b/i); // "no captions, they're already burned in at the bottom"
const isTheirs = (x) => !/\b(?:hand-?)?writing\b|^(?:make|put|keep|write) (?:it|this)\b/i.test(x) && THEIRS.some((r) => r.test(x));
const tellsPen = (x) => { try { const a = HW.parseWrite('"x"'), b = HW.parseWrite(`"x" ${x}`); return JSON.stringify({ ...a, ignored: [] }) !== JSON.stringify({ ...b, ignored: [] }); } catch { return true; } };
// What a piece tells the pen: its start, end, place, colour, size, how long.
function tells(x) { try { const r = HW.parseWrite(x); return [r.at != null || r.cue || r.last != null ? 'start' : '', r.until != null || r.hold != null || r.gone != null ? 'end' : '', r.y || r.x != null ? 'place' : '', r.color ? 'colour' : '', r.size !== 1 ? 'size' : '', r.over != null ? 'over' : ''].filter(Boolean); } catch { return []; } }
// "lower third with gold", "… with cursive writing", "… with no pen": everything after "with" is the pen's, so the third is where it writes.
const thirdIsPlace = (t) => t.replace(/\b(in|at|on|across|near)\s+the\s+lower\s+third(?=\s+with\b)/gi, '$1 the bottom third').replace(/\blower\s+third(?=(\s+with\s+)([^,;]+))/gi, (all, _, x) => { try { return HW.parseWrite(`"x" ${x}`).ignored.length && !(/\b(?:pen|ink|marker|handwriting|letters)\b/i.test(x) && !OTHER.test(x)) && !new RegExp(`^(?:the\\s+)?${FEATURE}\\s+(?:off|on)\\s*$`, 'i').test(x) ? all : 'bottom third'; } catch { return all; } });
// 'his name "Tarell Burrus" at 2s', '"$497" the price, gold', '"Stop scrolling" for the hook at 1s': what the words are, said right beside them.
const A_LABEL = '(?:(?:his|her|my|the|our|a|an|this|that)\\s+)?(?:(?:full|first|last|business|company|brand|shop|new|old|sale|phone|big)\\s+)?(?:names?|prices?|price\\s+tag|web\\s?site|url|link|number|headline|address|e-?mail|handle|tagline|slogan|motto|quote|verse|date|city|title(?:\\s+card)?)';
const LABEL_BEFORE = new RegExp(`^(\\s*(?:write:)?\\s*)(?:${A_LABEL}|(?:the|his|my|a)\\s+(?:hook|captions?|subtitle|phrase|line|sign|joke|punch\\s?line))\\s*(?:[:,]|\\bis\\b|\\bas\\b)?\\s*(?=\u0001)`, 'i');
const LABEL_AFTER = new RegExp(`^(\\s*(?:write:)?\\s*\u0001\\d+\u0001)\\s*(?:\\(\\s*${A_LABEL}\\s*\\)|,?\\s*(?:that['’]s|which\\s+is)\\s+${A_LABEL}|\\s+(?!as\\s+(?:\\w+\\s+)?title)(?:(?:as|for)\\s+)?${A_LABEL}|\\s(?:as|for)\\s+(?:the|his|my|a)\\s+hook(?=\\s+(?:at|from|on)\\b))(?=\\s*(?:$|[,;.]|\\b(?:at|in|on|from|for|until|over|with|and|gold|white|black|red|big|small)\\b))(?!\\s+(?:is|goes|stays)\\b)`, 'i');
// 'write his name, "Tarell Burrus", at 2s' without the colon.
const LABEL_FIRST = new RegExp(`^(\\s*(?:(?:and|then|also|please)\\s+)*(?:hand-?)?write)\\s+${A_LABEL}\\s*[,:]?\\s*(["“])`, 'i');
function penAndNotes(t) {
  const said = [], hide = [], put = (q) => `\u0001${hide.push(q) - 1}\u0001`, back = (x) => x.replace(/\u0001(\d+)\u0001/g, (_, n) => hide[n]);
  let bare = t.replace(/["“”][^"“”]*["“”]/g, put).replace(SINGLE, (_, a, q) => a + put(q)).replace(UNTIL_NO, (_, n) => { said.push(back(n).trim()); return ''; }).replace(NO_THIS, (_, n) => { said.push(n); return ''; });
  bare = thirdIsPlace(bare.replace(LABEL_BEFORE, '$1').replace(LABEL_AFTER, '$1'));
  // "big gold for the hook at 1s", said in one breath with the words: the writing is the hook, and all of it is the pen's.
  bare = bare.replace(/^((?:\s*write:)?\s*\u0001\d+\u0001[^,;]*?)\s+(for\s+(?:the|his|my|a)\s+(?:hook|title))\b(?!\s+(?:cards?|text|font)\b)/i, (_, a, x) => { said.push(x); return a; });
  const theirs = (x) => { const y = x.trim(); if (!y || !isTheirs(y)) return x; said.push(back(y)); return ' '; };
  bare = bare.replace(/(?<=[,;]\s*|\.\s+|[,;][^,;\u0001]*\s(?:and|with|but|then)\s+)(?!(?:and|with|but|then)\s)[^,;\s\u0001](?:(?!\s(?:and|but|then)\s|\.\s)[^,;\u0001])*/gi, (x) => (!new RegExp(`^(?:(?:an?|the|put|add|use)\\s+)*(?:${ADJ}\\s+)*${LOOKS}\\b`, 'i').test(x) ? x : theirs(x))) // "white text with a black outline for the captions"
    .replace(/(?<=[,;]\s*|\.\s+|[,;][^,;\u0001]*\s(?:and|with|but|then)\s+)(?!(?:and|with|but|then)\s)[^,;\s\u0001](?:(?!\s(?:and|with|but|then)\s|\.\s)[^,;\u0001])*/gi, theirs);
  // "just that on top of the original": over the video, not at the top of it.
  bare = bare.replace(/(?:\b(?:just|only)\s+(?:that|this|it|the\s+(?:words?|writing))\s+(?:going\s+)?)?\bon\s+top\s+of\s+(?:(?:(?:the|his|my)\s+)?original\b(?:\s+(?:video|footage|clip|recording|one|reel))?|everything(?:\s+else)?\b)|\b(?:just|only)\s+(?:that|this|it|the\s+(?:words?|writing))\s+on\s+top\s+of\s+(?:the|his|my)\s+(?:video|footage|clip|recording|reel)\b/gi, (x) => { said.push(back(x).trim()); return ' '; });
  bare = bare.replace(new RegExp(`\\b(?:${THE_THING}|${THING_GONE}|${NOT_THERE}|${KEPT_CLEAR}|(?:he|she|I)(?:['’]s|['’]m|\\s+is|\\s+am)?\\s+wearing\\s+${UNTIL_TURN}|${NOT_SO}|(?:lower|higher|bigger|smaller|larger)\\s+than\\s+${DESCRIBES}${ON_SCREEN})\\b|${AVOID}|${ITS_LOOK}`, 'gi'), (all) => { said.push(back(all).trim()); return ' '; });
  bare = bare.replace(THING_IS, (all, thing) => { if (!noPen(thing) || new RegExp(`^${ON_SCREEN}$`, 'i').test(thing)) return all; said.push(back(all)); return ' '; }).replace(A_THING, (all, thing) => { if (!noPen(thing) || new RegExp(`^${ON_SCREEN}$`, 'i').test(thing)) return all; said.push(back(all)); return ' '; });
  // "above the yellow captions": the yellow is the captions', not the pen's.
  bare = bare.replace(new RegExp(`\\b${PLACED_BY}\\s+((?:(?:the|his|my)\\s+(?:top|bottom|upper|lower|middle)\\s+)|${DESCRIBES})${ON_SCREEN}(?![\\w-])`, 'gi'), (all, how) => { if (!how || /^(?:as|like)\b/i.test(all) || !tellsPen(how)) return all; // "like a big gold banner" is how the writing looks
    said.push(back(all)); return ''; });
  // "captions: bottom, gold": whose the gold is, is never guessed.
  const listed = (c, after) => { const x = /^[^:=]*[:=]\s*(?!(?:off|none|no|on|yes)\b)\S/i.test(c) && after.find((y) => !OTHER.test(y) && tellsPen(back(y))) || (new RegExp(`\\b${ON_SCREEN}\\s+(?:(?:at|on|in)\\s+the\\s+)?(?:${ADJ}|${PLACE})$`, 'i').test(c) && new RegExp(`^[,;]\\s*(?:and\\s+)?(?:${ADJ}|${PLACE})\\s*$`, 'i').test(after[0] || '') && !tells(`"x" ${after[0].replace(/^[,;\s]+/, '')}`).some((k) => tells(back(pen.join('')).replace(/^\s*write:\s*/, '')).includes(k)) && after[0]); /* "captions big, yellow" */ if (x) throw new Error(`write: "${back(`${c}${x}`).replace(/^[\s,;.]+/, '').slice(0, 60)}": is that for the writing or not? Give it a part of its own, e.g. write: "Built" at 2s, gold | captions: bottom`); };
  // Two pieces of words in one part: which time and place is whose is never guessed.
  if (/\u0001\d+\u0001[^]*?(?:[,;&+]|\band|\bthen)\s*\u0001\d+\u0001/i.test(bare)) throw new Error('write: one piece of words in each part, e.g. write: "Built" at 2s | write: "By hand" at 4s');
  // After the words, a stretch between commas that tells the pen nothing ("keep it dark") is a note for the edit. One with a number in it stays: "50%, 30%".
  const [first, ...more] = bare.split(new RegExp(`(?=[,;]|\\.\\s)|(?<!\\bblack)(?=\\.?\\s+(?:and|with|but|then|plus)\\s+(?:${EDIT_WORD}|${EDIT_DO}))|(?=\\.\\s+(?:${EDIT_WORD}|${EDIT_DO}))|(?<!\\b(?:for|${PLACED_BY}|${LEADS})(?:\\s+the)?)(?=\\s${EDIT_OFF})|(?=\\s+(?:and|with|then|but|so)\\s+(?:please\\s+)?(?:(?:put|make|keep|have|place|set|write|move|leave)\\s+)?${WRITING}\\s+\\S)|(?=\\s+so\\s+(?:put|make|place|write|move)\\s+(?:it|this)\\s+\\S)|(?=\\s+so\\s+(?:it|this)\\s+(?:can\\s+)?(?:fits?|goes?|sits?)\\s+\\S)|(?<!\\bblack|\\b(?:line|aligned|level|flush|match)|\\bbetween\\b[^,;]{0,40}|${ON_SCREEN})(?!(?<=\\b${PLACE})\\s+and\\s+(?:the\\s+)?${PLACE}\\b)(?=\\s+(?:and|with|but|then|plus)\\s+[^,;\u0001]{0,60}?(?<!\\w)${ON_SCREEN}(?![\\w-]))`, 'i'));
  // "at 1s and leave the rest alone": what the pen has no use for is never lost, it is a note.
  const toPen = (c) => {
    let end = penEnds(c, back, pen.join('')); end += (/^[^]*\d\S*/.exec(c.slice(end)) || [''])[0].length; // a number in it stays with the pen, and is named
    const tail = c.slice(end).replace(JOINERS, '').replace(/(?:[\s,;.]|\b(?:and|with|but|then|also|plus|so)\s*$)+$/i, '').trim();
    const words = (tail.match(/[\p{L}'’]{2,}/gu) || []).length;
    const note = !!tail && !/\bfad/i.test(tail) && (words > 1 || new RegExp(`^${MUTE}$`, 'i').test(tail)) && !tellsPen(back(tail)) && HW.parseWrite(back(`"x" ${tail}`)).ignored.length > 0;
    pen.push(note ? c.slice(0, end) : c); if (note) said.push(back(tail));
    return note;
  };
  const pen = []; let their = false; // their: the clause before was about something else, so "make them gold" is too
  for (const [i, c0] of [first, ...more].entries()) {
    let c = c0;
    const o = OTHER.exec(c);
    if (o) { // "at 1s captions at the bottom", "leave room at the bottom for the captions"
      const at = penHead(c, o.index, back, pen.join(''), !i);
      if (at) toPen(c.slice(0, at));
      c = c.slice(at).replace(JOINERS, '').trim(); said.push(back(c)); their = true; listed(c, more.slice(i)); continue;
    }
    const x = c.replace(/^\s*[,;.]?\s*(?:(?:and|with|but|then|also|plus)\s+)*/i, '').trim();
    let nothing = new RegExp(`^(?:${EDIT_WORD}|${EDIT_DO})`, 'i').test(x); // "captions at the bottom" doesn't move the writing, nor does "cut the first 3 seconds" say when it goes
    // "gold, hook at the top, from 0 to 3s, white": said right after something else's clause, what the pen was already told is the other's.
    if (i && !nothing && their) { const has = tells(back(pen.join('')).replace(/^\s*write:\s*/, '')); if (tells(`"x" ${back(x)}`).some((k) => has.includes(k))) { said.push(back(x)); continue; } }
    if (!i) { toPen(c); continue; }
    if (!nothing && /[a-z]{3}/i.test(x) && !/\d/.test(x.replace(/\u0001\d+\u0001/g, '')) && pen.join('').includes('\u0001')) {
      try { const a = HW.parseWrite('"x"'), b = HW.parseWrite(`"x" ${back(x)}`); nothing = b.ignored.length > 0 && JSON.stringify({ ...a, ignored: [] }) === JSON.stringify({ ...b, ignored: [] }); } catch { /* the pen's own error, said below */ }
    }
    if (!nothing && their && /^(?:(?:make|keep|put|have|turn|show)\s+)?(?:them|they|those|these|their)\b/i.test(x)) nothing = true;
    else their = nothing && new RegExp(`^${EDIT_WORD}`, 'i').test(x);
    if (nothing) said.push(back(x)); else toPen(c);
  }
  return [back(pen.join('')).trim(), said.map((x) => (/\(/.test(x) ? x : x.replace(/\)[.\s]*$/, '')))];
}
const ABOUT_TAKES = /^(?:\s|[/,:%'’-]|\d|\b(?:use|play|put|start|show|with|in|the|take|clip|video|link|one|first|second|third|last|then|before|after|order|reversed?|swap(?:ped)?|them|and|to|top|bottom|left|right|corner|small|box|picture|pip|over|on|split|screen|side|by|stack(?:ed)?|half|halves|equal|from|sound|audio|voice|his|only|of|lower|mute|s)\b)+$/i;
// Does the join read parts of a picture in it? ("side by side, keep it dark")
const framed = (how, count) => { try { return TJ.parseJoin(how, count).parts.length > 0; } catch { return false; } };
// "join the two clips together" with three links: which two is never guessed.
function howMany(t, count) {
  const m = /\b(both|two|three|four|five|six)\b/i.exec(t), n = m && { both: 2, two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1].toLowerCase()];
  if (n && n !== count) throw new Error(`"${t.trim().slice(0, 80)}": ${count} links were given, and a join makes one shot of all of them; give only the links it is made of`);
}
const plainJoin = (t) => { const m = JOIN.exec(t); return !!m && (!m[2] || aboutFrame(t)); }; // "join top creators" is not
// What the editor reads is the saved parts, not the tag: they must say the same thing, or the receipt and the video would differ.
function parseFx(notes, count = 1) {
  const o = readFx(notes, count);
  if (!o.parts.length) return o;
  const same = (x) => JSON.stringify([x.asIs, x.join && [x.join.mode, x.join.parts, x.join.sound, x.join.cut, x.join.fill], x.writes.map((w) => ({ ...w, ignored: 0, left: 0 }))]);
  let again = null; try { again = readFx(o.parts.join(' | '), count); } catch { /* not the same */ }
  if (!again || same(again) !== same(o)) throw new Error(`"${String(notes).trim().slice(0, 80)}": that can be read two ways; put each thing in a part of its own, e.g. | join | sound from 1 | write: "Built" at 2s | no captions`);
  return o;
}
function readFx(notes, count) {
  const o = { join: null, writes: [], asIs: false, parts: [], rest: '' };
  const rest = [], beside = []; // beside: notes said next to the words of a write part
  // Orders run together with commas ("join, write: …") are still separate orders.
  const parts = splitParts(notes).map((p) => p.replace(LABEL_FIRST, '$1: $2').replace(LOOK_FIRST, (_, w, how, words) => `${w} ${words}, ${how.replace(/[\s,]+$/, '').replace(/^[\s,]+/, '')}`)).flatMap((p) => (/^\s*(?:join|composite|stitch|one (?:continuous |single )?shot|as one shot|as[- ]is|write|hand-?writ(?:e|ing))\s*(?:[:=,;."“]|$)/i.test(p) || WRITE_HEAD.test(p) ? splitOrders(p) : WRITE_AFTER.test(p.replace(/["“”][^"“”]*["“”]/g, '""')) ? splitOrders(p, true).flatMap((x, i) => (i || JOIN.test(x.trim()) ? splitOrders(x) : [x])) : [p]));
  let how = null; // what the join is told, from its own part and from any part beside it that is only about the join
  for (const part of parts) {
    let t = part.trim(), m; if (isAsIs(keepsSound(t))) t = keepsSound(t);
    const bare = t.replace(/["“”][^"“”]*["“”]/g, '""').replace(SINGLE, (_, a) => `${a}""`);
    // "join them as is", "join and leave the rest alone": the join, and what is said after it.
    const more = count > 1 && /^(?:join|stitch|composite|combine|merge|one|as one)\b/i.test(t) && (new RegExp(`^([^|,;:=]*?)\\s+(?:(?:and|but|then)\\s+)?(${AS_LEAD}[^]*)$`, 'i').exec(t) || /^([^|,;:=]*?)\s+(?:(?:and|but|then|with)\s+|(?=without\b))([^]*)$/i.exec(t));
    if (more && (plainJoin(more[1]) || JOIN_SAID.test(more[1])) && (isAsIs(more[2]) || isAsIsMuted(more[2]) || new RegExp(`^(?:${ALONE.source})`, 'i').test(more[2]) || (!framed(more[1].replace(/^\S+\s+/, ''), count) && (BARE_NO.test(more[2]) || ABOUT_SOUND.test(unquoted(more[2]).split(/[,;.]|\band\b/)[0]))))) { t = more[1]; if (isAsIs(more[2])) o.asIs = true; else if (isAsIsMuted(more[2])) { o.asIs = true; rest.push('no sound'); } else rest.push(more[2]); }
    const said = count > 1 && /^([^,;:=|]*?)(?:\s*[,;]\s*|\s+(?=as[- ]is\b))([^]+)$/i.exec(t); // "join them into one shot, leave the rest alone", "join them as is, sound from 2"
    if (said && (JOIN_SAID.test(said[1]) || (/^as/i.test(said[2]) && plainJoin(said[1])))) {
      const nums = (said[1].match(/\d+/g) || []).map(Number); howMany(said[1], count);
      if (!nums.length || nums.join() === Array.from({ length: count }, (_, i) => i + 1).join()) { t = 'join'; if (isAsIs(said[2])) o.asIs = true; else if (isAsIsMuted(said[2])) { o.asIs = true; rest.push('no sound'); } else rest.push(said[2]); }
    }
    if (count > 1 && JOIN_SAID.test(t)) {
      const nums = (t.match(/\d+/g) || []).map(Number);
      if (nums.length && nums.join() !== Array.from({ length: count }, (_, i) => i + 1).join()) throw new Error(`"${t.slice(0, 80)}": one shot is made of every link given (${count}), in the order of the links. Give only the links it is made of, in the order you want, and write just | join`);
      howMany(t, count); t = 'join';
    }
    if ((m = t.match(JOIN)) && (!m[2] || aboutFrame(t) || /\b(?:top|left)\b[\s\S]*\b(?:bottom|right)\b/i.test(m[2]) || framed(m[2], count)) && (count > 1 || /^join(?:\s+(?:them|these|the takes|together))?\s*[.!]?$|^join\b[^a-z]*(?:top|bottom|left|right|middle|box|side[- ]by[- ]side|cut)\b/i.test(t))) { // one link and "one shot", or "join: the newsletter…", is only a note
      if (how) throw new Error('two join parts in one edit; put everything in one');
      if (count < 2) throw new Error('join needs two or more different links: the takes to make into one shot');
      if (count > TJ.MAX_TAKES) throw new Error(`one shot can join ${TJ.MAX_TAKES} takes at most; ${count} links were given`);
      howMany(t.split(/[:=,;]/)[0], count);
      // "one shot, captions at the bottom": what is said of the captions is not about the takes.
      const bits = (m[1] || m[2] || '').split(/[,;]/);
      const ofATake = (x) => /^\s*(?:and\s+)?(?:an?\s+|the\s+)?box\s+\d/i.test(x) || /\b(?:from|of|with)\s+(?:the\s+)?(?:(?:take|clip|video|link)\s+|#\s*)?(?:\d+(?!\s*(?:s\b|sec|min|to\b|[-–:.%\d]))|(?:first|second|third|fourth|fifth|sixth)\b(?!\s+(?:word|line|half|part|minute|\d)))/i.test(x); // "box 5 5 40 40 from 2": a part of the picture, never a note
      const aside = (x) => { if (!x.trim() || ofATake(x) || (BARE_NO.test(x) && bits.some(isAsIs)) || ABOUT_SOUND.test(x) || !(OTHER.test(x) || new RegExp(`^\\s*(?:and\\s+)?${EDIT_WORD}`, 'i').test(x))) return false; try { return !!TJ.parseJoin(x, count).extra; } catch { return true; } };
      rest.push(...bits.filter(aside).map((x) => x.replace(/^\s*and\s+/i, '').trim()));
      how = [asMute(bits.filter((x) => !aside(x)).join(','), count)];
    } else if ((m = t.match(WRITE_HEAD))
      && (/["“”'‘]/.test(t.slice(m[0].length)) || /^write\s*[:=]/i.test(t)) // "handwriting: clean captions" is a note
      && ((/^\S+[^"“”]*[:=]/.test(bare) && !/\b(?:this|words?|phrase)\b/i.test(m[1])) || /^(?:(?:and|then|also|please|add|some) )*hand|\bat \d/i.test(bare) || !/""\s*(?:as|for|in|on) (?:the |a |his |my )?(?:hook|titles?|title cards?|captions?|cover|description)\b/i.test(bare))) { // write "Day one" as the hook: a note
      const style = (/\bin (print|script|cursive)\b/i.exec(m[1]) || [])[1];
      const [pen, said] = penAndNotes(`write: ${t.slice(m[0].length)}${style ? `, ${style}` : ''}`);
      if (o.writes.length >= HW.MAX_WRITES) throw new Error(`${HW.MAX_WRITES} pieces of handwriting in one video at most`);
      o.writes.push(HW.parseWrite(pen.replace(/^write: /, ''))); o.parts.push(pen);
      // "… at 1s as is": an order wherever it is said. With something he still wants beside it ("as is, but keep the captions") it is read by meaning.
      for (const x of said) { const muted = isAsIsMuted(x); if ((muted || isAsIs(x)) && said.every((y) => y === x || BARE_NO.test(y))) { o.asIs = true; if (muted) beside.push('no sound'); } else beside.push(x); }
    } else if (isAsIs(t)) o.asIs = true;
    else if (isAsIsMuted(t)) { o.asIs = true; rest.push('no sound'); }
    else rest.push(part);
  }
  if (how) {
    // "join | cut", "join | sound from 1", "join | top from 1, bottom from 2": the same as after the colon.
    for (let part of rest.slice()) {
      const k = part; part = asMute(/\b(?:sound|audio|voice|mute|silence)\b/i.test(part) ? part.replace(/([^\s])\.\s+(?=\S)|\s+[-–—]\s+/g, '$1, ') : part, count).replace(new RegExp(`^([^]*?)(?:^|[\\s,;]+)(?:(?:and|but)\\s+)?(${AS_LEAD}[\\s.!]*)$`, 'i'), (_, a, b) => (a ? `${a}, ${b}` : b)); // "sound from 2 as is"
      let j = null;
      try { j = TJ.parseJoin(part, count); } catch (e) { if (/\b(?:top|bottom|left|right|middle)(?: half| third| quarter| part| side)?(?: \d{1,2} ?%?)? from (?:take |clip |video |link |#)?\d\b(?!\s*(?:s\b|sec|min|to\b|[-–:.%]))/i.test(part)) throw e; /* meant for the join, and wrong; a time ("from 2s") is only a note */ }
      if (!j && /^\s*(?:from\s+)?(?:take|clip|video|link|#)?\s*\d\s+(?:at|from|starts?\s+at)\s+\d+(?:\.\d+)?\s*(?:s|secs?|seconds?)[\s.!]*$/i.test(part)) TJ.parseJoin(/^\s*from/i.test(part) ? part : `from ${part.trim()}`, count); // "from 2 at 3s" alone: which part of the picture is never guessed
      // A part that is only about which take goes where, whose sound or which first, and that no join can follow: never made another way.
      if (!j && part.trim() && ABOUT_TAKES.test(part) && /\d|\b(?:reversed?|swap|split|side|stack(?:ed)?|picture in picture|pip|corner|halves)\b/i.test(part)) TJ.parseJoin(part, count);
      if (/[,;]/.test(part) && !(j && (!j.extra || isAsIs(j.extra)))) { // "sound from 2, hook at the top", "mute 2, captions on, leave the rest as is"
        const bits = part.split(/\s*[,;]\s*/).filter(Boolean), isSound = (x) => { try { const q = TJ.parseJoin(x, count); return !q.extra && typeof q.sound === 'number'; } catch { return false; } };
        const ours = bits.filter(isSound), other = bits.filter((x) => !isSound(x));
        if (ours.length && !other.some((x) => /^(?:for|until|till|at|from|after|before|only)\b[^]*\d/i.test(x))) {
          if (other.some(isAsIs) && other.every((x) => isAsIs(x) || BARE_NO.test(x))) { how.push(ours.join(', ')); rest.splice(rest.indexOf(k), 1); o.asIs = true; continue; } // "sound from 2, no captions, as is"
          how.push(ours.join(', ')); rest[rest.indexOf(k)] = other.join(', ');
          part = other.join(', '); try { j = TJ.parseJoin(part, count); } catch { continue; }
          if (!(j.parts.length || j.cut || j.fill || j.sound === 'none')) continue;
          rest[rest.indexOf(part)] = k; part = `${ours.join(', ')}, ${part}`; how.pop(); j = TJ.parseJoin(part, count);
        }
      }
      const whole = j && isAsIs(j.extra); // "sound from 2, as is": both are orders
      // "top from 1, bottom from 2, no captions": the join's and the edit's side by side, both are followed (a colon says the same).
      const both = j && j.extra && (j.parts.length || typeof j.sound === 'number' || ((j.cut || j.fill || j.sound === 'none') && j.extra.split(', ').every((x) => BARE_NO.test(x) || ALONE.test(x) || OTHER.test(x) || new RegExp(`^${EDIT_WORD}`, 'i').test(x))));
      if (j && part.trim() && (!j.extra || whole || both)) { how.push(whole ? part.split(/[,;\n]+|\band\b/i).map((x) => x.trim()).filter((x) => x && !isAsIs(x) && !isAsIs(`as is, ${x}`)).join(', ') : part.trim()); rest.splice(rest.indexOf(k), 1); if (whole && j.cut) rest.push('no captions, no hook, no zooms, no title cards, no music'); /* "cut the pauses, leave the rest as is" */ else if (whole) o.asIs = true; }
    }
    // "gold, sound from 2" in the writing's part: whose sound it is, is the join's.
    for (const b of beside.slice()) { let j = null; try { j = TJ.parseJoin(asMute(b, count), count); } catch { /* a note */ } if (j && !j.extra && !j.parts.length && !j.cut && !j.fill && !j.after && j.sound !== 'all') { how.push(asMute(b, count)); beside.splice(beside.indexOf(b), 1); } }
    const all = how.filter(Boolean).join(', ');
    o.join = TJ.parseJoin(all, count);
    let own = all;
    if (o.join.extra) { // the notes among them go to the notes, and only there
      const not = new Set(o.join.extra.split(', ').map((x) => x.toLowerCase())), only = all.split(/[,;\n]+|\band\b/i).map((x) => x.trim()).filter((x) => x && !not.has(x.toLowerCase())).join(', ');
      try { const q = TJ.parseJoin(only, count); if (!q.extra && q.mode === o.join.mode && q.sound === o.join.sound && q.cut === o.join.cut && q.fill === o.join.fill && JSON.stringify(q.parts) === JSON.stringify(o.join.parts)) { o.join = { ...q, extra: o.join.extra }; own = only; } } catch { /* as he wrote it */ }
    }
    if (isAsIs(o.join.extra)) { o.asIs = true; o.join.extra = ''; } // "join: as is"
    if (o.join.extra) rest.push(o.join.extra);
    for (const x of [...rest, ...beside]) { // whose sound, and not followed above: never just a note
      const y = asMute(unquoted(x), count), bit = y.split(/[,;]/).find((z) => TAKE_SOUND.test(z) && !PICTURE.test(z) && !TELLS_ONLY(z));
      if (bit) { TJ.parseJoin(bit, count); throw new Error(`join: "${bit.trim().slice(0, 80)}": say whose sound in the join itself: sound from 1, ${count === 2 ? 'mute 1, ' : ''}or sound none`); }
      const un = unheard(y); if (un) throw new Error(`join: "${un.trim().slice(0, 80)}": say whose sound plainly: sound from 1, ${count === 2 ? 'mute 1, ' : ''}sound none, or nothing for all of it`);
    }
    o.parts.unshift(own ? `join: ${own}` : 'join');
  }
  if (o.asIs) o.parts.push('as is');
  if (!o.join && !o.writes.length) return { ...o, asIs: false, parts: [], rest: String(notes || '').trim() }; // an ordinary edit: its notes untouched
  if (o.asIs && o.join && o.join.cut) throw new Error('"as is" and "cut" pull against each other: leave one out');
  // Beside "as is" nothing reads the notes, so a word about the sound that isn't a plain "no sound" is never just left out.
  const loud = o.asIs && [...rest, ...beside].find((x) => !BARE_NO.test(x) && unquoted(x).split(/[,;]|\s(?:and|but)\s/).some((c) => /\b(?:sound|audio|volume|mute[ds]?|silent|silence|voice)\b(?!\s+(?:effects?|fx)\b)/i.test(c) && !SOUND_STAYS.test(c) && !/\b(?:has|had|with)\s+no\s+(?:sound|audio)\b|\b(?:under|over|behind|beneath)\s+(?:the|his|my|her)\s+voice\b|\b(?:when|while|once|as soon as|after|before|until|till)\b.*\b(?:sound|audio|voice)\s+(?:starts?|stops?|ends?|comes?|begins?|plays?|hits?|drops?|kicks?)\b|\b(?:he|she|I|we|they)(?:['’]ll|\s+(?:will|can|could|am going to|want to))\s+(?:add|put)\b/i.test(c) && !/^\s*(?:please\s+)?(?:keep|leave|with)\b/i.test(c)));
  const quiet = !o.asIs && [...rest, ...beside].find((x) => { if (/(?:^|[,;]\s*|\b(?:leave|keep)\s+(?:(?:the|his|my|all)\s+)*)(?:sound|audio|voice)\s+as[- ]is[\s.!]*$/i.test(x)) return false; /* only the sound is */ const m = new RegExp(`^([^]+?)[\\s,;.–—-]+(?:(?:and|but)\\s+)?${AS_LEAD}[\\s.!]*$`, 'i').exec(x); return m && /\b(?:sound|audio|volume|mute[ds]?|silent|silence)\b/i.test(unquoted(m[1])) && !/^\s*(?:please\s+)?(?:keep|with)\b/i.test(m[1]); });
  if (loud || quiet) throw new Error(`"${(loud || quiet).trim().slice(0, 80)}": with "as is" the sound is either left as it is or off altogether: write | as is, no sound${o.join ? ' (or sound from 1)' : ''}, or leave it out`);
  // "as is, but …": half of it followed would be a wrong video, so it comes back.
  const but = o.asIs ? '' : rest.find((x) => { const m = x.trim().match(AS_START); return m && /^\s*(?:[,.;:(–—]|-|(?:but|except|and|with|without|no)\b)/i.test(m[1]); });
  if (but && /\b(?:sound|audio|volume|mute[ds]?|silent|silence)\b/i.test(unquoted(but)) && !new RegExp(`${ON_TEXT}|\\bcuts?\\b`, 'i').test(soundSaid(but))) throw new Error(`"${but.trim().slice(0, 80)}": with "as is" the sound is either left as it is or off altogether: write | as is, no sound${o.join ? ' (or sound from 1)' : ''}, or just | as is`);
  if (but) throw new Error(`"${but.trim().slice(0, 80)}": "as is" means no cuts, captions, hook or music at all; write just | as is, or leave it out and say what to change`);
  if (!o.asIs && o.join && o.join.cut && bareOff([...rest, ...beside].join('|')).includes('cuts')) throw new Error('"cut" and "no cuts" pull against each other: leave one out');
  o.told = rest.join('|'); o.beside = beside; // for the receipt
  // The style stays first, where the editor looks for it ("join, cut, no music | style: tate").
  const named = new RegExp(`^\\s*(?:style\\s*[:=]\\s*[a-z]|(?:${KNOWN_PROFILES.join('|')})\\s+style\\b)`, 'i'), all = [...rest, ...beside], first = all.findIndex((x) => named.test(x));
  if (first > 0) all.unshift(...all.splice(first, 1));
  o.rest = all.join('|').trim();
  return o;
}
// One line of what was understood, for the receipt.
function fxLine(fx) {
  const out = [];
  if (fx.join) out.push(fx.join.mode === 'after' ? 'the takes joined into one shot, one after the other in the order of the links' : `one picture made of the takes: ${fx.join.parts.map((p) => `${p.area === 'box' ? 'a box' : `the ${p.area}`}${p.pct ? ` ${Math.round(p.pct * 100)}%` : ''} from take ${p.take + 1}${p.at ? ` at ${p.at}s` : ''}`).join(', ')}, the rest from take 1`);
  if (fx.join && fx.join.sound !== 'all') out.push(fx.join.sound === 'none' ? 'no sound' : `only take ${fx.join.sound + 1}'s sound`);
  if (fx.join && fx.join.extra) out.push(`"${fx.join.extra}" is passed on as a note, not as part of the join`);
  for (const w of fx.writes) {
    const when = w.cue ? ` when he says "${w.cue}"` : w.last ? ` in the last ${w.last}s` : w.last === 0 ? ' at the end' : w.at != null ? ` at ${w.at}s` : '';
    const how = [w.over != null ? `written over ${+w.over.toFixed(2)}s` : '', w.gone != null ? `gone ${w.gone}s before the end` : w.until != null ? `gone at ${w.until}s` : w.hold != null ? `up for ${+w.hold.toFixed(2)}s` : '',
      w.x != null ? `${Math.round(w.x * 100)}% across, ${Math.round(w.y * 100)}% down` : w.y || '', w.color ? HW.colorName(w.color) : '', w.size !== 1 ? (w.size < 1 ? 'small' : w.size > 1.5 ? 'huge' : 'big') : '', w.style === 'print' ? 'print' : '', w.pen ? 'with the pen' : ''].filter(Boolean).join(', ');
    out.push(`"${w.text.replace(/\n/g, ' ')}" handwritten on it${when}${how ? `, ${how}` : ''}${w.left.length ? ` (without ${w.left.join('')}, a pen can't write emoji)` : ''}${w.ignored.length ? ` (not understood and left out: ${w.ignored.join(' ')})` : ''}`);
  }
  if (fx.join && fx.join.cut) out.push('retakes and dead air cut out of it');
  if (fx.join && fx.join.fill) out.push('filling the frame');
  if (fx.join || fx.writes.length) { // said, so a misread one is seen before the video is
    const off = bareOff(fx.rest).filter((k) => !fx.asIs || k === 'sound').map((k) => `no ${offName(k)}`);
    if (off.length) out.push(off.join(', '));
  }
  const beside = (fx.beside || []).filter((x) => !BARE_NO.test(x)), cut = (l) => l.map((x) => x.trim()).filter(Boolean).join(', ').slice(0, 160);
  const unused = fx.asIs ? cut(fx.rest.split('|').filter((x) => !isAsIs(`as is, ${x}`) && !isAsIs(withoutMute(`as is, ${x}`)))) : '';
  if (fx.asIs) out.push(`nothing else changed${unused ? ` (notes not used: "${unused}")` : ''}`);
  else {
    const own = cut((fx.told == null ? fx.rest : fx.told).split('|'));
    if (own && (fx.join || fx.writes.length)) out.push(`the rest are notes for the edit: "${own}"`);
    if (beside.length) out.push(`not something the pen does, so passed on only as a note for the edit: "${cut(beside)}"`);
  }
  return out.join('; ');
}

// The whole footage on the 9:16 frame: nothing cut off it. Another shape sits in the middle over a
// soft, darker copy of itself (or fills the frame, when he asked for that).
function wholeFit(info, fill = false) {
  const r = (info.w / info.h) / (W / H), sq = "scale='iw*if(gt(sar,0),sar,1)':ih,setsar=1";
  if (fill || (r > 0.97 && r < 1.03)) return `${sq},scale=${W}:${H}:force_original_aspect_ratio=increase:flags=bicubic,crop=${W}:${H},setsar=1`;
  return `${sq},split=2[wa][wb];[wa]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=40,eq=brightness=-0.18,setsar=1[wbg];[wb]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic,setsar=1[wfg];[wbg][wfg]overlay=(W-w)/2:(H-h)/2,setsar=1`;
}
const wholeChain = (info, dur, fill) => `[0:v]fps=30:start_time=0,tpad=stop_mode=clone:stop_duration=${(1 + (info.hold || 0)).toFixed(3)},trim=0:${dur.toFixed(3)},setpts=PTS-STARTPTS,${wholeFit(info, fill)}`;

// The cut of a joined shot he wanted tightened: a take nobody talks in (a screen recording) stays whole.
function keepSilent(segs, spans, words) {
  // The takes overlap by their blend, and a word's end is often heard late: so a word belongs to the take
  // its middle is in, and one stray word right at a join is not somebody talking.
  const edge = spans.map((s, i) => (i ? (s.start + spans[i - 1].end) / 2 : s.start)), mid = words.map((w) => (w.start + w.end) / 2);
  const quiet = spans.filter((s, i) => {
    const to = i + 1 < spans.length ? edge[i + 1] : s.end, own = mid.filter((m) => m >= edge[i] && m < to);
    return s.heard === false || !own.length || (own.length === 1 && ((i && own[0] - edge[i] < 0.4) || (i + 1 < spans.length && to - own[0] < 0.4)));
  }).map((s) => ({ start: s.start, end: s.end, zoom: false }));
  // The silent take comes whole: a word spilling over from the talk beside it gives way.
  // (One stretch of talk can run right across it, when a word is heard early: both sides of it are kept.)
  for (const q of quiet) segs = segs.flatMap((s) => (s.end <= q.start || s.start >= q.end ? [s] : [{ ...s, end: Math.min(s.end, q.start) }, { ...s, start: Math.max(s.start, q.end) }])).filter((s) => s.end - s.start > 0.05);
  const out = [];
  for (const s of [...segs, ...quiet].sort((a, b) => a.start - b.start)) { const last = out[out.length - 1]; const start = last ? Math.max(s.start, last.end) : s.start; if (s.end - start > 0.05) out.push({ ...s, start }); }
  return out;
}
// Time in the cut video -> time in the footage.
function unmap(t, segs) { let acc = 0; for (const s of segs) { const d = s.end - s.start; if (t <= acc + d) return s.start + Math.max(0, t - acc); acc += d; } return segs.length ? segs[segs.length - 1].end : 0; }

// How light the picture is behind a piece of handwriting: { mean, spread } (0-255), or null.
async function behind(src, it, segs, fit, end) {
  const v = [];
  for (const f of [0.1, 0.5, 0.9]) {
    const at = Math.max(0, Math.min(end - 0.15, unmap(it.start + (it.end - it.start) * f, segs)));
    const b = await TJ.ff(['-loglevel', 'error', '-ss', at.toFixed(2), '-i', src, '-frames:v', '1', '-filter_complex', `[0:v]${fit},crop=${Math.min(W - it.x, it.w)}:${Math.min(H - it.y, it.h)}:${it.x}:${it.y},scale=24:12:flags=area,format=gray[o]`, '-map', '[o]', '-f', 'rawvideo', 'pipe:1'], { out: true }).catch((e) => { if (jobs.isCancel(e)) throw e; return Buffer.alloc(0); });
    v.push(...b);
  }
  if (!v.length) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return { mean, spread: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) };
}

// --- style profile ---------------------------------------------------------------

async function style(name = '') {
  try { const raw = await getSetting(keyFor(name), ''); return raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null; } catch { return null; }
}
function styleText(s) {
  if (!s) return 'No style profile yet ([STYLE_LEARN] builds one from his past edits). Default: big word-by-word captions, a hook up top, punch-ins on the lines that land, tight cuts.';
  return `${s.summary || ''}${s.notes && s.notes.length ? `\nHis corrections (newest last, these win):\n${s.notes.map((n) => `- ${n}`).join('\n')}` : ''}`;
}
// Rendering switches the profile can set.
function renderPrefs(s) {
  const p = (s && s.prefs) || {};
  return { captions: p.captions !== false, hook: p.hook !== false, zooms: p.zooms !== false, titles: p.titles !== false, captionY: p.caption_position === 'middle' ? 1100 : 1380 };
}

// How many of his newest reels a handle learns from (owner, 2026-12-05: the newest 15). Env STYLE_LEARN_COUNT, or
// [STYLE_LEARN: tarellb01 count=15] / "newest 15" in the tag. Capped at 30. Links given directly are all watched (up to the cap).
const STYLE_LEARN_MAX = 30;
const STYLE_LEARN_COUNT = Math.min(STYLE_LEARN_MAX, Math.max(1, parseInt(process.env.STYLE_LEARN_COUNT, 10) || 15));
// Pause between downloads so Instagram doesn't see 15 pulls back to back (env STYLE_LEARN_PAUSE_MS; jittered up to +50%).
const stylePause = () => { const b = process.env.STYLE_LEARN_PAUSE_MS === undefined ? 4000 : Math.max(0, parseInt(process.env.STYLE_LEARN_PAUSE_MS, 10) || 0); return Math.round(b * (1 + Math.random() * 0.5)); };
const STYLE_MAX_FAILS_IN_A_ROW = 3; // a login wall or rate limit: stop instead of hammering
// "count=15", "newest 15", "latest 15 reels", "first 15 videos" -> { count, rest } with that phrase taken out. Only these phrasings, so a bare number or a handle with digits is never read as a count.
function splitCount(arg) {
  let count = null;
  const rest = String(arg || '').replace(/\b(?:count\s*=\s*|(?:newest|latest|first|top)\s+)(\d{1,3})\b(?:\s+(?:reels?|videos?|edits?))?/i, (_, n) => { count = Math.min(STYLE_LEARN_MAX, Math.max(1, parseInt(n, 10))); return ' '; }).replace(/\s+/g, ' ').trim();
  return { count, rest };
}

// [STYLE_LEARN: handle or reel links] — watch his newest 15 edits (STYLE_LEARN_COUNT).
// [STYLE_LEARN: tate: x.com/… links] builds the named profile "tate" instead of his own (X and other video links work).
const learnStyle = (arg) => jobs.run('rogue', `Style learn: ${String(arg || '').slice(0, 45)}`, ['List his edits', 'Watch each edit', 'Build the profile'], (job) => learnStyleInner(arg, job), { kind: 'style_learn', args: { arg: String(arg || '') }, to: 'rogue' });

async function learnStyleInner(argIn, job = NOJOB) {
  const { count: askedCount, rest: argNoCount } = splitCount(argIn);
  const { name: profile, rest: arg } = splitProfile(argNoCount);
  const want = askedCount || STYLE_LEARN_COUNT;
  const clip = require('./clipScan');
  const { transcribeWords } = require('./llm');
  const { lookAtImages } = require('./vision');
  job.step('List his edits');
  const links = String(arg || '').match(/https?:\/\/\S+/g) || [];
  // A label before the links that didn't parse as a profile name must never fall through to HIS profile.
  if (!profile && links.length) {
    const before = String(arg).slice(0, String(arg).indexOf(links[0]));
    if (/[a-z0-9]/i.test(before) && /[:|]\s*$/.test(before)) throw new Error(`"${before.trim().slice(0, 40)}" doesn't work as a profile name (use one to four plain words, letters and numbers). Nothing was changed, and his own style profile was not touched`);
  }
  let urls = links;
  if (!urls.length && profile) {
    // A named profile has no Instagram account to list: relearn from the links it was built from, or ask for links.
    const cur = await style(profile);
    urls = (cur && cur.from) || [];
    if (!urls.length) throw new Error(`needs links to the ${profile} videos to learn from (X posts with a video, Instagram, TikTok or YouTube links), e.g. [STYLE_LEARN: ${profile}: link, link]`);
  }
  if (!urls.length) {
    const handle = String(arg || '').replace(/^@/, '').trim();
    if (!/^[\w.]{2,30}$/.test(handle)) throw new Error('needs his Instagram handle or links to his reels');
    // The logged-in Instagram browser scrolls his profile and collects the reel links (browserAgent.instagramReels);
    // a sign-in page gets one fresh sign-in. Only if the browser can't run at all, the downloader's listing as before.
    const B = require('./browserAgent');
    let viaBrowser = null, why = '';
    try { viaBrowser = await B.instagramReels(handle, want); } catch (e) {
      why = e.message;
      if (e.wall && await require('./siteLogins').ensureLogin('instagram', 'rogue').catch(() => false)) viaBrowser = await B.instagramReels(handle, want).catch((e2) => { why = e2.message; return null; });
    }
    if (viaBrowser && viaBrowser.length) urls = viaBrowser;
    else {
      const out = await clip.ytdlp(['--flat-playlist', '--print', 'url', '--playlist-items', `1-${want}`, `https://www.instagram.com/${handle}/reels/`])
        .catch((e) => { throw new Error(`Instagram wouldn't list @${handle}'s reels (browser: ${why.slice(0, 120) || 'not available'}; downloader: ${e.message.slice(0, 120)}). Send me links to a few of his reels instead: each one downloads on its own`); });
      urls = out.split('\n').map((x) => x.trim()).filter((x) => /^https?:/.test(x));
    }
  }
  if (!urls.length) throw new Error('found no reels to learn from');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rogue-style-'));
  const seen = [];
  let ckKey0 = '';
  try {
    const watch = urls.slice(0, want);
    ckKey0 = `rogue_style_ck_${require('crypto').createHash('sha1').update(`${profile}|${watch.join(' ')}`).digest('hex').slice(0, 12)}`;
    job.plan(['List his edits', ...watch.map((_, i) => `Watch edit ${i + 1}`), 'Build the profile'], 1);
    let fails = 0;
    // Checkpoint: each reel's look + full transcript text, so a resume never downloads one twice.
    const ckKey = ckKey0;
    let ck = {};
    try { const r = await getSetting(ckKey, ''); ck = (typeof r === 'string' ? (r ? JSON.parse(r) : {}) : r) || {}; } catch { ck = {}; }
    for (const [i, u] of watch.entries()) {
      job.step(`Watch edit ${i + 1}`);
      if (ck[u] && ck[u].look) { seen.push(ck[u]); continue; }
      if (i > 0) await new Promise((r) => setTimeout(r, stylePause()));
      if (fails >= STYLE_MAX_FAILS_IN_A_ROW) { seen.push({ url: u, error: 'skipped: the last downloads in a row were refused' }); continue; }
      try {
        const d = path.join(dir, String(i)); fs.mkdirSync(d);
        const { file } = await clip.downloadYouTube(u, d);
        const total = await clip.duration(file);
        const frames = [];
        for (const f of [0.2, 0.5, 0.8]) {
          const img = path.join(d, `f${f}.jpg`);
          await run(['-hide_banner', '-loglevel', 'error', '-y', '-ss', (total * f).toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=540:-2', img]);
          frames.push({ mime: 'image/jpeg', data: fs.readFileSync(img) });
        }
        const a = path.join(d, 'a.mp3');
        await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k', a]);
        const words = await transcribeWords(fs.readFileSync(a), 'a.mp3', { job: 'raw edit' }).catch(() => []);
        const gaps = words.slice(1).map((w, j) => w.start - words[j].end).filter((g) => g > 0);
        const look = await lookAtImages(frames, `Three frames from one ${profile ? `of the ${profile} reference videos` : 'of his edited short videos'}. Describe the EDITING STYLE only, in 4-6 short lines: captions (on/off, position, size, font feel, colors, how many words at a time), framing (tight/wide, centered), zooms or punch-ins, on-screen titles or graphics, color grade, anything else distinctive. No guesses about what is said.`);
        fails = 0;
        const entry = { url: u, secs: Math.round(total), wps: words.length && total ? (words.length / total).toFixed(2) : '?', pause: gaps.length ? (gaps.reduce((x, y) => x + y, 0) / gaps.length).toFixed(2) : '?', look, transcript: words.map((w) => w.word || w.text || '').join(' ').replace(/\s+([,.!?])/g, '$1').trim() };
        seen.push(entry);
        ck[u] = entry; await setSetting(ckKey, JSON.stringify(ck)).catch(() => {});
      } catch (e) { if (jobs.isCancel(e)) throw e; fails++; seen.push({ url: u, error: e.message.slice(0, 120) }); }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const ok = seen.filter((x) => !x.error);
  if (!ok.length) throw new Error(`couldn't watch any of them (${seen.map((x) => x.error).join('; ').slice(0, 300)})`);
  job.step('Build the profile');
  const { claudeText } = require('./llm');
  const raw = await claudeText('You build an editing style profile for a short-form video editor from notes on several of his own finished videos. Return JSON only: {"summary": "8-12 short lines describing his style, concrete enough to edit by: pacing, captions, framing, zooms, titles, grade, length", "prefs": {"captions": true|false, "caption_position": "lower"|"middle", "hook": true|false, "zooms": true|false, "titles": true|false}}. Only what the notes show; where they disagree, go with the majority.',
    ok.map((x, i) => `VIDEO ${i + 1} of ${ok.length} (${x.secs}s, ${x.wps} words/sec, average pause ${x.pause}s):\n${x.look}`).join('\n\n'), { maxTokens: 900 });
  const m = String(raw).match(/\{[\s\S]*\}/);
  let prof; try { prof = JSON.parse(m[0]); } catch { prof = { summary: String(raw).slice(0, 1500), prefs: {} }; }
  const cur = await style(profile);
  const next = { summary: String(prof.summary || '').slice(0, 2500), prefs: prof.prefs || {}, notes: (cur && cur.notes) || [], from: ok.map((x) => x.url), at: Date.now() };
  await require('./profileHistory').replace(keyFor(profile), JSON.stringify(next), `[STYLE_LEARN] ${profile || 'his own'} profile rebuilt from ${ok.length} videos`);
  await setSetting(ckKey0, '').catch(() => {});
  // S.C.R.I.B.E. reads the same transcripts (his own profile only; a failure here never fails the style profile).
  let voiceLine = '';
  if (!profile) {
    try {
      const SV = require('./scribeVoice');
      const withSpeech = ok.filter((x) => SV.hasSpeech(x.transcript));
      const v = await SV.build(withSpeech.map((x) => ({ url: x.url, text: x.transcript })));
      if (v) { await SV.save(v); voiceLine = `\n\nS.C.R.I.B.E.'s voice profile was built from ${v.used} transcripts (${v.used} of ${ok.length} reels had speech).`; }
      else voiceLine = `\n\nS.C.R.I.B.E.'s voice profile wasn't updated: none of the ${ok.length} reels had speech.`;
    } catch (e) { console.error(`style learn failed: scribe voice: ${e.message}`); voiceLine = `\n\nS.C.R.I.B.E.'s voice profile couldn't be built (${e.message.slice(0, 120)}); the style profile is fine.`; }
  }
  return `${profile ? `The "${profile}" style profile` : 'Style profile'} built from ${ok.length} of his edits${seen.length > ok.length ? ` (${seen.length - ok.length} couldn't be read)` : ''}:\n${next.summary}${voiceLine}`;
}

async function addStyleNote(textIn) {
  let { name: profile, rest } = splitProfile(textIn);
  // A several-word lead-in ("no captions at all: …") is only a profile when that profile already exists.
  if (profile && /^[a-z][a-z0-9_-]*[ \t]+[a-z0-9_ \t-]*?\s*[:|]/i.test(String(textIn || '').trim()) && !/^https?:/i.test(String(textIn || '').trim()) && !KNOWN_PROFILES.includes(profile) && !(await style(profile))) { profile = ''; rest = ''; }
  const t = String(profile ? rest : textIn || '').trim().slice(0, 300);
  if (!t) throw new Error('needs the correction');
  const cur = (await style(profile)) || { summary: '', prefs: {}, notes: [] };
  cur.notes = [...(cur.notes || []), t].slice(-30);
  if (/no captions|without captions|captions off/i.test(t)) cur.prefs = { ...cur.prefs, captions: false };
  if (/captions (back )?on|add captions/i.test(t)) cur.prefs = { ...cur.prefs, captions: true };
  if (/no zoom|stop zoom/i.test(t)) cur.prefs = { ...cur.prefs, zooms: false };
  if (/no hook/i.test(t)) cur.prefs = { ...cur.prefs, hook: false };
  await require('./profileHistory').replace(keyFor(profile), JSON.stringify(cur), `[STYLE_NOTE] ${t.slice(0, 80)}`);
  return `Noted for ${profile ? `every ${profile}-style edit` : 'every edit'} from now on: "${t}"`;
}

// --- one edit ----------------------------------------------------------------------

async function musicFiles() {
  const name = (await getSetting('rogue_music_folder', '').catch(() => '')) || process.env.MUSIC_FOLDER || 'R.O.G.U.E. Music';
  try { return { name, files: (await require('./google').driveFolderAudio(name)) || [] }; } catch { return { name, files: [] }; }
}

async function plan(ls, prof, notes, songs, askOff = false) {
  const { claudeText } = require('./llm');
  const sys = `You are R.O.G.U.E., the video editor, cutting Mr. Burrus's raw talking-head footage into a finished short. The transcript is numbered lines with times. Return JSON only:
{"keep":[line ids to keep, in order],"zoom":[ids of the lines that land hardest, a punch-in on each, about one in four kept lines],"titles":[{"id":line id,"text":"2-4 word title card when he names a thing, a number or a list item"}],"hook":"the strongest opening line as on-screen text, under 9 words","keywords":["single words to color in the captions"],"title":"a short name for the video","music":"exact file name from the music list that fits the tone, or empty"${askOff ? ',"off":[which of "captions","hook","zooms","titles","music","cuts","sound" his notes for this video want left out of it altogether, by what they mean; [] if none. Joining his takes and any handwriting ("the writing") are done separately and always stay. Not one they only place, time, style, turn down, limit to a stretch of it, or ask to keep. "captions", "hook" and "titles" are the text you put on the screen. "cuts" = his pauses and everything else in the footage stay in. "sound" = the sound recorded with the footage is taken off the whole video (a song he asks for may still play). When they want the rest of the video left alone, untouched, as it is or as he shot it, or nothing on it but the writing, that is all of captions, hook, zooms, titles, music and cuts, less any they still ask for; not when only one thing (the colours, the ending, the order) is to stay as it is, and not for a word about mood or pace like raw, simple or tight],"left":"what his notes for this video ask for that you can NOT do here, in a few plain words; empty if nothing. You can do only what this JSON holds: which lines stay, punch-ins, title cards, the hook, which words are coloured, captions on or off, one song low under the whole video, his sound on or off. So a louder or quieter voice or song, when a song starts or ends, the sound of only one take, where captions sit or their colour or font, logos, effects, colours of the picture and speed go here. Never list the joining of his takes, the handwriting and anything about it, leaving things alone or out, or a word about mood, pace or style"' : ''}}
Rules: when he says a line more than once, keep only the LAST complete take. Drop false starts, stumbles, repeated words he restarts, "let me redo that"/"cut that" and the line it refers to, and off-script chatter. Keep everything else in order; never reorder or rewrite. His style:
${styleText(prof)}${notes ? `\nHis notes for this video: ${notes}` : ''}${songs.length ? `\nMusic list: ${songs.map((s) => s.name).join(' | ')}` : '\nNo music list.'}`;
  return claudeText(sys, ls.map((l) => `${l.id} [${l.start.toFixed(1)}-${l.end.toFixed(1)}] ${l.text}`).join('\n').slice(0, 60000), { maxTokens: 1500 });
}

// Footage nobody talks in has no lines to plan from: only what his notes ask for by name.
async function planSilent(notes, songs) {
  const raw = await require('./llm').claudeText(`You are R.O.G.U.E., the video editor. This footage has no talking in it. From Mr. Burrus's notes return JSON only: {"hook":"on-screen words for the top, ONLY if the notes ask for words, a title or a hook there; his exact words if he gave them, under 9 words; else empty","music":"exact file name from the music list that fits, ONLY if the notes ask for music; else empty","title":"a short name for the video, only if the notes name it; else empty","left":"what the notes ask for that neither of those covers, in a few plain words (the joining, the handwriting, leaving the footage alone, and leaving out captions, cuts, hook, music or sound are already taken care of: never list them); empty if nothing","mute":true only if the notes want the sound that was recorded with it taken off the whole video}
${songs.length ? `Music list: ${songs.map((s) => s.name).join(' | ')}` : 'There is no music list: if he asks for music, that goes in "left".'}`, `His notes: ${notes}`, { maxTokens: 400 });
  const o = JSON.parse((String(raw).match(/\{[\s\S]*\}/) || ['x'])[0]);
  const t = (v, n) => String(v || '').replace(/["“”]/g, '').trim().slice(0, n);
  return { hook: t(o.hook, 70), music: t(o.music, 200), title: t(o.title, 60), off: o.mute === true ? ['sound'] : [], left: t(o.left, 200) ? `from his notes, not done: ${t(o.left, 200)}` : '' };
}

// Live progress (server/jobProgress.js): each edit / style learn is one tracked job.
const jobs = require('./jobProgress');
const NOJOB = { step() {}, plan() {}, note() {}, onCancel() {}, checkpoint() {} };
const EDIT_STEPS = ['Download footage', 'Transcribe', 'Plan the cut', 'Render', 'Upload'];
// fx: the join: / write: / as is parts as written (parseFx reads them again after a restart). With a
// join, `link` holds every take's link.
const editOne = (link, notes = '', profile = '', fx = '') => jobs.run('rogue', `${/^\s*(?:join|composite|one|as one)/i.test(fx) ? 'Raw edit, takes joined' : 'Raw edit'}: ${String(link).replace(/^https?:\/\/(www\.)?/, '').slice(0, 45)}`, EDIT_STEPS, (job) => editOneInner(link, notes, job, profile, fx), { kind: 'raw_edit', args: { link, notes, profile, ...(fx ? { fx } : {}) }, to: 'rogue' });

// Checkpoints (same idea as the clip scan's): the downloaded footage and its word
// transcript are kept in a directory keyed by the link until the edit succeeds, so a
// restart's resume skips both; pruned after 2 days.
const EDIT_DIR = process.env.RAW_EDIT_JOBS_DIR || path.join(os.homedir(), '.empire-bin', 'raw-edit-jobs');
const editDirFor = (link) => path.join(EDIT_DIR, require('crypto').createHash('sha1').update(String(link).trim()).digest('hex').slice(0, 16));

async function editOneInner(link, notes = '', job = NOJOB, profile = '', fxText = '') {
  const clip = require('./clipScan');
  const layout = require('./clipLayout');
  const google = require('./google');
  const { transcribeWords } = require('./llm');
  const links = fxText ? String(link).match(/https?:\/\/[^\s,]+/g) || [link] : [link];
  const fx = parseFx(fxText, links.length);
  const special = !!(fx.join || fx.writes.length);
  if (special) job.plan(['Download footage', ...(fx.join ? ['Match the takes', 'Join the takes'] : []), 'Transcribe', 'Plan the cut', ...(fx.writes.length ? ['Write it by hand'] : []), 'Render', 'Upload'], 0);
  clip.pruneJobDirs(EDIT_DIR);
  const dir = editDirFor(link);
  fs.mkdirSync(dir, { recursive: true });
  const meta = path.join(dir, 'state.json');
  const words_f = path.join(dir, 'words.json');
  let ok = false;
  if (job.onCancel) job.onCancel(() => fs.rmSync(dir, { recursive: true, force: true })); // a cancelled edit leaves nothing to resume
  try {
    let src = path.join(dir, 'raw'), name;
    job.step('Download footage');
    let saved = null; try { saved = JSON.parse(fs.readFileSync(meta, 'utf8')); } catch { /* none */ }
    const good = async (f) => !!f && fs.existsSync(path.join(dir, f)) && (await clip.duration(path.join(dir, f)).catch(() => 0)) > 0;
    const get = async (l, to, into) => {
      const id = clip.driveId(l);
      if (id) return { file: to, name: await google.driveDownloadTo(id, to, clip.MAX_BYTES) };
      if (clip.isYouTube(l) || clip.isSocialVideo(l)) return clip.downloadYouTube(l, into);
      throw new Error('needs a Google Drive link to the raw footage (or an Instagram, TikTok, X or YouTube link)');
    };
    let shot = null; // the joined shot: { dur, spans, notes, w, h }
    if (fx.join) {
      const takes = saved && Array.isArray(saved.takes) ? saved.takes : [];
      if (!takes.length) for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
      const files = [];
      let long = 0, bytes = 0;
      for (const [i, l] of links.entries()) {
        if (!(takes[i] && takes[i].link === l && await good(takes[i].file))) {
          const into = path.join(dir, `take-${i + 1}`); fs.rmSync(into, { recursive: true, force: true }); fs.mkdirSync(into, { recursive: true });
          const got = await get(l, path.join(into, 'raw'), into).catch((e) => { if (!jobs.isCancel(e)) e.message = `take ${i + 1}: ${e.message}`; throw e; });
          takes[i] = { link: l, file: path.relative(dir, got.file), name: got.name };
          saved = { ...(saved || {}), takes }; delete saved.shot;
          fs.writeFileSync(meta, JSON.stringify(saved));
        }
        files.push(path.join(dir, takes[i].file));
        const d = await clip.duration(files[i]);
        if (!d) throw new Error(`take ${i + 1}: couldn't read that file as a video`);
        bytes += fs.statSync(files[i]).size;
        if (bytes > clip.MAX_BYTES * 1.5) throw new Error(`those takes are over ${(clip.MAX_BYTES * 1.5 / 1e9).toFixed(1)} GB together; send smaller files or fewer takes`);
        long += d;
        if (long > JOIN_MIN * 60) throw new Error(`those takes are over ${JOIN_MIN} minutes together; that's the limit for one shot`);
      }
      // Full-quality working copies are made of every take; never at the cost of the server's last space.
      const disk = await fs.promises.statfs(dir).catch(() => null), room = disk ? disk.bavail * disk.bsize : Infinity;
      if (room < long * 12e6 + 1.5e9) throw new Error(`the server has ${(room / 1e9).toFixed(1)} GB free and joining ${Math.ceil(long / 60)} minute${long > 60 ? 's' : ''} of takes needs about ${((long * 12e6 + 1.5e9) / 1e9).toFixed(1)} GB; use shorter takes`);
      name = takes[0].name;
      src = path.join(dir, 'joined.mp4');
      if (saved.shot && saved.shot.raw === fx.join.raw && await good('joined.mp4')) shot = saved.shot; // resumed: already joined
      else {
        fs.rmSync(words_f, { force: true });
        const tmp = path.join(dir, 'joining.mp4');
        const r = await TJ.join(files, fx.join, tmp, { signal: () => job.checkpoint(), step: (x) => job.step(/^Match/.test(x) ? 'Match the takes' : x) });
        fs.renameSync(tmp, src);
        shot = { audio: r.audio, raw: fx.join.raw, dur: r.dur, spans: r.spans, notes: r.notes, w: r.w, h: r.h };
        fs.writeFileSync(meta, JSON.stringify({ ...saved, shot }));
      }
    } else if (saved && await good(saved.file)) {
      src = path.join(dir, saved.file); name = saved.name; // resumed: the footage was already down
    } else {
      for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
      ({ file: src, name } = await get(link, src, dir));
      fs.writeFileSync(meta, JSON.stringify({ file: path.basename(src), name }));
    }
    const info = shot ? { w: shot.w, h: shot.h, dur: shot.dur, audio: shot.audio !== false } : special ? await TJ.probe(src) : null;
    const total = info ? info.dur : await clip.duration(src);
    if (!total) throw new Error("couldn't read that file as a video");
    if (total > MAX_MIN * 60) throw new Error(`that's ${clip.mmss(total)} of footage; the limit is ${MAX_MIN} minutes a video`);
    job.step('Transcribe');
    let words = null; try { words = JSON.parse(fs.readFileSync(words_f, 'utf8')); } catch { /* none */ }
    if (special && (!info.audio || (fx.asIs && !fx.writes.some((w) => w.cue)))) words = []; // nothing to hear, or nothing that needs the words
    else if (!Array.isArray(words) || !words.length) {
      const a = path.join(dir, 'a.mp3');
      await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', a]);
      words = await transcribeWords(fs.readFileSync(a), 'raw.mp3', { job: 'raw edit' });
      if (!words.length && !special) throw new Error('no speech found in it');
      fs.writeFileSync(words_f, JSON.stringify(words));
    }
    job.step('Plan the cut');
    const ls = lines(words);
    const [prof, music] = await Promise.all([style(profile), musicFiles()]);
    const pl = special && (fx.asIs || !words.length) ? { keep: [...Array(ls.length).keys()], zoom: [], titles: [], hook: '', keywords: [], title: '', music: '', planned: true }
      : parsePlan(await plan(ls, prof, notes, music.files, special && !!notes.trim()).catch((e) => { if (jobs.isCancel(e)) throw e; return ''; }), ls.length);
    // Nobody talks in it, but he may have asked for something all the same (a line on top, a song).
    let asked = '';
    if (special && !words.length && !fx.asIs && notes.trim()) {
      const got = await planSilent(notes, music.files).catch((e) => { if (jobs.isCancel(e)) throw e; return null; });
      if (got) { pl.hook = got.hook; pl.music = got.music; pl.title = got.title; pl.off = got.off; asked = got.left; }
      else asked = `his notes ("${notes.trim().slice(0, 80)}") couldn't be read just now, so only what is plain in them was followed`;
    }
    else if (special && !fx.asIs && !pl.planned && notes.trim()) asked = `his notes ("${notes.trim().slice(0, 80)}") couldn't be read just now, so only what is plain in them was followed`;
    // What his notes leave out of a joined or handwritten edit stays out. ("cut" in the join is his own order: it stands.)
    const tight = !!(fx.join && fx.join.cut), bare = bareOff(notes);
    const off = !special ? [] : fx.asIs ? bare.filter((k) => k === 'sound') : leftOff(notes, pl.off).filter((k) => !(k === 'cuts' && tight));
    const alone = special && !fx.asIs && LOOK.every((k) => off.includes(k)), mute = off.includes('sound'); // all of it off: the footage is left alone, like "as is"
    const readOff = off.filter((k) => !bare.includes(k) && !alone && k !== 'sound'); // a bare "no captions" was already said when it started
    // A joined shot stays one shot (no cuts) unless he asked for it tightened; footage nobody talks in has nothing to cut.
    const whole = special && (fx.asIs || alone || (fx.join && !fx.join.cut) || !words.length || (off.includes('cuts') && off.includes('zooms') && LOOK.filter((k) => off.includes(k)).length > 3)); // "left alone but with captions": whole, and the captions
    const uncut = special && !whole && off.includes('cuts');
    if (whole || uncut) { pl.titles = pl.titles.filter((t) => ls[t.id]); pl.keep = [...Array(ls.length).keys()]; }
    let prefs = fx.asIs ? { captions: false, hook: false, zooms: false, titles: false, captionY: 1380 } : renderPrefs(prof);
    for (const k of off) if (k === 'music') pl.music = ''; else if (k in prefs) prefs = { ...prefs, [k]: false };
    if (mute && !/\b(?:songs?|music|track|beat|tune)\b/i.test(unquoted(notes))) pl.music = ''; // no sound is no song either, unless he asks for one
    let segs = whole ? [{ start: 0, end: total, zoom: false }] : uncut ? allOfIt(ls, prefs.zooms ? pl.zoom : [], total) : segments(ls, pl.keep, prefs.zooms ? pl.zoom : []);
    if (shot && !whole) segs = keepSilent(segs, shot.spans, words);
    if (!segs.length) throw new Error('nothing was left after the cut');
    const dur = cutLength(segs);
    const size = await layout.videoSize(src);
    const fit = whole ? wholeFit(info, fx.join && fx.join.fill) : null;
    const held = special && info.hold ? `fps=30,tpad=stop_mode=clone:stop_duration=${(info.hold + 0.5).toFixed(3)},` : 'fps=30,';
    const picture = (zoom) => (whole ? wholeChain(info, dur, fx.join && fx.join.fill) : videoChain(zoom ? segs : segs.map((s) => ({ ...s, zoom: false })), size).replace('fps=30,', uncut ? held.replace('fps=30', 'fps=30:start_time=0') : held));
    // Captions on the cut's clock.
    const cutWords = words.map((w) => ({ ...w, start: remap(w.start, segs), end: remap(w.end, segs) })).filter((w) => w.start != null && w.end != null);
    let ass = layout.buildAss({ words: prefs.captions ? cutWords : [], hook: prefs.hook ? pl.hook : '', keywords: pl.keywords, duration: dur, captionY: prefs.captionY, hookY: 230 });
    let titles = prefs.titles ? pl.titles.map((t) => ({ text: t.text, at: remap(ls[t.id].start, segs) })).filter((t) => t.at != null) : [];
    const notesOut = info && info.hold ? [`the picture stops ${info.hold.toFixed(1)}s before the sound does, so the last picture holds till the sound ends`] : [];
    // Handwriting: placed clear of the hook and the captions, and a title card gives way to it.
    let ink = [];
    if (fx.writes.length) {
      job.step('Write it by hand');
      const hookLines = prefs.hook && pl.hook ? Math.ceil(pl.hook.length / 22) : 0;
      const busy = (t0, t1) => [...(hookLines ? [[200, 250 + hookLines * 100]] : []), ...(prefs.captions ? layout.phrases(cutWords).filter((p) => p[0].start < t1 && p[p.length - 1].end > t0).map((p) => [prefs.captionY - 10, prefs.captionY + (p.map((w) => w.word).join(' ').length > 19 ? 280 : 150)]) : [])];
      const put = HW.place(fx.writes, dur, { words: cutWords, busy });
      ink = put.items; notesOut.push(...put.notes);
      for (const [i, it] of ink.entries()) {
        let behindIt = null;
        it.fades = it.end < dur - 0.05;
        it.drawn = await HW.draw(it, path.join(dir, `ink-${i}.mov`), { behind: behindIt = await behind(src, it, segs, fit || (size && size.w > size.h ? `crop=ih*${W}/${H}:ih,scale=${W}:${H}` : `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`), total - (info.hold || 0)), signal: () => job.checkpoint() });
        const real = HW.inkFor(it.spec.color, behindIt, it.spec.exact).ink;
        if (it.spec.color && real.some((c, k) => Math.abs(c - it.spec.color[k]) > 30)) notesOut.push(`"${it.spec.text.replace(/\n/g, ' ').slice(0, 30)}" is a deeper shade of the colour he asked for, so it can be read on the light picture (a #colour is used exactly)`);
      }
      const had = titles.length;
      titles = titles.filter((t) => !ink.some((it) => it.start < t.at + 2.2 && it.end > t.at && it.y < 780 && it.y + it.h > 600));
      if (titles.length < had) notesOut.push(`${had - titles.length} title card${had - titles.length === 1 ? '' : 's'} left off to give the handwriting its place`);
    }
    ass = titleAss(ass, titles);
    const assFile = path.join(dir, 'edit.ass');
    fs.writeFileSync(assFile, ass);
    const fontsDir = await layout.ensureFont().catch(() => null);
    const subs = `ass=${assFile.replace(/[:\\']/g, '\\$&')}${fontsDir ? `:fontsdir=${String(fontsDir).replace(/[:\\']/g, '\\$&')}` : ''}`;
    // Music, low under his voice, faded out at the end.
    let song = null;
    if (pl.music && music.files.length) song = music.files.find((f) => f.name === pl.music) || music.files.find((f) => f.name.toLowerCase().includes(pl.music.toLowerCase()));
    let songFile = null;
    if (song) { songFile = path.join(dir, 'song'); await google.driveDownloadTo(song.id, songFile, 50e6).catch(() => { songFile = null; }); }
    job.step('Render');
    const out = path.join(dir, 'edit.mp4');
    const inkAt = songFile ? 2 : 1;
    const withInk = (tail) => (ink.length ? `${picture(true)}[pre];${HW.overlayChain(ink, inkAt, 'pre', 'inked')};[inked]${tail || 'null'}[v]` : `${picture(true)}${tail ? `,${tail}` : ''}[v]`);
    const v = withInk(subs);
    const aud = `${!special ? audioChain(segs) : !info.audio || mute ? `anullsrc=r=48000:cl=stereo,atrim=0:${dur.toFixed(3)}` : whole || uncut ? `[0:a]aresample=48000:async=1:first_pts=0,apad,atrim=0:${dur.toFixed(3)},asetpts=N/SR/TB` : audioChain(segs)}[voice]`;
    const mix = songFile ? `;[1:a]volume=0.12,atrim=0:${dur.toFixed(2)},afade=t=out:st=${Math.max(0, dur - 1.5).toFixed(2)}:d=1.5[m];[voice][m]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]` : ';[voice]anull[a]';
    const enc = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart'];
    const inputs = ['-i', src, ...(songFile ? ['-stream_loop', '-1', '-i', songFile] : []), ...ink.flatMap((it) => ['-i', it.drawn.file])];
    const upTo = special ? ['-t', dur.toFixed(3), '-r', '30'] : [];
    let styled = true;
    try { await run(['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${v};${aud}${mix}`, '-map', '[v]', '-map', '[a]', ...upTo, ...enc, out]); }
    catch (e) {
      job.checkpoint();
      styled = false;
      // What he asked for by name comes before captions and titles: the handwriting gets a go of its own.
      const kept = ink.length ? await run(['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${withInk('')};${aud}${mix}`, '-map', '[v]', '-map', '[a]', ...upTo, ...enc, out]).then(() => true, () => false) : false;
      job.checkpoint();
      if (kept) notesOut.push(`the captions and titles failed to render (${e.message.slice(-120)}), so they are left off`);
      else {
        notesOut.push(`the styled render failed (${e.message.slice(-120)}), so this is the ${whole ? 'plain video' : 'clean cut'} without graphics${ink.length ? ': THE HANDWRITING IS NOT ON IT' : ''}`);
        ink = [];
        await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-filter_complex', `${picture(false)}[v];${aud}`, '-map', '[v]', '-map', '[voice]', ...upTo, ...enc, out]);
      }
    }
    const base = (pl.title || String(name).replace(/\.[^.]+$/, '')).slice(0, 60);
    job.step('Upload');
    const up = await google.driveUploadFile(out, `Edit — ${base}.mp4`);
    const cutLines = ls.length - pl.keep.length;
    const own = styled || !special; // a plain edit's line reads as it always has
    const summary = [
      special && whole ? `"${base}": ${clip.mmss(dur)}, ${shot ? `${links.length} takes joined into one shot` : 'kept whole'}` : uncut ? `"${base}": ${clip.mmss(dur)}, nothing cut out of it` : `"${base}": ${clip.mmss(total)} of raw footage cut to ${clip.mmss(dur)}${shot ? `, ${links.length} takes joined into one shot` : ''}`,
      ...(shot ? shot.notes : []),
      fx.join && fx.join.sound !== 'all' ? (fx.join.sound === 'none' ? 'no sound on it, as asked' : !info.audio ? '' : `only take ${fx.join.sound + 1}'s sound is on it, as asked`) : '',
      mute && !(fx.join && fx.join.sound === 'none') ? 'no sound on it, as asked' : '',
      ink.length ? `handwritten on it: ${ink.map((it) => `"${it.spec.text.replace(/\n/g, ' ')}" (written from ${it.start.toFixed(1)}s to ${(it.start + it.over).toFixed(1)}s${it.fades ? `, gone at ${it.end.toFixed(1)}s` : ''})`).join(', ')}` : '',
      special && whole ? (words.length || fx.asIs ? '' : !info.audio && fx.join && fx.join.sound !== 'all' ? (fx.join.sound === 'none' ? 'its sound is off, so there are no captions' : 'with no sound on it there is nothing to caption') : 'nobody talks in it, so there is nothing to caption or cut') : uncut ? '' : `${pl.planned ? `${cutLines} line${cutLines === 1 ? '' : 's'} dropped (retakes, stumbles)` : 'the take picker failed, so every line was kept'}, dead air cut`,
      own ? [prefs.captions && cutWords.length ? 'captions' : '', prefs.hook && pl.hook ? `hook "${pl.hook}"` : '', segs.some((s) => s.zoom) ? `${segs.filter((s) => s.zoom).length} punch-ins` : '', titles.length ? `${titles.length} title card${titles.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ') : '',
      special && (fx.asIs || alone || (!words.length && !(song && songFile))) ? '' : off.includes('music') ? 'no music, as asked' : mute && !song ? '' : song && songFile ? `music: ${song.name}` : music.files.length ? 'no music (none fit)' : `no music (no "${music.name}" folder in his Drive yet)`,
      special && (fx.asIs || alone || !words.length) ? '' : prof ? `cut to ${profile ? `the ${profile}` : 'his'} style profile` : `no ${profile ? `${profile} ` : ''}style profile yet`,
      alone ? 'left alone, the way his notes read: no cuts, captions, graphics or music' : '',
      special && pl.left ? `from his notes, not done: ${pl.left}` : '',
      readOff.length ? `left out, the way his notes read: ${readOff.map(offName).join(', ')}` : '',
      asked,
      ...notesOut,
      up.link,
    ].filter(Boolean).join('\n   ');
    const size2 = fs.statSync(out).size;
    const res = { summary, media: size2 <= 45 * 1024 * 1024 ? [{ name: 'SEND_VIDEO', buffer: fs.readFileSync(out), filename: 'edit.mp4', caption: base }] : [] };
    ok = true;
    return res;
  } finally { if (ok) fs.rmSync(dir, { recursive: true, force: true }); } // a failure keeps the footage + transcript for a rerun
}

// [RAW_EDIT: link, link, … | notes] — in the background, two at a time; each goes
// out from A.R.A.'s bot as it finishes.
let active = 0;
// Out from A.R.A.'s bot: text, then each video.
async function sendAra(text, media = []) {
  const telegram = require('./telegram');
  const ara = telegram.botFor('ara');
  if (!ara || !ara.isConfigured()) return;
  await ara.sendMessage(telegram.OWNER_ID, text, { remember: true }).catch(() => {});
  for (const m of media) await ara.sendFile(telegram.OWNER_ID, 'video', m.buffer, { filename: m.filename, caption: m.caption }).catch((e) => console.error('raw edit send failed:', e.message));
}
// Boot resume (server/jobProgress.js): rerun one cut-off edit / style learn with its saved arguments.
async function resumeEdit({ link, notes = '', profile = '', fx = '' }) {
  try { const r = await editOne(link, notes, profile, fx); await sendAra(`🎬 **R.O.G.U.E. → A.R.A.** Edit ready (resumed after the restart):\n   ${r.summary}`, r.media); }
  catch (e) { if (jobs.isCancel(e)) return; console.error(`raw edit failed: ${e.message}`); await sendAra(`🎬 R.O.G.U.E.'s resumed edit didn't work: ${e.message}`); }
}
async function resumeStyleLearn({ arg }) {
  try { await sendAra(`🎬 **R.O.G.U.E. → A.R.A.** Style learn finished (resumed after the restart):\n${String(await learnStyle(arg)).slice(0, 3500)}`); }
  catch (e) { if (jobs.isCancel(e)) return; console.error(`raw edit failed: style learn: ${e.message}`); await sendAra(`🎬 R.O.G.U.E.'s resumed style learn didn't work: ${e.message}`); }
}
function editBatch(arg) {
  if (!enabled()) throw new Error('the editor is switched off (RAW_EDIT=off)');
  const bar = String(arg || '').indexOf('|'), list = bar < 0 ? String(arg || '') : arg.slice(0, bar), told = bar < 0 ? '' : arg.slice(bar + 1);
  const links = [...new Set(list.match(/https?:\/\/[^\s,]+/g) || [])].slice(0, 10);
  if (!links.length) throw new Error('needs a link to the raw footage (a Google Drive link works best)');
  if (active) throw new Error('an edit batch is already running; send these when it finishes');
  const fx = parseFx(told, links.length); // join / write / as is: a mistake there comes straight back, before anything starts
  const fxText = fx.parts.join(' | ');
  let notes = fx.rest;
  // "style: tate" (or "tate style") in the notes cuts it to that named profile.
  let profile = '';
  const sm = notes.match(/^\s*(?:style\s*[:=]\s*([a-z][\w-]{1,19})|([a-z][\w-]{1,19}) style)\b[\s,;.:-]*/i);
  if (sm) { profile = profileSlug(sm[1] || sm[2]); notes = notes.slice(sm[0].length).trim(); }
  const queue = fx.join ? [{ l: links.join(', '), i: 0 }] : links.map((l, i) => ({ l, i }));
  const many = queue.length;
  active = many;
  const telegram = require('./telegram');
  const send = async (text, media = []) => {
    const ara = telegram.botFor('ara');
    if (!ara || !ara.isConfigured()) return;
    await ara.sendMessage(telegram.OWNER_ID, text, { remember: true }).catch(() => {});
    for (const m of media) await ara.sendFile(telegram.OWNER_ID, 'video', m.buffer, { filename: m.filename, caption: m.caption }).catch((e) => console.error('raw edit send failed:', e.message));
  };
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const tag = many > 1 ? ` (${job.i + 1} of ${many})` : '';
      try {
        const r = await editOne(job.l, notes, profile, fxText);
        await send(`🎬 **R.O.G.U.E. → A.R.A.** Edit ready${tag}:\n   ${r.summary}`, r.media);
      } catch (e) {
        if (jobs.isCancel(e)) { console.warn('raw edit cancelled by him'); continue; }
        console.error(`raw edit failed: ${e.message}`);
        await send(`🎬 R.O.G.U.E.'s edit${tag} didn't work: ${e.message}`);
      } finally { active--; }
    }
  };
  for (let k = 0; k < Math.min(PARALLEL, many); k++) worker();
  const said = fxLine(fx), special = !!(fx.join || fx.writes.length);
  // Several links and a word like "one shot" in plain notes: they are edited one by one, so say so.
  const apart = !fx.join && many > 1 && /\b(?:join|stitch|composite|one (?:continuous |single )?shot|combine|merge|side by side|split screen)/i.test(notes) ? '. NOTE: these are being edited as separate videos; to make them one continuous shot the tag needs a "| join" part' : '';
  const pen = !special && notes.split('|').some(isAsIs) ? '. NOTE: "as is" only works together with a join or write part; this is a normal edit, cut and captioned' : !fx.writes.length && /\bhand-?writ|\bwrite\s*[:=]|\bwrit(?:e|ten) (?:on|across|over|["“])|\bwrit(?:e|ten|ing)\b(?:(?!caption|hook|title|description)[^"“”|]){0,30}(?:["“]|\s['‘])/i.test(notes) ? '. NOTE: no handwriting was added; that needs a part like | write: "the words" at 2s' : '';
  return `editing ${many} video${many === 1 ? '' : 's'} now${said ? ` (${said})` : ''}${many > 1 ? `, ${PARALLEL} at a time` : ''}; each comes to him from A.R.A. on Telegram, and to his Drive, as it finishes (${fx.join ? 'joining takes some minutes longer than a plain edit' : 'a few minutes each'})${apart}${pen}`;
}

const RAW_EDIT_TOOLS = ` - [RAW_EDIT: Drive link to his raw footage (several links, comma-separated, for a batch) | notes for this edit] — R.O.G.U.E. edits his own recordings into finished 9:16 videos: best take of each line, retakes and stumbles dropped, dead air cut, word-by-word captions, a hook, punch-in zooms, title cards, music from his Drive folder, all to his style profile. Runs in the background; each one comes to him from A.R.A. and lands in his Drive. Say it's started, never that it's done.
   Two more things she does inside any [RAW_EDIT], as extra | parts:
   · ONE SHOT OUT OF SEPARATE TAKES (compositing): [RAW_EDIT: link 1, link 2 | join] plays the takes one after the other as one continuous shot (the next one lined up with the last, light and colour matched, the cut hidden); the order is the order of the links. [RAW_EDIT: link 1, link 2 | join: top from 1, bottom from 2] makes one picture of takes that play together (top / bottom / left / right / middle, with a size like "bottom 40% from 2", or "box 10 55 80 40 from 2" = left, top, width, height in %; "bottom from 2 at 3s" brings it in later; "sound from 1" picks whose sound). Up to 6 takes, any footage: talking, screen recordings, silent. A joined shot is not cut up; write "| join, cut" (one after the other only) to have retakes and dead air taken out too. Without | join, several links are separate videos.
   · HANDWRITING THAT WRITES ITSELF: | write: "Built from scratch" at 2s, over 3s, middle, gold, with pen — the words are written stroke by stroke over the video. Words in quotation marks (English, 90 characters at most); everything after them is optional: when (at 2s in the finished video, or on "the words he says"), over = how long the writing takes, until 9s or for 4s = when it goes (else it stays), at the end = the last seconds, top / middle / bottom or 50% 30%, a colour or #hex (else the ink that reads best there), small / big / huge, print (else joined script), with pen (shows the pen). Up to 6 write parts, one piece of words in each.
   · | as is — with either of those, leaves the rest of the footage alone: no cuts, captions, hook or music ("| as is, no sound" takes its sound off too).
 - [STYLE_LEARN: his Instagram handle, or links to his reels] — watch his newest 15 edits (or count=N, max 30, e.g. [STYLE_LEARN: tarellb01 count=15]) and build the style profile every edit follows. [STYLE_LEARN: tate: link, link] builds a separate named profile (here "tate") from videos he hand-picks (X posts with a video, Instagram, TikTok, YouTube links); a [RAW_EDIT: link | style: tate, notes] is then cut to that profile instead of his own. [STYLE_NOTE: a correction he gave] — add one of his style corrections ("no zooms", "captions in the middle", "shorter hooks"); [STYLE_NOTE: tate: correction] goes to the named profile.`
  + '\n' + require('./profileHistory').TOOLS;

async function tag(name, arg) {
  if (name === 'RAW_EDIT') return editBatch(arg);
  if (name === 'STYLE_LEARN') return learnStyle(arg);
  if (name === 'STYLE_NOTE') return addStyleNote(arg);
  return '';
}

module.exports = { parseFx, bareOff, leftOff, allOfIt, splitParts, fxLine, wholeFit, keepSilent, unmap, editOneInner, editBatch, splitCount, STYLE_LEARN_COUNT, learnStyleInner, resumeEdit, resumeStyleLearn, editDirFor, splitProfile, keyFor, tag, lines, parsePlan, segments, remap, cutLength, videoChain, audioChain, titleAss, renderPrefs, styleText, RAW_EDIT_TOOLS, enabled, TAIL };
