// node server/scripts/test-short-notifications.js — short notifications are text only, everything
// else keeps its voice (owner's build list, agreed 2026-12-11/12), and S.T.E.P.H.A.N.I.E.'s book
// report is read aloud in full. One rule: voiceAll.shortNotification. No network.
process.env.TELEGRAM_BOT_TOKEN = 'T-ara';
process.env.TELEGRAM_BOT_TOKEN_STEPHANIE = 'T-stephanie';
process.env.TELEGRAM_OWNER_ID = '42';
process.env.PERSONA_VOICE_TIMEOUT_MS = '500';
delete process.env.PERSONA_VOICE_ALL;
const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');

const calls = [];
const voiceReq = [];
const stub = (rel, exports) => { const f = require.resolve(path.join(root, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
stub('db.js', { query: async () => { throw new Error('no db in test'); } });
stub('memory.js', { memRemember: () => {} });
stub('sentinel.js', { status: async () => [] });
stub('tradeLocker.js', { tlStatus: () => ({ env: 'demo' }) });
stub('personaVoice.js', {
  voiceNote: async (persona, text, opts) => { voiceReq.push({ persona, text, opts }); return { ogg: Buffer.from('ogg') }; },
  relayFrom: () => null,
});
require('../switches')._setDeps({ getSetting: async (k, def) => def, setSetting: async () => {} });
global.fetch = async (url, init = {}) => {
  const m = /bot(T-[a-z]+)\/(\w+)/.exec(String(url));
  let body = {};
  try { body = typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch {}
  calls.push({ bot: m[1].slice(2), method: m[2], text: body.text });
  return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: calls.length } }) };
};

const VA = require('../voiceAll');
const alerts = require('../talonAlerts');
const telegram = require('../telegram');
const kinds = () => calls.map((c) => c.method === 'sendVoice' ? 'V' : c.method === 'sendMessage' ? 'T' : c.method);
const reset = () => { calls.length = 0; voiceReq.length = 0; VA.reset(); };
const settle = () => new Promise((r) => setTimeout(r, 30));
const long = (lead) => lead + ' ' + 'Every detail here is worth hearing out loud today. '.repeat(10);

