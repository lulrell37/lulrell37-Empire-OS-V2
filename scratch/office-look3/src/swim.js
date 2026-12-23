// Swimming (owner, 2026-12-22: "Dion's house ... has a swimming pool surrounding the home. Add swimming to the game"; "I dont want it to be a
// cut scene, I want to actually go and do the activities"). He walks to the edge, jumps in, and swims where he's sent (a tap, WASD or the
// stick); bridges he ducks under; a tap on the deck brings him out. The strokes are real clips (anim.js swim / tread, the library's own).
import * as THREE from 'three';
import {Nav} from './util.js';
import {play as playAct,stop as stopAct} from './anim.js';
const PI=Math.PI,ease=t=>t*t*(3-2*t);
export class Swim{
  // h: {scene, P, sites, player(), nav (the world's), walk(x,z,then), status, fill(fx,moodlet), skill(n), areaAt}
  constructor(h){this.h=h;this.s=null;this.t=0;this.rings=[];this.laps=0;
    const g=new THREE.RingGeometry(.9,1,48).rotateX(-PI/2);
    for(let i=0;i<7;i++){const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:0,depthWrite:false}));m.visible=false;m.renderOrder=4;m.name='swim-ring';m.userData.areaShared=true;h.scene.add(m);this.rings.push({m,t:9});}
    const n=60,dg=new THREE.BufferGeometry();this.dp=new Float32Array(n*3);this.dv=new Float32Array(n*3);dg.setAttribute('position',new THREE.BufferAttribute(this.dp,3));
    this.drops=new THREE.Points(dg,new THREE.PointsMaterial({color:0xf2fdff,size:.055,transparent:true,opacity:.85,depthWrite:false}));this.drops.visible=false;this.drops.frustumCulled=false;this.drops.name='swim-drops';this.drops.userData.areaShared=true;h.scene.add(this.drops);this.dt=9;}
  get on(){return !!this.s;}
  siteAt(x,z,m=0){return this.h.sites.find(s=>x>s.box[0]&&x<s.box[2]&&z>s.box[1]&&z<s.box[3]&&s.wet(x,z,m))||null;}
  // the water's own walking map: every spot 45 cm or more from an edge
  navOf(s){if(s.nav)return s.nav;const c=.5,[x0,z0,x1,z1]=s.box,n=new Nav(x0-1,z0-1,Math.ceil((x1-x0+2)/c),Math.ceil((z1-z0+2)/c),c);
    for(let j=0;j<n.h;j++)for(let i=0;i<n.w;i++)n.walk[j*n.w+i]=s.wet(n.cx(i),n.cz(j),.45)?1:0;return s.nav=n;}
  // tapped water from dry land: walk to the nearest bit of edge, then in
  go(x,z,then){const s=this.siteAt(x,z);if(!s||this.s)return false;const N=this.navOf(s),w=N.nearest(x,z,20);if(!w)return false;
    return this.h.walk(w[0],w[1],()=>{const P=this.h.P,q=N.nearest(P.x+(w[0]-P.x)*.2,P.z+(w[1]-P.z)*.2,24);if(!q)return;const d=Math.hypot(q[0]-P.x,q[1]-P.z);if(d>5){this.h.status("Can't reach the water from here.");return;}this.enter(s,q,w,then);});}
  enter(s,q,target,then){const P=this.h.P,d=Math.hypot(q[0]-P.x,q[1]-P.z)||1,r=Math.max(d,1.6),a=[P.x+(q[0]-P.x)/d*r,P.z+(q[1]-P.z)/d*r],to=s.wet(a[0],a[1],.4)?a:q;
    this.s=s;P.path=null;P.yaw=Math.atan2(to[0]-P.x,to[1]-P.z);this.y=0;this.lapN=0;this.m=0;this.wetT=0;
    this.hop={x0:P.x,z0:P.z,y0:P.y,x1:to[0],z1:to[1],y1:s.water,t:0,T:.75,arc:.75,done:()=>{this.splash(to[0],to[1],1);this.h.fill({fun:6},'swam');if(target)this.to(target[0],target[1],then);else if(then)then();}};
    playAct(this.h.player(),'swim',9999);this.h.status('Into the water…',1500);}
  to(x,z,then){const P=this.h.P,pa=this.navOf(this.s).path(P.x,P.z,x,z);if(!pa)return false;P.path=pa;P.onArrive=then||null;P.arrived=false;return true;}
  // out onto the deck nearest the spot he tapped, then on to that spot
  out(x,z,then){const s=this.s,P=this.h.P,W=this.h.nav;if(!s||this.hop)return false;const D=W.nearest(x,z,24)||W.nearest(P.x,P.z,110);if(!D)return false;
    const go=()=>{const e=W.nearest(P.x,P.z,8);if(!e)return;P.path=null;P.yaw=Math.atan2(e[0]-P.x,e[1]-P.z);this.splash(P.x,P.z,.4);
      this.hop={x0:P.x,z0:P.z,y0:s.water-.6,x1:e[0],z1:e[1],y1:null,t:0,T:1.0,arc:.35,done:()=>{this.leave();if(then)then();else this.h.walk(x,z);}};playAct(this.h.player(),'getup',1.1);};
    // the water's edge on the way to where he tapped, however far up the beach that is (2026-12-23: a tap more than 15 m up the sand did nothing)
    const N=this.navOf(s);let w=N.nearest(D[0],D[1],30);if(!w){const L=Math.hypot(P.x-D[0],P.z-D[1]);for(let q=0;q<=L&&!w;q+=1){const X=D[0]+(P.x-D[0])*q/L,Z=D[1]+(P.z-D[1])*q/L;if(N.at(X,Z))w=[X,Z];}}
    if(!w)return this.climb(P.x,P.z,then);if(Math.hypot(w[0]-P.x,w[1]-P.z)<.7){go();return true;}return this.to(w[0],w[1],go);}
  // out right here, if there is ground within reach (the keys and the stick: he swims at the shore and walks up it)
  climb(x,z,then){const s=this.s,P=this.h.P,W=this.h.nav;if(!s||this.hop)return false;const e=W.nearest(x,z,8);if(!e||Math.hypot(e[0]-P.x,e[1]-P.z)>7)return false;P.path=null;P.onArrive=null;P.yaw=Math.atan2(e[0]-P.x,e[1]-P.z);this.splash(P.x,P.z,.4);
    this.hop={x0:P.x,z0:P.z,y0:s.water-.6,x1:e[0],z1:e[1],y1:null,t:0,T:1,arc:.35,done:()=>{this.leave();if(then)then();}};playAct(this.h.player(),'getup',1.1);return true;}
  leave(){const f=this.h.player();stopAct(f);this.s=null;this.hop=null;this.h.P.swimY=null;if(this.m>5)this.h.status(`Out of the water. You swam ${Math.round(this.m)} m.`,2600);this.h.save&&this.h.save();}
  lap(){const s=this.s;if(!s||!s.lap)return false;const P=this.h.P,L=s.lap;let k=0,b=1e9;L.forEach((q,i)=>{const d=Math.hypot(q[0]-P.x,q[1]-P.z);if(d<b){b=d;k=i;}});let n=0;const m0=this.m;
    const next=()=>{if(!this.s)return;if(n===L.length){n=0;this.lapN++;this.h.fill({fun:10,energy:-4},'swam');this.h.skill(.15);this.h.status(`Lap ${this.lapN} done, ${Math.round(this.m-m0)} m. Still going: tap anywhere to stop.`,3200);}
      n++;const q=L[(k+n)%L.length];this.to(q[0],q[1],next);};this.h.status(s.lapSay||'A lap…',2200);next();return true;}
  dive(){if(this.s&&!this.hop){this.under=3.2;this.splash(this.h.P.x,this.h.P.z,.5);}}
  splash(x,z,k){const y=this.s?this.s.water:0;for(let i=0;i<3;i++)this.ring(x,z,y,.3+i*.25,1.6*k+.6,i*.12);
    if(k<.3)return;const n=this.dp.length/3;for(let i=0;i<n;i++){const a=Math.random()*6.28,r=Math.random();this.dp[i*3]=x+Math.cos(a)*.25;this.dp[i*3+1]=y;this.dp[i*3+2]=z+Math.sin(a)*.25;this.dv[i*3]=Math.cos(a)*r*1.9*k;this.dv[i*3+1]=(1.4+Math.random()*2.6)*k;this.dv[i*3+2]=Math.sin(a)*r*1.9*k;}
    this.dt=0;this.dy=y;this.drops.visible=true;}
  ring(x,z,y,r0,grow,wait=0){const r=this.rings.reduce((a,b)=>a.t-a.T>b.t-b.T?a:b);Object.assign(r,{t:-wait,T:1.7,r0,grow});r.m.position.set(x,y+.012,z);}
  tick(dt){for(const r of this.rings){if(r.t>=(r.T||0)&&r.t>0){r.m.visible=false;r.t+=dt;continue;}r.t+=dt;if(r.t<0)continue;const k=r.t/r.T;r.m.visible=k<1;const s=r.r0+r.grow*k;r.m.scale.set(s,1,s);r.m.material.opacity=.42*(1-k)*(1-k);}
    if(this.dt<1.3){this.dt+=dt;const a=this.dp,v=this.dv;for(let i=0;i<a.length;i+=3){v[i+1]-=9.8*dt;a[i]+=v[i]*dt;a[i+1]=Math.max(this.dy-.3,a[i+1]+v[i+1]*dt);a[i+2]+=v[i+2]*dt;}this.drops.geometry.attributes.position.needsUpdate=true;this.drops.visible=this.dt<1.3;}}
  // his frame while he's in the water: true = his place is set here
  update(dt){const P=this.h.P,s=this.s,f=this.h.player();if(!s)return false;
    if(P.mode!=='city'||P.x<s.box[0]-8||P.x>s.box[2]+8||P.z<s.box[1]-8||P.z>s.box[3]+8){this.s=null;this.hop=null;P.swimY=null;stopAct(f);return false;}   // taken somewhere else
    if(this.hop){const H=this.hop;H.t=Math.min(1,H.t+dt/H.T);const k=ease(H.t),y1=H.y1==null?this.h.ground(H.x1,H.z1):H.y1;P.x=H.x0+(H.x1-H.x0)*k;P.z=H.z0+(H.z1-H.z0)*k;P.y=H.y0+(y1-H.y0)*k+Math.sin(PI*H.t)*H.arc;P.moving=false;P.swimY=P.y;
      f.position.set(P.x,P.y,P.z);f.rotation.set(0,P.yaw,0);f.userData.setPose({moving:false},dt);if(H.t>=1){this.hop=null;H.done();}return true;}
    let moving=false;const a=[P.x,P.z];if(P.path&&P.path.length){const t=P.path[0],dx=t[0]-P.x,dz=t[1]-P.z,d=Math.hypot(dx,dz),v=P.path.length>2||d>8?1.9:1.35;
      if(d<.2){P.path.shift();if(!P.path.length){const g=P.onArrive;P.path=null;P.onArrive=null;if(g)g();if(!this.s)return true;}moving=true;}
      else{const q=Math.min(v*dt,d);P.x+=dx/d*q;P.z+=dz/d*q;const w=Math.atan2(dx,dz),df=((w-P.yaw+PI)%(2*PI)+2*PI)%(2*PI)-PI;P.yaw+=df*Math.min(1,dt*4);moving=true;}}
    if(!moving&&P.padMove&&P.padMove.t>0){moving=true;P.padMove.t-=dt;}
    if(this.hop)return true;
    this.m+=Math.hypot(P.x-a[0],P.z-a[1])||(moving?1.7*dt:0);
    // under a bridge he goes down and comes up the other side; looked for a little ahead of him
    const lx=P.x+Math.sin(P.yaw)*(moving?1.1:0),lz=P.z+Math.cos(P.yaw)*(moving?1.1:0);this.under=Math.max(0,(this.under||0)-dt);
    const down=this.under>0||(s.under&&(s.under(P.x,P.z)||s.under(lx,lz))),depth=s.water-s.floor;this.y+=((down?-Math.min(.85,depth-.42):0)-this.y)*Math.min(1,dt*3.2);
    const act=moving||down?'swim':'tread',cur=f.userData.act;if(!cur||cur.key!==act)playAct(f,act,9999);
    this.t+=dt;const bob=down?0:Math.sin(this.t*1.7)*.025;P.moving=moving;P.y=s.water+this.y;P.swimY=P.y;f.position.set(P.x,P.y+bob-(act==='swim'?.02:-.03),P.z);f.rotation.set(moving&&down?.0:0,P.yaw,0);f.userData.setPose({moving:false},dt);
    this.wake=(this.wake||0)-dt;if(this.wake<=0&&this.y>-.3){this.wake=moving?.55:1.5;this.ring(P.x+Math.sin(P.yaw)*.3,P.z+Math.cos(P.yaw)*.3,s.water,.25,moving?1.1:.7);}
    this.wetT+=dt;if(this.wetT>12){this.wetT=0;this.h.fill({fun:4,energy:moving?-1.5:-.4,hygiene:1});if(moving)this.h.skill(.02);}
    return true;}
}
