// The cars on the dealerships' floors (showroomIn.js is the building's plan) and what happens when he taps one: the price, how fast it is,
// another colour (the car in front of him changes), buy it, and it stands outside with its nose to the road (owner, 2026-12-24: "we need
// dealerships, real cars but chage them like gta"). Every car stands there in its light version; the one he is next to is the full one.
import {HIM,inCircle} from './centre.js';import {copyMat} from './carWear.js';import * as THREE from 'three';
import {loadGLB} from './rigged.js';
import {heroProto,heroLod,heroSize} from './heroCars.js';
import {HERO_CARS,paintsOf} from './heroList.js';
import {carsAt,SPOTS} from './showroomIn.js';
export const usd=n=>'$'+Math.round(n).toLocaleString('en-US');
export const mph=v=>Math.round(v*2.237);
const lods={};
const lodOf=id=>lods[id]||(lods[id]=loadGLB(heroLod(id)).then(g=>g.scene||g).catch(e=>{delete lods[id];throw e;}));
// a copy in its own paint
function painted(base,hex){const m=base.clone(true),c=new THREE.Color(hex);m.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;
    const f=x=>{if(x&&/^(Paint|paint_body)$/.test(x.name||'')){const y=copyMat(x);y.color.copy(c);y.userData.car=true;return y;}if(x&&x.name==='glass_hero'){x.transparent=true;x.depthWrite=false;}return x;};o.material=Array.isArray(o.material)?o.material.map(f):f(o.material);});return m;}
