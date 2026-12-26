// Draws downtownPlan.js's ground: the yards' paving, the dark course round them, the brick strips by the kerbs, small lawns and the falling water.
import * as THREE from 'three';
import {Batch,col} from './util.js';
import {fillPolys} from './roadmesh.js';
import {surface} from './pbr.js';
import {ground} from './kerbs.js';
import {DT} from './downtownPlan.js';import {buildPark} from './cityPark.js';
const Y=.158,WHITE=col('#ffffff');
const spin=(o,a,b)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+a*c+b*s,o.z-a*s+b*c];};
// a strip w wide just inside a ring's edge
function course(b,ring,w,y,tile){const R=ring.slice(0,-1),n=R.length;let ar=0;for(let i=0;i<n;i++){const p=R[i],q=R[(i+1)%n];ar+=p[0]*q[1]-q[0]*p[1];}const sg=ar>0?1:-1;
  const N=R.map((p,i)=>{const q=R[(i+1)%n],d=[q[0]-p[0],q[1]-p[1]],l=Math.hypot(...d)||1;return [-d[1]/l*sg,d[0]/l*sg];});
  const I=R.map((p,i)=>{const a=N[(i+n-1)%n],c=N[i],s=[a[0]+c[0],a[1]+c[1]],l=Math.hypot(...s)||1,k=1/Math.max(.5,(s[0]*a[0]+s[1]*a[1])/l);return [p[0]+s[0]/l*k*w,p[1]+s[1]/l*k*w];});
  for(let i=0;i<n;i++){const j=(i+1)%n;if(Math.hypot(R[i][0]-R[j][0],R[i][1]-R[j][1])>.05)fillPolys(b,[[[R[i],R[j],I[j],I[i],R[i]]]],y,tile,WHITE);}}
export function buildDowntownGround(scene){
  const add=(b,m,name,off=-1)=>{if(b.empty)return;m.polygonOffset=true;m.polygonOffsetFactor=0;m.polygonOffsetUnits=off;const q=new THREE.Mesh(b.geo(),m);q.name=name;q.receiveShadow=true;scene.add(q);return q;};
  const K=[['flags',4.2,0xd6cfc4],['brickway',2.2,0xe0c4b4],['paving',3.2,0xe4e2dc],['setts',2.4,0xe6ddd0]],B=K.map(()=>new Batch()),edge=new Batch(),strip=new Batch(),lawn=new Batch();
  for(const y of DT.yards){fillPolys(B[y.kind],[y.poly],Y,K[y.kind][1],WHITE);for(const r of y.poly)course(edge,r,.42,Y+.005,1.5);}
  for(const s of DT.strips)fillPolys(strip,[s],Y+.005,1.9,WHITE);
  K.forEach(([n,,c],i)=>add(B[i],ground(surface(n,{envMapIntensity:.4,color:new THREE.Color(c)}),{amt:.2,worn:true}),'dt-yard-'+n));
  add(edge,ground(surface('setts',{envMapIntensity:.4,color:new THREE.Color(.50,.48,.46)}),{amt:.2}),'dt-course',-2);
  add(strip,ground(surface('brickway',{envMapIntensity:.35,color:new THREE.Color(1.05,.98,.95)}),{amt:.24}),'dt-strip',-2);
  // small lawns inside a granite edging
  const st=new Batch();for(const l of DT.lawns){const c=(w,d)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>spin(l,a,b)),o=c(l.w+.16,l.d+.16),i=c(l.w,l.d);fillPolys(lawn,[[[...i,i[0]]]],Y+.055,3,WHITE);
    for(let k=0;k<4;k++){const j=(k+1)%4;fillPolys(st,[[[o[k],o[j],i[j],i[k],o[k]]]],Y+.09,1.6,WHITE);const d=[o[j][0]-o[k][0],o[j][1]-o[k][1]],L=Math.hypot(...d),n=[d[1]/L,-d[0]/L];
      for(const [p,q,s] of [[o[k],o[j],1],[i[j],i[k],-1]])st.quad([p[0],Y,p[1]],[q[0],Y,q[1]],[q[0],Y+.09,q[1]],[p[0],Y+.09,p[1]],n[0]*s,0,n[1]*s,0,0,L/1.6,.06,WHITE);}}
  add(lawn,surface('lawn',{color:0xe2ecd2}),'dt-lawn');{const m=surface('concrete',{envMapIntensity:.4,color:new THREE.Color(.62,.60,.57)});m.side=THREE.DoubleSide;add(st,m,'dt-edging');}
  water(scene);strings(scene);mural(scene);buildPark(scene);}
