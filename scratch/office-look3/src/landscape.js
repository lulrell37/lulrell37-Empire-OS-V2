// The land round the places that stand outside the city (2026-12-22; owner: "most depth, attention to detail, no blocks and cylinders").
// Until now the moved places stood on bare grass, ringed by smooth green mounds. Here:
//   - ridges: where an area ends, wooded hills hide what is beyond (EDGES, one set per area, drawn only there), now with uneven crests,
//     photo grass underfoot and woods growing on the slope he sees;
//   - woods: groves and single trees over an area's open ground, thick in places and open in others, never on a road, a building, a
//     courtyard, an arrival spot or a sign;
//   - avenues: trees in rows along the private drives.
// The trees are trees.js cards (tools/city/trees.py models and the photo scans). Everything is placed by position, so it is the same
// every time. Pure placement; trees.js draws.
import {pathGap} from './cityPark.js';import {inGlade} from './festPlan.js';
import {wayCut,wayDist} from './highways.js';import {bayDist} from './bayPlan.js';import {LINES as RAILS} from './port.js';import {riverGap} from './river.js';import {riverPass} from './latveriaLand.js';
import {venueLots} from './venueSites.js';
import * as THREE from 'three';import {AREAS} from './areas.js';import {LWORLD as LVW} from './latveriaLand.js';import {addField} from './land.js';
import {hash,plant,plantFixed,SHRUBS,have,treesPlaced} from './trees.js';import {surface} from './pbr.js';import {hillY} from './hills.js';import {onRoad,nearestEdge} from './roads.js';import {col} from './util.js';

