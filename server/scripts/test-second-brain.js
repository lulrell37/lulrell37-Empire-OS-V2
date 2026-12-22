// node server/scripts/test-second-brain.js — A.R.A. catches it when he says something incorrect (owner, 2026-12-22). LIVE=1 asks the real model.
const assert = require('assert'); process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const S = require('../secondBrain'); const relay = (t) => [{ name: 'RELAY_TO', arg: `jarvis | ${t}` }];
(async () => {
  let n = 0, ans = '{"verdict":"WRONG","said":"We don\'t need Stripe","really":"Printify does not charge the customer.","works":"Stripe, or a Pop-Up Store."}'; S._setAsk(async (s, u) => { n++; if (ans instanceof Error) throw ans; assert.match(u, /can NOT take the customer's money/); return ans; });
  const h = await S.check({ asked: "We don't need Stripe. It goes through Printify.", tags: relay('Cancel Stripe') }); assert.match(h, /NOTHING IN THAT REPLY RAN[\s\S]*Printify does not charge the customer[\s\S]*Pop-Up Store/); assert.strictEqual(n, 1);
  assert.strictEqual(await S.check({ asked: 'look that up for me', tags: [{ name: 'SEARCH_WEB', arg: 'x' }] }), '', 'looking is never held'); assert.strictEqual(n, 1);
  ans = '{"verdict":"OK"}'; assert.strictEqual(await S.check({ asked: 'tell Jarvis to fix the header', tags: relay('fix the header') }), '');
  const e = console.error, errs = []; console.error = (x) => errs.push(x); ans = new Error('down'); assert.strictEqual(await S.check({ asked: 'tell Jarvis to fix it', tags: relay('x') }), ''); ans = 'hm'; assert.strictEqual(await S.check({ asked: 'tell Jarvis to fix it', tags: relay('x') }), ''); console.error = e; assert.strictEqual(errs.filter((x) => /^second brain failed: /.test(x)).length, 2);
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.match(src, /sink\.factChecked = true;\n\s+const wrong/); assert.match(src, /secondBrain'\)\.RULE/); assert.match(require('../replyCheck').SYSTEM || require('fs').readFileSync(require('path').join(__dirname, '../replyCheck.js'), 'utf8'), /he said something factually wrong that matters/);
  console.log('second brain: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });
