import * as THREE from 'three';
import {cv,CT,rng} from './util.js';
// Each wall texture = 8 windows across x 8 floors, tile = 24 m x 28.8 m (3 m x 3.6 m per window)
export const TILE_W=24,TILE_H=28.8;
function wallTex(kind,seed){
  const S=512,N=8,c=S/N,[cA,a]=cv(S,S),[cE,e]=cv(S,S),r=rng(seed);
  e.fillStyle='#000';e.fillRect(0,0,S,S);
  if(kind==='brick'){a.fillStyle='#8a4a3a';a.fillRect(0,0,S,S);
    for(let y=0;y<S;y+=6){for(let x=(y/6%2)*8;x<S;x+=16){const v=Math.floor(r()*40-20);a.fillStyle=`rgb(${150+v},${78+v*.5},${60+v*.4})`;a.fillRect(x,y,15,5);}}}
  else if(kind==='concrete'){a.fillStyle='#9a9a96';a.fillRect(0,0,S,S);for(let i=0;i<5000;i++){const v=Math.floor(r()*50-25);a.fillStyle=`rgba(${130+v},${130+v},${126+v},.5)`;a.fillRect(r()*S,r()*S,3,3);}
    a.fillStyle='rgba(60,60,58,.35)';for(let k=0;k<N;k++)a.fillRect(0,k*c,S,3);}
  else{a.fillStyle='#223344';a.fillRect(0,0,S,S);}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*c,y=j*c,lit=r()<.38;
    if(kind==='glass'){const gr=a.createLinearGradient(x,y,x+c,y+c);gr.addColorStop(0,'#5f93b8');gr.addColorStop(.5,'#2e5878');gr.addColorStop(1,'#1c3a55');a.fillStyle=gr;a.fillRect(x+2,y+3,c-4,c-6);
      a.fillStyle='rgba(255,255,255,.18)';a.beginPath();a.moveTo(x+4,y+c-5);a.lineTo(x+c*.55,y+4);a.lineTo(x+c*.7,y+4);a.lineTo(x+14,y+c-5);a.fill();
      a.fillStyle='#10202e';a.fillRect(x,y,c,3);a.fillRect(x,y,2,c);}
    else if(kind==='brick'){a.fillStyle='#2a3b4c';a.fillRect(x+10,y+9,c-20,c-18);a.fillStyle='#b9a58f';a.fillRect(x+8,y+c-10,c-16,3);a.fillStyle='rgba(180,210,235,.25)';a.fillRect(x+12,y+11,(c-24)/2-1,c-24);a.fillStyle='#d8cdbf';a.fillRect(x+c/2-1,y+9,2,c-18);}
    else{a.fillStyle='#37495a';a.fillRect(x+4,y+12,c-8,c-24);a.fillStyle='rgba(190,215,235,.2)';a.fillRect(x+6,y+14,c-14,6);}
    if(lit){e.fillStyle=['#ffd98a','#ffe9b8','#ffc66b','#bfe3ff'][Math.floor(r()*4)];
      if(kind==='glass')e.fillRect(x+3,y+4,c-6,c-8);else if(kind==='brick')e.fillRect(x+10,y+9,c-20,c-18);else e.fillRect(x+5,y+13,c-10,c-26);}
  }
  const t=CT(cA,8),te=CT(cE,4);[t,te].forEach(x=>{x.wrapS=x.wrapT=THREE.RepeatWrapping;});return[t,te];}
