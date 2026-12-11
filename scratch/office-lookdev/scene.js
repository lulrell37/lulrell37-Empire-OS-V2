import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {OPTIONS} from './catalog.js';

const q=new URLSearchParams(location.search);
const optKey=q.get('opt')||'mixed', shot=q.get('shot')||'overview', time=q.get('time')||'day';
const OPT=OPTIONS[optKey]; const NIGHT=time==='night';
const W=1280,H=720;
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,H,false); renderer.setPixelRatio(1);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=NIGHT?0.9:0.85;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(50,W/H,0.1,300);
const texLoader=new THREE.TextureLoader();
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(42);

// ---------- environment: HDRI + one shadowed light ----------
async function hdri(){
  const t=await new RGBELoader().loadAsync('/assets/ph/hdri/'+(NIGHT?'night':'day')+'.hdr');
  t.mapping=THREE.EquirectangularReflectionMapping;
  const pm=new THREE.PMREMGenerator(renderer); const env=pm.fromEquirectangular(t).texture;
  scene.environment=env; scene.environmentIntensity=NIGHT?0.45:0.9; scene.background=env; scene.backgroundIntensity=NIGHT?0.6:1;
}
const sun=new THREE.DirectionalLight(NIGHT?0x9fb4ff:0xfff1d6,NIGHT?0.55:2.6);
sun.position.set(-14,26,-16); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:16,bottom:-16,near:1,far:80}); sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.03;
scene.add(sun);
scene.add(new THREE.HemisphereLight(NIGHT?0x2a3a66:0xbcd6ff,NIGHT?0x1a1420:0x8a7a68,NIGHT?0.25:0.35));

// ---------- model loading ----------
const cache=new Map();
async function loadRaw(def){
  if(def.type==='gltf'){ const g=await new GLTFLoader().loadAsync(def.url); return g.scene; }
  const base=def.url.replace(/[^/]+$/,''), name=def.url.split('/').pop().replace('.obj','');
  const ml=new MTLLoader().setPath(base); const mats=await ml.loadAsync(name+'.mtl'); mats.preload();
  return (await new OBJLoader().setMaterials(mats).loadAsync(def.url));
}
async function model(key){
  const def=OPT.cat[key]; if(!def) return null;
  const id=def.url+JSON.stringify(def.fit); if(!cache.has(id)){
    cache.set(id,(async()=>{
      const raw=await loadRaw(def); const inner=new THREE.Group(); inner.add(raw); inner.rotation.y=def.rot||0;
      const b0=new THREE.Box3().setFromObject(inner); const s0=b0.getSize(new THREE.Vector3());
      const f=def.fit; const sc=f.h?f.h/s0.y:f.w?f.w/s0.x:f.d/s0.z; inner.scale.setScalar(sc);
      const b=new THREE.Box3().setFromObject(inner); const c=b.getCenter(new THREE.Vector3());
      inner.position.set(-c.x,-b.min.y,-c.z); const g=new THREE.Group(); g.add(inner);
      g.traverse(o=>{ if(o.isMesh){o.castShadow=true;o.receiveShadow=true; if(o.material&&o.material.map) o.material.map.colorSpace=THREE.SRGBColorSpace;}});
      g.userData.size=b.getSize(new THREE.Vector3()); return g; })());
  }
  const t=await cache.get(id); const c=t.clone(true); c.userData.size=t.userData.size; return c;
}
const M={}; // preloaded
async function preload(){ for(const k of Object.keys(OPT.cat)) M[k]=await model(k); }
function inst(k){ if(!M[k]) return null; const c=M[k].clone(true); c.userData.size=M[k].userData.size; return c; }

