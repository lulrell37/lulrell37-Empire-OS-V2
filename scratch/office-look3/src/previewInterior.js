// A stand-alone look at one interior (no city): node preview-interior.mjs bundles this with three.js. ?plan=penthouse
// Assets are served from the project folder, so every assets/… path maps to itself.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
// the game build's own files when there is one (dist/city: textures resized like on the tablet, so a preview is light on
// memory); otherwise the raw assets/ folder (full-size Poly Haven textures: heavy)
let BUILT=null;try{const h=await (await fetch('/dist/city/index.html')).text();const m=/window\.__PACK=(\{[^]*?\});window\.__PACKINFO/.exec(h);if(m)BUILT=JSON.parse(m[1]);}catch(e){}
window.__PACK=new Proxy({},{get:(t,k)=>typeof k!=='string'||!k.startsWith('assets/')?undefined:BUILT&&BUILT[k]?'/dist/city/'+BUILT[k]:'/'+k});
const {buildInterior}=await import('./interior.js');const {CUT}=await import('./textures.js');CUT.uOn.value=0;const PLANS=await import('./homePlans.js');
const q=new URLSearchParams(location.search);const plan=PLANS[(q.get('plan')||'penthouse').toUpperCase()];
const W=innerWidth,H=innerHeight;const r=new THREE.WebGLRenderer({antialias:true});r.setSize(W,H);r.setPixelRatio(1);
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.0;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;document.body.appendChild(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fb8cc);
const pm=new THREE.PMREMGenerator(r);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
scene.add(new THREE.HemisphereLight(0xdfe9f5,0x8a7a66,.55));
const sun=new THREE.DirectionalLight(0xfff1dc,2.2);sun.position.set(-30,40,-20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:120});sun.shadow.bias=-.0004;scene.add(sun);
const home=buildInterior(scene,plan,{ox:0,oz:0,y0:0});
// the penthouse's furniture and fixtures too (furnish.js), loaded at once
if((q.get('plan')||'penthouse')==='penthouse'&&q.get('bare')!=='1'){const {furnishPenthouse}=await import('./furnish.js');furnishPenthouse(home);(await import('./stream.js')).all();}
const cam=new THREE.PerspectiveCamera(45,W/H,.05,400);
window.__home=home;window.__view=(px,py,pz,tx,ty,tz,floor)=>{if(floor!=null)home.setFloor(floor);if(window.__open){const f=home.floors[home.floor];for(let i=0;i<40;i++)home.update(.1,f.doors.map(d=>d.mid));}cam.position.set(px,py,pz);cam.lookAt(tx,ty,tz);home.view(py);r.render(scene,cam);return true;};
// wait for the photo floors
const {ready}=await import('./pbr.js');await ready();await new Promise(r=>setTimeout(r,8000));   // the furniture models
window.__ready=true;
