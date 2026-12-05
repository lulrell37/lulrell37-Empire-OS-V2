// One-shot speech for contexts outside the main Command chat (the diagram card,
// proactive nudges, …). ElevenLabs when a key + voiceId are available, native
// TTS otherwise. Item 2 builds the streaming voice-synced pipeline; this is the
// simple fire-and-forget path.
import{Audio}from 'expo-av';
import{speakNames}from './voiceCues';
import{phoneVoiceOpts,phoneText,warmPhoneVoice}from './phoneVoice';
import{playOpts,speechRate}from './voiceSpeed';
import*as Speech from 'expo-speech';
import{textToSpeech}from './aiService';
import{loadKeys}from './keyStore';

let current=null;

export async function stopSpeaking(){
  try{
    if(current){await current.stopAsync();await current.unloadAsync();}
  }catch{}
  current=null;
  try{Speech.stop();}catch{}
}

export async function speak(text,voiceId,personaName){
  await stopSpeaking();
  const clean=speakNames(String(text||'')).replace(/\[[^\]]*\]/g,'').replace(/[*#`_]/g,'').trim();
  if(!clean)return;
  let uri=null;
  try{
    const k=await loadKeys();
    if(voiceId&&k?.elevenlabs)uri=await textToSpeech(clean,voiceId,personaName);
  }catch{}
  if(uri){
    try{
      await Audio.setAudioModeAsync({playsInSilentModeIOS:true,allowsRecordingIOS:false});
      const{sound}=await Audio.Sound.createAsync({uri},playOpts({shouldPlay:true}));
      current=sound;
      sound.setOnPlaybackStatusUpdate(s=>{if(s.didJustFinish){current=null;}});
      return;
    }catch{}
  }
  // A.R.A.'s backup is the phone's female voice (2026-11-30), cues and whispers stripped.
  const isAra=/^a\.?r\.?a\.?$/i.test(String(personaName||'').trim());
  if(isAra)await warmPhoneVoice();
  try{Speech.speak((isAra?phoneText(clean):clean).slice(0,600),{language:'en-US',...phoneVoiceOpts(isAra?'ara':''),rate:speechRate(0.96)});}catch{}
}
