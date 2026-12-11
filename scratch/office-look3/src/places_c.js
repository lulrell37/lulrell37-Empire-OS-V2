// Jackie's studio: a photo + recording studio on the east road (agreed 2026-12-11: "Jackie at the studio").
import {box,tbox,floorQ,roofZ,shell,pane} from './kit.js';
export const STUDIO={X0:196,X1:232,Z0:10,Z1:36,door:214};
export function buildStudio(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=STUDIO;const S=K.b('stone'),W=K.b('wood'),Sd=K.b('solid'),E=K.b('emit');
  shell(S,nav,X0,Z0,X1,Z1,6.4,'#2c2f38',{n:[door,4.4,3.8]},{tile:4});
  roofZ(K.b('roof_studio'),X0-.3,Z0-.3,X1+.3,Z1+.3,6.4,1.3,'#3b3f4a','#30343e',.5);
  // sign band + big glow letters strip over the door
  box(E,door-5,5.0,Z0-.35,door+5,5.7,Z0-.2,'#ff6fb5');box(E,door-5,3.9,Z0-.3,door+5,4.0,Z0-.2,'#7fd8ff');
  for(const x of[X0+4,X1-4]){pane(E,'z',Z0,x-2.5,x+2.5,1.2,3.4,'#9fd8ff',.06);}
  // floor, acoustic panels, cyc wall (white photo backdrop), lights
  floorQ(W,X0+.3,Z0+.3,X1-.3,Z1-.3,.02,'#3b3430',4);
  for(let i=0;i<6;i++){const x=X0+2+i*5.6;box(Sd,x,1.2,Z1-.45,x+3.6,4.6,Z1-.3,i%2?'#4a2f52':'#2f3f52');}
  box(Sd,X0+3,0,Z1-9,X0+15,4.8,Z1-8.4,'#f2f2f4');box(Sd,X0+3,0,Z1-8.4,X0+15,.06,Z1-5,'#f2f2f4');   // white cyclorama
  for(const x of[X0+4,X0+9,X0+14]){box(Sd,x-.05,0,Z1-12,x+.05,3.2,Z1-11.9,'#222');box(E,x-.5,3.2,Z1-12.2,x+.5,3.5,Z1-11.7,'#fff3d0');}
  // control room desk, mics, speakers, a sofa
  box(Sd,X1-14,0,Z0+4,X1-5,.9,Z0+6,'#1b1d22');box(E,X1-13.5,.92,Z0+4.3,X1-5.5,.97,Z0+5.2,'#5ad0ff');
  box(Sd,X1-5,0,Z0+4,X1-3.5,2.4,Z0+5.2,'#15161a');box(Sd,X1-14.8,0,Z0+4,X1-13.3,2.4,Z0+5.2,'#15161a');
  box(Sd,X1-11,0,Z0+13,X1-8,.5,Z0+14.2,'#7a2f55');box(Sd,X1-11,.5,Z0+14,X1-8,1.2,Z0+14.2,'#7a2f55');
  box(Sd,X1-9.2,0,Z0+9.6,X1-9.05,1.6,Z0+9.75,'#222');box(Sd,X1-9.4,1.6,Z0+9.55,X1-8.85,1.95,Z0+9.8,'#111');   // boom mic
  box(E,X0+2,4.9,Z0+.45,X1-2,5.0,Z0+.55,'#ff6fb5');
  nav.block(X1-14.8,Z0+3.9,X1-3.4,Z0+6.1,0);nav.block(X1-11.1,Z0+12.9,X1-7.9,Z0+14.3,0);
  c.tags.push(sprite('🎬 THE STUDIO',door,7.4,Z0-2,'#ff9fd0',1.4));
  const jk=person({id:'muse1',shirt:'#111',pants:'#15171B',skin:'#d2a581',hair:'#1a1210',hairLong:true,label:'JACKIE',labelColor:'#ffb0d8',sub:'At the studio',big:true});
  actor({id:'jackie',name:'JACKIE',role:'At the studio',place:'studio',mode:'city',fig:jk,x:X0+9,z:Z1-6.5,yaw:Math.PI*.1,color:'#ffb0d8',
    lines:{hi:'Hey Mr. Burrus! Perfect timing, the light is just right.',a:'This is the studio. We shoot photos on the white wall, record voice in the booth, and cut it all together.',b:'Stand on the white floor and I will get your shot. No cap, you look like the boss.'}});
  return {doorstep:{x:door,z:Z0-3},inside:{x:door,z:Z0+8}};}
