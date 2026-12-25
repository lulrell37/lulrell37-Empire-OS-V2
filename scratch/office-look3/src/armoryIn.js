// Inside Empire Arms (owner, 2026-12-22: "Gun store + range"): the shop, the airlock with its two doors and the four-lane range behind the glass.
// The guns on the walls and in the cases are the game's own models, put there by armory.js. Outside: tools/city/armsstore.py; furniture:
// tools/interiors/armory.py (ea…). The front is +z. Checked by test-venues.mjs, played by test-armory.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2;
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
// a wall is three pegs (heights from the floor), a case four places
export const PEGS=[1.98,1.45,.92],WALLS=[[-8.7,['g_longview','g_ranger','g_porter']],[-5.5,['g_ranger','g_wasp','g_longview']],[-2.3,['m_bat','m_crowbar','m_torch']]],WALL_Z=-4.4;
export const CASES=[[-7.4,['g_vesper','g_stagg','g_sheriff','g_vesper']],[-5.1,['g_stagg','g_vesper','g_stagg','g_sheriff']],[-2.8,['t_smoke','t_smoke','t_flash','t_flash']]],CASE_Z=-1.7;
// the range: four lanes along x, he stands at BAY_X+.75, the paper hangs between NEAR and the trap
export const LANES=[-9.925,-8.375,-6.825,-5.275],BAY_X=3.2,STAND_X=3.55,TRAP_X=-10.6,PAPER_Y=1.52,RAIL_Y=2.42;
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,crown:false,...o});
export function armsPlan(){const R=[
    r('shop','Empire Arms',-10.6,-4.4,10.6,9,'walnut','#4a443c',{ch:4.2,lamp:34,lampColor:0xffe6c4,trim:'#26221e',door:'#3a2719'}),
    r('range','The range',-10.6,-10.8,6.9,-4.4,'sealed','#6d7376',{ch:3.4,lamp:26,lampColor:0xf2f6ff,trim:'#2a2d30',door:'#2a2d30'}),
    r('lock','The airlock',6.9,-10.8,10.6,-4.4,'garage','#6d7376',{ch:3.0,lamp:10,trim:'#2a2d30',door:'#2a2d30'})],
  F=new Hall(R),{put,blk,use,pot}=kit(F),op=[['D',0,9,3],['w',-7.3,9,3.6,1,3.5],['w',7.3,9,3.6,1,3.5],['d',8.8,-4.4,1],['d',6.9,-7.6,1],['w',5.1,-4.4,2.4,1,2.5]];
  // the gun walls behind the counter, each gun its own thing to tap; the cases in front of them
  for(const [x,L] of WALLS){F.set(x,WALL_Z,'s').p('eaWall',0,.17);blk(x,WALL_Z+.17,3,.34);L.forEach((id,i)=>{use('eagun',id,x,WALL_Z+.14,x,-.75,1.25,.3,PEGS[i]+.16,PEGS[i]-.2);F.uses[F.uses.length-1].item=id;});}
  for(const [x,L] of CASES){put('eaCase',x,CASE_Z);blk(x,CASE_Z,2.22,.66);L.forEach((id,i)=>{const gx=x-.78+i*.52;use('eagun',id,gx,CASE_Z,gx,-.75,.46,.6,1.02,.64);F.uses[F.uses.length-1].item=id;});}
  put('eaCase',-.5,CASE_Z);blk(-.5,CASE_Z,2.22,.66);use('eadesk','Till',-.5,CASE_Z,-.5,-.75,2.1,.62,1.35,1.0);
  F.set(-5.5,WALL_Z,'s').p('eaWord',0,.05,0,3.1);
  // rounds down the west side, gear and the bench down the east
  for(const z of [2.2,4.6]){F.set(-10.6,z,'e').p('eaAmmo',0,.23);blk(-10.35,z,.5,2.1);use('eaammo','The rounds',-10.4,z,-9.3,z,.5,2,2.1);}
  for(const z of [-.9,1.5]){F.set(10.6,z,'w').p('eaGear',0,.25);blk(10.33,z,.54,1.95);use('eagear','The gear rack',10.35,z,9.3,z,.5,1.9,2.1);}
  F.set(10.6,5.0,'w').p('eaBench',0,.38);blk(10.2,5.0,.8,2.1);use('eabench',"The gunsmith's bench",10.2,5.0,9.0,5.0,.8,2,1.6);
  // somewhere to wait by the glass, a rug, green in the corners
  put('ciWing',4.0,-1.9,PI*.94);blk(4.0,-1.9,.9,.9);put('ciWing',6.1,-1.9,PI*1.06);blk(6.1,-1.9,.9,.9);put('dnCtable',5.05,-1.0);blk(5.05,-1.0,1.0,.7);
  pot(-9.9,8.2);pot(9.9,8.2);pot(2.4,8.4);
  // the range: a bay a lane, the track, the trap
  LANES.forEach((z,i)=>{put('eaBay',BAY_X,z,E);for(const s of [-1,1])blk(BAY_X-.15,z+s*.74,1.9,.08);blk(BAY_X-.88,z,.36,1.45);use('ealane','Lane '+(i+1),BAY_X-.8,z,STAND_X,z,.5,1.3,1.4,.6);F.uses[F.uses.length-1].lane=i;});
  put('eaRail',-3.6,-7.6,0,RAIL_Y);F.set(TRAP_X,-7.572,'e').p('eaTrap',0,1.05,0,0,{w:6.18});blk(-9.52,-7.6,2.16,6.4);
  F.set(10.6,-8.4,'w').p('eaGear',0,.25);blk(10.33,-8.4,.54,1.95);use('eagear','Ears and eyes',10.35,-8.4,9.3,-8.4,.5,1.9,2.1);
  const w=walls(R,op);for(const q of w.walls)for(const o of q.open||[])if(o.kind!=='window'&&o.w>2.4)o.h=2.7;
  return {name:'arms',title:'Empire Arms',cell:.25,floors:[{y:0,h:4.2,rooms:R,walls:w.walls,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost:w.lost,spawn:[0,7.4,0],door:[0,8.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z)};}
let show=()=>null;export const setArmory=f=>{show=f;};
