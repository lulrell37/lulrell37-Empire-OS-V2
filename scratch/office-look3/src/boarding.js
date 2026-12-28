// Getting in, getting out, breaking in (owner, 2026-12-27: "i dont want to teleport in or out of vehicals. i need to see the actual braeking in"). A move is a list of keys on
// one clock: where the hips are, each foot, each hand, how far he leans, how far the door stands open. The body is put there after the clips have posed it, so the legs step
// over the sill and the hand is on the handle whatever the car is. drive.js, theftPlay.js and rides.js start moves; nothing here decides whose car it is or what a theft costs.
// Car space: nose +z, up +y, its left +x. side 1 = its left, the driver's.
import * as THREE from 'three';
import {hipsOf,bodyTurn,legOn,footFlat,reachTo,openHands,bonesOf} from './contact.js';
import {hangDoor,seatOf,wheelAt} from './carDoor.js';import {DOORS} from './doorShapes.js';import {bikeOf} from './heroList.js';import {carClick,placeSound} from './horns.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),PI=Math.PI;
// a value that follows keys [from, to, value, lift]: numbers, or [x,y,z]. A value may be a function, read as it goes
export function follow(keys,t,start){let v=start;for(const [a,b,to,lift=0] of keys){if(t<=a)break;const u=sm((t-a)/Math.max(1e-3,b-a)),w=typeof to==='function'?to():to;if(Array.isArray(v)){v=v.map((x,i)=>x+(w[i]-x)*u);if(lift)v[1]+=lift*Math.sin(PI*cl((t-a)/(b-a),0,1));}else v=v+(w-v)*u;}return v;}
// a car this file has no shut lines for: the door about where any saloon has it
export function plainDoor([w,h,l]){const za=l*.16,zb=za-1.05,yb=h*.64,yt=h*.93,y0=.3,xb=w*.44,Y=[y0,(y0+yb)/2,yb,yb+.001,yt];return {za,zb,y0,yb,yt,xb,xt:xb*.76,roof:h,n:3,f:Y.map((y,i)=>[y,i<3?za:za-.12-(y-yb)*.9]),r:Y.map(y=>[y,zb])};}
// the back door of a saloon, for a passenger: from behind the front one to the back wheel's arch
export function backDoor(D,axles){const [ry,rz,rr]=axles[axles.length-1],arch=y=>{const R=rr+.10,d=y-ry;return Math.abs(d)<R?rz+Math.sqrt(R*R-d*d)+.03:-9;},f=D.f.map(([y],i)=>[y,D.r[i][1]-.035]),r=f.map(([y,z])=>[y,Math.max(z-.84,arch(y))]),yt=D.yt-.03;for(const L of [f,r])L[L.length-1][0]=yt;return {...D,f,r,yt,za:f[1][1],zb:Math.max(D.zb-.875,arch(D.yb-.1)),back:true};}

// ---- a vehicle as a move sees it
export class Ride{
  constructor(o){Object.assign(this,o);this.doors={};}
  at(x,y,z){return V(x,y,z).applyMatrix4(this.M());}
  local(p){return p.clone().applyMatrix4(this.M().clone().invert());}
  door(s){if(this.doors[s]===undefined||this.doors[s]===null)this.doors[s]=this.cut?this.cut(s)||null:null;return this.doors[s];}
}
// his own car (drive.js meshes): cut from the dressed model; the first car opens on the hinges it has
export function ownRide(D,who){const m=D.meshes[who];if(!m)return null;const id=D.modelOf(who),{hl,hw}=D.box(who),size=[hw*2,1.4,hl*2],S=DOORS[id]||plainDoor(size);
  return new Ride({own:true,m,D:S,hw,id,yaw:()=>m.rotation.y,M:()=>{const g=m.userData.model;m.updateMatrixWorld(true);return g&&m.userData.of?g.matrixWorld:m.matrixWorld;},cut:s=>{const g=m.userData.model;if(!g||!m.userData.ready)return null;const U=g.userData,K=U.doorsCut||(U.doorsCut={});if(K[s])return K[s];
      if(!m.userData.of){if(m.userData.hinges){const H=m.userData.hinges[s>0?'doorL':'doorR'];if(!H)return null;return K[s]={group:H.g,D:S,s,k:0,max:1.05,own:H,open(k){this.k=k;H.k=k;H.g.quaternion.setFromAxisAngle(H.axis,H.a*k);},smash(){}};}if(m.userData.open)m.userData.open();return null;}
      g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(),L=[];g.traverse(o=>{if(!o.isMesh)return;for(let p=o;p&&p!==g;p=p.parent)if(/^(Wheel(Front|Rear)[LR]|TrunkLid|door-|cabin$|cabin-)/.test(p.name||''))return;L.push(o);});
      const paintNamed=/^Paint$/i;return K[s]=hangDoor(g,L,S,s,{mtx:o=>inv.clone().multiply(o.matrixWorld),paint:paintNamed,cab:!/^h_/.test(m.userData.of)});}});}
// a car of the street: taken out of the shared batches (wrecks.js draws it by itself while c.opens is set) so its door can move
export function streetRide(c,cars,ground,back=false){const g=cars.wrecks,sz=cars.size(c),t=cars.all.find(q=>q.id===c.type),cat=g&&g.h.catalog[c.type],S0=DOORS[c.type]||DOORS['h_'+String(c.type).replace(/^[rhp]_/,'')]||plainDoor(cat?cat.size:[1.9,1.45,4.6]),S=back&&cat?backDoor(S0,cat.axles):S0;c.opens=true;
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();return new Ride({c,b:bikeOf(c.type),D:S,hw:sz.hw,id:c.type,fam:t&&t.family,yaw:()=>c.yaw,M:()=>{e.set(0,c.yaw,c.lean||0,'YXZ');return M.compose(V(c.x,ground(c.x,c.z)+.02,c.z),q.setFromEuler(e),V(1,1,1));},
    cut:s=>{const W=g&&g.by.get(c);if(!W||!W.ready)return null;const K=W.doors||(W.doors={}),k=(back?'b':'f')+s;return K[k]||(K[k]=hangDoor(W.g,W.g.children.filter(o=>o.isMesh&&o.matrixAutoUpdate===false&&!o.userData.rider),S,s,{mtx:o=>o.matrix,cab:true,paint:/^paint/i}));}});}

