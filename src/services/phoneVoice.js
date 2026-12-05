// A.R.A.'s phone-voice backup (owner, 2026-11-30: "i dont want a grok voice give her a girl
// android voice"). ElevenLabs stays first everywhere; when it fails she speaks through the
// phone's own TTS with a FEMALE en-US voice, never Grok. Mirrors the server's OpenAI
// fallback (server/personaVoice.js, 'shimmer').
import*as Speech from 'expo-speech';
import{speakNames,stripCues,noWhisper}from './voiceCues';

// Google TTS female en-US ids: sfg, tpc, iob (also tpf, iog); male: iol, iom, tpd.
const FEMALE_ID=/en-us-x-(sfg|tpc|iob|tpf|iog)\b/i;
const MALE_ID=/en-us-x-(iol|iom|tpd|sfh)\b|\b(male)\b/i;
const FEMALE_NAME=/\b(samantha|ava|allison|susan|zoe|nicky|siri female|female|aria|jenny|emma)\b/i;

// Pure: pick the best voice from Speech.getAvailableVoicesAsync()'s list.
export function pickFemaleVoice(voices){
  const us=(voices||[]).filter(v=>v&&/^en[-_]us$/i.test(String(v.language||'').replace('_','-')));
  const key=v=>`${v.identifier||''} ${v.name||''}`;
  const isFemale=v=>(FEMALE_ID.test(key(v))||FEMALE_NAME.test(key(v)))&&!/\bmale\b/i.test(String(v.name||'').replace(/female/ig,''))&&!MALE_ID.test(key(v).replace(/female/ig,''));
  const female=us.filter(isFemale);
  const local=female.filter(v=>/local/i.test(key(v))||!/network/i.test(key(v)));
  const best=(local.length?local:female).sort((a,b)=>(b.quality==='Enhanced'?1:0)-(a.quality==='Enhanced'?1:0))[0];
  return best?best.identifier:null;
}

let cached; // undefined = not looked up yet, null = looked up, none found
let warming=null;
export function warmPhoneVoice(){
  if(cached!==undefined)return Promise.resolve(cached);
  if(!warming)warming=Speech.getAvailableVoicesAsync().then(v=>{cached=pickFemaleVoice(v);return cached;}).catch(()=>{cached=null;return null;});
  return warming;
}
warmPhoneVoice();

// Options for Speech.speak. A.R.A. gets the female voice (or the default at pitch 1.1);
// everyone else is unchanged.
export function phoneVoiceOpts(personaId){
  if(personaId!=='ara')return{};
  return cached?{voice:cached,pitch:1.05}:{pitch:1.1};
}

// What the phone voice says: names spoken as names, no cue brackets, no whispering.
export function phoneText(text){
  return speakNames(noWhisper(stripCues(String(text||'')))).replace(/\[[^\]]*\]/g,'').replace(/[*#`_]/g,'').trim();
}
