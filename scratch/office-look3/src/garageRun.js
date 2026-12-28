// His car into the garage under his tower and out again (owner, 2026-12-27: "i dont want to teleport in or out of vehicals"). The door rolls up, the car goes in, comes down the lane
// and into its bay with him in it, and he gets out of it there; the other way he walks to it, gets in, backs out of the bay and drives out onto the street. main.js garageIn / garageOut start it.
import * as THREE from 'three';
import {inKeys,outKeys} from './boarding.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
// a way driven: points a hand apart with the heading along them; back = he goes there in reverse
function way(P,back=false){const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const len=L[L.length-1];let y0=null;const Y=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],y=Math.atan2(b[0]-a[0],b[1]-a[1])+(back?PI:0);return y0=y0==null?y:y0+Math.atan2(Math.sin(y-y0),Math.cos(y-y0));});
  return {len,at(s){s=cl(s,0,len);let i=1;while(i<L.length-1&&L[i]<s)i++;const u=(s-L[i-1])/(L[i]-L[i-1]||1),l=(a,b)=>a+(b-a)*u;return {x:l(P[i-1][0],P[i][0]),z:l(P[i-1][1],P[i][1]),yaw:l(Y[i-1],Y[i])};}};}
const arc=(cx,cz,R,a0,a1,n=18)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cx+Math.cos(a)*R,cz+Math.sin(a)*R];});
// in the garage's own metres, how each bay is driven so the car clears the two columns, the benches and the cars beside it by a foot or more (measured with the car's own outline):
// in: turning circle, how far the middle of it is off the bay, where the lane is picked up, over how many metres it swings across; out: circle, the lane's z, metres
const FIT={'-7.6':[3.6,3.7,12.2,5,3.6,.6,3],'-4.4':[4.8,.9,12.2,3,3.6,.4,3],'-1.2':[3.6,1.7,10.2,3,3.6,.9,5],'2':[3.6,3.7,12.2,5,3.6,.6,3],'7.4':[3.6,.9,14.3,3,3.6,-.4,3]},fit=x=>FIT[x]||FIT['-1.2'];
// from the door (x 14, z 0) down the lane and round into the bay, nose to the wall
export function inWay([bx,bz]){const [R,dz,x0,run]=fit(bx),zc=bz+dz,zl=zc+R,xc=bx+R,P=[],L=Math.min(run,Math.max(.2,x0-xc));for(let i=0;i<=24;i++){const x=x0+(xc-x0)*i/24;P.push([x,zl*sm((x0-x)/L)]);}P.push(...arc(xc,zc,R,PI/2,PI,36).slice(1),[bx,bz]);return way(P);}
// back out of the bay, straight; then round to the door and through it
export function outWays([bx,bz]){const [,,,,R,l,run]=fit(bx),z0=R+l,back=way([[bx,bz],[bx,(bz+z0)/2],[bx,z0]],true),P=arc(bx+R,z0,R,PI,PI*1.5,36),a=bx+R,L=Math.min(run,14.2-a);for(let i=1;i<=24;i++){const x=a+(14.6-a)*i/24;P.push([x,l*(1-sm((x-14.2+L)/L))]);}return [back,way(P)];}
// how far along he is: away gently, a steady pace, brought to a stop
const pace=(u,a=.25,b=.35)=>{u=cl(u,0,1);const v=1/(1-a/2-b/2);return u<a?v*u*u/(2*a):u<1-b?v*(u-a/2):1-v*(1-u)*(1-u)/(2*b);};
export class GarageRun{
  // h: {drive(), P, cam, scene, door:[x,z], out:{x,z,yaw}, home(), ox, oz, bays, groundY, fade(a,ms), later, busy(v), toCity(), enter(at)}
  constructor(h){this.h=h;this.r=null;}
  get on(){return !!this.r;}
  get indoors(){return this.h.P.mode==='home'&&this.h.P.home==='garage';}
  // ---- the street door: what is behind the shutter shows from the ground up as it rolls; the car goes into the dark
  shutter(k){if(!this.sh){if(k<=0)return;const [X,Z]=this.h.door,y=this.h.groundY(X+2,Z),W=4.18,H=3.40,g=new THREE.Group(),c=document.createElement('canvas');c.width=256;c.height=208;const x=c.getContext('2d'),q=(p,f)=>{x.fillStyle=f;x.beginPath();p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.fill();};
      x.fillStyle='#07080a';x.fillRect(0,0,256,208);q([[0,208],[256,208],[172,122],[84,122]],'#17191c');q([[0,0],[256,0],[172,72],[84,72]],'#0c0d0f');q([[0,0],[84,72],[84,122],[0,208]],'#101215');q([[256,0],[172,72],[172,122],[256,208]],'#101215');q([[84,72],[172,72],[172,122],[84,122]],'#1b1e22');for(const s of [-1,1])q([[128+s*62,0],[128+s*76,0],[128+s*27,72],[128+s*23,72]],'#c9d6e2');q([[108,208],[148,208],[136,122],[120,122]],'#22262a');
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const geo=new THREE.PlaneGeometry(W,H);geo.translate(0,H/2,0);const pic=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex}));const bar=new THREE.Mesh(new THREE.BoxGeometry(W,.11,.05),new THREE.MeshStandardMaterial({color:0x8d9297,metalness:.85,roughness:.42}));
      g.add(pic,bar);g.position.set(X+.245,y,Z);g.rotation.y=PI/2;g.name='garage-shutter';g.userData.areaFixed='city';g.traverse(o=>{o.userData.noMerge=true;});this.h.scene.add(g);this.sh={g,pic,bar,H,uv:geo.attributes.uv,pos:geo.attributes.position};}
    const S=this.sh;S.g.visible=k>0;if(k<=0)return;const top=S.H*Math.max(.02,sm(k));for(const i of [0,1]){S.pos.setY(i,top);S.uv.setY(i,top/S.H);}S.pos.needsUpdate=S.uv.needsUpdate=true;S.bar.position.set(0,top,.02);}
  inner(k){const d=this.h.home().garageDoor;if(!d||!d.then)return;d.then(o=>{if(!o)return;if(o.userData.y0==null){if(k<=0)return;o.traverse(m=>{m.userData.noMerge=true;});}const y=o.userData.y0=o.userData.y0??o.position.y,s=1-.93*sm(k);o.scale.y=s;o.position.y=y+2.55*(1-s);});}
  // ---- in. true = it has the car now
  goIn(slot){const D=this.h.drive(),c=D.car;if(this.r||!c)return false;const [X,Z]=this.h.door,x1=X-3.6,n=16,P=[],z0=c.z,x0=c.x,d=x0-x1;for(let i=0;i<=n;i++){const u=i/n,x=x0-d*u,w=sm(u*d/Math.max(1.2,Math.min(d,x0-(X+1.6))));P.push([x,z0+(Z-z0)*w]);}
    this.r={k:'in',t:0,slot,yaw0:c.yaw,way:way(P),v:c.v};D.path=null;D.keys={};D.lead=dt=>this.lead(dt);return true;}
  // the car on its own way, outside: what drive.js does with it this frame, null = it is his again
  lead(dt){const r=this.r,D=this.h.drive(),{P}=this.h;if(!r)return null;r.t+=dt;if(r.k==='in'){const T0=.95,T=2.0;this.shutter(r.t/.9);const u=(r.t-T0)/T,s=r.way.len*(u<=0?0:Math.min(1,u*u*(1.5-.5*u))),q=r.way.at(s),w=sm(s/1.6);r.last=q;
      if(u>.55&&!r.called&&this.h.enter(r.slot))r.called=true;if(r.t>12){const o=this.h.out;this.stop();return {x:o.x,z:o.z,yaw:o.yaw,v:0};}
      return {x:q.x,z:q.z,yaw:r.yaw0+Math.atan2(Math.sin(q.yaw-r.yaw0),Math.cos(q.yaw-r.yaw0))*w,v:u<=0?0:Math.min(6,4*u+1)};}
    if(r.k==='street'){const T=2.1,u=r.t/T,q=r.way.at(r.way.len*pace(u,.2,.4));this.shutter(1);if(u>=1){this.r=null;this.shut=1;return null;}return {...q,v:3};}return null;}
  // the room is there and dark: the car is put on the lane in it, him at the wheel
  inside(){const r=this.r,D=this.h.drive();this.shutter(0);D.lead=null;D.stow('pent',r.slot);this.r={k:'lane',t:0,slot:r.slot,way:inWay(this.h.bays[r.slot]),T:4.3};this.sit();}
  sit(){const {P}=this.h,see=this.see();P.act={use:'board',board:true,...(see?{}:{hide:true})};P.path=null;P.onArrive=null;P.moving=false;}
  see(){const D=this.h.drive(),m=D.meshes[D.who],of=m&&m.userData.of;return !!(m&&m.userData.ready&&(!of||/^h_/.test(of)));}
  // where the stored car stands this moment (main.js garageSpot), in its bay or on its way
  spot(slot){const r=this.r;if(!r||r.slot!==slot||!r.q)return null;return {x:this.h.ox+r.q.x,z:this.h.oz+r.q.z,yaw:r.q.yaw,v:r.v||0,go:true};}
  // ---- out: he goes to it, gets in, and it backs out
  goOut(){const D=this.h.drive(),B=D.brd,c=D.garaged();if(this.r||B.busy||!c)return !!(this.r||B.busy);const slot=c.slot||0,R=D.rideOf(D.who),go=()=>{const [back,on]=outWays(this.h.bays[slot]);this.r={k:'back',t:0,slot,way:back,on,T:2.5};this.sit();this.update(0);};
    const m=D.meshes[D.who];if(!R||!m||!m.userData.ready||R.b||!B.toDoor(R,1,s=>{B.move(R,s,inKeys(R,s,{H:B.tall(this.h.player())}),{then:go});}))go();return true;}
  // ---- a frame, before drive.js's own
  update(dt){const r=this.r,{P}=this.h,D=this.h.drive();if(this.shut!=null){this.shut-=dt/1.1;this.shutter(this.shut);if(this.shut<=0)this.shut=null;}
    if(!r)return;if((r.k==='street'||r.k==='in'&&P.mode==='city')&&!D.lead)return this.stop();if(r.k==='in'){if(this.indoors)this.inside();else if(P.mode!=='city')this.stop();else return;}if(this.r.k==='street')return;
    const q=this.r;if(!this.indoors)return this.stop();q.t+=dt;const u=q.t/q.T,s=q.way.len*(q.k==='lane'?pace(u,.05,.42):q.k==='back'?pace(u,.3,.35):pace(u,.22,.08)),p=q.way.at(s);q.v=dt>0?(s-(q.s||0))/dt*(q.k==='back'?-1:1):0;const y=q.q?q.q.yaw:p.yaw;q.turn=dt>0?cl(Math.atan2(Math.sin(p.yaw-y),Math.cos(p.yaw-y))/dt/Math.max(1,Math.abs(q.v))*-2.6,-1,1):0;q.s=s;q.q=p;this.sit();P.x=this.h.ox+p.x;P.z=this.h.oz+p.z;P.yaw=p.yaw;
    this.inner(q.k==='lane'?1-q.t/1.2:q.k==='go'?q.t/.9:0);if(q.k==='go'&&u>.62&&!q.called){q.called=true;this.h.toCity(()=>this.street());}
    if(u<1)return;if(q.k==='back'){const T=q.on.len/5.2;this.r={k:'go',t:0,slot:q.slot,way:q.on,T,q:p};return;}if(q.k==='go')return;this.r=null;this.inner(0);
    const B=D.brd,R=D.rideOf(D.who);P.act=null;const m=D.meshes[D.who];if(!R||!m||!m.userData.ready){this.beside(q.slot);return;}const S=B.side(R,1)||1;if(!B.move(R,S,outKeys(R,S,{H:.95}),{then:()=>{}}))this.beside(q.slot);}
  beside(slot){const {P}=this.h,b=this.h.bays[slot];P.x=this.h.ox+b[0]+1.7;P.z=this.h.oz+b[1]+1.4;}
  // the street is there and dark: out through the door
  street(){const D=this.h.drive(),{door:[X,Z],out,cam}=this.h;this.inner(0);const P=[];for(let i=0;i<=10;i++)P.push([X-3.2+(out.x-X+3.2)*i/10,Z+(out.z-Z)*i/10]);this.r=null;if(!D.driveOut({x:P[0][0],z:P[0][1],yaw:out.yaw})){this.stop();return;}D.put(D.who,{x:out.x,z:out.z,yaw:out.yaw,area:'city'});this.shut=null;this.r={k:'street',t:0,way:way(P)};D.lead=dt=>this.lead(dt);cam.yaw=out.yaw-.62;}
  stop(){const D=this.h.drive();D.lead=null;this.r=null;this.shut=null;this.shutter(0);this.inner(0);const {P}=this.h;if(P.act&&P.act.board&&!D.brd.busy)P.act=null;}
}
