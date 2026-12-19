// A real phone call from the game's phone (owner, 2026-12-19: "when i press call on the phone it ahould call the persona or person,
// not pull up the chat logs. so voice and auto speak should automatically turn on"). Call in a contact's card rings, they pick up and
// say hello, and from then on it's hands-free: the mic opens by itself, he talks, they answer out loud, the mic opens again, until
// he hangs up. No chat log. Empire personas answer with their real turn (POST /game/talk/:persona, call: true: short, spoken, every
// tag still works); people he met answer as themselves (POST /game/npc/:id, call: true). The Empire OS app owns the mic and the
// voices (app.js callListen / callSay). The call keeps going when he puts the phone away: a green pill brings it back.
// On a new app the call runs on its live line (services/gameCall.js in the app): it hears him while he talks and the voice starts with
// the first words of the answer, so they talk back in a second or two, and he can talk over them. If that line can't open, the
// turn-by-turn way below takes over.
// An app build from before calls can still do it: it can't say when a voice has finished, so the mic waits out the reply's length.
// node test-call.mjs
import {ringTone} from './horns.js';
import {inApp, callCaps, callListen, callSay, callLive, callLiveDo, stopListening, hush, closeChat} from './app.js';

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s) => String(s || '').replace(/\[[^\]]{0,60}\]\s*/g, '').replace(/[*#`_]/g, '').trim();
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// what Whisper writes for silence
const phantom = (t) => { const s = t.toLowerCase().replace(/[.!?,…"']+/g, '').trim(); return s.length < 2 || /^(thank you( so much)?( for watching)?|thanks for watching|you|please subscribe)$/.test(s); };
const BYE = /^(ok(ay)?|alright|all right|well)?[ ,.]*(good ?bye|bye( bye)?|hang up|end (the )?call)[ .!]*$/i;
const HELLO = { jarvis: 'Yes, sir.', ara: 'Hey, Mr. Burrus. I was hoping that was you.', doom: 'Speak.', batman: "I'm here." };
const NPC_HELLO = ['Hello?', "Hey! What's up?", 'Hey, I was just thinking about you.', 'Hey you.'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const CSS = `
#callS{position:absolute;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;text-align:center;padding:34px 18px 18px;border-radius:inherit;color:#fff;
  background:radial-gradient(120% 70% at 50% 18%,color-mix(in srgb,var(--cc) 42%,#0b1220) 0,#0b1220 70%)}
#callS .who{font-size:21px;font-weight:700;margin-top:16px;letter-spacing:.02em}#callS .role{font-size:12px;color:#b9c9dc;margin-top:2px}
#callS .tm{font-size:15px;font-variant-numeric:tabular-nums;margin-top:8px}#callS .stt{font-size:14px;margin-top:4px;min-height:20px;color:#d8e6f7}
#callS .pic{position:relative;width:112px;height:112px;margin-top:8px;cursor:pointer}#callS .pic .av{width:112px!important;height:112px!important;font-size:36px;border-radius:50%;position:relative}
#callS .pic i{position:absolute;inset:-6px;border-radius:50%;border:3px solid transparent}
#callS.listening .pic i{border-color:#3ddc84;animation:cpulse 1.5s infinite}#callS.talking .pic i{border-color:var(--cc);box-shadow:0 0 24px var(--cc);animation:cpulse .7s infinite}
#callS.calling .pic i,#callS.thinking .pic i{border-color:rgba(255,255,255,.35);border-top-color:#fff;animation:cspin 1s linear infinite}
@keyframes cpulse{50%{transform:scale(1.07);opacity:.65}}@keyframes cspin{to{transform:rotate(360deg)}}
#callS .cap{flex:1;min-height:0;overflow:auto;width:100%;margin-top:12px;font-size:13px;line-height:1.4;color:#cfe0f5}#callS .cap b{color:#fff}
#callS .bt{display:flex;gap:26px;margin-top:10px}#callS .bt div{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:11px;color:#cfdcea}
#callS .bt button{width:58px;height:58px;border-radius:50%;border:0;font-size:23px;background:rgba(255,255,255,.16);color:#fff;cursor:pointer;padding:0}
#callS .bt button.on{background:#fff;color:#111}#callS .bt .end button{background:#e5342b}
#callIn{position:fixed;z-index:40;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;align-items:center;gap:12px;min-width:270px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:10px 12px;border-radius:20px;color:#fff;
  background:linear-gradient(90deg,color-mix(in srgb,var(--cc) 45%,#0b1220),#0b1220);border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 34px rgba(0,0,0,.5);animation:cring 1.5s infinite}
@keyframes cring{0%,60%,100%{margin-left:0}65%,75%{margin-left:-3px}70%,80%{margin-left:3px}}#callIn .t{flex:1}#callIn b{display:block;font-size:15px}#callIn small{font-size:12px;color:#cfdcea}
#callIn button{width:46px;height:46px;border-radius:50%;border:0;font-size:19px;color:#fff;cursor:pointer;padding:0;background:#e5342b}#callIn button[data-a="yes"]{background:#1fa855}
#callPill{position:fixed;z-index:29;right:max(12px,env(safe-area-inset-right));top:max(58px,env(safe-area-inset-top));display:none;background:#1fa855;color:#fff;border-radius:18px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}`;

let noVoice = false;   // this app's live line went silent: not used again until the app restarts
export class PhoneCall {
  // ui: the phone (lifeui.js). ring/pause times are options so the test doesn't wait.
  constructor(ui, { ringMs = 1600, silentMs = 5000, rings = 30000 } = {}) {
    this.rings = rings; this.ring = null;
    this.silentMs = silentMs;
    this.ui = ui; this.ringMs = ringMs; this.c = null; this.n = 0;
    this.$ = document.createElement('div'); this.$.id = 'callS'; ui.$phone.appendChild(this.$);
    this.$pill = document.createElement('div'); this.$pill.id = 'callPill'; ui.mount.appendChild(this.$pill);
    this.$pill.onclick = () => { if (!ui.phoneOpen()) ui.openPhone('contacts'); this.draw(); };
  }
  get on() { return !!this.c; }
  // c: a contact from lifeui (persona id, or someone he met)
  async start(c, opening = '') {
    this.stopRing();
    if (this.c) { if (this.c.id === c.id) return this.draw(); this.end(); }
    const my = ++this.n, live = () => this.n === my;
    closeChat();   // the chat window beside a persona would want the same mic
    this.c = c; this.state = 'calling'; this.muted = false; this.note = ''; this.lines = []; this.t0 = 0; this.caps = null;
    this.build();
    clearInterval(this.tick); this.tick = setInterval(() => this.clock(), 500);
    const hello = opening || (c.persona ? HELLO[c.persona] || 'Hello, Mr. Burrus.' : NPC_HELLO[Math.floor(Math.random() * NPC_HELLO.length)]);
    const rung = wait(opening ? 200 : this.ringMs), caps = await callCaps(); if (!live()) return; this.caps = caps;
    this.opening = hello;
    if (caps.live && !noVoice) {
      const up = await this.line(c, hello, my); if (!live()) return; if (up) return;   // it's running: onApp() takes it from here
      console.warn('live line did not open, turn by turn instead', this.lineErr);
    }
    await rung; if (!live()) return;
    if (!c.persona && !caps.people) { this.fail('Voice calls with people you met need the new Empire OS app. Texting works now.'); return; }
    this.t0 = Date.now();
    await this.speak(hello, '', live, !opening || opening.length < 400);
    this.loop(live).catch((e) => { console.warn('call failed', e); if (live()) this.fail('The call dropped: ' + e.message); });
  }
  // ---- they ring him (callback.js): Answer = the call opens with what they have to tell him; Decline or no answer = it's a message
  incoming(c, text) {
    const msg = clean(text), note = () => this.ui.notify({ title: c.name, text: msg, source: 'persona', persona: c.persona });
    if (!msg) return; if (this.on || this.ring || !inApp()) return note();
    const e = document.createElement('div'); e.id = 'callIn'; e.style.setProperty('--cc', c.color || '#4a7fb5');
    e.innerHTML = `${this.ui.avatars.html('p:' + c.persona, c.name, c.color || null, '', false)}<div class="t"><b>${esc(c.name)}</b><small>is calling you</small></div><button data-a="no" aria-label="Decline">✕</button><button data-a="yes" aria-label="Answer">📞</button>`;
    this.ui.mount.appendChild(e); this.ui.avatars.fill(e);
    const buzz = () => { ringTone(); try { if (navigator.vibrate) navigator.vibrate([400, 200, 400]); } catch (x) { /* no motor */ } };
    buzz(); this.ring = { e, iv: setInterval(buzz, 3000), t: setTimeout(() => { this.stopRing(); note(); }, this.rings) };
    e.querySelector('[data-a="no"]').onclick = () => { this.stopRing(); note(); };
    e.querySelector('[data-a="yes"]').onclick = () => { this.stopRing(); if (!this.ui.phoneOpen()) this.ui.openPhone('contacts'); this.start(c, msg); };
  }
  stopRing() { const r = this.ring; if (!r) return; this.ring = null; clearInterval(r.iv); clearTimeout(r.t); r.e.remove(); }
  // ---- the live line. Resolves true once it's up, false when it couldn't open.
  line(c, hello, my) {
    return new Promise((res) => {
      const t = setTimeout(() => done(false, 'no answer from the app'), 25000);
      const done = (ok, why) => { clearTimeout(t); if (!this.lineUp) return; this.lineUp = null; this.live = ok; this.lineErr = why; if (!ok) callLiveDo('callEnd'); res(ok); };
      this.lineUp = done;
      callLive({ call: my, hello, ...(c.persona ? { persona: c.persona } : { contact: { ...(this.ui.life.contacts()[c.id] || c), id: c.id }, player: this.ui.life.s.player, rel: this.ui.relSnapshot(c) }) });
    });
  }
  // what the app says about the call ({type:'call', call, state | you | them | note | failed})
  onApp(m) {
    if (!this.c || m.call !== this.n) return;
    if (m.failed) { if (this.lineUp) this.lineUp(false, m.failed); else this.fail(m.failed); return; }
    if (m.note) { this.note = m.note; this.clock(); return; }
    if (m.state === 'up') { this.t0 = Date.now(); this.heard = false; if (this.lineUp) this.lineUp(true); if (this.opening) { this.say(this.c.name, this.opening); this.voiceCheck(this.opening, 3000); } return; }
    if (m.state === 'speaking') this.heard = true;
    if (m.state && this.t0) { const s = { speaking: 'talking', listening: 'listening', thinking: 'thinking' }[m.state]; if (s) { this.mouth(s === 'talking'); this.note = ''; this.set(this.muted && s === 'listening' ? 'muted' : s); if (s === 'listening' && this.bye) this.end(); } return; }
    if (m.you) { this.heard = false; clearTimeout(this.silent); this.put('You', m.you, !m.final); if (m.final) this.bye = BYE.test(m.you.trim()); return; }
    if (m.them) { this.put(this.c.name, clean(m.them), !m.final); if (m.final) { this.voiceCheck(m.them); this.ui.life.fill({ social: 5 }, 'talked'); if (!this.c.persona) this.ui.applyDelta(this.c, { friend: 1 }); this.ui.life.save(); } }
  }
  // Words with no voice (owner, 2026-12-19: "she responds but doesn't say it out loud but i can see the text"): an app built before the fix
  // could lose the live line's player after being talked over, and every answer after that was silent, on every call until the app was
  // restarted. Nothing heard a few seconds after the words are done = this call carries on turn by turn, which has its own player,
  // starting with the answer he missed.
  voiceCheck(text, more = 0) {
    clearTimeout(this.silent); const my = this.n, live = () => this.n === my;
    if (this.heard) { this.heard = false; return; }
    this.silent = setTimeout(() => { if (!live() || !this.live || this.heard) return;
      console.warn('live line has no voice, turn by turn instead'); this.live = false; callLiveDo('callEnd'); noVoice = true;
      (async () => { await wait(500); if (!live()) return; await this.speak(text, '', live, true); await this.loop(live); })().catch((e) => { if (live()) this.fail('The call dropped: ' + e.message); });
    }, this.silentMs + more);
  }
  mouth(on) { if (this.c && this.c.persona && this.saying !== on) { this.saying = on; if (window.__appEvent) window.__appEvent({ type: 'talking', persona: this.c.persona, on }); } }
  // a caption that grows while it's being said
  put(who, text, partial) { const l = this.lines[this.lines.length - 1]; if (l && l.open && l[0] === who) this.lines.pop(); this.say(who, text); const n = this.lines[this.lines.length - 1]; if (n) n.open = partial; }
  async loop(live) {
    let quiet = 0, bad = 0; const late = this.late = [], c = this.c;
    try { while (live()) {
      if (late.length) { quiet = 0; await this.speak(late.shift(), '', live); continue; }
      if (this.muted) { this.set('muted'); await wait(250); continue; }
      this.set('listening');
      const r = await callListen(); if (!live()) return;
      if (this.muted) continue;
      if (r.error) { if (++bad >= 3) return this.fail(r.error); this.note = r.error; this.set('listening'); await wait(1200); continue; }
      bad = 0; this.note = '';
      const said = String(r.text || '').trim();
      if (!said || phantom(said)) { if (++quiet >= 8) return this.end('Nobody was talking, so the call ended.'); await wait(300); continue; }
      quiet = 0;
      this.say('You', said);
      if (BYE.test(said)) { await this.speak(this.c.persona === 'jarvis' ? 'Goodbye, sir.' : 'Bye.', said, live, true); if (live()) this.end(); return; }
      this.set('thinking');
      let a; try { a = await this.answer(said, live); } catch (e) { if (!live()) return; this.note = "Didn't go through: " + e.message; this.say('', this.note); await wait(900); continue; }
      if (!live()) return;
      if (a) await this.speak(a, said, live);
    } } finally { while (late.length) this.ui.lateReply(c.persona, late.shift()); } // hung up before it was said: a note
  }
  async answer(text, live) {
    const c = this.c, ui = this.ui, api = ui.api;
    if (c.persona) {
      let j = await api.post(`/game/talk/${c.persona}`, { text, call: true, later: true }, 60000);
      for (let i = 0; j.pending && i < 100 && live(); i++) { this.note = i > 1 ? 'Still on it…' : ''; this.clock(); await wait(2500); j = await api.get(`/game/talk/result/${encodeURIComponent(j.pending)}`, 20000).then((x) => (x.done === false ? { pending: j.pending } : x)); }
      this.note = ''; ui.life.fill({ social: 8 }, 'talked'); ui.life.save();
      if (j.error) throw new Error(j.error);
      if (j.pending) throw new Error('they are still working on it; the answer will be on Telegram');
      // She's on it and still on the line: the answer is said at the next quiet moment, or is a note if he has hung up.
      if (j.later) api.later(j.later).then((x) => { const t = x && (x.reply || x.error); if (!t) return; if (live()) this.late.push(t); else ui.lateReply(c.persona, t); });
      return j.spoken || j.reply || '';   // spoken = with the feeling cues their voice performs
    }
    const player = ui.life.s.player, path = `/game/npc/${encodeURIComponent(c.id)}`;
    let j = await api.post(path, { player, contact: ui.life.contacts()[c.id] || c, text: text.slice(0, 1000), rel: ui.relSnapshot(c), call: true }, 90000);
    for (let i = 0; j.pending && i < 20 && live(); i++) { await wait(3000); const ms = (await api.get(`${path}?player=${encodeURIComponent(player)}`)).messages || [], last = ms[ms.length - 1]; if (last && last.role !== 'user') j = { reply: last.content, delta: { friend: 1 } }; }
    if (j.pending) throw new Error('no answer');
    ui.life.fill({ social: 6 }, 'talked'); if (j.delta && ui.life.s.player === player) ui.applyDelta(c, j.delta); ui.life.save();
    return j.reply || '';
  }
  async speak(text, userText, live, short = false) {
    const say = clean(text); if (!say) return;
    this.say(this.c.name, say); this.set('talking'); this.cutIn = false;
    const c = this.c, who = c.persona ? null : { name: c.name, gender: c.gender };
    const p = callSay(c.persona || '', text, { userText, who, raw: true, caps: this.caps });   // said as written: a call's answer is already worded for speech, and a rewrite first cost seconds
    while (live() && !this.cutIn) { if (await Promise.race([p.then(() => true), wait(150)])) break; }
    if (live()) await wait(150);
  }
  // tap their picture while they talk: they stop and it's his turn
  interrupt() { if (this.live) { if (this.state === 'talking') callLiveDo('callCut'); return; } if (this.state === 'talking') { this.cutIn = true; hush(); } else if (this.state === 'listening') stopListening(false); }
  mute() { this.muted = !this.muted; if (this.live) { callLiveDo('callMute', this.muted); if (this.state === 'listening' || this.state === 'muted') this.set(this.muted ? 'muted' : 'listening'); } else if (this.muted) stopListening(true); this.draw(); }
  set(s) { this.state = s; this.clock(); }
  say(who, text) { this.lines.push([who, text]); this.lines = this.lines.slice(-2); const e = this.$.querySelector('.cap'); if (e) { e.innerHTML = this.lines.map(([w, t]) => `<div style="margin-bottom:6px">${w ? `<b>${esc(w)}:</b> ` : ''}${esc(t)}</div>`).join(''); e.scrollTop = e.scrollHeight; } }
  fail(msg) { this.hang(); this.n++; this.note = msg; this.state = 'over'; this.clock(); const my = this.n; setTimeout(() => { if (this.n === my) this.end(); }, 6000); }
  // whatever is running in the app stops
  hang() { clearTimeout(this.silent); this.heard = false; this.mouth(false); if (this.live || this.lineUp) callLiveDo('callEnd'); this.live = false; this.lineUp = null; this.bye = false; stopListening(true); hush(); }
  end(msg) {
    if (!this.c) return; const c = this.c, took = this.t0 ? ` · ${mmss(Date.now() - this.t0)}` : '';
    this.hang(); this.n++; this.c = null; clearInterval(this.tick);
    this.$.style.display = 'none'; this.$.innerHTML = ''; this.$pill.style.display = 'none';
    this.ui.status(msg || `Call with ${c.name} ended${took}`, 4000);
  }
  build() {
    const c = this.c, av = this.ui.avatars; this.$.style.setProperty('--cc', c.color || (c.gender === 'female' ? '#b0659a' : '#4a7fb5'));
    this.$.innerHTML = `<div class="pic" title="Tap to cut in"><i></i>${av.html((c.persona ? 'p:' : 'npc:') + (c.persona || c.id), c.name, c.color || null, '', !c.persona)}</div><div class="who">${esc(c.name)}</div><div class="role">${esc(c.persona ? c.role : this.ui.aboutLine(c))}</div><div class="tm"></div><div class="stt"></div><div class="cap"></div>` +
      '<div class="bt"><div><button data-c="mute" aria-label="Mute">🎙</button><span>Mute</span></div><div class="end"><button data-c="end" aria-label="End call">✕</button><span>End</span></div></div>';
    av.fill(this.$); this.$.querySelector('.pic').onclick = () => this.interrupt();
    this.$.querySelector('[data-c="mute"]').onclick = () => this.mute(); this.$.querySelector('[data-c="end"]').onclick = () => this.end();
    this.draw();
  }
  draw() { if (!this.c) return; this.$.style.display = 'flex'; const m = this.$.querySelector('[data-c="mute"]'); if (m) { m.classList.toggle('on', this.muted); m.nextElementSibling.textContent = this.muted ? 'Unmute' : 'Mute'; } this.clock(); }
  clock() {
    if (!this.c) return; const T = { calling: 'Calling…', listening: 'Listening… just talk', thinking: 'Thinking…', talking: this.live ? 'Talking… just talk to cut in' : 'Talking (tap the picture to cut in)', muted: "You're muted", over: '' };
    const q = (s) => this.$.querySelector(s); if (!q('.tm')) return;
    for (const k of Object.keys(T)) this.$.classList.toggle(k, this.state === k);
    q('.tm').textContent = this.t0 ? mmss(Date.now() - this.t0) : ''; q('.stt').textContent = this.note || T[this.state] || '';
    const away = !this.ui.phoneOpen(); this.$pill.style.display = away ? 'block' : 'none'; if (away) this.$pill.textContent = `📞 ${this.c.name} ${this.t0 ? mmss(Date.now() - this.t0) : '…'}`;
  }
}
