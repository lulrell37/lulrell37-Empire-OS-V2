// Up on the horse and down, into a boat and out of it (owner, 2026-12-27: "i dont want to teleport in or out of vehicals"): the steps he takes to get there, a foot over the
// side, the seat under him. The clock and the body are boarding.js Move; marchHorse.js and lakePlay.js start these and own what happens after.
import * as THREE from 'three';
import {Ride,Move,saddle} from './boarding.js';
export {saddle};
const FL=.10,PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),near=(from,to)=>from+wrap(to-from),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const blank=()=>({hip:[],footL:[],footR:[],yaw:[],lean:[],tilt:[],handL:[],handR:[],on:[]});
// steps: P = [{p:[x, ankle height, z], d:[which way he goes], lift, T}]: a foot at a time, the hips between the two feet and no higher than the leg on the lower ground reaches
export function tread(k,P,t,from,H,foot='L'){let [px,py,pz]=from;for(const {p:[x,y,z],d:[dx,dz],lift=.07,T=.3,w=.10} of P){const L=Math.hypot(dx,dz)||1,g=foot==='L'?w:-w,ox=dz/L*g,oz=-dx/L*g;
    k['foot'+foot].push([t,t+T*.92,[x+ox,y,z+oz],lift]);k.hip.push([t+T*.12,t+T*1.08,[(x+px)/2,Math.min(y,py)+Math.min(H-FL+Math.abs(y-py)*.4,.06+Math.sqrt(Math.max(.2,.78-(Math.hypot(x-px,z-pz)/2+.05)**2))),(z+pz)/2]]);[px,py,pz]=[x,y,z];foot=foot==='L'?'R':'L';t+=T;}
  return {t,at:[px,py,pz],foot};}
// a line walked in steps of half a metre and a bit
function line(a,b,ga,step=.56){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=Math.max(1,Math.round(L/step));return Array.from({length:n},(_,i)=>{const u=(i+1)/n,x=a[0]+dx*u,z=a[1]+dz*u;return {p:[x,ga(x,z)+FL,z],d:[dx,dz],T:.31};});}

// ---- a boat. M: where it lies; seat [x,y,z], face 0 / PI = which end he looks at, feet {x,y,z}: where they rest when he sits, rim: how high and how far out the side is
export function boatRide(M,yaw,gy){const R=new Ride({M,yaw,hw:.6});R.gy=gy;return R;}
// the last place he can stand on the way from q (boat's own metres) to the boat
function brink(q,to,firm){const d=Math.hypot(to[0]-q[0],to[1]-q[1])||1;let e=[q[0],q[1]];for(let r=.1;r<d-.45;r+=.1){const x=q[0]+(to[0]-q[0])*r/d,z=q[1]+(to[1]-q[1])*r/d;if(!firm(x,z))break;e=[x,z];}return e;}
export function boatIn(f,R,S,{here,put,H=.95,firm,splash}){const [x0,z0,yaw0]=here(),q=R.local(V(x0,R.gy(x0,z0),z0)),F=S.face===PI?-1:1,[sx,sy,sz]=S.seat,iz=sz+F*.30,zi=cl(q.z,-S.half*.6,S.half*.6),zin=Math.abs(zi-iz)>.35?zi:iz,e=brink([q.x,q.z],[0,zin],firm),d=[-e[0],zin-e[1]],k=blank(),g=(x,z)=>q.y,r0=wrap(yaw0-R.yaw());
  const P=[...(Math.hypot(e[0]-q.x,e[1]-q.z)>.2?line([q.x,q.z],e,g):[])],face=near(r0,Math.atan2(d[0],d[1])),end=near(face,S.face);P.push({p:[0,S.feet[1],zin],d:[0,F],lift:.30,T:.52,w:S.feet[0]});const n0=P.length;if(zin!==iz)P.push(...line([0,zin],[0,iz],()=>S.feet[1]-FL,.42).map(o=>({...o,d:[0,F],w:S.feet[0]})));P.push({p:[0,S.feet[1],iz],d:[0,F],lift:zin!==iz?.06:.30,T:zin!==iz?.30:.50,w:S.feet[0]});
  // the foot that goes over first is the one on the far side when he has turned to his seat: his legs never cross
  const far=(e[0]>0)===(F>0)?'R':'L',first=n0%2?far:(far==='L'?'R':'L'),w=tread(k,P,.04,[q.x,q.y+FL,q.z],H,first),t=w.t,over=.04+P.slice(0,n0-1).reduce((a,o)=>a+(o.T||.3),0),s=e[0]>0?1:-1;
  k.yaw.push([0,.28,face],[over+.22,Math.max(over+.9,t-.1),end]);k.lean.push([over,over+.35,.30],[t,t+.24,.42],[t+.30,t+.62,0]);
  k.hip.push([t+.04,t+.58,[sx,sy+.1,sz]]);for(const [n,g] of [['footL',F],['footR',-F]])k[n].push([t+.16+(g>0?.08:0),t+.52+(g>0?.08:0),[g*S.feet[0],S.feet[1],S.feet[2]],.05]);
  const side=n=>()=>R.at((n*F)*S.rim[0],S.rim[1],sz+F*.06);k.handL.push([over+.75,t+.05,side(1)],[t+.42,t+.66,null]);k.handR.push([over+.85,t+.12,side(-1)],[t+.46,t+.70,null]);
  k.on.push([over+.42,()=>splash&&splash(.3)]);k.T=t+.72;k.rock=[over+.3,t+.3,s];return new Move(f,R,{side:s,here,put}).begin(k);}
