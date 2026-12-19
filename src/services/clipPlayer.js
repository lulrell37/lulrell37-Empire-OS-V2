// A voice clip that is really heard (owner, 2026-12-19: "the voice bug still isnt fixed"). On Android, expo-av's play call fails, or
// the clip sits at 0:00, when the phone hasn't handed the app the speaker yet: right after the mic closed, when the game's own page
// had the sound, or after a call or notification took it. Every caller swallowed that: the reply was on screen and nothing was
// heard until the app was reopened. playClip starts the clip, checks that its clock is moving, and if not takes the speaker back and
// starts it again, then makes a new player; only when three tries stay silent does it return null, and the caller uses the phone's
// own voice. keepAlive() does the same for a clip that stops in the middle without anyone pausing it.
// node server/scripts/test-app-voice-loop.js
import{Audio}from 'expo-av';
import{playOpts}from './voiceSpeed';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

export async function takeSpeaker(A=Audio){
  try{await A.setIsEnabledAsync(true);}catch{}
  try{await A.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true,staysActiveInBackground:false});}catch{}
}
export async function playClip(uri,{cancelled=()=>false,opts={},A=Audio,tries=3,step=150,checks=12}={}){
  const drop=async s=>{try{await s.stopAsync();}catch{}try{await s.unloadAsync();}catch{}};
  for(let n=0;n<tries;n++){
    if(cancelled())return null;
    await takeSpeaker(A);
    let sound=null;
    try{sound=(await A.Sound.createAsync({uri},playOpts({...opts,shouldPlay:false}))).sound;}catch{}
    if(!sound){await sleep(step*2);continue;}
    for(let again=0;again<2;again++){
      try{await sound.playAsync();}catch{}
      for(let i=0;i<checks;i++){
        if(cancelled()){await drop(sound);return null;}
        let st=null;try{st=await sound.getStatusAsync();}catch{}
        if(st&&st.isLoaded&&(st.didJustFinish||(st.isPlaying&&(st.positionMillis||0)>0)))return sound;
        await sleep(step);
      }
      await takeSpeaker(A);
    }
    await drop(sound);
  }
  return null;
}
// Feed it each status while a clip plays: a clip that stopped by itself (another app took the speaker) is started again.
export function keepAlive(sound,{A=Audio,afterMs=900,max=6}={}){
  let since=0,n=0,pos=-1;
  return async(st,paused=false,now=Date.now())=>{
    if(paused||!st||!st.isLoaded||st.didJustFinish){since=0;return false;}
    const p=st.positionMillis||0,dur=st.durationMillis||0;
    if(dur&&p>=dur-120){since=0;return false;}
    if(p!==pos){pos=p;since=0;if(st.isPlaying)return false;}
    if(!since){since=now;return false;}
    if(now-since<afterMs||n>=max)return false;
    n++;since=now;await takeSpeaker(A);try{await sound.playAsync();}catch{}
    return true;
  };
}
// Play it to its end (or until cancelled); true = heard to the end.
export async function playThrough(sound,{cancelled=()=>false,A=Audio}={}){
  const alive=keepAlive(sound,{A});let bad=0,still=0,pos=-1;
  for(;;){
    if(cancelled())break;
    let st=null;try{st=await sound.getStatusAsync();}catch{}
    if(!st||!st.isLoaded){if(++bad>10)break;}else{bad=0;
      if(st.didJustFinish||(st.durationMillis&&(st.positionMillis||0)>=st.durationMillis-40))return true;
      if(st.positionMillis!==pos){pos=st.positionMillis;still=0;}else if(++still>80)break;   // 12 s with no movement
      await alive(st);}
    await sleep(150);
  }
  return false;
}
