// Create-A-Empire SIM bodies (owner, 2026-12-14 / 12-16): a sim is one of the photo-built bodies (rigged.js) changed by his spec
// (simSpec.js). It IS a RiggedBody: same 65-bone rig, same animation library, same relaxed stand, the same full-detail copy up
// close and light copy at distance, swapped by the same lod() — so it never looks simpler than any other character.
// Each detail level is built from that level's own files: the base body, plus the bodies it borrows a face, hair or layers from.
// Materials (and pushed-out layers) are cloned per sim, so tinting one never recolours A.R.A. in the office or another sim.
import * as THREE from 'three';
import {clone as cloneSkel} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {ready} from './simTex.js';
import {CLIP,RiggedBody,loadGLB,simPath,LOD_NEAR,LOD_FAR_HIDE,RES_LOAD} from './rigged.js';
import {normalizeSpec,boneScales,figureScale,SHAPE_SLIDERS} from './simSpec.js';
import {shapeRoot} from './simShape.js';
import {human,slow,tempo} from './human.js';import {Stance} from './stance.js';import {dressed} from './simLook.js';

const isHair=n=>/^hair_/i.test(n),isBrow=n=>/^eyebrows_/i.test(n),isEyes=n=>/^eyes_/i.test(n);
const isCloth=n=>/^clothes_/i.test(n);
// the meshes a body carries, by node name (a node with several primitives is a group of skinned meshes)
function meshesNamed(root,name){const out=[];const n=root.getObjectByName(name);if(!n)return out;n.traverse(o=>{if(o.isSkinnedMesh)out.push(o);});return out;}
export function garmentsOf(gltfScene){const out=[];gltfScene.traverse(o=>{if(o.isSkinnedMesh||o.isMesh){const n=nodeName(o);if(isCloth(n)&&!out.includes(n))out.push(n);}});return out;}
const nodeName=o=>{const own=o.name||'';if(/^(clothes_|hair_|eyes_|eyebrows_|eyelashes_|body$)/.test(own))return own;const p=o.parent;return p&&!p.isBone&&p.name&&p.name!=='Armature'?p.name:own;};

// ---- colour: a textured material is tinted by the ratio of the wanted colour to the texture's own average, so the photo detail
// (the baked face, hair strands, fabric) stays and the result averages to what he picked
const avgCache=new WeakMap();
function texAverage(tex){const img=tex&&tex.image;if(!img||!img.width)return null;if(avgCache.has(img))return avgCache.get(img);
  let out=null;try{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,32,32);
    const d=g.getImageData(0,0,32,32).data;let r=0,gg=0,b=0,n=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;r+=d[i];gg+=d[i+1];b+=d[i+2];n++;}
    if(n)out=new THREE.Color().setRGB(r/n/255,gg/n/255,b/n/255,THREE.SRGBColorSpace);}catch(e){out=null;}
  avgCache.set(img,out);return out;}
function tint(mat,hex){if(!mat||!mat.color)return;const want=new THREE.Color(hex);const ud=mat.userData;if(!ud.c0)ud.c0=mat.color.clone();
  const a=mat.map&&texAverage(mat.map);
  if(!a){mat.color.copy(want);return;}
  const k=(w,t)=>Math.max(.02,Math.min(40,w/Math.max(.004,t)));mat.color.setRGB(k(want.r,a.r),k(want.g,a.g),k(want.b,a.b));}
const untint=mat=>{if(mat&&mat.userData.c0)mat.color.copy(mat.userData.c0);};
// eyes: only the iris changes (the whites and the pupil keep their brightness): a recoloured copy of the eye texture
const eyeCache=new Map();
function eyeMap(src,hex){const key=src.uuid+hex;if(eyeCache.has(key))return eyeCache.get(key);const img=src.image;let t=null;
  try{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    const d=g.getImageData(0,0,c.width,c.height),p=d.data,w=new THREE.Color(hex);const wr=Math.round(Math.pow(w.r,1/2.2)*255),wg=Math.round(Math.pow(w.g,1/2.2)*255),wb=Math.round(Math.pow(w.b,1/2.2)*255),wl=(wr+wg+wb)/3||1;
    for(let i=0;i<p.length;i+=4){const r=p[i],gg=p[i+1],b=p[i+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),l=(r+gg+b)/3;
      if(l>200||mx-mn<12&&l>150||l<30)continue;   // whites, grey highlights and the pupil stay
      const s=Math.min(1.6,l/wl);p[i]=Math.min(255,wr*s);p[i+1]=Math.min(255,wg*s);p[i+2]=Math.min(255,wb*s);}
    g.putImageData(d,0,0);t=new THREE.CanvasTexture(c);t.colorSpace=src.colorSpace;t.flipY=src.flipY;t.wrapS=src.wrapS;t.wrapT=src.wrapT;t.anisotropy=src.anisotropy;}catch(e){t=null;}
  eyeCache.set(key,t);return t;}

