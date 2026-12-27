// The roads between the places (stage 3, 2026-12-22, from the map he approved: worldPlan.js ROADS; owner: "I don't like how it's only one
// road to get to all of these places", "where's the bridge between the suburbs and the city?"). Until now every road stopped at an area's
// edge, at bare grass or against a hillside. Here they go on: the Northern Highway from the top of Empire Avenue to Latveria, the chapel's
// lane, the Hills Parkway, the coast road east, the Beltway round it all, with ramps up to real viaducts over the river and over each
// other. Nobody walks or drives out here (crossing an area's edge is the loading screen, main.js driveAcross); it is what the roads look
// like leaving, and the land between.
// WAYS: `area` = only drawn in that area (the ground across a border belongs to the neighbour, so each side shows its own way out).
// kind: highway | ave | country | gravel | path
import * as THREE from 'three';
import {hillY} from './hills.js';
import {riverDist} from './river.js';
import {surface} from './pbr.js';import {rsRoad} from './kerbs.js';
import {col} from './util.js';
import {hash} from './trees.js';
const KIND={highway:{hw:8,lanes:2,lw:3.6,med:1.6,sh:2.2,cut:16},ave:{hw:6,lanes:2,lw:3,med:0,sh:1.4,cut:12},country:{hw:3.4,lanes:1,lw:3.4,med:0,sh:1.2,cut:9},gravel:{hw:3.4,sh:1,cut:8},path:{hw:2.6,sh:.35,cut:6}};
export const WAYS=[
  {name:'Northern Highway',kind:'highway',p:[[46,-398],[72,-470],[110,-560],[260,-760],[600,-980],[930,-1130],[1080,-1380],[980,-1700],[920,-1950]]},
  {name:'Northern Highway',kind:'country',p:[[920,-1950],[912,-2030],[930,-2094],[940,-2130],[940,-2161]],meets:'b'},
  {name:'Fort Empire Road',kind:'country',p:[[930,-1130],[985,-1142],[1040,-1166],[1082,-1204],[1110,-1230],[1126,-1236],[1144,-1236]],meets:'b'},
  {name:'Chapel Lane',kind:'country',p:[[-92,-398],[-150,-466],[-260,-540],[-390,-606],[-500,-622],[-556,-590],[-572,-545],[-560,-500],[-560,-476]],meets:'b',bulb:9},
  {name:'Hills Parkway',kind:'country',p:[[-1125.5,-760],[-1168,-757],[-1204,-742],[-1240,-690],[-1262,-560],[-1230,-420],[-1100,-330],[-900,-292],[-700,-262],[-545,-262]]},
  // Backbone Ridge, the off-road park: a gravel lane down from the parkway to its log arch (2026-12-27)
  {name:'Backbone Lane',kind:'gravel',p:[[-1098,-328.5],[-1104,-318],[-1112,-306.5],[-1123,-300.5],[-1137,-299.5]],meets:'ab'},
  {name:'Harbor Boulevard',kind:'country',p:[[199,0],[214,1],[232,9],[256,28],[300,52],[350,55.5],[400,62],[485.6,111.2],[520,130],[640,170],[740,176],[800,192],[848,216],[872,227],[887,232]],meets:'ab'},
  // round the north of the bay to Gotham (2026-12-24: there was only grass between the port and the city)
  {name:'Bay Road',kind:'ave',p:[[1147,232],[1158,235],[1172,245],[1190,254],[1236,262],[1290,282],[1380,304],[1470,320],[1560,325],[1680,315],[1790,317],[1880,330],[1950,341],[1986,350],[2003.5,363]],meets:'ab'},
  {name:'Empire Beltway',kind:'highway',loop:true,over:true,p:[[-500,-340],[-330,-480],[-150,-560],[80,-585],[300,-540],[520,-460],[700,-340],[810,-190],[845,-10],[830,220],[720,440],[430,560],[200,606],[0,606],[-330,520],[-600,410],[-800,310],[-872,100],[-800,-130],[-660,-270]]},
  {name:'Shore Road',kind:'country',p:[[2,352],[5,378],[28,430],[20,520],[0,606]]},
  {name:'Ocean Parkway',kind:'country',p:[[0,606],[14,700],[60,800],[70,920],[30,1040],[40,1160],[120,1270],[205,1350],[236,1420],[236,1462.5]],meets:'b'},
  // the airport, across the river (2026-12-22): the bridge from downtown's west end, and the road out to the Beltway
  {name:'Airport Bridge',kind:'ave',ramp:44,deck:4.6,p:[[-199,28],[-210,31],[-219,44],[-223,62],[-224,90],[-224,130],[-223,200],[-223,248],[-224.5,262],[-229.5,273],[-240,277.5]],meets:'ab'},
  {name:'Lakeside Road',kind:'country',p:[[-704,371],[-705,392],[-701,430],[-698,456],[-698,476]],meets:'b'},
  {name:'Airport Road',kind:'country',p:[[-630,317],[-630,334],[-624,356],[-612,384],[-603,404]]},
  {name:'Westgate Boulevard',kind:'ave',p:[[-922,17.5],[-912,17.5],[-896,19],[-880,24],[-866,33],[-857,45]]},
  // Empire Stadium (2026-12-27): off the Beltway across from Westgate Boulevard, into its lot
  {name:'Stadium Drive',kind:'ave',p:[[-806,44],[-822,44],[-840,44.6],[-857,45]]},
  // the university: from downtown's west side along the campus, then up to the Hills Parkway
  {name:'College Avenue',kind:'ave',p:[[-186,-101],[-215,-104],[-260,-107],[-300,-104],[-321.5,-104]],meets:'ab'},
  {name:'College Avenue',kind:'ave',p:[[-528.5,-104],[-545,-106],[-562,-118],[-574,-145],[-578,-190],[-574,-232],[-566,-258]]},
  // Eastside (2026-12-26): from Midtown's General Avenue, up from Harbor Boulevard, and north to the Beltway
  {name:'General Avenue',kind:'ave',p:[[235,-316],[246,-315],[264,-313],[278,-313],[290,-313]],meets:'ab'},
  {name:'Eastside Avenue',kind:'ave',p:[[232,9],[246,-6],[254,-40],[256,-90],[257,-150],[260,-205],[268,-236],[280,-250],[290,-252]],meets:'ab'},
  // Linwood Courts (2026-12-27): its street down to Harbor Boulevard, its drive over to Eastside Avenue
  {name:'Marsh Street',kind:'ave',p:[[486,44],[486,70],[486,92],[485.6,111.2]],meets:'ab'},
  {name:'Linwood Drive',kind:'ave',p:[[254,-40],[262,-38],[274,-36.4],[290,-36]],meets:'ab'},
  // Alder Heights (2026-12-27): its main street up to the boulevard
  {name:'Alder Avenue',kind:'ave',p:[[350,98],[350,86],[350,72],[350,55.5]],meets:'ab'},
  {name:'Mill Road',kind:'ave',p:[[486,-366],[486,-384],[490,-410],[498,-440],[506,-468]],meets:'ab'},
  {name:'Wayne Estate Road',kind:'gravel',p:[[2260,-104],[2260,-88],[2254,-66],[2238,-44],[2212,-24],[2170,-4],[2110,24],[2050,60],[2016,120],[2004,200],[2008,300],[2008,374]]},
  // from the end of Empire Hills Drive on the summit, over the canyon, to the houses on the hills beyond (2026-12-24). air: its deck runs straight from one end's height to the other's
  {name:'Canyon Bridge',kind:'country',air:45.6,p:[[-987,-1149],[-986,-1172],[-982,-1220],[-977,-1290],[-975,-1338]]},
  // (each side of the river used to have a make-believe way on, for when the other side was hidden; both are drawn since 2026-12-24 and they lay across downtown)
];
// ---- centre lines, a point every ~5 m: {x, z, nx, nz, s, h}
for(const w of WAYS){const P=w.p,n=P.length,L=!!w.loop,at=i=>L?P[(i+n)%n]:P[Math.max(0,Math.min(n-1,i))],o=[];
  for(let i=0;i<(L?n:n-1);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),k=Math.max(2,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/(w.area?2.5:5)));
    for(let j=0;j<k;j++){const t=j/k,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);o.push({x:q(0),z:q(1)});}}
  o.push(L?{...o[0]}:{x:P[n-1][0],z:P[n-1][1]});let s=0;
  o.forEach((q,i)=>{const a=o[i?i-1:L?o.length-2:0],b=o[i<o.length-1?i+1:L?1:i],l=Math.hypot(b.x-a.x,b.z-a.z)||1;q.nx=-(b.z-a.z)/l;q.nz=(b.x-a.x)/l;if(i)s+=Math.hypot(q.x-o[i-1].x,q.z-o[i-1].z);q.s=s;q.h=0;q.open=false;});w.pts=o;w.len=s;w.k=KIND[w.kind];}
