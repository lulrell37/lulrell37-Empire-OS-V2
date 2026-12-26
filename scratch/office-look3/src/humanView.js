// A small studio to look at the new people without the whole city: node human-shot.mjs. window.__view({look, cam:'face|full|back|side|…', yaw, pose}) puts one there.
import * as THREE from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {human,shapes,wearList} from './human.js';
const W=innerWidth,H=innerHeight,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;document.body.style.margin=0;document.body.appendChild(r.domElement);
const s=new THREE.Scene();s.background=new THREE.Color('#5b5f66');const cam=new THREE.PerspectiveCamera(24,W/H,.05,60);
const key=new THREE.SpotLight(0xfff0de,42,0,.5,.7,2);key.position.set(1.7,2.7,2.3);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0002;key.shadow.normalBias=.006;key.shadow.radius=5;key.shadow.camera.near=1;key.shadow.camera.far=7;s.add(key,key.target);
const rim=new THREE.SpotLight(0xcfe0ff,30,0,.6,.8,2);rim.position.set(-2,2.4,-2);s.add(rim,rim.target);const fill=new THREE.DirectionalLight(0xdfe8ff,.35);fill.position.set(-2,1.4,3);s.add(fill);
const fl=new THREE.Mesh(new THREE.CircleGeometry(3,60),new THREE.MeshStandardMaterial({color:0x55585e,roughness:.9}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;s.add(fl);
let cur=null;const lib=new Map();window.__shapes=shapes;window.__wear=wearList;
window.__view=async(o)=>{if(o.look){if(cur){s.remove(cur.root);cur.dispose();}const t=performance.now();cur=await human(o.look,{detail:o.detail??1});cur.ms=performance.now()-t;s.add(cur.root);}const h=cur;
  for(const m of [h.head,...Object.values(h.ex).map(e=>e.m)])if(m.morphTargetInfluences){m.morphTargetInfluences.fill(0);for(const k in o.face||{}){const i=m.morphTargetDictionary[k];if(i!==undefined)m.morphTargetInfluences[i]=o.face[k];}}
  for(const n in o.pose||{}){const e=o.pose[n];h.B[n].quaternion.fromArray(h.H.sk[n].r).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)));}
  const T=h.height,yaw=o.yaw||0,V={face:[T*.93,.98],head:[T*.93,1.25],bust:[T*.8,2.2],full:[T*.5,T*2.75],legs:[T*.25,2.4],torso:[T*.66,2.3],hips:[T*.52,2]}[o.cam||'full'];h.root.rotation.y=yaw;h.root.updateMatrixWorld(true);cam.position.set(0,V[0]+(o.up||0),V[1]);cam.lookAt(0,V[0],0);key.target.position.set(0,V[0],0);rim.target.position.set(0,V[0],0);cam.updateMatrixWorld();r.render(s,cam);return{ms:h.ms|0,tall:h.height,calls:r.info.render.calls,tris:r.info.render.triangles,prog:r.info.programs.length};};
window.__reshape=(w)=>{const t=performance.now();cur.reshape(w);return performance.now()-t;};
new RGBELoader().load('assets/ph/hdri/day.hdr',t=>{t.mapping=THREE.EquirectangularReflectionMapping;s.environment=new THREE.PMREMGenerator(r).fromEquirectangular(t).texture;r._e=1;window.__ready=true;});