const LOT_MAX=20;   // = wallsOff.js MAX
export const CUT={uA:{value:new THREE.Vector3()},uB:{value:new THREE.Vector3(0,1,0)},uOn:{value:1},
  // Sims-style walls inside a home (owner, 2026-12-17: "lets add a drop walls feature like sims"): uWall 0 = walls up,
  // 1 = cutaway (the walls on the camera's side of him drop), 2 = walls down (every wall drops); a dropped wall is cut clean at
  // uFloor + 0.35 m (his floor). uKeep: up to 4 xz boxes (x0, z0, x1, z1) kept whole (the stairs on his floor).
  uWall:{value:0},uFloor:{value:0},uKeep:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,0,0,0))},
  // walls everywhere else (wallsOff.js): uLot = centre + half size, uLotB = turn (cos, sin), the height it is cut at, 1 = a roof; the first
  // uLotS are estate walls, which furniture ignores
  // cutaway in a building: the floor's map of its walls (wallCut.js); uMapB = corner x, z, 1/width, 1/depth; uMapOn 0 = none
  uMap:{value:new THREE.DataTexture(new Uint8Array(4),1,1)},uMapB:{value:new THREE.Vector4(0,0,1,1)},uMapOn:{value:0},
  uLotN:{value:0},uLotS:{value:0},uLotM:{value:0},uLot:{value:Array.from({length:LOT_MAX},()=>new THREE.Vector4())},uLotB:{value:Array.from({length:LOT_MAX},()=>new THREE.Vector4())}};
export function setWallMap(m,ox=0,oz=0){CUT.uMapOn.value=m?1:0;if(!m)return;if(!m.tex){m.tex=new THREE.DataTexture(m.data,m.w,m.h);m.tex.needsUpdate=true;}CUT.uMap.value=m.tex;CUT.uMapB.value.set(ox+m.x0,oz+m.z0,1/(m.w*m.cell),1/(m.h*m.cell));}
export function setLots(w,mode,cam){const list=w.boxes.filter(b=>b.roof||mode>1||!b.out||!cam||hides(b,cam)),n=Math.min(LOT_MAX,list.length);CUT.uLotN.value=n;CUT.uLotS.value=mode>1?w.strips:n;CUT.uLotM.value=2;
  for(let i=0;i<n;i++){const b=list[i];CUT.uLot.value[i].set(b.cx,b.cz,b.hx,b.hz);CUT.uLotB.value[i].set(b.c,b.s,b.h,b.roof?1:0);}}
// "x-ray tunnel": fragments of buildings between the camera and the player are dithered away so towers never hide the player.
// wall: true marks a home's own shell (walls, trim, doors, windows, glass) and things hung on its walls: those follow uWall
// instead, cut clean, never dithered.
// an estate's own wall drops when the camera is out past it (wallsOff.js gives each its outward side)
const hides=(b,c)=>(c.x-b.cx)*b.out[0]+(c.z-b.cz)*b.out[1]>0;
const TUNNEL='if(uOn>0.){vec3 ab=uB-uA;float t=clamp(dot(vWP-uA,ab)/dot(ab,ab),0.,1.);float d=distance(vWP,uA+ab*t);float R=2.6+(1.-t)*9.;if(t<.985&&d<R){float e=smoothstep(R*.65,R,d);float hh=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);if(hh>e)discard;}}';
const WALLCUT='if(uWall>.5&&vWP.y>uFloor+.35){bool keep=false;for(int i=0;i<4;i++){vec4 k=uKeep[i];if(vWP.x>k.x&&vWP.x<k.z&&vWP.z>k.y&&vWP.z<k.w)keep=true;}'+
  'if(!keep){if(uWall>1.5)discard;if(uMapOn>.5){vec2 mu=(vWP.xz-uMapB.xy)*uMapB.zw;if(mu.x>0.&&mu.y>0.&&mu.x<1.&&mu.y<1.){vec4 mw=texture2D(uMap,mu);if(mw.a>.5){float ms=dot(mw.xy*2.-1.,uA.xz-uB.xz),mb=floor(mw.z*255.+.5);if(ms>0.?mb>1.5:mod(mb,2.)>.5)discard;}}}else{vec2 n=uA.xz-uB.xz;float L=length(n);if(L>.01&&dot(vWP.xz-uB.xz,n/L)>.3)discard;}}}';
const LOTCUT=from=>'if(uLotN>0){for(int i=0;i<'+LOT_MAX+';i++){if(i>=uLotN)break;'+(from?'if(i<uLotS)continue;':'')+'vec4 q=uLotB[i];if(vWP.y<q.z)continue;vec4 b=uLot[i];vec2 p=vWP.xz-b.xy;'+
  'if(abs(p.x*q.x-p.y*q.y)<b.z&&abs(p.x*q.y+p.y*q.x)<b.w){if(uLotM>1.5||q.w>.5)discard;vec2 n=uA.xz-uB.xz;float L=length(n);if(L>.01&&dot(vWP.xz-uB.xz,n/L)>.3)discard;}}}';
