// Sims-style rigged people (tools/characters builds them from his photos with MakeHuman). Every body shares the
// 65-bone Quaternius skeleton, so one animation library (assets/models/officeWorker.glb) drives all of them.
// Two detail levels per person: full (close up) and a lighter copy (far away), swapped by camera distance.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkel} from 'three/examples/jsm/utils/SkeletonUtils.js';
// The same relaxed stand the app uses (arm joints fitted to each body; straight legs and arms at the sides on the standing clips).
import {makeRelaxedStand,seatedAmount} from '../../../src/screens/command/relaxedStand.js';
import {fetchBuf,track,STREAMED,EAGER} from './stream.js';
import {armDirs,gesturePose} from './gestures.js';

export const CHAR_IDS=['haven','ara','selene','muse1','stephanie','aisha','resident1','resident2','resident3','resident4'];
export const ANIM_PATH='../../assets/models/officeWorker.glb';
export const charPath=(id,lod)=>`../../assets/models/characters/${id}${lod?'_lod':''}.glb`;
export const LOD_NEAR=9;       // metres: closer than this the full-detail model shows
export const LOD_FAR_HIDE=140; // beyond this nothing of the body needs to draw
// Streamed build: the full-detail body (3-7 MB) is fetched once the camera is this close, so it is there by LOD_NEAR; the light
// one-file build has it in memory already and keeps loading it at LOD_NEAR as before.
export const CHAR_PREFETCH=40;
// residents' light bodies load when the camera is within this (they draw only inside LOD_FAR_HIDE anyway)
export const RES_LOAD=200;

const cache=new Map();
async function loadGLB(path){
  if(cache.has(path))return cache.get(path);
  const p=(async()=>{const buf=await fetchBuf(path);
    return new Promise((res,rej)=>new GLTFLoader().parse(buf,'',res,rej));})();
  cache.set(path,p);p.catch(()=>cache.delete(path));return p;
}
// The animation library is authored on the mannequin, whose armature carries a x100 scale: its position keys are in
// 1/100 m. Our bodies are in metres, so the position keys are multiplied by 100 (rotations are unit-free).
export const loadAnims=()=>loadGLB(ANIM_PATH).then(g=>g.animations.map(c=>{const n=c.clone();n.tracks.forEach(t=>{if(t.name.endsWith('.position')){t.values=Float32Array.from(t.values,v=>v*100);}});return n;}));

const CLIP={walk:'Walk_Formal_Loop',walkCasual:'Walk_Loop',jog:'Jog_Fwd_Loop',idle:'Idle_Loop',talk:'Idle_Talking_Loop',
  sitIdle:'Sitting_Idle_Loop',sitTalk:'Sitting_Talking_Loop',sitIn:'Sitting_Enter',sitOut:'Sitting_Exit',interact:'Interact',dance:'Dance_Loop',punch:'Punch_Cross',hit:'Hit_Chest',hitHead:'Hit_Head',kneel:'Fixing_Kneeling'};
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_v=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3(),_ax=new THREE.Vector3(),_I=new THREE.Quaternion();
// world rotation r laid onto one bone (the rest of the chain follows)
function turnWorld(b,r){b.getWorldQuaternion(_q2);_q2.premultiply(r);b.parent.getWorldQuaternion(_q3).invert();b.quaternion.copy(_q3.multiply(_q2));b.updateMatrixWorld(true);}
// point a bone at a world direction (towards its child), by weight w
function aimBone(b,c,dir,w){if(!b||!c)return;b.getWorldPosition(_v);c.getWorldPosition(_v2);_v2.sub(_v);if(_v2.lengthSq()<1e-10)return;_v2.normalize();_q.setFromUnitVectors(_v2,dir);_q.slerp(_I,1-w);turnWorld(b,_q);}
const WALK_SPEED=1.6;

