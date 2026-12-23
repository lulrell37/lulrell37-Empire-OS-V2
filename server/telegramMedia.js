// Rich Telegram output for the persona bots: clickable links and formatting in
// text, plus photos, generated images, diagrams, charts and files.
//
// Text: replies are written in light markdown and sent as Telegram HTML
// (parse_mode HTML) — [label](url) becomes a tappable link, **bold**, _italic_,
// `code` and ``` blocks render. A chunk Telegram rejects is resent as plain text.
//
// Media tags (a persona emits them in its reply; they're stripped from the text
// and sent after it, in order):
//   [SEND_PHOTO: url | caption]        an image from the web
//   [SEND_FILE: url | caption]         any file (PDF, CSV, zip…) as a document
//   [SEND_VIDEO: url | caption] / [SEND_AUDIO: url | caption]
//   [GENERATE_IMAGE: prompt]           AI image (OpenAI only, no backup provider)
//   [DIAGRAM: mermaid source]          flowchart / sequence / mind map… as a PNG
//   [CHART: Chart.js config JSON]      bar / line / pie… as a PNG (QuickChart)
//   [ARTWORK: prompt]                  finished artwork, OpenAI image model ONLY (picked at runtime, server/openaiImage.js) (no backup providers, by design)
//   [DESIGN: kind | headline | subtext | brand | notes]  a finished design, exact text (server/designRender.js)
//   [SEND_LOCATION: lat | lon]         a map pin
//   [TRADE_CHART: SYMBOL | timeframe]  a marked-up candlestick chart (server/talonChart.js)
// A markdown image in the reply — ![alt](url) — is sent as a photo too.

const MEDIA_TAGS = new Set(['SEND_PHOTO', 'SEND_IMAGE', 'SEND_FILE', 'SEND_DOCUMENT', 'SEND_VIDEO', 'SEND_AUDIO',
  'GENERATE_IMAGE', 'DIAGRAM', 'CHART', 'SEND_LOCATION', 'TRADE_CHART', 'DESIGN', 'ARTWORK']);

// --- text -------------------------------------------------------------------

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

// Light markdown -> Telegram HTML. Code is pulled out first so nothing inside it
// gets formatted; everything else is escaped before tags are added back.
function toTelegramHtml(text) {
  const keep = [];
  const hold = (html) => `\u0000${keep.push(html) - 1}\u0000`;
  let s = String(text || '');
  s = s.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_, code) => hold(`<pre>${esc(code.replace(/\n$/, ''))}</pre>`));
  s = s.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${esc(code)}</code>`));
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => hold(`<a href="${escAttr(url)}">${esc(label)}</a>`));
  s = esc(s);
  s = s.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
  s = s.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
  s = s.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)]);
}

// What the voice note reads: link labels instead of markdown, no raw URLs, no
// markdown punctuation.
function forSpeech(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'the link')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*_~`#]+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// What a Confirm card says out loud: the same content as the text. Very long ones
// (a build spec, an email) stop at the cap and point to the text.
function confirmScript({ label, detail }, cap = 5000) {
  const full = forSpeech(`${label}?\n\n${detail || ''}`);
  const body = full.length > cap ? `${full.slice(0, cap).replace(/\s+\S*$/, '')}. The rest is in the text.` : full;
  return `${body}\n\nTap Confirm or Cancel.`;
}

// Markdown images in the reply become photos; returns the text without them.
function pullMarkdownImages(text) {
  const media = [];
  const out = String(text || '').replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_, alt, url) => {
    media.push({ name: 'SEND_PHOTO', url, caption: alt });
    return '';
  });
  return { text: out.replace(/\n{3,}/g, '\n\n').trim(), media };
}

// --- media ------------------------------------------------------------------

const splitArg = (arg) => {
  const i = String(arg).indexOf('|');
  return i < 0 ? [String(arg).trim(), ''] : [arg.slice(0, i).trim(), arg.slice(i + 1).trim()];
};

