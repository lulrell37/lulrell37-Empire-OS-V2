// The people on the pavement, close up (owner, 2026-12-25: "look like that … graphics, realism"; "go all out"): whoever of the crowd is
// near the camera is drawn as a real rigged body in clothes of their own instead of the small instanced figure, walking on their own legs.
// The person stays the same crowd person (tap, talk, get hit): only the drawing changes. Nearest first, one built at a time, let go when far.
import {withAct} from './anim.js';
import * as THREE from 'three';
import {SimBody} from './simBody.js';
import {normalizeSpec} from './simSpec.js';
import {crowdIdentity} from './people.js';import {groundY} from './world.js';import {rsLightAll,rsHere} from './rsLight.js';
export const MAX=10,IN=46,OUT=60;
const TOP=['#1f2a3a','#7a1f2b','#2f4a3a','#e8e2d6','#3a3a3a','#b8862b','#244c7a','#f4f1ea','#15171b','#6b3d52'],LOW=['#1d2027','#2b3445','#4a3a2a','#3a3a3a','#20304a','#6a6a60','#8d7f66'];
// each: base body, their garments (top / lower) that take a colour of their own
const WOMEN=[
  {base:'resident2',top:['clothes_toigo_camisole_top'],low:['clothes_cortu_jeans_shorts']},
  {base:'dina',top:['clothes_punkduck_v_neck_top']},
  {base:'elisa',top:['clothes_punkduck_lace_up_blouse'],low:['clothes_punkduck_female_tight_jeans']},
  {base:'resident4',top:['clothes_janexx_old_female_sweater'],low:['clothes_toigo_wool_pants']},
  {base:'resident1',top:['clothes_elvs_simple_fashion_dress_1']},
  {base:'resident3',top:['clothes_elvs_halter_dress_mini']}];
const MEN=[{base:'deandre',top:['clothes_elvs_male_logo_tshirt1'],low:['clothes_punkduck_male_classic_jeans']}];
const SUIT_M=[{base:'wm_dick',face:'deandre'},{base:'wm_bruce',face:'deandre'}];
const SUIT_F=[{base:'wm_helena',face:'dina'},{base:'wm_kate',face:'elisa'}];
const h=(i,k)=>{let x=Math.imul(i+1,2654435761)^Math.imul(k+7,1597334677);x=Math.imul(x^x>>>15,2246822519);x=Math.imul(x^x>>>13,3266489917);return ((x^x>>>16)>>>0);};
export function crowdSpec(p){const id=crowdIdentity(p),f=id.gender==='female',office=/office/.test(id.job),L=p.police?[MEN[0]]:office?(f?SUIT_F:SUIT_M):f?WOMEN:MEN,b=L[h(p.i,1)%L.length],r=(k,a,c)=>a+(h(p.i,k)%1000)/999*(c-a),clothes={};
  for(const n of b.top||[])clothes[n]={color:p.police?'#1a2233':TOP[h(p.i,2)%TOP.length]};for(const n of b.low||[])clothes[n]={color:p.police?'#10141d':LOW[h(p.i,3)%LOW.length]};
  // their own skin and hair as photographed: a flat colour laid over the skin photos came out orange, and another body's hair left the crown bare
  return normalizeSpec({id:'sim-crowd-'+p.i,name:p.name,base:b.base,face:b.face||b.base,hair:b.face||b.base,body:{height:+r(5,.95,1.05).toFixed(3),build:+r(6,.94,1.14).toFixed(3)},
    colors:{},clothes,created:1,edited:1});}
