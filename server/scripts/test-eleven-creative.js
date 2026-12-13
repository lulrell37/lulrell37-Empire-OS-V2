// ElevenLabs creative (server/elevenCreative.js): tag parsing, REST audio, OAuth + MCP client, Confirm gate,
// caps, masking, persona gating, wiring. HTTP and the database are mocked.
const assert = require('assert');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const settings = {}; const rows = [];
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; }, newId: () => crypto.randomBytes(8).toString('hex') });
stub('db.js', { query: async (sql, args) => { rows.push(args); return { rows: [] }; } });
const notes = [];
stub('talonAlerts.js', { araNote: async (t) => { notes.push(t); } });
process.env.ELEVENLABS_API_KEY = 'xi_secret_key_1234567890';
process.env.PUBLIC_URL = 'https://example.test';
process.env.ELEVEN_OUT_DIR = path.join(os.tmpdir(), `eleven-test-${process.pid}`);
const E = require('../elevenCreative');

const calls = [];
let handler = null;
E._setFetch(async (url, opt = {}) => { calls.push({ url, opt }); return handler(url, opt); });
const res = (status, body, headers = {}) => ({ ok: status < 400, status, headers: { get: (k) => headers[k.toLowerCase()] || null }, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), arrayBuffer: async () => (Buffer.isBuffer(body) ? body : Buffer.from(String(body))) });

