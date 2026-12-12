// Standalone character viewer for render proofs: window.show(id,{lod,clip,t,cam:[x,y,z],look:[x,y,z],fov}) -> poses one character and renders.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {makeRelaxedStand} from '../../../src/screens/command/relaxedStand.js';
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
document.body.appendChild(renderer.domElement);renderer.setPixelRatio(1);
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color('#aab4c2');
scene.add(new THREE.HemisphereLight(0xffffff,0x667788,1.5));
const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(2,4,3);scene.add(sun);
const fill=new THREE.DirectionalLight(0xffeedd,.8);fill.position.set(-3,1.5,2);scene.add(fill);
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
  const relax=o.relax?makeRelaxedStand(cur):null;
  const mixer=new THREE.AnimationMixer(cur);
  if(o.clip){const c=THREE.AnimationClip.findByName(an,'Armature|'+o.clip);if(!c)throw new Error('no clip '+o.clip);const a=mixer.clipAction(c);a.play();mixer.setTime(o.t||0);}
  if(relax){cur.updateMatrixWorld(true);relax.apply(o.relax,o.relaxArms??o.relax);if(o.walk)relax.walk(o.walk);if(o.sit)relax.sit(o.sit);}
  cur.updateMatrixWorld(true);
  floor.position.y=o.floorY??restMinY-0.005;const w=o.w||900,h=o.h||1100;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=o.fov||30;
  camera.position.set(...(o.cam||[0,1.2,4.2]));camera.lookAt(...(o.look||[0,.9,0]));camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  // report skinned-mesh bone scales for the proof
  const bad=[];cur.traverse(b=>{if(b.isBone){const s=b.scale;if(Math.abs(s.x-s.y)>1e-3||Math.abs(s.y-s.z)>1e-3)bad.push(b.name+':'+[s.x,s.y,s.z].map(v=>v.toFixed(3)))}});
  return {armOut:relax&&relax.armOutDeg,bad,clips:an.length,dur:o.clip?THREE.AnimationClip.findByName(an,'Armature|'+o.clip).duration:0};
};
window.THREE=THREE;window.getCur=()=>cur;window.makeRelaxedStand=makeRelaxedStand;window.loadGlb=load;window.getAnims=anims;window.__ready=true;
