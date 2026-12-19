// "if i'm talking to her and she's getting the response, if i walk away she should call me and tell me her response" (owner, 2026-12-19),
// for every persona. The chat beside them closed while his last message had no answer yet (or while they are off doing what he asked): the
// conversation is watched, and when the answer lands they ring his phone and say it (call.js incoming()).
//   const cb=new CallBack({api, ring(persona,text)}); cb.seen(persona,key) while the chat is open; cb.left(persona); cb.back(persona)
const key = (m) => m ? String(m.id || m.ts || '') + String(m.content).slice(0, 80) : '';
export class CallBack {
  constructor({ api, ring, every = 3000, forMs = 10 * 60e3, workMs = 30 * 60e3 }) { Object.assign(this, { api, ring, every, forMs, workMs }); this.last = {}; this.w = {}; }
  // the newest answer he has already had in front of him
  seen(p, m) { this.last[p] = typeof m === 'string' ? m : key(m); }
  // he's talking to them again: nothing to call about
  back(p) { const w = this.w[p]; if (w) { w.off = true; delete this.w[p]; } }
  async left(p) {
    if (!p) return; this.back(p); const w = this.w[p] = { off: false }, t0 = Date.now(), had = this.last[p]; delete this.last[p];
    let his = null, base = null, works = false, bad = 0;
    for (let first = true; !w.off; first = false) {
      await new Promise((r) => setTimeout(r, first ? Math.min(1200, this.every) : this.every)); if (w.off) return;
      let ms; try { ms = (await this.api.get(`/chat/${p}?limit=8`)).messages || []; bad = 0; } catch (e) { if (++bad > 20) break; continue; }
      if (w.off) return;
      const end = ms[ms.length - 1], said = ms.filter((m) => m.role === 'user').pop(), ans = ms.filter((m) => m.role !== 'user').pop();
      if (first || base === null) {
        his = key(said); base = key(ans);
        if (end && end.role !== 'user') {
          if (had !== undefined && had !== base) return this.done(p, ans.content);   // it landed as he was leaving
          works = await this.working(p); if (w.off) return; if (!works) break;   // nothing was left open
        } else if (!end || (end.ts && Date.now() - +new Date(end.ts) > this.forMs)) break;
        continue;
      }
      if (key(said) !== his) break;                      // he is talking to them somewhere else now
      if (ans && key(ans) !== base) {
        const on = !works && await this.working(p); if (w.off) return;
        if (on) { works = true; base = key(ans); continue; }   // "I'm on it": that isn't the answer yet
        return this.done(p, ans.content);
      }
      if (Date.now() - t0 > (works ? this.workMs : this.forMs)) break;
    }
    if (this.w[p] === w) delete this.w[p];
  }
  done(p, text) { delete this.w[p]; const t = String(text || '').trim(); if (t) this.ring(p, t); }
  async working(p) { try { return ((await this.api.get('/jobs')).items || []).some((j) => j.persona === p && j.status === 'running'); } catch (e) { return false; } }
}
