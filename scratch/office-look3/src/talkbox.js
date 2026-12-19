// The chat box beside a persona (owner, 2026-12-13: "I need to be able to speak to all personas same as before the game, only
// now it's in a chat box beside the persona"). Tap a persona (or Messages on the phone) and a box opens next to them and follows
// them on screen: your real conversation with them (the same thread as Telegram and the app's chat, GET /chat/:persona), a
// message field, and a mic. Each message is that persona's real turn on your server (POST /game/talk/:persona: tags, memory,
// hand-offs; it joins their one thread, with no copy posted to Telegram). Inside the Empire OS app the mic is the app's (record → Whisper, stops when
// you go quiet) and replies are spoken in the persona's own voice (A.R.A. with her script pass), as in the app's chat before
// the game; ⤢ opens that full chat screen (GO LIVE, attachments). In a plain browser it's text only and says so.
import {stick} from './stick.js';
import {inApp,listen,stopListening,say,hush,openRoute} from './app.js';

// Every persona on his server (src/personas/personas.js: name, role, colour): all of them can be talked to from the game.
export const ROSTER = {
  ara: { name: 'A.R.A.', role: 'Personal Assistant & Oracle', color: '#00CED1' },
  jarvis: { name: 'J.A.R.V.I.S.', role: 'Engineer & Builder', color: '#FF7A00' },
  selene: { name: 'S.E.L.E.N.E.', role: 'Creative Director', color: '#FF69B4' },
  scribe: { name: 'S.C.R.I.B.E.', role: 'Script Writer', color: '#3FA7D6' },
  hook: { name: 'H.O.O.K.', role: 'Hook Developer', color: '#E4572E' },
  stephanie: { name: 'S.T.E.P.H.A.N.I.E.', role: 'Personal University', color: '#B05A5A' },
  sage: { name: 'S.A.G.E.', role: 'Researcher', color: '#6C8EBF' },
  wire: { name: 'W.I.R.E.', role: 'News Analyst', color: '#C75B4A' },
  woke: { name: 'W.O.K.E.', role: 'Truth Analyst', color: '#9B6BFF' },
  rogue: { name: 'R.O.G.U.E.', role: 'Video Editor & Content Strategist', color: '#4A9E7A' },
  scout: { name: 'S.C.O.U.T.', role: 'Lead Scout & Outbound', color: '#2E86FF' },
  nova: { name: 'N.O.V.A.', role: 'Cross-Domain Analyst', color: '#7C83FF' },
  pulse: { name: 'P.U.L.S.E.', role: 'Analytics Tracker', color: '#8FB7C9' },
  atlas: { name: 'A.T.L.A.S.', role: 'Wealth Strategist', color: '#D4A017' },
  talon: { name: 'T.A.L.O.N.', role: 'Trader', color: '#17C08B' },
  haven: { name: 'H.A.V.E.N.', role: 'Personal Doctor & Wellness', color: '#F0F0F0' },
  aisha: { name: 'A.I.S.H.A.', role: 'Legal Counsel', color: '#7B2FBE' },
  abraham: { name: 'ABRAHAM', role: 'Pastor & Spiritual Advisor', color: '#C89B3C' },
  batman: { name: 'BATMAN', role: 'Tactical Strategist', color: '#4A4A8A' },
  doom: { name: 'DOOM', role: 'Monarch of Latveria', color: '#3F6B3A' },
  andrew: { name: 'ANDREW', role: 'Accountability & Growth', color: '#5A5A5A' },
  pen: { name: 'P.E.N.', role: 'Prompt Writer', color: '#8E7CC3' },
  forge: { name: 'F.O.R.G.E.', role: 'Content Batcher', color: '#FF5A1F' },
  herald: { name: 'H.E.R.A.L.D.', role: 'Publisher', color: '#3B82F6' },
};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clean=(s)=>String(s||'').replace(/\[[a-z][^\]]{0,40}\]\s*/g,'').trim();   // lowercase voice cues are for the voice, not the box
const CSS=`
#tbox{position:fixed;z-index:60;width:330px;max-width:calc(100vw - 16px);max-height:62vh;display:none;flex-direction:column;background:rgba(10,14,22,.9);
  border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);color:#e8f1ff;font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;backdrop-filter:blur(8px)}
#tbox .th{display:flex;align-items:center;gap:8px;padding:9px 10px;border-bottom:1px solid rgba(255,255,255,.08)}
#tbox .th b{flex:1;font-size:14px;letter-spacing:.5px}#tbox .th small{display:block;font-weight:400;color:#9fb4cc;font-size:11px;letter-spacing:0}
#tbox .dot{width:10px;height:10px;border-radius:50%}
#tbox .th button{background:rgba(255,255,255,.08);border:0;color:#e8f1ff;border-radius:8px;width:30px;height:30px;font-size:15px;cursor:pointer}
#tbox .log{flex:1;overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:6px;min-height:90px}
#tbox .m{max-width:86%;padding:7px 10px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word}
#tbox .me{align-self:flex-end;background:#1f4f8a}#tbox .them{align-self:flex-start;background:rgba(255,255,255,.09)}
#tbox .note{color:#9fb4cc;font-size:12px;text-align:center}#tbox .err{color:#ff9a8a;font-size:12px}
#tbox .st{color:#ffd24a;font-size:12px;padding:0 10px 4px;min-height:16px}
#tbox .tf{display:flex;gap:6px;padding:8px;border-top:1px solid rgba(255,255,255,.08)}
#tbox textarea{flex:1;resize:none;height:38px;max-height:90px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.35);color:#fff;padding:8px;font:inherit}
#tbox .tf button{border:0;border-radius:10px;width:42px;font-size:18px;cursor:pointer;background:#2a3d57;color:#fff}
#tbox .tf button.on{background:#c0392b;animation:tbp 1s infinite}@keyframes tbp{50%{opacity:.6}}
@media (max-width:620px) and (orientation:portrait){#tbox{left:8px!important;right:8px;top:auto!important;bottom:8px;width:auto;max-height:48vh}}`;

