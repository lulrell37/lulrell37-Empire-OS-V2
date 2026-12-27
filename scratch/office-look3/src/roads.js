// The road network (owner, 2026-12-17/18: "less straight roads, real traffic like GTA … GTA 6 Miami style"). Replaces the old
// straight grid (world.js XR / ZR). Downtown keeps a small street grid around Empire Tower, The Studio and his penthouse tower
// (a real downtown core is a grid); everything else curves: a ring road, two diagonal avenues, Bayshore Boulevard along the water
// with a palm median, roundabouts, winding suburb crescents with cul-de-sacs, and a country road out to the estates.
//
// Roads are named runs of nodes (ROADS); each pair of neighbouring nodes is an edge, drawn as a smooth curve (centripetal Catmull-Rom
// through the run, so a road keeps its tangent through a node it passes). Nodes where 3+ edges meet are intersections (a patch with
// rounded kerb returns); a node with `ring` is a roundabout; a node with `bulb` is a cul-de-sac. Pure data + maths here; world.js
// draws it (roadMeshes), traffic.js drives on it (lanes()).
import {HILLS_SHIFT} from './hills.js';
import polygonClipping from 'polygon-clipping';

// lanes: per direction; lw lane width; park: parking lane each side (parked cars); median: centre strip width (palms on blvd);
// walk: sidewalk width (city: the whole land is paved, walk is only the kerb-side strip); style: how the land beside it is drawn.
export const TYPES={
  blvd:   {lanes:2,lw:3.4,park:0,  median:5,  walk:5, speed:14,style:'city', name:'boulevard'},
  ring:   {lanes:2,lw:3.4,park:0,  median:2.4,walk:4, speed:16,style:'city', name:'ring road'},
  ave4:   {lanes:2,lw:3.0,park:0,  median:0,  walk:4, speed:12,style:'city', name:'avenue'},
  ave2:   {lanes:1,lw:3.4,park:2.4,median:0,  walk:4, speed:11,style:'city', name:'street'},
  res:    {lanes:1,lw:3.2,park:2.2,median:0,  walk:1.8,verge:1.4,speed:9,style:'suburb',name:'residential street'},
  country:{lanes:1,lw:3.4,park:0,  median:0,  walk:0, shoulder:1.2,speed:15,style:'country',name:'country road'},
  // out of downtown toward the highways (highways.js carries them on): two lanes each way, a barrier between, a hard gravel shoulder
  highway:{lanes:2,lw:3.6,park:0,  median:1.6,walk:0, shoulder:2.2,speed:19,style:'highway',name:'highway'},
  // Empire Hills' private roads (NEIGHBORHOODS.md: "private winding 6-7 m roads, no curbs"): no lane paint, a cobble edge, slow
  estate: {lanes:1,lw:3.2,park:0,  median:0,  walk:0, shoulder:.7, speed:9, style:'estate', name:'private road'},
};
export const halfW=t=>t.lanes*t.lw+t.park+t.median/2;