// Tags from a reply -> media items, deduped, in order.
function mediaFromTags(tags) {
  const out = [];
  const seen = new Set();
  for (const { name, arg } of tags) {
    if (!MEDIA_TAGS.has(name) || !arg) continue;
    const key = `${name}:${arg}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (name === 'GENERATE_IMAGE' || name === 'ARTWORK' || name === 'DESIGN' || name === 'DIAGRAM' || name === 'CHART' || name === 'TRADE_CHART') out.push({ name, arg });
    else {
      const [url, caption] = splitArg(arg);
      out.push({ name, url, caption });
    }
  }
  return out;
}

// One OpenAI images call with the model picked at runtime (server/openaiImage.js). A "model
// does not exist / not found" answer refreshes the model list once and retries with the newest.
async function openaiImages(params, opts = {}) {
  const oi = require('./openaiImage');
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('openai: OPENAI_API_KEY is not set (images use OpenAI only, no backup provider)');
  const doFetch = opts.fetch || fetch;
  const call = async (model) => {
    let res;
    try {
      res = await doFetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, n: 1, ...params }),
        signal: AbortSignal.timeout(opts.timeoutMs || 240000),
      });
    } catch (e) { throw new Error(`openai: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`); }
    if (res.ok) return { d: await res.json() };
    let msg = '';
    try { const j = await res.json(); msg = (j.error && j.error.message) || JSON.stringify(j); } catch { msg = ''; }
    return { status: res.status, msg: String(msg) };
  };
  let model = await oi.imageModel(opts);
  let r = await call(model);
  if (!r.d && oi.modelMissing(r.status, r.msg)) {
    const fresh = await oi.imageModel({ ...opts, refresh: true });
    console.warn(`artwork: model ${model} not found, retrying with ${fresh}`);
    model = fresh;
    r = await call(model);
  }
  if (!r.d) throw new Error(`openai ${r.status}: ${r.msg.slice(0, 300)}`);
  return r.d;
}

// OpenAI image model ONLY (owner, 2026-11-28: "why are you giving me photos from Pollinations"):
// no Pollinations, no xAI. If OpenAI fails, the error says what OpenAI said.
async function generateImage(prompt) {
  if (!process.env.OPENAI_API_KEY) throw new Error('no OPENAI_API_KEY on the server (image generation is OpenAI only)');
  const d = await openaiImages({ prompt, size: '1024x1024', quality: 'medium' }, {});
  const img = (d.data || [])[0] || {};
  if (img.b64_json) return Buffer.from(img.b64_json, 'base64');
  if (img.url) return img.url;
  throw new Error('openai: no image returned');
}

// Real finished artwork (S.E.L.E.N.E.). OpenAI image model ONLY (picked at runtime, server/openaiImage.js): no Pollinations, no xAI,
// no fallback of any kind (Mr. Burrus, 2026-11-28: "no backups"). A failure is reported
// as what OpenAI said. Size follows the prompt: widescreen / banner / landscape is
// 1536x1024, portrait / vertical / story is 1024x1536, else 1024x1024.
function artworkSize(prompt) {
  const t = String(prompt);
  if (/\b(wide ?screen|banner|landscape|cover|horizontal)\b/i.test(t)) return '1536x1024';
  if (/\b(portrait|vertical|story|poster|tall)\b/i.test(t)) return '1024x1536';
  return '1024x1024';
}

async function generateArtwork(prompt, opts = {}) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('openai: OPENAI_API_KEY is not set (artwork uses OpenAI only, no backup provider)');
  const size = opts.size || artworkSize(prompt);
  const d = await openaiImages({ prompt: String(prompt).slice(0, 4000), size, quality: 'high' }, opts);
  const img = (d.data || [])[0] || {};
  if (img.b64_json) return Buffer.from(img.b64_json, 'base64');
  throw new Error('openai: no image returned');
}

// Mermaid -> PNG. Kroki first, mermaid.ink as the fallback.
async function renderDiagram(src) {
  const code = String(src).replace(/^```(?:mermaid)?\s*|\s*```$/g, '').trim();
  const errs = [];
  try {
    const res = await fetch('https://kroki.io/mermaid/png', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: code });
    if (!res.ok) throw new Error(`kroki ${res.status}: ${(await res.text()).slice(0, 160)}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (e) { errs.push(e.message); }
  try {
    const b64 = Buffer.from(code, 'utf8').toString('base64url');
    const res = await fetch(`https://mermaid.ink/img/${b64}?type=png&bgColor=white`);
    if (!res.ok) throw new Error(`mermaid.ink ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (e) { errs.push(e.message); }
  throw new Error(`couldn't render the diagram (${errs.join(' | ')})`);
}

async function renderChart(config) {
  let chart;
  try { chart = JSON.parse(config); } catch { chart = String(config); } // QuickChart also takes JS-ish config strings
  const res = await fetch('https://quickchart.io/chart', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chart, width: 900, height: 540, format: 'png', backgroundColor: 'white', version: '4' }),
  });
  if (!res.ok) throw new Error(`quickchart ${res.status}: ${(await res.text()).slice(0, 160)}`);
  return Buffer.from(await res.arrayBuffer());
}

