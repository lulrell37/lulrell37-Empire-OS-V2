// T.A.L.O.N. -> A.R.A. -> Mr. Burrus. Every trade T.A.L.O.N. opens, closes or
// loses (rejected / never filled) is sent to the owner on A.R.A.'s Telegram bot,
// and goes into A.R.A.'s Telegram history so she can talk about it when he
// replies ("why'd he take that gold short?"). Plus a nightly recap (9 PM ET,
// TRADE_RECAP=off to stop) of the day's trades and what's still open.
//
// Fire-and-forget: an alert failing never holds up or breaks a trade. Trade
// alerts are text only (`alert: true`, short notifications, owner's build list
// 2026-12-11/12); longer pass-offs and the recap go out as a voice note from
// A.R.A. and then the text (voiceAll.shortNotification decides).
// araNote() is the same delivery for anything else headed to him through
// A.R.A. (W.I.R.E.'s news briefs and 8:30 data reads).
const { query } = require('./db');
const { syncedRows, todayET } = require('./syncStore');

const NAMES = { XAUUSD: 'Gold', BTCUSD: 'Bitcoin', NAS100: 'Nasdaq 100', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY' };
const nameOf = (sym) => NAMES[sym] ? `${NAMES[sym]} (${sym})` : sym;
const money = (n) => (n == null ? '—' : `${n < 0 ? '-' : '+'}$${Math.abs(Number(n)).toFixed(2)}`);
const px = (n) => (n == null || n === '' ? '—' : String(n));

// Whose message A.R.A. is passing on: opts.from, else the persona named on its first
// line ("🩺 H.A.V.E.N. → A.R.A.", "📈 T.A.L.O.N. just opened…"); null when it's hers.
function passedFrom(text, from) {
  if (from) return from === 'ara' ? null : from;
  const { relayFrom } = require('./personaVoice');
  const who = relayFrom(String(text || '').replace(/\*\*/g, ''), true);
  if (!who) return null;
  const id = require('./personas').resolvePersonaId(who);
  return id && id !== 'ara' ? id : null;
}
// Whatever a persona passes to him through A.R.A. also goes into that persona's own
// Telegram history (owner, 2026-11-26: "whatever a persona passes they should have
// memory of it if I wanted to continue with them 1 on 1"), so in his private chat with
// them "tell me more about that" lands.
async function passedOn(id, text, via = 'ara') {
  if (!id) return;
  const when = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  await require('./db').query('INSERT INTO tg_messages (persona, role, content, ts) VALUES ($1, $2, $3, $4)',
    [id, 'assistant', `[YOU SENT THIS TO MR. BURRUS THROUGH ${via === 'ara' ? 'A.R.A.' : require('./jobProgress').personaName(via)}, ${when} ET — it's yours, not a reply to him here; if he brings it up in this chat, carry on from it]\n${String(text)}`, Date.now()])
    .catch((e) => console.error(`tg ${id} history save failed:`, e.message));
}

async function sendFromAra(text, spoken = text, opts = {}) {
  const telegram = require('./telegram');
  const ara = telegram.botFor('ara');
  if (!ara || !ara.isConfigured()) return false;
  // ownVoice: her own words (not a teammate's to relay), so no "Stephanie says…" script.
  const { from, ownVoice, ...sendOpts } = opts || {};
  opts = sendOpts;
  const owner = passedFrom(text, from);
  // In her words before it's said or sent, so the voice and the text match (server/araTalk.js). Trade alerts go at once, as they are.
  if (!opts.inHer && (!opts.alert || opts.hers)) { const same = spoken === text; text = await require('./araTalk').outgoing(text, { from: ownVoice ? null : owner }); if (same) spoken = text; }
  { const { hers, ...o } = opts; opts = { ...o, inHer: true }; }
  // A short notification is text only (voiceAll.shortNotification, the one rule; sendMessage
  // below applies the same rule, so no voice is made there either).
  const quiet = require('./voiceAll').shortNotification('ara', text, opts);
  // Otherwise, same as a reply to him: she says it, then the text (with the exact numbers).
  const { ogg } = quiet ? { ogg: null } : await require('./personaVoice').voiceNote('ara', String(spoken).replace(/\*\*/g, ''), { relay: !ownVoice })
    .catch((e) => { console.error('trade alert voice failed:', e.message); return { ogg: null }; });
  if (ogg) await ara.sendVoice(telegram.OWNER_ID, ogg).catch((e) => console.error('trade alert sendVoice failed:', e.message));
  await ara.sendMessage(telegram.OWNER_ID, text, opts);
  await passedOn(owner, text);
  rememberPassed(owner, text, opts);
  return true;
}

// Everything passed through A.R.A. goes into her long-term memory, and the owning
// persona's (owner, 2026-11-27: "she should also have memory of what was passed to
// her"; before this, routine traffic like trade alerts and news stayed out of memory,
// his 2026-11-21 call). Labeled as whose it is and never his words. A message the
// sender already asked to remember ({ remember: true }) isn't saved twice for her.
function rememberPassed(owner, text, opts = {}) {
  try {
    const { memRemember } = require('./memory');
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
    const who = owner ? ((require('./personas').ROSTER[owner] || {}).name || owner) : null;
    const body = String(text || '').replace(/\*\*/g, '').trim();
    if (!body) return;
    if (!opts.remember) memRemember('ara', `[${who ? `${who}'s message, passed on by you (A.R.A.) to Mr. Burrus` : 'Sent by you (A.R.A.) to Mr. Burrus on your own'}, ${day} — NOT his words, not something he said or decided]\n${body}`, { source: 'passoff', from: owner || 'ara' });
    if (owner) memRemember(owner, `[Your message, passed on to Mr. Burrus through A.R.A., ${day} — yours, NOT his words]\n${body}`, { source: 'passoff' });
  } catch (e) { console.error('passoff memory failed:', e.message); }
}

// Flags every alert on a live account, so a real-money trade never reads like a demo one.
const acct = () => (require('./tradeLocker').tlStatus().env === 'live' ? ' · 🔴 LIVE' : '');

// The marked-up chart (server/talonChart.js, the [TRADE_CHART] PNG) after the text
// (owner, 2026-12-11): every trade-opened message and every heads-up carries one.
// It's built while the voice note and text go out and sent only after the text; a
// chart that fails (Kroki down, no candles) never blocks or delays the text, it logs
// `talon chart failed: why`. TALON_CHARTS=off stops them.
const chartsOn = () => String(process.env.TALON_CHARTS || '').toLowerCase() !== 'off';
async function sendChart(chartP, chart) {
  try {
    if (await require('./talonSwitch').quiet()) { chartP.catch(() => {}); return; } // switched off: no pictures
    const c = await chartP;
    const telegram = require('./telegram');
    const ara = telegram.botFor('ara');
    if (!ara || !ara.isConfigured()) return;
    await ara.sendFile(telegram.OWNER_ID, 'photo', c.png, { caption: `T.A.L.O.N.'s ${c.symbol || chart.symbol} ${c.tf || chart.tf} chart`, filename: `${c.symbol || chart.symbol}-${c.tf || chart.tf}.png` });
  } catch (e) { console.error(`talon chart failed: ${chart.symbol} ${chart.tf}: ${String(e && e.message || e).slice(0, 200)}`); }
}

function notify(text, spoken, opts = {}) {
  const { chart, ...rest } = opts || {};
  let chartP = null;
  if (chart && chart.symbol && chartsOn()) {
    chartP = Promise.resolve().then(() => require('./talonChart').buildChart(`${chart.symbol} | ${chart.tf || '1H'}`));
    chartP.catch(() => {}); // reported in sendChart; never an unhandled rejection
  }
  return sendFromAra(text, spoken || text, rest)
    .then((sent) => (chartP && sent ? sendChart(chartP, { symbol: chart.symbol, tf: chart.tf || '1H' }) : null))
    .catch((e) => console.error('trade alert failed:', e.message));
}
// A trade alert: a short notification, text only whatever its length.
const alertNote = (text, spoken, opts = {}) => notify(text, spoken, { ...(opts || {}), alert: true }); // text only; a chart (opts.chart) still follows

function tradeOpened({ symbol, side, qty, entry, stopLoss, takeProfit, rationale, setup, swingTarget, copies = 1, limitFilled = false, exit = '' }) {
  const news = setup === 'news', quick = setup === 'quick';
  // His own hand orders never come through here, and never get the chart (owner's rule, 2026-12-11).
  const chart = setup === 'manual' ? null : { symbol, tf: quick ? '15m' : '1H' };
  const pair = swingTarget != null;
  const n = (pair ? 2 : 1) * copies;
  alertNote(`📈 **T.A.L.O.N. ${limitFilled ? 'got filled on his limit — ' : 'just opened '}${pair ? 'a scalp + swing' : quick ? 'a quick 5m scalp' : 'a trade'}**${news ? ' (news-driven)' : ''}${acct()}, Mr. Burrus.\n`
    + `**${String(side).toUpperCase()} ${nameOf(symbol)}** · ${n > 1 ? `${n} × ${qty}` : qty} lot @ ${limitFilled ? '' : '~'}${px(entry)}\n`
    + (pair ? `Stop ${px(stopLoss)} · Scalp target ${px(takeProfit)} · Swing target ${px(swingTarget)} (stop to break-even when the scalp pays)`
      : `Stop ${px(stopLoss)} · ${takeProfit == null && exit ? `No target, ${exit}` : `Target ${px(takeProfit)}`}`)
    + `${quick ? ' (stop to break-even at +1R)' : ''}`
    + `${rationale ? `\nWhy: ${String(rationale).replace(/^(news|quick 5m) — /, '')}` : ''}`, undefined, { chart });
}

// A pending (limit) order he's put in — not a position yet. It's journaled and
// alerted again (tradeOpened, limitFilled) only if it fills.
// `kind: 'setup'`: a playbook setup resting at the edge of its zone (talonZoneEntry.js).
function limitPlaced({ symbol, side, qty, limit, marketPrice, stopLoss, takeProfit, swingTarget, rationale, minutes, kind = 'quick', zone }) {
  const setup = kind === 'setup';
  alertNote(`⏳ **T.A.L.O.N. put in a pending order — ${setup ? `a ${swingTarget != null ? 'scalp + swing' : 'setup'} at the ${side === 'buy' ? 'bottom' : 'top'} of ${zone || 'its zone'}` : 'a quick 5m scalp'}**${acct()}, Mr. Burrus.\n`
    + `**${String(side).toUpperCase()} LIMIT ${nameOf(symbol)}** · ${qty} lot${swingTarget != null ? ' ×2' : ''} @ ${px(limit)} (price is ${px(marketPrice)} now)\n`
    + `Stop ${px(stopLoss)} · ${swingTarget != null ? `Scalp target ${px(takeProfit)} · Swing target ${px(swingTarget)}` : `Target ${px(takeProfit)}`} · cancelled if it isn't filled in ${minutes} minutes, or if price hits the target or stop first`
    + `${rationale ? `\nWhy: ${String(rationale).replace(/^quick 5m — /, '')}` : ''}`);
}

// A pending order that ended without filling: cancelled by him, or by the broker.
async function limitEnded({ symbol, side, limit, why }) {
  if (await require('./talonSwitch').quiet()) return; // cancelled because he switched him off: the receipt said so
  alertNote(`✖️ **T.A.L.O.N.'s pending ${String(side).toUpperCase()} LIMIT ${nameOf(symbol)} @ ${px(limit)} is off** — ${why}. No position was opened.`);
}

function addedOn({ symbol, side, qty, copies, step, entry, stopLoss, earlyTarget, takeProfit }) {
  alertNote(`➕ **T.A.L.O.N. added to his ${String(side).toUpperCase()} ${nameOf(symbol)}**${acct()} — add-on ${step}, ${copies > 1 ? `${copies} × ${qty}` : qty} lot @ ~${px(entry)}.\n`
    + `Stop ${px(stopLoss)} · ${copies > 1 ? `Early target ${px(earlyTarget)} (one) · Target ${px(takeProfit)} (the other)` : `Target ${px(earlyTarget)}`}`);
}

function tradeClosed(t) {
  const icon = t.outcome === 'win' ? '✅' : t.outcome === 'loss' ? '🔻' : '➖';
  const word = t.outcome === 'win' ? 'a win' : t.outcome === 'loss' ? 'a loss' : 'break-even';
  const hit = t.exit_price != null && t.take_profit != null && Math.abs(t.exit_price - t.take_profit) <= Math.abs(t.take_profit) * 3e-4 ? ' — target hit'
    : t.exit_price != null && t.stop_loss != null && Math.abs(t.exit_price - t.stop_loss) <= Math.abs(t.stop_loss) * 3e-4 ? ' — stopped out' : '';
  const kind = t.setup === 'quick' ? ' (quick scalp)' : t.pair_id && (t.setup === 'scalp' || t.setup === 'swing') ? ` (${t.setup})` : '';
  // He never closes early, so an exit nowhere near the stop, the target or
  // break-even means something else closed it.
  const entry = Number(t.entry_fill ?? t.entry_ref), exit = Number(t.exit_price), sl = Number(t.stop_loss), tp = Number(t.take_profit);
  const tol = Math.max(Math.abs(entry) * 3e-4, Math.abs(entry - sl) * 0.15 || 0);
  const nearAny = [sl, tp, entry].some((x) => isFinite(x) && Math.abs(exit - x) <= tol);
  // A fill far off the market (2026-11-27: gold closed at 7188 with gold at ~3566): the
  // broker's price, not a trade. Said plainly, with what to ask the broker.
  const bad = t.bad_fill || (isFinite(exit) && isFinite(entry) && entry && Math.abs(exit / entry - 1) > 0.1);
  const odd = bad
    ? `\n🚨 **T.A.L.O.N. → A.R.A.: that's a bad broker price, not a real fill.** It closed at ${px(t.exit_price)}, ${Math.round(Math.abs(exit / entry - 1) * 100)}% away from the entry (${px(entry)}); the market was nowhere near it. Ask the broker to reverse it: position ${t.position_id || '?'}, closed ${new Date(Number(t.closed_at) || Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ET at ${px(t.exit_price)}.`
    : !['owner', 'strategy'].includes(t.closed_by) && t.exit_price != null && isFinite(exit) && isFinite(entry) && !nearAny
    ? `\n🚨 **T.A.L.O.N. → A.R.A.: I didn't close this one.** It closed at ${px(t.exit_price)}, nowhere near its stop (${px(t.stop_loss)}) or target (${px(t.take_profit)}) — a manual close, a margin stop-out or the broker. Worth a look in TradeLocker.` : '';
  alertNote(`${icon} **T.A.L.O.N. closed ${String(t.side).toUpperCase()} ${nameOf(t.symbol)}${kind}**${t.closed_by === 'owner' ? ' on your order' : t.closed_by === 'strategy' ? ' at his set exit time' : ''} — ${word}${hit}.\n`
    + `Entry ${px(t.entry_fill ?? t.entry_ref)} → Exit ${px(t.exit_price)} · P/L ${money(t.realized_pl)}${t.pl_estimated ? ' (est.)' : ''}`
    + `${t.r_multiple != null ? ` · ${t.r_multiple}R` : ''}${odd}`);
}

function tradeLost(t, why) {
  alertNote(`⚠️ T.A.L.O.N.'s ${String(t.side).toUpperCase()} ${nameOf(t.symbol)} never showed up as an open position — ${why}`);
}

function orderRejected({ symbol, side, error }) {
  // Refused because he switched it off or it's done for the day: that's the switch
  // working, not a rejection to alert on.
  if (require('./talonSwitch').isBlockMessage(error)) { console.log(`talon: ${side} ${symbol} not placed — ${error}`); return; }
  alertNote(`⚠️ T.A.L.O.N. tried to ${side} ${nameOf(symbol)} but the order was rejected: ${String(error).slice(0, 200)}`);
}

// Nightly recap. Skipped when there was nothing today and nothing is open.
async function runDailyRecap() {
  const today = todayET();
  const dayOf = (ms) => (ms ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms)) : '');
  const trades = (await syncedRows('trades')).filter((t) => t.persona === 'talon');
  const opened = trades.filter((t) => dayOf(t.opened_at) === today);
  const closedAll = trades.filter((t) => t.status === 'closed' && dayOf(t.closed_at) === today);
  const closed = closedAll.filter((t) => !t.bad_fill), bad = closedAll.length - closed.length; // an impossible broker price is not a result
  const open = trades.filter((t) => t.status === 'open');
  if (!opened.length && !closedAll.length && !open.length) return { skipped: 'no trades today' };

  const pl = closed.reduce((s, t) => s + (Number(t.realized_pl) || 0), 0);
  const wins = closed.filter((t) => t.outcome === 'win').length;
  const losses = closed.filter((t) => t.outcome === 'loss').length;
  const lines = [`📊 **T.A.L.O.N. — today's trading recap**, Mr. Burrus.`,
    `Opened ${opened.length} · Closed ${closed.length} (${wins}W / ${losses}L) · Realized ${money(pl)}`];
  if (bad) lines.push(`Left out: ${bad} the broker closed at an impossible price.`);
  if (closed.length) {
    lines.push('', '**Closed today**');
    for (const t of closed) lines.push(`• ${String(t.side).toUpperCase()} ${nameOf(t.symbol)} — ${t.outcome} ${money(t.realized_pl)}${t.r_multiple != null ? ` (${t.r_multiple}R)` : ''}`);
  }
  if (open.length) {
    lines.push('', '**Still open**');
    for (const t of open) lines.push(`• ${String(t.side).toUpperCase()} ${nameOf(t.symbol)} @ ${px(t.entry_fill ?? t.entry_ref)} · SL ${px(t.stop_loss)} TP ${px(t.take_profit)} · now ${money(t.last_unrealized)}`);
  }
  const sent = await sendFromAra(lines.join('\n'), undefined, { remember: true, report: true });
  return { sent, opened: opened.length, closed: closed.length, open: open.length };
}

module.exports = { rememberPassed, sendFromAra, passedFrom, passedOn, araNote: notify, tradeOpened, limitPlaced, limitEnded, addedOn, tradeClosed, tradeLost, orderRejected, runDailyRecap };