const BOX=WAYS.map(w=>{const b=[1e9,1e9,-1e9,-1e9];for(const p of w.pts){b[0]=Math.min(b[0],p.x);b[1]=Math.min(b[1],p.z);b[2]=Math.max(b[2],p.x);b[3]=Math.max(b[3],p.z);}return b;});
// metres from the edge of the nearest road's verge (big when none is near); area: that side's own ways count too
export function wayDist(x,z,area=null,max=60,air=false){let best=max;WAYS.forEach((w,i)=>{if(w.area&&w.area!==area||w.air&&!air)return;const b=BOX[i],m=best+w.k.hw+w.k.sh;if(x<b[0]-m||x>b[2]+m||z<b[1]-m||z>b[3]+m)return;
  const P=w.pts;for(let k=0;k<P.length;k++){const d=Math.hypot(x-P[k].x,z-P[k].z)-w.k.hw-w.k.sh;if(d<best)best=d;}});return best;}
// a hill is cut open where a road goes through: flat on the verge, all of it 24 m away
export function wayCut(x,z,area){const d=wayDist(x,z,area,30);if(d>=24)return 1;const t=Math.max(0,(d-1.5)/22.5);return t*t*(3-2*t);}
// ---- heights: over the river, and the Beltway over what it crosses
const DECK=7.2,RAMP=130;
{const bumps=new Map();const bump=(w,s,flat)=>{let L=bumps.get(w);if(!L)bumps.set(w,L=[]);L.push([s,flat]);};
  for(const w of WAYS){if(w.area||w.air)continue;let from=null;w.pts.forEach((p,i)=>{const wet=riverDist(p.x,p.z)<13;if(wet&&from==null)from=p.s;if(from!=null&&(!wet||i===w.pts.length-1)){bump(w,(from+p.s)/2,(p.s-from)/2+12);from=null;}});}
  const belt=WAYS.find(w=>w.over);for(const w of WAYS){if(w===belt||w.area||w.air)continue;const e=w.pts[w.pts.length-1];if(w.name==='Shore Road'||w.name==='Hills Parkway'||w.name==='Airport Road'||w.name==='Airport Bridge'||w.name==='Westgate Boulevard'||w.name==='Stadium Drive'||w.name==='College Avenue'||w.name==='Lakeside Road'||w.name==='Fort Empire Road'||w.name==='Ocean Parkway'||w.name==='Bay Road'||w.name==='Mill Road'||w.name==='Backbone Lane')continue;   // these join it
    for(const p of belt.pts){let d=1e9;for(const q of w.pts){const t=Math.hypot(p.x-q.x,p.z-q.z);if(t<d)d=t;}if(d<5)bump(belt,p.s,w.k.hw+16);}}
  for(const [w,L] of bumps)for(const p of w.pts)for(const [s,flat] of L){let d=Math.abs(p.s-s);if(w.loop)d=Math.min(d,w.len-d);d-=flat;const t=d<=0?1:Math.max(0,1-d/(w.ramp||RAMP)),h=(w.deck||DECK)*t*t*(3-2*t);if(h>p.h)p.h=h;if(d<14)p.open=true;}}