// the falling water: two sheets of threads running down at different speeds over the wet slate, foam where it lands, the trough below
function water(scene){if(!DT.waters.length&&!DT.fountains.length)return;const S=256,cv=document.createElement('canvas');cv.width=S;cv.height=S;const g=cv.getContext('2d');g.clearRect(0,0,S,S);let k=7;const r=()=>(k=(k*16807)%2147483647)/2147483647;
  for(let i=0;i<620;i++){const x=r()*S,y=r()*S,h=18+r()*90,w=.5+r()*1.7,a=.10+r()*.42;for(const dy of [0,-S]){const q=g.createLinearGradient(0,y+dy,0,y+dy+h);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.6,`rgba(245,250,252,${a})`);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(x,y+dy,w,h);}}
  const mk=(rx,ry)=>{const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const sheet=new Batch(),foam=new Batch(),pool=new Batch();
  for(const w of DT.waters){const q=(b,a0,a1,z0,y0,z1,y1,u=1)=>{const A=spin(w,a0,z0),B=spin(w,a1,z0),C=spin(w,a1,z1),D=spin(w,a0,z1),n=[Math.sin(w.yaw),Math.cos(w.yaw)],up=Math.abs(z1-z0)>Math.abs(y1-y0);b.quad([A[0],Y+y0,A[1]],[B[0],Y+y0,B[1]],[C[0],Y+y1,C[1]],[D[0],Y+y1,D[1]],up?0:n[0],up?1:0,up?0:n[1],0,0,u,1,WHITE);};
    q(sheet,-3.27,3.27,-.10,.3,-.16,3.2,3);q(foam,-3.27,3.27,.02,.33,-.14,.62,4);q(pool,-3.3,3.3,.56,.33,-.2,.33,3);}
  // the fountain: two curtains off the lips of the bowls, bowls and basin full, white water where it lands, eight jets leaning in and four spouts
  for(const f of DT.fountains){const P=(a,r,y)=>[f.x+Math.cos(a)*r,f.y+y,f.z+Math.sin(a)*r],n=64,
      round=(b,r0,y0,r1,y1,v0,v1,rep,up)=>{for(let i=0;i<n;i++){const a=i/n*6.28318,c=(i+1)/n*6.28318,m=(a+c)/2;b.quad(P(a,r0,y0),P(c,r0,y0),P(c,r1,y1),P(a,r1,y1),up?0:Math.cos(m),up?1:0,up?0:Math.sin(m),i/n*rep,v0,(i+1)/n*rep,v1,WHITE);}},
      fall=(r0,y0,r1,y1,rep)=>{const K=5;for(let k=0;k<K;k++){const t=k/K,u=(k+1)/K,at=q=>[r0+(r1-r0)*q,y0+(y1-y0)*q*q];const A=at(t),B=at(u);round(sheet,B[0],B[1],A[0],A[1],1-u,1-t,rep);}},
      jet=(a,r0,y0,r1,y1,top,w)=>{const K=9,p=q=>{const y=y0+(y1-y0)*q+4*top*q*(1-q);return [r0+(r1-r0)*q,y];};for(let k=0;k<K;k++){const A=p(k/K),B=p((k+1)/K),c=Math.cos(a),s=Math.sin(a),e=w*(1+k*.12);for(const [ex,ey,ez] of [[-s*e,0,c*e],[c*e*.6,e*.6,s*e*.6]]){const o=(q,d)=>{const v=P(a,q[0],q[1]);return [v[0]+ex*d,v[1]+ey*d,v[2]+ez*d];};for(const b of [sheet,foam])b.quad(o(B,-1),o(B,1),o(A,1),o(A,-1),-s,.3,c,0,1-(k+1)/K,.12,1-k/K,WHITE);}}};
    fall(2.01,2.505,2.42,.54,5);fall(1.115,4.03,1.36,2.48,3);round(pool,4.07,.52,.6,.52,0,1,8,1);round(pool,1.88,2.47,.4,2.47,0,1,5,1);round(pool,1.03,3.995,.18,3.995,0,1,3,1);
    round(foam,2.78,.535,2.12,.535,0,1,7,1);round(foam,1.6,2.485,1.15,2.485,0,1,4,1);
    for(let k=0;k<8;k++)jet((k+.5)*Math.PI/4,3.62,.5,2.75,.52,.95,.035);for(let k=0;k<4;k++)jet(-(2*k+.5)*Math.PI/4,1.02,1.25,1.75,.53,.10,.045);}
  const T=[mk(1,.9),mk(1.7,.6),mk(2,.25)],M=t=>new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.25,envMapIntensity:.7,side:THREE.DoubleSide,forceSinglePass:true});
  const add=(b,m,n,o)=>{const q=new THREE.Mesh(b.geo(),m);q.name=n;q.renderOrder=o;q.receiveShadow=true;scene.add(q);return q;};
  const a=add(sheet,M(T[0]),'dt-water',3);add(sheet,Object.assign(M(T[1]),{opacity:.8}),'dt-water2',4);add(foam,M(T[2]),'dt-foam',5);
  add(pool,new THREE.MeshStandardMaterial({color:0x2b3a3c,transparent:true,opacity:.72,roughness:.08,metalness:.1,envMapIntensity:1.3,depthWrite:false}),'dt-pool',2);
  a.onBeforeRender=()=>{const t=performance.now()/1000;T[0].offset.y=t*.62%1;T[1].offset.y=t*.47%1;T[2].offset.y=t*.8%1;};}