const repaint=(m,hex)=>m&&m.traverse(o=>{if(o.isMesh)for(const x of [].concat(o.material))if(x.userData&&x.userData.car)x.color.set(hex);});
export class Showroom{
  constructor(h){this.h=h;this.cars=[];this.id=null;}
  // when the building goes up (venues.js plan.moves): gives back what turns the turntable and swaps the detail
  open(home,X,Z,id){const y=home.floors[0].y,root=new THREE.Group();root.name='showroom';home.root.add(root);this.id=id;this.on=null;const cars=this.cars=carsAt(id).slice(0,SPOTS.length).filter(k=>heroSize(k)).map((k,i)=>{const [x,z,yaw,turn]=SPOTS[SPOTS.length&&carsAt(id).indexOf(k)],g=new THREE.Group();
      g.position.set(X(x),y+(turn?.135:.005),Z(z));g.rotation.y=yaw;root.add(g);const c={id:k,g,turn,color:HERO_CARS[k].color,light:null,full:null,busy:false};
      lodOf(k).then(b=>{if(this.cars!==cars)return;c.light=painted(b,c.color);if(!c.full)g.add(c.light);}).catch(e=>console.warn('showroom car failed',k,e&&e.message));return c;});
    return dt=>{const cam=HIM;for(const c of cars){if(c.turn)c.g.rotation.y+=Math.min(dt,.1)*.16;const d=c.g.position.distanceTo(cam)-2;
        if(!c.full&&!c.busy&&inCircle(d)){c.busy=true;heroProto(c.id,loadGLB).then(b=>{c.busy=false;if(this.cars!==cars)return;c.full=painted(b,c.color);const put=()=>{if(!c.full)return;if(c.light)c.light.removeFromParent();c.g.add(c.full);};const w=this.h.warm&&this.h.warm([c.full]);w?Promise.resolve(w).then(put,put):put();}).catch(()=>{c.busy=false;});}
        else if(c.full&&!inCircle(d,true)){c.full.removeFromParent();c.full=null;if(c.light)c.g.add(c.light);}}};}
  car(id){return this.cars.find(c=>c.id===id);}
  // the floor holds nine: the rest are out the back, and reception has one driven onto the turntable (2026-12-27)
  bring(id){const c=this.cars.find(q=>q.turn),cars=this.cars;if(!c||this.car(id)||!heroSize(id))return false;this.on=id;c.id=id;c.color=HERO_CARS[id].color;c.busy=false;for(const k of ['light','full'])if(c[k]){c[k].removeFromParent();c[k]=null;}
    lodOf(id).then(b=>{if(this.cars!==cars||c.id!==id)return;c.light=painted(b,c.color);if(!c.full)c.g.add(c.light);}).catch(e=>console.warn('showroom car failed',id,e&&e.message));return true;}
  // the car he tapped: whatever stands on the turntable now, not what stood there when the doors opened
  at(id){const first=carsAt(this.id)[0];return id===first&&this.on?this.on:id;}
  desk(hello,s,done){const {ask}=this.h,L=()=>carsAt(this.id).filter(k=>heroSize(k)),N=5,here=k=>this.car(k)?' (on the floor)':'';
    const page=p=>[...L().slice(p*N,p*N+N).map(k=>({label:`🚗 ${HERO_CARS[k].name}, ${usd(HERO_CARS[k].price)}${here(k)}`,k:'car',id:k})),...(L().length>(p+1)*N?[{label:'More cars',k:'p',p:p+1}]:[]),...(p?[{label:'Back',k:'p',p:p-1}]:[]),{label:'Just looking',end:true}];
    ask({who:'Reception',text:`${hello} ${L().length} cars for sale; the ones not on the floor are out the back and I'll have one brought in.`,options:page(0)},op=>{
      if(op.k==='p')return {text:'Which one would you like to see?',opts:page(op.p)};
      if(op.k==='car'){const was=!!this.car(op.id);if(!was)this.bring(op.id);const d=HERO_CARS[op.id];return {text:`${d.name}. ${d.kind}, ${usd(d.price)}, top speed ${mph(d.speed)} mph. ${was?"It's on the floor, go and look.":"It's coming onto the turntable now."}`,opts:[{label:'Talk about this one',k:'go',id:op.id},{label:'The list again',k:'p',p:0},{label:'Thank you',end:true}]};}
      if(op.k==='go'){setTimeout(()=>this.sell(op.id,s,()=>done(op.id)),60);return {text:'Right this way.',opts:[]};}
      return {text:'Which one would you like to see?',opts:page(0)};});}
  paint(id,hex){const c=this.car(id);if(!c)return;c.color=hex;repaint(c.light,hex);repaint(c.full,hex);}
  // the talk beside a car. s = the life sim, done(id) = it's his: put it outside
  sell(id,s,done){const d=HERO_CARS[id],c=this.car(id),{ask}=this.h,P=paintsOf(id),now=()=>(P.find(p=>p[1]===(c?c.color:d.color))||['its show colour'])[0].toLowerCase();
    const owned=()=>{const m=s.car();return m&&m.model===id;};
    const text=()=>`${d.kind}. ${usd(d.price)}, top speed ${mph(d.speed)} mph. This one is in ${now()}. You have ${usd(s.cash(s.me))}.${owned()?' You already drive one.':''}`;
    const main=()=>[...(owned()?[]:[{label:`🔑 Buy it, ${usd(d.price)}`,k:'buy'}]),{label:'🎨 Another colour',k:'paint'},{label:'Keep looking',end:true}];
    ask({who:d.name,text:text(),options:main()},op=>{
      if(op.k==='paint')return {text:'Which colour?',opts:[...P.map(([n,hex])=>({label:n,k:'c',hex})),{label:'Back',k:'back'}]};
      if(op.k==='c'){this.paint(id,op.hex);return {text:text(),opts:main()};}
      if(op.k==='buy'){const r=s.buyCar(id,s.me,c?c.color:d.color);if(!r.ok)return {text:r.text,opts:[{label:'Keep looking',end:true}]};done(id);
        return {text:`It's yours. The ${d.name} is outside with its nose to the road, full tank. Your other cars are kept: change between them in 📱 Life › Homes & Car.`,opts:[{label:'Thank you',end:true}]};}
      return {text:text(),opts:main()};});}
}
