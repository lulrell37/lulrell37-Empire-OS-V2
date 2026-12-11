// Pure rules for THE OFFICE / Empire City game: camera range, level of detail,
// who speaks out loud, wall activities, wall cutaway. No three.js, no React,
// so `node server/scripts/test-office-rules.js` can check them.
import{PERSONA_LIST}from '../../personas/personas';

// ---- camera: pinch range (office overview). dolly < 0 = in, > 0 = out.
export const DOLLY_MIN=-14; // was -8: closer, so detail can show
export const DOLLY_MAX=6;   // was 2: farther, whole floor + margin
export const DOLLY_SPEED=14;
export const clampDolly=d=>Math.max(DOLLY_MIN,Math.min(DOLLY_MAX,Number.isFinite(d)?d:0));
export const pinchDolly=(start,scale)=>clampDolly(start-((Number.isFinite(scale)&&scale>0?scale:1)-1)*DOLLY_SPEED);
// camera never drops below this height or through the floor
export const MIN_CAM_HEIGHT=1.6;

// ---- level of detail by camera distance (world units)
export const LOD_NEAR=9,LOD_MID=22;
export function lodTier(dist){
  if(!(dist>=0))return 'near';
  return dist<LOD_NEAR?'near':dist<LOD_MID?'mid':'far';
}
// how often a character animates / updates per tier (every Nth frame)
export const LOD_STRIDE={near:1,mid:2,far:4};
export const lodStride=t=>LOD_STRIDE[t]||1;
// far characters are lighter shells: no face texture, no shadow-ish extras
export const lodShowDetail=t=>t==='near'||t==='mid';

// ---- walls: solid always; a building's walls cut away only when HIS own
// character is inside it. Never because the camera is near.
export function wallsCutaway({characterInside}){return characterInside===true;}

// ---- voices: only personas with their own ElevenLabs voice speak. No system TTS.
export function hasOwnVoice(id){
  const p=PERSONA_LIST.find(x=>x.id===id);
  return !!(p&&p.elevenlabsVoiceId);
}
export function replyMode(id){return hasOwnVoice(id)?'voice+text':'text';}

// ---- wall activities: tap -> camera pans in -> matching in-app function opens.
// `open` is resolved by CommandScreen (one switch, one place).
export const ACTIVITIES=[
  {id:'calendar',label:'Calendar & email',open:{persona:'ara',view:'text'},hint:'A.R.A. reads your calendar/email'},
  {id:'build',label:'Build board',open:{persona:'jarvis',view:'activity'},hint:'J.A.R.V.I.S. builds and jobs'},
  {id:'trading',label:'Trading chart',open:{persona:'talon',view:'activity'},hint:'T.A.L.O.N. trade panel'},
  {id:'lab',label:'Laboratory',open:{screen:'Laboratory'},hint:'3D lab'},
];
export const activityById=id=>ACTIVITIES.find(a=>a.id===id)||null;
// wall art slot i -> activity (4 frames per side wall repeat the cycle)
export const activityForSlot=i=>ACTIVITIES[((i%ACTIVITIES.length)+ACTIVITIES.length)%ACTIVITIES.length];
// pure check that an activity's target is valid
export function activityValid(a){
  if(!a||!a.open)return false;
  if(a.open.screen)return typeof a.open.screen==='string';
  return PERSONA_LIST.some(p=>p.id===a.open.persona)&&['text','activity','viz'].includes(a.open.view);
}
