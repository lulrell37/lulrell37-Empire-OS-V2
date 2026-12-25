// The Velvet Crown's own board on its blind side wall by the avenue: a real club never leaves its busiest corner bare (2026-12-25). A framed, painted board on
// brackets with a gilded crown and lettering, weathered at the edges, and four gooseneck lamps that really light it of an evening
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const W=8.5,H=2.75,X=-64.25,Y=4.35,Z=-88.72;let mat=null,bulb=null;
function picture(){const c=document.createElement('canvas');c.width=2048;c.height=662;const g=c.getContext('2d'),w=c.width,h=c.height;let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;
  const b=g.createRadialGradient(w/2,h*.2,60,w/2,h/2,w*.6);b.addColorStop(0,'#4a1230');b.addColorStop(1,'#210716');g.fillStyle=b;g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'255,210,190'},${.012+R()*.02})`;g.fillRect(R()*w,R()*h,40+R()*260,1+R()*2);}   // brush marks
  const gold=g.createLinearGradient(0,120,0,h-90);gold.addColorStop(0,'#f7e0a0');gold.addColorStop(.5,'#c9973f');gold.addColorStop(1,'#efd088');
  g.strokeStyle=gold;g.lineWidth=9;g.strokeRect(34,34,w-68,h-68);g.lineWidth=3;g.strokeRect(52,52,w-104,h-104);
  g.fillStyle=gold;g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.6)';g.shadowOffsetX=5;g.shadowOffsetY=6;
  const cx=w/2,cy=166,q=[[-120,52],[-138,-34],[-72,8],[0,-72],[72,8],[138,-34],[120,52]];g.beginPath();q.forEach((p,i)=>g[i?'lineTo':'moveTo'](cx+p[0],cy+p[1]));g.closePath();g.fill();g.fillRect(cx-120,cy+60,240,16);
  for(const [x,y] of [[-138,-44],[0,-84],[138,-44]]){g.beginPath();g.arc(cx+x,cy+y,13,0,7);g.fill();}
  g.font='bold 178px Georgia,"Times New Roman",serif';g.fillText('The Velvet Crown',cx,368,w-300);g.font='58px Georgia,"Times New Roman",serif';g.fillText('E V E R Y   N I G H T   ·   E N T R A N C E   A R O U N D   T H E   C O R N E R   ·   1 8 +',cx,522,w-240);
  g.shadowColor='transparent';for(let i=0;i<700;i++){const e=R()<.5,x=e?(R()<.5?R()*46:w-R()*46):R()*w,y=e?R()*h:(R()<.35?R()*30:h-R()*34);g.fillStyle=`rgba(${R()<.6?'24,16,14':'120,96,80'},${.2+R()*.4})`;g.fillRect(x,y,2+R()*9,2+R()*7);}
  for(let i=0;i<26;i++){const x=R()*w,l=60+R()*200,d=g.createLinearGradient(0,0,0,l);d.addColorStop(0,'rgba(12,8,8,.28)');d.addColorStop(1,'rgba(12,8,8,0)');g.fillStyle=d;g.fillRect(x,0,3+R()*9,l);}   // rain streaks
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
export function buildClubSign(scene,shadows){const G=new THREE.Group();G.name='club-sign';G.userData.areaFixed='city';G.position.set(X,Y,Z);G.rotation.y=Math.PI;
  const put=(geo,m,cast)=>{const o=new THREE.Mesh(geo,m);o.castShadow=!!cast&&shadows;o.receiveShadow=true;o.userData.areaFixed='city';G.add(o);return o;};
  const t=picture();mat=new THREE.MeshStandardMaterial({map:t,roughness:.55,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.02});put(new THREE.PlaneGeometry(W,H).translate(0,0,.06),mat);
  const box=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z),P=[box(W+.16,.12,.2,0,H/2+.03,0),box(W+.16,.12,.2,0,-H/2-.03,0),box(.12,H,.2,-W/2-.02,0,0),box(.12,H,.2,W/2+.02,0,0),box(W,H,.05,0,0,-.03)];
  for(const x of [-3.3,-1.1,1.1,3.3])for(const y of [-.9,.9])P.push(box(.08,.08,.42,x,y,-.25));   // brackets back to the wall
  const L=[];for(const x of [-3.15,-1.05,1.05,3.15]){const c=new THREE.CatmullRomCurve3([[0,H/2,.05],[0,H/2+.42,.1],[0,H/2+.62,.42],[0,H/2+.5,.78],[0,H/2+.34,.86]].map(p=>new THREE.Vector3(x+p[0],p[1],p[2])));
    P.push(new THREE.TubeGeometry(c,18,.022,7).toNonIndexed(),new THREE.CylinderGeometry(.05,.17,.17,18,1,false).toNonIndexed().rotateX(.35).translate(x,H/2+.27,.84));L.push(new THREE.SphereGeometry(.06,10,8).translate(x,H/2+.2,.82));}
  put(mergeGeometries(P),new THREE.MeshStandardMaterial({color:0x17181a,roughness:.5,metalness:.7}),true);
  bulb=new THREE.MeshStandardMaterial({color:0xfff0d8,emissive:0xffc886,emissiveIntensity:0});put(mergeGeometries(L),bulb);scene.add(G);return G;}
export const clubSignNight=k=>{if(mat){mat.emissiveIntensity=.02+k*.75;bulb.emissiveIntensity=k*6;}};
