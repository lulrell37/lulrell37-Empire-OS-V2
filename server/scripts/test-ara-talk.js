// node server/scripts/test-ara-talk.js — how A.R.A. talks: the block is in her prompt, and a line she already used never comes twice.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), T = require('../araTalk'), a = (content) => ({ role: 'assistant', content });
const h = [a("Cold morning, you're back in motion. That's what counts."), { role: 'user', content: 'you should eat something before the gym' }, a('[SENT ON YOUR OWN] The meeting is over and done now.')];
assert.strictEqual(T.fresh("Cold morning, and you're back in motion! late start my ass lol", h), 'late start my ass lol');
assert.strictEqual(T.fresh('you should eat something before the gym', h), 'you should eat something before the gym', 'his words are not hers');
assert.strictEqual(T.fresh("Cold morning, you're back in motion.", h), "Cold morning, you're back in motion.", 'never left with nothing');
assert.strictEqual(T.fresh("Cold morning, you're back in motion. And so on we go.", h, 'say that again'), "Cold morning, you're back in motion. And so on we go.");
const facts = [a('Gold is up $400 today and holding.\n- Eggs from the store down the road')], r = 'Gold is up $400 today and holding.\n- Eggs from the store down the road\n\nThat is all of it.'; assert.strictEqual(T.fresh(r, facts), r, 'facts and lists may be said again');
const keep = 'First one here.\n\nSecond: v1.5 at https://x.co/a.b?c, ok?\n1. One\n2. Two'; assert.strictEqual(T.fresh(keep, h), keep, 'nothing else is touched');
assert(/DIRTY JOKES[\s\S]*never forced[\s\S]*never in work you hand him/.test(T.block())); assert(/NOT a soft girl/.test(T.block()) && /lazy[\s\S]*be hard on him/.test(T.block())); const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert(/araTalk'\)\.block\(\)/.test(src) && /AT\.fresh\(reply/.test(src) && /araList'\)\.after\(/.test(src));
// Every single thing she sends (2026-12-30): her words, every fact kept, or the original goes out.
(async () => {
  assert(/WORK DOESN'T TURN IT OFF/.test(T.block()) && !/teasing openers/.test(require('fs').readFileSync(require('path').join(__dirname, '../araDeep.js'), 'utf8')), 'business never turns the jokes off');
  const m = T.remind([{ role: 'user', content: 'old' }, { role: 'user', content: 'I need to eat something' }]); assert(/^I need to eat something\n\n\[Your own note/.test(m[1].content) && m[0].content === 'old');
  process.env.ARA_REWORD = 'on'; // off by default since the same day: she sends things as written
  const note = '⚠️ **The server crashed, Mr. Burrus.** It was down 38 seconds. Say "resend" and I will send it again: https://a.co/x', seen = [];
  const wrote = (out) => T._write(async (sys, user) => { seen.push([sys, user]); return out; });
  const hers = '⚠️ okay so the server crashed on us, 38 seconds. say "resend" and I got you: https://a.co/x';
  wrote(hers); assert.strictEqual(await T.outgoing(note), hers); assert(/DIRTY JOKES/.test(seen[0][0]) && seen[0][1].includes(note));
  for (const bad of [hers.replace('38', '40'), hers.replace('https://a.co/x', ''), hers.replace('"resend"', 'it'), 'the server is fine, 38 seconds, "resend" https://a.co/x', `${hers} 5 more`, `${hers} [REDEPLOY]`, '']) { wrote(bad); assert.strictEqual(await T.outgoing(note), note, `a lost fact sends the original: ${bad}`); }
  T._write(async () => { throw new Error('down'); }); assert.strictEqual(await T.outgoing(note), note, 'no brain, still sent');
  T._write(() => new Promise(() => {})); assert.strictEqual(await T.say(note, { ms: 20 }), note, 'never held up');
  const talon = 'T.A.L.O.N. to A.R.A.: gold closed at 4,215 for +$40.'; wrote('look at him go'); assert.strictEqual(await T.outgoing(talon, { from: 'talon' }), `look at him go\n\n${talon}`, "a teammate's words stay word for word");
  assert.strictEqual(await T.outgoing(talon, { from: 'talon' }), talon, 'one line of hers, not one each');
  wrote('gold made 40 dollars, 99 more'); assert.strictEqual(await T.lead(talon), talon, 'no number of her own on top');
  wrote("then eat, you're no good to me hungry"); assert.strictEqual(await T.inHerWords("I haven't opened the project board yet, nothing is being checked.", 'I need to eat something', true), "then eat, you're no good to me hungry", 'a check wrote it: said like her, to what he said');
  assert(T.stiff('**What is new:** a\n- **Notes:** b\n- **Jokes:** c', "what's new?") && !T.stiff('**Hook:** a\n**Close:** b', 'show me the script') && !T.stiff('then eat something lol'));
  // Through the bot itself: her own notice is said like her; a trade alert, a card and her own replies are not touched there.
  const src2 = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  assert(/personaId === 'ara' && !inHer && !plain && !alert && log !== false && !rest\.reply_markup/.test(src2('telegram.js')));
  for (const f of ['morningBrief.js', 'araEscalate.js', 'personaVoice.js']) assert(/araTalk'\)\.block\(\)/.test(src2(f)), f);
  process.env.ARA_REWORD = ''; wrote('look at him go'); assert.strictEqual(await T.outgoing(note), note, 'sent as written'); assert.strictEqual(await T.outgoing(talon, { from: 'talon' }), talon); assert.strictEqual(await T.inHerWords('**A:** x\n**B:** y', 'hi', true), '**A:** x\n**B:** y'); assert(!/araTalk'\)\.lead/.test(src2('morningBrief.js')));
  process.env.ARA_TALK = 'off'; assert.strictEqual(T.block(), ''); assert.strictEqual(await T.outgoing(note), note); console.log('ara talk: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