// the strings of bulbs over the plazas: masts, sagging wire, a bulb every 60 cm (their light on the ground: DT.lights)
let bulb=null;export const bulbNight=k=>{if(bulb)bulb.emissiveIntensity=.25+3.2*k;};
function strings(scene){if(!DT.strings.length)return;const wire=new Batch(),pts=[],B=col('#17181a');
  const rod=(a,b,r)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),h=Math.hypot(d[0],d[2]),s=h>1e-4?[-d[2]/h,0,d[0]/h]:[1,0,0],u=[(d[1]*s[2]-d[2]*s[1])/l,(d[2]*s[0]-d[0]*s[2])/l,(d[0]*s[1]-d[1]*s[0])/l],n=r>.03?8:3;
    const C=i=>{const t=i/n*6.2832,c=Math.cos(t),q=Math.sin(t);return [s[0]*c+u[0]*q,s[1]*c+u[1]*q,s[2]*c+u[2]*q];};
    for(let i=0;i<n;i++){const p=C(i),q=C(i+1),m=C(i+.5),P=(o,v)=>[o[0]+v[0]*r,o[1]+v[1]*r,o[2]+v[2]*r];wire.quad(P(a,p),P(a,q),P(b,q),P(b,p),...m,0,0,1,1,B);}};
  for(const S of DT.strings){for(const [x,z] of S.masts){rod([x,Y,z],[x,Y+4.9,z],.05);rod([x,Y,z],[x,Y+.12,z],.11);}
    for(const [a,b] of S.runs){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(L/.6),at=t=>[a[0]+(b[0]-a[0])*t,Y+4.8-L*.05*4*t*(1-t),a[1]+(b[1]-a[1])*t];
      for(let i=0;i<n;i++){rod(at(i/n),at((i+1)/n),.007);if(i)pts.push(at(i/n));}}}
  const m=new THREE.Mesh(wire.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.3,side:THREE.DoubleSide}));m.name='dt-strings';m.castShadow=true;scene.add(m);
  bulb=new THREE.MeshStandardMaterial({color:0xfff1d8,emissive:0xffb765,emissiveIntensity:.25,roughness:.3});const I=new THREE.InstancedMesh(new THREE.SphereGeometry(.034,8,6),bulb,pts.length),M=new THREE.Matrix4();
  pts.forEach((p,i)=>I.setMatrixAt(i,M.makeTranslation(p[0],p[1]-.055,p[2])));I.name='dt-bulbs';I.computeBoundingSphere();scene.add(I);}

