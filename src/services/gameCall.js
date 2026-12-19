// A phone call in the game on the live line (owner, 2026-12-19: "i need them starting to talk back like a second later"). The game
// (scratch/office-look3/src/call.js) shows the call; this runs it: realtimeVoice.js hears him while he talks and the voice starts with
// the first words of the answer. Everything said is saved where that conversation lives: a persona's shared chat and memory, or the
// text thread of someone he met.
//   startCall({persona | contact, player, rel, hello}, onEvent)   onEvent: {state} | {you, final} | {them, final} | {failed, started}
import{startAraLive,stopAraLive,sayLive}from './realtimeVoice';
import{getPersona}from '../personas/personas';
import{readBackend}from './keyStore';
import{saveMessage,savePersonaMemory}from './database';
import{fetchThread}from './sharedChat';

let seq=0;
async function npc(id,body){
  const b=await readBackend();if(!b)throw new Error('no server linked');
  const r=await fetch(`${b.url}/game/npc/${encodeURIComponent(id)}/call`,{method:'POST',headers:{Authorization:'Bearer '+b.token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||`server ${r.status}`);return j;
}
async function recent(pid){
  try{const list=(await Promise.race([fetchThread(pid,12),new Promise(r=>setTimeout(()=>r(null),4000))]))||[];
    const t=list.map(m=>`${m.role==='user'?'Mr. Burrus':'You'}: ${String(m.content||'').slice(0,500)}`).join('\n');
    return t?`\n\n[YOUR LAST MESSAGES WITH HIM, oldest first. This call carries on from them:]\n${t}`:'';}catch{return '';}
}
export async function startCall(m,onEvent){
  const my=++seq,on=ev=>{if(my===seq)onEvent(ev);};
  const c=m.contact&&typeof m.contact==='object'?m.contact:null,pid=c?'':String(m.persona||'');
  let started=false,you='';
  try{
    const opts={onState:state=>{if(state==='stopped'){if(started)on({failed:'The line dropped.',started});}else on({state});},
      onUserText:(text,final)=>{on({you:text,final});if(final)you=you?`${you} ${text}`:text;},
      onAraText:(text,final)=>{if(!text)return;on({them:text,final});if(!final)return;
        const asked=you;you='';
        if(c){npc(c.id,{player:m.player,contact:c,you:asked,them:text}).catch(()=>{});return;}
        const p=getPersona(pid);
        (asked?saveMessage(pid,'user',asked,'direct'):Promise.resolve()).then(()=>saveMessage(pid,'assistant',text,'direct')).catch(()=>{});
        savePersonaMemory(pid,`YOU: [phone call] ${asked}\n${p.name}: ${text}`).catch(()=>{});},
      onError:e=>on({note:String(e&&e.message||e)})};
    if(c){const r=await npc(c.id,{player:m.player,contact:c,rel:m.rel});Object.assign(opts,{who:{name:c.name,gender:c.gender==='female'?'female':'male'},instructions:r.instructions});}
    else Object.assign(opts,{persona:pid,history:await recent(pid)});
    if(my!==seq)return;
    await startAraLive(opts);
    if(my!==seq){stopAraLive();return;}
    started=true;on({state:'up'});
    if(m.hello)await sayLive(String(m.hello));
  }catch(e){if(my===seq){seq++;stopAraLive();onEvent({failed:String(e&&e.message||e),started});}}
}
export function endCall(){if(!seq)return;seq++;stopAraLive();}
