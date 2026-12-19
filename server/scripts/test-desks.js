// Checks the rules behind A.T.L.A.S.'s stock calls, S.E.L.E.N.E.'s account stats and
// S.C.R.I.B.E.'s script parsing. No network, no keys.
//
//   node server/scripts/test-desks.js
const assert = require('assert');
const { validatePick, stepPick, tradable, recordLine, summarize } = require('../stockData');
const { mediaStats, cleanHandle } = require('../seleneTrends');
const { parseScripts, checkScript, checkEdit, styleFor, EDIT_TAGS, DRESS_TAGS } = require('../scribeMonday');
const { confirmScript } = require('../telegramMedia');
const { guardStop } = require('../talonBrain');
const { bottomLine, parseStories } = require('../wokeRead');

// A.R.A.'s voice: the two copies match, and only a direct order from the owner to
// J.A.R.V.I.S. can switch between ElevenLabs and Grok.
{
  const fs = require('fs');
  const path = require('path');
  const { voiceToggleAllowed } = require('../personas');
  const { ARA_VOICE } = require('../araVoice');
  const { failureText } = require('../buildAgent');
  const app = fs.readFileSync(path.join(__dirname, '../../src/services/voiceCues.js'), 'utf8');
  assert(app.includes(`ARA_VOICE=\`${ARA_VOICE}\``), 'ARA_VOICE drifted from the app copy');
  assert(ARA_VOICE.includes('sultry'));
  assert(voiceToggleAllowed('jarvis', "Switch Ara's voice to Grok"));
  for (const p of ['talon', 'ara', 'selene', 'wire']) assert(!voiceToggleAllowed(p, "Switch Ara's voice to Grok"), p);
  assert(!voiceToggleAllowed('jarvis', ''), 'a relay has no owner text');
  assert(!voiceToggleAllowed('jarvis', 'how is the build going'), 'he has to have asked');
  const quick = failureText(9, '**Claude encountered an error after 0s**');
  assert(/before doing any work/.test(quick) && !/turns/.test(quick), quick);
  assert(/Reason: limit hit/.test(failureText(9, '**Claude encountered an error after 0s**\n\nReason: limit hit')));
  assert(/ran out of turns/.test(failureText(9, 'Reason: error_max_turns')));
  assert(!/turns/.test(failureText(9, '**Claude encountered an error after 5m 2s**')));
}

const NOW = Date.UTC(2026, 10, 6, 15);
const DAY = 86400e3;
const date = (d) => new Date(NOW + d * DAY).toISOString().slice(0, 10);
const snap = (over = {}) => ({ ticker: 'ABC', name: 'Abc Inc', type: 'EQUITY', currency: 'USD', price: 100, atr: 2, dollarVolume: 5e8, ...over });
const raw = (over = {}) => ({ horizon: 'short', conviction: 'high', entryLow: 98, entryHigh: 101, stop: 95, target: 112, exitBy: date(30), thesis: 'x', getOutIf: 'y', ...over });