// One Sims-style person. Same interface as people.js makeFigure (group + userData.setPose) so offices / city code keeps working.
export class RiggedBody{
  constructor(id,anims,opts={}){this.id=id;this.anims=anims;this.group=new THREE.Group();this.casual=!!opts.casual;
    this.models={};this.active=null;this.state={sit:false,phase:'stand',clip:null,hold:0};this.wantHi=false;this.hiLoading=false;this.ready=false;}
  async init(){const lod=await loadGLB(charPath(this.id,true));this.models.lod=this._make(lod);this._show('lod');this.ready=true;return this;}
  _make(gltf){const root=cloneSkel(gltf.scene);root.traverse(o=>{if(o.isMesh||o.isSkinnedMesh){o.frustumCulled=false;o.castShadow=true;
      const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map)m.map.anisotropy=4;if(m.alphaTest>0||m.transparent){m.side=THREE.DoubleSide;}});}});
    let relax=null;try{relax=makeRelaxedStand(root);}catch(e){console.warn('relaxed stand failed',this.id,e&&e.message);}   // bind pose: before any clip
    const mixer=new THREE.AnimationMixer(root);return{root,mixer,actions:{},cur:null,relax};}
  // Advance one model: rest the bones the stand touches, run the clips, then lay the stand over them by how much a standing clip shows.
  _tick(m,dt){if(m.relax)m.relax.reset();m.mixer.update(dt);if(!m.relax)return;
    const w=n=>{const c=this._clip(n),a=c&&m.mixer.existingAction(c);return a&&a.isRunning()?a.getEffectiveWeight():0;};
    const idle=w(CLIP.idle),talk=w(CLIP.talk);m.relax.apply(Math.min(1,idle+talk),Math.min(1,idle+talk*.4));
    m.relax.walk(Math.min(1,w(CLIP.walk)+w(CLIP.walkCasual)));   // arms hang and swing against the legs
    const act=n=>{const c=this._clip(n);return c&&m.mixer.existingAction(c);};
    const seated=seatedAmount({sitIdle:act(CLIP.sitIdle),sitTalk:act(CLIP.sitTalk),sitIn:act(CLIP.sitIn),sitOut:act(CLIP.sitOut)});
    m.relax.sit(seated);m.relax.lift(1-seated);if(this.gest)this._gesture(m,this.gest);}
  // A gesture (gestures.js) over whatever the clip and the stand left: arms aimed in the body's own space, spine leant, head
  // tilted, a bob and a sway of the whole body. Bones are found once per model; which arm is on the +x side is measured.
  _gesture(m,gp){const w=gp.w;if(!m.bones){const B={};for(const n of['spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'])B[n]=m.root.getObjectByName(n);m.bones=B;}
    const B=m.bones;this.group.position.y=(gp.bob||0)*w;this.group.rotation.y=(gp.sway||0)*w;m.root.updateMatrixWorld(true);
    const gq=this.group.getWorldQuaternion(new THREE.Quaternion());
    if(m.plusX==null&&B.upperarm_l&&B.upperarm_r){const a=this.group.worldToLocal(B.upperarm_l.getWorldPosition(new THREE.Vector3())).x;m.plusX=a>0?'l':'r';}
    const ax=(x,y,z)=>_ax.set(x,y,z).applyQuaternion(gq);
    const turn=(b,axis,ang)=>{if(b&&ang)turnWorld(b,_q.setFromAxisAngle(axis,ang));};
    const lean=(gp.lean||0)*w;turn(B.spine_02,ax(1,0,0).clone(),lean*.6);turn(B.spine_03,ax(1,0,0).clone(),lean*.4);
    const hp=(gp.headPitch||0)*w,hr=(gp.headRoll||0)*w,hy=(gp.headYaw||0)*w;turn(B.neck_01,ax(1,0,0).clone(),hp*.4);turn(B.Head,ax(1,0,0).clone(),hp*.6);turn(B.Head,ax(0,0,1).clone(),-hr);turn(B.Head,ax(0,1,0).clone(),hy);
    if(m.plusX)for(const side of[1,-1]){const d=armDirs(gp,side);if(!d)continue;const k=side>0?m.plusX:(m.plusX==='l'?'r':'l');
      aimBone(B['upperarm_'+k],B['lowerarm_'+k],_v3.set(...d.u).applyQuaternion(gq).normalize().clone(),w);aimBone(B['lowerarm_'+k],B['hand_'+k],_v3.set(...d.l).applyQuaternion(gq).normalize().clone(),w);}}   // knees together and feet flat when seated; heels off the floor unless seated
  _show(k){if(this.active===this.models[k])return;const prev=this.active;if(prev){this.group.remove(prev.root);}
    this.active=this.models[k];this.group.add(this.active.root);this.activeKey=k;
    if(prev&&prev.cur&&this.active){const n=prev.curName,t=prev.cur.time;this._play(this.active,n,{time:t,fade:0,loop:prev.curLoop,scale:prev.curScale});}}
  _clip(name){return THREE.AnimationClip.findByName(this.anims,'Armature|'+name);}
  _play(m,name,{loop=true,fade=.3,time=0,scale=1}={}){if(!m)return;if(m.curName===name&&m.curLoop===loop){m.cur.timeScale=scale;return;}
    const clip=this._clip(name);if(!clip)return;const a=m.mixer.clipAction(clip);a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.clampWhenFinished=!loop;a.timeScale=scale;a.time=time;
    if(m.cur&&fade>0){a.fadeIn(fade).play();m.cur.fadeOut(fade);}else{if(m.cur)m.cur.stop();a.play();}m.cur=a;m.curName=name;m.curLoop=loop;m.curScale=scale;}
  async _loadHi(){if(this.hiLoading||this.models.hi)return;this.hiLoading=true;let done;track(new Promise(r=>done=r));try{const g=await loadGLB(charPath(this.id,false));this.models.hi=this._make(g);if(this.wantHi)this._show('hi');}catch(e){console.warn('hi-res body failed',this.id,e&&e.message);}this.hiLoading=false;done();}
  // distance to camera -> which model shows. Full detail loads the first time you get close.
  lod(dist){if(!this.ready)return;this.wantHi=dist<LOD_NEAR;if(STREAMED&&!this.wantHi&&dist<CHAR_PREFETCH&&!this.models.hi)this._loadHi();if(this.wantHi){if(this.models.hi){if(this.activeKey!=='hi')this._show('hi');}else this._loadHi();}else if(this.activeKey!=='lod'&&dist>LOD_NEAR*1.25)this._show('lod');
    this.group.visible=dist<LOD_FAR_HIDE;}
  setPose(p,dt){if(!this.ready||!this.active)return;const s=this.state,m=this.active;const want=!!p.sit;
    this.gest=!p.moving&&!want&&s.phase==='stand'&&p.gesture&&p.gesture.w>0?p.gesture:null;if(!this.gest){this.group.position.y=0;this.group.rotation.y=0;}
    if(want&&s.phase==='stand'){s.phase='sitIn';this._play(m,CLIP.sitIn,{loop:false,fade:.15});s.hold=(this._clip(CLIP.sitIn)||{duration:1}).duration;}
    else if(!want&&(s.phase==='sit'||s.phase==='sitIn')){s.phase='sitOut';this._play(m,CLIP.sitOut,{loop:false,fade:.15});s.hold=(this._clip(CLIP.sitOut)||{duration:1}).duration;}
    if(s.phase==='sitIn'||s.phase==='sitOut'){s.hold-=dt;if(s.hold<=0)s.phase=s.phase==='sitIn'?'sit':'stand';else{this.models.lod&&this.models.lod.mixer.update(0);this._tick(m,dt);return;}}
    if(s.phase==='sit'){this._play(m,p.typing?CLIP.sitTalk:CLIP.sitIdle,{fade:.35});}
    else if(p.moving){const sp=p.speed||2.4;this._play(m,sp>5?CLIP.jog:(this.casual?CLIP.walkCasual:CLIP.walk),{fade:.25,scale:Math.max(.6,Math.min(1.6,sp/WALK_SPEED))});}
    else if(p.gesture&&p.gesture.clip&&CLIP[p.gesture.clip])this._play(m,CLIP[p.gesture.clip],{fade:.25,scale:p.gesture.clipScale||1});
    else if(p.talk)this._play(m,CLIP.talk,{fade:.3});
    else if(p.emote==='interact')this._play(m,CLIP.interact,{fade:.3});
    else if(p.emote==='dance')this._play(m,CLIP.dance,{fade:.3});
    else this._play(m,CLIP.idle,{fade:.35});
    this._tick(m,dt);}
}