// ---- nodes: [x, z, opts]
const N={};const node=(id,x,z,o={})=>{N[id]={id,x,z,...o};return id;};
// downtown core grid (the landmark blocks: tower 0..50 x -50..0, studio -50..0 x -50..0, penthouse 50..100 x -100..-50)
for(const x of [-50,0,50,100])for(const z of [-100,-50,0])node(`g${x}_${z}`,x,z,{signal:true});
// ring road
node('BW',-184,28);node('W3',-182,0,{signal:true});node('W2',-178,-50,{signal:true});node('W1',-172,-100,{signal:true});
node('NWC',-148,-160,{signal:true});node('NW2',-108,-182,{signal:true});node('N0',-50,-188,{signal:true});node('N1',0,-191,{signal:true});node('N2',50,-188,{signal:true});
node('NEC',150,-156,{signal:true});node('E1',176,-100,{signal:true});node('E2',184,-50,{signal:true});node('E3',181,0,{ring:{r:12,w:7.6}});node('BE',178,34);
// Bayshore Boulevard (the waterfront) and its roundabout at the foot of Empire Avenue
node('B1',-106,57,{signal:true});node('B2',-50,45,{signal:true});node('R0',0,49,{ring:{r:16,w:9}});node('B3',50,41,{signal:true});node('B4',100,53,{signal:true});
// Coral Street (the winding west street) and the two diagonals
node('CC',-100,-140,{signal:true});node('C100',-114,-100,{signal:true});node('C50',-104,-50,{signal:true});node('C0',-112,0,{signal:true});
node('NE1',126,-128);
// Empire Avenue south over the bridge into the suburbs
node('BR',0,70);node('S0',0,104);
// suburbs: Palm Crescent (his street, straight in front of his and Dion's houses), Coral Ridge, Sunset Lane, two connectors
node('S1',0,150);node('PW0',-50,153);node('PW1',-112,151);node('PW2',-166,126,{bulb:9});node('P30',30,150);node('PE0',64,150);node('P90',92,150);
node('PE2',138,166);node('PE3',170,192,{bulb:9});
node('S2',-4,216);node('RW0',-60,227);node('RW1',-118,205);node('RW2',-170,232,{bulb:9});node('RE0',58,210);node('RE1',116,236);node('RE2',168,212,{bulb:9});
node('S3',6,281);node('TW0',-76,292);node('TW1',-150,270,{bulb:9});node('TE0',72,276);node('TE1',160,304);node('S4',2,352);
// the school campus south of Sunset Lane (2026-12-22): School Lane, Riverside Elementary west of the avenue, Empire High east
node('SLW',-150,350,{bulb:12});node('SLE',160,346);
// the country road east to the estates (the chapel, Wayne Manor, the mansion) and Latveria's border
node('NH',46,-398);node('CH',-92,-398);   // where highways.js takes over (Northern Highway, Chapel Lane)
// Midtown (2026-12-22): off the Northern Highway north of downtown; Mercy Street loops round Empire General Hospital's block
node('MH',24,-320,{signal:true});node('M1',90,-322,{signal:true});node('M2',172,-322,{signal:true});node('ME',222,-316,{bulb:13});
node('MN1',93,-404);node('MN2',170,-405);node('MS1',95,-250);node('MS2',176,-251);
node('X0',199,0);   // the Estate Road ends at the city's edge: Empire Hills moved north-west (2026-12-22), the roads between places are stage 3
// Eastside (2026-12-26, eastsidePlan.js): three streets across, four down, joined to the city by highways.js (General Avenue, Eastside Avenue, Mill Road)
for(const [k,z] of [['L',-313],['A',-252],['C',-191]])[318,402,486,570].forEach((x,i)=>node('E'+k+i,x,z,{signal:k==='A'}));
// Linwood Courts (2026-12-27, courtsPlan.js): Marsh Street on down from Eastside, Linwood Drive across it
node('HM',486,-36,{signal:true});node('HS',486,44);node('HW',290,-36);node('HE',560,-36,{bulb:9});
// Alder Heights (2026-12-27, alderPlan.js): its main street south from Harbor Boulevard, two streets of houses across it
node('AHN',350,98);node('AHJ',350,206,{signal:true});node('AHR',350,286);node('AJW',268,206,{bulb:9});node('AJE',432,206,{bulb:9});node('ARW',268,286,{bulb:9});node('ARE',432,286,{bulb:9});
// Press Row (2026-12-27, pressPlan.js): Press Street west off Chapel Lane, Bindery Lane north off it
node('PRJ',-55.4,-300);node('PRM',-178,-300);node('PRW',-284,-300,{bulb:9});node('PRN',-178,-392,{bulb:9});
node('ELW',293,-313);node('EAW',293,-252);node('EN',486,-363);
const hs=(x,z)=>[x+HILLS_SHIFT.dx,z+HILLS_SHIFT.dz],HN=(id,x,z,o)=>node(id,...hs(x,z),o),HP=a=>a.map(q=>Array.isArray(q)?hs(q[0],q[1]):q);
HN('X1',300,0,{bulb:9});HN('XW',356,1);
// Empire Hills (2026-12-22): the gate road north into the estates, a loop at the top, the club road south (hillsLayout.js)
HN('HG',314,3);HN('HJ',372,-166);HN('HK',436,-262);HN('HT',430,-389.2,{bulb:12});HN('CL',366,140,{bulb:14});HN('XM',426,0);HN('X2',474,0);HN('XL',488,-2,{bulb:10});