// One picture made (or fetched) ahead of sending, so A.R.A. can look at it before she grades it (gradeEyes.js): { png, filename, caption }.
async function renderPicture(it) {
  const grab = async (url) => {
    const u = new URL(url), h = u.hostname;
    if (!/^https?:$/.test(u.protocol) || !h.includes('.') || /^[\d.]+$|:|\.(?:local|internal)$/i.test(h)) throw new Error('not a public picture link');
    const res = await fetch(u, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`the picture link answered ${res.status}`);
    if (Number(res.headers.get('content-length')) > 12e6) throw new Error('picture too big to look at');
    return Buffer.from(await res.arrayBuffer());
  };
  switch (it.name) {
    case 'GENERATE_IMAGE': { const r = await generateImage(it.arg); return { png: Buffer.isBuffer(r) ? r : await grab(r), caption: it.arg.slice(0, 1000) }; }
    case 'ARTWORK': return { png: await generateArtwork(it.arg), filename: 'artwork.png', caption: it.arg.slice(0, 1000) };
    case 'DESIGN': { const d = await require('./designRender').designFromTag(it.arg); return { png: d.png, filename: `${d.kind}.png`, caption: d.caption }; }
    case 'DIAGRAM': return { png: await renderDiagram(it.arg), filename: 'diagram.png' };
    case 'CHART': return { png: await renderChart(it.arg), filename: 'chart.png' };
    case 'SEND_PHOTO': case 'SEND_IMAGE': return { png: await grab(it.url) };
    default: throw new Error(`${it.name} is not a picture`);
  }
}

