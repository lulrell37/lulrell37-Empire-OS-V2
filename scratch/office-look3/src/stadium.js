// The ground of Riverfront Park and Empire Stadium (stadiumPlan.js has the numbers; the stands are fronts.js items): the painted field, the walks round it, the plaza to the east, the river walk with
// its amphitheatre, the lot the tailgates stand in; and the fifteen thousand seats, simple far off and whole when he is near them.
import {inCircle} from './centre.js';import * as THREE from 'three';
import {Site,round,rect,close,smooth,strip} from './sitekit.js';
import {fillPolys} from './roadmesh.js';
import {surface} from './pbr.js';
import {col} from './util.js';
import {hash as h} from './trees.js';
import {riverDist} from './river.js';
import {wayDist} from './highways.js';
import {EM,W,KERB_Y as Y,LOT,TRAIL,AMPHI,lotCars,seats,brass,lampSpots,stadiumItems} from './stadiumPlan.js';
const PI=Math.PI,NAVY='#14213f',BRASS='#c08a35',WHITE='#e9e8e2';
// a ring round the horseshoe, d metres back from the wall: along the north, round the west, along the south
export const shoe=(dn,ds,x1=EM.x1,n=36)=>{const o=[W(x1,-EM.wall-dn)];for(let i=0;i<=n;i++){const t=-PI/2+PI*i/n,d=t<0?dn:ds,r=EM.wall+d;o.push(W(EM.x0-Math.cos(t)*r,Math.sin(t)*(EM.wall+(t<0?dn:ds))));}o.push(W(x1,EM.wall+ds));return close(o);};
export function buildStadium(scene){const S=new Site(scene,'stadium',Y),y=Y+.012,{white}=S.C,[X0,Z0,X1,Z1]=EM.box;
  // the land: to the river's edge in the north, clear of the Beltway in the west
  const bank=[];for(let x=X1;x>=-772;x-=4){let z=-100;while(z<60&&riverDist(x,z)<4.2)z+=.5;if(riverDist(x,-100)>=4.2&&x>-600)z=null;bank.push([x,z]);}
  let last=null;for(const p of bank){if(p[1]==null)p[1]=last??-4;last=p[1];}
  const land=close([[X1-.5,Z1-2],[X0+3,Z1-2],[X0+3,51],[X0+3,37],[X0+3,-52],[-788,-78],...bank.slice().reverse()]);
  S.flat('soil',land,Y-.012,3);
  // ---- hard ground: brick round the stands, the plaza, worn concrete inside the horseshoe
  const BR='#a3897a',CO='#8f8b82';S.flat('brickway',shoe(33,40.5,EM.x1+7),y-.004,2.2,BR);{const [ax,az]=W(EM.x1+6.5,-40),[bx,bz]=W(EM.x1+48,41);S.flat('brickway',round(ax,az,bx,bz,[1,9,9,1]),y-.003,2.2,BR);
    // rings of stone and brass in the plaza's middle, the bell in the centre
    const [cx,cz]=W(EM.x1+44,0),ring=(r0,r1,c,k,u)=>{const n=64,o=[],i=[];for(let q=0;q<=n;q++){const t=q/n*2*PI;o.push([cx+Math.cos(t)*r1,cz+Math.sin(t)*r1]);i.push([cx+Math.cos(t)*r0,cz+Math.sin(t)*r0]);}fillPolys(S.b(k),[[o,i.reverse()]],y+u,2.2,col(c));};
    ring(3.2,3.7,'#c9c2b0','stone',.001);ring(6.4,7.2,'#c9c2b0','stone',.001);ring(7.2,7.45,NAVY,'fieldp',.002);for(let q=0;q<16;q++){const t=q/16*2*PI,P=(r,d)=>[cx+Math.cos(t+d)*r,cz+Math.sin(t+d)*r];S.flat('stone',close([P(3.7,-.05),P(6.4,0),P(3.7,.05)]),y+.001,2.2,'#c9c2b0');}
    for(let a=EM.x1+14;a<EM.x1+34;a+=6.5)S.flat('stone',rect(...W(a,-39.4),...W(a+.5,40.4)),y,2.2,'#bdb6a4');}
  S.flat('stone',shoe(26.4,33.4,EM.x1+3),y-.002,2.2,CO);S.flat('stone',shoe(0,0,EM.x1+6.4),y,2.2,'#8a8780');
  // ---- the field: turf mown in five-yard bands, a white border six feet wide, lines, hash marks, numbers, the ends in navy
  const T=EM.L,w=EM.W,yd=EM.yd,F=(k,a0,b0,a1,b1,c,u=0)=>S.flat(k,rect(...W(a0,b0),...W(a1,b1)),y+.004+u,1.7,c),G=['#c3d6a4','#9fbb82'];
  F('turf',-T-7.2,-w-4.9,T+4.6,w+4.9,'#aac38c');for(let i=0;i<20;i++)F('turf',-50*yd+i*5*yd,-w,-50*yd+(i+1)*5*yd,w,G[i%2],.002);for(const s of [-1,1])F('turf',Math.min(s*50*yd,s*T),-w,Math.max(s*50*yd,s*T),w,'#3d5a8a',.002);
  const P=(a0,b0,a1,b1,c=WHITE)=>S.flat('fieldp',rect(...W(Math.min(a0,a1),Math.min(b0,b1)),...W(Math.max(a0,a1),Math.max(b0,b1))),y+.012,4,c),B=1.83,ln=.05;
  P(-T-B,-w-B,T+B,-w);P(-T-B,w,T+B,w+B);P(-T-B,-w,-T,w);P(T,-w,T+B,w);for(let i=-10;i<=10;i++)P(i*5*yd-ln*(Math.abs(i)===10?2:1),-w,i*5*yd+ln*(Math.abs(i)===10?2:1),w);
  for(let i=-49;i<50;i++)if(i%5)for(const b of [-w+.1,-2.97-.3,2.97-.3,w-.71])P(i*yd-ln,b,i*yd+ln,b+.61);for(const s of [-1,1])P(s*47*yd-ln,-.46,s*47*yd+ln,.46);
  for(let i=-4;i<=4;i++){const n=String(50-Math.abs(i)*10);for(const s of [-1,1]){const [x,z]=W(i*10*yd,s*(w-11.9*.914+.4));S.text(n[0]+' '+n[1],x,z,3.7,1.83,{c:WHITE,yaw:s>0?0:PI,y:y+.014});if(i){const e=Math.sign(i),[tx,tz]=W(i*10*yd+e*2.35,s*(w-11.9*.914+.4)-s*.5);S.flat('fieldp',close([[tx,tz-.23],[tx+e*.9,tz],[tx,tz+.23]]),y+.013,4,WHITE);}}}
  for(const s of [-1,1]){const [x,z]=W(s*55*yd,0);S.text(s<0?'EMPIRE CITY':'IRONCLADS',x,z,40,6.4,{c:'#dfae55',yaw:s*PI/2,y:y+.014});}
  {const [x,z]=W(0,0);S.text('E',x,z,9.4,9.4,{c:BRASS,y:y+.015});const n=56,o=[],i=[];for(let q=0;q<=n;q++){const t=q/n*2*PI;o.push([x+Math.cos(t)*6.2,z+Math.sin(t)*6.2]);i.push([x+Math.cos(t)*5.85,z+Math.sin(t)*5.85]);}fillPolys(S.b('fieldp'),[[o,i.reverse()]],y+.0135,4,col(NAVY));}
  for(const b of [-1,1])for(const a of [-1,1])for(let i=0;i<9;i++)P(a*25*yd*.02-13+i*3,b*(w+B+.6),-13+i*3+1.7,b*(w+B+.68),'#dfae55');
  // ---- the river walk, the lawns, the amphitheatre: five grass steps with stone faces down to a stage at the water
  const tr=smooth(TRAIL,1.6);S.flat('stone',strip(tr,3.6),y+.002,2.2,'#b5ad9b');S.ps(tr,.1,white,0,y+.008);S.flat('stone',strip(smooth([[-712,-65],[-704,-52],[-690,-42]],1.2),2.8),y+.003,2.2,'#b5ad9b');S.flat('stone',strip(smooth([[-604,-44],[-598,-32],[-590,-14]],1.2),2.8),y+.003,2.2,'#b5ad9b');
  {const {x,z,r}=AMPHI,stone=new THREE.MeshStandardMaterial({color:'#a79f8d',roughness:.9});for(let k=0;k<5;k++){const R=r-1-k*2.1,g=new THREE.RingGeometry(R-.42,R,40,1,PI+.35,PI-.7).rotateX(-PI/2),m=new THREE.Mesh(new THREE.CylinderGeometry(R,R,.44,40,1,true,-PI/2+.35,PI-.7),stone);void g;
      m.position.set(x,Y+.22,z);m.receiveShadow=m.castShadow=true;S.add(m,'amphi');const top=new THREE.Mesh(new THREE.RingGeometry(R-.42,R,40,1,PI+.35,PI-.7).rotateX(-PI/2),stone);top.position.set(x,Y+.44,z);top.receiveShadow=true;S.add(top,'amphi');}
    S.flat('stone',(()=>{const o=[];for(let q=0;q<=28;q++){const t=q/28*2*PI;o.push([x+Math.cos(t)*4.6,z+Math.sin(t)*4.6]);}return close(o.slice(0,-1));})(),y+.003,2.2,'#c0b8a5');}
  // ---- the lot: bays either side of two aisles, the tailgates' own row along the east
  {const [x0,z0,x1,z1]=LOT;S.flat('court',rect(x0,z0,x1,z1),y+.002,6,'#a9a8a2');S.flat('court',rect(X0-1,40.4,x0+.1,47.6),y+.002,6,'#a9a8a2');for(let i=0;i<34;i++){const z=z0+4.45+i*3.1;if(z>z1-2)break;for(const [a,b] of [[.3,5.6],[14.9,25.9],[44.4,49.7]])S.pr(x0+a,z-.05,x0+b,z+.05,white,y+.01);}S.pr(x0+20.35,z0+4.4,x0+20.45,z1-3,white,y+.01);
    for(const [a,q] of [[8,0],[12.6,PI],[32,0],[38,PI]])for(const z of [-20,20,56])S.arrow(x0+a,z,q,white);for(const z of [z0+6,z0+9.1])S.access(x0+47,z,PI/2);for(let i=0;i<16;i++){const px=x0+3+h(i,1,31)*44,pz=z0+3+h(i,2,31)*100,r=.5+h(i,3,31)*1.8;S.flat('patch',round(px-r,pz-r*.45,px+r,pz+r*.45,.2,3),y+.005,3,'#ffffff');}
    S.flat('stone',rect(x1,z0+6,x1+7,z0+10),y+.002,2.2,'#b5ad9b');S.flat('brickway',rect(x1-.1,40,-737,48),y-.001,2.2,BR);}
  // ---- trees: along the river, round the lawns, in rows on the plaza and the lot's islands
  const K=['oak_live','street_gum','street_fig','tree_small_02'],free=(x,z,r=3)=>{if(x<X0+4||x>X1-3||z>Z1-4||riverDist(x,z)<6||wayDist(x,z,null,30)<5||x<LOT[2]+2&&z>LOT[1]-3&&z<LOT[3]+3||Math.hypot(x-AMPHI.x,z-AMPHI.z)<AMPHI.r+1.5)return false;const [a,b]=[x-EM.cx,z-EM.cz],d=a<EM.x0?Math.hypot(a-EM.x0,b):Math.abs(b);if(a<EM.x1+50&&(b>0&&a<EM.x1+8?d<EM.wall+43:a<EM.x1+8?d<EM.wall+35:Math.abs(b)<43))return false;
    if(tr.some(p=>Math.hypot(p[0]-x,p[1]-z)<r+1.2)||lampSpots().some(p=>Math.hypot(p[0]-x,p[1]-z)<2.4)||items.some(i=>Math.hypot(i.x-x,i.z-z)<(/truck|tower/.test(i.id)?4.6:2)))return false;return true;},items=stadiumItems().filter(i=>!/^st_(south|north|wedge|end)/.test(i.id));
  for(let i=0;i<420;i++){const x=X0+h(i,1,14)*(X1-X0),z=Z0+h(i,2,14)*(Z1-Z0);if(!free(x,z)||S.trees&&S.trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<6.4))continue;(S.trees||(S.trees=[])).push([x,z]);S.plant(K[Math.floor(h(i,3,14)*4)],x,z,7+h(i,4,14)*5.5,.08);}
  for(const [a,b] of [[14,-30],[21,-30],[14,31],[21,31],[14,-22],[14,23]]){const [x,z]=W(EM.x1+a,b);S.flat('soil',rect(x-.9,z-.9,x+.9,z+.9),y+.003,1.4,'#5b4d3c');S.plant('street_fig',x,z,6.6+h(x,z,3)*1.6,.08);}
  for(let i=0;i<150;i++){const x=X0+h(i,5,15)*(X1-X0),z=Z0+h(i,6,15)*(Z1-Z0);if(free(x,z,1.4))S.plant(h(i,7,15)<.5?'shrub_02':'shrub_04',x,z,.4+h(i,8,15)*.8,.05);}
  const paintM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),done=(k,m,n)=>{const b=S.B[k];if(!b||b.empty)return;const q=new THREE.Mesh(b.geo(),m);q.receiveShadow=true;S.add(q,n);delete S.B[k];};
  done('turf',surface('grass'),'turf');done('fieldp',paintM,'field paint');S.finish(lotCars());S.seats=new Seats(scene);return S;}