// on and off a saddle there is no chair to sit down on or get up from: those clips bend him over the tank
export function saddle(f,to){const s=f.userData.rigged&&f.userData.rigged.state;if(s&&s.phase!==to){s.phase=to;s.hold=0;}}
// ---- one person going through one move
export class Move{
  // f: the figure, R: the Ride (or null), o: {side, ground, put(x,y,z,yaw)}; keys: {T, hip, footL, footR, handIn, handOut, lean, tilt, yaw, door, on:[[t, fn]]}
  constructor(f,R,o){Object.assign(this,{f,R,t:0,...o});this.fired=new Set();this.hand={l:0,r:0};}
  begin(k,chain=false){const o=this.k,t=this.t,z=this.s0;this.h0=null;this.rough=false;if(chain&&o&&z){const n={};for(const q of ['hip','footL','footR','yaw','lean','tilt'])n[q]=follow(o[q]||[],t,z[q]);this.s0=n;this.h0=this.hold;const d=this.R.doors[this.side];this.k0=d?d.k:0;}else{this.s0=null;this.k0=k.k0??0;}
    // where he starts, before a picture has been drawn of him: his own place, or the seat he is leaving
    if(!this.s0&&this.here){const [x,z,yaw]=this.here(),q=this.R.local(V(x,this.R.gy(x,z),z)),r=wrap(yaw-this.R.yaw()),c=Math.cos(r)*.1,n=Math.sin(r)*.1;this.s0={hip:[q.x,q.y+.95,q.z],yaw:r,footL:[q.x+c,q.y+FL,q.z-n],footR:[q.x-c,q.y+FL,q.z+n],lean:0,tilt:0};this.rough=true;if(k.from)Object.assign(this.s0,k.from);}
    this.k=k;this.t=0;this.fired.clear();return this;}
  // the clock: the ground under him, the door, whatever happens at a moment
  step(dt){const k=this.k;if(!k)return true;this.t=Math.min(k.T,this.t+dt);if(k.door&&this.R){const d=this.R.door(this.side);if(d)d.open(cl(follow(k.door,this.t,this.k0??0),0,1));}
    (k.on||[]).forEach(([t,fn],i)=>{if(this.t>=t&&!this.fired.has(i)){this.fired.add(i);fn();}});if(this.s0){const h=this.R.at(...follow(k.hip||[],this.t,this.s0.hip));const w=k.home||k.home0?follow(k.home||[],this.t,k.home0||0):0;if(w>0){const c=this.R.at(0,0,0);h.lerp(c,w);}this.put(h.x,h.z,this.R.yaw()+follow(k.yaw||[],this.t,this.s0.yaw));}return this.t>=k.T;}
  // the body, once the clips have posed it
  pose(){const {f,R,k,t}=this;if(!k||!R)return;const B=bonesOf(f);if(!B||B.simple)return;const cy=R.yaw();
    if(!this.s0||this.rough&&!(k.from&&k.from.hip)){this.rough=false;f.rotation.set(0,f.rotation.y,0,'YXZ');const h=hipsOf(f);if(!h)return;const ft=n=>{const b=f.userData.rigged.active.root.getObjectByName('foot_'+n);return R.local(b.getWorldPosition(V())).toArray();};this.s0={hip:R.local(h).toArray(),yaw:wrap(f.rotation.y-cy),footL:ft('l'),footR:ft('r'),lean:0,tilt:0};if(k.from)Object.assign(this.s0,k.from);}
    const s0=this.s0,yaw=cy+follow(k.yaw||[],t,s0.yaw),tilt=follow(k.tilt||[],t,s0.tilt),lean=follow(k.lean||[],t,s0.lean);f.rotation.set(0,yaw,tilt,'YXZ');f.updateMatrixWorld(true);{
      // the clip under this may be bending him already (getting up from a chair, sitting down on one): that much is taken off, so his back is at the angle the move asks for and no more
      const a=(B.pelvis||B.spine_01).getWorldPosition(V()),b=(B.neck_01||B.Head).getWorldPosition(V()).sub(a),own=Math.atan2(b.x*Math.sin(yaw)+b.z*Math.cos(yaw),b.y),over=Math.max(0,own-.2*cl(1-lean/.6,0,1));
      bodyTurn(f,lean-over*1.15,follow(k.turn||[],t,0),-lean*.7+over*.5+follow(k.nod||[],t,0));}
    const h=hipsOf(f),to=R.at(...follow(k.hip||[],t,s0.hip));f.position.add(to.sub(h));f.updateMatrixWorld(true);
    const hp=hipsOf(f),fx=Math.sin(yaw),fz=Math.cos(yaw);for(const [s,n,g] of [['l','footL',1],['r','footR',-1]]){const q=R.at(...follow(k[n]||[],t,s0[n])),up=Math.max(0,1-(hp.y-q.y)/.85);
      const pole=V(hp.x+fx*(.55+.2*up)+Math.cos(yaw)*g*.12,hp.y+.1+.5*up,hp.z+fz*(.55+.2*up)-Math.sin(yaw)*g*.12),K=k['pole'+(g>0?'L':'R')];if(K){const w=sm((t-K[0])/.2)*(1-sm((t-K[1])/.2));if(w>0)pole.lerp(K[2](),w);}legOn(f,s,q,pole);footFlat(f,s,yaw,follow(k.toe||[],t,0));}
    for(const [s,L] of [['l',k.handL],['r',k.handR]]){if(!L&&!(this.h0&&this.h0[s]))continue;const b=B['hand_'+s];if(!b)continue;f.updateMatrixWorld(true);const nat=b.getWorldPosition(V());let p=nat.clone(),w=0;const o=this.h0&&this.h0[s];if(o){const u=1-sm(t/.25);p.lerp(R.at(...o.p),u*o.w);w=o.w*u;}for(const [a,e,to] of L||[]){if(t<=a)break;const u=sm((t-a)/Math.max(1e-3,e-a)),q=to?to():null;p.lerp(q||nat,u);w=q?w+(1-w)*u:w*(1-u);}(this.hold||(this.hold={}))[s]={p:R.local(p).toArray(),w};if(w>.01)reachTo(f,p,cl(w*1.6,0,1),s);}}
}
// ---- the moves themselves. s = side, D = the door, S = the seat, H = how high his hips are when he stands
const need=D=>D.open?.2:cl((2.04-D.yt)/.66,0,1),stand=(D,s)=>[s*(D.xb+.44),D.zb-.10],by=(D,S,s)=>[s*(D.xb+.17),S.z+.10];
export function parts(R,s,seat){const D=R.D,S=seatOf(D),g=(x,z)=>{const p=R.at(x,0,z);p.y=R.gy(p.x,p.z);return R.local(p).y;},d=()=>R.door(s),hinge=()=>d()&&d().group,rear=D.r[Math.max(1,(D.n||3)-2)],handle=()=>{const h=hinge(),q=V(s*(D.xb+.035),D.yb-.13,rear[1]+.14);return h&&!d().own?h.localToWorld(q.sub(V(s*(D.xb-.03),0,D.za-.015))):swung(R,D,s,q,d());},
    edge=()=>{const h=hinge(),q=V(s*(D.xb-.03),D.yb-.03,rear[1]+.05);return h&&!d().own?h.localToWorld(q.sub(V(s*(D.xb-.03),0,D.za-.015))):swung(R,D,s,q,d());},pull=()=>{const h=hinge(),q=V(s*(D.xb-.13),D.yb-.2,(D.za+D.zb)/2-.05);return h&&!d().own?h.localToWorld(q.sub(V(s*(D.xb-.03),0,D.za-.015))):swung(R,D,s,q,d());};
  return {D,S,g,handle,edge,pull,x:seat==null?S.x*s:seat};}
