// The ground round Westgate Mall (westgatePlan.js has the numbers, sitekit.js the tools; the buildings are fronts.js items).
import {Site,round,rect,smooth,strip} from './sitekit.js';
import {hash} from './trees.js';
import {WG,ROWS,HALVES,PER,VERGE,wgStalls,lotCars,KERB_Y,BEDS} from './westgatePlan.js';
const PI=Math.PI,h=hash;
export function buildWestgate(scene){const S=new Site(scene,'westgate',KERB_Y),[px0,pz0,px1,pz1]=WG.pave,[rx0,rz0,rx1,rz1]=WG.ring,L=WG.lot,{x:mx}=WG.mall,{white,yel,red}=S.C;
  // ---- roads: the ring, the boulevard with its swept mouth, the two ways into the car park, the car park
  const mouth=s=>{const o=[];for(let i=0;i<=10;i++){const t=i/10*PI/2;o.push([rx1-1+11*(1-Math.cos(t))-0,WG.road.z+s*(WG.road.w/2+7*(1-Math.sin(t)))]);}return o;};
  S.road(round(rx0,rz0,rx1,rz1,[14,14,9,9]),rect(rx1-6,WG.road.z-WG.road.w/2,-921,WG.road.z+WG.road.w/2),(()=>{const a=mouth(-1),b=mouth(1).reverse();return [...a,...b,a[0]];})(),round(L.x0-1,L.z0-.3,L.x1+1,L.z1+.4,4));
  for(const x of WG.links)S.road(rect(x-4,rz1-1.5,x+4,L.z0+1.5));
  // ---- the forecourt and the pavement round the building, with a darker band at the kerb and a compass of stone at the doors
  S.pad(px0,pz0,px1,pz1,[2,2,5,5],{holes:[round(mx-7,3.6,mx+7,13-1.2,.6)]});
  {const y=KERB_Y-.002;S.flat('stone',round(mx-7,3.6,mx+7,11.8,.6),y,2.2,'#cbbfa8');for(const [r,c] of [[3.2,'#5b4a3c'],[2.9,'#e6dcc8'],[1.3,'#5b4a3c'],[1.1,'#c9a24a']])S.poly(round(mx-r,8-r,mx+r,8+r,r-.01,16),typeof c==='string'?colOf(c):c,y+.004+(3.3-r)*.002);
    for(let k=0;k<8;k++){const a=k*PI/4,l=k%2?2.1:2.75,s=Math.sin(a),q=Math.cos(a);S.poly([[mx+s*l,8+q*l],[mx+q*.34,8-s*.34],[mx,8],[mx-q*.34,8+s*.34],[mx+s*l,8+q*l]],colOf(k%2?'#8a6a45':'#7a2f2a'),y+.011);}}
  // ---- the verge between the ring and the car park, the footpath through it and between the rows
  for(const [a,b] of VERGE){S.pad(a,22.6,b,25.2,1.25,{top:'soil'});const n=Math.floor((b-a-2)/1.7);for(let i=0;i<=n;i++){const x=a+1.2+i*(b-a-2.4)/n,t=h(x,1,17);if(i%5===2)S.plant(t<.5?'jacaranda_tree':'oak_live',x,23.9,5.4+t*2,.1);else S.plant(t<.55?'shrub_02':t<.8?'shrub_01':'shrub_04',x+(t-.5)*.5,23.9+(h(x,2,17)-.5)*.7,.75+h(x,3,17)*.5,.1);}}
  const [a0,a1]=WG.path;for(const [z0,z1] of [[22.4,31],[38,48],[55,63.6]])S.pad(a0,z0,a1,z1,1.2);
  for(const s of wgStalls(true))if(s.isl){S.pad(s.x-1.2,s.z-2.4,s.x+1.2,s.z+2.4,1.1,{top:'soil'});const t=h(s.x,s.z,5);S.plant(t<.55?'oak_live':'tree_small_02',s.x,s.z,5.6+t*1.8,.1);S.plant('shrub_02',s.x-.2,s.z-1.5,.75,.12);S.plant('shrub_04',s.x+.2,s.z+1.5,.7,.12);}
  // hedge and trees along the southern and outer edges
  for(let x=L.x0;x<=L.x1;x+=2.05)if(Math.abs(x-mx)>5)S.plant(h(x,4,9)<.7?'shrub_02':'shrub_01',x,62.4+(h(x,5,9)-.5)*.5,1+h(x,6,9)*.35,.12);
  for(let z=28;z<60;z+=2.05)for(const x of [L.x0-3,L.x1+3])S.plant('shrub_02',x+(h(x,z,9)-.5)*.4,z,1+h(z,x,9)*.35,.12);
  // raised beds on the pavement: a low stone kerb, clipped shrubs, a tree in the middle (cypresses beside the building)
  BEDS.forEach(([x0,z0,x1,z1],k)=>{const long=x1-x0>z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;S.pad(x0,z0,x1,z1,.3,{top:'soil',y:.52});if(long)S.plant('jacaranda_tree',cx,cz,5.6+h(cx,cz,3)*1.2,.46);
    for(let i=-2;i<=2;i++){const x=long?cx+i*.66:cx,z=long?cz:cz+i*1.05;if(long){if(i)S.plant(i%2?'shrub_02':'shrub_04',x,z,.7+h(x,z,4)*.2,.48);}else S.plant(i%2?'cypress_italian':'shrub_02',x,z,i%2?4.8+h(x,z,4)*.9:.85,.46);}});
  // the lawns outside the ring road: a clipped hedge along it, then trees in loose groves with shrubs at their feet; street trees up the boulevard
  {const free=(x,z)=>Math.abs(z-WG.road.z)>9.5||x<rx0,hedge=(x,z)=>S.plant(h(x,z,21)<.75?'shrub_02':'shrub_01',x+(h(x,z,22)-.5)*.3,z+(h(z,x,22)-.5)*.3,.95+h(x,z,23)*.3,.02);
   for(let z=rz0+8;z<rz1-6;z+=1.9){hedge(rx0-3.4,z);if(free(rx1+3.4,z))hedge(rx1+3.4,z);}for(let x=rx0+12;x<rx1-10;x+=1.9)hedge(x,rz0-3.4);
   const K=['oak_live','tree_small_02','jacaranda_tree','pine_stone'],grove=(x,z)=>{const t=h(x,z,31),px=x+(h(x,z,32)-.5)*3.4,pz=z+(h(x,z,33)-.5)*3.4;if(h(Math.round(x/14),Math.round(z/14),34)<.24)return;const k=K[t<.42?0:t<.72?1:t<.88?2:3];S.plant(k,px,pz,(k==='oak_live'?7:k==='pine_stone'?9:6)+h(x,z,35)*2.6,-.05);
     for(let i=0;i<3;i++){const a=h(x,z,40+i)*6.28,d=1.3+h(x,z,50+i)*1.6;S.plant(['shrub_01','shrub_02','shrub_04'][i],px+Math.cos(a)*d,pz+Math.sin(a)*d,.8+h(x,z,60+i)*.7,-.02);}};
   for(let z=-58;z<20;z+=7.4)grove(rx0-9.5,z);for(let x=-1076;x<-980;x+=7.4)grove(x,rz0-9);for(let z=-60;z<0;z+=7.4){grove(rx1+9,z);if(z<-6)grove(rx1+17,z+3.5);}for(let z=30;z<66;z+=7.4)grove(rx1+16,z);
   for(let x=-966;x<-926;x+=8.4){S.plant('jacaranda_tree',x,26.4,6+h(x,1,41),0);if(Math.abs(x+938)>5.5)S.plant('jacaranda_tree',x,8.4,6+h(x,2,41),0);}
   for(let i=0;i<16;i++){const a=i/16*6.283,x=-938+Math.cos(a)*2,z=6+Math.sin(a)*6.6;S.plant(i%3?'shrub_02':'shrub_04',x,z,.7+h(i,3,42)*.35,0);}}
  // ---- paint: the ring (one way round, anticlockwise like every American mall), stop bars, crossings
  const ring=o=>smooth([[-1030,rz1-o],[rx1-10,rz1-o],[rx1-o-1.5,rz1-o-3],[rx1-o,8],[rx1-o,-46],[rx1-o-4,rz0+o+4],[rx1-14,rz0+o],[rx0+14,rz0+o],[rx0+o+4,rz0+o+4],[rx0+o,-46],[rx0+o,8],[rx0+o+1.5,rz1-o-3],[rx0+10,rz1-o],[-1030,rz1-o]]);
  S.ps(ring(.45),.12,white);{const c=ring(4.6);S.dash(c,.12,3,6,white);}
  for(const [x,z,y] of [[-1050,17.4,-PI/2],[-1005,17.4,-PI/2],[-1005,20.4,-PI/2],[-1079,-10,PI],[-981,-14,0],[-1020,-59,PI/2]])S.arrow(x,z,y);
  S.pr(px0+4,pz1+.1,mx-14,pz1+.28,red);S.pr(mx+14,pz1+.1,px1-4,pz1+.28,red);S.text('PICK-UP',mx-8.6,14.6,6,1.9);S.text('5 MIN',mx+8.6,14.6,4.4,1.9);
  S.zebra(a0+.8,13.2,a1-.8,22.3);S.zebra(a0+.8,31.1,a1-.8,37.9);S.zebra(a0+.8,48.1,a1-.8,54.9);
  for(const s of [-1,1])S.pr(s<0?a0-1:a1+.6,13.4,s<0?a0-.6:a1+1,s<0?17.4:22.2);
  {const z=WG.road.z;S.ps([[rx1+4,z],[-921,z]],.12,yel,-.12);S.ps([[rx1+4,z],[-921,z]],.12,yel,.12);for(const s of [-1,1])S.ps([[rx1+11,z+s*5.7],[-921,z+s*5.7]],.12,white);S.pr(rx1+1.4,z+.4,rx1+1.9,z+5.5,white);for(const s of [-1,1])S.dash([[rx1+12,z+s*3],[-921,z+s*3]],.12,3,6,white);S.arrow(-952,z+2.1,PI/2);S.arrow(-945,z-2.1,-PI/2);}
  for(const x of WG.links){S.pr(x-.06,rz1+.6,x+.06,L.z0-.2,yel);S.pr(x-3.6,rz1+.7,x-.4,rz1+1.15,white);}
  // the bays, their island ends hatched; the eight nearest the doors are for wheelchairs, with a hatched aisle between
  ROWS.forEach((r,k)=>{for(const [a,b] of HALVES)S.bays(a,b,r.z0+(k===2?0:.1),r.z1-(k===1?0:.1),PER);if(k===1)for(const [a,b] of HALVES)S.pr(a,r.z1-.05,b,r.z1+.05);});
  for(const s of wgStalls())if(s.access)S.access(s.x,s.z+.9);
  for(const z of [34.5,51.5])for(const [a,b] of HALVES)for(let x=a+8;x<b-4;x+=16){S.arrow(x,z+1.7,PI/2);S.arrow(x+5,z-1.7,-PI/2);}
  for(const [t,x,z] of [['A',-1079,34.5],['B',-981,34.5],['C',-1079,51.5],['D',-981,51.5]])S.text(t,x,z,1.8,2.4);
  // the docks: hatched yard, bay lines for the lorries (the docks are on the building's west half, seen from behind on the right)
  for(const x of [18,13.6,9.2])for(const s of [-1,1])S.pr(mx+x+s*2.1-.07,-59,mx+x+s*2.1+.07,-45.4,yel);S.text('LOADING ONLY',mx+13.6,-51.5,8.6,1.7,{yaw:PI,c:'#e0a21c'});
  S.finish(lotCars());return S;}
import {col as colOf} from './util.js';
// lamps on the ring, the car park's middle line and the boulevard (street.js draws them)
export function westgateLamps(){const o=[],add=(x,z,dx,dz)=>o.push({x,z,dir:[dx,dz],style:'airport'});for(const x of [-1082,-1060,-1042,-1018,-1000,-979])add(x,22.95,0,-1);for(const x of [-1076,-1051,-1009,-984])add(x,60.9,0,-1);
  for(const z of [-46,-20,4]){add(-1083.8,z,1,0);add(-976.2,z,-1,0);}for(const x of [-1052,-1012])add(x,-62.8,0,1);for(const x of [-958,-934])add(x,12,0,1);return o;}
