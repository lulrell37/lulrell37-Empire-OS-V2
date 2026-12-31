// R.O.G.U.E.'s traced handwriting: words written on screen stroke by stroke, over
// any footage, inside a normal [RAW_EDIT] (server/rawEdit.js), asked for with a
//   | write: "Built from scratch" at 2s, over 3s, middle, gold, with pen
// part. The letters are single pen lines (server/penFont.json: "script", a joined
// cursive, and "print"), rounded into curves, joined where one letter runs into the
// next, and written at a hand's pace: slower round the bends, a short hop between
// strokes, the dots and crosses after the word. It is drawn here, frame by frame, as
// a see-through picture track that ffmpeg lays over the edit. No AI, no outside tool.
// node server/scripts/test-handwriting.js.
const fs = require('fs');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const W = 1080, H = 1920, FPS = 30;
const MAX_CHARS = 90, MAX_WRITES = 6;
const COLORS = {
  white: [250, 248, 242], black: [18, 17, 16], gold: [240, 200, 120], yellow: [255, 226, 64], red: [226, 46, 44], blue: [56, 128, 246],
  green: [62, 200, 92], pink: [255, 108, 176], purple: [156, 92, 238], orange: [255, 142, 40], silver: [205, 210, 216], grey: [150, 152, 156], gray: [150, 152, 156],
};
const SIZES = { small: 0.7, big: 1.35, large: 1.35, huge: 1.8 };
let FONT = null;
const font = () => (FONT = FONT || JSON.parse(fs.readFileSync(`${__dirname}/penFont.json`, 'utf8')));

// --- what he asked for ---------------------------------------------------------