function swung(R,D,s,q,d){const a=-s*(d?d.max*d.k:0),x=q.x-s*(D.xb-.03),z=q.z-D.za,c=Math.cos(a),n=Math.sin(a);return R.at(s*(D.xb-.03)+x*c+z*n,q.y,D.za-x*n+z*c);}
const FL=.10;   // an ankle over the ground
// how he sits: under a low roof he is down on the floor of it and laid back, so his head never comes through (the sports cars are 0.95 to 1.1 m high). [hips, lean]
export function sitAt(D){const S=seatOf(D),y=S.y+.08,top=Math.min(D.roof||9,D.yt+.03)-.02;if(D.open||top-y>=.86)return [y,-.13];const h=Math.max(.16,Math.min(y,top-.86));return [h,-Math.max(.13,Math.min(.72,Math.acos(cl((top-h)/.86,.5,1))*1.25))];}
// the last half step to where he stands for the door
function settle(R,s,t0,H){const {D,g}=parts(R,s),[x,z]=stand(D,s),y=g(x,z);return {hip:[[t0,t0+.26,[x,H+y,z]]],yaw:[[t0,t0+.26,-s*.55]],['foot'+(s>0?'L':'R')]:[[t0,t0+.17,[x+s*.10,y+FL,z+.06],.06]],['foot'+(s>0?'R':'L')]:[[t0+.10,t0+.27,[x-s*.10,y+FL,z-.08],.06]]};}
const join=(...L)=>{const k={};for(const o of L)for(const n in o)k[n]=Array.isArray(o[n])?[...(k[n]||[]),...o[n]]:n==='T'?Math.max(k.T||0,o.T):o[n];return k;};
export function openKeys(R,s,t0=0){const {handle}=parts(R,s),out=s>0?'handL':'handR';return {[out]:[[t0,t0+.24,handle]],door:[[t0+.28,t0+.82,1]],on:[[t0+.27,()=>carClick(.9,.5)]]};}
// in through a door that is open or opening; wheel = he ends at the driver's seat with his hands on it
export function inKeys(R,s,{t0=0,H=.95,wheel=true,close=true,open=true}={}){const p=parts(R,s),{D,S,g}=p,[sy,sl]=sitAt(D),n=need(D),o=open?openKeys(R,s,t0):{on:[]},a=t0+(open?.62:0),[bx,bz]=by(D,S,s),x=p.x,fz=Math.min(S.z+.6,D.za-.02),fl=S.floor+FL,In=s>0?'R':'L',Out=s>0?'L':'R',w=wheelAt(D),slide=wheel&&s<0?.42:0,T0=a+1.0;
  const k={T:T0+(close?.58:.1)+slide,hip:[[a,a+.36,[bx,H+g(bx,bz),bz]],[a+.34,a+.60,[bx-s*.16,Math.min(H,Math.max(sy+.10,H-.26*n))+g(bx,bz)*.5,(bz+S.z)/2]],[a+.58,a+.98,[x,sy,S.z]]],yaw:[[a,a+.4,0]],home0:0,home:wheel||s<0?[[a+.6,T0+(close?.5:.1),1]]:[],lean:[[a+.22,a+.52,.80*n+.06],[a+.76,a+1.06,sl]],nod:[[a+.22,a+.50,.62*n],[a+.80,a+1.08,0]],tilt:[[a+.26,a+.54,-s*.30*n],[a+.74,a+1.04,0]],
    ['foot'+In]:[[a,a+.2,[s*(D.xb+.10),g(bx,bz)+FL,bz+.02],.07],[a+.34,a+.62,[x-s*.10,fl,fz],.16+Math.max(0,D.y0-.25)]],['foot'+Out]:[[a+.14,a+.36,[s*(D.xb+.30),g(bx,bz)+FL,bz-.10],.07],[a+.72,a+1.02,[x+s*.12,fl,fz-.04],.12+Math.max(0,D.y0-.25)]],
    ['hand'+Out]:[...(o['hand'+Out]||[]),[a+.05,a+.3,p.edge],[a+.74,a+.98,p.pull]],['hand'+In]:[[a+.42,a+.70,()=>R.at(...(wheel&&s>0?[w[0]-.13,w[1]+.12,w[2]-.05]:[x-s*.2,D.yb-.16,fz-.1]))]],door:[...(o.door||[])],on:[...(o.on||[])]};
  if(close){k.door.push([T0,T0+.34,0]);k.on.push([T0+.32,()=>thud()]);k['hand'+Out].push(wheel&&s>0?[T0+.34,T0+.54,()=>R.at(w[0]+.15,w[1]+.09,w[2]-.05)]:[T0+.34,T0+.54,null]);}
  if(open){const q=settle(R,s,t0,H);for(const n in q)k[n]=[...q[n],...(k[n]||[])];}
  if(slide){const q=T0+(close?.36:0);k.hip.push([q,q+.42,[S.x,sy,S.z]]);k.footL.push([q+.04,q+.36,[S.x+.12,fl,fz],.1]);k.footR.push([q+.1,q+.42,[S.x-.10,fl,fz],.1]);}
  return k;}
