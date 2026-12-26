// Inside the two car dealerships (owner, 2026-12-24: "we need dealerships, real cars but chage them like gta"): Empire Motorcars in Midtown
// (the supercars, the luxury cars and the classics) and Westgate Motors by the mall (the everyday, the fast and the electric). The cars on the
// floor are the ones he can buy (heroList.js); showroom.js stands them there and sells them. Outsides: tools/city/dealer.py; furniture:
// tools/interiors/showroom.py (sh…). The front is +z. Checked by test-venues.mjs, played by test-dealer.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
import {HERO_CARS} from './heroList.js';import {HERO_GLB} from './heroCatalog.js';
const PI=Math.PI,E=PI/2;
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
export const LOTS={motorcars:'exotic',westgatecars:'motors'};
export const carsAt=venue=>Object.keys(HERO_CARS).filter(k=>HERO_CARS[k].lot===LOTS[venue]&&HERO_GLB[k]);   // one with no model built yet isn't on the floor (2026-12-26: the turntable stood empty)
// where each stands, [x, z, yaw (nose)], in the order of the list: the first on the turntable
export const SPOTS=[[0,1.6,.6,true],[-15.2,5.4,.55],[15.2,5.4,-.55],[-8.1,5.5,.55],[8.1,5.5,-.55],[-15.2,-1.4,.55],[15.2,-1.4,-.55],[-8.1,-1.3,.55],[8.1,-1.3,-.55]];
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,crown:false,...o});
function plan(id,title,c){const H=6.2,low={ch:3.4},fr=(fill,rail,step=1.6)=>({style:'frames',fill,rail,step}),R=[
    r('hall',title,-19.6,-5.2,19.6,9.4,c.floor,c.wall,{lamp:46,lampColor:0xfff4e6,trim:c.trim,door:c.door}),
    r('deal','The sales office',-19.6,-11.8,-11.6,-5.2,'herring',c.wall2,{...low,lamp:18,trim:c.trim,door:c.door,finish:fr(c.wall2,c.rail)}),
    r('lounge',"The clients' lounge",-11.6,-11.8,-2.6,-5.2,'walnut',c.wall3,{...low,lamp:18,lampColor:0xffd9ae,trim:c.trim,door:c.door,finish:fr(c.wall3,c.rail)}),
    r('cor','Staff corridor',-2.6,-11.8,1.2,-5.2,'station',c.wall,{...low,lamp:9,trim:c.trim,door:c.door}),
    r('wc1','Gents',1.2,-11.8,4.4,-5.2,'publictile','#8f9ba1',{...low,lamp:9,trim:c.trim,door:c.door}),r('wc2','Ladies',4.4,-11.8,7.6,-5.2,'publictile','#b9a39b',{...low,lamp:9,trim:c.trim,door:c.door}),
    r('hand','The handover bay',7.6,-11.8,19.6,-5.2,'garage','#c9cccd',{ch:4.4,lamp:26,trim:c.trim,door:c.door})],
  F=new Hall(R),{put,blk,use,art,pot}=kit(F);
  const op=[['D',0,9.4,4.4],['a',-15.6,-5.2,2.2],['a',-7.1,-5.2,2.2],['a',-.7,-5.2,1.6],['d',1.2,-7.6,.95],['a',13.6,-5.2,5],['d',4.4,-10.6,.95]];
  for(const x of [-17.2,-12.4,-7.6,7.6,12.4,17.2])op.push(['w',x,9.4,4.4,.06,5.7]);for(const s of [-19.6,19.6])for(const z of [2.4,6.9])op.push(['w',s,z,3.9,.06,5.7]);op.push(['w',-15.6,-11.8,3,.9,2.9],['w',-7.1,-11.8,3.4,.9,2.9]);
  // the cars: each keeps its floor, with a price stand at its nose
  const list=carsAt(id);SPOTS.forEach(([x,z,yaw,turn],i)=>{const k=list[i];if(!k)return;
    if(turn){put('shTurn',x,z);blk(x,z,4.9,4.9);}else blk(x,z,3.9,5);
    const nx=turn?x:x+Math.sign(x)*-2.55,nz=turn?z+3.35:z+2.2;put('shPlaque',nx,nz,turn?0:Math.sign(x)*-.5);blk(nx,nz,.36,.36);
    use('shcar',HERO_CARS[k].name,x,z,nx+(turn?.9:Math.sign(x)*-.15),nz+(turn?.35:.75),turn?4.4:3.4,turn?4.6:4.6,1.5);F.uses[F.uses.length-1].car=k;});
  for(const [x,z] of SPOTS)F.hang('shHalo',x,z,x?1.42:1.42);
  // the reception between the doorways, the paint and the wheels on the back wall
  put('shDesk',4.2,-3.4);blk(4.2,-3.2,3.9,1.5);use('shdesk','Reception',4.2,-3.4,4.2,-1.9,3.8,1.2,1.4);
  F.set(-3.6,-5.2,'s').p('shSign',0,.09,0,2.0);
  // the sales office: two desks with chairs for him, the wall of paint
  for(const x of [-17.4,-13.6]){put('xDesk',x,-9.2,0);put('xOChair',x,-10.3,0);blk(x,-9.6,1.95,2.1);}for(const x of [-17.4,-13.6]){put('ciWing',x,-7.7,PI);blk(x,-7.6,.95,.95);}
  use('shpaper','The paperwork',-13.6,-9.2,-12.3,-8.1,1.8,.9,1.2);F.set(-19.6,-8.4,'e').p('unPaint2',0,.11,0,1.4);pot(-19.0,-5.9);
  // the clients' lounge: sofas, the engine, coffee, the paint wall
  F.set(-11.6,-8.6,'e').p('fdSofa',0,.55);blk(-10.9,-8.6,1.2,2.9);put('dnCtable',-9.2,-8.6);blk(-9.2,-8.6,1.7,1.1);use('nap','Sofa',-10.9,-8.6,-10.0,-7.1,1.1,2.8,.9);
  F.set(-2.6,-8.7,'w').p('shChips',0,.12);use('shchips','The paint wall',-2.75,-8.7,-3.7,-8.7,.3,3.2,2.4,.3);put('shEngine',-5.4,-10.7);blk(-5.4,-10.7,1.15,.85);pot(-3.2,-5.9);
  F.set(-10.4,-5.2,'n').p('xTV',0,.09,0,1.1);
  // the washrooms
  for(const x of [2.0,3.4])F.toilet(x,-11.8,'s');F.sink(4.4,-7.4,'w');F.towel(1.2,-9.3,'e');for(const x of [5.2,6.7])F.toilet(x,-11.8,'s');F.sink(7.6,-8.0,'w',true);F.towel(4.4,-8.8,'e');
  // the handover bay: the wheel wall, tyres, a bench
  F.set(19.6,-8.6,'w').p('shWheels',0,.21);blk(19.3,-8.6,.6,3.4);use('shwheels','The wheel wall',19.3,-8.6,18.2,-8.6,.5,3.2,2.5);F.set(10.5,-11.8,'s').p('shWheels',0,.21);blk(10.5,-11.5,3.4,.6);F.set(16.2,-11.8,'s').p('shChips',0,.12);blk(16.2,-11.65,3.4,.3);
  for(const [x,z] of [[-18.9,-4.5],[18.9,-4.5],[-3.6,8.6],[3.6,8.6]])pot(x,z);
  const w=walls(R,op);for(const q of w.walls)for(const o of q.open||[])if(o.kind!=='window'&&o.w>2.4)o.h=o.w>4?3.05:2.9;
  return {name:id,title,cell:.25,floors:[{y:0,h:H,rooms:R,walls:w.walls,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost:w.lost,spawn:[0,7.9,0],door:[0,9.3,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,id)};}
export const motorcarsPlan=()=>plan('motorcars','Empire Motorcars',{floor:'calacatta',wall:'#efece6',wall2:'#3b4a45',wall3:'#4a3a30',trim:'#d9d3c7',door:'#4b3120',rail:'#a98a55'});
export const westgatecarsPlan=()=>plan('westgatecars','Westgate Motors',{floor:'epoxylight',wall:'#e9ebec',wall2:'#2f3b4a',wall3:'#5a2a28',trim:'#c9ccce',door:'#26303a',rail:'#8f979d'});
let show=()=>null;export const setShowroom=f=>{show=f;};
