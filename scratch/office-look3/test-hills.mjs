// node test-hills.mjs : Empire Hills' estates in numbers (hillsLayout.js): the terrace, the steps, the bridges and the pool all meet, he can
// walk from the gate to the door and all round the house, and swim all the way round it. No browser.
import {Nav} from './src/util.js';import {DION as D,spin,dionLocal,dionY,hillsNav,hillsItems,inPool,onBridge,SWIMS} from './src/hillsLayout.js';import {blockTurned} from './src/venueSites.js';
import {Swim} from './src/swim.js';import {FRONTS_GLB} from './src/frontsCatalog.js';import {buildNet,onRoad} from './src/roads.js';import {buildHills,hillY} from './src/hills.js';
let bad=0;const ok=(c,t)=>{console.log((c?'  ok   ':'  FAIL ')+t);if(!c)bad++;};
const net=buildNet();buildHills(net);const nav=new Nav(-1180,-1240,140,420,2);hillsNav(nav);for(const it of hillsItems())if(it.obb)blockTurned(nav,it);
const W=(a,b)=>spin(D,a,b);
let worst=0;for(let a=-44;a<=36;a+=2)for(let b=-34;b<=72;b+=2)worst=Math.max(worst,Math.abs(hillY(...W(a,b))));ok(worst<.06,`the built ground is flat (worst ${worst.toFixed(3)} m)`);
ok(!onRoad(net,...W(0,D.gate))&&onRoad(net,...W(0,D.road+2)),'the gate stands clear of the road and the drive meets it');
for(const id of ['dion_house','dion_terrace','dion_gate','dion_garage','dion_fountain'])ok(FRONTS_GLB[id],id+' is in the catalog');
const walk=(a,b,t)=>{const p=nav.path(...W(...a),...W(...b));const e=p&&p[p.length-1],w=W(...b);ok(p&&Math.hypot(e[0]-w[0],e[1]-w[1])<2.3,t);return p;};
walk([0,96],[0,15],'he can walk from the road through the gate, round the fountain, up the steps, over the bridge to the door');
walk([0,15],[0,-15],'round the house to the back');walk([11,-15],[-14,-31],'over the back bridge to the steps into the water');walk([0,24],[29,-20],'along the outer deck');walk([0,60],[-30,54],'to the garage');
{let wet=0;for(const q of [[0,24],[29,0],[19,0],[11,-22],[0,19]])if(!nav.at(...W(...q)))wet++;ok(!wet,'decks and bridges can be stood on');ok(![[24,0],[-24,0],[-10,19]].some(q=>nav.at(...W(...q))),'nobody walks on water');}
{let jump=0;const p=nav.path(...W(0,40),...W(0,15));let a=W(0,40);for(const b of p){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.1);let y=null;for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,v=dionY(x,z)??0;if(y!=null)jump=Math.max(jump,Math.abs(v-y));y=v;}a=b;}ok(jump<.08,`the steps rise evenly (largest step in 10 cm: ${jump.toFixed(3)})`);}
// swimming, on a stand-in body
const s=SWIMS[0],P={mode:'city',x:0,z:0,y:0,yaw:0,path:null},mesh=()=>({}),fig={position:{set(){}},rotation:{set(){}},userData:{setPose(){}}};let fills=0;
const sw=new Swim({scene:{add(){}},P,sites:SWIMS,nav,player:()=>fig,status(){},ground:(x,z)=>dionY(x,z)??0,fill(){fills++;},skill(){},walk:(x,z,f)=>{const p=nav.path(P.x,P.z,x,z);if(!p)return false;[P.x,P.z]=p[p.length-1];P.y=dionY(P.x,P.z)??0;P.path=null;if(f)f();return true;}});
[P.x,P.z]=W(0,24);P.y=D.T;const run=(sec,f)=>{for(let t=0;t<sec;t+=.05){sw.update(.05);if(f&&f())return true;}return false;};
sw.go(...W(12,19));ok(sw.on,'he jumps in from the deck');run(12,()=>!sw.hop&&!P.path);ok(s.wet(P.x,P.z)&&Math.abs(P.y-D.water)<.1,'and is swimming at the surface');
let low=9,dry=0;sw.lap();run(150,()=>{low=Math.min(low,P.y);if(!s.wet(P.x,P.z,.1))dry++;return sw.lapN>=1;});ok(sw.lapN>=1,`a lap all the way round the house: ${Math.round(sw.m)} m`);ok(!dry,'never through a wall');ok(low<D.water-.5&&low>D.basin,`down under the bridges and off the floor (${low.toFixed(2)})`);
sw.out(...W(-15,-31));run(90,()=>!sw.on);ok(!sw.on&&nav.at(P.x,P.z),'and out onto the deck');ok(fills>3,'it does him good');
// the lake: dug into the ground, clear of the roads, waded into from the shore, swum round
{const {LAKE,lakeIn,lakeEdge}=await import('./src/hills.js');const edge=Array.from({length:180},(_,i)=>i/180*2*Math.PI);
  let step=0,rim=0,shy=9;for(const a of edge){const [x,z]=lakeEdge(a);rim=Math.max(rim,Math.abs(hillY(x,z)-LAKE.water));const [u,v]=lakeEdge(a,3.5);shy=Math.min(shy,hillY(u,v)-LAKE.water);let y=null;for(let d=30;d>-20;d-=.5){const q=lakeEdge(a,d),h=hillY(...q);if(y!=null)step=Math.max(step,Math.abs(h-y)/.5);y=h;}}
  ok(rim<.34,`the water meets the ground at the shoreline (worst ${rim.toFixed(2)} m)`);ok(shy>.1,`the bank stands above the water all round (${shy.toFixed(2)} m)`);ok(step<.62,`no cliff in or out (steepest ${step.toFixed(2)})`);ok(hillY(LAKE.x,LAKE.z)<LAKE.water-2.6,'deep in the middle: '+hillY(LAKE.x,LAKE.z).toFixed(2));
  ok(!edge.some(a=>[2,10,18].some(d=>onRoad(net,...lakeEdge(a,d)))),'no road runs into it');
  const L=SWIMS.find(q=>q.id==='lake'),[sx,sz]=nav.nearest(...lakeEdge(-Math.PI/2,5),6);P.x=sx;P.z=sz;P.y=hillY(sx,sz);const w=lakeEdge(-Math.PI/2,-8);sw.go(...w);ok(sw.on&&sw.s.id==='lake','in from her side of the shore');run(20,()=>!sw.hop&&!P.path);sw.lap();let out=0;run(260,()=>{if(!L.wet(P.x,P.z,0))out++;return sw.lapN>=1;});ok(sw.lapN>=1&&!out,'and once round the lake, never over land: '+Math.round(sw.m)+' m');}