export function boatOut(f,R,S,at,{put,H=.95,firm,splash}){const q=R.local(V(at[0],R.gy(at[0],at[1]),at[1])),F=S.face===PI?-1:1,[sx,sy,sz]=S.seat,k=blank(),z1=sz+F*.30,zi=cl(q.z,-S.half*.6,S.half*.6),e=brink([q.x,q.z],[0,zi],firm),d=[e[0],e[1]-zi],out=near(S.face,Math.atan2(d[0],d[1])),y=S.feet[1],s=e[0]>0?1:-1;
  k.from={hip:[sx,sy+.1,sz],yaw:S.face,lean:0,tilt:0,footL:[F*S.feet[0],y,S.feet[2]],footR:[-F*S.feet[0],y,S.feet[2]]};
  const side=n=>()=>R.at((n*F)*S.rim[0],S.rim[1],sz+F*.10);k.handL.push([0,.22,side(1)],[.66,.90,null]);k.handR.push([.04,.26,side(-1)],[.62,.86,null]);k.lean.push([.05,.36,.50],[.50,.90,.10]);
  for(const [n,g] of [['footL',F],['footR',-F]])k[n].push([.06+(g>0?.08:0),.34+(g>0?.08:0),[g*S.feet[0],y,z1],.05]);k.hip.push([.30,.84,[0,y-FL+H-.03,z1]]);
  const P=[];if(Math.abs(zi-z1)>.35)P.push(...line([0,z1],[0,zi],()=>y-FL,.42));P.push({p:[e[0],q.y+FL,e[1]],d,lift:.24,T:.52},{p:[e[0]+(Math.hypot(e[0]-q.x,e[1]-q.z)>.2?(q.x-e[0]):0),q.y+FL,e[1]+(q.z-e[1])],d,lift:.26,T:.50});if(Math.hypot(e[0]-q.x,e[1]-q.z)>.2)P.push({p:[q.x,q.y+FL,q.z],d,T:.28});
  const lead=(e[0]>0)===(F>0)?'L':'R',first=P.length>3&&Math.abs(zi-z1)>.35&&line([0,z1],[0,zi],()=>0,.42).length%2?(lead==='L'?'R':'L'):lead,w=tread(k,P,.82,[0,y,z1],H,first);k.yaw.push([.74,1.22,out]);k.hip.push([w.t-.06,w.t+.14,[q.x,q.y+H,q.z]]);k.lean.push([w.t-.4,w.t,0]);
  k.on.push([1.05,()=>splash&&splash(.25)]);k.T=w.t+.16;k.rock=[.8,1.5,s];return new Move(f,R,{side:s,put,here:()=>{const p=R.at(sx,0,sz);return [p.x,p.z,R.yaw()+S.face];}}).begin(k);}