// A sound plan passes, with the math done on the zone's midpoint.
{
  const { pick, skip } = validatePick(raw(), snap(), NOW);
  assert(!skip, skip);
  assert.strictEqual(pick.status, 'watching');
  assert.strictEqual(pick.r, 2.8);
}
// A finished trading day counts as closed the same evening; today's forming one doesn't.
{
  const H = 3600e3;
  const open = NOW - 2 * H; // 2 hours into today's session
  const bars = Array.from({ length: 30 }, (_, i) => {
    const t = open - (29 - i) * DAY;
    return { t, o: 100, h: i === 29 ? 500 : 101, l: 99, c: 100, v: 1e6 };
  });
  const meta = { regularMarketPrice: 100, instrumentType: 'EQUITY', currency: 'USD' };
  assert.strictEqual(summarize('ABC', meta, bars, bars, NOW).structure.n, 29, 'forming day left out');
  assert.strictEqual(summarize('ABC', meta, bars, bars, open + 7 * H).structure.n, 30, 'finished day counted');
}
// Each broken rule rejects it.
const rejects = (r, s, why) => assert(validatePick(raw(r), snap(s), NOW).skip, why);
rejects({ stop: 99 }, {}, 'stop inside the zone');
rejects({ stop: 97.4, entryLow: 98, entryHigh: 99 }, {}, 'stop inside 1× ATR');
rejects({ target: 104 }, {}, 'under 2R');
rejects({ target: 100 }, {}, 'target under the entry');
rejects({ entryLow: 80, entryHigh: 85, stop: 70, target: 120 }, {}, 'entry zone far under price');
rejects({ exitBy: date(-1) }, {}, 'exit date in the past');
rejects({ exitBy: date(60) }, {}, 'short hold past 45 days');
rejects({ conviction: 'low' }, {}, 'low conviction');
rejects({ thesis: '' }, {}, 'no thesis');
rejects({ getOutIf: '' }, {}, 'no exit condition');
rejects({ horizon: 'swing' }, {}, 'unknown horizon');
rejects({}, { price: 94 }, 'already through the stop');
rejects({}, { type: 'CRYPTOCURRENCY' }, 'not a stock or ETF');
rejects({}, { price: 4, atr: 0.1 }, 'penny stock');
rejects({}, { dollarVolume: 1e6 }, 'thin');
rejects({}, { currency: 'EUR' }, 'not in dollars');
assert(tradable(null));
// A long call needs a wider stop and can run for years.
assert(validatePick(raw({ horizon: 'long', exitBy: date(900) }), snap(), NOW).pick);
assert(validatePick(raw({ horizon: 'long', exitBy: date(900) }), snap({ atr: 4 }), NOW).skip, 'long stop inside 2× ATR');

// The life of a call.
{
  let p = validatePick(raw(), snap({ price: 103 }), NOW).pick;
  assert.strictEqual(stepPick(p, 103, NOW).event, null, 'waits above the zone');
  let s = stepPick(p, 100, NOW + 3600e3);
  assert.strictEqual(s.event, 'entry');
  p = s.pick;
  assert.strictEqual(stepPick(p, 105, NOW + 7200e3).event, null);
  s = stepPick(p, 94, NOW + 7200e3);
  assert.strictEqual(s.event, 'stop');
  assert.strictEqual(s.pick.outcome, 'loss');
  assert.strictEqual(s.pick.rMade, -1.2);
  s = stepPick(p, 113, NOW + 7200e3);
  assert.strictEqual(s.event, 'target');
  assert.strictEqual(s.pick.outcome, 'win');
  s = stepPick(p, 101, NOW + 40 * DAY);
  assert.strictEqual(s.event, 'time');
  assert.strictEqual(s.pick.status, 'closed');
  assert.strictEqual(stepPick(s.pick, 50, NOW + 41 * DAY).event, null, 'closed calls stay closed');
}
// A call that never gets its entry is off, and it never counts in the record.
{
  const p = validatePick(raw(), snap({ price: 103 }), NOW).pick;
  assert.strictEqual(stepPick(p, 103, NOW + 8 * DAY).pick.status, 'cancelled');
  assert.strictEqual(stepPick(p, 94, NOW + DAY).pick.status, 'cancelled');
  assert(/No closed calls/.test(recordLine([stepPick(p, 94, NOW + DAY).pick])));
}

// Instagram stats.
{
  const iso = (d) => new Date(NOW - d * DAY).toISOString();
  const s = mediaStats([
    { timestamp: iso(1), like_count: 100, comments_count: 10, media_product_type: 'REELS', caption: 'best', permalink: 'u' },
    { timestamp: iso(5), like_count: 50, comments_count: 0, media_type: 'IMAGE' },
    { timestamp: iso(30), like_count: 20, comments_count: 0, media_type: 'IMAGE' },
  ], NOW);
  assert.strictEqual(s.postsPerWeek, 1);
  assert.strictEqual(s.daysSinceLast, 1);
  assert.strictEqual(s.avgEngagement, 60);
  assert.strictEqual(s.top.caption, 'best');
  assert.strictEqual(mediaStats([], NOW), null);
  assert.strictEqual(cleanHandle('@Some.Creator'), 'some.creator');
  assert.strictEqual(cleanHandle('https://www.instagram.com/abc_1/'), 'abc_1');
  assert.strictEqual(cleanHandle('bad){x}'), '');
}