// [x0, z0, x1, z1, the axis the ridge runs along, height]. Where a ridge physically stands doesn't matter, nobody can walk to it.
export const EDGES={
  chapel:[[-700,-580,-640,-290,'z',32],[-480,-580,-420,-290,'z',32],[-700,-580,-420,-520,'x',36],[-700,-350,-420,-290,'x',26]],   // its own lot (2026-12-22)
  empirewood:[[-1226,-1266,-1158,-354,'z',36],[-907,-1266,-839,-354,'z',32],[-1226,-422,-839,-354,'x',26]],   // the hills run to the summit (hills.js), north-west since 2026-12-22
  gotham:[[2112,-326,2182,6,'z',38],[2338,-326,2408,6,'z',38],[2112,-326,2408,-258,'x',46],[2112,-62,2408,6,'x',30]],   // Wayne Manor's hill (2026-12-22)
  airport:[[-866,60,-782,420,'z',30],[-866,322,-640,410,'x',30],[-618,322,-140,410,'x',28]],   // across the river from downtown: open to the water and along the runway
  westgate:[[-1232,-150,-1146,180,'z',26],[-1232,-168,-880,-86,'x',30],[-1232,106,-880,186,'x',24],[-928,-150,-884,180,'z',17]],   // Westgate Mall, inside the Beltway's west side
  university:[[-612,-330,-522,-60,'z',24],[-326,-330,-262,-122,'z',20],[-612,-334,-262,-258,'x',28]],   // the campus: open to the river on the south
  port:[[868,18,1240,108,'x',24],[1152,60,1236,352,'z',22],[706,196,790,322,'z',21]],   // the port: the bay on the south, the Beltway on the west; a wooded hill the railway goes into
  lakeside:[[-972,430,-884,800,'z',30],[-512,430,-430,800,'z',28],[-972,752,-430,832,'x',34],[-972,404,-430,480,'x',22]],   // Lake Serene's hollow: wooded hills all round, a gap for the road
  fort:[[1040,-1500,1136,-1010,'z',30],[1524,-1500,1620,-1010,'z',34],[1040,-1500,1620,-1404,'x',36],[1040,-1100,1620,-1010,'x',26]],   // Fort Empire's bowl in the northern woods, a gap for the road
  latveria:[[602,-2850,722,-2030,'z',74],[1158,-2850,1290,-2030,'z',74],[602,-2852,1290,-2718,'x',86],[602,-2172,1290,-2030,'x',52]],   // the valley Doom's country lies in (2026-12-24)
};
// Since 2026-12-24 (owner: "No barriers at all") these are real hills he walks and drives over, drawn from everywhere (land.js reads their heights): half as high as when
// they hid the next place, and gone where a place itself begins. Latveria's mountains and Empire Hills' shoulders keep their height.
const LOW=.5,TALL={latveria:1,empirewood:.8},BOXES=[...Object.values(AREAS).map(a=>a.box),LVW];
const off=(x,z)=>{let k=1;for(const [a,b,c,d] of BOXES){const q=Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));if(q<26){const t=q/26;k=Math.min(k,t*t*(3-2*t));}}return k;};
// what grows where: [species, share, height from, to]
const MEADOW=[['oak_live',.42,8,12.5],['tree_small_02',.30,6,9.5],['pine_stone',.11,10.5,14.5],['jacaranda_tree',.07,6.5,8.5],['cypress_italian',.10,8,12]];
const BEVERLY=[['palm_royal',.22,10.5,15],['cypress_italian',.20,8,12.5],['oak_live',.22,8,11.5],['jacaranda_tree',.16,6.5,9],['palm_coconut',.10,8,11],['tree_small_02',.10,5.5,8]];   // Empire Hills (owner, 2026-12-23: "hollywood rich beverly hills vibe")
const CITY_E=[['oak_live',.5,7,10],['tree_small_02',.5,5.5,8.5]];
const CHURCH=[['oak_live',.42,8,12],['tree_small_02',.38,6,9],['cypress_italian',.20,8,12]];
const NORTH=[['spruce_alpine',.36,12,19],['spruce_alpine_b',.30,13,21],['oak_live',.20,9,13],['fir_tree_01',.14,11,15]];
const LAKE=[['oak_live',.30,9,13],['spruce_alpine',.27,12,19],['spruce_alpine_b',.17,13,20],['tree_small_02',.18,7,10],['fir_tree_01',.08,11,15]];
const ALPINE=[['spruce_alpine',.55,12,21],['spruce_alpine_b',.37,14,23],['fir_tree_01',.08,12,16]];
export const WOODS={
  city:{mix:MEADOW},suburbs:{mix:MEADOW},midtown:{mix:MEADOW},
  // box: the ground to plant. keep: courtyards, gardens, terraces and approaches laid out by their builders. open: share left as meadow
  chapel:{mix:CHURCH,box:[-634,-514,-486,-356],keep:[[-592,-474,-528,-404]],step:9,open:.42},
  empirewood:{mix:BEVERLY,box:[-1148,-1192,-914,-428],keep:[[-1040,-766,-955,-690],[-1030,-690,-955,-618],[-1100,-893,-949,-779],[-1118,-1150,-946,-1066],[-1148,-672,-906,-428]],step:8.4,open:.56,clear:[[-1104,-773,16],[-1101,-836,9],[-1029,-1174,30],[-1004,-1176,20]],
    avenues:[['Empire Hills Drive','palm_royal',11,13.5,15],['Summit Lane','jacaranda_tree',6.5,8,13],['Clubhouse Road','oak_live',9,11.5,17],['Valley Road','cypress_italian',8.5,11,11]]},
  gotham:{mix:NORTH,box:[2186,-254,2334,-66],keep:[[2212,-230,2308,-104]],step:8,open:.34},
  airport:{mix:[['oak_live',.45,7,10.5],['tree_small_02',.40,5.5,8],['pine_stone',.15,9,12]],box:[-776,252,-240,316],keep:[[-732,236,-420,316],[-420,232,-370,262],[-420,268,-236,287],[-645,270,-600,318]],step:9,open:.40},
  westgate:{mix:[['oak_live',.44,7,11],['tree_small_02',.36,5.5,8.5],['pine_stone',.12,9,12.5],['jacaranda_tree',.08,6,8]],box:[-1146,-86,-929,108],keep:[[-1096,-66,-964,66],[-974,-37,-926,14],[-968,2,-925,33]],step:8.6,open:.40},
  university:{mix:[['oak_live',.52,8,12],['tree_small_02',.32,6,9],['pine_stone',.10,10,13],['jacaranda_tree',.06,6,8]],box:[-522,-259,-328,-94],keep:[[-519,-241,-333,-94]],step:7.6,open:.25},
  eastside:{mix:CITY_E},courts:{mix:CITY_E},alder:{mix:CITY_E},press:{mix:CITY_E},stadium:{mix:CITY_E},
  port:{mix:MEADOW},
  lakeside:{mix:LAKE},
  fort:{mix:NORTH},
  latveria:{mix:ALPINE},   // latveria.js plants its own
};
// country seen past an area's edge, drawn only from there: [box, mix, step, share left open, kept clear]
const COAST=[['palm_coconut',.20,8,12],['palm_royal',.10,10,14],['oak_live',.34,8,12],['pine_stone',.16,10,14],['tree_small_02',.20,6,9]];
// only species that have a whole tree up close (trees.js WHOLE), so walking in among them holds up
const CITYWOOD=[['street_fig',.34,8,12],['street_gum',.34,8.5,12.5],['tree_small_02',.24,6,9.5],['jacaranda_tree',.08,6.5,8.5]];
// city (2026-12-25): downtown ended at a bare field on its north, west and east; thick by the edge, thinning out into meadow
export const GROVES={beach:{boxes:[[-260,1010,900,1428]],mix:COAST,step:11.5,open:.36},
  city:{boxes:[[-262,-330,58,-207],[-262,-207,-207,-2],[248,-330,330,-207],[207,-207,330,24]],mix:CITYWOOD,step:9.5,open:.40,lots:true}};