// how far the boat gives under him, a moment at a time
export function rock(m){const r=m&&m.k&&m.k.rock;if(!r)return 0;const u=(m.t-r[0])/(r[1]-r[0]);return u<=0||u>=1?0:-r[2]*.05*Math.sin(PI*u)*Math.cos(PI*u*1.5);}

// ---- the horse. seat, iron: marchHorse.js's own, on its own metres; s: which side of it he is on
export function horseRide(M,yaw,gy){const R=new Ride({M,yaw,hw:.4});R.gy=gy;return R;}
const flank=(R,s)=>()=>R.at(s*.95,1.05,1.0);
export function horseUp(f,R,{seat,iron},{here,put,H=.95,snort}){const [x0,z0,yaw0]=here(),q=R.local(V(x0,R.gy(x0,z0),z0)),s=q.x>=0?1:-1,Out=s>0?'L':'R',In=s>0?'R':'L',X=s*.74,Z=-.10,k=blank(),g=(x,z)=>{const p=R.at(x,0,z);return R.local(V(p.x,R.gy(p.x,p.z),p.z)).y;},r0=wrap(yaw0-R.yaw());
  // to its side, round its head or its tail when he is stood at one of them
  let t=.04,at=[q.x,q.y+FL,q.z],foot=In,yaw=r0;const legs=[];if(Math.abs(q.x)<.7&&Math.abs(q.z)>.9)legs.push([s*.98,q.z>0?Math.min(q.z,1.5):Math.max(q.z,-1.3)]);legs.push([X,Z]);let a=[q.x,q.z];
  for(const b of legs){if(Math.hypot(b[0]-a[0],b[1]-a[1])<.12)continue;const P=line(a,b,g),w=tread(k,P,t,at,H,foot);yaw=near(yaw,Math.atan2(b[0]-a[0],b[1]-a[1]));k.yaw.push([t,t+.26,yaw]);({t,at,foot}=w);a=b;}
  const y=g(X,Z),front=near(yaw,-s*1.25);k.yaw.push([Math.max(0,t-.2),t+.18,front],[t+.86,t+1.40,near(front,0)]);const I=[s*iron[0],iron[1]+.085,iron[2]];
  k.hip.push([t,t+.26,[X,y+H,Z]],[t+.44,t+1.0,[s*.38,I[1]+.84,-.10]],[t+.98,t+1.42,[s*.06,seat[1]+.20,-.16]],[t+1.42,t+1.78,seat]);
  k['foot'+Out].push([t,t+.18,[X+s*.04,y+FL,Z+.12],.04],[t+.20,t+.48,I,.10]);k['foot'+In].push([t+.02,t+.2,[X+s*.04,y+FL,Z-.12],.04],[t+.46,t+.84,[s*.50,.82,-.34]],[t+.94,t+1.22,[s*.16,seat[1]+.24,-.86],.06],[t+1.20,t+1.48,[-s*.50,1.42,-.40]],[t+1.46,t+1.76,[-s*iron[0],I[1],I[2]-.06]]);
  k.lean.push([t+.1,t+.4,.16],[t+.5,t+.95,.44],[t+1.4,t+1.8,.10]);k.tilt.push([t+.95,t+1.2,-s*.20],[t+1.3,t+1.6,0]);k['pole'+Out]=[t+.18,t+1.5,flank(R,s)];
  k['hand'+Out].push([t-.05,t+.22,()=>R.at(s*.10,1.74,.26)]);k['hand'+In].push([t+.05,t+.32,()=>R.at(s*.16,1.70,-.40)],[t+1.02,t+1.3,()=>R.at(-s*.06,1.80,.22)]);if(snort)k.on.push([t+.5,snort]);k.T=t+1.84;return new Move(f,R,{side:s,here,put}).begin(k);}
