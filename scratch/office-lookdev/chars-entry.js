import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{clone}from 'three/examples/jsm/utils/SkeletonUtils.js';
import{dressBody,LOOKS}from '../../src/screens/command/officeOutfits.js';
const q=new URLSearchParams(location.search);
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(1280,720,false);r.setClearColor(0xcfd6dd);
 const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xffffff,0x888080,1.1));const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(2,4,5);scene.add(dl);
 const g=await new GLTFLoader().loadAsync('/assets/models/personaBodyFemale.glb');
 const ids=(q.get('ids')||'ara,haven,selene,muse1,stephanie,aisha').split(',');
 let n=0;const info={};
 ids.forEach((id,i)=>{const root=clone(g.scene);const add=dressBody(root,LOOKS[id]);root.position.set((i-(ids.length-1)/2)*(q.get('cam')==='head'?0.4:1.0),0,0);scene.add(root);info[id]=add.map(a=>a.geometry?.index?a.geometry.index.count/3:0);n+=add.length;});
 const bb=new THREE.Box3().setFromObject(scene);window.__bb=[bb.min.toArray(),bb.max.toArray()];
 const cam=new THREE.PerspectiveCamera(30,1280/720,0.1,100);if(q.get('cam')==='head'){cam.fov=14;cam.updateProjectionMatrix();cam.position.set(0,1.62,ids.length*0.75+1.2);cam.lookAt(0,1.62,0);}else if(q.get('cam')==='body'){cam.position.set(0,0.95,ids.length*1.0+0.9);cam.lookAt(0,0.9,0);cam.fov=34;cam.updateProjectionMatrix();}else{cam.position.set(0,1.0,ids.length*1.3+1.2);cam.lookAt(0,0.9,0);}
 r.render(scene,cam);window.__stats={garments:n,info,bb:window.__bb};window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
