// The Night Shift, the karaoke bar in the old paper company on Press Row (outside: tools/city/lofts.py pr_loft_c; furniture: tools/interiors/karaoke_in.py ns_…; what happens in it:
// karaokeAct.js, the songs karaokeSongs.js). One open room with the stage under a paper moon, three private rooms off a corridor. Front is +z. Checked by test-venues.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,NV='#1c2742',WN='#4a2c1b',GO='#b98f45';
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#2a1b12',crown:false,door:'#2a1b12',...o});
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
const face=(x,z,cx,cz)=>Math.atan2(cx-x,cz-z);
// the three rooms: name, z of the north wall, colour of the walls, the light. Each is 3.4 by 3.7 m: a sofa for eight and room to stand
export const ROOMS=[{id:'k1',name:"The Foreman's Room",z0:3.3,wall:'#203a44',c:0xffa45a},{id:'k2',name:'The Ink Room',z0:-.4,wall:'#2b2348',c:0x9a7cff},{id:'k3',name:'The Proof Room',z0:-4.1,wall:'#4a1f2c',c:0xff6f8f}];
// the screens the words are drawn on: [which, x, height of its middle, z, yaw, width, tilt]
export const KARA={stage:[-6.5,3.9],lift:.18,mic:[-5.75,3.9],sing:[-6.05,3.9],hall:[-6.5,3.9],
  screens:[['main',-7.882,2.62,.5,E,1.56],['main',2.882,2.45,3.05,-E,1.56],...ROOMS.map(q=>[q.id,6.3,1.72,q.z0+3.585,PI,1.56])],prompt:[-4.72,3.9]};
