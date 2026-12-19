// The one microphone (owner, 2026-12-19: "the voice bug still isnt fixed"). The phone can hold a single recorder, and the chat
// screen, the game's voice and the Lab each made and released their own. Three ways that died until the app was closed:
//  1. expo-av 14 keeps a module-wide "a recorder exists" flag that it clears only after the native unload succeeds. When the
//     native recorder was already gone (a second stop, another screen's recorder) the unload rejects, the flag stays up and every
//     later recording throws "Only one Recording object can be prepared at a given time".
//  2. A chat closed while the mic was still opening left that recorder live with nobody holding it.
//  3. Two screens could open and close recorders across each other.
// So: every start and stop goes through one line here, a stop ALWAYS frees the recorder (forcing the flag down when expo-av's own
// unload fails or hangs), a start that finds a stuck recorder clears it and tries again, and a start nobody wants any more is undone.
// createMic(Audio) is pure so it runs in Node: node server/scripts/test-app-voice-loop.js
import{Audio}from 'expo-av';

const UNLOAD_MS=5000,TRIES=3;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const isWedged=e=>/only one recording object|already prepared|prepared at a given time/i.test(String(e&&e.message||e));

export function createMic(A,{unloadMs=UNLOAD_MS,retryMs=250}={}){
  let line=Promise.resolve(),live=null;   // live = {rec,onLost}
  const turn=fn=>{const p=line.then(fn,fn);line=p.catch(()=>{});return p;};
  // force expo-av's flag down: any Recording's own cleanup does it
  const forceClear=async rec=>{try{const r=rec&&rec._cleanupForUnloadedRecorder?rec:new A.Recording();if(r._cleanupForUnloadedRecorder)await r._cleanupForUnloadedRecorder();}catch{}};
  async function free(rec){
    if(!rec)return null;
    let uri=null;try{uri=rec.getURI();}catch{}
    let ok=false;
    await Promise.race([rec.stopAndUnloadAsync().then(()=>{ok=true;},()=>{}),sleep(unloadMs)]);
    if(!ok)await forceClear(rec);
    if(!uri){try{uri=rec.getURI();}catch{}}
    return uri;
  }
  // Open the mic. wanted() is asked again once it's open: false = he left meanwhile, so it's closed and null comes back.
  // onLost() runs if someone else takes the mic.
  function start(options,{wanted=()=>true,onLost=null}={}){return turn(async()=>{
    if(live){const old=live;live=null;try{old.onLost&&old.onLost();}catch{}await free(old.rec);}
    let last=null;
    for(let i=0;i<TRIES;i++){
      if(!wanted())return null;
      const rec=new A.Recording();
      try{
        await A.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true});
        await rec.prepareToRecordAsync(options);
        await rec.startAsync();
        if(!wanted()){await free(rec);return null;}
        live={rec,onLost};return rec;
      }catch(e){last=e;await free(rec);if(isWedged(e))await forceClear(null);if(i<TRIES-1)await sleep(retryMs*(i+1));}
    }
    throw last||new Error('the microphone did not open');
  });}
  // Close it; gives back the recording's file. Safe to call twice, or for a recorder already replaced.
  function stop(rec){return turn(async()=>{
    if(!rec)return null;
    const mine=live&&live.rec===rec;
    if(!mine){try{return rec.getURI();}catch{return null;}}
    live=null;
    const uri=await free(rec);
    try{await A.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true});}catch{}
    return uri;
  });}
  return{start,stop,get busy(){return !!live;}};
}
export const mic=createMic(Audio);

// When has he finished talking? The old fixed loudness lines never saw "quiet" in a room with a fan, a car or a TV, so the mic just
// stayed open. This follows the room: talking = clearly louder than the room's own level. feed(db, ms) -> null | 'end' | 'empty'.
export function endpointer({silenceMs=1500,slowMs=2500,noVoiceMs=0,maxMs=90000,noMeterMs=8000}={}){
  const seen=[];let voicedMs=0,quietAt=0,last=0,heard=false;
  return{get heard(){return heard;},feed(db,t){
    const dt=last?Math.min(400,t-last):0;last=t;
    if(t>maxMs)return heard||typeof db!=='number'?'end':'empty';
    if(typeof db!=='number')return t>noMeterMs?'end':null;   // no loudness from this phone: a fixed take
    seen.push(db);if(seen.length>60)seen.shift();
    const floor=[...seen].sort((a,b)=>a-b)[Math.floor(seen.length*.15)];
    const line=Math.max(-47,Math.min(-25,floor+9));
    // judged again over the whole take as the room's level becomes clear, so a steady fan at the start isn't taken for him
    if(!heard&&seen.length>=5&&seen.some(x=>x>line))heard=true;
    if(db>line){voicedMs+=dt;quietAt=0;return null;}
    if(!heard)return noVoiceMs&&t>noVoiceMs?'empty':null;
    if(!quietAt)quietAt=t;
    return t-quietAt>(voicedMs<1500?slowMs:silenceMs)?'end':null;
  }};
}
// what Whisper writes for silence; never his words
export const phantom=t=>{const s=String(t||'').trim().toLowerCase().replace(/[.!?,…"'()[\]]+/g,'').replace(/\s+/g,' ').trim();
  return s.length<=1||/^(thank you( so much| very much)?( for watching)?|thanks for watching|you|bye( bye)?|please subscribe|subscribe|okay here is what i need you to do)$/.test(s);};
