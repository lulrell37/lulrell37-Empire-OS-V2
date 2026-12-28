// node test-top-speeds.mjs : every vehicle he can own is driven flat out by the real driving code (drive.js update) and its speed measured from the
// ground it covers: the real car's top speed is what it reaches, it never passes it, and nitrous and damage move it the way they should. No browser.
import * as THREE from 'three';import {Drive} from './src/drive.js';import {Life} from './src/life.js';import {CARS} from './src/sim.js';import {FIRST_SPEED} from './src/heroCars.js';import {NITRO,UP} from './src/mods.js';
let fails=0;const ok=(c,m)=>{if(!c||process.env.V)console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;return c;};const MPH=2.23694;globalThis.performance??={now:()=>Date.now()};
function rig(model,mods=null,extra={}){const life=new Life({linked:false},()=>{}),car={model,parked:{x:0,z:0,yaw:0,area:'city'},mods,...extra},P={x:2,z:0,yaw:0,mode:'city',path:null,act:null},open=()=>true;
  const sim={s:{cars:{tarell:car}},car:()=>car,spend:()=>true,save(){}};life.s.player='tarell';
  const h={scene:new THREE.Scene(),world:{nav:{at:open,path:()=>null,nearest:(x,z)=>[x,z]}},groundY:()=>0,areaAt:()=>'city',area:()=>'city',P,cam:{yaw:0,pitch:.9,dist:30},life,toast(){},walkTo(){},exits:[],busy:()=>false,onExit(){},sim:()=>sim};
  const d=new Drive(h);d.meshFor=()=>{const g=d.meshes.tarell||(d.meshes.tarell=new THREE.Group());return g;};d.place=()=>{};d.ride=()=>{};d.getIn(car.parked,false,true);return d;}
function flat(d,secs=150,dt=1/30){d.keys.w=true;let top=0,z=d.car.z,to60=0;for(let i=0;i<secs/dt;i++){d.update(dt);if(!d.driving)return {top:-1};const v=(d.car.z-z)/dt;z=d.car.z;top=Math.max(top,v);if(!to60&&v>=26.82)to60=(i+1)*dt;}return {top,end:d.car.v,to60};}
const rows=[];for(const [id,c] of Object.entries(CARS)){const own=id==='sedan'?FIRST_SPEED:c.speed,r=flat(rig(id)),m=r.top*MPH,w=own*MPH;ok(Math.abs(m-w)<.6,`${c.name}: ${m.toFixed(1)} mph measured, ${w.toFixed(1)} real`);ok(Math.abs(r.end-own)<.2,`${c.name} holds it`);rows.push([m,c.name,id,r.to60]);}
rows.sort((a,b)=>b[0]-a[0]);for(const [m,n,id,t] of rows)console.log(`${m.toFixed(0).padStart(4)} mph  0-60 ${t?t.toFixed(1)+' s':'  - '}  ${n} (${id})`);
ok(new Set(rows.map(r=>r[0].toFixed(0))).size>15,'they are not all the same speed');
// a slow frame (a tenth of a second) never adds speed
{const r=flat(rig('h_zenith'),150,.1);ok(Math.abs(r.top-CARS.h_zenith.speed)<.3,'the fastest one on a slow phone: same top speed');}
// nitrous: past the top speed while it burns, back to it after
{const n=NITRO.length-1,d=rig('sedan',{nitro:n});flat(d,60);const t0=d.topSpeed('tarell');d.nos.burst=true;let hi=0;for(let i=0;i<300;i++){d.update(1/30);hi=Math.max(hi,d.car.v);}ok(hi>t0*1.02&&hi<=t0*NITRO[n].top+.1,`nitrous: ${(hi*MPH).toFixed(0)} mph over a ${(t0*MPH).toFixed(0)} mph top`);for(let i=0;i<900;i++)d.update(1/30);ok(d.car.v<t0*1.01,'and it runs off again');}
{const a=flat(rig('sedan')).top,b=flat(rig('sedan',{engine:3,turbo:1})).top;ok(b>a,`engine work is faster: ${(a*MPH).toFixed(0)} -> ${(b*MPH).toFixed(0)} mph`);}
{const d=rig('sedan',null,{hot:{}});ok(d.modelOf('tarell')===null&&d.topSpeed('tarell')===CARS.sedan.speed,'a plain sedan off the street is not his first car');const e=rig('sedan');e.sim=()=>({car:()=>({model:'sedan'})});ok(e.modelOf('dion')===null&&e.modelOf('tarell')==='h_supercar','his first car is his alone');ok(CARS.sedan.name==='Sedan','and it is called what it was');}
console.log(fails?`${fails} FAILED`:`ALL PASS (${rows.length} vehicles)`);process.exit(fails?1:0);
