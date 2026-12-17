// The game's real-life layer on screen (owner, 2026-12-12): a status pill (who you're playing, mood, money), the needs
// panel, a tasks widget, live notifications from the Empire and his Telegram, the Empire HUD, and the phone with
// Messages (the personas, same chat as Telegram and the app), Telegram (his own account), Alerts, Notes, Tasks, Money,
// People, Browser and Settings. All server text is untrusted: it's escaped before it reaches the page.
import {NEEDS, PLAYABLE} from './life.js';
import {inApp, openRoute, openUrl, SITE, listen, stopListening} from './app.js';
import {Avatars, VoicePlayer, tapToRecord, uploadVoice, newUploadId, fmtDur, voiceHtml, CSS as TG_CSS} from './tgmedia.js';
import {ROSTER} from './talkbox.js';

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n < 0 ? '-' : '') + '$' + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

const CSS = `
#webfull{position:fixed;inset:0;z-index:90;background:#05070b;display:none;flex-direction:column}#webfull .wb{display:flex;gap:6px;align-items:center;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top));background:#0d1420;border-bottom:1px solid #1f2b3c}
#webfull .wb b{flex:1;font-size:13px;color:#cfe0f5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#webfull .wb button{background:#1b2a3e;color:#e8f1ff;border:0;border-radius:8px;padding:7px 11px;font-size:13px}
#webfull iframe{flex:1;width:100%;border:0;background:#fff}#webfull .wb input{flex:1;min-width:0;font:inherit;font-size:14px;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:10px;padding:7px 10px;-webkit-user-select:text;user-select:text}#webfull .sp{flex:1;overflow:auto;padding:28px 18px;color:#cfe0f5;text-align:center}#webfull .sp h2{margin:8px 0 6px;font-size:22px}#webfull .sp .note{font-size:13px;color:#8aa4c0}#webfull .tiles{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-top:22px}#webfull .tiles button{width:96px;background:#0f1722;border:1px solid #2c3a4e;color:#cfe0f5;border-radius:14px;padding:12px 6px;font-size:12px;display:flex;flex-direction:column;align-items:center;gap:6px}#webfull .tiles span{width:44px;height:44px;border-radius:12px;background:#1f6feb;color:#fff;font-size:20px;font-weight:700;display:flex;align-items:center;justify-content:center}#webfull .wn{padding:24px;color:#cfe0f5;text-align:center}
#lifePill{cursor:pointer;display:flex;gap:8px;align-items:center}#lifePill .mood{font-size:20px}#lifePill .nm{font-weight:700;font-size:13px}#lifePill .mn{font-size:11px;color:#9fc3e6}
#needs{left:8px;top:64px;width:240px;display:none;pointer-events:auto;font-size:12px}#needs h4{margin:0 0 6px;font-size:13px}
.nrow{display:flex;align-items:center;gap:6px;margin:3px 0}.nrow b{width:74px;font-weight:500}.nbar{flex:1;height:8px;background:#16202e;border-radius:4px;overflow:hidden}.nbar i{display:block;height:100%}
.mlet{display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:8px;background:#1c2a3c;font-size:11px}
#tasksW{left:8px;top:64px;width:230px;pointer-events:auto;font-size:12px;display:none}#tasksW .t{display:flex;gap:6px;align-items:flex-start;margin:4px 0;cursor:pointer}#tasksW .th{display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;user-select:none;min-height:22px}#tasksW .tv{font-size:14px;color:#9fc3e6;padding:0 2px}#tasksW.shut{width:auto}
#banners{left:50%;transform:translateX(-50%);top:max(60px,env(safe-area-inset-top));width:min(380px,calc(100vw - 16px));display:flex;flex-direction:column;gap:6px;z-index:25}
.ban{background:rgba(10,16,28,.94);border:1px solid rgba(143,180,216,.45);border-radius:14px;padding:8px 12px;pointer-events:auto;cursor:pointer;animation:bin .25s ease-out;font-size:13px}
.ban b{display:block;font-size:12px;color:#ffd24a}@keyframes bin{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}
#hudP{right:8px;top:60px;bottom:max(8px,env(safe-area-inset-bottom));width:min(360px,calc(100vw - 16px));overflow:auto;display:none;pointer-events:auto;font-size:13px;z-index:12}
#hudP h4{margin:10px 0 4px;color:#ffd24a;font-size:13px;letter-spacing:.04em}#hudP .row{display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px solid rgba(143,180,216,.12)}
#phone{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));width:min(360px,calc(100vw - 20px));height:min(640px,calc(100vh - 80px));display:none;z-index:28;
 background:#05080e;border:2px solid #2c3a4e;border-radius:28px;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden;flex-direction:column}
#phone .bar{display:flex;justify-content:space-between;align-items:center;padding:10px 16px 6px;font-size:12px;color:#9fc3e6}
#phone .scr{flex:1;overflow:auto;padding:8px 12px 12px;-webkit-user-select:text;user-select:text;touch-action:pan-y}
#phone .home{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 6px;padding-top:10px}
#phone .app{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;cursor:pointer;position:relative}
#phone .ic{width:54px;height:54px;border-radius:15px;display:flex;align-items:center;justify-content:center;font-size:26px}
#phone .bd{position:absolute;top:-4px;right:6px;background:#ff3b30;color:#fff;border-radius:9px;min-width:18px;height:18px;font-size:11px;display:flex;align-items:center;justify-content:center;padding:0 4px}
#phone .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px}#phone .hd button{padding:4px 9px}#phone .hd b{font-size:15px}
#phone .li{padding:8px 6px;border-bottom:1px solid #18222f;cursor:pointer;font-size:13px}#phone .li small{color:#8aa4c0;display:block;font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phone .msgs{display:flex;flex-direction:column;gap:6px}.mg{max-width:82%;padding:7px 10px;border-radius:14px;font-size:13px;line-height:1.35;white-space:pre-wrap;word-wrap:break-word}
.mg.me{align-self:flex-end;background:#1f6feb;color:#fff;border-bottom-right-radius:4px}.mg.them{align-self:flex-start;background:#1b2533;border-bottom-left-radius:4px}.mg small{display:block;opacity:.6;font-size:10px;margin-top:3px}
#phone .comp{display:flex;gap:6px;padding:8px 10px;border-top:1px solid #18222f}#phone input,#phone textarea{flex:1;font:inherit;font-size:14px;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:12px;padding:8px 10px;-webkit-user-select:text;user-select:text}
#phone textarea{min-height:120px;width:100%;box-sizing:border-box}#phone .fld{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-size:12px;color:#9fc3e6}
#phone .note{font-size:12px;color:#8aa4c0;margin:6px 0}#phone .err{color:#ff8a80;font-size:12px;margin:6px 0}#phone iframe{width:100%;flex:1;border:0;background:#fff;border-radius:8px;min-height:380px}
#phone .homebar{height:22px;display:flex;justify-content:center;align-items:center;cursor:pointer}#phone .homebar i{width:120px;height:5px;border-radius:3px;background:#5a6a80}
.rel span{display:block;font-size:12px;color:#ffd24a;margin-bottom:3px}.rrow{display:flex;align-items:center;gap:6px;font-size:11px}.rrow b{width:54px;font-weight:500}.rrow em{width:28px;text-align:right;font-style:normal}
.rbar{flex:1;height:7px;background:#16202e;border-radius:4px;overflow:hidden}.rbar i{display:block;height:100%}
`;

const APPS = [
  ['msgs', 'Messages', '💬', '#2f9e44'], ['contacts', 'Contacts', '👥', '#0b7285'], ['tg', 'Telegram', '✈️', '#229ed9'], ['alerts', 'Alerts', '🔔', '#d9480f'], ['notes', 'Notes', '📝', '#f2c230'],
  ['tasks', 'Tasks', '✅', '#1971c2'], ['money', 'Money', '💵', '#2b8a3e'], ['people', 'People', '❤️', '#c2255c'], ['web', 'Browser', '🌐', '#5f3dc4'],
  ['hud', 'Empire', '📊', '#7a5c10'], ['site', 'Tarell B.', '👑', '#b8892b'], ['settings', 'Settings', '⚙️', '#495057'],
];
APPS.push(['map', 'Map', '🗺️', '#0b7285']);   // travel between the areas (main.js draws it: onMap)
// personas he can message for real (the server's roster); colours from the office where we have them
const CHAT_PERSONAS = Object.keys(ROSTER);   // every persona on his server
const NAMES = Object.fromEntries(Object.entries(ROSTER).map(([k, v]) => [k, v.name]));