// the surface over the ground: a hand's breadth, down to almost nothing where a road meets an area's own paving
const BASE=.16;for(const w of WAYS)for(const p of w.pts)p.h+=w.loop?0:-(BASE-.035)*(1-Math.min(1,(w.meets==='b'?w.len-p.s:w.meets==='ab'?Math.min(p.s,w.len-p.s):p.s)/12));
export function buildHighways(scene){for(const w of WAYS)if(w.air){const y0=hillY(w.pts[0].x,w.pts[0].z);for(const p of w.pts){const g=hillY(p.x,p.z),t=p.s/w.len;p.h=Math.max(.02,y0+(w.air-y0)*t-g-BASE);p.open=p.h>1.4;}}
  const out={meshes:[],ways:WAYS.length,bridges:0};
  // area -> material -> arrays
  const sets=new Map(),get=(a,m)=>{const k=(a||'')+'|'+m;let S=sets.get(k);if(!S)sets.set(k,S={area:a,mat:m,P:[],U:[],C:[],I:[]});return S;};
  const W3=new THREE.Color(1,1,1),white=col('#efeee8'),yellow=col('#e3b53a'),grass=col('#d8e4c8'),conc=col('#d6d2c8'),concD=col('#b9b4a8'),steel=col('#c9ced2'),grav=col('#cbc3b2'),pave=col('#d9d2c4');
  // a ribbon whose section is [[offset, height above the deck], …], between two samples' indices
  const ribbon=(w,mat,sec,color,{i0=0,i1=w.pts.length-1,tile=4,ground=false,sel=null,close=false}={})=>{const S=get(w.area,mat),m=sec.length;let u=0;const us=[0];for(let j=1;j<m;j++)us.push(u+=Math.hypot(sec[j][0]-sec[j-1][0],sec[j][1]-sec[j-1][1]));
    let prev=-1;for(let i=i0;i<=i1;i++){const p=w.pts[i];if(sel&&!sel(p,i)){prev=-1;continue;}const y0=hillY(p.x,p.z)+BASE+p.h,b=S.P.length/3;
      sec.forEach(([o,y],j)=>{const oo=typeof o==='function'?o(p):o;S.P.push(p.x+p.nx*oo,(ground&&y==null)?hillY(p.x+p.nx*oo,p.z+p.nz*oo)-.12:y0+y,p.z+p.nz*oo);if(mat==='grass'){const n=S.P.length;S.U.push(S.P[n-3]/4,-S.P[n-1]/4);}else S.U.push(us[j]/tile,p.s/tile);S.C.push(color.r,color.g,color.b);});
      if(prev>=0)for(let j=0;j<m-1;j++){const a=prev+j,c=b+j;S.I.push(a,a+1,c,a+1,c+1,c);}prev=b;}};
  // paint: a thin strip on the deck, dashed or not
  const paint=(w,o,wd,color,dash)=>{const S=get(w.area,'paint');const put=(s0,s1)=>{let i=w._i||0;const P=w.pts;const at=s=>{while(i<P.length-2&&P[i+1].s<s)i++;while(i>0&&P[i].s>s)i--;const a=P[i],b=P[i+1],t=Math.max(0,Math.min(1,(s-a.s)/((b.s-a.s)||1)));return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,nx:a.nx+(b.nx-a.nx)*t,nz:a.nz+(b.nz-a.nz)*t,y:hillY(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)+BASE+a.h+(b.h-a.h)*t+.022};};
      const n=Math.max(1,Math.ceil((s1-s0)/5));let prev=-1;for(let k=0;k<=n;k++){const q=at(s0+(s1-s0)*k/n),b=S.P.length/3;for(const e of [-wd/2,wd/2]){S.P.push(q.x+q.nx*(o+e),q.y,q.z+q.nz*(o+e));S.U.push(0,0);S.C.push(color.r,color.g,color.b);}if(prev>=0)S.I.push(prev,prev+1,b,prev+1,b+1,b);prev=b;}};
    if(!dash)return put(0,w.len);for(let s=0;s<w.len-dash[0];s+=dash[0]+dash[1])put(s,s+dash[0]);};
  for(const w of WAYS){const k=w.k,hw=k.hw,sh=k.sh,paved=w.kind!=='gravel'&&w.kind!=='path';
    ribbon(w,paved?'asphalt':w.kind==='path'?'concrete':'gravel',paved?[[-hw,0],[0,.05],[hw,0]]:[[-hw,0],[hw,0]],w.kind==='gravel'?grav:w.kind==='path'?pave:W3,{tile:paved?8:3});
    const onLand=p=>!p.open&&!(w.bulb&&p.s>w.len-w.bulb+.4);
    for(const sd of [-1,1]){
      if(w.kind!=='path'&&w.kind!=='gravel')ribbon(w,'gravel',[[sd*hw,-.005],[sd*(hw+sh),-.05]],grav,{sel:onLand,tile:2});
      // the bank down to the meadow: a gentle verge, a longer slope under the ramps
      const e=hw+(w.kind==='path'||w.kind==='gravel'?0:sh);ribbon(w,'grass',[[sd*e,-.05],[p=>sd*(e+1+p.h*.8),null],[p=>sd*(e+3.2+p.h*1.7),null]].map((q,j)=>j===1?[q[0],0]:q),grass,{sel:onLand,ground:true,tile:4});}
    if(w.bulb){const q=w.pts[w.pts.length-1],S=get(w.area,'asphalt'),G=get(w.area,'gravel'),N=40;for(const [T,r0,r1,y0,y1,c] of [[S,0,w.bulb,.055,.05,W3],[G,w.bulb,w.bulb+1.3,.045,-.03,grav]]){const b=T.P.length/3;for(let j=0;j<=N;j++)for(const [r,y] of [[r0,y0],[r1,y1]]){const x=q.x+Math.cos(j/N*Math.PI*2)*r,z=q.z+Math.sin(j/N*Math.PI*2)*r;T.P.push(x,y+hillY(x,z),z);T.U.push(x/(T===S?8:2),-z/(T===S?8:2));T.C.push(c.r,c.g,c.b);}for(let j=0;j<N;j++){const a=b+j*2;T.I.push(a,a+1,a+2,a+1,a+3,a+2);}}}
    if(!paved)continue;
    // where a ramp becomes a viaduct: the abutment, a concrete face across the end of the bank with sloping wing walls
    for(let i=1;i<w.pts.length;i++){const a=w.pts[i-1],b=w.pts[i];if(a.open===b.open)continue;const p=a.open?b:a,S=get(w.area,'concrete'),e=hw+sh,g=hillY(p.x,p.z),top=g+BASE+p.h-.05,q=S.P.length/3;
      for(const [o,y] of [[-e-3.6-p.h*1.7,g-.2],[-e-.5,top],[e+.5,top],[e+3.6+p.h*1.7,g-.2],[-e-.5,g-.2],[e+.5,g-.2]]){S.P.push(p.x+p.nx*o,y,p.z+p.nz*o);S.U.push(o/3,y/3);S.C.push(conc.r,conc.g,conc.b);}
      S.I.push(q,q+4,q+1,q+4,q+5,q+1,q+5,q+2,q+1,q+5,q+3,q+2);}
    // lines
    if(k.med){for(const sd of [-1,1]){paint(w,sd*(k.med/2+.35),.12,yellow);paint(w,sd*(k.med/2+k.lw),.12,white,[3,9]);paint(w,sd*(hw-.35),.14,white);}
      // the concrete median barrier (its real profile: a foot, a slope, a slender top)
      const J=[[-.3,.03],[-.3,.1],[-.13,.36],[-.08,.84],[.08,.84],[.13,.36],[.3,.1],[.3,.03]];ribbon(w,'concrete',J,conc,{tile:2.4,sel:p=>p.open});}
    else{paint(w,.115,.11,yellow);paint(w,-.115,.11,yellow);for(const sd of [-1,1]){paint(w,sd*(hw-.3),.12,white);for(let l=1;l<k.lanes;l++)paint(w,sd*l*k.lw,.12,white,[3,6]);}}
    // steel guard rails on the highway and wherever the road is up on a bank; parapets on the viaducts
    const railOn=()=>false;   /* none along the ground (owner, 2026-12-24: he drives on and off the road anywhere); the bridges have their parapets */for(const sd of [-1,1]){const o=hw+sh-.35,B=[[0,.42],[.05,.47],[.08,.52],[.02,.58],[.08,.64],[.05,.70],[0,.75]].map(([a,y])=>[sd*(o-a),y]);ribbon(w,'steel',B,steel,{sel:railOn,tile:1.4});
      const S=get(w.area,'steel');let last=-9;for(const p of w.pts){if(!railOn(p)||p.s-last<3.9)continue;last=p.s;const y=hillY(p.x,p.z)+BASE+p.h,tx=p.nz,tz=-p.nx;   // an I-section post
        for(const [a0,b0,a1,b1] of [[o,-.06,o,.06],[o+.1,-.06,o+.1,.06],[o,0,o+.1,0]]){const b=S.P.length/3;for(const [a,c,yy] of [[a0,b0,-.3],[a1,b1,-.3],[a1,b1,.72],[a0,b0,.72]]){S.P.push(p.x+p.nx*sd*a+tx*c,y+yy,p.z+p.nz*sd*a+tz*c);S.U.push(c,yy);S.C.push(steel.r*.8,steel.g*.8,steel.b*.8);}S.I.push(b,b+1,b+2,b,b+2,b+3);}}}
    // viaducts: a haunched concrete girder under the deck, parapets, and piers with flared heads
    const open=p=>p.open;if(w.pts.some(open)){out.bridges++;const e=hw+.55;
      ribbon(w,'concrete',[[-e+.05,.95],[-e-.2,.95],[-e-.28,-.35],[-e+.9,-.55],[-hw*.62,-1.5],[hw*.62,-1.5],[e-.9,-.55],[e+.28,-.35],[e+.2,.95],[e-.05,.95]],conc,{sel:open,tile:3});
      for(const sd of [-1,1])ribbon(w,'concrete',[[sd*(e-.05),.95],[sd*(e-.12),.3],[sd*hw,.02]],conc,{sel:open,tile:3});
      const S=get(w.area,'concrete');let last=-99;for(const p of w.pts){if(!p.open||p.s-last<26)continue;const y=hillY(p.x,p.z)+BASE+p.h-1.5;if(WAYS.some(v=>v!==w&&!v.area&&v.pts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<v.k.hw+4.5)))continue;last=p.s;
        const tx=p.nz,tz=-p.nx,R=[[-3,1.5,.8],[y-2.6,1.5,.8],[y-1.5,2.1,.9],[y-.5,hw*.52,1.15],[y+.05,hw*.6,1.25]],N=20;let b=S.P.length/3;   // rounded-end wall pier, flaring into the girder
        R.forEach(([yy,a,c],r)=>{for(let j=0;j<=N;j++){const t=j/N*Math.PI*2,ca=Math.cos(t),sa=Math.sin(t),ex=Math.sign(ca)*Math.pow(Math.abs(ca),.6)*a,ez=Math.sign(sa)*Math.pow(Math.abs(sa),.75)*c;S.P.push(p.x+p.nx*ex+tx*ez,yy,p.z+p.nz*ex+tz*ez);S.U.push(j/N*3,yy/3);S.C.push(concD.r,concD.g,concD.b);
          if(r&&j<N){const q=b+r*(N+1)+j,o=q-N-1;S.I.push(o,q,o+1,o+1,q,q+1);}}});}}}
  const mats={asphalt:rsRoad(),gravel:surface('gravel',{envMapIntensity:.35}),grass:surface('grass'),concrete:surface('concrete',{envMapIntensity:.4,side:THREE.DoubleSide}),
    steel:new THREE.MeshStandardMaterial({vertexColors:true,metalness:.75,roughness:.42,side:THREE.DoubleSide}),paint:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})};
  for(const S of sets.values()){const {P,I}=S;if(!I.length)continue;const flat=S.mat==='asphalt'||S.mat==='gravel'||S.mat==='grass'||S.mat==='paint';
    if(flat)for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;if((P[b+2]-P[a+2])*(P[c]-P[a])-(P[b]-P[a])*(P[c+2]-P[a+2])<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q;}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(S.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(S.C,3));g.setIndex(I);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mats[S.mat]);m.name='way-'+S.mat+(S.area?'-'+S.area:'');m.receiveShadow=true;if(S.area)m.userData.areaFixed=S.area;else m.userData.areaShared=true;scene.add(m);out.meshes.push(m);out.tris=(out.tris||0)+I.length/3;}
  return out;}