// ---- a borrowed mesh (hair, a garment) from another body: same skeleton and bind pose (checked: identical inverse binds and joint
// order in every GLB), so it is bound to THIS body's bones with its own bind data
function borrow(srcMesh,targetRoot,fit){const byName={};targetRoot.traverse(o=>{if(o.isBone)byName[o.name]=o;});
  const bones=srcMesh.skeleton.bones.map(b=>byName[b.name]);if(bones.some(b=>!b))return null;
  let geo=srcMesh.geometry,own=false;
  if(fit>0){geo=geo.clone();own=true;if(!geo.attributes.normal)geo.computeVertexNormals();const p=geo.attributes.position,n=geo.attributes.normal;
    for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*fit,p.getY(i)+n.getY(i)*fit,p.getZ(i)+n.getZ(i)*fit);p.needsUpdate=true;geo.computeBoundingSphere();}
  const mat=Array.isArray(srcMesh.material)?srcMesh.material.map(m=>m.clone()):srcMesh.material.clone();
  const m=new THREE.SkinnedMesh(geo,mat);m.name=srcMesh.name;m.userData.ownGeo=own;m.bindMode=srcMesh.bindMode;
  m.position.copy(srcMesh.position);m.quaternion.copy(srcMesh.quaternion);m.scale.copy(srcMesh.scale);
  const arm=targetRoot.getObjectByName('Armature')||targetRoot;
  const holder=new THREE.Group();holder.name=nodeName(srcMesh);holder.userData.borrowed=true;holder.add(m);arm.add(holder);
  m.bind(new THREE.Skeleton(bones,srcMesh.skeleton.boneInverses.map(x=>x.clone())),srcMesh.bindMatrix.clone());return m;}

// ---- the sim's proportions, colours: safe to run again on a built model (sliders and colour pickers change them live)
export const meshKey=s=>JSON.stringify(SHAPE_SLIDERS.map(x=>s&&s.body&&s.body[x[0]]!=null?s.body[x[0]]:1));
const legsOf=s=>(s&&s.body&&Number.isFinite(s.body.legs)?s.body.legs:1);
export function applyShape(root,spec){root.updateMatrixWorld(true);
  const ud=root.userData;
  // back to the body as built, measure, then lay the sim's scales on
  if(ud.s0){for(const [n,s] of Object.entries(ud.s0)){const b=root.getObjectByName(n);if(b)b.scale.copy(s);}root.scale.copy(ud.rs0);root.position.y=ud.ry0;}
  else{ud.s0={};ud.rs0=root.scale.clone();ud.ry0=root.position.y;}
  for(const [n,f] of Object.entries(boneScales(spec))){const b=root.getObjectByName(n);if(!b)continue;if(!ud.s0[n])ud.s0[n]=b.scale.clone();
    const s0=ud.s0[n];if(Array.isArray(f))b.scale.set(s0.x*f[0],s0.y*f[1],s0.z*f[2]);else b.scale.set(s0.x*f,s0.y*f,s0.z*f);}
  const [fx,fy,fz]=figureScale(spec);root.scale.set(ud.rs0.x*fx,ud.rs0.y*fy,ud.rs0.z*fz);
  root.position.y=ud.ry0;
  applyColours(root,spec);}
export function applyColours(root,spec){const c=spec.colors||{},cl=spec.clothes||{};
  root.traverse(o=>{if(!o.isSkinnedMesh&&!o.isMesh)return;const n=nodeName(o),ms=Array.isArray(o.material)?o.material:[o.material];
    for(const m of ms){if(!m)continue;
      if(m.name==='skin'){c.skin?tint(m,c.skin):untint(m);}
      else if(isEyes(n)||m.name==='eyes'){if(!m.userData.map0)m.userData.map0=m.map;m.map=c.eyes&&m.userData.map0&&m.userData.map0.image?(eyeMap(m.userData.map0,c.eyes)||m.userData.map0):m.userData.map0;m.needsUpdate=true;}
      else if(isBrow(n)){c.brows||c.hair?tint(m,c.brows||c.hair):untint(m);}
      else if(isHair(n)){c.hair?tint(m,c.hair):untint(m);}
      else if(isCloth(n)){const lay=o.userData.layerColor;const want=lay||(cl[n]&&cl[n].color);want?tint(m,want):untint(m);}}
    if(isCloth(n)&&!o.userData.layer)o.visible=!(cl[n]&&cl[n].hidden);});}

