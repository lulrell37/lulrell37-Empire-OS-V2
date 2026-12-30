// The game's real-life layer on screen (owner, 2026-12-12): a status pill (who you're playing, mood, money), the needs
// panel, the Empire HUD, and the phone with Messages (the personas, same chat as Telegram and the app, and the people he
// met), Telegram (his own account), Alerts, Notes, Tasks, Money, People, Browser, Settings and his real phone's apps.
// All server text is untrusted: it's escaped before it reaches the page.
//
// The phone (owner, 2026-12-13, 7:40 PM ET):
//  - Back ◀, Home ● and put-away ✕ at the bottom work in every app (a stack of the screens he went through; ‹ in a header
//    is the same back). Back on the home screen puts the phone away; the full-screen browser's ✕ goes back to the phone.
//  - The home screen is laid out like a real phone: the tasks widget on top ("it's supposed to be a widget on the phone,
//    not a widget on the screen"; nothing of the task list is on the game screen any more), the app grid, a dock.
//  - YouTube, CapCut, Photos and Email open his real phone's apps the same way the computer's YouTube did (openUrl: the
//    app's own browser, which hands a link to the installed app; not installed = the web version).
//  - Every alert goes to the phone ("I don't want to see those notifications in the middle of the screen anymore"):
//    notify() stores it in the phone's Alerts list, the 📱 button buzzes and glows with an unread count, and an open phone
//    shows it as a drop-down inside the phone. Only what belongs to an action in progress (walking over, the elevator,
//    "hold the 🎤") is a short status line at the bottom left (main.js status()).
//  - People he has a relationship with text him first (firstTick; the server holds every rule and makes the one Grok call),
//    and his texts with them move the relationship (the reply's mood -> friendship / romance).
import {askKey} from './guest.js';import { creditsHtml } from './credits.js';
import { word, line, why } from './smoothTest.js';
import { NOTICE } from './scripture.js';
import { stick } from './stick.js';
import {NEEDS, PLAYABLE} from './life.js';
import {inApp, openRoute, openUrl, SITE, listen, stopListening} from './app.js';
import {Avatars, VoicePlayer, tapToRecord, uploadVoice, newUploadId, fmtDur, voiceHtml, reactHtml, reacted, wireReactions, CSS as TG_CSS} from './tgmedia.js';
import {ROSTER} from './talkbox.js';
import {HIM, isHim, canApp, noteFor, notesKey, marksKey} from './own.js';   // what is his alone, whoever is played
import {PhoneCall, CSS as CALL_CSS} from './call.js';
import {svg} from './skin.js';   // the game's look (owner, 2026-12-17); also moves these buttons into the dock

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n < 0 ? '-' : '') + '$' + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

const CSS = `
#webfull{position:fixed;inset:0;z-index:90;background:#05070b;display:none;flex-direction:column}#webfull .wb{display:flex;gap:6px;align-items:center;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top));background:#0d1420;border-bottom:1px solid #1f2b3c}
#webfull .wb b{flex:1;font-size:13px;color:#cfe0f5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#webfull .wb button{background:#1b2a3e;color:#e8f1ff;border:0;border-radius:8px;padding:7px 11px;font-size:13px}
#webfull iframe{flex:1;width:100%;border:0;background:#fff}#webfull .wb input{flex:1;min-width:0;font:inherit;font-size:14px;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:10px;padding:7px 10px;-webkit-user-select:text;user-select:text}#webfull .sp{flex:1;overflow:auto;padding:28px 18px;color:#cfe0f5;text-align:center}#webfull .sp h2{margin:8px 0 6px;font-size:22px}#webfull .sp .note{font-size:13px;color:#8aa4c0}#webfull .tiles{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-top:22px}#webfull .tiles button{width:96px;background:#0f1722;border:1px solid #2c3a4e;color:#cfe0f5;border-radius:14px;padding:12px 6px;font-size:12px;display:flex;flex-direction:column;align-items:center;gap:6px}#webfull .tiles span{width:44px;height:44px;border-radius:12px;background:#1f6feb;color:#fff;font-size:20px;font-weight:700;display:flex;align-items:center;justify-content:center}#webfull .wn{padding:24px;color:#cfe0f5;text-align:center}
#lifePill{cursor:pointer;display:flex;gap:8px;align-items:center}#lifePill .mood{font-size:20px}#lifePill .nm{font-weight:700;font-size:13px}#lifePill .mn{font-size:11px;color:#9fc3e6}
#needs{z-index:13;left:8px;top:64px;width:240px;display:none;pointer-events:auto;font-size:12px}#needs h4{margin:0 0 6px;font-size:13px}
.nrow{display:flex;align-items:center;gap:6px;margin:3px 0;min-height:30px;cursor:pointer;touch-action:manipulation}.nrow:active{opacity:.6}.nrow b{width:74px;font-weight:500}.nbar{flex:1;height:8px;background:#16202e;border-radius:4px;overflow:hidden}.nbar i{display:block;height:100%}
.mlet{display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:8px;background:#1c2a3c;font-size:11px}
#bPhone{position:relative}#bPhone .pbd{position:absolute;top:-7px;right:-7px;background:#ff3b30;color:#fff;border-radius:10px;min-width:19px;height:19px;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px;box-sizing:border-box}
#bPhone.glow{border-color:#ffd24a;box-shadow:0 0 10px 2px rgba(255,210,74,.55);animation:pglow 1.8s ease-in-out infinite}#bPhone.buzz{animation:pbuzz .7s linear 2,pglow 1.8s ease-in-out infinite}
@keyframes pbuzz{0%,100%{transform:none}10%,50%,90%{transform:translateX(-3px) rotate(-6deg)}30%,70%{transform:translateX(3px) rotate(6deg)}}@keyframes pglow{0%,100%{box-shadow:0 0 6px 1px rgba(255,210,74,.35)}50%{box-shadow:0 0 16px 4px rgba(255,210,74,.8)}}
#hudP{right:8px;top:60px;bottom:max(8px,env(safe-area-inset-bottom));width:min(360px,calc(100vw - 16px));overflow:auto;display:none;pointer-events:auto;font-size:13px;z-index:12}
#hudP h4{margin:10px 0 4px;color:#ffd24a;font-size:13px;letter-spacing:.04em}#hudP .row{display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px solid rgba(143,180,216,.12)}
#phone{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));width:min(360px,calc(100vw - 20px));height:min(640px,calc(100vh - 80px));display:none;z-index:28;
 background:#05080e;border:2px solid #2c3a4e;border-radius:28px;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden;flex-direction:column}
#phone .bar{display:flex;justify-content:space-between;align-items:center;padding:10px 16px 6px;font-size:12px;color:#9fc3e6}
#phone .scr{flex:1;overflow:auto;padding:8px 12px 12px;-webkit-user-select:text;user-select:text;touch-action:pan-y}
#phone .home{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;padding-top:10px}#phone .dock{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;padding:8px 4px 6px;border-radius:20px;background:rgba(255,255,255,.07)}
#phone .rl{position:absolute;bottom:-2px;right:6px;font-size:10px;background:#05080e;border-radius:6px;padding:0 3px;color:#cfe0f5}
#phone .wdg{background:linear-gradient(160deg,#16253a,#0f1826);border:1px solid #24364e;border-radius:18px;padding:10px 12px;font-size:12px}#phone .wdg .wh{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}#phone .wdg .wh b{font-size:12px;letter-spacing:.04em}
#phone .wdg .t{display:flex;gap:6px;align-items:flex-start;padding:4px 0;cursor:pointer;border-top:1px solid rgba(143,180,216,.1)}#phone .wdg .wh button{padding:2px 9px;font-size:12px}
#phone .nav{height:40px;display:flex;justify-content:space-around;align-items:center;border-top:1px solid #18222f;background:#070b12}#phone .nav button{background:none;border:0;font-size:17px;color:#9fb3c8;width:64px;height:34px;border-radius:10px;padding:0}#phone .nav button:active{background:#1b2a3e}
#phone .pban{position:absolute;left:8px;right:8px;top:30px;z-index:3;background:rgba(22,34,52,.97);border:1px solid #2c3a4e;border-radius:14px;padding:8px 11px;font-size:12px;cursor:pointer;animation:pin .25s ease-out;box-shadow:0 6px 18px rgba(0,0,0,.5)}#phone .pban b{display:block;color:#ffd24a;font-size:11px}
@keyframes pin{from{transform:translateY(-14px);opacity:0}to{transform:none;opacity:1}}#phone .dot{display:inline-block;width:8px;height:8px;border-radius:4px;background:#1f6feb;margin-left:6px}
#phone .app{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;cursor:pointer;position:relative}
#phone .ic{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:23px}
#phone .bd{position:absolute;top:-4px;right:6px;background:#ff3b30;color:#fff;border-radius:9px;min-width:18px;height:18px;font-size:11px;display:flex;align-items:center;justify-content:center;padding:0 4px}
#phone .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px}#phone .hd button{padding:4px 9px}#phone .hd b{font-size:15px}
#phone .li{padding:8px 6px;border-bottom:1px solid #18222f;cursor:pointer;font-size:13px}#phone .li small{color:#8aa4c0;display:block;font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phone .msgs{display:flex;flex-direction:column;gap:6px}.mg{max-width:82%;padding:7px 10px;border-radius:14px;font-size:13px;line-height:1.35;white-space:pre-wrap;word-wrap:break-word}
.mg.me{align-self:flex-end;background:#1f6feb;color:#fff;border-bottom-right-radius:4px}.mg.them{align-self:flex-start;background:#1b2533;border-bottom-left-radius:4px}.mg small{display:block;opacity:.6;font-size:10px;margin-top:3px}
#phone .comp{display:flex;gap:6px;padding:8px 10px;border-top:1px solid #18222f}#phone input,#phone textarea{flex:1;font:inherit;font-size:14px;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:12px;padding:8px 10px;-webkit-user-select:text;user-select:text}
#phone textarea{min-height:120px;width:100%;box-sizing:border-box}#phone .fld{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-size:12px;color:#9fc3e6}
#phone .note{font-size:12px;color:#8aa4c0;margin:6px 0}#phone .err{color:#ff8a80;font-size:12px;margin:6px 0}#phone iframe{width:100%;flex:1;border:0;background:#fff;border-radius:8px;min-height:380px}

.rel span{display:block;font-size:12px;color:#ffd24a;margin-bottom:3px}.rrow{display:flex;align-items:center;gap:6px;font-size:11px}.rrow b{width:54px;font-weight:500}.rrow em{width:28px;text-align:right;font-style:normal}
.rbar{flex:1;height:7px;background:#16202e;border-radius:4px;overflow:hidden}.rbar i{display:block;height:100%}
`;

