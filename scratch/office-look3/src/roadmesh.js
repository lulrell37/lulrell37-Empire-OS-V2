// Geometry of the road network (roads.js) for world.js: the asphalt (one surface for every road, junction and roundabout, so curves
// meet without seams), lane paint that follows each curve (double yellow centre lines, dashed lane lines, edge and parking lines,
// stop lines, zebra crossings at every junction), the raised city land (paved, 15 cm up) with real kerbs along every road edge,
// the raised medians (grass, with the spots palms go), roundabout islands, suburb kerbs and sidewalks, and gravel shoulders on the
// country road. Everything uses world-scale UVs (metres / tile), like arch.js.
import * as THREE from 'three';
import {Batch,col} from './util.js';
import {polygonClipping,circle,BRIDGE_Z,onRoad} from './roads.js';
import {LIFT_BOX} from './hills.js';
import {sweepKerb,kerbRuns} from './kerbs.js';
import {rsRing,takeRS,splitPaint,onRSedge} from './realStreet.js';

export const LAND_Y=.15,ROAD_Y=.02,PAINT_Y=.032;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,s)=>[a[0]*s,a[1]*s];

// a triangle facing up (+y), uv = world xz / tile
function triUp(b,P,y,tile,color){let [a,c,d]=P;const cr=(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]);if(cr>0){const t=c;c=d;d=t;}
  const base=b.p.length/3;for(const q of [a,c,d]){b.p.push(q[0],typeof y==='function'?y(q):y,q[1]);b.n.push(0,1,0);b.u.push(q[0]/tile,-q[1]/tile);b.c.push(color.r,color.g,color.b);}b.i.push(base,base+1,base+2);}
// a polygon set from polygon-clipping (rings closed) triangulated flat at y
export function fillPolys(b,polys,y,tile,color){for(const poly of polys){const rings=poly.map(r=>r.slice(0,-1));if(rings[0].length<3)continue;
    const contour=rings[0].map(p=>new THREE.Vector2(p[0],p[1])),holes=rings.slice(1).map(r=>r.map(p=>new THREE.Vector2(p[0],p[1])));
    const all=[...contour,...holes.flat()];const tris=THREE.ShapeUtils.triangulateShape(contour,holes);
    for(const t of tris)triUp(b,t.map(k=>[all[k].x,all[k].y]),y,tile,color);}}
// a vertical quad from a to b (xz), y0..y1, facing n (xz unit)
function wall(b,a,c,y0,y1,n,color,tile=1){const base=b.p.length/3,L=Math.hypot(c[0]-a[0],c[1]-a[1]);
  let pts=[[a,y0],[c,y0],[c,y1],[a,y1]];const cr=(c[0]-a[0])*n[1]-(c[1]-a[1])*n[0];   // a->c x n: want the quad wound to face n
  if(cr<0)pts=[[c,y0],[a,y0],[a,y1],[c,y1]];   // (was > until 2026-12-18: every kerb faced inward, and the grass underneath showed through)
  for(const [[x,z],y] of pts){b.p.push(x,y,z);b.n.push(n[0],0,n[1]);b.c.push(color.r,color.g,color.b);}
  b.u.push(0,y0/tile,L/tile,y0/tile,L/tile,y1/tile,0,y1/tile);b.i.push(base,base+1,base+2,base,base+2,base+3);}
// a flat strip along a polyline (pts), from offset o0 to o1 (left +), at y; dashes: [on, off] metres or null
function strip(b,line,s0,s1,o0,o1,y,color,dash,tile=4){const step=1.5;let s=s0;
  const put=(sa,sb)=>{const ss=line.range(sa,sb,step);for(let k=0;k<ss.length-1;k++){const p=line.at(ss[k]),q=line.at(ss[k+1]),tp=line.tan(ss[k]),tq=line.tan(ss[k+1]);
      const np=[-tp[1],tp[0]],nq=[-tq[1],tq[0]];const A=add(p,mul(np,o0)),B=add(p,mul(np,o1)),C=add(q,mul(nq,o1)),D=add(q,mul(nq,o0));
      if(skipBridge(p)||skipBridge(q))continue;
      triUp(b,[A,B,C],y,tile,color);triUp(b,[A,C,D],y,tile,color);}};
  if(!dash){put(s0,s1);return;}for(;s<s1;s+=dash[0]+dash[1])put(s,Math.min(s1,s+dash[0]));}