export function karaokePlan(){const H=4.0,low={ch:3.0},main={lamp:26,lampColor:0xffc58e,lights:false,ceilCol:'#17131a',coffer:'#2b1b12',finish:{style:'frames',fill:NV,rail:WN,step:1.6},
    spots:[[-4.6,3.6,3.9,17,5.6,0xffe0b8],[-6.2,3.4,2.6,9,4.6,0xff9a5a],[-6.2,3.4,5.2,9,4.6,0x8f8cff],[-2.0,3.0,1.6,6,4.6,0xffbd78],[-2.0,3.0,4.9,6,4.6,0xffbd78],[1.0,3.0,1.4,6,4.4,0xffbd78],[1.1,3.0,4.4,6,4.4,0xffbd78],[-5.6,2.9,-1.4,8,4.8,0xffbd78],[-3.6,2.9,-1.4,8,4.8,0xffbd78],[1.0,2.9,6.0,6,4.2,0xffd0a0]]};
  const R=[r('main','The Night Shift',-8,-2.5,3,7,'walnut',NV,main),r('hall','The corridor',3,-4.1,4.6,7,'plumcarpet','#2a2030',{...low,lamp:8,lampColor:0xffb27a,ceilCol:'#1a1518'}),
    ...ROOMS.map(q=>r(q.id,q.name,4.6,q.z0,8,q.z0+3.7,'plumcarpet',q.wall,{...low,lamp:11,lampColor:q.c,lights:false,ceilCol:'#151218',spots:[[6.3,2.6,q.z0+1.4,7,4,q.c],[6.3,2.5,q.z0+2.9,6,3.6,0xffd2a8]]})),
    r('kit','The kitchen',-8,-7,-2.4,-2.5,'publictile','#d9ddd6',{...low,lamp:14}),r('wc1','Gents',-2.4,-7,.3,-2.5,'publictile','#2c3a44',{...low,lamp:9}),r('wc2','Ladies',.3,-7,3,-2.5,'publictile','#5b2c40',{...low,lamp:9}),r('store','The paper store',3,-7,8,-4.1,'station','#55534e',{...low,lamp:9})],
  F=new Hall(R),{put,blk,use,art,pot}=kit(F),op=[['D',.6,7,1.9],['a',3,-1.4,1.5],['d',-2.95,-2.5,.95],['d',-1.05,-2.5,.95],['d',1.65,-2.5,.95],['d',3.8,-4.1,.95],...ROOMS.map(q=>['d',4.6,q.z0+3.0,.95]),['w',-3.6,7,2.6,.9,3.1],['w',-6.6,7,2.0,.9,3.1],['w',3.8,7,.9,.9,2.7]];
  // the stage in the middle of the west wall, the moon behind it, a screen either end, the singer's own at the edge
  F.set(-8,3.9,'e').p('nsMoon',0,.215);put('nsStage',-6.72,3.9,E);blk(-7.75,3.9,.5,4.6);put('nsMic',KARA.mic[0],KARA.mic[1]+.32,E,KARA.lift);put('nsPrompt',KARA.prompt[0]+.3,3.9,-E);blk(-4.42,3.9,.5,.9);use('nsstage','The stage',-6.2,3.9,-4.9,2.6,2.2,3.4,1.2);
  F.set(-8,.5,'e').p('nsTv',0,.066,0,2.155);F.set(3,3.05,'w').p('nsTv',0,.066,0,1.985);
  for(const z of [2.2,3.9,5.6])F.hang('nsCan',-3.7,z,.67,-E);
  // the host's desk by the stage steps, the time cards of who is on tonight, the neon over the way in
  put('nsKj',-3.55,6.1,PI);blk(-3.55,6.1,2.0,.8);use('nskj','The song book',-3.55,6.1,-3.55,5.0,1.9,.7,1.3);F.set(3,5.55,'w').p('nsCards',0,.036,0,.75);use('nscards','Tonight’s cards',2.9,5.55,1.9,5.55,.3,1.5,2.1);
  // the bar along the back
  put('nsBar',-5.45,-1.05,0);blk(-5.45,-1.05,4.5,.78);F.set(-5.45,-2.5,'s').p('pwBackbar',0,.3,0,0,{w:4.2});blk(-5.45,-2.2,4.3,.5);use('nsbar','The bar',-5.45,-1.05,-3.5,-.1,4.4,.8,1.5);
  for(const x of [-6.6,-5.8,-5.0,-4.2]){put('nlStool',x,-.22,PI);blk(x,-.22,.44,.44);}for(const x of [-6.9,-5.45,-4.0])F.hang('pwLamp',x,-1.0,1.35);F.set(-.02,-2.5,'s').p('nsSign',0,.04,0,2.45,{w:1.9});
  // tables turned to the stage, two booths along the corridor wall
  const seat=(x,z,a)=>{put('nlChair',x,z,a);blk(x,z,.86,.86);},group=(x,z,A)=>{put('nlTable',x,z);blk(x,z,.56,.56);for(const a of A){const sx=x+1.02*Math.sin(a),sz=z+1.02*Math.cos(a);seat(sx,sz,face(sx,sz,-6.4,3.9));}};
  group(-1.9,1.35,[-.2,1.75,2.9]);group(-1.8,4.35,[0,1.57,3.0]);group(.55,2.9,[.2,1.75]);use('nsseat','A table by the stage',-1.8,4.35,-3.0,4.4,.9,.9,1.0);
  for(const z of [.95]){F.set(3,z,'w').p('pwBooth',0,.72);blk(2.22,z,1.48,2.44);F.hang('pwLamp',2.2,z,1.75);}use('nsseat','A booth',2.2,.95,.95,.35,1.4,2.4,1.3);pot(-.75,6.5);pot(2.3,6.35);
  art('jkArt2',-1.45,7,'n',1.75);
  // the private rooms: the sofa round its table, the screen across from it, felt on the walls
  for(const q of ROOMS){const z=q.z0;put('nsU',6.3,z+.9);blk(6.3,z+.38,3.2,.7);blk(5.05,z+.9,.7,1.72);blk(7.55,z+.9,.7,1.72);put('nsTable',6.3,z+1.35);blk(6.3,z+1.35,1.1,.65);use('nsroom',q.name,6.3,z+1.35,6.3,z+2.3,1.0,.6,1.0);
    F.set(6.3,z+3.7,'n').p('nsTv',0,.066,0,1.255);F.set(8,z+2.75,'w').p('nsPanel',0,.038,0,.55);F.set(6.3,z,'s').p('nsPanel',-.62,.038,0,.98,{w:.9});F.set(6.3,z,'s').p('nsPanel',.62,.038,0,.98,{w:.9});}
  for(const [k,z] of [['jkArt1',5.1],['jkArt3',1.45],['jkArt2',-2.3]])art(k,3,z,'e',1.6);
  // behind: the kitchen, the washrooms, the paper store
  F.kitchen(-5.2,-7,'s','fhsdbcb',{style:'k'});F.toilet(-1.75,-7,'s');F.toilet(-.4,-7,'s');F.sink(-2.4,-4.6,'e',true);F.towel(.3,-4.6,'w');F.toilet(.95,-7,'s');F.toilet(2.3,-7,'s');F.sink(3,-4.6,'w',true);F.towel(.3,-4.6,'e');
  put('nlCrates',6.9,-6.3);blk(6.9,-6.3,1.6,1.1);
  const {walls:w,lost}=walls(R,op),plan={name:'karaoke',title:'The Night Shift',cell:.25,floors:[{y:0,h:H,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost,spawn:[.6,5.9,PI],door:[.6,6.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,plan)};return plan;}
let show=()=>null;export const setKaraoke=f=>{show=f;};
