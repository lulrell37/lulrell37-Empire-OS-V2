import*as THREE from 'three';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{buildCity,mulberry32}from '../../src/screens/EmpireCityScreen.js';
import{makeHoloUniforms}from '../../src/screens/command/holoMaterial.js';
import{dressCity,ALL_NAMES}from '../../src/screens/cityBuildings.js';
const q=new URLSearchParams(location.search);
(async()=>{try{
 const canvas=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(1280,720,false);
 const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(46,1280/720,0.1,340);
 scene.add(new THREE.AmbientLight(0xffffff,0.92));scene.add(new THREE.HemisphereLight(0xF3E3BE,0x1a1206,0.62));
 const kl=new THREE.DirectionalLight(0xfff2d8,1.5);kl.position.set(9,14,7);scene.add(kl);const rl=new THREE.DirectionalLight(0xE8C98A,0.85);rl.position.set(-11,6,-9);scene.add(rl);
 const uniforms=makeHoloUniforms();const city=buildCity(uniforms);scene.add(city.pivot);
 const scenes={};const ld=new GLTFLoader();
 if(q.get('real')!=='0')for(const n of ALL_NAMES){const g=await ld.loadAsync('/assets/models/city/'+n+'.glb');scenes[n]=g.scene;}
 const res=q.get('real')==='0'?null:dressCity(city.pivot,scenes,mulberry32(20261211));
 const shot=q.get('shot')||'overview';
 window.__frame=(i,n)=>{const t=i/(n-1);const a=t*Math.PI*1.1+0.4;const rr=46-30*Math.min(1,t*1.4);const hh=40-34*Math.min(1,t*1.3);cam.position.set(Math.sin(a)*rr,Math.max(2.4,hh),Math.cos(a)*rr);cam.lookAt(0,Math.max(1,6-5*t),0);r.render(scene,cam);return r.info.render.triangles;};
 window.__fps=(n)=>{const t0=performance.now();for(let i=0;i<n;i++)window.__frame(i%60,60);const gl=r.getContext();const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return (performance.now()-t0)/n;};
 const P={overview:[[0,38,48],[0,0,0]],street:[[-3,2.2,-12],[0,3,-4]],close:[[-14,5,-4],[-18,3,-12]],forum:[[0,9,22],[0,2,6]]}[shot];
 cam.position.set(...P[0]);cam.lookAt(...P[1]);
 r.render(scene,cam);
 const t0=performance.now();for(let i=0;i<30;i++){r.render(scene,cam);}r.getContext().finish();
 const ms=(performance.now()-t0)/30;
 window.__stats={shot,real:!!res,placed:res&&res.count,instancedCalls:res&&res.calls,drawCalls:r.info.render.calls,tris:r.info.render.triangles,swiftshaderMsPerFrame:+ms.toFixed(1)};
 window.__done=true;
}catch(e){window.__err=String(e&&e.stack||e);window.__done=true;}})();
