// Sims-style rigged people (tools/characters builds them from his photos with MakeHuman). Every body shares the
// 65-bone Quaternius skeleton, so one animation library (assets/models/officeWorker.glb) drives all of them.
// Two detail levels per person: full (close up) and a lighter copy (far away), swapped by camera distance.
import {plainMarks} from './plainMarks.js';
import {CIRCLE,HIM,inCircle} from './centre.js';import {full,waited} from './levels.js';import {Settle} from './settle.js';import {cullBody,onePass} from './bodyCull.js';
import {unturn} from './contact.js';import {Stance,stanceOf} from './stance.js';import {Gait,gaitOf} from './gait.js';import {standBody,walkBody} from './standBody.js';
import {BASES} from './simSpec.js';
import {makeWalkStyle,styleOf} from './walkStyle.js';
import {shareTextures} from './matCache.js';
import * as THREE from 'three';
import {gltfLoader} from './gltf.js';
import {clone as cloneSkel} from 'three/examples/jsm/utils/SkeletonUtils.js';
// The same relaxed stand the app uses (arm joints fitted to each body; straight legs and arms at the sides on the standing clips).
import {makeRelaxedStand,seatedAmount} from '../../../src/screens/command/relaxedStand.js';
import {Face,faceMeshes,applyFace} from './face.js';
import {fetchBuf,track,STREAMED,EAGER} from './stream.js';
import {armDirs,gesturePose} from './gestures.js';
import {ACTS,setLibrary,clipNamed,upperOf,lowerOf,withAct} from './anim.js';
// The full-detail copies carry normal + roughness maps (tools/characters/pbr_upgrade.py; a 2048 px skin normal map each).
import {prepareDetailMaterials,releaseDetailTextures,setDetailMaps,makeDetailBudget} from '../../../src/screens/command/characterMaterials.js';

// photo-built people who stand the new way on their own model (standBody.js); A.R.A. first (owner, 2026-12-26: "give me her with the new stance")
const STAND={ara:['poised','f']};
export const CHAR_IDS=['haven','ara','selene','muse1','stephanie','aisha','resident1','resident2','resident3','resident4','elisa','dina','deandre','dino','atlas'];
export const ANIM_PATH='../../assets/models/officeWorker.glb';
// Create-A-Empire SIMs are cut and re-dressed from A.R.A.'s first body (its clothes and hair names, its skin picture): she has a new one
// of her own since 2026-12-18, theirs stays as sim_ara.glb
export const simPath=(id,lod)=>charPath(id==='ara'?'sim_ara':id,lod);
export const charPath=(id,lod)=>`../../assets/models/characters/${id}${lod?'_lod':''}.glb`;
// Everybody inside the one circle (centre.js) wears their full-detail body with its relief maps; outside it the light one, and the full one is out of memory.
const nowMs=()=>(typeof performance!=='undefined'?performance.now():Date.now());
const budget=makeDetailBudget(Infinity,{now:nowMs});
const hiShown=new Set();   // bodies whose full-detail copy is on screen, to know when a shared texture is still in use
const sharedInUse=(b,maps)=>{const t=nowMs();for(const o of [...hiShown]){if(t-(o.lastSeen||0)>2000){hiShown.delete(o);continue;}   // its place hidden: not drawn
  if(o!==b&&o.id===b.id&&(!maps||budget.has(o)))return true;}return false;};
export const hiCount=()=>budget.holders.size;
export const hiShownCount=()=>hiShown.size;