// S.T.E.P.H.A.N.I.E.'s land: gate to door, round the house, through the money trees, out along the jetty
{const {STEPH:H,stephY,stephLocal,STEPH_DOOR}=await import('./src/hillsLayout.js'),{lakeIn}=await import('./src/hills.js'),W=(a,b)=>spin(H,a,b);
  for(const id of ['steph_house','steph_deck1','steph_deck2','steph_gate','steph_jetty','steph_kennel','money_tree'])ok(FRONTS_GLB[id],id+' is in the catalog');
  let w=0;for(let a=-32;a<=32;a+=2)for(let b=-46;b<=34;b+=2)w=Math.max(w,Math.abs(hillY(...W(a,b))));ok(w<.06,`her ground is flat (worst ${w.toFixed(3)} m)`);
  ok(!onRoad(net,...W(0,H.gate))&&onRoad(net,...W(0,H.road+2)),'her gate stands clear of the road and the drive meets it');
  const go=(a,b,t)=>{const p=nav.path(...W(...a),...W(...b)),e=p&&p[p.length-1],q=W(...b);ok(p&&Math.hypot(e[0]-q[0],e[1]-q[1])<2.3,t);return p;};
  const up=go([0,40],[0,14.6],'from the road through her gate to the front door');go([0,17],[0,-17],'round the house to the back door');const dn=go([0,-17],[-8,-62],'down the walk to the shore');go([-8,-62],[-8,-79],'out along the jetty to its end');go([0,-17],[14,-24],'to the puppy house');go([-8,-30],[20,-35],'in among the money trees');
  const J=[W(-8,-61),W(-8,-78)],P0=[W(0,18),W(0,13)],B=[W(0,-13),W(0,-17)];let jump=0;for(const [a,b] of [J,P0,B]){let y=null;for(let i=0;i<=400;i++){const x=a[0]+(b[0]-a[0])*i/400,z=a[1]+(b[1]-a[1])*i/400,v=stephY(x,z)??hillY(x,z);if(y!=null)jump=Math.max(jump,Math.abs(v-y));y=v;}}ok(jump<.1,`steps and jetty rise evenly (${jump.toFixed(3)})`);
  const s0=lakeIn(...W(-8,H.jetty.lz)),s1=lakeIn(...W(-8,H.jetty.lz-H.jetty.len));ok(s0<0&&s0>-3&&s1>8,`the jetty starts on the bank and ends over deep water (${s0.toFixed(1)}, ${s1.toFixed(1)} m)`);
  ok(!nav.at(...W(0,0))&&!nav.at(...W(-19,8)),'nobody walks through the walls');for(const [x,z] of H.trees)if(nav.at(...W(x,z)))ok(0,'a tree he can walk through at '+x+','+z);ok(H.trees.length===18,H.trees.length+' money trees');}
console.log(bad?bad+' FAILED':'all good');process.exit(bad?1:0);