// Build one detail level of a sim from the loaded GLBs (by body id). Pure three.js, no network: the tests run it directly.
export function buildSimRoot(spec,gl){const base=gl[spec.base];const root=cloneSkel(base.scene);root.name='sim:'+spec.id;
  const owned=[];
  root.traverse(o=>{if(o.isSkinnedMesh||o.isMesh){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();owned.push(o);}});
  // face: the other body's skin texture (its baked face) on this body
  if(spec.face!==spec.base&&gl[spec.face]){let skin=null,eyes=null;gl[spec.face].scene.traverse(o=>{if(!o.isSkinnedMesh)return;const ms=[].concat(o.material);for(const m of ms){if(m.name==='skin')skin=m;if(m.name==='eyes')eyes=m;}});
    root.traverse(o=>{if(!o.isSkinnedMesh)return;[].concat(o.material).forEach(m=>{if(m.name==='skin'&&skin){m.map=skin.map;m.color.copy(skin.color);m.needsUpdate=true;}if(m.name==='eyes'&&eyes&&eyes.map){m.map=eyes.map;m.needsUpdate=true;}});});}
  // hair
  if(spec.hair!==spec.base){const own=[];root.traverse(o=>{if(isHair(o.name)&&o!==root)own.push(o);});for(const o of own){if(o.parent&&!own.includes(o.parent))o.parent.remove(o);}
    if(spec.hair!=='none'&&gl[spec.hair]){gl[spec.hair].scene.traverse(o=>{if(o.isSkinnedMesh&&isHair(nodeName(o))){const m=borrow(o,root,0);if(m)owned.push(m);}});}}
  // layers from any body, each its own colour and push-out
  (spec.layers||[]).forEach((l,i)=>{const g=gl[l.from];if(!g)return;for(const s of meshesNamed(g.scene,l.mesh)){const m=borrow(s,root,l.fit||0);if(!m)continue;m.userData.layer=i+1;if(l.color)m.userData.layerColor=l.color;m.renderOrder=1+i;owned.push(m);}});
  // the flesh itself (simShape.js), on everything it now wears
  for(const m of shapeRoot(root,spec))if(!owned.includes(m))owned.push(m);
  root.userData.owned=owned;return root;}
export function freeSimRoot(root){for(const o of root.userData.owned||[]){[].concat(o.material).forEach(m=>m&&m.dispose());if(o.userData.ownGeo)o.geometry.dispose();}root.userData.owned=[];}
// every body this spec needs at one detail level
export const needs=spec=>[...new Set([spec.base,spec.face,spec.hair!=='none'?spec.hair:null,...(spec.layers||[]).map(l=>l.from)].filter(Boolean))];