export class LifeUI {
  constructor(o) {
    Object.assign(this, o); this.app = null; this.badge = { alerts: 0, tg: 0 }; this.feed = LS.get('empire-feed', []); this.feedSince = LS.get('empire-feed-since', Date.now() - 6 * 3600e3);
    this.tasks = []; this.hud = null; this.timers = {}; this.chatPending = {}; this.opts = LS.get('empire-ui', { tasksWidget: true });
    this.avatars = new Avatars(this.api); this.player = new VoicePlayer(this.api, (m, ms) => this.toast(m, ms));
    const st = document.createElement('style'); st.textContent = CSS + TG_CSS; document.head.appendChild(st);
    const el = (id, cls, html = '') => { const e = document.createElement('div'); e.id = id; e.className = cls; e.innerHTML = html; this.mount.appendChild(e); return e; };
    this.$needs = el('needs', 'hud pill'); this.$tasks = el('tasksW', 'hud pill'); this.$ban = el('banners', 'hud'); this.$hud = el('hudP', 'hud pill');
    this.$web = el('webfull', ''); this.$phone = el('phone', ''); this.$phone.innerHTML = '<div class="bar"><span class="pt"></span><span>📶 🔋</span></div><div class="scr"></div><div class="homebar"><i></i></div>';
    this.$phone.querySelector('.homebar').onclick = () => this.show('home');
    // top bar: status pill + phone, Empire HUD, switch character
    const top = document.getElementById('top');
    this.$pill = document.createElement('div'); this.$pill.className = 'pill'; this.$pill.id = 'lifePill'; top.insertBefore(this.$pill, top.children[1] || null);
    this.$pill.onclick = () => { const v = this.$needs.style.display === 'block'; this.$needs.style.display = v ? 'none' : 'block'; this.$tasks.style.display = 'none'; if (v) this.renderTasks(); };
    const btn = (txt, fn) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = fn; top.appendChild(b); return b; };
    this.$bPhone = btn('📱 Phone', () => this.togglePhone()); btn('📊 Empire', () => this.toggleHud()); this.$bSwap = btn('🔄', () => this.onSwitch());
    this.life.on(() => this.renderStatus());
  }
  start() { this.renderStatus(); this.poll(); setInterval(() => this.poll(), 20000); this.loadTasks(); setInterval(() => this.loadTasks(), 120000); }
  tick(dt) { this._t = (this._t || 0) - dt; if (this._t <= 0) { this._t = .5; this.renderStatus(); } }

  // ---- status, needs, tasks widget
  renderStatus() {
    const L = this.life, m = L.mood(), who = L.who, mon = L.s.money;
    const html = `<span class="mood">${m.look[2]}</span><div><div class="nm">${esc(who.name)} · <span style="color:${m.look[1]}">${m.look[0]}</span></div><div class="mn">👛 ${money(mon.pocket)} · 🏦 ${money(mon.bank)}</div></div>`;
    if (html !== this._ps) { this.$pill.innerHTML = html; this._ps = html; }
    this.$bSwap.textContent = '🔄 Play ' + PLAYABLE[L.s.player === 'tarell' ? 'dion' : 'tarell'].name;
    if (this.$needs.style.display === 'block') {
      const n = L.me.needs;
      this.$needs.innerHTML = `<h4>${esc(who.name)} — ${m.look[2]} ${m.look[0]}</h4>` + NEEDS.map((x) => { const v = Math.round(n[x.k]); const c = v > 60 ? '#7ee0a8' : v > 30 ? '#ffd24a' : '#ff6b6b'; return `<div class="nrow"><b>${x.icon} ${x.label}</b><div class="nbar"><i style="width:${v}%;background:${c}"></i></div></div>`; }).join('') +
        (m.items.length ? `<div style="margin-top:6px">${m.items.map((i) => `<span class="mlet" style="color:${i.w >= 0 ? '#7ee0a8' : '#ff9a8a'}">${esc(i.label)}</span>`).join('')}</div>` : '') +
        `<div class="note" style="margin-top:6px;color:#8aa4c0">Bathrooms everywhere · kitchens at home · food stands in the city</div>`;
    }
  }
  async loadTasks() {
    if (!this.api.linked) { this.$tasks.style.display = 'none'; return; }
    try { const rows = await this.api.rows('tasks'); this.tasks = rows.filter((r) => !Number(r.completed)).sort((a, b) => String(a.due_date || '9').localeCompare(String(b.due_date || '9'))); this.renderTasks(); if (this.app === 'tasks') this.show('tasks'); }
    catch (e) { console.warn('tasks failed', e.message); }
  }
  toggleTasks(v = !this.opts.tasksCollapsed) { this.opts.tasksCollapsed = !!v; LS.set('empire-ui', this.opts); this.renderTasks(); }
  renderTasks() {
    if (!this.opts.tasksWidget || !this.api.linked || this.$needs.style.display === 'block') { this.$tasks.style.display = 'none'; return; }
    const top = this.tasks.slice(0, 4);
    this.$tasks.style.display = 'block';
    // a tap on the header folds the list away or opens it again (owner, 2026-12-13: "the tasks stay open at the top. That needs
    // to be collapsible"); how he left it is kept in this browser (opts.tasksCollapsed) across reloads
    const shut = !!this.opts.tasksCollapsed;
    this.$tasks.classList.toggle('shut', shut);
    this.$tasks.innerHTML = `<div class="th" role="button" aria-expanded="${!shut}" title="${shut ? 'Show tasks' : 'Hide tasks'}"><b style="font-size:12px">✅ TASKS · ${this.tasks.length} open</b><span class="tv">${shut ? '▸' : '▾'}</span></div>` + (shut ? '' : (top.length ? top.map((t) => `<div class="t" data-id="${esc(t.sync_id)}"><span>☐</span><span>${esc(t.title)}${t.due_date ? `<br><small style="color:#8aa4c0">${esc(t.due_date)}</small>` : ''}</span></div>`).join('') : '<div class="note">All clear.</div>'));
    this.$tasks.querySelector('.th').onclick = (e) => { e.stopPropagation(); this.toggleTasks(); };
    this.$tasks.querySelectorAll('.t').forEach((d) => d.onclick = () => this.completeTask(d.dataset.id));
  }
  async completeTask(id) {
    const t = this.tasks.find((x) => x.sync_id === id); if (!t) return;
    try { await this.api.putRow('tasks', { ...t, completed: 1 }); this.tasks = this.tasks.filter((x) => x !== t); this.toast('Done: ' + t.title); this.life.fill({ fun: 4 }, 'work'); this.renderTasks(); if (this.app === 'tasks') this.show('tasks'); }
    catch (e) { this.toast('Could not save: ' + e.message, 4000); }
  }

  // ---- notifications: Empire desks, his Telegram, his phone, the sentinel
  async poll() {
    if (!this.api.linked) return;
    try {
      const j = await this.api.get('/game/feed?since=' + this.feedSince, 15000); const items = (j.items || []).filter((i) => !this.feed.some((f) => f.id === i.id));
      if (j.serverTime) this.feedSince = Math.max(this.feedSince, ...items.map((i) => i.t || 0)); LS.set('empire-feed-since', this.feedSince);
      if (items.length) {
        this.feed = [...this.feed, ...items].slice(-150); LS.set('empire-feed', this.feed);
        for (const it of items.slice(-3)) this.banner(it);
        this.badge.alerts += items.length; this.badge.tg += items.filter((i) => i.source === 'telegram').length;
        if (this.app === 'alerts') this.show('alerts'); else if (this.app === 'home') this.show('home');
      }
    } catch (e) { if (!/404/.test(e.message)) console.warn('feed failed', e.message); }
  }
  banner(it) {
    const b = document.createElement('div'); b.className = 'ban';
    const icon = it.source === 'telegram' ? '✈️' : it.source === 'phone' ? '📱' : it.source === 'sentinel' ? '⚠️' : it.source === 'npc' ? '💬' : '🔔';
    b.innerHTML = `<b>${icon} ${esc(it.title || it.from || it.persona || 'Empire')}</b>${esc(String(it.text || '').slice(0, 160))}`;
    b.onclick = () => { b.remove(); if (it.npc) { this.openPhone('msgs'); this.npcChat(it.npc); return; } this.openPhone(it.source === 'telegram' ? 'tg' : 'alerts'); };
    this.$ban.prepend(b); while (this.$ban.children.length > 3) this.$ban.lastChild.remove();
    setTimeout(() => b.remove(), 7000);
  }

  // ---- the Empire HUD
  toggleHud() { const on = this.$hud.style.display !== 'block'; this.$hud.style.display = on ? 'block' : 'none'; if (on) this.loadHud(); }
  async loadHud() {
    if (!this.api.linked) { this.$hud.innerHTML = '<h4>EMPIRE HUD</h4><div class="note">Connect your server in Phone › Settings to see your real numbers here.</div>'; return; }
    this.$hud.innerHTML = '<h4>EMPIRE HUD</h4><div class="note">Loading…</div>';
    try { this.hud = await this.api.get('/game/hud', 25000); this.renderHud(); } catch (e) { this.$hud.innerHTML = `<h4>EMPIRE HUD</h4><div class="err">${esc(e.message)}</div>`; }
  }
  // The server's HUD bundle (GET /game/hud): each section laid out like the app's HUD; anything unknown falls back to renderVal.
  renderHud() {
    const h = this.hud || {}; if (!('tasks' in h) || !('score' in h)) return this.renderHudGeneric();
    const err = (x) => x && x.error ? `<div class="err">${esc(x.error)}</div>` : '';
    const row = (a, b2 = '') => `<div class="row"><span>${a}</span><span>${b2}</span></div>`;
    const bar = (v, c) => `<div class="nbar" style="margin:3px 0 6px"><i style="width:${Math.max(0, Math.min(100, v))}%;background:${c}"></i></div>`;
    let o = '<div style="display:flex;justify-content:space-between;align-items:center"><h4 style="margin:0">EMPIRE HUD</h4><button id="hudR">↻</button></div>';
    if (!h.score.error) o += `<div style="display:flex;gap:10px;margin:8px 0"><div class="pill" style="flex:1;text-align:center"><b style="font-size:22px;color:#ffd24a">${esc(h.score.score)}</b><br><small>Empire score</small></div><div class="pill" style="flex:1;text-align:center"><b style="font-size:22px">🔥 ${esc(h.score.streak)}</b><br><small>day streak</small></div></div>`;
    const t = h.tasks; o += `<h4>✅ TASKS</h4>` + (err(t) || row(`${t.open} open`, `${t.doneToday} done today`) + (t.list || []).slice(0, 6).map((x) => row(`${x.overdue ? '<span style="color:#ff6b6b">●</span> ' : ''}${esc(x.title)}`, esc(x.due ? String(x.due).slice(5, 10) : ''))).join(''));
    const r = h.routine; if (r && !r.error && r.total) o += `<h4>🌅 ROUTINE · ${r.done}/${r.total}</h4>` + bar(r.done / r.total * 100, '#7ee0a8') + r.items.slice(0, 8).map((x) => row(`${x.done ? '✓' : '○'} ${esc(x.label)}`)).join('');
    const bm = h.batman; if (bm && !bm.error && bm.today) o += `<h4>🦇 BATMAN PROTOCOL</h4>` + row(esc(typeof bm.today === 'string' ? bm.today : bm.today.title || bm.today.label || JSON.stringify(bm.today)), bm.done ? '✓ done' : 'today');
    const bz = h.businesses; o += `<h4>💼 BUSINESS · THIS MONTH</h4>` + (err(bz) || (bz.length ? bz.map((x) => row(esc(x.name), `${money(x.revenue)} / ${money(x.target)}`) + bar(x.target ? x.revenue / x.target * 100 : 0, '#d4a017')).join('') : '<div class="note">No targets set.</div>'));
    const tr = h.trading; if (tr) o += `<h4>📈 T.A.L.O.N.${tr.halted ? ' · <span style="color:#ff6b6b">stopped</span>' : ''}</h4>` + (err(tr) || row(`${(tr.open || []).length} open`, `today ${money(tr.plToday)} (${tr.closedToday} closed)`) + (tr.open || []).slice(0, 5).map((x) => row(`${esc(x.symbol)} ${esc(x.side)}`, `@ ${esc(x.entry)} · SL ${esc(x.stop)} · TP ${esc(x.target)}`)).join(''));
    const wk = [...(Array.isArray(h.workers) ? h.workers : []), ...(Array.isArray(h.jobs) ? h.jobs : [])]; if (wk.length) o += `<h4>🛠 WORKERS & JOBS</h4>` + wk.slice(0, 6).map((x) => row(esc(x.title || ''), x.percent != null ? Math.round(x.percent) + '%' : esc(x.status || '')) + (x.percent != null ? bar(x.percent, '#6fb3ff') : '')).join('');
    if (h.calendar && h.calendar.text) o += `<h4>📅 CALENDAR</h4><div style="white-space:pre-wrap;font-size:12px">${esc(String(h.calendar.text).slice(0, 700))}</div>`;
    if (h.weather && h.weather.text) o += `<h4>🌤 WEATHER</h4><div style="white-space:pre-wrap;font-size:12px">${esc(String(h.weather.text).split('\n').slice(0, 4).join('\n'))}</div>`;
    const d = h.daily; if (d && !d.error && (d.word || d.verse)) o += `<h4>⭐ TODAY</h4>` + (d.word ? `<div><b>${esc(d.word)}</b> <small>${esc(d.phonetic || '')}</small><br><small>${esc(d.def || '')}</small></div>` : '') + (d.verse ? `<div style="margin-top:6px;font-size:12px">“${esc(d.verse)}” <small>${esc(d.verseRef || '')}</small></div>` : '') + (d.fact ? `<div style="margin-top:6px;font-size:12px">💡 ${esc(d.fact)}</div>` : '');
    const n = h.news; if (n && n.brief) o += `<h4>📰 W.I.R.E.</h4><div style="white-space:pre-wrap;font-size:12px">${esc(String(n.brief).slice(0, 600))}…</div>`;
    this.$hud.innerHTML = o; const rb = this.$hud.querySelector('#hudR'); if (rb) rb.onclick = () => this.loadHud();
  }
  renderHudGeneric() {
    const h = this.hud || {}; let out = '<div style="display:flex;justify-content:space-between;align-items:center"><h4 style="margin:0">EMPIRE HUD</h4><button id="hudR">↻</button></div>';
    const title = (k) => ({ tasks: '✅ Tasks', routine: '🌅 Routine', batman: '🦇 Batman Protocol', hud: '⭐ Today', daily: '⭐ Today', business: '💼 Business vs target', revenue: '💼 Business vs target', trading: '📈 T.A.L.O.N.', positions: '📈 T.A.L.O.N.', workers: '🛠 Workers & jobs', jobs: '🛠 Workers & jobs', calendar: '📅 Today\'s calendar', weather: '🌤 Weather', money: '💵 Money' }[k] || k);
    for (const [k, v] of Object.entries(h)) { if (['ok', 'serverTime', 'generatedAt'].includes(k)) continue; out += `<h4>${esc(title(k))}</h4>` + this.renderVal(v, 0); }
    this.$hud.innerHTML = out; const r = this.$hud.querySelector('#hudR'); if (r) r.onclick = () => this.loadHud();
  }
  // generic, safe rendering of whatever a section holds
  renderVal(v, depth) {
    if (v == null) return '<div class="note">—</div>';
    if (v && v.error) return `<div class="err">${esc(v.error)}</div>`;
    if (Array.isArray(v)) { if (!v.length) return '<div class="note">Nothing.</div>'; return v.slice(0, 12).map((x) => typeof x === 'object' ? `<div class="row"><span>${esc(x.title || x.name || x.business || x.symbol || x.summary || x.label || x.text || JSON.stringify(x).slice(0, 60))}</span><span>${esc(x.percent != null ? Math.round(x.percent) + '%' : x.amount != null ? money(x.amount) : x.pl != null ? money(x.pl) : x.when || x.time || x.start || x.status || x.side || (x.done != null ? (x.done ? '✓' : '') : ''))}</span></div>` : `<div class="row"><span>${esc(x)}</span></div>`).join(''); }
    if (typeof v === 'object') { if (depth > 1) return `<div class="note">${esc(JSON.stringify(v).slice(0, 200))}</div>`; return Object.entries(v).map(([k, x]) => typeof x === 'object' && x !== null ? `<div style="margin-left:${depth * 8}px"><small style="color:#9fc3e6">${esc(k)}</small>${this.renderVal(x, depth + 1)}</div>` : `<div class="row"><span>${esc(k)}</span><span>${esc(typeof x === 'number' && /amount|revenue|target|pl|total|mtd/i.test(k) ? money(x) : x)}</span></div>`).join(''); }
    return `<div class="row"><span>${esc(v)}</span></div>`;
  }

  // ---- the phone
  togglePhone() { this.$phone.style.display === 'flex' ? this.closePhone() : this.openPhone('home'); }
  openPhone(app = 'home') { this.$phone.style.display = 'flex'; this.show(app); }
  closePhone() { this.$phone.style.display = 'none'; this.app = null; clearInterval(this.timers.chat); this.leaveTg(); }
  // leaving the chat while recording SENDS what he said (never dropped); only the ✕ Cancel button throws a recording away
  leaveTg() { if (this.rec) { if (this.rec.recording) this.rec.send(); else this.rec.cancel(); this.rec = null; } if (this._listening) stopListening(false); if (this.player) this.player.stop(); }
  openChat(persona) { this.openPhone('msgs'); this.chat(persona); }
  head(title, back = 'home') { return `<div class="hd"><button data-back="${back}">‹</button><b>${esc(title)}</b></div>`; }
  wire(scr) { scr.querySelectorAll('[data-back]').forEach((b) => b.onclick = () => this.show(b.dataset.back)); }
  needLink(scr, what) { scr.innerHTML = this.head(what) + `<div class="note">Connect your Empire server first: Phone › Settings (server address + your token). It stays in this browser only.</div>`; this.wire(scr); }
  show(app) {
    clearInterval(this.timers.chat); this.leaveTg(); this.app = app; const scr = this.$phone.querySelector('.scr'); this.$phone.querySelector('.pt').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const comp = this.$phone.querySelector('.comp'); if (comp) comp.remove();
    if (app === 'home') {
      scr.innerHTML = `<div class="home">${APPS.map(([k, n, ic, c]) => `<div class="app" data-app="${k}"><div class="ic" style="background:${c}">${ic}</div>${n}${this.badge[k] ? `<span class="bd">${this.badge[k]}</span>` : ''}</div>`).join('')}</div>` +
        `<div class="note" style="margin-top:18px">${this.api.linked ? '🟢 Connected to your Empire' : '⚪ Not connected — open Settings'}</div>`;
      scr.querySelectorAll('.app').forEach((a) => a.onclick = () => this.show(a.dataset.app)); return;
    }
    const fn = this['app_' + app]; if (fn) fn.call(this, scr);
  }

  // Map: every area and place; the game draws it and travels (main.js onMap, areas.js)
  app_map(scr) { if (this.onMap) this.onMap(scr); }

  // Messages: the people he has met in the game (texted on Grok, server/cityTexts.js) and the personas (their real turn,
  // the same conversation as Telegram and the app). Telegram stays its own app.
  app_msgs(scr) {
    const met = this.metPeople().sort((a, b) => (b.last || 0) - (a.last || 0) || ((b.met || {}).at || 0) - ((a.met || {}).at || 0));
    scr.innerHTML = this.head('Messages') +
      (met.length ? '<div class="note">People you met</div>' + met.map((c) => `<div class="li" data-n="${esc(c.id)}">👤 ${esc(c.name)}<small>${esc(this.aboutLine(c))}${c.last ? ' · texted ' + ago(c.last) : ''}</small></div>`).join('') + '<div class="note">The Empire</div>' : '') +
      CHAT_PERSONAS.map((id) => { const p = this.PERSONAS[id]; const nm = p ? p.name : NAMES[id] || id; return `<div class="li tgl" data-p="${id}">${this.avatars.html('p:' + id, nm, p ? p.color : (ROSTER[id] || {}).color)}<div class="tx">${esc(nm)}<small>${p ? esc(p.role) : esc((ROSTER[id] || {}).role || '')}</small></div></div>`; }).join('');
    this.wire(scr); this.avatars.fill(scr); scr.querySelectorAll('[data-p]').forEach((d) => d.onclick = () => this.chat(d.dataset.p));
    scr.querySelectorAll('[data-n]').forEach((d) => d.onclick = () => this.npcChat(d.dataset.n, 'msgs'));
  }

  // ---- Contacts (owner, 2026-12-13): only people from the game. Someone he talks to in the city is added on the spot
  // (main.js meetPerson); the Empire personas in the office are always here, and the ones he meets out in the world too.
  metPeople() { return Object.values(this.life.contacts()).filter((c) => c && c.id && !c.persona && c.gender); }
  personaContacts() {
    const ids = [...(this.ORDER || []).filter((id) => this.PERSONAS[id]), ...Object.values(this.life.contacts()).filter((c) => c && c.persona).map((c) => c.persona)];
    return [...new Set(ids)].filter((id) => CHAT_PERSONAS.includes(id) || this.PERSONAS[id]).map((id) => {
      const p = this.PERSONAS[id], met = this.life.contacts()['persona:' + id];
      return { id: 'persona:' + id, persona: id, name: p ? p.name : NAMES[id] || (met && met.name) || id, role: p ? p.role : (met && met.role) || '', color: p ? p.color : '#9fc3e6', met: met && met.met };
    });
  }
  aboutLine(c) { return [c.gender === 'female' ? 'Woman' : c.gender === 'male' ? 'Man' : '', c.age ? c.age : '', c.job].filter(Boolean).join(', ') + (c.met && c.met.where ? ' · met in ' + c.met.where : ''); }
  app_contacts(scr) {
    const all = [...this.metPeople(), ...this.personaContacts()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    scr.innerHTML = this.head('Contacts — ' + this.life.who.name) + (all.length ? all.map((c) => `<div class="li" data-c="${esc(c.id)}">${c.persona ? `<span style="color:${c.color}">●</span>` : '👤'} ${esc(c.name)}<small>${esc(c.persona ? c.role : this.aboutLine(c))}</small></div>`).join('') : '') +
      (this.metPeople().length ? '' : '<div class="note">Talk to someone in the city and they go in your contacts.</div>');
    this.wire(scr); scr.querySelectorAll('[data-c]').forEach((d) => d.onclick = () => this.contactCard(d.dataset.c));
  }
  contactCard(id) {
    const scr = this.$phone.querySelector('.scr'); this.app = 'contact:' + id;
    const c = id.startsWith('persona:') ? this.personaContacts().find((x) => x.id === id) : this.life.contacts()[id];
    if (!c) return this.show('contacts');
    const when = c.met && c.met.at ? new Date(c.met.at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
    // Calls only for people who have a voice: the personas (their talk window; inside the app, their voice). NPCs are text only for now.
    const call = c.persona ? '<button id="cCall">📞 Call</button>' : '<button id="cCall" disabled title="No voice yet" style="opacity:.45">📞 No voice yet</button>';
    scr.innerHTML = this.head(c.name, 'contacts') + `<div style="text-align:center;font-size:44px;margin:6px 0">${c.persona ? `<span style="color:${c.color}">●</span>` : '👤'}</div>` +
      `<div class="note" style="text-align:center">${esc(c.persona ? c.role : this.aboutLine(c))}</div>` + (!c.persona && c.role ? `<div class="note">${esc(c.role)}</div>` : '') + (!c.persona && c.look ? `<div class="note">Looks: ${esc(c.look)}</div>` : '') +
      (when || (c.met && c.met.where) ? `<div class="note">Met ${c.met && c.met.where ? 'in ' + esc(c.met.where) + ' ' : ''}${when ? 'on ' + esc(when) : ''}</div>` : '') +
      `<div style="display:flex;gap:8px;justify-content:center;margin-top:12px"><button id="cText">💬 Text</button>${call}</div>`;
    this.wire(scr);
    scr.querySelector('#cText').onclick = () => (c.persona ? this.chat(c.persona) : this.npcChat(c.id, 'contacts'));
    if (c.persona) scr.querySelector('#cCall').onclick = () => { if (this.onTalk) { this.closePhone(); this.onTalk(c.persona); } else this.chat(c.persona); };
  }
  // A thread with someone he met: their replies are one Grok call each, only when he sends a text.
  async npcChat(id, back = 'msgs') {
    const c = this.life.contacts()[id]; if (!c) return this.show(back);
    const scr = this.$phone.querySelector('.scr'); this.app = 'npc:' + id;
    if (!this.api.linked) return this.needLink(scr, c.name);
    scr.innerHTML = this.head(c.name, back) + '<div class="msgs"><div class="note">Loading…</div></div>'; this.wire(scr);
    const comp = document.createElement('div'); comp.className = 'comp'; comp.innerHTML = '<input maxlength="1000" placeholder="Text ' + esc(c.name) + '…"><button>Send</button>'; this.$phone.insertBefore(comp, this.$phone.querySelector('.homebar'));
    const inp = comp.querySelector('input'), send = async () => { const t = inp.value.trim(); if (!t || this.chatPending[id]) return; inp.value = ''; await this.sendNpc(id, t); };
    comp.querySelector('button').onclick = send; inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
    await this.loadNpc(id);
  }
  async loadNpc(id) {
    try {
      const j = await this.api.get(`/game/npc/${encodeURIComponent(id)}?player=${encodeURIComponent(this.life.s.player)}`);
      if (this.app !== 'npc:' + id) return j;
      const msgs = j.messages || [];
      this.drawThread(id, msgs);
      if (!msgs.length && !this.chatPending[id]) { const b = this.$phone.querySelector('.msgs'); if (b) b.innerHTML = `<div class="note">You met ${esc(this.life.contacts()[id].name)} in the city. Say hi.</div>`; }
      return j;
    } catch (e) { const m = this.$phone.querySelector('.msgs'); if (m && this.app === 'npc:' + id) m.innerHTML = `<div class="err">${esc(e.message)}</div>`; return null; }
  }
  async sendNpc(id, text) {
    const c = this.life.contacts()[id]; if (!c) return;
    this.chatPending[id] = text; const box = this.$phone.querySelector('.msgs');
    if (box && this.app === 'npc:' + id) { if (box.querySelector('.note')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', `<div class="mg me">${esc(text)}</div><div class="mg them">…</div>`); const s = this.$phone.querySelector('.scr'); s.scrollTop = s.scrollHeight; }
    this.life.fill({ social: 5 }, 'talked'); this.life.textedNow(id); this.life.save();
    const player = this.life.s.player;
    try {
      let j = await this.api.post(`/game/npc/${encodeURIComponent(id)}`, { player, contact: c, text }, 90000);
      // a slow reply still lands in the thread: look again for a while
      for (let i = 0; j && j.pending && i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        const t = await this.api.get(`/game/npc/${encodeURIComponent(id)}?player=${encodeURIComponent(player)}`);
        const ms = t.messages || [], last = ms[ms.length - 1];
        if (last && last.role !== 'user') j = { reply: last.content };
      }
      delete this.chatPending[id];
      if (this.app === 'npc:' + id) await this.loadNpc(id);
      else if (j && j.reply) this.banner({ title: c.name, text: j.reply, source: 'npc', npc: id });
      if (j && j.pending) this.toast(c.name + " hasn't answered yet.", 4000);
    } catch (e) {
      delete this.chatPending[id]; this.toast(`${c.name} didn't answer: ${e.message}`, 5000);
      if (this.app === 'npc:' + id) { await this.loadNpc(id); const b = this.$phone.querySelector('.msgs'); if (b) b.insertAdjacentHTML('beforeend', `<div class="err">No reply (${esc(e.message)}). Send again to try once more.</div>`); }
    }
  }
  async chat(persona) {
    if (this.onTalk) { this.closePhone(); return this.onTalk(persona); }   // the game's chat box (talkbox.js): voice, the same thread
    const scr = this.$phone.querySelector('.scr'); this.app = 'chat:' + persona; const p = this.PERSONAS[persona]; const nm = p ? p.name : NAMES[persona] || persona;
    if (!this.api.linked) return this.needLink(scr, nm);
    scr.innerHTML = this.head(nm, 'msgs') + '<div class="msgs"><div class="note">Loading your conversation…</div></div>'; this.wire(scr);
    const comp = document.createElement('div'); comp.className = 'comp'; comp.innerHTML = '<input placeholder="Message ' + esc(nm) + '…"><button>Send</button>'; this.$phone.insertBefore(comp, this.$phone.querySelector('.homebar'));
    const inp = comp.querySelector('input'), send = async () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; await this.sendChat(persona, t); };
    comp.querySelector('button').onclick = send; inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
    const load = async () => { try { const j = await this.api.get(`/chat/${persona}?limit=40`); if (this.app !== 'chat:' + persona) return; this.drawThread(persona, j.messages || []); } catch (e) { const m = scr.querySelector('.msgs'); if (m) m.innerHTML = `<div class="err">${esc(e.message)}</div>`; } };
    await load(); this.timers.chat = setInterval(load, 15000);
  }
  drawThread(persona, msgs) {
    const box = this.$phone.querySelector('.msgs'); if (!box) return;
    const pend = this.chatPending[persona];
    box.innerHTML = msgs.map((m) => `<div class="mg ${m.role === 'user' ? 'me' : 'them'}">${esc(m.content)}<small>${m.ts ? ago(m.ts) : ''}</small></div>`).join('') + (pend ? `<div class="mg me">${esc(pend)}</div><div class="mg them">…</div>` : '');
    const scr = this.$phone.querySelector('.scr'); scr.scrollTop = scr.scrollHeight;
  }
  async sendChat(persona, text) {
    this.chatPending[persona] = text; const box = this.$phone.querySelector('.msgs'); if (box) { box.insertAdjacentHTML('beforeend', `<div class="mg me">${esc(text)}</div><div class="mg them">…</div>`); const s = this.$phone.querySelector('.scr'); s.scrollTop = s.scrollHeight; }
    this.life.fill({ social: 8 }, 'talked'); this.life.save();
    try {
      let j = await this.api.post(`/game/talk/${persona}`, { text }, 60000);
      for (let i = 0; j.pending && i < 60; i++) { await new Promise((r) => setTimeout(r, 4000)); j = await this.api.get(`/game/talk/result/${encodeURIComponent(j.pending)}`, 20000); }
      delete this.chatPending[persona];
      if (this.app === 'chat:' + persona) { const t = await this.api.get(`/chat/${persona}?limit=40`); this.drawThread(persona, t.messages || []); }
      else this.banner({ title: (this.PERSONAS[persona] || {}).name || persona, text: j.reply || 'Replied.', source: 'persona' });
    } catch (e) { delete this.chatPending[persona]; this.toast('Message failed: ' + e.message, 5000); if (this.app === 'chat:' + persona) this.chat(persona); }
  }

  // Telegram: his own account (signed in once on the server)
  async app_tg(scr) {
    this.badge.tg = 0; if (!this.api.linked) return this.needLink(scr, 'Telegram');
    scr.innerHTML = this.head('Telegram') + '<div class="note">Checking…</div>'; this.wire(scr);
    let st; try { st = await this.api.get('/game/tg/status'); } catch (e) { scr.innerHTML = this.head('Telegram') + `<div class="err">${esc(e.message)}</div><div class="note">Your server doesn't have the Telegram link yet (it ships with the next server update).</div>`; this.wire(scr); return; }
    if (st.status !== 'connected') return this.tgLogin(scr, st);
    try {
      const j = await this.api.get('/game/tg/dialogs'); const ds = j.dialogs || [];
      this.tgDialogs = Object.fromEntries(ds.map((d) => [d.peerId, d]));
      scr.innerHTML = this.head('Telegram') + ds.map((d) => `<div class="li tgl" data-id="${esc(d.peerId)}" data-t="${esc(d.title)}">${this.tgAvatar(d)}<div class="tx">${esc(d.title)}${d.unread ? `<span class="bd" style="position:static;display:inline-flex;margin-left:6px">${d.unread}</span>` : ''}<small>${esc(d.last ? (d.last.out ? 'You: ' : '') + d.last.text : '')}</small></div></div>`).join('');
      this.wire(scr); this.avatars.fill(scr); scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.tgChat(d.dataset.id, d.dataset.t));
    } catch (e) { scr.innerHTML = this.head('Telegram') + `<div class="err">${esc(e.message)}</div>`; this.wire(scr); }
  }
  tgLogin(scr, st) {
    scr.innerHTML = this.head('Telegram') + `<div class="note">Sign your Telegram into your Empire server once. ${st && st.error ? '<br><span style="color:#ff8a80">' + esc(st.error) + '</span><br>' : ''}${st && st.status === 'needs_api' ? 'First, give J.A.R.V.I.S. your API ID and hash from my.telegram.org (tell him: "TG_USER_API: id | hash").' : ''}</div>
      <div class="fld">Phone number (with country code)<input id="tgPh" placeholder="+1…"></div><button id="tgSend">Send me the code</button>
      <div class="fld">Code from Telegram<input id="tgCode" inputmode="numeric"></div><div class="fld">Two-step password (if you have one)<input id="tgPw" type="password"></div><button id="tgIn">Sign in</button><div class="err" id="tgErr"></div>`;
    this.wire(scr); const err = (m) => scr.querySelector('#tgErr').textContent = m || '';
    scr.querySelector('#tgSend').onclick = async () => { err(''); try { await this.api.post('/game/tg/login', { phone: scr.querySelector('#tgPh').value.trim() }); err('Code sent. Check Telegram.'); } catch (e) { err(e.message); } };
    scr.querySelector('#tgIn').onclick = async () => { err(''); try { await this.api.post('/game/tg/code', { code: scr.querySelector('#tgCode').value.trim(), password: scr.querySelector('#tgPw').value || undefined }); this.show('tg'); } catch (e) { err(e.message); } };
  }
  // a chat's avatar: its real Telegram photo; a persona bot with none shows that persona's badge (colour + initials)
  tgAvatar(d, cls = '') {
    const p = d && d.persona ? (this.PERSONAS[d.persona] || ROSTER[d.persona]) : null;
    return this.avatars.html('tg:' + d.peerId, p ? p.name : d.title, p ? p.color : null, cls, d.photo === false);
  }
  // Telegram, one chat: like the real app. Type and send, or tap 🎤 to record a voice message (a timer runs; tap ➤ to send,
  // ✕ to cancel; no length limit). A voice message goes up in parts and is retried; one that still can't go stays in the
  // chat as "didn't send" with Retry, never dropped silently. Voice messages play in their bubbles (▶).
  async tgChat(id, title) {
    const scr = this.$phone.querySelector('.scr'); this.app = 'tgchat:' + id; const me = this.app;
    const here = () => this.app === me;
    const dlg = (this.tgDialogs || {})[id] || { peerId: id, title };
    scr.innerHTML = `<div class="hd"><button data-back="tg">‹</button>${this.tgAvatar(dlg, 'sm')}<b>${esc(title)}</b></div>` + '<div class="msgs"><div class="note">Loading…</div></div>'; this.wire(scr); this.avatars.fill(scr);
    const comp = document.createElement('div'); comp.className = 'comp';
    comp.innerHTML = '<div class="recbar"><i></i><b>0:00</b><span>Recording… tap ➤ to send</span><button class="rcx">✕ Cancel</button></div><input placeholder="Message"><button class="snd" style="display:none">Send</button><button class="mic" title="Tap to record a voice message">🎤</button>';
    this.$phone.insertBefore(comp, this.$phone.querySelector('.homebar'));
    // voice messages on their way up / that didn't go, per chat, kept while the game runs (leaving the chat keeps them)
    this.tgOut = this.tgOut || {}; const out = (this.tgOut[id] = this.tgOut[id] || []);
    let sig = '', fastUntil = 0;
    const bubble = (m) => `<div class="mg ${m.out ? 'me' : 'them'}">${m.out ? '' : `<b style="font-size:11px;color:#ffd24a">${esc(m.from || '')}</b><br>`}${m.audio ? voiceHtml(id, m) + (m.text ? `<div style="margin-top:4px">${esc(m.text)}</div>` : '') : esc(m.text)}<small>${m.t ? ago(m.t) : ''}</small></div>`;
    const outBubble = (x) => x.err
      ? `<div class="mg me vfail" data-up="${esc(x.up)}">⚠️ Voice message (${fmtDur(x.secs)}) didn't send: ${esc(x.err)}<br><button class="vretry">↻ Retry</button> <button class="vdrop">Delete</button></div>`
      : `<div class="mg me">🎤 Sending voice message (${fmtDur(x.secs)})… ${Math.round((x.pct || 0) * 100)}%</div>`;
    const draw = (msgs) => {
      if (!here()) return;
      const box = scr.querySelector('.msgs'); if (!box) return;
      const s2 = JSON.stringify(msgs.map((m) => [m.id, m.text, !!m.audio])) + JSON.stringify(out.map((x) => [x.up, x.err, Math.round((x.pct || 0) * 100)]));
      if (s2 === sig) return; sig = s2;
      const atEnd = scr.scrollHeight - scr.scrollTop - scr.clientHeight < 60;
      box.innerHTML = msgs.map(bubble).join('') + out.map(outBubble).join('');
      this.player.wire(box);
      box.querySelectorAll('.vfail').forEach((el) => {
        const x = out.find((o) => o.up === el.dataset.up); if (!x) return;
        el.querySelector('.vretry').onclick = (e) => { e.stopPropagation(); sendVoice(x); };
        el.querySelector('.vdrop').onclick = (e) => { e.stopPropagation(); out.splice(out.indexOf(x), 1); sig = ''; draw(last); };
      });
      if (atEnd || this._tgFirst) scr.scrollTop = scr.scrollHeight; this._tgFirst = false;
    };
    let last = [];
    const load = async () => { try { const j = await this.api.get(`/game/tg/messages/${encodeURIComponent(id)}?limit=40`); if (!here()) return; last = j.messages || []; draw(last); } catch (e) { if (!here()) return; const box = scr.querySelector('.msgs'); if (box && !last.length) box.innerHTML = `<div class="err">${esc(e.message)}</div>`; } };
    // after he sends, look every 3 s for a while: a persona's reply (text and its voice note) lands in seconds to a minute
    const poll = () => { clearInterval(this.timers.chat); this.timers.chat = setInterval(() => { load(); if (fastUntil && Date.now() > fastUntil) { fastUntil = 0; poll(); } }, fastUntil ? 3000 : 10000); };
    const quick = () => { fastUntil = Date.now() + 2 * 60e3; poll(); };
    const inp = comp.querySelector('input'), snd = comp.querySelector('.snd'), mic = comp.querySelector('.mic');
    const swap = () => { const has = !!inp.value.trim(); snd.style.display = has ? '' : 'none'; mic.style.display = has ? 'none' : ''; };
    const sendText = async (t) => { try { await this.api.post('/game/tg/send', { peerId: id, text: t }); this.life.fill({ social: 6 }); if (here()) { await load(); quick(); } } catch (e) { this.toast('Not sent: ' + e.message, 4000); } };
    const send = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; swap(); sendText(t); };
    snd.onclick = send; inp.oninput = swap; inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
    // one voice message up (first try or Retry: same upload id, so it is never sent twice)
    const sendVoice = async (x) => {
      if (x.busy) return; x.busy = true; x.err = ''; x.pct = 0; sig = ''; draw(last);
      try {
        await uploadVoice(this.api, id, x.blob, x.secs, x.up, (f) => { x.pct = f; draw(last); });
        out.splice(out.indexOf(x), 1); this.life.fill({ social: 6 });
      } catch (e) {
        x.err = (e && e.message) || 'no connection';
        this.toast(`Voice message didn't send: ${x.err}. It's kept in the chat — tap Retry.`, 6000);
        console.warn('tg voice failed', x.err);
      } finally { x.busy = false; sig = ''; if (here()) { await load(); quick(); } else draw(last); }
    };
    this.rec = tapToRecord(comp, {
      toast: (m, ms) => this.toast(m, ms),
      onDone: (blob, secs) => { const x = { up: newUploadId(), blob, secs, pct: 0, err: '' }; out.push(x); sendVoice(x); },
      // this page can't open the mic (an older Empire OS app, or the browser said no): inside the app, its own mic
      // still works, and what he said goes as a text message. Same buttons: tap 🎤 to start, ➤ to send, ✕ to cancel,
      // a timer, no time limit (the app's own mic waits for his ➤).
      onFallback: async (err) => {
        if (!inApp()) return this.toast('Microphone blocked' + (err && err.message ? ': ' + err.message : '') + '. Allow it for this site, or type.', 5000);
        if (this._listening) { stopListening(false); return; }   // ➤: send what he said
        this._listening = true;
        const t0 = Date.now(), clock = comp.querySelector('.recbar b'), idle = mic.textContent;
        const show = (on) => { comp.classList.toggle('recording', on); mic.classList.toggle('rec', on); mic.textContent = on ? '➤' : idle; };
        show(true); clock.textContent = fmtDur(0); const tk = setInterval(() => { clock.textContent = fmtDur((Date.now() - t0) / 1000); }, 500);
        this.toast('🎤 Listening… tap ➤ to send it as text (this app version sends text; the next app update sends real voice messages)', 6000);
        try { const r = await listen({ long: true }); if (r && r.text && r.text.trim()) await sendText(r.text.trim()); else if (r && r.error) this.toast(r.error, 5000); }
        catch (e) { this.toast("The mic didn't work" + (e && e.message ? ': ' + e.message : '') + '. You can still type.', 5000); }
        finally { this._listening = false; clearInterval(tk); show(false); }
      },
      onCancel: () => { if (this._listening) stopListening(true); },
    });
    this._tgFirst = true; await load(); draw(last); this.api.post('/game/tg/read', { peerId: id }).catch(() => {}); poll();
  }

  app_alerts(scr) {
    this.badge.alerts = 0; const items = [...this.feed].reverse();
    scr.innerHTML = this.head('Alerts') + (this.api.linked ? '' : '<div class="note">Not connected.</div>') + (items.length ? items.map((i) => `<div class="li">${i.source === 'telegram' ? '✈️' : i.source === 'phone' ? '📱' : i.source === 'sentinel' ? '⚠️' : '🔔'} <b>${esc(i.title || i.from || i.persona || '')}</b> <span style="color:#8aa4c0;font-size:11px">${i.t ? ago(i.t) : ''}</span><small style="white-space:normal">${esc(String(i.text || '').slice(0, 400))}</small></div>`).join('') : '<div class="note">Nothing yet. Everything your desks, Telegram and phone send you will land here.</div>');
    this.wire(scr);
  }

  // Notes: the app's synced notes (the same ones the personas read)
  async app_notes(scr) {
    if (!this.api.linked) return this.needLink(scr, 'Notes');
    scr.innerHTML = this.head('Notes') + '<button id="nNew">＋ New note</button><div id="nl"><div class="note">Loading…</div></div>'; this.wire(scr);
    scr.querySelector('#nNew').onclick = () => this.editNote({});
    try { const rows = (await this.api.rows('notes')).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0)); this.notes = rows;
      scr.querySelector('#nl').innerHTML = rows.length ? rows.slice(0, 80).map((n) => `<div class="li" data-id="${esc(n.sync_id)}">${esc(n.title || 'Untitled')}<small>${esc(String(n.content || '').slice(0, 90))}</small></div>`).join('') : '<div class="note">No notes yet.</div>';
      scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.editNote(rows.find((r) => r.sync_id === d.dataset.id)));
    } catch (e) { scr.querySelector('#nl').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  }
  editNote(n) {
    const scr = this.$phone.querySelector('.scr'); this.app = 'note';
    scr.innerHTML = this.head(n.sync_id ? 'Note' : 'New note', 'notes') + `<div class="fld">Title<input id="nT"></div><textarea id="nC" rows="14"></textarea><button id="nS">Save</button>`; this.wire(scr);
    scr.querySelector('#nT').value = n.title || ''; scr.querySelector('#nC').value = n.content || '';
    scr.querySelector('#nS').onclick = async () => { const now = Date.now(); try { await this.api.putRow('notes', { ...n, title: scr.querySelector('#nT').value, content: scr.querySelector('#nC').value, created_at: n.created_at || now }); this.toast('Note saved.'); this.show('notes'); } catch (e) { this.toast('Not saved: ' + e.message, 4000); } };
  }

  async app_tasks(scr) {
    if (!this.api.linked) return this.needLink(scr, 'Tasks');
    scr.innerHTML = this.head('Tasks') + `<div style="display:flex;gap:6px"><input id="tN" placeholder="New task"><button id="tA">Add</button></div>` +
      (this.tasks.length ? this.tasks.map((t) => `<div class="li" data-id="${esc(t.sync_id)}">☐ ${esc(t.title)}<small>${esc([t.due_date, t.priority !== 'normal' ? t.priority : ''].filter(Boolean).join(' · '))}</small></div>`).join('') : '<div class="note">No open tasks.</div>') +
      `<label class="note" style="display:block;margin-top:10px"><input type="checkbox" id="tW" ${this.opts.tasksWidget ? 'checked' : ''}> Show the tasks widget on screen</label>`;
    this.wire(scr); scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.completeTask(d.dataset.id));
    scr.querySelector('#tW').onchange = (e) => { this.opts.tasksWidget = e.target.checked; LS.set('empire-ui', this.opts); this.renderTasks(); };
    const add = async () => { const t = scr.querySelector('#tN').value.trim(); if (!t) return; try { await this.api.putRow('tasks', { title: t, notes: '', due_date: null, priority: 'normal', completed: 0, created_at: Date.now() }); this.toast('Task added.'); await this.loadTasks(); this.show('tasks'); } catch (e) { this.toast('Not added: ' + e.message, 4000); } };
    scr.querySelector('#tA').onclick = add;
  }

  // Money: a mirror of real life. Only he changes it (here, or by telling A.R.A. / A.T.L.A.S.).
  app_money(scr) {
    const m = this.life.s.money;
    scr.innerHTML = this.head('Money') + `<div class="note">Keep these matching real life. The game never spends them.</div>
      <div class="fld">👛 Pocket (cash)<input id="mP" inputmode="decimal" value="${esc(m.pocket)}"></div><div class="fld">🏦 Bank<input id="mB" inputmode="decimal" value="${esc(m.bank)}"></div>
      <div class="fld">Note (optional)<input id="mN" placeholder="e.g. paid rent"></div><button id="mS">Save</button>
      <h4 style="margin:14px 0 4px;font-size:13px">History</h4>` + ([...(m.history || [])].reverse().slice(0, 30).map((h) => `<div class="li">${h.field === 'bank' ? '🏦' : '👛'} ${money(h.from)} → <b>${money(h.to)}</b><small>${esc(h.note || '')} ${h.by && h.by !== 'game' ? '· by ' + esc(h.by) : ''} · ${ago(h.t)}</small></div>`).join('') || '<div class="note">No changes yet.</div>');
    this.wire(scr);
    scr.querySelector('#mS').onclick = () => { const note = scr.querySelector('#mN').value.trim(); const p = parseFloat(String(scr.querySelector('#mP').value).replace(/[$,]/g, '')), b = parseFloat(String(scr.querySelector('#mB').value).replace(/[$,]/g, ''));
      if (!Number.isFinite(p) || !Number.isFinite(b)) return this.toast('Enter numbers.'); this.life.setMoney('pocket', p, note); this.life.setMoney('bank', b, note); this.toast('Money updated.'); this.show('money'); };
  }

  // People: everyone he has a relationship with. Looking never changes anything (owner, 2026-12-13: he tapped one person and
  // every relationship was erased): a tap only opens that row's choice, and marking family needs his second tap on the button.
  // Family keeps romance as it was (just hidden); unmarking brings it back. Nobody is ever removed from here.
  app_people(scr, open = null) {
    const L = this.life, pre = L.s.player + ':';
    const list = Object.entries(L.s.rel || {}).filter(([k, r]) => k.startsWith(pre) && r && typeof r === 'object').map(([k, r]) => ({ id: k.slice(pre.length), ...r })).sort((a, b) => (b.friend || 0) - (a.friend || 0));
    const row = (r) => `<div class="li" data-id="${esc(r.id)}"><b>${esc(r.name || r.id)}</b><small style="white-space:normal">${esc(L.relLabel(r))} · friendship ${r.friend || 0}${r.family ? ' · family' : ' · romance ' + (r.romance || 0)}${r.last ? ' · ' + ago(r.last) : ''}</small>` +
      (open === r.id ? `<div style="margin-top:6px"><button class="fam" data-fam="${esc(r.id)}">${r.family ? 'Not family' : '👪 Mark as family'}</button> <button class="nofam">Leave it</button></div>` : '') + '</div>';
    scr.innerHTML = this.head('People — ' + L.who.name) + (list.length ? list.map(row).join('') + '<div class="note">Tap someone to mark them as family (no romance moves) or not. Nothing else changes.</div>' : '<div class="note">Nobody yet. Tap anyone in the world and pick 💬 Social.</div>');
    this.wire(scr);
    scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = (e) => { if (e.target.closest('button')) return; this.app_people(scr, open === d.dataset.id ? null : d.dataset.id); });
    scr.querySelectorAll('[data-fam]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const id = b.dataset.fam, r = L.peekRel(id); if (!r) return this.app_people(scr); L.setFamily(id, !r.family); this.app_people(scr); });
    scr.querySelectorAll('.nofam').forEach((b) => b.onclick = (e) => { e.stopPropagation(); this.app_people(scr); });
  }

  // Browser: real internet. Sites that refuse to load inside another page open in the real browser (or the app's).
  // Browser (owner, 2026-12-13: "when i use the internet or open the website on phone or computer it goes full screen"; then
  // "when I get on the computer, it should open up my browser full screen, not take me to the Empire site"): the phone's Browser
  // and the computer at home both open the same full-screen browser: a start page (bookmarks) and an address bar that stays at
  // the top on every page. tarellbempire.com is one of the bookmarks (and its own app on the phone).
  marks() {
    const marks = LS.get('empire-marks', [['Tarell B. Empire', SITE], ['YouTube', 'https://www.youtube.com'], ['Wikipedia', 'https://en.m.wikipedia.org'], ['Google', 'https://www.google.com'], ['Weather', 'https://forecast.weather.gov']]);
    if (!marks.some(([, u]) => u === SITE)) marks.unshift(['Tarell B. Empire', SITE]);
    return marks;
  }
  // what's typed in the address bar -> a web address (a search when it isn't one)
  static toUrl(raw) { let u = String(raw || '').trim(); if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = /\.[a-z]{2,}(\/|$)/i.test(u) && !/\s/.test(u) ? 'https://' + u : 'https://www.google.com/search?q=' + encodeURIComponent(u);
    return u; }
  app_web() { this.openBrowser('Browser'); }
  // the full-screen browser's start page
  openBrowser(title = 'Browser') {
    this.closePhone(); const marks = this.marks(); this._browser = title;
    const w = this.$web; w.style.display = 'flex'; w.dataset.page = 'start';
    w.innerHTML = this.webBar(title, '', marks) + `<div class="sp"><h2>${esc(title === 'Computer' ? '🖥 Computer' : '🌐 Browser')}</h2><div class="note">Type a web address or a search in the bar above, or pick one:</div>
      <div class="tiles">${marks.map(([n, u]) => `<button data-u="${esc(u)}"><span>${esc(n.slice(0, 1).toUpperCase())}</span>${esc(n)}</button>`).join('')}</div></div>`;
    this.wireBar(marks); w.querySelectorAll('.sp [data-u]').forEach((b) => b.onclick = () => this.openWeb(b.dataset.u, title, marks));
    const a = w.querySelector('#wA'); if (a && !matchMedia('(pointer: coarse)').matches) a.focus();
  }
  // the top bar: close, home (start page), the address bar, bookmark, open outside
  webBar(title, u, marks) {
    return `<div class="wb"><button id="wX" title="Close">✕</button>` + (marks ? `<button id="wH" title="Start page">⌂</button><input id="wA" placeholder="Search or type a web address" value="${esc(u)}" enterkeyhint="go"><button id="wG">Go</button>${u ? '<button id="wB" title="Bookmark">☆</button>' : ''}`
      : `<b>${esc(title)} · ${esc(u.replace(/^https?:\/\//, ''))}</b>`) + (u ? '<button id="wO" title="Open outside">↗</button>' : '') + '</div>';
  }
  wireBar(marks, u) {
    const w = this.$web, title = this._browser || 'Browser';
    w.querySelector('#wX').onclick = () => this.closeWeb();
    const go = () => { const v = LifeUI.toUrl(w.querySelector('#wA').value); if (v) this.openWeb(v, title, marks); };
    const h = w.querySelector('#wH'); if (h) h.onclick = () => this.openBrowser(title);
    const a = w.querySelector('#wA'); if (a) { a.onkeydown = (e) => { if (e.key === 'Enter') go(); }; a.onfocus = () => a.select(); }
    const g = w.querySelector('#wG'); if (g) g.onclick = go;
    const o = w.querySelector('#wO'); if (o) o.onclick = () => this.openOutside(u);
    const bm = w.querySelector('#wB'); if (bm) bm.onclick = () => { const n = prompt('Name') || new URL(u).hostname; marks.push([n, u]); LS.set('empire-marks', marks); this.toast('Bookmarked.'); };
  }
  // tarellbempire.com is its own app on his phone
  app_site() { this.openWeb(SITE, 'Tarell B. Empire'); }
  // A page full screen over the game (the browser, the website app). With `marks` it's the browser: the address bar stays on
  // top. Sites that refuse to be shown inside another page (Google, Instagram, banks…) open in the app's own browser instead.
  openWeb(u, title = 'Browser', marks = null) {
    this.closePhone(); if (marks) this._browser = title;
    const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/); const frameUrl = yt ? `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1` : u;
    const blocked = /google\.|instagram\.com|facebook\.com|x\.com|twitter\.com|linkedin\.com|chase\.com|bankofamerica|paypal\.com|tiktok\.com|^https:\/\/(www\.)?youtube\.com\/?$/i.test(u) && !yt;
    if (blocked && inApp()) { openUrl(u); return; }
    const w = this.$web; w.style.display = 'flex'; w.dataset.page = u;
    w.innerHTML = this.webBar(title, u, marks) +
      (blocked ? `<div class="wn">This site doesn't allow being shown inside another page.<br><br><button id="wO2">Open it</button></div>` : `<iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="no-referrer"></iframe>`);
    const f = w.querySelector('iframe'); if (f) f.src = frameUrl;
    this.wireBar(marks, u); const o2 = w.querySelector('#wO2'); if (o2) o2.onclick = () => this.openOutside(u);
  }
  closeWeb() { this.$web.style.display = 'none'; this.$web.innerHTML = ''; }
  openOutside(u) { openUrl(u); }

  // inside the app: the full HUD screen (owner, 2026-12-13: "the phone should open the full hud"); in a browser, the in-game panel
  app_hud(scr) { this.closePhone(); if (openRoute('HUD')) return; this.$hud.style.display = 'block'; this.loadHud(); }

  app_settings(scr) {
    scr.innerHTML = this.head('Settings') + `<div class="note">Your Empire server. The token stays in this browser only; it's never in the game file.</div>
      <div class="fld">Server address<input id="sS" placeholder="https://…replit.app" value="${esc(this.api.base)}"></div>
      <div class="fld">Token<input id="sT" type="password" value="${esc(this.api.token)}"></div><button id="sC">Connect</button> <span id="sR" class="note"></span>
      <h4 style="margin:16px 0 6px;font-size:13px">Playing as</h4><button id="sW">🔄 Switch to ${esc(PLAYABLE[this.life.s.player === 'tarell' ? 'dion' : 'tarell'].name)}</button>
      <div class="note" style="margin-top:14px">Saved ${this.life.s.savedAt ? ago(this.life.s.savedAt) + ' ago' : 'never'} · ${this.life.serverOk ? 'on your server' : 'in this browser'}</div>`;
    if (inApp()) { const b = document.createElement('div'); b.innerHTML = '<button id="sApp" style="width:100%;margin:0 0 12px;padding:10px">⚙️ Empire OS settings</button>'; scr.querySelector('.hd').after(b); }
    this.wire(scr);
    const ap = scr.querySelector('#sApp'); if (ap) ap.onclick = () => { this.closePhone(); openRoute('Settings'); };
    scr.querySelector('#sW').onclick = () => { this.closePhone(); this.onSwitch(); };
    scr.querySelector('#sC').onclick = async () => { const r = scr.querySelector('#sR'); this.api.setLink(scr.querySelector('#sS').value, scr.querySelector('#sT').value); r.textContent = 'Checking…';
      try { await this.api.get('/sync/pull?since=' + (Date.now() - 1000) + '&tables=tasks', 15000); r.textContent = '🟢 Connected.'; await this.life.load(); this.loadTasks(); this.poll(); } catch (e) { r.textContent = '🔴 ' + e.message; } };
  }
}