export function horseDown(f,R,{seat,iron},s,{put,H=.95}){const Out=s>0?'L':'R',In=s>0?'R':'L',k=blank(),g=(x,z)=>{const p=R.at(x,0,z);return R.local(V(p.x,R.gy(p.x,p.z),p.z)).y;},I=[s*iron[0],iron[1]+.085,iron[2]-.06],X=s*.80,y=g(X,-.1),E=s*1.15,ye=g(E,-.2);
  k.from={hip:[...seat],yaw:0,lean:.10,tilt:0,['foot'+Out]:I,['foot'+In]:[-I[0],I[1],I[2]]};
  k.hip.push([.05,.44,[s*.06,seat[1]+.20,-.16]],[.46,.92,[s*.40,I[1]+.84,-.10]],[.96,1.42,[X,y+H-.02,-.12]],[1.46,1.80,[E,ye+H,-.20]]);k.yaw.push([.44,1.0,-s*1.25]);k.lean.push([.02,.34,.46],[1.0,1.5,0]);k.tilt.push([.18,.46,-s*.20],[.62,.94,0]);
  k['foot'+In].push([.02,.30,[-s*.50,1.42,-.40]],[.28,.58,[s*.16,seat[1]+.24,-.86],.06],[.56,.90,[s*.50,.70,-.34]],[1.0,1.40,[X+s*.02,y+FL,-.26]],[1.60,1.80,[E,ye+FL,-.32],.05]);k['foot'+Out].push([1.32,1.56,[X+s*.24,y+FL,.02],.10],[1.57,1.72,[E,ye+FL,-.08],.03]);k['pole'+Out]=[-1,1.25,flank(R,s)];
  k['hand'+Out].push([0,.10,()=>R.at(s*.08,1.78,.24)],[1.30,1.55,null]);k['hand'+In].push([.02,.26,()=>R.at(-s*.06,1.80,.22)],[.5,.76,()=>R.at(s*.16,1.70,-.40)],[1.20,1.44,null]);k.T=1.84;return new Move(f,R,{side:s,put,here:()=>{const p=R.at(...seat);return [p.x,p.z,R.yaw()];}}).begin(k);}

// ---- a jet ski, waist deep in the shallows: he wades to its stern, gets his hands on the seat, hauls himself up out of the water a leg each side of it, and sits down
// forward. D: the hull's own numbers (how high the foot mats are, where the seat and the bars are)
export const SKI_FIT={mat:.315,wide:.44,stern:-1.95,seat:[0,.83,-.18],feet:-.12,back:[.15,.76,-.98],grip:[.31,.858,.275]};
export function skiRide(M,yaw,gy){const R=new Ride({M,yaw,hw:.6});R.gy=gy;return R;}
export function skiOn(f,R,{here,put,H=.95,splash}){const D=SKI_FIT,[x0,z0,yaw0]=here(),q=R.local(V(x0,R.gy(x0,z0),z0)),g=(x,z)=>{const p=R.at(x,0,z);return R.local(V(p.x,R.gy(p.x,p.z),p.z)).y;},k=blank(),r0=wrap(yaw0-R.yaw()),Z=D.stern;
  let t=.04,at=[q.x,q.y+FL,q.z],foot='L',yaw=r0,a=[q.x,q.z];const legs=[];if(q.z>Z+.2)legs.push([(q.x>=0?1:-1)*1.15,Math.min(q.z,1)],[(q.x>=0?1:-1)*1.0,Z]);legs.push([0,Z]);
  for(const b of legs){if(Math.hypot(b[0]-a[0],b[1]-a[1])<.12)continue;const w=tread(k,line(a,b,g,.46).map(o=>({...o,T:.40})),t,at,H,foot);yaw=near(yaw,Math.atan2(b[0]-a[0],b[1]-a[1]));k.yaw.push([t,t+.3,yaw]);({t,at,foot}=w);a=b;}
  const y=g(0,Z),w=D.wide,m=D.mat,h=(e,p)=>()=>R.at(e*p[0],p[1],p[2]);k.yaw.push([t,t+.3,near(yaw,0)]);k.hip.push([t,t+.26,[0,y+H,Z]],[t+.26,t+.52,[0,y+H-.10,Z-.03]],[t+.52,t+.96,[.05,m+.40,Z+.40]],[t+.96,t+1.42,[0,m+.72,-1.22]],[t+1.44,t+1.92,[0,m+.70,-.66]],[t+1.92,t+2.34,D.seat]);
  k.footL.push([t,t+.2,[.13,y+FL,Z],.04],[t+.56,t+.92,[w,m,-1.32],.16],[t+1.42,t+1.66,[w,m,-.62],.07],[t+1.96,t+2.14,[w,m,D.feet],.05]);k.footR.push([t+.04,t+.24,[-.13,y+FL,Z],.04],[t+.88,t+1.28,[-w,m,-1.32],.20],[t+1.62,t+1.90,[-w,m,-.40],.08],[t+2.06,t+2.26,[-w,m,D.feet],.05]);
  k.lean.push([t+.05,t+.45,.26],[t+.6,t+.95,.50],[t+1.1,t+1.5,.42],[t+1.95,t+2.34,.30]);k.handL.push([t+.05,t+.36,h(1,D.back)],[t+1.36,t+1.62,h(1,[.15,.78,-.35])],[t+1.86,t+2.12,h(1,D.grip)]);k.handR.push([t+.12,t+.42,h(-1,D.back)],[t+1.46,t+1.72,h(-1,[.15,.78,-.35])],[t+1.94,t+2.2,h(-1,D.grip)]);
  k.on.push([t+.56,()=>splash&&splash(.35)],[t+.92,()=>splash&&splash(.2)]);k.T=t+2.4;k.rock=[t+.55,t+1.5,1];return new Move(f,R,{side:1,here,put}).begin(k);}
