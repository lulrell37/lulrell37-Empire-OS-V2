// Empire Stadium and Riverfront Park, on the river's south bank between the airport, the university and Westgate (2026-12-27; agreed on the map since 2026-12-22). A horseshoe: closed in the west, open in the east to the
// towers downtown. Numbers only: tests, the map, the crowd, the walking grid and the match read it. Models: tools/city/stadium.py; ground: stadium.js; the game itself: matchSim.js and matchPlay.js.
// Field metres (a, b): a runs east from the middle of the field, b south. The field is 120 by 53 1/3 yards; the first row stands 9.6 m off the side line.
import {riverDist} from './river.js';
const PI=Math.PI,Y=.9144,hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
export const EM={box:[-806,-104,-527,102],cx:-640,cz:26,yd:Y,L:60*Y,W:80/3*Y,wall:34,x0:-44,x1:56,bay:10,wedges:12,
  // the stands' cross-section, s metres back from the wall round the field: 24 rows, the walk along the top of them (south: under the upper tier), the outer wall
  row:.8,rise:.42,rows:24,first:1.3,walk:4.8,deep:24,up:{s:16.4,y:12.9,row:.78,rise:.55,rows:17},southDeep:31};
export const KERB_Y=.15;
export const top=EM.first+EM.rows*EM.rise,sTop=EM.rows*EM.row;
export const inStadium=(x,z)=>x>EM.box[0]&&x<EM.box[2]&&z>EM.box[1]&&z<EM.box[3];
export const W=(a,b)=>[EM.cx+a,EM.cz+b],F=(x,z)=>[x-EM.cx,z-EM.cz];
// which part of the ring a field point is in: {k:'n'|'s'|'w', u: metres along it (the straight) or the bearing, s: metres back from the wall}; null = the field, or past the open end
export function ring(a,b){if(a<EM.x0){const da=a-EM.x0,r=Math.hypot(da,b);return r<EM.wall?null:{k:'w',u:Math.atan2(b,-da),s:r-EM.wall};}if(a>EM.x1||Math.abs(b)<EM.wall)return null;return {k:b<0?'n':'s',u:a,s:Math.abs(b)-EM.wall};}
// the aisles: both edges of every bay of ten metres, and every seam between the wedges
export const AISLE=.62;
const seam=(k,u,s)=>k==='w'?Math.abs(u/(PI/EM.wedges)-Math.round(u/(PI/EM.wedges)))*(PI/EM.wedges)*(EM.wall+s):Math.abs((u-EM.x0)/EM.bay-Math.round((u-EM.x0)/EM.bay))*EM.bay;
export const outer=k=>k==='s'?EM.southDeep:EM.deep;
// how high he stands: the field, the steps up the aisles, the walk along the top
export const STEP=1.9;   // the steps up from the field stand on the grass side of the wall, at every aisle
export const stadiumY=(x,z)=>Math.max(KERB_Y,standY(x,z));
function standY(x,z){const [a,b]=F(x,z),q=ring(a,b);if(!q){if(Math.abs(b)>EM.wall||a>EM.x1)return 0;const w=a<EM.x0,r=w?Math.hypot(a-EM.x0,b):Math.abs(b),s=r-EM.wall;if(s<-STEP)return 0;return seam(w?'w':'s',w?Math.atan2(b,EM.x0-a):a,s)<.75?EM.first*(s+STEP)/STEP:0;}
  return q.s>outer(q.k)||q.s>=sTop+EM.walk-.5?0:q.s<=sTop?EM.first+q.s/sTop*(top-EM.first):top;}
