// The app's side of server/routes/shared.js: Telegram's switches, T.A.L.O.N.'s stop,
// A.R.A.'s W.I.R.E. brief and breaking-news check, S.T.E.P.H.A.N.I.E.'s drill and the
// follow-through rules, run on the server so the app and Telegram can't drift
// (owner, 2026-11-26: "both Telegram and the app should have the matching changes").
//
//   sharedContext(pid)               -> prompt block for buildSys
//   sharedInjections(text,pid,asked) -> TOOL RESULT strings for the second pass
//   followNotes(pid,reply,asked)     -> { check, ask } notes for one more round
//   followFinal(pid,reply,asked)     -> a still-promised check comes back on Telegram
//   SHARED_TAG_RE                    -> for stripCommands
import{loadBackend}from './keyStore';

export const SHARED_TAG_RE=/\[(AUTO_SET|AUTOS|AUTO_CHANGE|AUTO_STOP|AUTO_RUN|SETTINGS|SETTING|DESK_NOTE|MOOD|LOGIN_LINK|LOGINS|MONEY_SOURCES|MONEY_SOURCE|EXEC_START|EXEC_MEET|EXEC_TIME|EXEC_LAST|EXEC_SAY|EXEC_PROJECTS|EXEC_TELL|EXEC_STOP|SWITCH_OFF|SWITCH_ON|SWITCHES|TRADING_OFF|TRADING_ON|TRADING_STATUS|BREAKING_NOW|NEWS_NOW|MORNING_BRIEF|AWAY|BACK|AWAY_STATUS|STOP_JOBS|JOBS|QUIZ_SCORE|QUIZ_OFF|QUIZ_ON|QUIZ_NOW|SET_MONEY|MONEY_STATUS)(?::\s*([^\]]*))?\]/gi;
const HAS_TAG=/\[(AUTO_SET|AUTOS|AUTO_CHANGE|AUTO_STOP|AUTO_RUN|SETTINGS|SETTING|DESK_NOTE|MOOD|LOGIN_LINK|LOGINS|MONEY_SOURCES|MONEY_SOURCE|EXEC_START|EXEC_MEET|EXEC_TIME|EXEC_LAST|EXEC_SAY|EXEC_PROJECTS|EXEC_TELL|EXEC_STOP|SWITCH_OFF|SWITCH_ON|SWITCHES|TRADING_OFF|TRADING_ON|TRADING_STATUS|BREAKING_NOW|NEWS_NOW|MORNING_BRIEF|AWAY|BACK|AWAY_STATUS|STOP_JOBS|JOBS|QUIZ_SCORE|QUIZ_OFF|QUIZ_ON|QUIZ_NOW|SET_MONEY|MONEY_STATUS)\b/i;

async function call(path,{method='GET',body,timeoutMs=45000}={}){
  const be=await loadBackend();
  if(!be)throw new Error('this runs on the Empire server, and no server is linked (Settings › Backend)');
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),timeoutMs);
  try{
    const res=await fetch(be.url+path,{method,signal:ctl.signal,
      headers:{Authorization:'Bearer '+be.token,...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined});
    const j=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(j.error||`server ${res.status}`);
    return j;
  }catch(e){
    if(e?.name==='AbortError')throw new Error('the server took too long');
    throw e;
  }finally{clearTimeout(timer);}
}

// `asked`: his message this turn (S.T.E.P.H.A.N.I.E.'s drill grades his answers from it).
// GO LIVE's run_command: her command tag(s), run on the server like a Telegram turn.
export async function liveCommand(command,asked,persona='ara'){
  try{const{result}=await call('/shared/run',{method:'POST',body:{persona,command,asked},timeoutMs:300000});return result||'Nothing came back.';}
  catch(e){return `That didn't run: ${e.message}`;}
}

// The sign-in for a live voice call: his Grok subscription, from the server (GET /shared/grok-live). Never a saved API key (owner, 2026-12-21).
export async function grokLiveToken(){
  const{token}=await call('/shared/grok-live',{timeoutMs:15000});
  if(!token)throw new Error('the server gave no Grok sign-in for the call');
  return token;
}

