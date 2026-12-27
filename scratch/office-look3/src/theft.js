// Taking cars (owner, 2026-12-27: "I want the car steaking system to replicate gta 6"; what is known of it is in PROGRESS.md). Rules only, a game:
// no drawing here and nothing about real cars' locks. theftPlay.js puts it on the street, law.js hears about it.
//  a look with the phone tells what the car has (alarm, tracker, key or keyless) and what it would fetch
//  ways in: the door (left open), the window (fast, loud), the slim bar (quiet, a steady hand), the key copier (keyless cars only: opens and starts)
//  an older car then has to be started by hand (two dials). A tracker: plain = the shop won't touch it; live = it calls the police when he dawdles
//  after: the tracker comes out at the chop shop, a respray changes what they are looking for, sell it, or pay for papers and keep it
import {tagsOf} from './carPlaces.js';import {HERO_CARS} from './heroList.js';
export const TOOLS={t_slim:{name:'Slim bar',price:120},t_cloner:{name:'Key copier',price:4800}};
const hash=(s,n)=>{let h=2166136261^n;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return ((h^h>>>15)>>>0)/4294967296;};
// the showroom twin of a street car, and what it is worth new
export const twin=type=>'h_'+String(type).replace(/^[rhp]_/,'');
const WORTH={r_cab:9000,r_patrol:21000,r_stretch:46000,r_medic:52000,r_boxer:34000};
export const worth=type=>(HERO_CARS[twin(type)]||{}).price||WORTH[type]||12000;
// what this one car has: the same every time he looks at it. car: {id, type, family}
export function security(car){const T=tagsOf({id:car.type,family:car.family}),is=(...a)=>a.some(k=>T.includes(k)),h=n=>hash(car.id,n),v=worth(car.type),old=is('old','school')||/_(neun|rosso|seraph|ronin|hachi|k3s|k3evo|eldora|skyliner|mirage|raijin|homestead66|metro)$/.test(car.type);
  const service=['taxi','police','ambulance'].includes(car.family),keyless=!old&&!is('work')&&v>=20000;
  const alarm=h(1)<(v>150000?.96:v>60000?.8:old?.12:v>20000?.55:.25),t=h(2),live=car.family==='police'||car.family==='ambulance'||(v>150000?t<.6:v>60000?t<.25:t<.03),plain=!live&&(service||(old?t<.05:v>20000?t<.4:t<.12));
  return {locked:h(3)>(old?.22:.07),keyless,alarm,tracker:live?'live':plain?'plain':null,hard:Math.min(1,.15+Math.log10(Math.max(1,v/2500))*.3),cond:Math.round(old&&v<40000?45+h(4)*40:72+h(4)*28)};}
export const ways=(sec,tools={})=>[...(sec.locked?[]:['door']),...(sec.keyless&&tools.t_cloner?['cloner']:[]),...(sec.locked&&tools.t_slim?['slim']:[]),...(sec.locked?['window']:[])];
// what one way does: how long, does the alarm go, is the engine then his, what it costs the car
export function entry(way,sec){return {door:{t:.8,alarm:false,starts:false,hurt:0,loud:0},window:{t:1.1,alarm:sec.alarm,starts:false,hurt:6,loud:26},slim:{t:0,alarm:false,starts:false,hurt:0,loud:0},cloner:{t:2.6+2.4*sec.hard,alarm:false,starts:true,hurt:0,loud:0}}[way]||null;}
// the slim bar: the catch drifts, he keeps the bar on it until it gives. x, bar 0..1; rattle too long = the alarm
export class Slim{constructor(hard=.4,rand=Math.random){Object.assign(this,{hard,rand,at:.2+.6*rand(),v:0,bar:.5,got:0,miss:0,t:0,done:null});}
  get width(){return .17-.08*this.hard;}
  get on(){return Math.abs(this.bar-this.at)<this.width;}
  step(dt,push=0){if(this.done)return this.done;this.t+=dt;this.bar=Math.max(0,Math.min(1,this.bar+push*dt*.95));if(this.rand()<dt*1.6)this.v=(this.rand()-.5)*(.25+.55*this.hard);this.at+=this.v*dt;if(this.at<.1||this.at>.9){this.at=Math.max(.1,Math.min(.9,this.at));this.v=-this.v;}
    if(this.on){this.got+=dt/(1.7+1.5*this.hard);this.miss=Math.max(0,this.miss-dt*.5);}else{this.got=Math.max(0,this.got-dt*.22);this.miss+=dt*(this.t>1?1:0);}
    if(this.got>=1)this.done='open';else if(this.miss>7-3*this.hard)this.done='caught';return this.done;}}