// ---- roads: [name, type, [node ids or [x,z] points]]
export const ROADS=[
  ['Ring Road','ring',['BW','W3','W2','W1','NWC','NW2','N0','N1','N2','NEC','E1','E2','E3','BE']],
  ['Bayshore Boulevard','blvd',['BW',[-150,42],'B1','B2','R0','B3','B4',[142,44],'BE']],
  ['Main Street','ave4',['W3',[-148,-7],'C0','g-50_0','g0_0','g50_0','g100_0',[142,6],'E3']],
  ['Flagler Street','ave2',['W2',[-142,-58],'C50','g-50_-50','g0_-50','g50_-50','g100_-50',[142,-42],'E2']],
  ['Brickell Street','ave2',['W1',[-142,-108],'C100','g-50_-100','g0_-100','g50_-100','g100_-100',[140,-93],'E1']],
  ['Coral Street','ave2',['NW2','CC','C100','C50','C0','B1']],
  ['Coral Way','ave2',['g-50_-100','CC','NWC']],
  ['Biscayne Diagonal','ave4',['g100_-100','NE1','NEC']],
  ['West Avenue','ave2',['N0',[-47,-145],'g-50_-100','g-50_-50','g-50_0','B2']],
  ['Empire Avenue','ave4',['N1',[3,-146],'g0_-100','g0_-50','g0_0','R0','BR','S0','S1','S2','S3','S4']],
  ['Collins Avenue','ave2',['N2',[53,-146],'g50_-100','g50_-50','g50_0','B3']],
  ['East Avenue','ave2',['g100_-100','g100_-50','g100_0','B4']],
  ['Palm Crescent','res',['PW2','PW1','PW0','S1','P30','PE0','P90','PE2','PE3']],
  ['Coral Ridge','res',['RW2','RW1','RW0','S2','RE0','RE1','RE2']],
  ['Sunset Lane','res',['TW1','TW0','S3','TE0','TE1']],
  ['Westway','res',['PW1',[-132,178],'RW1',[-100,252],'TW0']],
  ['Eastway','res',['PE2',[122,198],'RE1',[132,258],[154,278],'TE1']],
  ['School Lane','res',['SLW',[-76,354],'S4',[84,355],'SLE',[169,324],'TE1']],
  ['Estate Road','country',['E3','X0']],
  ['Northern Highway','highway',['N1',[4,-232],'MH','NH']],
  ['General Avenue','ave4',['MH',[56,-323],'M1',[131,-325],'M2','ME']],
  ['Mercy Street','ave2',['M1',[85,-362],'MN1',[131,-413],'MN2',[179,-364],'M2',[181,-288],'MS2',[136,-243],'MS1',[86,-286],'M1']],
  ['Chapel Lane','country',['N0',[-50,-232],'PRJ',[-60,-320],'CH']],
  ['Press Street','ave2',['PRJ','PRM','PRW']],
  ['Bindery Lane','ave2',['PRM','PRN']],
  ['Valley Road','country',HP(['X1','HG',[330,8],'XW',[392,-8],'XM',[452,4],'X2','XL'])],
  ['Linden Street','ave2',['ELW','EL0','EL1','EL2','EL3']],
  ['Eastside Avenue','ave2',['EAW','EA0','EA1','EA2','EA3']],
  ['Cooper Street','ave2',['EC0','EC1','EC2','EC3']],
  ['Carver Street','ave2',['EL0','EA0','EC0']],
  ['Delia Street','ave2',['EL1','EA1','EC1']],
  ['Marsh Street','ave2',['EN','EL2','EA2','EC2','HM','HS']],
  ['Linwood Drive','res',['HW','HM','HE']],
  ['Alder Avenue','ave2',['AHN','AHJ','AHR']],
  ['Juniper Street','res',['AJW','AHJ','AJE']],
  ['Rowan Street','res',['ARW','AHR','ARE']],
  ['Ropewalk Street','ave2',['EL3','EA3','EC3']],
  ['Empire Hills Drive','estate',HP(['HG',[311,-26],[309,-78],[317,-124],[340,-153],'HJ',[408,-172],[436,-192],[446,-226],'HK',[412,-281],[382,-289],[350,-301],[327,-327],[325,-358],[340,-381],[366,-389.2],[398,-389.2],'HT'])],
  ['Summit Lane','estate',HP(['HJ',[371,-204],[382,-238],[410,-256],'HK'])],
  ['Clubhouse Road','estate',HP(['XW',[351,40],[347,92],[352,124],'CL'])],
];
// the bridge deck is the road over the river (world.js draws it): no ribbon there
export const BRIDGE_Z=[72,100];

