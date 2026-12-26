// Laying out a place's ground: asphalt, raised pavements with real kerbs, planted islands, paint. All of it is cut from curves and lies on
// flat land. Used by westgate.js (the mall) and whatever is built after it; airport.js, the first of these, keeps its own runway work.
import * as THREE from 'three';
import {Batch,col,cv,CT} from './util.js';
import {fillPolys} from './roadmesh.js';
import {polygonClipping} from './roads.js';
import {surface} from './pbr.js';import {rsRoad,rsWalk,rsKerb,sweepKerb} from './kerbs.js';import {wornPaint} from './realStreet.js';
import {hash,plantFixed} from './trees.js';
const PI=Math.PI;
export const close=p=>[...p,p[0]],rect=(x0,z0,x1,z1)=>close([[x0,z0],[x1,z0],[x1,z1],[x0,z1]]);
// a rounded rectangle; r may be [nw, ne, se, sw]
export function round(x0,z0,x1,z1,r,n=9){const R=Array.isArray(r)?r:[r,r,r,r],o=[];const c=(cx,cz,q,a)=>{for(let i=0;i<=n;i++){const t=a+PI/2*i/n;o.push([cx+q*Math.cos(t),cz+q*Math.sin(t)]);}};
  c(x0+R[0],z0+R[0],R[0],PI);c(x1-R[1],z0+R[1],R[1],-PI/2);c(x1-R[2],z1-R[2],R[2],0);c(x0+R[3],z1-R[3],R[3],PI/2);return close(o);}