// starting an older one: two dials to their marks, held there until it catches. Take too long and somebody notices
export class Dials{constructor(hard=.4,rand=Math.random){const r=()=>(rand()*2-1)*2.4;let a=r(),b=r();if(Math.abs(a)<.5)a=.9;if(Math.abs(b)<.5)b=-.9;Object.assign(this,{hard,want:[a,b],at:[0,0],got:0,t:0,done:null});}
  near(i){const d=Math.abs(this.at[i]-this.want[i]);return Math.max(0,1-d/1.1);}   // how warm: what the light on it shows
  get set(){const w=.3-.12*this.hard;return [0,1].every(i=>Math.abs(this.at[i]-this.want[i])<w);}
  step(dt,turn=[0,0],hold=false){if(this.done)return this.done;this.t+=dt;for(const i of [0,1])this.at[i]=Math.max(-2.7,Math.min(2.7,this.at[i]+(turn[i]||0)*dt*1.7));this.got=hold&&this.set?this.got+dt/(1.1+.7*this.hard):Math.max(0,this.got-dt*.7);if(this.got>=1)this.done='runs';return this.done;}}
// a stolen car on the road. rec is kept in the save with the car: {type,tracker,cond,hot,at,plate}
export const take=(car,sec,now=0,hurt=0)=>({type:car.type,tracker:sec.tracker,cond:Math.max(5,sec.cond-hurt),hot:true,at:now,from:[Math.round(car.x),Math.round(car.z)],slow:0});
export const SLOW=4.5,DAWDLE=5;
// the live tracker: five seconds under walking pace and it calls. Again every 40 s while he sits there
export function trackStep(rec,dt,speed){if(!rec||rec.tracker!=='live')return null;rec.slow=Math.abs(speed)<SLOW?(rec.slow||0)+dt:Math.min(0,rec.slow||0);if(rec.slow>=DAWDLE){rec.slow=-40;return 'call';}return null;}
// the chop shop: what it pays. It won't take one that still talks to somebody, or one lifted round the corner a minute ago
export function offer(rec,{x=0,z=0,now=0,rep=0}={}){if(!rec)return {no:'That one is yours. Sell it to somebody who asks fewer questions.'};if(rec.tracker)return {no:'It still has a tracker in it. Get that out first.'};
  if(Math.hypot(x-rec.from[0],z-rec.from[1])<120&&now-rec.at<18e4)return {no:'You took that round the corner a minute ago. Let the street go quiet.'};
  if(/_(patrol|medic)$/.test(rec.type))return {no:"Not with lights on the roof. Get it away from here."};
  return {pay:Math.round(worth(rec.type)**.86*.42*(.35+.65*rec.cond/100)*(1+Math.min(100,rep)*.0025)/10)*10};}
export const pullCost=rec=>rec.tracker==='live'?1500:rec.tracker?450:0;
export const papers=rec=>Math.round((600+worth(rec.type)*.16)/50)*50;
export const RESPRAY=350;
// somebody at the wheel: what they do when he opens their door. nerve 0..1
export function driver(nerve,armed,rand=Math.random){const r=rand();if(armed)return r<.06+.1*nerve?'speeds off':'gets out';return r<.18*nerve+.04?'fights':r<.42?'speeds off':r<.5?'drags him':'gets out';}
// the buyer's wish list: three kinds at a time, new ones each day; half as much again for the right one
export function wishes(day,types){const L=types.filter(t=>HERO_CARS[twin(t)]),out=[];for(let i=0;out.length<Math.min(3,L.length)&&i<60;i++){const t=L[Math.floor(hash(day,i+7)*L.length)];if(!out.includes(t))out.push(t);}return out;}
export const WISH=1.5;