(async () => {
  const S = VA.shortNotification;
  // 1. The rule, by itself.
  assert.strictEqual(VA.SHORT_NOTIFY_CHARS, 400);
  assert.strictEqual(S('ara', 'Gold stop moved to break-even.'), true, "A.R.A.'s short message on her own: text only");
  assert.strictEqual(S('ara', long('📰 W.I.R.E. brief.')), false, 'a long pass-off keeps its voice');
  assert.strictEqual(S('ara', 'x'.repeat(399)), true);
  assert.strictEqual(S('ara', 'x'.repeat(400)), false, 'the line is 400 written characters');
  assert.strictEqual(S('ara', `**${'x'.repeat(398)}**`), true, 'markdown stars are not counted');
  assert.strictEqual(S('ara', long('Trade opened.'), { alert: true }), true, 'an alert is text only at any length');
  assert.strictEqual(S('ara', long('Sentinel.'), { voiceAfter: true }), true, 'loud / sentinel alerts are text only');
  assert.strictEqual(S('ara', 'Done.', { asked: true }), false, 'what he asked for keeps its voice');
  assert.strictEqual(S('ara', 'Recap.', { report: true }), false, 'a report keeps its voice');
  assert.strictEqual(S('ara', 'Turn reply.', { log: false }), false, "a turn's own message keeps its voice");
  assert.strictEqual(S('ara', 'Alert.', { alert: true, asked: true }), false, 'asked wins over alert');
  assert.strictEqual(S('ara', 'You ignored her again.', { voice: true }), false, "voice: true keeps it (A.R.A.'s telling-off)");
  assert.ok(/ownVoice: true, voice: true/.test(require('fs').readFileSync(path.join(root, 'araEscalate.js'), 'utf8')), 'the telling-off is sent with voice: true');
  assert.strictEqual(S('haven', 'How did you sleep?'), false, "other personas' own messages are conversation, not notifications");
  assert.strictEqual(S('stephanie', '1) 8 x 47 2) 23 x 12'), false);

  // 2. Trade alerts: text only, no voice made at all.
  reset();
  alerts.tradeOpened({ symbol: 'XAUUSD', side: 'sell', qty: 0.02, entry: 3568.11, stopLoss: 3580, takeProfit: 3540, rationale: long('4H down, 1H retest.') });
  alerts.tradeClosed({ symbol: 'XAUUSD', side: 'sell', outcome: 'win', entry_ref: 3568, exit_price: 3540, stop_loss: 3580, take_profit: 3540, realized_pl: 56 });
  alerts.limitPlaced({ symbol: 'BTCUSD', side: 'buy', qty: 0.02, limit: 90000, marketPrice: 90200, stopLoss: 89500, takeProfit: 91000, minutes: 15 });
  alerts.limitEnded({ symbol: 'BTCUSD', side: 'buy', limit: 90000, why: 'not filled in 15 minutes' });
  alerts.addedOn({ symbol: 'XAUUSD', side: 'sell', qty: 0.02, copies: 1, step: 1, entry: 3555, stopLoss: 3568, earlyTarget: 3545, takeProfit: 3540 });
  alerts.tradeLost({ symbol: 'XAUUSD', side: 'buy' }, 'the broker never confirmed it');
  alerts.araNote('🔒 Scalp paid — swing stop at break-even.', undefined, { alert: true });
  await settle();
  assert.strictEqual(voiceReq.length, 0, 'no trade alert is voiced');
  assert.ok(calls.length >= 7 && calls.every((c) => c.method === 'sendMessage'), kinds().join(','));

  // 3. Other pass-offs: short = text, long = voice then text, the recap = voice.
  reset(); await alerts.sendFromAra('✅ T.A.L.O.N. is scanning and deciding again.');
  assert.deepStrictEqual(kinds(), ['T']); assert.strictEqual(voiceReq.length, 0);
  reset(); await alerts.sendFromAra(long('🩺 **H.A.V.E.N. → A.R.A.** A recall touches your family.'));
  assert.deepStrictEqual(kinds(), ['V', 'T'], 'a long pass-off: her voice then the text');
  assert.strictEqual(voiceReq[0].persona, 'ara');
  reset(); await alerts.sendFromAra('📊 T.A.L.O.N. — recap: 1 win.', undefined, { report: true });
  assert.deepStrictEqual(kinds(), ['V', 'T'], 'reports keep their voice even when short');

  // 4. S.T.E.P.H.A.N.I.E.'s book report: the whole text is voiced, no 3,500 cap.
  const books = require('../bookReports');
  assert.deepStrictEqual(books.BOOK_VOICE, { report: true, fullVoice: true });
  const body = Array.from({ length: 160 }, (_, i) => `Part ${i + 1} says something useful and here is how to apply it today.`).join('\n');
  assert.ok(body.length > 8000);
  reset(); await telegram.botFor('stephanie').sendMessage('42', `📚 Book report — The Art of War (Sun Tzu)\n\n${body}`, books.BOOK_VOICE);
  assert.strictEqual(kinds()[0], 'V', 'voice first');
  const said = voiceReq[0].text;
  assert.ok(/Part 160 says something useful/.test(said), 'the last part is in the voice note');
  assert.ok(!/The rest is in the written message/.test(said), 'never cut off');
  // ...and personaVoice splits it into ElevenLabs-sized pieces joined into one note.
  const { ttsChunks } = realPersonaVoice();
  const pieces = ttsChunks(said);
  assert.ok(pieces.length >= 3 && pieces.every((p) => p.length <= 3800), 'voiced in pieces');
  assert.strictEqual(pieces.join(' ').replace(/\s+/g, ' '), said.replace(/\s+/g, ' '), 'nothing dropped between pieces');
  // Any other long message still gets the cap.
  reset(); await telegram.botFor('stephanie').sendMessage('42', body);
  assert.ok(/The rest is in the written message\.$/.test(voiceReq[0].text));

  console.log('short notifications: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });

// The real ttsChunks (personaVoice.js is stubbed above), loaded on its own.
function realPersonaVoice() {
  const f = require.resolve(path.join(root, 'personaVoice.js'));
  const saved = require.cache[f]; delete require.cache[f];
  try { return require('../personaVoice'); } finally { require.cache[f] = saved; }
}
