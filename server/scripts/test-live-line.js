// The live line for every persona and for people he met (owner, 2026-12-19: "they take too long to respond, i need them starting
// to talk back like a second later"). Runs src/services/realtimeVoice.js against a fake Grok socket, voice and player.
// node server/scripts/test-live-line.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const file = path.join(__dirname, '..', '..', 'src', 'services', 'realtimeVoice.js');

function setup({ ttsMs = 800, keys = { grok: 'k' }, deadSocket = false } = {}) {
  const S = { tts: [], played: [], said: [], sent: [], cmds: [], mic: null, sock: null, stops: 0 };
  class WS { constructor() { S.sock = this; this.readyState = 1; setTimeout(() => { if (deadSocket) this.onclose(); else { this.onopen(); this.ev({ type: 'session.created' }); } }, 5); }
    send(x) { S.sent.push(JSON.parse(x)); } close() { this.readyState = 3; setTimeout(() => this.onclose && this.onclose(), 0); } ev(o) { return this.onmessage({ data: JSON.stringify(o) }); } }
  WS.OPEN = 1;
  const snd = (uri) => { let cb = null, t = null; return { playAsync: async () => { S.played.push([Date.now(), uri]); t = setTimeout(() => cb && cb({ isLoaded: true, didJustFinish: true }), 120); }, setOnPlaybackStatusUpdate: (f) => { cb = f; }, stopAsync: async () => { clearTimeout(t); S.stops++; }, unloadAsync: async () => {} }; };
  const ctx = { setTimeout, clearTimeout, setInterval, clearInterval, Date, Promise, console, JSON, Math, Set, AbortController, atob, btoa, WebSocket: WS,
    LiveAudioStream: { init() {}, on: (_, f) => { S.mic = f; }, start() {}, stop() {}, removeAllListeners() {} },
    playOpts: (o) => o, speechRate: (x) => x, FileSystem: {}, loadBackend: async () => (keys.grok ? { url: 'https://s', token: 't' } : null), personaSystemPrompt: async (p) => `PROMPT OF ${p}`, queryMemory: async () => '',
    Audio: { requestPermissionsAsync: async () => ({ status: 'granted' }), setAudioModeAsync: async () => {}, Sound: { createAsync: async ({ uri }) => ({ sound: snd(uri) }) } },
    fixNames: (t) => t, textToSpeech: async (t, voice, name) => { S.tts.push([t, voice, name]); await sleep(ttsMs); return `clip:${t}`; }, getLastTtsFailReason: () => '',
    getPersona: (id) => ({ ara: { name: 'A.R.A.', elevenlabsVoiceId: 'v-ara' }, doom: { name: 'DOOM', elevenlabsVoiceId: 'v-doom' } }[id]),
    Speech: { speak: (t, o) => { S.said.push([t, o.g]); setTimeout(o.onDone, 60); }, stop() {} }, phoneVoiceOpts: () => ({}), phoneText: (t) => t, warmPhoneVoice: async () => {}, voiceForGender: (g) => ({ g }),
    getSetting: async () => 'clear', callAudioModule: null, ARA_VOICE: 'ARA VOICE', getHudState: async () => ({}),
    __imp: async () => ({ grokLiveToken: async () => { if (!keys.grok) throw new Error('Grok subscription is not logged in'); return keys.grok; }, fetchAlerts: async () => [], liveCommand: async (c, asked, p) => { S.cmds.push([c, asked, p]); return 'WHAT RAN: ✓'; } }) };
  const src = fs.readFileSync(file, 'utf8').replace(/^import.*$/gm, '').replace(/await import\(/g, 'await __imp(').replace(/export (const|async function|function)/g, '$1');
  vm.runInNewContext(`${src}\nthis.api={startAraLive,stopAraLive,sayLive,muteLive,cutLive,liveReady}`, ctx);
  return { S, L: ctx.api, sock: () => S.sock };
}
// Grok's words arriving a few at a time
async function talk(sock, text, ms = 25) { sock.ev({ type: 'response.created', response: { id: 'r1' } }); for (const w of text.match(/\S+\s*/g)) { sock.ev({ type: 'response.output_audio_transcript.delta', response_id: 'r1', delta: w }); await sleep(ms); } sock.ev({ type: 'response.done', response: { id: 'r1' } }); }

(async () => {
  { // any persona, in their own voice, with their own prompt; tags run as that persona
    const { S, L } = setup({ ttsMs: 60 }); const st = [];
    await L.startAraLive({ persona: 'doom', onState: (s) => st.push(s) });
    const ses = S.sent.find((x) => x.type === 'session.update').session;
    assert.ok(/PROMPT OF doom/.test(ses.instructions) && !/ARA VOICE/.test(ses.instructions) && /run_command/.test(ses.instructions) && ses.tools.length === 3);
    assert.ok(ses.turn_detection.silence_duration_ms <= 700, 'the wait after he stops is short');
    await L.sayLive('Speak.'); assert.deepStrictEqual(S.tts[0], ['Speak.', 'v-doom', 'DOOM']); assert.strictEqual(S.played.length, 1, 'they say hello');
    S.sock.ev({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'turn the trading off' });
    await S.sock.ev({ type: 'response.function_call_arguments.done', name: 'run_command', call_id: 'c', arguments: '{"command":"[TRADING_OFF]"}' });
    assert.deepStrictEqual(S.cmds, [['[TRADING_OFF]', 'turn the trading off', 'doom']], 'his own words and the right persona go with the tag');
    const chunk = Buffer.alloc(320, 40).toString('base64'); S.sent.length = 0; S.mic(chunk); L.muteLive(true); S.mic(chunk);
    const up = S.sent.filter((x) => x.type === 'input_audio_buffer.append').map((x) => x.audio); assert.strictEqual(up[0], chunk); assert.ok(/^A+=*$/.test(up[1]), 'Mute sends silence');
    await L.stopAraLive(); assert.ok(st.includes('listening') && st.includes('speaking'));
  }
  { // how soon they talk: from the moment Grok starts answering, with the real 0.8 s it takes to make the voice
    const { S, L } = setup(); await L.startAraLive({ persona: 'doom' });
    const t0 = Date.now(); const p = talk(S.sock, 'You have dinner at seven tonight with the family, and after that the calendar is completely clear until Monday morning. I would use it to rest, because the week ahead is heavy.', 20);
    while (!S.played.length) await sleep(10); const first = S.played[0][0] - t0; await p; while (S.played.length < 2) await sleep(20);
    assert.ok(first < 1150, `first words after ${first} ms`); assert.strictEqual(S.tts[0][0], 'You have dinner at seven tonight with the family,', 'the first clause goes out alone');
    assert.strictEqual(S.tts.map((x) => x[0]).join(' '), 'You have dinner at seven tonight with the family, and after that the calendar is completely clear until Monday morning. I would use it to rest, because the week ahead is heavy.', 'nothing lost or doubled');
    console.log(`  first words ${first} ms after the answer starts (0.65 s of quiet before that)`); await L.stopAraLive();
  }
  { // he talks over them, or taps to cut in
    const { S, L } = setup({ ttsMs: 20 }); await L.startAraLive({ persona: 'doom' }); talk(S.sock, 'One thing. Two things. Three things here for you.', 5); while (!S.played.length) await sleep(5);
    L.cutLive(); await sleep(30); assert.ok(S.stops >= 1 && S.sent.some((x) => x.type === 'response.cancel')); await L.stopAraLive();
  }
  { // someone he met: their own prompt, a phone voice of their gender, no tools, no ElevenLabs
    const { S, L } = setup(); const heard = []; await L.startAraLive({ who: { name: 'Dee', gender: 'female' }, instructions: 'You are Dee.', onAraText: (t, f) => f && heard.push(t) });
    const ses = S.sent.find((x) => x.type === 'session.update').session; assert.ok(/^You are Dee\./.test(ses.instructions) && ses.tools.length === 0 && !/run_command/.test(ses.instructions));
    const t0 = Date.now(); await talk(S.sock, "Hey! I'm free tonight.", 5); while (S.said.length < 2) await sleep(5);
    assert.ok(Date.now() - t0 < 500); assert.strictEqual(S.tts.length, 0); assert.ok(S.said.every((x) => x[1] === 'f')); assert.deepStrictEqual(heard, ["Hey! I'm free tonight."]); await L.stopAraLive();
  }
  { // A.R.A. as before
    const { S, L } = setup(); await L.startAraLive({}); const i = S.sent.find((x) => x.type === 'session.update').session.instructions; assert.ok(/^ARA VOICE/.test(i) && /PROMPT OF ara/.test(i) && /HER VOICE/.test(i)); await L.stopAraLive(); }
  { // a line that won't open says so (the call then goes turn by turn); no key; hung up while it was getting ready
    const a = setup({ deadSocket: true }); await assert.rejects(a.L.startAraLive({ persona: 'doom' }), /closed before it opened/);
    const b = setup({ keys: {} }); await assert.rejects(b.L.startAraLive({ persona: 'doom' }), /Grok subscription is not logged in/);
    const c = setup(); const p = c.L.startAraLive({ persona: 'doom' }); await sleep(0); c.L.stopAraLive(); await assert.rejects(p, /cancelled/); }
  console.log('live line ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
