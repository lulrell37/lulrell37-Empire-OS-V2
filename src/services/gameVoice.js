// Voice for the game (owner, 2026-12-13: "I need to be able to speak to all personas same as before the game"). The game runs in
// GameScreen's WebView and asks the app for the two things a web page does badly on a phone: the mic and real voices. Recording →
// Whisper (transcribeAudio, "Aura" fixed to Ara) in; A.R.A.'s script pass + ElevenLabs, every other persona's own ElevenLabs voice,
// the gender-matched phone voice when ElevenLabs fails, out. The people he meets in the city speak in the phone's voice of their gender.
// Phone calls in the game (its call.js) are listen({call:true}) and speakAs(), which comes back when the voice has finished.
import{Audio}from 'expo-av';
import*as Speech from 'expo-speech';
import{transcribeAudio,textToSpeech,araSpokenScript}from './aiService';
import{PERSONAS}from '../personas/personas';
import{stopSpeaking}from './voice';
import{speechRate}from './voiceSpeed';
import{phoneVoiceOpts,phoneText,warmPhoneVoice,voiceForGender}from './phoneVoice';
import{mic,endpointer,phantom}from './mic';
import{playClip,playThrough}from './clipPlayer';
import{voicePieces}from './voicePieces';

const HQ={...Audio.RecordingOptionsPresets.HIGH_QUALITY,isMeteringEnabled:true};
// A long take (the game's Telegram when the page can't record: owner, 2026-12-13 "There should be no limit to how long I
// talk"): no time limit and no silence stop; he ends it with ➤ (send) or ✕ (cancel). Small mono AAC so an hour (~14 MB)
// stays under Whisper's 25 MB upload.
const LONG_OPTS={...HQ,android:{...HQ.android,sampleRate:16000,numberOfChannels:1,bitRate:32000},ios:{...HQ.ios,sampleRate:16000,numberOfChannels:1,bitRate:32000}};
let take=null,sound=null,gen=0;   // take = {rec, poll, finish, long, over}

export async function hush(){gen++;const s=sound;sound=null;if(s){try{await s.stopAsync();}catch{}try{await s.unloadAsync();}catch{}}await stopSpeaking();}

// Record until he stops talking, the limit, or stopListening(); resolves {text} (or {text:'',empty:true} when he said nothing).
export async function listen(opts={}){
  await hush();if(take)await stopListening(true);
  const long=!!(opts&&opts.long),call=!!(opts&&opts.call);
  const t={rec:null,poll:null,finish:null,long,over:false};take=t;   // set before the mic opens, so a stop while it opens counts
  const done=new Promise(res=>{t.finish=res;});
  try{
    const{status}=await Audio.requestPermissionsAsync();
    if(status!=='granted')throw new Error('Microphone access is off for Empire OS (phone Settings › Apps › Empire OS › Permissions).');
    const rec=await mic.start(long?LONG_OPTS:HQ,{wanted:()=>take===t&&!t.over,onLost:()=>{clearInterval(t.poll);if(take===t)take=null;t.finish({text:''});}});
    if(!rec)return{text:'',cancelled:true};
    t.rec=rec;
  }catch(e){if(take===t)take=null;throw e;}
  if(long)return done;   // only his ➤ / ✕ ends it
  const t0=Date.now(),ep=endpointer(call?{silenceMs:850,slowMs:1300,noVoiceMs:20000,maxMs:90000}:{silenceMs:1500,slowMs:2200,noVoiceMs:30000,maxMs:90000});
  t.poll=setInterval(async()=>{if(take!==t)return;let st;try{st=await t.rec.getStatusAsync();}catch{return;}if(take!==t)return;
    const r=ep.feed(typeof st.metering==='number'?st.metering:null,Date.now()-t0);
    if(r==='end')stopListening();else if(r==='empty')stopListening(true);},call?100:200);
  return done;}