// the record label's back wall on Bayshore Boulevard was 30 m of blank plaster: a painted wall of our own (a record going down like the sun, sound bars
// for a skyline, ribbons of sound), a little weathered. Lit from the pavement at night (downtownPlan.js MURAL)
function mural(scene){const W=2048,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');let k=31;const r=()=>(k=(k*16807)%2147483647)/2147483647;
  const sk=g.createLinearGradient(0,0,0,H);[['#1d1b4b',0],['#5a2a78',.28],['#c23f7a',.55],['#f2784b',.78],['#ffc46b',1]].forEach(([a,b])=>sk.addColorStop(b,a));g.fillStyle=sk;g.fillRect(0,0,W,H);
  for(let i=0;i<26;i++){g.fillStyle=`rgba(255,${150+r()*80|0},${110+r()*60|0},${.05+r()*.08})`;const y=H*(.35+.6*r());g.beginPath();g.ellipse(r()*W,y,160+r()*420,5+r()*16,0,0,7);g.fill();}
  const X=1090,Y=330,R=250;g.fillStyle='#ffd98a';g.beginPath();g.arc(X,Y,R+16,0,7);g.fill();g.fillStyle='#17131f';g.beginPath();g.arc(X,Y,R,0,7);g.fill();
  for(let q=R-8;q>92;q-=5){g.strokeStyle=q%3<1?'rgba(255,190,140,.30)':'rgba(255,255,255,.09)';g.lineWidth=1.6;g.beginPath();g.arc(X,Y,q,0,7);g.stroke();}
  for(const a of [-.62,2.52]){const s=g.createRadialGradient(X,Y,90,X,Y,R);s.addColorStop(0,'rgba(255,205,160,.0)');s.addColorStop(.5,'rgba(255,205,160,.42)');s.addColorStop(1,'rgba(255,205,160,.12)');g.fillStyle=s;g.beginPath();g.moveTo(X,Y);g.arc(X,Y,R,a-.16,a+.16);g.fill();}
  g.fillStyle='#e8483f';g.beginPath();g.arc(X,Y,86,0,7);g.fill();g.fillStyle='#ffd98a';g.beginPath();g.arc(X,Y,60,0,7);g.fill();g.fillStyle='#e8483f';g.beginPath();g.arc(X,Y,46,0,7);g.fill();g.fillStyle='#17131f';g.beginPath();g.arc(X,Y,9,0,7);g.fill();
  // the skyline is an equalizer
  for(let x=0,i=0;x<W;i++){const w=22+r()*20,h=H*(.10+.42*Math.abs(Math.sin(i*.53)*Math.cos(i*.21+1))+.05*r());const f=g.createLinearGradient(0,H-h,0,H);f.addColorStop(0,i%4===1?'#36d6c3':i%4===3?'#ff5d8f':'#2a1d52');f.addColorStop(1,'#120e26');g.fillStyle=f;for(let y=H;y>H-h;y-=13)g.fillRect(x,y-11,w-5,11);x+=w;}
  // ribbons of sound right across
  const rib=(col,a,ph,y0,w)=>{g.strokeStyle=col;g.lineCap='round';g.lineWidth=w;g.beginPath();for(let x=-20;x<=W+20;x+=8){const e=.35+.65*Math.exp(-Math.pow((x-X)/520,2)),y=y0+Math.sin(x*.0092+ph)*a*e+Math.sin(x*.021+ph*2)*a*.25;x<0?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();};
  [['#0f9fb0',74,.2,250,22],['#36d6c3',74,.34,262,12],['#ff5d8f',88,1.5,210,18],['#ffd98a',88,1.62,222,8],['#ffffff',60,2.7,190,4]].forEach(q=>rib(...q));
  // palms
  const palm=(x,h,l)=>{g.strokeStyle=g.fillStyle='#120e26';g.lineWidth=13;g.beginPath();g.moveTo(x,H);g.quadraticCurveTo(x+l*.2,H-h*.5,x+l,H-h);g.stroke();for(let i=0;i<11;i++){const a=-Math.PI*1.08+i*Math.PI*1.16/10,L=100+r()*34,ex=x+l+Math.cos(a)*L,ey=H-h+Math.sin(a)*L*.62+46,mx=x+l+Math.cos(a)*L*.55,my=H-h+Math.sin(a)*L*.85-6;
    for(let t=.12;t<1;t+=.035){const u=1-t,px=u*u*(x+l)+2*u*t*mx+t*t*ex,py=u*u*(H-h)+2*u*t*my+t*t*ey,ll=30*Math.sin(Math.PI*Math.min(1,t*1.05))+5;g.lineWidth=3.2;for(const s of [-1,1]){g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(a)*ll*.6+s*4,py+ll*.85+s*3);g.stroke();}}g.lineWidth=4;g.beginPath();g.moveTo(x+l,H-h);g.quadraticCurveTo(mx,my,ex,ey);g.stroke();}};
  palm(250,392,46);palm(352,300,-34);palm(1700,410,-52);palm(1830,318,30);
  // brush and roller marks, sun-faded patches, rain runs, chips down to the plaster
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${r()<.5?'255,245,230':'20,10,30'},${.012+r()*.03})`;g.fillRect(r()*W,r()*H,20+r()*120,3+r()*9);}
  for(let i=0;i<70;i++){const x=r()*W,h=40+r()*200,q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(60,50,55,.16)');q.addColorStop(1,'rgba(60,50,55,0)');g.fillStyle=q;g.fillRect(x,0,2+r()*5,h);}
  for(let i=0;i<260;i++){g.fillStyle=`rgba(214,206,194,${.35+r()*.5})`;g.beginPath();g.ellipse(r()*W,H-Math.pow(r(),2.6)*H,1+r()*4,1+r()*3,r()*3,0,7);g.fill();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const b=new Batch(),z=30.035;b.quad([60.25,.9,z],[89.75,.9,z],[89.75,7.75,z],[60.25,7.75,z],0,0,1,0,0,1,1,WHITE);
  const m=new THREE.Mesh(b.geo(),new THREE.MeshStandardMaterial({map:t,roughness:.93,envMapIntensity:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));m.name='dt-mural';m.receiveShadow=true;scene.add(m);}