// ---- the seats: a tip-up seat on its bracket up close, two leaning planes beyond; one draw a section
function seatGeo(far){const P=[],N=[],I=[],quad=(a,b,c,d)=>{const i=P.length/3,u=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)),v=new THREE.Vector3().subVectors(new THREE.Vector3(...d),new THREE.Vector3(...a)),n=u.cross(v).normalize();for(const p of [a,b,c,d]){P.push(...p);N.push(n.x,n.y,n.z);}I.push(i,i+1,i+2,i,i+2,i+3);};
  const slab=(x0,x1,y0,z0,y1,z1,t)=>{// a leaning slab between (y0,z0) and (y1,z1), t thick
    const l=Math.hypot(y1-y0,z1-z0),oy=(z1-z0)/l*t,oz=-(y1-y0)/l*t,A=[x0,y0,z0],B=[x1,y0,z0],C=[x1,y1,z1],D=[x0,y1,z1],s=p=>[p[0],p[1]+oy,p[2]+oz];quad(A,B,C,D);quad(s(D),s(C),s(B),s(A));quad(B,A,s(A),s(B));quad(D,C,s(C),s(D));quad(C,B,s(B),s(C));quad(A,D,s(D),s(A));};
  if(far){quad([-.22,.43,.2],[.22,.43,.2],[.22,.42,-.2],[-.22,.42,-.2]);quad([-.22,.44,-.17],[.22,.44,-.17],[.22,.83,-.26],[-.22,.83,-.26]);quad([.22,.44,-.18],[-.22,.44,-.18],[-.22,.83,-.27],[.22,.83,-.27]);}
  else{slab(-.22,.22,.415,.2,.4,-.17,.028);slab(-.22,.22,.45,.225,.42,.19,.02);slab(-.22,.22,.47,-.165,.72,-.215,.024);slab(-.21,.21,.72,-.215,.835,-.262,.024);for(const s of [-1,1])slab(s*.235-.014,s*.235+.014,.28,.02,.5,-.19,.035);slab(-.025,.025,.02,-.25,.34,-.1,.05);slab(-.26,.26,.3,-.1,.33,-.12,.03);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g;}
