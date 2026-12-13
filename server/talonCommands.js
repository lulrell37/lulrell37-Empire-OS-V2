// T.A.L.O.N. on Mr. Burrus's orders — the hand-placed side of the desk, from
// Telegram (A.R.A. relays "tell Talon to…" to him; he emits these tags):
//
//   [TRADE_POSITIONS]                                  open positions, ids, stops, targets, P/L
//   [TRADE_ENTER: SYMBOL | buy|sell | stop | target]   market order, 0.02 (main stop rule applies)
//   [TRADE_CLOSE: position id | SYMBOL | all]          close
//   [MOVE_STOP: position id | SYMBOL | all  ~  price | breakeven]
//   [MOVE_TP: position id | SYMBOL | all  ~  price]
//   [TRADE_ACCOUNT: live | demo]                       which TradeLocker login he trades on
//
// On the demo account they run at once. On a LIVE account — and switching TO
// live — every one waits for his Confirm tap (tg_pending), like a sent email.
// Switching to demo always runs at once, from either account.
// Every change lands in the trade journal too, so ensureStop / the near-stop
// watch / the close alerts all work off the new levels, and a close he ordered
// isn't reported as "I didn't close this one".
const { query } = require('./db');
const { syncedRows, upsertSyncRow, getSetting, setSetting, newId } = require('./syncStore');
const tl = require('./tradeLocker');
const { recordTradeOpen, journalFailed, parkOpenTrades } = require('./tradeJournal');