// back over the stern into the water, round, and up the sand to at
export function skiOff(f,R,at,{put,H=.95,splash}){const D=SKI_FIT,q=R.local(V(at[0],R.gy(at[0],at[1]),at[1])),g=(x,z)=>{const p=R.at(x,0,z);return R.local(V(p.x,R.gy(p.x,p.z),p.z)).y;},k=blank(),Z=D.stern-.05,w=D.wide,m=D.mat,y=g(0,Z),h=(e,p)=>()=>R.at(e*p[0],p[1],p[2]);
  k.from={hip:[...D.seat],yaw:0,lean:.30,tilt:0,footL:[w,m,D.feet],footR:[-w,m,D.feet]};
  k.handL.push([0,.01,h(1,D.grip)],[.42,.68,h(1,[.15,.78,-.35])],[.86,1.10,h(1,D.back)],[1.86,2.08,null]);k.handR.push([0,.01,h(-1,D.grip)],[.50,.76,h(-1,[.15,.78,-.35])],[.94,1.18,h(-1,D.back)],[1.90,2.12,null]);
  k.hip.push([.08,.46,[0,m+.70,-.56]],[.50,1.02,[0,m+.72,-1.20]],[1.06,1.40,[-.05,m+.42,Z+.46]],[1.40,1.78,[0,y+H-.16,Z]],[1.80,2.04,[0,y+H,Z]]);k.lean.push([.05,.4,.46],[1.05,1.4,.50],[1.6,2.02,.05]);
  k.footL.push([.40,.66,[w,m,-.70],.07],[.88,1.12,[w,m,-1.32],.06],[1.40,1.72,[.13,y+FL,Z],.14]);k.footR.push([.56,.84,[-w,m,-1.0],.07],[.98,1.10,[-w,m,-1.32],.05],[1.12,1.46,[-.13,y+FL,Z-.04],.10]);
  const P=line([0,Z],[q.x,q.z],g,.46).map(o=>({...o,T:.38})),t=2.0,e=tread(k,P,t,[0,y+FL,Z],H,'L');k.yaw.push([t-.1,t+.62,near(0,Math.atan2(q.x,q.z-Z))]);k.hip.push([e.t-.06,e.t+.16,[q.x,q.y+H,q.z]]);
  k.on.push([1.36,()=>splash&&splash(.45)]);k.T=e.t+.2;k.rock=[.9,1.8,1];return new Move(f,R,{side:1,put,here:()=>{const p=R.at(...D.seat);return [p.x,p.z,R.yaw()];}}).begin(k);}