// ---- maths
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],len=a=>Math.hypot(a[0],a[1]);
const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l];},left=t=>[-t[1],t[0]];
// centripetal Catmull-Rom segment p1->p2 sampled every ~step metres
function cr(p0,p1,p2,p3,step){const a=.5,d=(p,q)=>Math.pow(Math.max(len(sub(q,p)),1e-3),a);
  const t0=0,t1=t0+d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3),n=Math.max(2,Math.ceil(len(sub(p2,p1))/step)),out=[];
  for(let k=0;k<=n;k++){const t=t1+(t2-t1)*k/n;
    const A1=add(mul(p0,(t1-t)/(t1-t0)),mul(p1,(t-t0)/(t1-t0))),A2=add(mul(p1,(t2-t)/(t2-t1)),mul(p2,(t-t1)/(t2-t1))),A3=add(mul(p2,(t3-t)/(t3-t2)),mul(p3,(t-t2)/(t3-t2)));
    const B1=add(mul(A1,(t2-t)/(t2-t0)),mul(A2,(t-t0)/(t2-t0))),B2=add(mul(A2,(t3-t)/(t3-t1)),mul(A3,(t-t1)/(t3-t1)));
    out.push(add(mul(B1,(t2-t)/(t2-t1)),mul(B2,(t-t1)/(t2-t1))));}
  return out;}
// a polyline with arc length, tangent and normal at any distance
export class Line{
  constructor(pts){this.p=pts;this.c=[0];for(let i=1;i<pts.length;i++)this.c.push(this.c[i-1]+len(sub(pts[i],pts[i-1])));this.len=this.c[this.c.length-1];}
  seg(s){s=Math.max(0,Math.min(this.len,s));let lo=0,hi=this.c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(this.c[m]<=s)lo=m;else hi=m;}return [lo,s];}
  // the same sums as seg/add/mul/sub/norm, without the in-between arrays (every car calls these every frame: their garbage made the
  // browser stop to clean up, 2026-12-21). One array out, numbers identical.
  segIx(s){s=Math.max(0,Math.min(this.len,s));let lo=0,hi=this.c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(this.c[m]<=s)lo=m;else hi=m;}return lo;}
  at(s,out){const ss=Math.max(0,Math.min(this.len,s)),i=this.segIx(s),j=Math.min(i+1,this.p.length-1),L=(this.c[j]-this.c[i])||1,f=(ss-this.c[i])/L,a=this.p[i],b=this.p[j];
    const o=out||[0,0];o[0]=a[0]+(b[0]-a[0])*f;o[1]=a[1]+(b[1]-a[1])*f;return o;}
  tan(s,out){const E=s<=1e-6?this.ta:s>=this.len-1e-6?this.tb:null;if(E){const o=out||[0,0];o[0]=E[0];o[1]=E[1];return o;}const i=this.segIx(s),j=Math.min(i+1,this.p.length-1),a=this.p[Math.max(0,j-1)],b=this.p[j],x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z)||1;
    const o=out||[0,0];o[0]=x/l;o[1]=z/l;return o;}
  // samples between s0 and s1 every step (always both ends)
  range(s0,s1,step){const n=Math.max(1,Math.ceil(Math.abs(s1-s0)/step)),o=[];for(let k=0;k<=n;k++)o.push(s0+(s1-s0)*k/n);return o;}
  // nearest point: [s, signed offset (left +), distance]
  nearest(x,z){let best=[0,0,1e9];for(let i=0;i<this.p.length-1;i++){const a=this.p[i],b=this.p[i+1],ab=sub(b,a),L2=ab[0]*ab[0]+ab[1]*ab[1]||1;
      let t=((x-a[0])*ab[0]+(z-a[1])*ab[1])/L2;t=Math.max(0,Math.min(1,t));const q=add(a,mul(ab,t)),d=Math.hypot(x-q[0],z-q[1]);
      if(d<best[2]){const n=left(norm(ab)),off=(x-q[0])*n[0]+(z-q[1])*n[1];best=[this.c[i]+t*Math.sqrt(L2),off,d];}}return best;}
}