// nobody is shown before the photos of their clothes are there (without them cloth is a mirror); 6 s at most
async function photos(o){for(let i=0;i<60;i++){let bad=false;o.traverse(q=>{for(const m of [].concat(q.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&(!t.image||t.image.complete===false))bad=true;}});if(!bad)return;await new Promise(r=>setTimeout(r,100));}}
export class CrowdBodies{
  constructor(scene,crowd,anims){this.scene=scene;this.crowd=crowd;this.anims=anims;this.on=new Map();this.busy=false;this.acc=9;this.max=MAX;this.fails=0;this.full=Infinity;}   // full: how many of the nearest wear their full-detail body (the rest the lighter one)
  // the body someone wears right now, as the hand and aim code reads a figure (contact.js)
  figOf(p){const e=this.on.get(p);if(!e||!e.b||!e.g.visible)return null;e.g.userData.rigged=e.b;return e.g;}
  drop(p){const e=this.on.get(p);if(!e)return;this.on.delete(p);p.rig=false;this.scene.remove(e.g);if(e.b)e.b.dispose();}
  clear(){for(const p of [...this.on.keys()])this.drop(p);}
  // someone he talks to, or who is knocked down, keeps the body they already have: it goes to the figure that acts for them (main.js) and comes back after
  take(p){const e=this.on.get(p);if(!e||!e.b)return null;this.on.delete(p);p.rig=false;this.scene.remove(e.g);e.g.remove(e.b.group);return e.b;}
  give(p,b){if(this.max<1||this.on.has(p)||this.on.size>=this.max){b.dispose();return;}const g=new THREE.Group();g.name='crowd-body';g.position.set(p.x,groundY(p.x,p.z),p.z);g.rotation.y=p.yaw||0;b.group.visible=true;g.add(b.group);this.scene.add(g);this.on.set(p,{g,b});p.rig=true;}
  async add(p){this.busy=true;const e={g:new THREE.Group(),b:null};e.g.name='crowd-body';this.on.set(p,e);
    try{const b=await new SimBody(crowdSpec(p),this.anims,{casual:true}).init();await photos(b.group);if(this.on.get(p)!==e)b.dispose();else{e.b=b;e.g.add(b.group);this.scene.add(e.g);p.rig=true;}}
    catch(x){this.fails++;this.on.delete(p);p.noRig=true;console.warn('crowd body failed',p.i,x&&x.message);}
    this.busy=false;}
  update(dt,cam){cam=this.at||cam;const C=this.crowd;this.acc+=dt;const d=p=>Math.hypot(p.x-cam.x,p.z-cam.z);
    if(this.acc>.4){this.acc=0;for(const [p,e] of this.on)if(e.b&&rsHere(p.x,p.z))rsLightAll(e.g);for(const p of [...this.on.keys()])if(d(p)>OUT||!C.inArea(p.x,p.z))this.drop(p);
      if(!this.busy){const near=C.list.filter(p=>!p.noRig&&!p.hidden&&C.inArea(p.x,p.z)&&d(p)<IN).sort((a,b)=>d(a)-d(b)).slice(0,this.max),want=near.find(p=>!this.on.has(p));
        if(want){if(this.on.size>=this.max){const far=[...this.on.keys()].filter(p=>!near.includes(p)).sort((a,b)=>d(b)-d(a))[0];if(far)this.drop(far);}if(this.on.size<this.max)this.add(want);}}}
    const near=this.full<this.max?new Set([...this.on.keys()].sort((a,b)=>d(a)-d(b)).slice(0,this.full)):null;for(const [p,e] of this.on){if(!e.b)continue;const see=!p.hidden&&!p.gone&&!(p.downT>0||p.fly);p.rig=see;e.g.visible=see;if(!see)continue;
      e.g.position.set(p.x,groundY(p.x,p.z),p.z);let a=p.yaw-e.g.rotation.y;a=Math.atan2(Math.sin(a),Math.cos(a));e.g.rotation.y+=a*Math.min(1,dt*8);
      const moving=!!(p.path&&p.path.length)&&p.talking<=0;e.b.lod(near&&!near.has(p)?Math.max(12,d(p)):d(p)*.6);e.b.setPose(withAct(e.g,{moving,speed:p.speed,talk:!moving&&p.talking>0}),dt);}}
}
