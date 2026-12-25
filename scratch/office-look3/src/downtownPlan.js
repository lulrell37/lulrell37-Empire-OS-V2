// Downtown's yards, pocket parks and pavements (owner, 2026-12-25: "all out … the objects as well"): the ground between and behind the buildings
// was bare slabs. Worked out from the real roads and lots, by position only, so it is the same every time: brick strips along the kerbs, each block's
// yards in its own paving with a dark granite course round it, pocket parks with a wall of water, loose chairs under trees and flower bowls, small
// lawns, raised beds with trees, news kiosks, bollard lights, iron grates round the street trees. Doors, crossings and the ways to them stay open.
// Models: tools/city/downtown.py. downtownGround.js draws the ground and the water.
import {nearestEdge,onRoad,polygonClipping} from './roads.js';
import {lotGap,hash,plant,plantFixed,have,SHRUBS,SPREAD,treesPlaced} from './trees.js';
import {inRS,dressed} from './realStreet.js';
import {WAYS} from './highways.js';import {planPark} from './cityPark.js';
const Y=.158,X0=-200,Z0=-200,W=400,H=278,BOX=[-200,-200,200,77.4];
export const DT={items:[],lights:[],parks:[],waters:[],lawns:[],yards:[],strips:[],strings:[],fountains:[],trees:0,count:{}};
// half sizes of what stands (across, deep) and how it stops him
const SIZE={dt_bed:[2.9,1.1],dt_beds:[1.5,.95],dt_cafe:[1.35,1.35],dt_parasol:[.3,.3],dt_water:[4.1,.95],dt_bowl:[.55,.55],dt_kiosk:[1.75,1.35],dt_post:[.13,.13],dt_fountain:[4.35,4.35],pz_bench:[.95,.4],pz_bikes:[1.8,.45],pz_bin:[.68,.33],rs_planter:[.7,.7]};
const spin=(x,z,yaw,a,b)=>{const c=Math.cos(yaw),s=Math.sin(yaw);return [x+a*c+b*s,z-a*s+b*c];};
const dist=(p,x,z)=>Math.hypot(p[0]-x,p[1]-z);
export function planDowntown({net,nav,lots,bad,keep=[]}){for(const k of ['items','lights','parks','waters','lawns','yards','strips','strings','fountains'])DT[k].length=0;DT.trees=0;
  const near=lots.filter(l=>l.x1>X0-20&&l.x0<X0+W+20&&l.z1>Z0-20&&l.z0<Z0+H+20);
  const cells=new Map(),C=16;for(const l of near)for(let i=Math.floor((l.x0-14)/C);i<=Math.floor((l.x1+14)/C);i++)for(let j=Math.floor((l.z0-14)/C);j<=Math.floor((l.z1+14)/C);j++){const k=i+','+j;(cells.get(k)||cells.set(k,[]).get(k)).push(l);}
  const at=(x,z)=>cells.get(Math.floor(x/C)+','+Math.floor(z/C))||[];
  const wall=(x,z)=>{let g=14,b=null;for(const l of at(x,z)){const q=lotGap(l,x,z);if(q<g){g=q;b=l;}}return [g,b];};
  const band=(x,z)=>{const e=nearestEdge(net,x,z,34);return e?e.d-e.e.hw-(e.e.t.walk||1.5):20;};
  // the way to every front door from the street in front of it (a building behind another's yard too)
  const lanes=[];for(const l of near){if(!l.obb)continue;const o=l.obb;for(const s of [1]){const [ax,az]=spin(o.cx,o.cz,o.yaw,0,s*o.d/2),[bx,bz]=spin(o.cx,o.cz,o.yaw,0,s*(o.d/2+24));lanes.push([ax,az,bx,bz]);}}
  const laneGap=(x,z)=>{let g=9;for(const [ax,az,bx,bz] of lanes){if(Math.abs(x-ax)>34||Math.abs(z-az)>34)continue;const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));g=Math.min(g,Math.hypot(x-ax-dx*t,z-az-dz*t)-1.5);}return g;};
  const way=(x,z)=>{for(const w of WAYS)if(!w.area)for(const p of w.pts)if(Math.abs(p.x-x)<14&&Math.abs(p.z-z)<14&&Math.hypot(p.x-x,p.z-z)<w.k.hw+w.k.sh+3)return true;return false;};
  // the waterfront past Bayshore Boulevard has its own planting
  const shore=new Float32Array(W).fill(1e9);for(const e of net.edges)if(e.name==='Bayshore Boulevard')for(const p of e.line.p)if(p[1]>25){const i=Math.floor(p[0]-X0);for(let k=i-3;k<=i+3;k++)if(k>=0&&k<W)shore[k]=Math.min(shore[k],p[1]);}
  // G: how far each metre is from anything it must keep clear of
  const G=new Float32Array(W*H),free=(x,z)=>{const i=Math.floor(x-X0),j=Math.floor(z-Z0);return i<0||j<0||i>=W||j>=H?-1:G[j*W+i];};
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=X0+i+.5,z=Z0+j+.5;let g=-1;
    if(i>3&&j>3&&i<W-4&&z<Math.min(56,shore[i])&&!onRoad(net,x,z)&&!inRS(x,z,1)&&!bad(x,z)&&nav.at(x,z)){g=Math.min(band(x,z)-.5,wall(x,z)[0]-.7);if(g>0)g=Math.min(g,laneGap(x,z));if(g>0&&way(x,z))g=-1;for(const [kx,kz,kr] of keep)if(g>0)g=Math.min(g,Math.hypot(x-kx,z-kz)-kr);}G[j*W+i]=g;}
  // spread: a cell is only as free as the nearest shut one lets it be
  for(const [a,b,d] of [[0,H,1],[H-1,-1,-1]])for(let j=a;j!==b;j+=d)for(let q=0;q<W;q++){const i=d>0?q:W-1-q,k=j*W+i;let g=G[k];if(g<=0)continue;for(const [di,dj,c] of [[-1,0,1],[0,-1,1],[-1,-1,1.42],[1,-1,1.42]]){const ii=i+di*d,jj=j+dj*d;if(ii<0||jj<0||ii>=W||jj>=H)continue;g=Math.min(g,Math.max(0,G[jj*W+ii])+c);}G[k]=g;}
  const fits=(x,z,yaw,hw,hd,m=.2)=>{for(let a=-hw;;a=Math.min(hw,a+.7)){for(let b=-hd;;b=Math.min(hd,b+.7)){const [px,pz]=spin(x,z,yaw,a,b);if(free(px,pz)<=m)return false;if(b>=hd)break;}if(a>=hw)break;}return true;};
  const shut=(x,z,yaw,hw,hd,m)=>{const R=Math.ceil(Math.hypot(hw,hd)+7),c=Math.cos(yaw),s=Math.sin(yaw);for(let j=Math.floor(z-Z0)-R;j<=z-Z0+R;j++)for(let i=Math.floor(x-X0)-R;i<=x-X0+R;i++){if(i<0||j<0||i>=W||j>=H)continue;const dx=X0+i+.5-x,dz=Z0+j+.5-z,a=Math.abs(dx*c-dz*s)-hw-m,b=Math.abs(dx*s+dz*c)-hd-m,q=a<0&&b<0?Math.max(a,b):Math.hypot(Math.max(a,0),Math.max(b,0)),k=j*W+i;if(q<G[k])G[k]=q;}};
  const put=(id,x,z,yaw,o={})=>{const S=SIZE[id],y=o.y||Y;DT.items.push({id,x,y,z,yaw,...o.x});if(S&&!o.soft){if(S[0]<.8)nav.solid(x,z,S[0],S[1],yaw);else nav.turned(x,z,S[0],S[1],yaw);}
    if(id==='dt_post')DT.lights.push({p:[x,y+.9,z],i:11,R:8.5,c:[1,.76,.48]});if(id==='dt_kiosk'){const [a,b]=spin(x,z,yaw,0,1.7);DT.lights.push({p:[a,y+2.3,b],i:13,R:7,c:[1,.86,.66]});}};
  const tree=(x,z,h,y,kinds,min=3.6)=>{const L=kinds.filter(have);if(!L.length)return false;const nm=L[Math.floor(hash(x,z,41)*L.length)],r=wall(x,z)[0]-1.05,hh=Math.min(h*(.88+.24*hash(x,z,42)),r*2/(SPREAD[nm]||1.2));if(hh<min)return false;plant(nm,x,z,hh,hash(x,z,43)*6.283,y);DT.trees++;const a=hash(x,z,44)*6.283;DT.lights.push({p:[x+Math.cos(a)*.8,y+.35,z+Math.sin(a)*.8],i:hh>7?26:14,R:hh>7?12:8.5,c:[1,.80,.55]});return true;};   // lit from the ground
  const SHADE=['street_gum','tree_small_02','street_fig'],BED=['tree_small_02','jacaranda_tree','street_gum'];
  // which way a spot faces: square to the building beside it, its front to the open side
  const facing=(x,z)=>{const [,l]=wall(x,z);let yaw=l&&l.obb?l.obb.yaw:0,best=0,bg=-9;for(let k=0;k<4;k++){const y=yaw+k*Math.PI/2,[a,b]=spin(x,z,y,0,9),g=band(a,b);if(-g>bg){bg=-g;best=y;}}return best;};
  const order=[];for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(G[j*W+i]>1.2)order.push([G[j*W+i],X0+i+.5,Z0+j+.5]);order.sort((a,b)=>b[0]-a[0]||a[1]-b[1]||a[2]-b[2]);
  const rects=[];const far=(L,x,z,d)=>L.every(q=>Math.hypot(q.x-x,q.z-z)>d);
  // ---- pocket parks where there is room for one
  for(const [w,d] of [[7,6.4],[6,5.2]])for(const [g,x,z] of order){if(g<Math.min(w,d)*.8)break;if(!far(DT.parks,x,z,20))continue;let yaw=facing(x,z);if(!fits(x,z,yaw,w,d,.1)){if(!fits(x,z,yaw,d,w,.1))continue;yaw+=Math.PI/2;}
    const L=(a,b)=>spin(x,z,yaw,a,b),n=DT.parks.length,kind=n%3;DT.parks.push({x,z,yaw,w,d,kind});
    const back=-d+1,TR=(a,b,h=7.6)=>{const [p,q]=L(a,b);if(tree(p,q,h,Y,SHADE))DT.items.push({id:'dt_grate',x:p,y:Y+.019,z:q,yaw,flush:true});};
    if(kind===0){const [p,q]=L(0,back);put('dt_water',p,q,yaw);DT.waters.push({x:p,z:q,yaw});for(let k=0;k<4;k++){const [a,b]=spin(p,q,yaw,-2.7+k*1.8,.75);DT.lights.push({p:[a,Y+.75,b],i:7,R:5.5,c:[1,.80,.52]});}
      for(const [a,b] of [[-3.4,-1.4],[0,-.7],[3.4,-1.5],[-2.2,2.2],[2.4,2.0]]){const [u,v]=L(a,b);put('dt_cafe',u,v,yaw+hash(u,v,3)*6);if(hash(u,v,5)<.45)put('dt_parasol',u+.02,v,yaw,{soft:true});}
      TR(-1.7,.6);TR(1.7,.7);TR(-w+1.2,1.4);TR(w-1.2,1.3);for(const s of [-1,1])for(const a of [w-.8,w-2.2]){const [u,v]=L(s*a,d-.8);put('dt_bowl',u,v,yaw);}}
    else if(kind===1){DT.lawns.push({x,z:z,yaw,w:w-2.1,d:d-2.1});const [cx,cz]=L(-.8,-.4);tree(cx,cz,10,Y+.05,['street_fig'],4);{nav.solid(cx,cz,.3,.3);}
      for(const s of [-1,1]){const [u,v]=L(s*2.1,-d+.9);put('pz_bench',u,v,yaw);const [p,q]=L(s*(w-.8),1.4);put('pz_bench',p,q,yaw-s*Math.PI/2);const [m,k]=L(s*(w-.8),d-.8);put('dt_bowl',m,k,yaw);const [f,h]=L(s*(w-.7),-d+.9);put('dt_post',f,h,yaw);const [f2,h2]=L(s*(w-.7),d-2);put('dt_post',f2,h2,yaw);}for(const [a,b] of [[-2.6,1.6],[1.4,1.6],[-.8,-2.6]]){const [u,v]=L(a,b);DT.lights.push({p:[u,Y+.4,v],i:20,R:11,c:[1,.84,.6]});}}
    else{for(const s of [-1,1]){const [u,v]=L(s*(w-1.25),0);put('dt_bed',u,v,yaw-s*Math.PI/2);tree(u,v,7.5,Y+.42,BED);}
      const [k,l]=L(0,back+.3);put('dt_kiosk',k,l,yaw);for(const [a,b] of [[-2.2,.3],[2.2,.5],[0,2.6]]){const [u,v]=L(a,b);put('dt_cafe',u,v,yaw+hash(u,v,3)*6);if(hash(u,v,5)<.6)put('dt_parasol',u,v,yaw,{soft:true});}
      for(const s of [-1,1]){const [u,v]=L(s*(w-1.2),d-.7);put('dt_post',u,v,yaw);}const [p,q]=L(3.1,back);put('pz_bin',p,q,yaw);}
    // strings of bulbs from mast to mast over the tables
    if(kind!==1){const M=[[-w+.35,-d+.4],[w-.35,-d+.4],[w-.35,d-.35],[-w+.35,d-.35]].map(([a,b])=>L(a,b));for(const [a,b] of M)nav.solid(a,b,.07,.07);const E=[[0,2],[1,3],[0,1],[3,2]];DT.strings.push({masts:M,runs:E.map(([a,b])=>[M[a],M[b]])});
      for(const [a,b] of E)for(const t of [.2,.5,.8])DT.lights.push({p:[M[a][0]+(M[b][0]-M[a][0])*t,Y+4.1,M[a][1]+(M[b][1]-M[a][1])*t],i:8.5,R:9,c:[1,.74,.42]});}
    shut(x,z,yaw,w,d,1.5);}
  // ---- the roundabout's fountain, on its island (world.js leaves the middle palm out), lit from its own floor
  for(const k of net.nodes)if(k.kind==='ring'&&Math.abs(k.c[0])<150&&k.c[1]>0&&k.c[1]<77&&k.r0>8){const [x,z]=k.c,y=Y+.04;put('dt_fountain',x,z,0,{y});DT.fountains.push({x,y,z});
    // low planting between the palms: clipped mounds and flowers in six drifts, the views across left open
    {const L=SHRUBS.filter(have),r1=k.r0-1.5;if(L.length&&r1>6.5)for(let q=0;q<6;q++){const mid=q*Math.PI/3+.3;for(let i=0;i<9;i++){const a=mid+(hash(q,i,61)-.5)*.62,r=6.1+(r1-6.1)*hash(q,i,62);plantFixed('city',L[q%L.length],x+Math.cos(a)*r,z+Math.sin(a)*r,.45+.4*hash(q,i,63),y-.05);}}}
    for(let q=0;q<6;q++){const a=q*Math.PI/3;DT.lights.push({p:[x+Math.cos(a)*3.0,y+.95,z+Math.sin(a)*3.0],i:4.5,R:6,c:[1,.80,.54]});}
    for(let q=0;q<3;q++){const a=q*Math.PI*2/3;DT.lights.push({p:[x+Math.cos(a)*1.5,y+2.9,z+Math.sin(a)*1.5],i:2.6,R:4.5,c:[1,.82,.58]});}}
  // ---- raised beds with a tree, a bench or a light by them
  const beds=[];for(const [g,x,z] of order){if(g<2)break;if(!far(beds,x,z,8.5)||free(x,z)<2)continue;const yaw=facing(x,z);let y=yaw;const o=[yaw,yaw+Math.PI/2].find(q=>fits(x,z,q,3.5,1.6,.1));let id='dt_bed',s=[3.5,1.6];
    if(o==null){const b=[yaw,yaw+Math.PI/2].find(q=>fits(x,z,q,2,1.4,.1));if(b==null)continue;y=b;id='dt_beds';s=[2,1.4];}else y=o;
    put(id,x,z,y);beds.push({x,z});tree(x,z,id==='dt_bed'?8:6.4,Y+.42,BED,3);
    const e=id==='dt_bed'?3.6:2.2,[a,b]=spin(x,z,y,e,.6),[c,d]=spin(x,z,y,-e,.6);if(free(a,b)>.4)put('dt_post',a,b,y);if(free(c,d)>.8&&hash(x,z,51)<.6)put('dt_bowl',...spin(x,z,y,-e-.35,0),y);shut(x,z,y,s[0]+.6,s[1],1.35);}
  DT.beds=beds;
  // ---- what stands along the walls and in the narrow places
  const small=[];for(const [g,x,z] of order){if(!far(small,x,z,6.5)||free(x,z)<1.1)continue;const [wg]=wall(x,z);const yaw=facing(x,z),h=hash(x,z,61);if(wg>3.4&&h>.6)continue;
    if(h<.2&&fits(x,z,yaw,1.9,.6,.1))put('pz_bikes',x,z,yaw);else if(h<.42&&fits(x,z,yaw,1.1,.6,.1))put('pz_bench',x,z,yaw);else if(h<.7)put('rs_planter',x,z,h*30,{x:{s:.95+.1*h}});else if(h<.9)put('dt_bowl',x,z,yaw);else put('dt_post',x,z,yaw);small.push({x,z});shut(x,z,yaw,1.2,.7,1.2);}
  // ---- planted tubs along long bare walls that stand right on a pavement (the apartments' sides and backs)
  for(const l of near){if(!l.obb||!l.bare)continue;const o=l.obb;for(const [hw,hd,q] of [[o.d/2,o.w/2,1],[o.d/2,o.w/2,-1],[o.w/2,o.d/2,2]])for(let t=-hw+3;t<=hw-3;t+=5.2){const y=o.yaw+q*Math.PI/2,[x,z]=spin(o.cx,o.cz,y,t,hd+1.0),[u,v]=spin(o.cx,o.cz,y,t,hd+3.2);
    if(onRoad(net,x,z)||onRoad(net,u,v)||bad(x,z)||!nav.at(x,z)||!nav.at(u,v)||wall(x,z)[0]<.7||[...DT.items,...dressed()].some(i=>dist([i.x,i.z],x,z)<2.6)||keep.some(([a,b,r])=>Math.hypot(x-a,z-b)<r))continue;put('rs_planter',x,z,t,{x:{s:.95+.12*hash(x,z,9)}});}}
  for(let x=63;x<=88;x+=5)DT.lights.push({p:[x,Y+.5,31.7],i:17,R:9.5,c:[1,.88,.72]});   // the painted wall on Bayshore (downtownGround.js mural)
  // ---- the ground: what lies behind the pavements, block by block, and the brick strip along each kerb
  const ring=(e,o0,o1,s0,s1,sd)=>{const A=[],B=[],n=Math.max(1,Math.ceil((s1-s0)/3));for(let k=0;k<=n;k++){const s=s0+(s1-s0)*k/n,p=e.line.at(s),q=e.line.tan(s);A.push([p[0]-q[1]*o0*sd,p[1]+q[0]*o0*sd]);B.push([p[0]-q[1]*o1*sd,p[1]+q[0]*o1*sd]);}return [...A,...B.reverse(),A[0]];};
  const bands=[];for(const e of net.edges){const b=e.bb;if(b&&(b[0]>BOX[2]+20||b[2]<BOX[0]-20||b[1]>BOX[3]+20||b[3]<BOX[1]-20))continue;const o=e.hw+(e.t.walk||1.5)+.1,L=e.line.len,n=Math.max(1,Math.ceil(L/3)),P=[];
    for(let k=0;k<n;k++){const a=e.line.at(L*k/n),c=e.line.at(L*(k+1)/n),t=e.line.tan(L*k/n),u=e.line.tan(L*(k+1)/n);bands.push([[[a[0]-t[1]*o,a[1]+t[0]*o],[c[0]-u[1]*o,c[1]+u[0]*o],[c[0]+u[1]*o,c[1]-u[0]*o],[a[0]+t[1]*o,a[1]-t[0]*o],[a[0]-t[1]*o,a[1]+t[0]*o]]]);}
    if(e.t.style==='city'&&e.t.walk&&e.s1-e.s0>16)for(const sd of [1,-1])DT.strips.push([ring(e,e.hw+.24,e.hw+1.62,e.s0+5,e.s1-5,sd)]);}
  const RSB=[[[80,-116],[130.6,-116],[130.6,-36],[80,-36],[80,-116]]],box=[[[BOX[0],BOX[1]],[BOX[2],BOX[1]],[BOX[2],62],[BOX[0],62],[BOX[0],BOX[1]]]];
  const land=polygonClipping.difference(box,net.road,RSB,...bands);
  const area=r=>{let a=0;for(let i=0;i<r.length-1;i++)a+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(a/2);};
  for(const p of land)if(area(p[0])>40){let x=0,z=0;for(const q of p[0]){x+=q[0];z+=q[1];}x/=p[0].length;z/=p[0].length;{const i=Math.floor(x-X0);if(z>(shore[Math.max(0,Math.min(W-1,i))]||0)-4&&shore[Math.max(0,Math.min(W-1,i))]<1e8)continue;}DT.yards.push({poly:p,kind:Math.floor(hash(Math.round(x/9),Math.round(z/9),71)*4)%4});}
  DT.strips=DT.strips.map(r=>polygonClipping.difference(r,net.road,RSB)).flat();
  planPark(DT,nav);
  for(const it of DT.items)DT.count[it.id]=0;for(const it of DT.items)DT.count[it.id]++;
  return DT;}
