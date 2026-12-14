// What the server's sentinel says is broken right now (server/sentinel.js,
// GET /sentinel): ElevenLabs out, an AI key out of credits, Google logged out,
// a Telegram bot down, a loop failing. The top strip shows these.
import{loadBackend}from './keyStore';
import{liveItems,finishedItems}from './stripJobs';

export async function fetchSentinel(){
  const be=await loadBackend();
  if(!be)return[];
  try{
    const res=await fetch(be.url+'/sentinel',{headers:{Authorization:'Bearer '+be.token}});
    if(!res.ok)return[];
    const j=await res.json();
    return Array.isArray(j.items)?j.items:[];
  }catch{return[];}
}

// J.A.R.V.I.S.'s workers (server/workers.js, GET /workers) and every other long job a
// persona runs (server/jobProgress.js, GET /jobs, kind 'job' with personaName): each
// one's live step, percent (null = still planning), current plan step and plan
// [{name, done}]. The top strip shows only running and waiting ones; finished ones are in fetchFinished.
async function pullItems(be,path){
  try{
    const res=await fetch(be.url+path,{headers:{Authorization:'Bearer '+be.token}});
    if(!res.ok)return[];
    const j=await res.json();
    return Array.isArray(j.items)?j.items:[];
  }catch{return[];}
}
// The strip lists ONLY running and waiting work (owner, 2026-12-13): an older server that still sends finished ones is
// filtered here too, so a done job never lingers on the strip.
export async function fetchWorkers(){
  const be=await loadBackend();
  if(!be)return[];
  const[w,j]=await Promise.all([pullItems(be,'/workers'),pullItems(be,'/jobs')]);
  return liveItems([...w,...j]);
}
// The separate "Finished" list: what ended in the last day, newest first (GET /workers/finished + /jobs/finished).
export async function fetchFinished(){
  const be=await loadBackend();
  if(!be)return[];
  const[w,j]=await Promise.all([pullItems(be,'/workers/finished'),pullItems(be,'/jobs/finished')]);
  return finishedItems([...w,...j]);
}

// Stop one worker or persona job from the strip (owner, 2026-12-11): POST /workers/:id/stop or
// /jobs/job-N/cancel, exactly that id. Returns { ok, text }.
export async function stopWorkItem(w){
  const be=await loadBackend();
  if(!be)return{ok:false,text:'No server linked.'};
  const path=w.kind==='job'?`/jobs/${encodeURIComponent(w.id)}/cancel`:`/workers/${encodeURIComponent(w.id)}/stop`;
  try{
    const res=await fetch(be.url+path,{method:'POST',headers:{Authorization:'Bearer '+be.token}});
    const j=await res.json().catch(()=>({}));
    return{ok:!!j.ok,text:j.text||j.error||`HTTP ${res.status}`};
  }catch(e){return{ok:false,text:String(e&&e.message||e)};}
}
