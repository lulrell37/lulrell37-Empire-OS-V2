// The people on the pavement, close up (owner, 2026-12-25: "look like that … graphics, realism"; "go all out"): whoever of the crowd is
// inside the circle round him (centre.js) is drawn as a real rigged body in clothes of their own instead of the small instanced figure, walking on their own legs.
// The person stays the same crowd person (tap, talk, get hit): only the drawing changes. Nearest first, a few built at a time, let go outside it.
import {withAct} from './anim.js';
import * as THREE from 'three';
import {SimBody} from './simBody.js';
import {normalizeSpec} from './simSpec.js';
import {STREET,SUITS,streetBody,streetTop,streetLow} from './streetCast.js';
import {crowdIdentity} from './people.js';import {groundY} from './world.js';import {rsLightAll,rsHere} from './rsLight.js';
import {CIRCLE,inCircle} from './centre.js';import {waited} from './levels.js';
const AT_ONCE=4;   // built side by side
const h=(i,k)=>{let x=Math.imul(i+1,2654435761)^Math.imul(k+7,1597334677);x=Math.imul(x^x>>>15,2246822519);x=Math.imul(x^x>>>13,3266489917);return ((x^x>>>16)>>>0);};
// the same person as their far copy (streetCast.js): body, face, hair and coat, with a little of their own height and build
export function crowdSpec(p){if(p.spec)return normalizeSpec(p.spec);const k=streetBody(p,crowdIdentity(p)),s=STREET[k],r=(n,a,c)=>a+(h(p.i,n)%1000)/999*(c-a),clothes={};
  if(s.top)clothes[s.top]={color:streetTop(p)};if(s.low)clothes[s.low]={color:streetLow(p)};
  return normalizeSpec({id:'sim-crowd-'+p.i,name:p.name,base:k,face:k,hair:k,body:{height:+r(5,.97,1.03).toFixed(3),build:+r(6,.96,1.08).toFixed(3)},colors:{},clothes,created:1,edited:1});}
// nobody is shown before the photos of their clothes are there (without them cloth is a mirror); 6 s at most
async function photos(o){for(let i=0;i<60;i++){let bad=false;o.traverse(q=>{for(const m of [].concat(q.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&(!t.image||t.image.complete===false))bad=true;}});if(!bad)return;await new Promise(r=>setTimeout(r,100));}}
export class CrowdBodies{
  constructor(scene,crowd,anims){this.scene=scene;this.crowd=crowd;this.anims=anims;this.on=new Map();this.busy=0;this.acc=9;this.max=Infinity;this.fails=0;this.full=Infinity;}   // full: how many of the nearest wear their full-detail body (the rest the lighter one)
  // the body someone wears right now, as the hand and aim code reads a figure (contact.js)
  figOf(p){const e=this.on.get(p);if(!e||!e.b||!e.g.visible)return null;e.g.userData.rigged=e.b;return e.g;}
  // people inside the circle whose body isn't up yet (the opening of the game waits for them)
  lacking(x,z){if(this.max<1)return 0;const C=this.crowd;let n=this.busy;for(const p of C.list)if(!p.noRig&&!p.hidden&&C.inArea(p.x,p.z)&&Math.hypot(p.x-x,p.z-z)<CIRCLE&&!this.on.has(p))n++;return Math.min(n,this.max);}
  drop(p){const e=this.on.get(p);if(!e)return;this.on.delete(p);p.rig=false;this.scene.remove(e.g);if(e.b)e.b.dispose();}
  clear(){for(const p of [...this.on.keys()])this.drop(p);}
  // someone he talks to, or who is knocked down, keeps the body they already have: it goes to the figure that acts for them (main.js) and comes back after
  take(p){const e=this.on.get(p);if(!e||!e.b)return null;this.on.delete(p);p.rig=false;this.scene.remove(e.g);e.g.remove(e.b.group);return e.b;}
  give(p,b){if(this.max<1||this.on.has(p)||this.on.size>=this.max){b.dispose();return;}const g=new THREE.Group();g.name='crowd-body';g.position.set(p.x,groundY(p.x,p.z),p.z);g.rotation.y=p.yaw||0;b.group.visible=true;g.add(b.group);this.scene.add(g);this.on.set(p,{g,b});p.rig=true;}
  async add(p){this.busy++;const e={g:new THREE.Group(),b:null};e.g.name='crowd-body';this.on.set(p,e);
    try{const b=await new SimBody(crowdSpec(p),this.anims,{casual:!SUITS.has(streetBody(p,crowdIdentity(p))),gentle:true}).init();await photos(b.group);if(this.warm){await this.warm([b.group],3000,true);}if(this.on.get(p)!==e)b.dispose();else{e.b=b;e.g.add(b.group);this.scene.add(e.g);p.rig=true;}}
    catch(x){this.fails++;this.on.delete(p);p.noRig=true;console.warn('crowd body failed',p.i,x&&x.message);}
    this.busy--;}
  update(dt,cam){cam=this.at||cam;const C=this.crowd;this.acc+=dt;const d=p=>Math.hypot(p.x-cam.x,p.z-cam.z);
    if(this.acc>.1){this.acc=0;for(const [p,e] of this.on)if(e.b&&rsHere(p.x,p.z))rsLightAll(e.g);for(const p of [...this.on.keys()])if(!inCircle(d(p),true)||!C.inArea(p.x,p.z))this.drop(p);
      if(this.max>0&&this.busy<AT_ONCE){const near=C.list.filter(p=>!p.noRig&&!p.hidden&&C.inArea(p.x,p.z)&&d(p)<CIRCLE).sort((a,b)=>d(a)-d(b)).slice(0,this.max);for(const want of near){if(this.busy>=AT_ONCE)break;if(this.on.has(want))continue;if(this.on.size>=this.max){const far=[...this.on.keys()].filter(p=>!near.includes(p)).sort((a,b)=>d(b)-d(a))[0];if(far)this.drop(far);}if(this.on.size<this.max)this.add(want);}}}
    const near=this.full<Infinity&&this.full<this.max?new Set([...this.on.keys()].sort((a,b)=>d(a)-d(b)).slice(0,this.full)):null;for(const [p,e] of this.on){if(!e.b)continue;const see=!p.hidden&&!p.gone&&!(p.downT>0||p.fly);p.rig=see;e.g.visible=see;if(!see)continue;
      e.g.position.set(p.x,groundY(p.x,p.z),p.z);let a=p.yaw-e.g.rotation.y;a=Math.atan2(Math.sin(a),Math.cos(a));e.g.rotation.y+=a*Math.min(1,dt*8);
      const moving=!!(p.path&&p.path.length)&&p.talking<=0;e.b.lod(near&&!near.has(p)?CIRCLE*2:d(p));// further off they are moved every second or third picture; from there nobody can tell (2026-12-27, the lag)
      const D=d(p),nth=D>45?3:D>26?2:1;e.dt=(e.dt||0)+dt;e.k=(e.k||0)+1;if(nth>1&&dt<.05&&(e.k+p.i)%nth)continue;const go=e.dt;e.dt=0;
      e.b.setPose(withAct(e.g,{moving,speed:p.speed,talk:!moving&&p.talking>0}),go);}}
}