// out: from the seat to standing behind the open door, which he pushes shut
export function outKeys(R,s,{H=.95,wheel=true,close=true}={}){const p=parts(R,s),{D,S,g}=p,[sy,sl]=sitAt(D),n=need(D),x=p.x,x0=wheel?S.x:x,slide=wheel&&s<0?.42:0,a=slide+.34,[bx,bz]=by(D,S,s),[ex,ez]=stand(D,s),fz=Math.min(S.z+.6,D.za-.02),fl=S.floor+FL,In=s>0?'R':'L',Out=s>0?'L':'R',w=wheelAt(D),E=a+.92;
  const from={hip:[x0,sy,S.z],yaw:0,lean:sl,tilt:0,footL:[x0+.12,fl,fz],footR:[x0-.10,fl,fz]},k={from,home0:1,home:[[0,a+.5,0]],T:E+(close?.74:.36),hip:[...(slide?[[0,.42,[x,sy,S.z]]]:[]),[a+.16,a+.52,[bx-s*.16,Math.min(H,Math.max(sy+.10,H-.26*n))+g(bx,bz)*.5,(bz+S.z)/2]],[a+.46,a+.86,[bx,H+g(bx,bz),bz]],[E-.02,E+.36,[ex,H+g(ex,ez),ez]]],
    lean:[[a+.02,a+.34,.80*n+.08],[a+.58,a+.94,0]],nod:[[a+.02,a+.30,.62*n],[a+.60,a+.92,0]],tilt:[[a+.06,a+.36,-s*.30*n],[a+.56,a+.86,0]],yaw:[[E-.05,E+.3,-s*.75]],
    ['foot'+Out]:[...(slide?[[.02,.3,[x+s*.12,fl,fz],.1]]:[]),[a,a+.30,[s*(D.xb+.24),g(bx,bz)+FL,bz+.18],.14],[E,E+.2,[ex+s*.10,g(ex,ez)+FL,ez+.05],.08]],['foot'+In]:[...(slide?[[.08,.38,[x-s*.10,fl,fz],.1]]:[]),[a+.52,a+.84,[s*(D.xb+.08),g(bx,bz)+FL,bz-.04],.18+Math.max(0,D.y0-.25)],[E+.12,E+.36,[ex-s*.12,g(ex,ez)+FL,ez-.1],.08]],
    ['hand'+Out]:[[slide,slide+.18,p.pull],[a+.36,a+.62,p.edge],...(close?[[E+.32,E+.38,p.handle],[E+.62,E+.74,null]]:[[E+.1,E+.3,null]])],['hand'+In]:[[0,.01,()=>R.at(...(wheel?[w[0]-.13*s,w[1]+.12,w[2]-.05]:[x-s*.2,D.yb-.2,fz-.1]))],[a+.5,a+.74,null]],
    door:[[slide+.18,a+.26,1]],on:[[slide+.16,()=>carClick(.8,.5)]]};
  if(close){k.door.push([E+.30,E+.62,0]);k.on.push([E+.60,()=>thud()]);}return k;}
