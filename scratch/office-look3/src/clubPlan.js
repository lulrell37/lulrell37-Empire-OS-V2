// The Empire Hills Country Club (owner's list: "country club with golf and tennis"), numbers only: the height map, the walking grid, golf.js and the tests
// read it. The clubhouse stands past the end of Clubhouse Road and looks south over a six-hole short course; the fifth is played across Mirror Lake.
// World metres. North is -z.
import {addLate,lakeIn} from './hills.js';
const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export const CLUB={house:{x:-1061,z:-577,w:40,d:22,y:4.9,yaw:Math.PI},   // front to the road's end (north), terrace to the course
  tennis:[{x:-1131,z:-633},{x:-1111,z:-633}],court:[10.97,23.77],run:[18.3,36.6],
  lot:{x0:-1056,z0:-661,x1:-1022,z1:-643.6,y:.45,stalls:[-1053.4,-1024.6,10],way:-652.3},   // the car park: two rows, one way in from the road
  // the drive: off the road's end, under the covered porch, back to the road's end
  loop:[[-1057.5,-611],[-1064.5,-607.6],[-1071,-603.6],[-1074.2,-598],[-1072.4,-593.8],[-1067,-592.1],[-1061,-591.9],[-1055.4,-592.1],[-1050.6,-593.7],[-1047.6,-597.4],[-1047.6,-602.5],[-1049.4,-610]],
  bed:[-1061,-600.4,3.1],bulb:[-1051,-620,14],floor:.15,terrace:[-20,-18,20,-11],porch:[-5.4,11,5.4,18.4]};
// the clubhouse's own coordinates (front +lz, terrace -lz) and back
export const clubAt=(lx,lz)=>[CLUB.house.x-lx,CLUB.house.z-lz],clubLocal=(x,z)=>[CLUB.house.x-x,CLUB.house.z-z];
// the floor under his feet at the porch, the arcade and the terrace; null on the lawn
export function clubY(x,z){const [lx,lz]=clubLocal(x,z),C=CLUB,y=C.house.y+C.floor,[a,b,c,d]=C.terrace,[p,q,r,s]=C.porch;if(lx>=a&&lx<=c&&lz>=b&&lz<=d||Math.abs(lx)<8&&lz<=-8&&lz>-11.5)return y;
  if(lx>-3&&lx<3&&lz<b&&lz>b-.8)return y-C.floor*(b-lz)/.8;if(lx>=p&&lx<=r&&lz>=q&&lz<=s)return C.house.y+(lz<12?C.floor:.03);return null;}
// where nobody can walk there: [lx, lz, half width, half depth]
export const CLUB_BLOCKS=[[0,1.5,8,9.4],[-14,-1.5,6,9.4],[14,-1.5,6,9.4],[-10,9.95,2,2],...[-7.8,-4.68,-1.56,1.56,4.68,7.8].map(x=>[x,-10.75,.25,.25]),...[-5.1,-1.75,1.75,5.1].map(x=>[x,18.1,.28,.28]),[-5.1,11.9,.28,.28],[5.1,11.9,.28,.28],[-2.35,11.75,.42,.42],[2.35,11.75,.42,.42]];
export const RAIL_BLOCKS=[[-11.4,-17.8,8.4,.22],[11.4,-17.8,8.4,.22],[-19.8,-14.6,.22,3.2],[19.8,-14.6,.22,3.2]];
// lamps along the drive, round the road's end and by the car park
export const CLUB_LAMPS=[[-1070,-609.4],[-1077.6,-602],[-1077.4,-594.6],[-1044.4,-594.6],[-1044.2,-603],[-1035,-627],[-1067.5,-624],[-1058.5,-640.5],[-1039,-641.8],[-1056.8,-662.2],[-1021.2,-662.2]];
export const TENNIS_BLOCKS=[[0,-18.75,19.6,.12],[0,18.75,19.6,.12],...[-19.6,19.6].flatMap(x=>[[x,-9.9,.12,8.85],[x,9.9,.12,8.85]]),[-10,0,6.4,.1],[10,0,6.4,.1],[-16.4,0,.3,3.4],[16.4,0,.3,3.4],...[-19.25,0,19.25].flatMap(x=>[[x,-10.5,.2,.2],[x,10.5,.2,.2]]),[-5,-14.6,.25,.2],[5,-14.6,.25,.2]];
export const CLUB_TABLES=[[-16.6,-14.6],[-12.2,-15.2],[12.2,-15.2],[16.6,-14.6],[-6.6,-15.4],[6.6,-15.4]];
// each hole: the line it is played along (tee, bends, middle of the green), half width of the fairway, the green's two radii and turn, its sand
export const HOLES=[
  {n:1,name:'Homeward View',par:3,line:[[-1094,-566],[-1098,-463]],fw:9,green:[9.5,7.5,.4],sand:[[-1084,-466,4.2,2.8,.9],[-1106,-475,3,4.4,.2]]},
  {n:2,name:'The Saddle',par:3,line:[[-1086,-447],[-1015,-449]],fw:7.5,green:[7.5,8.5,.2],sand:[[-1026,-457.5,4,2.7,-.3]]},
  {n:3,name:'Lookout',par:3,line:[[-994,-452],[-927,-456]],fw:7.5,green:[8.5,7,.5],sand:[[-938,-447,3.6,2.5,.3],[-931,-467.2,4,2.2,0]]},
  {n:4,name:'The Long Meadow',par:3,line:[[-921,-472],[-932,-520],[-926,-582]],fw:8.5,green:[8,9,0],sand:[[-937,-574,2.7,4.2,.1],[-917,-528,2.6,4.6,-.1]]},
  {n:5,name:'Mirror Lake',par:3,line:[[-929,-604],[-1024.5,-605.5]],fw:7,green:[7,6.2,-.2],y:1.5,sand:[[-1026,-615.8,3.8,2.2,.1]],over:true},
  {n:6,name:'The Clubhouse',par:3,tee:2.6,line:[[-1008,-578],[-1024,-545],[-1058,-486]],fw:8.5,green:[9,8,.7],sand:[[-1047,-479,3.8,2.7,.6],[-1035,-524,2.7,4.4,.5]]}];