const cache=new Map();
export async function loadGLB(path){
  if(cache.has(path))return cache.get(path);
  const p=(async()=>{const buf=await fetchBuf(path);
    const g=await new Promise((res,rej)=>gltfLoader().parse(buf,'',res,rej));plainMarks(g.scene,path);shareTextures(g.scene);return g;})();
  cache.set(path,p);p.catch(()=>cache.delete(path));return p;
}
// Who still wears a model file: the last body built from it gone, the file's shapes leave too (owner, 2026-12-27: "Nothing should be in memeory unless im there"). Read in again when needed.
const users=new Map(),FREED=new WeakSet();
export const holdGLB=(m,...paths)=>{m.files=paths;for(const p of paths)users.set(p,(users.get(p)||0)+1);return m;};
export function dropGLB(m){for(const p of m&&m.files||[]){const n=users.get(p)-1;if(n>0){users.set(p,n);continue;}users.delete(p);const g=cache.get(p);cache.delete(p);if(g)g.then(g=>{if(FREED.has(g))return;FREED.add(g);g.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();for(const t of [].concat(o.material||[]))t.dispose();});}).catch(()=>{});}if(m)m.files=null;}
// The animation library is authored on the mannequin, whose armature carries a x100 scale: its position keys are in
// 1/100 m. Our bodies are in metres, so the position keys are multiplied by 100 (rotations are unit-free).
export const fixPos=c=>{const n=c.clone();n.tracks.forEach(t=>{if(t.name.endsWith('.position')){t.values=Float32Array.from(t.values,v=>v*100);}});return n;};
// The social and everyday acts (anim.js; pack-social-anims.mjs): the same convention, so they load the same way. If they can't
// load, the walking / sitting / talking clips still do (the acts then simply don't play) and the reason is logged.
export const BACK_PATH='../../assets/models/walkBack.glb';
export const SOCIAL_PATH='../../assets/models/socialAnims.glb';
export const loadAnims=async()=>{let base=(await loadGLB(ANIM_PATH)).animations.map(fixPos),social=[];
  try{const g=await loadGLB(SOCIAL_PATH);social=g.animations.map(fixPos);
    // the first library's own swim clips stand on a floor (a metre too high); the pack's lie in the water, so those are the ones used
    base=base.filter(c=>!/Swim_/.test(c.name)||!social.some(s=>s.name===c.name));setLibrary({clips:[...base,...social],skeleton:g.scene});}
  catch(e){console.warn('social animations failed',e&&e.message);}
  // stepping back (S on the keyboard): one clip of its own (pack-walk-back.mjs), so the fight library isn't loaded for it
  try{social.push(...(await loadGLB(BACK_PATH)).animations.map(fixPos));}catch(e){console.warn('walk-back clip failed',e&&e.message);}
  return [...base,...social];};

export const CLIP={back:'Walk_Bwd_Loop',walk:'Walk_Formal_Loop',walkCasual:'Walk_Loop',jog:'Jog_Fwd_Loop',idle:'Idle_Loop',talk:'Idle_Talking_Loop',
  sitIdle:'Sitting_Idle_Loop',sitTalk:'Sitting_Talking_Loop',sitIn:'Sitting_Enter',sitOut:'Sitting_Exit',interact:'Interact',dance:'Dance_Loop',punch:'Punch_Cross',hit:'Hit_Chest',hitHead:'Hit_Head',kneel:'Fixing_Kneeling'};
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_v=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3(),_ax=new THREE.Vector3(),_I=new THREE.Quaternion();
// world rotation r laid onto one bone (the rest of the chain follows)
function turnWorld(b,r){b.getWorldQuaternion(_q2);_q2.premultiply(r);b.parent.getWorldQuaternion(_q3).invert();b.quaternion.copy(_q3.multiply(_q2));b.updateMatrixWorld(true);}
// point a bone at a world direction (towards its child), by weight w
function aimBone(b,c,dir,w){if(!b||!c)return;b.getWorldPosition(_v);c.getWorldPosition(_v2);_v2.sub(_v);if(_v2.lengthSq()<1e-10)return;_v2.normalize();_q.setFromUnitVectors(_v2,dir);_q.slerp(_I,1-w);turnWorld(b,_q);}
const WALK_SPEED=1.6;
// The sit clip steps back as it sits: the hips end 0.33 m behind where the person stood. Everyone in the game is placed at the MIDDLE of
// their seat, so the body comes forward as it sits and the hips land on it, a hand's width in front of the backrest.
const SIT_FWD=.27;

