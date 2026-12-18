// One model or one surface on its own, drawn the way the game draws it (AgX tone mapping, the post stack with or without
// sharpening, the game's texture filtering): the before / after pictures of the 4K pass (compare-model.mjs). No city, so it is
// light enough for the 8 GB build machine at full texture size. ?glb=<path> a model; ?surf=<name> a ground patch of that photo
// material; ?aniso=4|16 texture filtering; ?sharp=0|.3; ?q=low the old small texture copies (surfaces).
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const {gltfLoader}=await import('./gltf.js');
let BUILT=null;try{const h=await (await fetch('/dist/city/index.html')).text();const m=/window\.__PACK=(\{[^]*?\});window\.__PACKINFO/.exec(h);if(m)BUILT=JSON.parse(m[1]);}catch(e){}
window.__PACK=new Proxy({},{get:(t,k)=>typeof k!=='string'||!k.startsWith('assets/')?undefined:BUILT&&BUILT[k]?'/dist/city/'+BUILT[k]:'/'+k});
const {toneMap,TM_GAIN}=await import('./sky.js');const {CUT}=await import('./textures.js');CUT.uOn.value=0;const {Post}=await import('./post.js');
const q=new URLSearchParams(location.search);
const W=innerWidth,H=innerHeight;const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.setPixelRatio(1);
toneMap(r);r.toneMappingExposure=.95*TM_GAIN;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;document.body.appendChild(r.domElement);
THREE.Texture.DEFAULT_ANISOTROPY=+(q.get('aniso')||16);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fb8cc);
const pm=new THREE.PMREMGenerator(r);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
scene.add(new THREE.HemisphereLight(0xdfe9f5,0x8a7a66,.55));
const sun=new THREE.DirectionalLight(0xfff1dc,2.4);sun.position.set(-30,40,30);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:120});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x6f7a5c,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;if(!q.get('surf'))scene.add(ground);
if(q.get('glb')){const g=await gltfLoader().loadAsync(q.get('glb'));g.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;
    for(const m of [].concat(o.material)){if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;for(const k of['map','normalMap','roughnessMap','metalnessMap'])if(m[k])m[k].anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;}}});scene.add(g.scene);}
if(q.get('surf')){const {surface,ready}=await import('./pbr.js');const geo=new THREE.PlaneGeometry(30,30,1,1);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*30/(+q.get('tile')||2),uv.getY(i)*30/(+q.get('tile')||2));
  const col=new Float32Array(geo.attributes.position.count*3).fill(1);geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const m=new THREE.Mesh(geo,surface(q.get('surf')));m.rotation.x=-Math.PI/2;m.position.y=.01;m.receiveShadow=true;scene.add(m);await ready();}
const cam=new THREE.PerspectiveCamera(+(q.get('fov')||42),W/H,.05,400);
const post=new Post(r,scene,cam,{q});
window.__view=(px,py,pz,tx,ty,tz)=>{cam.position.set(px,py,pz);cam.lookAt(tx,ty,tz);cam.updateMatrixWorld();post.render();};
await new Promise(res=>setTimeout(res,3000));window.__ready=true;