// End the recording now (tap on the mic again, or the silence timer) and resolve listen() with what he said.
// discard: true (his ✕), false (send), 'leave' (he left the game: a long take is still sent, never dropped).
export async function stopListening(discard=false){
  const t=take;if(!t)return;take=null;t.over=true;clearInterval(t.poll);
  if(discard==='leave')discard=!t.long;
  if(!t.rec)return t.finish({text:'',cancelled:true});   // still opening: mic.start sees t.over and closes it
  const uri=await mic.stop(t.rec);
  if(discard||!uri)return t.finish({text:'',empty:true});
  try{const text=(await transcribeAudio(uri)||'').trim();t.finish(!t.long&&phantom(text)?{text:'',empty:true}:{text});}
  catch(e){t.finish({error:'Could not hear that: '+(e.message||e)});}}

const sayPhone=(text,opts)=>new Promise(res=>{const t=setTimeout(res,Math.min(90000,text.length*90+6000));const end=()=>{clearTimeout(t);res();};
  try{Speech.speak(text.slice(0,3000),{...opts,rate:speechRate(0.96),onDone:end,onStopped:end,onError:end});}catch{end();}});

// A reply out loud in that persona's own voice. Comes back when it has been heard: {ok:true}, or {cut:true} when a newer reply or
// hush() ended it. onStart runs at the first sound. raw = say it as written (a hello on a call). who = {name, gender:'male'|'female'}: someone he met in the city.
export async function speakAs(personaId,text,userText='',{who=null,raw=false,onStart=null}={}){
  const my=++gen,cut=()=>my!==gen;const p=PERSONAS[personaId];text=String(text||'').trim();
  if((!p&&!who)||!text)return{ok:false};
  try{Speech.stop();}catch{}
  const old=sound;sound=null;if(old){try{await old.stopAsync();}catch{}try{await old.unloadAsync();}catch{}}
  if(p){
    let script=text;
    if(personaId==='ara'&&!raw){try{script=(await araSpokenScript(text,{userText})).replace(/\[(?:breathy|breathily)\]\s*/gi,'');}catch{}}
    if(cut())return{cut:true};
    // Piece by piece: the first sentence plays as soon as its voice is made, the next two are made meanwhile.
    const parts=voicePieces(script.slice(0,4000)),made=[];
    const make=i=>made[i]||(made[i]=(async()=>{for(let n=0;n<2&&!cut();n++){
      try{const u=await textToSpeech(parts[i],p.elevenlabsVoiceId,p.name,{maxChars:4000,previousText:parts[i-1]||'',nextText:parts[i+1]||''});if(u)return u;}catch{}}return null;})());
    let i=0,begun=false;
    for(;i<parts.length;i++){
      const uri=await make(i);for(let k=i+1;k<=i+2&&k<parts.length;k++)make(k);
      if(cut())return{cut:true};
      if(!uri)break;
      const s=await playClip(uri,{cancelled:cut});
      if(cut()){if(s)s.unloadAsync().catch(()=>{});return{cut:true};}
      if(!s)break;
      sound=s;if(!begun){begun=true;try{onStart&&onStart();}catch{}}
      await playThrough(s,{cancelled:()=>cut()||sound!==s});
      if(sound===s){sound=null;try{await s.unloadAsync();}catch{}}
      if(cut())return{cut:true};
    }
    if(parts.length&&i>=parts.length)return{ok:true};
    if(i)text=parts.slice(i).join(' ');   // the voice stopped coming half way: only what he hasn't heard, in the phone's voice
  }
  // the phone's own voice, of the right gender: people he met, and any persona whose ElevenLabs voice didn't come
  await warmPhoneVoice();if(cut())return{cut:true};
  const say=phoneText(text);if(!say)return{ok:false};
  try{onStart&&onStart();}catch{}
  await sayPhone(say,p?phoneVoiceOpts(p.name):voiceForGender(who.gender==='female'?'f':'m'));
  return cut()?{cut:true}:{ok:true,phone:true};}
