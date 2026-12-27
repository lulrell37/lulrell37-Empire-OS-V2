// What moves in the port, on one clock (pure code but for the last class): two boxes at a time travel ship -> tractor -> yard stack -> tractor ->
// ship under the quay cranes and a yard crane, for ever, with nothing appearing or vanishing; a goods train comes in over the crossing, stands,
// and leaves. Everything waits while he stands in front of something that rolls.
import {PT,DECK,shipRow,rowZ,SLOT} from './portPlan.js';
const E=t=>t*t*(3-2*t),PI=Math.PI,BX=2.592,ON=1.32;
export const TOPS={crane:24,yard:13.2,rail:37.6,yrail:17.9};
// ---- the tractors' ring, one way: along under the cranes to the east, up, west under the yard crane, down. A lane each.
const laneZ=[381,389.5],YZ=357.2,XA=993.5,XB=1088,R=9;
export const RING=laneZ.map(z=>{const P=[],arc=(cx,cz,a)=>{for(let i=0;i<=10;i++){const t=a+i/10*PI/2;P.push([cx+R*Math.cos(t),cz+R*Math.sin(t)]);}};
  // map z runs down: east along the bottom, then up (north), west along the top, down again
  const c=[[XB-R,z-R,PI/2,-1],[XB-R,YZ+R,0,-1],[XA+R,YZ+R,-PI/2,-1],[XA+R,z-R,PI,-1]];for(const [cx,cz,a,d] of c)for(let i=0;i<=10;i++){const t=a+d*i/10*PI/2;P.push([cx+R*Math.cos(t),cz+R*Math.sin(t)]);}void arc;P.push(P[0].slice());const s=[0];for(let i=1;i<P.length;i++)s.push(s[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return {P,s,len:s[s.length-1]};});
export function onRing(k,s){const L=RING[k];s=((s%L.len)+L.len)%L.len;let i=1;while(L.s[i]<s)i++;const t=(s-L.s[i-1])/((L.s[i]-L.s[i-1])||1),a=L.P[i-1],b=L.P[i];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}
function ringAt(k,x,top){const L=RING[k];let best=0,bd=1e9;for(let s=0;s<L.len;s+=.25){const p=onRing(k,s),d=Math.abs(p[0]-x)+Math.abs(p[1]-(top?YZ:laneZ[k]));if(d<bd){bd=d;best=s;}}return best;}
// the pin leads the box by 5.2 m: the box stands under the hook
const YX=1010.6+2*SLOT,STOP=[0,1].map(k=>({a:ringAt(k,PT.crane[0]+5.2,false),b:ringAt(k,PT.crane[1]+5.2,false),y:ringAt(k,YX-5.2,true)}));
// ---- keyframes [t, z, y, holding]
const path=(K,t)=>{if(t<=K[0][0])return K[0].slice(1);for(let i=1;i<K.length;i++)if(t<=K[i][0]){const a=K[i-1],b=K[i],u=E((t-a[0])/((b[0]-a[0])||1));return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,a[3]];}return K[K.length-1].slice(1);};
// move a box from (z0,y0) to (z1,y1) (y = the box's top) with the hook starting and ending at home (hz, top)
const lift=(hz,top,z0,y0,z1,y1,vt,vh)=>{const K=[[0,hz,top,0]];let t=0;const go=(z,y,h)=>{const a=K[K.length-1],d=Math.max(Math.abs(z-a[1])/vt,Math.abs(y-a[2])/vh);t+=Math.max(.01,d*1.35);K.push([t,z,y,h]);};
  go(z0,top,0);go(z0,y0,0);t+=2.5;K.push([t,z0,y0,1]);go(z0,top,1);go(z1,top,1);go(z1,y1,1);t+=2.5;K.push([t,z1,y1,0]);go(z1,top,0);go(hz,top,0);return {K,len:t,grab:K[3][0],drop:K[7][0]};};
const shipTop=DECK+2*BX,truckTop=ON+BX,stackY=2*BX;
// a run: crane c takes its box off the ship, the yard crane puts it on row p and takes the one on row q, the other crane loads that
function run(k,c){const zq=laneZ[k],zs=shipRow(k),p=[2,3][c]+k*2,q=[3,2][c]+k*2,zp=rowZ(1,p),zr=rowZ(1,q),d=c?'a':'b',s0=STOP[k][c?'b':'a'],sy=STOP[k].y,s1=STOP[k][d],L=RING[k].len,D=(a,b)=>((b-a)%L+L)%L;
  const u=lift(386,TOPS.crane,zs,shipTop,zq,truckTop,2.2,1.7),st=lift(352,TOPS.yard,YZ,truckTop,zp,stackY,1.6,.9),rt=lift(352,TOPS.yard,zr,stackY,YZ,truckTop,1.6,.9),l=lift(386,TOPS.crane,zq,truckTop,zs,shipTop,2.2,1.7);
  return {k,c,u,st,rt,l,s0,sy,s1,d1:D(s0,sy),d2:D(sy,s1),zp,zr,zs,zq};}
const RUNS=[0,1].map(k=>[run(k,0),run(k,1)]);
const DR=Math.max(...RUNS.flat().map(r=>Math.max(r.d1,r.d2)))/5.4;
export const HALF=RUNS[0][0].u.len+DR+RUNS[0][0].st.len+RUNS[0][0].rt.len+DR+RUNS[0][0].l.len+4,CYCLE=HALF*2;
// where everything of loop k is at time t: {tro:[crane, z, y, box?], pin s, boxes}
export function loopAt(k,t){t=((t%CYCLE)+CYCLE)%CYCLE;const n=t<HALF?0:1,r=RUNS[k][n];t-=n*HALF;const o={s:r.s0,hook:null,box:[]};const other=1-r.c;
  // box n is the one that starts on the ship this run, the other one starts in the stack
  const A=n,B=1-n,onShip=c=>({x:PT.crane[c],y:shipTop-BX,z:r.zs,yaw:PI}),inStack=z=>({x:YX,y:stackY-BX,z,yaw:0}),T0=r.u.len,T1=T0+DR,T2=T1+r.st.len,T3=T2+r.rt.len,T4=T3+DR,T5=T4+r.l.len;
  const hook=(who,L,tt)=>{const [z,y,h]=path(L.K,tt);o.hook={who,z,y};return h?{x:who===2?YX:PT.crane[who],y:y-BX,z,yaw:who===2?0:PI}:null;};
  let a,b=inStack(r.zr);
  if(t<T0){const h=hook(r.c,r.u,t);a=h||(t<r.u.grab?onShip(r.c):'truck');}
  else if(t<T1){o.s=r.s0+r.d1*E((t-T0)/DR);a='truck';}
  else if(t<T2){o.s=r.sy;const h=hook(2,r.st,t-T1);a=h||(t-T1<r.st.grab?'truck':inStack(r.zp));}
  else if(t<T3){o.s=r.sy;a=inStack(r.zp);const h=hook(2,r.rt,t-T2);b=h||(t-T2<r.rt.grab?inStack(r.zr):'truck');}
  else if(t<T4){o.s=r.sy+r.d2*E((t-T3)/DR);a=inStack(r.zp);b='truck';}
  else{o.s=r.s1;a=inStack(r.zp);if(t<T5){const h=hook(other,r.l,t-T4);b=h||(t-T4<r.l.grab?'truck':onShip(other));}else b=onShip(other);}
  o.box[A]=a;o.box[B]=b;
  const pin=onRing(k,o.s),nose=onRing(k,o.s+3),tail=onRing(k,o.s-9.6);o.pin=pin;o.yaw=Math.atan2(nose[0]-pin[0],nose[1]-pin[1]);o.trail=Math.atan2(pin[0]-tail[0],pin[1]-tail[1]);
  o.moving=(t>T0&&t<T1)||(t>T3&&t<T4);o.box=o.box.map(q=>q==='truck'?{x:pin[0]-Math.sin(o.trail)*5.2,y:ON,z:pin[1]-Math.cos(o.trail)*5.2,yaw:o.trail+PI/2}:q);return o;}
// ---- the train: in from the tunnel, over the crossing, a stand, out again
export const TRAIN={period:300,in:44,stand:120,out:44,off:[0,17.3,33.9,50.5,67.1,83.7],stop:998.4,far:655,gone:742};
export function trainAt(t){t=((t%TRAIN.period)+TRAIN.period)%TRAIN.period;const {in:a,stand:b,out:c,stop,far}=TRAIN;let k,mv=0;if(t<a){const u=t/a;k=1-(1-u)**1.8;mv=1;}else if(t<a+b)k=1;else if(t<a+b+c){const u=(t-a-b)/c;k=1-u**1.8;mv=-1;}else k=0;const x=far+(stop-far)*k;
  return {x,moving:mv,gone:k===0,across:x+92>PT.lane.x-60&&x-9<PT.lane.x+6&&!!mv};}
// the terminal works all night: near the quay the light from above is the masts' floodlights, not the moon
export function portFlood(sky,P){const n=sky.s.night;if(n<.02)return;const k=n*Math.max(.18,Math.min(1,1-(290-P.z)/45));sky.sunL.color.setRGB(.42+.58*k,.5+.36*k,.72-.1*k);sky.sunL.intensity=sky.s.si+1.25*k;sky.hemi.intensity=sky.s.hi+.55*k;sky.hemi.color.copy(sky.s.hs);sky.hemi.color.r+=.35*k;sky.hemi.color.g+=.26*k;sky.hemi.color.b+=.1*k;}
export class PortMoves{
  constructor(fronts){this.f=fronts;this.t=8;this.tt=0;this.it={};for(const L of Object.values(fronts.items))for(const i of L)if(i.mv)this.it[i.mv]=i;this.ropes=null;this.step(0,null);}
  // the crane's falls: four thin wires from trolley to spreader, drawn as one instanced set
  wires(THREE,scene){const g=new THREE.CylinderGeometry(1,1,1,5).translate(0,-.5,0),m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:'#2b2d30',roughness:.6,metalness:.5}),12);m.name='port-falls';m.frustumCulled=false;m.userData.areaFixed='port';m.castShadow=true;scene.add(m);this.ropes=m;this.M=new THREE.Matrix4();this.rope();return m;}
  rope(){const m=this.ropes;if(!m)return;let i=0;for(let c=0;c<3;c++){const s=this.it['spr'+c],y1=(c===2?TOPS.yrail:TOPS.rail)-.3,y0=s.y+.95;for(const dx of [-1.5,1.5])for(const dz of [-.8,.8])m.setMatrixAt(i++,this.M.makeScale(.022,y1-y0,.022).setPosition(s.x+dx,y1,s.z+dz));}m.instanceMatrix.needsUpdate=true;}
  set(k,o){const i=this.it[k];if(!i)return;let same=true;for(const n in o)if(i[n]!==o[n])same=false;if(!same){Object.assign(i,o);this.f.touch([i]);}}
  step(dt,him){const near=(x,z,yaw,f,w)=>{if(!him)return false;const s=Math.sin(yaw),c=Math.cos(yaw),dx=him.x-x,dz=him.z-z,a=dx*s+dz*c,b=dx*c-dz*s;return a>-1&&a<f&&Math.abs(b)<w;};
    const L=[loopAt(0,this.t),loopAt(1,this.t+HALF*.5)];this.hold=L.some(o=>o.moving&&near(o.pin[0],o.pin[1],o.yaw,13,2.6));if(!this.hold)this.t+=dt;
    const T=trainAt(this.tt);this.trainHold=!!him&&!!T.moving&&Math.abs(him.z-PT.main)<2.6&&(T.moving>0?him.x>T.x+88&&him.x<T.x+116:him.x<T.x-6&&him.x>T.x-34);if(!this.trainHold)this.tt+=dt;this.train=T;
    const hooks=[null,null,null];L.forEach((o,k)=>{if(o.hook)hooks[o.hook.who]=o.hook;this.set('trk'+k,{x:o.pin[0],z:o.pin[1],yaw:o.yaw});this.set('cha'+k,{x:o.pin[0],z:o.pin[1],yaw:o.trail});o.box.forEach((b,i)=>this.set('box'+k+i,b));});this.loops=L;
    for(let c=0;c<3;c++){const h=hooks[c]||{z:c===2?352:386,y:c===2?TOPS.yard:TOPS.crane};this.set('tro'+c,{x:c===2?YX:PT.crane[c],y:c===2?TOPS.yrail:TOPS.rail,z:h.z});this.set('spr'+c,{x:c===2?YX:PT.crane[c],y:h.y,z:h.z});}
    // the crossing: lamps wink at once, the arms come down, and go up when the last wagon is over
    this.warn=T.across;const want=T.across?0:1;this.arm=(this.arm??1)+Math.max(-dt/5,Math.min(dt/5,want-(this.arm??1)));this.wink=((this.wink||0)+dt)%1;for(const i of [0,1]){this.set('arm'+i,{roll:-1.45*E(this.arm)});for(const k of [0,1])this.set('lamp'+i+k,{hidden:!T.across||(this.wink<.5)===!!k});}
    TRAIN.off.forEach((d,i)=>this.set('car'+i,{x:T.x+d,hidden:T.gone||T.x+d<TRAIN.gone}));this.rope();}
}
