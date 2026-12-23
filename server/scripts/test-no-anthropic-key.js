// node server/scripts/test-no-anthropic-key.js — no metered Anthropic API anywhere (owner, 2026-12-23: "remove anthropic api out the code"):
// Claude runs on his subscription, Grok answers when it can't, and every desk still starts without the key.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
delete process.env.ANTHROPIC_API_KEY; process.env.CLAUDE_SUBSCRIPTION = 'on'; process.env.CLAUDE_CODE_OAUTH_TOKEN = 'test';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..', '..'), bad = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name); if (e.isDirectory()) { if (!/node_modules|\.git$|scripts$/.test(p)) walk(p); return; }
  if (!/\.(js|jsx|kt|yml|example)$/.test(e.name)) return;
  fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/api\.anthropic\.com|x-api-key.*anthropic|anthropic_api_key/i.test(l) && !/delete env\.ANTHROPIC_API_KEY/.test(l)) bad.push(`${path.relative(root, p)}:${i + 1}`); });
});
['server', '.github'].forEach((d) => walk(path.join(root, d)));
assert.deepStrictEqual(bad, [], `still uses the Anthropic API: ${bad.join(', ')}`);

const C = require('../claudeSub'), G = require('../grokSub'); let avail = true, fail = null, got = null;
C.subscriptionAvailable = () => avail;
C.claudeSubRun = async (system, messages, o) => { got = { system, messages, o }; if (fail) throw new Error(fail); if (o && o.onText) { o.onText('Hel'); o.onText('lo'); } return 'Hello'; };
const V = require('../vision'); // after the stand-ins: it loads llm.js, which keeps its own copy of them
V.lookAtImages = async (imgs, words) => `a red truck (${imgs[0].mime}, ${imgs[0].data.length} bytes, asked: ${words})`;
G.enabled = () => true; G.loggedIn = async () => true; G.subChat = async () => 'from Grok';
const realFetch = global.fetch; const L = require('../llm'), app = require('express')(); app.use('/ai', require('../routes/ai'));
(async () => {
  assert.strictEqual(L.brainReady(), true); assert(!('anthropic' in L.creditStatus()));
  assert.strictEqual(await L.claudeText('s', 'hi'), 'Hello');
  const srv = http.createServer(app).listen(0); await new Promise((r) => srv.on('listening', r));
  const post = (body, p = '/ai/anthropic/v1/messages') => realFetch(`http://127.0.0.1:${srv.address().port}${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  global.fetch = async (u) => { throw new Error(`nothing may be fetched for Claude: ${u}`); };
  let r = await post({ model: 'claude-sonnet-5', messages: [{ role: 'user', content: 'x'.repeat(200000) }] }), j = await r.json();
  assert.strictEqual(r.status, 200); assert.strictEqual(j.content[0].text, 'Hello');
  r = await (await post({ stream: true, messages: [{ role: 'user', content: 'hi' }] })).text();
  assert(/"text":"Hel"/.test(r) && /"text":"lo"/.test(r) && /message_stop/.test(r), r);
  j = await (await post({ messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from('abcd').toString('base64') } }, { type: 'text', text: 'what is this?' }] }] })).json();
  assert.strictEqual(j.content[0].text, 'Hello'); assert(!JSON.stringify(got.messages).includes('"image"') && /a red truck \(image\/jpeg, 4 bytes, asked: what is this\?\)/.test(JSON.stringify(got.messages)), 'a picture is looked at and its words go to Claude');
  fail = "claude cli: You've hit your weekly limit"; r = await post({ messages: [{ role: 'user', content: 'hi' }] }); j = await r.json();
  assert.strictEqual(r.status, 503); assert(/billing/.test(j.error.message) && /weekly limit/.test(j.error.message), 'the app he has answers on Grok when it reads "billing"');
  avail = false; r = await post({ stream: true, messages: [{ role: 'user', content: 'hi' }] }); assert.strictEqual(r.status, 503); assert(/billing/.test(await r.text()));
  assert.strictEqual((await post({}, '/ai/anthropic/v1/models')).status, 404);
  console.log('ok: no Anthropic API; Claude on his subscription, pictures included; the app falls to Grok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