const thud=()=>{carClick(.35,.8);carClick(.7,.3);};
// ---- on and off a motorbike: a leg over the back of it, the boot just clear of the tail however high that stands, the knee bent and pointing out and down
const over=(b,s,H)=>{const top=Math.max(b.seat[0],b.tail||b.seat[0]+.08);return {y:top+FL+.09,z:b.seat[1]-(b.reach||.60),hy:Math.min(H+.06,Math.max(H-.02,b.seat[0]+.18))};};
export function onKeys(R,b,s,H=.95){const [sy,sz]=b.seat,[gx,gy,gz]=b.grip,[fx,fy,fz]=b.foot,g=R.at(0,0,sz),gy0=R.local(V(g.x,R.gy(g.x,g.z),g.z)).y,In=s>0?'R':'L',Out=s>0?'L':'R',q=b.kind==='quad'?.62:.34,h=(k)=>()=>R.at(k*gx,gy+.03,gz-.03),O=over(b,s,H);
  return {T:1.28,hip:[[0,.26,[s*q,H+gy0,sz-.02]],[.34,.82,[s*.05,O.hy+gy0*.5,sz-.05]],[.80,1.18,[0,sy+.1,sz]]],yaw:[[0,.3,0]],lean:[[.1,.42,.55],[.85,1.2,.2]],tilt:[[.25,.5,-s*.2],[.75,1.05,0]],['pole'+In]:[.26,.50,()=>R.at(s*.55,sy-.05,sz-.30)],
    ['foot'+Out]:[[.02,.24,[s*(q+.02),gy0+FL,sz+.02],.06],[1.0,1.24,[s*(fx+.01),fy+.09,fz],.08]],['foot'+In]:[[.26,.48,[s*.30,O.y,O.z]],[.48,.62,[-s*.26,O.y,O.z+.06]],[.62,.80,[-s*.46,O.y-.10,sz-.12]],[.80,1.0,[-s*(b.kind==='quad'?fx:.34),b.kind==='quad'?fy+.09:gy0+FL,b.kind==='quad'?fz:sz+.16],.05]],
    ['hand'+Out]:[[.05,.3,h(s)]],['hand'+In]:[[.12,.42,h(-s)]]};}
export function offKeys(R,b,s,H=.95){const [sy,sz]=b.seat,[gx,gy,gz]=b.grip,[fx,fy,fz]=b.foot,g=R.at(0,0,sz),gy0=R.local(V(g.x,R.gy(g.x,g.z),g.z)).y,In=s>0?'R':'L',Out=s>0?'L':'R',q=b.kind==='quad'?.62:.36,h=(k)=>()=>R.at(k*gx,gy+.03,gz-.03),O=over(b,s,H);
  return {T:1.36,from:{hip:[0,sy+.1,sz],yaw:0,lean:.2,tilt:0,footL:[fx+.01,fy+.09,fz],footR:[-fx-.01,fy+.09,fz]},hip:[[.12,.42,[s*.05,O.hy+gy0*.5,sz-.05]],[.42,.98,[s*q,H+gy0,sz-.02]],[1.02,1.34,[s*(q+.28),H+gy0,sz-.10]]],lean:[[.05,.35,.55],[.85,1.25,0]],tilt:[[.2,.45,-s*.2],[.7,1.0,0]],['pole'+In]:[.34,.78,()=>R.at(s*.55,sy-.05,sz-.30)],yaw:[[1.0,1.34,-s*.35]],
    ['foot'+Out]:[[0,.2,[s*(q+.02),gy0+FL,sz+.02],.05],[1.02,1.2,[s*(q+.42),gy0+FL,sz-.02],.06]],['foot'+In]:[[.16,.42,[-s*.24,O.y,O.z+.06]],[.42,.58,[s*.30,O.y,O.z]],[.56,.94,[s*(q-.10),gy0+FL,sz-.16],.05],[1.12,1.32,[s*(q+.18),gy0+FL,sz-.16],.06]],
    ['hand'+Out]:[[0,.01,h(s)],[1.0,1.2,null]],['hand'+In]:[[0,.01,h(-s)],[.8,1.0,null]]};}
// ---- the car stolen: the handle tried; then the window, or a slim bar worked down inside it, or the key copied
export function tryKeys(R,s,H=.95){const p=parts(R,s),Out=s>0?'L':'R',tug=n=>()=>p.handle().add(R.at(s*n,0,-n*.3).sub(R.at(0,0,0)));
  return join(settle(R,s,0,H),{T:.74,['hand'+Out]:[[.02,.26,p.handle],[.30,.37,tug(.05)],[.38,.45,p.handle],[.48,.55,tug(.05)],[.56,.62,p.handle]],lean:[[.05,.25,.14],[.30,.37,.03],[.38,.45,.14],[.48,.55,.03],[.56,.64,.12]],on:[[.33,()=>carClick(.55,.7)],[.51,()=>carClick(.5,.7)]]});}
// the window: drawn back, through it with the elbow, then a hand in to the catch. T is the rules' own time (theft.js entry)
export function smashKeys(R,s,T,hit){const p=parts(R,s),{D}=p,In=s>0?'R':'L',Out=s>0?'L':'R',mid=D.yb+(D.yt-D.yb)*.42,xg=D.xb-(D.xb-D.xt)*.42,z=D.zb+.24,a=T-.62;
  return {T:T,yaw:[[0,.22,-s*1.25]],turn:[[.05,a-.04,-s*.55],[a-.02,a+.09,s*.5],[a+.2,a+.5,0]],lean:[[.05,a,-.06],[a,a+.1,.22],[a+.16,a+.4,.3]],['hand'+Out]:[[0,.2,()=>R.at(s*(D.xb+.03),D.yb-.10,z+.30)]],['hand'+In]:[[.06,a-.02,()=>R.at(s*(xg+.46),mid+.12,z-.24)],[a-.01,a+.08,()=>R.at(s*(xg-.05),mid,z+.04)],[a+.16,a+.34,()=>R.at(s*(xg-.16),D.yb-.10,z+.16)],[a+.44,a+.60,()=>R.at(s*(xg+.22),D.yb+.02,z)]],on:[[a+.05,hit],[a+.36,()=>carClick(1.1,.6)]]};}