// W.O.K.E. runs on Grok, in both copies, and the two copies of his method match.
{
  const { ROSTER, WOKE_METHOD } = require('../personas');
  assert.strictEqual(ROSTER.woke.api, 'xai');
  assert.ok(WOKE_METHOD.includes('THEORY'));
  const app = require('fs').readFileSync(require('path').join(__dirname, '../../src/personas/personas.js'), 'utf8');
  assert.ok(app.includes(WOKE_METHOD), 'app copy of WOKE_METHOD drifted');
  assert.ok(/role:'Truth Analyst',api:'grok'/.test(app));
  // KEEP MOVING is in every persona's prompt, word for word in both copies.
  const { INITIATIVE } = require('../personas');
  const keep = INITIATIVE.slice(INITIATIVE.indexOf(' KEEP MOVING'), INITIATIVE.indexOf(' WHO OWNS WHAT'));
  assert.ok(keep.length > 200, 'KEEP MOVING missing from INITIATIVE');
  assert.ok(app.includes(keep), 'app copy of KEEP MOVING drifted');
  const nv = INITIATIVE.slice(INITIATIVE.indexOf(' NEW VENTURE FIXED ORDER'), INITIATIVE.indexOf(' THE TEAM WHEN HE ASKS'));
  assert.ok(nv.length > 200 && app.includes(nv), 'NEW VENTURE FIXED ORDER missing or drifted in app copy');
  const rt = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/MAX_RELAY_DEPTH = 3/.test(rt) && /chain\.includes\(id\)/.test(rt) && /depth === 0 && id !== meant && !relayAllowed/.test(rt), 'hand-offs inside a job must go through');
}

// W.O.K.E.'s spoken line.
assert.strictEqual(bottomLine('**Tariffs**\n**Real:** x\n**Bottom line:** Mostly true, oversold.'), 'Mostly true, oversold.');
assert.strictEqual(bottomLine('Just one line'), 'Just one line');
assert.strictEqual(bottomLine(''), '');

// W.O.K.E.'s X scan.
assert.deepStrictEqual(parseStories('NONE'), { text: '', stories: [], detail: [] });
assert.deepStrictEqual(parseStories(''), { text: '', stories: [], detail: [] });
assert.deepStrictEqual(parseStories('Story A claims x\nSTORIES: ["A", "B"]'), { text: 'Story A claims x', stories: ['A', 'B'], detail: [{ name: 'A', severity: 'notable' }, { name: 'B', severity: 'notable' }] });
assert.deepStrictEqual(parseStories('Story A\nSTORIES: [broken'), { text: 'Story A', stories: [], detail: [] });
assert.strictEqual(parseStories('NONE of the accounts agree\nSTORIES: ["A"]').stories.length, 0);

// A Confirm card's voice note says what the card says.
{
  const s = confirmScript({ label: 'Send this email', detail: '**To:** a@b.com\nSee https://x.io/y' });
  assert(s.startsWith('Send this email?'));
  assert(s.includes('To: a@b.com') && s.includes('See the link') && !s.includes('**'));
  assert(s.endsWith('Tap Confirm or Cancel.'));
  const long = confirmScript({ label: 'File', detail: 'word '.repeat(3000) }, 100);
  assert(long.length < 180 && long.includes('The rest is in the text.'));
}