// ---------- canvas textures ----------
function chartTex(seed,label){
  const c=document.createElement('canvas'); c.width=512;c.height=320; const g=c.getContext('2d');
  g.fillStyle='#07101c'; g.fillRect(0,0,512,320); g.strokeStyle='#14283f'; g.lineWidth=1;
  for(let i=0;i<10;i++){g.beginPath();g.moveTo(0,i*32);g.lineTo(512,i*32);g.stroke();g.beginPath();g.moveTo(i*52,0);g.lineTo(i*52,320);g.stroke();}
  let r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(seed*977+13), y=170;
  for(let i=0;i<34;i++){const o=y,cl=y+(r()-0.5)*34; y=cl+(r()-0.55)*6; const up=cl<o;
    g.strokeStyle=g.fillStyle=up?'#21d07a':'#ff4d5e'; g.beginPath();g.moveTo(20+i*14,Math.min(o,cl)-10-r()*8);g.lineTo(20+i*14,Math.max(o,cl)+10+r()*8);g.stroke(); g.fillRect(16+i*14,Math.min(o,cl),8,Math.max(3,Math.abs(cl-o)));}
  g.fillStyle='#ffd24a'; g.font='bold 26px sans-serif'; g.fillText(label,16,32); g.fillStyle='#8fb4d8'; g.font='16px sans-serif'; g.fillText('15m  •  EMA20  •  BOS',16,56);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
function labelTex(txt,sub,col='#e8f4ff'){
  const c=document.createElement('canvas'); c.width=512;c.height=128; const g=c.getContext('2d');
  g.fillStyle='rgba(8,14,24,0.88)'; g.fillRect(0,0,512,128); g.strokeStyle=col; g.lineWidth=4; g.strokeRect(6,6,500,116);
  g.fillStyle=col; g.font='bold 52px sans-serif'; g.textAlign='center'; g.fillText(txt,256,66); g.font='24px sans-serif'; g.fillStyle='#8fb4d8'; g.fillText(sub,256,102);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function boardTex(){
  const c=document.createElement('canvas'); c.width=768;c.height=480; const g=c.getContext('2d');
  g.fillStyle='#f4f6f4'; g.fillRect(0,0,768,480); g.fillStyle='#223'; g.font='bold 40px sans-serif'; g.fillText('EMPIRE OS — THIS WEEK',30,60);
  const cols=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0']; for(let i=0;i<8;i++){g.fillStyle=cols[i%4]; g.fillRect(30+(i%4)*180,100+Math.floor(i/4)*130,160,110); g.fillStyle='#223'; g.font='20px sans-serif'; g.fillText(['Ship APK','Scout leads','Reels x7','Brief 7am','Etsy drafts','Talon recap','Drill','Review'][i],42+(i%4)*180,150+Math.floor(i/4)*130);}
  g.strokeStyle='#d33'; g.lineWidth=5; g.beginPath(); g.moveTo(40,400); g.bezierCurveTo(200,300,300,450,520,330); g.lineTo(700,300); g.stroke();
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
function winTex(night,seed){
  const c=document.createElement('canvas'); c.width=128;c.height=256; const g=c.getContext('2d'); const r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(seed);
  g.fillStyle=night?'#0a0e18':'#9aa7b6'; g.fillRect(0,0,128,256);
  for(let y=6;y<250;y+=14)for(let x=6;x<122;x+=14){ const on=r()>0.55; g.fillStyle=night?(on?(r()>0.5?'#ffd98a':'#bfe0ff'):'#141a28'):(on?'#dbe9f5':'#6c7b8c'); g.fillRect(x,y,8,9);} 
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}
const pbrTex=(n,rep)=>{const f=(k,srgb)=>{const t=texLoader.load(`/assets/ph/tex/${n}_${k}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
  return {map:f('Diffuse',1),normalMap:f('nor_gl'),roughnessMap:f('Rough')};};

// ---------- materials ----------
const floorMat=OPT.pbr?new THREE.MeshStandardMaterial({...pbrTex('wood_floor_deck',[10,7]),roughness:1}):new THREE.MeshStandardMaterial({color:0xb9a98f,roughness:.7});
const wallMat=OPT.pbr?new THREE.MeshStandardMaterial({...pbrTex('plaster_grey_04',[3,1]),roughness:1}):new THREE.MeshStandardMaterial({color:0xe6e1d8,roughness:.9});
const carpetMat=OPT.pbr?new THREE.MeshStandardMaterial({...pbrTex('concrete_floor_02',[4,3]),color:0x6a7690,roughness:1}):new THREE.MeshStandardMaterial({color:0x4a5670,roughness:1});
const glassMat=new THREE.MeshStandardMaterial({color:0xa8d4e8,transparent:true,opacity:.14,roughness:.05,metalness:.2,depthWrite:false});
const frameMat=new THREE.MeshStandardMaterial({color:0x14181f,roughness:.4,metalness:.8});
const glowMat=new THREE.MeshBasicMaterial({color:NIGHT?0xffe2a8:0xfff6e0});
const box=(w,h,d,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.castShadow=false;m.receiveShadow=true;return m;};
const root=new THREE.Group(); scene.add(root);

// floor + exterior curtain walls
const FX=14, FZ=9, WALL=3.2;
const floor=new THREE.Mesh(new THREE.PlaneGeometry(FX*2,FZ*2),floorMat); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; root.add(floor);
function curtain(x0,z0,x1,z1){ // glass wall with mullions
  const len=Math.hypot(x1-x0,z1-z0), ang=Math.atan2(z1-z0,x1-x0); const g=new THREE.Group(); g.position.set((x0+x1)/2,0,(z0+z1)/2); g.rotation.y=-ang;
  const gl=box(len,WALL+.6,.04,glassMat); gl.position.y=(WALL+.6)/2; g.add(gl); const n=Math.round(len/3.5);
  for(let i=0;i<=n;i++){const m=box(.12,WALL+.6,.14,frameMat); m.position.set(-len/2+i*len/n,(WALL+.6)/2,0); g.add(m);}
  const sill=box(len,.18,.3,frameMat); sill.position.y=.09; g.add(sill); const top=box(len,.18,.3,frameMat); top.position.y=WALL+.55; g.add(top); root.add(g);}
curtain(-FX,-FZ,FX,-FZ); curtain(-FX,-FZ,-FX,FZ); curtain(FX,-FZ,FX,FZ);

// ---------- skyline ----------
const sky=new THREE.Group(); root.add(sky);
const wt=[winTex(NIGHT,3),winTex(NIGHT,8),winTex(NIGHT,21)];
const bm=wt.map(t=>new THREE.MeshStandardMaterial({map:t,emissiveMap:NIGHT?t:null,emissive:NIGHT?0xffffff:0x000000,emissiveIntensity:NIGHT?1.4:0,roughness:.6,metalness:.1}));
function tower(x,z){ const w=4+rnd()*6,d=4+rnd()*6,h=8+rnd()*rnd()*48; const m=bm[Math.floor(rnd()*3)].clone(); m.map=m.map.clone(); m.map.repeat.set(w/4,h/9); m.map.needsUpdate=true; if(NIGHT){m.emissiveMap=m.map;}
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); b.position.set(x,h/2-2,z); sky.add(b); }
for(let x=-70;x<=70;x+=8) for(let row=0;row<3;row++) tower(x+rnd()*3,-FZ-26-row*16-rnd()*5);
for(let z=-8;z<=40;z+=9) for(let row=0;row<2;row++){ tower(-FX-26-row*16-rnd()*4,z); tower(FX+26+row*16+rnd()*4,z);} 
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:NIGHT?0x0b0d14:0x6d737c,roughness:1})); ground.rotation.x=-Math.PI/2; ground.position.y=-2; sky.add(ground);
scene.fog=new THREE.Fog(NIGHT?0x0b1020:0xaec4da, 60, 190);

// ---------- helpers ----------
function put(o,x,y,z,ry=0){ if(!o) return null; o.position.set(x,y,z); o.rotation.y=ry; root.add(o); return o; }
function monitor(parent,x,y,z,seed,label,w=.62){
  const g=new THREE.Group(); const fr=box(w,w*.58,.03,new THREE.MeshStandardMaterial({color:0x0e1218,roughness:.4})); fr.position.y=w*.29+.12; fr.castShadow=true; g.add(fr);
  const sc=new THREE.Mesh(new THREE.PlaneGeometry(w-.04,w*.58-.04),new THREE.MeshBasicMaterial({map:chartTex(seed,label)})); sc.position.set(0,w*.29+.12,.017); g.add(sc);
  const st=new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,.14,12),frameMat); st.position.y=.07; g.add(st); const bs=box(.22,.015,.14,frameMat); bs.position.y=.01; g.add(bs);
  g.position.set(x,y,z); parent.add(g); return g; }
function nameplate(parent,x,y,z,txt,sub,col){ const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.375),new THREE.MeshBasicMaterial({map:labelTex(txt,sub,col),transparent:true})); m.position.set(x,y,z); parent.add(m); return m; }
const lights=[];
function glowLight(x,y,z,color,intensity,dist){ if(!NIGHT) return; const l=new THREE.PointLight(color,intensity,dist,2); l.position.set(x,y,z); root.add(l); lights.push(l); }
function deskSet(room,opts){ // all in room-local coords; desk faces local +z (chair side)
  const g=room; const d=inst('desk'); const ds=d.userData.size; const dz=opts.dz, dx=opts.dx||0;
  put2(g,d,dx,0,dz,0); const top=ds.y;
  const ch=inst('chair'); if(ch) put2(g,ch,dx,0,dz+ds.z/2+.55,Math.PI);
  const sc=inst('screen'); const n=opts.screens||1;
  for(let i=0;i<n;i++){ const sx=dx+(n===1?0:(i-(n-1)/2)*.62); if(sc&&opts.useCat){ const c=inst('screen'); put2(g,c,sx,top,dz-.05,Math.PI); } else monitor(g,sx,top,dz-.1,opts.seed+i,opts.label||'EMPIRE'); }
  const kb=inst('kb'); if(kb) put2(g,kb,dx,top,dz+.3,Math.PI);
  return {top,ds}; }
function put2(g,o,x,y,z,ry){ if(!o) return; o.position.set(x,y,z); o.rotation.y=ry; g.add(o); }

// ---------- rooms ----------
const ROOMS=[
 {id:'haven',n:'H.A.V.E.N.',s:'health',x0:-14,x1:-10,z0:-9,z1:-4.5,face:'z',col:'#7ee0a8'},
 {id:'jarvis',n:'J.A.R.V.I.S.',s:'engineering',x0:-10,x1:-6,z0:-9,z1:-4.5,face:'z',col:'#7fb8ff'},
 {id:'ara',n:'A.R.A.',s:'chief of staff',x0:-6,x1:3.5,z0:-9,z1:-3.5,face:'z',col:'#ff9fd0',big:true},
 {id:'selene',n:'S.E.L.E.N.E.',s:'brand & design',x0:3.5,x1:8.5,z0:-9,z1:-4.5,face:'z',col:'#d9a6ff'},
 {id:'steph',n:'S.T.E.P.H.A.N.I.E.',s:'learning',x0:8.5,x1:14,z0:-9,z1:-4.5,face:'z',col:'#ffd24a'},
 {id:'atlas',n:'A.T.L.A.S.',s:'money',x0:-14,x1:-10,z0:-4.5,z1:-0.5,face:'x',col:'#ffb35c'},
 {id:'rogue',n:'R.O.G.U.E.',s:'video',x0:-14,x1:-10,z0:-0.5,z1:3.5,face:'x',col:'#ff6b6b'},
 {id:'aisha',n:'A.I.S.H.A.',s:'legal',x0:10,x1:14,z0:-4.5,z1:-0.5,face:'-x',col:'#9fe3ff'},
 {id:'talon',n:'T.A.L.O.N.',s:'trading desk',x0:10,x1:14,z0:-0.5,z1:5.5,face:'-x',col:'#21d07a',talon:true}];
const GL=(len,h=WALL)=>{const m=box(len,h,.04,glassMat);return m;};
function wallSeg(g,len,x,mat,solid){ const m=solid?box(len,WALL,.1,wallMat):box(len,WALL,.04,glassMat); m.position.set(x,WALL/2,0); g.add(m); const t=box(len,.08,.14,frameMat); t.position.set(x,WALL,0); g.add(t);}
function buildRoom(r){
  const rg=new THREE.Group(); const cx=(r.x0+r.x1)/2, cz=(r.z0+r.z1)/2; rg.position.set(cx,0,cz);
  let Wd,Dp; if(r.face==='z'){rg.rotation.y=0;Wd=r.x1-r.x0;Dp=r.z1-r.z0;} else if(r.face==='x'){rg.rotation.y=Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;} else {rg.rotation.y=-Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;}
  root.add(rg);
  // carpet
  const cp=new THREE.Mesh(new THREE.PlaneGeometry(Wd-.2,Dp-.2),carpetMat); cp.rotation.x=-Math.PI/2; cp.position.y=.01; cp.receiveShadow=true; rg.add(cp);
  // front glass with door gap
  const dg=1.2, half=(Wd-dg)/2; const f=new THREE.Group(); f.position.z=Dp/2-.02; rg.add(f);
  wallSeg(f,half,-(dg/2+half/2),0,false); wallSeg(f,half,(dg/2+half/2),0,false);
  const lintel=box(dg+.2,.12,.14,frameMat); lintel.position.set(0,2.4,0); f.add(lintel); [-dg/2,dg/2].forEach(x=>{const p=box(.1,2.4,.14,frameMat);p.position.set(x,1.2,0);f.add(p);});
  const hm=box(dg,WALL-2.4,.04,glassMat); hm.position.set(0,2.4+(WALL-2.4)/2,0); f.add(hm);
  // side walls: solid accent for the big office, glass otherwise
  [-1,1].forEach(s=>{ const sw=new THREE.Group(); sw.position.set(s*(Wd/2-.02),0,0); sw.rotation.y=Math.PI/2; rg.add(sw); wallSeg(sw,Dp,0,0,!!r.big); });
  nameplate(rg,0,2.75,Dp/2-.0,r.n,r.s,r.col).position.z=Dp/2+.03;
  const bz=-Dp/2; // back wall
  // ---- contents ----
  if(r.talon) talonRoom(rg,Wd,Dp,r); else if(r.big) araRoom(rg,Wd,Dp,r); else genericRoom(rg,Wd,Dp,r);
  glowLight(cx,2.6,cz,r.talon?0x58ffb0:0xffe2b8,r.big?22:9,r.big?12:7);
  return rg; }
function art(rg,x,y,z,ry,seed){ const a=inst('art'); if(a){put2(rg,a,x,y,z,ry);return;} const m=new THREE.Mesh(new THREE.PlaneGeometry(1,.7),new THREE.MeshBasicMaterial({map:chartTex(seed,'ART')})); m.position.set(x,y+.4,z+.02); rg.add(m); }
function genericRoom(rg,Wd,Dp,r){
  const bz=-Dp/2; deskSet(rg,{dz:bz+1.6,seed:r.id.length*7,useCat:!!M.screen,screens:2,label:r.n});
  const sh=inst('shelf'); if(sh){const s=sh.userData.size; put2(rg,sh,-Wd/2+s.x/2+.15,0,bz+s.z/2+.1,0);} 
  const pl=inst('plant'); put2(rg,pl,Wd/2-.5,0,bz+.6,0); const lp=inst('lamp'); put2(rg,lp,Wd/2-.5,0,Dp/2-.8,0);
  const rug=inst('rug'); if(rug) put2(rg,rug,0,.015,0,0); art(rg,0,1.5,bz+.08,0,r.id.length);
}
function araRoom(rg,Wd,Dp,r){
  const bz=-Dp/2; // two desks side by side + big rug + lounge
  const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(2.3); put2(rg,rug,0,.015,.6,0);} 
  const a=deskSet(rg,{dz:bz+1.8,dx:-1.0,seed:50,useCat:!!M.screen,screens:3,label:'A.R.A. • HUD'});
  deskSet(rg,{dz:bz+1.8,dx:1.0,seed:60,useCat:false,screens:2,label:'CALENDAR'});
  [-3.6,3.6].forEach((x,i)=>{const sh=inst('shelf'); if(sh){put2(rg,sh,x,0,bz+sh.userData.size.z/2+.1,0);}});
  const sf=inst('sofa'); put2(rg,sf,-2.2,0,Dp/2-1.3,Math.PI); const ct=inst('coffee'); put2(rg,ct,-2.2,0,Dp/2-2.4,0);
  const ar=inst('armchair'); put2(rg,ar,0.2,0,Dp/2-2.4,-Math.PI/2); const ar2=inst('armchair'); put2(rg,ar2,-4.3,0,Dp/2-2.4,Math.PI/2);
  [[Wd/2-.6,bz+.6],[-Wd/2+.6,Dp/2-.7],[Wd/2-.6,Dp/2-.7]].forEach(([x,z])=>put2(rg,inst('plant'),x,0,z,0));
  put2(rg,inst('lamp'),3.2,0,Dp/2-.9,0); put2(rg,inst('speaker'),3.6,0,bz+.5,0);
  art(rg,-2,1.6,bz+.08,0,3); art(rg,0,1.6,bz+.08,0,4); art(rg,2.4,1.6,bz+.08,0,5);
}
function talonRoom(rg,Wd,Dp,r){
  const bz=-Dp/2; const dsz=inst('desk').userData.size; const xs=[-1.8,0,1.8];
  xs.forEach((x,i)=>{ const d=inst('desk'); put2(rg,d,x,0,bz+1.1,0); });
  const top=dsz.y; const labels=['XAUUSD 15m','BTCUSD 15m','NAS100 15m','EURUSD 1H','GBPUSD 1H','USDJPY 1H'];
  [-1.3,0,1.3].forEach((x,i)=>{ monitor(rg,x*1.35,top,bz+.95,10+i,labels[i],1.05); const up=monitor(rg,x*1.35,top+.62,bz+.9,20+i,labels[i+3],.95); });
  const ch=inst('chair'); put2(rg,ch,0,0,bz+2.0,Math.PI+.2);
  const st=inst('stool'); put2(rg,st,2.3,0,bz+2.3,0);
  const tk=new THREE.Mesh(new THREE.PlaneGeometry(Wd-.4,.18),new THREE.MeshBasicMaterial({map:chartTex(99,'XAU 3,568.11 ▲ +0.4%   BTC 98,420 ▲ +1.2%   NAS 21,540 ▼ -0.2%')})); tk.position.set(0,2.55,bz+.06); rg.add(tk);
  const lp=inst('lamp'); put2(rg,lp,Wd/2-.5,0,Dp/2-.8,0); const pl=inst('plant'); put2(rg,pl,-Wd/2+.5,0,bz+.5,0);
  const gl=new THREE.PointLight(0x2fe08a,NIGHT?8:2,6,2); gl.position.set(0,1.6,bz+1.8); rg.add(gl);
}
// ---------- build ----------
async function build(){
  await Promise.all([hdri(),preload()]);
  ROOMS.forEach(buildRoom);
  // open floor: break area (front right), whiteboard (front left), avatars
  const bx=-1,bz=4.2; const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(1.2); put(rug,bx,.015,bz,0);} else { const r=new THREE.Mesh(new THREE.PlaneGeometry(7,4.5),carpetMat); r.rotation.x=-Math.PI/2; r.position.set(bx,.012,bz); r.receiveShadow=true; root.add(r);} 
  put(inst('sofa'),bx,0,bz+1.6,Math.PI); put(inst('sofa'),bx,0,bz-1.6,0); put(inst('coffee'),bx,0,bz,0);
  put(inst('armchair'),bx-2.4,0,bz,Math.PI/2); put(inst('armchair'),bx+2.4,0,bz,-Math.PI/2);
  const tb=inst('table'); put(tb,5.5,0,5.6,0); [[4.7,5.6,.5],[6.3,5.6,-.5],[5.5,4.8,2.5],[5.5,6.4,-2.5]].forEach(([x,z,r])=>put(inst('stool'),x,0,z,r));
  put(inst('plant'),-4.2,0,3.2,0); put(inst('plant'),3.0,0,3.4,0); put(inst('lamp'),-3.8,0,5.4,0);
  // whiteboard
  const wb=new THREE.Group(); const bd=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2),new THREE.MeshBasicMaterial({map:boardTex()})); bd.position.y=1.6; wb.add(bd);
  const fr=box(3.3,2.1,.06,frameMat); fr.position.set(0,1.6,-.04); wb.add(fr); [-1.4,1.4].forEach(x=>{const l=box(.06,1.3,.06,frameMat); l.position.set(x,.65,-.04); wb.add(l);});
  wb.position.set(-8.5,0,3.5); wb.rotation.y=Math.PI/2+.5; root.add(wb); glowLight(-8,2.8,3.5,0xfff0d0,6,7);
  // avatars on the open floor (capsules = placeholders for the walking personas)
  const AV=[['#ffd24a',-6,0.5],['#d9a6ff',-3,-1.2],['#7fb8ff',1.5,0.8],['#ffb35c',4.5,2.8],['#9fe3ff',7,0],['#ff9fd0',-1,2.0]];
  AV.forEach(([c,x,z],i)=>{const a=new THREE.Group(); const body=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.9,4,12),new THREE.MeshStandardMaterial({color:c,roughness:.6})); body.position.y=.85; body.castShadow=true; const head=new THREE.Mesh(new THREE.SphereGeometry(.17,16,12),new THREE.MeshStandardMaterial({color:0xe8c8a8,roughness:.6})); head.position.y=1.7; head.castShadow=true; a.add(body,head); a.position.set(x,0,z); root.add(a);});
  // pendant lights over the break area (emissive discs) at night
  [[-1,2.9,4.2],[5.5,2.9,5.6],[-8,2.9,3.5]].forEach(([x,y,z])=>{const d=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.06,24),glowMat); d.position.set(x,y,z); root.add(d); glowLight(x,y-.3,z,0xffd9a0,10,9);});
  // camera
  const C={overview:[[0,15.5,21.5],[0,0,-1.5],52],ara:[[-3.6,3.0,1.2],[-.6,1.0,-7],60],talon:[[4.8,2.7,2.6],[13,1.3,2.4],56],
           lounge:[[-2,3,10.5],[0,.8,3],62]}[shot];
  camera.position.set(...C[0]); camera.lookAt(...C[1]); camera.fov=C[2]; camera.updateProjectionMatrix();
  renderer.render(scene,camera); renderer.render(scene,camera);
  // stats
  let tris=0,meshes=0; const texs=new Map(),geos=new Set(); scene.traverse(o=>{ if(o.isMesh){meshes++; const g=o.geometry; geos.add(g.uuid); tris+=(g.index?g.index.count:g.attributes.position.count)/3;
    const ms=Array.isArray(o.material)?o.material:[o.material]; ms.forEach(m=>['map','normalMap','roughnessMap','emissiveMap'].forEach(k=>{const t=m[k]; if(t&&t.image){texs.set(t.uuid,[t.image.width||0,t.image.height||0]);}}));}});
  let mb=0; texs.forEach(([w,h])=>mb+=w*h*4*1.33/1048576);
  const env=scene.environment? 'HDRI 1k (PMREM)':'none';
  window.__stats={opt:optKey,shot,time,triangles:Math.round(tris),meshes,uniqueGeometries:geos.size,drawCalls:renderer.info.render.calls,textures:texs.size,texMemMB:+mb.toFixed(1),lights:lights.length+2,env};
  window.__done=true;
}
build().catch(e=>{window.__err=String(e&&e.stack||e);window.__done=true;});
