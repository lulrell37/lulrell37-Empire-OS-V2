// A.R.A.'s tools, only the ones a message needs (owner, 2026-12-18: "I just want ara to work how she's supposed to work… she doesn't
// think for herself at all, she does simple stuff wrong"). Every message carried the instructions for 224 command tags (~46,000
// characters: Etsy shipping profiles, website desk, usage reports…) in front of "save this to Drive". Her everyday tools are always
// there; the special ones come in when the message or the last few messages are about them, and she can open any of them herself with
// [TOOLS: name]. Nothing is taken away: every tag still works whether its instructions are loaded or not. This only picks what
// she READS; it never decides what he means or starts anything. ARA_TOOL_GROUPS=off loads everything, as before.
// node server/scripts/test-ara-rules.js
const GROUPS = {
  trading: { what: 'T.A.L.O.N.: stop / start trading, scans, his orders, stops and targets, charts, strategies, account',
    tags: 'TRADING_OFF, TRADING_ON, TRADING_STATUS, TALON_RUN, TALON_UPDATE, TRADE_POSITIONS, TRADE_CHART, TRADE_STATS, TALON_STRATEGY, PAPER_TEST, TRADE_ACCOUNT',
    when: /\b(talon|trad(e|es|ing|er)|gold|xau|bitcoin|btc|nasdaq|nas100|forex|euro?|eurusd|gbp|pound|yen|usdjpy|market|stop[- ]?loss|take profit|break ?even|scalp|swing|position|chart|p ?(and|&) ?l|demo|live account|strateg|broker|tradelocker|retest|entry)/i },
  shops: { what: 'Etsy, Printify and Shopify: listings, orders, products, photos, prices',
    tags: 'ETSY_LISTINGS, ETSY_LISTING_EDIT, ETSY_LISTING_CREATE, ETSY_SALES, PRINTIFY_SAMPLES, PRINTIFY_PRODUCT, SHOPIFY_PRODUCTS…',
    when: /\b(etsy|printify|shopify|listings?|shop|store|case|cases|phone case|mock ?ups?|shirts?|hoodie|merch|noir|zodiac|blessed visionary|clothing|orders?|shipping|sku|print on demand|products?|drafts?|sales)\b/i },
  ads: { what: 'ElevenLabs ads: music, sound effects, voiceover, video', tags: 'ELEVEN_CREATE, ELEVEN_TOOLS',
    when: /\b(eleven ?labs|ads?|advert|commercial|voice ?over|jingle|music|sound effect|sfx)\b/i },
  video: { what: 'R.O.G.U.E.: raw edits, clip watching, learned styles', tags: 'RAW_EDIT, AUTO_CLIP, STYLE_LEARN, STYLE_HISTORY, VOICE_PROFILE',
    when: /\b(rogue|clips?|edit(s|ing)?|footage|raw|montage|reels?|channel|youtube|captions?|style|tate|videos?)\b/i },
  websites: { what: 'the website desk: sites built for local businesses', tags: 'SITE_DESK, SITE_APPROVE, SITE_REVISE, SITE_DROP, SITE_OFFER',
    when: /\b(web ?sites?|site desk|sites?|landing page|scout|empire digital|local business)/i },
  projects: { what: 'client projects and code builds', tags: 'PROJECT_START, DELEGATE, PROJECT_DONE, BUILD_REQUEST',
    when: /\b(project|client|delegate|the firm|build|github|feature|app|code)\b/i },
  news: { what: 'W.O.K.E., theory of the day, breaking news, news times', tags: 'WOKE_READ, X_STORIES, THEORY_NOW, NEWS_TIMES, NEWS_NOW, BREAKING_NOW',
    when: /\b(news|updates?|going on|happening|latest|woke|wire|theor(y|ies)|conspirac|breaking|headline|twitter|on x|politic|trump|congress|election)/i },
  social: { what: 'A.T.L.A.S.\'s stock calls, S.E.L.E.N.E.\'s Instagram watch, S.C.R.I.B.E.\'s weekly scripts', tags: 'STOCK_PICKS, STOCK_DESK, INSTAGRAM_WATCH, MONDAY_SCRIPTS',
    when: /\b(stocks?|shares?|invest|etf|instagram|insta|ig|followers|trending|trends?|scripts?|scribe|content)\b/i },
  reads: { what: 'H.A.V.E.N.\'s check-ins and his watch, S.T.E.P.H.A.N.I.E.\'s books and idea cards', tags: 'CHECKUPS, HEALTH_DATA, BOOKS, IDEA_CARDS',
    when: /\b(haven|health|watch|sleep|slept|steps|heart rate|energy|sore|check-? ?ins?|stephanie|books?|idea cards?|calories|meals?|ate|workout|train)/i },
  system: { what: 'usage reports, logins and keys, bot tokens, chat-log notes, memory checks', tags: 'WORKER_USAGE, TRANSCRIBE_USAGE, GROK_LOGIN, GROK_STATUS, BOT_TOKEN, CHAT_LOG, MEMORY_CHECK, TG_USER_API',
    when: /\b(usage|cost(s|ing)?|credits?|tokens?|log ?in|grok|api|keys?|chat logs?|memory|backfill|bot ?father|bots?|subscription|whisper|telegram)\b/i },
};
const ALIAS = { talon: 'trading', trade: 'trading', etsy: 'shops', printify: 'shops', shopify: 'shops', shop: 'shops', store: 'shops', elevenlabs: 'ads', rogue: 'video', clips: 'video', sites: 'websites', website: 'websites', firm: 'projects', builds: 'projects', woke: 'news', stocks: 'social', instagram: 'social', haven: 'reads', health: 'reads', books: 'reads', usage: 'system', logins: 'system' };

const on = () => String(process.env.ARA_TOOL_GROUPS || '').toLowerCase() !== 'off';

// Which groups this message needs: his words, plus the last few messages so "do it" keeps the tools of what they were just on.
function pick(userText, history = []) {
  if (!on()) return Object.keys(GROUPS);
  const recent = history.slice(-4).map((m) => String((m && m.content) || '').slice(-1500)).join('\n');
  const text = `${String(userText || '').slice(0, 6000)}\n${recent}`;
  return Object.keys(GROUPS).filter((k) => GROUPS[k].when.test(text));
}

function index(loaded = []) {
  const left = Object.keys(GROUPS).filter((k) => !loaded.includes(k));
  if (!left.length) return '';
  return ` MORE TOOLS YOU HAVE (their instructions aren't loaded for this message). If he needs one, emit [TOOLS: name] by itself and you get its instructions back at once, then do it in the same turn. Never say you can't do something on this list:
${left.map((k) => ` - ${k}: ${GROUPS[k].what} (${GROUPS[k].tags})`).join('\n')}`;
}

// "[TOOLS: etsy, trading]" → group keys
function named(arg) {
  const w = String(arg || '').toLowerCase().split(/[\s,|]+/).filter(Boolean);
  return [...new Set(w.map((x) => (GROUPS[x] ? x : ALIAS[x])).filter(Boolean))];
}

module.exports = { GROUPS, pick, index, named, on };