// ---- the network: edges with their curve, trimmed ends, polygons; intersections; roundabouts
export function buildNet(){
  const edges=[],at={};const pt=v=>typeof v==='string'?[N[v].x,N[v].z]:v;
  for(const [name,tk,run] of ROADS){const t=TYPES[tk],P=run.map(pt);
    // the whole road as one curve, then cut at its nodes
    const ctrl=[add(P[0],sub(P[0],P[1])),...P,add(P[P.length-1],sub(P[P.length-1],P[P.length-2]))];
    let cur=null,curFrom=null;
    for(let i=0;i<P.length-1;i++){const s=cr(ctrl[i],ctrl[i+1],ctrl[i+2],ctrl[i+3],1.5);
      if(!cur){cur=s;curFrom=run[i];}else cur=cur.concat(s.slice(1));
      const to=run[i+1];if(typeof to!=='string'&&i<P.length-2)continue;   // an anonymous point: keep going
      const e={id:edges.length,name,type:tk,t,hw:halfW(t),a:curFrom,b:to,line:new Line(cur)};edges.push(e);
      for(const id of [e.a,e.b])(at[id]||(at[id]=[])).push(e);cur=null;}}
  // trim each end: intersections by the widest road there, roundabouts to their ring, dead ends and bends not at all
  for(const e of edges){e.s0=0;e.s1=e.line.len;
    for(const end of ['a','b']){const n=N[e[end]],list=at[e[end]];let d=0;
      if(n.ring){const r1=n.ring.r+n.ring.w/2;d=Math.sqrt(Math.max(1,r1*r1-e.hw*e.hw))-.6;}else if(list.length>=3)d=Math.max(...list.map(o=>o.hw))+4.5;
      else if(list.length===2&&list[0].type!==list[1].type)d=Math.max(list[0].hw,list[1].hw)+1;
      if(end==='a')e.s0=Math.min(d,e.line.len*.45);else e.s1=Math.max(e.line.len-d,e.line.len*.55);}}
  // two stretches of the same road meeting at a plain node share one direction there, or the pavement, lawn and kerb open a thin wedge of grass between them
  for(const list of Object.values(at)){if(list.length!==2)continue;const [p,q]=list;if(p.type!==q.type||p===q)continue;const id=[p.a,p.b].find(k=>k===q.a||k===q.b);if(N[id].ring)continue;
    const T=e=>{const A=e.a===id,t=e.line.tan(A?0:e.line.len);return A?t:mul(t,-1);},tp=T(p),tq=T(q),d=sub(tq,tp),l=len(d);if(l<1)continue;   // d runs through the node, out along q
    const m=mul(d,1/l);for(const [e,k] of [[p,-1],[q,1]]){if(e.a===id)e.line.ta=mul(m,k);else e.line.tb=mul(m,-k);}}
  // edge polygons: the asphalt from s0 to s1 (the bridge stretch excluded)
  const polys=[],pieces=[];
  for(const e of edges){const ss=e.line.range(e.s0,e.s1,1.5);let L=[],R=[],wasIn=false;
    const flush=()=>{if(L.length>1){const poly=[...L,...R.reverse()];poly.push(poly[0]);polys.push([poly]);pieces.push({e,L:L.slice(),R:R.slice().reverse()});}L=[];R=[];};
    for(const s of ss){const p=e.line.at(s),n=left(e.line.tan(s));
      if(Math.abs(p[0])<8&&p[1]>BRIDGE_Z[0]&&p[1]<BRIDGE_Z[1]){if(L.length){L.push([L[L.length-1][0],BRIDGE_Z[0]+.1]);R.push([R[R.length-1][0],BRIDGE_Z[0]+.1]);}flush();wasIn=true;continue;}
      if(wasIn){wasIn=false;L.push([p[0]+n[0]*e.hw,BRIDGE_Z[1]-.1]);R.push([p[0]-n[0]*e.hw,BRIDGE_Z[1]-.1]);}   // the asphalt meets the bridge deck (a metre of grass showed between them)
      L.push(add(p,mul(n,e.hw)));R.push(sub(p,mul(n,e.hw)));}
    flush();}
  // intersection patches with rounded kerb returns
  const nodes=[];
  for(const [id,list] of Object.entries(at)){const n=N[id],c=[n.x,n.z];
    if(n.ring){const r0=n.ring.r-n.ring.w/2,r1=n.ring.r+n.ring.w/2;polys.push([circle(c,r1,48)]);nodes.push({id,n,kind:'ring',c,r0,r1,legs:legs(list,id)});continue;}
    if(n.bulb&&list.length===1){polys.push([circle(c,n.bulb,32)]);nodes.push({id,n,kind:'bulb',c,r:n.bulb});continue;}
    if(list.length<3&&!(list.length===2&&list[0].type!==list[1].type))continue;
    const L=legs(list,id).sort((p,q)=>p.ang-q.ang),ring=[];
    for(let i=0;i<L.length;i++){const A=L[i],B=L[(i+1)%L.length];ring.push(A.R,A.L);
      // kerb return from A's left kerb to B's right kerb: quadratic through where the two kerb lines meet
      const X=meet(A.L,A.t,B.R,B.t);const ctl=X&&len(sub(X,c))<A.d+B.d+20?X:mul(add(A.L,B.R),.5);
      for(let k=1;k<8;k++){const u=k/8,q=add(add(mul(A.L,(1-u)*(1-u)),mul(ctl,2*u*(1-u))),mul(B.R,u*u));ring.push(q);}}
    ring.push(ring[0]);polys.push([ring]);nodes.push({id,n,kind:'x',c,legs:L,poly:ring,signal:!!n.signal&&L.length>=3});}
  // the union of every road surface (roundabout islands taken out again)
  let road=polygonClipping.union(...polys);
  const islands=nodes.filter(k=>k.kind==='ring').map(k=>[circle(k.c,k.r0,40)]);
  if(islands.length)road=polygonClipping.difference(road,...islands);road=closeCracks(road);
  const net={edges,nodes,N,at,road,pieces,islands};
  net.raster=raster(road);net.rasterH=raster(road,RAST_H);   // Empire Hills has its own window (it's far from the rest)
  return net;
  function legs(list,id){const out=[];for(const e of list){const atA=e.a===id,s=atA?e.s0:e.s1,p=e.line.at(s);let t=e.line.tan(s);if(!atA)t=mul(t,-1);
      const n=left(t);out.push({e,atA,s,p,t,ang:Math.atan2(t[1],t[0]),L:add(p,mul(n,e.hw)),R:sub(p,mul(n,e.hw)),d:atA?e.s0:e.line.len-e.s1});}
    // two ends of the same edge at one node (a loop) never happens in ROADS
    return out;}
}
export function circle(c,r,n){const o=[];for(let k=0;k<=n;k++){const a=k/n*Math.PI*2;o.push([c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r]);}o[n]=o[0];return o;}
// where p+t*u meets q+s*v (lines): null when parallel
function meet(p,u,q,v){const den=u[0]*v[1]-u[1]*v[0];if(Math.abs(den)<1e-4)return null;const w=sub(q,p),t=(w[0]*v[1]-w[1]*v[0])/den;return add(p,mul(u,t));}