// kinds: wall (above), prop = furniture (fades between the camera and him, never cut by an estate's wall line), lot = only drops with the
// walls button (building parts that never faded), none = city and estate shells: both
const KINDS={wall:['cutwall',WALLCUT],prop:['cutprop',TUNNEL+LOTCUT(true)],lot:['cutlot',LOTCUT(false)],cut:['cut',TUNNEL+LOTCUT(false)]};
export function cutaway(mat,o){const kind=o&&o.wall?'wall':o&&o.prop?'prop':o&&o.lot?'lot':'cut',[key,CODE]=KINDS[kind];if(kind==='wall')mat.userData.wall=true;mat.userData.cutaway=kind;
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,CUT);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_BATCHING\nvWP=(modelMatrix*batchingMatrix*vec4(transformed,1.)).xyz;\n#elif defined(USE_INSTANCING)\nvWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif\n');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform vec3 uA;uniform vec3 uB;uniform float uOn;uniform float uWall;uniform float uFloor;uniform vec4 uKeep[4];uniform int uLotN;uniform int uLotS;uniform float uLotM;uniform vec4 uLot['+LOT_MAX+'];uniform vec4 uLotB['+LOT_MAX+'];'+(kind==='wall'?'uniform sampler2D uMap;uniform vec4 uMapB;uniform float uMapOn;':''))
   .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+CODE);};
  mat.customProgramCacheKey=()=>key;return mat;}
export function wallMaterials(){
  const m={};for(const [k,seed,rough,metal] of [['glass',11,.22,.5],['brick',23,.9,0],['concrete',37,.85,0]]){
    const[t,te]=wallTex(k,seed);m[k]=new THREE.MeshStandardMaterial({map:t,emissiveMap:te,emissive:0xffffff,emissiveIntensity:.15,roughness:rough,metalness:metal,vertexColors:true,envMapIntensity:k==='glass'?1.1:.4});}
  m.roof=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.95});
  for(const k in m)cutaway(m[k]);return m;}
export function grassTex(){const [c,g]=cv(256,256),r=rng(5);g.fillStyle='#5d8a45';g.fillRect(0,0,256,256);for(let i=0;i<4000;i++){const v=Math.floor(r()*40-20);g.fillStyle=`rgba(${80+v},${130+v},${60+v/2},.6)`;g.fillRect(r()*256,r()*256,2,4);}
  const t=CT(c,8);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
export function asphaltTex(){const [c,g]=cv(256,256),r=rng(9);g.fillStyle='#55585d';g.fillRect(0,0,256,256);for(let i=0;i<3000;i++){const v=Math.floor(r()*30-15);g.fillStyle=`rgba(${70+v},${72+v},${76+v},.5)`;g.fillRect(r()*256,r()*256,2,2);}
  const t=CT(c,8);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
export function cloudTex(seed){const [c,g]=cv(256,128),r=rng(seed);g.clearRect(0,0,256,128);for(let i=0;i<26;i++){const x=40+r()*176,y=50+r()*30,rad=18+r()*26;const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,rad,0,7);g.fill();}
  return CT(c,1);}
export function labelSprite(text,color='#ffffff',sub='',scale=1){
  const [c,g]=cv(512,128);g.clearRect(0,0,512,128);let fs=54;g.font='bold '+fs+'px system-ui,sans-serif';while(g.measureText(text).width>480&&fs>18){fs-=2;g.font='bold '+fs+'px system-ui,sans-serif';}g.textAlign='center';g.lineWidth=8;g.strokeStyle='rgba(0,0,0,.8)';g.strokeText(text,256,sub?58:76);g.fillStyle=color;g.fillText(text,256,sub?58:76);
  if(sub){g.font='32px system-ui,sans-serif';g.strokeText(sub,256,102);g.fillStyle='#cfe4ff';g.fillText(sub,256,102);}
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:CT(c,2),transparent:true,depthTest:false,fog:false}));s.scale.set(4*scale,1*scale,1);s.renderOrder=20;return s;}