// ---- smooth noise 0..1 from a position
const sm=t=>t*t*(3-2*t);
function noise(x,z,k){const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j),a=hash(i,j,k),b=hash(i+1,j,k),c=hash(i,j+1,k),d=hash(i+1,j+1,k);return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
const fbm=(x,z,k=0)=>noise(x,z,k)*.55+noise(x*2.1,z*2.1,k+1)*.29+noise(x*4.3,z*4.3,k+2)*.16;

// ---- the ridges
// height of a ridge at a point: a hill across its width, its crest rising and falling along it, spurs and gullies down the sides
export function ridgeY([x0,z0,x1,z1,along,H=34],x,z,area=null){const u=(x-x0)/(x1-x0),v=(z-z0)/(z1-z0),c=along==='x'?v:u,a=along==='x'?x:z;if(c<=0||c>=1)return -.2;
  const crest=.46+.62*fbm(a/74,along==='x'?z0:x0,31),wob=c+.16*(fbm(x/38,z/38,37)-.5)*Math.sin(Math.PI*c);
  const p=Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,wob)))),1.15);return Math.max(-.2,p*crest*H*(TALL[area]||LOW)*off(x,z)*(.80+.42*fbm(x/21,z/21,41))*riverGap(x,z)*(area==='latveria'?riverPass(x,z):1)*wayCut(x,z,area)*portGap(x,z,area)*(area==='port'?Math.min(1,Math.min(a-(along==='x'?x0:z0),(along==='x'?x1:z1)-a)/34)**.8:1)-.2);}   // the port's hills come down at their ends
// open to the bay, and a cutting for the railway up to its tunnel
function portGap(x,z,area){if(area!=='port')return 1;const b=Math.max(0,Math.min(1,(bayDist(x,z)-4)/34));let k=b*b*(3-2*b);if(x>758){const d=Math.abs(z-RAILS[0][0][1]),t=Math.max(0,Math.min(1,(d-3.4)/11));k*=t*t*(3-2*t);}return k;}
export function buildEdges(scene){const out={};
  const m0=surface('grass'),mat=m0.map?m0:new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.3});
  const dry=col('#dedfb9'),lush=col('#c3d6a9'),wood=col('#a5ba8c'),aDry=col('#b3a98a'),aMoss=col('#84906f'),aNeedle=col('#7a6c58'),tmp=new THREE.Color();
  for(const [area,list] of Object.entries(EDGES)){const P=[],U=[],C=[],I=[];
    for(const r of list){const [x0,z0,x1,z1]=r,nx=Math.ceil((x1-x0)/4.5),nz=Math.ceil((z1-z0)/4.5),b=P.length/3;const Y=new Float32Array((nx+1)*(nz+1));addField({x0,z0,cx:(x1-x0)/nx,cz:(z1-z0)/nz,nx,nz,Y});
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,y=Y[j*(nx+1)+i]=ridgeY(r,x,z,area);P.push(x,y,z);U.push(x/4,-z/4);
        if(area==='latveria')tmp.copy(aDry).lerp(aMoss,Math.min(1,Math.max(0,fbm(x/22,z/22,51)*2.2-.6))).lerp(aNeedle,Math.min(1,Math.max(0,y-1)/7)*(.55+.45*fbm(x/9,z/9,57)));   // Doom's valley: cold mountain grass, brown needle floor under the spruces
        else tmp.copy(dry).lerp(lush,Math.min(1,fbm(x/30,z/30,51)*1.5)).lerp(wood,Math.min(1,Math.max(0,y-1)/9));C.push(tmp.r,tmp.g,tmp.b);
        if(i<nx&&j<nz){const q=b+j*(nx+1)+i;I.push(q,q+nx+1,q+1,q+1,q+nx+1,q+nx+2);}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat);m.name='edge-'+area;m.receiveShadow=true;m.userData.areaShared=true;m.userData.noMerge=true;scene.add(m);out[area]=m;}
  return out;}

