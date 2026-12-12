// Headless proof harness: renders the app's REAL city module (src/screens/kitCity.js) with the app's REAL model files.
import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{buildKitCity,addKitLights,driveCars,driftClouds,BUILDING_NAMES,ROAD_NAMES,CAR_NAMES,SUBURB_NAMES}from '../../src/screens/kitCity.js';
const q=new URLSearchParams(location.search);const night=q.get('time')==='night';
const LM=[{name:'HUD',at:[13.5,13.5],tint:0xE8C98A},{name:'Content',at:[-13.5,13.5],tint:0xEC4899},{name:'Laboratory',at:[-13.5,-13.5],tint:0x9AD3E0},{name:'Settings',at:[13.5,-13.5],tint:0x9AA0A6},{name:'Leads',at:[-4.5,-22.5],tint:0x2E86FF},{name:'Analytics',at:[-22.5,4.5],tint:0x8FB7C9},{name:'Web',at:[22.5,4.5],tint:0xF3E3BE}];
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(1280,720,false);
 r.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(46,1280/720,0.1,340);
 addKitLights(scene,night);
 const ld=new GLTFLoader();const scenes={};
 const get=async(dir,n)=>{try{scenes[n]=(await ld.loadAsync(`/assets/models/${dir}/${n}.glb`)).scene;}catch(e){console.log('missing',n);}};
 await Promise.all([...BUILDING_NAMES.map(n=>get('city',n)),...ROAD_NAMES.map(n=>get('city/roads',n)),...CAR_NAMES.map(n=>get('city/cars',n)),...SUBURB_NAMES.map(n=>get('city/suburb',n))]);
 const city=buildKitCity(scenes,{landmarks:LM,night});scene.add(city.pivot);
 driveCars(city,0.01);
 const shot=q.get('shot')||'overview';
 const P={overview:[[-46,40,58],[0,6,14]],close:[[-10,9,20],[0,8,14]],street:[[0,2.2,14],[0,5,26]],wide:[[0,90,110],[0,0,10]],tower:[[0,12,6],[0,14,26]]}[shot];
 cam.position.set(...P[0]);cam.lookAt(...P[1]);
 r.render(scene,cam);
 const t0=performance.now();for(let i=0;i<30;i++){driveCars(city,0.016);driftClouds(city.clouds,0.016);r.render(scene,cam);}r.getContext().finish();
 window.__stats={shot,night,...city.stats,glDraws:r.info.render.calls,tris:r.info.render.triangles,loaded:Object.keys(scenes).length,swiftshaderMs:+((performance.now()-t0)/30).toFixed(1)};
 window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
