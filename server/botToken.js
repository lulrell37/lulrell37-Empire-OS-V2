// [BOT_TOKEN: persona | token] — J.A.R.V.I.S. and A.R.A., his own message only.
// Gives BATMAN, ABRAHAM or DOOM their own Telegram bot: checks the token with getMe, saves it to
// app_settings.telegram_token_<persona>, swaps the bot in and registers its webhook.
// The token is never echoed back, logged or put in a receipt (scrub).
const telegram = require('./telegram');

const TOKEN_RE = /\b\d{6,}:[A-Za-z0-9_-]{30,}\b/;
const TOKEN_RE_G = new RegExp(TOKEN_RE.source, 'g');
const WHO = ['jarvis', 'ara'];
const ALIASES = { batman: 'batman', bruce: 'batman', abraham: 'abraham', abe: 'abraham', doom: 'doom', victor: 'doom', drdoom: 'doom' };

const BOT_TOKEN_TOOLS = '- [BOT_TOKEN: persona | token] — give batman, abraham or doom their own Telegram bot from a BotFather token (checked with Telegram first, saved, webhook set; a saved token wins over an env one). Only on his own message with the token in it. One token per bot: with two tokens in his message, one tag covers both (a second tag for the other persona is fine, never skip it); the same token twice is one bot, say so. The token is never repeated back.';

const scrub = (t) => String(t == null ? '' : t).replace(TOKEN_RE_G, (x) => `${x.split(':')[0]}:…`);

function parse(arg) {
  const parts = String(arg || '').split('|');
  const who = ALIASES[String(parts[0] || '').trim().toLowerCase().replace(/[^a-z]/g, '')] || null;
  const m = TOKEN_RE.exec(parts.slice(1).join('|'));
  return { who, token: m ? m[0] : null };
}

// Every "<token> <persona>" pair in his own words (name after the token, else just before it).
function pairsIn(text) {
  const t = String(text || ''), out = [], seen = new Set();
  const hits = [...t.matchAll(TOKEN_RE_G)];
  hits.forEach((m, i) => {
    const after = t.slice(m.index + m[0].length, i + 1 < hits.length ? hits[i + 1].index : t.length);
    const before = t.slice(i ? hits[i - 1].index + hits[i - 1][0].length : 0, m.index);
    const pick = (seg, last) => { const w = (seg.toLowerCase().match(/[a-z]+/g) || []).filter((x) => ALIASES[x]); return w.length ? ALIASES[last ? w[w.length - 1] : w[0]] : null; };
    const who = pick(after, false) || pick(before, true);
    if (who && !seen.has(who)) { seen.add(who); out.push({ who, token: m[0] }); }
  });
  return out;
}

// One tag covers every pair he wrote, so a message with two tokens can't end with only one bot set up.
async function tag(arg, ctx = {}) {
  const first = await one(arg, ctx);
  const { who } = parse(arg);
  const hisText = String(ctx.asked || '');
  if (!who || /^\[(SENT ON YOUR OWN|The server restarted)/.test(hisText.trim()) || ctx.depth > 1) return first;
  const lines = [first], mine = parse(arg).token;
  for (const p of pairsIn(hisText)) {
    if (p.who === who) continue;
    if (p.token === mine) { lines.push(`BOT_TOKEN: ${p.who} got the same token as ${who}. A token is one bot, so nothing was saved for ${p.who}; ask him for a separate BotFather token for ${p.who}.`); continue; }
    lines.push(await one(`${p.who} | ${p.token}`, ctx));
  }
  return lines.join('\n');
}

async function one(arg, { persona, asked, depth } = {}) {
  if (!WHO.includes(persona)) return 'BOT_TOKEN: only J.A.R.V.I.S. and A.R.A. can do this.';
  const { who, token } = parse(arg);
  if (!who) return 'BOT_TOKEN: say which persona — batman, abraham or doom: [BOT_TOKEN: batman | token].';
  if (!telegram.SAVED_TOKEN_PERSONAS.includes(who)) return `BOT_TOKEN: ${who} has no saved-token bot.`;
  if (!token) return 'BOT_TOKEN: no BotFather token in that (it looks like 123456789:AA…).';
  // His own words only: the token has to be in what HE wrote this turn, never in a relay, a bot-sent turn or a replay.
  const hisText = String(asked || '').trim();
  if (/^\[(SENT ON YOUR OWN|The server restarted)/.test(hisText)) return 'BOT_TOKEN: not run — only on his own message.';
  if (!hisText.includes(token) || depth > 1) return 'BOT_TOKEN: not run — the token has to be in his own message this turn. Ask him to send it.';
  if (!process.env.TELEGRAM_OWNER_ID) return 'BOT_TOKEN: TELEGRAM_OWNER_ID is not set on the server, so a bot could not be locked to him.';
  let me;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(20000) });
    const d = await res.json().catch(() => ({}));
    if (!d.ok) return `BOT_TOKEN: Telegram refused that token (${scrub(d.description || res.status)}). Nothing was saved.`;
    me = d.result;
  } catch (e) { return `BOT_TOKEN: couldn't reach Telegram to check it (${scrub(e.message)}). Nothing was saved.`; }
  const s = require('./syncStore');
  const old = await s.getSetting(`telegram_token_${who}`, '');
  await s.setSetting(`telegram_token_${who}`, token);
  const bot = telegram.useToken(who, token);
  let hook = 'webhook not registered (PUBLIC_URL is not set: POST /telegram/set-webhook)';
  if (process.env.PUBLIC_URL) {
    try { await bot.setWebhook(process.env.PUBLIC_URL); hook = 'webhook registered'; }
    catch (e) { console.error(`telegram failed: bot token webhook ${who}: ${scrub(e.message)}`); hook = `saved, but the webhook failed (${scrub(e.message)}); it retries on the next boot`; }
  }
  return `BOT_TOKEN: ${who}'s bot @${me && me.username || '?'} is checked and saved; ${hook}. Open that bot and say hi (only your own chat is answered).${old ? ' (It replaced an earlier saved token.)' : ''}${telegram.BOT_TOKENS[who] ? ` It now wins over the TELEGRAM_BOT_TOKEN_${who.toUpperCase()} value in the server's environment.` : ''}`;
}

module.exports = { tag, parse, pairsIn, scrub, TOKEN_RE, BOT_TOKEN_TOOLS };