// the home screen's grid, then the dock along the bottom (like a real phone)
const APPS = [
  ['contacts', 'Contacts', '👥', '#0b7285'], ['people', 'People', '❤️', '#c2255c'], ['notes', 'Notes', '📝', '#f2c230'], ['tasks', 'Tasks', '✅', '#1971c2'],
  ['money', 'Money', '💵', '#2b8a3e'], ['map', 'Map', '🗺️', '#0b7285'], ['hud', 'Empire', '📊', '#7a5c10'], ['site', 'Tarell B.', '👑', '#b8892b'], ['logins', 'Logins', '🔐', '#364fc7'],
  ['youtube', 'YouTube', '▶️', '#ff0000'], ['capcut', 'CapCut', '✂️', '#111111'], ['photos', 'Photos', '🖼️', '#4285f4'], ['email', 'Email', '✉️', '#ea4335'],
  ['settings', 'Settings', '⚙️', '#495057'],
];
const DOCK = [['msgs', 'Messages', '💬', '#2f9e44'], ['tg', 'Telegram', '✈️', '#229ed9'], ['web', 'Browser', '🌐', '#5f3dc4'], ['alerts', 'Alerts', '🔔', '#d9480f']];
// His real phone's apps: the same way the computer's YouTube opened his YouTube app (openUrl -> the app's own browser,
// which hands the link to the installed app; not installed = the web version). Outside the app: a new tab.
export const REAL_APPS = {
  youtube: { name: 'YouTube', url: 'https://www.youtube.com/' },
  capcut: { name: 'CapCut', url: 'https://www.capcut.com/' },
  photos: { name: 'Photos', url: 'https://photos.google.com/' },
  email: { name: 'Email', url: 'https://mail.google.com/mail/' },
};
// Who texts first (mirrors server/cityTexts.js relKind / GAP_H; the server decides, this only spaces out the asks).
export function relKind(r) {
  r = r && typeof r === 'object' ? r : {}; const f = Number(r.friend) || 0, ro = Number(r.romance) || 0;
  if (r.family === true) return 'family'; if (ro >= 70) return 'partner'; if (ro >= 40) return 'dating'; if (ro >= 15) return 'crush';
  if (f >= 80) return 'best friend'; if (f >= 50) return 'good friend'; if (f >= 20) return 'friend'; return f <= -20 ? 'cold' : 'acquaintance';
}
export const GAP_H = { partner: 3, dating: 4, crush: 6, family: 8, 'best friend': 8, 'good friend': 12, friend: 24 };
const FIRST_ASK_MS = 10 * 60e3;   // at most one "anyone want to text him?" ask every 10 minutes
const etHour = (t) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date(t))) % 24;
APPS.push(['robots', 'Robots', '🤖', '#0c8599']);   // Stephanie's robot shop (robots.js; main.js draws it: onRobots)
APPS.push(['camera', 'Camera', '📷', '#343a40']);   // photoMode.js; main.js draws it: onCamera
APPS.push(['car', 'Car', '🚗', '#b0121b']);   // carApp.js; main.js draws it: onCar
APPS.push(['work', 'Business', '👑', '#7a5b14'], ['career', 'Career', '💼', '#1d3f6b'], ['famed', 'Fame', '🌟', '#6b2f7a']);   // the Life panel's own pages (bizTab.js; main.js opens them: onPage)
APPS.push(['rides', 'Glide', '🚙', '#111827']);   // rides.js; main.js draws it: onRides
// personas he can message for real (the server's roster); colours from the office where we have them
const CHAT_PERSONAS = Object.keys(ROSTER);   // every persona on his server
const NAMES = Object.fromEntries(Object.entries(ROSTER).map(([k, v]) => [k, v.name]));