// One Sims-style person. Same interface as people.js makeFigure (group + userData.setPose) so offices / city code keeps working.
export const mine={fig:null};   // whoever he plays is always worked out in full
let URO=0;   // so they don't all move on the same picture
// Full bodies come one at a time, the nearest to him first: three of them read in the same second was 18 MB of files and several times that unpacked at once (the office, 2026-12-28).
// Everybody asks on every picture, so whoever is still nearest when the last one is there goes next
const waitHi=new Map();let hiNow=null;
function myTurn(b,dist){if(b.hiLoading)return false;const t=nowMs();waitHi.set(b,[dist,t]);if(hiNow&&hiNow.hiLoading)return false;for(const [o,[d,at]] of waitHi){if(o.dead||t-at>600)waitHi.delete(o);else if(o!==b&&d<dist)return false;}waitHi.delete(b);hiNow=b;return true;}
export class RiggedBody{
  constructor(id,anims,opts={}){this.id=id;this.anims=anims;this.group=new THREE.Group();this.casual=!!opts.casual;
    this.models={};this.active=null;this.state={sit:false,phase:'stand',clip:null,hold:0};this.wantHi=false;this.hiLoading=false;this.ready=false;this.face=new Face();}
  async init(){this.models.lod=await this._load(true);this._show('lod');this.ready=true;return this;}
  // one detail level of this body (lod: the light copy). simBody.js overrides it to build a Create-A-Empire SIM on the same rig.
  async _load(lod){const p=charPath(this.id,lod),g=await loadGLB(p);if(!lod)this._detail(g,this.id);return holdGLB(this._make(g),p);}
  // the full-detail copy's normal + roughness maps set up (characterMaterials.js); a GLB built without them is named, never fatal
  _detail(g,id){try{const got=prepareDetailMaterials(g.scene,{anisotropy:THREE.Texture.DEFAULT_ANISOTROPY});if(!got.normal)console.warn('hi-res body has no normal maps',id);}catch(e){console.warn('detail materials failed',id,e&&e.message);}}
  _make(gltf){const m=this._wrap(cloneSkel(gltf.scene)),S=STAND[this.id];if(S)m.stand=standBody(m.root,S[1]);return m;}
  // after(root): runs once the relaxed stand has measured the bind pose (a sim's proportions go on there, simBody.js)
  _wrap(root,after){root.traverse(o=>{if(o.isMesh||o.isSkinnedMesh){cullBody(o);o.castShadow=!/eyelash|eyebrow|low-poly|teeth|tongue|^fuzz$/i.test(o.name);/* fuzz: its 24 layers cast the very same shadow as the skin under them, 187,000 triangles for nothing (2026-12-28) */
      const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map)m.map.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;if(m.alphaTest>0||m.transparent){m.side=THREE.DoubleSide;if(/eyelash|eyebrow/i.test(o.name))onePass(m);}
        // hair is solid strands with cut edges, not glass: drawn see-through, its locks came out in the wrong order (back over front)
        if(m.transparent&&/^hair/i.test(m.name)){m.transparent=false;m.depthWrite=true;m.alphaTest=.4;m.alphaToCoverage=true;m.needsUpdate=true;}});}});
    let relax=null;try{relax=makeRelaxedStand(root);}catch(e){console.warn('relaxed stand failed',this.id,e&&e.message);}   // bind pose: before any clip
    if(after)after(root);
    const mixer=new THREE.AnimationMixer(root);return{root,mixer,actions:{},cur:null,relax,faces:faceMeshes(root)};}
  // Advance one model: rest the bones the stand touches, run the clips, then lay the stand over them by how much a standing clip shows.
  // The life sim's look on top of the clips (owner, 2026-12-13): a child's bigger head (one uniform scale on the head bone, never
  // per axis) and a pregnancy bump (a soft shape in the top's own material that follows the lower spine). 0 / 1 = as built.
  setLook(o={}){this.look={head:Math.max(.8,Math.min(1.5,+o.head||1)),belly:Math.max(0,Math.min(1,+o.belly||0))};}
  _look(m){const L=this.look;if(!L)return;
    if(m.head===undefined){m.head=null;m.spine=null;m.root.traverse(o=>{if(!o.isBone)return;const n=o.name.toLowerCase();if(!m.head&&/(^|[_:|])head$/.test(n))m.head=o;if(!m.spine&&/spine_?0?2$/.test(n))m.spine=o;});
      if(!m.spine)m.root.traverse(o=>{if(!m.spine&&o.isBone&&/spine/i.test(o.name))m.spine=o;});}
    if(m.head)m.head.scale.setScalar(L.head);
    if(L.belly>0&&m.spine){if(!m.bump){let mat=null,skin=null;m.root.traverse(o=>{if(!o.isSkinnedMesh&&!o.isMesh)return;const n=(o.name+' '+(o.material&&o.material.name||'')).toLowerCase();if(!mat&&/shirt|top|dress|sweater|blouse|tank|hoodie|jacket|gown/.test(n))mat=o.material;if(!skin&&/body|skin/.test(n))skin=o.material;});
        const src=Array.isArray(mat||skin)?(mat||skin)[0]:(mat||skin);const mm=src?src.clone():new THREE.MeshStandardMaterial({color:0x6a4a3a,roughness:.8});mm.side=THREE.FrontSide;
        m.bump=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),mm);m.bump.name='pregnancy-bump';m.bump.castShadow=true;m.root.add(m.bump);}
      // the spine bone's place in the body's own space, then forward (+z, the way every body faces) by the bump's size
      const v=new THREE.Vector3();m.spine.getWorldPosition(v);m.root.worldToLocal(v);const b=L.belly,r=.07+.09*b;
      m.bump.visible=true;m.bump.position.set(v.x,v.y-.12,v.z+.02+r*.55);m.bump.scale.set(r*1.05,r*1.1,r);}
    else if(m.bump)m.bump.visible=false;}
  _tick(m,dt){this._tick0(m,dt);this._look(m);const w=this.face.step(dt,this.faceOpts);if(m.faces)applyFace(m.faces,w);}
  // what the mouth says (face.js): the words of a line, or a real voice while it plays
  say(text){this.face.say(text);}
  voice(on,level){this.face.voice(on,level);}
  _tick0(m,dt){unturn(m);if(m.gait)m.gait.reset();if(m.stance)m.stance.reset();if(m.style)m.style.reset();if(m.relax)m.relax.reset();m.mixer.update(dt);if(!m.relax)return;m.relax.keep(m.mixer);
    const w=n=>{const c=this._clip(n),a=c&&m.mixer.existingAction(c);return a&&a.isRunning()?a.getEffectiveWeight():0;};
    const idle=w(CLIP.idle),talk=w(CLIP.talk);m.relax.apply(Math.min(1,idle+talk),Math.min(1,idle+talk*.4));
    m.relax.walk(Math.min(1,w(CLIP.walk)+w(CLIP.walkCasual)+w(CLIP.back)));   // arms hang and swing against the legs
    const gw=Math.min(1,w(CLIP.walk)+w(CLIP.walkCasual));if(gw>.002&&m.walker===undefined)try{m.walker=m.human||m.stand||walkBody(m.root,(BASES[this.id]||{}).sex||'f');}catch(e){m.walker=null;console.warn('walk failed',this.id,e&&e.message);}const own=gw>.002&&m.walker,st=m.human||m.stand;   // the people whose walk is worked out on their own body (gait.js)
    const wk=own?null:styleOf(this.spec&&this.spec.who,this.outfit,this.spec&&this.spec.child),lift=wk?((m.style===undefined?m.style=makeWalkStyle(m.root):m.style)||{apply:()=>0}).apply(wk,Math.min(1,w(CLIP.walk)+w(CLIP.walkCasual))):0;   // their own walk (walkStyle.js)
    const act=n=>{const c=this._clip(n);return c&&m.mixer.existingAction(c);};
    const seated=seatedAmount({sitIdle:act(CLIP.sitIdle),sitTalk:act(CLIP.sitTalk),sitIn:act(CLIP.sitIn),sitOut:act(CLIP.sitOut)});
    m.relax.sit(seated);m.relax.lift((1-seated)*(1-Math.min(1,w('Swim_Fwd_Loop')+w('Swim_Idle_Loop'))));m.root.position.set(0,lift,SIT_FWD*seated);if(st)this._stand(m,dt,Math.min(1,idle/Math.max(.001,1-gw)),Math.min(1,talk/Math.max(.001,1-gw)));if(own){if(!m.gait)m.gait=new Gait(own,(this.spec&&this.spec.id)||this.id);m.gait.step(gw,dt,this.pace,gaitOf(this.spec&&this.spec.who,this.outfit,this.spec&&this.spec.child));}if(this.gest)this._gesture(m,this.gest);this._attend(m,dt,seated);}
  // standing about: their own way of standing (stance.js), worked out on their own body; talking, the hands go back to the talking clip
  _stand(m,dt,idle,talk){const w=Math.min(1,idle+talk),sp=this.spec||{},h=m.human||m.stand,cl=h.look.clothes||{};if(w<.002)return;if(!m.stance)m.stance=new Stance(h,sp.id||this.id);
    m.stance.apply(w,Math.min(1,idle+talk*.3),dt,{freeze:!!this.poseNow,stance:this.poseNow||(m.stand?STAND[this.id][0]:stanceOf(sp.who,sp.id||this.id,h.look.sex,!!(cl.bottom||cl.full),this.outfit)),still:this.stillStand||!!this.poseNow});}
  // seated and spoken to: the head comes up from the desk to the person in front (the sitting clips look down at the work)
  _attend(m,dt,seated){const want=this.faceOpts&&this.faceOpts.near?seated:0;this.att=(this.att||0)+(want-(this.att||0))*(1-Math.exp(-dt*4));if(this.att<.01)return;
    if(!m.hb){m.hb=[m.root.getObjectByName('neck_01'),m.root.getObjectByName('Head')];}
    m.root.updateMatrixWorld(true);_ax.set(1,0,0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));const ax=_ax.clone();
    for(const b of m.hb)if(b)turnWorld(b,_q.setFromAxisAngle(ax,-.17*this.att));}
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
  _clip(name){const A=this.anims,L=A._by&&A._n===A.length?A._by:(A._n=A.length,A._by=new Map());let c=L.get(name);if(c===undefined)L.set(name,c=THREE.AnimationClip.findByName(A,'Armature|'+name));return c;}   // asked for ten times a person a picture
  _play(m,name,{loop=true,fade=.3,time=0,scale=1}={}){if(!m)return;if(m.curName===name&&m.curLoop===loop){m.cur.timeScale=scale;return;}
    const clip=this._clip(name);if(!clip)return;const a=m.mixer.clipAction(clip);a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.clampWhenFinished=!loop;a.timeScale=scale;a.time=time;
    if(m.cur&&fade>0){a.fadeIn(fade).play();m.cur.fadeOut(fade);}else{if(m.cur)m.cur.stop();a.play();}m.cur=a;m.curName=name;m.curLoop=loop;m.curScale=scale;}
  // per-model clones a subclass made (simBody.js: its own materials and fitted layers); the shared GLB stays in the cache
  _free(m){dropGLB(m);}
  dispose(){this.dead=true;try{this._dropHi();}catch(e){}for(const k of Object.keys(this.models)){const m=this.models[k];try{m.mixer.stopAllAction();}catch(e){}this._free(m);}this.models={};this.active=null;this.ready=false;if(this.group.parent)this.group.parent.remove(this.group);}
  async _loadHi(){if(this.hiLoading||this.models.hi)return;this.hiLoading=true;let done;track(new Promise(r=>done=r));try{const m=await full(()=>this.dead?Infinity:this.lastDist,()=>this._load(false));if(m){if(this.dead)this._free(m);else{this.models.hi=m;if(this.wantHi)this._show('hi');}}}catch(e){console.warn('hi-res body failed',this.id,e&&e.message);}this.hiLoading=false;done();}
  // metres from him -> which model shows
  lod(dist){if(!this.ready)return;this.lastDist=dist;this.lastSeen=nowMs();this.group.visible=true;if(this.lodOnly){this.wantHi=false;return;}this.wantHi=inCircle(dist,this.wantHi);waited(this,this.wantHi,this.activeKey==='hi','person',this.id);
    if(this.wantHi){this.gone=0;if(this.models.hi){if(this.activeKey!=='hi')this._show('hi');}else if(myTurn(this,dist))this._loadHi();}
    else if(this.models.hi&&!this.hiLoading){if(!this.gone)this.gone=this.lastSeen;else if(this.lastSeen-this.gone>3000){this.gone=0;this._dropHi();const h=this.models.hi;if(h&&this.activeKey!=='hi'){delete this.models.hi;try{h.mixer.stopAllAction();}catch(e){}this._free(h);}}}
    if(this.activeKey==='hi'){hiShown.add(this);this._maps(budget.claim(this,h=>h._maps(false)));}else{hiShown.delete(this);budget.release(this);}}
  // relief maps on / off for this body only; off frees their GPU copies unless another body of the same person still wears them
  _maps(on){const m=this.models.hi;if(!m)return;try{const off=setDetailMaps(m.root,on);if(!on)budget.release(this);
      if(off.length&&!sharedInUse(this,true))off.forEach(t=>t.dispose());}catch(e){console.warn('detail maps failed',this.id,e&&e.message);}}
  // back to the light copy: maps and slot given up, full-detail textures freed on the GPU (three uploads them again if it comes back)
  _dropHi(){this._maps(false);budget.release(this);hiShown.delete(this);if(this.activeKey==='hi'&&this.models.lod)this._show('lod');
    if(this.models.hi&&!sharedInUse(this,false)){try{releaseDetailTextures(this.models.hi.root);}catch(e){console.warn('release detail textures failed',this.id,e&&e.message);}}}
  // an act (anim.js): its clip on this body's own skeleton; `upper` acts lay one clip's arms over the other's legs
  _act(m,key,n,dt){const spec=ACTS[key];if(m.actN!==n||m.actKey!==key){m.actN=n;m.actKey=key;
      let base=clipNamed(this.anims,spec.clip);if(!base){this._play(m,CLIP.idle,{fade:.3});this._tick(m,dt);return;}
      if(m.upperA){m.upperA.fadeOut(.2);m.upperA=null;}
      if(spec.upper){base=lowerOf(base);const u=upperOf(clipNamed(this.anims,spec.upper));if(u){const a=m.mixer.clipAction(u);a.reset();a.setLoop(spec.hold?THREE.LoopOnce:THREE.LoopRepeat,spec.hold?1:Infinity);a.clampWhenFinished=true;a.fadeIn(.25).play();m.upperA=a;}}
      const a=m.mixer.clipAction(base);a.reset();a.setLoop(spec.loop?THREE.LoopRepeat:THREE.LoopOnce,spec.loop?Infinity:1);a.clampWhenFinished=true;a.timeScale=1;
      if(m.cur&&m.cur!==a){a.fadeIn(.25).play();m.cur.fadeOut(.25);}else a.play();m.cur=a;m.curName='act:'+key;m.curLoop=!!spec.loop;m.curScale=1;}
    this._tick(m,dt);}
  // somebody far off, or in a place that isn't drawn, moves their limbs less often, by as much as it adds up to (they still travel every picture): past 18 m every other picture, past 40 every
  // third, past 60 or unseen every eighth. A change of what they do shows at once. (2026-12-26, "its still laggy": everybody's walk was worked out in full, the office 70 m up included)
  _wait(p,dt){const d=this.lastDist,k=(p.moving?1:0)+(p.sit?2:0)+(p.talk?4:0)+(p.act||'')+(p.emote||'')+(p.gesture?'g':'');this._owe=(this._owe||0)+dt;let on=true;for(let q=this.group;q;q=q.parent){if(q===mine.fig){const t=this._owe;this._owe=0;this._slow=false;return Math.min(t,.5);}if(!q.visible)on=false;}
    const n=this.activeKey==='hi'&&on||d===undefined&&on?1:!on||d>60?8:d>40?3:d>18?2:1;this._nth=(this._nth===undefined?(URO=(URO+1)%8):this._nth)+1;if(n>1&&k===this._did&&this._nth%n){this._hold(false);return -1;}this._did=k;this._slow=n>1;const t=Math.min(this._owe,.5);this._owe=0;return t;}
  // what is laid over a pose afterwards (a hand on a bar, a lean) goes on fresh every picture: while they wait, the pose under it is put back first
  _hold(keep){const m=this.active;if(!m||!m.root)return;if(!m.held){if(!keep)return;m.held=[];m.root.traverse(o=>{if(o.isBone)m.held.push([o,o.quaternion.clone(),o.position.clone(),o.scale.clone()]);});return;}
    for(const [o,q,v,s] of m.held)if(keep){q.copy(o.quaternion);v.copy(o.position);s.copy(o.scale);}else{o.quaternion.copy(q);o.position.copy(v);o.scale.copy(s);}}
  setPose(p,dt){if(!this.ready||!this.active)return;dt=this._wait(p,dt);if(dt<0)return;const o=this._came(p,dt);this._pose(o&&o.w&&!p.moving&&!p.sit&&!p.act?{...p,moving:true,speed:Math.max(1.1,Math.min(3,o.v)),gesture:null}:p,dt);this._bring(o);if(this._slow)this._hold(true);}
  // put somewhere in one go (a seat, a bed, back on his feet beside it): the body is brought there (settle.js)
  _came(p,dt){const f=this.group.parent;if(!f||!f.isObject3D||f.isScene)return null;const e=f.position;return (this.came||(this.came=new Settle())).step({x:e.x,y:e.y,z:e.z,yaw:f.rotation.y,seen:f.visible,key:f.uuid,placed:!!f.userData.placed},dt,!!p.moving,p.speed||2.4);}
  _bring(o){const r=this.active&&this.active.root,f=this.group.parent;if(!r)return;if(!o){if(this.off){this.off=false;r.rotation.y=0;}return;}this.off=true;const c=Math.cos(f.rotation.y),n=Math.sin(f.rotation.y),k=1/(f.scale.x*this.group.scale.x||1);r.position.x+=(o.x*c-o.z*n)*k;r.position.z+=(o.x*n+o.z*c)*k;r.position.y+=o.y*k;r.rotation.y=o.yaw;}
  _pose(p,dt){const s=this.state,m=this.active;this.faceOpts={near:!!p.talk,smile:p.emote==='dance'?.8:0};
    if(p.act&&ACTS[p.act]&&(s.phase==='stand')){this._act(m,p.act,p.actN||0,dt);return;}
    if(p.sitAct&&ACTS[p.sitAct]&&p.sit&&s.phase==='sit'){this._act(m,p.sitAct,p.actN||0,dt);return;}   // eating at the table: his arms eat, he stays sat
    if(m.upperA){m.upperA.fadeOut(.25);m.upperA=null;}if(m.actKey){m.actKey=null;m.actN=null;}
    const want=!!p.sit;
    this.gest=!p.moving&&!want&&s.phase==='stand'&&p.gesture&&p.gesture.w>0?p.gesture:p.hold&&!want&&s.phase==='stand'?p.hold:null;   // hold: something carried, standing or walking
    if(!this.gest){this.group.position.y=0;this.group.rotation.y=0;}
    if(want&&s.phase==='stand'){s.phase='sitIn';this._play(m,CLIP.sitIn,{loop:false,fade:.15});s.hold=(this._clip(CLIP.sitIn)||{duration:1}).duration;}
    else if(!want&&(s.phase==='sit'||s.phase==='sitIn')){s.phase='sitOut';this._play(m,CLIP.sitOut,{loop:false,fade:.15});s.hold=(this._clip(CLIP.sitOut)||{duration:1}).duration;}
    if(s.phase==='sitIn'||s.phase==='sitOut'){s.hold-=dt;if(s.hold<=0)s.phase=s.phase==='sitIn'?'sit':'stand';else{this.models.lod&&this.models.lod.mixer.update(0);this._tick(m,dt);return;}}
    if(s.phase==='sit'){this._play(m,p.typing?CLIP.sitTalk:CLIP.sitIdle,{fade:.35});}
    else if(p.moving&&p.back){const own=!!this._clip(CLIP.back);this._play(m,own?CLIP.back:CLIP.walk,{fade:.22,scale:(own?1:-1)*Math.max(.7,Math.min(1.7,(p.speed||2)/1.25))});}
    else if(p.moving){const sp=p.speed||2.4;this.pace=sp;this._play(m,sp>5?CLIP.jog:(this.casual?CLIP.walkCasual:CLIP.walk),{fade:.25,scale:Math.max(.6,Math.min(1.6,sp/WALK_SPEED*(sp>5?1:Math.max(.82,Math.min(1.25,(styleOf(this.spec&&this.spec.who,this.outfit,this.spec&&this.spec.child)||{pace:1}).pace)))))});}
    else if(p.gesture&&p.gesture.clip&&CLIP[p.gesture.clip])this._play(m,CLIP[p.gesture.clip],{fade:.25,scale:p.gesture.clipScale||1});
    else if(p.talk)this._play(m,CLIP.talk,{fade:.3});
    else if(p.emote==='interact')this._play(m,CLIP.interact,{fade:.3});
    else if(p.emote==='dance')this._play(m,CLIP.dance,{fade:.3});
    else this._play(m,CLIP.idle,{fade:.35});
    this._tick(m,dt);}
}

