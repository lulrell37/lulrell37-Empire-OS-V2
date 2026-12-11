// Look test 2: city + persona offices. Scratch only. Reads ?shot=&time=&t=
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {CAT} from './catalog2.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const q=new URLSearchParams(location.search);
const shot=q.get('shot')||'overview', time=q.get('time')||'day'; const NIGHT=time==='night';
const W=1280,H=720;
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,H,false); renderer.setPixelRatio(1);
renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=NIGHT?0.9:0.9;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(); const camera=new THREE.PerspectiveCamera(50,W/H,0.1,3000);
const texLoader=new THREE.TextureLoader();
const mkr=s=>()=>(s=(s*16807)%2147483647)/2147483647; const rnd=mkr(42);

async function hdri(){
  const t=await new RGBELoader().loadAsync('/assets/ph/hdri/'+(NIGHT?'night':'day')+'.hdr'); t.mapping=THREE.EquirectangularReflectionMapping;
  const env=new THREE.PMREMGenerator(renderer).fromEquirectangular(t).texture;
  scene.environment=env; scene.environmentIntensity=NIGHT?0.45:0.9; scene.background=env; scene.backgroundIntensity=NIGHT?0.6:1; }
const sun=new THREE.DirectionalLight(NIGHT?0x9fb4ff:0xfff1d6,NIGHT?0.55:2.4);
sun.position.set(-14,26,-16); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:16,bottom:-16,near:1,far:80}); sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.03; scene.add(sun);
scene.add(new THREE.HemisphereLight(NIGHT?0x2a3a66:0xbcd6ff,NIGHT?0x1a1420:0x8a7a68,NIGHT?0.25:0.4));

// ---------- model loading (cached, cloned) ----------
const cache=new Map(); const missing=[];
async function loadRaw(def){
  if(def.type==='gltf') return (await new GLTFLoader().loadAsync(def.url)).scene;
  const base=def.url.replace(/[^/]+$/,''), name=decodeURIComponent(def.url.split('/').pop()).replace('.obj','');
  const mats=await new MTLLoader().setPath(base).loadAsync(name+'.mtl'); mats.preload();
  return new OBJLoader().setMaterials(mats).loadAsync(def.url); }
async function model(key){
  const def=CAT[key]; const raw=await loadRaw(def); const inner=new THREE.Group(); inner.add(raw); inner.rotation.y=def.rot||0;
  const s0=new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3()); const f=def.fit;
  inner.scale.setScalar(f.h?f.h/s0.y:f.w?f.w/s0.x:f.d/s0.z);
  const b=new THREE.Box3().setFromObject(inner), c=b.getCenter(new THREE.Vector3()); inner.position.set(-c.x,-b.min.y,-c.z);
  const g=new THREE.Group(); g.add(inner);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true; if(o.material&&o.material.map) o.material.map.colorSpace=THREE.SRGBColorSpace;}});
  g.userData.size=b.getSize(new THREE.Vector3()); return g; }
const M={};
async function preload(){ await Promise.all(Object.keys(CAT).map(async k=>{try{M[k]=await model(k);}catch(e){missing.push(k+': '+e.message);}})); }
function inst(k){ if(!M[k]) return null; const c=M[k].clone(true); c.userData.size=M[k].userData.size; return c; }