const skipBridge=p=>Math.abs(p[0])<8&&p[1]>BRIDGE_Z[0]&&p[1]<BRIDGE_Z[1];

const SETT=col('#b4aea3'),WHITE=col('#e9e8e1'),YELLOW=col('#e3b53a'),KERB=col('#b9b5ab'),KERBTOP=col('#d4d0c6'),ASPH=col('#ffffff'),LAND=col('#ffffff'),GRASS=col('#ffffff'),GRAVEL=col('#a49e92'),WALK=col('#cfcac0');

// the grass everything else stands on, cut out under the paved city, the suburb's own lawn and every road, so grass can never show
// through a street (owner, 2026-12-18: "the grass got back on the street"). It used to be one 8 km sheet 8 cm under the roads: triangles
// that big have no depth precision, and it won over the paving up close. Near tiles are 100 m for the same reason.
export function grassGeometry(net,boxes,{size=4000,near=1200,cell=100,tile=4,drape=null,holes=[]}={}){const b=new Batch(),W=col('#ffffff');
  const rect=(x0,z0,x1,z1)=>[[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]]];
  // boxes are cut half a metre inside their edge, so no gap opens along it
  const cuts=boxes.map(([x0,z0,x1,z1])=>rect(x0+.5,z0+.5,x1-.5,z1-.5));
  const bb=poly=>{let a=1e9,c=1e9,d=-1e9,e=-1e9;for(const [x,z] of poly[0]){a=Math.min(a,x);c=Math.min(c,z);d=Math.max(d,x);e=Math.max(e,z);}return [a,c,d,e];};
  const all=[...cuts,...holes.map(h=>[h]),...net.road].map(q=>({q,b:bb(q)}));
  // Empire Hills (hills.js): the grass isn't cut under its roads there, the draped road lies on top, so no seam can open on a slope
  const inHill=(x,z)=>drape&&x>=LIFT_BOX[0]&&x<LIFT_BOX[2]&&z>=LIFT_BOX[1]&&z<LIFT_BOX[3];
  for(let x=-near;x<near;x+=cell)for(let z=-near;z<near;z+=cell){const hit=inHill(x+cell/2,z+cell/2)?[]:all.filter(({b:[a,c,d,e]})=>a<x+cell&&d>x&&c<z+cell&&e>z).map(h=>h.q),R=rect(x,z,x+cell,z+cell);
    fillPolys(b,hit.length?polygonClipping.difference([R],...hit.map(h=>[h])):[R],0,tile,W);}
  for(const [x0,z0,x1,z1] of [[-size,-size,size,-near],[-size,near,size,size],[-size,-near,-near,near],[near,-near,size,near]])
    for(let x=x0;x<x1-1;x+=400)for(let z=z0;z<z1-1;z+=400){const R=rect(x,z,Math.min(x1,x+400),Math.min(z1,z+400)),hit=holes.filter(h=>h.some(p=>p[0]>x-300&&p[0]<x+700&&p[1]>z-300&&p[1]<z+700));fillPolys(b,hit.length?polygonClipping.difference([R],...hit.map(h=>[[h]])):[R],0,tile,W);}
  if(drape)drape(b);return b.geo();}
