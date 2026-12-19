// Other people's front doors out in the world (owner, 2026-12-19: "i can just walk in, make more realistic. i should have to knock first then
// go in"): S.T.E.P.H.A.N.I.E.'s mansion, Wayne Manor and Doom's keep were open doorways. Each has real doors now, shut. He stops at them
// however he gets there (a tap, the stick, the keys), knocks, whoever lives there walks over and opens, and he carries on to where he was
// heading. Let in, he comes and goes until he has left (FAR metres off); then the doors are shut again. Leaving never asks. The chapel
// is a church: open to everyone.
import * as THREE from 'three';
import {cutaway} from './textures.js';
// out: +1 = outside is +z of the door, -1 = outside is -z. lives: who has the key
export const DOORS=[
  {id:'mansion',name:"S.T.E.P.H.A.N.I.E.'s door",x:426,z:19,out:-1,w:4,h:4.6,color:0x3a2418,host:'stephanie_home',by:'S.T.E.P.H.A.N.I.E.',hi:'Hey, come on in.',lives:['stephanie','malaysia']},
  {id:'wayne',name:'Wayne Manor',x:356,z:-59,out:1,w:4,h:4.6,color:0x2a1a12,host:'batman',by:'BATMAN',hi:'Mr. Burrus. Come in.',lives:['batman']},
  {id:'keep',name:"Doom's keep",x:540,z:-121,out:1,w:4,h:5,color:0x24301f,host:'doom',by:'DOOM',hi:'Doom permits you to enter.',lives:['doom']}];
export const STOP=1.7,FAR=16;
export const depth=(d,z)=>(z-d.z)*d.out;   // metres outside the door line; negative = inside
export class Knock{
  // h: {scene,P,player() -> who he is playing,open(d) asks him,send(id,x,z,yaw,then),say,walkTo,later,sound,act,busy()}
  constructor(h){this.h=h;this.s={};for(const d of DOORS){const g=new THREE.Group();g.name='frontdoor-'+d.id;g.position.set(d.x,0,d.z);const leaves=[];
      for(const sd of[-1,1]){const p=new THREE.Group();p.position.x=sd*d.w/2;const w=d.w/2-.02,m=new THREE.MeshStandardMaterial({color:d.color,roughness:.55,metalness:.05}),br=new THREE.MeshStandardMaterial({color:0xc9a24a,roughness:.3,metalness:.9});
        for(const q of[m,br])cutaway(q);const add=(a,b,c,x,y,z,mt)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),mt);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);};
        add(w,d.h-.04,.1,-sd*w/2,d.h/2,0,m);for(const [y,hh] of[[.95,1.2],[2.9,1.9]])for(const f of[-1,1])add(w-.5,hh,.05,-sd*w/2,y,f*.06,m);   // raised panels, both faces
        for(const f of[-1,1]){add(.06,.5,.07,-sd*(w-.16),1.15,f*.12,br);if(sd<0)add(.2,.22,.06,-sd*w/2,1.75,f*.1,br);}g.add(p);leaves.push([p,sd]);}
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
      for(const [p,sd] of S.leaves)p.rotation.y=sd*d.out*S.open*1.75;}   // they swing inward
    if(hit){const way=P.path&&P.path.length?{to:P.path[P.path.length-1],then:P.onArrive}:null;if(way||!hit.asked){if(way)hit.way=way;P.path=null;P.onArrive=null;
        if(!hit.knocking&&!this.h.busy()){hit.asked=true;this.face(hit.d);this.h.open(hit.d);}}}
    this.last={x:P.x,z:P.z,mode:P.mode};return hit;}
  // he turns to it, and the view comes down behind him so the porch doesn't hide the door
  face(d){this.h.P.yaw=d.out>0?Math.PI:0;this.h.view(d);}
  // he knocks; they come; the doors open; he goes on in
  knock(id){const S=this.s[id],d=S.d,h=this.h;if(S.knocking||S.in)return false;S.knocking=true;h.act();h.sound();h.say('You knock…',1600);let done=false;
    const answer=()=>{if(done)return;done=true;S.opening=true;h.say(`${d.by}: “${d.hi}”`,3200);
      h.later(()=>{S.knocking=false;S.in=true;S.opening=false;h.view(null);const w=S.way;S.way=null;if(Math.hypot(h.P.x-d.x,depth(d,h.P.z))<6&&!h.P.path){if(!w||!h.walkTo(w.to[0],w.to[1],w.then))h.walkTo(d.x,d.z-d.out*5);}},900);
      const back=()=>h.talking()?h.later(back,4000):S.home&&h.send(d.host,S.home.x,S.home.z,S.home.yaw);h.later(back,9000);};
    h.later(()=>{const a=h.actor(d.host);if(!a)return answer();if(!S.home)S.home={x:a.x,z:a.z,yaw:a.yaw};
      if(!h.send(d.host,d.x+1.6,d.z-d.out*3,d.out>0?0:Math.PI,answer))return answer();h.later(answer,6500);},900);return true;}
}