// Replace a procedural figure from people.js with the photo-built body (the label and everything else on the group stays).
export async function upgradeFigure(fig,id,anims,opts){const b=new RiggedBody(id,anims,opts);await b.init();
  fig.children.forEach(c=>{if(c!==fig.userData.label)c.visible=false;});fig.add(b.group);
  const proc=fig.userData.setPose;fig.userData.rigged=b;fig.userData.setPoseProcedural=proc;fig.userData.setPose=(p,dt)=>b.setPose(p,dt);return b;}

const RES_DEF={muse1:{name:'Jackie',color:'#c9a0ff'},resident1:{name:'Resident 1',color:'#8fd4ff'},resident2:{name:'Resident 2',color:'#ffd9a8'},resident3:{name:'Resident 3',color:'#ff7fb8'},resident4:{name:'Resident 4',color:'#ffb3c9'}};
// what a resident says when he walks up (the 💬 Social menu is the same as everyone else's)
const resLines=n=>({hi:`Oh, hey! ${n==='Jackie'?"It's Jackie.":'Nice to see you out here.'} Beautiful day in the city.`,a:'Just out for a walk. The plaza by the tower is the place to be.',b:"Not today, but thanks for asking. Say hi next time you're passing."});
// City residents built from his unnamed photos: they live out in the world and wander on the same nav grid as the crowd.
export class Residents{
  constructor(scene,nav,anims,labelSprite,starts){this.nav=nav;this.list=[];this.scene=scene;this.labelSprite=labelSprite;this.anims=anims;this.R=Math.random;
    Object.keys(RES_DEF).forEach((id,i)=>{const st=starts[i]||[0,0];this.list.push({id,x:st[0],z:st[1],yaw:Math.random()*6,speed:1.2+Math.random()*.5,path:null,wait:Math.random()*3,body:null,name:RES_DEF[id].name,resident:true,mode:'city',role:'Lives in Empire City',lines:resLines(RES_DEF[id].name)});});}
  // Their light bodies load when the camera first comes within RES_LOAD (they walk and wear their label meanwhile, as before);
  // the one-file build (and eager stills) load them all here, as it always did.
  async init(){for(const p of this.list){const g=new THREE.Group();const s=this.labelSprite(p.name,RES_DEF[p.id].color,'',.5);s.position.y=2.1;g.add(s);this.scene.add(g);p.fig=g;
      if(!STREAMED||EAGER)await this._body(p);}return this;}
  _body(p){return p.loading||(p.loading=track((async()=>{const b=new RiggedBody(p.id,this.anims,{casual:true});await b.init();p.fig.add(b.group);p.body=b;})().catch(e=>console.warn('resident failed',p.id,e&&e.message))));}
  // Tapping one (owner, 2026-12-13: "the residents that walk by, I can't click on them"): nothing ever looked for them, the tap
  // code knew the office, the place actors, the laptop walkers and the crowd. Their bodies are skinned meshes (bounds = the bind
  // pose at the origin, so a mesh raycast misses them too); main.js pickWalker tests a body box where each one really is (p.y).
  // stand still (and face him) while he talks to one
  hold(p,s=40,face){p.path=null;p.wait=s;if(face)p.yaw=Math.atan2(face.x-p.x,face.z-p.z);}
  pickDest(p){for(let t=0;t<12;t++){const a=this.R()*6.28,r=10+this.R()*45;const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(this.nav.at(x,z)){const pa=this.nav.path(p.x,p.z,x,z);if(pa&&pa.length){p.path=pa;return;}}}p.wait=3;}
  update(dt,camera,groundY){for(const p of this.list){if(!p.fig)continue;
      if(p.path&&p.path.length){const t=p.path[0],dx=t[0]-p.x,dz=t[1]-p.z,d=Math.hypot(dx,dz);if(d<.35)p.path.shift();else{const s=p.speed*dt;p.x+=dx/d*Math.min(s,d);p.z+=dz/d*Math.min(s,d);p.yaw=Math.atan2(dx,dz);}}
      else{p.wait-=dt;if(p.wait<=0){p.wait=2+this.R()*5;this.pickDest(p);}}
      const moving=!!(p.path&&p.path.length);p.y=groundY(p.x,p.z);p.fig.position.set(p.x,p.y,p.z);p.fig.rotation.y=p.yaw;
      /* areas.js: a resident of another area keeps walking but isn't drawn, and its body doesn't load */ p.fig.visible=!this.areaOf||this.areaOf(p.x,p.z)===this.area;if(!p.fig.visible)continue;
      const d=camera.position.distanceTo(p.fig.position);if(!p.body){if(d<RES_LOAD)this._body(p);continue;}
      p.body.lod(d);p.body.setPose({moving,speed:p.speed,emote:(!moving&&p.wait>3.5&&!p.talkingTo)?'interact':null,talk:!moving&&!!p.talkingTo,gesture:moving?null:gesturePose(p.gesture)},dt);}}
}