// What J.A.R.V.I.S. can run on a live call (his Telegram command list) and what he has going, from the server. '' when it can't be
// reached: the call still opens, and his commands still go through run_command.
export async function liveTools(persona){
  try{const{block}=await call('/shared/live-tools?persona='+encodeURIComponent(persona),{timeoutMs:9000});return block?`\n\n${block}`:'';}
  catch(e){return `\n\n[Your full command list and what you have going couldn't be read for this call (${e.message}). Run [WORKER_STATUS] through run_command before saying what is or isn't running.]`;}
}
// One look through his camera on that call (server/liveEyes.js).
export const liveSee=(body)=>call('/shared/see',{method:'POST',body,timeoutMs:11000});
// The next thing his hands do on the phone's screen on that call, and what an answer to "Send it?" means (server/phoneHands.js).
export const handsStep=(body)=>call('/shared/hands',{method:'POST',body,timeoutMs:16000});
export const handsAnswer=(judge)=>call('/shared/hands',{method:'POST',body:{judge},timeoutMs:9000});

// Did he mean to bring the team in? (owner, 2026-12-11: personas never pull teammates in on their own; server/teamIntent.js).
// Asked only when the app's own relay gate said no. -> 'yes' | 'unsure' (ask him, owner 2026-12-22) | 'no' (unreachable too).
export async function teamIntent(pid,target,asked,lastReply=''){
  try{const{yes,unsure}=await call('/shared/team-intent',{method:'POST',body:{persona:pid,target,asked:String(asked||'').slice(0,4000),lastReply:String(lastReply||'').slice(-1500)},timeoutMs:20000});return yes?'yes':unsure?'unsure':'no';}
  catch{return 'no';}
}

export async function sharedContext(pid,asked=''){
  try{const{block}=await call('/shared/context?says=1&persona='+encodeURIComponent(pid)+(asked?'&asked='+encodeURIComponent(String(asked).slice(0,1500)):''),{timeoutMs:15000});return block?`\n\n${block}`:'';}
  catch(e){return `\n\n[The on/off switches and shared desk tools are unavailable right now (${e.message}). If he asks to switch something on or off, tell him it couldn't be reached — never say it's done.]`;}
}

export async function sharedInjections(text,pid,asked){
  if(!HAS_TAG.test(String(text||'')))return [];
  try{const{results}=await call('/shared/tags',{method:'POST',body:{persona:pid,text:String(text),asked:String(asked||'')},timeoutMs:150000});return results||[];}
  catch(e){return [`SHARED TOOLS failed — ${e.message}. Nothing was switched or fetched; tell him plainly.`];}
}

export async function followNotes(pid,reply,asked,tags){
  try{return await call('/shared/follow',{method:'POST',body:{persona:pid,reply:String(reply||''),asked:String(asked||''),...(Array.isArray(tags)?{tags}:{})},timeoutMs:12000});}
  catch{return{check:'',ask:'',claim:''};}
}
// A.R.A.: her reply turned out to be real work, so the server does it in the background and she's free (server/araDesk.js).
// Returns her "I'm on it" line, or '' = carry on here.
export async function araDoing(asked,tags){
  try{const r=await call('/shared/doing',{method:'POST',body:{asked:String(asked||''),tags},timeoutMs:20000});return (r&&r.said)||'';}
  catch{return'';}
}
export async function followFinal(pid,reply,asked,tags){
  try{return await call('/shared/follow',{method:'POST',body:{persona:pid,reply:String(reply||''),asked:String(asked||''),final:true,...(Array.isArray(tags)?{tags}:{})},timeoutMs:25000});}
  catch{return{scheduled:false};}
}

// The word, verse and fact of the day: the server's hud_state is the only copy when a
// backend is linked (owner, 2026-11-28). Returns the values, or null with no server.
export async function fetchDaily(){
  try{if(!await loadBackend())return null;return await call('/shared/daily',{timeoutMs:90000});}catch{return null;}
}
export async function setDailyOnServer(patch){
  try{if(!await loadBackend())return null;return await call('/shared/daily',{method:'POST',body:patch,timeoutMs:20000});}catch{return null;}
}