// Replace a procedural figure from people.js with the photo-built body (the label and everything else on the group stays).
// somebody whose own body is one of the new people (crewLook.js): id -> (anims,opts) => body. If it can't be built the photo body stands in, and the reason is logged
export const OWN_BODY=new Map();
export async function upgradeFigure(fig,id,anims,opts){let b=OWN_BODY.has(id)?OWN_BODY.get(id)(anims,opts):null;if(b)try{await b.init();}catch(e){console.warn('own body failed',id,e&&e.message);b=null;}
  if(!b){b=new RiggedBody(id,anims,opts);await b.init();}return attachBody(fig,b);}
// any built body (a photo body or a Create-A-SIM one) on a figure: the figure's own pieces hide, its poses drive the body
export function attachBody(fig,b){
  fig.children.forEach(c=>{if(c!==fig.userData.label)c.visible=false;});fig.add(b.group);
  const proc=fig.userData.setPose;fig.userData.rigged=b;fig.userData.setPoseProcedural=proc;fig.userData.setPose=(p,dt)=>b.setPose(withAct(fig,p),dt);return b;}

// gender: the phone's Contacts and their texts need it (cityTexts.js refuses a person with none). All five bodies are women:
// assets/models/characters/resident1-4.glb are all built on the 'young_lightskinned_female' skin, Jackie is muse1 (f).
const RES_DEF={muse1:{name:'Jackie',color:'#c9a0ff',gender:'female',role:'Model at The Studio',lines:{hi:"Hey, it's Jackie. I just walked out of a shoot at The Studio.",a:'I model over at The Studio, across from the tower. Lights, wardrobe, forty looks before lunch.',b:"Come by The Studio when we're shooting. I'll save you a seat behind the camera."}},resident1:{name:'Resident 1',color:'#8fd4ff',gender:'female'},resident2:{name:'Resident 2',color:'#ffd9a8',gender:'female'},resident3:{name:'Resident 3',color:'#ff7fb8',gender:'female'},resident4:{name:'Resident 4',color:'#ffb3c9',gender:'female'}};
// what a resident says when he walks up (the 💬 Social menu is the same as everyone else's)
const resLines=()=>({hi:'Oh, hey! Nice to see you out here. Beautiful day in the city.',a:'Just out for a walk. The plaza by the tower is the place to be.',b:"Not today, but thanks for asking. Say hi next time you're passing."});
// City residents built from his unnamed photos: they live out in the world and wander on the same nav grid as the crowd.
export class Residents{
  constructor(scene,nav,anims,labelSprite,starts){this.nav=nav;this.list=[];this.scene=scene;this.labelSprite=labelSprite;this.anims=anims;this.R=Math.random;
    Object.keys(RES_DEF).forEach((id,i)=>{const st=starts[i]||[0,0];this.list.push({id,x:st[0],z:st[1],yaw:Math.random()*6,speed:1.2+Math.random()*.5,path:null,wait:Math.random()*3,body:null,name:RES_DEF[id].name,gender:RES_DEF[id].gender,resident:true,mode:'city',role:RES_DEF[id].role||'Lives in Empire City',lines:RES_DEF[id].lines||resLines()});});}
  // Their light bodies load when his area is drawn (they walk and wear their label meanwhile, as before);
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
      const hurt=p.downT>0||p.fly||p.gone>0;if(hurt)p.path=null;   // knocked down / thrown / in the ambulance (health.js): no walking
      if(hurt){}else if(p.path&&p.path.length){const t=p.path[0],dx=t[0]-p.x,dz=t[1]-p.z,d=Math.hypot(dx,dz);if(d<.35)p.path.shift();else{const s=p.speed*dt;p.x+=dx/d*Math.min(s,d);p.z+=dz/d*Math.min(s,d);p.yaw=Math.atan2(dx,dz);}}
      else{p.wait-=dt;if(p.wait<=0){p.wait=2+this.R()*5;this.pickDest(p);}}
      const moving=!!(p.path&&p.path.length);p.y=groundY(p.x,p.z);p.fig.position.set(p.x,p.y,p.z);p.fig.rotation.y=p.yaw;
      /* areas.js: a resident of another area keeps walking but isn't drawn, and its body doesn't load */ p.fig.visible=(!this.areaOf||this.areaOf(p.x,p.z)===this.area)&&!(p.gone>0);if(!p.fig.visible)continue;
      const d=HIM.distanceTo(p.fig.position);if(!p.body){this._body(p);continue;}
      p.body.lod(d);p.body.setPose(withAct(p.fig,{moving,speed:p.speed,emote:(!moving&&p.wait>3.5&&!p.talkingTo)?'interact':null,talk:!moving&&!!p.talkingTo,gesture:moving?null:gesturePose(p.gesture)}),dt);}}
}
