// node server/scripts/test-own-messages.js — what a bot sends him on its own
// (alerts, clip results, briefs) is saved in that persona's history, marked.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const T = require('../telegram');

const line = T.ownLine('🎬 R.O.G.U.E.\'s auto clip didn\'t work: yt-dlp blocked', Date.parse('2026-11-21T12:25:00Z'));
assert.ok(line.startsWith(`${T.OWN_MARK}, Sat 7:25 AM ET — not a reply to him]\n`), line);
assert.ok(line.endsWith("didn't work: yt-dlp blocked"));
assert.ok(T.ownLine('x'.repeat(9000)).endsWith('x'.repeat(9000)), 'long ones kept whole (owner, 2026-11-27: nothing left out)');

// Turn replies are saved by the turn, so they must not be saved twice; the
// senders that used to save their own copy now rely on the bot.
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
assert.ok(/deliver\(tail \? `\$\{reply\}\\n\\n\$\{tail\}` : reply, \{ log: false[ ,}]/.test(src('routes/telegram.js')), 'turn reply not double-saved');
assert.ok(!/sendFile\(chatId, [^\n]*\{ (?!log: false)/.test(src('telegramMedia.js')), 'turn media not double-saved');
for (const f of ['morningBrief.js', 'buildAgent.js', 'seleneTrends.js']) assert.ok(!/INSERT INTO tg_messages/.test(src(f)), `${f} doesn't save a second copy`);
// talonAlerts.js saves one copy on purpose, into the SENDING persona's own history
// (passedOn, owner 2026-11-26), never a second copy into A.R.A.'s.
{
  const a = src('talonAlerts.js');
  assert.strictEqual((a.match(/INSERT INTO tg_messages/g) || []).length, 1, 'talonAlerts.js saves only the pass-on copy');
  const fn = a.slice(a.indexOf('async function passedOn'), a.indexOf('async function sendFromAra'));
  assert.ok(/INSERT INTO tg_messages/.test(fn) && /if \(!id\) return;/.test(fn), "that copy is passedOn's, for another persona");
}
assert.ok(src('personaRuntime.js').includes('[SENT ON YOUR OWN'), 'her prompt knows the mark');
// The meaningful ones also go to memory, labeled as the persona's, never his.
const m = T.memoryNote('ara', 'auto clip failed');
assert.ok(/NOT his words/.test(m) && /"ara"/.test(m) && m.endsWith('auto clip failed'));
for (const f of ['autoClip.js', 'clipScan.js', 'transcribe.js', 'councilMeeting.js', 'morningBrief.js', 'buildAgent.js', 'dayNudge.js', 'moneyWatch.js', 'redeploy.js', 'talonAlerts.js']) assert.ok(src(f).includes('remember: true'), `${f} remembers its reports`);
for (const f of ['sentinel.js', 'talonWatch.js', 'tradeJournal.js', 'newsWire.js', 'reminders.js']) assert.ok(!src(f).includes('remember: true'), `${f} stays out of Mem0`);
console.log('own messages: all checks passed');