export class Seats{
  constructor(scene){this.near=seatGeo(false);this.far=seatGeo(true);const m=this.mat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.46,metalness:0});m.name='stadium-seat';this.S=[];this.t=0;const by=new Map();for(const s of seats()){const k=s.k+s.sec+(s.up?'u':'');if(!by.has(k))by.set(k,[]);by.get(k).push(s);}
    const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),U=new THREE.Vector3(1,1,1),A=new THREE.Vector3(0,1,0),na=new THREE.Color('#1b2c57'),br=new THREE.Color('#c98f36'),c=new THREE.Color();
    for(const [k,L] of by){const i=new THREE.InstancedMesh(this.far,m,L.length);i.name='stadium-seats-'+k;i.userData.areaFixed='stadium';i.userData.noMerge=true;let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;L.forEach((s,j)=>{i.setMatrixAt(j,M.compose(V.set(s.x,s.y+KY,s.z),Q.setFromAxisAngle(A,s.yaw),U));c.copy(brass(s)?br:na).multiplyScalar(.9+h(s.x,s.z,21)*.16);i.setColorAt(j,c);x0=Math.min(x0,s.x);x1=Math.max(x1,s.x);z0=Math.min(z0,s.z);z1=Math.max(z1,s.z);});i.receiveShadow=true;i.computeBoundingSphere();scene.add(i);this.S.push({m:i,x0,z0,x1,z1,near:false});}}
  tick(dt,p){for(const s of this.S){const n=inCircle(Math.hypot(Math.max(s.x0-p.x,0,p.x-s.x1),Math.max(s.z0-p.z,0,p.z-s.z1)),s.near);if(n!==s.near){s.near=n;s.m.geometry=n?this.near:this.far;s.m.castShadow=n;}}}
}
const KY=.02;
