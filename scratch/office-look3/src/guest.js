// Somebody who opens the game's page without Mr. Burrus' server key (owner, 2026-12-30: "if they put in the site … they should start off as their own character instead of me. So it should start
// them as a create a character screen"). They make a person first and only ever play their own save, kept in their own browser; nobody without the key can play as him.
// He gets in on a new device with "I have a key" on that same screen. On this machine's own test pages (localhost, a file) that is off unless ?guest=1 asks for it.
const H=typeof location!=='undefined'?location:{protocol:'file:',hostname:'',search:''};
const OWN=!/^https?:$/.test(H.protocol)||/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(H.hostname);
export const guestsOn=!OWN||new URLSearchParams(H.search).get('guest')==='1';
export const wrongKey=e=>/unauthori[sz]ed|\b401\b/i.test(String(e&&e.message||e));
export const GUEST_SAVE='empire-city-life:guest';
// the key box. ok(): the key was right
export function askKey(api,ok){if(document.getElementById('gkey'))return;const d=document.createElement('div');d.id='gkey';d.setAttribute('role','dialog');d.setAttribute('aria-label','I have a key');
  d.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(4,6,10,.72);font:15px/1.45 system-ui;color:#eef2f8';d.style.setProperty('visibility','visible','important');
  const F='width:100%;box-sizing:border-box;margin:6px 0 12px;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;font:inherit',B='padding:11px 18px;border-radius:12px;border:0;font:700 15px system-ui;cursor:pointer';
  d.innerHTML=`<form style="width:min(360px,88vw);padding:20px;border-radius:20px;background:#141926;border:1px solid rgba(255,255,255,.12)"><b style="font-size:18px">I have a key</b><div style="opacity:.75;margin:4px 0 12px">For the owner of this city: your server token. It stays in this browser.</div>${api.base?'':`<label>Server address<input name="b" style="${F}" autocomplete="off" placeholder="https://…"></label>`}<label>Token<input name="t" type="password" style="${F}" autocomplete="off"></label><div role="status" style="min-height:22px;color:#ffb4a8"></div><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" style="${B};background:rgba(255,255,255,.12);color:#fff">Back</button><button type="submit" style="${B};background:#f2c94c;color:#1a1408">Open my city</button></div></form>`;
  const f=d.querySelector('form'),say=t=>{f.querySelector('[role=status]').textContent=t;};f.querySelector('[type=button]').onclick=()=>d.remove();for(const k of ['pointerdown','keydown','keyup'])d.addEventListener(k,e=>e.stopPropagation());
  f.onsubmit=async e=>{e.preventDefault();const t=f.t.value.trim(),b=(api.base||f.b.value).trim().replace(/\/+$/,'');if(!t||!b)return say('Put the token in first.');say('Checking…');
    try{const r=await fetch(b+'/game/state',{headers:{Authorization:'Bearer '+t}});if(r.status===401||r.status===403)return say('That key is not right.');if(!r.ok)return say('The server did not answer properly ('+r.status+'). Try again.');api.setLink(b,t);say('');ok();}catch(x){say('The server could not be reached.');}};
  document.body.appendChild(d);f.t.focus();}