// working at the edge of the glass with a slim bar until it gives, or he does
export function slimKeys(R,s,wob){const p=parts(R,s),{D}=p,In=s>0?'R':'L',Out=s>0?'L':'R',z=D.zb+.30;return {T:1e9,yaw:[[0,.3,-s*1.2]],lean:[[0,.3,.20]],nod:[[0,.3,.18]],['hand'+In]:[[0,.3,()=>R.at(s*(D.xb+.03),D.yb+.20+wob()*.05,z+wob()*.03)]],['hand'+Out]:[[.05,.35,()=>R.at(s*(D.xb+.03),D.yb-.04,z+.24)]]};}
// started by hand: both hands under the dashboard, his head down after them
export function wireKeys(R,wob){const {D,S}=parts(R,1),w=wheelAt(D);return {T:1e9,home0:1,lean:[[0,.35,.40*Math.max(.35,1-need(D)*.4)]],nod:[[0,.35,.25]],handL:[[0,.3,()=>R.at(w[0]+.10+wob()*.02,w[1]-.24,w[2]+.02)]],handR:[[.05,.35,()=>R.at(w[0]-.10,w[1]-.24+wob()*.03,w[2]+.02)]]};}
export function sitKeys(R){const {D,S}=parts(R,1),[sy,sl]=sitAt(D),w=wheelAt(D),fz=Math.min(S.z+.6,D.za-.02),fl=S.floor+FL;return {T:1e9,home0:1,from:{hip:[S.x,sy,S.z],yaw:0,lean:sl,tilt:0,footL:[S.x+.12,fl,fz],footR:[S.x-.10,fl,fz]},handL:[[-1,-.9,()=>R.at(w[0]+.15,w[1]+.09,w[2]-.05)]],handR:[[-1,-.9,()=>R.at(w[0]-.15,w[1]+.09,w[2]-.05)]]};}
// somebody hauled out by the collar: out faster than he would come by himself, and off balance
export function hauledKeys(R,s,H=.95){const k=outKeys(R,s,{H,wheel:true,close:false}),{D,g}=parts(R,s),x=s*(D.xb+1.15),z=D.zb+.05,E=k.T-.36;k.hip=[...k.hip.slice(0,-1),[E-.1,E+.4,[x,H+g(x,z),z]]];k.yaw=[[E-.2,E+.3,s*1.1]];k.lean=[...k.lean,[E-.1,E+.12,.5],[E+.15,E+.5,0]];k.T=E+.55;k.door=null;k.on=[];const Out=s>0?'L':'R',In=s>0?'R':'L';k['foot'+Out]=[...k['foot'+Out].slice(0,-1),[E-.05,E+.2,[x+s*.1,g(x,z)+FL,z+.1],.1]];k['foot'+In]=[...k['foot'+In].slice(0,-1),[E+.08,E+.36,[x-s*.1,g(x,z)+FL,z-.1],.1]];k.handL=k.handR=null;return k;}
// him doing it: the door opened, a fist in the collar, and back a step with the man on the end of it
export function haulKeys(R,s,H,collar){const {D,g}=parts(R,s),o=openKeys(R,s,0),[x,z]=stand(D,s),In=s>0?'R':'L',X=x+s*.30,Z=z-.22,y=g(X,Z);return join(settle(R,s,0,H),o,{T:1.75,haul:true,lean:[[.72,.95,.42],[1.0,1.4,-.04]],hip:[[.62,.88,[s*(D.xb+.30),H+g(s*(D.xb+.3),z+.16),z+.16]],[1.0,1.42,[X,H+y,Z]]],['foot'+(s>0?'L':'R')]:[[.62,.8,[s*(D.xb+.42),y+FL,z+.2],.05],[1.02,1.2,[X+s*.1,y+FL,Z+.08],.06]],['foot'+(s>0?'R':'L')]:[[.70,.88,[s*(D.xb+.22),y+FL,z+.08],.05],[1.18,1.38,[X-s*.1,y+FL,Z-.1],.06]],['hand'+In]:[[.70,.92,collar],[1.45,1.65,null]],['hand'+(s>0?'L':'R')]:[[.85,1.05,null]]});}

