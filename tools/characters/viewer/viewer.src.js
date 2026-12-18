// Standalone character viewer for render proofs: window.show(id,{lod,clip,t,cam:[x,y,z],look:[x,y,z],fov}) -> poses one character and renders.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {makeRelaxedStand} from '../../../src/screens/command/relaxedStand.js';
import {createAntiAlias} from '../../../src/screens/command/antiAlias.js';
import {prepareDetailMaterials} from '../../../src/screens/command/characterMaterials.js';
// ?noaa = a context with no built-in MSAA, like the app's Android GLView; opts.aa then picks the app's own pass ('fxaa' | 'ss').
const NOAA=new URLSearchParams(location.search).has('noaa');
const renderer=new THREE.WebGLRenderer({antialias:!NOAA,preserveDrawingBuffer:true});let aaPass=null;
document.body.appendChild(renderer.domElement);renderer.setPixelRatio(1);
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color('#aab4c2');
// default rig, or opts.appLight = OfficeScene.js's own office lights (ambient 0.9, hemisphere 0.65, key 1.15, fill 0.4)
const rigs={view:[new THREE.HemisphereLight(0xffffff,0x667788,1.5),Object.assign(new THREE.DirectionalLight(0xffffff,2.2),{}),Object.assign(new THREE.DirectionalLight(0xffeedd,.8),{})],
  app:[new THREE.AmbientLight(0xffffff,0.9),new THREE.HemisphereLight(0xBFE3F0,0x3b4652,0.65),new THREE.DirectionalLight(0xfff6e6,1.15),new THREE.DirectionalLight(0xBFE3F0,0.4)]};
rigs.view[1].position.set(2,4,3);rigs.view[2].position.set(-3,1.5,2);rigs.app[2].position.set(4,9,6);rigs.app[3].position.set(-6,5,-8);
const useRig=k=>{for(const [n,ls] of Object.entries(rigs))ls.forEach(l=>{if(n===k){if(!l.parent)scene.add(l);}else if(l.parent)scene.remove(l);});};useRig('view');
const floor=new THREE.Mesh(new THREE.CircleGeometry(3,40),new THREE.MeshStandardMaterial({color:0x8a94a0}));floor.rotation.x=-Math.PI/2;floor.position.y=-0.0;window.floor=floor;scene.add(floor);
const camera=new THREE.PerspectiveCamera(30,1,.05,50);
const loader=new GLTFLoader();
const load=u=>new Promise((res,rej)=>loader.load(u,res,undefined,rej));
let animsP=null;
const anims=()=>animsP||(animsP=load('/assets/models/officeWorker.glb').then(g=>g.animations.map(c=>{const n=c.clone();n.tracks.forEach(t=>{if(t.name.endsWith('.position'))t.values=Float32Array.from(t.values,v=>v*100);});return n;})));
let cur=null;
window.show=async(id,o={})=>{
  const [g,an]=await Promise.all([load(`/${o.dir||'assets/models/characters'}/${id}${o.lod?'_lod':''}.glb`),anims()]);
  if(cur)scene.remove(cur);cur=g.scene;scene.add(cur);
  cur.rotation.y=o.yaw||0;cur.updateMatrixWorld(true);const restMinY=new THREE.Box3().setFromObject(cur).min.y;
  cur.traverse(m=>{if(m.isMesh){m.frustumCulled=false;}});
  if(o.flat)cur.traverse(m=>{if(m.isMesh){const ms=Array.isArray(m.material)?m.material:[m.material];ms.forEach(x=>{x.normalMap=null;x.roughnessMap=null;x.metalnessMap=null;const r=x.userData&&x.userData.pbr_rough_factor;if(r!=null)x.roughness=r;x.needsUpdate=true;});}});
  const prep=o.lod?null:prepareDetailMaterials(cur,{anisotropy:renderer.capabilities.getMaxAnisotropy()});
  useRig(o.appLight?'app':'view');
  // opts.game = the game's look (scratch/office-look3 main.js + sky.js): ACES tone mapping and an image-based light, which is
  // what makes a roughness map show (shine on leather and lips, matte cotton); plain viewer = no environment, linear
  if(o.game){if(!window.__env)window.__env=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),0.04).texture;scene.environment=window.__env;scene.environmentIntensity=o.envI??0.6;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;}else{scene.environment=null;renderer.toneMapping=THREE.NoToneMapping;}scene.background=new THREE.Color(o.bg||'#aab4c2');
  const relax=o.relax?makeRelaxedStand(cur):null;
  const mixer=new THREE.AnimationMixer(cur);
  if(o.clip){const c=THREE.AnimationClip.findByName(an,'Armature|'+o.clip);if(!c)throw new Error('no clip '+o.clip);const a=mixer.clipAction(c);a.play();mixer.setTime(o.t||0);}
  if(relax){cur.updateMatrixWorld(true);relax.apply(o.relax,o.relaxArms??o.relax);if(o.walk)relax.walk(o.walk);if(o.sit)relax.sit(o.sit);}
  cur.updateMatrixWorld(true);
  floor.position.y=o.floorY??restMinY-0.005;const w=o.w||900,h=o.h||1100;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=o.fov||30;
  camera.position.set(...(o.cam||[0,1.2,4.2]));camera.lookAt(...(o.look||[0,.9,0]));camera.updateProjectionMatrix();
  if(o.aa&&NOAA){if(!aaPass)aaPass=createAntiAlias(renderer,w,h);aaPass.setSize(w,h);aaPass.setScale(o.aa==='ss'?2:1);aaPass.render(scene,camera);}else renderer.render(scene,camera);
  // report skinned-mesh bone scales for the proof
  const bad=[];cur.traverse(b=>{if(b.isBone){const s=b.scale;if(Math.abs(s.x-s.y)>1e-3||Math.abs(s.y-s.z)>1e-3)bad.push(b.name+':'+[s.x,s.y,s.z].map(v=>v.toFixed(3)))}});
  return {armOut:relax&&relax.armOutDeg,prep,aaScale:aaPass&&aaPass.scale,aaOn:aaPass&&aaPass.enabled,bad,clips:an.length,dur:o.clip?THREE.AnimationClip.findByName(an,'Armature|'+o.clip).duration:0};
};
window.THREE=THREE;window.getCur=()=>cur;window.makeRelaxedStand=makeRelaxedStand;window.loadGlb=load;window.getAnims=anims;window.__ready=true;