export class TalkBox{
  constructor({api,names,project,toast,status,onReply=null,mount=document.body}){this.onReply=onReply;
    this.api=api;this.names=names;this.project=project;this.toast=toast;this.hintMsg=status||toast;this.p=null;this.busy={};this.voice=localStorage.getItem('tbVoice')!=='0';
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    const e=this.el=document.createElement('div');e.id='tbox';mount.appendChild(e);
    // keys typed in the box never walk the player or move the camera
    for(const ev of['keydown','keyup','pointerdown','wheel'])e.addEventListener(ev,(x)=>x.stopPropagation());}
  get open(){return !!this.p;}
  // id = persona id; anchor() -> [x,y,z] above their head in the world, or null (docked at the side); actions() opens the old menu
  show(id,{anchor=null,near=null,actions=null,app=null}={}){
    if(this.p===id){this.anchor=anchor;this.near=near;return;}this.close();this.p=id;this.anchor=anchor;this.near=near;
    const n=this.names(id),inapp=inApp(),e=this.el;
    e.innerHTML=`<div class="th"><span class="dot" style="background:${esc(n.color)}"></span><b>${esc(n.name)}<small>${esc(n.role||'')}</small></b>`+
      (inapp?`<button data-k="voice" title="Voice replies">${this.voice?'🔊':'🔇'}</button><button data-k="full" title="Full chat (GO LIVE)">⤢</button>`:'')+
      (app?`<button data-k="app" title="${esc(app.label)}">${esc(app.icon||'▶')}</button>`:'')+
      (actions?'<button data-k="act" title="More">⋯</button>':'')+`<button data-k="x" title="Close">✕</button></div>`+
      `<div class="log"><div class="note">Loading your conversation…</div></div><div class="st"></div>`+
      `<div class="tf"><textarea placeholder="Message ${esc(n.name)}…"></textarea>${inapp?'<button data-k="mic" title="Talk">🎤</button>':''}<button data-k="send" title="Send">➤</button></div>`;
    e.style.display='flex';
    const ta=e.querySelector('textarea');
    ta.onkeydown=(x)=>{x.stopPropagation();if(x.key==='Enter'&&!x.shiftKey){x.preventDefault();this.send(ta.value);}};
    e.querySelectorAll('[data-k]').forEach((b)=>b.onclick=()=>{const k=b.dataset.k;
      if(k==='x')this.close();else if(k==='send')this.send(ta.value);else if(k==='mic')this.mic();
      else if(k==='voice'){this.voice=!this.voice;localStorage.setItem('tbVoice',this.voice?'1':'0');b.textContent=this.voice?'🔊':'🔇';if(!this.voice)hush();}
      else if(k==='full'){openRoute('Command',{persona:id});}else if(k==='act'){this.close();actions();}else if(k==='app')app.open();});
    if(!this.api.linked){this.log().innerHTML='<div class="note">Connect your Empire server first: Phone › Settings.</div>';return;}
    if(!inapp)this.status('Voice works inside the Empire OS app; here it\'s text.');
    this.load();clearInterval(this.timer);this.timer=setInterval(()=>this.load(),15000);
    this.place();if(!matchMedia('(pointer:coarse)').matches)ta.focus();}
  close(){if(!this.p)return;if(this.listening)stopListening(true);this.listening=false;clearInterval(this.timer);this.p=null;this.anchor=null;this.near=null;this.drawn=false;this.el.style.display='none';this.el.innerHTML='';}
  log(){return this.el.querySelector('.log');}
  status(t){const s=this.el.querySelector('.st');if(s)s.textContent=t||'';}
  async load(){const id=this.p;if(!id||this.busy[id])return;
    try{const j=await this.api.get(`/chat/${id}?limit=24`);if(this.p!==id||this.busy[id])return;this.draw(j.messages||[]);}
    catch(err){if(this.p===id&&!this.drawn)this.log().innerHTML=`<div class="err">${esc(err.message)}</div>`;}}
  draw(msgs){this.drawn=true;const l=this.log();if(!l)return;
    l.innerHTML=msgs.length?msgs.map((m)=>`<div class="m ${m.role==='user'?'me':'them'}">${esc(clean(m.content))}</div>`).join(''):'<div class="note">Say something.</div>';this.stickEnd();}
  stickEnd(force){const l=this.log();if(!l)return;if(!this._stick||this._stick.l!==l){if(this._stick)this._stick.s.stop();this._stick={l,s:stick(l,null)};}else this._stick.s.end(force);}
  add(cls,t){const l=this.log();if(!l)return null;const n=l.querySelector('.note');if(n)n.remove();l.insertAdjacentHTML('beforeend',`<div class="m ${cls}">${esc(t)}</div>`);this.stickEnd(cls==='me');return l.lastElementChild;}
  async send(text){const id=this.p;text=String(text||'').trim();if(!id||!text)return;if(this.busy[id]){this.hintMsg('Still waiting on the last reply…');return;}
    const ta=this.el.querySelector('textarea');if(ta)ta.value='';hush();
    this.busy[id]=true;this.add('me',text);const dots=this.add('them','…');this.status('');
    try{let j=await this.api.post(`/game/talk/${id}`,{text,later:true},60000);
      for(let i=0;j.pending&&i<90;i++){await new Promise((r)=>setTimeout(r,4000));j=await this.api.get(`/game/talk/result/${encodeURIComponent(j.pending)}`,20000);}
      if(j.pending)throw new Error('still working on it; the answer will be in the chat and on Telegram');
      const reply=clean(j.reply||'');
      if(this.p===id){if(dots)dots.textContent=reply||'(no words)';}else this.toast(reply.slice(0,600),6000,{title:this.names(id).name,source:'persona',persona:id});
      if(reply&&this.onReply)this.onReply(id,reply);
      if(reply&&this.voice&&inApp())say(id,j.reply,text);
      if(j.later)this.later(id,j.later,text);}
    catch(err){if(this.p===id&&dots){dots.className='err';dots.textContent='Not sent: '+err.message;}else this.toast('Message failed: '+err.message,5000);}
    finally{delete this.busy[id];}}
  // what she went off to do: it lands here, spoken, or as a note if he has walked away
  async later(id,key,text){const j=await this.api.later(key);if(!j)return;const r=clean(j.reply||j.error||'');if(!r)return;
    if(this.p===id)this.add('them',r);else this.toast(r.slice(0,600),8000,{title:this.names(id).name,source:'persona',persona:id});
    if(this.onReply)this.onReply(id,r);if(this.p===id&&this.voice&&inApp())say(id,j.reply,text);}
  // tap: listen until he stops talking (or tap again), then send what he said
  async mic(){const b=this.el.querySelector('[data-k="mic"]');
    if(this.listening){stopListening();return;}
    const id=this.p;this.listening=true;b&&b.classList.add('on');this.status('Listening… (tap 🎤 again to finish)');
    try{const r=await listen();if(this.p!==id)return;this.status('');if(r.error)throw new Error(r.error);
      if(r.text)this.send(r.text);else this.status('Didn\'t catch anything.');}
    catch(err){if(this.p===id)this.status(err.message);}
    finally{this.listening=false;const bb=this.el.querySelector('[data-k="mic"]');bb&&bb.classList.remove('on');}}
  // every frame: beside the persona (right of them, or left when there's no room), docked at the side when they're off screen
  place(){if(!this.p)return;const e=this.el,W=innerWidth,H=innerHeight,w=e.offsetWidth||330,h=e.offsetHeight||300;
    if(W<=620&&H>W)return;   // phone held upright: docked along the bottom (CSS)
    let x=W-w-12,y=Math.max(12,(H-h)/2);const a=this.anchor&&this.anchor();
    if(a){const s=this.project(a[0],a[1],a[2]);if(s&&s.x>-50&&s.x<W+50&&s.y>-50&&s.y<H+50&&s.z<1){x=s.x+48+w<W-8?s.x+48:s.x-48-w;y=s.y-h*.35;}}
    e.style.left=Math.max(8,Math.min(W-w-8,x))+'px';e.style.top=Math.max(8,Math.min(H-h-8,y))+'px';}
}
