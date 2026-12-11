// Real building models (Kenney City Kit, CC0; the same ones the app's city uses) for the whole sprawl past downtown:
// every distant block of the horizon is one of the kit's buildings, instanced (one draw call per model part).
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ALL_NAMES,MID,WIDE,SKY,LOW,LOW_WIDE} from '../../../src/screens/cityBuildings.js';
export async function loadCity(base){const L=new GLTFLoader(),scenes={};
  await Promise.all(ALL_NAMES.map(async n=>{try{scenes[n]=(await L.loadAsync(base+'/city/'+n+'.glb')).scene;}catch(e){}}));
  return Object.keys(scenes).length?scenes:null;}
function parts(scene){scene.updateMatrixWorld(true);const out=[];scene.traverse(o=>{if(o.isMesh)out.push({geometry:o.geometry,material:o.material,m:o.matrixWorld.clone()});});return{out,box:new THREE.Box3().setFromObject(scene)};}
export function dressOutskirts(scene,plots,scenes,R){
  const have=ALL_NAMES.filter(n=>scenes[n]),pick=a=>{const h=a.filter(n=>scenes[n]);return h.length?h[Math.floor(R()*h.length)]:have[0];};
  const dim=new Map();const dimmed=m=>{if(!dim.has(m)){const c=m.clone();if(c.color)c.color.multiplyScalar(.5);c.roughness=.9;c.metalness=0;dim.set(m,c);}return dim.get(m);};
  const info={};for(const n of have)info[n]=parts(scenes[n]);const by={};
  for(const p of plots){const r=Math.hypot(p.cx,p.cz);const name=p.H>58?pick(SKY):r>420?(p.w>=14&&R()<.5?pick(LOW_WIDE):pick(LOW)):(p.w>=15&&R()<.6?pick(WIDE):pick(MID));(by[name]=by[name]||[]).push(p);}
  const grp=new THREE.Group();grp.name='kenney-outskirts';const place=new THREE.Matrix4(),fit=new THREE.Matrix4(),tmp=new THREE.Matrix4();let count=0;
  for(const [name,list] of Object.entries(by)){const{out,box}=info[name];const size=box.getSize(new THREE.Vector3()),ctr=box.getCenter(new THREE.Vector3());
    for(const part of out){const im=new THREE.InstancedMesh(part.geometry,dimmed(part.material),list.length);im.frustumCulled=false;
      list.forEach((p,i)=>{const s=Math.min(p.w/size.x,p.d/size.z)*1.1;const sy=name.includes('skyscraper')?Math.max(s,p.H/size.y):Math.min(Math.max(p.H/size.y,s*.8),s*2.6);
        const yaw=[0,Math.PI/2,Math.PI,-Math.PI/2][(i*7+Math.floor(Math.abs(p.cx)))%4];
        fit.makeTranslation(-ctr.x,-box.min.y,-ctr.z);place.compose(new THREE.Vector3(p.cx,0,p.cz),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(s,sy,s));
        tmp.copy(place).multiply(fit).multiply(part.m);im.setMatrixAt(i,tmp);});
      im.instanceMatrix.needsUpdate=true;grp.add(im);}
    count+=list.length;}
  scene.add(grp);return{group:grp,count};}