export const RANGE={tee:[-985,-566],to:[-963,-478],w:24,bays:6,marks:[30,50,75,90]};
export const TEE_R=[3.2,2.6];
const seg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export const holeLen=h=>h.line.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-h.line[i][0],p[1]-h.line[i][1]),0);
export const lineGap=(h,x,z)=>{let d=1e9;for(let i=1;i<h.line.length;i++)d=Math.min(d,seg(x,z,h.line[i-1],h.line[i]));return d;};
// how far inside an oval a spot is, as a share: 0 in the middle, 1 on the edge
const oval=(x,z,cx,cz,rx,rz,t)=>{const c=Math.cos(t),s=Math.sin(t),dx=x-cx,dz=z-cz;return Math.hypot((dx*c+dz*s)/rx,(dz*c-dx*s)/rz);};
export const greenAt=(h,x,z)=>{const g=h.line.at(-1);return oval(x,z,g[0],g[1],...h.green);};
export const sandAt=(x,z)=>{let k=9;for(const h of HOLES)for(const q of h.sand)k=Math.min(k,oval(x,z,...q));return k;};
// a different cup each day of the week, never within 2 m of the edge
export function cupOf(h,day=0){const g=h.line.at(-1),a=(day*2.4+h.n*1.7)%(Math.PI*2),k=.45*(.5+.5*Math.abs(Math.sin(day*1.3+h.n))),[rx,rz,t]=h.green,u=Math.cos(a)*rx*k,v=Math.sin(a)*rz*k,c=Math.cos(t),s=Math.sin(t);return [g[0]+u*c-v*s,g[1]+u*s+v*c];}
// what the ball lies on
export function lieAt(x,z){if(lakeIn(x,z)>0)return 'water';if(sandAt(x,z)<1)return 'sand';let best='rough';
  for(const h of HOLES){const g=greenAt(h,x,z);if(g<1)return 'green';if(g<1.22)best='fringe';const t=h.line[0];if(Math.hypot(x-t[0],z-t[1])<TEE_R[0])return 'tee';
    if(best==='rough'&&!h.over&&lineGap(h,x,z)<h.fw&&Math.hypot(x-t[0],z-t[1])>16)best='fairway';}
  return best;}
// the ground: level tees, greens with one soft tilt, dished sand, the clubhouse's own level. Runs before the map is made (hillsLayout.js imports this file).
const base=new Map();                                   // the hill's height at each tee and green, read once
export function shapeClub(raw){const at=(x,z)=>{const k=x+','+z;if(!base.has(k))base.set(k,raw(x,z));return base.get(k);};
  addLate((x,z,h)=>{if(x<-1150||x>-905||z<-670||z>-424)return h;const wet=lakeIn(x,z);if(wet>-1)return h;const h0=h,C=CLUB.house,ox=Math.max(0,Math.abs(x-C.x)-C.w/2-3),oz=Math.max(0,z<C.z?C.z-z-19.4:z-C.z-19.2);
    // south of the terrace the hill is cut back, so the terrace looks down the course (its rolls stay, a tenth of their height)
    {const c=C.y-.12-.007*Math.max(0,z-C.z-19),k=(1-sm(20,38,Math.abs(x+1057)))*sm(-572,-560,z)*(1-sm(-478,-452,z));if(h>c)h+=(c+(h-c)*.1-h)*k;}
    {const L=CLUB.lot,d=Math.hypot(Math.max(0,L.x0-x-1,x-L.x1-1),Math.max(0,L.z0-z-1,z-L.z1-1));h+=(L.y-h)*(1-sm(0,6,d));}
    h+=(C.y-h)*(1-sm(0,13,Math.hypot(ox,oz)));
    for(const c of CLUB.tennis){const d=Math.hypot(Math.max(0,Math.abs(x-c.x)-CLUB.run[0]/2-1),Math.max(0,Math.abs(z-c.z)-CLUB.run[1]/2-1));h+=(0-h)*(1-sm(0,8,d));}
    let edge=9;for(const H of HOLES){const [gx,gz]=H.line.at(-1),q=greenAt(H,x,z),R=Math.min(H.green[0],H.green[1]),k=q*R;edge=Math.min(edge,q);
      if(k<R+12){const p=H.line.at(-2),L=Math.hypot(gx-p[0],gz-p[1]),f=((x-gx)*(gx-p[0])+(z-gz)*(gz-p[1]))/L;h+=((H.y??at(gx,gz))+f*.018-h)*(1-sm(R+1.5,R+12,k));}}
    for(const H of HOLES){const [tx,tz]=H.line[0],d=Math.hypot(x-tx,z-tz);if(d<8.3)h+=((H.tee??at(tx,tz))+.35-h)*(1-sm(3.8,8.3,d));}
    const s=sandAt(x,z);if(s<1.25)h-=.55*(1-sm(.35,1.25,s))*sm(1.02,1.3,edge);return h0+(h-h0)*(1-sm(-4.5,-1,wet));});}