// ---- planting
function pick(mix,x,z){const L=mix.filter(m=>have(m[0]));if(!L.length)return null;let t=hash(x,z,61)*L.reduce((s,m)=>s+m[1],0);for(const m of L){t-=m[1];if(t<=0)return m;}return L[L.length-1];}
const tall=(m,x,z)=>m[2]+(m[3]-m[2])*hash(x,z,62);
// nav: the walking map (trunks can't be walked through). spots: places that stay clear, [x, z, metres] (arrivals, signs, doors)
export function plantLandscape({net,nav,spots=[],far=[]}){const st={ridge:0,woods:0,avenue:0,shrubs:0};
  // woods on the ridges: thick on the side that faces the area, up to a little past the crest; what's behind can't be seen
  for(const [area,list] of Object.entries(EDGES)){const W=WOODS[area];if(!W)continue;const all=list,cx=(Math.min(...all.map(r=>r[0]))+Math.max(...all.map(r=>r[2])))/2,cz=(Math.min(...all.map(r=>r[1]))+Math.max(...all.map(r=>r[3])))/2;
    const S=7.6;for(const r of list){const [x0,z0,x1,z1,along]=r,mid=along==='x'?(z0+z1)/2:(x0+x1)/2,inward=area==='city'?(along==='x'?-1:-1):area==='suburbs'?(along==='x'?1:-1):Math.sign((along==='x'?cz:cx)-mid)||1,half=(along==='x'?z1-z0:x1-x0)/2;
      for(let gx=x0+S/2;gx<x1;gx+=S)for(let gz=z0+S/2;gz<z1;gz+=S){const x=gx+(hash(gx,gz,63)-.5)*S*.9,z=gz+(hash(gx,gz,64)-.5)*S*.9,o=((along==='x'?z:x)-mid)/half*inward;   // o: -1 the far foot, 0 the crest, 1 the near foot
        if(Math.abs(o)>.93)continue;const y=ridgeY(r,x,z,area);if(y<.6||wayDist(x,z,area,9,true)<4)continue;if(list.some(q=>q!==r&&!(along==="x"&&q[4]==="x"&&q[1]===r[1])&&ridgeY(q,x,z,area)>y))continue;   // under a neighbouring ridge
        if(fbm(x/33,z/33,71)<.30+(o>.7?.16:0))continue;const m=pick(W.mix,x,z);if(!m)continue;plantFixed(area,m[0],x,z,tall(m,x,z),y-.25);st.ridge++;}}}
  for(const [area,G] of Object.entries(GROVES)){const S=G.step,BUSH=SHRUBS.filter(have),LV=G.lots?venueLots():[];for(const [x0,z0,x1,z1] of G.boxes)for(let gx=x0;gx<x1;gx+=S)for(let gz=z0;gz<z1;gz+=S){const x=gx+(hash(gx,gz,81)-.5)*S,z=gz+(hash(gx,gz,82)-.5)*S;
      if(x>284&&x<600&&z>-372&&z<-122||x>-1296&&x<-1128&&z>-312&&z<-154||fbm(x/62,z/62,83)<.28+G.open*.45||onRoad(net,x,z)||wayDist(x,z,null,12)<6||riverGap(x,z)<.9)continue;const q=nearestEdge(net,x,z,30);if(q&&q.d<q.e.hw+6)continue;if(G.lots&&(pathGap(x,z)<1.6||inGlade(x,z,1.5)||far.some(f=>Math.abs(f[0]-x)<24&&Math.abs(f[1]-z)<24)||LV.some(l=>Math.hypot(x-l.cx,z-l.cz)<Math.hypot(l.w,l.d)/2+8)||spots.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]+5)))continue;const m=pick(G.mix,x,z);if(m){plantFixed(area,m[0],x,z,tall(m,x,z),-.1);st.grove=(st.grove||0)+1;if(G.lots&&BUSH.length)for(let b=0;b<2;b++)if(hash(x,z,85+b)<.6){const a=hash(x,z,87+b)*6.283,d=1.6+hash(x,z,89+b)*2.6;plantFixed(area,BUSH[Math.floor(hash(x,z,91+b)*BUSH.length)%BUSH.length],x+Math.cos(a)*d,z+Math.sin(a)*d,.9+hash(x,z,93+b)*1.3,-.06);}}}}
  // where nothing may be planted
  const near=(x,z,d)=>{const q=nearestEdge(net,x,z,40);return q&&q.d<q.e.hw+d;};
  const placed=treesPlaced().map(t=>[t.x,t.z]);
  const clash=(x,z,d)=>placed.some(p=>Math.abs(p[0]-x)<d&&Math.abs(p[1]-z)<d&&Math.hypot(p[0]-x,p[1]-z)<d);
  const lots=venueLots(),onLot=(x,z)=>lots.some(l=>{const c=Math.cos(l.yaw),s=Math.sin(l.yaw),dx=x-l.cx,dz=z-l.cz,a=dx*c-dz*s,b=dx*s+dz*c;return Math.abs(a)<l.w/2+3&&b>-l.d/2-3&&b<l.d/2+14;});   // a building of its own, and the way up to it from the road
  const open=(W,x,z)=>!onLot(x,z)&&!W.keep.some(k=>x>k[0]&&x<k[2]&&z>k[1]&&z<k[3])&&![...spots,...(W.clear||[])].some(s=>Math.hypot(x-s[0],z-s[1])<s[2])&&!onRoad(net,x,z)&&wayDist(x,z,null,8)>3.5;
  const put=(name,x,z,h)=>{if(!plant(name,x,z,h,undefined,hillY(x,z)-.12))return false;placed.push([x,z]);if(wayDist(x,z,null,60,true)>1.2)/* one on the canyon's floor shut a square of the bridge over it: cars stuck, 2026-12-26 */nav.block(x-.5,z-.5,x+.5,z+.5,0);return true;};
  const bush=(x,z)=>{const L=SHRUBS.filter(have);if(!L.length)return;const a=hash(x,z,65)*6.283,d=1.7+hash(x,z,66)*1.8,bx=x+Math.cos(a)*d,bz=z+Math.sin(a)*d;if(onRoad(net,bx,bz)||near(bx,bz,1.6))return;
    plant(L[Math.floor(hash(x,z,67)*L.length)%L.length],bx,bz,1.2+hash(x,z,68)*1.5,undefined,hillY(bx,bz)-.08);st.shrubs++;};
  for(const [area,W] of Object.entries(WOODS)){if(!W.box)continue;const [x0,z0,x1,z1]=W.box;
    for(const [road,kind,h0,h1,step] of W.avenues||[])for(const e of net.edges)if(e.name===road)for(const side of [-1,1])for(let s=e.s0+step*.7;s<e.s1-4;s+=step){const p=e.line.at(s),t=e.line.tan(s),o=e.hw+(e.t.shoulder||0)+3;
        const x=p[0]-t[1]*o*side,z=p[1]+t[0]*o*side;if(!open(W,x,z)||near(x,z,2.2)||clash(x,z,5))continue;if(put(kind,x,z,h0+(h1-h0)*hash(x,z,69)))st.avenue++;}
    const S=W.step;for(let gx=x0+S/2;gx<x1;gx+=S)for(let gz=z0+S/2;gz<z1;gz+=S){const x=gx+(hash(gx,gz,72)-.5)*S*.95,z=gz+(hash(gx,gz,73)-.5)*S*.95;
      const rim=Math.min(x-x0,x1-x,z-z0,z1-z),g=fbm(x/40,z/40,74)+(rim<20?.14:0);   // groves, thicker toward the edge of the land
      if(g<.30+W.open*.42&&hash(gx,gz,75)>.045)continue;if(!open(W,x,z)||near(x,z,6.5)||!nav.at(x,z)||clash(x,z,4.6))continue;
      const m=pick(W.mix,x,z);if(m&&put(m[0],x,z,tall(m,x,z))){st.woods++;if(hash(x,z,76)<.55)bush(x,z);}}}
  return st;}
