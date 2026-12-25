// Afterglow, the nightclub downtown, inside (owner, 2026-12-25: "seperate the club and the strip club … take out the dance floor and put it in the
// regular club"; "look up real examples … dont just guess"). Laid out like the real big rooms: in past the desk, through a mirrored tunnel, and out under
// a ring of light over an oval floor, booths on lit steps round it, a balcony on three sides whose face is a line of light, the sunset lounge
// upstairs. Outside: tools/city/night.py nt_glow; furniture: tools/interiors/glow_in.py (ag…); what happens in it: glowAct.js. The front is +z.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';import {dress} from './dress.js';
const PI=Math.PI,E=PI/2,BR='#8a5a38',K='#141118';
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#17141a',crown:false,door:'#1c181c',ceilCol:'#0b090d',...o});
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
const face=(x,z,cx,cz)=>Math.atan2(cx-x,cz-z);
export const GLOWIN={floor:[0,-1.4,4.7,3.7],portal:[0,-8.8,.85,3.36],stage:.85,halo:5.2,well:[-10.5,-9,10.5,3.2],up:4.0,top:7.9};
export function glowPlan(){const H=3.7,U=4.0,HU=3.9,W=GLOWIN.well,fr=(fill,rail,s=1.5)=>({style:'frames',fill,rail,step:s}),dark=fr('#17131c',BR,1.8);
  const g=[r('foy','The way in',-7,9.4,7,13,'clubmarble','#241826',{lamp:22,lampColor:0xffb98a,finish:fr('#241826',BR)}),r('tun','The tunnel',-1.9,6,1.9,9.4,'clubmarble',K,{lamp:5,lampColor:0xff9a80}),
      r('coat','Coat check',-7,6,-1.9,9.4,'walnut','#221a20',{lamp:9,lampColor:0xffc9a0}),r('mir','The mirror room',1.9,6,7,9.4,'clubmarble','#2a1424',{lamp:9,lampColor:0xff9ab8}),
      r('wc1','Gents',-17,6,-12,13,'publictile','#233036',{lamp:12}),r('wc2','Ladies',-12,6,-7,13,'publictile','#4a2434',{lamp:12}),r('sec','Security',7,6,11,13,'station','#2b2f36',{lamp:12}),r('first','The quiet room',11,6,17,13,'walnut','#2b2230',{lamp:13,lampColor:0xffc9a0,finish:fr('#2b2230',BR)}),
      r('main','Afterglow',-17,-9,14.9,6,'clubmarble',K,{g:'m',well:W,lights:false,lamp:46,lampColor:0xff9a90,wash:{i:34,c:['#ff7a3a','#ff3f8a']},spots:[
        // the floor: a ring of coloured lamps over the dancers, warm from the front so faces read, and one on the decks
        [0,5.4,2.6,30,8.5,0xffc8a0],[-3.4,5.4,1.6,20,7.5,0xff6ea0],[3.4,5.4,1.6,20,7.5,0x8f8cff],[-3.6,5.4,-2.6,17,7,0x7a7cff],[3.6,5.4,-2.6,17,7,0xff8a5a],[0,5.2,-6.2,13,6,0xffd2a8],
        // the tables and the bar: a low warm pool on each
        ...[-13.5,-11.5].flatMap(x=>[-5,-1.6,1.8].map(z=>[x,3.2,z,6,5,0xffb27a])),...[9.5,12.6].flatMap(x=>[-5.6,-1.6,2.4].map(z=>[x,3.2,z,7,5.4,0xffa878]))],finish:dark}),r('st','Afterglow',14.9,-9,17,6,'clubmarble',K,{g:'m',lamp:7,lampColor:0xff9a90,finish:dark}),
      r('kit','The kitchen',-17,-13,-9.4,-9,'publictile','#d9ddd6',{lamp:14,ceilCol:'#e8e8e4'}),r('green','The green room',-9.4,-13,-1.4,-9,'plumcarpet','#2d2338',{lamp:14,lampColor:0xffc9a0}),r('off','The office',-1.4,-13,6,-9,'walnut','#252a30',{lamp:14,lampColor:0xffd9b0}),r('load','The loading bay',6,-13,17,-9,'sealed','#4c4f52',{lamp:16})],
    F=new Hall(g),{put,blk,use,wall,pot}=kit(F),T=W;
  // in off the street: the desk, the rope, the name on the wall, then the arches
  put('agDesk',-4.4,10.4,0);blk(-4.4,10.4,2.75,.8);use('agdesk','The way-in desk',-4.4,10.4,-4.4,11.6,2.6,.7,1.3);put('nlRope',2.0,11.4,E);blk(2.0,11.4,.4,1.3);F.set(7,11.2,'w').p('agSign',0,.10,0,.95);F.set(-7,12.0,'e').p('agScale',0,.09,0,0,{w:1.7});pot(6.4,12.3);pot(-6.4,9.95);
  for(let i=0;i<5;i++)put('agTunnel',0,6.35+i*.68);
  F.set(-4.4,6,'s').p('nlCoat',0,.34);blk(-4.4,6.4,4.6,.75);put('nlTill',-6.3,8.0,E);blk(-6.3,8,.8,2.0);use('agcoat','Coat check',-6.3,8,-5.2,8.2,.7,1.9,1.4);
  F.set(4.45,6,'s').p('agScale',0,.09);F.set(7,7.7,'w').p('agSign',0,.10,0,.9,{w:2.2});use('agmirror','The mirror wall',4.45,6.1,4.45,7.6,2.9,.2,2.6,.1);put('nlPouf',2.6,8.8);blk(2.6,8.8,.5,.5);
  for(const x of [-16.2,-14.8,-13.4])F.toilet(x+.1,13,'n');F.sink(-17,9.6,'e',true);F.sink(-17,8.0,'e',true);F.towel(-12,10.5,'w');for(const x of [-11.2,-9.8,-8.4])F.toilet(x+.1,13,'n');F.sink(-7,9.6,'w',true);F.sink(-7,8.0,'w',true);F.towel(-12,10.4,'e');
  F.desk(9,13,'n');F.set(11,9.4,'w').p('nlCams',0,.09,0,1.05);use('nlcams','The cameras',10.9,9.4,9.8,9.4,.3,2.4,2.4,1);
  F.set(17,9.5,'w').p('fdSofa',0,.58);blk(16.35,9.5,1.15,2.9);use('nap','The quiet room sofa',16.35,9.5,15.1,9.5,1,2.8,.9);put('fdTable',14.2,9.5);blk(14.2,9.5,1,1);for(const z of [8.1,10.9]){put('nlChair',14.2,z,z<9?0:PI);blk(14.2,z,.86,.86);}pot(16.3,12.3);pot(11.7,12.3);
  // the floor, the DJ under the sun wall, the booths round it, all looking in
  const [fx,fz]=GLOWIN.floor;put('agFloor',fx,fz);use('agdance','The dance floor',fx,fz,fx,fz+1,8.4,6.4,.1);F.set(0,-9,'s').p('agPortal',0,.24,0,GLOWIN.stage);put('agStage',0,-7.25);blk(0,-7.25,8.1,2.85);use('agdj','The DJ',0,-7.2,0,-5.35,2.8,1.4,2.2,.8);
  for(const x of [-5.1,5.1]){put('nlSpeaker',x,-8.2);blk(x,-8.2,1.0,.95);}
  for(const [x,z] of [[-7.3,-4.6],[7.3,-4.6],[-7.5,.2],[7.5,.2]]){put('agNest',x,z,face(x,z,fx,fz));blk(x,z,3.7,3.7);}
  use('agbooth','A round booth',-7.5,.2,-5.1,2.6,3.6,3.6,1.5);use('agbooth','A round booth',7.5,.2,5.1,2.6,3.6,3.6,1.5);
  for(const z of [-6.3,-1.2]){F.set(14.9,z,'w');put('agLong',13.2,z,-E);blk(13.25,z,2.3,4.5);}use('agbottle','A bottle table',13.2,-1.2,11.2,-1.2,2.2,4.4,1.3);
  // nine metres of bar down the west side
  put('agBar',-14.2,-3.2,E);blk(-14.2,-3.2,1.0,9.2);F.set(-17,-3.2,'e').p('agBack',0,.30);blk(-16.68,-3.2,.64,8.9);use('agbar','The bar',-14.2,-3.2,-12.7,-3.2,1,9,1.35);
  for(let i=0;i<8;i++){const z=-6.9+i*1.06;put('agStool',-13.35,z,-E);blk(-13.35,z,.42,.42);}
  for(const [x,z] of [[-10.6,4.5],[-5.2,4.6],[5.2,4.6],[10.6,4.4],[-11.2,-8.1],[10.9,-8.2]]){put('agPost',x,z,x);blk(x,z,.6,.6);}use('agpost','A standing table',10.6,4.4,11.7,4.4,.7,.7,1.3);
  F.set(-14.5,6,'n').p('agScale',0,.09);F.set(9,6,'n').p('agScale',0,.09);F.set(-4.6,6,'n').p('agSign',0,.10,0,.95);
  // the balcony's face: light along all three sides of the well
  const y=3.24;for(let i=0;i<6;i++){const z=-9+(i+.5)*12.2/6;for(const s of [-1,1])F.set(s*10.5,z,s<0?'e':'w').p('agRibbon',0,.07,0,y,{w:12.2/6});}for(let i=0;i<10;i++)F.set(-10.5+(i+.5)*2.1,3.2,'n').p('agRibbon',0,.07,0,y,{w:2.1});
  // behind it
  F.kitchen(-14.15,-13,'s','fhsdcbp',{style:'k'});F.set(-10.4,-13,'s').p('nlCrates',0,.42);blk(-10.4,-12.55,1.45,.8);
  F.set(-7.2,-13,'s').p('nlVanity',0,.3);blk(-7.2,-12.6,1.7,.72);put('nlPouf',-7.2,-11.75);blk(-7.2,-11.75,.5,.5);F.set(-3.4,-13,'s').p('fdSofa',0,.58);blk(-3.4,-12.35,2.9,1.15);put('dnCtable',-3.4,-10.9);blk(-3.4,-10.9,1.7,1.1);F.set(-9.4,-11,'e').p('xTV',0,.09,0,1.2);
  put('xDesk',2.6,-11.4,0);put('xOChair',2.6,-12.4,0);blk(2.6,-11.7,1.95,1.9);use('agbooks','The desk',2.6,-11.4,2.6,-10.1,1.8,.9,1.2);F.set(6,-12.2,'w').p('nlSafe',0,.4);blk(5.55,-12.2,.8,1);
  for(const x of [8,10,12]){F.set(x,-13,'s').p('nlCrates',0,.42);blk(x,-12.55,1.45,.8);}
  const st={x:16.0,z:3.0,dir:'n',w:1.5,to:1,steps:22,run:.26,rail:'l',tread:'floor:clubmarble',paint:'#17121c'},v0=st.z-5.77,v1=st.z-1.2;
  const go=[['D',0,13,2.6],['a',0,9.4,3.7],['a',0,6,3.7],['d',-4.6,9.4,1.2],['a',4.45,9.4,1.6],['d',-13.2,6,1.05],['d',-9.4,6,1.05],['d',7,8.2,1],['d',12.4,6,1.05],['d',-12.6,-9,1.1],['d',-9.4,-10,1],['d',-1.4,-10,1],['d',6,-10,1],['d',8.8,-9,1.2]];
  // ---- upstairs: the balcony, the sunset lounge over the front, the light desk
  const P={g:'up',finish:dark},u=[r('bw','The balcony',-17,-9,W[0],W[3],'clubmarble',K,{...P,lamp:16,lampColor:0xff9a80}),r('bs','The balcony',-17,W[3],15.1,6,'clubmarble',K,{...P,lamp:20,lampColor:0xff9a80}),r('be','The balcony',W[2],-9,15.1,W[3],'clubmarble',K,{...P,lamp:12,lampColor:0xff9a80}),
      r('ba','The balcony',15.1,-9,17,v0,'clubmarble',K,{...P,lamp:4}),r('bb','The balcony',15.1,v1,17,6,'clubmarble',K,{...P,lamp:4}),r('sv','Stair',15.1,v0,17,v1,'clubmarble',K,{void:'up',top:true}),r('well','Over the floor',W[0],W[1],W[2],W[3],'clubmarble',K,{void:'up',top:true,finish:dark}),
      r('sun','The Sunset Lounge',-17,6,2,13,'herring','#3a1c22',{lamp:34,lampColor:0xffa070,finish:fr('#3a1c22',BR)}),r('sky','The skybox',2,6,10,13,'plumcarpet','#241a30',{lamp:20,lampColor:0xffb090,finish:fr('#241a30',BR)}),r('uw1','Washroom',10,6,13.5,13,'publictile','#233036',{lamp:10}),r('uw2','Washroom',13.5,6,17,13,'publictile','#4a2434',{lamp:10}),
      r('lux','The light desk',10.5,-13,17,-9,'navycarpet','#20222c',{lamp:9})],
    G=new Hall(u);{const {put,blk,use,pot}=kit(G);
    G.hang('agHalo',fx,fz,HU-(GLOWIN.halo-U));
    G.set(-17,-5.6,'e');put('agLong',-15.3,-5.6,E);blk(-15.35,-5.6,2.3,4.5);put('agLong',-15.3,-.6,E);blk(-15.35,-.6,2.3,4.5);use('agbottle','A balcony table',-15.3,-.6,-13.2,-.6,2.2,4.4,1.3);
    for(const [x,z] of [[-7.5,4.6],[-2.5,4.6],[2.5,4.6],[7.5,4.6]]){put('agPost',x,z,x*2);blk(x,z,.6,.6);}for(const z of [-6.4,-2.4,1.2]){put('agPost',12.9,z,z);blk(12.9,z,.6,.6);}use('agview','The rail, over the floor',0,3.3,0,4.0,6,.3,1.2);
    // the lounge: a bar across its end, booths under the front windows
    G.items.push({key:'nlBar',x:-14.4,y:0,z:9.5,yaw:E,fit:{w:6.3}});blk(-14.4,9.5,.95,6.4);
    G.set(-17,9.5,'e').p('nlBackbar',0,.32,0,0,{w:6.4});blk(-16.68,9.5,.66,6.5);use('agbar','The lounge bar',-14.4,9.5,-13.2,9.5,.9,6.6,1.35);
    for(const x of [-9.8,-5.2,-.6]){put('agNest',x,10.6,PI);blk(x,10.6,3.7,3.7);}use('agbooth','A lounge booth',-5.2,10.6,-5.2,8.2,3.6,3.6,1.5);pot(-12.1,12.4);
    put('agLong',6,11.9,PI);blk(6,11.95,4.5,2.3);use('agbottle','The skybox table',6,11.9,6,10.1,4.4,2.2,1.3);G.set(2,9.4,'e').p('xTV',0,.09,0,1.2);for(const x of [4.2,7.8]){put('nlChair',x,8,x<6?.5:-.5);blk(x,8,.86,.86);}pot(9.3,6.7);
    G.toilet(12.1,13,'n');G.toilet(10.9,13,'n');G.sink(10,9.4,'e',true);G.toilet(14.4,13,'n');G.toilet(15.6,13,'n');G.sink(17,9.4,'w',true);
    put('dnConsole',13.4,-11.4,0);blk(13.4,-11.3,3.1,1.35);use('aglux','The light desk',13.4,-11.4,13.4,-10.0,3,1.2,1.5);}
  const uo=[['a',-5.2,6,2.2],['d',6,6,1.1],['d',11.4,6,1],['d',15.6,6,1],['d',12,-9,1.05]];for(const x of [-10.6,-6.2,-1.8,4.6,8.2])uo.push(['w',x,13,2.6,.35,3.4]);
  const a=walls(g,go),b=walls(u,uo);for(const q of a.walls)for(const o of q.open||[])if(o.kind!=='window'&&o.w>2.4)o.h=3.0;
  const plan={name:'glow',title:'Afterglow',cell:.25,floors:[{y:0,h:H,lamps:[[0,5.8,-1.4,64,15,'#ff8a5a'],[-14.6,3.0,-5.6,21,8,'#ffb070'],[-14.6,3.0,-.8,21,8,'#ffb070'],[-7.4,3.2,-2.2,22,7.5,'#ff8f6a'],[7.4,3.2,-2.2,22,7.5,'#ff8f6a'],[12.6,3.1,-3.6,20,8,'#c98aff'],[0,3.1,4.6,18,9,'#ffa27a'],[0,3.2,11.2,22,8,'#ffc090'],[11,3.1,9.4,17,9,'#ffc9a0']],rooms:g,walls:a.walls,stairs:[st],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses},{y:U,h:HU,lamps:[[0,1.6,-1.4,56,16,'#ff8a5a'],[-14.4,3.2,-3,21,9,'#ffb070'],[13,3.2,-3,18,9,'#c98aff'],[-6,3.2,4.7,20,9,'#ffa27a'],[6,3.2,4.7,20,9,'#ffa27a'],[-12.6,3.2,9.5,22,8,'#ffb070'],[-4,3.2,9.6,25,9,'#ff9c70'],[6,3.2,9.8,22,8,'#ffb090'],[13.4,3.2,8,14,9,'#ffe0c0']],rooms:u,walls:b.walls,stairs:[],items:G.items,over:G.over,blocks:G.blocks,uses:G.uses}],lost:[...a.lost,...b.lost],spawn:[0,11.6,0],door:[0,12.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,plan)};return dress(plan,{floors:[F,G],seed:3,kinds:{green:'living',lux:'library',kit:'works'},leave:['main','st','foy','tun','mir','load','bw','bs','be','ba','bb','sv','well','coat']});}
let show=()=>null;export const setGlow=f=>{show=f;};