const QUOTED = /["“”]([^"“”]+)["“”]/;

// The text a pen can write: accents taken off, curly marks made plain. Emoji are left
// out (and named); a letter from an alphabet the pen doesn't know is an error, never a gap.
function penText(raw, style = 'script') {
  const f = font()[style] || font().script;
  const left = [], bad = [];
  const plain = String(raw || '').normalize('NFKC').replace(/[‘’‚′`]/g, "'").replace(/[“”„″]/g, '"').replace(/[–—−‐‑]/g, '-').replace(/…/g, '...').replace(/[•·]/g, '-');
  let out = '';
  for (const ch of plain) {
    if (ch === '\n') { out += '\n'; continue; }
    if (/\s/.test(ch)) { out += ' '; continue; }
    if (f[ch]) { out += ch; continue; }
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
    if (base && [...base].every((c) => f[c])) { out += base; continue; }
    if (/[\p{Extended_Pictographic}\p{M}\p{Cf}\p{Emoji_Modifier}\p{Regional_Indicator}]/u.test(ch)) { if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(ch)) left.push(ch); continue; }
    bad.push(ch);
  }
  if (bad.length) throw new Error(`the pen can't write ${[...new Set(bad)].slice(0, 5).map((c) => `"${c}"`).join(', ')} (English letters, numbers and common signs only)`);
  out = out.replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').trim();
  return { text: out, left };
}

// Every time he gives is read the same way: first how it is measured (from the start, back from the end,
// part of the way through), then what it is for, from the words in front of it ("at", "vanishes", "over").
// A time that can't be placed is an error that says so, never a guess.
const NUM = '\\d+(?::\\d{1,2})?(?:\\.\\d+)?', UNIT = '(?:seconds?|secs?|s)\\b', ITS = '(?:video|clip|edit|shot|reel|film|footage|recording|time|thing)';
const secs = (s) => { const [a, b] = String(s).split(':'); return b === undefined ? Number(a) : Number(a) * 60 + Number(b); };
const COUNT = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };
const plainTimes = (s) => s
  .replace(/\bfad(?:e|es|ing)[ -]in\b/gi, 'appears').replace(/(\d+)\s*ms\b/gi, (_, v) => `${Number(v) / 1000}s`).replace(/\bhalf (?:a )?(?:second|sec)\b/gi, '0.5s').replace(/\ba (?:couple|few)(?: of)? (?:seconds|secs)\b/gi, (m) => (/couple/i.test(m) ? '2s' : '3s'))
  .replace(new RegExp(`\\b(${Object.keys(COUNT).join('|')})(?: more)? (second|sec|minute|min)(s?)\\b`, 'gi'), (_, n, u, e) => `${COUNT[n.toLowerCase()]} ${u}${e}`)
  .replace(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m(?=\d|\b))\s*(?:(?:and\s*)?(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)?\b)?/gi, (_, m, x) => `${Number(m) * 60 + Number(x || 0)}s`);
const THE_END = `(?:(?:the|its?|this|that|very|whole|finished|${ITS})\\s+)*(?:end(?:s|ing)?|finish(?:es)?|(?:is |'s )?over|stops)\\b(?:\\s+of\\s+(?:the\\s+)?(?:whole\\s+)?(?:it|this|${ITS})\\b)?`;
const GOES = /^(?:gone|disappear\w*|vanish\w*|end|ends|ended|ending|fad(?:e|es|ed|ing)|off|stop(?:s|ped|ping)?|remov\w*|clear(?:s|ed|ing)?|eras\w*|hid(?:e|es|den|ing)|away|wip(?:e|es|ed|ing)|exit\w*|dismiss\w*|drop(?:s|ped|ping)?|leav(?:es|ing))$/;
const ROLE = 'at|@|from|by|on|in|it|its|is|be|to|until|till|til|through|thru|up|out|down|over|for|during|after|between|and|then|the|a|with|about|around|exactly|right|just|write|writes|writing|written|draw|draws|drawing|drawn|time|take|takes|taking|start|starts|starting|begin|begins|beginning|appear|appears|appearing|come|comes|coming|show|shows|showing|pop|pops|enter|enters|hold|holds|holding|stay|stays|staying|keep|keeps|last|lasts|lasting|leave|visible|go|goes|going|screen|once|when';
function readTimes(s, o) {
  const T = [], tok = (v, from, win = '') => ` \u0002${T.push({ v, from, win }) - 1}\u0002 `;
  const swap = (re, fn) => { s = s.replace(new RegExp(re, 'gi'), fn); };
  const n = (v, u) => (u === undefined ? secs(v) : u);
  swap(`(${NUM})\\s*(?:${UNIT})?\\s*(?:(?:before|from|short of)\\s+${THE_END}|early\\b|earlier\\b)`, (_, v) => tok(secs(v), 'end'));
  swap(`(${NUM})\\s*(?:${UNIT})?\\s*(?:(?:after|from|past) (?:the )?(?:very )?(?:start|beginning)(?: of (?:the )?${ITS})?|into (?:the |it\\b)?(?:${ITS})?|in(?=\\s*(?:$|[,;])))`, (_, v) => tok(secs(v), 'start'));
  swap(`(?:\\b(?:just|right|shortly|slightly|a (?:bit|little|moment|tad))\\s+)?\\bbefore\\s+${THE_END}`, () => tok(0.5, 'end'));
  swap(`\\b(?:the )?(?:very )?(?:last|final|closing) (?:(${NUM})\\s*)?${UNIT}(?: of (?:the )?${ITS})?`, (_, v) => tok(n(v, v ? undefined : 1), 'end', 'last'));
  swap(`\\b(?:the )?(?:very )?first (?:(${NUM})\\s*)?${UNIT}(?: of (?:the )?${ITS})?`, (_, v) => tok(n(v, v ? undefined : 1), 'start', 'first'));
  swap(`\\b(at|near|towards?|by|until|till|til|to|through)\\s+(?:right )?(?:the )?(?:very )?(?:end|finish)\\b(?: of (?:the )?(?:${ITS}|it)\\b)?`, (_, p) => `${/^(?:near|toward|by)/i.test(p) ? 'at' : p} ${tok(0, 'end')}`);
  swap(`\\b(until|till|til|when) (?:the |it|this )?\\s*(?:${ITS} )?(?:ends|finishes|stops|is over|'s over)\\b`, (_, p) => `${/when/i.test(p) ? 'at' : p} ${tok(0, 'end')}`);
  swap(`\\b(?:(at|from)\\s+(?:right )?(?:the )?|the )(?:very )?(?:start|beginning)\\b(?: of (?:the )?(?:${ITS}|it)\\b)?`, () => ` at ${tok(0, 'start')}`);
  swap(`\\b(?:(?:in |at |about |around )?(?:the )?middle of (?:the )?${ITS}|half ?way(?: through| into| in)?(?: (?:the )?${ITS}| it\\b)?)`, () => ` at ${tok(0.5, 'part')}`);
  swap(`\\b(?:all the way through|throughout|(?:for |during )?the (?:whole|entire) ${ITS})\\b(?: ${ITS})?`, () => ` at ${tok(0, 'start')}`);
  // "2-5s", "2s to 5s", "between 2 and 5"
  swap(`\\bbetween\\s+(${NUM})\\s*(?:${UNIT})?\\s*(?:and|to|-|–|—)\\s*(${NUM})(?:\\s*${UNIT})?(?!\\s*[%\\w])`, (_, a, b) => ` at ${tok(secs(a), 'start')} until ${tok(secs(b), 'start')}`);
  swap(`(\\b(?:from|at)\\s+)?(${NUM})(\\s*${UNIT})?\\s*(-|–|—|\\bto\\b|\\buntil\\b|\\btill\\b)\\s*(${NUM})(\\s*${UNIT})?(?!\\s*[%\\w])`, (all, p, a, u, _d, b, w) => (p || u || w || /:/.test(a + b) ? `${p || ''}${tok(secs(a), 'start')} until ${tok(secs(b), 'start')}` : all));
  swap(`(${NUM})\\s*${UNIT}|\\b(\\d+:\\d{2}(?:\\.\\d+)?)\\b`, (_, a, b) => tok(secs(a || b), 'start'));
  swap(`(^|[\\s,])(at|@|from|until|till|til|to|over|for|by|after|starts?|starting|taking|hold)\\s*(${NUM})(?!\\s*[%\\w:.\\u0002])`, (_, z, p, v) => `${z}${p} ${tok(secs(v), 'start')}`);
  return { T, s };
}
function setTimes(o, T, s) {
  const bit = s.split(/\u0002(\d+)\u0002/), left = [], had = {};
  const say = (t) => `${t.win ? `the ${t.win} ` : ''}${t.from === 'part' ? 'halfway' : t.from === 'end' && !t.win ? (t.v ? `${t.v}s before the end` : 'the end') : `${t.v}s`}`;
  const HOW = 'Say when it starts ("at 2s", "at 3s before the end", "in the last 3 seconds"), how long the writing takes ("over 3s") and when it goes ("until 9s", "until 1s before the end", "for 4s")';
  for (let k = 0; k + 1 < bit.length; k += 2) {
    const t = T[Number(bit[k + 1])], cut = Math.max(bit[k].lastIndexOf(','), bit[k].lastIndexOf(';')) + 1, lead = bit[k].slice(cut).trim(), words = lead.toLowerCase().split(/[\s=:]+/).filter(Boolean), next = bit[k + 2] || '';
    const has = (...w) => words.some((x) => w.includes(x)), prep = [...words].reverse().find((x) => /^(?:at|@|from|until|till|til|to|through|thru|over|for|by|after|taking|takes|take|in|during|between|and|once|when)$/.test(x)) || '';
    const unclear = (why = '') => { throw new Error(`write: "${[lead, say(t), why].filter(Boolean).join(' ')}" isn't clear. ${HOW}`); };
    if (/^\s*(?:before|after|from|into)\b/i.test(next)) unclear(next.split(/[,;]/)[0].trim());
    if (/^\s*later\b/i.test(next)) unclear('later');
    const long = /^\s*(?:long|in length)\b/i.test(next) || has('duration', 'length');
    const goes = words.some((x) => GOES.test(x)) || (has('go', 'goes', 'going') && has('out')), untilish = /^(?:until|till|til|to|through|thru)$/.test(prep);
    let role;
    if (t.win === 'first') role = untilish || goes ? 'end' : prep === 'after' || prep === 'once' ? 'start' : 'window';
    else if (t.win === 'last') role = untilish || goes ? 'end' : 'start';
    else if (goes) role = prep === 'after' || prep === 'for' ? 'hold' : 'end';
    else if (untilish) role = 'end';
    else if (long) role = 'hold';
    else if (has('done', 'finish', 'finishes', 'finished', 'finishing', 'complete', 'completed') || prep === 'by' || prep === 'and' || prep === 'between') unclear();
    else if (prep === 'over' || prep === 'taking' || prep === 'takes' || prep === 'take' || (has('time') && !has('start', 'starts', 'starting', 'begin', 'at')) || (prep === 'in' && has('written', 'drawn', 'write', 'draw', 'done'))) role = 'over';
    else if (prep === 'for' || prep === 'during' || (!prep && has('hold', 'holds', 'holding', 'stay', 'stays', 'staying', 'lasts', 'lasting', 'visible', 'keep'))) role = 'hold';
    else role = 'start';
    if ((role === 'over' || role === 'hold') && t.from !== 'start') unclear();
    if (had[role] || (role === 'window' && (had.start || had.end)) || (had.window && (role === 'start' || role === 'end'))) throw new Error(`write: "${say(t)}" is a second time for the same thing. One write: part is written once; use another write: part for another go. ${HOW}`);
    had[role] = true;
    if (role === 'window') { o.at = 0; o.until = t.v; }
    else if (role === 'over') o.over = t.v;
    else if (role === 'hold') o.hold = t.v;
    else if (role === 'start') { if (t.from === 'end') o.last = t.v; else if (t.from === 'part') o.part = t.v; else o.at = t.v; }
    else if (t.from === 'end') o.gone = t.v || null; // "until the end": it stays anyway
    else if (t.from === 'part') o.untilPart = t.v; else o.until = t.v;
    left.push(bit[k].slice(0, cut), lead.replace(new RegExp(`(?:^|(?<=[\\s=:]))(?:${ROLE})(?=$|[\\s=:])`, 'gi'), ' ').split(/\s+/).filter((x) => !GOES.test(x.toLowerCase())).join(' '), ',');
  }
  left.push(bit[bit.length - 1]);
  if (o.last != null && o.gone != null && o.gone >= o.last) throw new Error(`write: it goes (${o.gone}s before the end) before it starts (${o.last ? `${o.last}s before the end` : 'at the end'})`);
  return left.join(' ');
}
// When a piece is written and when it goes, in words, for the receipt.
function when(w) {
  const back = (v) => (v ? `${v}s before the end` : 'at the end');
  const start = w.cue ? `when he says "${w.cue}"` : w.last != null ? (w.last ? `starting ${back(w.last)}` : back(0)) : w.part != null ? 'starting halfway through' : w.at != null ? `at ${w.at}s` : '';
  const goes = w.gone != null ? `gone ${back(w.gone)}` : w.untilPart != null ? 'gone halfway through' : w.until != null ? `gone at ${w.until}s` : w.hold != null ? `gone after ${w.hold}s` : '';
  return [start, w.over ? `written over ${w.over}s` : '', goes].filter(Boolean).join(', ');
}

// `"words" at 2s, over 3s, until 9s, top, gold, big, print, with pen` -> a spec. Throws
// with what is missing, so the persona that wrote it can put it right.
function parseWrite(arg) {
  let s = ` ${String(arg || '').trim()} `;
  // 'single quotes' count too, apostrophes don't; 1m30s and 1.5 minutes are seconds.
  const kept = [];
  s = plainTimes(s.replace(/["“”][^"“”]*["“”]/g, (q) => `\u0001${kept.push(q) - 1}\u0001`)
    .replace(/(^|[\s,:=])['‘]((?:[^'‘’]|['’](?=\p{L}))+)['’](?=[\s,.;]|$)/gu, (_, a, q) => `${a}\u0001${kept.push(`"${q}"`) - 1}\u0001`))
    .replace(/\u0001(\d+)\u0001/g, (_, n) => kept[n]);
  let cue = '';
  s = s.replace(/\b(?:on|(?:when|as) (?:he|I|you) says?)\s+["“”]([^"“”]+)["“”]/i, (_, w) => { cue = w.trim(); return ' '; });
  const m = s.match(QUOTED);
  if (!m) throw new Error('write: needs the words in quotation marks, e.g. write: "Built from scratch" at 2s');
  s = s.replace(m[0], ' ');
  s = s.replace(/\b(at|from|over|until|for|start|end|begin|time|duration|length|colou?r|ink|position|size|style|pen)\s*[=:]\s*/gi, ' $1 ');
  const o = { text: '', at: null, cue, last: null, part: null, gone: null, over: null, until: null, untilPart: null, hold: null, y: null, x: null, color: null, size: 1, style: 'script', pen: false, left: [], ignored: [], extra: '' };
  const take = (re, fn) => { s = s.replace(re, (...a) => { fn(...a); return ' '; }); };
  take(/\b(?:in )?(print|script|cursive)(?: (?:letters|style|writing))?\b/i, (_, v) => { o.style = v.toLowerCase() === 'print' ? 'print' : 'script'; });
  take(/\b(?:(?:no|without|hide|hiding|(?:don['’]?t|do not|not|never) (?:show|showing|with|draw))(?: a| the| any)? pen|pen (?:no|off|false|none|hidden|not (?:shown|showing)))\b/i, () => { o.pen = false; });
  take(/\b(?:with |and )?(?:a |the )?pen(?: (?:yes|on|true|showing|visible))?\b/i, () => { o.pen = true; });
  take(/#([0-9a-f]{6})\b/i, (_, h) => { o.color = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); o.exact = true; });
  take(new RegExp(`\\b(?:in )?(${Object.keys(COLORS).join('|')})(?: ink)?\\b`, 'i'), (_, c) => { if (!o.color) o.color = COLORS[c.toLowerCase()]; });
  take(new RegExp(`\\b(${Object.keys(SIZES).join('|')})\\b`, 'i'), (_, v) => { o.size = SIZES[v.toLowerCase()]; });
  take(/\b(\d{1,3}(?:\.\d+)?)%\s*[, ]\s*(\d{1,3}(?:\.\d+)?)%/, (_, x, y) => { o.x = Math.min(100, Number(x)) / 100; o.y = Math.min(100, Number(y)) / 100; });
  const t0 = readTimes(s, o); s = t0.s;
  take(/\b(?:at |in |on |near )?(?:the )?(top|upper|middle|cent(?:er|re)|bottom|lower)(?: of (?:the )?(?:screen|frame|picture))?(?: third| half)?\b/i, (_, v) => { if (o.y == null) o.y = /top|upper/i.test(v) ? 'top' : /bottom|lower/i.test(v) ? 'bottom' : 'middle'; });
  s = setTimes(o, t0.T, s);
  // What is left: a word or two is reported as not understood; a whole phrase is a note for the edit.
  const NOISE = /\b(?:and|then|the|a|in|ink|it|its|words?|text|please|on|at|over|of|with|screen|video|footage|picture|handwritten|handwriting|colou?r|position|size|style|starting|starts?|stays?|staying|showing|there|onwards?|are|long|length|duration|to|write|writing|now|up)\b/gi, notes = [];
  for (const c of s.split(/[,;]/)) {
    const words = c.replace(NOISE, ' ').split(/\s+/).map((x) => x.replace(/^[.:]+|[.:]+$/g, '')).filter(Boolean);
    if (words.length && /\b(?:until|till|til|before|after|when|once|while)\b/i.test(c)) throw new Error(`write: "${c.trim().replace(/\s+/g, ' ')}" isn't a time the pen can follow. Give it in seconds, or on "the words he says"`);
    if (words.length > 1 && /\p{L}/u.test(words.join(''))) notes.push(c.trim().replace(/\s+/g, ' ')); else o.ignored.push(...words);
  }
  o.extra = notes.join(', ');
  const t = penText(m[1].replace(/\\n/g, '\n'), o.style);
  if (!t.text) throw new Error('write: there is nothing in those quotation marks a pen can write');
  if (t.text.length > MAX_CHARS) throw new Error(`write: that's ${t.text.length} characters; keep one piece of handwriting under ${MAX_CHARS} (use several write: parts)`);
  if (o.over !== null && !(o.over > 0)) throw new Error('write: "over" needs a time longer than 0 seconds');
  if (o.until !== null && o.at !== null && o.until <= o.at) throw new Error(`write: it ends (${o.until}s) before it starts (${o.at}s)`);
  o.text = t.text; o.left = t.left;
  return o;
}

// --- letters -> pen strokes ------------------------------------------------------

// A letter's few straight pieces -> a round curve through the same points (centripetal
// Catmull-Rom), broken where the pen really turns a corner.
function round(p, step = 6) {
  const n = p.length;
  if (n < 3) return n === 2 ? lineTo(p[0], p[1], step) : p.slice();
  const turn = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; const l = Math.hypot(...u) * Math.hypot(...v); return l ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / l))) : 0; };
  const out = [p[0]];
  const corner = p.map((_, i) => i > 0 && i < n - 1 && turn(p[i - 1], p[i], p[i + 1]) > 1.35);
  for (let i = 0; i < n - 1; i++) {
    const b = p[i], c = p[i + 1];
    const a = i === 0 || corner[i] ? [2 * b[0] - c[0], 2 * b[1] - c[1]] : p[i - 1];
    const d = i + 2 >= n || corner[i + 1] ? [2 * c[0] - b[0], 2 * c[1] - b[1]] : p[i + 2];
    const k = (u, v) => Math.max(1e-3, Math.hypot(v[0] - u[0], v[1] - u[1]) ** 0.5);
    const t0 = 0, t1 = t0 + k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
    const m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    const mix = (u, v, ta, tb, t) => { const w = (t - ta) / (tb - ta); return [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w]; };
    for (let j = 1; j <= m; j++) {
      const t = t1 + (t2 - t1) * j / m;
      const a1 = mix(a, b, t0, t1, t), a2 = mix(b, c, t1, t2, t), a3 = mix(c, d, t2, t3, t);
      out.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  return out;
}
const lineTo = (a, b, step) => { const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: m + 1 }, (_, j) => [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); };
// The last of the angles off a curve, the way a real nib rounds them; the ends stay put.
function relax(p, times = 4) {
  for (let k = 0; k < times; k++) p = p.map((q, i) => (i === 0 || i === p.length - 1 ? q : [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4]));
  return p;
}
const len = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

// One line of text -> strokes in font units, in the order a hand makes them. A letter
// that starts where the last one ended is written without lifting the pen; the dots of
// i and j and the bars of t wait until the word is done.
function lineStrokes(text, style) {
  const f = font()[style];
  const out = [];
  let x = 0, later = [];
  for (const ch of text) {
    if (ch === ' ') { out.push(...later); later = []; x += f[' '][0] * 0.8; continue; }
    const [adv, st] = f[ch];
    const strokes = st.map((s) => { const p = []; for (let i = 0; i < s.length; i += 2) p.push([s[i] + x, -s[i + 1]]); return p; });
    let body = strokes, extra = [];
    if (/[ijt]/.test(ch) && strokes.length > 1) {
      const main = strokes.reduce((a, b) => (len(b) > len(a) ? b : a));
      body = [main]; extra = strokes.filter((s) => s !== main);
    }
    body.forEach((s, i) => {
      const last = out[out.length - 1], end = last && last[last.length - 1];
      if (i === 0 && style === 'script' && end && !last.done && Math.hypot(end[0] - s[0][0], end[1] - s[0][1]) < 55) last.push(...s);
      else out.push(s.slice());
    });
    if (!/[a-z]/i.test(ch) && out.length) out[out.length - 1].done = true;
    later.push(...extra);
    x += adv;
  }
  out.push(...later);
  return { strokes: out.map((s) => (s.length > 1 ? s.filter((q, i) => !i || Math.hypot(q[0] - s[i - 1][0], q[1] - s[i - 1][1]) > 0.5) : s)), width: x };
}

// Words -> lines that keep the letters big enough to read on a phone.
function wrap(text, style, size, room) {
  const f = font()[style];
  const wide = (t) => { let x = 0; for (const c of t) x += c === ' ' ? f[' '][0] * 0.8 : f[c][0]; return x; };
  const paras = text.split('\n').filter(Boolean);
  // One paragraph over k lines, the longest line as short as it can be.
  const split = (p, k) => {
    const ws = p.split(' ').filter(Boolean), n = ws.length, memo = {};
    const go = (i, left) => {
      if (left === 1 || i === n - 1) { const t = ws.slice(i).join(' '); return { w: wide(t), lines: [t] }; }
      if (memo[`${i}|${left}`]) return memo[`${i}|${left}`];
      let b = null;
      for (let j = i + 1; j < n; j++) { const t = ws.slice(i, j).join(' '), r = go(j, left - 1), w = Math.max(wide(t), r.w); if (!b || w < b.w) b = { w, lines: [t, ...r.lines] }; }
      return (memo[`${i}|${left}`] = b);
    };
    return go(0, Math.min(k, n)).lines;
  };
  let best = null;
  for (let k = 1; k <= 5; k++) {
    const lines = paras.flatMap((p) => split(p, k));
    const scale = Math.min(0.24 * size, room / Math.max(...lines.map(wide)));
    if (!best || scale > best.scale * 1.05) best = { lines, scale };
    if (best.scale >= 0.125 * size) break;
  }
  return best;
}

// The whole thing in pixels round its own top-left corner: strokes with a time for every
// point (0..1 of the writing), its box, and how thick the pen is.
function layout(spec, room = 900) {
  const { lines, scale } = wrap(spec.text, spec.style, spec.size, room);
  const pen = Math.max(6.5, (spec.style === 'print' ? 42 : 38) * scale), gap = (spec.style === 'print' ? 1000 : 900) * scale;
  const step = Math.min(2.5, Math.max(0.7, pen / 9)); // close enough that a thin line has no beads
  const strokes = [];
  lines.forEach((t, n) => {
    const l = lineStrokes(t, spec.style);
    const px = l.strokes.map((s) => {
      const p = s.map((q) => [q[0] * scale, q[1] * scale + n * gap]);
      const bx = p.map((q) => q[0]), by = p.map((q) => q[1]), wx = Math.max(...bx) - Math.min(...bx), wy = Math.max(...by) - Math.min(...by);
      if (Math.max(wx, wy) < pen * 1.7) return [[Math.min(...bx) + wx / 2, Math.min(...by) + wy / 2]]; // a dot is one touch
      return relax(round(p, step), Math.min(24, Math.round(4 * (2.5 / step) ** 2)));
    });
    const xs = px.flat().map((q) => q[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    for (const s of px) strokes.push(s.map((q) => [q[0] - mid, q[1]]));
  });
  const all = strokes.flat();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const pts = [], hand = []; // pts: what is inked; hand: where the pen is (hops too)
  let t = 0, prev = null;
  for (const s of strokes) {
    if (prev) { const d = Math.hypot(s[0][0] - prev[0], s[0][1] - prev[1]); t += 26 * scale * 10 / 3 + d * 0.42; }
    const L = len(s);
    let done = 0;
    s.forEach((q, i) => {
      if (i) {
        const n3 = Math.round(7.5 / step), a = s[Math.max(0, i - n3)], b = s[Math.min(s.length - 1, i + n3)], p0 = s[i - 1];
        const ds = Math.hypot(q[0] - p0[0], q[1] - p0[1]);
        const u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], l = Math.hypot(...u) * Math.hypot(...v);
        const bend = l > 0 ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / l))) : 0;
        t += ds * (1 + 1.1 * Math.min(1, bend / 0.7)); done += ds;
      }
      const n4 = Math.round(10 / step), a = s[Math.max(0, i - n4)], b = s[Math.min(s.length - 1, i + n4)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const down = Math.max(-1, Math.min(1, (b[1] - a[1]) / dl)); // a pen presses on the way down
      const ends = L < pen * 1.5 ? 1 : Math.min(1, 0.62 + 0.38 * Math.min(done, L - done) / (pen * 1.6));
      pts.push({ x: q[0], y: q[1], t, r: pen / 2 * (L < pen * 0.6 ? 1.25 : (0.9 + 0.2 * down) * ends) });
      hand.push({ x: q[0], y: q[1], t, on: true, first: i === 0 });
    });
    if (L < pen) t += pen * 2; // a dot takes a moment too
    prev = s[s.length - 1];
  }
  const total = t || 1;
  for (const p of pts) p.t /= total;
  for (const p of hand) p.t /= total;
  return { pts, hand, pen, lines, box: { x0: x0 - pen, y0: y0 - pen, x1: x1 + pen, y1: y1 + pen }, length: total };
}

// How long a hand takes over it, when he didn't say.
const paceFor = (text) => Math.min(6, Math.max(0.9, 0.5 + 0.11 * String(text).replace(/\s/g, '').length));

// --- where and when ----------------------------------------------------------------

// Every write: part on the finished video's clock and frame. busy(t0, t1) gives the bands
// [top, bottom] other graphics hold in that time; the handwriting moves clear of them.
// -> [{ spec, lay, start, over, end, x, y, w, h (its box on the frame) }], and notes.
function place(specs, dur, { words = [], busy = () => [], margin = 70 } = {}) {
  const out = [], notes = [];
  const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  specs.forEach((spec, n) => {
    const name = `"${spec.text.replace(/\n/g, ' ').slice(0, 30)}"`;
    let lay = layout(spec, W - 2 * (margin + 20));
    let start = spec.at;
    if (spec.cue) {
      const want = spec.cue.split(/\s+/).map(norm).filter(Boolean), said = words.map((w) => norm(w.word));
      const i = want.length ? said.findIndex((_, k) => want.every((w, j) => said[k + j] === w)) : -1;
      if (i >= 0) start = words[i].start; else notes.push(`he never says "${spec.cue}" in the cut, so ${name} is written ${start == null ? 'near the start' : `at ${start}s`}`);
    }
    if (start == null && spec.part != null) start = dur * spec.part;
    if (start == null && spec.last != null) start = Math.max(0, dur - (spec.last || (spec.over || paceFor(spec.text)) + 1)); // the last few seconds
    if (start == null) start = Math.min(0.5 + 0.2 * n, dur * 0.1);
    let over = spec.over || paceFor(spec.text);
    const need = Math.min(Math.max(0.6, over * 0.5), dur * 0.6) + Math.min(0.5, dur * 0.15); // it is written faster before it is moved
    if (start + need > dur) {
      const was = start; start = Math.max(0, dur - need);
      if (was - start > 0.05) notes.push(`the video is ${dur.toFixed(1)}s long, so ${name} starts at ${start.toFixed(1)}s instead of ${was.toFixed(1)}s to finish in time`);
    }
    const goes = spec.gone != null ? dur - spec.gone : spec.untilPart != null ? dur * spec.untilPart : spec.until != null ? spec.until : spec.hold != null ? start + spec.hold : dur;
    const end = Math.min(dur, Math.max(goes, start + 0.8));
    if (end - goes > 0.3) notes.push(`${name} goes at ${end.toFixed(1)}s, not ${Math.max(0, goes).toFixed(1)}s: it only starts at ${start.toFixed(1)}s`);
    const room = end - start - Math.min(0.6, (end - start) * 0.2);
    if (over > room) { if (spec.over && spec.over - room > 0.05) notes.push(`${name} is written in ${room.toFixed(1)}s, not ${spec.over}s: that's all the time there is`); over = room; }
    const wantY = typeof spec.y === 'number' ? spec.y * H : { top: 420, middle: 900, bottom: 1440 }[spec.y || 'middle'];
    const wantX = spec.x == null ? W / 2 : spec.x * W;
    const fit = (v, size, lo, hi) => Math.min(Math.max(v, lo + size / 2), Math.max(lo + size / 2, hi - size / 2));
    const taken = [...busy(start, end), ...out.filter((o) => o.start < end && o.end > start).map((o) => [o.y, o.y + o.h])];
    let bw, bh, cx, cy, free = false;
    // Where he wants it; else the nearest clear height; else the same a size or two smaller.
    for (const less of [1, 0.8, 0.64]) {
      const l = less === 1 ? lay : layout({ ...spec, size: spec.size * less }, (W - 2 * (margin + 20)) * (less === 1 ? 1 : less + 0.1));
      const w = l.box.x1 - l.box.x0, h = l.box.y1 - l.box.y0;
      const clear = (y) => taken.every(([a, b]) => y + h / 2 + 24 <= a || y - h / 2 - 24 >= b);
      let y = fit(wantY, h, 130, H - 260);
      if (!clear(y)) {
        const spots = taken.flatMap(([a, b]) => [a - h / 2 - 25, b + h / 2 + 25]).filter((v) => v - h / 2 >= 130 && v + h / 2 <= H - 180 && clear(v)).sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
        free = !!spots.length; if (free) y = spots[0];
      } else free = true;
      if (free || less === 1) { lay = l; bw = w; bh = h; cx = fit(wantX, w, margin, W - margin); cy = y; }
      if (free) break;
    }
    if (free && spec.y != null && Math.abs(cy - fit(wantY, bh, 130, H - 260)) > 200) notes.push(`${name} sits ${cy < wantY ? 'higher' : 'lower'} than asked, clear of the other words on the screen`);
    if (!free) notes.push(`${name} crosses other words on the screen: there was no free room for it`);
    const x = Math.round(cx - bw / 2), y = Math.round(cy - bh / 2);
    out.push({ spec, lay, start, over, end, x, y, w: Math.ceil(bw), h: Math.ceil(bh) });
  });
  return { items: out, notes };
}

// --- drawing it ---------------------------------------------------------------------

const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
// Ink that can be read on what is behind it: his colour if he named one (with a firmer
// edge when it is close to the background), else white on dark and near-black on light.
function inkFor(color, behind, exact = false) {
  const b = behind == null ? 90 : behind.mean, busy = behind ? behind.spread > 50 : false; // light and dark both behind it: the edge has to carry it
  let ink = color || (b > 150 ? COLORS.black : COLORS.white);
  // A named colour that is close to what is behind it goes a shade deeper on light, or as bright as that
  // colour gets on dark. It is never mixed with white: red stays red, and the edge does the rest. An exact
  // #colour, white, grey and black stay just what they are.
  if (color && !exact && !busy && Math.max(...color) - Math.min(...color) > 45 && Math.abs(lum(color) - b) < 95) {
    if (b > 150) for (let k = 0; k < 1; k += 0.04) { const t = color.map((c) => c * (1 - k * 0.55)), m = lum(t), sat = 1 + k * 1.2; ink = t.map((c) => Math.min(255, Math.max(0, m + (c - m) * sat))); if (Math.abs(lum(ink) - b) >= 95) break; }
    else ink = color.map((c) => Math.min(255, c * 255 / Math.max(...color)));
  }
  const gap = Math.abs(lum(ink) - b);
  const edge = (busy ? lum(ink) > 110 : lum(ink) > b) ? [0, 0, 0] : [255, 255, 255];
  return { ink, edge, soft: gap > 120 ? 0.3 : gap > 70 ? 0.46 : 0.65, hard: busy ? 0.8 : gap > 110 ? 0 : gap > 60 ? 0.5 : 0.9 };
}

// A stylus, drawn: nib at (0,0), the barrel going up and to the right. -> [r,g,b,a] at u
// along it and v across it (both in pixels), or null.
const PEN_LEN = 560, PEN_DIR = [Math.cos(-0.98), Math.sin(-0.98)];
function penPixel(u, v) {
  if (u < -1 || u > PEN_LEN + 1) return null;
  const r = u < 16 ? 1.6 + u * 0.30 : u < 78 ? 6.4 + (u - 16) * 0.19 : 18.2;
  const a = Math.min(1, Math.max(0, r - Math.abs(v) + 0.5)) * Math.min(1, u + 1) * Math.min(1, PEN_LEN + 1 - u);
  if (a <= 0) return null;
  const q = v / r, lit = 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - q * q)), shine = Math.max(0, 1 - Math.abs(q + 0.42) / 0.16) * 0.55;
  const gold = (u >= 16 && u < 78) || (u > 92 && u < 99) || u > PEN_LEN - 26;
  const c = gold ? [222, 178, 98] : [34, 33, 36];
  return [c[0] * lit + 255 * shine, c[1] * lit + 250 * shine, c[2] * lit + 236 * shine, a];
}

// One piece of handwriting -> a see-through video of it being written, `file`. Returns
// where it goes on the frame. Only the box it needs is drawn, a dab of ink at a time, so
// it stays small however long the text is.
async function draw(item, file, { behind = null, signal = null } = {}) {
  const { lay, spec } = item;
  const { ink, edge, soft, hard } = inkFor(spec.color, behind, spec.exact);
  const pad = Math.ceil(lay.pen * 2.2 + 20);
  const dx = item.x - lay.box.x0, dy = item.y - lay.box.y0; // layout -> frame
  let x0 = item.x - pad, y0 = item.y - pad, x1 = item.x + item.w + pad, y1 = item.y + item.h + pad;
  if (spec.pen) { x1 += Math.ceil(PEN_LEN * PEN_DIR[0]) + 110; y1 += 40; y0 += Math.floor(PEN_LEN * PEN_DIR[1]) - 60; }
  x0 = Math.max(0, x0 & ~1); y0 = Math.max(0, y0 & ~1); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
  const w = (x1 - x0 + 1) & ~1, h = (y1 - y0 + 1) & ~1;
  const pts = lay.pts.map((p) => ({ x: p.x + dx - x0, y: p.y + dy - y0, t: p.t, r: p.r }));
  const A = new Uint8Array(w * h), S = new Uint8Array(w * h); // ink, and the soft edge round it
  const dab = (buf, cx, cy, r, fall, top) => {
    const R = r + fall + 1;
    const ax = Math.max(0, Math.floor(cx - R)), bx = Math.min(w - 1, Math.ceil(cx + R)), ay = Math.max(0, Math.floor(cy - R)), by = Math.min(h - 1, Math.ceil(cy + R));
    for (let y = ay; y <= by; y++) for (let x = ax, i = y * w + ax; x <= bx; x++, i++) {
      const d = Math.hypot(x - cx, y - cy);
      let a = fall <= 1 ? r + 0.5 - d : 1 - (d - r) / fall;
      if (a <= 0) continue;
      a = Math.min(1, a); if (fall > 1) a *= a;
      const v = (a * top + 0.5) | 0;
      if (v > buf[i]) buf[i] = v;
    }
  };
  const base = Buffer.alloc(w * h * 4);
  const fall = lay.pen * 2 + 12, edgeR = 2.2 + lay.pen * 0.08;
  let shown = 0;
  const frames = Math.max(2, Math.round(item.over * FPS));
  const tail = spec.pen ? Math.min(12, Math.max(0, Math.floor((item.end - item.start - item.over) * FPS))) : 0; // the pen lifts away
  const paint = (p) => {
    dab(A, p.x, p.y, p.r, 1, 255); dab(S, p.x, p.y + lay.pen * 0.12, p.r, fall, 255 * soft);
    if (hard) dab(S, p.x, p.y, p.r + edgeR, 1, 255 * hard);
    const R = Math.ceil(p.r + fall + 3), ax = Math.max(0, Math.floor(p.x - R)), bx = Math.min(w - 1, Math.ceil(p.x + R)), ay = Math.max(0, Math.floor(p.y - R)), by = Math.min(h - 1, Math.ceil(p.y + R));
    return [ax, ay, bx, by];
  };
  const mixIn = ([ax, ay, bx, by]) => {
    for (let y = ay; y <= by; y++) for (let x = ax, i = y * w + ax; x <= bx; x++, i++) {
      const a = A[i] / 255, s = S[i] / 255, o = a + s * (1 - a), j = i * 4;
      if (o <= 0) continue;
      for (let k = 0; k < 3; k++) base[j + k] = (ink[k] * a + edge[k] * s * (1 - a)) / o + 0.5;
      base[j + 3] = o * 255 + 0.5;
    }
  };
  const at = (u) => { // where the pen is at u of the writing
    let i = pts.findIndex((p) => p.t >= u); if (i < 0) i = pts.length - 1;
    const b = pts[i], a = pts[Math.max(0, i - 1)], f = b.t > a.t ? Math.max(0, Math.min(1, (u - a.t) / (b.t - a.t))) : 1;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, lift: Math.hypot(b.x - a.x, b.y - a.y) > 9 ? Math.sin(Math.PI * f) * 12 : 0 };
  };
  const ff = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(FPS), '-i', 'pipe:0', '-c:v', 'qtrle', '-pix_fmt', 'argb', file]);
  let err = ''; ff.stderr.on('data', (c) => { err = (err + c).slice(-1000); });
  ff.stdin.on('error', () => {}); // the close below says why
  const closed = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`drawing the handwriting: ffmpeg ${c}: ${err.slice(-200)}`)))); });
  closed.catch(() => {});
  let dead = false; closed.then(() => { dead = true; }, () => { dead = true; });
  try {
    for (let f = 0; f < frames + tail; f++) {
      if (signal) signal();
      if (dead) break;
      const u = Math.min(1, (f + 1) / frames);
      while (shown < pts.length && pts[shown].t <= u + 1e-9) { // small steps between points, so a fast stroke has no beads
        mixIn(paint(pts[shown])); shown++;
      }
      let pic = base;
      if (spec.pen) {
        const q = at(u), out = Math.max(0, f + 1 - frames) / 12, fade = Math.min(1, (f + 1) / 4) * (1 - out);
        const nx = q.x + out * out * 90 + q.lift * 0.6, ny = q.y - out * 50 - q.lift;
        pic = Buffer.from(base);
        if (fade > 0) stamp(pic, w, h, nx, ny, fade);
      } else pic = Buffer.from(base); // ffmpeg may still be reading the last one
      if (!ff.stdin.write(pic)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), closed.catch(() => {})]);
      await new Promise((r) => setImmediate(r)); // the server has other things to do
    }
  } catch (e) { ff.kill('SIGKILL'); throw e; } // stopped half way: nothing left running
  ff.stdin.end();
  await closed;
  return { file, x: x0, y: y0, w, h, frames: frames + tail };
}