// ---- a 1 m raster of the road surface (1 = asphalt) for quick lookups: heights, traffic, the crowd, lots
export const RAST={x0:-210,z0:-440,w:820,h:912,cell:1};   // down to Empire Hills' summit (z -430)
export const RAST_H={x0:HILLS_SHIFT.dx+290,z0:HILLS_SHIFT.dz-440,w:210,h:780,cell:1};   // Empire Hills' roads (hills.js HILLS_SHIFT)
function raster(road,R=RAST){const g=new Uint8Array(R.w*R.h);
  for(const poly of road)for(let ri=0;ri<poly.length;ri++){const ring=poly[ri],val=ri===0?1:0;fillRing(g,ring,val,ri===0);}
  return g;
  function fillRing(g,ring,val,outer){let z0=1e9,z1=-1e9;for(const p of ring){z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}
    for(let j=Math.max(0,Math.floor(z0-R.z0));j<=Math.min(R.h-1,Math.ceil(z1-R.z0));j++){const z=R.z0+j+.5,xs=[];
      for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];if((a[1]<=z)!==(b[1]<=z))xs.push(a[0]+(z-a[1])/(b[1]-a[1])*(b[0]-a[0]));}
      xs.sort((p,q)=>p-q);for(let k=0;k+1<xs.length;k+=2){const i0=Math.max(0,Math.ceil(xs[k]-R.x0-.5)),i1=Math.min(R.w-1,Math.floor(xs[k+1]-R.x0-.5));
        for(let i=i0;i<=i1;i++)g[j*R.w+i]=outer?val:0;}}}
}
export function onRoad(net,x,z){for(const [R,g] of [[RAST,net.raster],[RAST_H,net.rasterH]]){if(!g)continue;const i=Math.floor(x-R.x0),j=Math.floor(z-R.z0);
    if(i>=0&&j>=0&&i<R.w&&j<R.h)return g[j*R.w+i]===1;}return false;}