// ---- the player's moves, and anybody else's he has to do with
let SHARD=null;
export class Boarding{
  // h: {P, player(), ground(x,z), free() -> (x,z), scene, area(), toast, walkTo, cars()}
  constructor(h){this.h=h;this.cur=null;this.wait=null;this.others=[];this.bits=[];this.count=0;}
  get on(){return !!this.cur;}
  // a car he left standing open, or with its window gone, goes on drawing itself until he is well away from it
  keep(R){if(!R.c)return;this.left=(this.left||[]).filter(q=>q!==R.c);this.left.push(R.c);while(this.left.length>2)this.left.shift().opens=false;}
  get busy(){return !!(this.cur||this.wait);}
  // where cars are got into and out of: the street, and his own garage
  here(){return this.h.P.mode==='city'||!!(this.h.indoor&&this.h.indoor());}
  tall(f){const h=f&&hipsOf(f);if(!h)return .95;const y=h.y-this.h.ground(f.position.x,f.position.z);return y>.6&&y<1.2?y:.95;}
  // is there room on that side: where he stands, and where he steps in
  room(R,s){const f=this.h.free(),D=R.D,ok=([x,z])=>{const p=R.at(x,0,z);return f(p.x,p.z);};return R.b?ok([s*.62,R.b.seat[1]]):ok(stand(D,s))&&ok(by(D,seatOf(D),s));}
  side(R,like=1){R.gy=this.h.ground;return this.room(R,like)?like:this.room(R,-like)?-like:0;}
  spot(R,s){const p=R.b?R.at(s*.62,0,R.b.seat[1]):R.at(stand(R.D,s)[0],0,stand(R.D,s)[1]);return [p.x,p.z];}
  // to the door on his own feet, then go(s). false = no way there
  toDoor(R,like,go){const {P}=this.h,s=this.side(R,like);if(!s)return false;const [x,z]=this.spot(R,s),d=Math.hypot(x-P.x,z-P.z),start=()=>{this.wait=null;go(s);};if(d<.75){start();return true;}
    const w={R,s,go:start,t:0,max:5+d,x,z,y0:R.yaw(),c0:R.at(0,0,0)};if(!this.h.walkTo(x,z,()=>{if(this.wait===w)start();}))if(d<1.6){start();return true;}else return false;this.wait=w;w.path=P.path;return true;}
  // one move of his. then: what comes after it (never lost: a move cut short by the clock still ends)
  move(R,s,k,{then,chain=false,cut}={}){const {P}=this.h,f=this.h.player();if(!R||!f)return false;R.gy=this.h.ground;let m=this.cur&&this.cur.m;if(!m||m.R!==R||!chain)m=new Move(f,R,{side:s,here:()=>[P.x,P.z,P.yaw],put:(x,z,yaw)=>{P.x=x;P.z=z;P.yaw=yaw;}});m.side=s;m.f=f;P.path=null;P.onArrive=null;P.moving=false;if(!P.act||!P.act.board)P.act={use:'board',board:true};
    if(R.b)saddle(f,'stand');m.begin(k,chain&&!!this.cur);this.cur={m,R,then,cut,area:this.h.area(),f,wall:0};f.userData.placed=1;this.count++;return true;}
  // he is let go where he stands. ok = the move ended as it should
  end(ok=true){const c=this.cur;if(!c)return;this.cur=null;const {P}=this.h,f=c.f;if(f){openHands(f);f.rotation.set(0,P.yaw,0,'XYZ');if(!P.act||!P.act.drive)f.userData.placed=0;else if(c.R.b)saddle(f,'sit');}if(P.act&&P.act.board)P.act=null;this.keep(c.R);if(!ok&&c.cut)c.cut();}
  stop(){this.wait=null;const c=this.cur;if(!c)return;this.end(false);const {P}=this.h;this.hold(null,0,false);if(this.h.area()!==c.area)return this.shut(c.R);if(P.mode==='city'&&!(P.fly||P.downT>0)&&!this.h.free()(P.x,P.z)||P.mode==='city'&&this.inside(c.R)){const s=this.side(c.R,c.m.side)||1,[x,z]=this.spot(c.R,s);P.x=x;P.z=z;}this.shut(c.R);}
  inside(R){const p=R.local(V(this.h.P.x,0,this.h.P.z));return R.b?Math.abs(p.x)<.5&&Math.abs(p.z)<1.2:Math.abs(p.x)<R.hw+.1&&Math.abs(p.z)<2.2;}
  shut(R){for(const s in R.doors){const d=R.doors[s];if(d&&d.k>0)this.closing=[...(this.closing||[]),d];}}
  update(dt){const {P}=this.h;if(this.left&&this.left.length)this.left=this.left.filter(c=>{if(Math.hypot(c.x-P.x,c.z-P.z)<45)return true;c.opens=false;return false;});if(this.closing){for(const d of this.closing)d.open(Math.max(0,d.k-dt*3));this.closing=this.closing.filter(d=>d.k>0);if(!this.closing.length)this.closing=null;}
    if(this.wait){const w=this.wait;w.t+=dt;const c=w.R.at(0,0,0);if(!this.here()||P.downT>0||P.fly||c.distanceTo(w.c0)>1.2||P.path&&P.path!==w.path)this.wait=null;else if(w.t>w.max||!P.path&&w.t>.3){const near=Math.hypot(P.x-w.x,P.z-w.z)<1.7;this.wait=null;if(near){P.path=null;P.onArrive=null;w.go();}}}
    const c=this.cur;if(c){if(!this.here()||this.h.area()!==c.area||P.downT>0||P.fly||P.ko||P.gone>0||(!P.act||!P.act.board)&&c.m.k.T>1e8||c.m.k.max&&c.m.t>c.m.k.max)this.stop();else{if(!P.act||!P.act.board){P.act={use:'board',board:true};P.path=null;P.onArrive=null;}const done=c.m.step(dt);c.wall+=dt;if(c.m.k.T<1e8&&(done||c.wall>c.m.k.T+2)){const then=c.then;if(then)then();if(this.cur===c)this.end();}}}
    if(this.crews&&this.crews.length)this.crewStep(dt);for(const o of [...this.others]){o.wall=(o.wall||0)+dt;const d=o.m.step(dt*(o.rate||1));if(d||o.wall>6){this.others.splice(this.others.indexOf(o),1);const f=o.m.f;if(f){f.userData.placed=0;openHands(f);f.rotation.set(0,f.rotation.y,0,'XYZ');}if(o.then)o.then();}}
    for(const b of [...this.bits]){b.t+=dt;b.v.y-=9.8*dt;b.o.position.addScaledVector(b.v,dt);b.o.rotation.x+=b.w*dt;b.o.rotation.z+=b.w*.7*dt;const y=this.h.ground(b.o.position.x,b.o.position.z)+.012;if(b.o.position.y<y){b.o.position.y=y;b.v.set(b.v.x*.3,b.v.y<-1?-b.v.y*.22:0,b.v.z*.3);b.w*=.3;if(Math.abs(b.v.y)<.2){b.o.rotation.x=-PI/2;b.w=0;}}if(b.t>9){b.o.removeFromParent();this.bits.splice(this.bits.indexOf(b),1);}}}
  // the bodies, last of all (bikeRide.js after)
  after(){const c=this.cur;if(c){const f=this.h.player();if(f){if(f!==c.f){c.f=c.m.f=f;c.m.s0=null;}f.visible=!(this.h.P.act&&this.h.P.act.hide);c.m.pose();}}for(const o of this.others){const f=o.fig();if(f){o.m.f=f;o.m.pose();}}if(this.tool)this.toolAt();}
  // somebody else: fig() reads their body each picture (it can be swapped), put moves the person
  other(R,s,k,{fig,put,here,then,rate}){R.gy=this.h.ground;const f=fig();if(!f)return false;f.userData.placed=1;this.others.push({m:new Move(f,R,{side:s,put,here}).begin(k),fig,then,rate});return true;}
  // somebody of the crowd out of a car of the street, or back into it (the police): p stays out of sight until their body is there. then() always comes, also when nobody can be shown
  crew(p,c,s,{cars,bodies,into=false,then}){const B=bodies;if(!B||!B.max||p.noRig){if(then)then();return false;}let R=c.ride;if(!R){R=streetRide(c,cars,this.h.ground);if(R)Object.defineProperty(c,'ride',{value:R,configurable:true,enumerable:false});}if(!R||R.b){if(then)then();return false;}
    c.opens=true;p.boards=true;p.path=null;if(!into)p.hidden=true;if(!B.on.has(p)){if(B.on.size>=B.max){const P=this.h.P,far=[...B.on.keys()].filter(q=>!q.boards&&!q.police&&!q.talking).sort((a,b)=>Math.hypot(b.x-P.x,b.z-P.z)-Math.hypot(a.x-P.x,a.z-P.z))[0];if(far)B.drop(far);}B.add(p);}this.crews=this.crews||[];this.crews.push({p,c,s,B,into,then,R,t:0});return true;}
  crewStep(dt){for(const q of [...this.crews]){const {p,c,s,B,into,R}=q;q.t+=dt;p.path=null;const e=B.on.get(p),there=e&&e.b&&(into||q.t>.15),over=q.t>3||p.downT>0||p.ko;if(!there&&!over)continue;this.crews.splice(this.crews.indexOf(q),1);p.hidden=false;const done=()=>{p.boards=false;this.keep(R);const d=R.doors&&R.doors[s];if(d&&d.k>0)this.closing=[...(this.closing||[]),d];if(q.then)q.then();};
      if(over){done();continue;}R.gy=this.h.ground;B.update(0,this.h.P);const fig=()=>B.figOf(p),f=fig(),H=this.tall(f),w=s>0;if(!f||!this.other(R,s,into?inKeys(R,s,{H,wheel:w}):outKeys(R,s,{H,wheel:w}),{fig,put:(x,z,yaw)=>{p.x=p.sx=x;p.z=p.sz=z;p.yaw=yaw;p.path=null;},here:()=>[p.x,p.z,p.yaw],rate:1.3,then:done}))done();}}
  // ---- the window goes: cubes of safety glass inside and out
  glass(R,s){const d=R.door(s),D=R.D;if(d)d.smash();placeSound.glass();if(!this.h.scene)return;if(!SHARD)SHARD={g:new THREE.TetrahedronGeometry(.022),m:new THREE.MeshPhysicalMaterial({color:0xcfe6e2,roughness:.08,metalness:0,transparent:true,opacity:.62})};
    for(let i=0;i<70;i++){const o=new THREE.Mesh(SHARD.g,SHARD.m),u=Math.random(),y=D.yb+(D.yt-D.yb)*Math.random(),k=(y-D.yb)/(D.yt-D.yb||1),p=R.at(s*(D.xb-(D.xb-D.xt)*k),y,D.zb+.06+(D.za-D.zb)*.8*u*(1-k*.4)),q=R.at(s*(D.xb+1),y,0).sub(R.at(s*D.xb,y,0));o.position.copy(p);const e=.6+Math.random();o.scale.set(e,e*.5,e);o.rotation.set(Math.random()*6,Math.random()*6,0);o.userData.noMerge=true;this.h.scene.add(o);const out=Math.random()<.62?.4+Math.random()*1.5:-.5-Math.random();this.bits.push({o,t:Math.random()*2,w:6+Math.random()*9,v:V(q.x*out+(Math.random()-.5)*.7,.3+Math.random()*1.4,q.z*out+(Math.random()-.5)*.7)});}}
  // the slim bar in his hand
  hold(R,s,on){if(!on){if(this.tool)this.tool.o.removeFromParent();this.tool=null;return;}const o=new THREE.Mesh(new THREE.BoxGeometry(.028,.62,.003),new THREE.MeshStandardMaterial({color:0xb9bdc2,metalness:.9,roughness:.3}));o.userData.noMerge=true;this.h.scene.add(o);this.tool={o,R,s};}
  toolAt(){const {o,R,s}=this.tool,D=R.D,f=this.h.player(),B=f&&bonesOf(f),h=B&&B['hand_'+(s>0?'r':'l')];if(!h)return;const p=h.getWorldPosition(V()),q=R.local(p);o.position.copy(R.at(s*(D.xb+.005),q.y-.24,q.z+.06));o.rotation.set(0,R.yaw()+PI/2,0);}
  // ---- him at the wheel, for as long as he drives (a car with glass you can see through)
  driver(R,steer=0){const f=this.h.player();if(!f||!R)return;f.visible=true;f.userData.placed=1;R.gy=this.h.ground;if(!this.dm||this.dm.R!==R||this.dm.f!==f){this.dm=new Move(f,R,{side:1,put(){}});this.dm.begin(sitKeys(R));}const w=wheelAt(R.D),a=steer*1.6;this.dm.k.handL[0][2]=()=>R.at(w[0]+.17*Math.cos(a-.35),w[1]+.02+.15*Math.sin(.6-a),w[2]-.05);this.dm.k.handR[0][2]=()=>R.at(w[0]-.17*Math.cos(a+.35),w[1]+.02+.15*Math.sin(.6+a),w[2]-.05);this.dm.pose();}
}