(async () => {
  // parsing: false positives and aliases
  assert.deepStrictEqual(E.parseCreate('music | noir | dark bed | seconds=20; instrumental=true'), { kind: 'music', brand: 'noir', prompt: 'dark bed', opts: { seconds: '20', instrumental: 'true' } });
  assert.strictEqual(E.parseCreate('voiceover | blessed | Say this | voice=abc').kind, 'speech');
  assert.strictEqual(E.parseCreate('ad | a promo for the shirts').kind, 'ads');
  assert.ok(E.parseCreate('movie | x').error, 'unknown kind refused');
  assert.ok(E.parseCreate('music |  ').error, 'empty prompt refused');
  assert.strictEqual(E.parseCreate('image | the "blessed | visionary" logo on black').prompt.includes('logo'), true);
  assert.strictEqual(E.parseCreate('sfx | a bell | blessed').brand, '', 'brand-looking last word is prompt text, not a brand');

  // scrub: key and tokens never appear
  const dirty = `bad ${process.env.ELEVENLABS_API_KEY} eyJabcdef.ghijklmnop.qrstuvwxyz access_token=abcdefghijk123`;
  const clean = E.scrub(dirty);
  assert.ok(!clean.includes('1234567890') && !clean.includes('ghijklmnop') && !clean.includes('abcdefghijk123'), clean);

  // MCP body parsing: JSON and SSE
  assert.deepStrictEqual(E.parseMcpBody('{"jsonrpc":"2.0","id":1,"result":{"a":1}}', 'application/json').result, { a: 1 });
  assert.deepStrictEqual(E.parseMcpBody('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"b":2}}\n\n', 'text/event-stream').result, { b: 2 });
  assert.strictEqual(E.parseMcpBody('', 'x'), null);
  const u = E.unpackResult({ content: [{ type: 'text', text: 'done https://cdn.test/a.png.' }, { type: 'image', data: Buffer.from('PNG').toString('base64'), mimeType: 'image/png' }] });
  assert.strictEqual(u.blobs.length, 1); assert.deepStrictEqual(u.urls, ['https://cdn.test/a.png']);
  assert.deepStrictEqual(E.buildArgs({ inputSchema: { properties: { text: {}, aspect_ratio: {} } } }, 'p', { aspect_ratio: '9:16', junk: '1' }), { text: 'p', aspect_ratio: '9:16' });

  // REST music: uses the xi-api-key, brand context in the prompt, media queued, file saved, no login needed
  handler = (url) => res(200, Buffer.from('MP3DATA'), { 'content-type': 'audio/mpeg' });
  const sink = { media: [], confirms: [] };
  let r = await E.tag('ELEVEN_CREATE', 'music | noir | a dark zodiac ad bed | seconds=20; instrumental=true', { persona: 'selene', sink });
  assert.ok(/ELEVEN_CREATE ✓ music/.test(r), r);
  assert.strictEqual(calls[0].url.startsWith('https://api.elevenlabs.io/v1/music'), true);
  assert.strictEqual(calls[0].opt.headers['xi-api-key'], process.env.ELEVENLABS_API_KEY);
  const body = JSON.parse(calls[0].opt.body);
  assert.ok(/Noir Zodiac/.test(body.prompt) && body.music_length_ms === 20000 && body.force_instrumental === true);
  assert.strictEqual(sink.media.length, 1); assert.strictEqual(sink.media[0].kind, 'audio'); assert.ok(Buffer.isBuffer(sink.media[0].buffer));
  assert.ok(!r.includes(process.env.ELEVENLABS_API_KEY));
  r = await E.tag('ELEVEN_CREATE', 'sfx | a whoosh | seconds=99', { persona: 'jarvis', sink });
  assert.strictEqual(JSON.parse(calls[1].opt.body).duration_seconds, 30, 'sfx duration clamped');
  assert.ok(calls[1].url.includes('/v1/sound-generation'));
  // REST error is reported without the key
  handler = () => res(401, `bad key ${process.env.ELEVENLABS_API_KEY}`);
  r = await E.tag('ELEVEN_CREATE', 'music | hello', { persona: 'ara', sink });
  assert.ok(/failed/.test(r) && !r.includes('1234567890'), r);

  // image/video/ads without sign-in: refused with the connect instruction, no call made
  const n0 = calls.length;
  r = await E.tag('ELEVEN_CREATE', 'video | blessed | a shirt ad', { persona: 'ara', sink });
  assert.ok(/ELEVEN_CONNECT/.test(r) && calls.length === n0 && !rows.length, r);
  assert.ok(/not yours/.test(await E.tag('ELEVEN_CONNECT', '', { persona: 'selene' })));
  assert.ok(/not yours/.test(await E.tag('ELEVEN_MCP', 'creative_list_flows', { persona: 'selene' })));

  // connect: link to A.R.A., PKCE + client metadata id, single-use state
  r = await E.tag('ELEVEN_CONNECT', '', { persona: 'ara' });
  assert.ok(/Telegram/.test(r) && notes.length === 1);
  const link = new URL(notes[0].match(/https:\/\/elevenlabs\.io\S+/)[0]);
  assert.strictEqual(link.searchParams.get('code_challenge_method'), 'S256');
  assert.strictEqual(link.searchParams.get('client_id'), 'https://example.test/elevencreative/client.json');
  assert.strictEqual(link.searchParams.get('redirect_uri'), 'https://example.test/elevencreative/callback');
  assert.ok(/ads_write/.test(link.searchParams.get('scope')));
  assert.strictEqual(E.clientDocument().redirect_uris[0], 'https://example.test/elevencreative/callback');
  const state = link.searchParams.get('state');
  await assert.rejects(() => E.exchange('c', 'wrong'), /state mismatch/);
  handler = (url, opt) => { assert.ok(url.includes('/v1/oauth/token')); assert.ok(String(opt.body).includes('code_verifier')); return res(200, { access_token: 'eyJaaaaaa.bbbbbbbb.cccccccc', refresh_token: 'refresh_tok_abcdef', expires_in: 3600 }); };
  await E.exchange('thecode', state);
  assert.ok(settings.eleven_tokens.access);
  await assert.rejects(() => E.exchange('thecode', state), /state mismatch/, 'state is single use');

  // MCP: initialize, list tools, call image tool, SSE reply, session header, image blob delivered
  const rpcLog = [];
  handler = (url, opt) => {
    const b = JSON.parse(opt.body); rpcLog.push(b.method);
    assert.strictEqual(opt.headers.authorization, 'Bearer eyJaaaaaa.bbbbbbbb.cccccccc');
    if (b.method === 'initialize') return res(200, { jsonrpc: '2.0', id: b.id, result: { protocolVersion: '2025-03-26' } }, { 'mcp-session-id': 'sess1', 'content-type': 'application/json' });
    if (b.method === 'notifications/initialized') { assert.strictEqual(opt.headers['mcp-session-id'], 'sess1'); return res(202, ''); }
    if (b.method === 'tools/list') return res(200, `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: b.id, result: { tools: [{ name: 'creative_generate_image', description: 'img', inputSchema: { properties: { prompt: {}, aspect_ratio: {} }, required: ['prompt'] } }, { name: 'creative_generate_video', inputSchema: { properties: { prompt: {} } } }, { name: 'creative_list_flows', inputSchema: {} }] } })}\n\n`, { 'content-type': 'text/event-stream' });
    if (b.method === 'tools/call') {
      if (b.params.name === 'creative_list_flows') return res(200, { jsonrpc: '2.0', id: b.id, result: { content: [{ type: 'text', text: 'flow A' }] } });
      return res(200, { jsonrpc: '2.0', id: b.id, result: { content: [{ type: 'image', data: Buffer.from('IMG').toString('base64'), mimeType: 'image/png' }] } });
    }
    throw new Error('unexpected ' + b.method);
  };
  const s2 = { media: [], confirms: [] };
  r = await E.tag('ELEVEN_CREATE', 'image | blessed | a faith streetwear poster | aspect_ratio=9:16', { persona: 'selene', sink: s2 });
  assert.ok(/ELEVEN_CREATE ✓ image/.test(r), r);
  assert.deepStrictEqual(rpcLog.slice(0, 3), ['initialize', 'notifications/initialized', 'tools/list']);
  assert.strictEqual(s2.media[0].kind, 'photo');
  const call = calls.filter((c) => c.url.includes('mcp-creative') && JSON.parse(c.opt.body).method === 'tools/call').pop();
  assert.deepStrictEqual(Object.keys(JSON.parse(call.opt.body).params.arguments).sort(), ['aspect_ratio', 'prompt']);
  const tl = await E.tag('ELEVEN_TOOLS', '', { persona: 'jarvis' });
  assert.ok(/creative_generate_image \(needs prompt\)/.test(tl), tl);

  // video / ads / raw MCP generation: Confirm card, NOT run; a read runs now
  const before = rpcLog.filter((m) => m === 'tools/call').length;
  r = await E.tag('ELEVEN_CREATE', 'video | blessed | a 15s shirt ad', { persona: 'ara', sink: s2 });
  assert.ok(/NOT generated/.test(r) && s2.confirms.length === 1, r);
  assert.strictEqual(rows.at(-1)[2], 'eleven_create');
  r = await E.tag('ELEVEN_MCP', 'creative_generate_in_flow | {"x":1}', { persona: 'jarvis', sink: s2 });
  assert.ok(/NOT generated/.test(r) && s2.confirms.length === 2, r);
  r = await E.tag('ELEVEN_MCP', 'creative_list_flows | {}', { persona: 'jarvis', sink: s2 });
  assert.ok(/flow A/.test(r));
  assert.strictEqual(rpcLog.filter((m) => m === 'tools/call').length, before + 1, 'only the read ran');
  assert.ok(/valid JSON/.test(await E.tag('ELEVEN_MCP', 'creative_list_flows | {nope', { persona: 'jarvis' })));
  // the tap: payload runs the video tool
  const plan = JSON.parse(rows.find((x) => x[2] === 'eleven_create')[5]).plan;
  assert.strictEqual(plan.kind, 'video');

  // 401 mid-session refreshes once and retries
  settings.eleven_tokens.expires_at = Date.now() + 1000; E._reset();
  let first = true;
  handler = (url, opt) => {
    if (url.includes('/oauth/token')) { assert.ok(String(opt.body).includes('refresh_token')); return res(200, { access_token: 'newtoken_abcdefgh', expires_in: 3600 }); }
    const b = JSON.parse(opt.body);
    if (b.method === 'initialize') return res(200, { jsonrpc: '2.0', id: b.id, result: {} });
    if (b.method === 'notifications/initialized') return res(202, '');
    return res(200, { jsonrpc: '2.0', id: b.id, result: { tools: [] } });
  };
  await E.listTools({ fresh: true });
  assert.strictEqual(settings.eleven_tokens.access, 'newtoken_abcdefgh');
  assert.strictEqual(settings.eleven_tokens.refresh, 'refresh_tok_abcdef', 'old refresh token kept when none returned');

  // daily cap
  process.env.ELEVEN_CREATE_PER_DAY = '1'; settings.eleven_creative_log = { day: new Date().toISOString().slice(0, 10), count: 1 };
  handler = () => res(200, Buffer.from('x'));
  assert.ok(/limit/.test(await E.tag('ELEVEN_CREATE', 'sfx | beep', { persona: 'ara', sink: { media: [] } })));

  // wiring: tool text is in the persona prompts, tag recognised, confirm handler present, no app files touched
  const fs = require('fs');
  const rt = fs.readFileSync(path.join(root, 'personaRuntime.js'), 'utf8');
  assert.ok((rt.match(/ELEVEN_TOOLS_TEXT/g) || []).length >= 3 && /elevenCreative'\)\.NAMES/.test(rt));
  assert.ok(/eleven_create/.test(fs.readFileSync(path.join(root, 'personaTools.js'), 'utf8')));
  assert.ok(/'\/elevencreative'/.test(fs.readFileSync(path.join(root, 'index.js'), 'utf8')));
  assert.ok(E.NAMES.has('ELEVEN_CREATE') && !E.NAMES.has('SEND_PHOTO'));
  console.log('eleven creative: ok');
})().catch((e) => { console.error(e); process.exit(1); });