// how high the clips carry the hips (the library's own skeleton)
const hipOf=anims=>{const A=anims||[],c=A.find(a=>/(^|\|)Idle_Loop$/.test(a.name))||A.find(a=>/(^|\|)(Sword_)?Idle$/.test(a.name)),t=c&&c.tracks.find(t=>/pelvis\.position/.test(t.name));if(!t)return .9;const v=t.values;return Math.max(Math.abs(v[0]),Math.abs(v[1]),Math.abs(v[2]));};
export class SimBody extends RiggedBody{
  constructor(spec,anims,opts={}){const s=normalizeSpec(spec);super(s.base,anims,opts);this.opts0=opts;this.spec=s;}
  // one of the new people (human.js): their own skeleton, skin and clothes, and the soft parts that follow through
  async _loadHuman(lod){const h=await human({...dressed(this.spec.look,this.spec.shape,this.outfit),adult:!this.spec.child},{detail:lod?0:1,gentle:!!this.opts0.gentle});await ready(h.root);const m=this._wrap(h.root);m.human=h;if(this.opts0.gentle||tempo.easy)await slow(new Stance(h,0).measureG());const p0=this._refHip||(this._refHip=hipOf(this.anims)),pel=h.B.pelvis,up=m.mixer.update.bind(m.mixer),raw=pel.position.clone().multiplyScalar(p0/h.hip);
    // the clip's own hips are kept apart: a mixer leaves the bone alone while its value stands still, so the last scaled place must never be scaled again (2026-12-26: he rose off the ground in a fight)
    m.mixer.update=dt=>{pel.position.copy(raw);const r=up(dt);raw.copy(pel.position);pel.position.multiplyScalar(h.hip/p0);return r;};return m;}
  _tick(m,dt){super._tick(m,dt);if(m.human){this._feet(m,dt);m.human.tick(dt);}}
  // walking and running, the shoes meet the ground (2026-12-26: A.R.A. walked 6.6 cm over the floor in her heels; the clips were made on other legs and flat feet). Walking, one foot is always
  // down, so the lowest point of the two is the ground; running there are moments with none, so the lowest of the last strides is
  _feet(m,dt){const w=n=>{const c=this._clip(n),a=c&&m.mixer.existingAction(c);return a&&a.isRunning()?a.getEffectiveWeight():0;},wk=Math.min(1,w(CLIP.walk)+w(CLIP.walkCasual)+w(CLIP.back)),jg=Math.min(1,w(CLIP.jog)),on=Math.min(1,wk+jg);
    if(on<.01){m.down=0;m.runLow=null;return;}const r=m.root,h=m.human,g=r.parent;r.updateWorldMatrix(true,true);const low=h.lowest()-(g?g.matrixWorld.elements[13]:0),s=g?g.matrixWorld.getMaxScaleOnAxis()||1:1;if(!isFinite(low))return;
    if(jg>.01)m.runLow=m.runLow==null?Math.min(.06,low/s):Math.min(m.runLow+dt*.02,low/s);else m.runLow=null;
    const to=Math.max(-.06,Math.min(.15,(wk*low/s+jg*(m.runLow||0))/(wk+jg)))*on;m.down=(m.down||0)+(to-(m.down||0))*(1-Math.exp(-dt*14));r.position.y-=m.down;}
  _maps(on){if(!this.spec.look)super._maps(on);}
  _dropHi(){if(!this.spec.look)return super._dropHi();if(this.activeKey==='hi'&&this.models.lod)this._show('lod');const h=this.models.hi;if(h){try{h.mixer.stopAllAction();}catch(e){}delete this.models.hi;h.human.dispose();}}
  // another outfit (gym, sleep…) without building a new person
  async wear(outfit){this.outfit=outfit;for(const m of Object.values(this.models))if(m.human){m.human.look.clothes=dressed(this.spec.look,null,outfit).clothes;await m.human.dress();m.human.softPlaces();}}
  async _load(lod){if(this.spec.look)return this._loadHuman(lod);const ids=needs(this.spec);const gl={};await Promise.all(ids.map(async id=>{gl[id]=await loadGLB(simPath(id,lod));if(!lod)this._detail(gl[id],id);}));
    const key=meshKey(this.spec);const root=buildSimRoot(this.spec,gl);root.userData.meshKey=key;if(!lod&&this.models.lod&&this.models.lod.root.userData.meshKey!==key)this.stale=true;this.built=this.built||key;const m=this._wrap(root,r=>applyShape(r,this.spec));this._hips(m);return m;}
  async init(){const m=await this._load(true);if(this.dead){this._free(m);return this;}this.models.lod=m;this._show('lod');this.ready=true;return this;}
  _free(m){if(m&&m.human)m.human.dispose();else if(m&&m.root)freeSimRoot(m.root);}
  // Legs longer or shorter: the clips key the hip height from the library's mannequin, so it is scaled by the legs right after
  // the mixer writes it (before the relaxed stand, which then sets the feet on the floor as for any body). Walking, jogging and
  // sitting keep the feet on the floor the same way.
  _hips(m){const pel=m.root.getObjectByName('pelvis');if(!pel)return;const up=m.mixer.update.bind(m.mixer),raw=pel.position.clone();
    m.mixer.update=(dt)=>{pel.position.copy(raw);const r=up(dt);raw.copy(pel.position);const L=legsOf(this.spec);if(L!==1)pel.position.multiplyScalar(L);return r;};}
  // sliders and colours: live on every model already built (a new base / face / hair / layer needs a fresh SimBody)
  update(spec){const s=normalizeSpec(spec);if(!s)return;this.spec=s;for(const m of Object.values(this.models))if(m.human)this._freshen(m.human,s);else applyShape(m.root,s);}
  _freshen(h,s){const was=h.look,now={...dressed(s.look,s.shape,this.outfit),adult:!s.child};h.look=now;if(JSON.stringify(was.shape)!==JSON.stringify(now.shape))h.reshape(now.shape);h.colour();if(JSON.stringify([was.clothes,was.hair])!==JSON.stringify([now.clothes,now.hair]))h.dress().then(()=>h.softPlaces());else h.softPlaces();}
  // the mesh shape this body was built with (a different one needs a new SimBody: simCreator rebuilds)
  shapeKey(){const m=this.models.lod;return this.stale?'stale':(m&&m.root.userData.meshKey)||this.built;}
}

