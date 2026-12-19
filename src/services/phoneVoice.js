// Phone-voice backup (owner, 2026-11-30 for A.R.A.; 2026-12-05 for everyone). ElevenLabs stays
// first everywhere; when it fails each persona speaks through the phone's own TTS with an en-US
// voice of their gender (she/her female, he/him male), never Grok or OpenAI.
import*as Speech from 'expo-speech';
import{speakNames,stripCues,noWhisper,isFlat}from './voiceCues';
import{PERSONA_GENDER,PERSONA_LIST}from '../personas/personas';

// Google TTS female en-US ids: sfg, tpc, iob (also tpf, iog); male: iol, iom, tpd.
const FEMALE_ID=/en-us-x-(sfg|tpc|iob|tpf|iog)\b/i;
const MALE_ID=/en-us-x-(iol|iom|tpd|sfh)\b|\b(male)\b/i;
const FEMALE_NAME=/\b(samantha|ava|allison|susan|zoe|nicky|siri female|female|aria|jenny|emma)\b/i;

// Pure: pick the best voice of one gender ('f' | 'm') from Speech.getAvailableVoicesAsync()'s list.
// Returns an identifier, or null when the phone has none of that gender (caller uses the default).
export function pickPhoneVoice(voices,gender){
  const us=(voices||[]).filter(v=>v&&/^en[-_]us$/i.test(String(v.language||'').replace('_','-')));
  const key=v=>`${v.identifier||''} ${v.name||''}`;
  const plain=v=>key(v).replace(/female/ig,'');
  const isFemale=v=>(FEMALE_ID.test(key(v))||FEMALE_NAME.test(key(v)))&&!/\bmale\b/i.test(String(v.name||'').replace(/female/ig,''))&&!MALE_ID.test(plain(v));
  const isMale=v=>!isFemale(v)&&(MALE_ID.test(plain(v))||/\b(male|guy|daniel|alex|aaron|fred|tom|david|mark)\b/i.test(plain(v)));
  const pool=us.filter(gender==='m'?isMale:isFemale);
  const local=pool.filter(v=>/local/i.test(key(v))||!/network/i.test(key(v)));
  const best=(local.length?local:pool).sort((a,b)=>(b.quality==='Enhanced'?1:0)-(a.quality==='Enhanced'?1:0))[0];
  return best?best.identifier:null;
}
export const pickFemaleVoice=voices=>pickPhoneVoice(voices,'f');

// Gender of a persona, from the persona table (id like 'ara' or a name like 'A.R.A.').
// Unknown or unlisted -> null (the phone's default voice).
export function genderOf(idOrName){
  const raw=String(idOrName||'').trim().toLowerCase();
  if(!raw)return null;
  const norm=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');
  const id=PERSONA_GENDER[raw]?raw:(PERSONA_LIST.find(p=>norm(p.name)===norm(raw))||{}).id;
  return PERSONA_GENDER[id]||null;
}

const cached={}; // gender -> identifier | null once looked up
let voicesP=null;
function loadVoices(){
  if(!voicesP)voicesP=Speech.getAvailableVoicesAsync().then(v=>{cached.f=pickPhoneVoice(v,'f');cached.m=pickPhoneVoice(v,'m');return cached;}).catch(()=>{cached.f=null;cached.m=null;return cached;});
  return voicesP;
}
export function warmPhoneVoice(){return loadVoices();}
loadVoices();

// Options for Speech.speak: a phone en-US voice of the persona's gender (default voice when the
// phone has none of that gender). J.A.R.V.I.S. and S.E.L.E.N.E. stay flat (no pitch lift).
export function phoneVoiceOpts(idOrName){
  const g=genderOf(idOrName);
  const voice=g?cached[g]:null;
  const pitch=isFlat(idOrName)?1:(g==='f'?(voice?1.05:1.1):1);
  return{language:'en-US',...(voice?{voice}:{}),pitch};
}

// Someone he met in the city: a man or a woman, in the phone's own voice.
export function voiceForGender(g){const voice=cached[g];return{language:'en-US',...(voice?{voice}:{}),pitch:g==='f'?(voice?1.05:1.1):1};}

// What the phone voice says: names spoken as names, no cue brackets, no whispering.
export function phoneText(text){
  return speakNames(noWhisper(stripCues(String(text||'')))).replace(/\[[^\]]*\]/g,'').replace(/[*#`_]/g,'').trim();
}