// Stops: the bug from issue #3. A $4,001.50 stop passes the flat minimum but sits on $4,000.
{
  const snapG = { candles: { '1H': { atr14: 5, sma20: 4004 } } };
  const buy = { symbol: 'XAUUSD', side: 'buy', entry: 4012, takeProfit: 4040 };
  const g = guardStop({ ...buy, stopLoss: 4001.5, snap: snapG });
  assert.strictEqual(g.stopLoss, 3999, 'pushed past the round number');
  assert.strictEqual(g.widened, true);
  assert(g.note.includes('round number'));
  assert.strictEqual(guardStop({ ...buy, stopLoss: 3995, takeProfit: 4060, snap: snapG }).stopLoss, 3995, 'a stop already clear stays put');
  assert(guardStop({ ...buy, stopLoss: 4001.5, takeProfit: 4020, snap: snapG }).skip, 'the wider stop has to still pay');
  assert(/ceiling/.test(guardStop({ ...buy, stopLoss: 4001.5, snap: { candles: { '1H': { atr14: 5, sma20: 3970 } } } }).skip), 'past gold $35 is skipped');
  // The flat minimum still applies where the zone is close.
  assert.strictEqual(guardStop({ symbol: 'XAUUSD', side: 'buy', entry: 4038, stopLoss: 4034, takeProfit: 4070, snap: { candles: { '1H': { atr14: 2, sma20: 4036 } } } }).stopLoss, 4028);
}

// Script parsing.
{
  const out = parseScripts('=== SCRIPT 1: What is pain ===\nline one\n(look at camera)\n\n=== SCRIPT 2: **Fear** ===\nline two\n');
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[0].title, 'What is pain');
  assert(out[0].body.includes('(look at camera)'));
  assert.strictEqual(out[1].title, 'Fear');
  assert.deepStrictEqual(parseScripts('no format here'), []);
}

// W.I.R.E.: no date, an old date or a future date doesn't run; trades only off today.
{
  const { parseBrief, freshHeadline, freshImpact } = require('../newsWire');
  const today = '2026-11-09';
  const { brief, headlines, impacts } = parseBrief(`The brief.\n===HEADLINES===\nTOP|2026-11-09|Today's story\nTOP|2026-11-08|Yesterday's\nDMV|2026-10-02|Old one\nMONEY|No date on this\nTOP|2026-11-12|Future\n===MARKETIMPACT===\nXAUUSD|buy|today|high|2026-11-09|fresh thesis\nBTCUSD|sell|today|high|2026-11-08|yesterday thesis\nXAUUSD|sell|today|high|no date thesis`);
  assert.strictEqual(brief, 'The brief.');
  assert.deepStrictEqual(headlines.filter((h) => freshHeadline(h, today)).map((h) => h.text), ["Today's story", "Yesterday's"]);
  const live = impacts.filter((i) => freshImpact(i, today));
  assert.strictEqual(live.length, 1);
  assert.strictEqual(live[0].thesis, 'fresh thesis');
  assert.strictEqual(impacts[2].published, null);
  assert.strictEqual(impacts[2].thesis, 'no date thesis');
}