// a smooth line through points, and a strip of a given width along it
export function smooth(P,step=1.5){const o=[],at=i=>P[Math.max(0,Math.min(P.length-1,i))];for(let i=0;i<P.length-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),k=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let j=0;j<k;j++){const t=j/k,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);o.push([q(0),q(1)]);}}o.push(P[P.length-1]);return o;}
export function strip(P,w,off=0){const L=[],R=[];P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;L.push([p[0]+nx*(off+w/2),p[1]+nz*(off+w/2)]);R.push([p[0]+nx*(off-w/2),p[1]+nz*(off-w/2)]);});return close([...L,...R.reverse()]);}
const W=col('#ffffff'),WHITE=col('#cfcfc9'),YEL=col('#e0a21c'),RED=col('#b3271e'),BLUE=col('#2a5fae');
export class Site{
  constructor(scene,area,kerbY=.15){this.scene=scene;this.area=area;this.y=kerbY;this.meshes=[];this.B={};this.roads=[];this.texts=[];this.stains=[];this.C={white:WHITE,yel:YEL,red:RED,blue:BLUE};}
  b(k){return this.B[k]||(this.B[k]=new Batch());}
  add(o,name){o.name=this.area+'-'+name;o.userData.areaFixed=this.area;this.scene.add(o);this.meshes.push(o);return o;}
  road(...rings){for(const r of rings)this.roads.push([r]);}
  flat(k,ring,y,tile,c){fillPolys(this.b(k),[[ring]],y,tile,typeof c==='string'?col(c):c||W);}
  // a raised piece with a concrete kerb: top 'pave', 'stone' or 'soil'; holes = rings left open (a building, a bed)
  raised(ring,{top='pave',y=this.y,inner,holes=[]}={}){const kerb=this.b('kerb');let area=0;for(let i=0;i<ring.length-1;i++)area+=ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1];const sg=area>0?1:-1;
    const q=ring.slice(0,-1).filter((p,i,a)=>{const o=a[(i+1)%a.length];return Math.hypot(o[0]-p[0],o[1]-p[1])>1e-3;}),E=q.map((a,i)=>{const b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l*sg,-(b[0]-a[0])/l*sg];});
    sweepKerb(kerb,q.map((p,i)=>{const a=E[(i+q.length-1)%q.length],b=E[i],v=[a[0]+b[0],a[1]+b[1]],L=Math.hypot(...v)||1,k=1/Math.max(.5,(v[0]*a[0]+v[1]*a[1])/L);return {p,n:[v[0]/L*k,v[1]/L*k]};}),y,.016,true);
    fillPolys(kerb,polygonClipping.difference([ring],[inner]),y,6,W);const soil=top==='soil';fillPolys(this.b(top==='pave'?'walk':top),holes.length?polygonClipping.difference([inner],...holes.map(h=>[h])):[[inner]],y-(soil?.02:.002),soil?3:top==='pave'?6:2.4,W);}
  pad(x0,z0,x1,z1,r,o={}){const R=(Array.isArray(r)?r:[r,r,r,r]).map(q=>Math.max(.05,q-.18));this.raised(round(x0,z0,x1,z1,r),{...o,inner:round(x0+.18,z0+.18,x1-.18,z1-.18,R)});}
  // paint
  pr(x0,z0,x1,z1,c=WHITE,y=.03){fillPolys(this.b('paint'),[[rect(x0,z0,x1,z1)]],y,4,c);}
  ps(pts,w,c=WHITE,off=0,y=.03){fillPolys(this.b('paint'),[[strip(pts,w,off)]],y,4,c);}
  poly(ring,c=WHITE,y=.03){fillPolys(this.b('paint'),[[ring]],y,4,c);}
  dash(pts,w,on,gap,c=WHITE,off=0){let s=0,cur=[pts[0]],draw=true;for(let i=1;i<pts.length;i++){let a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(l>0){const left=(draw?on:gap)-s;if(l<left){s+=l;if(draw)cur.push(b);break;}const t=left/l;a=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(draw){cur.push(a);if(cur.length>1)this.ps(cur,w,c,off);}l-=left;s=0;draw=!draw;cur=[a];}}if(draw&&cur.length>1&&s>.2)this.ps(cur,w,c,off);}
  arrow(x,z,yaw=0,c=WHITE){const s=Math.sin(yaw),q=Math.cos(yaw);this.poly(close([[-.12,0],[-.12,2.2],[-.5,2.2],[0,3.4],[.5,2.2],[.12,2.2],[.12,0]].map(([a,b])=>[x+a*q+b*s,z-a*s+b*q])),c);}
  zebra(x0,z0,x1,z1,along='z'){if(along==='z')for(let z=z0;z<z1-.3;z+=1.1)this.pr(x0,z,x1,Math.min(z1,z+.55));else for(let x=x0;x<x1-.3;x+=1.1)this.pr(x,z0,Math.min(x1,x+.55),z1);}
  // letters on the ground, read from the south (yaw 0)
  text(t,x,z,w,h,{c='#cfcfc9',yaw=0,bg=null,y=.031}={}){const [k,g]=cv(Math.min(1024,Math.round(256*w/h)),256);if(bg){g.fillStyle=bg;g.fillRect(0,0,k.width,256);}g.fillStyle=c;g.font='800 226px "Arial Narrow",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';const m=g.measureText(t).width;g.save();g.translate(k.width/2,136);g.scale(Math.min(1.25,k.width*.94/m),1.12);g.fillText(t,0,0);g.restore();
    const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-PI/2),new THREE.MeshStandardMaterial({map:CT(k),transparent:!bg,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));q.position.set(x,y,z);q.rotation.y=yaw;q.receiveShadow=true;this.add(q,'text');}
  // a wheelchair bay: the blue square with its figure
  access(x,z,yaw=0){if(!this._acc){const [k,g]=cv(128,128);g.fillStyle='#2459a8';g.fillRect(0,0,128,128);g.strokeStyle='#f2f2ee';g.fillStyle='#f2f2ee';g.lineWidth=9;g.lineCap='round';g.lineJoin='round';g.beginPath();g.arc(56,22,8,0,7);g.fill();g.beginPath();g.moveTo(56,38);g.lineTo(58,68);g.lineTo(82,68);g.lineTo(94,98);g.lineTo(104,95);g.stroke();g.beginPath();g.moveTo(58,52);g.lineTo(78,52);g.stroke();g.lineWidth=8;g.beginPath();g.arc(56,84,25,-2.2,1.1,true);g.stroke();
      this._acc=new THREE.MeshStandardMaterial({map:CT(k),roughness:.8,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});}const q=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5).rotateX(-PI/2),this._acc);q.position.set(x,.031,z);q.rotation.y=yaw;q.receiveShadow=true;this.add(q,'access');}
  // a row of parking bays along x: z0..z1 deep, the closed end drawn on the side of `head` (0 none)
  bays(x0,x1,z0,z1,n,skip=()=>false){const w=(x1-x0)/n;for(let i=0;i<=n;i++)if(!(skip(i)&&skip(i-1)))this.pr(x0+i*w-.05,z0,x0+i*w+.05,z1);}
  plant(kind,x,z,h,sink=.1){plantFixed(this.area,kind,x,z,h,sink);}
  // chain-link: posts with domed caps, rails, the weave, three strands leaning out on top. L = [x0,z0,x1,z1]
  fence(L){const posts=[],F=new Batch(),rail=[],[k,g]=cv(128,128);g.strokeStyle='#aeb4b8';g.lineWidth=5;for(const [a,b,c,d] of [[0,64,64,0],[64,0,128,64],[128,64,64,128],[64,128,0,64]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();}
    const t=CT(k);t.wrapS=t.wrapT=THREE.RepeatWrapping;for(const [x0,z0,x1,z1] of L){const l=Math.hypot(x1-x0,z1-z0),m=Math.max(1,Math.round(l/3)),ux=(x1-x0)/l,uz=(z1-z0)/l;for(let i=0;i<=m;i++)posts.push([x0+(x1-x0)*i/m,z0+(z1-z0)*i/m,Math.atan2(ux,uz)]);F.quad([x0,.06,z0],[x1,.06,z1],[x1,2.3,z1],[x0,2.3,z0],-uz,0,ux,0,0,l/.16,14,W);
      for(const [y,r,o] of [[2.3,.024,0],[.1,.012,0],[2.44,.008,.1],[2.56,.008,.2],[2.68,.008,.3]])rail.push([[x0-uz*o,y,z0+ux*o],[x1-uz*o,y,z1+ux*o],r]);}
    const steel=new THREE.MeshStandardMaterial({color:'#b9bec2',metalness:.7,roughness:.42}),M=new THREE.Matrix4(),pg=new THREE.LatheGeometry([[.034,0],[.034,2.36],[.045,2.38],[.045,2.42],[.03,2.45],[0,2.46]].map(p=>new THREE.Vector2(...p)),10),im=new THREE.InstancedMesh(pg,steel,posts.length);posts.forEach(([x,z],i)=>im.setMatrixAt(i,M.makeTranslation(x,0,z)));
    const ai=new THREE.InstancedMesh(new THREE.CylinderGeometry(.012,.016,.42,6).translate(0,.21,0).rotateZ(.72).translate(0,2.38,0),steel,posts.length);posts.forEach(([x,z,a],i)=>ai.setMatrixAt(i,M.makeRotationY(a+PI).setPosition(x,0,z)));
    const V=new THREE.Vector3(),U=new THREE.Vector3(0,1,0),Q=new THREE.Quaternion(),ri=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,7),steel,rail.length);rail.forEach(([a,b,r],i)=>{V.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=V.length();Q.setFromUnitVectors(U,V.normalize());ri.setMatrixAt(i,M.compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),Q,new THREE.Vector3(r,l,r)));});
    for(const [m,n] of [[im,'fence-posts'],[ai,'fence-arms'],[ri,'fence-rails']]){m.castShadow=true;m.frustumCulled=false;this.add(m,n);}
    this.add(new THREE.Mesh(F.geo(),new THREE.MeshStandardMaterial({map:t,transparent:true,alphaTest:.02,depthWrite:false,forceSinglePass:true,side:THREE.DoubleSide,metalness:.35,roughness:.5})),'fence')   /* seen through: cut out hard, the wires were gone a few metres off */;}
  finish(spots=[]){const done=(k,mat,name,cast)=>{const b=this.B[k];if(!b||b.empty)return;const m=new THREE.Mesh(b.geo(),mat);m.receiveShadow=true;m.castShadow=!!cast;this.add(m,name);};
    if(this.roads.length)fillPolys(this.b('asph'),polygonClipping.union(...this.roads),.016,8,W);
    done('asph',rsRoad(),'asphalt');done('walk',rsWalk(),'walk');done('pave',surface('paving',{envMapIntensity:.35}),'pavers');done('brickway',surface('brickway',{envMapIntensity:.35}),'pavers');done('stone',surface('concrete',{envMapIntensity:.35}),'stone');done('kerb',rsKerb(),'kerb');done('soil',surface('grass'),'verge');done('gravel',surface('gravel',{envMapIntensity:.3}),'gravel');done('court',surface('rs_road',{envMapIntensity:.4}),'court');done('patch',rsRoad(),'patches');done('conc',surface('concrete',{envMapIntensity:.3}),'concrete');
    done('paint',wornPaint(),'paint');
    // oil under parked cars
    const L=spots.filter(s=>hash(s.x,s.z,3)<.5);if(L.length){const [k,g]=cv(128,128);for(let i=0;i<46;i++){const a=hash(i,1,33)*6.28,d=Math.sqrt(hash(i,2,33))*44,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,r=3+hash(i,3,33)*12,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(24,22,20,.34)');q.addColorStop(1,'rgba(24,22,20,0)');g.fillStyle=q;g.fillRect(0,0,128,128);}
      const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-PI/2),new THREE.MeshStandardMaterial({map:CT(k),transparent:true,roughness:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),L.length),M=new THREE.Matrix4();L.forEach((s,i)=>im.setMatrixAt(i,M.makeScale(2.6,1,3.1).setPosition(s.x,.033,s.z)));im.computeBoundingSphere();this.add(im,'oil');}
    return this;}
}
