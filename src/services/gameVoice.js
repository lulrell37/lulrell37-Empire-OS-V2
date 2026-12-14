// Voice for the game's chat box (owner, 2026-12-13: "I need to be able to speak to all personas same as before the game, only
// now it's in a chat box beside the persona"). The game runs in GameScreen's WebView and asks the app for the two things a web
// page does badly on a phone: the mic and the personas' real voices. Same stack as the chat screen: expo-av recording → Whisper
// (transcribeAudio, "Aura" fixed to Ara) in; A.R.A.'s script pass + ElevenLabs, every other persona's own ElevenLabs voice, the
// gender-matched phone voice when ElevenLabs fails, out.
import{Audio}from 'expo-av';
import{transcribeAudio,textToSpeech,araSpokenScript}from './aiService';
import{PERSONAS}from '../personas/personas';
import{speak as phoneSpeak,stopSpeaking}from './voice';
import{playOpts}from './voiceSpeed';

const MAX_MS=90e3,SILENCE_MS=1500,VOICED_DB=-38,QUIET_DB=-48;
// A long take (the game's Telegram when the page can't record: owner, 2026-12-13 "There should be no limit to how long I
// talk"): no time limit and no silence stop; he ends it with ➤ (send) or ✕ (cancel). Small mono AAC so an hour (~14 MB)
// stays under Whisper's 25 MB upload.
const LONG_OPTS={...Audio.RecordingOptionsPresets.HIGH_QUALITY,isMeteringEnabled:true,
  android:{...Audio.RecordingOptionsPresets.HIGH_QUALITY.android,sampleRate:16000,numberOfChannels:1,bitRate:32000},
  ios:{...Audio.RecordingOptionsPresets.HIGH_QUALITY.ios,sampleRate:16000,numberOfChannels:1,bitRate:32000}};
let rec=null,poll=null,finish=null,sound=null,gen=0,longTake=false;

const playback=()=>Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true,staysActiveInBackground:false}).catch(()=>{});

export async function hush(){gen++;const s=sound;sound=null;if(s){try{await s.stopAsync();}catch{}try{await s.unloadAsync();}catch{}}await stopSpeaking();}

// Record until he stops talking (SILENCE_MS of quiet after some speech), MAX_MS, or stopListening(); resolves the transcript.
export async function listen(opts={}){
  await hush();if(rec)await stopListening(true);
  const long=!!(opts&&opts.long);
  const{status}=await Audio.requestPermissionsAsync();
  if(status!=='granted')throw new Error('Microphone access is off for Empire OS (phone Settings › Apps › Empire OS › Permissions).');
  await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true});
  const r=new Audio.Recording();
  try{await r.prepareToRecordAsync(long?LONG_OPTS:{...Audio.RecordingOptionsPresets.HIGH_QUALITY,isMeteringEnabled:true});await r.startAsync();}
  catch(e){try{await r.stopAndUnloadAsync();}catch{}await playback();throw e;}   // a half-made recorder wedges every later one
  rec=r;longTake=long;const t0=Date.now();let voiced=false,quietSince=0;
  const done=new Promise(res=>{finish=res;});
  if(long)return done;   // only his ➤ / ✕ ends it
  poll=setInterval(async()=>{if(rec!==r)return;let st;try{st=await r.getStatusAsync();}catch{return;}const db=typeof st.metering==='number'?st.metering:-160,now=Date.now();
    if(db>VOICED_DB){voiced=true;quietSince=0;}else if(voiced&&db<QUIET_DB){quietSince=quietSince||now;if(now-quietSince>SILENCE_MS)stopListening();}
    if(now-t0>MAX_MS)stopListening();},200);
  return done;}

// End the recording now (tap on the mic again, or the silence timer) and resolve listen() with what he said.
// discard: true (his ✕), false (send), 'leave' (he left the game: a long take is still sent, never dropped).
export async function stopListening(discard=false){
  if(discard==='leave')discard=!longTake;
  const r=rec,f=finish;rec=null;finish=null;longTake=false;clearInterval(poll);poll=null;if(!r)return;
  let uri=null;try{await r.stopAndUnloadAsync();uri=r.getURI();}catch{}
  await playback();
  if(!f)return;if(discard||!uri)return f({text:''});
  try{f({text:(await transcribeAudio(uri)||'').trim()});}catch(e){f({error:'Could not hear that: '+(e.message||e)});}}

// A reply out loud in that persona's own voice. A newer reply or hush() cuts this one off.
export async function speakAs(personaId,text,userText=''){
  const my=++gen;const p=PERSONAS[personaId];if(!p||!String(text||'').trim())return;
  let script=text;
  if(personaId==='ara'){try{script=(await araSpokenScript(text,{userText})).replace(/\[(?:breathy|breathily)\]\s*/gi,'');}catch{}}
  if(my!==gen)return;
  let uri=null;try{uri=await textToSpeech(script,p.elevenlabsVoiceId,p.name,{maxChars:4000});}catch{}
  if(my!==gen)return;
  if(uri){try{const old=sound;sound=null;if(old){try{await old.unloadAsync();}catch{}}await playback();
    const{sound:s}=await Audio.Sound.createAsync({uri},playOpts({shouldPlay:true}));
    if(my!==gen){try{await s.unloadAsync();}catch{}return;}
    sound=s;s.setOnPlaybackStatusUpdate(st=>{if(st.didJustFinish&&sound===s){sound=null;s.unloadAsync().catch(()=>{});}});return;}catch{}}
  await phoneSpeak(text,null,p.name);}   // no ElevenLabs: the phone's voice matching the persona's gender