// can he stand there? the aisles, the first cross walk and the top walk; seats and the outer wall are shut
export function openStand(q){if(q.s>sTop+EM.walk-.7)return false;if(q.s>sTop+.1)return true;return seam(q.k,q.u,q.s)<AISLE;}
export const LOT=[-802,-34,-752,72],BENCH=[[-14,-29.4,0],[14,-29.4,0]],SEAT={k:'s',bay:5,r:9,i:8};
// ---- every seat, once: straight bays, wedges, the south's upper tier. x, z, y of the seat, yaw facing the field, its section
const PITCH=.52;
let ALL=null;
export function seats(){if(ALL)return ALL;const o=[],put=(k,sec,r,i,a,b,y,yaw,up=0)=>o.push({k,sec,r,i,x:EM.cx+a,z:EM.cz+b,y,yaw,up});
  for(const [k,sg] of [['n',-1],['s',1]])for(let q=0;q<(EM.x1-EM.x0)/EM.bay;q++){const a0=EM.x0+q*EM.bay+AISLE,n=Math.floor((EM.bay-2*AISLE)/PITCH),pad=(EM.bay-2*AISLE-n*PITCH)/2;
    for(let r=0;r<EM.rows;r++)for(let i=0;i<n;i++)put(k,q,r,i,a0+pad+(i+.5)*PITCH,sg*(EM.wall+r*EM.row+.5),EM.first+(r+1)*EM.rise-EM.rise,sg>0?PI:0);
    if(k==='s'&&q!==4&&q!==5)for(let r=0;r<EM.up.rows;r++)for(let i=0;i<n;i++)put(k,q,r,i,a0+pad+(i+.5)*PITCH,EM.wall+EM.up.s+r*EM.up.row+.48,EM.up.y+r*EM.up.rise,PI,1);}
  const w=PI/EM.wedges;for(let q=0;q<EM.wedges;q++){const c=-PI/2+(q+.5)*w;for(let r=0;r<EM.rows;r++){const R=EM.wall+r*EM.row+.5,len=R*w-2*AISLE,n=Math.floor(len/PITCH);for(let i=0;i<n;i++){const t=c+((i+.5)*PITCH-n*PITCH/2)/R;put('w',q,r,i,EM.x0-Math.cos(t)*R,Math.sin(t)*R,EM.first+r*EM.rise,PI/2+t);}}}
  return ALL=o;}
// EMPIRE in brass seats across the river stand, read from the south side; two letters' worth of bays each end stay navy
const FONT={E:['11111','1....','1....','1111.','1....','1....','11111'],M:['1...1','11.11','1.1.1','1.1.1','1...1','1...1','1...1'],P:['1111.','1...1','1...1','1111.','1....','1....','1....'],I:['11111','..1..','..1..','..1..','..1..','..1..','11111'],R:['1111.','1...1','1...1','1111.','1.1..','1..1.','1...1']};
export function brass(s){if(s.k!=='n'||s.sec<2||s.sec>7)return false;const g=FONT['EMPIRE'[s.sec-2]],col=Math.floor((s.i-1)/3),row=6-Math.floor((s.r-3)/2.6);return s.i>0&&s.i<16&&row>=0&&row<7&&s.r>=3&&g[row][col]==='1';}
// ---- the pieces
export const south=q=>q===4||q===5?'st_south_box':q%3===1?'st_south_gate':'st_south',north=q=>q%3===0?'st_north_gate':'st_north',wedge=q=>q===5||q===6?'st_wedge_gate':q%3===1?'st_wedge_shop':'st_wedge';
export const lampSpots=()=>[[-745,-46],[-712,-54],[-676,-52],[-640,-50],[-604,-44],[-568,-34],[-546,-14],[-536,8],[-532,27],[-538,62],[-556,80],[-781.6,-20],[-781.6,16],[-781.6,52]];
export const TRAIL=[[-788,-40],[-772,-58],[-735,-64],[-700,-66],[-664,-62],[-632,-54],[-604,-44],[-580,-32],[-556,-16],[-540,-4],[-532,2]];
export const AMPHI={x:-722,z:-84,r:15};   // grass steps down to a little stage at the water
export const lotCars=()=>{const o=[];for(let j=0;j<4;j++)for(let i=0;i<30;i++){const z=LOT[1]+6+i*3.1;if(z>LOT[3]-4||j===0&&z>35&&z<53)continue;if(j===3&&i>5&&i<22)continue;if(hash(i,j,9)<.62)o.push({x:LOT[0]+[3,17.6,23.2,47][j],z,yaw:j%2?PI/2:-PI/2});}return o;};
export const TAILGATE=[[-757,-6],[-757,3],[-757,12],[-757,21],[-757,30]];
export function stadiumItems(){const o=[],put=(id,a,b,yaw=0,obb,m={},y=0)=>{const [x,z]=W(a,b);o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'stadium'});};
  for(let q=0;q<10;q++){const a=EM.x0+(q+.5)*EM.bay;put(south(q),a,EM.wall,0);put(north(q),a,-EM.wall,PI);}
  for(let q=0;q<EM.wedges;q++){const t=-PI/2+(q+.5)*PI/EM.wedges;put(wedge(q),EM.x0,0,-PI/2+t);}
  put('st_end_s',EM.x1,EM.wall,0);put('st_end_n',EM.x1,-EM.wall,0);put('st_end_w',EM.x0,EM.wall,0);
  put('st_board',EM.x1+9.5,0,-PI/2,[[-9,0,.9,.9],[9,0,.9,.9]]);put('st_gate',EM.x1+30,0,PI/2,[-13.6,-4.6,4.6,13.6].map(q=>[q,0,1.1,1.1]));put('st_bell',EM.x1+44,0,PI/2,[[0,0,1.9,1.9]]);
  for(const s of [-1,1])put('st_goal',s*(EM.L+.2),0,s>0?PI/2:-PI/2,[[0,1.9,.35,.35]]);for(const [a,b] of BENCH)put('st_bench',a,b,0,[[0,0,5.2,1.3]]);
  for(const [a,b,y] of [[-30,-EM.wall-25.6,0],[18,-EM.wall-25.6,0],[EM.x0-44,-46,-.8],[EM.x0-44,46,.8]])put('st_tower',a,b,y,[[0,0,1.1,1.1]]);
  for(const [a,b,y] of [[EM.x1+36,-24,PI/2],[EM.x1+36,24,PI/2],[EM.x0-64,30,-PI/2]])put('st_booth',a,b,y,[[0,0,1.7,1.2]]);
  {const n=(x,z,y,id,ob)=>put(id,x-EM.cx,z-EM.cz,y,ob);for(const [x,z] of lampSpots())n(x,z,0,'gt_lamp',[[0,0,.2,.2]]);for(const [x,z] of TAILGATE)n(x,z,-PI/2,'st_tailgate',[[0,0,1.6,1.5]]);n(-770,79,0,'food_truck',[[0,0,3.6,1.6]]);n(-552,70,.5,'food_truck',[[0,0,3.6,1.6]]);n(-545,-3,-.4,'food_truck',[[0,0,3.6,1.6]]);
    for(const [x,z,y] of [[-690,-60.4,PI],[-650,-54,PI],[-613,-42,PI],[-566,-15,PI],[-535,14,PI/2],[-535,40,PI/2],[-560,-4,0],[-742,-60,PI]])n(x,z,y,'pz_bench',[[0,0,1,.45]]);for(const [x,z] of [[-686,-60],[-609,-40],[-557,-2],[-562,54],[-775,-30],[-775,70]])n(x,z,0,'pz_bin',[[0,0,.35,.35]]);}
  return o;}
