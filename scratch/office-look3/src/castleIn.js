// Inside Castle Doom: the throne hall, the war room, the armoury with its forge, the banquet hall and kitchen below; the library, the laboratory with the time
// platform, Doom's own rooms and two guest rooms above. Outside: castle.js + tools/city/castle.py; furniture: tools/interiors/castle_in.py (cx…).
// The front is +z. Checked by test-castle.mjs. What happens here: doomPlay.js.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,X=18.4,Z=14.4;
// thick stone: what stands against a wall stands further out than in a house
class StoneFloor extends ClubFloor{off(x,z,f){const [u,v]=super.off(x,z,f),k=q=>Math.abs(q)>.1?q*.26/.13:q*.145/.075;return [x+k(u-x),z+k(v-z)];}
  over_(k,x,z,d,fit){(this.over||(this.over=[])).push({key:k,x,z,y:-d,yaw:0,fit});}}   // a lamp under the ceiling: its lowest point d metres down
export const CASTLE_H=[7.4,5.0],CASTLE_Y=[0,8.0];
const ST={trim:'#5d5a53',crown:false,door:'#2b1a10'},stone=(h,tint='#b9b5aa')=>({style:'tile',mat:'castle',tile:3.2,y1:h,tint});
export function castlePlan(){const [H,HU]=CASTLE_H,r=(id,name,x0,z0,x1,z1,floor,e={})=>({id,name,x0,z0,x1,z1,floor,wall:'#8f8b81',...ST,...e});
  // ============================================================ the ground floor
  const s0=o=>({...o,finish:stone(H)}),wood=(o={})=>({...o,wall:'#4a3a2c',finish:{style:'frames',fill:'#33241a',rail:'#22160f',step:1.7}}),
   g=[r('throne','The throne hall',-8,-Z,8,Z,'castleflags',s0({lamp:34,lampColor:0xffc98a,band:{floor:'blackmarble',w:.5,in:.7}})),r('war','The war room',-X,1,-8,Z,'castleflags',s0({lamp:26,lampColor:0xffcf9a})),
     r('arms','The armoury',-X,-Z,-8,1,'castleflags',s0({lamp:24,lampColor:0xffb27a})),r('feast','The banquet hall',8,0,X,Z,'walnut',s0({lamp:30,lampColor:0xffcf9a})),r('stair','The great stair',8,-Z,11.6,0,'castleflags',s0({lamp:14,lampColor:0xffcf9a})),
     r('kit','The kitchens',11.6,-Z,X,-5,'publictile',{lamp:18,finish:stone(H,'#cfcabd')}),r('wc','Washroom',11.6,-5,X,0,'publictile',{lamp:12,finish:stone(H,'#cfcabd')})],
   go=[['D',0,Z,2.6],['a',-8,7.4,3.2],['a',8,7.4,3.2],['d',-8,-7,1.5],['a',-13.2,1,2.4],['a',8,-1.0,1.5],['d',9.0,0,1.1],['d',14.6,-5,1.0],['d',11.6,-.9,1.0]];
  const st={x:10.45,z:-1.75,dir:'n',w:1.8,to:1,steps:44,run:.25,rail:'l',tread:'floor:castleflags'},v0=st.z-11-.05,v1=st.z-1.15,vx=9.5;
  for(const z of [4.2,10.6])go.push(['w',-X,z,1.7,1.2,5.2],['w',X,z,1.7,1.2,5.2]);for(const z of [-10.8,-5])go.push(['w',-X,z,1.7,2.4,5.4]);for(const x of [-13.2,13.2])for(const q of [-2.6,2.6])go.push(['w',x+q,Z,1.8,1.2,5.4]);for(const q of [-4.6,4.6])go.push(['w',q,Z,1.8,1.2,5.6]);for(const q of [-5,5])go.push(['w',q,-Z,1.8,1.6,5.8]);go.push(['w',15,-Z,1.6,1.4,4.2],['w',X,-9.6,1.6,1.4,4.2]);
  const G=new StoneFloor(g);{const {put,blk,use,art,pot}=kit(G),round=(k,x,z,h,y=0)=>{put(k,x,z,y);blk(x,z,h,h);};
    // the throne hall: two rows of piers, the aisle, fires, his banners
    for(const x of [-5.2,5.2])for(const z of [-8.4,-1.6,4.4,10.8])round('cxColumn',x,z,1.35);
    put('cxThrone',0,-11.35);blk(0,-11.6,7.5,5.4);use('dmthrone','The throne',0,-12.2,0,-7.6,2,2.2,4.6,.6);
    for(const [x,z] of [[-3.4,-7.2],[3.4,-7.2],[-2.6,12.6],[2.6,12.6]])round('cxBrazier',x,z,1.05);
    for(const z of [-3.2,-.2,2.8,5.8,8.8])put('cxAisle',0,z);
    for(const x of [-6.2,-2.9,2.9,6.2])G.set(x,-Z,'s').p('cxBanner',0,.12,0,1.4);for(const z of [-10.6,-3.4])G.set(8,z,'w').p('cxBanner',0,.12,0,1.4);for(const z of [-11.4,-2.6,3.6,12.4])G.set(-8,z,'e').p('cxBanner',0,.12,0,1.4);for(const z of [3.6,12.4])G.set(8,z,'w').p('cxBanner',0,.12,0,1.4);
    for(const z of [-4.6,1.8,8])G.over_('cxChand',0,z,3.5);
    for(const [k,x,z,a] of [['statue',-6.0,-12.4,0],['statue',6.0,-12.4,0]]){put(k,x,z,a,0,{h:3.2});blk(x,z,1.3,1.3);}
    // the war room: Latveria on the table, the board of missions, his chair, maps
    put('cxWarmap',-13.2,7.4);blk(-13.2,7.4,3.5,2.3);use('dmmap','The war table',-13.2,7.4,-13.2,9.3,3.4,2.2,1.5);G.over_('cxChand',-13.2,7.4,3.7);
    G.set(-13.2,1,'s');put('cxMission',-16.4,1.32);blk(-16.4,1.3,2.5,.5);use('dmboard','The mission board',-16.4,1.35,-16.4,2.7,2.4,.4,2.5,.6);
    put('cxChair',-13.2,4.9,0);blk(-13.2,4.8,.9,.9);for(const [x,z,a] of [[-15.9,7.4,E],[-10.5,7.4,-E]]){put('cxChair',x,z,a);blk(x,z,.9,.9);}
    G.set(-X,7.4,'e').p('cxBanner',0,.12,0,1.6);round('cxBrazier',-17.4,13.4,1.05);round('cxBrazier',-9.0,13.4,1.05);for(const x of [-10.4])G.set(x,1,'s').p('cxBanner',0,.12,0,1.4);
    // the armoury: forge, anvil, racks, five harnesses on their stands
    put('cxForge',-13.6,-13.0);blk(-13.6,-13.2,4.4,2.2);use('dmforge','The forge',-13.6,-13.2,-13.6,-11.0,3.2,1.8,2.6);put('cxAnvil',-11.0,-10.6,-.3);blk(-10.8,-10.5,1.7,1.0);use('dmanvil','The anvil',-11,-10.6,-11.1,-9.3,.8,.6,1.2);
    for(const z of [-9.4,-2.0]){G.set(-X,z,'e').p('cxArms',0,.2);blk(-X+.35,z,.75,2.8);}use('dmarms','The weapon rack',-X+.3,-2.0,-16.7,-2.0,.6,2.6,2.6);
    [['Cross',-8.62,-3.6],['Iron',-8.62,-1.9],['Ash',-8.62,-.2],['Bell',-8.62,-9.4],['Crown',-8.62,-11.2]].forEach(([k,x,z])=>{put('cxStand'+k,x,z,-E);blk(x,z,.62,.72);});use('dmarmour','Armour on its stands',-8.62,-1.9,-9.9,-1.9,.7,4.2,2);
    round('cxBrazier',-15.2,-.1+-.2,1.05);G.over_('cxChand',-13.6,-6.4,3.7);
    // the banquet hall: the state table, the great fire
    put('cxFeast',12.6,8.6,E);blk(12.6,8.6,1.7,6.2);use('dmfeast','A place at the table',12.6,8.6,10.8,8.6,1.5,5.8,1.1);for(const q of [-1,1])for(const z of [6.9,10.3]){put('cxBench',12.6+q*1.12,z,E);}blk(12.6,8.6,2.8,6.0);
    put('cxChair',12.6,4.7,0);blk(12.6,4.6,.9,.9);put('cxChair',12.6,12.5,PI);blk(12.6,12.6,.9,.9);G.set(X,7.4,'w').p('cxFire',0,.56);blk(X-.75,7.4,1.7,4.2);use('dmfire','The great fire',X-.6,7.4,16.0,7.4,1.2,3.8,2.4);
    for(const z of [6.4,10.8])G.over_('cxChand',12.6,z,3.6);G.set(12.4,0,'s').p('cxBanner',0,.12,0,1.4);G.set(15.4,0,'s').p('hsServe',0,.6,0,0,{w:3.0});blk(15.4,.65,3.1,1.1);
    // kitchen, washroom
    G.kitchen(14.94,-Z,'s','pfbschdop',{style:'k'});put('mkIsland',14.4,-9.6);blk(14.4,-9.6,3.1,1.2);
    for(const z of [-3.9,-2.3])G.toilet(X,z,'w');G.sink(15.6,0,'n',true);G.sink(13.4,0,'n',true);G.towel(X,-.8,'w');G.tub(16.4,-5,'s');
    G.set(8,-8.4,'e').p('cxBanner',0,.12,0,1.4);}
  // ============================================================ upstairs
  const u0=o=>({...o,finish:stone(HU)}),dk=(floor,o)=>[floor,{...wood({lampColor:0xffcf9a,...o})}],UP={g:'up',finish:stone(HU)},
   u=[r('gal','The long gallery',-X,-1.6,X,1.6,'walnut',{...UP,lamp:20,lampColor:0xffcf9a}),r('la','The landing',8,-Z,vx,-1.6,'walnut',{...UP,lamp:10,lampColor:0xffcf9a}),r('lb','The landing',vx,-Z,11.6,v0,'walnut',{...UP,lamp:false}),r('lc','The landing',vx,v1,11.6,-1.6,'walnut',{...UP,lamp:false}),r('sv','Stair',vx,v0,11.6,v1,'walnut',{...UP,void:'up',lamp:false}),
     r('lib','The library',-X,1.6,-3,Z,...dk('walnut',{lamp:28})),r('doom',"Doom's chamber",-3,1.6,9,Z,...dk('walnut',{lamp:22})),r('dbath',"Doom's bath",9,8.6,X,Z,'blackmarble',u0({lamp:14})),r('g1','Your chamber',9,1.6,X,8.6,...dk('walnut',{lamp:18})),
     r('lab','The laboratory',-X,-Z,0,-1.6,'labdark',u0({lamp:26,lampColor:0xc6ffe0})),r('chess','The chess room',0,-Z,8,-1.6,...dk('walnut',{lamp:18})),r('g2','A guest chamber',11.6,-Z,X,-5.4,...dk('walnut',{lamp:16})),r('b2','Bathroom',11.6,-5.4,X,-1.6,'publictile',{lamp:10,finish:stone(HU,'#cfcabd')})],
   uo=[['a',-10.4,1.6,2.2],['d',3,1.6,1.3],['d',12.6,1.6,1.1],['d',9,11.4,1.0],['a',-9.2,-1.6,2.4],['d',4,-1.6,1.3],['d',11.6,-13.4,1.0],['d',14.8,-1.6,1.0]];
  for(const x of [-15.4,-10.7,-6,0,6,])uo.push(['w',x,Z,1.7,.9,3.7]);for(const z of [5.2,10.6])uo.push(['w',-X,z,1.7,.9,3.7]);uo.push(['w',-X,0,1.4,.9,3.4],['w',X,0,1.4,.9,3.4],['w',X,5.2,1.6,.9,3.6],['w',13.8,Z,1.5,1.4,3.4]);for(const z of [-5,-11])uo.push(['w',-X,z,1.7,1.2,3.7]);for(const x of [-14,-4.6,4,15])uo.push(['w',x,-Z,1.7,1.0,3.6]);uo.push(['w',X,-9.8,1.5,.9,3.5]);
  const F=new StoneFloor(u);{const {put,blk,use,art,pot}=kit(F);
    // the library: books on every wall, his desk before the window, two chairs at a small fire
    for(const [x,z,f] of [[-16.6,1.6,'s'],[-13.4,1.6,'s'],[-7.2,1.6,'s'],[-3,4.4,'w'],[-3,7.6,'w'],[-3,10.8,'w']]){F.set(x,z,f).p('cxBooks',0,.28);if(f==='s')blk(x,z+.3,3.2,.7);else blk(x-.3,z,.7,3.2);}
    use('dmbooks','The library shelves',-7.2,1.9,-7.2,3.1,3,.5,3);put('cxDesk',-10.7,11.6,PI);blk(-10.7,11.6,2.6,1.25);put('cxChair',-10.7,13.0,PI);blk(-10.7,13.1,.9,.9);use('dmdesk',"Doom's desk",-10.7,11.6,-10.7,10.0,2.5,1.1,1.4);
    put('unGlobe',-16.8,8.0);blk(-16.8,8,1.05,1.05);put('ciRug',-10.7,6.8);for(const [x,a] of [[-12.4,.9],[-9.0,-.9]]){put('ciWing',x,6.6,a);blk(x,6.6,.95,.95);}use('dmlesson','A chair by the books',-12.4,6.6,-12.2,7.8,.9,.9,1.2);put('cxBrazier',-10.7,5.0);blk(-10.7,5,1.05,1.05);F.over_('cxChand',-10.7,8.4,3.5,{h:2.0});
    // the laboratory: the time platform, benches, instruments, the holographic globe
    put('cxPlatform',-5.4,-8.6);blk(-5.2,-8.7,5.6,4.6);use('dmtime','The time platform',-5.4,-8.6,-5.4,-5.6,3.6,3.4,2.9);
    for(const [,x,z,a] of [['',-14.4,-10.6,0],['',-14.4,-7.4,0]]){put('cxLab',x,z,a);blk(x,z,2.6,1.1);}use('dmlab','The bench',-14.4,-7.4,-14.4,-6.1,2.4,.9,1.5);
    for(const x of [-16.6,-11.4]){F.set(x,-Z,'s').p('cxWard',0,.34);blk(x,-Z+.45,1.9,.8);}F.set(0,-5.2,'w').p('cxBooks',0,.28);blk(-.3,-5.2,.7,3.2);
    // the chess room
    put('ciRug',4,-8);put('cxCtable',4,-8);put('cxBoard',4,-8,0,.72);blk(4,-8,.9,.9);put('cxChair',4,-7.15,PI);blk(4,-7.1,.9,.9);put('cxChair',4,-8.85,0);blk(4,-8.9,.9,.9);use('dmchess','The chess table',4,-8,5.3,-8,1.1,1.1,1);
    F.set(0,-10.6,'e').p('cxBooks',0,.28);blk(.3,-10.6,.7,3.2);F.set(8,-8,'w').p('cxBanner',0,.12,0,.15,{h:4.6});F.over_('cxChand',4,-8,3.5,{h:2.0});for(const x of [1.0,7.0]){put('cxBrazier',x,-13.4);blk(x,-13.4,1.05,1.05);}
    // Doom's chamber and bath
    put('cxBed',6.9,8.2,-E);blk(6.9,8.2,3.2,3.2);use('dmbed',"Doom's bed",6.9,8.2,4.4,8.2,2.8,2.8,1.4);put('ciRug',2.6,8.2);put('cxStandCrown',-2.2,12.9,E*.7);blk(-2.2,12.9,.8,.8);F.set(-3,5.2,'e').p('cxWard',0,.34);blk(-2.6,5.2,.9,1.9);F.set(-3,9,'e').p('cxBanner',0,.12,0,.15,{h:4.6});put('cxChair',1.4,12.6,PI);blk(1.4,12.7,.9,.9);put('cxBrazier',7.9,2.9);blk(7.9,2.9,1.05,1.05);F.over_('cxChand',2.2,8.2,3.5,{h:2.0});
    F.tub(15.2,Z,'n');F.toilet(X,10.2,'w');F.sink(11.4,8.6,'s',true);F.sink(13.4,8.6,'s',true);F.towel(9,13.4,'e');F.shower(10.2,Z,'n');
    // his guest rooms
    const bed=(x,z,f)=>{const s=F.set(x,z,f);s.p('bedK',0,1.38);s.b(-1.25,0,1.25,2.62);for(const q of [-1,1]){s.p('night',q*1.6,.32);s.p('alamp',q*1.6,.3,0,.58);s.b(q*1.3,0,q*1.9,.6);}return s;};
    {const s=bed(9,5.6,'e');s.use('sleep','Your bed in the castle',0,1.1,1.6,1.9,[-1.2,0,1.2,2.5],0,1);}F.set(X,3.0,'w').p('cxWard',0,.34);blk(X-.5,3.0,.9,1.9);put('cxChair',15.8,5.4,-E);blk(15.8,5.4,.9,.9);put('ciRug',13.8,5.4);F.set(16,8.6,'n').p('cxBanner',0,.12,0,.15,{h:4.6});
    bed(X,-9.6,'w');put('cxChair',13.0,-7.4,.6);blk(13,-7.4,.9,.9);F.toilet(X,-3.6,'w');F.sink(12.6,-5.4,'s',true);F.shower(17.2,-5.4,'s');
    // the long gallery: harnesses, pictures of the country, benches
    for(const [k,x] of [['Iron',-16.6],['Bell',-13.2],['Ash',-4.6],['Cross',6.2]]){put('cxStand'+k,x,k==='Cross'||k==='Bell'?-1.15:1.15,k==='Cross'||k==='Bell'?0:PI);blk(x,k==='Cross'||k==='Bell'?-1.12:1.12,.72,.66);}
    for(const [i,x] of [[1,-2],[2,.6],[3,16.4]])art('unPaint'+i,x,i===2?-1.6:1.6,i===2?'s':'n',1.4);use('dmview','The long gallery',16.9,0,15.8,0,.6,1.6,2);}
  const mk=(R,op,Fl,h,y,s=[])=>{const {walls:w,lost}=walls(R,op);for(const q of w){if(q.t)q.t=q.ext?.5:.26;for(const k of q.open||[]){if(k.kind==='arch')k.h=y?3.4:4.6;if(k.kind==='door')k.h=y?2.5:k.w>2?4.2:2.9;}}return [{y,h,rooms:R,walls:w,stairs:s,items:Fl.items,over:Fl.over||[],blocks:Fl.blocks,uses:Fl.uses,rods:[]},lost];};
  const [f0,l0]=mk(g,go,G,H,0,[st]),[f1,l1]=mk(u,uo,F,HU,CASTLE_Y[1]);
  return {cell:.25,floors:[f0,f1],lost:[...l0,...l1],name:'castle',title:'Castle Doom',spawn:[0,13,0],door:[0,Z-.1,0,0,-1.0],rail:'#4b4a46',bed:[10.2,5.6,1,1.7,1.9,[2.4,2.6,1]],
    spots:{doom:[0,-8.1,0,0],doomThrone:[0,-11.6,0,0],doomWar:[-13.2,4.94,0,0],doomForge:[-13.6,-10.6,0,0],doomLib:[-10.7,12.96,1,PI],doomLab:[-2.0,-6.2,1,-E],doomChess:[4,-8.82,1,0],doomFeast:[12.6,4.74,0,0]}};}