// ---- the sims he placed in the world. GTA style, like the residents: only the ones in the area he's in (and the same building)
// are drawn; a body is built only once the camera is within RES_LOAD and thrown away again (materials and fitted layers freed)
// past UNLOAD, when he leaves the area or goes inside somewhere else.
export const UNLOAD=RES_LOAD*1.3;
export class SimPeople{
  constructor(scene,anims,{labelSprite,yFor,areaOf}={}){this.scene=scene;this.anims=anims;this.labelSprite=labelSprite;this.yFor=yFor||(()=>0);this.areaOf=areaOf||(()=>'city');this.list=new Map();}
  // the save's sims ({id: spec}); a changed spec (new edit time) is rebuilt, a deleted or unplaced one leaves the world
  sync(sims){const seen=new Set();
    for(const raw of Object.values(sims||{})){const s=normalizeSpec(raw);if(!s||s.deleted||!s.placed)continue;seen.add(s.id);let e=this.list.get(s.id);
      if(e&&e.spec.edited!==s.edited){this._drop(e);this.scene.remove(e.fig);e=null;}
      if(!e){const fig=new THREE.Group();fig.name='sim:'+s.id;if(this.labelSprite){const l=this.labelSprite(s.name.toUpperCase(),'#ffd24a','',.5);l.position.y=2.1*figureScale(s)[1];fig.add(l);fig.userData.label=l;}
        fig.userData.sim=s.id;this.scene.add(fig);e={spec:s,fig,body:null,loading:null};this.list.set(s.id,e);}}
    for(const [id,e] of this.list)if(!seen.has(id)){this._drop(e);this.scene.remove(e.fig);this.list.delete(id);}}
  _drop(e){if(e.body){e.body.dispose();e.body=null;}e.loading=null;e.gen=(e.gen||0)+1;}
  _load(e){const gen=e.gen=(e.gen||0)+1;e.loading=new SimBody(e.spec,this.anims,{casual:true}).init().then(b=>{if(e.gen!==gen||!this.list.has(e.spec.id)){b.dispose();return;}e.body=b;e.fig.add(b.group);}).catch(err=>{console.warn('sim failed',e.spec.id,err&&err.message);});}
  // where he is: {area, mode, home}
  visibleAt(s,at){const p=s.placed;if(p.mode!==at.mode)return false;return p.mode==='home'?p.home===at.home:this.areaOf(p.x,p.z)===at.area;}
  update(dt,camera,at){for(const e of this.list.values()){const p=e.spec.placed,vis=this.visibleAt(e.spec,at);e.fig.visible=vis;
      if(!vis){if(e.body||e.loading)this._drop(e);continue;}
      e.fig.position.set(p.x,this.yFor(p.mode,p.x,p.z),p.z);e.fig.rotation.y=p.yaw||0;
      const d=camera.position.distanceTo(e.fig.position);
      if(!e.body){if(!e.loading&&d<RES_LOAD)this._load(e);continue;}
      if(d>UNLOAD){this._drop(e);continue;}
      e.body.lod(d);e.body.setPose({moving:false},dt);}}
  // a tap: the nearest placed sim whose body box the ray passes through
  pick(ray){let best=null,bd=Infinity;const box=new THREE.Box3(),hit=new THREE.Vector3();
    for(const e of this.list.values()){if(!e.fig.visible)continue;const [sx,sy]=figureScale(e.spec);const p=e.fig.position;
      box.min.set(p.x-.45*sx,p.y,p.z-.45*sx);box.max.set(p.x+.45*sx,p.y+1.9*sy,p.z+.45*sx);if(ray.intersectBox(box,hit)){const d=ray.origin.distanceTo(hit);if(d<bd){bd=d;best=e.spec.id;}}}
    return best;}
  loaded(){return [...this.list.values()].filter(e=>e.body).map(e=>e.spec.id);}
}
export {LOD_NEAR,LOD_FAR_HIDE,RES_LOAD};