// an iron grate round every tree that stands in the pavement (after trees.js has moved them clear of the walls)
export function grates(net){let n=0;for(const t of treesPlaced()){if(t.x<BOX[0]||t.x>BOX[2]||t.z<BOX[1]||t.z>30||/shrub|bush/.test(t.name))continue;const e=nearestEdge(net,t.x,t.z,30);if(!e||e.e.t.style!=='city'||!e.e.t.walk)continue;const o=e.d-e.e.hw;if(o<.8||o>e.e.t.walk+1.2||onRoad(net,t.x,t.z)||DT.items.some(i=>i.id!=='dt_grate'&&dist([i.x,i.z],t.x,t.z)<1.2))continue;
    if(DT.items.some(i=>i.id==='dt_grate'&&dist([i.x,i.z],t.x,t.z)<1.6))continue;const q=e.e.line.tan(e.s);DT.items.push({id:'dt_grate',x:t.x,y:Y+.019,z:t.z,yaw:Math.atan2(-q[1],q[0]),flush:true});n++;}DT.count.dt_grate=(DT.count.dt_grate||0)+n;
  // a tub with a tree of its own never stands under a street tree (two crowns in one another), and two hundred the same are too many: flowers in those
  const T=treesPlaced().filter(t=>!/shrub|bush/.test(t.name)&&t.x>BOX[0]-9&&t.x<BOX[2]+9&&t.z>BOX[1]-9&&t.z<BOX[3]+9);
  for(const it of [...DT.items,...dressed()])if(it.id==='rs_planter'&&!inRS(it.x,it.z,2)&&(hash(it.x,it.z,77)<.42||T.some(t=>dist([t.x,t.z],it.x,it.z)<5.2))){it.id='dt_bowl';it.s=1.05+.25*hash(it.x,it.z,78);DT.count.dt_bowl=(DT.count.dt_bowl||0)+1;}
  return n;}
export const downtownItems=()=>DT.items;export const downtownLights=()=>DT.lights;