// the nearest edge to a point (for the crowd, traffic and placing things): {e, s, off, d}
export function nearestEdge(net,x,z,maxD=1e9){let best=null;for(const e of net.edges){const bb=e.bb||(e.bb=bbox(e.line.p));if(x<bb[0]-maxD||x>bb[2]+maxD||z<bb[1]-maxD||z>bb[3]+maxD)continue;
    const [s,off,d]=e.line.nearest(x,z);if(d<maxD&&(!best||d<best.d))best={e,s,off,d};}return best;}
function bbox(p){let a=[1e9,1e9,-1e9,-1e9];for(const q of p){a[0]=Math.min(a[0],q[0]);a[1]=Math.min(a[1],q[1]);a[2]=Math.max(a[2],q[0]);a[3]=Math.max(a[3],q[1]);}return a;}
// where two pieces of road meet their outlines can miss each other by a few centimetres, a crack that shows as a green thread across the asphalt
// (owner's suburbs picture, 2026-12-25: 5 m long, 5 cm wide at the kerb): a corner that turns straight back on itself is taken out. Two equal sides
// (the point in the middle of the road) are the wedge left open on the outside of a slight bend, up to half a metre wide: closed the same way
export function closeCracks(M,turn=.035){return M.map(P=>P.map(r=>{const L=r.slice(0,-1);for(let go=true;go&&L.length>4;){go=false;for(let i=0;i<L.length;i++){const a=L[(i+L.length-1)%L.length],b=L[i],c=L[(i+1)%L.length],
  ux=a[0]-b[0],uz=a[1]-b[1],vx=c[0]-b[0],vz=c[1]-b[1],lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz);if(lu<1e-9||lv<1e-9||ux*vx+uz*vz>0&&Math.abs(ux*vz-uz*vx)/(lu*lv)<(lu>3&&Math.abs(lu-lv)<.02?.2:turn)){L.splice(i,1);go=true;break;}}}
  return [...L,L[0]];}).filter(r=>{let s=0;for(let i=0;i+1<r.length;i++)s+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(s)>.02;}));}
export {polygonClipping};