const SYMS = require('./talonBrain').SYMBOLS; // all six of his markets (2026-11-27; Nasdaq was missing here)
const NAME = { XAUUSD: 'gold', BTCUSD: 'Bitcoin', NAS100: 'Nasdaq', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY' };
const num = (v) => { const t = String(v ?? '').replace(/[$,\s]/g, ''); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : null; }; // an empty field is null, never 0
const parts = (arg) => String(arg || '').split('|').map((s) => s.trim());
const symOf = (s) => {
  const t = String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (/^(XAU|XAUUSD|GOLD)$/.test(t)) return 'XAUUSD';
  if (/^(BTC|BTCUSD|BITCOIN|XBT)$/.test(t)) return 'BTCUSD';
  if (/^(NAS|NAS100|NASDAQ|US100|USTEC|NQ|NDX)$/.test(t)) return 'NAS100';
  if (/^(EURUSD|EUR|EURO|FIBER)$/.test(t)) return 'EURUSD';
  if (/^(GBPUSD|GBP|POUND|CABLE|STERLING)$/.test(t)) return 'GBPUSD';
  if (/^(USDJPY|JPY|YEN)$/.test(t)) return 'USDJPY';
  return null;
};

async function openJournal() {
  return (await syncedRows('trades').catch(() => [])).filter((t) => t.persona === 'talon' && t.status === 'open');
}

// Live positions joined to the journal (stop/target/setup live there; the
// broker's position row only has order ids for them).
async function positions() {
  const [pos, byId, journal] = await Promise.all([tl.tlPositions(), tl.tlInstrumentsById().catch(() => ({})), openJournal()]);
  return pos.map((p) => {
    const j = journal.find((t) => String(t.position_id) === String(p.id)) || null;
    return { id: String(p.id), symbol: String(byId[String(p.tradableInstrumentId)] || (j && j.symbol) || '?').toUpperCase(),
      side: p.side, qty: Number(p.qty), entry: Number(p.avgPrice), pl: Number(p.unrealizedPl), j };
  });
}

async function positionsText() {
  const list = await positions();
  const head = `ACCOUNT: ${await tl.tlAccountLine()}`;
  if (!list.length) return `${head}\nNo open positions.`;
  return `${head}\n${list.map((p) => `#${p.id} ${String(p.side).toUpperCase()} ${p.symbol} ${p.qty} @ ${p.entry} · stop ${p.j?.stop_loss ?? '?'} · target ${p.j?.take_profit ?? '?'} · P/L ${Number.isFinite(p.pl) ? `$${p.pl.toFixed(2)}` : '?'}${p.j?.setup ? ` · ${p.j.setup}` : ''}`).join('\n')}`;
}

// "#123" / "123" / "gold" / "XAUUSD" / "all" -> matching open positions.
async function pick(ref) {
  const r = String(ref || '').trim().replace(/^#/, '');
  const list = await positions();
  if (!r) throw new Error('say which position — its id, the market, or "all"');
  if (/^all$/i.test(r)) return list;
  const byId = list.filter((p) => p.id === r);
  if (byId.length) return byId;
  // An id that isn't a position's: the order id of one of T.A.L.O.N.'s journaled trades
  // (what the broker shows for the order that opened it) means that trade's real
  // position, never "no position" or a guess (2026-12-11, the wrong-position fix).
  const byOrder = list.filter((p) => p.j && p.j.order_id != null && String(p.j.order_id) === r);
  if (byOrder.length) return byOrder;
  const sym = symOf(r.split(/\s+/)[0]);
  if (sym) {
    const side = /\b(buy|long)s?\b/i.test(r) ? 'buy' : /\b(sell|short)s?\b/i.test(r) ? 'sell' : null;
    const setup = (r.match(/\b(scalp|swing|quick|add|manual)\b/i) || [])[1];
    return list.filter((p) => p.symbol === sym && (!side || p.side === side) && (!setup || (p.j && p.j.setup === setup.toLowerCase())));
  }
  throw new Error(`no open position matches "${ref}"`);
}

async function journalUpdate(p, patch) {
  if (!p.j) return;
  await upsertSyncRow('trades', p.j.sync_id, { ...p.j, ...patch, updated_at: Date.now() });
}

const isLive = () => tl.tlStatus().env === 'live';

// --- the actions (run straight away on demo, or on his Confirm tap) ----------

async function enter({ symbol, side, stop, target }) {
  if (isLive() && (await getSetting('talon_live', '0')) !== '1') throw new Error('this is the LIVE account and live trading isn\'t armed');
  const r = await tl.tlPlaceOrder({ symbol, side, stopLoss: stop, takeProfit: target, manual: true });
  const q = await tl.tlQuote(symbol).catch(() => null);
  const entry = num(side === 'buy' ? q?.ask : q?.bid) ?? num(q?.mid);
  await recordTradeOpen({ symbol, side, qty: r.qty, entry, stopLoss: r.stopLoss, takeProfit: r.takeProfit,
    rationale: 'placed on Mr. Burrus\'s order', orderId: r.orderId, setup: 'manual', auto: 0, alert: false }).catch(journalFailed);
  return `${side.toUpperCase()} ${NAME[symbol]} ${r.qty} placed — stop ${r.stopLoss}${r.takeProfit != null ? `, target ${r.takeProfit}` : ''}${r.widenedFrom != null ? ` (stop widened from ${r.widenedFrom} to the main stop rule's minimum)` : ''}`;
}

async function close({ ids }) {
  const list = (await positions()).filter((p) => ids.includes(p.id));
  if (!list.length) return 'nothing to close — those positions are already gone';
  const out = [];
  for (const p of list) {
    try {
      await journalUpdate(p, { closed_by: 'owner' });
      await tl.tlClosePosition(p.id);
      out.push(`closed #${p.id} ${String(p.side).toUpperCase()} ${p.symbol}`);
    } catch (e) { out.push(`#${p.id} didn't close: ${e.message}`); }
  }
  return out.join('; ');
}

async function modify({ ids, stop, target, breakeven }) {
  const list = (await positions()).filter((p) => ids.includes(p.id));
  if (!list.length) return 'nothing to change — those positions are already gone';
  const out = [];
  for (const p of list) {
    try {
      const sl = breakeven ? (num(p.j?.entry_fill) ?? p.entry) : stop;
      const change = {};
      if (sl != null) change.stopLoss = sl;
      if (target != null) change.takeProfit = target;
      // His own hand positions (no T.A.L.O.N. journal row, or a 'manual' one) keep their old handling.
      await tl.tlModifyPosition(p.id, { ...change, symbol: p.symbol !== '?' ? p.symbol : undefined, manual: !p.j || p.j.setup === 'manual' || !p.j.auto });
      await journalUpdate(p, { ...(sl != null ? { stop_loss: sl } : {}), ...(target != null ? { take_profit: target } : {}) });
      out.push(`#${p.id} ${p.symbol}${sl != null ? ` stop → ${sl}${breakeven ? ' (break-even)' : ''}` : ''}${target != null ? ` target → ${target}` : ''}`);
    } catch (e) { out.push(`#${p.id} not changed: ${e.message}`); }
  }
  return out.join('; ');
}

// Which saved login is active: trade_creds row 2 = demo, 3 = live (routes/trade.js
// keeps both as the app pushes them); the choice is the `talon_account` setting.
async function account({ env }) {
  // Off live before anything else can fail: whatever happens below, he can't
  // place another real order.
  if (env === 'demo') await setSetting('talon_live', '0');
  const slot = env === 'live' ? 3 : 2;
  const { rows } = await query('SELECT env FROM trade_creds WHERE id = $1', [slot]);
  const from = await tl.tlActiveEnv().catch(() => null);
  // What he's leaving behind, while the session can still see that account.
  const left = from === 'live' && env === 'demo' ? await tl.tlPositions().then((p) => p.length).catch(() => null) : 0;
  const leftNote = left === null
    ? ' I couldn\'t read the LIVE account, so check it for open positions: anything there keeps its broker stop and target, but nobody manages it while he\'s on demo.'
    : left ? ` ${left} position${left > 1 ? 's are' : ' is'} still open on LIVE with the broker stop and target. Nobody manages ${left > 1 ? 'them' : 'it'} while he's on demo: no break-even moves, no add-ons, no alerts. To close ${left > 1 ? 'them' : 'it'}, switch back to live first.` : '';
  if (from) await parkOpenTrades(from);
  // One login can work on both sides of TradeLocker: with none saved for this
  // side, try the one we have. The side comes from the env, which picks the server
  // it logs in to, so a login tried on demo can't reach the live account.
  let reused = false;
  if (!rows.length) {
    const other = env === 'live' ? 2 : 3;
    const { rows: have } = await query('SELECT id FROM trade_creds WHERE id = ANY($1) ORDER BY id = $2 DESC, id', [[other, 1], other]);
    if (!have.length) {
      if (env === 'demo') return `LIVE trading is OFF, but he's NOT on demo and isn't trading: there's no TradeLocker login on the server at all. Connect it in the app (Settings › TRADELOCKER).`;
      throw new Error('there\'s no TradeLocker login on the server yet — connect it once in the app (Settings › TRADELOCKER)');
    }
    await query('INSERT INTO trade_creds (id, email, password, server, env, updated_at) SELECT $1, email, password, server, $2, $3 FROM trade_creds WHERE id = $4',
      [slot, env, Date.now(), have[0].id]);
    reused = true;
  }
  const before = await getSetting('talon_account', '');
  await setSetting('talon_account', env);
  if (env === 'live') await setSetting('talon_live', '1');
  tl.tlReset();
  const info = await tl.tlConnect().catch((e) => ({ error: e.message }));
  if (info.error && reused) {
    // The login doesn't work on this side, so don't keep it or stay pointed at it.
    await query('DELETE FROM trade_creds WHERE id = $1', [slot]);
    await setSetting('talon_account', before);
    if (env === 'live') await setSetting('talon_live', '0');
    tl.tlReset();
    if (env === 'demo') return `LIVE trading is OFF, so no more real orders, but he's NOT on demo and isn't trading: your saved login didn't work on TradeLocker's demo side (${info.error}). The demo account may use a different server name; connect it once in the app with DEMO selected (Settings › TRADELOCKER).${leftNote}`;
    throw new Error(`your saved login didn't work on TradeLocker's live side (${info.error}), so he stays where he was`);
  }
  if (info.error) return `switched to ${env.toUpperCase()}, but logging in failed: ${info.error}${env === 'demo' ? ' LIVE trading is off either way.' : ''}${leftNote}`;
  return `T.A.L.O.N. is now on the ${env.toUpperCase()} account${info.accNum ? ` (#${info.accNum}` : ''}${info.balance != null ? `, balance $${Number(info.balance).toLocaleString()})` : info.accNum ? ')' : ''}${env === 'live' ? ' — live trading armed: real money from here' : ''}.${leftNote}`;
}

// His retest order (server/talonRetest.js): starts the 15m watch; nothing is bought until a closed 15m candle retests and holds.
async function retest({ symbol, side, stop, target, level }) {
  if (isLive() && (await getSetting('talon_live', '0')) !== '1') throw new Error('this is the LIVE account and live trading isn\'t armed');
  return `${side.toUpperCase()} ${NAME[symbol]} — ${await require('./talonRetest').arm({ symbol, side, stop, target, level })}`;
}
async function retestCancel({ ref }) { return require('./talonRetest').cancel(ref); }

const RUN = { enter, close, modify, account, retest, retestCancel };
// An order he approved from a "switched off" card: the choice rides in the payload. `group` ties the
// card's three buttons together, so one tap closes the others; `turnOn` switches that market (or all
// trading) back on first. Nothing else about the order changes: live arming and the $40 sizing apply.
async function runAction(kind, payload) {
  const pl = payload || {};
  if (pl.group) await query("UPDATE tg_pending SET resolved = 'cancelled' WHERE resolved IS NULL AND payload->>'group' = $1", [pl.group]).catch(() => {});
  let pre = '';
  if (pl.turnOn) {
    const sw = require('./talonSwitch');
    pre = pl.turnOn === 'all' ? await sw.on() : await sw.marketOn([pl.symbol]);
    pre = `${pre} `;
  }
  return `${pre}${await RUN[kind](pl)}`;
}

// --- tags -> action (now, or a Confirm card) ---------------------------------

async function propose(kind, label, detail, payload) {
  const id = newId().slice(0, 12);
  await query('INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, 'ara', `talon_${kind}`, label, detail, JSON.stringify(payload), Date.now()]);
  return { confirm: { id, label, detail } };
}

async function act(kind, label, detail, payload, { confirm = false } = {}) {
  if (confirm || isLive()) return propose(kind, label, detail, payload);
  return { ok: `T.A.L.O.N.: ${await runAction(kind, payload)}` };
}

// His order on a market that's switched off ([TRADING_OFF], per market or all): don't refuse and don't
// quietly go around it: ask him, one card, three buttons. (A market-off order by hand used to just run.)
async function switchedOff(symbol) {
  const sw = require('./talonSwitch');
  if (await sw.isHalted().catch(() => false)) return 'all';
  if (await sw.marketHalted(symbol).catch(() => false)) return 'market';
  return '';
}
async function offCard(kind, symbol, what, detail, payload, off) {
  const group = newId().slice(0, 10);
  const mk = async (extra) => (await propose(kind, `T.A.L.O.N.: ${what}`, detail, { ...payload, group, ...extra })).confirm.id;
  const name = NAME[symbol];
  const idOn = await mk({ turnOn: off });
  const idOne = await mk({});
  const switchedLabel = off === 'all' ? 'ALL trading is switched off' : `${name} is switched off`;
  return { confirm: { id: idOn, label: `T.A.L.O.N.: ${what} — but ${switchedLabel}. Switch it back on?`,
    detail: `${detail}\n\n${switchedLabel}. You choose: switch ${off === 'all' ? 'trading' : name} back on and place this, just this one trade and leave it off, or cancel.`,
    buttons: [{ text: `✅ Switch ${off === 'all' ? 'trading' : name} on + do it`, data: `ok:${idOn}` }, { text: '☝️ Just this one', data: `ok:${idOne}` }, { text: '✖ Cancel', data: `no:${idOn}` }] } };
}

const WRITE_TAGS = new Set(['TRADE_ENTER', 'TRADE_RETEST', 'TRADE_RETEST_CANCEL', 'TRADE_CLOSE', 'MOVE_STOP', 'MOVE_TP', 'TRADE_ACCOUNT']);

async function writeTag({ name, arg }) {
  try {
    if (!tl.tlStatus().connected) await tl.tlConnect();
  } catch (e) {
    if (name !== 'TRADE_ACCOUNT') return { warn: `${name}: can't reach TradeLocker — ${e.message}` };
  }
  const p = parts(arg);
  try {
    if (name === 'TRADE_ENTER') {
      const symbol = symOf(p[0]);
      const side = /^(buy|long)$/i.test(p[1]) ? 'buy' : /^(sell|short)$/i.test(p[1]) ? 'sell' : null;
      const stop = num(p[2]);
      const target = num(p[3]);
      if (!symbol) return { warn: `TRADE_ENTER: "${p[0]}" — T.A.L.O.N. trades XAUUSD, BTCUSD, NAS100, EURUSD, GBPUSD and USDJPY only` };
      if (!side) return { warn: 'TRADE_ENTER: needs buy or sell' };
      if (stop == null) return { warn: 'TRADE_ENTER: every trade needs a stop — nothing placed' };
      const label = `T.A.L.O.N.: ${side.toUpperCase()} ${NAME[symbol]} on the LIVE account`;
      const detail = `${'sized to the stop ($40 max loss)'} · stop ${stop}${target != null ? ` · target ${target}` : ''}`;
      const off = await switchedOff(symbol);
      if (off) return await offCard('enter', symbol, `${side.toUpperCase()} ${NAME[symbol]} now`, detail, { symbol, side, stop, target }, off);
      return await act('enter', label, detail, { symbol, side, stop, target });
    }
    if (name === 'TRADE_RETEST') {
      // [TRADE_RETEST: SYMBOL | buy|sell | stop | target | level] — stop, target and level optional.
      const symbol = symOf(p[0]);
      const side = /^(buy|long)$/i.test(p[1]) ? 'buy' : /^(sell|short)$/i.test(p[1]) ? 'sell' : null;
      if (!symbol) return { warn: `TRADE_RETEST: "${p[0]}" — T.A.L.O.N. trades XAUUSD, BTCUSD, NAS100, EURUSD, GBPUSD and USDJPY only` };
      if (!side) return { warn: 'TRADE_RETEST: needs buy or sell' };
      const stop = num(p[2]), target = num(p[3]), level = num(p[4]);
      if (level != null) { // never show a card (or arm) for a retest level on the wrong side of price
        let c; try { c = await require('./talonRetest').checkLevel({ symbol, side, level }); } catch (e) { return { warn: `TRADE_RETEST not queued: ${e.message}` }; }
        if (!c.ok) return { warn: `TRADE_RETEST not queued: ${c.text}` };
      }
      const what = `${side.toUpperCase()} ${NAME[symbol]} on the 15m retest${level != null ? ` of ${level}` : ''}`;
      const detail = `Watches the 15m chart (checked every 5 min) and places a market order only after a closed 15m candle retests the level and holds · stop ${stop ?? 'past the retest candle'}${target != null ? ` · target ${target}` : ''} · sized to the stop ($40 max loss). Nothing is bought now.`;
      const off = await switchedOff(symbol);
      if (off) return await offCard('retest', symbol, what, detail, { symbol, side, stop, target, level }, off);
      return await act('retest', `T.A.L.O.N.: ${what} on the LIVE account`, detail, { symbol, side, stop, target, level });
    }
    if (name === 'TRADE_RETEST_CANCEL') return { ok: `T.A.L.O.N.: ${await runAction('retestCancel', { ref: p[0] })}` };
    if (name === 'TRADE_CLOSE') {
      const list = await pick(p[0]);
      if (!list.length) return { warn: `TRADE_CLOSE: no open position matches "${p[0]}"` };
      const ids = list.map((x) => x.id);
      return await act('close', `T.A.L.O.N.: close ${list.length} LIVE position${list.length > 1 ? 's' : ''}`, list.map((x) => `#${x.id} ${String(x.side).toUpperCase()} ${x.symbol} (P/L $${(x.pl || 0).toFixed(2)})`).join('\n'), { ids });
    }
    if (name === 'MOVE_STOP' || name === 'MOVE_TP') {
      const list = await pick(p[0]);
      if (!list.length) return { warn: `${name}: no open position matches "${p[0]}"` };
      const ids = list.map((x) => x.id);
      const be = name === 'MOVE_STOP' && /^(be|break[\s-]?even|entry)$/i.test(p[1] || '');
      const price = num(p[1]);
      if (!be && price == null) return { warn: `${name}: needs a price${name === 'MOVE_STOP' ? ' or "breakeven"' : ''} — a stop can be moved, never removed` };
      const payload = name === 'MOVE_STOP' ? { ids, stop: be ? null : price, breakeven: be } : { ids, target: price };
      const what = name === 'MOVE_STOP' ? `stop → ${be ? 'break-even' : price}` : `target → ${price}`;
      return await act('modify', `T.A.L.O.N.: ${what} on the LIVE account`, list.map((x) => `#${x.id} ${String(x.side).toUpperCase()} ${x.symbol}`).join('\n'), payload);
    }
    if (name === 'TRADE_ACCOUNT') {
      const env = /live|real/i.test(p[0]) ? 'live' : /demo|paper|practice/i.test(p[0]) ? 'demo' : null;
      if (!env) return { warn: 'TRADE_ACCOUNT: live or demo?' };
      // Back to demo is the safe direction: never a card, even from the live
      // account, or he stays live until someone taps it.
      if (env === 'demo') return { ok: `T.A.L.O.N.: ${await runAction('account', { env })}` };
      return propose('account', 'T.A.L.O.N.: switch to the LIVE account (real money)', 'Auto-trade, W.I.R.E.\'s news trades and anything you order will place real orders.', { env });
    }
  } catch (e) {
    return { warn: `${name} failed — ${e.message}` };
  }
  return null;
}

module.exports = { switchedOff, WRITE_TAGS, writeTag, runAction, positionsText, symOf, SYMS };