export class LifeUI {
  constructor(o) {
    Object.assign(this, o); this.app = null; this.stack = []; this.cur = null; this.feedSince = LS.get('empire-feed-since', Date.now() - 6 * 3600e3);
    // every notification lives on the phone (the old server feed list is carried over, already read)
    // (each character's phone has its own list: his is the one it always was, own.js)
    this._notes = { [HIM]: LS.get('empire-notes', null) || LS.get('empire-feed', []).map((f) => ({ ...f, read: true })) };
    this.tasks = []; this.hud = null; this.timers = {}; this.chatPending = {}; this.opts = LS.get('empire-ui', {}); this.firstNext = LS.get('empire-first-next', {});
    if (!this.status) this.status = this.toast;
    this.avatars = new Avatars(this.api); this.player = new VoicePlayer(this.api, (m, ms) => this.toast(m, ms));
    const st = document.createElement('style'); st.textContent = CSS + TG_CSS + CALL_CSS; document.head.appendChild(st);
    const el = (id, cls, html = '') => { const e = document.createElement('div'); e.id = id; e.className = cls; e.innerHTML = html; this.mount.appendChild(e); return e; };
    this.$needs = el('needs', 'hud pill'); this.$hud = el('hudP', 'hud pill');
    this.$web = el('webfull', ''); this.$phone = el('phone', '');
    // the bottom bar is the phone's own navigation, the same in every app (class homebar: compose boxes go just above it)
    this.$phone.innerHTML = '<div class="bar"><span class="pt"></span><span>📶 🔋</span></div><div class="scr"></div><div class="homebar nav"><button data-nav="back" title="Back" aria-label="Back">◀</button><button data-nav="home" title="Home" aria-label="Home">●</button><button data-nav="close" title="Put the phone away" aria-label="Put the phone away">✕</button></div>';
    this.call = new PhoneCall(this, this.callOpts);
    this.$phone.querySelector('[data-nav="back"]').onclick = () => this.back();
    this.$phone.querySelector('[data-nav="home"]').onclick = () => this.home();
    this.$phone.querySelector('[data-nav="close"]').onclick = () => this.closePhone();
    addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (this.$web.style.display === 'flex') this.closeWeb(); else if (this.phoneOpen()) this.back(); });
    // top bar: status pill + phone, Empire HUD, switch character
    const top = document.getElementById('top');
    this.$pill = document.createElement('div'); this.$pill.className = 'pill'; this.$pill.id = 'lifePill'; top.insertBefore(this.$pill, top.children[1] || null);
    // on the press, not the release: the bars are drawn again while his finger is down
    { const top = (e) => { const r = e.target.closest && e.target.closest('[data-need]'); if (!r) return; e.preventDefault(); if (this.life.top(r.dataset.need)) this.renderStatus(); }; this.$needs.addEventListener('pointerdown', top); this.$needs.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') top(e); }); }
    this.$pill.onclick = () => { const v = this.$needs.style.display === 'block'; this.$needs.style.display = v ? 'none' : 'block'; if (!v) this.renderStatus(); };
    const btn = (txt, fn) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = fn; top.appendChild(b); return b; };
    this.$bPhone = btn('Phone', () => this.togglePhone()); this.$bPhone.id = 'bPhone'; btn('Inventory', () => this.onBag && this.onBag()).id = 'bBag'; btn('Empire', () => this.toggleHud()).id = 'bEmpire'; this.$bSwap = btn('Households', () => this.onSwitch()); this.$bSwap.id = 'bSwap';
    this.life.on(() => this.renderStatus());
    this.renderBadge();
  }
  // ---- whose phone this is (owner, 2026-12-27): his real life is on his own only; everybody has their own contacts, threads and alerts
  get him() { return isHim(this.life.s.player); }
  get notes() { return this.notesOf(this.life.s.player); }
  set notes(v) { this._notes[this.life.s.player] = v; }
  notesOf(p) { return this._notes[p] || (this._notes[p] = LS.get(notesKey(p), [])); }
  saveNotes(p = this.life.s.player) { LS.set(notesKey(p), this.notesOf(p)); }
  // somebody else is played now (main.js): nothing of the last one's stays on screen
  whoChanged() {
    if (this.call) { this.call.stopRing(); if (this.call.on) this.call.end(); }
    this._webReturn = null; if (this.$web.style.display === 'flex') this.closeWeb();
    if (this.phoneOpen()) this.closePhone(); this.$hud.style.display = 'none'; if (!this.him) { this.$hud.innerHTML = ''; this.hud = null; }
    this.renderStatus(); this.renderBadge(); if (this.him) { this.loadTasks(); this.poll(); }
  }
  start() { this.renderStatus(); this.poll(); setInterval(() => this.poll(), 20000); this.loadTasks(); setInterval(() => this.loadTasks(), 120000); setInterval(() => this.firstTick().catch((e) => console.warn("first text failed", e && e.message)), 60e3); }
  tick(dt) { this._t = (this._t || 0) - dt; if (this._t <= 0) { this._t = .5; this.renderStatus(); } }

  // ---- status, needs, tasks widget
  renderStatus() {
    const L = this.life, m = L.mood(), who = L.who, mon = this.bank && this.bank();
    // character card: mood in a coloured ring, name, mood word, money, and a mini bar per need (owner, 2026-12-17: modern game look)
    const nd = L.me && L.me.needs ? NEEDS.map((x) => { const v = Math.max(0, Math.min(100, Math.round(L.me.needs[x.k]))); const c = v > 60 ? '#7ee0a8' : v > 30 ? '#ffd24a' : '#ff6b6b'; return `<i title="${x.label}"><b style="width:${v}%;background:${c}"></b></i>`; }).join('') : '';
    // health (health.js): shown only while he is hurt, red under 40
    const hp = L.me && L.me.hp != null ? Math.round(L.me.hp) : 100, hpTag = hp < 100 ? `<span title="Health" style="color:${hp < 40 ? '#ff6b6b' : '#ffd24a'}">❤ ${hp}</span>` : '';
    const html = `<div class="av" style="--mood:${m.look[1]}"><span class="mood">${m.look[2]}</span></div><div class="ci"><div class="nm">${esc(who.name)}</div><div class="md" style="color:${m.look[1]}">${m.look[0]}</div><div class="mn">${mon ? `<span title="On you">${svg('wallet', 13)}${money(mon.pocket())}</span><span title="In the bank">${svg('bank', 13)}${money(mon.bank())}</span>` : ''}${hpTag}</div><div class="nd">${nd}</div></div>`;
    if (html !== this._ps) { this.$pill.innerHTML = html; this._ps = html; }
    if (this.$bSwap.textContent !== 'Households') this.$bSwap.textContent = 'Households';   // owner, 2026-12-17: households like The Sims, not a two-way switch
    if (this.$needs.style.display === 'block') {
      const n = L.me.needs;
      this.$needs.innerHTML = `<h4>${esc(who.name)} — ${m.look[2]} ${m.look[0]}</h4>` + NEEDS.map((x) => { const v = Math.round(n[x.k]); const c = v > 60 ? '#7ee0a8' : v > 30 ? '#ffd24a' : '#ff6b6b'; return `<div class="nrow" data-need="${x.k}" role="button" tabindex="0" aria-label="Fill ${x.label}"><b>${x.icon} ${x.label}</b><div class="nbar"><i style="width:${v}%;background:${c}"></i></div></div>`; }).join('') +
        (m.items.length ? `<div style="margin-top:6px">${m.items.map((i) => `<span class="mlet" style="color:${i.w >= 0 ? '#7ee0a8' : '#ff9a8a'}">${esc(i.label)}</span>`).join('')}</div>` : '') +
        `<div class="note" style="margin-top:6px;color:#8aa4c0">Tap a need to fill it</div>`;
    }
  }
  // The task list is a widget on the phone's home screen only (owner, 2026-12-13: "it's supposed to be a widget on the
  // phone, not a widget on the screen. I don't like that"). Nothing of it is drawn on the game screen.
  async loadTasks() {
    if (!this.api.linked || !this.him) return;
    try { const rows = await this.api.rows('tasks'); this.tasks = rows.filter((r) => !Number(r.completed)).sort((a, b) => String(a.due_date || '9').localeCompare(String(b.due_date || '9'))); this.tasksLoaded = true; this.renderTasks(); }
    catch (e) { console.warn('tasks failed', e.message); if (!this.tasksLoaded) { this.tasksErr = e.message; this.renderTasks(); } }
  }
  // redraw whatever shows the tasks right now (the home screen's widget, or the Tasks app)
  renderTasks() { if (!this.phoneOpen()) return; if (this.app === 'home') this.show('home'); else if (this.app === 'tasks') this.show('tasks'); }
  tasksWidget() {
    const top = this.tasks.slice(0, 4);
    const body = !this.api.linked ? '<div class="note">Connect your server in Settings to see your tasks.</div>'
      : !this.tasksLoaded ? `<div class="note">${this.tasksErr ? 'Couldn\'t load your tasks: ' + esc(this.tasksErr) : 'Loading…'}</div>`
      : top.length ? top.map((t) => `<div class="t" data-tid="${esc(t.sync_id)}"><span>☐</span><span>${esc(t.title)}${t.due_date ? `<br><small style="color:#8aa4c0">${esc(t.due_date)}</small>` : ''}</span></div>`).join('') + (this.tasks.length > top.length ? `<div class="note" style="margin:4px 0 0">+${this.tasks.length - top.length} more</div>` : '')
      : '<div class="note" style="margin:2px 0">All clear.</div>';
    return `<div class="wdg" id="wTasks"><div class="wh"><b>✅ TASKS${this.api.linked && this.tasksLoaded ? ' · ' + this.tasks.length + ' open' : ''}</b><button data-wopen="tasks" title="Open Tasks">＋</button></div>${body}</div>`;
  }
  async completeTask(id) {
    const t = this.tasks.find((x) => x.sync_id === id); if (!t) return;
    try { await this.api.putRow('tasks', { ...t, completed: 1 }); this.tasks = this.tasks.filter((x) => x !== t); this.toast('Done: ' + t.title); this.life.fill({ fun: 4 }, 'work'); this.renderTasks(); }
    catch (e) { this.toast('Could not save: ' + e.message, 4000); }
  }

  // ---- notifications: Empire desks, his Telegram, his phone, the sentinel
  async poll() {
    if (!this.api.linked || !this.him) return;   // his own; what came while he played somebody else is there when he is himself again
    try {
      const j = await this.api.get('/game/feed?since=' + this.feedSince, 15000); const items = (j.items || []).filter((i) => i && i.id != null && !this.notesOf(HIM).some((f) => f.id === String(i.id)));
      if (j.serverTime) this.feedSince = Math.max(this.feedSince, ...items.map((i) => i.t || 0)); LS.set('empire-feed-since', this.feedSince);
      if (items.length) this.notify(items);
    } catch (e) { if (!/404/.test(e.message)) console.warn('feed failed', e.message); }
  }

  // ---- notifications: everything goes to the phone (owner, 2026-12-13: "Alerts should go straight to the phone. The phone
  // should maybe do some type of animation to tell me I have a notification"). One item or a list; each is stored in the
  // phone's Alerts list (last 150), counted on the 📱 button until he sees it, and makes the button buzz and glow. With the
  // phone open, the newest drops down inside the phone instead (never the middle of the screen).
  // Each goes on the phone it belongs to (own.js noteFor), or on `player`'s; one that isn't the phone in his hand only waits there.
  notify(items, player = this.life.s.player) {
    const list = (Array.isArray(items) ? items : [items]).filter((x) => x && (x.text || x.title));
    const added = [], now = this.life.s.player, away = new Set();
    for (const x of list) {
      const id = x.id != null ? String(x.id) : 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const to = noteFor(x, player); if (this.notesOf(to).some((n) => n.id === id)) continue;
      const n = { id, t: Number(x.t) || Date.now(), title: String(x.title || x.from || x.persona || '').slice(0, 120), text: String(x.text || '').slice(0, 1200), source: x.source || 'game', read: false };
      if (x.npc) n.npc = String(x.npc); if (x.persona && x.source === 'persona') n.persona = String(x.persona); if (x.chat) n.chat = String(x.chat);
      if (to !== now) { this.notesOf(to).push(n); away.add(to); continue; }
      // already looking at that conversation: it's seen
      if (this.phoneOpen() && ((n.npc && this.app === 'npc:' + n.npc) || (this.app === 'alerts'))) n.read = true;
      this.notes.push(n); added.push(n);
    }
    for (const p of away) { this._notes[p] = this.notesOf(p).slice(-150); this.saveNotes(p); }
    if (!added.length) return;
    this.notes = this.notes.slice(-150); this.saveNotes();
    const fresh = added.filter((n) => !n.read);
    if (this.phoneOpen()) { if (fresh.length) this.phoneBanner(fresh[fresh.length - 1]); if (this.app === 'alerts' || this.app === 'home' || this.app === 'msgs') this.show(this.app); }
    if (fresh.length) this.buzz();
    this.renderBadge();
  }
  unread(fn = () => true) { return this.notes.filter((n) => !n.read && fn(n)).length; }
  markRead(fn) { let ch = false; for (const n of this.notes) if (!n.read && fn(n)) { n.read = true; ch = true; } if (ch) { this.saveNotes(); this.renderBadge(); } }
  renderBadge() {
    const b = this.$bPhone; if (!b) return; const u = this.unread();
    let d = b.querySelector('.pbd'); if (!u) { if (d) d.remove(); b.classList.remove('glow'); return; }
    if (!d) { d = document.createElement('span'); d.className = 'pbd'; b.appendChild(d); }
    d.textContent = u > 99 ? '99+' : String(u); b.classList.add('glow');
  }
  buzz() {
    const b = this.$bPhone; if (!b || this.phoneOpen()) return;
    b.classList.remove('buzz'); void b.offsetWidth; b.classList.add('buzz'); clearTimeout(this._buzzT); this._buzzT = setTimeout(() => b.classList.remove('buzz'), 1500);
    try { if (inApp() && navigator.vibrate) navigator.vibrate([40, 60, 40]); } catch (e) {}
  }
  noteIcon(n) { return n.source === 'telegram' ? '✈️' : n.source === 'phone' ? '📱' : n.source === 'sentinel' ? '⚠️' : n.source === 'npc' ? '💬' : n.source === 'persona' ? '🗨️' : n.source === 'game' ? '🎮' : '🔔'; }
  // a notification that comes in while the phone is open: drops down at the top of the phone for a few seconds
  phoneBanner(n) {
    const old = this.$phone.querySelector('.pban'); if (old) old.remove();
    const b = document.createElement('div'); b.className = 'pban';
    b.innerHTML = `<b>${this.noteIcon(n)} ${esc(n.title || 'Empire')}</b>${esc(String(n.text || '').slice(0, 160))}`;
    b.onclick = () => { b.remove(); this.openNote(n); };
    this.$phone.appendChild(b); setTimeout(() => b.remove(), 4500);
  }
  // open what a notification is about
  openNote(n) {
    this.markRead((x) => x === n || x.id === n.id);
    if (!this.phoneOpen()) this.openPhone('home');
    if (n.npc && this.life.contacts()[n.npc]) return this.npcChat(n.npc);
    if (n.persona && this.him) return this.chat(n.persona);
    if (n.source === 'telegram') return this.show('tg');
    this.show('alerts');
  }

  // ---- the Empire HUD
  toggleHud() { if (!this.him) return; const on = this.$hud.style.display !== 'block'; this.$hud.style.display = on ? 'block' : 'none'; if (on) this.loadHud(); }
  async loadHud() {
    if (!this.him) return;
    if (!this.api.linked) { this.$hud.innerHTML = '<h4>EMPIRE HUD</h4><div class="note">Connect your server in Phone › Settings to see your real numbers here.</div>'; return; }
    this.$hud.innerHTML = '<h4>EMPIRE HUD</h4><div class="note">Loading…</div>';
    try { this.hud = await this.api.get('/game/hud', 25000); if (this.him) this.renderHud(); } catch (e) { this.$hud.innerHTML = `<h4>EMPIRE HUD</h4><div class="err">${esc(e.message)}</div>`; }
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
  phoneOpen() { return this.$phone.style.display === 'flex'; }
  togglePhone() { this.phoneOpen() ? this.closePhone() : this.openPhone('home'); }
  openPhone(app = 'home') { const was = this.phoneOpen(); this.$phone.style.display = 'flex'; if (!was) { this.stack = []; this.cur = null; if (app !== 'home') this.enter('home', () => this.show('home')); } this.show(app); }
  closePhone() { this.$phone.style.display = 'none'; this.app = null; this.stack = []; this.cur = null; clearInterval(this.timers.chat); this.leaveTg(); const b = this.$phone.querySelector('.pban'); if (b) b.remove(); }
  // ---- the phone's navigation: every screen he opens is put on a stack, so Back (◀ at the bottom, ‹ in a header, Escape)
  // goes to the screen before, in every app. Opening a screen that's already further down the stack goes back to it (no
  // loops); Home clears it; Back on the home screen puts the phone away.
  enter(key, redo) {
    if (key === 'home') this.stack = [];
    else if (!this._goingBack) { const i = this.stack.findIndex((s) => s.key === key); if (i >= 0) this.stack.length = i; else if (this.cur && this.cur.key !== key) this.stack.push(this.cur); }
    this.cur = { key, redo };
    if (this.stack.length > 40) this.stack.splice(0, this.stack.length - 40);
  }
  back(fallback) {
    if (!this.phoneOpen()) return;
    const prev = this.stack.pop();
    if (prev) { this._goingBack = true; try { prev.redo(); } finally { this._goingBack = false; } return; }
    if (this.cur && this.cur.key !== 'home') return this.show(fallback && fallback !== this.cur.key ? fallback : 'home');
    this.closePhone();
  }
  home() { if (!this.phoneOpen()) return this.openPhone('home'); this.show('home'); }
  // leaving the chat while recording SENDS what he said (never dropped); only the ✕ Cancel button throws a recording away
  leaveTg() { if (this.rec) { if (this.rec.recording) this.rec.send(); else this.rec.cancel(); this.rec = null; } if (this._listening) stopListening(false); if (this.player) this.player.stop(); }
  openChat(persona) { this.openPhone('msgs'); this.chat(persona); }
  head(title, back = 'home') { return `<div class="hd"><button data-back="${back}" aria-label="Back">‹</button><b>${esc(title)}</b></div>`; }
  wire(scr) { scr.querySelectorAll('[data-back]').forEach((b) => b.onclick = () => this.back(b.dataset.back)); }
  needLink(scr, what) { scr.innerHTML = this.head(what) + `<div class="note">${this.him ? 'Connect your Empire server first: Phone › Settings (server address + your token). It stays in this browser only.' : 'No signal: the game is not connected. Mr. Burrus connects it in his own phone’s Settings.'}</div>`; this.wire(scr); }
  // leave whatever screen is showing: its timers, mic, player and compose box
  leaveScreen() { clearInterval(this.timers.chat); this.leaveTg(); const comp = this.$phone.querySelector('.comp'); if (comp) comp.remove(); }
  appBadge(k) {
    if (k === 'alerts') return this.unread();
    if (k === 'msgs') return this.unread((n) => n.npc || n.persona);
    if (k === 'tg') return this.unread((n) => n.source === 'telegram');
    return 0;
  }
  show(app) {
    if (!REAL_APPS[app] && !this['app_' + app] && app !== 'home') app = 'home';
    if (!canApp(this.life.s.player, app)) app = 'home';   // his alone (own.js)
    if (REAL_APPS[app]) return this.openReal(app);   // his real phone's app: the phone stays where it is
    this.leaveScreen(); this.app = app; this.enter(app, () => this.show(app));
    const scr = this.$phone.querySelector('.scr'); this.$phone.querySelector('.pt').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (app === 'home') {
      const icon = ([k, n, ic, c]) => { const b = this.appBadge(k); return `<div class="app" data-app="${k}"><div class="ic" style="background:${c}">${ic}</div>${n}${b ? `<span class="bd">${b > 99 ? '99+' : b}</span>` : ''}${REAL_APPS[k] ? '<span class="rl" title="Opens your phone\'s app">↗</span>' : ''}</div>`; };
      const him = this.him, on = ([k]) => canApp(this.life.s.player, k);
      scr.innerHTML = (him ? this.tasksWidget() : '') + `<div class="home">${APPS.filter(on).map(icon).join('')}</div>` +
        (him ? `<div class="note" style="margin-top:8px;text-align:center">${this.api.linked ? '🟢 Connected to your Empire' : '⚪ Not connected — open Settings'}</div>` : '') +
        `<div class="dock">${DOCK.filter(on).map(icon).join('')}</div>`;
      scr.querySelectorAll('.app').forEach((a) => a.onclick = () => this.show(a.dataset.app));
      scr.querySelectorAll('[data-wopen]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); this.show(b.dataset.wopen); });
      scr.querySelectorAll('[data-tid]').forEach((d) => d.onclick = () => this.completeTask(d.dataset.tid));
      if (him && this.api.linked && !this.tasksLoaded && !this._tasksAsked) { this._tasksAsked = true; this.loadTasks(); }
      return;
    }
    const fn = this['app_' + app]; if (fn) fn.call(this, scr);
  }
  // YouTube, CapCut, Photos, Email: his real phone's apps (see REAL_APPS)
  openReal(k) {
    const a = REAL_APPS[k]; if (!a || !this.him) return;
    openUrl(a.url);
    this.status(inApp() ? `Opening ${a.name}…` : `${a.name} opened in a new tab (inside the Empire OS app it opens your phone's ${a.name} app).`, inApp() ? 1800 : 3600);
  }

  // Map: every area and place; the game draws it and travels (main.js onMap, areas.js)
  app_map(scr) { if (this.onMap) this.onMap(scr); }
  app_robots(scr) { if (this.onRobots) this.onRobots(scr); }
  app_camera(scr) { if (this.onCamera) this.onCamera(scr); }
  app_car(scr) { if (this.onCar) this.onCar(scr); }
  app_work() { if (this.onPage) this.onPage('biz'); }
  app_career() { if (this.onPage) this.onPage('job'); }
  app_famed() { if (this.onPage) this.onPage('fame'); }
  app_rides(scr) { if (this.onRides) this.onRides(scr); }

  // Messages: the people he has met in the game (texted on Grok, server/cityTexts.js) and the personas (their real turn,
  // the same conversation as Telegram and the app). Telegram stays its own app.
  app_msgs(scr) {
    const latest = (c) => Math.max(c.last || 0, c.lastIn || 0);
    const met = this.metPeople().sort((a, b) => latest(b) - latest(a) || ((b.met || {}).at || 0) - ((a.met || {}).at || 0));
    const dot = (fn) => (this.unread(fn) ? '<span class="dot"></span>' : '');
    scr.innerHTML = this.head('Messages') +
      (met.length ? '<div class="note">People you met</div>' + met.map((c) => `<div class="li" data-n="${esc(c.id)}">👤 ${esc(c.name)}${dot((n) => n.npc === c.id)}<small>${esc(this.relWord(c))}${esc(this.aboutLine(c))}${latest(c) ? ' · texted ' + ago(latest(c)) : ''}</small></div>`).join('') + (this.him ? '<div class="note">The Empire</div>' : '') : this.him ? '' : '<div class="note">Nobody yet. Talk to someone in the city and you can text them here.</div>') +
      (this.him ? CHAT_PERSONAS : []).map((id) => { const p = this.PERSONAS[id]; const nm = p ? p.name : NAMES[id] || id; return `<div class="li tgl" data-p="${id}">${this.avatars.html('p:' + id, nm, p ? p.color : (ROSTER[id] || {}).color)}<div class="tx">${esc(nm)}${dot((n) => n.persona === id)}<small>${p ? esc(p.role) : esc((ROSTER[id] || {}).role || '')}</small></div></div>`; }).join('');
    this.wire(scr); this.avatars.fill(scr); scr.querySelectorAll('[data-p]').forEach((d) => d.onclick = () => this.chat(d.dataset.p));
    scr.querySelectorAll('[data-n]').forEach((d) => d.onclick = () => this.npcChat(d.dataset.n, 'msgs'));
  }

  // ---- relationships with the people he met. The social menu keys a crowd person by name ('npc:' + name) and a person at
  // a place by their id; the contact list keys them 'npc:<n>' / 'actor:<id>'. Texting uses the same relationship.
  relKeyOf(c) { const id = String(c.id || ''); return id.startsWith('npc:') ? 'npc:' + c.name : id.startsWith('actor:') ? id.slice(6) : id; }
  relFor(c) { const r = this.life.rel(this.relKeyOf(c)); if (!r.name) r.name = c.name; return r; }
  relSnapshot(c) { const r = this.relFor(c); return { friend: Number(r.friend) || 0, romance: Number(r.romance) || 0, family: !!r.family }; }
  relWord(c) { const k = relKind(this.relSnapshot(c)); return k === 'acquaintance' ? '' : k.charAt(0).toUpperCase() + k.slice(1) + ' · '; }
  // the reply's mood moves the relationship (server/cityTexts.js TONES); family never gets romance
  applyDelta(c, delta) {
    if (!delta || typeof delta !== 'object') return;
    const r = this.relFor(c), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const f = Math.round(Number(delta.friend) || 0), ro = Math.round(Number(delta.romance) || 0);
    r.friend = cl((Number(r.friend) || 0) + cl(f, -5, 5), -100, 100);
    if (!r.family) r.romance = cl((Number(r.romance) || 0) + cl(ro, -5, 5), 0, 100);
    r.last = Date.now(); r.count = (r.count || 0) + 1; r.name = c.name;
    this.life.touch(); this.life.save();
  }

  // ---- people he has a relationship with text him first (owner, 2026-12-13: "If I met somebody and we have a
  // relationship, they're my contacts now, they should be able to text me first"). Checked once a minute while the game is
  // open; each person gets a believable next time (the relationship's gap, plus a random part, so a partner texts
  // more often than a friend); at most one ask every 10 minutes, and the server holds every rule (quiet hours, nobody texts
  // twice in a row unanswered, a daily cap) before its one Grok call. Acquaintances never text first. Game contacts only.
  scheduleFirst(c, kind, from = Date.now(), after) {
    const key = this.life.s.player + ':' + c.id;
    const h = after != null ? after : (GAP_H[kind] || 24) * (1 + Math.random() * 1.5);
    this.firstNext[key] = from + h * 3600e3; LS.set('empire-first-next', this.firstNext);
  }
  async firstTick(now = Date.now()) {
    if (!this.api.linked || this._firstBusy || now - (this._firstAsked || 0) < FIRST_ASK_MS) return null;
    const h = etHour(now); if (h >= 23 || h < 8) return null;
    const player = this.life.s.player; let pick = null;
    for (const c of this.metPeople()) {
      const kind = relKind(this.relSnapshot(c)); if (!GAP_H[kind]) continue;
      const key = player + ':' + c.id, latest = Math.max(c.last || 0, c.lastIn || 0, (c.met && c.met.at) || 0);
      if (!this.firstNext[key] || this.firstNext[key] < latest) this.scheduleFirst(c, kind, latest || now);
      if (this.firstNext[key] <= now && (!pick || this.firstNext[key] < pick.at)) pick = { c, kind, at: this.firstNext[key] };
    }
    if (!pick) return null;
    const { c, kind } = pick; this._firstBusy = true; this._firstAsked = now;
    try {
      const j = await this.api.post(`/game/npc/${encodeURIComponent(c.id)}/first`, { player, contact: c, rel: this.relSnapshot(c) }, 60000);
      if (this.life.s.player !== player) return null;   // he switched character meanwhile: their phone, not this one
      if (j && j.text) {
        const cc = this.life.contacts(player)[c.id] || c; cc.lastIn = Date.now(); this.life.touch(); this.life.save();
        this.scheduleFirst(c, kind);
        this.notify({ title: c.name, text: j.text, source: 'npc', npc: c.id });
        if (this.app === 'npc:' + c.id) this.loadNpc(c.id);
        return j;
      }
      const why = j && j.skipped;   // the server said not now: try again when it could make sense
      this.scheduleFirst(c, kind, Date.now(), why === 'quiet hours' ? 1 : why === 'daily limit' ? 6 : why === 'no relationship yet' ? 24 : why === 'too soon' ? (GAP_H[kind] || 24) / 2 : GAP_H[kind] || 24);
      return j;
    } catch (e) { console.warn('first text failed', e.message); this.scheduleFirst(c, kind, Date.now(), 1); return null; }
    finally { this._firstBusy = false; }
  }

  // ---- Contacts (owner, 2026-12-13): only people from the game. Someone he talks to in the city is added on the spot
  // (main.js meetPerson); the Empire personas in the office are always here, and the ones he meets out in the world too.
  metPeople() { return Object.values(this.life.contacts()).filter((c) => c && c.id && !c.persona && c.gender); }
  // Mr. Burrus has his whole team's numbers (they work for him). Nobody else has any of them (owner, 2026-12-27): whatever an older save
  // put on their phone stays in the save and is not shown.
  personaContacts() {
    if (!this.him) return [];
    const ids = [...(this.ORDER || []).filter((id) => this.PERSONAS[id]), ...Object.values(this.life.contacts()).filter((c) => c && c.persona).map((c) => c.persona), ...CHAT_PERSONAS];
    return [...new Set(ids)].filter((id) => CHAT_PERSONAS.includes(id) || this.PERSONAS[id]).map((id) => {
      const p = this.PERSONAS[id], met = this.life.contacts()['persona:' + id];
      return { id: 'persona:' + id, persona: id, name: p ? p.name : NAMES[id] || (met && met.name) || id, role: id === 'batman' ? '' : p ? p.role : (met && met.role) || (ROSTER[id] && ROSTER[id].role) || '', color: p ? p.color : (ROSTER[id] && ROSTER[id].color) || '#9fc3e6', met: met && met.met };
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
    if (id.startsWith('persona:') && !this.him) return this.show('contacts');
    const c0 = id.startsWith('persona:') ? this.personaContacts().find((x) => x.id === id) : this.life.contacts()[id];
    if (!c0) return this.show('contacts');
    this.leaveScreen(); const scr = this.$phone.querySelector('.scr'); this.app = 'contact:' + id; this.enter(this.app, () => this.contactCard(id));
    const c = id.startsWith('persona:') ? this.personaContacts().find((x) => x.id === id) : this.life.contacts()[id];
    if (!c) return this.show('contacts');
    const when = c.met && c.met.at ? new Date(c.met.at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
    const call = '<button id="cCall">📞 Call</button>';   // a real call, voice and hands-free on by itself (call.js)
    scr.innerHTML = this.head(c.name, 'contacts') + `<div style="text-align:center;font-size:44px;margin:6px 0">${c.persona ? `<span style="color:${c.color}">●</span>` : '👤'}</div>` +
      `<div class="note" style="text-align:center">${esc(c.persona ? c.role : this.aboutLine(c))}</div>` + (!c.persona && c.role ? `<div class="note">${esc(c.role)}</div>` : '') + (!c.persona && c.look ? `<div class="note">Looks: ${esc(c.look)}</div>` : '') +
      (when || (c.met && c.met.where) ? `<div class="note">Met ${c.met && c.met.where ? 'in ' + esc(c.met.where) + ' ' : ''}${when ? 'on ' + esc(when) : ''}</div>` : '') +
      `<div style="display:flex;gap:8px;justify-content:center;margin-top:12px"><button id="cText">💬 Text</button>${call}${c.persona && this.onCatch ? '<button id="cCatch">📋 Catch up</button>' : ''}</div>`;
    this.wire(scr);
    if (scr.querySelector('#cCatch')) scr.querySelector('#cCatch').onclick = () => this.onCatch(c.persona);   // what you two talked about and what they have for you
    scr.querySelector('#cText').onclick = () => (c.persona ? this.chat(c.persona) : this.npcChat(c.id, 'contacts'));
    scr.querySelector('#cCall').onclick = () => {
      if (!this.api.linked) return this.needLink(scr, c.name);
      if (!inApp()) { this.toast('Voice calls work in the Empire OS app. Here you can text.', 5000); return c.persona ? this.chat(c.persona) : this.npcChat(c.id, 'contacts'); }
      this.call.start(c);
    };
  }
  // A thread with someone he met: their replies are one Grok call each, only when he sends a text.
  async npcChat(id, back = 'msgs') {
    const c = this.life.contacts()[id]; if (!c) return this.show(back);
    this.leaveScreen(); const scr = this.$phone.querySelector('.scr'); this.app = 'npc:' + id; this.enter(this.app, () => this.npcChat(id, back));
    this.markRead((n) => n.npc === id);
    if (!this.api.linked) return this.needLink(scr, c.name);
    scr.innerHTML = this.head(c.name, back) + '<div class="msgs"><div class="note">Loading…</div></div>'; this.wire(scr);
    const comp = document.createElement('div'); comp.className = 'comp'; comp.innerHTML = '<input maxlength="1000" placeholder="Text ' + esc(c.name) + '…"><button>Send</button>'; this.$phone.insertBefore(comp, this.$phone.querySelector('.homebar'));
    const inp = comp.querySelector('input'), send = async () => { const t = inp.value.trim(); if (!t || this.chatPending[this.pk(id)]) return; inp.value = ''; await this.sendNpc(id, t); };
    comp.querySelector('button').onclick = send; inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
    await this.loadNpc(id);
  }
  // a text on its way is that character's own: two of them can know the same person
  pk(id, player = this.life.s.player) { return isHim(player) ? id : player + '|' + id; }
  async loadNpc(id) {
    const player = this.life.s.player;
    try {
      const j = await this.api.get(`/game/npc/${encodeURIComponent(id)}?player=${encodeURIComponent(player)}`);
      if (this.app !== 'npc:' + id || this.life.s.player !== player) return j;
      const msgs = j.messages || [];
      this.drawThread(id, msgs);
      if (!msgs.length && !this.chatPending[this.pk(id)]) { const b = this.$phone.querySelector('.msgs'); if (b) b.innerHTML = `<div class="note">You met ${esc(this.life.contacts()[id].name)} in the city. Say hi.</div>`; }
      return j;
    } catch (e) { const m = this.$phone.querySelector('.msgs'); if (m && this.app === 'npc:' + id) m.innerHTML = `<div class="err">${esc(e.message)}</div>`; return null; }
  }
  async sendNpc(id, text) {
    const c = this.life.contacts()[id]; if (!c) return;
    const player = this.life.s.player, k = this.pk(id), here = () => this.app === 'npc:' + id && this.life.s.player === player;   // he may be somebody else by the time they answer
    this.chatPending[k] = text; const box = this.$phone.querySelector('.msgs');
    if (box && this.app === 'npc:' + id) { if (box.querySelector('.note')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', `<div class="mg me">${esc(text)}</div><div class="mg them">…</div>`); this.stickEnd(true); }
    this.life.fill({ social: 5 }, 'talked'); this.life.textedNow(id); this.life.save();
    try {
      let j = await this.api.post(`/game/npc/${encodeURIComponent(id)}`, { player, contact: c, text, rel: this.relSnapshot(c) }, 90000);
      if (j && j.delta && this.life.s.player === player) this.applyDelta(c, j.delta);   // the conversation moves the relationship
      // a slow reply still lands in the thread: look again for a while
      for (let i = 0; j && j.pending && i < 30; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        const t = await this.api.get(`/game/npc/${encodeURIComponent(id)}?player=${encodeURIComponent(player)}`);
        const ms = t.messages || [], last = ms[ms.length - 1];
        if (last && last.role !== 'user') j = { reply: last.content };
        if (j && j.reply && this.life.s.player === player) this.applyDelta(c, { friend: 1 });   // a late reply: no mood came back
      }
      delete this.chatPending[k];
      if (here()) await this.loadNpc(id);
      else if (j && j.reply) this.notify({ title: c.name, text: j.reply, source: 'npc', npc: id }, player);
      if (j && j.reply) { const cc = this.life.contacts(player)[id]; if (cc) { cc.lastIn = Date.now(); this.life.touch(); } }
      if (j && j.pending) this.toast(c.name + " hasn't answered yet.", 4000);
    } catch (e) {
      delete this.chatPending[k]; this.notify({ title: 'Empire City', text: `${c.name} didn't answer: ${e.message}` }, player);
      if (here()) { await this.loadNpc(id); const b = this.$phone.querySelector('.msgs'); if (b) b.insertAdjacentHTML('beforeend', `<div class="err">No reply (${esc(e.message)}). Send again to try once more.</div>`); }
    }
  }
  async chat(persona) {
    if (!this.him) return this.phoneOpen() ? this.show('msgs') : undefined;   // his team is his
    if (this.onTalk) { this.markRead((n) => n.persona === persona); this.closePhone(); return this.onTalk(persona); }   // the game's chat box (talkbox.js): voice, the same thread
    this.markRead((n) => n.persona === persona);
    this.leaveScreen(); const scr = this.$phone.querySelector('.scr'); this.app = 'chat:' + persona; this.enter(this.app, () => this.chat(persona)); const p = this.PERSONAS[persona]; const nm = p ? p.name : NAMES[persona] || persona;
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
    const pend = this.chatPending[this.pk(persona)];
    box.innerHTML = msgs.map((m) => `<div class="mg ${m.role === 'user' ? 'me' : 'them'}">${esc(m.content)}<small>${m.ts ? ago(m.ts) : ''}</small></div>`).join('') + (pend ? `<div class="mg me">${esc(pend)}</div><div class="mg them">…</div>` : '');
    this.stickEnd();
  }
  // the open chat follows its newest message until he scrolls up (stick.js)
  stickEnd(force) {
    const scr = this.$phone.querySelector('.scr'), box = scr && scr.querySelector('.msgs'); if (!box) return;
    if (!this._stick || this._stick.box !== box) { if (this._stick) this._stick.s.stop(); this._stick = { box, s: stick(scr, box) }; } else this._stick.s.end(force);
  }
  // what A.R.A. went off to do is ready
  async lateReply(persona, text) {
    if (this.app === 'chat:' + persona) { const t = await this.api.get(`/chat/${persona}?limit=40`).catch(() => null); if (t) this.drawThread(persona, t.messages || []); }
    else this.notify({ title: (this.PERSONAS[persona] || {}).name || persona, text, source: 'persona', persona });
  }
  async sendChat(persona, text) {
    this.chatPending[persona] = text; const box = this.$phone.querySelector('.msgs'); if (box) { box.insertAdjacentHTML('beforeend', `<div class="mg me">${esc(text)}</div><div class="mg them">…</div>`); this.stickEnd(true); }
    this.life.fill({ social: 8 }, 'talked'); this.life.save();
    try {
      let j = await this.api.post(`/game/talk/${persona}`, { text, later: true }, 60000);
      for (let i = 0; j.pending && i < 60; i++) { await new Promise((r) => setTimeout(r, 4000)); j = await this.api.get(`/game/talk/result/${encodeURIComponent(j.pending)}`, 20000); }
      delete this.chatPending[persona];
      if (j.later) this.api.later(j.later).then((x) => { if (x && (x.reply || x.error)) this.lateReply(persona, x.reply || x.error); });
      if (this.app === 'chat:' + persona) { const t = await this.api.get(`/chat/${persona}?limit=40`); this.drawThread(persona, t.messages || []); }
      else this.notify({ title: (this.PERSONAS[persona] || {}).name || persona, text: j.reply || 'Replied.', source: 'persona', persona });
    } catch (e) { delete this.chatPending[persona]; this.toast('Message failed: ' + e.message, 5000); if (this.app === 'chat:' + persona) this.chat(persona); }
  }

  // Telegram: his own account (signed in once on the server)
  async app_tg(scr) {
    this.markRead((n) => n.source === 'telegram'); if (!this.api.linked) return this.needLink(scr, 'Telegram');
    scr.innerHTML = this.head('Telegram') + '<div class="note">Checking…</div>'; this.wire(scr);
    let st; try { st = await this.api.get('/game/tg/status'); } catch (e) { if (this.app !== 'tg') return; scr.innerHTML = this.head('Telegram') + `<div class="err">${esc(e.message)}</div><div class="note">Your server doesn't have the Telegram link yet (it ships with the next server update).</div>`; this.wire(scr); return; }
    if (this.app !== 'tg') return;   // he moved on while it loaded: never draw over another screen
    if (st.status !== 'connected') return this.tgLogin(scr, st);
    try {
      const j = await this.api.get('/game/tg/dialogs'); const ds = j.dialogs || []; if (this.app !== 'tg') return;
      this.tgDialogs = Object.fromEntries(ds.map((d) => [d.peerId, d]));
      scr.innerHTML = this.head('Telegram') + ds.map((d) => `<div class="li tgl" data-id="${esc(d.peerId)}" data-t="${esc(d.title)}">${this.tgAvatar(d)}<div class="tx">${esc(d.title)}${d.unread ? `<span class="bd" style="position:static;display:inline-flex;margin-left:6px">${d.unread}</span>` : ''}<small>${esc(d.last ? (d.last.out ? 'You: ' : '') + d.last.text : '')}</small></div></div>`).join('');
      this.wire(scr); this.avatars.fill(scr); scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.tgChat(d.dataset.id, d.dataset.t));
    } catch (e) { if (this.app !== 'tg') return; scr.innerHTML = this.head('Telegram') + `<div class="err">${esc(e.message)}</div>`; this.wire(scr); }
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
    this.leaveScreen(); const scr = this.$phone.querySelector('.scr'); this.app = 'tgchat:' + id; const me = this.app; this.enter(me, () => this.tgChat(id, title));
    const here = () => this.app === me;
    const dlg = (this.tgDialogs || {})[id] || { peerId: id, title };
    scr.innerHTML = `<div class="hd"><button data-back="tg">‹</button>${this.tgAvatar(dlg, 'sm')}<b>${esc(title)}</b></div>` + '<div class="msgs"><div class="note">Loading…</div></div>'; this.wire(scr); this.avatars.fill(scr);
    const comp = document.createElement('div'); comp.className = 'comp';
    comp.innerHTML = '<div class="recbar"><i></i><b>0:00</b><span>Recording… tap ➤ to send</span><button class="rcx">✕ Cancel</button></div><input placeholder="Message"><button class="snd" style="display:none">Send</button><button class="mic" title="Tap to record a voice message">🎤</button>';
    this.$phone.insertBefore(comp, this.$phone.querySelector('.homebar'));
    // voice messages on their way up / that didn't go, per chat, kept while the game runs (leaving the chat keeps them)
    this.tgOut = this.tgOut || {}; const out = (this.tgOut[id] = this.tgOut[id] || []);
    let sig = '', fastUntil = 0;
    const bubble = (m) => `<div class="mg ${m.out ? 'me' : 'them'}" data-mid="${esc(m.id)}">${m.out ? '' : `<b style="font-size:11px;color:#ffd24a">${esc(m.from || '')}</b><br>`}${m.audio ? voiceHtml(id, m) + (m.text ? `<div style="margin-top:4px">${esc(m.text)}</div>` : '') : esc(m.text)}${reactHtml(m.reactions)}<small>${m.t ? ago(m.t) : ''}</small></div>`;
    const outBubble = (x) => x.err
      ? `<div class="mg me vfail" data-up="${esc(x.up)}">⚠️ Voice message (${fmtDur(x.secs)}) didn't send: ${esc(x.err)}<br><button class="vretry">↻ Retry</button> <button class="vdrop">Delete</button></div>`
      : `<div class="mg me">🎤 Sending voice message (${fmtDur(x.secs)})… ${Math.round((x.pct || 0) * 100)}%</div>`;
    const draw = (msgs) => {
      if (!here()) return;
      const box = scr.querySelector('.msgs'); if (!box) return;
      const s2 = JSON.stringify(msgs.map((m) => [m.id, m.text, !!m.audio, m.reactions])) + JSON.stringify(out.map((x) => [x.up, x.err, Math.round((x.pct || 0) * 100)]));
      if (s2 === sig) return; sig = s2;
      box.innerHTML = msgs.map(bubble).join('') + out.map(outBubble).join('');
      this.player.wire(box);
      // tap a message (or a reaction already on it) to react, like the real app
      wireReactions(box, msgs, async (m, emoji) => {
        const before = m.reactions; m.reactions = reacted(m.reactions, emoji); sig = ''; draw(last);
        try { const r = await this.api.post('/game/tg/react', { peerId: id, msgId: m.id, emoji: (m.reactions.find((x) => x.mine) || {}).emoji || '' }); if (r && r.reactions) { m.reactions = r.reactions; sig = ''; draw(last); } }
        catch (e) { m.reactions = before; sig = ''; draw(last); this.toast("Reaction didn't go: " + e.message, 4000); }
      });
      box.querySelectorAll('.vfail').forEach((el) => {
        const x = out.find((o) => o.up === el.dataset.up); if (!x) return;
        el.querySelector('.vretry').onclick = (e) => { e.stopPropagation(); sendVoice(x); };
        el.querySelector('.vdrop').onclick = (e) => { e.stopPropagation(); out.splice(out.indexOf(x), 1); sig = ''; draw(last); };
      });
      this.stickEnd(this._tgFirst); this._tgFirst = false;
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
      toast: (m, ms) => this.toast(m, ms), status: (m, ms) => this.status(m, ms),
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
        this.status('🎤 Listening… tap ➤ to send it as text (this app version sends text; the next app update sends real voice messages)', 6000);
        try { const r = await listen({ long: true }); if (r && r.text && r.text.trim()) await sendText(r.text.trim()); else if (r && r.error) this.toast(r.error, 5000); }
        catch (e) { this.toast("The mic didn't work" + (e && e.message ? ': ' + e.message : '') + '. You can still type.', 5000); }
        finally { this._listening = false; clearInterval(tk); show(false); }
      },
      onCancel: () => { if (this._listening) stopListening(true); },
    });
    this._tgFirst = true; await load(); draw(last); this.api.post('/game/tg/read', { peerId: id }).catch(() => {}); poll();
  }

  // Alerts: every notification, newest first (the game's, the people who text him, the desks, Telegram, his phone).
  // Tapping one opens what it's about; opening the list counts them all as seen.
  app_alerts(scr) {
    const items = [...this.notes].reverse(); const unseen = new Set(items.filter((n) => !n.read).map((n) => n.id));
    this.markRead(() => true);
    scr.innerHTML = this.head('Alerts') + (items.length ? `<div style="text-align:right"><button id="aClr" style="padding:3px 9px;font-size:11px">Clear all</button></div>` : '') + (this.api.linked ? '' : (this.him ? '<div class="note">Not connected to your Empire: only the game\'s own alerts show here.</div>' : '')) +
      (items.length ? items.map((i) => `<div class="li" data-nid="${esc(i.id)}">${this.noteIcon(i)} <b>${esc(i.title || '')}</b>${unseen.has(i.id) ? '<span class="dot"></span>' : ''} <span style="color:#8aa4c0;font-size:11px">${i.t ? ago(i.t) : ''}</span><small style="white-space:normal">${esc(String(i.text || '').slice(0, 400))}</small></div>`).join('') : `<div class="note">Nothing yet. Everything the game${this.him ? ', your contacts, your desks, Telegram and your phone send' : ' and your contacts send'} you lands here.</div>`);
    this.wire(scr);
    scr.querySelectorAll('[data-nid]').forEach((d) => d.onclick = () => { const n = this.notes.find((x) => x.id === d.dataset.nid); if (n && (n.npc || n.persona || n.source === 'telegram')) this.openNote(n); });
    const c = scr.querySelector('#aClr'); if (c) c.onclick = () => { this.notes = []; this.saveNotes(); this.renderBadge(); this.show('alerts'); };
  }

  // Notes: the app's synced notes (the same ones the personas read)
  async app_notes(scr) {
    if (!this.api.linked) return this.needLink(scr, 'Notes');
    scr.innerHTML = this.head('Notes') + '<button id="nNew">＋ New note</button><div id="nl"><div class="note">Loading…</div></div>'; this.wire(scr);
    scr.querySelector('#nNew').onclick = () => this.editNote({});
    try { const rows = (await this.api.rows('notes')).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0)); this.noteRows = rows; if (this.app !== 'notes') return;
      scr.querySelector('#nl').innerHTML = rows.length ? rows.slice(0, 80).map((n) => `<div class="li" data-id="${esc(n.sync_id)}">${esc(n.title || 'Untitled')}<small>${esc(String(n.content || '').slice(0, 90))}</small></div>`).join('') : '<div class="note">No notes yet.</div>';
      scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.editNote(rows.find((r) => r.sync_id === d.dataset.id)));
    } catch (e) { if (this.app === 'notes') scr.querySelector('#nl').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  }
  editNote(n) {
    this.leaveScreen(); const scr = this.$phone.querySelector('.scr'); this.app = 'note:' + (n.sync_id || 'new'); this.enter(this.app, () => this.editNote(n));
    scr.innerHTML = this.head(n.sync_id ? 'Note' : 'New note', 'notes') + `<div class="fld">Title<input id="nT"></div><textarea id="nC" rows="14"></textarea><button id="nS">Save</button>`; this.wire(scr);
    scr.querySelector('#nT').value = n.title || ''; scr.querySelector('#nC').value = n.content || '';
    scr.querySelector('#nS').onclick = async () => { const now = Date.now(); try { await this.api.putRow('notes', { ...n, title: scr.querySelector('#nT').value, content: scr.querySelector('#nC').value, created_at: n.created_at || now }); this.toast('Note saved.'); this.show('notes'); } catch (e) { this.toast('Not saved: ' + e.message, 4000); } };
  }

  async app_tasks(scr) {
    if (!this.api.linked) return this.needLink(scr, 'Tasks');
    scr.innerHTML = this.head('Tasks') + `<div style="display:flex;gap:6px"><input id="tN" placeholder="New task"><button id="tA">Add</button></div>` +
      (this.tasks.length ? this.tasks.map((t) => `<div class="li" data-id="${esc(t.sync_id)}">☐ ${esc(t.title)}<small>${esc([t.due_date, t.priority !== 'normal' ? t.priority : ''].filter(Boolean).join(' · '))}</small></div>`).join('') : '<div class="note">No open tasks.</div>') +
      `<div class="note" style="margin-top:10px">Your tasks also sit in the widget on the phone's home screen.</div>`;
    this.wire(scr); scr.querySelectorAll('[data-id]').forEach((d) => d.onclick = () => this.completeTask(d.dataset.id));
    const add = async () => { const t = scr.querySelector('#tN').value.trim(); if (!t) return; try { await this.api.putRow('tasks', { title: t, notes: '', due_date: null, priority: 'normal', completed: 0, created_at: Date.now() }); this.toast('Task added.'); await this.loadTasks(); this.show('tasks'); } catch (e) { this.toast('Not added: ' + e.message, 4000); } };
    scr.querySelector('#tA').onclick = add;
  }

  // Money: what he has on him and what is in the bank, both in the game (owner, 2026-12-26); bank: main.js sets it (the life sim's)
  app_money(scr) {
    const s = this.bank && this.bank(); if (!s) { scr.innerHTML = this.head('Money') + '<div class="note">One moment.</div>'; this.wire(scr); return; }
    const log = s.s.log.filter((l) => /\$/.test(l.text) && (!l.who || l.who === s.me)).slice(-30).reverse();
    const nums = s.guest ? `<div class="li" style="display:flex;justify-content:space-between;font-size:17px"><span>👛 Pocket</span><b>${money(s.pocket())}</b></div><div class="li" style="display:flex;justify-content:space-between;font-size:17px"><span>🏦 Bank</span><b>${money(s.bank())}</b></div>`
      : `<h4 style="margin:14px 0 4px;font-size:15px">${esc(s.name(s.me))}'s money</h4><div class="note">Type any amount and press Save.</div><div class="fld">👛 Pocket<input id="mP" inputmode="decimal" value="${s.pocket()}"></div><div class="fld">🏦 Bank<input id="mB" inputmode="decimal" value="${s.bank()}"></div><button id="mS">Save</button>`;
    const all = s.giveTo(), pick = this.giveId; this.giveId = null; const sel = all.some((q) => q.id === pick) ? pick : s.me, box = 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #2c3d57;background:#121b29;color:#eef;font-size:15px';
    const has = (id) => `👛 ${money(s.pocket(id))} · 🏦 ${money(s.bank(id))}`, give = all.length ? `<h4 style="margin:6px 0 4px;font-size:15px">🎁 Give money</h4><div class="fld">Who<select id="gW" style="${box}">${[...new Set(all.map((q) => q.house))].map((h) => `<optgroup label="${esc(h)}">${all.filter((q) => q.house === h).map((q) => `<option value="${esc(q.id)}"${q.id === sel ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</optgroup>`).join('')}</select></div><div class="note" id="gH">${has(sel)}</div><div class="fld">How much<input id="gA" inputmode="decimal" placeholder="10,000"></div><button id="gG">Give</button>` : '';
    scr.innerHTML = this.head('Money') + give + nums + `
      <div class="note">Shops take your pocket cash first, then your bank card. Wages go to the bank.</div><div class="fld">Amount<input id="mA" inputmode="decimal" placeholder="100"></div>
      <div style="display:flex;gap:8px"><button id="mI" style="flex:1">Put in the bank</button><button id="mO" style="flex:1">Take out</button></div>
      <h4 style="margin:14px 0 4px;font-size:13px">Lately</h4>` + (log.map((l) => `<div class="li">${esc(l.text)}<small>${ago(l.t)}</small></div>`).join('') || '<div class="note">Nothing yet.</div>');
    this.wire(scr); const go = (d) => { const r = s.moveMoney(d, String(scr.querySelector('#mA').value).replace(/[$,]/g, '')); this.toast(r.text); if (r.ok) this.show('money'); };
    const gG = scr.querySelector('#gG'); if (gG) { const w = scr.querySelector('#gW'), hs = scr.querySelector('#gH'); w.onchange = () => { hs.textContent = has(w.value); };
      gG.onclick = () => { const r = s.giveMoney(w.value, scr.querySelector('#gA').value); this.toast(r.text); if (r.ok) { this.giveId = w.value; this.show('money'); } }; }
    const sv = scr.querySelector('#mS'); if (sv) sv.onclick = () => { const r = s.setPurse(scr.querySelector('#mP').value, scr.querySelector('#mB').value); this.toast(r.text); if (r.ok) this.show('money'); };
    scr.querySelector('#mI').onclick = () => go('in'); scr.querySelector('#mO').onclick = () => go('out');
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
    if (!this.him) return LS.get(marksKey(this.life.s.player), [['Wikipedia', 'https://en.m.wikipedia.org'], ['Google', 'https://www.google.com'], ['Weather', 'https://forecast.weather.gov']]);   // their own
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
  // opened from the phone: its ✕ goes back to the phone, to the screen before the browser; from the computer, to the game
  webFrom() { if (this.phoneOpen()) { const s = this.stack[this.stack.length - 1]; this._webReturn = s && s.key !== 'web' && s.key !== 'site' ? s : { key: 'home', redo: () => this.show('home') }; } else if (this.$web.style.display !== 'flex') this._webReturn = null; }
  openBrowser(title = 'Browser') {
    this.webFrom(); this.closePhone(); const marks = this.marks(); this._browser = title;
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
    const bm = w.querySelector('#wB'); if (bm) bm.onclick = () => { const n = prompt('Name') || new URL(u).hostname; marks.push([n, u]); LS.set(marksKey(this.life.s.player), marks); this.toast('Bookmarked.'); };
  }
  // tarellbempire.com is its own app on his phone
  // he signs the personas' browser in himself, on any site (server/liveLogin.js)
  app_logins() { if (!this.api.linked) { this.toast('Connect to your server first (Settings).'); return; } this.openWeb(this.api.base + '/logins', 'Logins'); }
  app_site() { this.openWeb(SITE, 'Tarell B. Empire'); }
  // A page full screen over the game (the browser, the website app). With `marks` it's the browser: the address bar stays on
  // top. Sites that refuse to be shown inside another page (Google, Instagram, banks…) open in the app's own browser instead.
  openWeb(u, title = 'Browser', marks = null) {
    const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/); const frameUrl = yt ? `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1` : u;
    const blocked = /google\.|instagram\.com|facebook\.com|x\.com|twitter\.com|linkedin\.com|chase\.com|bankofamerica|paypal\.com|tiktok\.com|^https:\/\/(www\.)?youtube\.com\/?$/i.test(u) && !yt;
    if (blocked && inApp()) { openUrl(u); return; }   // his real app / browser; the game's phone stays where it was
    this.webFrom(); this.closePhone(); if (marks) this._browser = title;
    const w = this.$web; w.style.display = 'flex'; w.dataset.page = u;
    w.innerHTML = this.webBar(title, u, marks) +
      (blocked ? `<div class="wn">This site doesn't allow being shown inside another page.<br><br><button id="wO2">Open it</button></div>` : `<iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="no-referrer"></iframe>`);
    const f = w.querySelector('iframe'); if (f) f.src = frameUrl;
    this.wireBar(marks, u); const o2 = w.querySelector('#wO2'); if (o2) o2.onclick = () => this.openOutside(u);
  }
  closeWeb() {
    this.$web.style.display = 'none'; this.$web.innerHTML = '';
    const r = this._webReturn; this._webReturn = null; if (!r) return;
    this.$phone.style.display = 'flex'; this.stack = []; this.cur = null;
    if (r.key !== 'home') this.enter('home', () => this.show('home'));
    this._goingBack = true; try { r.redo(); } finally { this._goingBack = false; }
  }
  openOutside(u) { openUrl(u); }

  // inside the app: the full HUD screen (owner, 2026-12-13: "the phone should open the full hud"); in a browser, the in-game panel
  app_hud(scr) { if (!this.him) return; this.closePhone(); if (openRoute('HUD')) return; this.$hud.style.display = 'block'; this.loadHud(); }

  app_settings(scr) {
    scr.innerHTML = this.head('Settings') + `${this.him ? `<div class="note">Your Empire server. The token stays in this browser only; it's never in the game file.</div>
      <div class="fld">Server address<input id="sS" placeholder="https://…replit.app" value="${esc(this.api.base)}"></div>
      <div class="fld">Token<input id="sT" type="password" value="${esc(this.api.token)}"></div><button id="sC">Connect</button> <span id="sR" class="note"></span>` : this.life.guest ? '<button id="sK">🔑 I have a key</button>' : ''}
      <h4 style="margin:16px 0 6px;font-size:13px">Playing as ${esc(this.life.who.name)}</h4><button id="sW">🏠 Households: play as anyone, create a household</button>
      ${this.autonomy ? `<h4 style="margin:16px 0 6px;font-size:13px">Acting on their own</h4>${this.autonomy.list.map((a) => `<button class="sAu" data-a="${a.id}" style="margin-right:6px${this.autonomy.get() === a.id ? ';background:#f2c94c;color:#1a1408;font-weight:800' : ''}">${a.name}</button>`).join('')}<div class="note" style="margin-top:6px">${this.autonomy.list.find((a) => a.id === this.autonomy.get()).note}</div>` : ''}
      ${this.smooth ? `<h4 style="margin:16px 0 6px;font-size:13px">How smooth it runs</h4><button id="sSm">📈 Test how smooth it runs</button><div class="note">Stand still for 12 seconds while the view turns once around you.</div>${[...this.smooth.list()].reverse().slice(0, 5).map((r) => `<div class="note smR" style="margin-top:6px"><b>${esc(word(r))}</b> · ${esc(r.place)} · ${new Date(r.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}<br>${esc(line(r))}${r.game == null ? '' : `<br>${esc(why(r))}`}</div>`).join('')}` : ''}
      <div class="note" style="margin-top:14px">Saved ${this.life.s.savedAt ? ago(this.life.s.savedAt) + ' ago' : 'never'} · ${this.life.serverOk ? 'on your server' : 'in this browser'}</div><details id="sCr" style="margin-top:14px"><summary style="cursor:pointer;font-size:13px">Credits</summary>${creditsHtml()}</details><div class="note" style="margin-top:14px;opacity:.7">${esc(NOTICE)}</div>`;
    if (inApp() && this.him) { const b = document.createElement('div'); b.innerHTML = '<button id="sApp" style="width:100%;margin:0 0 12px;padding:10px">⚙️ Empire OS settings</button>'; scr.querySelector('.hd').after(b); }
    this.wire(scr);
    const kp = this.him && this.life.kept && this.life.kept(); if (kp) { const n = this.life.now(), say = (q) => `$${q.cash.toLocaleString()}, ${q.homes} bought home${q.homes === 1 ? '' : 's'}, ${q.people} people known`, b = document.createElement('div'); b.style.cssText = 'margin:0 0 14px;padding:12px;border-radius:14px;border:1px solid rgba(242,201,76,.5)';
      b.innerHTML = `<b>This device has another save of yours</b><div class="note" style="margin:6px 0">Put aside · ${new Date(kp.savedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${say(kp)}<br>Playing now · ${say(n)}</div><button id="sKp">Bring that save back</button><div class="note" id="sKr" role="status"></div>`; scr.querySelector('.hd').after(b);
      const k = b.querySelector('#sKp'); k.onclick = async () => { if (!k.dataset.sure) { k.dataset.sure = '1'; k.textContent = 'Yes, swap to that save'; b.querySelector('#sKr').textContent = 'The one you are playing now is put aside in its place, so you can swap back.'; return; } k.disabled = true; b.querySelector('#sKr').textContent = 'Bringing it back…'; try { await this.life.bringBack(); location.reload(); } catch (e) { k.disabled = false; b.querySelector('#sKr').textContent = 'That did not work: ' + e.message; } }; }
    const ap = scr.querySelector('#sApp'); if (ap) ap.onclick = () => { this.closePhone(); openRoute('Settings'); };
    for (const b of scr.querySelectorAll('.sAu')) b.onclick = () => { this.autonomy.set(b.dataset.a); this.app_settings(scr); };
    const sm = scr.querySelector('#sSm'); if (sm) sm.onclick = () => { this.closePhone(); this.smooth.go(); };
    scr.querySelector('#sW').onclick = () => { this.closePhone(); this.onSwitch(); };
    { const k = scr.querySelector('#sK'); if (k) k.onclick = () => askKey(this.api, () => location.reload()); }
    if (this.him) scr.querySelector('#sC').onclick = async () => { const r = scr.querySelector('#sR'); this.api.setLink(scr.querySelector('#sS').value, scr.querySelector('#sT').value); r.textContent = 'Checking…';
      try { await this.api.get('/sync/pull?since=' + (Date.now() - 1000) + '&tables=tasks', 15000); r.textContent = '🟢 Connected. Opening your city…'; this.life.shut = true; setTimeout(() => location.reload(), 600); } catch (e) { r.textContent = '🔴 ' + e.message; } };
  }
}
