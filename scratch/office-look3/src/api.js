// The game's line to the Empire server (owner, 2026-12-12: "I want to be in game and actually doing things IRL").
// Served from the server (/city/) it talks to the same origin; opened from a file it uses the server saved in Settings.
// The token is never in the file: it comes from the phone's Settings app, or once from the link's #token=… (the app's
// tab opens /city/#token=…; the hash never reaches a server) and is kept in this browser only.
const LS = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };

function fromHash() {
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const t = h.get('token'), s = h.get('server');
  if (t) LS.set('empire-token', t);
  if (s) LS.set('empire-server', s);
  if (t || s) history.replaceState(null, '', location.pathname + location.search);
}

export class Api {
  // A.R.A. is doing it and free to talk meanwhile: her answer, when it's ready (null = it never came back here; it's in the chat).
  async later(id) { for (let i = 0, bad = 0; i < 900 && bad < 20; i++) { await new Promise((r) => setTimeout(r, 4000)); try { const j = await this.get(`/game/talk/result/${encodeURIComponent(id)}`, 20000); bad = 0; if (j.done) return j; } catch (e) { if (/404|no such/.test(e.message)) return null; bad++; } } return null; }

  constructor(q) {
    fromHash();
    const served = /^https?:$/.test(location.protocol) && location.pathname.startsWith('/city');
    this.base = (q.get('server') || LS.get('empire-server') || (served ? location.origin : '')).replace(/\/+$/, '');
    this.token = LS.get('empire-token');
  }
  get linked() { return !!(this.base && this.token); }
  setLink(base, token) {
    this.base = String(base || '').trim().replace(/\/+$/, ''); this.token = String(token || '').trim();
    LS.set('empire-server', this.base); LS.set('empire-token', this.token);
  }
  async req(method, path, body, ms = 20000) {
    if (!this.linked) throw new Error(this.guest ? 'Not open to visitors.' : 'Not connected to your server (Phone › Settings).');
    if (this.may && !this.may(path)) throw new Error('That belongs to Mr. Burrus.');   // somebody else is being played (own.js canAsk; main.js sets it)
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(this.base + path, { method, signal: ac.signal, headers: { Authorization: 'Bearer ' + this.token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { raw: txt }; }
      if (!r.ok) throw new Error((j && j.error) || `${r.status} ${r.statusText}`);
      return j;
    } catch (e) { throw e.name === 'AbortError' ? new Error('The server took too long.') : e; }
    finally { clearTimeout(tm); }
  }
  // binary: a Blob back (photos, voice messages), or a Blob up (a recorded voice message). Same server key.
  async raw(method, path, blob, ms = 30000) {
    if (!this.linked) throw new Error(this.guest ? 'Not open to visitors.' : 'Not connected to your server (Phone › Settings).');
    if (this.may && !this.may(path)) throw new Error('That belongs to Mr. Burrus.');   // somebody else is being played (own.js canAsk; main.js sets it)
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(this.base + path, { method, signal: ac.signal, headers: { Authorization: 'Bearer ' + this.token, ...(blob ? { 'Content-Type': blob.type || 'application/octet-stream' } : {}) }, body: blob || undefined });
      if (!r.ok) { const txt = await r.text().catch(() => ''); let j = null; try { j = JSON.parse(txt); } catch (e) {} const err = new Error((j && j.error) || `${r.status} ${r.statusText}`); err.status = r.status; if (j && Array.isArray(j.missing)) err.missing = j.missing; throw err; }
      return method === 'GET' ? await r.blob() : await r.json().catch(() => ({}));
    } catch (e) { throw e.name === 'AbortError' ? new Error('The server took too long.') : e; }
    finally { clearTimeout(tm); }
  }
  get(p, ms) { return this.req('GET', p, null, ms); }
  post(p, b, ms) { return this.req('POST', p, b || {}, ms); }
  put(p, b, ms) { return this.req('PUT', p, b || {}, ms); }

  // ---- synced app tables (tasks, notes): the same rows the app and the personas use
  async rows(table) {
    const j = await this.get(`/sync/pull?since=0&tables=${table}`);
    return ((j.changes || {})[table] || []).filter((r) => !r.deleted).map((r) => ({ sync_id: r.sync_id, updated_at: r.updated_at, ...(r.data || {}) }));
  }
  async putRow(table, row) {
    const { sync_id, updated_at, ...data } = row;
    return this.post('/sync/push', { changes: { [table]: [{ sync_id: sync_id || `city-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, updated_at: Date.now(), deleted: false, data }] } });
  }
}