// cityLand: [[x0,z0,x1,z1], …] paved land (raised), one box per built-up district; suburb: [x0,z0,x1,z1] lawn area (kerb + sidewalk strips, land not raised)
export function roadMeshes(net,{cityLand,suburb,bridges=[]}){
  const out={asphalt:new Batch(),paint:new Batch(),land:new Batch(),lawn:new Batch(),kerb:new Batch(),medianTop:new Batch(),walk:new Batch(),shoulder:new Batch(),
    palms:[],lamps:[],signals:[],crossings:[],stops:[]};
  // asphalt: the union of everything (the bridge stretch is the bridge deck's)
  fillPolys(out.asphalt,polygonClipping.difference(net.road,rsRing),ROAD_Y,8,ASPH);
  // city land: the box minus the roads, raised, with kerbs along every road edge
  const lands=cityLand.map(C=>({C,land:polygonClipping.difference([[[C[0],C[1]],[C[2],C[1]],[C[2],C[3]],[C[0],C[3]],[C[0],C[1]]]],net.road)}));
  takeRS(out,net,lands,fillPolys);for(const l of lands)l.land=polygonClipping.difference(l.land,rsRing);   // realStreet.js lays its own block
  for(const {land} of lands)fillPolys(out.land,land,LAND_Y,6,LAND);
  // the suburb lawn: its box minus the roads, so grass never lies on the asphalt (before 2026-12-18 one flat lawn at the asphalt's
  // own height covered the whole suburb and won the depth fight on long stretches: grass with lane paint on it)
  // cut at z 100, the line between the city's area and the suburbs': a triangle across it would be drawn on one side only, a pale sliver on the other
  if(suburb)for(const [z0,z1] of [[suburb[1],100],[100,suburb[3]]]){const S=suburb,sr=[[[S[0],z0],[S[2],z0],[S[2],z1],[S[0],z1],[S[0],z0]]];fillPolys(out.lawn,polygonClipping.difference(sr,net.road,...bridges.map(([a,b])=>[[[a,S[1]],[b,S[1]],[b,100],[a,100],[a,S[1]]]])),.03,4,col('#ffffff'));}
  const onBox=(p,B)=>Math.abs(p[0]-B[0])<.01||Math.abs(p[0]-B[2])<.01||Math.abs(p[1]-B[1])<.01||Math.abs(p[1]-B[3])<.01;
  for(const {C,land} of lands)for(const run of kerbRuns(land,(a,c)=>(onBox(a,C)&&onBox(c,C))||(onRSedge(a)&&onRSedge(c)),(x,z)=>onRoad(net,x,z)))sweepKerb(out.kerb,run,LAND_Y,ROAD_Y);
  // the centre and lane lines end at the stop line, as painted streets do: they used to run on through the crosswalk's bars (2026-12-25)
  const CUT=new Map();for(const k of net.nodes)if(k.kind==='x'&&!k.legs.some(g=>g.e.t.style==='estate'))for(const g of k.legs)CUT.set(g.e.id+(g.atA?'a':'b'),g.atA?g.s+5.1:g.s-5.1);
  // per edge: paint, medians, suburb kerbs + sidewalks, country shoulders, lamp / palm spots
  for(const e of net.edges){const t=e.t,L=e.line,s0=e.s0,s1=e.s1;const lanesW=t.lanes*t.lw,m2=t.median/2,pa=Math.max(s0,CUT.get(e.id+'a')??s0),pb=Math.min(s1,CUT.get(e.id+'b')??s1);
    if(t.style==='country'){strip(out.paint,L,s0,s1,-.08,.08,PAINT_Y,YELLOW,[3,6]);for(const sd of [1,-1]){strip(out.paint,L,s0,s1,sd*(e.hw-.35),sd*(e.hw-.2),PAINT_Y,WHITE);
        strip(out.shoulder,L,s0,s1,sd*e.hw,sd*(e.hw+t.shoulder),ROAD_Y-.005,GRAVEL,null,2);}
      for(let s=s0+20;s<s1-10;s+=34)for(const sd of [1,-1])lampSpot(e,s,sd,e.hw+1.4);continue;}
    if(t.style==='highway'){for(const sd of [1,-1]){strip(out.paint,L,s0,s1,sd*(m2+.29),sd*(m2+.41),PAINT_Y,YELLOW);strip(out.paint,L,s0,s1,sd*(m2+t.lw-.06),sd*(m2+t.lw+.06),PAINT_Y,WHITE,[3,9]);strip(out.paint,L,s0,s1,sd*(e.hw-.42),sd*(e.hw-.28),PAINT_Y,WHITE);
        strip(out.shoulder,L,s0,s1,sd*e.hw,sd*(e.hw+t.shoulder),ROAD_Y-.005,GRAVEL,null,2);for(let s=s0+18;s<s1;s+=36)lampSpot(e,s,sd,e.hw+t.shoulder-.2);}
      medianKerb(e,s0+4,s1,.3,1);medianKerb(e,s0+4,s1,-.3,-1);strip(out.medianTop,L,s0+4,s1,-.3,.3,LAND_Y,KERBTOP,null,3);continue;}
    if(t.style==='estate'){// Empire Hills' private roads: no paint, a granite-sett edge each side, a lamp every 38 m on alternate sides
      for(const sd of [1,-1])strip(out.shoulder,L,s0,s1,sd*e.hw,sd*(e.hw+t.shoulder),ROAD_Y-.004,SETT,null,1);
      let side=1;for(let s=s0+14;s<s1-8;s+=38){lampSpot(e,s,side,e.hw+t.shoulder+.6);side=-side;}continue;}
    if(t.median>0){// raised median with a kerb, grass on top on boulevards, concrete on the ring; its nose stops short of junctions
      const a=s0+3,b=s1-3;if(b>a){strip(out.medianTop,L,a,b,-m2+.15,m2-.15,LAND_Y,t.median>=4?GRASS:KERBTOP,null,3);
        for(const sd of [1,-1])medianKerb(e,a,b,sd*(m2-.15),sd);
        strip(out.paint,L,pa,pb,m2+.15,m2+.27,PAINT_Y,YELLOW);strip(out.paint,L,pa,pb,-m2-.27,-m2-.15,PAINT_Y,YELLOW);
        if(t.median>=4){for(let s=a+5;s<b-4;s+=9)out.palms.push([...L.at(s),'median']);   // royal palms in a row, like a Miami boulevard
          for(let s=a+9.5;s<b-6;s+=9)out.palms.push([...L.at(s),'medianShrub']);}}}
    else{strip(out.paint,L,pa,pb,.06,.17,PAINT_Y,YELLOW);strip(out.paint,L,pa,pb,-.17,-.06,PAINT_Y,YELLOW);}
    for(const sd of [1,-1]){// lane lines (dashed) between lanes, the solid edge line by a parking lane or kerb
      for(let k=1;k<t.lanes;k++){const o=m2+k*t.lw;strip(out.paint,L,pa,pb,sd*o-.06,sd*o+.06,PAINT_Y,WHITE,[3,6]);}
      const eo=m2+lanesW;if(t.park>0){strip(out.paint,L,pa,pb,sd*eo-.07,sd*eo+.07,PAINT_Y,WHITE);
        for(let s=Math.max(s0+3,pa);s<Math.min(s1-3,pb);s+=6.2)tick(e,s,sd*eo,sd*(eo+t.park*.5));}
      else strip(out.paint,L,pa,pb,sd*(e.hw-.45)-.07,sd*(e.hw-.45)+.07,PAINT_Y,WHITE);
      if(t.style==='suburb'){// low kerb, grass verge, sidewalk
        kerbRun(e,s0,s1,sd);const w0=e.hw+(t.verge||1.2),w1=w0+t.walk;strip(out.walk,L,s0,s1,sd*w0,sd*w1,.045,WALK,null,6);}
      for(let s=s0+12;s<s1-8;s+=t.style==='suburb'?32:26)lampSpot(e,s,sd,e.hw+(t.style==='suburb'?.6:.7));
      if(t.style==='city'&&s0+12>=s1-8&&s1-s0>9)lampSpot(e,(s0+s1)/2,sd,e.hw+.7);   // a short block had none at all: black at night round the roundabout (2026-12-25)
      if(t.style==='city')for(let s=s0+6;s<s1-5;s+=12)out.palms.push([...offAt(e,s,sd*(e.hw+t.walk-1.1)),'street']);}}
  // junctions: zebra crossings and stop lines on every leg, signals where the node has them
  for(const k of net.nodes){if(k.kind!=='x'||k.legs.some(g=>g.e.t.style==='estate'))continue;const city=k.legs.some(g=>g.e.t.style==='city');   // a private road's junction has no markings
    const laid=[];   // where two streets meet at a sharp angle their crosswalks met too: a bar that would lie on another leg's crosswalk is left out
    for(const g of k.legs){const e=g.e,dir=g.atA?1:-1,sAt=s=>g.atA?g.s+s:g.s-s,t=e.t,m2=t.median/2;
      // zebra: 3 m wide band just outside the junction, bars along the road
      const bars=[];for(let o=-e.hw+.6;o<e.hw-.4;o+=1.2){if(Math.abs(o)<m2+.1)continue;bars.push(o);}
      for(const o of bars){const a=sAt(.8),c=sAt(3.8);if([a,(a+c)/2,c].some(q=>[-.3,.3].some(w=>{const P=offAt(e,q,o+w);return laid.some(Q=>inQuad(P,Q));})))continue;strip(out.paint,e.line,Math.min(a,c),Math.max(a,c),o-.3,o+.3,PAINT_Y+.001,WHITE);}
      laid.push([offAt(e,sAt(.6),-e.hw),offAt(e,sAt(.6),e.hw),offAt(e,sAt(4),e.hw),offAt(e,sAt(4),-e.hw)]);
      out.crossings.push({node:k.id,edge:e.id,s:sAt(2.3)});
      // stop line across the lanes coming in (right-hand traffic: arriving at the a end = moving -t = the -n side)
      const sd=g.atA?-1:1,sl=sAt(4.6);strip(out.paint,e.line,Math.min(sl,sAt(5.1)),Math.max(sl,sAt(5.1)),sd>0?m2+.1:-(m2+t.lanes*t.lw),sd>0?m2+t.lanes*t.lw:-(m2+.1),PAINT_Y+.001,WHITE);
      out.stops.push({node:k.id,edge:e.id,s:sl,side:sd});
      if(k.signal)out.signals.push({node:k.id,edge:e.id,at:offAt(e,sAt(5.6),sd*(e.hw+.9)),face:mul(g.t,1),side:sd});}}
  // what a real signalled crossing carries besides its zebras (2026-12-25: they were wide bare asphalt): the centre line and lane lines carried across in short
  // dashes, and the sensor loops cut into each lane behind the stop line and sealed with tar
  for(const k of net.nodes){if(k.kind!=='x'||!k.signal)continue;const TAR=col('#1b1b1c'),L4=k.legs;
    for(const g of L4){const e=g.e,t=e.t,m2=t.median/2,sAt=s=>g.atA?g.s+s:g.s-s,sd=g.atA?-1:1;
      for(let q=0;q<t.lanes;q++){const c=sd*(m2+t.lw*(q+.5)),y=PAINT_Y-.002;for(const s0 of [6.6,9.6]){const a=Math.min(sAt(s0),sAt(s0+1.9)),b=Math.max(sAt(s0),sAt(s0+1.9));
          strip(out.paint,e.line,a,b,c-.92,c-.89,y,TAR);strip(out.paint,e.line,a,b,c+.89,c+.92,y,TAR);strip(out.paint,e.line,a,a+.03,c-.92,c+.92,y,TAR);strip(out.paint,e.line,b-.03,b,c-.92,c+.92,y,TAR);}
        const o0=sd*(m2+t.lanes*t.lw)+sd*.4;strip(out.paint,e.line,sAt(8.5)-.015,sAt(8.5)+.015,Math.min(c,o0),Math.max(c,o0),y,TAR);}
      // straight over to the leg opposite: one side of each pair draws it
      const w=L4.find(h=>h!==g&&h.t[0]*g.t[0]+h.t[1]*g.t[1]<-.94);if(!w||L4.indexOf(w)<L4.indexOf(g)||w.e.t.lanes!==t.lanes||w.e.t.median!==t.median)continue;
      const p=e.line.at(g.s),q=w.e.line.at(w.s),D=Math.hypot(q[0]-p[0],q[1]-p[1]);if(D<6)continue;const u=mul(sub(q,p),1/D),n=[-u[1],u[0]],dash=(o,W0,C,on,off)=>{for(let s=.6;s<D-.6;s+=on+off){const a=add(p,mul(u,s)),b=add(p,mul(u,Math.min(D-.4,s+on))),A=add(a,mul(n,o-W0)),B=add(a,mul(n,o+W0)),E=add(b,mul(n,o+W0)),F=add(b,mul(n,o-W0));triUp(out.paint,[A,B,E],PAINT_Y,4,C);triUp(out.paint,[A,E,F],PAINT_Y,4,C);}};
      for(let i=1;i<t.lanes;i++)for(const s of [1,-1])dash(s*(m2+i*t.lw),.05,WHITE,.6,1.8);if(t.median<.5)dash(0,.05,YELLOW,.6,1.8);}}
  // roundabout islands: raised, grass, kerbed; the spot for a fountain / big palm at the centre
  for(const k of net.nodes){if(k.kind!=='ring')continue;const ring=circle(k.c,k.r0,48);if(Math.abs(k.c[0])<200&&k.c[1]>-200&&k.c[1]<77)for(let q=0;q<4;q++){const w=q*Math.PI/2+Math.PI/4;out.lamps.push({x:k.c[0]+Math.cos(w)*(k.r0-.9),z:k.c[1]+Math.sin(w)*(k.r0-.9),dir:[Math.cos(w),Math.sin(w)],edge:null,style:'city'});}fillPolys(out.medianTop,[[ring]],LAND_Y+.05,3,GRASS);
    sweepKerb(out.kerb,ring.slice(0,-1).map(p=>{const n=sub(p,k.c),l=Math.hypot(n[0],n[1]);return {p,n:mul(n,1/l)};}),LAND_Y+.05,ROAD_Y,true);
    out.palms.push([k.c[0],k.c[1],'centre']);for(let a=0;a<6;a++)out.palms.push([k.c[0]+Math.cos(a*1.047)*(k.r0-2),k.c[1]+Math.sin(a*1.047)*(k.r0-2),'island']);
    // yield lines where each leg meets the ring (dashed)
    }
  splitPaint(out);
  // a kerb run that turns tighter than it is wide folds over itself: those few slivers are turned back to face the way their normals say
  {const {p,n,i}=out.kerb;for(let k=0;k<i.length;k+=3){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
    if((uy*vz-uz*vy)*n[a]+(uz*vx-ux*vz)*n[a+1]+(ux*vy-uy*vx)*n[a+2]<-1e-9){const t=i[k+1];i[k+1]=i[k+2];i[k+2]=t;}}}
  return out;

  function offAt(e,s,o){const p=e.line.at(s),t=e.line.tan(s);return [p[0]-t[1]*o,p[1]+t[0]*o];}
  function lampSpot(e,s,sd,o){const p=offAt(e,s,sd*o),t=e.line.tan(s);out.lamps.push({x:p[0],z:p[1],dir:[t[1]*sd,-t[0]*sd],edge:e.id,style:e.t.style});}
  function tick(e,s,o0,o1){const a=s,c=s+.12;strip(out.paint,e.line,a,c,Math.min(o0,o1),Math.max(o0,o1),PAINT_Y,WHITE);}
  // sides of a run along an edge: broken where the bridges carry the road
  function runs(e,a,b,o,sd,h){let run=[];const put=()=>{if(run.length>1)sweepKerb(out.kerb,run,h,ROAD_Y);run=[];};
    for(const s of e.line.range(a,b,1.5)){const p=offAt(e,s,o),t=e.line.tan(s);if(skipBridge(p)){put();continue;}run.push({p,n:[-t[1]*sd,t[0]*sd]});}put();}
  function medianKerb(e,a,b,o,sd){runs(e,a,b,o,sd,LAND_Y);}   // faces out of the median, into the lanes
  function kerbRun(e,a,b,sd){runs(e,a,b,sd*e.hw,-sd,.13);}
}
function inQuad(p,Q){let g=0;for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],c=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(c)g|=c>0?1:2;}return g!==3;}
function insideAny(net,p){return onRoad(net,p[0],p[1]);}   // (it kept the old raster's size until 2026-12-22, 230 rows off, so some kerbs faced inward)
