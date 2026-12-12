// Persona look sheet: every listed persona dressed from LOOKS on its real body model, in a row, rendered from a chosen camera.
import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{clone}from 'three/examples/jsm/utils/SkeletonUtils.js';
import{dressBody,LOOKS}from '../../src/screens/command/officeOutfits.js';
import models from '../../assets/persona-faces/body-models.json';
const q=new URLSearchParams(location.search);
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(1280,720,false);r.setClearColor(0xcfd6dd);r.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xffffff,0x888080,1.1));const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(2,4,5);scene.add(dl);
 const ld=new GLTFLoader();const body={m:(await ld.loadAsync('/assets/models/personaBodyMale.glb')).scene,f:(await ld.loadAsync('/assets/models/personaBodyFemale.glb')).scene};
 const ids=(q.get('ids')||'').split(',').filter(Boolean);
 ids.forEach((id,i)=>{const b=body[models[id]==='quaterniusMale'?'m':'f'];const root=clone(b);try{dressBody(root,LOOKS[id]);}catch(e){console.log('dress fail',id,e.message);}root.position.set((i-(ids.length-1)/2)*0.95,0,0);scene.add(root);});
 const cam=new THREE.PerspectiveCamera(30,1280/720,0.1,100);
 window.__cam=(x,y,z,tx,ty,tz)=>{cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);r.render(scene,cam);};
 window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