// the grid's squares are two metres: near an aisle they are open, and holdAisle keeps his feet on its steps
export function stadiumNav(nav){const c=nav.cell,[x0,z0,x1,z1]=EM.box,o=(x,z,v)=>nav.block(x-.01,z-.01,x+.01,z+.01,v);for(let z=z0;z<=z1;z+=c)for(let x=x0;x<=x1;x+=c){const cx=(Math.floor((x-nav.x0)/c)+.5)*c+nav.x0,cz=(Math.floor((z-nav.z0)/c)+.5)*c+nav.z0;
    if(riverDist(cx,cz)<3)continue;const q=ring(...F(cx,cz));o(cx,cz,!q||q.s>outer(q.k)+.6||q.s<=sTop+EM.walk-1&&(q.s>sTop+.4||seam(q.k,q.u,q.s)<1.45)?1:0);}}
// p {x,z}: on the steps, no further from the middle of the aisle than its width; true = moved
export function holdAisle(p,m=.32){if(!inStadium(p.x,p.z))return false;const [a,b]=F(p.x,p.z),q=ring(a,b);if(!q||q.s<.35||q.s>sTop+.1)return false;
  if(q.k==='w'){const w=PI/EM.wedges,t=Math.round(q.u/w)*w,r=EM.wall+q.s,d=(q.u-t)*r;if(Math.abs(d)<=m)return false;const u=t+Math.sign(d)*m/r;[p.x,p.z]=W(EM.x0-Math.cos(u)*r,Math.sin(u)*r);return true;}
  const t=Math.max(EM.x0,Math.min(EM.x1,EM.x0+Math.round((a-EM.x0)/EM.bay)*EM.bay)),d=a-t;if(Math.abs(d)<=m)return false;p.x=EM.cx+t+Math.sign(d)*m;return true;}
export const stadiumLights=()=>[...lampSpots().map(([x,z])=>({x,y:.1,z,r:10,k:9})),...[...Array(10)].map((_,q)=>{const [x,z]=W(EM.x0+(q+.5)*10,EM.wall+EM.southDeep+2);return {x,y:.2,z,r:7,k:11};}),...[...Array(10)].map((_,q)=>{const [x,z]=W(EM.x0+(q+.5)*10,-EM.wall-EM.deep-2);return {x,y:.2,z,r:6,k:8};})];
// the floodlights: what the field gets when they are on
export const flood=()=>[-36,-12,12,36].flatMap(a=>[-13,13].map(b=>{const [x,z]=W(a,b);return {x,y:.1,z,r:22,k:26};}));
