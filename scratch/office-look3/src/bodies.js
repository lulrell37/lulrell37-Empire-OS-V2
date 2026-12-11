// Real people for the city: the same skinned bodies, outfits and animation clips the app's office uses
// (src/screens/command/officeOutfits.js, officeSeat.js, assets/models/*.glb). One body = a Quaternius male or
// female mesh dressed from LOOKS (his reference photos for the women, the roles he gave for the men), played on the
// shared Universal Animation Library clips. Same API as people.js's makeFigure: forward = +Z, userData.setPose.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {LOOKS,dressBody} from '../../../src/screens/command/officeOutfits.js';
import {scaleClipPositions} from '../../../src/screens/command/officeSeat.js';
import {labelSprite} from './textures.js';

export const BODIES={ready:false,base:null,male:null,female:null,clips:null,err:null};
const CLIP={sit:'Armature|Sitting_Idle_Loop',sitTalk:'Armature|Sitting_Talking_Loop',walk:'Armature|Walk_Formal_Loop',jog:'Armature|Jog_Fwd_Loop',idle:'Armature|Idle_Loop',talk:'Armature|Idle_Talking_Loop',wave:'Armature|Idle_Talking_Loop'};
// who wears which body
export const BODY_OF={burrus:'m',jarvis:'m',atlas:'m',talon:'m',rogue:'m',batman:'m',doom:'m',abraham:'m',
  ara:'f',aisha:'f',haven:'f',stephanie:'f',selene:'f',malaysia:'f',muse1:'f',resident1:'f',resident2:'f',resident3:'f',resident4:'f',stephanieLab:'f'};

export async function loadBodies(base='/assets/models'){
  try{const L=new GLTFLoader();
    const [w,m,f]=await Promise.all(['officeWorker','personaBodyMale','personaBodyFemale'].map(n=>L.loadAsync(base+'/'+n+'.glb')));
    BODIES.base=w;BODIES.male=m.scene;BODIES.female=f.scene;
    BODIES.clips=w.animations.map(c=>scaleClipPositions(c));BODIES.ready=true;
  }catch(e){BODIES.err=String(e&&e.message||e);BODIES.ready=false;}
  return BODIES.ready;
}

export function makeBody(o){
  const id=o.id,look=o.lookObj||LOOKS[o.look||id];const bodyKind=o.body||BODY_OF[o.look||id]||'m';const src=bodyKind==='f'?BODIES.female:BODIES.male;
  const root=clone(src);
  if(look){try{dressBody(root,look);}catch(e){console.warn('outfit '+id,e);}}
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);inner.add(root);
  const bb=new THREE.Box3().setFromObject(root);const hgt=bb.max.y-bb.min.y||1.8;const want=o.height||(bodyKind==='f'?1.68:1.8);
  root.scale.setScalar(want/hgt);root.position.y=-bb.min.y*want/hgt;
  root.traverse(m=>{if(m.isMesh||m.isSkinnedMesh){m.castShadow=true;m.frustumCulled=false;}});
  const mixer=new THREE.AnimationMixer(root);const acts={};
  for(const k in CLIP){const c=THREE.AnimationClip.findByName(BODIES.clips,CLIP[k]);if(c)acts[k]=mixer.clipAction(c);}
  let cur=null,curK=null;
  const go=(k,ts=1)=>{const a=acts[k]||acts.idle;if(!a)return;a.timeScale=ts;if(curK===k)return;a.reset().fadeIn(.28).play();if(cur)cur.fadeOut(.28);cur=a;curK=k;};
  go('idle');mixer.update(Math.random()*2);
  g.userData.look=look||null;g.userData.body=true;g.userData.id=id;
  g.userData.pose={sit:0,walk:0};
  g.userData.setPose=(pose,dt)=>{
    let k='idle',ts=1;
    if(pose.sit)k=pose.typing?'sitTalk':'sit';
    else if(pose.moving){const sp=pose.speed||4;if(sp>3.2){k='jog';ts=Math.min(1.5,sp/3.6);}else{k='walk';ts=Math.min(2,Math.max(.8,sp/1.5));}}
    else if(pose.wave)k='wave';
    go(k,ts);mixer.update(dt);g.userData.pose.sit=pose.sit?1:0;};
  // stand-ins for the old rig's parts so decorations / tests that poke at them don't crash
  g.userData.P={root:inner,hips:inner,head:inner,torso:{material:{color:new THREE.Color(o.shirt||'#888')}}};
  if(o.label){const s=labelSprite(o.label,o.labelColor||'#fff',o.sub||'',o.big?1.0:.55);s.position.y=want+.5;g.add(s);g.userData.label=s;}
  return g;
}

// a believable passer-by: random skin, hair and clothes on a real body
const SKINS=[0xF1D2B8,0xE2B896,0xD2A581,0xC08E69,0xA8744F,0x8A5A3A,0x6B4429];
const HAIRS=[0x1a1210,0x2a1a14,0x3a2a20,0x0e0b09,0x6a4a2a,0xb08a50,0x8a8a8a];
const TOPS=[0xd9473a,0x3a7bd9,0xf2c230,0x3aa655,0xe07b39,0x8e5ac8,0xe8e8e8,0x222222,0xe377a0,0x4a8f8f];
const BOTT=[0x1f2733,0x15171B,0x3a3a44,0x5a4a3a,0x2a3a2a,0x6b6f78];
export function randomLook(R,kind){const f=kind==='f';const pick=a=>a[Math.floor(R()*a.length)];
  const wear=f&&R()<.45?[['dress',pick(TOPS),{rough:.5}],['boots',0x15171B,{rough:.5}]]:[[R()<.5?'topLong':'topSleeveless',pick(TOPS),{rough:.65}],['pants',pick(BOTT),{rough:.65}],['boots',pick([0x101010,0xe8e8e8,0x5a3a22]),{rough:.5}]];
  return{skin:pick(SKINS),hair:{color:pick(HAIRS),style:f?pick(['long','long','tied','ponytail','buns']):'short'},wear};}