// Send each item; returns a warning line per failure (nothing for successes —
// the media itself is the receipt).
async function sendMedia(bot, chatId, items) {
  const warnings = [];
  for (const it of items) {
    try {
      if (it.buffer && !it.kind && !/^SEND_(?:VIDEO|AUDIO|FILE|DOCUMENT)$/.test(it.name)) { // already made and looked at (gradeEyes.js): send that very picture
        await bot.sendChatAction(chatId, 'upload_photo');
        await bot.sendFile(chatId, 'photo', it.buffer, { log: false, filename: it.filename, caption: it.caption });
        continue;
      }
      switch (it.name) {
        case 'GENERATE_IMAGE':
          await bot.sendChatAction(chatId, 'upload_photo');
          await bot.sendFile(chatId, 'photo', await generateImage(it.arg), { log: false, caption: it.arg.slice(0, 1000) });
          break;
        case 'ARTWORK':
          await bot.sendChatAction(chatId, 'upload_photo');
          let art;
          try { art = await generateArtwork(it.arg); } catch (e) {
            console.error(`artwork failed: ${e.message}`);
            require('./loud').tellAra('artwork', `Artwork failed: ${String(e.message).slice(0, 300)}`).catch(() => {});
            throw e;
          }
          await bot.sendFile(chatId, 'photo', art, { log: false, filename: 'artwork.png', caption: it.arg.slice(0, 1000) });
          break;
        case 'DESIGN': {
          await bot.sendChatAction(chatId, 'upload_photo');
          const d = await require('./designRender').designFromTag(it.arg);
          await bot.sendFile(chatId, 'photo', d.png, { log: false, filename: `${d.kind}.png`, caption: d.caption });
          break;
        }
        case 'DIAGRAM':
          await bot.sendChatAction(chatId, 'upload_photo');
          await bot.sendFile(chatId, 'photo', await renderDiagram(it.arg), { log: false, filename: 'diagram.png' });
          break;
        case 'CHART':
          await bot.sendChatAction(chatId, 'upload_photo');
          await bot.sendFile(chatId, 'photo', await renderChart(it.arg), { log: false, filename: 'chart.png' });
          break;
        case 'TRADE_CHART': {
          await bot.sendChatAction(chatId, 'upload_photo');
          const c = await require('./talonChart').buildChart(it.arg);
          await bot.sendFile(chatId, 'photo', c.png, { log: false, filename: `${c.symbol}-${c.tf}.png`, caption: c.caption });
          break;
        }
        case 'SEND_LOCATION': {
          const lat = parseFloat(it.url);
          const lon = parseFloat(it.caption);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('needs "lat | lon"');
          await bot.tg('sendLocation', { chat_id: chatId, latitude: lat, longitude: lon });
          break;
        }
        default: {
          if (it.buffer) { // held in memory: a rendered clip ([CLIP_SCAN]) or a browser screenshot ([BROWSE], kind 'photo')
            const k = it.kind || 'video';
            await bot.sendChatAction(chatId, k === 'photo' ? 'upload_photo' : 'upload_video');
            await bot.sendFile(chatId, k, it.buffer, { log: false, filename: it.filename, caption: it.caption });
            break;
          }
          const kind = { SEND_PHOTO: 'photo', SEND_IMAGE: 'photo', SEND_VIDEO: 'video', SEND_AUDIO: 'audio' }[it.name] || 'document';
          if (!/^https?:\/\//i.test(it.url)) throw new Error(`not a link: ${it.url.slice(0, 80)}`);
          await bot.sendChatAction(chatId, kind === 'photo' ? 'upload_photo' : kind === 'video' ? 'upload_video' : 'upload_document');
          await bot.sendFile(chatId, kind, it.url, { log: false, caption: it.caption });
        }
      }
    } catch (e) {
      console.error(`tg ${bot.personaId} ${it.name}:`, e.message);
      warnings.push(`${it.name.toLowerCase().replace(/_/g, ' ')} failed: ${e.message.slice(0, 200)}`);
    }
  }
  return warnings;
}

// Prompt block, shared by A.R.A. and every other persona's tool list.
const MEDIA_TOOLS = ` LINKS, PHOTOS, DIAGRAMS, FILES — there's no limit on what you can show him here:
 - Links: write [label](https://…) and it's a tappable link; bare URLs are tappable too. Give him the real link whenever you mention a site, article, product, place or source — from a search result, never a made-up URL. **bold**, _italic_ and \`code\` render.
 - [SEND_PHOTO: image url | caption] — a real image from the web (a product, a place, a person, a screenshot). Use direct image URLs from search results.
 - [GENERATE_IMAGE: detailed prompt] — create an image (concept art, a logo idea, a mockup, a visual, anything he asks to see).
 - [DIAGRAM: mermaid source] — a flowchart, sequence, org chart, mind map, timeline or gantt, rendered as an image. Write valid Mermaid (e.g. "flowchart TD; A[Lead] --> B[Call] --> C[Close]"); no literal ] closing the tag early — use quotes or () in labels when needed.
 - [CHART: Chart.js config as JSON] — a bar/line/pie/doughnut chart rendered as an image, e.g. {"type":"bar","data":{"labels":["Jan","Feb"],"datasets":[{"label":"Revenue","data":[1200,1900]}]}}.
 - [SEND_FILE: file url | caption] / [SEND_VIDEO: url | caption] / [SEND_AUDIO: url | caption] — send a document (PDF, CSV…), video or audio by link.
 - [SEND_LOCATION: latitude | longitude] — drop a map pin.
 Several in one reply is fine; they arrive right after your text. Don't say "I can't send images/links" — you can.`;

module.exports = { MEDIA_TAGS, MEDIA_TOOLS, toTelegramHtml, forSpeech, confirmScript, pullMarkdownImages, mediaFromTags, sendMedia, renderPicture, generateArtwork, artworkSize };
