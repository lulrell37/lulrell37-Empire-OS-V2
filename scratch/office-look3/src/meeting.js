// The executive team's meeting, seen in the office (owner, 2026-12-21: "If im in game when they talk i should see that happening").
// The server publishes every line as it is really said (server/execTeam.js, GET /game/meeting). While they meet, A.R.A., A.T.L.A.S.
// and S.E.L.E.N.E. walk to the whiteboard, face each other and say the real lines in their own voices; he can walk up and speak
// (POST /game/meeting/say) and the next one answers him. No scene, no timer: when the server says it's over, they go back to work.
// w = the world's hooks: api, inOffice(), gather(ids), send(ids), face(speakerId), mouth(id,text), ready(), voice(id,text), show(line|null), near(), notice(text)
export const TEAM = ['ara', 'atlas', 'selene'];
const NAMES = { ara: 'A.R.A.', atlas: 'A.T.L.A.S.', selene: 'S.E.L.E.N.E.', boss: 'You' };
export const readMs = (t) => Math.min(45000, 1400 + String(t).split(/\s+/).length * 380);   // about as long as it takes to say
export class Meeting {
  constructor(w) { this.w = w; this.id = null; this.on = false; this.last = -1; this.q = []; this.busyTill = 0; this.asking = false; this.told = null; this.doing = ''; this.next = 0; }
  // every few seconds in the office, slower elsewhere
  async poll(now = Date.now()) {
    if (this.asking || now < this.next || !this.w.api.linked) return;
    this.asking = true;
    try {
      const j = await this.w.api.get('/game/meeting?after=' + this.last);
      if (j.id !== this.id) { // another meeting: from the start of what this answer holds, or only its newest line when he walks in on it
        const fresh = this.id !== null; this.id = j.id; this.q = []; this.last = -1;
        if (j.active) { const l = (j.lines && j.lines.length === j.count) ? j.lines : (await this.w.api.get('/game/meeting?after=-1')).lines || []; this.last = l.length ? l[l.length - 1].n : -1; this.q = fresh ? l : l.slice(-1); } else this.last = j.count - 1;
      } else for (const l of j.lines || []) if (l.n > this.last) { this.last = l.n; this.q.push(l); }
      this.live = !!j.active; this.doing = j.doing || (j.speaking ? NAMES[j.speaking] + ' is thinking…' : '');
      if (this.live && this.told !== this.id) { this.told = this.id; if (!this.w.inOffice()) this.w.notice('A.R.A., A.T.L.A.S. and S.E.L.E.N.E. are meeting now in the Empire Tower office.'); }
      this.next = now + (this.w.inOffice() ? 3000 : 20000);
    } catch (e) { this.next = now + (/404/.test(e.message) ? 300000 : 30000); } finally { this.asking = false; }
  }
  tick(now = Date.now()) {
    const inside = this.w.inOffice(), should = !!this.live || this.q.length > 0;
    if (!inside) { if (this.on) { this.on = false; this.w.send(TEAM); this.w.show(null); } if (!this.live) this.q = []; else if (this.q.length > 1) this.q = this.q.slice(-1); return; }
    if (should && !this.on) { this.on = true; this.here = false; this.since = now; this.w.gather(TEAM); this.busyTill = now + 800; }
    if (!this.on) return;
    if (!this.here) { if (!this.w.ready() && now - this.since < 20000) return; this.here = true; }   // nobody talks while still walking over
    if (now < this.busyTill) return;
    const l = this.q.shift();
    if (l) { this.busyTill = now + (l.id === 'boss' ? 1200 : readMs(l.text)); this.w.show({ name: NAMES[l.id] || l.name, text: l.text, id: l.id }); if (l.id !== 'boss') { this.w.face(l.id); this.w.mouth(l.id, l.text); if (this.w.near()) this.busyTill = Math.max(this.busyTill, now + (this.w.voice(l.id, l.text) || 0)); } return; }
    if (!this.live) { this.on = false; this.w.show(null); this.w.send(TEAM); return; }
    this.w.gather(TEAM); this.w.show({ name: 'Executive meeting', text: this.doing || 'Thinking…', id: '' });   // whoever wandered off comes back
  }
  async say(text) { const j = await this.w.api.post('/game/meeting/say', { text }); this.next = 0; return j; }
}