// The pen over a frame, with its soft shadow.
function stamp(pic, w, h, nx, ny, fade) {
  const [ux, uy] = PEN_DIR, R = 34;
  const xs = [nx, nx + ux * PEN_LEN], ys = [ny, ny + uy * PEN_LEN];
  const ax = Math.max(0, Math.floor(Math.min(...xs) - R)), bx = Math.min(w - 1, Math.ceil(Math.max(...xs) + R + 70)), ay = Math.max(0, Math.floor(Math.min(...ys) - R)), by = Math.min(h - 1, Math.ceil(Math.max(...ys) + R + 70));
  const over = (j, r, g, b, a) => {
    const back = pic[j + 3] / 255, o = a + back * (1 - a);
    if (o <= 0) return;
    pic[j] = (r * a + pic[j] * back * (1 - a)) / o + 0.5; pic[j + 1] = (g * a + pic[j + 1] * back * (1 - a)) / o + 0.5; pic[j + 2] = (b * a + pic[j + 2] * back * (1 - a)) / o + 0.5; pic[j + 3] = Math.min(255, o * 255 + 0.5);
  };
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
    const j = (y * w + x) * 4;
    // the shadow falls further from the pen the higher the pen is
    const su0 = (x - nx) * ux + (y - ny) * uy, k = Math.max(0, Math.min(1, su0 / PEN_LEN)), ox = 6 + 40 * k, oy = 6 + 44 * k;
    const px = x - nx - ox, py = y - ny - oy, su = px * ux + py * uy, sv = Math.abs(px * -uy + py * ux), sr = 5 + 14 * Math.min(1, su / 80), sf = 8 + 16 * k;
    if (su > 0 && su < PEN_LEN && sv < sr + sf) over(j, 0, 0, 0, 0.34 * (1 - k * 0.55) * (1 - Math.max(0, sv - sr) / sf) * fade);
    const qx = x - nx, qy = y - ny, c = penPixel(qx * ux + qy * uy, qx * -uy + qy * ux);
    if (c) over(j, Math.min(255, c[0]), Math.min(255, c[1]), Math.min(255, c[2]), c[3] * fade);
  }
}

// The filter that lays the drawn pieces over [from] -> [to]. Input numbers start at `first`.
function overlayChain(items, first, from, to) {
  return items.map((it, i) => {
    const hold = Math.max(0, it.end - it.start - it.drawn.frames / FPS), gone = Math.min(0.35, (it.end - it.start) * 0.2);
    const fade = it.fades ? `,fade=t=out:st=${Math.max(0, it.end - it.start - gone).toFixed(3)}:d=${gone.toFixed(3)}:alpha=1` : '';
    return `[${first + i}:v]format=rgba,tpad=stop_mode=clone:stop_duration=${(hold + (it.fades ? 0 : 1)).toFixed(3)}${fade},setpts=PTS-STARTPTS+${it.start.toFixed(3)}/TB[hw${i}];` +
      `[${i ? `ho${i - 1}` : from}][hw${i}]overlay=${it.drawn.x}:${it.drawn.y}:eof_action=pass[${i === items.length - 1 ? to : `ho${i}`}]`;
  }).join(';');
}

module.exports = { W, H, FPS, MAX_CHARS, MAX_WRITES, COLORS, penText, parseWrite, when, round, lineStrokes, wrap, layout, paceFor, place, inkFor, draw, overlayChain };