// ---------- canvas textures ----------
const CT=(c,a=4)=>{const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=a; return t;};
const cv=(w,h)=>{const c=document.createElement('canvas'); c.width=w;c.height=h; return [c,c.getContext('2d')];};
function screenTex(kind,seed=1,label=''){
  const [c,g]=cv(512,320); const r=mkr(seed*977+13);
  const bg={code:'#0d1117',chart:'#07101c',calendar:'#f4f6fa',portfolio:'#0b1520',timeline:'#15161c',vitals:'#02100a',docs:'#eef0f4',hud:'#08121e',ticker:'#050a10'}[kind]||'#0b1520';
  g.fillStyle=bg; g.fillRect(0,0,512,320);
  if(kind==='chart'){ g.strokeStyle='#14283f'; for(let i=0;i<10;i++){g.beginPath();g.moveTo(0,i*32);g.lineTo(512,i*32);g.stroke();g.beginPath();g.moveTo(i*52,0);g.lineTo(i*52,320);g.stroke();}
    let y=170; for(let i=0;i<34;i++){const o=y,cl=y+(r()-0.5)*34; y=cl+(r()-0.55)*6; const up=cl<o; g.strokeStyle=g.fillStyle=up?'#21d07a':'#ff4d5e'; g.beginPath();g.moveTo(20+i*14,Math.min(o,cl)-10-r()*8);g.lineTo(20+i*14,Math.max(o,cl)+10+r()*8);g.stroke(); g.fillRect(16+i*14,Math.min(o,cl),8,Math.max(3,Math.abs(cl-o)));}
    g.fillStyle='#ffd24a'; g.font='bold 26px sans-serif'; g.fillText(label,16,32); g.fillStyle='#8fb4d8'; g.font='16px sans-serif'; g.fillText('15m  •  EMA20  •  BOS',16,56); }
  else if(kind==='code'){ const cols=['#7ee0a8','#7fb8ff','#ffd24a','#ff9db0','#c9d1d9','#d9a6ff']; for(let i=0;i<22;i++){let x=20+Math.floor(r()*4)*24; g.fillStyle='#4a5260'; g.font='13px monospace'; g.fillText(String(i+1).padStart(2),2,26+i*13); for(let k=0;k<1+Math.floor(r()*4);k++){const w=20+r()*90; g.fillStyle=cols[Math.floor(r()*6)]; g.fillRect(x,18+i*13,w,7); x+=w+8;}}
    g.fillStyle='#ffd24a'; g.font='bold 20px monospace'; g.fillText(label,300,300); }
  else if(kind==='calendar'){ g.fillStyle='#d33'; g.fillRect(0,0,512,44); g.fillStyle='#fff'; g.font='bold 28px sans-serif'; g.fillText(label||'DECEMBER',16,32); g.strokeStyle='#cdd3dc'; g.fillStyle='#223';
    for(let i=0;i<7;i++){g.font='13px sans-serif'; g.fillText('SMTWTFS'[i],30+i*70,62);} for(let i=0;i<35;i++){const x=10+(i%7)*70,y=70+Math.floor(i/7)*48; g.strokeRect(x,y,66,44); g.font='13px sans-serif'; g.fillText(String(i%31+1),x+4,y+14); if(r()>.6){g.fillStyle=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'][Math.floor(r()*4)]; g.fillRect(x+3,y+20,60,10); g.fillStyle='#223';}} }
  else if(kind==='portfolio'){ g.fillStyle='#ffd24a'; g.font='bold 24px sans-serif'; g.fillText('PORTFOLIO  $—',16,32); const cols=['#ffb35c','#7ee0a8','#7fb8ff','#d9a6ff'];
    let a0=0; [.38,.27,.22,.13].forEach((p,i)=>{g.fillStyle=cols[i]; g.beginPath(); g.moveTo(110,150); g.arc(110,150,70,a0,a0+p*Math.PI*2); g.fill(); a0+=p*Math.PI*2;});
    for(let i=0;i<12;i++){const h=20+r()*110; g.fillStyle=i%3?'#21d07a':'#2fa8ff'; g.fillRect(220+i*24,260-h,16,h);} g.fillStyle='#8fb4d8'; g.font='15px monospace'; ['AAPL  +1.2%','NVDA  +0.8%','MSFT  -0.3%','SPY   +0.4%'].forEach((t,i)=>g.fillText(t,20,250+i*18)); }
  else if(kind==='timeline'){ g.fillStyle='#000'; g.fillRect(14,12,300,170); const gr=g.createLinearGradient(14,12,314,182); gr.addColorStop(0,'#ff8a5c'); gr.addColorStop(1,'#3a4a8a'); g.fillStyle=gr; g.fillRect(18,16,292,162);
    g.fillStyle='#fff'; g.font='bold 22px sans-serif'; g.fillText(label||'REEL 04',330,40); const cols=['#4a8fff','#ff6b6b','#7ee0a8','#ffd24a'];
    for(let t=0;t<4;t++){let x=10; while(x<490){const w=30+r()*80; g.fillStyle=cols[(t+Math.floor(r()*2))%4]; g.fillRect(x,200+t*26,Math.min(w,500-x),20); x+=w+4;}} g.fillStyle='#fff'; g.fillRect(250,192,3,120); }
  else if(kind==='vitals'){ g.strokeStyle='#21d07a'; g.lineWidth=3; g.beginPath(); for(let x=0;x<512;x++){const p=x%128; let y=110; if(p>50&&p<56)y=110-8; if(p>=56&&p<62)y=110+55-((p-56)*20); if(p>=62&&p<66)y=40; if(p>=66&&p<70)y=150; y+=Math.sin(x*.2)*1.5; x?g.lineTo(x,y):g.moveTo(x,y);} g.stroke();
    g.fillStyle='#21d07a'; g.font='bold 56px sans-serif'; g.fillText('72',20,230); g.font='16px sans-serif'; g.fillText('HR bpm',20,252); g.fillStyle='#7fd8ff'; g.font='bold 56px sans-serif'; g.fillText('98',250,230); g.font='16px sans-serif'; g.fillText('SpO2 %',250,252); g.fillStyle='#ffd24a'; g.font='bold 40px sans-serif'; g.fillText('118/76',380,300); }
  else if(kind==='docs'){ g.fillStyle='#223'; g.font='bold 24px serif'; g.fillText(label||'AGREEMENT',20,38); for(let i=0;i<18;i++){g.fillStyle='#aab'; g.fillRect(20,60+i*14,r()>.2?470:300,5);} }
  else if(kind==='hud'){ g.fillStyle='#7fd8ff'; g.font='bold 24px sans-serif'; g.fillText(label||'EMPIRE OS',16,32); const cols=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'];
    for(let i=0;i<6;i++){g.strokeStyle=cols[i%4]; g.lineWidth=2; g.strokeRect(16+(i%3)*160,60+Math.floor(i/3)*120,148,108); g.fillStyle=cols[i%4]; g.fillRect(24+(i%3)*160,100+Math.floor(i/3)*120,40+r()*90,8);} }
  return CT(c); }
function labelTex(txt,sub,col='#e8f4ff',bg='rgba(8,14,24,0.88)'){
  const [c,g]=cv(512,128); g.fillStyle=bg; g.fillRect(0,0,512,128); g.strokeStyle=col; g.lineWidth=4; g.strokeRect(6,6,500,116);
  g.fillStyle=col; g.font='bold 52px sans-serif'; g.textAlign='center'; g.fillText(txt,256,66); g.font='24px sans-serif'; g.fillStyle='#8fb4d8'; g.fillText(sub,256,102); return CT(c,2); }
function plaqueTex(txt,sub){ const [c,g]=cv(256,128); const gr=g.createLinearGradient(0,0,256,128); gr.addColorStop(0,'#e8c878'); gr.addColorStop(1,'#a88438'); g.fillStyle=gr; g.fillRect(0,0,256,128); g.strokeStyle='#5a4210'; g.lineWidth=4; g.strokeRect(5,5,246,118);
  g.fillStyle='#2a1c04'; g.textAlign='center'; let fs=34; g.font='bold '+fs+'px serif'; while(g.measureText(txt).width>226&&fs>12){fs-=1; g.font='bold '+fs+'px serif';} g.fillText(txt,128,62); g.font='20px serif'; g.fillText(sub.toUpperCase(),128,96); return CT(c,2); }
function boardTex(){ const [c,g]=cv(768,480); g.fillStyle='#f4f6f4'; g.fillRect(0,0,768,480); g.fillStyle='#223'; g.font='bold 40px sans-serif'; g.fillText('EMPIRE OS — THIS WEEK',30,60);
  const cols=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0']; for(let i=0;i<8;i++){g.fillStyle=cols[i%4]; g.fillRect(30+(i%4)*180,100+Math.floor(i/4)*130,160,110); g.fillStyle='#223'; g.font='20px sans-serif'; g.fillText(['Ship APK','Scout leads','Reels x7','Brief 7am','Etsy drafts','Talon recap','Drill','Review'][i],42+(i%4)*180,150+Math.floor(i/4)*130);}
  g.strokeStyle='#d33'; g.lineWidth=5; g.beginPath(); g.moveTo(40,400); g.bezierCurveTo(200,300,300,450,520,330); g.lineTo(700,300); g.stroke(); return CT(c); }
function moodTex(seed){ const [c,g]=cv(512,512); const r=mkr(seed); g.fillStyle='#f1ece4'; g.fillRect(0,0,512,512);
  const pal=['#e85d75','#f4a259','#5b8e7d','#bc4b51','#8cb369','#2d4059','#f2d0a9','#7b6d8d','#ffd166','#06d6a0'];
  for(let i=0;i<9;i++){const x=20+(i%3)*165,y=20+Math.floor(i/3)*165,w=140+r()*10,h=140; const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,pal[Math.floor(r()*10)]); gr.addColorStop(1,pal[Math.floor(r()*10)]); g.fillStyle=gr; g.save(); g.translate(x+w/2,y+h/2); g.rotate((r()-.5)*.1); g.fillRect(-w/2,-h/2,w,h); g.restore();
    g.fillStyle='rgba(255,255,255,.55)'; g.beginPath(); g.arc(x+30+r()*80,y+30+r()*80,10+r()*30,0,7); g.fill();} return CT(c); }
function chalkTex(){ const [c,g]=cv(768,384); g.fillStyle='#1f2a24'; g.fillRect(0,0,768,384); g.strokeStyle='#e8efe8'; g.fillStyle='#e8efe8'; g.lineWidth=3; g.font='italic 46px "Comic Sans MS",cursive'; g.fillText('Lesson 4: Compound Interest',30,64);
  g.font='40px cursive'; g.fillText('A = P (1 + r/n)^nt',50,140); g.font='34px cursive'; g.fillText('x² + y² = z²',50,210); g.fillText('7 × 8 = 56',420,210); g.beginPath(); g.moveTo(40,260); g.lineTo(360,260); g.moveTo(40,260); g.lineTo(40,350); g.stroke(); g.beginPath(); g.moveTo(40,340); g.bezierCurveTo(120,330,200,280,350,270); g.stroke(); g.fillText('Homework: p. 42',420,330); return CT(c); }
function tickerTex(){ const [c,g]=cv(1024,64); g.fillStyle='#04070c'; g.fillRect(0,0,1024,64); g.font='bold 30px monospace'; let x=10; [['AAPL 232.1','#21d07a'],['NVDA 141.8','#21d07a'],['MSFT 428.0','#ff4d5e'],['SPY 603.2','#21d07a'],['TSLA 351.6','#ff4d5e'],['AMZN 220.4','#21d07a'],['META 612.7','#21d07a'],['BRK.B 456.9','#ff4d5e']].forEach(([t,col])=>{g.fillStyle=col; g.fillText((col==='#21d07a'?'▲ ':'▼ ')+t,x,42); x+=250;}); const t=CT(c,2); return t; }
function calWallTex(){ return screenTex('calendar',3,'DECEMBER 2026'); }
function winTex(night,seed){ const [c,g]=cv(128,256); const r=mkr(seed); g.fillStyle=night?'#0a0e18':'#7f8fa3'; g.fillRect(0,0,128,256);
  for(let y=6;y<250;y+=14)for(let x=6;x<122;x+=14){const on=r()>0.5; g.fillStyle=night?(on?(r()>0.5?'#ffd98a':'#bfe0ff'):'#141a28'):(on?'#c6dcee':'#506274'); g.fillRect(x,y,8,9);}
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }
function globeTex(){ const [c,g]=cv(512,256); g.fillStyle='#2a6fb0'; g.fillRect(0,0,512,256); g.fillStyle='#4a9a52'; const r=mkr(7);
  [[110,80,60,40],[130,160,26,44],[250,70,40,26],[270,150,34,48],[360,70,70,32],[400,170,24,16]].forEach(([x,y,w,h])=>{g.beginPath(); for(let a=0;a<6.3;a+=.5){const rr=.7+r()*.5; g.lineTo(x+Math.cos(a)*w*rr,y+Math.sin(a)*h*rr);} g.fill();}); g.fillStyle='#f4f8ff'; g.fillRect(0,0,512,14); g.fillRect(0,242,512,14); return CT(c,2); }

// ---------- materials ----------
const pbrTex=(n,rep)=>{const f=(k,srgb)=>{const t=texLoader.load(`/assets/ph/tex/${n}_${k}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}; return {map:f('Diffuse',1),normalMap:f('nor_gl'),roughnessMap:f('Rough')};};
const floorMat=new THREE.MeshStandardMaterial({...pbrTex('wood_floor_deck',[10,7]),roughness:1});
const wallMat=new THREE.MeshStandardMaterial({...pbrTex('plaster_grey_04',[3,1]),roughness:1});
const carpetMat=new THREE.MeshStandardMaterial({...pbrTex('concrete_floor_02',[4,3]),color:0x6a7690,roughness:1});
const glassMat=new THREE.MeshStandardMaterial({color:0xa8d4e8,transparent:true,opacity:.12,roughness:.05,metalness:.2,depthWrite:false});
const frameMat=new THREE.MeshStandardMaterial({color:0x14181f,roughness:.4,metalness:.8});
const glowMat=new THREE.MeshBasicMaterial({color:NIGHT?0xffe2a8:0xfff6e0});
const S=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const GOLD=S(0xd9ad3c,.3,.9), WOOD=S(0x8a5a32,.7), DARK=S(0x1a1d24,.5,.4), WHITE=S(0xeeeeee,.5), STEEL=S(0x8c939c,.35,.8);
const box=(w,h,d,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); m.receiveShadow=true; return m;};
const cyl=(rt,rb,h,mat,seg=16,x=0,y=0,z=0)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat); m.position.set(x,y,z); m.castShadow=true; return m;};
const root=new THREE.Group(); scene.add(root);
const FX=14, FZ=9, WALL=3.2, GROUND=-40;

// floor, curtain walls (front too, so the tower reads from outside)
const floor=new THREE.Mesh(new THREE.PlaneGeometry(FX*2,FZ*2),floorMat); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; root.add(floor);
function curtain(x0,z0,x1,z1){ const len=Math.hypot(x1-x0,z1-z0), ang=Math.atan2(z1-z0,x1-x0); const g=new THREE.Group(); g.position.set((x0+x1)/2,0,(z0+z1)/2); g.rotation.y=-ang;
  const gl=box(len,WALL+.6,.04,glassMat); gl.position.y=(WALL+.6)/2; g.add(gl); const n=Math.round(len/3.5);
  for(let i=0;i<=n;i++) g.add(box(.12,WALL+.6,.14,frameMat,-len/2+i*len/n,(WALL+.6)/2,0));
  g.add(box(len,.18,.3,frameMat,0,.09,0)); g.add(box(len,.18,.3,frameMat,0,WALL+.55,0)); root.add(g); }
curtain(-FX,-FZ,FX,-FZ); curtain(-FX,-FZ,-FX,FZ); curtain(FX,-FZ,FX,FZ); curtain(-FX,FZ,FX,FZ);

// ---------- the tower and the city ----------
const tw=[winTex(NIGHT,3),winTex(NIGHT,8),winTex(NIGHT,21)];
const facade=(w,h,d,seed)=>{ const mats=[0,1,2,3,4,5].map(i=>{ const t=tw[seed%3].clone(); t.needsUpdate=true; const horiz=(i===2||i===3); t.repeat.set((i<2?d:w)/5,h/9); return new THREE.MeshStandardMaterial({map:horiz?null:t,color:i===3?0xe9edf1:horiz?0x4a5360:0xffffff,emissiveMap:NIGHT&&!horiz?t:null,emissive:NIGHT&&!horiz?0xffffff:(i===3?0x5a6068:0),emissiveIntensity:NIGHT?.6:0,roughness:.35,metalness:.5}); });
  return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mats); };
const tower=new THREE.Group(); root.add(tower);
const lower=facade(FX*2,-GROUND-.05,FZ*2,1); lower.position.set(0,GROUND+(-GROUND-.05)/2,0); tower.add(lower);
const roof=facade(FX*2+.6,44,FZ*2+.6,2); roof.position.set(0,WALL+.6+22,0); tower.add(roof); // upper floors + roof slab (underside = ceiling)
const ceil=box(FX*2,.1,FZ*2,new THREE.MeshStandardMaterial({color:0xf0f0f0,roughness:.9}),0,WALL+.55,0); ceil.visible=false; root.add(ceil);
const roofCap=box(FX*2+.9,.5,FZ*2+.9,frameMat,0,WALL+.6+44.25,0); tower.add(roofCap);
[[-6,0],[6,2]].forEach(([x,z])=>tower.add(box(3,1.2,3,STEEL,x,WALL+.6+44.8,z))); tower.add(cyl(.12,.2,9,STEEL,8,0,WALL+.6+49,0));

const sky=new THREE.Group(); root.add(sky); sky.position.y=GROUND;
const PITCH=12, SC=12; // one Kenney unit = 12 m
const cityStats={instances:0,types:0};
async function city(){
  const gl=new GLTFLoader(); const types={}; const place={};
  const load=async(path)=>{ if(types[path]) return types[path]; types[path]=(async()=>{const g=await gl.loadAsync(path); let mesh; g.scene.traverse(o=>{if(o.isMesh&&!mesh) mesh=o;}); g.scene.updateMatrixWorld(true); return {geometry:mesh.geometry,material:mesh.material,m0:mesh.matrixWorld.clone()};})(); return types[path]; };
  const add=(path,x,z,ry,sy=1)=>{(place[path]=place[path]||[]).push([x,z,ry,sy]);};
  const C='/assets/city/';
  const hi=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e'];
  const mid=['building-a','building-b','building-c','building-d','building-e','building-f','building-g','building-h','building-i','building-j','building-k','building-l','building-m','building-n'];
  const lo=['low-detail-building-a','low-detail-building-b','low-detail-building-c','low-detail-building-d','low-detail-building-e','low-detail-building-f','low-detail-building-g','low-detail-building-h','low-detail-building-i','low-detail-building-j','low-detail-building-k','low-detail-building-l','low-detail-building-m','low-detail-building-n'];
  const R=13;
  for(let ci=-R;ci<=R;ci++)for(let cj=-R;cj<=R;cj++){
    const x=ci*PITCH,z=cj*PITCH; if(Math.abs(ci)<=1&&Math.abs(cj)<=1) continue; // the tower's own block
    const rx=((ci+2)%4+4)%4===0, rz=((cj+2)%4+4)%4===0;
    if(rx&&rz) add(C+'roads/road-crossroad.glb',x,z,0); else if(rx) add(C+'roads/road-straight.glb',x,z,Math.PI/2); else if(rz) add(C+'roads/road-straight.glb',x,z,0);
    else { const d=Math.hypot(ci,cj); const pool=d<5?(rnd()<.55?hi:mid):d<8?(rnd()<.2?hi:mid):lo; const t=pool[Math.floor(rnd()*pool.length)]; const sy=(pool===lo||pool===mid)?.9+rnd()*.5:1; add(C+'commercial/'+t+'.glb',x+(rnd()-.5)*1.2,z+(rnd()-.5)*1.2,[0,Math.PI/2,Math.PI,-Math.PI/2][Math.floor(rnd()*4)],sy); }
  }
  for(const p of Object.keys(place)) await load(p);
  for(const [p,list] of Object.entries(place)){ const t=await types[p]; const mat=t.material.clone(); mat.color.setScalar(NIGHT?.5:.6); mat.roughness=.8; mat.metalness=0; const im=new THREE.InstancedMesh(t.geometry,mat,list.length); const m=new THREE.Matrix4(),pl=new THREE.Matrix4(); const sc=new THREE.Matrix4();
    list.forEach(([x,z,ry,sy],i)=>{ pl.compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),ry),new THREE.Vector3(SC,SC*sy,SC)); m.multiplyMatrices(pl,t.m0); im.setMatrixAt(i,m);});
    im.frustumCulled=false; sky.add(im); cityStats.instances+=list.length; cityStats.types++; }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.MeshStandardMaterial({color:NIGHT?0x0b0d14:0x4b5058,roughness:1})); ground.rotation.x=-Math.PI/2; ground.position.y=-.05; ground.receiveShadow=false; sky.add(ground);
  scene.fog=new THREE.Fog(NIGHT?0x0b1020:0xa9bdd2,260,900);
}

// ---------- helpers ----------
function put(o,x,y,z,ry=0){ if(!o) return null; o.position.set(x,y,z); o.rotation.y=ry; root.add(o); return o; }
function put2(g,o,x,y,z,ry=0){ if(!o) return null; o.position.set(x,y,z); o.rotation.y=ry; g.add(o); return o; }
const lights=[];
function glowLight(x,y,z,color,intensity,dist){ if(!NIGHT) return; const l=new THREE.PointLight(color,intensity,dist,2); l.position.set(x,y,z); root.add(l); lights.push(l); }
function monitor(parent,x,y,z,tex,w=.62,ry=0){ const g=new THREE.Group(); const fr=box(w,w*.58,.03,S(0x0e1218,.4)); fr.position.y=w*.29+.12; fr.castShadow=true; g.add(fr);
  const sc=new THREE.Mesh(new THREE.PlaneGeometry(w-.04,w*.58-.04),new THREE.MeshBasicMaterial({map:tex})); sc.position.set(0,w*.29+.12,.017); g.add(sc);
  g.add(cyl(.03,.05,.14,DARK,12,0,.07,0)); g.add(box(.22,.015,.14,frameMat,0,.01,0)); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g); return g; }
function wallScreen(parent,x,y,z,tex,w,h,ry=0){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex})); m.position.set(x,y,z); m.rotation.y=ry; parent.add(m); const f=box(w+.08,h+.08,.04,frameMat,x,y,z-.025*Math.cos(ry)); f.rotation.y=ry; parent.add(f); return m; }
function deskSet(g,o){ const d=inst('desk'), ds=d.userData.size, dz=o.dz, dx=o.dx||0; put2(g,d,dx,0,dz,0); const top=ds.y;
  const ch=inst('chair'); put2(g,ch,dx,0,dz+ds.z/2+.55,Math.PI+(o.chairRot||0));
  const n=o.screens||1; for(let i=0;i<n;i++){ const sx=dx+(n===1?0:(i-(n-1)/2)*.64); monitor(g,sx,top,dz-.12,screenTex(o.kind||'hud',(o.seed||1)+i,o.label),o.w||.62); }
  if(o.kb!==false) put2(g,inst('kb'),dx,top,dz+.3,Math.PI); return {top,ds}; }
function featureWall(rg,Wd,Dp,side,frac,col=0xd9d4cc){ const w=Wd*frac; const m=box(w,WALL,.1,new THREE.MeshStandardMaterial({color:col,roughness:.9}),side*(Wd/2-w/2-.05),WALL/2,-Dp/2+.08); m.castShadow=false; rg.add(m); return {cx:side*(Wd/2-w/2-.05),w,z:-Dp/2+.14}; }
function pot(g,x,z,s=1){ put2(g,inst(rnd()>.5?'plant':'plant2'),x,0,z); }

// ---------- custom props ----------
function rackUnit(h=1.9){ const g=new THREE.Group(); g.add(box(.6,h,.8,DARK,0,h/2,0)); const [c,cx]=cv(64,256); cx.fillStyle='#0a0d12'; cx.fillRect(0,0,64,256); const r=mkr(5);
  for(let i=0;i<22;i++){cx.fillStyle='#1b2230'; cx.fillRect(4,4+i*11,56,9); for(let k=0;k<4;k++){cx.fillStyle=r()>.3?(r()>.5?'#2cff9a':'#38a8ff'):'#ff9a2c'; cx.fillRect(8+k*7,7+i*11,3,3);}}
  const f=new THREE.Mesh(new THREE.PlaneGeometry(.56,h-.1),new THREE.MeshBasicMaterial({map:CT(c,2)})); f.position.set(0,h/2,.405); g.add(f); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function scales(){ const g=new THREE.Group(); g.add(cyl(.14,.18,.04,GOLD,20,0,.02,0)); g.add(cyl(.02,.02,.5,GOLD,10,0,.27,0)); g.add(box(.56,.02,.03,GOLD,0,.53,0));
  [-.26,.26].forEach(x=>{ g.add(cyl(.001,.001,.2,GOLD,3,x,.43,0)); const pan=cyl(.09,.06,.015,GOLD,16,x,.33,0); g.add(pan); [[-.07,0],[.07,0],[0,.07],[0,-.07]].forEach(([a,b])=>{const l=cyl(.002,.002,.22,GOLD,3,x+a*.8,.44,b*.8); l.rotation.z=a*2.2; l.rotation.x=-b*2.2; g.add(l);}); }); return g; }
function globe(){ const g=new THREE.Group(); const tex=globeTex(); const s=new THREE.Mesh(new THREE.SphereGeometry(.22,24,16),new THREE.MeshStandardMaterial({map:tex,roughness:.5})); s.position.y=.55; s.rotation.z=.4; s.castShadow=true; g.add(s);
  g.add(cyl(.02,.03,.35,GOLD,8,0,.17,0)); g.add(cyl(.12,.14,.03,WOOD,16,0,.015,0)); const ring=new THREE.Mesh(new THREE.TorusGeometry(.25,.008,6,32),GOLD); ring.position.y=.55; ring.rotation.y=Math.PI/2; g.add(ring); return g; }
function safe(){ const g=new THREE.Group(); g.add(box(.7,.8,.65,S(0x2c3138,.45,.7),0,.4,0)); g.add(box(.56,.66,.04,S(0x1c2025,.4,.8),0,.42,.33)); g.add(cyl(.09,.09,.03,STEEL,20,0,.46,.355)).rotation.x=Math.PI/2; const h=cyl(.012,.012,.2,GOLD,8,.17,.4,.36); h.rotation.z=Math.PI/2; g.add(h); g.add(box(.08,.04,.01,S(0xffd24a,.4),-.18,.62,.35)); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function mannequin(){ const g=new THREE.Group(); const sk=S(0xd8d2c8,.6); g.add(cyl(.02,.02,1.0,STEEL,8,0,.5,0)); g.add(cyl(.16,.2,.03,STEEL,16,0,.015,0));
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.15,.5,6,14),sk); torso.position.y=1.15; torso.scale.set(1,1,.7); g.add(torso); const hd=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),sk); hd.position.y=1.62; hd.scale.y=1.2; g.add(hd);
  const dress=new THREE.Mesh(new THREE.CylinderGeometry(.16,.3,.5,18,1,true),new THREE.MeshStandardMaterial({color:0xc03a68,roughness:.7,side:THREE.DoubleSide})); dress.position.y=.85; g.add(dress);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.15,.17,.3,18,1,true),new THREE.MeshStandardMaterial({color:0xc03a68,roughness:.7,side:THREE.DoubleSide})); top.position.y=1.2; g.add(top); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function easel(){ const g=new THREE.Group(); [[-.35,.2],[.35,.2],[0,-.35]].forEach(([x,z],i)=>{const l=box(.04,1.9,.04,WOOD,x*.5,.95,z*.5); l.rotation.z=-x*.35; l.rotation.x=z*.2; g.add(l);});
  g.add(box(.72,.04,.05,WOOD,0,.55,.18)); const cv0=box(.7,.92,.025,WHITE,0,1.2,.2); g.add(cv0); const [c,x]=cv(256,340); const gr=x.createLinearGradient(0,0,256,340); gr.addColorStop(0,'#ff8a5c'); gr.addColorStop(.5,'#c04a8a'); gr.addColorStop(1,'#2d3a8c'); x.fillStyle=gr; x.fillRect(0,0,256,340); x.fillStyle='rgba(255,255,255,.7)'; x.beginPath(); x.arc(170,110,48,0,7); x.fill();
  const p=new THREE.Mesh(new THREE.PlaneGeometry(.66,.88),new THREE.MeshBasicMaterial({map:CT(c,2)})); p.position.set(0,1.2,.215); g.add(p); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function tablet(){ const g=new THREE.Group(); g.add(box(.46,.015,.3,DARK,0,.008,0)); const [c,x]=cv(256,160); x.fillStyle='#10151c'; x.fillRect(0,0,256,160); x.strokeStyle='#7fd8ff'; x.lineWidth=4; x.beginPath(); x.moveTo(30,110); x.bezierCurveTo(80,20,140,150,220,50); x.stroke();
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.4,.25),new THREE.MeshBasicMaterial({map:CT(c,2)})); s.rotation.x=-Math.PI/2; s.position.y=.018; g.add(s); const pen=cyl(.006,.006,.18,WHITE,8,.2,.02,.1); pen.rotation.z=Math.PI/2; pen.rotation.y=.5; g.add(pen); return g; }
function swatches(n=10){ const g=new THREE.Group(); const pal=[0xe85d75,0xf4a259,0x5b8e7d,0xbc4b51,0x8cb369,0x2d4059,0xf2d0a9,0x7b6d8d,0xffd166,0x06d6a0];
  for(let i=0;i<n;i++){ const b=box(.12,.5,.02,S(pal[i%10],.6),(i-(n-1)/2)*.14,0,0); g.add(b);} g.add(box(n*.14+.06,.62,.015,WHITE,0,0,-.012)); return g; }
function tripod(){ const g=new THREE.Group(); [0,2.1,4.2].forEach(a=>{const l=cyl(.012,.018,1.25,DARK,6,Math.cos(a)*.22,.58,Math.sin(a)*.22); l.rotation.z=Math.cos(a)*.3; l.rotation.x=-Math.sin(a)*.3; g.add(l);}); g.add(cyl(.05,.05,.06,STEEL,12,0,1.2,0)); const cam=inst('camera'); if(cam){cam.position.set(0,1.23,0); cam.scale.multiplyScalar(1.2); g.add(cam);} else g.add(box(.2,.14,.1,DARK,0,1.3,0)); return g; }
function ringLight(){ const g=new THREE.Group(); g.add(cyl(.015,.03,1.7,DARK,8,0,.85,0)); [0,2.1,4.2].forEach(a=>{const l=cyl(.01,.012,.5,DARK,6,Math.cos(a)*.15,.12,Math.sin(a)*.15); l.rotation.z=Math.cos(a)*.7; l.rotation.x=-Math.sin(a)*.7; g.add(l);});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.26,.035,10,40),new THREE.MeshBasicMaterial({color:0xfff6e8})); ring.position.y=1.7; g.add(ring); const rim=new THREE.Mesh(new THREE.TorusGeometry(.26,.045,6,40),DARK); rim.position.set(0,1.7,-.02); g.add(rim); return g; }
function yogaMat(c=0x2fa38c){ const g=new THREE.Group(); g.add(box(.62,.02,1.7,S(c,.9),0,.011,0)); const roll=cyl(.06,.06,.62,S(0x7a5fd6,.9),16,0,.06,0); roll.rotation.z=Math.PI/2; roll.position.set(0,.06,1.25); g.add(roll); return g; }
function waterStation(){ const g=new THREE.Group(); g.add(box(.42,.95,.42,S(0xdfe5ea,.4,.2),0,.475,0)); const bot=cyl(.14,.14,.4,new THREE.MeshStandardMaterial({color:0x78c8ff,transparent:true,opacity:.55,roughness:.1}),20,0,1.15,0); g.add(bot); g.add(cyl(.05,.12,.08,WHITE,12,0,.92+.0,0)).position.y=.97;
  g.add(box(.1,.04,.06,S(0x3a8ad8),-.07,.62,.22)); g.add(box(.1,.04,.06,S(0xd8453a),.07,.62,.22)); g.add(box(.24,.015,.14,STEEL,0,.4,.25)); for(let i=0;i<3;i++) g.add(cyl(.032,.026,.08,WHITE,10,-.08+i*.08,.82,.26)); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function phoneHeadset(){ const g=new THREE.Group(); g.add(box(.2,.05,.24,DARK,0,.025,0)); const hs=box(.14,.025,.06,S(0x20252d,.4),0,.07,-.02); g.add(hs); g.add(box(.18,.02,.1,S(0x20252d,.4),0,.055,.1));
  const band=new THREE.Mesh(new THREE.TorusGeometry(.1,.012,8,24,Math.PI),DARK); band.position.set(.36,.1,0); band.rotation.set(0,0,0); g.add(band); [-.1,.1].forEach(x=>g.add(cyl(.035,.035,.03,DARK,12,.36+x,.1,0)).rotation.z=Math.PI/2); const mic=cyl(.004,.004,.1,DARK,6,.46,.07,.05); mic.rotation.x=Math.PI/2; g.add(mic); return g; }
function diploma(){ const g=new THREE.Group(); g.add(box(.62,.46,.03,GOLD,0,0,0)); const [c,x]=cv(310,230); x.fillStyle='#f4eed8'; x.fillRect(0,0,310,230); x.strokeStyle='#8a6a1a'; x.lineWidth=4; x.strokeRect(10,10,290,210); x.fillStyle='#2a1c04'; x.textAlign='center'; x.font='bold 22px serif'; x.fillText('JURIS DOCTOR',155,60); x.font='15px serif'; x.fillText('A.I.S.H.A. — Counsel to the Empire',155,100); x.fillRect(60,170,80,2); x.fillStyle='#b8860b'; x.beginPath(); x.arc(230,165,22,0,7); x.fill();
  const p=new THREE.Mesh(new THREE.PlaneGeometry(.56,.4),new THREE.MeshBasicMaterial({map:CT(c,2)})); p.position.z=.02; g.add(p); return g; }
function printer(){ const g=new THREE.Group(); g.add(box(.5,.25,.4,S(0xd9dde2,.5),0,.125,0)); g.add(box(.36,.01,.2,WHITE,0,.26,-.02)); return g; }
function ledStrip(w,tex){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/16),new THREE.MeshBasicMaterial({map:tex})); return m; }

// ---------- offices ----------
const ROOMS=[
 {id:'haven',n:'H.A.V.E.N.',s:'wellness',x0:-14,x1:-10,z0:-9,z1:-4.5,face:'z',col:'#7ee0a8'},
 {id:'jarvis',n:'J.A.R.V.I.S.',s:'engineering · COO',x0:-10,x1:-6,z0:-9,z1:-4.5,face:'z',col:'#7fb8ff'},
 {id:'ara',n:'A.R.A.',s:'executive assistant',x0:-6,x1:3.5,z0:-9,z1:-3.5,face:'z',col:'#ff9fd0',big:true},
 {id:'selene',n:'S.E.L.E.N.E.',s:'creative director',x0:3.5,x1:8.5,z0:-9,z1:-4.5,face:'z',col:'#d9a6ff'},
 {id:'steph',n:'S.T.E.P.H.A.N.I.E.',s:'teacher',x0:8.5,x1:14,z0:-9,z1:-4.5,face:'z',col:'#ffd24a'},
 {id:'atlas',n:'A.T.L.A.S.',s:'wealth strategy',x0:-14,x1:-10,z0:-4.5,z1:-0.5,face:'x',col:'#ffb35c'},
 {id:'rogue',n:'R.O.G.U.E.',s:'video editing',x0:-14,x1:-10,z0:-0.5,z1:3.5,face:'x',col:'#ff6b6b'},
 {id:'aisha',n:'A.I.S.H.A.',s:'legal counsel',x0:10,x1:14,z0:-4.5,z1:-0.5,face:'-x',col:'#9fe3ff'},
 {id:'talon',n:'T.A.L.O.N.',s:'trading desk',x0:10,x1:14,z0:-0.5,z1:5.5,face:'-x',col:'#21d07a',talon:true}];
const roomGroups={};
function wallSeg(g,len,x,solid){ const m=solid?box(len,WALL,.1,wallMat):box(len,WALL,.04,glassMat); m.position.set(x,WALL/2,0); g.add(m); g.add(box(len,.08,.14,frameMat,x,WALL,0)); }
function buildRoom(r){
  const rg=new THREE.Group(); const cx=(r.x0+r.x1)/2, cz=(r.z0+r.z1)/2; rg.position.set(cx,0,cz); let Wd,Dp;
  if(r.face==='z'){Wd=r.x1-r.x0;Dp=r.z1-r.z0;} else if(r.face==='x'){rg.rotation.y=Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;} else {rg.rotation.y=-Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;}
  root.add(rg); roomGroups[r.id]={rg,Wd,Dp};
  const cp=new THREE.Mesh(new THREE.PlaneGeometry(Wd-.2,Dp-.2),carpetMat); cp.rotation.x=-Math.PI/2; cp.position.y=.01; cp.receiveShadow=true; rg.add(cp);
  const dg=1.2, half=(Wd-dg)/2; const f=new THREE.Group(); f.position.z=Dp/2-.02; rg.add(f);
  wallSeg(f,half,-(dg/2+half/2),false); wallSeg(f,half,(dg/2+half/2),false);
  f.add(box(dg+.2,.12,.14,frameMat,0,2.4,0)); [-dg/2,dg/2].forEach(x=>f.add(box(.1,2.4,.14,frameMat,x,1.2,0))); f.add(box(dg,WALL-2.4,.04,glassMat,0,2.4+(WALL-2.4)/2,0));
  [-1,1].forEach(s=>{ const sw=new THREE.Group(); sw.position.set(s*(Wd/2-.02),0,0); sw.rotation.y=Math.PI/2; rg.add(sw); wallSeg(sw,Dp,0,!!r.big); });
  // door nameplates: sign over the door + brass plaque at eye height beside it
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.375),new THREE.MeshBasicMaterial({map:labelTex(r.n,r.s,r.col),transparent:true})); sign.position.set(0,2.8,Dp/2+.05); rg.add(sign);
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(.5,.25),new THREE.MeshBasicMaterial({map:plaqueTex(r.n,r.s)})); pl.position.set(dg/2+.3,1.45,Dp/2+.085); rg.add(pl);
  const pl2=box(.54,.29,.02,GOLD,dg/2+.3,1.45,Dp/2+.065); rg.add(pl2);
  ({talon:talonRoom,ara:araRoom,haven:havenRoom,jarvis:jarvisRoom,selene:seleneRoom,steph:stephRoom,atlas:atlasRoom,rogue:rogueRoom,aisha:aishaRoom}[r.id])(rg,Wd,Dp,r);
  glowLight(cx,2.6,cz,r.talon?0x58ffb0:0xffe2b8,r.big?22:9,r.big?12:7); return rg; }

function araRoom(rg,Wd,Dp){ const bz=-Dp/2; // executive assistant: calendar wall, tidy desk, back-office feel
  const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(2.3); put2(rg,rug,0,.015,.6);}
  const fw=featureWall(rg,Wd,Dp,-1,.42,0xe6dfd6); wallScreen(rg,fw.cx,1.7,fw.z,calWallTex(),2.9,1.9);
  const fw2=featureWall(rg,Wd,Dp,1,.3,0xd9d4cc); wallScreen(rg,fw2.cx,1.75,fw2.z,screenTex('hud',9,'A.R.A. • TODAY'),1.8,1.1);
  const d=deskSet(rg,{dz:bz+1.8,dx:-.2,seed:50,kind:'hud',screens:2,label:'INBOX • TASKS'}); // tidy: laptop, headset, books, one lamp
  put2(rg,phoneHeadset(),1.0,d.top,bz+1.6,-.4); put2(rg,inst('laptop'),-1.2,d.top,bz+1.95,.2); put2(rg,inst('deskLamp'),-1.15,d.top,bz+1.5,.6); put2(rg,inst('books'),1.1,d.top,bz+2.05,0);
  const sf=inst('sofa'); put2(rg,sf,-2.4,0,Dp/2-1.3,Math.PI); put2(rg,inst('coffee'),-2.4,0,Dp/2-2.4,0); put2(rg,inst('armchair'),.2,0,Dp/2-2.4,-Math.PI/2);
  put2(rg,inst('filing'),3.3,0,bz+.7,0); put2(rg,inst('filing'),3.3,0,bz+1.5,0); put2(rg,inst('bookcaseC'),-4.3,0,bz+.4,0); put2(rg,inst('printer')||printer(),3.7,0,Dp/2-1.0,0);
  [[Wd/2-.5,Dp/2-.6],[-Wd/2+.6,Dp/2-.7]].forEach(([x,z])=>put2(rg,inst('plant'),x,0,z)); put2(rg,inst('lamp'),2.6,0,Dp/2-.9,0); put2(rg,inst('clock'),.9,2.5,bz+.2,0).rotation.x=0; }
function jarvisRoom(rg,Wd,Dp){ const bz=-Dp/2; // engineer, COO: racks, code screens, electronics bench
  [-1.5,-.8,-.1].forEach((x,i)=>put2(rg,rackUnit(),x,0,bz+.55,0)); const rk=inst('rack'); put2(rg,rk,1.6,0,bz+.45,0);
  const d=deskSet(rg,{dz:bz+2.3,dx:.6,seed:30,kind:'code',screens:3,label:'jarvis ~ $',w:.55});
  const bench=box(1.8,.06,.7,S(0x3a3f47,.5,.5),-.9,.85,Dp/2-.9); bench.castShadow=true; rg.add(bench); [-1.7,.1].forEach(x=>[Dp/2-1.15,Dp/2-.65].forEach(z=>rg.add(box(.06,.85,.06,STEEL,x,.43,z))));
  const pcb=new THREE.Mesh(new THREE.PlaneGeometry(.4,.28),new THREE.MeshStandardMaterial({color:0x0e6b3a,roughness:.5})); pcb.rotation.x=-Math.PI/2; pcb.position.set(-1.2,.885,Dp/2-.9); rg.add(pcb); for(let i=0;i<6;i++) rg.add(box(.05,.02,.05,DARK,-1.32+i*.05,.9,Dp/2-.95+(i%2)*.1));
  const sc=box(.34,.26,.22,S(0xc9ccd2,.5),-.55,1.0,Dp/2-.8); rg.add(sc); const [c,x]=cv(128,96); x.fillStyle='#021'; x.fillRect(0,0,128,96); x.strokeStyle='#4dff9a'; x.lineWidth=3; x.beginPath(); for(let i=0;i<128;i++){const y=48+Math.sin(i*.25)*26; i?x.lineTo(i,y):x.moveTo(i,y);} x.stroke();
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.24,.17),new THREE.MeshBasicMaterial({map:CT(c,2)})); scr.position.set(-.55,1.03,Dp/2-.685); rg.add(scr); put2(rg,inst('deskLamp'),-1.6,.88,Dp/2-.9,1); put2(rg,inst('stool'),-.9,0,Dp/2-.2,0); put2(rg,inst('box'),Wd/2-.4,0,Dp/2-.5,.3); put2(rg,inst('plant2'),-Wd/2+.4,0,Dp/2-.4); }
function seleneRoom(rg,Wd,Dp){ const bz=-Dp/2; // creative director: mood boards, swatches, tablet, easel + mannequin
  const fw=featureWall(rg,Wd,Dp,-1,.62,0xe9e2ee); [-.9,.3,1.5].forEach((dx,i)=>{ const m=wallScreen(rg,fw.cx-.8+dx,1.75+(i%2)*.15,fw.z,moodTex(i+3),1.05,1.05); });
  const sw=swatches(10); sw.position.set(fw.cx-.8,.95,fw.z+.02); rg.add(sw);
  const d=deskSet(rg,{dz:bz+1.9,dx:1.0,seed:70,kind:'hud',screens:1,label:'BRAND • BLESSED VISIONARY',w:.8,kb:false}); put2(rg,tablet(),1.0,d.top,bz+2.25,0); put2(rg,inst('deskLamp'),1.7,d.top,bz+1.7,-.7);
  put2(rg,easel(),-1.2,0,Dp/2-1.5,.5); put2(rg,mannequin(),Wd/2-.5,0,Dp/2-1.2,-.5); put2(rg,inst('plant2'),Wd/2-.4,0,bz+.5); const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(.7); put2(rg,rug,.4,.015,.7);} put2(rg,inst('relax'),-Wd/2+.8,0,Dp/2-.5,Math.PI*.8); put2(rg,inst('pillow'),-1.7,.0,Dp/2-1.0,0); }
function stephRoom(rg,Wd,Dp){ const bz=-Dp/2; // teacher: bookshelves, chalkboard, globe, reading chair
  const fw=featureWall(rg,Wd,Dp,-1,.5,0xdcd4c4); wallScreen(rg,fw.cx,1.75,fw.z,chalkTex(),2.2,1.1); put2(rg,inst('woodshelf'),Wd/2-.7,0,bz+.4,0); put2(rg,inst('bookcase'),Wd/2-1.9,0,bz+.35,0);
  const d=deskSet(rg,{dz:bz+2.0,dx:-.2,seed:80,kind:'docs',screens:1,label:'LESSON PLAN',w:.55,kb:false}); put2(rg,globe(),-1.0,d.top,bz+1.9,0); put2(rg,inst('encyc'),.6,d.top,bz+1.85,0); put2(rg,inst('books'),.9,d.top,bz+2.1,.3);
  put2(rg,inst('relax'),Wd/2-1.1,0,Dp/2-1.1,-Math.PI*.75); put2(rg,inst('lamp'),Wd/2-.45,0,Dp/2-.55,0); put2(rg,inst('chalk'),-Wd/2+.7,0,Dp/2-1.0,.4); put2(rg,inst('plant'),-Wd/2+.4,0,bz+.3); const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(.6); put2(rg,rug,Wd/2-1.1,.015,Dp/2-1.1);} }
function atlasRoom(rg,Wd,Dp){ const bz=-Dp/2; // wealth strategist: ticker strip, safe, ledger / portfolio screen
  const fw=featureWall(rg,Wd,Dp,1,.7,0xd6d0c6); const tk=ledStrip(Wd*.64,tickerTex()); tk.position.set(fw.cx,2.55,fw.z); rg.add(tk); const tk2=ledStrip(Wd*.64,tickerTex()); tk2.position.set(fw.cx,2.35,fw.z); tk2.material.map.offset.x=.37; rg.add(tk2);
  wallScreen(rg,fw.cx,1.5,fw.z,screenTex('portfolio',11),1.5,.94);
  const d=deskSet(rg,{dz:bz+1.3,dx:-.1,seed:90,kind:'portfolio',screens:2,label:'',w:.6,kb:true}); put2(rg,inst('bookset'),.9,d.top,bz+1.4,.2); const lg=box(.34,.04,.24,S(0x6a1f1f,.6),-.9,d.top+.02,bz+1.55); rg.add(lg);
  put2(rg,safe(),-Wd/2+.55,0,bz+.55,.3); put2(rg,inst('filing'),Wd/2-.4,0,bz+1.9,-Math.PI/2); put2(rg,inst('plant2'),-Wd/2+.4,0,Dp/2-.5); }
function havenRoom(rg,Wd,Dp){ const bz=-Dp/2; // doctor / wellness: plants, yoga mat, vitals monitor, water station
  const fw=featureWall(rg,Wd,Dp,1,.4,0xdfe9e0); wallScreen(rg,fw.cx,1.7,fw.z,screenTex('vitals',4),1.4,.88);
  const d=deskSet(rg,{dz:bz+1.4,dx:-.7,seed:100,kind:'docs',screens:1,label:'PATIENT: MR. BURRUS',w:.5}); put2(rg,inst('plant2'),-Wd/2+.3,d.top,bz+1.2).scale.multiplyScalar(.4);
  const ym=yogaMat(); put2(rg,ym,.45,0,.3,.1); put2(rg,waterStation(),Wd/2-.4,0,bz+.45,0); [[-Wd/2+.35,bz+.4],[Wd/2-.4,Dp/2-.5],[-Wd/2+.4,Dp/2-.5]].forEach(([x,z])=>put2(rg,inst('plant'),x,0,z)); put2(rg,inst('planter'),-.2,0,bz+.35,0); put2(rg,inst('plant2'),Wd/2-1.0,0,Dp/2-.4); put2(rg,inst('cactus'),-.9,d.top,bz+1.2); }
function rogueRoom(rg,Wd,Dp){ const bz=-Dp/2; // video editor: editing bay with timeline monitors, camera on tripod, ring light
  const fw=featureWall(rg,Wd,Dp,-1,.5,0x2b2d36); wallScreen(rg,fw.cx,1.7,fw.z,screenTex('timeline',12,'REEL 07'),1.8,1.12);
  const d=deskSet(rg,{dz:bz+1.4,dx:.5,seed:110,kind:'timeline',screens:3,label:'EDIT • 9:16',w:.62}); put2(rg,inst('speaker'),-.45,d.top,bz+1.2,.3).scale.multiplyScalar(.55); put2(rg,inst('speaker'),1.45,d.top,bz+1.2,-.3).scale.multiplyScalar(.55);
  put2(rg,tripod(),-Wd/2+.55,0,Dp/2-.9,.8); put2(rg,ringLight(),-Wd/2+1.3,0,Dp/2-.4,.2); put2(rg,inst('box'),Wd/2-.35,0,Dp/2-.5,.2); }
function aishaRoom(rg,Wd,Dp){ const bz=-Dp/2; // legal counsel: law books, scales of justice, filing cabinets, diploma
  const fw=featureWall(rg,Wd,Dp,1,.65,0xd8d0c0); const dp=diploma(); dp.position.set(fw.cx,1.75,fw.z+.02); rg.add(dp); put2(rg,inst('woodshelf'),fw.cx-.9,0,bz+.35,0);
  const d=deskSet(rg,{dz:bz+1.6,dx:-.3,seed:120,kind:'docs',screens:1,label:'CONTRACT — DRAFT',w:.55,kb:true}); put2(rg,scales(),.6,d.top,bz+1.45,.2); put2(rg,inst('encyc'),-1.0,d.top,bz+1.7,.1); put2(rg,inst('bookset'),.1,d.top,bz+1.95,.5);
  [0,.55].forEach(i=>put2(rg,inst('drawer'),-Wd/2+.4+i,0,Dp/2-.5,Math.PI/2)); put2(rg,inst('filing'),-Wd/2+.4,0,Dp/2-1.4,Math.PI/2); put2(rg,inst('plant'),Wd/2-.4,0,Dp/2-.5); put2(rg,inst('lamp'),Wd/2-.5,0,bz+.5); }
function talonRoom(rg,Wd,Dp,r){ const bz=-Dp/2; const dsz=inst('desk').userData.size; [-1.8,0,1.8].forEach(x=>put2(rg,inst('desk'),x,0,bz+1.1,0)); const top=dsz.y;
  const labels=['XAUUSD 15m','BTCUSD 15m','NAS100 15m','EURUSD 1H','GBPUSD 1H','USDJPY 1H'];
  [-1.3,0,1.3].forEach((x,i)=>{ monitor(rg,x*1.35,top,bz+.95,screenTex('chart',10+i,labels[i]),1.05); monitor(rg,x*1.35,top+.62,bz+.9,screenTex('chart',20+i,labels[i+3]),.95); });
  put2(rg,inst('chair'),0,0,bz+2.0,Math.PI+.2); put2(rg,inst('stool'),2.3,0,bz+2.3,0);
  const tk=new THREE.Mesh(new THREE.PlaneGeometry(Wd-.4,.18),new THREE.MeshBasicMaterial({map:screenTex('chart',99,'XAU 3,568.11 ▲ +0.4%   BTC 98,420 ▲ +1.2%   NAS 21,540 ▼ -0.2%')})); tk.position.set(0,2.55,bz+.06); rg.add(tk);
  put2(rg,inst('lamp'),Wd/2-.5,0,Dp/2-.8); put2(rg,inst('plant'),-Wd/2+.5,0,bz+.5); const gl=new THREE.PointLight(0x2fe08a,NIGHT?8:2,6,2); gl.position.set(0,1.6,bz+1.8); rg.add(gl); }

// ---------- open floor: coffee station, whiteboard, clutter, people ----------
function figure(col,x,z,ry,phase=0,tag){ const a=new THREE.Group(); const mat=S(col,.6), skin=S(0xe0b898,.6);
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.5,4,12),mat); body.position.y=1.1; body.castShadow=true; a.add(body); const head=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),skin); head.position.y=1.72; head.castShadow=true; a.add(head);
  [-1,1].forEach(s=>{const lg=box(.11,.78,.12,DARK,s*.1,.4,0); lg.castShadow=true; lg.geometry.translate(0,-.39,0); lg.position.set(s*.1,.8,0); lg.rotation.x=s*Math.sin(phase)*.5; a.add(lg); const arm=box(.08,.6,.09,mat,s*.27,1.3,0); arm.geometry.translate(0,-.3,0); arm.rotation.x=-s*Math.sin(phase)*.4; arm.castShadow=true; a.add(arm);});
  if(tag){ const [c,g]=cv(256,64); g.fillStyle='rgba(8,14,24,.8)'; g.fillRect(0,0,256,64); g.fillStyle='#fff'; g.font='bold 30px sans-serif'; g.textAlign='center'; g.fillText(tag,128,44); const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:CT(c,2),depthTest:false,transparent:true})); sp.scale.set(.6,.15,1); sp.position.y=2.15; sp.renderOrder=9; a.add(sp);}
  a.position.set(x,0,z); a.rotation.y=ry; root.add(a); return a; }
function buildFloor(){
  // coffee station: counter run on the right side of the open floor, with stools
  const cx0=6.0, cz=3.2; const coffeeBar=new THREE.Group(); coffeeBar.position.set(cx0,0,cz); root.add(coffeeBar);
  [-1.5,-.5,.5,1.5].forEach((x,i)=>{ const c=inst(i==1?'cabD':'cab'); put2(coffeeBar,c,x,0,0,0); });
  const top=.9; coffeeBar.add(box(4.1,.05,.95,S(0x2b2f36,.3,.4),0,top+.02,.0)); [-1.5,-.6,.5,1.4].forEach((x,i)=>{});
  const cm=inst('coffeeMachine'); put2(coffeeBar,cm,-1.2,top+.045,-.05,0); put2(coffeeBar,inst('blender'),-.1,top+.045,-.1,0); put2(coffeeBar,inst('kmicro'),1.5,top+.045,-.05,0);
  const mugs=[[0x9cd0ff,.2],[0xff8a6b,.45],[0xffffff,.7],[0xffd166,.95],[0x7ee0a8,1.2]]; mugs.forEach(([c,x],i)=>{ const m=cyl(.045,.04,.09,S(c,.4),14,x-.2+i*.0,top+.1,.2); coffeeBar.add(m); const hd=new THREE.Mesh(new THREE.TorusGeometry(.03,.008,6,10),S(c,.4)); hd.position.set(x-.2+.06,top+.1,.2); coffeeBar.add(hd);});
  coffeeBar.add(box(.34,.02,.22,WOOD,.2,top+.055,.28)); const sh=box(4.1,.05,.35,WOOD,0,1.75,-.32); coffeeBar.add(sh); [-1.5,-.5,.5,1.5].forEach(x=>put2(coffeeBar,inst('cabUp'),x,1.2,-.32,0)); // upper cabinets under shelf row
  [[0xffffff,-1.9],[0xffd166,-1.55],[0xff8a6b,-1.2]].forEach(([c,x])=>coffeeBar.add(cyl(.045,.04,.09,S(c,.4),14,x,1.805,-.3)));
  coffeeBar.add(box(4.1,1.7,.06,S(0xc9c2b4,.9),0,.85,-.62)); // backsplash wall behind the counter
  const sg=[[-1.2,1.0],[-.2,1.0],[.8,1.0],[1.8,1.0]]; sg.forEach(([x,z])=>put2(coffeeBar,inst('stool'),x,0,z,0));
  put2(coffeeBar,inst('fridge'),2.55,0,-.1,Math.PI*.0); put2(coffeeBar,inst('trash'),-2.25,0,.1); put2(coffeeBar,inst('plant'),2.65,0,.9);
  // lounge in the middle (kept from look test 1)
  const bx=-1,bz=4.2; const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(1.2); put(rug,bx,.015,bz,0);} put(inst('sofa'),bx,0,bz+1.6,Math.PI); put(inst('sofa'),bx,0,bz-1.6,0); put(inst('coffee'),bx,0,bz,0); put(inst('armchair'),bx-2.4,0,bz,Math.PI/2); put(inst('armchair'),bx+2.4,0,bz,-Math.PI/2);
  put(inst('plant'),-4.2,0,3.2); put(inst('plant2'),3.0,0,3.4); put(inst('lamp'),-3.8,0,5.4);
  // whiteboard (+ a second one on a stand), plants, clutter
  const wb=new THREE.Group(); {const bd=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2),new THREE.MeshBasicMaterial({map:boardTex()})); bd.position.set(0,1.6,0); wb.add(bd);} wb.add(box(3.3,2.1,.06,frameMat,0,1.6,-.04)); [-1.4,1.4].forEach(x=>wb.add(box(.06,1.3,.06,frameMat,x,.65,-.04)));
  [[-1.3,.5,0xe85d4a],[-.9,.5,0x2d6cdf],[-.5,.5,0x20a060]].forEach(([x,y,c])=>wb.add(box(.12,.015,.02,S(c,.5),x,.58,.01)));
  wb.position.set(-8.5,0,3.5); wb.rotation.y=Math.PI/2+.5; root.add(wb); glowLight(-8,2.8,3.5,0xfff0d0,6,7);
  put(inst('coatrack'),-12.6,0,5.8); put(inst('box'),-11.6,0,7.4,.3); put(inst('box'),-11.0,0,7.6,-.2); put(inst('radio'),-4.2,.0,7.4); put(printer(),12.3,0,7.5,-.4); put(inst('plant'),12.8,0,8.2); put(inst('plant2'),-12.9,0,8.2); put(inst('plant'),.2,0,8.2);
  const pt=inst('table'); put(pt,-6.4,0,6.6); put(inst('laptop'),-6.4,.7,6.6,.4); put(inst('books'),-6.1,.72,6.8); [[-7.1,6.6,1.4],[-5.7,6.6,-1.4]].forEach(([x,z,r])=>put(inst('stool'),x,0,z,r));
  put(inst('trash'),.8,0,-1.6); put(inst('plant2'),9.1,0,-1.4);
  // people: personas without an office walk the floor; T.A.L.O.N. is out when the market is quiet
  const AV=[['W.I.R.E.',0x7fb8ff,-6,.5,.6,0],['W.O.K.E.',0xd9a6ff,-3,-1.2,2.5,1.1],['S.C.R.I.B.E.',0xffd24a,1.5,0.8,-1.2,2.4],['S.C.O.U.T.',0xffb35c,4.5,5.6,3.0,.4],['S.A.G.E.',0x9fe3ff,7.5,0,1.8,3.2],['N.O.V.A.',0xff9fd0,-1,1.8,-.4,1.8],['H.O.O.K.',0xff6b6b,8,5.2,-2.4,4.1],['P.U.L.S.E.',0x7ee0a8,-9.3,5.8,1.2,.9],['T.A.L.O.N.',0x21d07a,8.7,2.6,-1.57,2.0]];
  AV.forEach(([t,c,x,z,r,ph])=>figure(c,x,z,r,ph,t));
  [[-1,2.9,4.2],[5.5,2.9,3.4],[-8,2.9,3.5]].forEach(([x,y,z])=>{const d=cyl(.5,.5,.06,glowMat,24,x,y,z); root.add(d); glowLight(x,y-.3,z,0xffd9a0,10,9);});
}


// ?merge=1: bake every static, opaque, single-material mesh into one mesh per material (what a phone build would ship).
function mergeStatic(){
  root.updateMatrixWorld(true); const groups=new Map(); const vis=o=>{for(let p=o;p;p=p.parent) if(!p.visible) return false; return true;};
  root.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||!vis(o)) return; const m=o.material; if(m.transparent||m.isMeshBasicMaterial&&m.map&&m.map.isCanvasTexture&&false) return;
    let g=o.geometry; g=g.index?g.toNonIndexed():g.clone(); g.applyMatrix4(o.matrixWorld);
    for(const k of Object.keys(g.attributes)) if(!['position','normal','uv'].includes(k)) g.deleteAttribute(k);
    if(!g.attributes.uv) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2)); if(!g.attributes.normal) g.computeVertexNormals();
    (groups.get(m.uuid)||groups.set(m.uuid,{m,gs:[],src:[]}).get(m.uuid)).gs.push(g); groups.get(m.uuid).src.push(o); });
  let merged=0; groups.forEach(({m,gs,src})=>{ const mg=mergeGeometries(gs,false); if(!mg) return; const mesh=new THREE.Mesh(mg,m); mesh.castShadow=true; mesh.receiveShadow=true; mesh.frustumCulled=false; scene.add(mesh); src.forEach(o=>o.parent&&o.parent.remove(o)); merged+=src.length; });
  return {merged,groups:groups.size}; }
// ---------- cameras ----------
const kf=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f); const ease=t=>t*t*(3-2*t);
const PUSH=[[0,[150,110,190],[0,10,0],40],[.32,[56,52,84],[0,8,0],46],[.6,[16,14,42],[0,2,0],50],[.8,[1.2,3.6,17],[1.2,1.6,0],55],[1,[1.2,2.3,3.2],[1.2,1.3,-4],60]];
function pushCam(t){ let i=0; while(i<PUSH.length-2&&t>PUSH[i+1][0]) i++; const [t0,p0,l0,f0]=PUSH[i],[t1,p1,l1,f1]=PUSH[i+1]; const f=ease(Math.min(1,Math.max(0,(t-t0)/(t1-t0))));
  return {pos:kf(p0,p1,f),look:kf(l0,l1,f),fov:f0+(f1-f0)*f}; }
function roomCam(id){ const {rg,Wd,Dp}=roomGroups[id]; const r=ROOMS.find(x=>x.id===id);
  // camera stands out on the open floor, off the door's centre line (so the lintel and sign don't block), looking in through the glass
  const cl=r.big?{p:[2.4,2.4,Dp/2+3.4],l:[-.6,1.0,-Dp/2+1.0],f:58}:{p:[-.9,2.0,Dp/2+3.0],l:[.1,.95,-Dp/2+1.2],f:56}; if(id==='talon') {cl.p=[.9,2.1,Dp/2+3.2];}
  rg.updateMatrixWorld(true); const p=new THREE.Vector3(...cl.p).applyMatrix4(rg.matrixWorld), l=new THREE.Vector3(...cl.l).applyMatrix4(rg.matrixWorld); return {pos:p.toArray(),look:l.toArray(),fov:cl.f}; }
function setCam(c){ camera.position.set(...c.pos); camera.lookAt(...c.look); camera.fov=c.fov; camera.updateProjectionMatrix(); }
const OUT=['city','push'].includes(shot)||q.has('outside');
window.renderPush=t=>{ setCam(pushCam(t)); ceil.visible=false; renderer.render(scene,camera); };

// ---------- build ----------
async function build(){
  await Promise.all([hdri(),preload(),city()]); ROOMS.forEach(buildRoom); const n0=root.children.length; buildFloor(); const floorItems=root.children.slice(n0);
  if(ROOMS.some(r=>r.id===shot)){ floorItems.forEach(o=>o.visible=false); ROOMS.forEach(r=>{ if(r.id!==shot) roomGroups[r.id].rg.visible=false; }); } // solo: only the office being shown
  roof.visible=OUT; roofCap.visible=true; ceil.visible=false; // roof is hidden for cutaway shots so the floor can be seen from above
  const SHOTS={city:{pos:[150,110,190],look:[0,10,0],fov:40},zoom:pushCam(+q.get('t')||0),push:pushCam(+q.get('t')||0),
    overview:{pos:[0,15.5,21.5],look:[0,0,-1.5],fov:52},coffee:{pos:[0.6,2.1,8.2],look:[6.6,1.0,3.2],fov:62},lounge:{pos:[-2,3,10.5],look:[0,.8,3],fov:62},floorlevel:{pos:[-9.5,2.0,8.3],look:[2,1.1,0],fov:70}};
  if(shot==='zoom'||shot==='push'){ roof.visible=true; }
  if(q.has('noshadow')){ renderer.shadowMap.enabled=false; sun.castShadow=false; scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true);}); }
  let mergeInfo=null; if(q.has('merge')) mergeInfo=mergeStatic();
  setCam(SHOTS[shot]||roomCam(shot)); renderer.render(scene,camera); renderer.render(scene,camera);
  let tris=0,meshes=0; const texs=new Map(),geos=new Set(); scene.traverse(o=>{ if(o.isMesh||o.isInstancedMesh){const n=o.isInstancedMesh?o.count:1; meshes+=n; const g=o.geometry; geos.add(g.uuid); tris+=n*(g.index?g.index.count:g.attributes.position.count)/3;
    (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>['map','normalMap','roughnessMap','emissiveMap'].forEach(k=>{const t=m[k]; if(t&&t.image) texs.set(t.uuid,[t.image.width||0,t.image.height||0]);}));}});
  let mb=0; texs.forEach(([w,h])=>mb+=w*h*4*1.33/1048576);
  window.__stats={shot,time,triangles:Math.round(tris),meshObjects:meshes,uniqueGeometries:geos.size,drawCalls:renderer.info.render.calls,textures:texs.size,texMemMB:+mb.toFixed(1),cityInstances:cityStats.instances,cityTypes:cityStats.types,merge:mergeInfo,missing};
  window.__done=true; }
build().catch(e=>{window.__err=String(e&&e.stack||e);window.__done=true;});
