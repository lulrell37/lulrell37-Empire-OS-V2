// Other people's front doors out in the world (owner, 2026-12-19: "i can just walk in, make more realistic. i should have to knock first then
// go in"): S.T.E.P.H.A.N.I.E.'s mansion, Wayne Manor and Doom's keep were open doorways. Each has real doors now, shut (tools/interiors/estate_doors.py). He stops at them
// however he gets there (a tap, the stick, the keys), knocks, whoever lives there walks over and opens, and he carries on to where he was
// heading. Let in, he comes and goes until he has left (FAR metres off); then the doors are shut again. Leaving never asks. The chapel
// is a church: open to everyone.
import * as THREE from 'three';
import {hang} from './estateProps.js';import {answers,line} from './visit.js';
// out: +1 = outside is +z of the door, -1 = outside is -z. lives: who has the key
export const DOORS=[
  {id:'mansion',name:"S.T.E.P.H.A.N.I.E.'s door",x:426-1417,z:19-760,out:-1,w:4,h:4.6,model:'dMansion',hosts:[['stephanie_home','stephanie'],['malaysia','malaysia']],lives:['stephanie','malaysia']},
  {id:'wayne',name:'Wayne Manor',x:356+1904,z:-59-96,out:1,w:4,h:4.6,model:'dWayne',hosts:[['batman','batman']],lives:['batman']},
  {id:'keep',name:"Doom's keep",x:540+400,z:-121-2500,out:1,w:4,h:5,model:'dKeep',hosts:[['doom','doom']],lives:['doom']}];
export const STOP=1.7,FAR=16,JAMB=.14;
export const depth=(d,z)=>(z-d.z)*d.out;   // metres outside the door line; negative = inside
export class Knock{
  // h: {scene,P,player() -> who he is playing,open(d) asks him,send(id,x,z,yaw,then),say,walkTo,later,sound,act,busy()}
  // hosts: [the figure there, who they are to him (life.rel)]
  constructor(h){this.h=h;this.s={};for(const d of DOORS){const g=new THREE.Group();g.name='frontdoor-'+d.id;g.userData.areaShared=true;g.position.set(d.x,0,d.z);g.rotation.y=d.out>0?0:Math.PI;const leaves=[];
      hang(g,d.model+'F',d.x,d.z);for(const sd of[-1,1]){const p=new THREE.Group();p.position.x=sd*(d.w/2-JAMB);hang(p,d.model+'L',d.x,d.z,{hinge:true,mirror:sd>0});g.add(p);leaves.push([p,sd]);}
      h.scene.add(g);this.s[d.id]={d,g,leaves,in:false,open:0,asked:false,knocking:false};}this.last=null;}
  mine(d){return d.lives.includes(this.h.player());}
  state(id){return this.s[id];}
  // every frame, after he moved. Holds him at a shut door and asks; returns the door that stopped him, if any
  step(dt){const {P}=this.h,city=P.mode==='city',L=this.last;let hit=null;
    for(const k in this.s){const S=this.s[k],d=S.d,o=depth(d,P.z),ax=Math.abs(P.x-d.x),far=Math.hypot(P.x-d.x,o);
      if(city&&o<-.5&&o>-40&&ax<30)S.in=true;                      // inside: he's been let in
      else if((!city||far>FAR)&&!S.knocking&&!(P.mode==='cave'||P.mode==='lab'))S.in=false;
      if(city&&!S.in&&L&&L.mode==='city'&&ax<d.w/2+.6&&o<STOP&&o>-2&&depth(d,L.z)>=STOP-.01&&Math.hypot(P.x-L.x,P.z-L.z)<3){
        if(this.mine(d))S.in=true;else{P.z=d.z+STOP*d.out;hit=S;}}
      if(!hit&&o>STOP+1.6)S.asked=false;
      const near=city&&far<6.5&&S.in&&!S.knocking,want=near||S.opening?1:0;S.open+=(want-S.open)*(1-Math.exp(-5*dt));
      for(const [p,sd] of S.leaves)p.rotation.y=-sd*S.open*1.7;}   // they swing inward
    if(hit){const way=P.path&&P.path.length?{to:P.path[P.path.length-1],then:P.onArrive}:null;if(way||!hit.asked){if(way)hit.way=way;P.path=null;P.onArrive=null;
        if(!hit.knocking&&!this.h.busy()){hit.asked=true;this.face(hit.d);this.h.open(hit.d);}}}
    this.last={x:P.x,z:P.z,mode:P.mode};return hit;}
  // he turns to it, and the view comes down behind him so the porch doesn't hide the door
  face(d){this.h.P.yaw=d.out>0?Math.PI:0;this.h.view(d);}
  // he knocks (or rings); whoever is home comes over and opens, and he goes on in to where he was heading. Nobody is
  // ever turned away; with nobody home the door opens and he lets himself in (visit.js)
  knock(id){const S=this.s[id],d=S.d,h=this.h;if(S.knocking||S.in)return false;S.knocking=true;h.act();h.sound();h.say('You knock…',1600);const hour=h.hour();
    const M=d.hosts.map(([fig,who])=>({fig,a:h.actor(fig),...h.person(who)})).filter(m=>m.a).map(m=>({...m,home:!!m.a.group.visible}));
    h.later(()=>{const w=answers(M),back=w&&{x:w.a.x,z:w.a.z,yaw:w.a.yaw};let come=false;
      const home=()=>h.talking()?h.later(home,4000):h.send(w.fig,back.x,back.z,back.yaw);
      const open=()=>{if(come)return;come=true;S.opening=true;h.say((w?w.name+': ':'')+line(w,hour),3400);
        h.later(()=>{S.knocking=false;S.opening=false;S.in=true;h.view(null);const way=S.way;S.way=null;
          if(Math.hypot(h.P.x-d.x,depth(d,h.P.z))<6&&!h.P.path&&(!way||!h.walkTo(way.to[0],way.to[1],way.then)))h.walkTo(d.x,d.z-d.out*5);},1000);
        if(w)h.later(home,9000);};
      if(!w||!h.send(w.fig,d.x+.9,d.z-d.out*1.5,d.out>0?0:Math.PI,open))return open();h.later(open,6500);},1100);return true;}
}
