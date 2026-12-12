// Proof harness 2: the app's REAL office (officeRoom + officeProps) with the app's REAL kit skyline outside the windows, plus the city->office zoom.
import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{buildKitCity,buildKitSkyline,addKitLights,BUILDING_NAMES,ROAD_NAMES,CAR_NAMES,SUBURB_NAMES}from '../../src/screens/kitCity.js';
import{buildRoom}from '../../src/screens/command/officeRoom.js';
import{dressRoom,PROP_SPECS,fitPropLod}from '../../src/screens/command/officeProps.js';
import{ROOM}from '../../src/screens/command/officeLayout.js';
const q=new URLSearchParams(location.search);const night=q.get('time')==='night';
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(1280,720,false);r.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(46,1280/720,0.1,400);
 addKitLights(scene,night);scene.add(new THREE.HemisphereLight(0xffffff,0x8a8480,0.5));
 const ld=new GLTFLoader();const scenes={};
 const get=async(dir,n)=>{try{scenes[n]=(await ld.loadAsync(`/assets/models/${dir}/${n}.glb`)).scene;}catch(e){}};
 await Promise.all([...BUILDING_NAMES.map(n=>get('city',n)),...ROAD_NAMES.map(n=>get('city/roads',n)),...CAR_NAMES.map(n=>get('city/cars',n)),...SUBURB_NAMES.map(n=>get('city/suburb',n))]);
 const props={};for(const[n,s]of Object.entries(PROP_SPECS)){try{const near=(await ld.loadAsync('/assets/models/props/'+s.file+'.glb')).scene;let far=null;try{far=(await ld.loadAsync('/assets/models/props/'+s.file+'_far.glb')).scene;}catch(e){}props[n]=fitPropLod(near,far,s.w,s.yaw,{cut:s.cut||0});}catch(e){}}
 const room=buildRoom(1);dressRoom(room,props);scene.add(room.group);
 const midZ=-0.5;const sky=buildKitSkyline(scenes,{night,cz:midZ,halfW:ROOM.halfW,halfD:(ROOM.frontZ-ROOM.backZ)/2});scene.add(sky.group);
 // zoom clip: one continuous move, from high over the city down toward the tower and in through the glass
 const A=new THREE.Vector3(-90,60,140),B=new THREE.Vector3(-14,16,70),C=new THREE.Vector3(-3,3.6,ROOM.frontZ+16),D=new THREE.Vector3(2,3.0,ROOM.frontZ-3);
 const TA=new THREE.Vector3(0,-46,0),TD=new THREE.Vector3(0,1.2,-2);
 const ease=t=>t*t*(3-2*t);
 window.__zoom=(i,n)=>{const t=i/(n-1);let p,l;if(t<0.5){const u=ease(t/0.5);p=A.clone().lerp(B,u);l=TA.clone().lerp(new THREE.Vector3(0,0,0),u);}else if(t<0.78){const u=ease((t-0.5)/0.28);p=B.clone().lerp(C,u);l=new THREE.Vector3(0,0,0).lerp(new THREE.Vector3(0,2,0),u);}else{const u=ease((t-0.78)/0.22);p=C.clone().lerp(D,u);l=new THREE.Vector3(0,2,0).lerp(TD,u);}cam.position.copy(p);cam.lookAt(l);r.render(scene,cam);};
 window.__fps=(n)=>{const t0=performance.now();for(let i=0;i<n;i++)window.__zoom(i%60,60);const gl=r.getContext();const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return(performance.now()-t0)/n;};
 window.__tris=()=>({calls:r.info.render.calls,tris:r.info.render.triangles});
 window.__cam=(x,y,z,tx,ty,tz)=>{cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);r.render(scene,cam);};
 window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
