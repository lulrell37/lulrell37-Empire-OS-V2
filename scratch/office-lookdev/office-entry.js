import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{buildRoom}from '../../src/screens/command/officeRoom.js';
import{buildTower}from '../../src/screens/command/officeShell.js';
import{dressRoom,buildSkyline,timeOfDay,PROP_SPECS,fitPropLod}from '../../src/screens/command/officeProps.js';
const q=new URLSearchParams(location.search);
const L=new GLTFLoader();
const ld=async f=>{try{return (await L.loadAsync('/assets/models/props/'+f+'.glb')).scene}catch(e){return null}};
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(1280,720,false);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa9c6e6);
 scene.add(new THREE.HemisphereLight(0xffffff,0x8a8480,1.0));const k=new THREE.DirectionalLight(0xfff6e6,1.2);k.position.set(4,9,6);scene.add(k);
 const props={};for(const[n,s]of Object.entries(PROP_SPECS)){const near=await ld(s.file);if(!near)continue;const far=await ld(s.file+'_far');props[n]=fitPropLod(near,far,s.w,s.yaw,{cut:s.cut||0});}
 const room=buildRoom(Number(q.get('floor')||1));dressRoom(room,props);room.group.add(buildTower());scene.add(room.group);
 const{clone}=await import('three/examples/jsm/utils/SkeletonUtils.js');
 const{LOOKS,dressBody}=await import('../../src/screens/command/officeOutfits.js');
 const{yawToRotation}=await import('../../src/screens/command/officeCharacter.js');const{scaleClipPositions}=await import('../../src/screens/command/officeSeat.js');
 const models=await(await fetch('/assets/persona-faces/body-models.json')).json();
 const base=await L.loadAsync('/assets/models/officeWorker.glb');
 const fem=(await L.loadAsync('/assets/models/personaBodyFemale.glb')).scene,mal=(await L.loadAsync('/assets/models/personaBodyMale.glb')).scene;
 const mixers=[];
 if(q.get('people')!=='0')for(const d of room.desks){
   const bm=models[d.id]||'mannequin';const src=bm==='quaterniusFemale'?fem:bm==='quaterniusMale'?mal:base.scene;
   const ch=clone(src);if(bm!=='mannequin'&&LOOKS[d.id]){try{dressBody(ch,LOOKS[d.id]);}catch(e){console.warn(e)}}
   ch.scale.setScalar(1.7/1.8287);ch.position.set(d.x,0,d.z);ch.rotation.y=yawToRotation(d.facing,bm==='mannequin'?Math.PI:0);
   const mx=new THREE.AnimationMixer(ch);let clip=THREE.AnimationClip.findByName(base.animations,'Armature|Sitting_Idle_Loop');if(clip&&bm!=='mannequin'&&q.get('nofix')!=='1')clip=scaleClipPositions(clip);if(clip){const a=mx.clipAction(clip);a.play();mx.update(2.0);}mixers.push(mx);scene.add(ch);ch.updateMatrixWorld(true);if(!window.__dbg)window.__dbg={};{const pv=ch.getObjectByName('pelvis')||ch.getObjectByName('Hips');const v=new THREE.Vector3();if(pv)pv.getWorldPosition(v);window.__dbg[d.id+':'+bm]=[pv&&pv.name,v.x-d.x,v.y,v.z-d.z];}
 }
 const cam=new THREE.PerspectiveCamera(Number(q.get('fov')||45),1280/720,0.1,200);
 window.__cam=(x,y,z,tx,ty,tz)=>{cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);r.render(scene,cam);};
 window.__desks=room.desks;window.__tracks=base.animations.find(a=>a.name==='Armature|Sitting_Idle_Loop').tracks.filter(t=>/pelvis|root/i.test(t.name)).map(t=>[t.name,Array.from(t.values.slice(0,3))]);window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