// A montage has to be a montage: the Monday check turns away anything else.
{
  const shots = Array.from({ length: 5 }, (_, i) => `SHOT ${i + 1}: something to film`).join('\n');
  assert.strictEqual(checkScript(`AREA: Montages\nTYPE: montage\nIDEA: x\n${shots}\nSOUND: low synth`).type, 'montage');
  assert(checkScript('AREA: Montages\nTYPE: talking head\nWhat is pain? Right?').why, 'a talking head filed under Montages');
  assert(checkScript('AREA: Montages\nTYPE: montage\nWhat is pain? Something you feel when you are hurt.').why, 'a monologue called a montage');
  assert(checkScript(`AREA: Montages\nTYPE: montage\n${shots}\nVO: ${'word '.repeat(60)}`).why, 'a montage that talks the whole way');
  assert(checkScript('AREA: My life movie scenes\nTYPE: movie scene\nSHOT 1: a').why, 'too few shots');
  assert(checkScript('AREA: Video reactions\nTYPE: reaction\nI saw this video once').why, 'a reaction needs a clip');
  assert(checkScript('AREA: Video reactions\nTYPE: reaction\nCLIP: search for x\nREACT: pause at the claim').ok);
  assert.strictEqual(checkScript('AREA: Empire OS\nTYPE: talking head\nHere is how it runs.').type, 'talking head');
  assert.strictEqual(checkScript(`AREA: God\nTYPE: montage\n${shots}`).type, 'montage');
  assert(checkScript('no labels at all').why);
  // soft scripts are rejected (his standing rule), hard ones and ordinary words pass
  const sh = 'SHOT 1: a\nSHOT 2: b\nSHOT 3: c';
  assert(/too soft/.test(checkScript(`AREA: Empire OS\nTYPE: movie scene\n${sh}\nSHOT 4: he rubs his eyes\nVO: (quiet, almost to himself) "There it is."`).why), 'tired whisper payoff');
  assert(/too soft/.test(checkScript(`AREA: Empire OS\nTYPE: movie scene\nIDEA: told almost silently\n${sh}`).why));
  assert(checkScript(`AREA: Empire OS\nTYPE: movie scene\nIDEA: he runs the lab\n${sh}\nVO: "Fix it. Now."`).ok, 'hard scene passes');
  // R.O.G.U.E.'s plan, S.E.L.E.N.E.'s dress-up, and the right style for the video.
  assert(checkEdit('OPENING: x\nCUT: a\nSOUND: c', EDIT_TAGS).ok);
  assert(/MUSIC, TEXT/.test(checkEdit('CUT: a', DRESS_TAGS).why));
  assert(checkEdit('MUSIC: a\nTEXT: b\nFINISH: c\nCAPTION: d', DRESS_TAGS).ok);
  assert.strictEqual(styleFor({ area: 'Empire OS', type: 'montage' }), 'lab');
  assert.strictEqual(styleFor({ area: 'Montages', type: 'montage' }), 'tate');
  assert.strictEqual(styleFor({ area: 'Talking heads', type: 'talking head' }), 'tate');
  assert.strictEqual(styleFor({ area: 'God', type: 'talking head' }), null);
  assert.strictEqual(styleFor({ area: 'My life movie scenes', type: 'movie scene' }), null);
}

// S.A.G.E. researches deep every time (owner, 2026-11-27), on Telegram and in the app.
{
  const assert = require('assert');
  const fs = require('fs'), path = require('path');
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert(/name === 'SEARCH_WEB' && arg && persona === 'sage'[\s\S]{0,200}deepResearchNow\(arg, 'sage', \{ asked \}\)/.test(rt), "her [SEARCH_WEB] runs deep research");
  assert(/PERSONA_EXTRA_TOOLS\.sage[\s\S]{0,200}YOU ALWAYS RESEARCH DEEP/.test(rt));
  const app = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'screens', 'CommandScreen.js'), 'utf8');
  assert(/pid==='sage'[\s\S]{0,120}startDeepResearch\(sw\[0\],pid\)/.test(app), 'the app starts deep research for her lookups');
  console.log('✓ S.A.G.E. always researches deep');
}

console.log('desks: all checks passed');
process.exit(0);

// A.R.A. is professional with the team, unchanged with him (owner, 2026-11-26); both copies match.
{
  const fs = require('fs'); const path = require('path'); const assert = require('assert');
  const line = (f, re) => (fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8').match(re) || [])[1];
  const a = line('server/personas.js', /const ARA_TEAM_TONE = "(.*)";\n/), b = line('src/personas/personas.js', /export const ARA_TEAM_TONE="(.*)";\n/);
  assert.ok(a && a === b, 'ARA_TEAM_TONE drifted between server/personas.js and src/personas/personas.js');
  assert.match(a, /Talking to Mr\. Burrus himself, you stay exactly as you are/);
  console.log('ara team tone: ok');
}
